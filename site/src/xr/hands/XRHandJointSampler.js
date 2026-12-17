import * as THREE from "three";

// PASS69.465 — canonical WebXR articulated-hand foundation. These names match
// the WebXR Hand Input joint model and are shared by interaction, diagnostics,
// and the future JamOS holographic SkinnedMesh binding layer.
export const XR_HAND_JOINTS = Object.freeze([
    "wrist",
    "thumb-metacarpal",
    "thumb-phalanx-proximal",
    "thumb-phalanx-distal",
    "thumb-tip",
    "index-finger-metacarpal",
    "index-finger-phalanx-proximal",
    "index-finger-phalanx-intermediate",
    "index-finger-phalanx-distal",
    "index-finger-tip",
    "middle-finger-metacarpal",
    "middle-finger-phalanx-proximal",
    "middle-finger-phalanx-intermediate",
    "middle-finger-phalanx-distal",
    "middle-finger-tip",
    "ring-finger-metacarpal",
    "ring-finger-phalanx-proximal",
    "ring-finger-phalanx-intermediate",
    "ring-finger-phalanx-distal",
    "ring-finger-tip",
    "pinky-finger-metacarpal",
    "pinky-finger-phalanx-proximal",
    "pinky-finger-phalanx-intermediate",
    "pinky-finger-phalanx-distal",
    "pinky-finger-tip",
]);

export const XR_HAND_BONES = Object.freeze([
    ["wrist", "thumb-metacarpal"],
    ["thumb-metacarpal", "thumb-phalanx-proximal"],
    ["thumb-phalanx-proximal", "thumb-phalanx-distal"],
    ["thumb-phalanx-distal", "thumb-tip"],
    ["wrist", "index-finger-metacarpal"],
    ["index-finger-metacarpal", "index-finger-phalanx-proximal"],
    ["index-finger-phalanx-proximal", "index-finger-phalanx-intermediate"],
    ["index-finger-phalanx-intermediate", "index-finger-phalanx-distal"],
    ["index-finger-phalanx-distal", "index-finger-tip"],
    ["wrist", "middle-finger-metacarpal"],
    ["middle-finger-metacarpal", "middle-finger-phalanx-proximal"],
    ["middle-finger-phalanx-proximal", "middle-finger-phalanx-intermediate"],
    ["middle-finger-phalanx-intermediate", "middle-finger-phalanx-distal"],
    ["middle-finger-phalanx-distal", "middle-finger-tip"],
    ["wrist", "ring-finger-metacarpal"],
    ["ring-finger-metacarpal", "ring-finger-phalanx-proximal"],
    ["ring-finger-phalanx-proximal", "ring-finger-phalanx-intermediate"],
    ["ring-finger-phalanx-intermediate", "ring-finger-phalanx-distal"],
    ["ring-finger-phalanx-distal", "ring-finger-tip"],
    ["wrist", "pinky-finger-metacarpal"],
    ["pinky-finger-metacarpal", "pinky-finger-phalanx-proximal"],
    ["pinky-finger-phalanx-proximal", "pinky-finger-phalanx-intermediate"],
    ["pinky-finger-phalanx-intermediate", "pinky-finger-phalanx-distal"],
    ["pinky-finger-phalanx-distal", "pinky-finger-tip"],
    ["index-finger-metacarpal", "middle-finger-metacarpal"],
    ["middle-finger-metacarpal", "ring-finger-metacarpal"],
    ["ring-finger-metacarpal", "pinky-finger-metacarpal"],
]);

export const XR_HAND_VISUAL_RIG_STATE = Object.freeze({
    UNRESOLVED: "unresolved",
    COMPLETE_CURRENT: "complete-current",
    INCOMPLETE_CURRENT: "incomplete-current",
    LOST: "lost",
});

const XR_HAND_VISUAL_RIG_EVENT = Object.freeze({
    COMPLETE_SAMPLE: "complete-sample",
    INCOMPLETE_SAMPLE: "incomplete-sample",
    EMPTY_SAMPLE: "empty-sample",
    SOURCE_ATTACHED: "source-attached",
    SOURCE_DETACHED: "source-detached",
});

const XR_HAND_VISUAL_RIG_TRANSITIONS = Object.freeze({
    [XR_HAND_VISUAL_RIG_STATE.UNRESOLVED]: Object.freeze({
        [XR_HAND_VISUAL_RIG_EVENT.COMPLETE_SAMPLE]: XR_HAND_VISUAL_RIG_STATE.COMPLETE_CURRENT,
        [XR_HAND_VISUAL_RIG_EVENT.INCOMPLETE_SAMPLE]: XR_HAND_VISUAL_RIG_STATE.INCOMPLETE_CURRENT,
        [XR_HAND_VISUAL_RIG_EVENT.EMPTY_SAMPLE]: XR_HAND_VISUAL_RIG_STATE.UNRESOLVED,
        [XR_HAND_VISUAL_RIG_EVENT.SOURCE_ATTACHED]: XR_HAND_VISUAL_RIG_STATE.UNRESOLVED,
        [XR_HAND_VISUAL_RIG_EVENT.SOURCE_DETACHED]: XR_HAND_VISUAL_RIG_STATE.UNRESOLVED,
    }),
    [XR_HAND_VISUAL_RIG_STATE.COMPLETE_CURRENT]: Object.freeze({
        [XR_HAND_VISUAL_RIG_EVENT.COMPLETE_SAMPLE]: XR_HAND_VISUAL_RIG_STATE.COMPLETE_CURRENT,
        [XR_HAND_VISUAL_RIG_EVENT.INCOMPLETE_SAMPLE]: XR_HAND_VISUAL_RIG_STATE.INCOMPLETE_CURRENT,
        [XR_HAND_VISUAL_RIG_EVENT.EMPTY_SAMPLE]: XR_HAND_VISUAL_RIG_STATE.LOST,
        [XR_HAND_VISUAL_RIG_EVENT.SOURCE_ATTACHED]: XR_HAND_VISUAL_RIG_STATE.UNRESOLVED,
        [XR_HAND_VISUAL_RIG_EVENT.SOURCE_DETACHED]: XR_HAND_VISUAL_RIG_STATE.LOST,
    }),
    [XR_HAND_VISUAL_RIG_STATE.INCOMPLETE_CURRENT]: Object.freeze({
        [XR_HAND_VISUAL_RIG_EVENT.COMPLETE_SAMPLE]: XR_HAND_VISUAL_RIG_STATE.COMPLETE_CURRENT,
        [XR_HAND_VISUAL_RIG_EVENT.INCOMPLETE_SAMPLE]: XR_HAND_VISUAL_RIG_STATE.INCOMPLETE_CURRENT,
        [XR_HAND_VISUAL_RIG_EVENT.EMPTY_SAMPLE]: XR_HAND_VISUAL_RIG_STATE.LOST,
        [XR_HAND_VISUAL_RIG_EVENT.SOURCE_ATTACHED]: XR_HAND_VISUAL_RIG_STATE.UNRESOLVED,
        [XR_HAND_VISUAL_RIG_EVENT.SOURCE_DETACHED]: XR_HAND_VISUAL_RIG_STATE.LOST,
    }),
    [XR_HAND_VISUAL_RIG_STATE.LOST]: Object.freeze({
        [XR_HAND_VISUAL_RIG_EVENT.COMPLETE_SAMPLE]: XR_HAND_VISUAL_RIG_STATE.COMPLETE_CURRENT,
        [XR_HAND_VISUAL_RIG_EVENT.INCOMPLETE_SAMPLE]: XR_HAND_VISUAL_RIG_STATE.INCOMPLETE_CURRENT,
        [XR_HAND_VISUAL_RIG_EVENT.EMPTY_SAMPLE]: XR_HAND_VISUAL_RIG_STATE.LOST,
        [XR_HAND_VISUAL_RIG_EVENT.SOURCE_ATTACHED]: XR_HAND_VISUAL_RIG_STATE.UNRESOLVED,
        [XR_HAND_VISUAL_RIG_EVENT.SOURCE_DETACHED]: XR_HAND_VISUAL_RIG_STATE.LOST,
    }),
});

const XR_HAND_VISUAL_POSE_EPOCH_DELTA = Object.freeze({
    [XR_HAND_VISUAL_RIG_EVENT.COMPLETE_SAMPLE]: 1,
    [XR_HAND_VISUAL_RIG_EVENT.INCOMPLETE_SAMPLE]: 0,
    [XR_HAND_VISUAL_RIG_EVENT.EMPTY_SAMPLE]: 0,
});


const DEFAULT_JOINT_RADIUS_METERS = 0.008;
const PINCH_START_METERS = 0.025;
const PINCH_RELEASE_METERS = 0.040;
const ACQUIRE_STABLE_MS = 70;
const TRACKING_GRACE_MS = 180;
const LOST_AFTER_MS = 350;
const INTERACTION_SMOOTHING_TAU_MS = 18;
const MEANINGFUL_MOVEMENT_METERS_PER_SECOND = 0.03;

function createJointState() {
    return {
        position: new THREE.Vector3(),
        quaternion: new THREE.Quaternion(),
        radius: DEFAULT_JOINT_RADIUS_METERS,
        valid: false,
        sampled: false,
        hasLastKnown: false,
        lastSampleAtMs: Number.NEGATIVE_INFINITY,
    };
}

function createCapabilities() {
    return {
        sourceValid: false,
        directTouchValid: false,
        pinchValid: false,
        palmValid: false,
        directionValid: false,
    };
}

function createHandState(handedness) {
    const joints = new Map();
    for (const name of XR_HAND_JOINTS)
        joints.set(name, createJointState());
    return {
        handedness,
        sourceRef: null,
        visualRigSourceRef: null,
        visualRigState: XR_HAND_VISUAL_RIG_STATE.UNRESOLVED,
        visualRigSourceEpoch: 0,
        visualPoseEpoch: 0,
        sourcePresent: false,
        phase: "unavailable",
        tracked: false,
        hasPriority: false,
        validJoints: 0,
        samplingMode: "none",
        capabilities: createCapabilities(),
        joints,
        indexTipPosition: new THREE.Vector3(),
        filteredIndexTipPosition: new THREE.Vector3(),
        indexTipQuaternion: new THREE.Quaternion(),
        indexTipRadius: DEFAULT_JOINT_RADIUS_METERS,
        thumbTipPosition: new THREE.Vector3(),
        thumbTipQuaternion: new THREE.Quaternion(),
        thumbTipRadius: DEFAULT_JOINT_RADIUS_METERS,
        wristPosition: new THREE.Vector3(),
        wristQuaternion: new THREE.Quaternion(),
        palmQuaternion: new THREE.Quaternion(),
        fingerDirection: new THREE.Vector3(0, 0, -1),
        velocity: new THREE.Vector3(),
        previousIndexTipPosition: new THREE.Vector3(),
        previousIndexTipValid: false,
        meaningfulMovement: false,
        pinchDistance: Number.POSITIVE_INFINITY,
        pinchSurfaceGap: Number.POSITIVE_INFINITY,
        pinchStrength: 0,
        pinch: false,
        pinchJustStarted: false,
        pinchJustReleased: false,
        pinchPoint: new THREE.Vector3(),
        filteredPinchPoint: new THREE.Vector3(),
        runtimeSelect: false,
        runtimeSelectStarted: false,
        runtimeSelectEnded: false,
        firstValidAtMs: Number.NEGATIVE_INFINITY,
        lastValidAtMs: Number.NEGATIVE_INFINITY,
        transitionAtMs: 0,
        filterInitialized: false,
        lastFilterAtMs: 0,
    };
}

export class XRHandJointSampler {
    left = createHandState("left");
    right = createHandState("right");
    states = [this.left, this.right];
    handSpaces = new WeakMap();
    selectStates = new WeakMap();
    session = null;
    bulkTransforms = new Float32Array(XR_HAND_JOINTS.length * 16);
    bulkRadii = new Float32Array(XR_HAND_JOINTS.length);
    bulkMatrix = new THREE.Matrix4();
    bulkScale = new THREE.Vector3();
    velocityScratch = new THREE.Vector3();

    update(frame, referenceSpace, inputSources = [], dt = 1 / 72, nowMs = performance.now(), session = null) {
        this.attachSession(session);
        const clampedDt = Math.max(1 / 240, Math.min(0.1, Number.isFinite(dt) ? dt : 1 / 72));
        const leftSource = this.resolveHandSource(inputSources, "left", this.left.sourceRef);
        const rightSource = this.resolveHandSource(inputSources, "right", this.right.sourceRef);
        this.updateHand(this.left, leftSource, frame, referenceSpace, clampedDt, nowMs);
        this.updateHand(this.right, rightSource, frame, referenceSpace, clampedDt, nowMs);
    }

    getStates() {
        return this.states;
    }

    getState(handedness) {
        return handedness === "left" ? this.left : handedness === "right" ? this.right : null;
    }

    getDiagnostics() {
        return this.states.map((state) => ({
            handedness: state.handedness,
            phase: state.phase,
            sourcePresent: state.sourcePresent,
            tracked: state.tracked,
            hasPriority: state.hasPriority,
            validJoints: state.validJoints,
            visualRigState: state.visualRigState,
            visualRigSourceEpoch: state.visualRigSourceEpoch,
            visualPoseEpoch: state.visualPoseEpoch,
            samplingMode: state.samplingMode,
            capabilities: { ...state.capabilities },
            indexTipRadius: state.indexTipRadius,
            thumbTipRadius: state.thumbTipRadius,
            pinchDistance: state.pinchDistance,
            pinchSurfaceGap: state.pinchSurfaceGap,
            pinchStrength: state.pinchStrength,
            pinch: state.pinch,
            pinchJustStarted: state.pinchJustStarted,
            pinchJustReleased: state.pinchJustReleased,
            runtimeSelect: state.runtimeSelect,
            runtimeSelectStarted: state.runtimeSelectStarted,
            runtimeSelectEnded: state.runtimeSelectEnded,
            speedMetersPerSecond: state.velocity.length(),
        }));
    }

    attachSession(session) {
        if (session === this.session)
            return;
        this.detachSession();
        if (!session)
            return;
        this.session = session;
        try {
            session.addEventListener("selectstart", this.onSelectStart);
            session.addEventListener("selectend", this.onSelectEnd);
        }
        catch { }
    }

    detachSession() {
        if (this.session) {
            try {
                this.session.removeEventListener("selectstart", this.onSelectStart);
                this.session.removeEventListener("selectend", this.onSelectEnd);
            }
            catch { }
        }
        this.session = null;
        this.selectStates = new WeakMap();
    }

    onSelectStart = (event) => {
        const source = event?.inputSource;
        if (!source?.hand)
            return;
        const state = this.ensureSelectState(source);
        state.pressed = true;
        state.started = true;
    };

    onSelectEnd = (event) => {
        const source = event?.inputSource;
        if (!source?.hand)
            return;
        const state = this.ensureSelectState(source);
        state.pressed = false;
        state.ended = true;
    };

    ensureSelectState(source) {
        let state = this.selectStates.get(source);
        if (!state) {
            state = { pressed: false, started: false, ended: false };
            this.selectStates.set(source, state);
        }
        return state;
    }

    resolveHandSource(inputSources, handedness, previousSource) {
        if (previousSource?.hand && previousSource.handedness === handedness) {
            for (let i = 0; i < inputSources.length; i++) {
                if (inputSources[i] === previousSource)
                    return previousSource;
            }
        }
        for (let i = 0; i < inputSources.length; i++) {
            const source = inputSources[i];
            if (source?.hand && source.handedness === handedness)
                return source;
        }
        return null;
    }

    updateHand(state, source, frame, referenceSpace, dt, nowMs) {
        this.beginFrame(state);
        this.updateVisualRigSourceIdentity(state, source);
        if (source && source !== state.sourceRef) {
            this.resetTransientForSourceChange(state, source, nowMs);
            state.sourceRef = source;
        }
        state.sourcePresent = !!source?.hand;
        state.capabilities.sourceValid = state.sourcePresent;

        if (source) {
            const select = this.ensureSelectState(source);
            state.runtimeSelect = select.pressed;
            state.runtimeSelectStarted = select.started;
            state.runtimeSelectEnded = select.ended;
            select.started = false;
            select.ended = false;
        }

        if (source?.hand && frame && referenceSpace)
            this.sampleHandJoints(state, source.hand, frame, referenceSpace, nowMs);

        this.updateCapabilities(state);
        this.updateVisualRigState(state);
        const trackingSignalValid = state.capabilities.directTouchValid || state.capabilities.palmValid;
        this.updateTrackingLifecycle(state, state.sourcePresent, trackingSignalValid, nowMs);
        this.computeInteractionState(state, dt, nowMs);
    }

    beginFrame(state) {
        state.validJoints = 0;
        state.samplingMode = "none";
        state.pinchJustStarted = false;
        state.pinchJustReleased = false;
        state.runtimeSelectStarted = false;
        state.runtimeSelectEnded = false;
        state.meaningfulMovement = false;
        for (const joint of state.joints.values()) {
            joint.valid = false;
            joint.sampled = false;
        }
        const capabilities = state.capabilities;
        capabilities.sourceValid = false;
        capabilities.directTouchValid = false;
        capabilities.pinchValid = false;
        capabilities.palmValid = false;
        capabilities.directionValid = false;
    }

    resetTransientForSourceChange(state, source, nowMs) {
        state.phase = source ? "acquiring" : "unavailable";
        state.tracked = false;
        state.hasPriority = false;
        state.firstValidAtMs = Number.NEGATIVE_INFINITY;
        state.lastValidAtMs = Number.NEGATIVE_INFINITY;
        state.transitionAtMs = nowMs;
        state.pinch = false;
        state.pinchStrength = 0;
        state.pinchDistance = Number.POSITIVE_INFINITY;
        state.pinchSurfaceGap = Number.POSITIVE_INFINITY;
        state.runtimeSelect = false;
        state.filterInitialized = false;
        state.previousIndexTipValid = false;
        state.velocity.set(0, 0, 0);
    }

    sampleHandJoints(state, hand, frame, referenceSpace, nowMs) {
        const spaces = this.getJointSpaces(hand);
        const canBulk = spaces
            && typeof frame.fillPoses === "function"
            && typeof frame.fillJointRadii === "function";
        if (canBulk) {
            try {
                const posesValid = frame.fillPoses(spaces, referenceSpace, this.bulkTransforms);
                const radiiValid = frame.fillJointRadii(spaces, this.bulkRadii);
                if (posesValid && radiiValid) {
                    for (let i = 0; i < XR_HAND_JOINTS.length; i++) {
                        const name = XR_HAND_JOINTS[i];
                        const joint = state.joints.get(name);
                        this.bulkMatrix.fromArray(this.bulkTransforms, i * 16);
                        this.bulkMatrix.decompose(joint.position, joint.quaternion, this.bulkScale);
                        const radius = this.bulkRadii[i];
                        joint.radius = Number.isFinite(radius) && radius > 0 ? radius : DEFAULT_JOINT_RADIUS_METERS;
                        joint.valid = true;
                        joint.sampled = true;
                        joint.hasLastKnown = true;
                        joint.lastSampleAtMs = nowMs;
                    }
                    state.validJoints = XR_HAND_JOINTS.length;
                    state.samplingMode = "bulk";
                    return;
                }
                state.samplingMode = "per-joint-fallback";
            }
            catch {
                state.samplingMode = "per-joint-fallback";
            }
        }
        else {
            state.samplingMode = "per-joint";
        }

        if (typeof frame.getJointPose !== "function") {
            state.samplingMode = "none";
            return;
        }
        for (let i = 0; i < XR_HAND_JOINTS.length; i++) {
            const name = XR_HAND_JOINTS[i];
            const space = hand.get(name);
            if (!space)
                continue;
            let pose = null;
            try {
                pose = frame.getJointPose(space, referenceSpace);
            }
            catch { }
            if (!pose)
                continue;
            const joint = state.joints.get(name);
            const position = pose.transform.position;
            const orientation = pose.transform.orientation;
            joint.position.set(position.x, position.y, position.z);
            joint.quaternion.set(orientation.x, orientation.y, orientation.z, orientation.w);
            const radius = pose.radius;
            joint.radius = typeof radius === "number" && Number.isFinite(radius) && radius > 0 ? radius : DEFAULT_JOINT_RADIUS_METERS;
            joint.valid = true;
            joint.sampled = true;
            joint.hasLastKnown = true;
            joint.lastSampleAtMs = nowMs;
            state.validJoints += 1;
        }
    }

    getJointSpaces(hand) {
        const cached = this.handSpaces.get(hand);
        if (cached)
            return cached;
        const spaces = [];
        for (let i = 0; i < XR_HAND_JOINTS.length; i++) {
            const space = hand.get(XR_HAND_JOINTS[i]);
            if (!space)
                return null;
            spaces.push(space);
        }
        this.handSpaces.set(hand, spaces);
        return spaces;
    }

    updateCapabilities(state) {
        const index = state.joints.get("index-finger-tip");
        const thumb = state.joints.get("thumb-tip");
        const wrist = state.joints.get("wrist");
        const indexProximal = state.joints.get("index-finger-phalanx-proximal");
        const capabilities = state.capabilities;
        capabilities.directTouchValid = !!index?.valid;
        capabilities.pinchValid = !!index?.valid && !!thumb?.valid;
        capabilities.palmValid = !!wrist?.valid;
        capabilities.directionValid = !!index?.valid && !!indexProximal?.valid;
    }

    updateVisualRigSourceIdentity(state, source) {
        const nextSource = source ?? null;
        if (nextSource === state.visualRigSourceRef)
            return;
        const event = nextSource
            ? XR_HAND_VISUAL_RIG_EVENT.SOURCE_ATTACHED
            : XR_HAND_VISUAL_RIG_EVENT.SOURCE_DETACHED;
        state.visualRigState = XR_HAND_VISUAL_RIG_TRANSITIONS[state.visualRigState]?.[event]
            ?? XR_HAND_VISUAL_RIG_STATE.UNRESOLVED;
        state.visualRigSourceRef = nextSource;
        state.visualRigSourceEpoch += 1;
        state.visualPoseEpoch = 0;
    }

    updateVisualRigState(state) {
        const count = Math.max(0, Number(state.validJoints) || 0);
        const event = count === XR_HAND_JOINTS.length
            ? XR_HAND_VISUAL_RIG_EVENT.COMPLETE_SAMPLE
            : count > 0
                ? XR_HAND_VISUAL_RIG_EVENT.INCOMPLETE_SAMPLE
                : XR_HAND_VISUAL_RIG_EVENT.EMPTY_SAMPLE;
        state.visualRigState = XR_HAND_VISUAL_RIG_TRANSITIONS[state.visualRigState]?.[event]
            ?? XR_HAND_VISUAL_RIG_STATE.UNRESOLVED;
        state.visualPoseEpoch += XR_HAND_VISUAL_POSE_EPOCH_DELTA[event] ?? 0;
    }

    updateTrackingLifecycle(state, sourcePresent, trackingSignalValid, nowMs) {
        const previous = state.phase;
        if (trackingSignalValid) {
            state.lastValidAtMs = nowMs;
            if (previous === "tracked" || previous === "degraded") {
                state.phase = "tracked";
            }
            else {
                if (!Number.isFinite(state.firstValidAtMs) || previous === "unavailable" || previous === "lost")
                    state.firstValidAtMs = nowMs;
                state.phase = nowMs - state.firstValidAtMs >= ACQUIRE_STABLE_MS ? "tracked" : "acquiring";
            }
        }
        else if (!sourcePresent) {
            const elapsed = nowMs - state.lastValidAtMs;
            if (Number.isFinite(state.lastValidAtMs) && elapsed < LOST_AFTER_MS) {
                state.phase = "degraded";
            }
            else {
                state.phase = Number.isFinite(state.lastValidAtMs) ? "lost" : "unavailable";
                state.firstValidAtMs = Number.NEGATIVE_INFINITY;
            }
        }
        else if (previous === "tracked" || previous === "degraded") {
            const elapsed = nowMs - state.lastValidAtMs;
            state.phase = elapsed <= TRACKING_GRACE_MS || elapsed < LOST_AFTER_MS ? "degraded" : "lost";
        }
        else if (previous === "lost") {
            state.phase = "acquiring";
            state.firstValidAtMs = Number.NEGATIVE_INFINITY;
        }
        else {
            state.phase = "acquiring";
        }
        if (state.phase !== previous)
            state.transitionAtMs = nowMs;
        state.hasPriority = state.phase === "tracked" || state.phase === "degraded";
        state.tracked = state.hasPriority;
    }

    computeInteractionState(state, dt, nowMs) {
        const index = state.joints.get("index-finger-tip");
        const thumb = state.joints.get("thumb-tip");
        const wrist = state.joints.get("wrist");
        const indexProximal = state.joints.get("index-finger-phalanx-proximal");

        if (index?.valid) {
            state.indexTipPosition.copy(index.position);
            state.indexTipQuaternion.copy(index.quaternion);
            state.indexTipRadius = index.radius;
            if (state.previousIndexTipValid) {
                this.velocityScratch.copy(index.position).sub(state.previousIndexTipPosition).multiplyScalar(1 / dt);
                const alpha = 1 - Math.exp(-(dt * 1000) / INTERACTION_SMOOTHING_TAU_MS);
                state.velocity.lerp(this.velocityScratch, alpha);
            }
            else {
                state.velocity.set(0, 0, 0);
            }
            state.previousIndexTipPosition.copy(index.position);
            state.previousIndexTipValid = true;
            state.meaningfulMovement = state.velocity.lengthSq() >= MEANINGFUL_MOVEMENT_METERS_PER_SECOND * MEANINGFUL_MOVEMENT_METERS_PER_SECOND;
        }
        else {
            state.previousIndexTipValid = false;
            state.velocity.set(0, 0, 0);
        }

        if (thumb?.valid) {
            state.thumbTipPosition.copy(thumb.position);
            state.thumbTipQuaternion.copy(thumb.quaternion);
            state.thumbTipRadius = thumb.radius;
        }
        if (wrist?.valid) {
            state.wristPosition.copy(wrist.position);
            state.wristQuaternion.copy(wrist.quaternion);
            state.palmQuaternion.copy(wrist.quaternion);
        }
        if (index?.valid && indexProximal?.valid) {
            state.fingerDirection.copy(index.position).sub(indexProximal.position);
            if (state.fingerDirection.lengthSq() > 1e-8)
                state.fingerDirection.normalize();
        }

        if (state.capabilities.pinchValid) {
            const wasPinching = state.pinch;
            state.pinchDistance = thumb.position.distanceTo(index.position);
            state.pinchSurfaceGap = state.pinchDistance - thumb.radius - index.radius;
            state.pinchPoint.copy(thumb.position).add(index.position).multiplyScalar(0.5);
            if (!wasPinching && state.pinchDistance <= PINCH_START_METERS)
                state.pinch = true;
            else if (wasPinching && state.pinchDistance >= PINCH_RELEASE_METERS)
                state.pinch = false;
            state.pinchJustStarted = !wasPinching && state.pinch;
            state.pinchJustReleased = wasPinching && !state.pinch;
            state.pinchStrength = THREE.MathUtils.clamp(
                (PINCH_RELEASE_METERS - state.pinchDistance) / (PINCH_RELEASE_METERS - PINCH_START_METERS),
                0,
                1,
            );
        }
        else if (state.phase === "lost" || state.phase === "unavailable") {
            if (state.pinch)
                state.pinchJustReleased = true;
            state.pinch = false;
            state.pinchDistance = Number.POSITIVE_INFINITY;
            state.pinchSurfaceGap = Number.POSITIVE_INFINITY;
            state.pinchStrength = 0;
            state.filterInitialized = false;
        }

        if (index?.valid || state.capabilities.pinchValid) {
            if (!state.filterInitialized) {
                state.filteredIndexTipPosition.copy(state.indexTipPosition);
                state.filteredPinchPoint.copy(state.pinchPoint);
                state.filterInitialized = true;
                state.lastFilterAtMs = nowMs;
            }
            else {
                const elapsedMs = Math.max(0, nowMs - state.lastFilterAtMs);
                state.lastFilterAtMs = nowMs;
                const alpha = 1 - Math.exp(-elapsedMs / INTERACTION_SMOOTHING_TAU_MS);
                if (index?.valid)
                    state.filteredIndexTipPosition.lerp(state.indexTipPosition, alpha);
                if (state.capabilities.pinchValid)
                    state.filteredPinchPoint.lerp(state.pinchPoint, alpha);
            }
        }
    }

    reset() {
        this.detachSession();
        this.handSpaces = new WeakMap();
        this.resetState(this.left);
        this.resetState(this.right);
    }

    resetState(state) {
        state.sourceRef = null;
        state.visualRigSourceRef = null;
        state.visualRigState = XR_HAND_VISUAL_RIG_STATE.UNRESOLVED;
        state.visualRigSourceEpoch += 1;
        state.visualPoseEpoch = 0;
        state.sourcePresent = false;
        state.phase = "unavailable";
        state.tracked = false;
        state.hasPriority = false;
        state.validJoints = 0;
        state.samplingMode = "none";
        state.firstValidAtMs = Number.NEGATIVE_INFINITY;
        state.lastValidAtMs = Number.NEGATIVE_INFINITY;
        state.transitionAtMs = 0;
        state.pinchDistance = Number.POSITIVE_INFINITY;
        state.pinchSurfaceGap = Number.POSITIVE_INFINITY;
        state.pinchStrength = 0;
        state.pinch = false;
        state.pinchJustStarted = false;
        state.pinchJustReleased = false;
        state.runtimeSelect = false;
        state.runtimeSelectStarted = false;
        state.runtimeSelectEnded = false;
        state.previousIndexTipValid = false;
        state.meaningfulMovement = false;
        state.filterInitialized = false;
        state.lastFilterAtMs = 0;
        state.velocity.set(0, 0, 0);
        for (const capability of Object.keys(state.capabilities))
            state.capabilities[capability] = false;
        for (const joint of state.joints.values()) {
            joint.valid = false;
            joint.sampled = false;
            joint.hasLastKnown = false;
            joint.lastSampleAtMs = Number.NEGATIVE_INFINITY;
        }
    }
}
