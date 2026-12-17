/**
 * XR Projects video-only presentation state authority.
 *
 * This class deliberately owns no Object3D references and performs no transform
 * writes. It accepts semantic maximize/default intent, publishes one transition
 * generation, and waits for XRProjectMediaSurfacePresenter to commit or reject
 * the actual visible endpoint.
 */
export class XRProjectVideoMorphScaleController {
    phase = 'unbound';
    requestedMode = 'default';
    committedMode = 'default';
    stage = 'constructed';
    bound = false;
    eligible = false;
    spotlightBindingRevision = 0;
    transitionGeneration = 0;
    revision = 0;
    lastReason = 'constructed';
    disposed = false;
    listeners = new Set();
    subscribe(listener) {
        this.listeners.add(listener);
        listener(this.getSnapshot());
        return () => this.listeners.delete(listener);
    }
    acceptSpotlightBinding(bindingRevision, reason = 'spotlight-binding-accepted') {
        if (this.disposed)
            return;
        this.bound = true;
        this.eligible = false;
        this.spotlightBindingRevision = Math.max(0, Math.round(Number(bindingRevision) || 0));
        this.transitionGeneration += 1;
        this.requestedMode = 'default';
        this.committedMode = 'default';
        this.phase = 'default';
        this.stage = 'binding-accepted';
        this.publish(reason);
    }
    releaseSpotlightBinding(reason = 'spotlight-binding-released') {
        if (this.disposed)
            return;
        this.bound = false;
        this.eligible = false;
        this.transitionGeneration += 1;
        this.requestedMode = 'default';
        this.committedMode = 'default';
        this.phase = 'unbound';
        this.stage = 'binding-released';
        this.spotlightBindingRevision = 0;
        this.publish(reason);
    }
    setEligible(eligible, reason = 'eligibility-change') {
        if (this.disposed)
            return;
        const next = this.bound && !!eligible;
        if (this.eligible === next) {
            this.stage = 'retained';
            this.lastReason = reason;
            return;
        }
        this.eligible = next;
        this.stage = 'eligibility-changed';
        this.publish(reason);
    }
    requestMaximized(reason = 'maximize-requested') {
        if (this.disposed || !this.bound || !this.eligible || this.phase !== 'default') {
            this.stage = 'transition-rejected';
            this.publish(`${reason}:ineligible-or-not-default`);
            return false;
        }
        this.transitionGeneration += 1;
        this.requestedMode = 'maximized';
        this.phase = 'maximizing';
        this.stage = 'transition-requested';
        this.publish(reason);
        return true;
    }
    requestDefault(reason = 'default-requested') {
        if (this.disposed || !this.bound) {
            this.stage = 'transition-rejected';
            this.publish(`${reason}:unbound-or-disposed`);
            return false;
        }
        if (this.phase === 'default') {
            this.stage = 'retained';
            this.lastReason = `${reason}:already-default`;
            return true;
        }
        if (this.phase === 'restoring-default') {
            this.stage = 'retained';
            this.lastReason = `${reason}:already-restoring`;
            return true;
        }
        this.transitionGeneration += 1;
        this.requestedMode = 'default';
        this.phase = 'restoring-default';
        this.stage = 'transition-requested';
        this.publish(reason);
        return true;
    }
    /**
     * Confirms the existing first-stage front-stage maximize endpoint and opens
     * the automatic Apex Max lane. The same semantic transition generation is
     * retained so one accepted Maximize request owns both visual stages.
     */
    beginApexMaximizing(generation, reason = 'apex-maximizing-started') {
        if (this.disposed
            || !this.bound
            || this.phase !== 'maximizing'
            || generation !== this.transitionGeneration)
            return false;
        this.requestedMode = 'maximized';
        this.phase = 'apex-maximizing';
        this.stage = 'transition-requested';
        this.publish(reason);
        return true;
    }
    commitMaximized(generation, reason = 'maximized-committed') {
        if (this.disposed
            || !this.bound
            || (this.phase !== 'maximizing' && this.phase !== 'apex-maximizing')
            || generation !== this.transitionGeneration)
            return false;
        this.requestedMode = 'maximized';
        this.committedMode = 'maximized';
        this.phase = 'maximized';
        this.stage = 'transition-committed';
        this.publish(reason);
        return true;
    }
    commitDefault(generation, reason = 'default-committed') {
        if (this.disposed || !this.bound || generation !== this.transitionGeneration)
            return false;
        if (this.phase !== 'restoring-default' && this.phase !== 'default')
            return false;
        this.requestedMode = 'default';
        this.committedMode = 'default';
        this.phase = 'default';
        this.stage = 'transition-committed';
        this.publish(reason);
        return true;
    }
    rejectTransition(generation, reason = 'presentation-rejected') {
        if (this.disposed || generation !== this.transitionGeneration)
            return false;
        this.requestedMode = this.committedMode;
        this.phase = this.committedMode === 'maximized' ? 'maximized' : this.bound ? 'default' : 'unbound';
        this.stage = 'transition-rejected';
        this.publish(reason);
        return true;
    }
    interruptAndReset(reason = 'presentation-interrupted') {
        if (this.disposed)
            return;
        this.transitionGeneration += 1;
        this.requestedMode = 'default';
        this.committedMode = 'default';
        this.phase = this.bound ? 'default' : 'unbound';
        this.stage = 'transition-interrupted';
        this.publish(reason);
    }
    getSnapshot() {
        return Object.freeze({
            phase: this.phase,
            requestedMode: this.requestedMode,
            committedMode: this.committedMode,
            stage: this.stage,
            bound: this.bound,
            eligible: this.eligible,
            spotlightBindingRevision: this.spotlightBindingRevision,
            transitionGeneration: this.transitionGeneration,
            revision: this.revision,
            reason: this.lastReason,
        });
    }
    isMaximizedOrTransitioning() {
        return this.phase === 'maximized'
            || this.phase === 'maximizing'
            || this.phase === 'apex-maximizing'
            || this.phase === 'restoring-default';
    }
    dispose(reason = 'disposed') {
        if (this.disposed)
            return;
        this.disposed = true;
        this.bound = false;
        this.eligible = false;
        this.requestedMode = 'default';
        this.committedMode = 'default';
        this.phase = 'disposed';
        this.stage = 'disposed';
        this.transitionGeneration += 1;
        this.publish(reason);
        this.listeners.clear();
    }
    publish(reason) {
        this.lastReason = reason;
        this.revision += 1;
        const snapshot = this.getSnapshot();
        for (const listener of [...this.listeners]) {
            try {
                listener(snapshot);
            }
            catch { }
        }
    }
}
export default XRProjectVideoMorphScaleController;
