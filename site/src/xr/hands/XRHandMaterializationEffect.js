import { XR_HOLOGRAPHIC_HAND_VISUALS } from "./XRHolographicHandMaterial.js";

const clamp01 = (value) => Math.max(0, Math.min(1, Number(value) || 0));
const easeOutCubic = (progress) => 1 - ((1 - clamp01(progress)) ** 3);

// PASS69.487 — materialization is a pure absolute-time sample. This object owns
// no animation loop, frame delta, timer, renderer state, or dematerialization path.
export class XRHandMaterializationEffect {
    constructor({ durationMs = XR_HOLOGRAPHIC_HAND_VISUALS.materializeSeconds * 1000 } = {}) {
        this.durationMs = Math.max(1, Number(durationMs) || 1);
    }

    getDurationMs() {
        return this.durationMs;
    }

    sample(startMaterialization, startedAtMs, nowMs) {
        const start = clamp01(startMaterialization);
        const elapsed = Math.max(0, (Number(nowMs) || 0) - (Number(startedAtMs) || 0));
        // PASS69.501: when a visibility command reverses mid-transition, use the
        // remaining fraction of the canonical duration. This matches the
        // presentation authority's transitionEndsAtMs and removes the old final
        // frame jump from partial materialization directly to 1.
        const remainingDuration = Math.max(1, this.durationMs * (1 - start));
        const progress = clamp01(elapsed / remainingDuration);
        return start + (1 - start) * easeOutCubic(progress);
    }
}
