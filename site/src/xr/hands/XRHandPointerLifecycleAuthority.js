import * as THREE from "three";

export const XR_HAND_POINTER_PHASE = Object.freeze({
    RETRACTED: "retracted",
    EXTENDING: "extending",
    EXTENDED: "extended",
    RETRACTING: "retracting",
});

export const XR_HAND_POINTER_TOGGLE_PHASE = Object.freeze({
    AWAIT_SEPARATION: "await-separation",
    READY: "ready",
    CONTACT: "contact",
    QUALIFIED: "qualified",
});
const TOGGLE_HOLD_MS = 120;
const TOGGLE_MAX_HOLD_MS = 800;
const TOGGLE_SAMPLE_GAP_MS = 80;
const TOGGLE_RELEASE_ALLOWANCE_METERS = 0.006;
const TOGGLE_STABILITY_METERS = 0.009;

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
        togglePhase: XR_HAND_POINTER_TOGGLE_PHASE.AWAIT_SEPARATION,
        toggleEnteredAtMs: 0,
        toggleLastSampleAtMs: 0,
        toggleStartAxial: 0,
        toggleStartRadial: 0,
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
            togglePhase: record.togglePhase,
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
        record.togglePhase = XR_HAND_POINTER_TOGGLE_PHASE.AWAIT_SEPARATION;
        record.lastToggleAccepted = false;
        record.lastToggleReason = reason;
        return record;
    }

    forceControllerRetract(handedness, nowMs = performance.now()) {
        const record = this.getState(handedness);
        if (!record)
            return false;
        record.controllerBlocked = true;
        record.togglePhase = XR_HAND_POINTER_TOGGLE_PHASE.AWAIT_SEPARATION;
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
        record.togglePhase = XR_HAND_POINTER_TOGGLE_PHASE.AWAIT_SEPARATION;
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
            record.togglePhase = XR_HAND_POINTER_TOGGLE_PHASE.AWAIT_SEPARATION;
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
        record.togglePhase = XR_HAND_POINTER_TOGGLE_PHASE.AWAIT_SEPARATION;
        record.toggleLastSampleAtMs = 0;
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
            record.togglePhase = XR_HAND_POINTER_TOGGLE_PHASE.AWAIT_SEPARATION;
            return record;
        }

        const thumb = handState?.joints?.get?.("thumb-tip");
        if (!thumb?.valid) {
            record.toggleContact = false;
            record.toggleLatched = false;
            record.toggleArmed = false;
            record.togglePhase = XR_HAND_POINTER_TOGGLE_PHASE.AWAIT_SEPARATION;
            return record;
        }

        const previousSampleAtMs = record.toggleLastSampleAtMs;
        record.toggleLastSampleAtMs = nowMs;
        const retained = record.togglePhase === XR_HAND_POINTER_TOGGLE_PHASE.CONTACT
            || record.togglePhase === XR_HAND_POINTER_TOGGLE_PHASE.QUALIFIED;
        const contact = this.computeToggleContact(record, thumb, retained ? TOGGLE_RELEASE_ALLOWANCE_METERS : 0);
        record.toggleContact = contact;
        const posture = this.isIndexExtended(handState);
        const gap = previousSampleAtMs > 0 ? nowMs - previousSampleAtMs : 0;
        const axial = this.thumbOffset.dot(record.fingerAxis);
        const radial = this.radialScratch.length();
        const stable = Math.abs(axial - record.toggleStartAxial) <= TOGGLE_STABILITY_METERS
            && Math.abs(radial - record.toggleStartRadial) <= TOGGLE_STABILITY_METERS;
        switch (true) {
            case captureActive:
            case this.isTransitioning(record):
            case gap > TOGGLE_SAMPLE_GAP_MS:
            case !posture:
                record.togglePhase = XR_HAND_POINTER_TOGGLE_PHASE.AWAIT_SEPARATION;
                record.lastToggleReason = captureActive ? "interaction-capture-protected" : "toggle-ineligible-await-separation";
                record.lastToggleAccepted = false;
                return record;
            default: break;
        }
        switch (record.togglePhase) {
            case XR_HAND_POINTER_TOGGLE_PHASE.AWAIT_SEPARATION:
                record.togglePhase = contact ? record.togglePhase : XR_HAND_POINTER_TOGGLE_PHASE.READY;
                break;
            case XR_HAND_POINTER_TOGGLE_PHASE.READY:
                switch (contact) {
                    case true:
                        record.togglePhase = XR_HAND_POINTER_TOGGLE_PHASE.CONTACT;
                        record.toggleEnteredAtMs = nowMs;
                        record.toggleStartAxial = axial;
                        record.toggleStartRadial = radial;
                        record.lastToggleReason = "ring-contact-qualifying";
                        break;
                    default: break;
                }
                break;
            case XR_HAND_POINTER_TOGGLE_PHASE.CONTACT:
                switch (true) {
                    case !contact:
                    case !stable:
                        record.togglePhase = XR_HAND_POINTER_TOGGLE_PHASE.AWAIT_SEPARATION;
                        record.lastToggleReason = "ring-contact-cancelled";
                        break;
                    case nowMs - record.toggleEnteredAtMs >= TOGGLE_HOLD_MS:
                        record.togglePhase = XR_HAND_POINTER_TOGGLE_PHASE.QUALIFIED;
                        record.lastToggleReason = "ring-qualified-release-to-toggle";
                        break;
                    default: break;
                }
                break;
            case XR_HAND_POINTER_TOGGLE_PHASE.QUALIFIED:
                switch (true) {
                    case nowMs - record.toggleEnteredAtMs > TOGGLE_MAX_HOLD_MS:
                    case contact && !stable:
                        record.togglePhase = XR_HAND_POINTER_TOGGLE_PHASE.AWAIT_SEPARATION;
                        record.lastToggleReason = "ring-authorization-expired";
                        break;
                    case !contact:
                        this.requestVisibility(record.handedness, record.phase === XR_HAND_POINTER_PHASE.RETRACTED ? "extended" : "retracted", nowMs);
                        break;
                    default: break;
                }
                break;
            default: record.togglePhase = XR_HAND_POINTER_TOGGLE_PHASE.AWAIT_SEPARATION;
        }
        record.toggleArmed = record.togglePhase === XR_HAND_POINTER_TOGGLE_PHASE.READY;
        record.toggleLatched = record.togglePhase === XR_HAND_POINTER_TOGGLE_PHASE.QUALIFIED;
        return record;
    }

    // #region Explicit pointer commands and posture qualification
    requestVisibility(handedness, target, nowMs = performance.now()) {
        const record = this.getState(handedness);
        switch (true) {
            case record == null:
            case record?.controllerBlocked === true: return null;
            case target === "extended" && record.phase === XR_HAND_POINTER_PHASE.RETRACTED:
                this.beginTransition(record, XR_HAND_POINTER_PHASE.EXTENDING, EXTEND_DURATION_MS, nowMs, "explicit-pointer-extend");
                break;
            case target === "retracted" && record.phase === XR_HAND_POINTER_PHASE.EXTENDED:
                this.beginTransition(record, XR_HAND_POINTER_PHASE.RETRACTING, RETRACT_DURATION_MS, nowMs, "explicit-pointer-retract");
                break;
            default: break;
        }
        record.togglePhase = XR_HAND_POINTER_TOGGLE_PHASE.AWAIT_SEPARATION;
        return record;
    }

    isIndexExtended(handState) {
        const joints = handState?.joints;
        const proximal = joints?.get?.("index-finger-phalanx-proximal");
        const middle = joints?.get?.("index-finger-phalanx-intermediate");
        const distal = joints?.get?.("index-finger-phalanx-distal");
        const tip = joints?.get?.("index-finger-tip");
        switch (proximal?.valid === true && middle?.valid === true && distal?.valid === true && tip?.valid === true) {
            case false: return false;
            default: {
                const length = proximal.position.distanceTo(middle.position)
                    + middle.position.distanceTo(distal.position) + distal.position.distanceTo(tip.position);
                return length > 0.001 && proximal.position.distanceTo(tip.position) / length >= 0.86;
            }
        }
    }
    // #endregion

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

    computeToggleContact(record, thumb, releaseAllowanceMeters = 0) {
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

        return Math.abs(axial) <= axialHalfWidth + releaseAllowanceMeters
            && radial <= radialContactLimit + releaseAllowanceMeters;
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
            record.togglePhase = XR_HAND_POINTER_TOGGLE_PHASE.AWAIT_SEPARATION;
            record.toggleLastSampleAtMs = 0;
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
