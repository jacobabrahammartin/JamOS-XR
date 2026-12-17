/**
 * PASS69.271 — sole lifecycle owner for native-cursor ripple VFX.
 *
 * JamOSXRAdapter may appropriate/release the immersive session, while
 * XRInputRaycaster reports whether it is delivering native-cursor samples.
 * Neither layer decides ripple visibility or emission. The ripple authority
 * resolves presentation from the same three facts as the trail authority.
 */
export class XRNativeCursorRippleAuthority {
    rippleField;
    available;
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
    rippleAcceptedCount = 0;
    rippleRejectedCount = 0;
    updateCount = 0;
    lastReason = 'constructor';
    constructor(options = {}) {
        this.rippleField = options.rippleField ?? null;
        this.available = options.available !== false;
        // PASS69.282: ripple is default-off. It only starts enabled when a caller
        // explicitly opts in and the runtime feature-availability gate is open.
        this.preferenceEnabled = this.available && options.preferenceEnabled === true;
        this.onStateChange = options.onStateChange ?? null;
        this.rippleField?.setVisible(false);
        this.publishState('constructor');
    }
    setPreferenceEnabled(enabled, reason = 'preference') {
        if (this.disposed)
            return false;
        // Malformed/missing values never mutate preference state.
        if (typeof enabled !== 'boolean') {
            this.reconcile(`${reason}:ignored-non-boolean`);
            return this.preferenceEnabled;
        }
        const next = this.available && enabled === true;
        if (this.preferenceEnabled !== next) {
            this.preferenceEnabled = next;
            this.preferenceCommitCount += 1;
        }
        this.reconcile(reason);
        return this.preferenceEnabled;
    }
    setSessionOwnershipActive(active, reason = 'session-ownership') {
        if (this.disposed)
            return;
        this.sessionOwnershipActive = !!active;
        this.reconcile(reason);
    }
    setInputRaycasterActive(active, reason = 'input-raycaster') {
        if (this.disposed)
            return;
        this.inputRaycasterActive = !!active;
        this.reconcile(reason);
    }
    isPreferenceEnabled() { return this.preferenceEnabled; }
    isActive() { return this.active; }
    emit(event) {
        if (this.disposed || !this.active || !this.rippleField) {
            this.rippleRejectedCount += 1;
            return false;
        }
        this.rippleField.emitRipple(event);
        this.rippleAcceptedCount += 1;
        return true;
    }
    hasActiveWork() {
        return this.active && !!this.rippleField?.hasActiveWork?.();
    }
    update(deltaSeconds, elapsedSeconds) {
        if (this.disposed || !this.active || !this.rippleField?.hasActiveWork?.())
            return;
        this.rippleField.update(deltaSeconds, elapsedSeconds);
        this.updateCount += 1;
    }
    clear(reason = 'clear') {
        if (this.disposed)
            return;
        this.rippleField?.clear();
        this.publishState(reason);
    }
    getSnapshot() {
        return {
            available: this.available,
            preferenceEnabled: this.preferenceEnabled,
            sessionOwnershipActive: this.sessionOwnershipActive,
            inputRaycasterActive: this.inputRaycasterActive,
            active: this.active,
            transitionRevision: this.transitionRevision,
            preferenceCommitCount: this.preferenceCommitCount,
            activationCommitCount: this.activationCommitCount,
            deactivationCommitCount: this.deactivationCommitCount,
            rippleAcceptedCount: this.rippleAcceptedCount,
            rippleRejectedCount: this.rippleRejectedCount,
            updateCount: this.updateCount,
            lastReason: this.lastReason,
            field: this.rippleField?.getDiagnostics?.() ?? null,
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
        this.commitActive(this.available && this.preferenceEnabled && this.sessionOwnershipActive && this.inputRaycasterActive, reason);
    }
    commitActive(active, reason) {
        const next = !!active;
        const changed = this.active !== next;
        this.active = next;
        this.lastReason = String(reason || 'unknown');
        this.rippleField?.setVisible(next);
        if (!next)
            this.rippleField?.clear();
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
