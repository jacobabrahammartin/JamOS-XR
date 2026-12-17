export const XR_CURSOR_HOVER_GLASS_EFFECT_EVENT = "jamos:xr-native-cursor-hover-glass";
/**
 * XR-only reusable presentation authority. Interaction owners acquire/release a
 * named glass-cursor request; XRNativeCursorSystem remains the sole material
 * owner and performs the actual fade.
 */
export class XRCursorHoverGlassEffect {
    owners = new Set();
    lastActive = false;
    activate(ownerId, reason = "activate") {
        const owner = String(ownerId ?? "").trim();
        if (!owner)
            return;
        const sizeBefore = this.owners.size;
        this.owners.add(owner);
        if (this.owners.size !== sizeBefore || !this.lastActive)
            this.publish(reason);
    }
    deactivate(ownerId, reason = "deactivate") {
        const owner = String(ownerId ?? "").trim();
        if (!owner)
            return;
        if (this.owners.delete(owner))
            this.publish(reason);
    }
    clear(reason = "clear") {
        if (this.owners.size < 1 && !this.lastActive)
            return;
        this.owners.clear();
        this.publish(reason);
    }
    isActive() {
        return this.owners.size > 0;
    }
    getSnapshot(reason = "snapshot") {
        return Object.freeze({
            active: this.isActive(),
            owners: Object.freeze(Array.from(this.owners).sort()),
            reason,
        });
    }
    publish(reason) {
        const snapshot = this.getSnapshot(reason);
        this.lastActive = snapshot.active;
        try {
            if (typeof window !== "undefined") {
                window.dispatchEvent(new CustomEvent(XR_CURSOR_HOVER_GLASS_EFFECT_EVENT, { detail: snapshot }));
            }
            globalThis.__JAMOS_XR_CURSOR_HOVER_GLASS_EFFECT__ = snapshot;
        }
        catch { }
    }
}
export const defaultXRCursorHoverGlassEffect = new XRCursorHoverGlassEffect();
export default defaultXRCursorHoverGlassEffect;
