/**
 * Finite event scheduler for transitions that must not occupy the XR frame lane.
 * It owns no RAF, has no recurring timer, and releases every handle at settle.
 */
export class XRFiniteEventKeyframeScheduler {
    handles = new Set();
    scheduleEvent(delayMs, command) {
        const handle = setTimeout(() => {
            this.handles.delete(handle);
            command();
        }, Math.max(0, delayMs));
        this.handles.add(handle);
    }
    cancel() {
        this.handles.forEach((handle) => clearTimeout(handle));
        this.handles.clear();
    }
    getScheduledCount() {
        return this.handles.size;
    }
}
