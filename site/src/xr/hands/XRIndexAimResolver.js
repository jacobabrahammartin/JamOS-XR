import * as THREE from "three";

export const XR_INDEX_AIM_PHASE = Object.freeze({
    UNAVAILABLE: "unavailable",
    CANDIDATE: "candidate",
    POINTING: "pointing",
    DEGRADED: "degraded",
});

// PASS69.483 — fused index aim. PASS69.482's weighted-chain estimator remains
// intact as one signal, reinforced by a best-fit centerline and proximal-chain
// consensus. Joint rotations are deliberately not trajectory authority.
const FINGERTIP_FORWARD_OFFSET_METERS = 0.006;
const METACARPAL_AXIS_WEIGHT = 0.10;
const LONG_AXIS_WEIGHT = 0.50;
const MIDDLE_AXIS_WEIGHT = 0.27;
const DISTAL_AXIS_WEIGHT = 0.13;

const FUSED_WEIGHTED_SIGNAL_MIN = 0.38;
const FUSED_WEIGHTED_SIGNAL_MAX = 0.54;
const FUSED_CENTERLINE_SIGNAL_MAX = 0.50;
const FUSED_CENTERLINE_SIGNAL_MIN = 0.34;
const FUSED_PROXIMAL_SIGNAL = 0.12;
const MAX_DISTAL_REFINEMENT = 0.040;
const MAX_CENTERLINE_DEVIATION_RADIANS = THREE.MathUtils.degToRad(2.25);
const PINCH_STRUCTURAL_DIRECTION_AUTHORITY = 0.82;
const PINCH_STRUCTURAL_ORIGIN_AUTHORITY = 1.0;
const PINCH_STRUCTURAL_CONFIDENCE_FLOOR_SCALE = 0.90;

const POINT_ACQUIRE_CONFIDENCE = 0.84;
const POINT_RELEASE_CONFIDENCE = 0.72;
const TRACKABLE_CONFIDENCE = 0.46;
const BASE_FILTER_TAU_MS = 10;
const LOW_CONFIDENCE_FILTER_EXTRA_MS = 32;
const DISAGREEMENT_FILTER_EXTRA_MS = 24;
const ISOLATED_ARTICULATION_FILTER_EXTRA_MS = 18;
const ORIGIN_FILTER_TAU_MS = 8;
const EPSILON_SQ = 1e-10;
const EPSILON_LENGTH = 1e-5;

function clamp01(value) {
    return THREE.MathUtils.clamp(Number.isFinite(value) ? value : 0, 0, 1);
}

function smooth01(value) {
    const t = clamp01(value);
    return t * t * (3 - 2 * t);
}

function safeAngle(a, b) {
    if (a.lengthSq() < EPSILON_SQ || b.lengthSq() < EPSILON_SQ)
        return 0;
    return Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1));
}

function createAimRecord(handedness) {
    return {
        handedness,
        phase: XR_INDEX_AIM_PHASE.UNAVAILABLE,
        confidence: 0,
        extensionRatio: 0,
        segmentCoherence: 0,
        axisCoherence: 0,
        estimatorAgreement: 0,
        distalAuthority: 0,
        weightedAuthority: FUSED_WEIGHTED_SIGNAL_MAX,
        centerlineAuthority: FUSED_CENTERLINE_SIGNAL_MIN,
        isolatedArticulation: 0,
        wristSpeedMetersPerSecond: 0,
        structuralPhase: "unavailable",
        pinchInfluence: 0,
        structuralConfidence: 0,
        structuralRadialError: 0,
        origin: new THREE.Vector3(),
        rawOrigin: new THREE.Vector3(),
        structuralRoot: new THREE.Vector3(),
        projectedIndexEmitter: new THREE.Vector3(),
        projectedWebEmitter: new THREE.Vector3(),
        activeEmitterBlend: 0,
        originDistance: 0,
        rawOriginDistance: 0,
        rawDirection: new THREE.Vector3(0, 0, -1),
        resolvedDirection: new THREE.Vector3(0, 0, -1),
        weightedDirection: new THREE.Vector3(0, 0, -1),
        centerlineDirection: new THREE.Vector3(0, 0, -1),
        directionInitialized: false,
        originInitialized: false,
        previousRawDirection: new THREE.Vector3(0, 0, -1),
        previousBaseAxis: new THREE.Vector3(0, 0, -1),
        previousWristPosition: new THREE.Vector3(),
        temporalReferenceInitialized: false,
        transitionAtMs: 0,
        lastUpdateAtMs: 0,
    };
}

/**
 * PASS69.483 precision index-ray aim authority.
 *
 * Consumes only the canonical XRHandJointSampler snapshot. No XRFrame sampling,
 * scene traversal, target lookup, or raycast occurs here. The resolver publishes
 * one stable origin + one stable direction for all distance-pointer consumers.
 */
export class XRIndexAimResolver {
    constructor() {
        this.left = createAimRecord("left");
        this.right = createAimRecord("right");
        this.records = [this.left, this.right];

        this.metacarpalAxis = new THREE.Vector3();
        this.longAxis = new THREE.Vector3();
        this.middleAxis = new THREE.Vector3();
        this.distalAxis = new THREE.Vector3();
        this.proximalAxis = new THREE.Vector3();
        this.baseAxis = new THREE.Vector3();
        this.segmentA = new THREE.Vector3();
        this.segmentB = new THREE.Vector3();
        this.segmentC = new THREE.Vector3();
        this.centroid = new THREE.Vector3();
        this.centerline = new THREE.Vector3();
        this.powerScratch = new THREE.Vector3();
        this.projectScratch = new THREE.Vector3();
        this.projectedDistal = new THREE.Vector3();
        this.wristDelta = new THREE.Vector3();
        this.rootToEmitter = new THREE.Vector3();
    }

    getState(handedness) {
        return handedness === "left" ? this.left : handedness === "right" ? this.right : null;
    }

    getDiagnostics() {
        return this.records.map((record) => ({
            handedness: record.handedness,
            phase: record.phase,
            confidence: record.confidence,
            extensionRatio: record.extensionRatio,
            segmentCoherence: record.segmentCoherence,
            axisCoherence: record.axisCoherence,
            estimatorAgreement: record.estimatorAgreement,
            distalAuthority: record.distalAuthority,
            weightedAuthority: record.weightedAuthority,
            centerlineAuthority: record.centerlineAuthority,
            maxCenterlineDeviationDegrees: THREE.MathUtils.radToDeg(MAX_CENTERLINE_DEVIATION_RADIANS),
            isolatedArticulation: record.isolatedArticulation,
            wristSpeedMetersPerSecond: record.wristSpeedMetersPerSecond,
            structuralPhase: record.structuralPhase,
            pinchInfluence: record.pinchInfluence,
            structuralConfidence: record.structuralConfidence,
            structuralRadialError: record.structuralRadialError,
            structuralRoot: record.structuralRoot.toArray(),
            activeEmitterBlend: record.activeEmitterBlend,
            dualArcWebClaspEmitter: true,
            pinchAdaptiveArkFusion: true,
            stableOriginReconstruction: true,
            centerlineFusion: true,
        }));
    }

    suspend(handedness, nowMs = performance.now()) {
        const record = this.getState(handedness);
        if (!record)
            return null;
        this.markUnavailable(record, nowMs, false);
        record.structuralPhase = "unavailable";
        record.pinchInfluence = 0;
        record.structuralConfidence = 0;
        record.structuralRadialError = 0;
        return record;
    }

    resolve(handState, structuralState = null, dt = 1 / 72, nowMs = performance.now()) {
        const record = this.getState(handState?.handedness);
        if (!record)
            return null;

        if (!handState?.hasPriority) {
            this.markUnavailable(record, nowMs, true);
            return record;
        }

        record.structuralPhase = structuralState?.phase ?? "unavailable";
        record.pinchInfluence = clamp01(structuralState?.phase !== "unavailable" ? structuralState.pinchInfluence : 0);
        record.structuralConfidence = clamp01(structuralState?.phase !== "unavailable" ? structuralState.confidence : 0);
        record.structuralRadialError = Number.isFinite(structuralState?.radialError) ? structuralState.radialError : 0;

        const joints = handState?.joints;
        const metacarpal = joints?.get?.("index-finger-metacarpal");
        const proximal = joints?.get?.("index-finger-phalanx-proximal");
        const intermediate = joints?.get?.("index-finger-phalanx-intermediate");
        const distal = joints?.get?.("index-finger-phalanx-distal");
        const tip = joints?.get?.("index-finger-tip");
        const wrist = joints?.get?.("wrist");
        if (!proximal?.valid || !intermediate?.valid || !distal?.valid || !tip?.valid) {
            this.markUnavailable(record, nowMs, true);
            return record;
        }

        const metacarpalAxisAvailable = metacarpal?.valid === true;
        if (metacarpalAxisAvailable)
            this.metacarpalAxis.copy(tip.position).sub(metacarpal.position);
        this.longAxis.copy(tip.position).sub(proximal.position);
        this.middleAxis.copy(tip.position).sub(intermediate.position);
        this.distalAxis.copy(tip.position).sub(distal.position);
        this.proximalAxis.copy(distal.position).sub(proximal.position);
        this.segmentA.copy(intermediate.position).sub(proximal.position);
        this.segmentB.copy(distal.position).sub(intermediate.position);
        this.segmentC.copy(tip.position).sub(distal.position);
        if (metacarpalAxisAvailable)
            this.baseAxis.copy(proximal.position).sub(metacarpal.position);
        else
            this.baseAxis.copy(this.segmentA);

        const longLength = this.longAxis.length();
        const middleLength = this.middleAxis.length();
        const distalLength = this.distalAxis.length();
        const proximalLength = this.proximalAxis.length();
        const segmentALength = this.segmentA.length();
        const segmentBLength = this.segmentB.length();
        const segmentCLength = this.segmentC.length();
        const baseLength = this.baseAxis.length();
        const chainLength = segmentALength + segmentBLength + segmentCLength;
        if (longLength < EPSILON_LENGTH
            || middleLength < EPSILON_LENGTH
            || distalLength < EPSILON_LENGTH
            || proximalLength < EPSILON_LENGTH
            || segmentALength < EPSILON_LENGTH
            || segmentBLength < EPSILON_LENGTH
            || segmentCLength < EPSILON_LENGTH
            || baseLength < EPSILON_LENGTH
            || chainLength < EPSILON_LENGTH) {
            this.markUnavailable(record, nowMs, true);
            return record;
        }

        this.longAxis.multiplyScalar(1 / longLength);
        this.middleAxis.multiplyScalar(1 / middleLength);
        this.distalAxis.multiplyScalar(1 / distalLength);
        this.proximalAxis.multiplyScalar(1 / proximalLength);
        this.segmentA.multiplyScalar(1 / segmentALength);
        this.segmentB.multiplyScalar(1 / segmentBLength);
        this.segmentC.multiplyScalar(1 / segmentCLength);
        this.baseAxis.multiplyScalar(1 / baseLength);

        // PASS69.482 weighted chain is preserved verbatim as the first estimator.
        record.weightedDirection.copy(this.longAxis)
            .multiplyScalar(LONG_AXIS_WEIGHT)
            .addScaledVector(this.middleAxis, MIDDLE_AXIS_WEIGHT)
            .addScaledVector(this.distalAxis, DISTAL_AXIS_WEIGHT);
        if (metacarpalAxisAvailable && this.metacarpalAxis.lengthSq() >= EPSILON_SQ) {
            this.metacarpalAxis.normalize();
            record.weightedDirection.addScaledVector(this.metacarpalAxis, METACARPAL_AXIS_WEIGHT);
        }
        if (record.weightedDirection.lengthSq() < EPSILON_SQ) {
            this.markUnavailable(record, nowMs, true);
            return record;
        }
        record.weightedDirection.normalize();

        // Best-fit backbone intentionally excludes the fingertip. Proximal,
        // intermediate, and distal positions define the stable pointing spine;
        // the tip remains a bounded refinement signal through the preserved 482
        // weighted estimator and distal tangent. This prevents pinch articulation
        // from dragging the backbone itself. PCA/power iteration uses scalar
        // covariance only; no allocations or matrix objects.
        this.centroid.copy(proximal.position)
            .add(intermediate.position)
            .add(distal.position)
            .multiplyScalar(1 / 3);
        const px = proximal.position.x - this.centroid.x;
        const py = proximal.position.y - this.centroid.y;
        const pz = proximal.position.z - this.centroid.z;
        const ix = intermediate.position.x - this.centroid.x;
        const iy = intermediate.position.y - this.centroid.y;
        const iz = intermediate.position.z - this.centroid.z;
        const dx = distal.position.x - this.centroid.x;
        const dy = distal.position.y - this.centroid.y;
        const dz = distal.position.z - this.centroid.z;
        const cxx = px * px + ix * ix + dx * dx;
        const cxy = px * py + ix * iy + dx * dy;
        const cxz = px * pz + ix * iz + dx * dz;
        const cyy = py * py + iy * iy + dy * dy;
        const cyz = py * pz + iy * iz + dy * dz;
        const czz = pz * pz + iz * iz + dz * dz;
        this.centerline.copy(this.proximalAxis);
        for (let iteration = 0; iteration < 4; iteration += 1) {
            const vx = this.centerline.x;
            const vy = this.centerline.y;
            const vz = this.centerline.z;
            this.powerScratch.set(
                cxx * vx + cxy * vy + cxz * vz,
                cxy * vx + cyy * vy + cyz * vz,
                cxz * vx + cyz * vy + czz * vz,
            );
            if (this.powerScratch.lengthSq() < EPSILON_SQ)
                break;
            this.centerline.copy(this.powerScratch).normalize();
        }
        if (this.centerline.dot(this.longAxis) < 0)
            this.centerline.negate();
        record.centerlineDirection.copy(this.centerline);

        record.extensionRatio = clamp01(longLength / chainLength);
        record.segmentCoherence = clamp01(
            (this.segmentA.dot(this.segmentB) + this.segmentB.dot(this.segmentC)) * 0.5,
        );
        record.axisCoherence = clamp01(
            (this.longAxis.dot(this.middleAxis)
                + this.middleAxis.dot(this.distalAxis)
                + this.longAxis.dot(this.distalAxis)) / 3,
        );
        record.estimatorAgreement = clamp01(
            (record.weightedDirection.dot(this.centerline)
                + this.centerline.dot(this.proximalAxis)
                + record.weightedDirection.dot(this.proximalAxis)) / 3,
        );
        const distalAlignment = clamp01((this.distalAxis.dot(this.centerline) - 0.66) / 0.34);
        record.distalAuthority = distalAlignment * record.segmentCoherence;

        // One authoritative fused direction. When estimators agree, preserve the
        // responsive 482 weighted signal. As disagreement rises, authority shifts
        // toward the stable backbone instead of increasing temporal smoothing.
        const agreementGate = clamp01((record.estimatorAgreement - 0.88) / 0.12);
        record.weightedAuthority = THREE.MathUtils.lerp(
            FUSED_WEIGHTED_SIGNAL_MIN,
            FUSED_WEIGHTED_SIGNAL_MAX,
            agreementGate,
        );
        record.centerlineAuthority = THREE.MathUtils.lerp(
            FUSED_CENTERLINE_SIGNAL_MAX,
            FUSED_CENTERLINE_SIGNAL_MIN,
            agreementGate,
        );
        record.rawDirection.copy(record.weightedDirection).multiplyScalar(record.weightedAuthority)
            .addScaledVector(this.centerline, record.centerlineAuthority)
            .addScaledVector(this.proximalAxis, FUSED_PROXIMAL_SIGNAL)
            .addScaledVector(this.distalAxis, MAX_DISTAL_REFINEMENT * record.distalAuthority);
        if (record.rawDirection.lengthSq() < EPSILON_SQ) {
            this.markUnavailable(record, nowMs, true);
            return record;
        }
        record.rawDirection.normalize();

        // Distal/tip evidence may refine the pointing spine, never re-aim it by a
        // large angle. Clamp only the disagreement component; deliberate whole
        // hand/chain motion moves the centerline itself and remains immediate.
        const centerDot = THREE.MathUtils.clamp(record.rawDirection.dot(this.centerline), -1, 1);
        const centerAngle = Math.acos(centerDot);
        if (centerAngle > MAX_CENTERLINE_DEVIATION_RADIANS) {
            this.powerScratch.copy(record.rawDirection).addScaledVector(this.centerline, -centerDot);
            if (this.powerScratch.lengthSq() >= EPSILON_SQ) {
                this.powerScratch.normalize();
                record.rawDirection.copy(this.centerline)
                    .multiplyScalar(Math.cos(MAX_CENTERLINE_DEVIATION_RADIANS))
                    .addScaledVector(this.powerScratch, Math.sin(MAX_CENTERLINE_DEVIATION_RADIANS))
                    .normalize();
            }
            else {
                record.rawDirection.copy(this.centerline);
            }
        }

        // PASS69.484 — normal pointing remains the 483 fused estimator. Only as
        // thumb/index converge does authority move toward the proximal/backbone
        // structural direction. Fingertip closure becomes an actuator instead of
        // a long-distance steering input.
        if (record.pinchInfluence > 0 && structuralState?.phase !== "unavailable") {
            this.powerScratch.copy(this.centerline).multiplyScalar(0.62)
                .addScaledVector(this.proximalAxis, 0.30)
                .addScaledVector(record.weightedDirection, 0.08);
            if (this.powerScratch.lengthSq() >= EPSILON_SQ) {
                this.powerScratch.normalize();
                const structuralDirectionBlend = record.pinchInfluence
                    * record.structuralConfidence
                    * PINCH_STRUCTURAL_DIRECTION_AUTHORITY;
                record.rawDirection.lerp(this.powerScratch, structuralDirectionBlend).normalize();
            }
        }

        const clampedDt = Math.max(1 / 240, Math.min(0.1, Number.isFinite(dt) ? dt : 1 / 72));
        record.wristSpeedMetersPerSecond = 0;
        let isolatedArticulation = 0;
        if (record.temporalReferenceInitialized) {
            const rawDelta = safeAngle(record.previousRawDirection, record.rawDirection);
            const baseDelta = safeAngle(record.previousBaseAxis, this.baseAxis);
            if (wrist?.valid) {
                this.wristDelta.copy(wrist.position).sub(record.previousWristPosition);
                record.wristSpeedMetersPerSecond = this.wristDelta.length() / clampedDt;
            }
            const unexplainedAngularDelta = Math.max(0, rawDelta - baseDelta - THREE.MathUtils.degToRad(0.35));
            const quietHand = 1 - clamp01(record.wristSpeedMetersPerSecond / 0.18);
            isolatedArticulation = clamp01(unexplainedAngularDelta / THREE.MathUtils.degToRad(5.0)) * quietHand;
        }
        record.isolatedArticulation = isolatedArticulation;

        record.confidence = clamp01(
            record.extensionRatio * 0.46
                + record.segmentCoherence * 0.22
                + record.axisCoherence * 0.14
                + record.estimatorAgreement * 0.18,
        );
        if (record.pinchInfluence > 0 && structuralState?.phase !== "unavailable") {
            const structuralFloor = record.structuralConfidence * PINCH_STRUCTURAL_CONFIDENCE_FLOOR_SCALE;
            record.confidence = THREE.MathUtils.lerp(
                record.confidence,
                Math.max(record.confidence, structuralFloor),
                record.pinchInfluence,
            );
        }

        const previousPhase = record.phase;
        const nextPhase = this.resolvePhase(previousPhase, record.confidence);
        if (nextPhase !== previousPhase) {
            record.phase = nextPhase;
            record.transitionAtMs = nowMs;
        }

        if (record.phase === XR_INDEX_AIM_PHASE.UNAVAILABLE) {
            record.directionInitialized = false;
            record.originInitialized = false;
            this.storeTemporalReference(record, wrist);
            record.lastUpdateAtMs = nowMs;
            return record;
        }

        if (!record.directionInitialized) {
            record.resolvedDirection.copy(record.rawDirection);
            record.directionInitialized = true;
        }
        else {
            const disagreement = 1 - record.estimatorAgreement;
            const filterTauMs = BASE_FILTER_TAU_MS
                + (1 - record.confidence) * LOW_CONFIDENCE_FILTER_EXTRA_MS
                + disagreement * DISAGREEMENT_FILTER_EXTRA_MS
                + isolatedArticulation * ISOLATED_ARTICULATION_FILTER_EXTRA_MS;
            const alpha = 1 - Math.exp(-(clampedDt * 1000) / filterTauMs);
            record.resolvedDirection.lerp(record.rawDirection, alpha);
            if (record.resolvedDirection.lengthSq() < EPSILON_SQ) {
                this.markUnavailable(record, nowMs, true);
                return record;
            }
            record.resolvedDirection.normalize();
        }

        // PASS69.485 — one structural ray, two phase-dependent emitters.
        // The mathematical ray is rooted at the index MCP/base. Normal pointing
        // keeps the proven index-side emitter; pinch transition moves the visible
        // and semantic emitter toward the web/clasp candidate. Both are projected
        // onto the SAME resolved index-derived ray so origin changes cannot steer.
        this.projectScratch.copy(distal.position).sub(this.centroid);
        const distalProjection = this.projectScratch.dot(this.centerline);
        this.projectedDistal.copy(this.centroid).addScaledVector(this.centerline, distalProjection);
        record.rawOrigin.copy(this.projectedDistal)
            .addScaledVector(this.centerline, segmentCLength + FINGERTIP_FORWARD_OFFSET_METERS);

        if (structuralState?.structuralRoot?.isVector3)
            record.structuralRoot.copy(structuralState.structuralRoot);
        else if (metacarpal?.valid)
            record.structuralRoot.copy(metacarpal.position).lerp(proximal.position, 0.24);
        else
            record.structuralRoot.copy(proximal.position);

        this.rootToEmitter.copy(record.rawOrigin).sub(record.structuralRoot);
        const indexAlong = Math.max(0, this.rootToEmitter.dot(record.resolvedDirection));
        record.projectedIndexEmitter.copy(record.structuralRoot)
            .addScaledVector(record.resolvedDirection, indexAlong);

        if (structuralState?.resolvedEmitter?.isVector3) {
            this.rootToEmitter.copy(structuralState.resolvedEmitter).sub(record.structuralRoot);
            const webAlong = Math.max(0, this.rootToEmitter.dot(record.resolvedDirection));
            record.projectedWebEmitter.copy(record.structuralRoot)
                .addScaledVector(record.resolvedDirection, webAlong);
        }
        else {
            record.projectedWebEmitter.copy(record.projectedIndexEmitter);
        }

        if (record.structuralPhase === "pinch-structural")
            record.activeEmitterBlend = 1;
        else if (record.structuralPhase === "pinch-transition")
            record.activeEmitterBlend = smooth01(record.pinchInfluence) * PINCH_STRUCTURAL_ORIGIN_AUTHORITY;
        else
            record.activeEmitterBlend = 0;

        record.rawOrigin.copy(record.projectedIndexEmitter)
            .lerp(record.projectedWebEmitter, record.activeEmitterBlend);
        this.rootToEmitter.copy(record.rawOrigin).sub(record.structuralRoot);
        record.rawOriginDistance = Math.max(0, this.rootToEmitter.dot(record.resolvedDirection));
        if (!record.originInitialized) {
            record.originDistance = record.rawOriginDistance;
            record.originInitialized = true;
        }
        else {
            const originAlpha = 1 - Math.exp(-(clampedDt * 1000) / ORIGIN_FILTER_TAU_MS);
            record.originDistance = THREE.MathUtils.lerp(record.originDistance, record.rawOriginDistance, originAlpha);
        }
        // Reconstruct from scalar distance every update so smoothing can never
        // pull the emitter off the current structural ray during hand rotation.
        record.origin.copy(record.structuralRoot)
            .addScaledVector(record.resolvedDirection, record.originDistance);

        this.storeTemporalReference(record, wrist);
        record.lastUpdateAtMs = nowMs;
        return record;
    }

    storeTemporalReference(record, wrist) {
        record.previousRawDirection.copy(record.rawDirection);
        record.previousBaseAxis.copy(this.baseAxis);
        if (wrist?.valid)
            record.previousWristPosition.copy(wrist.position);
        record.temporalReferenceInitialized = true;
    }

    resolvePhase(previousPhase, confidence) {
        if (confidence < TRACKABLE_CONFIDENCE)
            return XR_INDEX_AIM_PHASE.UNAVAILABLE;
        if (confidence >= POINT_ACQUIRE_CONFIDENCE)
            return XR_INDEX_AIM_PHASE.POINTING;
        if (previousPhase === XR_INDEX_AIM_PHASE.POINTING && confidence >= POINT_RELEASE_CONFIDENCE)
            return XR_INDEX_AIM_PHASE.POINTING;
        if (previousPhase === XR_INDEX_AIM_PHASE.POINTING || previousPhase === XR_INDEX_AIM_PHASE.DEGRADED)
            return XR_INDEX_AIM_PHASE.DEGRADED;
        return XR_INDEX_AIM_PHASE.CANDIDATE;
    }

    markUnavailable(record, nowMs, clearMetrics = false) {
        if (record.phase !== XR_INDEX_AIM_PHASE.UNAVAILABLE) {
            record.phase = XR_INDEX_AIM_PHASE.UNAVAILABLE;
            record.transitionAtMs = nowMs;
        }
        if (clearMetrics) {
            record.confidence = 0;
            record.extensionRatio = 0;
            record.segmentCoherence = 0;
            record.axisCoherence = 0;
            record.estimatorAgreement = 0;
            record.distalAuthority = 0;
            record.weightedAuthority = FUSED_WEIGHTED_SIGNAL_MAX;
            record.centerlineAuthority = FUSED_CENTERLINE_SIGNAL_MIN;
            record.isolatedArticulation = 0;
            record.wristSpeedMetersPerSecond = 0;
            record.structuralPhase = "unavailable";
            record.pinchInfluence = 0;
            record.structuralConfidence = 0;
            record.structuralRadialError = 0;
            record.activeEmitterBlend = 0;
            record.originDistance = 0;
            record.rawOriginDistance = 0;
            record.structuralRoot.set(0, 0, 0);
            record.projectedIndexEmitter.set(0, 0, 0);
            record.projectedWebEmitter.set(0, 0, 0);
            record.temporalReferenceInitialized = false;
        }
        record.directionInitialized = false;
        record.originInitialized = false;
        record.lastUpdateAtMs = nowMs;
    }

    reset() {
        for (const record of this.records) {
            record.phase = XR_INDEX_AIM_PHASE.UNAVAILABLE;
            record.confidence = 0;
            record.extensionRatio = 0;
            record.segmentCoherence = 0;
            record.axisCoherence = 0;
            record.estimatorAgreement = 0;
            record.distalAuthority = 0;
            record.weightedAuthority = FUSED_WEIGHTED_SIGNAL_MAX;
            record.centerlineAuthority = FUSED_CENTERLINE_SIGNAL_MIN;
            record.isolatedArticulation = 0;
            record.wristSpeedMetersPerSecond = 0;
            record.structuralPhase = "unavailable";
            record.pinchInfluence = 0;
            record.structuralConfidence = 0;
            record.structuralRadialError = 0;
            record.activeEmitterBlend = 0;
            record.originDistance = 0;
            record.rawOriginDistance = 0;
            record.structuralRoot.set(0, 0, 0);
            record.projectedIndexEmitter.set(0, 0, 0);
            record.projectedWebEmitter.set(0, 0, 0);
            record.origin.set(0, 0, 0);
            record.rawOrigin.set(0, 0, 0);
            record.rawDirection.set(0, 0, -1);
            record.resolvedDirection.set(0, 0, -1);
            record.weightedDirection.set(0, 0, -1);
            record.centerlineDirection.set(0, 0, -1);
            record.previousRawDirection.set(0, 0, -1);
            record.previousBaseAxis.set(0, 0, -1);
            record.previousWristPosition.set(0, 0, 0);
            record.directionInitialized = false;
            record.originInitialized = false;
            record.temporalReferenceInitialized = false;
            record.transitionAtMs = 0;
            record.lastUpdateAtMs = 0;
        }
    }
}
