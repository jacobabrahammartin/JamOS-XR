export const XR_3D_GLOW_MODE_CHANGED_EVENT = 'jamos:xr-3d-glow-mode-change';
/**
 * PASS69.201 event-sourced 3D glow policy.
 *
 * The master switch masks every finite hover-glow actor and the immersive-rail
 * spotlight text presenter. The rail switch only masks rail-owned visuals.
 * Both preferences default to enabled and are intentionally session-local; no
 * frame polling or storage read is required to resolve the hot path.
 */
export class XR3DGlowModeAuthority {
    overallEnabled = true;
    immersiveCardRailEnabled = true;
    revision = 0;
    reason = 'PASS69.201-default-on';
    listeners = new Set();
    getSnapshot() {
        return Object.freeze({
            overallEnabled: this.overallEnabled,
            immersiveCardRailEnabled: this.immersiveCardRailEnabled,
            effectiveImmersiveCardRailEnabled: this.overallEnabled && this.immersiveCardRailEnabled,
            revision: this.revision,
            reason: this.reason,
        });
    }
    isScopeEnabled(scope = 'global') {
        if (!this.overallEnabled)
            return false;
        return scope !== 'immersive-card-rail' || this.immersiveCardRailEnabled;
    }
    setOverallEnabled(enabled, reason = 'set-overall') {
        const next = !!enabled;
        if (next === this.overallEnabled)
            return this.getSnapshot();
        this.overallEnabled = next;
        return this.commit(reason);
    }
    setImmersiveCardRailEnabled(enabled, reason = 'set-immersive-card-rail') {
        const next = !!enabled;
        if (next === this.immersiveCardRailEnabled)
            return this.getSnapshot();
        this.immersiveCardRailEnabled = next;
        return this.commit(reason);
    }
    toggleOverall(reason = 'toggle-overall') {
        return this.setOverallEnabled(!this.overallEnabled, reason);
    }
    toggleImmersiveCardRail(reason = 'toggle-immersive-card-rail') {
        return this.setImmersiveCardRailEnabled(!this.immersiveCardRailEnabled, reason);
    }
    subscribe(listener, emitCurrent = true) {
        this.listeners.add(listener);
        if (emitCurrent)
            listener(this.getSnapshot());
        return () => this.listeners.delete(listener);
    }
    commit(reason) {
        this.revision += 1;
        this.reason = String(reason || 'state-change');
        const snapshot = this.getSnapshot();
        for (const listener of Array.from(this.listeners)) {
            try {
                listener(snapshot);
            }
            catch { }
        }
        try {
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent(XR_3D_GLOW_MODE_CHANGED_EVENT, { detail: snapshot }));
            }
        }
        catch { }
        return snapshot;
    }
}
export const defaultXR3DGlowModeAuthority = new XR3DGlowModeAuthority();
