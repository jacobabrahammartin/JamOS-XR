import { XR_SECTIONAL_POST_BOOT_HOME_PRESENTATION, } from './XRSectionalDirectiveAuthoredGLBPresenter.js';
const clampDelay = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, Math.round(Number(value) || minimum)));
/** JAM OS semantic section-event coordinator. It is not a route authority. */
export class XRSectionalDirective3DTextCoordinator {
    runtime;
    presenter;
    sessionActive = false;
    sessionRevision = 0;
    presentationState = 'section-visible';
    presentationStateReason = 'constructor-default';
    desiredSection = null;
    displayedSection = null;
    postBootHomePhase = 'not-applicable';
    postBootHomeTimerPurpose = 'none';
    postBootHomeTimer = null;
    prewarmedHomePresentation = null;
    postBootHomeRevealDelayMs;
    postBootHomeHoldMs;
    postBootHomePrewarmCount = 0;
    postBootHomeFallbackCount = 0;
    postBootHomeStaleTimerRejections = 0;
    initialHomeTypingGateState = 'not-applicable';
    onInitialHomeTypingComplete;
    duplicateEventCount = 0;
    invalidEventCount = 0;
    transitionRequestCount = 0;
    deferredSectionRequestCount = 0;
    presentationStateRequestCount = 0;
    constructor(runtime, presenter, options = {}) {
        this.runtime = runtime;
        this.presenter = presenter;
        this.postBootHomeRevealDelayMs = clampDelay(options.postBootHomeRevealDelayMs ?? 480, 0, 10_000);
        this.postBootHomeHoldMs = clampDelay(options.postBootHomeHoldMs ?? 3_000, 250, 30_000);
        this.onInitialHomeTypingComplete = options.onInitialHomeTypingComplete ?? (() => undefined);
        this.runtime.updateActiveTiming({
            typingDelayMs: options.typingDelayMs ?? 45,
            untypingDelayMs: options.untypingDelayMs ?? 24,
        });
        this.runtime.setObserver({
            onSettled: (event) => this.onRuntimeSettled(event),
            onCleared: (event) => this.onRuntimeCleared(event),
        });
    }
    beginSession(initialSection, sessionRevision, initialPresentationState = 'section-visible', entryMode = 'normal-section') {
        this.cancelPostBootHomeTimer();
        this.sessionActive = true;
        this.sessionRevision = sessionRevision;
        this.presentationState = initialPresentationState;
        this.presentationStateReason = `session-begin:${initialPresentationState}`;
        this.desiredSection = null;
        this.displayedSection = null;
        this.prewarmedHomePresentation = null;
        this.postBootHomePhase = 'not-applicable';
        this.initialHomeTypingGateState = initialSection === 'home' ? 'pending' : 'not-applicable';
        this.runtime.beginSession(sessionRevision);
        const postBootHomeRequested = entryMode === 'post-boot-home' && initialSection === 'home';
        const postBootHomeCanOwn = postBootHomeRequested
            && initialPresentationState === 'section-visible'
            && this.presenter.hasPostBootHomePresentation;
        if (postBootHomeCanOwn) {
            this.desiredSection = 'home';
            this.presentationState = XR_SECTIONAL_POST_BOOT_HOME_PRESENTATION;
            this.presentationStateReason = 'session-begin:post-boot-home-awaiting-entry-complete';
            this.postBootHomePhase = 'awaiting-entry-complete';
            return;
        }
        if (postBootHomeRequested)
            this.postBootHomePhase = 'disposed';
        this.requestSection(initialSection);
    }
    confirmImmersiveEntryComplete(reason = 'xr-session-phase:immersed') {
        if (!this.sessionActive)
            return;
        if (this.postBootHomePhase !== 'awaiting-entry-complete') {
            this.duplicateEventCount += 1;
            return;
        }
        if (this.presentationState !== XR_SECTIONAL_POST_BOOT_HOME_PRESENTATION) {
            this.recoverToDefaultHome(`entry-complete-state-mismatch:${reason}`);
            return;
        }
        this.postBootHomePhase = 'reveal-delay';
        this.presentationStateReason = `post-boot-home:reveal-delay:${reason}`;
        this.schedulePostBootHomeTimer(this.postBootHomeRevealDelayMs, 'entry-delay', 'reveal-delay', () => this.startPostBootHomeTyping(reason));
    }
    exitToSection(from, to) {
        if (!this.sessionActive)
            return;
        if (from === to && this.desiredSection === to) {
            this.duplicateEventCount += 1;
            return;
        }
        this.requestSection(to);
    }
    confirmSectionEntry(section) {
        if (!this.sessionActive)
            return;
        if (this.desiredSection === section || this.displayedSection === section) {
            this.duplicateEventCount += 1;
            return;
        }
        this.requestSection(section);
    }
    requestInvisibleUntype(reason = 'playlist-opening') {
        if (!this.sessionActive)
            return;
        if (this.presentationState === 'invisible-untype') {
            this.duplicateEventCount += 1;
            return;
        }
        this.cancelPostBootHomeTimer();
        if (this.isPostBootHomePhaseActive())
            this.postBootHomePhase = 'untyping';
        this.presentationState = 'invisible-untype';
        this.presentationStateReason = reason;
        this.presentationStateRequestCount += 1;
        this.runtime.untypeToIdle(`invisible-untype:${reason}`);
    }
    requestSectionVisible(reason = 'playlist-closing') {
        if (!this.sessionActive)
            return;
        if (this.presentationState !== 'invisible-untype') {
            this.duplicateEventCount += 1;
            return;
        }
        this.presentationState = 'section-visible';
        this.presentationStateReason = reason;
        this.presentationStateRequestCount += 1;
        if (this.postBootHomePhase === 'untyping')
            return;
        const section = this.desiredSection;
        if (!section)
            return;
        this.startRuntimeTransition(section);
    }
    recordInvalidEvent() {
        this.invalidEventCount += 1;
    }
    setTypingDelayMs(typingDelayMs) {
        this.runtime.updateActiveTiming({ typingDelayMs });
    }
    setUntypingDelayMs(untypingDelayMs) {
        this.runtime.updateActiveTiming({ untypingDelayMs });
    }
    endSession() {
        this.cancelPostBootHomeTimer();
        this.sessionActive = false;
        this.sessionRevision += 1;
        this.presentationState = 'section-visible';
        this.presentationStateReason = 'session-ended';
        this.desiredSection = null;
        this.displayedSection = null;
        this.prewarmedHomePresentation = null;
        this.postBootHomePhase = 'not-applicable';
        this.initialHomeTypingGateState = 'not-applicable';
        this.runtime.endSession();
        this.presenter.hideAll();
    }
    getReport() {
        return {
            sessionActive: this.sessionActive,
            sessionRevision: this.sessionRevision,
            presentationState: this.presentationState,
            presentationStateReason: this.presentationStateReason,
            desiredSection: this.desiredSection,
            displayedSection: this.displayedSection,
            postBootHomePhase: this.postBootHomePhase,
            postBootHomeTimerPurpose: this.postBootHomeTimerPurpose,
            postBootHomeActiveTimerCount: this.postBootHomeTimer ? 1 : 0,
            postBootHomeRevealDelayMs: this.postBootHomeRevealDelayMs,
            postBootHomeHoldMs: this.postBootHomeHoldMs,
            postBootHomePrewarmCount: this.postBootHomePrewarmCount,
            postBootHomeFallbackCount: this.postBootHomeFallbackCount,
            postBootHomeStaleTimerRejections: this.postBootHomeStaleTimerRejections,
            initialHomeTypingGateState: this.initialHomeTypingGateState,
            duplicateEventCount: this.duplicateEventCount,
            invalidEventCount: this.invalidEventCount,
            transitionRequestCount: this.transitionRequestCount,
            deferredSectionRequestCount: this.deferredSectionRequestCount,
            presentationStateRequestCount: this.presentationStateRequestCount,
            runtime: this.runtime.getReport(),
        };
    }
    requestSection(section) {
        const runtimeRequested = this.runtime.getReport().requestedSection;
        if (this.desiredSection === section && runtimeRequested === section) {
            this.duplicateEventCount += 1;
            return;
        }
        if (this.presentationState === XR_SECTIONAL_POST_BOOT_HOME_PRESENTATION
            && this.desiredSection === 'home'
            && section === 'home') {
            this.duplicateEventCount += 1;
            return;
        }
        this.desiredSection = section;
        switch (this.presentationState) {
            case 'invisible-untype':
                this.deferredSectionRequestCount += 1;
                return;
            case XR_SECTIONAL_POST_BOOT_HOME_PRESENTATION:
                this.beginPostBootHomeUntype(`section-request:${section}`);
                return;
            case 'section-visible':
                if (this.postBootHomePhase === 'untyping') {
                    this.deferredSectionRequestCount += 1;
                    return;
                }
                this.startRuntimeTransition(section);
                return;
        }
    }
    startPostBootHomeTyping(reason) {
        if (!this.sessionActive)
            return;
        if (this.presentationState !== XR_SECTIONAL_POST_BOOT_HOME_PRESENTATION)
            return;
        if (this.postBootHomePhase !== 'reveal-delay')
            return;
        try {
            this.postBootHomePhase = 'typing';
            this.presentationStateReason = `post-boot-home:typing:${reason}`;
            this.transitionRequestCount += 1;
            this.runtime.transitionTo(this.presenter.getPostBootHomePresentation());
        }
        catch (error) {
            this.recoverToDefaultHome(`post-boot-home-start-failed:${this.errorMessage(error)}`);
        }
    }
    beginPostBootHomeUntype(reason) {
        this.cancelPostBootHomeTimer();
        if (!this.isPostBootHomePhaseActive()) {
            this.finishPostBootHomeHandoff(`already-disposed:${reason}`);
            return;
        }
        this.postBootHomePhase = 'untyping';
        this.presentationStateReason = `post-boot-home:untyping:${reason}`;
        this.runtime.untypeToIdle(`post-boot-home:${reason}`);
    }
    startRuntimeTransition(section) {
        this.transitionRequestCount += 1;
        const presentation = section === 'home' && this.prewarmedHomePresentation
            ? this.prewarmedHomePresentation
            : this.presenter.getPresentation(section);
        this.prewarmedHomePresentation = null;
        this.runtime.transitionTo(presentation);
    }
    onRuntimeSettled(event) {
        if (!this.sessionActive || event.sessionRevision !== this.sessionRevision)
            return;
        if (event.section === XR_SECTIONAL_POST_BOOT_HOME_PRESENTATION) {
            if (this.presentationState !== XR_SECTIONAL_POST_BOOT_HOME_PRESENTATION)
                return;
            if (this.postBootHomePhase !== 'typing')
                return;
            try {
                this.prewarmedHomePresentation = this.presenter.getPresentation('home');
                this.postBootHomePrewarmCount += 1;
                this.postBootHomePhase = 'holding';
                this.presentationStateReason = 'post-boot-home:typed-hold';
                this.schedulePostBootHomeTimer(this.postBootHomeHoldMs, 'typed-hold', 'holding', () => this.beginPostBootHomeUntype('typed-hold-complete'));
            }
            catch (error) {
                this.recoverToDefaultHome(`post-boot-home-prewarm-failed:${this.errorMessage(error)}`);
            }
            return;
        }
        if (this.presentationState !== 'section-visible')
            return;
        if (event.section !== this.desiredSection)
            return;
        this.displayedSection = event.section;
        if (event.section === 'home') {
            const literalHomeFinalEVisible = event.completionMarker === 'final-character-visible'
                && event.visibleCharacterCount === 4
                && event.totalCharacterCount === 4
                && event.finalCharacterIndex === 3
                && event.finalCharacterName === 'E_mesh'
                && event.finalCharacterVisible === true;
            if (!literalHomeFinalEVisible) {
                this.invalidEventCount += 1;
                return;
            }
            this.notifyInitialHomeTypingComplete('literal-home', 'literal-home-final-e-visible-runtime-settled', event);
        }
    }
    onRuntimeCleared(event) {
        if (!this.sessionActive || event.sessionRevision !== this.sessionRevision)
            return;
        if (this.postBootHomePhase === 'untyping') {
            this.postBootHomePhase = 'disposed';
            this.displayedSection = null;
            if (this.presentationState === 'invisible-untype') {
                this.presentationStateReason = event.reason;
                return;
            }
            this.finishPostBootHomeHandoff(event.reason);
            return;
        }
        if (this.presentationState === XR_SECTIONAL_POST_BOOT_HOME_PRESENTATION) {
            this.recoverToDefaultHome(`unexpected-post-boot-clear:${event.reason}`);
            return;
        }
        if (this.presentationState !== 'invisible-untype')
            return;
        this.displayedSection = null;
        this.presentationStateReason = event.reason;
    }
    finishPostBootHomeHandoff(reason) {
        this.cancelPostBootHomeTimer();
        this.postBootHomePhase = 'disposed';
        this.presentationState = 'section-visible';
        this.presentationStateReason = `post-boot-home:disposed:${reason}`;
        const target = this.desiredSection ?? 'home';
        try {
            this.startRuntimeTransition(target);
        }
        catch (error) {
            this.recoverToDefaultHome(`post-boot-home-handoff-failed:${this.errorMessage(error)}`);
        }
    }
    recoverToDefaultHome(reason) {
        this.cancelPostBootHomeTimer();
        this.postBootHomeFallbackCount += 1;
        this.postBootHomePhase = 'disposed';
        this.presentationState = 'section-visible';
        this.presentationStateReason = `post-boot-home:fallback:${reason}`;
        this.displayedSection = null;
        this.prewarmedHomePresentation = null;
        this.runtime.clearImmediate();
        const requestedTarget = this.desiredSection ?? 'home';
        this.desiredSection = requestedTarget;
        try {
            this.startRuntimeTransition(requestedTarget);
            return;
        }
        catch { }
        this.desiredSection = 'home';
        try {
            this.startRuntimeTransition('home');
        }
        catch {
            this.presenter.hideAll();
        }
    }
    notifyInitialHomeTypingComplete(kind, reason, proof) {
        if (this.initialHomeTypingGateState !== 'pending')
            return;
        this.initialHomeTypingGateState = 'completed';
        try {
            this.onInitialHomeTypingComplete({
                sessionRevision: this.sessionRevision,
                kind,
                reason,
                settledAt: proof.settledAt,
                completionMarker: 'literal-home-final-e-visible',
                literalWord: 'HOME',
                finalCharacter: 'E',
                finalCharacterName: 'E_mesh',
                finalCharacterIndex: 3,
                visibleCharacterCount: 4,
                totalCharacterCount: 4,
                finalCharacterVisible: true,
            });
        }
        catch {
            // The text runtime must remain authoritative even if an optional observer fails.
        }
    }
    schedulePostBootHomeTimer(delayMs, purpose, expectedPhase, callback) {
        this.cancelPostBootHomeTimer();
        const capturedSessionRevision = this.sessionRevision;
        this.postBootHomeTimerPurpose = purpose;
        this.postBootHomeTimer = setTimeout(() => {
            this.postBootHomeTimer = null;
            this.postBootHomeTimerPurpose = 'none';
            if (!this.sessionActive
                || capturedSessionRevision !== this.sessionRevision
                || this.postBootHomePhase !== expectedPhase) {
                this.postBootHomeStaleTimerRejections += 1;
                return;
            }
            callback();
        }, delayMs);
    }
    cancelPostBootHomeTimer() {
        if (this.postBootHomeTimer)
            clearTimeout(this.postBootHomeTimer);
        this.postBootHomeTimer = null;
        this.postBootHomeTimerPurpose = 'none';
    }
    isPostBootHomePhaseActive() {
        switch (this.postBootHomePhase) {
            case 'awaiting-entry-complete':
            case 'reveal-delay':
            case 'typing':
            case 'holding':
            case 'untyping':
                return true;
            case 'not-applicable':
            case 'disposed':
                return false;
        }
    }
    errorMessage(error) {
        return error instanceof Error ? error.message : String(error);
    }
}
