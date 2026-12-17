/**
 * Tiny synchronous channel shared by the XR playlist UI and media transport.
 * There are no DOM events, queues, polling loops, or per-frame dispatches.
 */
export class XRSpatialPlaylistEventChannel {
    retained = new Map();
    deliveryErrorCount = 0;
    lastDeliveryError = null;
    listeners = new Map();
    on(type, listener) {
        let listeners = this.listeners.get(type);
        if (!listeners) {
            listeners = new Set();
            this.listeners.set(type, listeners);
        }
        listeners.add(listener);
        const retained = this.retained.get(type);
        if (retained) {
            try {
                listener(retained);
            }
            catch (error) {
                this.recordDeliveryError(error);
            }
        }
        return () => this.off(type, listener);
    }
    off(type, listener) {
        const listeners = this.listeners.get(type);
        listeners?.delete(listener);
        if (listeners?.size === 0)
            this.listeners.delete(type);
    }
    emit(event) {
        if (event.type === 'catalog-changed' || event.type === 'now-playing-changed' || event.type === 'presentation-state-changed') {
            this.retained.set(event.type, event);
        }
        const listeners = this.listeners.get(event.type);
        if (!listeners?.size)
            return;
        for (const listener of Array.from(listeners)) {
            try {
                listener(event);
            }
            catch (error) {
                this.recordDeliveryError(error);
            }
        }
    }
    recordDeliveryError(error) {
        this.deliveryErrorCount += 1;
        this.lastDeliveryError = error instanceof Error ? error.message : String(error);
    }
    clear() {
        this.listeners.clear();
        this.retained.clear();
        this.deliveryErrorCount = 0;
        this.lastDeliveryError = null;
    }
    getReport() {
        return {
            authority: 'XRSpatialPlaylistEventChannel',
            delivery: 'synchronous-event-only',
            retainedTypes: Array.from(this.retained.keys()),
            deliveryErrorCount: this.deliveryErrorCount,
            lastDeliveryError: this.lastDeliveryError,
            listenerCounts: Object.fromEntries(Array.from(this.listeners.entries()).map(([type, listeners]) => [type, listeners.size])),
        };
    }
}
