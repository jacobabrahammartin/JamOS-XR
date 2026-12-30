import { XR_HOLOGRAPHIC_HAND_VISUALS } from "./XRHolographicHandMaterial.js";

const clamp01 = (value) => Math.max(0, Math.min(1, Number(value) || 0));
const easeOutCubic = (progress) => 1 - ((1 - clamp01(progress)) ** 3);

// PASS69.487 — dematerialization is intentionally independent from the
// materialization implementation. It is also an absolute-time sample and owns
// no animation loop, frame delta, timer, renderer state, or materialize command.
export class XRHandDematerializationEffect {
    constructor({ durationMs = XR_HOLOGRAPHIC_HAND_VISUALS.dematerializeSeconds * 1000 } = {}) {
        this.durationMs = Math.max(1, Number(durationMs) || 1);
    }

    getDurationMs() {
        return this.durationMs;
    }

    sample(startMaterialization, startedAtMs, nowMs) {
        const start = clamp01(startMaterialization);
        const elapsed = Math.max(0, (Number(nowMs) || 0) - (Number(startedAtMs) || 0));
        // PASS69.501: partial reversals consume only the remaining materialized
        // fraction, matching transitionEndsAtMs and preserving visual continuity.
        const remainingDuration = Math.max(1, this.durationMs * start);
        const progress = clamp01(elapsed / remainingDuration);
        return start * (1 - easeOutCubic(progress));
    }
}
