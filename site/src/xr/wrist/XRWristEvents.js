export const XR_WRIST_EVENT = Object.freeze({
    PHASE_CHANGED: 'phase-changed',
    SUMMON_GESTURE: 'summon-gesture',
    DISMISS_GESTURE: 'dismiss-gesture',
    MODE_SELECTED: 'mode-selected',
    READY_CHANGED: 'ready-changed',
});

export class XRWristEventChannel {
    constructor() {
        this.listeners = new Set();
        this.revision = 0;
    }

    subscribe(listener) {
        if (typeof listener !== 'function')
            throw new TypeError('[XRWristEvents] listener must be a function.');
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    emit(event) {
        const committed = Object.freeze({
            ...event,
            revision: ++this.revision,
        });
        for (const listener of Array.from(this.listeners)) {
            try {
                listener(committed);
            }
            catch { }
        }
        try {
            globalThis.dispatchEvent?.(new CustomEvent('jamos:xr-wrist-event', { detail: committed }));
            if (committed.type === XR_WRIST_EVENT.MODE_SELECTED) {
                globalThis.dispatchEvent?.(new CustomEvent('jamos:xr-wrist-mode-selected', { detail: committed }));
                const requestedMode = committed.requestedMode === 'ar' ? 'ar' : committed.requestedMode === 'vr' ? 'vr' : null;
                if (requestedMode)
                    globalThis.dispatchEvent?.(new CustomEvent(`jamos:xr-wrist-${requestedMode}-selected`, { detail: committed }));
            }
        }
        catch { }
        return committed;
    }
}

export const sharedXRWristEvents = new XRWristEventChannel();
