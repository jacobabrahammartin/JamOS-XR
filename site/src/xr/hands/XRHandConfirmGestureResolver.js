export const XR_HAND_CONFIRM_PHASE = Object.freeze({
    READY: "ready",
    CONTACT: "contact",
    LATCHED: "latched",
});

const CONTACT_SURFACE_GAP_METERS = 0.0045;
const RELEASE_SURFACE_GAP_METERS = 0.015;

function createRecord(handedness) {
    return {
        handedness,
        phase: XR_HAND_CONFIRM_PHASE.READY,
        surfaceGapMeters: Number.POSITIVE_INFINITY,
        justConfirmed: false,
        confirmationCount: 0,
        lastConfirmedAtMs: 0,
    };
}

/**
 * PASS69.483 alternate precision confirmation.
 * Index aim remains independent while thumb + middle fingertip contact emits
 * one semantic confirmation edge. It consumes only canonical sampled joints.
 */
export class XRHandConfirmGestureResolver {
    constructor() {
        this.left = createRecord("left");
        this.right = createRecord("right");
        this.records = [this.left, this.right];
    }

    getState(handedness) {
        return handedness === "left" ? this.left : handedness === "right" ? this.right : null;
    }

    getDiagnostics() {
        return this.records.map((record) => ({
            handedness: record.handedness,
            phase: record.phase,
            surfaceGapMeters: record.surfaceGapMeters,
            confirmationCount: record.confirmationCount,
            lastConfirmedAtMs: record.lastConfirmedAtMs,
        }));
    }

    prepareSourceReentry(handedness) {
        const record = this.getState(handedness);
        if (!record)
            return false;
        // Treat a thumb-middle contact already present when the hand source returns
        // as held, not as a new confirmation. Separation rearms the existing
        // READY -> CONTACT one-shot grammar on a later sample.
        record.phase = XR_HAND_CONFIRM_PHASE.LATCHED;
        record.surfaceGapMeters = 0;
        record.justConfirmed = false;
        return true;
    }

    update(handState, pointerState, aimState, nowMs = performance.now()) {
        const record = this.getState(handState?.handedness);
        if (!record)
            return null;
        record.justConfirmed = false;

        const pointerEligible = pointerState?.phase === "extended";
        const aimEligible = aimState?.phase === "pointing" || aimState?.phase === "degraded";
        const thumb = handState?.joints?.get?.("thumb-tip");
        const middle = handState?.joints?.get?.("middle-finger-tip");
        if (!handState?.hasPriority || !pointerEligible || !aimEligible || !thumb?.valid || !middle?.valid) {
            record.phase = XR_HAND_CONFIRM_PHASE.READY;
            record.surfaceGapMeters = Number.POSITIVE_INFINITY;
            return record;
        }

        const centerDistance = thumb.position.distanceTo(middle.position);
        record.surfaceGapMeters = centerDistance - Math.max(0, Number(thumb.radius) || 0) - Math.max(0, Number(middle.radius) || 0);

        // Existing index-thumb pinch owns its established grammar. A middle-finger
        // confirm never fires while the primary pinch lane is engaged.
        if (handState.pinch) {
            if (record.surfaceGapMeters >= RELEASE_SURFACE_GAP_METERS)
                record.phase = XR_HAND_CONFIRM_PHASE.READY;
            return record;
        }

        if (record.phase === XR_HAND_CONFIRM_PHASE.READY) {
            if (record.surfaceGapMeters <= CONTACT_SURFACE_GAP_METERS) {
                record.phase = XR_HAND_CONFIRM_PHASE.CONTACT;
                record.justConfirmed = true;
                record.confirmationCount += 1;
                record.lastConfirmedAtMs = nowMs;
            }
            return record;
        }

        if (record.phase === XR_HAND_CONFIRM_PHASE.CONTACT)
            record.phase = XR_HAND_CONFIRM_PHASE.LATCHED;
        if (record.phase === XR_HAND_CONFIRM_PHASE.LATCHED && record.surfaceGapMeters >= RELEASE_SURFACE_GAP_METERS)
            record.phase = XR_HAND_CONFIRM_PHASE.READY;
        return record;
    }

    reset() {
        for (const record of this.records) {
            record.phase = XR_HAND_CONFIRM_PHASE.READY;
            record.surfaceGapMeters = Number.POSITIVE_INFINITY;
            record.justConfirmed = false;
            record.confirmationCount = 0;
            record.lastConfirmedAtMs = 0;
        }
    }
}
