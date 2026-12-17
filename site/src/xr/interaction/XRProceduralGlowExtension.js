import * as THREE from 'three';
const GLOW_SETTLE_EPSILON = 0.0025;
const GLOW_DAMPING = 18;
/**
 * Event-driven glow support for runtime-generated XR objects.
 *
 * This authority never creates meshes, helper panels, shells, contours, or
 * hit surfaces. It registers known materials once and raises their existing
 * color/opacity channels only while a finite hover transition is active.
 */
export class XRProceduralGlowExtension {
    actors = new Map();
    enabled = true;
    registerActor(key, channels) {
        const normalizedKey = String(key || '').trim();
        if (!normalizedKey)
            return;
        const registered = [];
        for (const descriptor of channels) {
            const material = descriptor.material;
            if (!material)
                continue;
            const color = material.color instanceof THREE.Color ? material.color.clone() : null;
            const opacity = Number.isFinite(material.opacity) ? Number(material.opacity) : 1;
            registered.push({
                material,
                baseColor: color,
                baseOpacity: opacity,
                manageOpacity: descriptor.opacityBoost != null || descriptor.minOpacity != null || descriptor.maxOpacity != null,
                colorBoost: Math.max(0, Number(descriptor.colorBoost ?? 0)),
                opacityBoost: Math.max(0, Number(descriptor.opacityBoost ?? 0)),
                minOpacity: THREE.MathUtils.clamp(Number(descriptor.minOpacity ?? 0), 0, 1),
                maxOpacity: THREE.MathUtils.clamp(Number(descriptor.maxOpacity ?? 1), 0, 1),
            });
        }
        this.actors.set(normalizedKey, {
            key: normalizedKey,
            channels: registered,
            weight: 0,
            target: 0,
        });
        this.applyActor(this.actors.get(normalizedKey));
    }
    unregisterActor(key) {
        const actor = this.actors.get(String(key || '').trim());
        if (!actor)
            return;
        actor.weight = 0;
        actor.target = 0;
        this.applyActor(actor);
        this.actors.delete(actor.key);
    }
    clearActors() {
        for (const actor of this.actors.values()) {
            actor.weight = 0;
            actor.target = 0;
            this.applyActor(actor);
        }
        this.actors.clear();
    }
    setEnabled(enabled) {
        const next = !!enabled;
        if (next === this.enabled)
            return false;
        this.enabled = next;
        return true;
    }
    setHovered(key, hovered) {
        const actor = this.actors.get(String(key || '').trim());
        if (!actor)
            return false;
        const next = hovered ? 1 : 0;
        if (actor.target === next)
            return false;
        actor.target = next;
        return true;
    }
    clearHovered(immediate = false) {
        let changed = false;
        for (const actor of this.actors.values()) {
            if (actor.target !== 0 || actor.weight !== 0)
                changed = true;
            actor.target = 0;
            if (immediate) {
                actor.weight = 0;
                this.applyActor(actor);
            }
        }
        return changed;
    }
    hasActiveFrameWork() {
        for (const actor of this.actors.values()) {
            const effectiveTarget = this.enabled ? actor.target : 0;
            if (Math.abs(actor.weight - effectiveTarget) > GLOW_SETTLE_EPSILON)
                return true;
        }
        return false;
    }
    update(dt) {
        const safeDt = Math.max(0, Math.min(0.1, Number(dt) || 0));
        for (const actor of this.actors.values()) {
            const effectiveTarget = this.enabled ? actor.target : 0;
            actor.weight = THREE.MathUtils.damp(actor.weight, effectiveTarget, GLOW_DAMPING, safeDt);
            if (Math.abs(actor.weight - effectiveTarget) <= GLOW_SETTLE_EPSILON)
                actor.weight = effectiveTarget;
            this.applyActor(actor);
        }
    }
    dispose() {
        this.clearActors();
    }
    applyActor(actor) {
        const weight = THREE.MathUtils.clamp(actor.weight, 0, 1);
        for (const channel of actor.channels) {
            if (channel.baseColor && channel.material.color instanceof THREE.Color) {
                const gain = 1 + channel.colorBoost * weight;
                channel.material.color.copy(channel.baseColor).multiplyScalar(gain);
            }
            if (channel.manageOpacity && typeof channel.material.opacity === 'number') {
                channel.material.opacity = THREE.MathUtils.clamp(channel.baseOpacity + channel.opacityBoost * weight, channel.minOpacity, channel.maxOpacity);
                const shouldBeTransparent = channel.material.opacity < 1;
                if (channel.material.transparent !== shouldBeTransparent) {
                    // PASS69.509: transparent is render-list/blending state, not
                    // shader topology. Avoid incrementing material.version while
                    // the finite hover glow crosses opacity 1.
                    channel.material.transparent = shouldBeTransparent;
                }
            }
        }
    }
}
