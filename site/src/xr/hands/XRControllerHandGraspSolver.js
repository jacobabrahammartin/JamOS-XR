import * as THREE from "three";
import { XR_HAND_JOINTS, XR_HAND_VISUAL_RIG_STATE } from "./XRHandJointSampler.js";

const ONE = new THREE.Vector3(1, 1, 1);
const EPSILON = 1e-7;
const EPSILON_SQ = 1e-10;

export const XR_CONTROLLER_GRASP_PHASE = Object.freeze({
    FREE: "free",
    APPROACH: "approach",
    WRAPPING: "wrapping",
    HELD: "held",
    RELEASING: "releasing",
});

export const XR_CONTROLLER_ROOTED_PRESENTATION_PHASE = Object.freeze({
    FREE: "free",
    CALIBRATING: "calibrating",
    REACQUIRING: "reacquiring",
    HELD: "held",
    POSE_WITHHELD: "pose-withheld",
});

const XR_CONTROLLER_ROOTED_PRESENTATION_EVENT = Object.freeze({
    PICKUP_WITH_CALIBRATION: "pickup-with-calibration",
    HELD_WITH_CALIBRATION: "held-with-calibration",
    HELD_NEEDS_CALIBRATION: "held-needs-calibration",
    CALIBRATION_COMMITTED: "calibration-committed",
    RELEASED: "released",
    PICKUP_CANCELLED: "pickup-cancelled",
    CURRENT_POSE_LOST: "current-pose-lost",
});

const XR_CONTROLLER_ROOTED_PRESENTATION_TRANSITIONS = Object.freeze({
    [XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.FREE]: Object.freeze({
        [XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.PICKUP_WITH_CALIBRATION]: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.REACQUIRING,
        [XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.HELD_WITH_CALIBRATION]: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.HELD,
        [XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.HELD_NEEDS_CALIBRATION]: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.CALIBRATING,
        [XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.CURRENT_POSE_LOST]: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.POSE_WITHHELD,
    }),
    [XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.CALIBRATING]: Object.freeze({
        [XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.CALIBRATION_COMMITTED]: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.HELD,
        [XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.RELEASED]: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.FREE,
        [XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.PICKUP_CANCELLED]: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.FREE,
        [XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.CURRENT_POSE_LOST]: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.POSE_WITHHELD,
    }),
    [XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.REACQUIRING]: Object.freeze({
        [XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.HELD_WITH_CALIBRATION]: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.HELD,
        [XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.RELEASED]: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.FREE,
        [XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.PICKUP_CANCELLED]: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.FREE,
        [XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.CURRENT_POSE_LOST]: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.POSE_WITHHELD,
    }),
    [XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.HELD]: Object.freeze({
        [XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.RELEASED]: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.FREE,
        [XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.CURRENT_POSE_LOST]: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.POSE_WITHHELD,
    }),
    [XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.POSE_WITHHELD]: Object.freeze({
        [XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.PICKUP_WITH_CALIBRATION]: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.REACQUIRING,
        [XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.HELD_WITH_CALIBRATION]: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.HELD,
        [XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.HELD_NEEDS_CALIBRATION]: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.CALIBRATING,
        [XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.RELEASED]: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.FREE,
    }),
});

const XR_CONTROLLER_ROOTED_ACTIVE_PHASES = new Set([
    XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.REACQUIRING,
    XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.HELD,
]);

// PASS69.504 — controller-surface anatomical grasp invariant.
// Controller grasp is never a replacement hand animation. Live XRHand joints
// remain authoritative whenever usable. When they are unavailable, fallback
// articulation is solved as fixed-length finger chains against controller grip
// and component contact surfaces. No fallback path is allowed to independently
// lerp joint positions toward authored curl coordinates or change phalanx length.

const FINGER_CHAINS = Object.freeze({
    thumb: Object.freeze([
        "thumb-metacarpal",
        "thumb-phalanx-proximal",
        "thumb-phalanx-distal",
        "thumb-tip",
    ]),
    index: Object.freeze([
        "index-finger-metacarpal",
        "index-finger-phalanx-proximal",
        "index-finger-phalanx-intermediate",
        "index-finger-phalanx-distal",
        "index-finger-tip",
    ]),
    middle: Object.freeze([
        "middle-finger-metacarpal",
        "middle-finger-phalanx-proximal",
        "middle-finger-phalanx-intermediate",
        "middle-finger-phalanx-distal",
        "middle-finger-tip",
    ]),
    ring: Object.freeze([
        "ring-finger-metacarpal",
        "ring-finger-phalanx-proximal",
        "ring-finger-phalanx-intermediate",
        "ring-finger-phalanx-distal",
        "ring-finger-tip",
    ]),
    pinky: Object.freeze([
        "pinky-finger-metacarpal",
        "pinky-finger-phalanx-proximal",
        "pinky-finger-phalanx-intermediate",
        "pinky-finger-phalanx-distal",
        "pinky-finger-tip",
    ]),
});

const FINGER_NAMES = Object.freeze(["thumb", "index", "middle", "ring", "pinky"]);
const FINGER_BY_JOINT = new Map();
const INDEX_IN_CHAIN = new Map();
for (const [finger, chain] of Object.entries(FINGER_CHAINS)) {
    for (let i = 0; i < chain.length; i++) {
        FINGER_BY_JOINT.set(chain[i], finger);
        INDEX_IN_CHAIN.set(chain[i], i);
    }
}

const LIVE_FINGERTIPS = Object.freeze([
    "thumb-tip",
    "index-finger-tip",
    "middle-finger-tip",
    "ring-finger-tip",
    "pinky-finger-tip",
]);
const LAB_RELATIONSHIP_REQUIRED_HAND_JOINTS = Object.freeze([
    "wrist",
    ...LIVE_FINGERTIPS,
    "index-finger-metacarpal",
    "middle-finger-metacarpal",
    "pinky-finger-metacarpal",
]);
const PALM_SAMPLE_JOINTS = Object.freeze([
    "wrist",
    "index-finger-metacarpal",
    "middle-finger-metacarpal",
    "ring-finger-metacarpal",
    "pinky-finger-metacarpal",
]);

// WebXR grip-space relationship hysteresis. These decide whether a grasp
// relationship exists; they do not shape the hand.
const APPROACH_ENTER_METERS = 0.115;
const APPROACH_EXIT_METERS = 0.145;
const WRAP_ENTER_METERS = 0.082;
const HELD_ENTER_METERS = 0.062;
const HELD_RELEASE_METERS = 0.092;
const RELEASE_FREE_METERS = 0.128;
const WRAP_CONTACT_MIN = 0.12;
const HELD_CONTACT_MIN = 0.20;
const HELD_CONTACT_RELEASE = 0.07;
const CONTACT_RADIUS_METERS = 0.090;

// PASS69.498E — Lab-proven physical grasp evidence, scoped to held-hand
// presentation only. This score never gates controller rays, session ownership,
// XRWB, or source registration. It only decides when the existing hand visual may
// adopt a controller-rooted palm presentation.
const LAB_HELD_SCORE = 0.66;
const LAB_RELEASED_SCORE = 0.30;
const LAB_PICKUP_HOLD_MS = 180;
const LAB_RELEASE_HOLD_MS = 350;
const LAB_TRACKING_LOSS_GRACE_MS = 450;
const LAB_DISTANCE_NEAR_METERS = 0.070;
const LAB_DISTANCE_FAR_METERS = 0.190;
const PARTIAL_EVIDENCE_RELEASE_STATES = new Set(["held", "release-candidate"]);
const LAB_FINGER_NEAR_METERS = 0.055;
const LAB_FINGER_FAR_METERS = 0.155;

// Fallback anatomy is derived from the production hand bind pose. WebXR defines
// +Y roughly toward the arm and -Z along the held object toward the thumb, so
// wrist->fingers is calibrated toward -Y and palm->thumb toward -Z.
const WRIST_ARM_OFFSET_METERS = 0.078;
const TARGET_THUMB_DIRECTION = new THREE.Vector3(0, 0, -1);

// Compact grip contact envelope. The profile GLB supplies real trigger/squeeze/
// thumb control locations; only the handle body needs this device-independent
// capsule approximation around the WebXR grip origin.
const HANDLE_RADIUS_METERS = 0.0185;
const HANDLE_HALF_LENGTH_METERS = 0.058;
const HANDLE_JOINT_CLEARANCE_METERS = 0.0030;
const HANDLE_SOLVER_CLEARANCE_GUARD_METERS = 0.0010;
const HANDLE_CONTACT_RADIUS_METERS = HANDLE_RADIUS_METERS + HANDLE_JOINT_CLEARANCE_METERS;
const COMPONENT_CONTACT_SKIN_METERS = 0.0025;
const COMPONENT_CONTACT_MAX_DISTANCE_METERS = 0.145;
const FABRIK_ITERATIONS = 8;

// Anatomical turn limits are hard fallback invariants. The IK may miss an exact
// controller contact target, but it may never fold a phalanx backward to reach it.
// Root limits constrain the first segment against the authored open-hand basis;
// subsequent limits constrain each segment against the preceding solved segment.
const FINGER_ROOT_MAX_TURN_RADIANS = Object.freeze({
    thumb: THREE.MathUtils.degToRad(82),
    index: THREE.MathUtils.degToRad(72),
    middle: THREE.MathUtils.degToRad(72),
    ring: THREE.MathUtils.degToRad(76),
    pinky: THREE.MathUtils.degToRad(80),
});
const FINGER_MAX_TURN_RADIANS = Object.freeze({
    thumb: Object.freeze([THREE.MathUtils.degToRad(72), THREE.MathUtils.degToRad(82)]),
    index: Object.freeze([THREE.MathUtils.degToRad(85), THREE.MathUtils.degToRad(105), THREE.MathUtils.degToRad(85)]),
    middle: Object.freeze([THREE.MathUtils.degToRad(85), THREE.MathUtils.degToRad(105), THREE.MathUtils.degToRad(85)]),
    ring: Object.freeze([THREE.MathUtils.degToRad(88), THREE.MathUtils.degToRad(105), THREE.MathUtils.degToRad(85)]),
    pinky: Object.freeze([THREE.MathUtils.degToRad(92), THREE.MathUtils.degToRad(105), THREE.MathUtils.degToRad(88)]),
});

// Source changes use a single rigid hand bridge, never independent joint
// translation. A rigid bridge preserves every authored segment length while the
// whole fallback hand converges into the controller's native grip frame.
const BRIDGE_MAX_TRANSLATION_METERS_PER_SECOND = 1.8;
const BRIDGE_MAX_ROTATION_RADIANS_PER_SECOND = 18.0;
const BRIDGE_SETTLE_TRANSLATION_METERS = 0.0015;
const BRIDGE_SETTLE_ROTATION_RADIANS = THREE.MathUtils.degToRad(2.5);

// Existing live-return continuity remains bounded from the last rendered pose.
const LIVE_JOINT_MAX_TRANSLATION_METERS_PER_SECOND = 1.8;
const LIVE_JOINT_MAX_ROTATION_RADIANS_PER_SECOND = 18.0;
const LIVE_JOINT_SETTLE_POSITION_METERS = 0.0015;
const LIVE_JOINT_SETTLE_ROTATION_RADIANS = THREE.MathUtils.degToRad(2.5);

const CLOSURE_SMOOTH_SECONDS = 0.075;
const RELEASE_CLOSURE = Object.freeze({
    thumb: 0.16,
    index: 0.14,
    middle: 0.18,
    ring: 0.18,
    pinky: 0.18,
});

// PASS69.498C — scoped controller-rooted live-hand presentation. These constants
// affect only the visual relationship between an already tracked same-side hand
// and controller. They do not gate controller input, source ownership, session
// boundaries, hand visibility, gestures, poke, grab, or materialization.
const HELD_CALIBRATION_TARGET_SAMPLES = 20;
const HELD_CALIBRATION_STABLE_POSITION_STEP_METERS = 0.006;
const HELD_CALIBRATION_STABLE_ANGLE_STEP_RADIANS = THREE.MathUtils.degToRad(6);
const HELD_CALIBRATION_MAX_POSITION_RESIDUAL_METERS = 0.008;
const HELD_CALIBRATION_MAX_ANGLE_RESIDUAL_RADIANS = THREE.MathUtils.degToRad(8);
const HELD_CALIBRATION_MIN_QUALITY = 0.62;
const HELD_PRESENTATION_FORCE_RELEASE_METERS = 0.16;
const HELD_CONTACT_CLEARANCE_METERS = 0.004;
const HELD_CONTACT_MAX_CORRECTION_METERS = 0.012;
const HELD_CONTACT_SURFACE_EPSILON_METERS = 0.0002;
const HELD_CONTACT_MIN_SEGMENT_METERS = 0.008;

const HELD_CONTACT_CHAINS = Object.freeze({
    index: Object.freeze({
        start: "index-finger-phalanx-intermediate",
        tip: "index-finger-tip",
        weightedJoints: Object.freeze([
            Object.freeze(["index-finger-phalanx-intermediate", 0.25]),
            Object.freeze(["index-finger-phalanx-distal", 0.70]),
            Object.freeze(["index-finger-tip", 1.00]),
        ]),
    }),
    thumb: Object.freeze({
        start: "thumb-phalanx-proximal",
        tip: "thumb-tip",
        weightedJoints: Object.freeze([
            Object.freeze(["thumb-phalanx-proximal", 0.25]),
            Object.freeze(["thumb-phalanx-distal", 0.70]),
            Object.freeze(["thumb-tip", 1.00]),
        ]),
    }),
});

function createVectorMap() {
    const out = new Map();
    for (const name of XR_HAND_JOINTS)
        out.set(name, new THREE.Vector3());
    return out;
}

function createQuaternionMap() {
    const out = new Map();
    for (const name of XR_HAND_JOINTS)
        out.set(name, new THREE.Quaternion());
    return out;
}

function createPoseCache() {
    return {
        positions: createVectorMap(),
        quaternions: createQuaternionMap(),
        targetPositions: createVectorMap(),
        targetQuaternions: createQuaternionMap(),
    };
}

function createKinematicsCache(side) {
    const openPositions = createVectorMap();
    const chainPoints = new Map();
    const segmentLengths = new Map();
    const contactTargets = new Map();
    const contactKinds = new Map();
    const contactErrorMeters = new Map();
    const sideSign = dorsumSideSign(side);
    const wristAnchorPosition = new THREE.Vector3(0, sideSign * WRIST_ARM_OFFSET_METERS, 0);
    const targetFingerForward = new THREE.Vector3(0, -sideSign, 0);
    for (const [finger, chain] of Object.entries(FINGER_CHAINS)) {
        chainPoints.set(finger, chain.map(() => new THREE.Vector3()));
        segmentLengths.set(finger, new Array(Math.max(0, chain.length - 1)).fill(0));
        contactTargets.set(finger, new THREE.Vector3());
        contactKinds.set(finger, "unresolved");
        contactErrorMeters.set(finger, Number.POSITIVE_INFINITY);
    }
    return {
        ready: false,
        bindToGripQuaternion: new THREE.Quaternion(),
        wristAnchorPosition,
        targetFingerForward,
        openPositions,
        chainPoints,
        segmentLengths,
        contactTargets,
        contactKinds,
        contactErrorMeters,
        maxSegmentLengthError: 0,
        maxJointTurnRadians: 0,
        maximumConfiguredJointTurnRadians: Math.max(
            ...Object.values(FINGER_ROOT_MAX_TURN_RADIANS),
            ...Object.values(FINGER_MAX_TURN_RADIANS).flat(),
        ),
    };
}

function createControllerProfileCache() {
    return {
        motionController: null,
        profileId: "unavailable",
        ready: false,
        descriptors: new Map(),
    };
}

function createHeldContactFingerState() {
    return {
        active: false,
        penetrationMeters: 0,
        correctionMeters: 0,
        surfaceName: "none",
    };
}

function createHeldPresentationState() {
    return {
        active: false,
        rootedPhase: XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.FREE,
        calibrationEpoch: 0,
        sampleCount: 0,
        hasPreviousRelative: false,
        measuredGripToPalmPosition: new THREE.Vector3(),
        measuredGripToPalmQuaternion: new THREE.Quaternion(),
        previousRelativePosition: new THREE.Vector3(),
        previousRelativeQuaternion: new THREE.Quaternion(),
        positionSamples: Array.from({ length: HELD_CALIBRATION_TARGET_SAMPLES }, () => new THREE.Vector3()),
        quaternionSamples: Array.from({ length: HELD_CALIBRATION_TARGET_SAMPLES }, () => new THREE.Quaternion()),
        calibrationQuality: 0,
        positionResidualMeters: 0,
        angularResidualRadians: 0,
        articulationJointCount: 0,
        reason: "free-live-tracking",
        trimEnabled: true,
        trimPositionMeters: new THREE.Vector3(),
        trimRotationRadians: new THREE.Vector3(),
        trimQuaternion: new THREE.Quaternion(),
        physical: {
            state: "unknown",
            score: 0,
            palmDistanceMeters: Number.POSITIVE_INFINITY,
            fingerEnclosure: 0,
            motionCorrelation: 0,
            supportingInput: 0,
            stateEnteredAtMs: 0,
            candidateOriginState: "unknown",
            initialReleaseEnteredAtMs: 0,
            trackingLossEnteredAtMs: 0,
            hasPrevious: false,
            previousPalm: new THREE.Vector3(),
            previousController: new THREE.Vector3(),
        },
        contact: {
            enabled: true,
            clearanceMeters: HELD_CONTACT_CLEARANCE_METERS,
            index: createHeldContactFingerState(),
            thumb: createHeldContactFingerState(),
        },
        contactMeshCache: {
            root: null,
            motionController: null,
            rootChildCount: -1,
            ready: false,
            meshes: [],
        },
    };
}

function createState(side) {
    return {
        side,
        initialized: false,
        bindReady: false,
        phase: XR_CONTROLLER_GRASP_PHASE.FREE,
        phaseEpoch: 0,
        phaseChangedAtMs: 0,
        lastNowMs: 0,
        controllerSourceRef: null,
        controllerSourceEpoch: 0,
        lastPoseSource: "none",
        bridgeActive: false,
        fallbackBridgeActive: false,
        fallbackBridgeOffset: new THREE.Vector3(),
        fallbackBridgeRotation: new THREE.Quaternion(),
        hasLastGrip: false,
        lastGripMatrixWorld: new THREE.Matrix4(),
        wristAnchorDistance: Number.POSITIVE_INFINITY,
        contactConfidence: 0,
        orientationConfidence: 0,
        graspConfidence: 0,
        correctionMeters: 0,
        closures: {
            thumb: RELEASE_CLOSURE.thumb,
            index: RELEASE_CLOSURE.index,
            middle: RELEASE_CLOSURE.middle,
            ring: RELEASE_CLOSURE.ring,
            pinky: RELEASE_CLOSURE.pinky,
        },
        targetClosures: {
            thumb: RELEASE_CLOSURE.thumb,
            index: RELEASE_CLOSURE.index,
            middle: RELEASE_CLOSURE.middle,
            ring: RELEASE_CLOSURE.ring,
            pinky: RELEASE_CLOSURE.pinky,
        },
        pose: createPoseCache(),
        kinematics: createKinematicsCache(side),
        controllerProfile: createControllerProfileCache(),
        heldPresentation: createHeldPresentationState(),
        lastReason: "init",
    };
}

function damp(current, target, dt) {
    const alpha = 1 - Math.exp(-Math.max(0, dt) / CLOSURE_SMOOTH_SECONDS);
    return THREE.MathUtils.lerp(current, target, alpha);
}

function dorsumSideSign(side) {
    return side === "right" ? 1 : -1;
}

function clamp01(value) {
    return THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
}

export class XRControllerHandGraspSolver {
    constructor() {
        this.states = new Map([
            ["left", createState("left")],
            ["right", createState("right")],
        ]);
        this.livePalmWorld = new THREE.Vector3();
        this.livePalmInGrip = new THREE.Vector3();
        this.liveTipInGrip = new THREE.Vector3();
        this.liveCorrectionWorld = new THREE.Vector3();
        this.correctedWorldPosition = new THREE.Vector3();
        this.parentInverse = new THREE.Matrix4();
        this.gripWorldInverse = new THREE.Matrix4();
        this.gripWorldQuaternion = new THREE.Quaternion();
        this.gripWorldQuaternionInverse = new THREE.Quaternion();
        this.gripLocalMatrix = new THREE.Matrix4();
        this.jointWorldMatrix = new THREE.Matrix4();
        this.jointLocalMatrix = new THREE.Matrix4();
        this.poseMatrix = new THREE.Matrix4();
        this.poseScale = new THREE.Vector3(1, 1, 1);
        this.bindDirection = new THREE.Vector3();
        this.targetDirection = new THREE.Vector3();
        this.deltaQuaternion = new THREE.Quaternion();
        this.baseQuaternion = new THREE.Quaternion();
        this.scratchPosition = new THREE.Vector3();
        this.scratchPosition2 = new THREE.Vector3();
        this.scratchPosition3 = new THREE.Vector3();
        this.targetLocalPosition = new THREE.Vector3();
        this.targetLocalQuaternion = new THREE.Quaternion();
        this.scratchQuaternion = new THREE.Quaternion();
        this.scratchQuaternion2 = new THREE.Quaternion();
        this.identityQuaternion = new THREE.Quaternion();
        this.sourceForward = new THREE.Vector3();
        this.sourceThumb = new THREE.Vector3();
        this.sourceNormal = new THREE.Vector3();
        this.targetNormal = new THREE.Vector3();
        this.sourceBasis = new THREE.Matrix4();
        this.targetBasis = new THREE.Matrix4();
        this.basisRotation = new THREE.Matrix4();
        this.box = new THREE.Box3();
        this.tempBox = new THREE.Box3();
        this.boxSize = new THREE.Vector3();
        this.nodeInverse = new THREE.Matrix4();
        this.nodeRelativeMatrix = new THREE.Matrix4();
        this.bridgedPosition = new THREE.Vector3();
        this.bridgedQuaternion = new THREE.Quaternion();
        this.currentWristWorldPosition = new THREE.Vector3();
        this.currentWristWorldQuaternion = new THREE.Quaternion();
        this.currentWristGripPosition = new THREE.Vector3();
        this.currentWristGripQuaternion = new THREE.Quaternion();
        this.referenceDirection = new THREE.Vector3();
        this.desiredDirection = new THREE.Vector3();
        this.clampedDirection = new THREE.Vector3();
        this.openSegmentDirection = new THREE.Vector3();

        // PASS69.498C held-hand presentation scratch. All objects are reused; the
        // XR-frame hot path allocates no vectors, quaternions, matrices, or rays.
        this.palmPosition = new THREE.Vector3();
        this.palmQuaternion = new THREE.Quaternion();
        this.palmXAxis = new THREE.Vector3();
        this.palmYAxis = new THREE.Vector3();
        this.palmZAxis = new THREE.Vector3();
        this.palmBasis = new THREE.Matrix4();
        this.relativeGripPalmPosition = new THREE.Vector3();
        this.relativeGripPalmQuaternion = new THREE.Quaternion();
        this.previousSampleQuaternion = new THREE.Quaternion();
        this.calibrationQuaternionSum = new THREE.Vector4();
        this.heldPalmWorldPosition = new THREE.Vector3();
        this.heldPalmWorldQuaternion = new THREE.Quaternion();
        this.inversePalmQuaternion = new THREE.Quaternion();
        this.palmLocalJointPosition = new THREE.Vector3();
        this.palmLocalJointQuaternion = new THREE.Quaternion();
        this.heldJointWorldPosition = new THREE.Vector3();
        this.heldJointWorldQuaternion = new THREE.Quaternion();
        this.gripWorldPosition = new THREE.Vector3();
        this.physicalPalmDelta = new THREE.Vector3();
        this.physicalControllerDelta = new THREE.Vector3();
        this.physicalTrimQuaternion = new THREE.Quaternion();
        this.physicalTrimEuler = new THREE.Euler(0, 0, 0, "XYZ");

        this.contactRay = new THREE.Ray();
        this.contactMeshInverse = new THREE.Matrix4();
        this.contactLocalStart = new THREE.Vector3();
        this.contactLocalEnd = new THREE.Vector3();
        this.contactLocalDirection = new THREE.Vector3();
        this.contactBoxHit = new THREE.Vector3();
        this.contactTriangleA = new THREE.Vector3();
        this.contactTriangleB = new THREE.Vector3();
        this.contactTriangleC = new THREE.Vector3();
        this.contactLocalHit = new THREE.Vector3();
        this.contactWorldHit = new THREE.Vector3();
        this.contactStartWorld = new THREE.Vector3();
        this.contactTipWorld = new THREE.Vector3();
        this.contactDirectionWorld = new THREE.Vector3();
        this.contactTargetWorld = new THREE.Vector3();
        this.contactCorrectionWorld = new THREE.Vector3();
        this.contactCorrectionLocal = new THREE.Vector3();
        this.contactCorrectedTipWorld = new THREE.Vector3();
        this.contactHitDistance = Number.POSITIVE_INFINITY;
        this.contactHitSurfaceName = "none";
        this.contactParentInverse = new THREE.Matrix4();
        this.contactParentInverse3 = new THREE.Matrix3();
    }

    getState(side) {
        return this.states.get(side) ?? null;
    }

    setPhase(state, phase, reason, nowMs) {
        if (!state || state.phase === phase)
            return false;
        state.phase = phase;
        state.phaseEpoch += 1;
        state.phaseChangedAtMs = Number(nowMs) || 0;
        state.lastReason = reason;
        return true;
    }

    hasLabRelationshipHandEvidence(handState) {
        if (handState?.sourcePresent !== true)
            return false;
        for (const name of LAB_RELATIONSHIP_REQUIRED_HAND_JOINTS) {
            if (handState?.joints?.get?.(name)?.valid !== true)
                return false;
        }
        return true;
    }

    prepareEntry(entry) {
        const state = this.getState(entry?.side);
        if (!state || !entry?.bindRelativeByJoint)
            return false;
        if (!state.bindReady) {
            for (const name of XR_HAND_JOINTS) {
                const matrix = entry.bindRelativeByJoint.get(name);
                if (!matrix)
                    return false;
                matrix.decompose(
                    state.pose.positions.get(name),
                    state.pose.quaternions.get(name),
                    this.poseScale,
                );
            }
            state.bindReady = true;
        }
        if (!state.kinematics.ready)
            return this.calibrateFallbackAnatomy(state);
        return true;
    }

    calibrateFallbackAnatomy(state) {
        const pose = state.pose.positions;
        const wrist = pose.get("wrist");
        const thumbMeta = pose.get("thumb-metacarpal");
        const indexMeta = pose.get("index-finger-metacarpal");
        const middleMeta = pose.get("middle-finger-metacarpal");
        if (!wrist || !thumbMeta || !indexMeta || !middleMeta)
            return false;

        this.sourceForward.set(0, 0, 0);
        let tipCount = 0;
        for (const name of ["index-finger-tip", "middle-finger-tip", "ring-finger-tip", "pinky-finger-tip"]) {
            const tip = pose.get(name);
            if (!tip)
                continue;
            this.sourceForward.add(this.scratchPosition.copy(tip).sub(wrist));
            tipCount += 1;
        }
        if (tipCount < 3 || this.sourceForward.lengthSq() <= EPSILON_SQ)
            return false;
        this.sourceForward.multiplyScalar(1 / tipCount).normalize();

        this.scratchPosition.copy(indexMeta).add(middleMeta).multiplyScalar(0.5);
        this.sourceThumb.copy(thumbMeta).sub(this.scratchPosition);
        this.sourceThumb.addScaledVector(this.sourceForward, -this.sourceThumb.dot(this.sourceForward));
        if (this.sourceThumb.lengthSq() <= EPSILON_SQ)
            return false;
        this.sourceThumb.normalize();
        this.sourceNormal.crossVectors(this.sourceForward, this.sourceThumb).normalize();
        this.targetNormal.crossVectors(state.kinematics.targetFingerForward, TARGET_THUMB_DIRECTION).normalize();

        this.sourceBasis.makeBasis(this.sourceThumb, this.sourceNormal, this.sourceForward);
        this.targetBasis.makeBasis(TARGET_THUMB_DIRECTION, this.targetNormal, state.kinematics.targetFingerForward);
        this.basisRotation.copy(this.sourceBasis).invert();
        this.basisRotation.premultiply(this.targetBasis);
        state.kinematics.bindToGripQuaternion.setFromRotationMatrix(this.basisRotation).normalize();

        for (const name of XR_HAND_JOINTS) {
            state.kinematics.openPositions.get(name)
                .copy(pose.get(name))
                .applyQuaternion(state.kinematics.bindToGripQuaternion)
                .add(state.kinematics.wristAnchorPosition);
        }

        state.kinematics.openPositions.get("wrist").copy(state.kinematics.wristAnchorPosition);
        for (const [finger, chain] of Object.entries(FINGER_CHAINS)) {
            const lengths = state.kinematics.segmentLengths.get(finger);
            const points = state.kinematics.chainPoints.get(finger);
            for (let i = 0; i < chain.length; i++) {
                points[i].copy(state.kinematics.openPositions.get(chain[i]));
                if (i < chain.length - 1) {
                    const a = pose.get(chain[i]);
                    const b = pose.get(chain[i + 1]);
                    lengths[i] = a.distanceTo(b);
                }
            }
        }
        state.kinematics.ready = true;
        state.kinematics.maxSegmentLengthError = 0;
        state.kinematics.maxJointTurnRadians = 0;
        state.lastReason = "fallback-anatomy-calibrated";
        return true;
    }

    resolveGripFrame(controller) {
        return controller?.graspFrame?.isObject3D
            ? controller.graspFrame
            : controller?.gripGroup?.isObject3D
                ? controller.gripGroup
                : null;
    }

    hasCurrentGripPose(controller) {
        return controller?.sourcePresent === true
            && controller?.gripPosePhase === "tracked"
            && controller?.gripPosePosition?.isVector3 === true
            && controller?.gripPoseQuaternion?.isQuaternion === true;
    }

    readCurrentGripPose(controller, positionOut, quaternionOut) {
        if (!this.hasCurrentGripPose(controller))
            return false;
        positionOut.copy(controller.gripPosePosition);
        quaternionOut.copy(controller.gripPoseQuaternion).normalize();
        return true;
    }

    computeTrackedPalmCenter(handState, out) {
        out.set(0, 0, 0);
        let count = 0;
        for (const name of PALM_SAMPLE_JOINTS) {
            const joint = handState?.joints?.get?.(name);
            if (!joint?.valid)
                continue;
            out.add(joint.position);
            count += 1;
        }
        if (count > 0)
            out.multiplyScalar(1 / count);
        return count;
    }

    computeTrackedPalmFrame(handState, side, positionOut, quaternionOut) {
        const wrist = handState?.joints?.get?.("wrist");
        const index = handState?.joints?.get?.("index-finger-metacarpal");
        const middle = handState?.joints?.get?.("middle-finger-metacarpal");
        const pinky = handState?.joints?.get?.("pinky-finger-metacarpal");
        if (!wrist?.valid || !index?.valid || !middle?.valid || !pinky?.valid)
            return false;

        positionOut.copy(wrist.position)
            .add(index.position)
            .add(middle.position)
            .add(pinky.position)
            .multiplyScalar(0.25);

        this.palmXAxis.subVectors(index.position, pinky.position);
        this.palmYAxis.subVectors(middle.position, wrist.position);
        if (this.palmXAxis.lengthSq() <= EPSILON_SQ || this.palmYAxis.lengthSq() <= EPSILON_SQ)
            return false;
        this.palmXAxis.normalize();
        if (side === "left")
            this.palmXAxis.multiplyScalar(-1);
        this.palmYAxis.normalize();
        this.palmZAxis.crossVectors(this.palmXAxis, this.palmYAxis);
        if (this.palmZAxis.lengthSq() <= EPSILON_SQ)
            return false;
        this.palmZAxis.normalize();
        this.palmYAxis.crossVectors(this.palmZAxis, this.palmXAxis).normalize();
        this.palmBasis.makeBasis(this.palmXAxis, this.palmYAxis, this.palmZAxis);
        quaternionOut.setFromRotationMatrix(this.palmBasis).normalize();
        return true;
    }

    quaternionAngle(a, b) {
        const dot = THREE.MathUtils.clamp(Math.abs(a.dot(b)), -1, 1);
        return 2 * Math.acos(dot);
    }

    clearHeldCalibration(state, reason = "held-calibration-cleared") {
        const held = state?.heldPresentation;
        if (!held)
            return;
        held.sampleCount = 0;
        held.hasPreviousRelative = false;
        held.reason = reason;
    }

    hasAcceptedHeldCalibration(state) {
        const held = state?.heldPresentation;
        return held?.calibrationEpoch > 0
            && held?.sampleCount >= HELD_CALIBRATION_TARGET_SAMPLES;
    }

    dispatchRootedPresentationEvent(state, event, reason) {
        const held = state?.heldPresentation;
        if (!held)
            return false;
        const nextPhase = XR_CONTROLLER_ROOTED_PRESENTATION_TRANSITIONS[held.rootedPhase]?.[event];
        if (!nextPhase)
            return false;
        held.rootedPhase = nextPhase;
        held.active = XR_CONTROLLER_ROOTED_ACTIVE_PHASES.has(nextPhase);
        held.articulationJointCount = 0;
        held.reason = reason;
        if (!held.active)
            this.resetHeldContactState(state);
        if (nextPhase === XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.FREE) {
            state.bridgeActive = false;
            if (held.calibrationEpoch <= 0 && (held.sampleCount > 0 || held.hasPreviousRelative))
                this.clearHeldCalibration(state, reason);
        }
        return true;
    }

    collectHeldCalibrationSample(state, handState, controller) {
        const held = state?.heldPresentation;
        if (!held
            || !this.readCurrentGripPose(controller, this.gripWorldPosition, this.gripWorldQuaternion)
            || !this.computeTrackedPalmFrame(handState, state.side, this.palmPosition, this.palmQuaternion))
            return false;

        this.gripWorldQuaternionInverse.copy(this.gripWorldQuaternion).invert();

        this.relativeGripPalmPosition
            .subVectors(this.palmPosition, this.gripWorldPosition)
            .applyQuaternion(this.gripWorldQuaternionInverse);
        this.relativeGripPalmQuaternion
            .copy(this.gripWorldQuaternionInverse)
            .multiply(this.palmQuaternion)
            .normalize();

        if (held.hasPreviousRelative) {
            const positionStep = this.relativeGripPalmPosition.distanceTo(held.previousRelativePosition);
            const angularStep = this.quaternionAngle(this.relativeGripPalmQuaternion, held.previousRelativeQuaternion);
            if (positionStep > HELD_CALIBRATION_STABLE_POSITION_STEP_METERS
                || angularStep > HELD_CALIBRATION_STABLE_ANGLE_STEP_RADIANS) {
                held.sampleCount = 0;
                held.reason = `calibrating-wait-stable-${(positionStep * 1000).toFixed(1)}mm-${THREE.MathUtils.radToDeg(angularStep).toFixed(1)}deg`;
                held.previousRelativePosition.copy(this.relativeGripPalmPosition);
                held.previousRelativeQuaternion.copy(this.relativeGripPalmQuaternion);
                held.hasPreviousRelative = true;
                return false;
            }
        }

        const positionSlot = held.positionSamples[held.sampleCount];
        const quaternionSlot = held.quaternionSamples[held.sampleCount];
        if (!positionSlot || !quaternionSlot)
            return false;
        positionSlot.copy(this.relativeGripPalmPosition);
        quaternionSlot.copy(this.relativeGripPalmQuaternion);
        held.sampleCount += 1;
        held.previousRelativePosition.copy(this.relativeGripPalmPosition);
        held.previousRelativeQuaternion.copy(this.relativeGripPalmQuaternion);
        held.hasPreviousRelative = true;
        held.reason = `calibrating-${held.sampleCount}-of-${HELD_CALIBRATION_TARGET_SAMPLES}`;
        return true;
    }

    commitHeldCalibration(state) {
        const held = state?.heldPresentation;
        if (!held || held.sampleCount < HELD_CALIBRATION_TARGET_SAMPLES)
            return false;

        held.measuredGripToPalmPosition.set(0, 0, 0);
        for (let i = 0; i < held.sampleCount; i++)
            held.measuredGripToPalmPosition.add(held.positionSamples[i]);
        held.measuredGripToPalmPosition.multiplyScalar(1 / held.sampleCount);

        const reference = held.quaternionSamples[0];
        this.calibrationQuaternionSum.set(0, 0, 0, 0);
        for (let i = 0; i < held.sampleCount; i++) {
            const sample = held.quaternionSamples[i];
            const sign = sample.dot(reference) < 0 ? -1 : 1;
            this.calibrationQuaternionSum.x += sample.x * sign;
            this.calibrationQuaternionSum.y += sample.y * sign;
            this.calibrationQuaternionSum.z += sample.z * sign;
            this.calibrationQuaternionSum.w += sample.w * sign;
        }
        held.measuredGripToPalmQuaternion.set(
            this.calibrationQuaternionSum.x,
            this.calibrationQuaternionSum.y,
            this.calibrationQuaternionSum.z,
            this.calibrationQuaternionSum.w,
        ).normalize();

        let positionResidual = 0;
        let angularResidual = 0;
        for (let i = 0; i < held.sampleCount; i++) {
            positionResidual += held.positionSamples[i].distanceTo(held.measuredGripToPalmPosition);
            angularResidual += this.quaternionAngle(held.quaternionSamples[i], held.measuredGripToPalmQuaternion);
        }
        positionResidual /= held.sampleCount;
        angularResidual /= held.sampleCount;
        const positionQuality = THREE.MathUtils.clamp(1 - positionResidual / HELD_CALIBRATION_MAX_POSITION_RESIDUAL_METERS, 0, 1);
        const angularQuality = THREE.MathUtils.clamp(1 - angularResidual / HELD_CALIBRATION_MAX_ANGLE_RESIDUAL_RADIANS, 0, 1);
        const quality = positionQuality * 0.60 + angularQuality * 0.40;
        held.positionResidualMeters = positionResidual;
        held.angularResidualRadians = angularResidual;
        held.calibrationQuality = quality;

        if (quality < HELD_CALIBRATION_MIN_QUALITY) {
            this.clearHeldCalibration(state, `calibration-rejected-quality-${quality.toFixed(2)}`);
            return false;
        }

        held.calibrationEpoch += 1;
        this.dispatchRootedPresentationEvent(
            state,
            XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.CALIBRATION_COMMITTED,
            "controller-rooted-live-hand-locked",
        );
        state.bridgeActive = false;
        return held.active;
    }

    updateHeldPresentationAuthority(state, handState, controller) {
        const held = state?.heldPresentation;
        if (!held)
            return false;

        const currentGripPoseAvailable = this.hasCurrentGripPose(controller);
        if (!currentGripPoseAvailable) {
            this.dispatchRootedPresentationEvent(
                state,
                XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.CURRENT_POSE_LOST,
                "controller-current-pose-lost-raw-optical-hand",
            );
            state.bridgeActive = false;
            return false;
        }

        const physicalState = held.physical?.state ?? "unknown";
        const acceptedCalibration = this.hasAcceptedHeldCalibration(state);
        const resolver = {
            held: () => this.resolveRootedPhysicalHeld(state, handState, controller, acceptedCalibration),
            "release-candidate": () => held.active,
            "pickup-candidate": () => this.resolveRootedPickupCandidate(state, acceptedCalibration),
            released: () => this.resolveRootedReleased(state, "controller-rooted-live-hand-released"),
            unknown: () => this.resolveRootedReleased(state, "controller-rooted-live-hand-unproven"),
        }[physicalState];
        return resolver?.() === true;
    }

    resolveRootedPickupCandidate(state, acceptedCalibration) {
        const held = state?.heldPresentation;
        if (!held)
            return false;
        if (!acceptedCalibration)
            return false;
        this.dispatchRootedPresentationEvent(
            state,
            XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.PICKUP_WITH_CALIBRATION,
            "controller-rooted-reacquiring-from-accepted-calibration",
        );
        return held.active;
    }

    resolveRootedPhysicalHeld(state, handState, controller, acceptedCalibration) {
        const held = state?.heldPresentation;
        if (!held)
            return false;
        if (acceptedCalibration) {
            this.dispatchRootedPresentationEvent(
                state,
                XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.HELD_WITH_CALIBRATION,
                "controller-rooted-live-hand-pose-reacquired",
            );
            return held.active;
        }

        this.dispatchRootedPresentationEvent(
            state,
            XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.HELD_NEEDS_CALIBRATION,
            "controller-rooted-live-hand-calibrating",
        );
        this.collectHeldCalibrationSample(state, handState, controller);
        if (held.sampleCount >= HELD_CALIBRATION_TARGET_SAMPLES)
            this.commitHeldCalibration(state);
        return held.active;
    }

    resolveRootedReleased(state, reason) {
        const held = state?.heldPresentation;
        if (!held)
            return false;
        const event = held.rootedPhase === XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.REACQUIRING
            ? XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.PICKUP_CANCELLED
            : XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.RELEASED;
        this.dispatchRootedPresentationEvent(state, event, reason);
        return false;
    }

    applyControllerRootedTrackedPose(entry, state, handState, controller) {
        const held = state?.heldPresentation;
        const parent = entry?.jointParent;
        if (!held?.active
            || !parent?.isObject3D
            || !this.readCurrentGripPose(controller, this.gripWorldPosition, this.gripWorldQuaternion))
            return false;
        if (!this.computeTrackedPalmFrame(handState, state.side, this.palmPosition, this.palmQuaternion))
            return false;

        this.heldPalmWorldPosition.copy(held.measuredGripToPalmPosition);
        if (held.trimEnabled)
            this.heldPalmWorldPosition.add(held.trimPositionMeters);
        this.heldPalmWorldPosition
            .applyQuaternion(this.gripWorldQuaternion)
            .add(this.gripWorldPosition);
        this.heldPalmWorldQuaternion
            .copy(this.gripWorldQuaternion)
            .multiply(held.measuredGripToPalmQuaternion);
        if (held.trimEnabled) {
            this.physicalTrimEuler.set(
                held.trimRotationRadians.x,
                held.trimRotationRadians.y,
                held.trimRotationRadians.z,
                "XYZ",
            );
            held.trimQuaternion.setFromEuler(this.physicalTrimEuler);
            this.heldPalmWorldQuaternion.multiply(held.trimQuaternion);
        }
        this.heldPalmWorldQuaternion.normalize();
        state.correctionMeters = this.heldPalmWorldPosition.distanceTo(this.palmPosition);
        this.inversePalmQuaternion.copy(this.palmQuaternion).invert();

        parent.updateWorldMatrix(true, false);
        this.parentInverse.copy(parent.matrixWorld).invert();
        let updated = 0;
        for (const name of XR_HAND_JOINTS) {
            const joint = handState.joints.get(name);
            const bone = entry.boneByJointName.get(name);
            if (!joint?.valid || !bone)
                continue;

            this.palmLocalJointPosition
                .subVectors(joint.position, this.palmPosition)
                .applyQuaternion(this.inversePalmQuaternion);
            this.palmLocalJointQuaternion
                .copy(this.inversePalmQuaternion)
                .multiply(joint.quaternion)
                .normalize();

            this.heldJointWorldPosition
                .copy(this.palmLocalJointPosition)
                .applyQuaternion(this.heldPalmWorldQuaternion)
                .add(this.heldPalmWorldPosition);
            this.heldJointWorldQuaternion
                .copy(this.heldPalmWorldQuaternion)
                .multiply(this.palmLocalJointQuaternion)
                .normalize();

            this.writeBoneTarget(this.heldJointWorldPosition, this.heldJointWorldQuaternion);
            bone.position.copy(this.targetLocalPosition);
            bone.quaternion.copy(this.targetLocalQuaternion);
            bone.scale.set(1, 1, 1);
            bone.updateMatrix();
            updated += 1;
        }
        held.articulationJointCount = updated;
        entry.root.updateMatrixWorld(true);
        this.applyHeldFingerContact(entry, state, controller);
        entry.root.updateMatrixWorld(true);
        return updated > 0;
    }

    resetHeldContactFinger(finger) {
        if (!finger)
            return;
        finger.active = false;
        finger.penetrationMeters = 0;
        finger.correctionMeters = 0;
        finger.surfaceName = "none";
    }

    resetHeldContactState(state) {
        const contact = state?.heldPresentation?.contact;
        if (!contact)
            return;
        this.resetHeldContactFinger(contact.index);
        this.resetHeldContactFinger(contact.thumb);
    }

    ensureControllerContactMeshCache(state, controller) {
        const cache = state?.heldPresentation?.contactMeshCache;
        const root = controller?.controllerModel?.isObject3D ? controller.controllerModel : null;
        if (!cache || !root)
            return false;
        const motionController = this.getMotionController(controller);
        const rootChildCount = Number(root.children?.length ?? 0);
        const requiresRefresh = cache.root !== root
            || cache.motionController !== motionController
            || cache.rootChildCount !== rootChildCount;
        if (!requiresRefresh)
            return cache.ready;

        cache.root = root;
        cache.motionController = motionController;
        cache.rootChildCount = rootChildCount;
        cache.meshes.length = 0;
        root.traverse((object) => {
            if (!object?.isMesh || !object.geometry)
                return;
            const position = object.geometry.getAttribute?.("position");
            if (!position)
                return;
            if (!object.geometry.boundingBox)
                object.geometry.computeBoundingBox?.();
            cache.meshes.push({
                mesh: object,
                geometry: object.geometry,
                position,
                index: object.geometry.getIndex?.() ?? null,
            });
        });
        cache.ready = cache.meshes.length > 0;
        return cache.ready;
    }

    findHeldContactSurface(state, startWorld, endWorld, segmentLengthWorld) {
        const cache = state?.heldPresentation?.contactMeshCache;
        this.contactHitDistance = Number.POSITIVE_INFINITY;
        this.contactHitSurfaceName = "none";
        if (!cache?.ready)
            return false;

        let bestDistance = Number.POSITIVE_INFINITY;
        let bestSurfaceName = "none";
        for (let meshIndex = 0; meshIndex < cache.meshes.length; meshIndex++) {
            const entry = cache.meshes[meshIndex];
            const mesh = entry.mesh;
            mesh.updateWorldMatrix(true, false);
            this.contactMeshInverse.copy(mesh.matrixWorld).invert();
            this.contactLocalStart.copy(startWorld).applyMatrix4(this.contactMeshInverse);
            this.contactLocalEnd.copy(endWorld).applyMatrix4(this.contactMeshInverse);
            this.contactLocalDirection.subVectors(this.contactLocalEnd, this.contactLocalStart);
            const localLength = this.contactLocalDirection.length();
            if (localLength <= EPSILON)
                continue;
            this.contactLocalDirection.multiplyScalar(1 / localLength);
            this.contactRay.set(this.contactLocalStart, this.contactLocalDirection);
            const bounds = entry.geometry.boundingBox;
            if (bounds && this.contactRay.intersectBox(bounds, this.contactBoxHit) === null)
                continue;

            const triangleCount = entry.index
                ? Math.floor(entry.index.count / 3)
                : Math.floor(entry.position.count / 3);
            for (let triangleIndex = 0; triangleIndex < triangleCount; triangleIndex++) {
                const offset = triangleIndex * 3;
                const ia = entry.index ? entry.index.getX(offset) : offset;
                const ib = entry.index ? entry.index.getX(offset + 1) : offset + 1;
                const ic = entry.index ? entry.index.getX(offset + 2) : offset + 2;
                this.contactTriangleA.fromBufferAttribute(entry.position, ia);
                this.contactTriangleB.fromBufferAttribute(entry.position, ib);
                this.contactTriangleC.fromBufferAttribute(entry.position, ic);
                if (this.contactRay.intersectTriangle(
                    this.contactTriangleA,
                    this.contactTriangleB,
                    this.contactTriangleC,
                    false,
                    this.contactLocalHit,
                ) === null)
                    continue;
                const localHitDistance = this.contactLocalStart.distanceTo(this.contactLocalHit);
                if (localHitDistance < HELD_CONTACT_SURFACE_EPSILON_METERS || localHitDistance > localLength + 1e-5)
                    continue;
                this.contactWorldHit.copy(this.contactLocalHit).applyMatrix4(mesh.matrixWorld);
                const worldDistance = startWorld.distanceTo(this.contactWorldHit);
                if (worldDistance > segmentLengthWorld + 1e-5 || worldDistance >= bestDistance)
                    continue;
                bestDistance = worldDistance;
                bestSurfaceName = mesh.name || mesh.parent?.name || "controller-mesh";
                this.scratchPosition3.copy(this.contactWorldHit);
            }
        }
        if (!Number.isFinite(bestDistance))
            return false;
        this.contactWorldHit.copy(this.scratchPosition3);
        this.contactHitDistance = bestDistance;
        this.contactHitSurfaceName = bestSurfaceName;
        return true;
    }

    solveHeldFingerContact(entry, state, fingerName) {
        const chain = HELD_CONTACT_CHAINS[fingerName];
        const diagnostic = state?.heldPresentation?.contact?.[fingerName];
        if (!chain || !diagnostic)
            return 0;
        this.resetHeldContactFinger(diagnostic);
        const startBone = entry?.boneByJointName?.get?.(chain.start);
        const tipBone = entry?.boneByJointName?.get?.(chain.tip);
        if (!startBone?.isBone || !tipBone?.isBone)
            return 0;

        startBone.getWorldPosition(this.contactStartWorld);
        tipBone.getWorldPosition(this.contactTipWorld);
        this.contactDirectionWorld.subVectors(this.contactTipWorld, this.contactStartWorld);
        const segmentLength = this.contactDirectionWorld.length();
        if (segmentLength < HELD_CONTACT_MIN_SEGMENT_METERS)
            return 0;
        this.contactDirectionWorld.multiplyScalar(1 / segmentLength);

        if (!this.findHeldContactSurface(state, this.contactStartWorld, this.contactTipWorld, segmentLength))
            return 0;
        const rawPenetration = Math.max(0, segmentLength - this.contactHitDistance);
        const clearance = state.heldPresentation.contact.clearanceMeters;
        const desiredCorrection = rawPenetration + clearance;
        if (desiredCorrection <= HELD_CONTACT_SURFACE_EPSILON_METERS)
            return 0;

        this.contactTargetWorld
            .copy(this.contactWorldHit)
            .addScaledVector(this.contactDirectionWorld, -clearance);
        this.contactCorrectionWorld.subVectors(this.contactTargetWorld, this.contactTipWorld);
        const correctionLength = this.contactCorrectionWorld.length();
        if (correctionLength > HELD_CONTACT_MAX_CORRECTION_METERS && correctionLength > EPSILON)
            this.contactCorrectionWorld.multiplyScalar(HELD_CONTACT_MAX_CORRECTION_METERS / correctionLength);

        let corrected = 0;
        for (const [jointName, weight] of chain.weightedJoints) {
            const bone = entry.boneByJointName.get(jointName);
            const parent = bone?.parent;
            if (!bone?.isBone || !parent?.isObject3D)
                continue;
            parent.updateWorldMatrix(true, false);
            this.contactParentInverse.copy(parent.matrixWorld).invert();
            this.contactParentInverse3.setFromMatrix4(this.contactParentInverse);
            this.contactCorrectionLocal.copy(this.contactCorrectionWorld).applyMatrix3(this.contactParentInverse3);
            bone.position.addScaledVector(this.contactCorrectionLocal, weight);
            bone.updateMatrix();
            bone.matrixWorldNeedsUpdate = true;
            corrected += 1;
        }

        entry.root.updateMatrixWorld(true);
        tipBone.getWorldPosition(this.contactCorrectedTipWorld);
        diagnostic.active = corrected > 0;
        diagnostic.penetrationMeters = rawPenetration;
        diagnostic.correctionMeters = this.contactTipWorld.distanceTo(this.contactCorrectedTipWorld);
        diagnostic.surfaceName = this.contactHitSurfaceName;
        return corrected;
    }

    applyHeldFingerContact(entry, state, controller) {
        const contact = state?.heldPresentation?.contact;
        this.resetHeldContactState(state);
        if (!contact?.enabled || !state?.heldPresentation?.active)
            return 0;
        if (!this.ensureControllerContactMeshCache(state, controller))
            return 0;
        controller?.controllerModel?.updateWorldMatrix?.(true, true);
        let corrected = 0;
        corrected += this.solveHeldFingerContact(entry, state, "index");
        corrected += this.solveHeldFingerContact(entry, state, "thumb");
        return corrected;
    }

    inverseLerpClamped(a, b, value) {
        if (!Number.isFinite(value) || Math.abs(b - a) <= EPSILON)
            return 0;
        return THREE.MathUtils.clamp((value - a) / (b - a), 0, 1);
    }

    resolveControllerInputSource(controller) {
        return controller?.__jamosBoundSourceRef
            ?? controller?.group?.userData?.__jamosInputSourceRef
            ?? null;
    }

    measureSupportingControllerInput(controller) {
        const source = this.resolveControllerInputSource(controller);
        const gamepad = source?.gamepad ?? null;
        if (!gamepad)
            return 0;
        let evidence = 0;
        for (const button of gamepad.buttons ?? []) {
            if (button?.pressed)
                evidence = Math.max(evidence, 1);
            else if (button?.touched || Number(button?.value ?? 0) > 0.12)
                evidence = Math.max(evidence, 0.55);
        }
        for (const axis of gamepad.axes ?? []) {
            if (Math.abs(Number(axis) || 0) > 0.18)
                evidence = Math.max(evidence, 0.65);
        }
        return evidence;
    }

    resetPhysicalRelationshipMetrics(state) {
        const physical = state?.heldPresentation?.physical;
        if (!physical)
            return;
        physical.score = 0;
        physical.palmDistanceMeters = Number.POSITIVE_INFINITY;
        physical.fingerEnclosure = 0;
        physical.motionCorrelation = 0;
        physical.supportingInput = 0;
        physical.hasPrevious = false;
        state.wristAnchorDistance = Number.POSITIVE_INFINITY;
        state.contactConfidence = 0;
        state.orientationConfidence = 0;
        state.graspConfidence = 0;
    }

    setPhysicalPresentationState(state, nextState, reason, nowMs = performance.now()) {
        const physical = state?.heldPresentation?.physical;
        if (!physical)
            return;
        const now = Number(nowMs) || 0;
        if (physical.state !== nextState) {
            physical.state = nextState;
            physical.stateEnteredAtMs = now;
        }
        if (nextState === "unknown" || nextState === "released" || nextState === "held") {
            physical.candidateOriginState = nextState;
            physical.initialReleaseEnteredAtMs = 0;
        }
        state.heldPresentation.reason = reason;
    }

    physicalStateElapsedMs(physical, nowMs) {
        const enteredAt = Number(physical?.stateEnteredAtMs ?? 0);
        return enteredAt > 0 ? Math.max(0, (Number(nowMs) || 0) - enteredAt) : 0;
    }

    invalidateControllerSourceRelationship(state, reason, nowMs) {
        const held = state?.heldPresentation;
        const physical = held?.physical;
        if (!held || !physical)
            return false;
        const now = Number(nowMs) || 0;
        physical.state = "unknown";
        physical.stateEnteredAtMs = now;
        physical.candidateOriginState = "unknown";
        physical.initialReleaseEnteredAtMs = 0;
        physical.trackingLossEnteredAtMs = 0;
        this.resetPhysicalRelationshipMetrics(state);
        held.active = false;
        held.rootedPhase = XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.FREE;
        held.calibrationEpoch = 0;
        held.sampleCount = 0;
        held.hasPreviousRelative = false;
        held.calibrationQuality = 0;
        held.positionResidualMeters = 0;
        held.angularResidualRadians = 0;
        held.articulationJointCount = 0;
        held.measuredGripToPalmPosition.set(0, 0, 0);
        held.measuredGripToPalmQuaternion.identity();
        held.previousRelativePosition.set(0, 0, 0);
        held.previousRelativeQuaternion.identity();
        held.reason = reason;
        this.resetHeldContactState(state);
        state.controllerProfile.motionController = null;
        state.controllerProfile.profileId = "unavailable";
        state.controllerProfile.ready = false;
        state.controllerProfile.descriptors.clear();
        state.bridgeActive = false;
        state.fallbackBridgeActive = false;
        state.hasLastGrip = false;
        state.lastPoseSource = "none";
        this.setPhase(state, XR_CONTROLLER_GRASP_PHASE.FREE, reason, now);
        return true;
    }

    observeControllerSourceIdentity(side, controller, nowMs = performance.now()) {
        const state = this.getState(side);
        if (!state)
            return false;
        const sourceRef = controller?.sourcePresent === true
            ? this.resolveControllerInputSource(controller)
            : null;
        const sourceEpoch = Math.max(0, Number(controller?.controllerSourceEpoch ?? 0));
        if (state.controllerSourceRef === sourceRef && state.controllerSourceEpoch === sourceEpoch)
            return false;
        state.controllerSourceRef = sourceRef;
        state.controllerSourceEpoch = sourceEpoch;
        return this.invalidateControllerSourceRelationship(
            state,
            sourceRef ? "controller-source-epoch-rebound" : "controller-source-unavailable",
            nowMs,
        );
    }

    computeLabPhysicalRelationship(state, handState, controller, nowMs) {
        const held = state?.heldPresentation;
        const physical = held?.physical;
        const now = Number(nowMs) || 0;
        if (!physical || controller?.sourcePresent !== true) {
            if (physical) {
                physical.trackingLossEnteredAtMs = 0;
                this.resetPhysicalRelationshipMetrics(state);
                this.setPhysicalPresentationState(state, "unknown", "controller-source-unavailable", now);
            }
            return false;
        }

        if (!this.readCurrentGripPose(controller, this.gripWorldPosition, this.gripWorldQuaternion)) {
            if (physical.trackingLossEnteredAtMs <= 0)
                physical.trackingLossEnteredAtMs = now;
            const trackingLossElapsedMs = Math.max(0, now - physical.trackingLossEnteredAtMs);
            physical.hasPrevious = false;
            state.wristAnchorDistance = Number.POSITIVE_INFINITY;
            state.contactConfidence = 0;
            state.orientationConfidence = 0;
            state.graspConfidence = 0;

            if (physical.state === "held" && trackingLossElapsedMs < LAB_TRACKING_LOSS_GRACE_MS) {
                held.reason = `controller-pose-loss-held-grace-${Math.round(trackingLossElapsedMs)}ms`;
                return true;
            }

            this.resetPhysicalRelationshipMetrics(state);
            this.setPhysicalPresentationState(
                state,
                "unknown",
                "controller-current-grip-pose-unavailable",
                now,
            );
            return false;
        }
        physical.trackingLossEnteredAtMs = 0;

        // Relationship classification needs wrist + five fingertips + the three
        // metacarpals used by the palm frame. Partial optical evidence remains
        // useful for proving release of an already-established hold, but can never
        // acquire HELD on its own.
        if (!this.hasLabRelationshipHandEvidence(handState)) {
            physical.hasPrevious = false;
            state.contactConfidence = 0;
            state.orientationConfidence = 0;
            state.graspConfidence = 0;

            const wrist = handState?.joints?.get?.("wrist");
            const currentState = physical.state;
            if (PARTIAL_EVIDENCE_RELEASE_STATES.has(currentState) && wrist?.valid === true) {
                const wristDistance = wrist.position.distanceTo(this.gripWorldPosition);
                physical.palmDistanceMeters = wristDistance;
                state.wristAnchorDistance = wristDistance;
                if (wristDistance >= LAB_DISTANCE_FAR_METERS) {
                    if (currentState !== "release-candidate")
                        this.setPhysicalPresentationState(state, "release-candidate", "partial-evidence-release-candidate", now);
                    const elapsedMs = this.physicalStateElapsedMs(physical, now);
                    held.reason = `partial-evidence-release-candidate-${Math.round(elapsedMs)}ms`;
                    if (elapsedMs >= LAB_RELEASE_HOLD_MS)
                        this.setPhysicalPresentationState(state, "released", "partial-evidence-controller-released", now);
                    return true;
                }
                this.setPhysicalPresentationState(state, "held", "partial-evidence-wrist-remains-near-controller", now);
                return true;
            }

            state.wristAnchorDistance = Number.POSITIVE_INFINITY;
            physical.palmDistanceMeters = Number.POSITIVE_INFINITY;
            if (currentState === "released") {
                held.reason = "released-awaiting-full-relationship-evidence";
                return true;
            }
            if (currentState === "pickup-candidate") {
                const fallbackState = physical.candidateOriginState === "released" ? "released" : "unknown";
                this.setPhysicalPresentationState(state, fallbackState, `pickup-cancelled-incomplete-hand-evidence-${fallbackState}`, now);
                return true;
            }
            if (currentState === "held" || currentState === "release-candidate") {
                this.setPhysicalPresentationState(state, "held", "held-awaiting-current-wrist-release-evidence", now);
                return true;
            }
            this.setPhysicalPresentationState(state, "unknown", "same-side-articulated-hand-evidence-unavailable", now);
            return false;
        }

        if (!this.computeTrackedPalmFrame(handState, state.side, this.palmPosition, this.palmQuaternion)) {
            this.setPhysicalPresentationState(state, "unknown", "same-side-hand-palm-unavailable", now);
            physical.hasPrevious = false;
            state.wristAnchorDistance = Number.POSITIVE_INFINITY;
            state.contactConfidence = 0;
            state.orientationConfidence = 0;
            state.graspConfidence = 0;
            return false;
        }

        const palmDistance = this.palmPosition.distanceTo(this.gripWorldPosition);
        const distanceScore = 1 - this.inverseLerpClamped(
            LAB_DISTANCE_NEAR_METERS,
            LAB_DISTANCE_FAR_METERS,
            palmDistance,
        );

        let enclosure = 0;
        let enclosureSamples = 0;
        for (const name of LIVE_FINGERTIPS) {
            const tip = handState?.joints?.get?.(name);
            if (!tip?.valid)
                continue;
            const distance = tip.position.distanceTo(this.gripWorldPosition);
            enclosure += 1 - this.inverseLerpClamped(
                LAB_FINGER_NEAR_METERS,
                LAB_FINGER_FAR_METERS,
                distance,
            );
            enclosureSamples += 1;
        }
        enclosure = enclosureSamples > 0 ? enclosure / enclosureSamples : 0;

        let correlation = 0;
        if (physical.hasPrevious) {
            this.physicalPalmDelta.subVectors(this.palmPosition, physical.previousPalm);
            this.physicalControllerDelta.subVectors(this.gripWorldPosition, physical.previousController);
            const palmTravel = this.physicalPalmDelta.length();
            const controllerTravel = this.physicalControllerDelta.length();
            if (palmTravel > 0.0005 && controllerTravel > 0.0005) {
                const directionAgreement = (this.physicalPalmDelta.normalize().dot(this.physicalControllerDelta.normalize()) + 1) * 0.5;
                const speedAgreement = 1 - this.inverseLerpClamped(
                    0.005,
                    0.060,
                    Math.abs(palmTravel - controllerTravel),
                );
                correlation = THREE.MathUtils.clamp(directionAgreement * speedAgreement, 0, 1);
            }
        }
        physical.previousPalm.copy(this.palmPosition);
        physical.previousController.copy(this.gripWorldPosition);
        physical.hasPrevious = true;

        const supportingInput = this.measureSupportingControllerInput(controller);
        const score = THREE.MathUtils.clamp(
            distanceScore * 0.48
            + enclosure * 0.34
            + correlation * 0.12
            + supportingInput * 0.06,
            0,
            1,
        );

        physical.score = score;
        physical.palmDistanceMeters = palmDistance;
        physical.fingerEnclosure = enclosure;
        physical.motionCorrelation = correlation;
        physical.supportingInput = supportingInput;
        state.wristAnchorDistance = palmDistance;
        state.contactConfidence = enclosure;
        state.graspConfidence = score;
        state.orientationConfidence = 1;

        // Semantic pickup/release qualification is absolute-time state hysteresis.
        // No frame counters, accumulated dt, intervals, or delayed callbacks own
        // the physical relationship decision.
        const current = physical.state;
        if (current === "held" || current === "release-candidate") {
            if (score <= LAB_RELEASED_SCORE) {
                if (current !== "release-candidate")
                    this.setPhysicalPresentationState(state, "release-candidate", "lab-release-candidate", now);
                const elapsedMs = this.physicalStateElapsedMs(physical, now);
                held.reason = `lab-release-candidate-${Math.round(elapsedMs)}ms`;
                if (elapsedMs >= LAB_RELEASE_HOLD_MS)
                    this.setPhysicalPresentationState(state, "released", "lab-controller-released", now);
            }
            else {
                this.setPhysicalPresentationState(state, "held", "lab-stable-held-relationship", now);
            }
            return true;
        }

        if (score >= LAB_HELD_SCORE) {
            if (current !== "pickup-candidate") {
                physical.candidateOriginState = current === "released" ? "released" : "unknown";
                this.setPhysicalPresentationState(state, "pickup-candidate", "lab-pickup-candidate", now);
            }
            const elapsedMs = this.physicalStateElapsedMs(physical, now);
            held.reason = `lab-pickup-candidate-${Math.round(elapsedMs)}ms`;
            if (elapsedMs >= LAB_PICKUP_HOLD_MS)
                this.setPhysicalPresentationState(state, "held", "lab-controller-held", now);
            return true;
        }

        if (current === "pickup-candidate") {
            const fallbackState = physical.candidateOriginState === "released" ? "released" : "unknown";
            this.setPhysicalPresentationState(state, fallbackState, `lab-pickup-cancelled-${fallbackState}`, now);
            return true;
        }

        if (current === "released") {
            this.setPhysicalPresentationState(state, "released", "lab-stable-released-relationship", now);
            return true;
        }

        const initialReleaseQualified = current === "unknown"
            && score <= LAB_RELEASED_SCORE
            && palmDistance >= LAB_DISTANCE_FAR_METERS;
        if (initialReleaseQualified) {
            if (physical.initialReleaseEnteredAtMs <= 0)
                physical.initialReleaseEnteredAtMs = now;
            const elapsedMs = Math.max(0, now - physical.initialReleaseEnteredAtMs);
            held.reason = `lab-initial-release-evidence-${Math.round(elapsedMs)}ms`;
            if (elapsedMs >= LAB_RELEASE_HOLD_MS)
                this.setPhysicalPresentationState(state, "released", "lab-initial-controller-release-proven", now);
            return true;
        }

        physical.initialReleaseEnteredAtMs = 0;
        this.setPhysicalPresentationState(state, "unknown", "lab-controller-relationship-unresolved", now);
        return true;
    }

    computeLiveRelationship(state, handState, controller, nowMs) {
        return this.computeLabPhysicalRelationship(state, handState, controller, nowMs);
    }

    updateLivePhase(state, hasController, nowMs) {
        const physicalState = state?.heldPresentation?.physical?.state ?? "unknown";
        if (!hasController || physicalState === "released" || physicalState === "unknown") {
            if (state.phase !== XR_CONTROLLER_GRASP_PHASE.FREE)
                this.setPhase(state, XR_CONTROLLER_GRASP_PHASE.FREE, `presentation-${physicalState}`, nowMs);
            return;
        }
        if (physicalState === "held") {
            if (state.phase !== XR_CONTROLLER_GRASP_PHASE.HELD)
                this.setPhase(state, XR_CONTROLLER_GRASP_PHASE.HELD, "lab-physical-held", nowMs);
            return;
        }
        if (physicalState === "release-candidate") {
            if (state.phase !== XR_CONTROLLER_GRASP_PHASE.RELEASING)
                this.setPhase(state, XR_CONTROLLER_GRASP_PHASE.RELEASING, "lab-physical-release-candidate", nowMs);
            return;
        }
        if (physicalState === "pickup-candidate") {
            const nextPhase = state.graspConfidence >= 0.58
                ? XR_CONTROLLER_GRASP_PHASE.WRAPPING
                : XR_CONTROLLER_GRASP_PHASE.APPROACH;
            if (state.phase !== nextPhase)
                this.setPhase(state, nextPhase, "lab-physical-pickup-candidate", nowMs);
        }
    }

    setHeldPresentationTrim(side, { x = 0, y = 0, z = 0, pitch = 0, yaw = 0, roll = 0, enabled = true } = {}) {
        const held = this.getState(side)?.heldPresentation;
        if (!held)
            return false;
        held.trimPositionMeters.set(
            THREE.MathUtils.clamp(Number(x) || 0, -0.025, 0.025),
            THREE.MathUtils.clamp(Number(y) || 0, -0.025, 0.025),
            THREE.MathUtils.clamp(Number(z) || 0, -0.025, 0.025),
        );
        held.trimRotationRadians.set(
            THREE.MathUtils.clamp(Number(pitch) || 0, -THREE.MathUtils.degToRad(8), THREE.MathUtils.degToRad(8)),
            THREE.MathUtils.clamp(Number(yaw) || 0, -THREE.MathUtils.degToRad(8), THREE.MathUtils.degToRad(8)),
            THREE.MathUtils.clamp(Number(roll) || 0, -THREE.MathUtils.degToRad(8), THREE.MathUtils.degToRad(8)),
        );
        held.trimEnabled = enabled === true;
        held.reason = "held-presentation-trim-updated";
        return true;
    }

    resetHeldPresentationTrim(side) {
        return this.setHeldPresentationTrim(side, {});
    }

    computeLivePalmCorrection(state) {
        this.liveCorrectionWorld.set(0, 0, 0);
        state.correctionMeters = 0;
        return this.liveCorrectionWorld;
    }

    computeDt(state, nowMs) {
        const now = Number(nowMs) || 0;
        const dt = state.lastNowMs > 0
            ? Math.min(0.1, Math.max(1 / 240, (now - state.lastNowMs) / 1000))
            : 1 / 72;
        state.lastNowMs = now;
        return dt;
    }

    writeBoneTarget(worldPosition, worldQuaternion) {
        this.poseMatrix.compose(worldPosition, worldQuaternion, ONE);
        this.poseMatrix.premultiply(this.parentInverse);
        this.poseMatrix.decompose(this.targetLocalPosition, this.targetLocalQuaternion, this.poseScale);
    }

    applyBoundedLiveBoneTarget(bone, targetPosition, targetQuaternion, dt, bridgeActive) {
        if (!bridgeActive) {
            bone.position.copy(targetPosition);
            bone.quaternion.copy(targetQuaternion);
            bone.scale.set(1, 1, 1);
            bone.updateMatrix();
            return true;
        }

        const maxDistance = LIVE_JOINT_MAX_TRANSLATION_METERS_PER_SECOND * dt;
        const distance = bone.position.distanceTo(targetPosition);
        if (distance > maxDistance && distance > EPSILON)
            bone.position.addScaledVector(this.scratchPosition.copy(targetPosition).sub(bone.position), maxDistance / distance);
        else
            bone.position.copy(targetPosition);

        const angle = bone.quaternion.angleTo(targetQuaternion);
        const maxAngle = LIVE_JOINT_MAX_ROTATION_RADIANS_PER_SECOND * dt;
        if (angle > maxAngle && angle > EPSILON)
            bone.quaternion.slerp(targetQuaternion, maxAngle / angle);
        else
            bone.quaternion.copy(targetQuaternion);

        bone.scale.set(1, 1, 1);
        bone.updateMatrix();
        return distance <= LIVE_JOINT_SETTLE_POSITION_METERS && angle <= LIVE_JOINT_SETTLE_ROTATION_RADIANS;
    }

    observeTrackedRelationship(side, handState, controller, nowMs = performance.now()) {
        const state = this.getState(side);
        // PASS69.513 — physical relationship truth may continue to consume any
        // legitimate current optical evidence. It no longer owns visual skeleton
        // mutation; complete-rig presentation is committed separately below.
        if (!state
            || handState?.sourcePresent !== true
            || Number(handState?.validJoints ?? 0) <= 0)
            return null;

        const dt = this.computeDt(state, nowMs);
        const hasController = this.computeLiveRelationship(state, handState, controller, nowMs);
        this.updateLivePhase(state, hasController, nowMs);
        this.updateHeldPresentationAuthority(state, handState, controller);
        return dt;
    }

    hasCompleteVisualRig(entry, handState) {
        if (handState?.visualRigState !== XR_HAND_VISUAL_RIG_STATE.COMPLETE_CURRENT)
            return false;
        if (Number(handState?.validJoints ?? 0) !== XR_HAND_JOINTS.length)
            return false;
        for (const name of XR_HAND_JOINTS) {
            if (!handState.joints.get(name)?.valid || !entry?.boneByJointName?.get?.(name))
                return false;
        }
        return true;
    }

    commitTrackedVisualPose(entry, handState, controller, relationshipDt = 1 / 72) {
        const state = this.getState(entry?.side);
        const parent = entry?.jointParent;
        if (!state
            || !parent?.isObject3D
            || handState?.sourcePresent !== true
            || !this.hasCompleteVisualRig(entry, handState))
            return false;

        const dt = Number.isFinite(relationshipDt)
            ? Math.min(0.1, Math.max(1 / 240, relationshipDt))
            : 1 / 72;

        if (state.heldPresentation?.active === true) {
            if (this.applyControllerRootedTrackedPose(entry, state, handState, controller)) {
                state.fallbackBridgeActive = false;
                state.initialized = true;
                state.lastPoseSource = "live-controller-rooted";
                state.lastReason = state.phase === XR_CONTROLLER_GRASP_PHASE.RELEASING
                    ? "live-controller-rooted-releasing"
                    : "live-controller-rooted-held";
                return true;
            }
            this.dispatchRootedPresentationEvent(
                state,
                XR_CONTROLLER_ROOTED_PRESENTATION_EVENT.CURRENT_POSE_LOST,
                "held-palm-frame-degraded-return-raw",
            );
        }

        // The complete visual cohort has already been certified for this sampler
        // epoch. Raw optical articulation therefore commits all 25 bones as one
        // bounded synchronous transaction; no incomplete frame can partially
        // mutate the rendered skeleton.
        if (state.lastPoseSource === "live-controller-rooted")
            state.bridgeActive = false;
        else if (state.lastPoseSource !== "live" && state.lastPoseSource !== "none")
            state.bridgeActive = true;

        parent.updateWorldMatrix(true, false);
        this.parentInverse.copy(parent.matrixWorld).invert();
        let allSettled = true;
        for (const name of XR_HAND_JOINTS) {
            const joint = handState.joints.get(name);
            const bone = entry.boneByJointName.get(name);
            this.writeBoneTarget(joint.position, joint.quaternion);
            allSettled = this.applyBoundedLiveBoneTarget(
                bone,
                this.targetLocalPosition,
                this.targetLocalQuaternion,
                dt,
                state.bridgeActive,
            ) && allSettled;
        }
        entry.root.updateMatrixWorld(true);
        if (state.bridgeActive && allSettled)
            state.bridgeActive = false;
        state.fallbackBridgeActive = false;
        state.initialized = true;
        state.lastPoseSource = "live";
        state.correctionMeters = 0;
        state.lastReason = state.phase === XR_CONTROLLER_GRASP_PHASE.FREE
            ? "live-articulated-free"
            : state.heldPresentation.sampleCount > 0
                ? state.heldPresentation.reason
                : `live-articulated-${state.phase}`;
        return true;
    }

    getMotionController(controller) {
        return controller?.controllerModel?.motionController ?? null;
    }

    getComponentByTypeOrId(motionController, type, preferredId = null) {
        const components = motionController?.components ?? null;
        if (!components)
            return null;
        if (preferredId && components[preferredId])
            return components[preferredId];
        for (const component of Object.values(components)) {
            if (component?.type === type)
                return component;
        }
        return null;
    }

    chooseComponentValueNode(component) {
        if (!component)
            return null;
        // Three r160 resolves every MotionController visualResponse.valueNode to
        // the live Object3D in the loaded profile GLB. Some controls (notably
        // thumbsticks) nest multiple moving value nodes. Prefer the deepest node
        // that actually carries component geometry so contact follows the final
        // animated surface instead of stopping at a higher, press-only pivot.
        let best = null;
        let bestDepth = -1;
        for (const response of Object.values(component.visualResponses ?? {})) {
            const node = response?.valueNode;
            if (!node?.isObject3D)
                continue;
            let hasGeometry = false;
            node.traverse((object) => {
                if (object?.isMesh && object.geometry)
                    hasGeometry = true;
            });
            if (!hasGeometry)
                continue;
            let depth = 0;
            for (let parent = node.parent; parent; parent = parent.parent)
                depth += 1;
            if (depth > bestDepth) {
                best = node;
                bestDepth = depth;
            }
        }
        if (best)
            return best;
        for (const response of Object.values(component.visualResponses ?? {})) {
            if (response?.valueNode?.isObject3D)
                return response.valueNode;
        }
        return null;
    }

    buildComponentDescriptor(component) {
        const node = this.chooseComponentValueNode(component);
        if (!node?.isObject3D)
            return null;
        node.updateWorldMatrix(true, true);
        this.nodeInverse.copy(node.matrixWorld).invert();
        this.box.makeEmpty();
        node.traverse((object) => {
            if (!object?.isMesh || !object.geometry)
                return;
            object.geometry.computeBoundingBox?.();
            const geometryBox = object.geometry.boundingBox;
            if (!geometryBox || geometryBox.isEmpty())
                return;
            object.updateWorldMatrix(true, false);
            this.nodeRelativeMatrix.multiplyMatrices(this.nodeInverse, object.matrixWorld);
            this.tempBox.copy(geometryBox).applyMatrix4(this.nodeRelativeMatrix);
            this.box.union(this.tempBox);
        });
        const surfaceOffsetLocal = new THREE.Vector3();
        let surfaceRadius = COMPONENT_CONTACT_SKIN_METERS;
        if (!this.box.isEmpty()) {
            this.box.getCenter(surfaceOffsetLocal);
            this.box.getSize(this.boxSize);
            surfaceRadius = THREE.MathUtils.clamp(this.boxSize.length() * 0.12, 0.0015, 0.0060);
        }
        return {
            id: component.id,
            type: component.type,
            component,
            node,
            surfaceOffsetLocal,
            surfaceRadius,
        };
    }

    ensureControllerProfileCache(state, controller) {
        const motionController = this.getMotionController(controller);
        const cache = state.controllerProfile;
        if (!motionController) {
            cache.motionController = null;
            cache.profileId = "unavailable";
            cache.ready = false;
            cache.descriptors.clear();
            return cache;
        }
        const identityChanged = cache.motionController !== motionController;
        if (identityChanged) {
            cache.motionController = motionController;
            cache.profileId = motionController.id ?? motionController.profileId ?? "unknown-profile";
            cache.ready = false;
            cache.descriptors.clear();
        }
        controller?.controllerModel?.updateMatrixWorld?.(true);
        if (!cache.ready) {
            cache.descriptors.clear();
            for (const component of Object.values(motionController.components ?? {})) {
                const descriptor = this.buildComponentDescriptor(component);
                if (descriptor)
                    cache.descriptors.set(component.id, descriptor);
            }
            cache.ready = cache.descriptors.size > 0;
        }
        return cache;
    }

    componentActivity(component) {
        const values = component?.values ?? {};
        const state = values.state ?? "default";
        if (state === "pressed")
            return 2 + clamp01(values.button);
        if (state === "touched")
            return 1 + clamp01(values.button);
        const axis = Math.hypot(Number(values.xAxis) || 0, Number(values.yAxis) || 0);
        return Math.max(clamp01(values.button), axis > 0.10 ? 0.75 : 0);
    }

    findFaceButtonDescriptor(state, activeOnly = false) {
        let best = null;
        let bestActivity = activeOnly ? 0.05 : -1;
        for (const descriptor of state.controllerProfile.descriptors.values()) {
            const id = descriptor.id ?? "";
            if (descriptor.type !== "button" || id.includes("thumbrest") || id.includes("menu") || id.includes("system"))
                continue;
            const activity = this.componentActivity(descriptor.component);
            if (activity > bestActivity) {
                best = descriptor;
                bestActivity = activity;
            }
        }
        return best;
    }

    findDescriptor(state, id, type = null) {
        if (id && state.controllerProfile.descriptors.has(id))
            return state.controllerProfile.descriptors.get(id);
        if (!type)
            return null;
        for (const descriptor of state.controllerProfile.descriptors.values()) {
            if (descriptor.type === type)
                return descriptor;
        }
        return null;
    }

    resolveThumbDescriptor(state) {
        const thumbstick = this.findDescriptor(state, "xr-standard-thumbstick", "thumbstick");
        const thumbrest = this.findDescriptor(state, "thumbrest", null);
        const activeFace = this.findFaceButtonDescriptor(state, true);
        const thumbstickActivity = this.componentActivity(thumbstick?.component);
        const thumbrestActivity = this.componentActivity(thumbrest?.component);
        if (activeFace)
            return activeFace;
        if (thumbstick && thumbstickActivity > 0.05)
            return thumbstick;
        if (thumbrest && thumbrestActivity > 0.05)
            return thumbrest;
        return thumbrest ?? thumbstick ?? this.findFaceButtonDescriptor(state, false);
    }

    writeDescriptorContactPoint(descriptor, gripInverse, out) {
        if (!descriptor?.node?.isObject3D)
            return false;
        descriptor.node.updateWorldMatrix(true, false);
        out.copy(descriptor.surfaceOffsetLocal)
            .applyMatrix4(descriptor.node.matrixWorld)
            .applyMatrix4(gripInverse);
        const distance = out.length();
        if (!Number.isFinite(distance) || distance > COMPONENT_CONTACT_MAX_DISTANCE_METERS)
            return false;
        if (distance > EPSILON)
            out.addScaledVector(this.scratchPosition.copy(out).normalize(), descriptor.surfaceRadius || COMPONENT_CONTACT_SKIN_METERS);
        return true;
    }

    writeGeometricHandleTarget(state, finger, out) {
        const chain = FINGER_CHAINS[finger];
        const openTip = state.kinematics.openPositions.get(chain[chain.length - 1]);
        out.set(
            0,
            -dorsumSideSign(state.side) * HANDLE_CONTACT_RADIUS_METERS,
            THREE.MathUtils.clamp(openTip.z, -HANDLE_HALF_LENGTH_METERS, HANDLE_HALF_LENGTH_METERS),
        );
        return out;
    }

    resolveFingerContactTarget(state, controller, finger) {
        const out = state.kinematics.contactTargets.get(finger);
        let kind = "handle";
        let descriptor = null;
        if (finger === "index") {
            descriptor = this.findDescriptor(state, "xr-standard-trigger", "trigger");
            kind = descriptor ? "trigger" : "handle";
        }
        else if (finger === "middle") {
            descriptor = this.findDescriptor(state, "xr-standard-squeeze", "squeeze");
            kind = descriptor ? "squeeze" : "handle";
        }
        else if (finger === "thumb") {
            descriptor = this.resolveThumbDescriptor(state);
            kind = descriptor?.id ?? "thumb-control-fallback";
        }

        if (descriptor && this.writeDescriptorContactPoint(descriptor, this.gripWorldInverse, out)) {
            state.kinematics.contactKinds.set(finger, kind);
            return out;
        }

        if (finger === "thumb") {
            const sideSign = dorsumSideSign(state.side);
            out.set(sideSign * 0.006, -sideSign * 0.006, -0.068);
            state.kinematics.contactKinds.set(finger, "thumb-control-fallback");
            return out;
        }

        this.writeGeometricHandleTarget(state, finger, out);
        state.kinematics.contactKinds.set(finger, "handle");
        return out;
    }

    getComponentButtonValue(state, id, type, controllerFallback) {
        const descriptor = this.findDescriptor(state, id, type);
        const button = Number(descriptor?.component?.values?.button);
        return Number.isFinite(button) ? clamp01(button) : clamp01(controllerFallback);
    }

    updateClosureTargets(state, controller) {
        const trigger = this.getComponentButtonValue(
            state,
            "xr-standard-trigger",
            "trigger",
            controller?.selectPressed === true || controller?.isPressed === true ? 1 : 0,
        );
        const squeeze = this.getComponentButtonValue(
            state,
            "xr-standard-squeeze",
            "squeeze",
            controller?.squeezePressed === true ? 1 : 0,
        );
        const thumbDescriptor = this.resolveThumbDescriptor(state);
        const thumbActivity = THREE.MathUtils.clamp(this.componentActivity(thumbDescriptor?.component), 0, 1);

        state.targetClosures.index = THREE.MathUtils.lerp(0.70, 0.98, trigger);
        state.targetClosures.middle = THREE.MathUtils.lerp(0.86, 1.00, squeeze);
        state.targetClosures.ring = THREE.MathUtils.lerp(0.88, 1.00, squeeze);
        state.targetClosures.pinky = THREE.MathUtils.lerp(0.90, 1.00, squeeze);
        state.targetClosures.thumb = THREE.MathUtils.lerp(0.74, 0.96, thumbActivity);
    }

    setReleaseClosureTargets(state) {
        for (const finger of FINGER_NAMES)
            state.targetClosures[finger] = RELEASE_CLOSURE[finger];
    }

    updateClosures(state, dt) {
        for (const finger of FINGER_NAMES)
            state.closures[finger] = damp(state.closures[finger], state.targetClosures[finger], dt);
    }

    clampDirectionToTurnLimit(referenceDirection, desiredDirection, maxTurnRadians, out) {
        out.copy(desiredDirection);
        if (out.lengthSq() <= EPSILON_SQ)
            out.copy(referenceDirection);
        if (out.lengthSq() <= EPSILON_SQ)
            return out.set(0, -1, 0);
        out.normalize();

        this.referenceDirection.copy(referenceDirection);
        if (this.referenceDirection.lengthSq() <= EPSILON_SQ)
            return out;
        this.referenceDirection.normalize();
        const angle = this.referenceDirection.angleTo(out);
        if (!Number.isFinite(angle) || angle <= maxTurnRadians + EPSILON)
            return out;

        this.scratchQuaternion2.setFromUnitVectors(this.referenceDirection, out);
        this.scratchQuaternion2.slerp(this.identityQuaternion, 1 - (maxTurnRadians / Math.max(angle, EPSILON)));
        // The interpolation above retains exactly maxTurnRadians of the shortest
        // rotation from reference -> desired. Apply that retained rotation in the
        // same direction; inverting it would bend the segment away from its target.
        out.copy(this.referenceDirection).applyQuaternion(this.scratchQuaternion2).normalize();
        return out;
    }

    getTurnLimitForSegment(finger, segmentIndex) {
        if (segmentIndex <= 0)
            return FINGER_ROOT_MAX_TURN_RADIANS[finger] ?? THREE.MathUtils.degToRad(72);
        const limits = FINGER_MAX_TURN_RADIANS[finger] ?? FINGER_MAX_TURN_RADIANS.index;
        return limits[Math.min(segmentIndex - 1, limits.length - 1)];
    }

    projectHandleClearance(side, point, previousPoint, segmentLength) {
        if (Math.abs(point.z) > HANDLE_HALF_LENGTH_METERS + HANDLE_JOINT_CLEARANCE_METERS)
            return point;
        const minRadius = HANDLE_RADIUS_METERS + HANDLE_JOINT_CLEARANCE_METERS + HANDLE_SOLVER_CLEARANCE_GUARD_METERS;
        let radial = Math.hypot(point.x, point.y);
        if (radial >= minRadius)
            return point;

        this.scratchPosition2.copy(point);
        if (radial <= EPSILON) {
            this.scratchPosition2.set(0, -dorsumSideSign(side) * minRadius, point.z);
        }
        else {
            const scale = minRadius / radial;
            this.scratchPosition2.x *= scale;
            this.scratchPosition2.y *= scale;
        }
        this.scratchPosition3.copy(this.scratchPosition2).sub(previousPoint);
        if (this.scratchPosition3.lengthSq() <= EPSILON_SQ)
            this.scratchPosition3.set(0, -dorsumSideSign(side), 0);
        this.scratchPosition3.normalize();
        point.copy(previousPoint).addScaledVector(this.scratchPosition3, segmentLength);
        radial = Math.hypot(point.x, point.y);
        if (radial < minRadius * 0.92) {
            this.scratchPosition2.set(point.x, point.y, point.z);
            if (radial <= EPSILON)
                this.scratchPosition2.set(0, -dorsumSideSign(side) * minRadius, point.z);
            else {
                const scale = minRadius / radial;
                this.scratchPosition2.x *= scale;
                this.scratchPosition2.y *= scale;
            }
            this.scratchPosition3.copy(this.scratchPosition2).sub(previousPoint).normalize();
            point.copy(previousPoint).addScaledVector(this.scratchPosition3, segmentLength);
        }
        return point;
    }

    solveFixedLengthFinger(state, finger, closure) {
        const chain = FINGER_CHAINS[finger];
        const points = state.kinematics.chainPoints.get(finger);
        const lengths = state.kinematics.segmentLengths.get(finger);
        const open = state.kinematics.openPositions;
        const root = open.get(chain[0]);
        const openTip = open.get(chain[chain.length - 1]);
        const contactTarget = state.kinematics.contactTargets.get(finger);
        const contactKind = state.kinematics.contactKinds.get(finger) ?? "handle";

        this.scratchPosition.copy(openTip).lerp(contactTarget, clamp01(closure));
        if (contactKind === "handle" && closure > 0.35) {
            const radial = Math.hypot(this.scratchPosition.x, this.scratchPosition.y);
            if (Math.abs(this.scratchPosition.z) <= HANDLE_HALF_LENGTH_METERS && radial < HANDLE_CONTACT_RADIUS_METERS) {
                if (radial <= EPSILON)
                    this.scratchPosition.set(0, -HANDLE_CONTACT_RADIUS_METERS, this.scratchPosition.z);
                else {
                    const scale = HANDLE_CONTACT_RADIUS_METERS / radial;
                    this.scratchPosition.x *= scale;
                    this.scratchPosition.y *= scale;
                }
            }
        }
        const target = this.scratchPosition;

        // Reuse the previous solved chain as the FABRIK seed. On first calibration
        // these points are the authored open-hand chain, preserving branch choice
        // and preventing frame-to-frame elbow/knuckle flips.
        points[0].copy(root);
        let totalLength = 0;
        for (const length of lengths)
            totalLength += length;
        const rootTargetDistance = root.distanceTo(target);

        if (rootTargetDistance >= totalLength - EPSILON) {
            this.desiredDirection.copy(target).sub(root);
            if (this.desiredDirection.lengthSq() <= EPSILON_SQ)
                this.desiredDirection.set(0, -1, 0);
            for (let i = 0; i < lengths.length; i++) {
                if (i === 0)
                    this.referenceDirection.copy(open.get(chain[1])).sub(open.get(chain[0]));
                else
                    this.referenceDirection.copy(points[i]).sub(points[i - 1]);
                this.clampDirectionToTurnLimit(
                    this.referenceDirection,
                    this.desiredDirection,
                    this.getTurnLimitForSegment(finger, i),
                    this.clampedDirection,
                );
                points[i + 1].copy(points[i]).addScaledVector(this.clampedDirection, lengths[i]);
                if (i + 1 < points.length - 1)
                    this.projectHandleClearance(state.side, points[i + 1], points[i], lengths[i]);
                this.desiredDirection.copy(target).sub(points[i + 1]);
            }
        }
        else {
            for (let iteration = 0; iteration < FABRIK_ITERATIONS; iteration++) {
                // Backward reach remains length-preserving. Anatomical turn limits
                // are enforced on the anchored forward pass below.
                points[points.length - 1].copy(target);
                for (let i = points.length - 2; i >= 0; i--) {
                    this.scratchPosition2.copy(points[i]).sub(points[i + 1]);
                    if (this.scratchPosition2.lengthSq() <= EPSILON_SQ)
                        this.scratchPosition2.set(0, 1, 0);
                    this.scratchPosition2.normalize();
                    points[i].copy(points[i + 1]).addScaledVector(this.scratchPosition2, lengths[i]);
                }

                points[0].copy(root);
                for (let i = 0; i < lengths.length; i++) {
                    this.desiredDirection.copy(points[i + 1]).sub(points[i]);
                    if (this.desiredDirection.lengthSq() <= EPSILON_SQ)
                        this.desiredDirection.set(0, -1, 0);

                    if (i === 0)
                        this.referenceDirection.copy(open.get(chain[1])).sub(open.get(chain[0]));
                    else
                        this.referenceDirection.copy(points[i]).sub(points[i - 1]);

                    this.clampDirectionToTurnLimit(
                        this.referenceDirection,
                        this.desiredDirection,
                        this.getTurnLimitForSegment(finger, i),
                        this.clampedDirection,
                    );
                    points[i + 1].copy(points[i]).addScaledVector(this.clampedDirection, lengths[i]);

                    if (i + 1 < points.length - 1) {
                        this.projectHandleClearance(state.side, points[i + 1], points[i], lengths[i]);
                        // Clearance must not buy contact by folding a joint past its
                        // anatomical turn limit. Re-clamp the projected direction.
                        this.desiredDirection.copy(points[i + 1]).sub(points[i]);
                        this.clampDirectionToTurnLimit(
                            this.referenceDirection,
                            this.desiredDirection,
                            this.getTurnLimitForSegment(finger, i),
                            this.clampedDirection,
                        );
                        points[i + 1].copy(points[i]).addScaledVector(this.clampedDirection, lengths[i]);
                    }
                }
            }
        }

        for (let i = 0; i < chain.length; i++)
            state.pose.targetPositions.get(chain[i]).copy(points[i]);

        for (let i = 0; i < lengths.length; i++) {
            const actual = points[i].distanceTo(points[i + 1]);
            const relativeError = lengths[i] > EPSILON ? Math.abs(actual - lengths[i]) / lengths[i] : 0;
            state.kinematics.maxSegmentLengthError = Math.max(state.kinematics.maxSegmentLengthError, relativeError);
            if (i === 0)
                this.referenceDirection.copy(open.get(chain[1])).sub(open.get(chain[0]));
            else
                this.referenceDirection.copy(points[i]).sub(points[i - 1]);
            this.desiredDirection.copy(points[i + 1]).sub(points[i]);
            if (this.referenceDirection.lengthSq() > EPSILON_SQ && this.desiredDirection.lengthSq() > EPSILON_SQ)
                state.kinematics.maxJointTurnRadians = Math.max(
                    state.kinematics.maxJointTurnRadians,
                    this.referenceDirection.angleTo(this.desiredDirection),
                );
        }
        state.kinematics.contactErrorMeters.set(finger, points[points.length - 1].distanceTo(contactTarget));
    }

    writeGripQuaternion(state, name) {
        const targetQuaternion = state.pose.targetQuaternions.get(name);
        const bindQuaternion = state.pose.quaternions.get(name);
        const finger = FINGER_BY_JOINT.get(name);
        const chain = FINGER_CHAINS[finger];
        const index = INDEX_IN_CHAIN.get(name) ?? 0;
        const nextName = chain?.[index + 1] ?? null;

        this.baseQuaternion.copy(state.kinematics.bindToGripQuaternion).multiply(bindQuaternion);
        if (!nextName) {
            targetQuaternion.copy(this.baseQuaternion);
            return targetQuaternion;
        }

        this.bindDirection.copy(state.pose.positions.get(nextName)).sub(state.pose.positions.get(name));
        this.bindDirection.applyQuaternion(state.kinematics.bindToGripQuaternion);
        this.targetDirection.copy(state.pose.targetPositions.get(nextName)).sub(state.pose.targetPositions.get(name));
        if (this.bindDirection.lengthSq() <= EPSILON_SQ || this.targetDirection.lengthSq() <= EPSILON_SQ) {
            targetQuaternion.copy(this.baseQuaternion);
            return targetQuaternion;
        }
        this.bindDirection.normalize();
        this.targetDirection.normalize();
        this.deltaQuaternion.setFromUnitVectors(this.bindDirection, this.targetDirection);
        targetQuaternion.copy(this.deltaQuaternion).multiply(this.baseQuaternion).normalize();
        return targetQuaternion;
    }

    prepareFallbackTargets(state, controller) {
        if (!state.kinematics.ready)
            return false;
        this.ensureControllerProfileCache(state, controller);
        state.kinematics.maxSegmentLengthError = 0;
        state.kinematics.maxJointTurnRadians = 0;
        state.pose.targetPositions.get("wrist").copy(state.kinematics.wristAnchorPosition);
        state.pose.targetQuaternions.get("wrist")
            .copy(state.kinematics.bindToGripQuaternion)
            .multiply(state.pose.quaternions.get("wrist"))
            .normalize();

        for (const finger of FINGER_NAMES) {
            this.resolveFingerContactTarget(state, controller, finger);
            this.solveFixedLengthFinger(state, finger, state.closures[finger]);
        }
        for (const name of XR_HAND_JOINTS) {
            if (name !== "wrist")
                this.writeGripQuaternion(state, name);
        }
        return true;
    }

    // PASS69.498E — synthetic controller-driven hand presentation is retired.
    // No no-hand controller fallback is exposed from this solver. Real articulated
    // hand tracking is the only hand-presentation source, with controller-rooted
    // presentation layered onto that real hand while physically held.

    getDiagnostics() {
        return ["left", "right"].map((side) => {
            const state = this.getState(side);
            const contactTargets = {};
            const contactErrorMeters = {};
            for (const finger of FINGER_NAMES) {
                contactTargets[finger] = state?.kinematics?.contactKinds?.get?.(finger) ?? "unresolved";
                contactErrorMeters[finger] = Number(state?.kinematics?.contactErrorMeters?.get?.(finger) ?? Number.POSITIVE_INFINITY);
            }
            return {
                side,
                bindReady: state?.bindReady === true,
                anatomicalBasisReady: state?.kinematics?.ready === true,
                initialized: state?.initialized === true,
                phase: state?.phase ?? XR_CONTROLLER_GRASP_PHASE.FREE,
                phaseEpoch: Number(state?.phaseEpoch ?? 0),
                phaseChangedAtMs: Number(state?.phaseChangedAtMs ?? 0),
                poseSource: state?.lastPoseSource ?? "none",
                bridgeActive: state?.bridgeActive === true,
                fallbackRigidBridgeActive: false,
                fallbackRigidBridgeTranslationMeters: 0,
                fallbackRigidBridgeRotationDegrees: 0,
                syntheticControllerHandFallbackRetired: true,
                wristAnchorDistance: Number(state?.wristAnchorDistance ?? Number.POSITIVE_INFINITY),
                palmGripDistance: Number(state?.wristAnchorDistance ?? Number.POSITIVE_INFINITY),
                contactConfidence: Number(state?.contactConfidence ?? 0),
                orientationConfidence: Number(state?.orientationConfidence ?? 0),
                graspConfidence: Number(state?.graspConfidence ?? 0),
                correctionMeters: Number(state?.correctionMeters ?? 0),
                heldPresentationActive: state?.heldPresentation?.active === true,
                heldRootedPresentationPhase: state?.heldPresentation?.rootedPhase ?? XR_CONTROLLER_ROOTED_PRESENTATION_PHASE.FREE,
                heldPhysicalState: state?.heldPresentation?.physical?.state ?? "unknown",
                heldPhysicalScore: Number(state?.heldPresentation?.physical?.score ?? 0),
                heldPhysicalPalmDistanceMeters: Number(state?.heldPresentation?.physical?.palmDistanceMeters ?? Number.POSITIVE_INFINITY),
                heldPhysicalFingerEnclosure: Number(state?.heldPresentation?.physical?.fingerEnclosure ?? 0),
                heldPhysicalMotionCorrelation: Number(state?.heldPresentation?.physical?.motionCorrelation ?? 0),
                heldPhysicalSupportingInput: Number(state?.heldPresentation?.physical?.supportingInput ?? 0),
                heldPhysicalStateEnteredAtMs: Number(state?.heldPresentation?.physical?.stateEnteredAtMs ?? 0),
                heldPhysicalCandidateOriginState: state?.heldPresentation?.physical?.candidateOriginState ?? "unknown",
                heldPhysicalInitialReleaseEnteredAtMs: Number(state?.heldPresentation?.physical?.initialReleaseEnteredAtMs ?? 0),
                heldPhysicalTrackingLossEnteredAtMs: Number(state?.heldPresentation?.physical?.trackingLossEnteredAtMs ?? 0),
                heldPhysicalPickupHoldMs: LAB_PICKUP_HOLD_MS,
                heldPhysicalReleaseHoldMs: LAB_RELEASE_HOLD_MS,
                heldPhysicalTrackingLossGraceMs: LAB_TRACKING_LOSS_GRACE_MS,
                controllerSourceEpoch: Number(state?.controllerSourceEpoch ?? 0),
                controllerSourceBound: state?.controllerSourceRef != null,
                heldCalibrationEpoch: Number(state?.heldPresentation?.calibrationEpoch ?? 0),
                heldCalibrationSamples: Number(state?.heldPresentation?.sampleCount ?? 0),
                heldCalibrationTargetSamples: HELD_CALIBRATION_TARGET_SAMPLES,
                heldCalibrationQuality: Number(state?.heldPresentation?.calibrationQuality ?? 0),
                heldCalibrationPositionResidualMeters: Number(state?.heldPresentation?.positionResidualMeters ?? 0),
                heldCalibrationAngularResidualDegrees: THREE.MathUtils.radToDeg(
                    Number(state?.heldPresentation?.angularResidualRadians ?? 0),
                ),
                heldGripToPalmDistanceMeters: Number(state?.heldPresentation?.measuredGripToPalmPosition?.length?.() ?? 0),
                heldTrimEnabled: state?.heldPresentation?.trimEnabled === true,
                heldTrimPositionMeters: state?.heldPresentation?.trimPositionMeters?.toArray?.() ?? [0, 0, 0],
                heldTrimRotationDegrees: state?.heldPresentation?.trimRotationRadians
                    ? state.heldPresentation.trimRotationRadians.toArray().map((value) => THREE.MathUtils.radToDeg(value))
                    : [0, 0, 0],
                heldArticulationJointCount: Number(state?.heldPresentation?.articulationJointCount ?? 0),
                heldPresentationReason: state?.heldPresentation?.reason ?? "unavailable",
                heldContactMeshReady: state?.heldPresentation?.contactMeshCache?.ready === true,
                heldContactMeshCount: Number(state?.heldPresentation?.contactMeshCache?.meshes?.length ?? 0),
                heldIndexContactActive: state?.heldPresentation?.contact?.index?.active === true,
                heldIndexPenetrationMeters: Number(state?.heldPresentation?.contact?.index?.penetrationMeters ?? 0),
                heldIndexCorrectionMeters: Number(state?.heldPresentation?.contact?.index?.correctionMeters ?? 0),
                heldIndexSurface: state?.heldPresentation?.contact?.index?.surfaceName ?? "none",
                heldThumbContactActive: state?.heldPresentation?.contact?.thumb?.active === true,
                heldThumbPenetrationMeters: Number(state?.heldPresentation?.contact?.thumb?.penetrationMeters ?? 0),
                heldThumbCorrectionMeters: Number(state?.heldPresentation?.contact?.thumb?.correctionMeters ?? 0),
                heldThumbSurface: state?.heldPresentation?.contact?.thumb?.surfaceName ?? "none",
                closures: { ...(state?.closures ?? {}) },
                controllerProfile: state?.controllerProfile?.profileId ?? "unavailable",
                controllerProfileContactsReady: state?.controllerProfile?.ready === true,
                contactTargets,
                contactErrorMeters,
                gripFingerForwardY: Number(state?.kinematics?.targetFingerForward?.y ?? 0),
                gripWristAnchorY: Number(state?.kinematics?.wristAnchorPosition?.y ?? 0),
                handleRadiusMeters: HANDLE_RADIUS_METERS,
                maximumSegmentLengthError: Number(state?.kinematics?.maxSegmentLengthError ?? 0),
                maximumJointTurnDegrees: THREE.MathUtils.radToDeg(state?.kinematics?.maxJointTurnRadians ?? 0),
                configuredMaximumJointTurnDegrees: THREE.MathUtils.radToDeg(
                    state?.kinematics?.maximumConfiguredJointTurnRadians ?? 0,
                ),
                lastReason: state?.lastReason ?? "unavailable",
            };
        });
    }

    reset() {
        for (const side of ["left", "right"])
            this.states.set(side, createState(side));
    }
}
