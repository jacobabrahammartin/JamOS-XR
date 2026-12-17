export class JamOSWebAdapter {
    opts;
    enabled = false;
    lastEnabledMode = null;
    constructor(opts) {
        this.opts = opts;
    }
    isEnabled() { return this.enabled; }
    enable() {
        const wasEnabled = this.enabled;
        this.enabled = true;
        try {
            const nextMode = this.syncBrowserOwnershipMode();
            this.opts.setWebInputEnabled?.(nextMode === 'xr-browser-web');
            if (!wasEnabled)
                this.opts.startWebLoop();
            this.opts.developerPanelRuntime?.updateIncidentContext({ mode: this.opts.modeGate.getMode() });
        }
        catch (error) {
            this.opts.developerPanelRuntime?.reportIncident({
                severity: 'error',
                category: 'app-reported',
                message: 'JamOSWebAdapter enable failed',
                error,
                phase: this.opts.developerPanelRuntime?.getSessionPhase?.() ?? 'unknown',
                raw: { source: 'JamOSWebAdapter.enable' },
            });
            throw error;
        }
    }
    disable() {
        const wasEnabled = this.enabled;
        this.enabled = false;
        try {
            if (wasEnabled)
                this.opts.stopWebLoop();
            this.lastEnabledMode = null;
            this.opts.setWebInputEnabled?.(false);
            this.opts.resetWebInput?.();
            this.opts.layoutRuntime?.setContext(this.opts.getLayoutContext?.() ?? {
                isImmersiveXR: false,
                isXRBrowserWeb: false,
            });
        }
        catch (error) {
            this.opts.developerPanelRuntime?.reportIncident({
                severity: 'error',
                category: 'app-reported',
                message: 'JamOSWebAdapter disable failed',
                error,
                phase: this.opts.developerPanelRuntime?.getSessionPhase?.() ?? 'unknown',
                raw: { source: 'JamOSWebAdapter.disable' },
            });
            throw error;
        }
    }
    update(dt, nowMs) {
        if (!this.enabled)
            return;
        try {
            this.syncBrowserOwnershipMode();
            this.opts.updateWebInput?.(dt, nowMs);
        }
        catch (error) {
            this.opts.developerPanelRuntime?.reportIncident({
                severity: 'warning',
                category: 'app-reported',
                message: 'JamOSWebAdapter update failed',
                error,
                phase: this.opts.developerPanelRuntime?.getSessionPhase?.() ?? 'unknown',
                raw: { source: 'JamOSWebAdapter.update' },
            });
        }
    }
    syncBrowserOwnershipMode() {
        const layoutContext = this.opts.getLayoutContext?.() ?? {
            isImmersiveXR: false,
            isXRBrowserWeb: false,
        };
        const nextMode = layoutContext.isXRBrowserWeb ? 'xr-browser-web' : 'web';
        if (this.opts.modeGate.isImmersiveXR()) {
            this.opts.layoutRuntime?.setContext(layoutContext);
            return nextMode;
        }
        if (this.lastEnabledMode !== nextMode || this.opts.modeGate.getMode() !== nextMode) {
            this.opts.modeGate.setMode(nextMode);
            this.opts.core.setMode(nextMode);
            this.opts.gateRegistry.setMode(nextMode);
            this.lastEnabledMode = nextMode;
        }
        this.opts.layoutRuntime?.setContext(layoutContext);
        return nextMode;
    }
}
