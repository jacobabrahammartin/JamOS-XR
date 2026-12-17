const DEFAULT_BLOCKERS = {
    experiencePromptVisible: false,
    videoModalOpen: false,
    tutorialActive: false,
    autonomousAgentActive: false,
    restoreHydrationActive: false,
    inputShieldActive: false,
    searchCardRailOpen: false,
};
function normalizeMode(raw) {
    if (raw === 'xr-browser-web' || raw === 'xr-vr' || raw === 'xr-ar')
        return raw;
    return 'web';
}
function normalizeBlockers(raw) {
    return { ...DEFAULT_BLOCKERS, ...(raw || {}) };
}
export class JamOSInputOwnershipDirector {
    ports;
    revision = 0;
    dirty = true;
    dirtyReason = 'constructed';
    snapshot = {
        mode: 'web',
        domain: 'none',
        browserCardRailEnabled: false,
        xrBrowserWebSurfaceEnabled: false,
        xrImmersiveInputEnabled: false,
        railActionsAllowed: false,
        modalActionsAllowed: false,
        blockers: { ...DEFAULT_BLOCKERS },
        rendererXRPresenting: false,
        lastReason: 'constructed',
        revision: 0,
    };
    constructor(ports) {
        this.ports = ports;
    }
    markDirty(reason) {
        this.dirty = true;
        this.dirtyReason = reason || this.dirtyReason;
    }
    syncIfDirty(reason) {
        if (!this.dirty)
            return this.snapshot;
        return this.sync(reason || this.dirtyReason);
    }
    sync(reason) {
        const mode = normalizeMode(this.ports.getMode());
        const rendererXRPresenting = !!this.ports.isRendererXRPresenting();
        const blockers = normalizeBlockers(this.ports.getBlockers());
        const isImmersiveMode = mode === 'xr-vr' || mode === 'xr-ar';
        const isXRBrowserWebMode = mode === 'xr-browser-web';
        const isPlainWebMode = mode === 'web';
        const xrImmersiveInputEnabled = isImmersiveMode &&
            rendererXRPresenting &&
            !blockers.restoreHydrationActive;
        const xrBrowserWebSurfaceEnabled = isXRBrowserWebMode &&
            !isImmersiveMode &&
            !rendererXRPresenting &&
            !xrImmersiveInputEnabled;
        const browserCardRailEnabled = (isPlainWebMode || isXRBrowserWebMode) &&
            !isImmersiveMode &&
            !rendererXRPresenting;
        const modalActionsAllowed = xrBrowserWebSurfaceEnabled && blockers.experiencePromptVisible;
        const railActionsAllowed = browserCardRailEnabled &&
            !blockers.experiencePromptVisible &&
            !blockers.videoModalOpen &&
            !blockers.tutorialActive &&
            !blockers.autonomousAgentActive &&
            !blockers.restoreHydrationActive &&
            !blockers.inputShieldActive &&
            !blockers.searchCardRailOpen;
        const domain = xrImmersiveInputEnabled
            ? 'immersive-xr'
            : modalActionsAllowed
                ? 'xr-browser-web-modal'
                : xrBrowserWebSurfaceEnabled
                    ? 'xr-browser-web-rail'
                    : browserCardRailEnabled
                        ? 'browser-rail'
                        : 'none';
        const snapshot = {
            mode,
            domain,
            browserCardRailEnabled,
            xrBrowserWebSurfaceEnabled,
            xrImmersiveInputEnabled,
            railActionsAllowed,
            modalActionsAllowed,
            blockers,
            rendererXRPresenting,
            lastReason: reason || 'sync',
            revision: ++this.revision,
        };
        this.apply(snapshot);
        this.assertInvariants(snapshot);
        this.snapshot = snapshot;
        this.dirty = false;
        this.dirtyReason = reason || this.dirtyReason;
        return snapshot;
    }
    getSnapshot() {
        return this.snapshot;
    }
    getReport() {
        return this.snapshot;
    }
    apply(snapshot) {
        const reason = snapshot.lastReason;
        // Losing lanes are disabled before winning lanes are enabled. This prevents
        // a one-frame state where xr-browser-web surface input and immersive input
        // both believe they own controller navigation.
        if (!snapshot.xrImmersiveInputEnabled)
            this.ports.setXRImmersiveInputEnabled(false, reason);
        if (!snapshot.xrBrowserWebSurfaceEnabled)
            this.ports.setXRBrowserWebSurfaceEnabled(false, reason);
        if (!snapshot.browserCardRailEnabled)
            this.ports.setBrowserCardRailEnabled(false, reason);
        if (snapshot.browserCardRailEnabled)
            this.ports.setBrowserCardRailEnabled(true, reason);
        if (snapshot.xrBrowserWebSurfaceEnabled)
            this.ports.setXRBrowserWebSurfaceEnabled(true, reason);
        if (snapshot.xrImmersiveInputEnabled)
            this.ports.setXRImmersiveInputEnabled(true, reason);
        this.ports.setBrowserRailActionsAllowed?.(snapshot.railActionsAllowed, reason);
        this.ports.setXRBrowserWebRailActionsAllowed?.(snapshot.railActionsAllowed, reason);
        this.ports.setXRBrowserWebModalActionsAllowed?.(snapshot.modalActionsAllowed, reason);
    }
    assertInvariants(snapshot) {
        if (snapshot.xrBrowserWebSurfaceEnabled && snapshot.xrImmersiveInputEnabled) {
            this.ports.setXRBrowserWebSurfaceEnabled(false, 'invariant:xr-browser-web-vs-immersive');
            this.ports.onInvariantViolation?.('[JamOSInputOwnership] XR-browser-web surface input and immersive XR input cannot both be enabled.', snapshot);
        }
    }
}
