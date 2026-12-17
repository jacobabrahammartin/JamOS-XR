export const XR_SETTINGS = {
    playlist: {
        collapsedHeight: 0.105,
        expandedHeight: 0.42,
        width: 0.72,
        rowHeight: 0.062,
        visibleRows: 5,
        scrollbarWidth: 0.022,
        shellDepth: 0.01,
        contentInset: 0.022,
        placement: {
            distance: 0.76,
            heightOffset: -0.14,
            yawOffsetRadians: 0,
            smoothing: 11,
            anchorMode: 'shell-relative',
        },
    },
    focusGuide: {
        depthOffset: 0.018,
        glowOpacity: 0.17,
        ringOpacity: 0.92,
        pulseSpeed: 2.6,
        hoverScale: 1.04,
    },
    accessibility: {
        enabledByDefault: false,
        speechEnabledByDefault: true,
        hoverSpeechEnabledByDefault: true,
        focusDwellSeconds: 0.2,
        repeatCooldownMs: 700,
        highlightPadding: 0.018,
        highlightColor: 0x8ceffb,
        panelPlacement: {
            distance: 0.78,
            heightOffset: 0.06,
            yawOffsetRadians: 0.22,
            smoothing: 10,
            anchorMode: 'user-relative',
        },
    },
    scanningShield: {
        beamColor: 0x7ce7ff,
        beamOpacity: 0.9,
        beamThickness: 0.006,
        scanSpeed: 0.95,
        cornerRadius: 0.045,
        widthPadding: 0.012,
        heightPadding: 0.012,
    },
    agentShield: {
        transitionSharpness: 16,
        clearHoverOnLock: true,
    },
};
export class XRSettings {
    values;
    constructor(overrides = {}) {
        this.values = {
            playlist: { ...XR_SETTINGS.playlist, ...(overrides.playlist ?? {}), placement: { ...XR_SETTINGS.playlist.placement, ...(overrides.playlist?.placement ?? {}) } },
            focusGuide: { ...XR_SETTINGS.focusGuide, ...(overrides.focusGuide ?? {}) },
            accessibility: { ...XR_SETTINGS.accessibility, ...(overrides.accessibility ?? {}), panelPlacement: { ...XR_SETTINGS.accessibility.panelPlacement, ...(overrides.accessibility?.panelPlacement ?? {}) } },
            scanningShield: { ...XR_SETTINGS.scanningShield, ...(overrides.scanningShield ?? {}) },
            agentShield: { ...XR_SETTINGS.agentShield, ...(overrides.agentShield ?? {}) },
        };
    }
    clone() {
        return JSON.parse(JSON.stringify(this.values));
    }
}
