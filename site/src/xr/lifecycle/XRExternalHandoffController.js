function runtimeNow() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function safeHttpsUrl(href) {
    try {
        const base = typeof window !== 'undefined' ? window.location.href : 'https://localhost/';
        const url = new URL(String(href ?? ''), base);
        return url.protocol === 'https:' ? url.href : null;
    }
    catch {
        return null;
    }
}

/**
 * Expected OS/browser interruption authority for external Contact links.
 * It never owns WebXR session teardown/recreation. request() performs the real
 * window.open synchronously before returning so controller activation remains
 * directly associated with the host-browser request.
 */
export class XRExternalHandoffController {
    constructor(options = {}) {
        this.onBeforeRequest = options.onBeforeRequest ?? (() => {});
        this.onCommitStagedPreview = options.onCommitStagedPreview ?? (() => {});
        this.onStateChange = options.onStateChange ?? (() => {});
        this.noVisibilityGraceMs = Math.max(250, Number(options.noVisibilityGraceMs) || 700);
        this.stableFramesRequired = Math.max(1, Math.round(Number(options.stableFramesRequired) || 2));
        this.state = 'idle';
        this.revision = 0;
        this.href = null;
        this.source = null;
        this.stagedPreview = null;
        this.requestedAt = 0;
        this.suspendedAt = 0;
        this.resumedAt = 0;
        this.committedAt = 0;
        this.graceDeadlineAt = 0;
        this.stableFrames = 0;
        this.hadVisibilityInterruption = false;
        this.xrVisibilityBefore = null;
        this.xrVisibilityAfter = null;
        this.lastCancelReason = null;
        this.lastCommitReason = null;
        this.lastOpenError = null;
        this.lastBeforeRequestError = null;
        this.lastStateChangeError = null;
        this.lastWindowOpenReturnWasNull = null;
        this.heavyRepairRequired = null;
        this.resumeDurationMs = null;
    }

    request({ href, source = 'external-link', stagedPreview = null, xrVisibilityState = 'visible' } = {}) {
        const safeHref = safeHttpsUrl(href);
        if (!safeHref)
            return { accepted: false, reason: 'invalid-or-non-https-url', revision: this.revision };
        if (this.isActive())
            this.cancel('superseded-by-new-external-handoff');
        const now = runtimeNow();
        const revision = ++this.revision;
        this.state = 'armed';
        this.href = safeHref;
        this.source = String(source || 'external-link');
        this.stagedPreview = stagedPreview ?? null;
        this.requestedAt = now;
        this.suspendedAt = 0;
        this.resumedAt = 0;
        this.committedAt = 0;
        this.graceDeadlineAt = now + this.noVisibilityGraceMs;
        this.stableFrames = 0;
        this.hadVisibilityInterruption = false;
        this.xrVisibilityBefore = String(xrVisibilityState ?? 'visible');
        this.xrVisibilityAfter = null;
        this.lastCancelReason = null;
        this.lastCommitReason = null;
        this.lastOpenError = null;
        this.lastBeforeRequestError = null;
        this.lastStateChangeError = null;
        this.lastWindowOpenReturnWasNull = null;
        this.heavyRepairRequired = null;
        this.resumeDurationMs = null;
        try {
            this.onBeforeRequest({ revision, href: safeHref, source: this.source, stagedPreview: this.stagedPreview });
        }
        catch (error) {
            // Cleanup is best-effort. It must never prevent the user-activation-
            // synchronous browser request from reaching window.open().
            this.lastBeforeRequestError = error instanceof Error ? error.message : String(error ?? 'onBeforeRequest failed');
        }
        this.transition('requested', 'external-window-open-requested');
        try {
            // Critical invariant: no await or promise boundary occurs before this call.
            // noopener/noreferrer intentionally prevents the destination from receiving
            // a window.opener relationship back into Jam OS.
            const result = window.open(safeHref, '_blank', 'noopener,noreferrer');
            this.lastWindowOpenReturnWasNull = result == null;
        }
        catch (error) {
            this.lastOpenError = error instanceof Error ? error.message : String(error ?? 'window.open failed');
        }
        return { accepted: true, revision, href: safeHref, state: this.state };
    }

    handleVisibilityState({ state, interrupted, previousState = null } = {}) {
        if (!this.isActive())
            return false;
        const nextState = String(state ?? 'visible');
        this.xrVisibilityAfter = nextState;
        if (interrupted) {
            if (this.state === 'requested' || this.state === 'armed' || this.state === 'resuming' || this.state === 'commit-pending') {
                this.hadVisibilityInterruption = true;
                this.suspendedAt = runtimeNow();
                this.stableFrames = 0;
                this.transition('suspended', `xr-visibility-${nextState}`);
                return true;
            }
            return this.state === 'suspended';
        }
        if (this.hadVisibilityInterruption && (this.state === 'suspended' || this.state === 'requested')) {
            this.resumedAt = runtimeNow();
            this.stableFrames = 0;
            this.transition('resuming', `xr-visibility-resumed:${previousState ?? 'interrupted'}->${nextState}`);
            return true;
        }
        return this.isActive();
    }

    update(nowInput = runtimeNow(), { immersiveVisible = true } = {}) {
        if (!this.isActive())
            return false;
        const now = Number(nowInput) || runtimeNow();
        if (this.state === 'requested' && !this.hadVisibilityInterruption && immersiveVisible && now >= this.graceDeadlineAt) {
            this.transition('commit-pending', 'no-xr-visibility-interruption-grace-elapsed');
        }
        if (this.state === 'resuming') {
            if (!immersiveVisible) {
                this.stableFrames = 0;
                return true;
            }
            this.stableFrames += 1;
            if (this.stableFrames >= this.stableFramesRequired)
                this.transition('commit-pending', 'stable-xr-frames-after-resume');
        }
        if (this.state === 'commit-pending' && immersiveVisible) {
            const stagedPreview = this.stagedPreview;
            const context = {
                revision: this.revision,
                href: this.href,
                source: this.source,
                hadVisibilityInterruption: this.hadVisibilityInterruption,
                requestedAt: this.requestedAt,
                suspendedAt: this.suspendedAt || null,
                resumedAt: this.resumedAt || null,
                stableFrames: this.stableFrames,
            };
            this.transition('committing', 'commit-staged-preview');
            this.committedAt = now;
            this.lastCommitReason = this.hadVisibilityInterruption
                ? 'post-resume-stable-frame-commit'
                : 'no-visibility-interruption-grace-commit';
            try {
                this.onCommitStagedPreview(stagedPreview, context);
            }
            finally {
                this.clearActiveTransaction('commit-complete');
            }
            return true;
        }
        return true;
    }

    setResumeRepairOutcome({ heavyRepairRequired = false, resumeDurationMs = null } = {}) {
        if (!this.isActive())
            return;
        this.heavyRepairRequired = !!heavyRepairRequired;
        this.resumeDurationMs = Number.isFinite(Number(resumeDurationMs)) ? Number(resumeDurationMs) : null;
    }

    cancel(reason = 'cancelled') {
        if (!this.isActive())
            return false;
        this.lastCancelReason = String(reason || 'cancelled');
        this.transition('cancelled', this.lastCancelReason);
        this.clearActiveTransaction(this.lastCancelReason);
        return true;
    }

    isActive() {
        return this.state !== 'idle' && this.state !== 'cancelled';
    }

    isExpectedInterruptionActive() {
        return this.isActive() && (this.state === 'armed'
            || this.state === 'requested'
            || this.state === 'suspended'
            || this.state === 'resuming'
            || this.state === 'commit-pending'
            || this.state === 'committing');
    }

    transition(nextState, reason) {
        const previousState = this.state;
        this.state = nextState;
        this.lastTransitionReason = reason;
        try {
            this.onStateChange({
                previousState,
                state: nextState,
                reason,
                revision: this.revision,
                source: this.source,
            });
        }
        catch (error) {
            this.lastStateChangeError = error instanceof Error ? error.message : String(error ?? 'onStateChange failed');
        }
    }

    clearActiveTransaction(reason) {
        const completed = {
            revision: this.revision,
            href: this.href,
            source: this.source,
            stagedPreview: this.stagedPreview,
            requestedAt: this.requestedAt,
            suspendedAt: this.suspendedAt || null,
            resumedAt: this.resumedAt || null,
            committedAt: this.committedAt || null,
            hadVisibilityInterruption: this.hadVisibilityInterruption,
            xrVisibilityBefore: this.xrVisibilityBefore,
            xrVisibilityAfter: this.xrVisibilityAfter,
            resumeDurationMs: this.resumeDurationMs,
            heavyRepairRequired: this.heavyRepairRequired,
            windowOpenReturnWasNull: this.lastWindowOpenReturnWasNull,
            openError: this.lastOpenError,
            beforeRequestError: this.lastBeforeRequestError,
            stateChangeError: this.lastStateChangeError,
            completionReason: reason,
        };
        this.lastCompletedTransaction = completed;
        this.state = 'idle';
        this.href = null;
        this.source = null;
        this.stagedPreview = null;
        this.graceDeadlineAt = 0;
        this.stableFrames = 0;
        this.hadVisibilityInterruption = false;
        try {
            this.onStateChange({ previousState: 'committing-or-active', state: 'idle', reason, revision: this.revision });
        }
        catch (error) {
            this.lastStateChangeError = error instanceof Error ? error.message : String(error ?? 'onStateChange failed');
        }
    }

    getDiagnostics() {
        const now = runtimeNow();
        return {
            owner: 'XRExternalHandoffController',
            state: this.state,
            revision: this.revision,
            source: this.source,
            href: this.href,
            stagedPreview: this.stagedPreview,
            requestedAt: this.requestedAt || null,
            suspendedAt: this.suspendedAt || null,
            resumedAt: this.resumedAt || null,
            committedAt: this.committedAt || null,
            activeDurationMs: this.requestedAt && this.isActive() ? Math.max(0, now - this.requestedAt) : 0,
            hadVisibilityInterruption: this.hadVisibilityInterruption,
            xrVisibilityBefore: this.xrVisibilityBefore,
            xrVisibilityAfter: this.xrVisibilityAfter,
            stableFrames: this.stableFrames,
            stableFramesRequired: this.stableFramesRequired,
            noVisibilityGraceMs: this.noVisibilityGraceMs,
            heavyRepairRequired: this.heavyRepairRequired,
            resumeDurationMs: this.resumeDurationMs,
            lastWindowOpenReturnWasNull: this.lastWindowOpenReturnWasNull,
            lastOpenError: this.lastOpenError,
            lastBeforeRequestError: this.lastBeforeRequestError,
            lastStateChangeError: this.lastStateChangeError,
            lastCancelReason: this.lastCancelReason,
            lastCommitReason: this.lastCommitReason,
            lastTransitionReason: this.lastTransitionReason,
            lastCompletedTransaction: this.lastCompletedTransaction ?? null,
        };
    }
}
