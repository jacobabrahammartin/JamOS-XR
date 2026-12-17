import { XR_SETTINGS } from './XRSettings.js';
export class XRAgentInputShield {
    rail;
    settings;
    reasons = new Set();
    locked = false;
    constructor(rail, settings = {}) {
        this.rail = rail;
        this.settings = {
            ...XR_SETTINGS,
            ...(settings ?? {}),
            agentShield: { ...XR_SETTINGS.agentShield, ...(settings.agentShield ?? {}) },
        };
    }
    acquire(reason = 'agent') {
        this.reasons.add(reason);
        this.sync();
    }
    release(reason = 'agent') {
        this.reasons.delete(reason);
        this.sync();
    }
    clear() {
        this.reasons.clear();
        this.sync();
    }
    isLocked() {
        return this.locked;
    }
    sync() {
        const next = this.reasons.size > 0;
        if (next === this.locked)
            return;
        this.locked = next;
        this.rail.setInputLocked?.(next);
        this.rail.setXRInputLock?.(next);
        if (next && this.settings.agentShield.clearHoverOnLock)
            this.rail.clearXRHover?.();
    }
}
