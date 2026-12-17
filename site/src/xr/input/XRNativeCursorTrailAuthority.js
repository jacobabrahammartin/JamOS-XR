/**
 * PASS69.269 — sole lifecycle owner for the XR native cursor trail.
 *
 * The adapter may appropriate/release XR session ownership, and the input
 * raycaster may announce whether it is actively delivering controller rays,
 * but neither decides trail presentation. The trail becomes active only when
 * all three authority-owned facts are true:
 *   1. the user preference is enabled;
 *   2. the native cursor owns the current immersive session; and
 *   3. XRInputRaycaster is actively delivering native-cursor input.
 */
export class XRNativeCursorTrailAuthority {
    trailMesh;
    onStateChange;
    preferenceEnabled;
    sessionOwnershipActive = false;
    inputRaycasterActive = false;
    active = false;
    disposed = false;
    transitionRevision = 0;
    preferenceCommitCount = 0;
    activationCommitCount = 0;
    deactivationCommitCount = 0;
    sampleAcceptedCount = 0;
    sampleRejectedCount = 0;
    lastReason = 'constructor';
    constructor(options = {}) {
        this.trailMesh = options.trailMesh ?? null;
        this.preferenceEnabled = options.preferenceEnabled !== false;
        this.onStateChange = options.onStateChange ?? null;
        this.trailMesh?.setVisible(false);
        this.publishState('constructor');
    }
    setPreferenceEnabled(enabled, reason = 'preference') {
        if (this.disposed)
            return false;
        // PASS69.277: default-on preferences may be disabled only by an explicit
        // Boolean false. Ignore malformed/missing values instead of coercing them.
        if (typeof enabled !== 'boolean') {
            this.reconcile(`${reason}:ignored-non-boolean`);
            return this.preferenceEnabled;
        }
        const next = enabled;
        if (this.preferenceEnabled === next) {
            this.reconcile(reason);
            return this.preferenceEnabled;
        }
        this.preferenceEnabled = next;
        this.preferenceCommitCount += 1;
        this.reconcile(reason);
        return this.preferenceEnabled;
    }
    setSessionOwnershipActive(active, reason = 'session-ownership') {
        if (this.disposed)
            return;
        const next = !!active;
        if (this.sessionOwnershipActive === next) {
            this.reconcile(reason);
            return;
        }
        this.sessionOwnershipActive = next;
        this.reconcile(reason);
    }
    setInputRaycasterActive(active, reason = 'input-raycaster') {
        if (this.disposed)
            return;
        const next = !!active;
        if (this.inputRaycasterActive === next) {
            this.reconcile(reason);
            return;
        }
        this.inputRaycasterActive = next;
        this.reconcile(reason);
    }
    isPreferenceEnabled() {
        return this.preferenceEnabled;
    }
    isActive() {
        return this.active;
    }
    pushSample(sample) {
        if (this.disposed || !this.active || !this.trailMesh) {
            this.sampleRejectedCount += 1;
            return false;
        }
        this.trailMesh.pushSemanticSample(sample);
        this.sampleAcceptedCount += 1;
        return true;
    }
    hasActivePoints() {
        return this.active && !!this.trailMesh?.hasActivePoints?.();
    }
    update(deltaSeconds) {
        if (this.disposed || !this.active || !this.trailMesh?.hasActivePoints?.())
            return;
        this.trailMesh.update(deltaSeconds);
    }
    clear(reason = 'clear') {
        if (this.disposed)
            return;
        this.trailMesh?.clear();
        this.publishState(reason);
    }
    getSnapshot() {
        return {
            preferenceEnabled: this.preferenceEnabled,
            sessionOwnershipActive: this.sessionOwnershipActive,
            inputRaycasterActive: this.inputRaycasterActive,
            active: this.active,
            transitionRevision: this.transitionRevision,
            preferenceCommitCount: this.preferenceCommitCount,
            activationCommitCount: this.activationCommitCount,
            deactivationCommitCount: this.deactivationCommitCount,
            sampleAcceptedCount: this.sampleAcceptedCount,
            sampleRejectedCount: this.sampleRejectedCount,
            lastReason: this.lastReason,
            trail: this.trailMesh?.getDiagnostics?.() ?? null,
        };
    }
    dispose(reason = 'dispose') {
        if (this.disposed)
            return;
        this.preferenceEnabled = false;
        this.sessionOwnershipActive = false;
        this.inputRaycasterActive = false;
        this.commitActive(false, reason);
        this.disposed = true;
    }
    reconcile(reason) {
        const shouldBeActive = this.preferenceEnabled
            && this.sessionOwnershipActive
            && this.inputRaycasterActive;
        this.commitActive(shouldBeActive, reason);
    }
    commitActive(active, reason) {
        const next = !!active;
        const changed = this.active !== next;
        this.active = next;
        this.lastReason = String(reason || 'unknown');
        this.trailMesh?.setVisible(next);
        if (!next)
            this.trailMesh?.clear();
        if (changed) {
            this.transitionRevision += 1;
            if (next)
                this.activationCommitCount += 1;
            else
                this.deactivationCommitCount += 1;
        }
        this.publishState(reason);
    }
    publishState(reason) {
        this.lastReason = String(reason || this.lastReason || 'unknown');
        try {
            this.onStateChange?.(this.getSnapshot());
        }
        catch { }
    }
}
