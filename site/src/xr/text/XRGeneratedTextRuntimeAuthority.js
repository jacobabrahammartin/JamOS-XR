const clampDelay = (value) => Math.max(1, Math.min(5_000, Math.round(Number(value) || 1)));
/**
 * JAM OS XR authored-mesh typing authority.
 *
 * It never creates text, geometry, materials, layouts, or frame-loop work.
 * It only reveals and hides character meshes that were prepared by the
 * authored-GLB presenter. Exactly one cancellable one-shot timer may exist.
 */
export class XRGeneratedTextRuntimeAuthority {
    observer = null;
    timing;
    sessionActive = false;
    sessionRevision = 0;
    operationRevision = 0;
    operationKind = 'idle';
    currentPresentation = null;
    requestedPresentation = null;
    visibleCharacterCount = 0;
    timer = null;
    staleCallbackRejections = 0;
    clearReason = 'untype-to-idle';
    constructor(timing = { typingDelayMs: 45, untypingDelayMs: 24 }) {
        this.timing = {
            typingDelayMs: clampDelay(timing.typingDelayMs),
            untypingDelayMs: clampDelay(timing.untypingDelayMs),
        };
    }
    setObserver(observer) {
        this.observer = observer;
    }
    beginSession(sessionRevision) {
        this.cancelTimer();
        this.hidePresentation(this.currentPresentation);
        this.hidePresentation(this.requestedPresentation);
        this.sessionActive = true;
        this.sessionRevision = Math.max(0, Math.floor(sessionRevision));
        this.operationRevision += 1;
        this.operationKind = 'idle';
        this.currentPresentation = null;
        this.requestedPresentation = null;
        this.visibleCharacterCount = 0;
    }
    transitionTo(presentation) {
        if (!this.sessionActive)
            return this.operationRevision;
        if (this.currentPresentation?.section === presentation.section
            && this.requestedPresentation?.section === presentation.section
            && this.operationKind === 'typing') {
            return this.operationRevision;
        }
        if (this.currentPresentation?.section === presentation.section
            && this.visibleCharacterCount === presentation.orderedCharacterMeshes.length
            && this.operationKind === 'idle') {
            return this.operationRevision;
        }
        this.requestedPresentation = presentation;
        const revision = this.beginOperation();
        if (this.currentPresentation && this.visibleCharacterCount > 0) {
            this.operationKind = 'untyping';
            this.schedule(this.timing.untypingDelayMs, revision, () => this.runUntypingStep(revision));
            return revision;
        }
        this.hidePresentation(this.currentPresentation);
        this.currentPresentation = null;
        this.visibleCharacterCount = 0;
        this.beginRequestedPresentation(revision);
        return revision;
    }
    untypeToIdle(reason = 'untype-to-idle') {
        if (!this.sessionActive)
            return this.operationRevision;
        this.requestedPresentation = null;
        this.clearReason = String(reason || 'untype-to-idle');
        const revision = this.beginOperation();
        if (this.currentPresentation && this.visibleCharacterCount > 0) {
            this.operationKind = 'untyping';
            this.schedule(this.timing.untypingDelayMs, revision, () => this.runUntypingStep(revision));
            return revision;
        }
        this.hidePresentation(this.currentPresentation);
        this.currentPresentation = null;
        this.visibleCharacterCount = 0;
        this.operationKind = 'idle';
        this.observer?.onCleared?.({
            operationRevision: revision,
            sessionRevision: this.sessionRevision,
            reason: this.clearReason,
        });
        return revision;
    }
    clearImmediate() {
        this.beginOperation();
        this.hidePresentation(this.currentPresentation);
        this.hidePresentation(this.requestedPresentation);
        this.currentPresentation = null;
        this.requestedPresentation = null;
        this.visibleCharacterCount = 0;
        this.operationKind = 'idle';
    }
    endSession() {
        this.clearImmediate();
        this.sessionActive = false;
        this.sessionRevision += 1;
        this.operationRevision += 1;
    }
    updateActiveTiming(next) {
        this.timing = {
            typingDelayMs: next.typingDelayMs === undefined ? this.timing.typingDelayMs : clampDelay(next.typingDelayMs),
            untypingDelayMs: next.untypingDelayMs === undefined ? this.timing.untypingDelayMs : clampDelay(next.untypingDelayMs),
        };
        if (!this.timer || this.operationKind === 'idle')
            return;
        const revision = this.operationRevision;
        this.cancelTimer();
        const delay = this.operationKind === 'typing' ? this.timing.typingDelayMs : this.timing.untypingDelayMs;
        this.schedule(delay, revision, () => {
            if (this.operationKind === 'typing')
                this.runTypingStep(revision);
            else if (this.operationKind === 'untyping')
                this.runUntypingStep(revision);
        });
    }
    getReport() {
        return {
            sessionActive: this.sessionActive,
            sessionRevision: this.sessionRevision,
            operationRevision: this.operationRevision,
            operationKind: this.operationKind,
            currentSection: this.currentPresentation?.section ?? null,
            requestedSection: this.requestedPresentation?.section ?? null,
            visibleCharacterCount: this.visibleCharacterCount,
            activeTimerCount: this.timer ? 1 : 0,
            typingDelayMs: this.timing.typingDelayMs,
            untypingDelayMs: this.timing.untypingDelayMs,
            staleCallbackRejections: this.staleCallbackRejections,
        };
    }
    beginOperation() {
        this.cancelTimer();
        this.operationRevision += 1;
        return this.operationRevision;
    }
    beginRequestedPresentation(revision) {
        if (!this.isCurrentRevision(revision))
            return;
        const requested = this.requestedPresentation;
        if (!requested) {
            this.operationKind = 'idle';
            return;
        }
        this.currentPresentation = requested;
        requested.phraseRoot.visible = true;
        for (const mesh of requested.orderedCharacterMeshes)
            mesh.visible = false;
        this.visibleCharacterCount = 0;
        this.operationKind = 'typing';
        this.schedule(this.timing.typingDelayMs, revision, () => this.runTypingStep(revision));
    }
    runTypingStep(revision) {
        if (!this.isCurrentRevision(revision))
            return;
        const presentation = this.currentPresentation;
        if (!presentation || presentation.section !== this.requestedPresentation?.section) {
            this.staleCallbackRejections += 1;
            return;
        }
        if (this.visibleCharacterCount < presentation.orderedCharacterMeshes.length) {
            presentation.orderedCharacterMeshes[this.visibleCharacterCount].visible = true;
            this.visibleCharacterCount += 1;
        }
        if (this.visibleCharacterCount >= presentation.orderedCharacterMeshes.length) {
            this.operationKind = 'idle';
            this.timer = null;
            const finalCharacterIndex = Math.max(0, presentation.orderedCharacterMeshes.length - 1);
            const finalCharacter = presentation.orderedCharacterMeshes[finalCharacterIndex] ?? null;
            this.observer?.onSettled?.({
                section: presentation.section,
                operationRevision: revision,
                sessionRevision: this.sessionRevision,
                settledAt: performance.now(),
                completionMarker: 'final-character-visible',
                visibleCharacterCount: this.visibleCharacterCount,
                totalCharacterCount: presentation.orderedCharacterMeshes.length,
                finalCharacterIndex,
                finalCharacterName: String(finalCharacter?.name ?? ''),
                finalCharacterVisible: finalCharacter?.visible === true,
            });
            return;
        }
        this.schedule(this.timing.typingDelayMs, revision, () => this.runTypingStep(revision));
    }
    runUntypingStep(revision) {
        if (!this.isCurrentRevision(revision))
            return;
        const presentation = this.currentPresentation;
        if (presentation && this.visibleCharacterCount > 0) {
            this.visibleCharacterCount -= 1;
            presentation.orderedCharacterMeshes[this.visibleCharacterCount].visible = false;
        }
        if (this.visibleCharacterCount <= 0) {
            this.hidePresentation(presentation);
            this.currentPresentation = null;
            this.visibleCharacterCount = 0;
            if (!this.requestedPresentation) {
                this.operationKind = 'idle';
                this.timer = null;
                this.observer?.onCleared?.({
                    operationRevision: revision,
                    sessionRevision: this.sessionRevision,
                    reason: this.clearReason,
                });
                return;
            }
            this.beginRequestedPresentation(revision);
            return;
        }
        this.schedule(this.timing.untypingDelayMs, revision, () => this.runUntypingStep(revision));
    }
    schedule(delayMs, operationRevision, callback) {
        if (!this.sessionActive || operationRevision !== this.operationRevision)
            return;
        this.cancelTimer();
        const capturedSessionRevision = this.sessionRevision;
        this.timer = setTimeout(() => {
            this.timer = null;
            if (!this.sessionActive
                || capturedSessionRevision !== this.sessionRevision
                || operationRevision !== this.operationRevision) {
                this.staleCallbackRejections += 1;
                return;
            }
            callback();
        }, delayMs);
    }
    cancelTimer() {
        if (!this.timer)
            return;
        clearTimeout(this.timer);
        this.timer = null;
    }
    isCurrentRevision(revision) {
        if (!this.sessionActive || revision !== this.operationRevision) {
            this.staleCallbackRejections += 1;
            return false;
        }
        return true;
    }
    hidePresentation(presentation) {
        if (!presentation)
            return;
        for (const mesh of presentation.orderedCharacterMeshes)
            mesh.visible = false;
        presentation.phraseRoot.visible = false;
    }
}
