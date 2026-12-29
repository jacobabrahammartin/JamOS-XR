const LEGAL_TRANSITIONS = Object.freeze({
    'outside-session': Object.freeze(['awaiting-home-settled']),
    'awaiting-home-settled': Object.freeze(['delay-armed', 'outside-session']),
    'delay-armed': Object.freeze(['preparing', 'failed', 'outside-session']),
    'preparing': Object.freeze(['ready', 'failed', 'outside-session']),
    'ready': Object.freeze(['presented', 'failed', 'outside-session']),
    'presented': Object.freeze(['completed', 'outside-session']),
    'completed': Object.freeze(['outside-session']),
    'failed': Object.freeze(['outside-session']),
});
/**
 * PASS69.268 — single monotonic environmental-panel lifecycle owner.
 *
 * Exactly one literal HOME completion can arm exactly one delay, which starts
 * exactly one prepare transaction and exactly one atomic presentation commit.
 * Overlay and presenter-wake systems may only suspend input; they cannot create,
 * show, hide, reopen, or respawn the panel.
 */
export class XRExperienceModeSessionAuthority {
    configuration = null;
    sessionCounter = 0;
    generation = 0;
    // The chooser is a first-entry XR experience gate, not a per-session prompt.
    // Once any immersive session has begun, AR/VR handoffs and later re-entry remain silent.
    sessionLifetimeStarted = false;
    sessionLifetimeStartedAt = 0;
    sessionLifetimeStartReason = 'not-started';
    transitionRevision = 0;
    delayHandle = null;
    presenter = null;
    interactionSuspended = false;
    focusWhenPresented = false;
    homeSettledAt = 0;
    scheduledPresentationAt = 0;
    actualPresentationAt = 0;
    lastError = null;
    state = Object.freeze({
        kind: 'outside-session',
        sessionId: 0,
        sessionRevision: 0,
        generation: 0,
        transitionRevision: 0,
        changedAt: 0,
        reason: 'initial-state',
    });
    counters = this.createCounters();
    configure(configuration) {
        this.configuration = Object.freeze({
            ...configuration,
            afterHomeDelayMs: Math.max(0, Math.round(Number.isFinite(Number(configuration.afterHomeDelayMs)) ? Number(configuration.afterHomeDelayMs) : 1_000)),
        });
    }
    beginSession(sessionRevision, reason) {
        if (this.sessionLifetimeStarted) {
            this.counters.reentryRejectedCount += 1;
            return Object.freeze({
                accepted: false,
                state: this.state,
                reason: 'experience-mode-session-already-consumed',
            });
        }
        this.sessionLifetimeStarted = true;
        this.sessionLifetimeStartedAt = this.now();
        this.sessionLifetimeStartReason = String(reason ?? 'immersive-entry');
        if (this.state.kind !== 'outside-session')
            this.endSession(this.state.sessionRevision, `${reason}:replace-active-session`);
        this.clearDelay();
        this.presenter = null;
        this.interactionSuspended = false;
        this.focusWhenPresented = false;
        this.homeSettledAt = 0;
        this.scheduledPresentationAt = 0;
        this.actualPresentationAt = 0;
        this.lastError = null;
        this.counters = this.createCounters();
        const sessionId = ++this.sessionCounter;
        const generation = ++this.generation;
        const state = this.transition('awaiting-home-settled', reason, {
            sessionId,
            sessionRevision,
            generation,
            forceFromOutside: true,
        });
        const prewarm = this.configuration?.prewarmAsset;
        if (prewarm) {
            try {
                void Promise.resolve(prewarm({ sessionId, sessionRevision, generation, reason }))
                    .catch((error) => this.recordNonFatalError('asset-prewarm-failed', error));
            }
            catch (error) {
                this.recordNonFatalError('asset-prewarm-threw', error);
            }
        }
        return Object.freeze({ accepted: true, state, reason });
    }
    recordLiteralHomeSettled(event) {
        if (this.state.kind === 'outside-session' || event.sessionRevision !== this.state.sessionRevision) {
            this.counters.staleSessionResultCount += 1;
            return Object.freeze({ accepted: false, state: this.state, reason: 'stale-or-outside-session-home-settled' });
        }
        this.counters.homeSettledEventCount += 1;
        if (event.kind !== 'literal-home' || this.state.kind !== 'awaiting-home-settled') {
            this.counters.duplicateHomeSettledCount += 1;
            return Object.freeze({ accepted: false, state: this.state, reason: 'duplicate-or-nonliteral-home-settled' });
        }
        const finalEProofValid = event.completionMarker === 'literal-home-final-e-visible'
            && event.literalWord === 'HOME'
            && event.finalCharacter === 'E'
            && event.finalCharacterName === 'E_mesh'
            && event.finalCharacterIndex === 3
            && event.visibleCharacterCount === 4
            && event.totalCharacterCount === 4
            && event.finalCharacterVisible === true
            && Number.isFinite(event.settledAt);
        if (!finalEProofValid) {
            this.counters.invalidFinalEProofCount += 1;
            return Object.freeze({ accepted: false, state: this.state, reason: 'literal-home-final-e-proof-rejected' });
        }
        this.homeSettledAt = Number(event.settledAt);
        this.counters.homeSettledAcceptedCount += 1;
        const state = this.transition('delay-armed', `literal-home-settled:${event.reason}`);
        this.armDelay();
        return Object.freeze({ accepted: true, state, reason: event.reason });
    }
    requestFocus(reason) {
        this.counters.focusRequestCount += 1;
        this.focusWhenPresented = true;
        return Object.freeze({ accepted: this.state.kind !== 'outside-session', state: this.state, reason });
    }
    setInteractionSuspended(suspended, reason) {
        this.interactionSuspended = !!suspended;
        this.presenter?.setInteractionSuspended(this.interactionSuspended, reason);
    }
    completeSelection(reason) {
        if (this.state.kind !== 'presented') {
            return Object.freeze({ accepted: false, state: this.state, reason: 'completion-rejected-not-presented' });
        }
        this.counters.completionCount += 1;
        try {
            this.presenter?.complete(reason);
        }
        catch (error) {
            this.recordNonFatalError('presenter-complete-failed', error);
        }
        const state = this.transition('completed', reason);
        return Object.freeze({ accepted: true, state, reason });
    }
    endSession(sessionRevision, reason) {
        if (this.state.kind === 'outside-session') {
            return Object.freeze({ accepted: false, state: this.state, reason: 'already-outside-session' });
        }
        if (sessionRevision !== this.state.sessionRevision) {
            this.counters.staleSessionResultCount += 1;
            return Object.freeze({ accepted: false, state: this.state, reason: 'stale-session-end-rejected' });
        }
        this.clearDelay();
        ++this.generation;
        const presenter = this.presenter;
        this.presenter = null;
        try {
            presenter?.dispose();
        }
        catch (error) {
            this.recordNonFatalError('presenter-dispose-failed', error);
        }
        this.interactionSuspended = false;
        this.focusWhenPresented = false;
        const state = this.transition('outside-session', reason);
        return Object.freeze({ accepted: true, state, reason });
    }
    isPresenting() {
        return this.state.kind === 'presented';
    }
    getState() {
        return this.state;
    }
    getPresenter() {
        return this.presenter;
    }
    getDiagnostics() {
        return Object.freeze({
            contract: 'one-literal-HOME-final-E-visible-event-one-1s-delay-one-hidden-prepare-one-aqua-presentation-for-first-xr-entry-only',
            lifecycleAuthority: 'XRExperienceModeSessionAuthority-PASS69.270-first-xr-entry-gate',
            sessionLifetimeStarted: this.sessionLifetimeStarted,
            sessionLifetimeStartedAt: this.sessionLifetimeStartedAt,
            sessionLifetimeStartReason: this.sessionLifetimeStartReason,
            visibilityWriters: 1,
            interactionArbitrationSeparateFromLifecycle: true,
            state: this.state,
            homeSettledAt: this.homeSettledAt,
            scheduledPresentationAt: this.scheduledPresentationAt,
            actualPresentationAt: this.actualPresentationAt,
            interactionSuspended: this.interactionSuspended,
            focusWhenPresented: this.focusWhenPresented,
            counters: Object.freeze({ ...this.counters }),
            lastError: this.lastError,
            reentryRejectedCount: this.counters.reentryRejectedCount,
            presenter: this.presenter?.getReport?.() ?? null,
        });
    }
    armDelay() {
        if (this.state.kind !== 'delay-armed' || this.delayHandle !== null)
            return;
        this.counters.delayArmCount += 1;
        const delayMs = this.configuration?.afterHomeDelayMs ?? 1_000;
        const targetAt = this.homeSettledAt + delayMs;
        this.scheduledPresentationAt = targetAt;
        const remainingMs = Math.max(0, targetAt - this.now());
        const captured = this.captureSession();
        this.delayHandle = setTimeout(() => {
            this.delayHandle = null;
            if (!this.matches(captured) || this.state.kind !== 'delay-armed') {
                this.counters.staleSessionResultCount += 1;
                return;
            }
            void this.prepareAndPresent(captured, 'literal-home-delay-complete');
        }, remainingMs);
    }
    async prepareAndPresent(captured, reason) {
        if (!this.matches(captured) || this.state.kind !== 'delay-armed')
            return;
        const configuration = this.configuration;
        if (!configuration) {
            this.fail('authority-not-configured');
            return;
        }
        this.counters.prepareStartCount += 1;
        this.transition('preparing', reason);
        let presenter = null;
        try {
            presenter = await configuration.createAndPreparePresenter({ ...captured, reason });
        }
        catch (error) {
            if (this.matches(captured))
                this.fail('presenter-preparation-threw', error);
            else {
                this.counters.staleSessionResultCount += 1;
                try {
                    presenter?.dispose();
                }
                catch { }
            }
            return;
        }
        if (!this.matches(captured) || this.state.kind !== 'preparing') {
            this.counters.staleSessionResultCount += 1;
            try {
                presenter?.dispose();
            }
            catch { }
            return;
        }
        if (!presenter || !presenter.isPrepared()) {
            try {
                presenter?.dispose();
            }
            catch { }
            this.fail('presenter-preparation-rejected');
            return;
        }
        this.presenter = presenter;
        this.counters.prepareResolveCount += 1;
        this.transition('ready', 'presenter-prepared-hidden');
        presenter.setInteractionSuspended(this.interactionSuspended, 'authority-before-commit');
        this.counters.presentationCommitAttemptCount += 1;
        const committed = presenter.commitPresentation();
        if (!committed || !presenter.isPresented() || !presenter.isPrepared() || !presenter.isInteractionReady()) {
            this.fail('atomic-presentation-commit-rejected');
            return;
        }
        this.counters.presentationCommitCount += 1;
        this.actualPresentationAt = this.now();
        this.transition('presented', 'atomic-presentation-committed');
        presenter.setInteractionSuspended(this.interactionSuspended, 'authority-after-commit');
        try {
            configuration.onPresented?.({
                ...captured,
                reason: 'atomic-presentation-committed',
                focusRequested: this.focusWhenPresented,
            });
        }
        catch (error) {
            this.recordNonFatalError('on-presented-callback-failed', error);
        }
        this.assertInvariants();
    }
    fail(reason, error) {
        this.lastError = error ? this.errorMessage(error) : reason;
        if (this.state.kind === 'delay-armed' || this.state.kind === 'preparing' || this.state.kind === 'ready')
            this.transition('failed', reason);
        try {
            this.presenter?.dispose();
        }
        catch { }
        this.presenter = null;
    }
    transition(kind, reason, override) {
        const from = this.state.kind;
        const legal = override?.forceFromOutside
            ? from === 'outside-session' && kind === 'awaiting-home-settled'
            : LEGAL_TRANSITIONS[from].includes(kind);
        if (!legal) {
            this.counters.illegalTransitionCount += 1;
            this.lastError = `illegal-transition:${from}->${kind}:${reason}`;
            return this.state;
        }
        this.state = Object.freeze({
            kind,
            sessionId: override?.sessionId ?? this.state.sessionId,
            sessionRevision: override?.sessionRevision ?? this.state.sessionRevision,
            generation: override?.generation ?? this.state.generation,
            transitionRevision: ++this.transitionRevision,
            changedAt: this.now(),
            reason,
        });
        try {
            this.configuration?.onStateChanged?.(this.state);
        }
        catch (error) {
            this.recordNonFatalError('state-observer-failed', error);
        }
        return this.state;
    }
    assertInvariants() {
        const presenter = this.presenter;
        const visible = !!presenter?.root?.visible;
        const valid = this.counters.delayArmCount <= 1
            && this.counters.prepareStartCount <= 1
            && this.counters.presentationCommitCount <= 1
            && (!visible || this.state.kind === 'presented')
            && (this.state.kind !== 'presented' || !!presenter?.isPrepared())
            && (this.state.kind !== 'presented' || !!presenter?.isInteractionReady());
        if (!valid) {
            this.counters.invariantFailureCount += 1;
            this.lastError = 'environmental-panel-lifecycle-invariant-failed';
            try {
                console.error('[JAM OS XR] Environmental panel lifecycle invariant failed.', this.getDiagnostics());
            }
            catch { }
        }
    }
    captureSession() {
        return Object.freeze({
            sessionId: this.state.sessionId,
            sessionRevision: this.state.sessionRevision,
            generation: this.state.generation,
        });
    }
    matches(value) {
        return value.sessionId === this.state.sessionId
            && value.sessionRevision === this.state.sessionRevision
            && value.generation === this.state.generation;
    }
    clearDelay() {
        if (this.delayHandle !== null)
            clearTimeout(this.delayHandle);
        this.delayHandle = null;
    }
    now() {
        return this.configuration?.now?.() ?? performance.now();
    }
    recordNonFatalError(reason, error) {
        this.lastError = `${reason}:${this.errorMessage(error)}`;
    }
    errorMessage(error) {
        return error instanceof Error ? error.message : String(error ?? 'unknown-error');
    }
    createCounters() {
        return {
            homeSettledEventCount: 0,
            homeSettledAcceptedCount: 0,
            duplicateHomeSettledCount: 0,
            invalidFinalEProofCount: 0,
            delayArmCount: 0,
            prepareStartCount: 0,
            prepareResolveCount: 0,
            presentationCommitAttemptCount: 0,
            presentationCommitCount: 0,
            completionCount: 0,
            focusRequestCount: 0,
            illegalTransitionCount: 0,
            staleSessionResultCount: 0,
            invariantFailureCount: 0,
            reentryRejectedCount: 0,
        };
    }
}
export const sharedXRExperienceModeSessionAuthority = new XRExperienceModeSessionAuthority();
