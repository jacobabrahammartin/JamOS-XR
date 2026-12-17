import * as THREE from "three";

export const XR_HAND_POINTER_PHASE = Object.freeze({
    RETRACTED: "retracted",
    EXTENDING: "extending",
    EXTENDED: "extended",
    RETRACTING: "retracting",
});

const RETRACT_DURATION_MS = 210;
const EXTEND_DURATION_MS = 230;
// PASS69.498 dormant same-side controller safety. This path is intentionally
// faster than the normal user-driven retract and never auto-extends on yield.
const CONTROLLER_FORCED_RETRACT_DURATION_MS = 70;
const CONTROLLER_BLOCKED_RING_FEEDBACK_MS = 420;
const CONTROLLER_BLOCKED_RING_PULSE_COUNT = 2;
const BASE_RETICLE_OUTER_RADIUS_METERS = 0.010;
const MIN_WEARABLE_RING_OUTER_RADIUS_METERS = 0.0095;
const RING_RADIUS_SCALE_FROM_JOINT = 1.42;
const ANCHOR_SEGMENT_FRACTION = 0.18;
const TOGGLE_SURFACE_ALLOWANCE_METERS = 0.0045;
const TOGGLE_MIN_AXIAL_HALF_WIDTH_METERS = 0.011;
const TOGGLE_SEGMENT_HALF_WIDTH_SCALE = 0.50;
const TOGGLE_THUMB_AXIAL_ALLOWANCE_SCALE = 0.35;
const EPSILON_SQ = 1e-10;

function clamp01(value) {
    return THREE.MathUtils.clamp(Number.isFinite(value) ? value : 0, 0, 1);
}

function easeInOutCubic(value) {
    const t = clamp01(value);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) * 0.5;
}

function createRecord(handedness) {
    return {
        handedness,
        phase: XR_HAND_POINTER_PHASE.RETRACTED,
        progress: 0,
        easedProgress: 0,
        transitionStartedAtMs: 0,
        transitionDurationMs: 0,
        anchorValid: false,
        anchorPosition: new THREE.Vector3(),
        anchorQuaternion: new THREE.Quaternion(),
        anchorScale: 1,
        anchorJointRadius: 0.008,
        anchorSegmentLength: 0,
        fingerAxis: new THREE.Vector3(0, 0, -1),
        toggleContact: false,
        toggleLatched: false,
        toggleArmed: false,
        toggleCount: 0,
        lastToggleAtMs: 0,
        lastToggleAccepted: false,
        lastToggleReason: "none",
        controllerBlocked: false,
        controllerForcedRetractCount: 0,
        blockedFeedbackStartedAtMs: 0,
        blockedFeedbackUntilMs: 0,
        blockedFeedbackCount: 0,
    };
}

/**
 * PASS69.483 per-hand pointer lifecycle authority.
 *
 * Owns only pointer availability, the wearable index-ring anchor, and the
 * thumb-to-ring toggle transaction. It does not sample XRFrame, raycast the
 * scene, resolve pointing direction, or own semantic targets.
 */
export class XRHandPointerLifecycleAuthority {
    constructor() {
        this.left = createRecord("left");
        this.right = createRecord("right");
        this.records = [this.left, this.right];
        this.baseRingNormal = new THREE.Vector3(0, 0, 1);
        this.thumbOffset = new THREE.Vector3();
        this.radialScratch = new THREE.Vector3();
    }

    getState(handedness) {
        return handedness === "left" ? this.left : handedness === "right" ? this.right : null;
    }

    getDiagnostics(nowMs = performance.now()) {
        return this.records.map((record) => ({
            handedness: record.handedness,
            phase: record.phase,
            progress: record.progress,
            anchorValid: record.anchorValid,
            anchorScale: record.anchorScale,
            anchorJointRadius: record.anchorJointRadius,
            anchorSegmentLength: record.anchorSegmentLength,
            toggleContact: record.toggleContact,
            toggleLatched: record.toggleLatched,
            toggleArmed: record.toggleArmed,
            toggleCount: record.toggleCount,
            lastToggleAccepted: record.lastToggleAccepted,
            lastToggleReason: record.lastToggleReason,
            controllerBlocked: record.controllerBlocked,
            controllerForcedRetractCount: record.controllerForcedRetractCount,
            blockedFeedbackCount: record.blockedFeedbackCount,
            blockedFeedbackIntensity: this.getBlockedFeedbackIntensity(record, nowMs),
            distanceAimAwake: this.requiresDistanceAim(record),
            targetQueryActive: this.allowsTargetQuery(record),
        }));
    }

    requiresDistanceAim(recordOrHandedness) {
        const record = typeof recordOrHandedness === "string" ? this.getState(recordOrHandedness) : recordOrHandedness;
        return !!record && record.phase !== XR_HAND_POINTER_PHASE.RETRACTED;
    }

    allowsTargetQuery(recordOrHandedness) {
        const record = typeof recordOrHandedness === "string" ? this.getState(recordOrHandedness) : recordOrHandedness;
        if (!record)
            return false;
        if (record.phase === XR_HAND_POINTER_PHASE.EXTENDED)
            return true;
        return record.phase === XR_HAND_POINTER_PHASE.EXTENDING && record.easedProgress >= 0.55;
    }

    isTransitioning(recordOrHandedness) {
        const record = typeof recordOrHandedness === "string" ? this.getState(recordOrHandedness) : recordOrHandedness;
        return record?.phase === XR_HAND_POINTER_PHASE.EXTENDING || record?.phase === XR_HAND_POINTER_PHASE.RETRACTING;
    }

    forcePolicyRetract(handedness, nowMs = performance.now(), reason = "distance-pointer-policy-off") {
        const record = this.getState(handedness);
        if (!record)
            return null;
        // PASS69.500 hard policy: both hand distance-ray lanes are dormant. This is
        // distinct from controllerBlocked because no blocked-ring feedback or future
        // auto-reenable semantics are implied by the global policy itself.
        record.phase = XR_HAND_POINTER_PHASE.RETRACTED;
        record.progress = 0;
        record.easedProgress = 0;
        record.transitionStartedAtMs = 0;
        record.transitionDurationMs = 0;
        record.toggleContact = false;
        record.toggleLatched = false;
        record.toggleArmed = false;
        record.lastToggleAccepted = false;
        record.lastToggleReason = reason;
        return record;
    }

    forceControllerRetract(handedness, nowMs = performance.now()) {
        const record = this.getState(handedness);
        if (!record)
            return false;
        record.controllerBlocked = true;
        record.toggleContact = false;
        record.toggleLatched = false;
        record.toggleArmed = false;
        record.lastToggleAccepted = false;
        // Hard rule: controller acquisition never preserves an extended finger
        // pointer. Retract immediately through a dedicated fast path; controller
        // yield later leaves the pointer retracted until the user explicitly
        // requests extension again.
        if (record.phase !== XR_HAND_POINTER_PHASE.RETRACTED) {
            this.beginTransition(
                record,
                XR_HAND_POINTER_PHASE.RETRACTING,
                CONTROLLER_FORCED_RETRACT_DURATION_MS,
                nowMs,
                "controller-forced-fast-retract",
            );
            record.controllerForcedRetractCount += 1;
        }
        else {
            record.lastToggleReason = "controller-owned-pointer-retracted";
        }
        return true;
    }

    clearControllerBlock(handedness) {
        const record = this.getState(handedness);
        if (!record)
            return false;
        record.controllerBlocked = false;
        // Do not restore the previous pointer preference. A controller-yielded
        // side remains retracted and must be explicitly re-extended later.
        record.toggleContact = false;
        record.toggleLatched = false;
        record.toggleArmed = false;
        record.blockedFeedbackStartedAtMs = 0;
        record.blockedFeedbackUntilMs = 0;
        record.lastToggleAccepted = false;
        record.lastToggleReason = "controller-yield-await-explicit-pointer-toggle";
        return true;
    }

    getBlockedFeedbackIntensity(recordOrHandedness, nowMs = performance.now()) {
        const record = typeof recordOrHandedness === "string" ? this.getState(recordOrHandedness) : recordOrHandedness;
        if (!record || nowMs >= Number(record.blockedFeedbackUntilMs || 0))
            return 0;
        const elapsed = Math.max(0, nowMs - Number(record.blockedFeedbackStartedAtMs || 0));
        const duration = Math.max(1, CONTROLLER_BLOCKED_RING_FEEDBACK_MS);
        const phase = THREE.MathUtils.clamp(elapsed / duration, 0, 1);
        // Two tranquil red pulses: sin^2 gives smooth dim-up / dim-down lobes
        // without timers, watchdogs, or a second state machine.
        return Math.pow(Math.sin(Math.PI * CONTROLLER_BLOCKED_RING_PULSE_COUNT * phase), 2);
    }

    updateControllerBlocked(handState, nowMs = performance.now()) {
        const record = this.getState(handState?.handedness);
        if (!record)
            return null;
        this.updateTransition(record, nowMs);
        this.updateAnchor(record, handState);
        record.controllerBlocked = true;
        if (!handState?.hasPriority || !record.anchorValid) {
            record.toggleContact = false;
            record.toggleLatched = false;
            record.toggleArmed = false;
            return record;
        }
        const thumb = handState?.joints?.get?.("thumb-tip");
        if (!thumb?.valid)
            return record;
        const contact = this.computeToggleContact(record, thumb);
        record.toggleContact = contact;
        if (!contact) {
            record.toggleLatched = false;
            record.toggleArmed = true;
            return record;
        }
        if (!record.toggleArmed || record.toggleLatched)
            return record;
        record.toggleArmed = false;
        record.toggleLatched = true;
        record.lastToggleAccepted = false;
        record.lastToggleReason = "controller-owned-ring-blocked-feedback";
        record.blockedFeedbackStartedAtMs = nowMs;
        record.blockedFeedbackUntilMs = nowMs + CONTROLLER_BLOCKED_RING_FEEDBACK_MS;
        record.blockedFeedbackCount += 1;
        return record;
    }

    prepareSourceReentry(handedness) {
        const record = this.getState(handedness);
        if (!record)
            return false;
        // Preserve the user's retracted/extended preference, but require a fresh
        // thumb separation after WebXR source handoff before the proximal ring can
        // toggle again. This mirrors the original startup safety per hand.
        record.toggleContact = false;
        record.toggleLatched = false;
        record.toggleArmed = false;
        record.lastToggleAccepted = false;
        record.lastToggleReason = "source-reentry-await-separation";
        return true;
    }

    update(handState, captureActive = false, nowMs = performance.now()) {
        const record = this.getState(handState?.handedness);
        if (!record)
            return null;

        if (record.controllerBlocked)
            this.clearControllerBlock(handState?.handedness);
        this.updateTransition(record, nowMs);
        this.updateAnchor(record, handState);

        if (!handState?.hasPriority || !record.anchorValid) {
            record.toggleContact = false;
            record.toggleLatched = false;
            record.toggleArmed = false;
            return record;
        }

        const thumb = handState?.joints?.get?.("thumb-tip");
        if (!thumb?.valid) {
            record.toggleContact = false;
            record.toggleLatched = false;
            record.toggleArmed = false;
            return record;
        }

        const contact = this.computeToggleContact(record, thumb);
        record.toggleContact = contact;
        if (!contact) {
            record.toggleLatched = false;
            record.toggleArmed = true;
            return record;
        }

        // Startup safety: a newly tracked hand defaults to retracted and does not
        // interpret an already-resting thumb/index contact as an extend command.
        // One observed separation arms the next deliberate same-side touch.
        if (!record.toggleArmed || record.toggleLatched)
            return record;
        record.toggleArmed = false;
        record.toggleLatched = true;

        if (captureActive) {
            record.lastToggleAccepted = false;
            record.lastToggleReason = "active-ray-capture-protected";
            return record;
        }
        if (this.isTransitioning(record)) {
            record.lastToggleAccepted = false;
            record.lastToggleReason = "transition-locked";
            return record;
        }

        if (record.phase === XR_HAND_POINTER_PHASE.EXTENDED)
            this.beginTransition(record, XR_HAND_POINTER_PHASE.RETRACTING, RETRACT_DURATION_MS, nowMs, "thumb-index-ring-retract");
        else if (record.phase === XR_HAND_POINTER_PHASE.RETRACTED)
            this.beginTransition(record, XR_HAND_POINTER_PHASE.EXTENDING, EXTEND_DURATION_MS, nowMs, "thumb-index-ring-extend");
        return record;
    }

    updateAnchor(record, handState) {
        const joints = handState?.joints;
        const proximal = joints?.get?.("index-finger-phalanx-proximal");
        const intermediate = joints?.get?.("index-finger-phalanx-intermediate");
        if (!proximal?.valid || !intermediate?.valid) {
            record.anchorValid = false;
            return;
        }
        record.fingerAxis.copy(intermediate.position).sub(proximal.position);
        const length = record.fingerAxis.length();
        if (length * length < EPSILON_SQ) {
            record.anchorValid = false;
            return;
        }
        record.fingerAxis.multiplyScalar(1 / length);
        record.anchorPosition.copy(proximal.position).addScaledVector(record.fingerAxis, length * ANCHOR_SEGMENT_FRACTION);
        record.anchorQuaternion.setFromUnitVectors(this.baseRingNormal, record.fingerAxis);
        const jointRadius = Math.max(0.001, Number(proximal.radius) || 0.008);
        const wearableOuterRadius = Math.max(MIN_WEARABLE_RING_OUTER_RADIUS_METERS, jointRadius * RING_RADIUS_SCALE_FROM_JOINT);
        record.anchorJointRadius = jointRadius;
        record.anchorSegmentLength = length;
        record.anchorScale = wearableOuterRadius / BASE_RETICLE_OUTER_RADIUS_METERS;
        record.anchorValid = true;
    }

    computeToggleContact(record, thumb) {
        // Quest exposes the thumb-tip JOINT CENTER, not the physical thumb-pad surface.
        // Treat the hidden pointer toggle as a short touch band around the proximal
        // index segment, not as a mathematically thin torus circumference. This
        // matches the intended gesture: press the same-side thumb against the
        // proximal/baseward index joint area where the wearable ring rests.
        this.thumbOffset.copy(thumb.position).sub(record.anchorPosition);
        const axial = this.thumbOffset.dot(record.fingerAxis);
        this.radialScratch.copy(this.thumbOffset).addScaledVector(record.fingerAxis, -axial);
        const radial = this.radialScratch.length();

        const thumbRadius = Math.max(0.001, Number(thumb.radius) || 0.008);
        const fingerRadius = Math.max(0.001, record.anchorJointRadius || 0.008);
        const axialHalfWidth = Math.max(
            TOGGLE_MIN_AXIAL_HALF_WIDTH_METERS,
            record.anchorSegmentLength * TOGGLE_SEGMENT_HALF_WIDTH_SCALE,
        ) + thumbRadius * TOGGLE_THUMB_AXIAL_ALLOWANCE_SCALE;
        const radialContactLimit = fingerRadius + thumbRadius + TOGGLE_SURFACE_ALLOWANCE_METERS;

        return Math.abs(axial) <= axialHalfWidth && radial <= radialContactLimit;
    }

    beginTransition(record, phase, durationMs, nowMs, reason) {
        record.phase = phase;
        record.transitionStartedAtMs = nowMs;
        record.transitionDurationMs = Math.max(1, durationMs);
        record.progress = 0;
        record.easedProgress = 0;
        record.toggleCount += 1;
        record.lastToggleAtMs = nowMs;
        record.lastToggleAccepted = true;
        record.lastToggleReason = reason;
    }

    updateTransition(record, nowMs) {
        if (!this.isTransitioning(record)) {
            record.progress = record.phase === XR_HAND_POINTER_PHASE.RETRACTED ? 0 : 1;
            record.easedProgress = record.progress;
            return;
        }
        const progress = clamp01((nowMs - record.transitionStartedAtMs) / Math.max(1, record.transitionDurationMs));
        record.progress = progress;
        record.easedProgress = easeInOutCubic(progress);
        if (progress < 1)
            return;
        if (record.phase === XR_HAND_POINTER_PHASE.RETRACTING) {
            record.phase = XR_HAND_POINTER_PHASE.RETRACTED;
            record.progress = 0;
            record.easedProgress = 0;
        }
        else {
            record.phase = XR_HAND_POINTER_PHASE.EXTENDED;
            record.progress = 1;
            record.easedProgress = 1;
        }
        record.transitionStartedAtMs = 0;
        record.transitionDurationMs = 0;
    }

    reset() {
        for (const record of this.records) {
            record.phase = XR_HAND_POINTER_PHASE.RETRACTED;
            record.progress = 0;
            record.easedProgress = 0;
            record.transitionStartedAtMs = 0;
            record.transitionDurationMs = 0;
            record.anchorValid = false;
            record.anchorPosition.set(0, 0, 0);
            record.anchorQuaternion.identity();
            record.anchorScale = 1;
            record.anchorJointRadius = 0.008;
            record.anchorSegmentLength = 0;
            record.fingerAxis.set(0, 0, -1);
            record.toggleContact = false;
            record.toggleLatched = false;
            record.toggleArmed = false;
            record.toggleCount = 0;
            record.lastToggleAtMs = 0;
            record.lastToggleAccepted = false;
            record.lastToggleReason = "reset";
            record.controllerBlocked = false;
            record.controllerForcedRetractCount = 0;
            record.blockedFeedbackStartedAtMs = 0;
            record.blockedFeedbackUntilMs = 0;
            record.blockedFeedbackCount = 0;
        }
    }
}
