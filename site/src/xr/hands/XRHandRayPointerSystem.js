import * as THREE from "three";

export const XR_HAND_RAY_INTERACTION_TYPE = "hand-ray";
export const XR_HAND_RAIL_GESTURE_INTERACTION_TYPE = "hand-rail-gesture";
export const XR_HAND_ABOUT_ARC_GESTURE_INTERACTION_TYPE = "hand-about-arc-gesture";

export const XR_HAND_RAY_PARTICIPATION = Object.freeze({
    DORMANT: "dormant",
    RAIL_GESTURE_ONLY: "rail-gesture-only",
    ABOUT_ARC_GESTURE_ONLY: "about-arc-gesture-only",
    GENERAL: "general",
});

const RAY_MAX_DISTANCE_METERS = 8.0;
const INPUT_SAMPLE_GAP_MS = 80;
const ESTABLISHED_HOVER_MS = 40;
const PINCH_QUALIFICATION_MS = 24;
const SCROLL_COMMIT_METERS = 0.030;
const DEFAULT_SCROLL_STEP_METERS = 0.050;
const MIN_SCROLL_STEP_METERS = 0.018;
const TELEKINETIC_SWIPE_COMMIT_METERS = 0.085;
const HOVER_RETENTION_MS = 120;
const HOVER_RETENTION_MAX_ANGLE_RADIANS = THREE.MathUtils.degToRad(1.15);
const PINCH_APPROACH_HOVER_RETENTION_MS = 240;
const PINCH_APPROACH_HOVER_MAX_ANGLE_RADIANS = THREE.MathUtils.degToRad(1.85);
const POINTER_STAGING_DISTANCE_METERS = 0.55;
const POINTER_LINE_MIN_FORWARD_METERS = 0.010;
const STRUCTURAL_RAY_NEAR_CLEARANCE_METERS = 0.0025;
const ABOUT_ARC_PUSH_COMMIT_METERS = 0.032;
const ABOUT_ARC_PUSH_MAX_LATERAL_METERS = 0.055;
const ABOUT_ARC_PUSH_MIN_COMMIT_MS = 45;
const ABOUT_ARC_PUSH_MAX_COMMIT_MS = 460;
const ABOUT_ARC_PUSH_REARM_METERS = 0.014;

function createRecord(handedness) {
    return {
        handedness,
        sourceId: `hand:${handedness}`,
        phase: "idle",
        target: null,
        targetId: null,
        object: null,
        hoverActive: false,
        hoverStartedAtMs: 0,
        lastSampleAtMs: 0,
        pinchArmed: false,
        rawDirection: new THREE.Vector3(0, 0, -1),
        filteredDirection: new THREE.Vector3(0, 0, -1),
        origin: new THREE.Vector3(),
        structuralRoot: new THREE.Vector3(),
        rayNearMeters: 0,
        hitPoint: new THREE.Vector3(),
        pendingStartPoint: new THREE.Vector3(),
        pendingKind: "none",
        pinchQualified: false,
        pendingLocalPoint: new THREE.Vector3(),
        currentLocalPoint: new THREE.Vector3(),
        lastStepLocal: 0,
        scrollAxis: "y",
        scrollRoot: null,
        scrollStepMeters: DEFAULT_SCROLL_STEP_METERS,
        captured: false,
        captureKind: null,
        telekinesisCommitted: false,
        telekinesisTension: 0,
        lastTransitionAtMs: 0,
        aimPhase: "unavailable",
        aimConfidence: 0,
        aimExtensionRatio: 0,
        aimCoherence: 0,
        structuralPhase: "unavailable",
        pinchInfluence: 0,
        hoverAnchorPoint: new THREE.Vector3(),
        hoverLastGoodAtMs: Number.NEGATIVE_INFINITY,
        hoverRetained: false,
        pointerPhase: "extended",
        previousPointerPhase: "extended",
        participation: XR_HAND_RAY_PARTICIPATION.GENERAL,
        transitionVisualStartPoint: new THREE.Vector3(),
        transitionVisualStartQuaternion: new THREE.Quaternion(),
        transitionVisualStartScale: 1,
        aboutArcPushPhase: "idle",
        aboutArcPushStartPosition: new THREE.Vector3(),
        aboutArcPushCommitPosition: new THREE.Vector3(),
        aboutArcPushDelta: new THREE.Vector3(),
        aboutArcPushStartedAtMs: Number.NEGATIVE_INFINITY,
    };
}

function finitePositive(value, fallback) {
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? number : fallback;
}

function sourceContext(record, point) {
    return {
        sourceId: record.sourceId,
        handedness: record.handedness,
        sourceKind: "hand",
        interactionType: XR_HAND_RAY_INTERACTION_TYPE,
        worldPoint: point ?? null,
        semanticId: record.targetId,
    };
}

export class XRHandRayPointerSystem {
    constructor({ scene } = {}) {
        this.scene = scene ?? null;
        this.left = createRecord("left");
        this.right = createRecord("right");
        this.records = [this.left, this.right];
        this.raycaster = new THREE.Raycaster();
        this.raycaster.near = 0;
        this.raycaster.far = RAY_MAX_DISTANCE_METERS;
        this.hitScratch = [];
        this.planeNormal = new THREE.Vector3();
        this.capturePlane = new THREE.Plane();
        this.planePoint = new THREE.Vector3();
        this.localScratch = new THREE.Vector3();
        this.scaleScratch = new THREE.Vector3(1, 1, 1);
        this.reticleBaseNormal = new THREE.Vector3(0, 0, 1);
        this.reticleDirection = new THREE.Vector3();
        this.retentionVector = new THREE.Vector3();
        this.visualEnd = new THREE.Vector3();
        this.visualStart = new THREE.Vector3();
        this.visualTargetPoint = new THREE.Vector3();
        this.visualTargetQuaternion = new THREE.Quaternion();
        this.visualQuaternionScratch = new THREE.Quaternion();
        this.debugVisible = false;
        this.visuals = new Map();
        this.createVisuals();
    }

    createVisuals() {
        if (!this.scene)
            return;
        for (const side of ["left", "right"]) {
            const root = new THREE.Group();
            root.name = `XRHandRayVisual_${side}`;
            root.visible = false;
            root.userData.jamosXRHandRayPresentation = true;
            root.userData.ignoreXRRaycast = true;
            root.userData.jamosXRInputActive = false;

            const positions = new Float32Array(6);
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
            const material = new THREE.LineBasicMaterial({
                color: 0x43e6ff,
                transparent: true,
                opacity: 0.72,
                depthTest: true,
                depthWrite: false,
                toneMapped: false,
            });
            const line = new THREE.Line(geometry, material);
            line.frustumCulled = false;
            line.renderOrder = 24000;
            line.raycast = () => {};

            const reticleMaterial = new THREE.MeshBasicMaterial({
                color: 0x8cf5ff,
                transparent: true,
                opacity: 0.88,
                depthTest: true,
                depthWrite: false,
                toneMapped: false,
                side: THREE.DoubleSide,
            });
            const reticle = new THREE.Mesh(new THREE.RingGeometry(0.006, 0.010, 20), reticleMaterial);
            reticle.frustumCulled = false;
            reticle.renderOrder = 24001;
            reticle.raycast = () => {};

            const debugPositions = new Float32Array(6);
            const debugGeometry = new THREE.BufferGeometry();
            debugGeometry.setAttribute("position", new THREE.BufferAttribute(debugPositions, 3));
            const debugMaterial = new THREE.LineBasicMaterial({
                color: 0xffa13d,
                transparent: true,
                opacity: 0.75,
                depthTest: false,
                depthWrite: false,
                toneMapped: false,
            });
            const debugLine = new THREE.Line(debugGeometry, debugMaterial);
            debugLine.frustumCulled = false;
            debugLine.renderOrder = 24002;
            debugLine.visible = false;
            debugLine.raycast = () => {};

            root.add(line, reticle, debugLine);
            this.scene.add(root);
            this.visuals.set(side, { root, line, reticle, debugLine, positions, debugPositions });
        }
    }

    setDebugVisible(visible) {
        this.debugVisible = visible === true;
        for (const visual of this.visuals.values())
            visual.debugLine.visible = this.debugVisible && visual.root.visible;
    }

    getRecord(handedness) {
        return handedness === "left" ? this.left : handedness === "right" ? this.right : null;
    }

    isCaptured(handedness) {
        return this.getRecord(handedness)?.captured === true;
    }

    isAboutArcGestureEngaged(handedness) {
        const record = this.getRecord(handedness);
        return record?.participation === XR_HAND_RAY_PARTICIPATION.ABOUT_ARC_GESTURE_ONLY
            && !!record?.target;
    }

    getDiagnostics() {
        return this.records.map((record) => ({
            handedness: record.handedness,
            phase: record.phase,
            targetId: record.targetId,
            captured: record.captured,
            captureKind: record.captureKind,
            telekinesisCommitted: record.telekinesisCommitted,
            telekinesisTension: record.telekinesisTension,
            hoverActive: record.hoverActive,
            scrollAxis: record.scrollAxis,
            aimPhase: record.aimPhase,
            aimConfidence: record.aimConfidence,
            aimExtensionRatio: record.aimExtensionRatio,
            aimCoherence: record.aimCoherence,
            structuralPhase: record.structuralPhase,
            pinchInfluence: record.pinchInfluence,
            hoverRetained: record.hoverRetained,
            pointerPhase: record.pointerPhase,
            participation: record.participation,
            aboutArcPushPhase: record.aboutArcPushPhase,
            projectLayer: record.target?.handRayProject?.layer ?? null,
        }));
    }

    update(handState, aimState, pointerState, confirmState, scopeRoots, registry, arbiter, queue, dt = 1 / 72, nowMs = performance.now(), blocked = false, participation = XR_HAND_RAY_PARTICIPATION.GENERAL, aboutArcGesturePhase = "dormant") {
        const record = this.getRecord(handState?.handedness);
        if (!record)
            return null;

        const pointerPhase = pointerState?.phase ?? "extended";
        const railGestureOnly = participation === XR_HAND_RAY_PARTICIPATION.RAIL_GESTURE_ONLY;
        const aboutArcGestureOnly = participation === XR_HAND_RAY_PARTICIPATION.ABOUT_ARC_GESTURE_ONLY;
        const dormant = participation === XR_HAND_RAY_PARTICIPATION.DORMANT;
        record.participation = participation;
        record.previousPointerPhase = record.pointerPhase;
        record.pointerPhase = pointerPhase;

        const sampleGap = record.lastSampleAtMs > 0 ? nowMs - record.lastSampleAtMs : 0;
        record.lastSampleAtMs = nowMs;
        switch (true) {
            case sampleGap > INPUT_SAMPLE_GAP_MS:
            case handState?.capabilities?.pinchValid !== true:
                this.cancelRecord(record, arbiter, queue, nowMs, "hand-ray-input-discontinuity");
                this.hideVisual(record.handedness);
                return null;
            case handState.pinch !== true:
                record.pinchArmed = true;
                break;
            default: break;
        }

        if (!handState?.hasPriority) {
            this.cancelRecord(record, arbiter, queue, nowMs, "hand-ray-unavailable");
            this.hideVisual(record.handedness);
            return null;
        }

        // PASS69.486.1: pointer lifecycle controls the user-facing/general distance
        // lane, not the Rail gesture vocabulary. A retracted hand can temporarily
        // participate in a tightly fenced Rail-only acquisition lane while the
        // visible beam/general hover remain dormant.
        if (dormant || (pointerPhase === "retracted" && !railGestureOnly && !aboutArcGestureOnly)) {
            if (record.captured)
                this.cancelCapture(record, arbiter, nowMs, "pointer-dormant-capture-safety");
            this.cancelPendingAndHover(record, arbiter, queue, nowMs, "pointer-dormant");
            this.clearAimDiagnostics(record);
            this.updatePointerVisual(record, pointerState, false, false);
            return null;
        }

        const aimAvailable = this.applyResolvedAim(record, aimState);
        if (!aimAvailable) {
            this.cancelPendingAndHover(record, arbiter, queue, nowMs, "index-aim-unavailable");
            if (pointerPhase === "retracting" || pointerPhase === "extending")
                this.updatePointerVisual(record, pointerState, false, false);
            else
                this.hideVisual(record.handedness);
            return null;
        }

        // PASS69.485: mathematical ray begins at the stable index-base root,
        // while interaction starts just beyond the phase-dependent visible emitter.
        this.raycaster.ray.origin.copy(record.structuralRoot);
        this.raycaster.ray.direction.copy(record.filteredDirection);
        this.raycaster.near = record.rayNearMeters;

        if (record.captured) {
            const registeredTarget = registry?.getTargetById?.(record.targetId) ?? null;
            let captureValid = registeredTarget === record.target;
            if (captureValid && record.captureKind === "telekinesis") {
                const profile = record.target?.handRayTelekinesis ?? null;
                try {
                    captureValid = profile
                        && profile.ownsPinch?.(handState, record.target) !== false
                        && profile.isCaptureValid?.(handState, record.target) !== false;
                }
                catch {
                    captureValid = false;
                }
            }
            else if (captureValid && typeof record.target?.handRayScroll?.isCaptureValid === "function") {
                try {
                    captureValid = record.target.handRayScroll.isCaptureValid({
                        sourceId: record.sourceId,
                        handedness: record.handedness,
                        sourceKind: "hand",
                        interactionType: XR_HAND_RAY_INTERACTION_TYPE,
                    }) !== false;
                }
                catch {
                    captureValid = false;
                }
            }
            if (!captureValid) {
                this.cancelRecord(record, arbiter, queue, nowMs, "captured-target-invalidated");
                this.hideVisual(record.handedness);
                return null;
            }
            if (record.captureKind === "telekinesis")
                this.updateCapturedTelekinesis(record, handState, arbiter, queue, nowMs);
            else
                this.updateCapturedScroll(record, handState, arbiter, queue, nowMs);
            const restrictedGestureOnly = railGestureOnly || aboutArcGestureOnly;
            this.updatePointerVisual(record, pointerState, restrictedGestureOnly ? false : true, restrictedGestureOnly ? false : true);
            return record.target;
        }

        if (pointerPhase === "retracting") {
            this.cancelPendingAndHover(record, arbiter, queue, nowMs, "pointer-retracting");
            this.updatePointerVisual(record, pointerState, false, true);
            return null;
        }

        if (blocked) {
            this.cancelPendingAndHover(record, arbiter, queue, nowMs, "near-interaction-wins");
            if (pointerPhase === "extending")
                this.updatePointerVisual(record, pointerState, false, true);
            else if (railGestureOnly || aboutArcGestureOnly)
                this.updatePointerVisual(record, pointerState, false, false);
            else
                this.hideVisual(record.handedness);
            return null;
        }

        if (railGestureOnly)
            return this.updateRailGestureOnly(record, handState, pointerState, scopeRoots, registry, arbiter, queue, nowMs);
        if (aboutArcGestureOnly)
            return this.updateAboutArcGestureOnly(record, handState, pointerState, scopeRoots, registry, arbiter, queue, nowMs, aboutArcGesturePhase);

        // Pending selection is a transaction with the original target. A fresh
        // raycast cannot transfer it to a neighboring key while pinch is held.
        switch (record.phase) {
            case "pending":
            case "selected":
                switch (registry?.getTargetById?.(record.targetId) === record.target && this.targetEligible(record.target, handState)) {
                    case false:
                        this.cancelRecord(record, arbiter, queue, nowMs, "owned-selection-invalidated");
                        return null;
                    default:
                        record.phase === "pending"
                            ? this.updatePending(record, handState, arbiter, queue, nowMs)
                            : handState.pinchJustReleased && this.finishSelectionHold(record, nowMs);
                        this.updatePointerVisual(record, pointerState, true, true);
                        return record.target;
                }
            default: break;
        }

        // A precision thumb+middle confirmation uses the already-established hover
        // before any fresh query, mirroring controller aim + trigger semantics.
        let confirmConsumed = false;
        if (confirmState?.justConfirmed === true && this.canConfirmRetainedTarget(record, handState, registry))
            confirmConsumed = this.confirmActivation(record, queue, nowMs, "thumb-middle-confirm-retained-hover");

        // Existing index-thumb pinch gets the same controller-like intent
        // protection: if a legitimate hover was already established immediately
        // before the pinch edge, begin that semantic transaction from the known
        // target instead of forcing the articulating fingertip to reacquire it.
        if (handState.pinchJustStarted && this.canStartPinchFromEstablishedHover(record, handState, registry, nowMs)) {
            const phaseBeforePinch = record.phase;
            this.beginPinch(record, handState, arbiter, queue, nowMs);
            if (record.captured || record.phase !== phaseBeforePinch) {
                this.updatePointerVisual(record, pointerState, true, true);
                return record.target;
            }
        }

        const targetQueryActive = pointerPhase === "extended"
            || (pointerPhase === "extending" && Number(pointerState?.easedProgress) >= 0.55);
        if (!targetQueryActive) {
            this.cancelPendingAndHover(record, arbiter, queue, nowMs, "pointer-extending-preacquire");
            this.updatePointerVisual(record, pointerState, false, true);
            return null;
        }

        // Only a coherent pointing phase may acquire a NEW target. Established
        // pending/captured work can survive degraded articulation as in PASS69.482.
        if (aimState?.phase !== "pointing") {
            if (record.phase === "pending" || record.phase === "selected") {
                const registeredTarget = registry?.getTargetById?.(record.targetId) ?? null;
                if (registeredTarget !== record.target || !this.targetEligible(record.target, handState)) {
                    this.cancelPendingAndHover(record, arbiter, queue, nowMs, "degraded-owned-target-invalidated");
                    this.hideVisual(record.handedness);
                    return null;
                }
            }
            if (record.phase === "pending") {
                this.updatePending(record, handState, arbiter, queue, nowMs);
                this.updatePointerVisual(record, pointerState, !!record.target, true);
                return record.target;
            }
            if (record.phase === "selected") {
                if (handState.pinchJustReleased)
                    this.finishSelectionHold(record, nowMs);
                this.updatePointerVisual(record, pointerState, !!record.target, true);
                return record.target;
            }
            if (this.retainHoverIfEligible(record, handState, registry, nowMs)) {
                if (!confirmConsumed && confirmState?.justConfirmed === true)
                    confirmConsumed = this.confirmActivation(record, queue, nowMs, "thumb-middle-confirm-degraded-retained-hover");
                this.updatePointerVisual(record, pointerState, true, true);
                return record.target;
            }
            this.cancelPendingAndHover(record, arbiter, queue, nowMs, "index-aim-not-pointing");
            this.updatePointerVisual(record, pointerState, false, true);
            return null;
        }

        registry?.raycastRegisteredTargets?.(
            this.raycaster,
            scopeRoots ?? [],
            this.hitScratch,
            "hand",
            XR_HAND_RAY_INTERACTION_TYPE,
        );
        const hit = this.hitScratch[0] ?? null;
        const target = hit?.target ?? null;

        if (!target || !this.targetEligible(target, handState)) {
            if (this.retainHoverIfEligible(record, handState, registry, nowMs)) {
                if (!confirmConsumed && confirmState?.justConfirmed === true)
                    confirmConsumed = this.confirmActivation(record, queue, nowMs, "thumb-middle-confirm-retained-hover");
                this.updatePointerVisual(record, pointerState, true, true);
                return record.target;
            }
            this.cancelPendingAndHover(record, arbiter, queue, nowMs, "no-hand-ray-target");
            this.updatePointerVisual(record, pointerState, false, true);
            return null;
        }

        record.hitPoint.copy(hit.point);
        record.hoverAnchorPoint.copy(hit.point);
        record.hoverLastGoodAtMs = nowMs;
        record.hoverRetained = false;
        if (record.targetId !== target.id) {
            this.cancelPending(record, arbiter, nowMs, "hand-ray-target-changed");
            this.endHover(record, queue, nowMs, "hand-ray-target-changed");
            this.beginHover(record, target, hit.object, queue, nowMs);
        }
        else {
            record.object = hit.object;
        }

        this.updatePointerVisual(record, pointerState, true, true);

        if (!confirmConsumed && confirmState?.justConfirmed === true)
            this.confirmActivation(record, queue, nowMs, "thumb-middle-confirm");
        if (handState.pinchJustStarted && nowMs - record.hoverStartedAtMs >= ESTABLISHED_HOVER_MS)
            this.beginPinch(record, handState, arbiter, queue, nowMs);
        else if (record.phase === "pending")
            this.updatePending(record, handState, arbiter, queue, nowMs);
        else if (handState.pinchJustReleased)
            this.finishSelectionHold(record, nowMs);

        return target;
    }

    updateRailGestureOnly(record, handState, pointerState, scopeRoots, registry, arbiter, queue, nowMs) {
        // Never leak general hover/pending state into the gesture-only lane.
        if (!record.captured)
            this.cancelPendingAndHover(record, arbiter, queue, nowMs, "rail-gesture-only-enter");

        registry?.raycastRegisteredTargets?.(
            this.raycaster,
            scopeRoots ?? [],
            this.hitScratch,
            "hand",
            XR_HAND_RAIL_GESTURE_INTERACTION_TYPE,
        );
        const hit = this.hitScratch[0] ?? null;
        const target = hit?.target ?? null;
        const telekinesis = target?.handRayTelekinesis ?? null;
        if (!target || !telekinesis || !this.targetEligible(target, handState)) {
            record.target = null;
            record.targetId = null;
            record.object = null;
            record.phase = "idle";
            record.hoverActive = false;
            this.updatePointerVisual(record, pointerState, false, false);
            return null;
        }

        record.target = target;
        record.targetId = target.id;
        record.object = hit.object;
        record.hitPoint.copy(hit.point);
        record.hoverActive = false;
        record.phase = "idle";

        // In this restricted lane the pinch may already be held by the time the
        // focused card is acquired, so capture from the current physical pinch
        // rather than requiring a one-frame pinchJustStarted edge.
        if (handState?.pinch === true || handState?.pinchJustStarted === true)
            this.beginPinch(record, handState, arbiter, queue, nowMs);

        if (!record.captured) {
            record.target = null;
            record.targetId = null;
            record.object = null;
            record.phase = "idle";
        }
        this.updatePointerVisual(record, pointerState, false, false);
        return record.captured ? target : null;
    }


    updateAboutArcGestureOnly(record, handState, pointerState, scopeRoots, registry, arbiter, queue, nowMs, gesturePhase) {
        const interactionType = XR_HAND_ABOUT_ARC_GESTURE_INTERACTION_TYPE;
        const establishedTarget = registry?.getTargetById?.(record.targetId) === record.target
            && this.targetEligible(record.target, handState, interactionType);
        const pinchOwnsEstablishedTarget = establishedTarget
            && (handState?.pinch === true || handState?.pinchJustStarted === true || record.phase === "selected");
        const openPalmIntent = gesturePhase === "open-palm";

        // The raised-palm gesture may wake canonical aim while the user-facing
        // pointer remains retracted. Closing the palm ends hover unless an already
        // established Arc target is in the middle of its pinch selection.
        if (!openPalmIntent && !pinchOwnsEstablishedTarget) {
            this.cancelPendingAndHover(record, arbiter, queue, nowMs, "about-arc-open-palm-ended");
            this.resetAboutArcPush(record);
            this.updatePointerVisual(record, pointerState, false, false);
            return null;
        }

        if (record.phase === "selected" && establishedTarget) {
            if (handState?.pinchJustReleased === true)
                this.finishSelectionHold(record, nowMs);
            this.updatePointerVisual(record, pointerState, false, false);
            return record.target;
        }

        if (record.aimPhase !== "pointing") {
            if (!pinchOwnsEstablishedTarget) {
                this.cancelPendingAndHover(record, arbiter, queue, nowMs, "about-arc-aim-not-pointing");
                this.resetAboutArcPush(record);
            }
            this.updatePointerVisual(record, pointerState, false, false);
            return pinchOwnsEstablishedTarget ? record.target : null;
        }

        registry?.raycastRegisteredTargets?.(
            this.raycaster,
            scopeRoots ?? [],
            this.hitScratch,
            "hand",
            interactionType,
        );
        const hit = this.hitScratch[0] ?? null;
        const target = hit?.target ?? null;
        if (!target || !this.targetEligible(target, handState, interactionType)) {
            this.cancelPendingAndHover(record, arbiter, queue, nowMs, "no-about-arc-gesture-target");
            this.resetAboutArcPush(record);
            this.updatePointerVisual(record, pointerState, false, false);
            return null;
        }

        record.hitPoint.copy(hit.point);
        record.hoverAnchorPoint.copy(hit.point);
        record.hoverLastGoodAtMs = nowMs;
        record.hoverRetained = false;
        if (record.targetId !== target.id) {
            this.cancelPending(record, arbiter, nowMs, "about-arc-gesture-target-changed");
            this.endHover(record, queue, nowMs, "about-arc-gesture-target-changed");
            this.beginHover(record, target, hit.object, queue, nowMs);
            this.armAboutArcPush(record, handState, nowMs);
        }
        else {
            record.object = hit.object;
        }

        if (handState?.pinchJustStarted === true)
            this.beginPinch(record, handState, arbiter, queue, nowMs);
        else if (openPalmIntent)
            this.updateAboutArcPush(record, handState, queue, nowMs);
        else if (handState?.pinchJustReleased === true)
            this.finishSelectionHold(record, nowMs);

        this.updatePointerVisual(record, pointerState, false, false);
        return target;
    }

    armAboutArcPush(record, handState, nowMs) {
        const wrist = handState?.wristPosition;
        if (!wrist?.isVector3) {
            this.resetAboutArcPush(record);
            return;
        }
        record.aboutArcPushPhase = "tracking";
        record.aboutArcPushStartPosition.copy(wrist);
        record.aboutArcPushCommitPosition.copy(wrist);
        record.aboutArcPushStartedAtMs = Number(nowMs) || 0;
    }

    updateAboutArcPush(record, handState, queue, nowMs) {
        const wrist = handState?.wristPosition;
        if (!wrist?.isVector3 || !record?.target) {
            this.resetAboutArcPush(record);
            return;
        }
        if (record.aboutArcPushPhase === "idle") {
            this.armAboutArcPush(record, handState, nowMs);
            return;
        }

        if (record.aboutArcPushPhase === "release-required") {
            record.aboutArcPushDelta.copy(wrist).sub(record.aboutArcPushCommitPosition);
            const retreatMeters = -record.aboutArcPushDelta.dot(record.filteredDirection);
            if (retreatMeters >= ABOUT_ARC_PUSH_REARM_METERS)
                this.armAboutArcPush(record, handState, nowMs);
            return;
        }

        record.aboutArcPushDelta.copy(wrist).sub(record.aboutArcPushStartPosition);
        const forwardMeters = record.aboutArcPushDelta.dot(record.filteredDirection);
        const lateralSq = Math.max(0, record.aboutArcPushDelta.lengthSq() - forwardMeters * forwardMeters);
        const lateralMeters = Math.sqrt(lateralSq);
        const elapsedMs = Math.max(0, Number(nowMs) - record.aboutArcPushStartedAtMs);
        const committed = elapsedMs >= ABOUT_ARC_PUSH_MIN_COMMIT_MS
            && elapsedMs <= ABOUT_ARC_PUSH_MAX_COMMIT_MS
            && forwardMeters >= ABOUT_ARC_PUSH_COMMIT_METERS
            && lateralMeters <= ABOUT_ARC_PUSH_MAX_LATERAL_METERS;
        if (!committed) {
            if (elapsedMs > ABOUT_ARC_PUSH_MAX_COMMIT_MS
                || forwardMeters < -0.010
                || lateralMeters > ABOUT_ARC_PUSH_MAX_LATERAL_METERS)
                this.armAboutArcPush(record, handState, nowMs);
            return;
        }
        this.pushEvent(queue, "activate", record, nowMs, "about-arc-open-palm-push");
        record.aboutArcPushPhase = "release-required";
        record.aboutArcPushCommitPosition.copy(wrist);
        record.lastTransitionAtMs = nowMs;
    }

    resetAboutArcPush(record) {
        if (!record)
            return;
        record.aboutArcPushPhase = "idle";
        record.aboutArcPushStartPosition.set(0, 0, 0);
        record.aboutArcPushCommitPosition.set(0, 0, 0);
        record.aboutArcPushDelta.set(0, 0, 0);
        record.aboutArcPushStartedAtMs = Number.NEGATIVE_INFINITY;
    }

    applyResolvedAim(record, aimState) {
        if (!aimState || aimState.handedness !== record.handedness || aimState.phase === "unavailable")
            return false;
        if (!aimState.origin?.isVector3 || !aimState.rawDirection?.isVector3 || !aimState.resolvedDirection?.isVector3)
            return false;
        if (aimState.rawDirection.lengthSq() < 1e-10 || aimState.resolvedDirection.lengthSq() < 1e-10)
            return false;
        record.origin.copy(aimState.origin);
        if (aimState.structuralRoot?.isVector3)
            record.structuralRoot.copy(aimState.structuralRoot);
        else
            record.structuralRoot.copy(aimState.origin);
        record.rayNearMeters = Math.max(
            0,
            record.structuralRoot.distanceTo(record.origin) + STRUCTURAL_RAY_NEAR_CLEARANCE_METERS,
        );
        record.rawDirection.copy(aimState.rawDirection);
        record.filteredDirection.copy(aimState.resolvedDirection);
        record.aimPhase = aimState.phase;
        record.aimConfidence = Number(aimState.confidence) || 0;
        record.aimExtensionRatio = Number(aimState.extensionRatio) || 0;
        record.aimCoherence = Number(aimState.segmentCoherence) || 0;
        record.structuralPhase = aimState.structuralPhase ?? "unavailable";
        record.pinchInfluence = THREE.MathUtils.clamp(Number(aimState.pinchInfluence) || 0, 0, 1);
        return true;
    }

    clearAimDiagnostics(record) {
        record.aimPhase = "unavailable";
        record.aimConfidence = 0;
        record.aimExtensionRatio = 0;
        record.aimCoherence = 0;
        record.structuralPhase = "unavailable";
        record.pinchInfluence = 0;
    }

    retentionDurationMs(record) {
        return record.pinchInfluence > 0.08
            ? PINCH_APPROACH_HOVER_RETENTION_MS
            : HOVER_RETENTION_MS;
    }

    retentionMaxAngleRadians(record) {
        return record.pinchInfluence > 0.08
            ? PINCH_APPROACH_HOVER_MAX_ANGLE_RADIANS
            : HOVER_RETENTION_MAX_ANGLE_RADIANS;
    }

    canStartPinchFromEstablishedHover(record, handState, registry, nowMs) {
        if (!record.hoverActive || !record.target)
            return false;
        if (nowMs - record.hoverStartedAtMs < ESTABLISHED_HOVER_MS)
            return false;
        if (nowMs - record.hoverLastGoodAtMs > this.retentionDurationMs(record))
            return false;
        if (registry?.getTargetById?.(record.targetId) !== record.target)
            return false;
        return this.targetEligible(record.target, handState);
    }

    canConfirmRetainedTarget(record, handState, registry) {
        if (!record.hoverActive || !record.target || typeof record.target.activate !== "function")
            return false;
        if (registry?.getTargetById?.(record.targetId) !== record.target)
            return false;
        return this.targetEligible(record.target, handState);
    }

    confirmActivation(record, queue, nowMs, reason) {
        if (!record.hoverActive || !record.target || typeof record.target.activate !== "function")
            return false;
        if (nowMs - record.hoverStartedAtMs < ESTABLISHED_HOVER_MS)
            return false;
        this.pushEvent(queue, "activate", record, nowMs, reason);
        record.lastTransitionAtMs = nowMs;
        return true;
    }

    retainHoverIfEligible(record, handState, registry, nowMs) {
        if (!record.hoverActive || !record.target)
            return false;
        if (nowMs - record.hoverLastGoodAtMs > this.retentionDurationMs(record))
            return false;
        if (registry?.getTargetById?.(record.targetId) !== record.target || !this.targetEligible(record.target, handState))
            return false;
        this.retentionVector.copy(record.hoverAnchorPoint).sub(record.origin);
        const anchorDistance = this.retentionVector.length();
        if (anchorDistance < 0.05)
            return false;
        const along = this.retentionVector.dot(record.filteredDirection);
        if (along <= 0)
            return false;
        this.retentionVector.multiplyScalar(1 / anchorDistance);
        const angle = Math.acos(THREE.MathUtils.clamp(this.retentionVector.dot(record.filteredDirection), -1, 1));
        if (angle > this.retentionMaxAngleRadians(record))
            return false;
        record.hitPoint.copy(record.origin).addScaledVector(record.filteredDirection, along);
        record.hoverRetained = true;
        return true;
    }

    targetEligible(target, handState, interactionType = XR_HAND_RAY_INTERACTION_TYPE) {
        const object = target?.object;
        if (!target || !object)
            return false;
        if (object.userData?.jamosXRInputActive === false || object.userData?.ignoreXRRaycast === true || object.visible === false)
            return false;
        const context = {
            modality: "hand",
            sourceId: `hand:${handState?.handedness ?? "none"}`,
            sourceKind: "hand",
            interactionType,
            handedness: handState?.handedness ?? "none",
        };
        try {
            if (typeof target.handRayProject?.isEnabled === "function"
                && target.handRayProject.isEnabled(context) === false)
                return false;
            if (target.handRayProject?.blockOnly === true)
                return false;
            if (typeof target.isEnabled === "function" && target.isEnabled(context) === false)
                return false;
        }
        catch {
            return false;
        }
        return true;
    }

    beginHover(record, target, object, queue, nowMs) {
        record.target = target;
        record.targetId = target.id;
        record.object = object;
        record.phase = "hover";
        record.hoverActive = true;
        record.hoverStartedAtMs = nowMs;
        record.lastTransitionAtMs = nowMs;
        this.pushEvent(queue, "hover-start", record, nowMs);
    }

    endHover(record, queue, nowMs, reason) {
        if (record.hoverActive && record.target)
            this.pushEvent(queue, "hover-end", record, nowMs, reason);
        record.hoverActive = false;
        record.hoverRetained = false;
        if (!record.captured && record.phase !== "pending" && record.phase !== "selected")
            record.phase = "idle";
    }

    beginPinch(record, handState, arbiter, queue, nowMs) {
        switch (record.pinchArmed) {
            case false: return;
            default: record.pinchArmed = false;
        }
        const target = record.target;
        if (!target)
            return;
        const telekinesis = target.handRayTelekinesis ?? null;
        if (telekinesis) {
            let ownsPinch = false;
            try { ownsPinch = telekinesis.ownsPinch?.(handState, target) === true; } catch { ownsPinch = false; }
            if (ownsPinch) {
                let enabled = false;
                try { enabled = telekinesis.isEnabled?.(handState, target, sourceContext(record, record.hitPoint)) === true; } catch { enabled = false; }
                if (enabled)
                    this.beginTelekinesis(record, handState, arbiter, nowMs);
                return;
            }
        }
        const scroll = target.handRayScroll ?? null;
        if (scroll?.step || scroll?.move) {
            let enabled = true;
            try {
                if (typeof scroll.isEnabled === "function")
                    enabled = scroll.isEnabled(sourceContext(record, record.hitPoint)) !== false;
            }
            catch {
                enabled = false;
            }
            if (!enabled)
                return;
            record.phase = "pending";
            record.pendingKind = "scroll";
            record.pinchQualified = false;
            record.pendingStartPoint.copy(record.hitPoint);
            record.scrollAxis = scroll.axis === "x" ? "x" : "y";
            record.scrollRoot = scroll.root?.isObject3D ? scroll.root : (target.root?.isObject3D ? target.root : target.object);
            record.scrollStepMeters = Math.max(MIN_SCROLL_STEP_METERS, finitePositive(scroll.stepMeters, DEFAULT_SCROLL_STEP_METERS));
            this.worldToScrollLocal(record, record.hitPoint, record.pendingLocalPoint);
            record.currentLocalPoint.copy(record.pendingLocalPoint);
            record.lastStepLocal = this.axisValue(record.pendingLocalPoint, record.scrollAxis);
            record.lastTransitionAtMs = nowMs;
            return;
        }
        if (typeof target.activate === "function") {
            record.phase = "pending";
            record.pendingKind = "selection";
            record.pinchQualified = false;
            record.lastTransitionAtMs = nowMs;
        }
        void handState;
        void arbiter;
    }

    beginTelekinesis(record, handState, arbiter, nowMs) {
        const profile = record.target?.handRayTelekinesis ?? null;
        if (!profile)
            return false;
        const intent = {
            action: "drag-start",
            sourceKind: "hand",
            handedness: record.handedness,
            sourceId: record.sourceId,
            targetId: record.targetId,
            interactionType: "immersive-rail-telekinesis",
            timestamp: nowMs,
        };
        const decision = arbiter?.submit?.(intent) ?? { allowed: true };
        if (!decision.allowed)
            return false;
        record.captured = true;
        record.captureKind = "telekinesis";
        record.phase = "telekinetic-pending";
        record.pinchQualified = false;
        record.telekinesisCommitted = false;
        record.telekinesisTension = 0;
        record.pendingStartPoint.copy(record.hitPoint);
        record.scrollRoot = (() => {
            try { return profile.getSpaceRoot?.() ?? null; } catch { return null; }
        })();
        if (!record.scrollRoot?.isObject3D)
            record.scrollRoot = record.target?.root?.isObject3D ? record.target.root : record.object;
        this.worldToScrollLocal(record, record.hitPoint, record.pendingLocalPoint);
        record.currentLocalPoint.copy(record.pendingLocalPoint);
        record.lastTransitionAtMs = nowMs;
        try { profile.onCaptureStart?.(handState, sourceContext(record, record.hitPoint)); } catch { }
        try { profile.onPreview?.(0, 0, sourceContext(record, record.hitPoint)); } catch { }
        return true;
    }

    updateCapturedTelekinesis(record, handState, arbiter, queue, nowMs) {
        const profile = record.target?.handRayTelekinesis ?? null;
        if (!profile) {
            this.cancelCapture(record, arbiter, nowMs, "telekinesis-profile-missing");
            return;
        }
        if (!handState?.pinch || handState.pinchJustReleased) {
            if (record.pinchQualified && !record.telekinesisCommitted && typeof record.target?.activate === "function")
                this.pushEvent(queue, "activate", record, nowMs, "telekinetic-press-release");
            this.endCapture(record, arbiter, nowMs, record.telekinesisCommitted ? "telekinetic-swipe-release" : "telekinetic-press-release");
            return;
        }
        record.pinchQualified = record.pinchQualified || nowMs - record.lastTransitionAtMs >= PINCH_QUALIFICATION_MS;
        switch (record.pinchQualified) {
            case false: return;
            default: break;
        }
        if (!this.intersectCapturedPlane(record))
            return;
        record.hitPoint.copy(this.planePoint);
        this.worldToScrollLocal(record, this.planePoint, record.currentLocalPoint);
        const deltaX = record.currentLocalPoint.x - record.pendingLocalPoint.x;
        const absDelta = Math.abs(deltaX);
        record.telekinesisTension = THREE.MathUtils.clamp(absDelta / TELEKINETIC_SWIPE_COMMIT_METERS, 0, 1);
        try { profile.onPreview?.(deltaX, record.telekinesisTension); } catch { }
        if (!record.telekinesisCommitted && absDelta >= TELEKINETIC_SWIPE_COMMIT_METERS) {
            const direction = deltaX < 0 ? "next" : "previous";
            let accepted = false;
            try { accepted = profile.onSwipe?.(direction) !== false; } catch { accepted = false; }
            if (accepted) {
                record.telekinesisCommitted = true;
                record.phase = "telekinetic-swipe";
                record.lastTransitionAtMs = nowMs;
            }
        }
        arbiter?.submit?.({
            action: "drag-move",
            sourceKind: "hand",
            handedness: record.handedness,
            sourceId: record.sourceId,
            targetId: record.targetId,
            interactionType: "immersive-rail-telekinesis",
            timestamp: nowMs,
        });
    }

    updatePending(record, handState, arbiter, queue, nowMs) {
        if (!record.target || !handState.pinch) {
            if (handState.pinchJustReleased && record.pinchQualified)
                this.commitPendingActivation(record, queue, nowMs);
            else
                record.phase = record.hoverActive ? "hover" : "idle";
            return;
        }
        record.pinchQualified = record.pinchQualified || nowMs - record.lastTransitionAtMs >= PINCH_QUALIFICATION_MS;
        switch (true) {
            case !record.pinchQualified: return;
            case record.pendingKind === "selection":
                this.pushEvent(queue, "activate", record, nowMs, "qualified-distance-pinch");
                record.phase = "selected";
                record.lastTransitionAtMs = nowMs;
                return;
            default: break;
        }
        if (!this.intersectCapturedPlane(record))
            return;
        record.hitPoint.copy(this.planePoint);
        this.worldToScrollLocal(record, this.planePoint, record.currentLocalPoint);
        const start = this.axisValue(record.pendingLocalPoint, record.scrollAxis);
        const current = this.axisValue(record.currentLocalPoint, record.scrollAxis);
        const scroll = record.target?.handRayScroll ?? null;
        let enabled = true;
        try {
            if (typeof scroll?.isEnabled === "function")
                enabled = scroll.isEnabled(sourceContext(record, this.planePoint)) !== false;
        }
        catch {
            enabled = false;
        }
        if (!enabled) {
            record.phase = record.hoverActive ? "hover" : "idle";
            return;
        }
        const commitDelta = scroll?.move
            ? Math.abs(current - start) * this.scrollAxisWorldScale(record)
            : Math.abs(current - start);
        if (commitDelta < SCROLL_COMMIT_METERS)
            return;

        const intent = {
            action: "drag-start",
            sourceKind: "hand",
            handedness: record.handedness,
            sourceId: record.sourceId,
            targetId: record.targetId,
            interactionType: XR_HAND_RAY_INTERACTION_TYPE,
            timestamp: nowMs,
        };
        const decision = arbiter?.submit?.(intent) ?? { allowed: true };
        if (!decision.allowed)
            return;
        record.captured = true;
        record.captureKind = "scroll";
        record.phase = "scroll";
        record.lastTransitionAtMs = nowMs;
        record.lastStepLocal = start;
        try { scroll?.begin?.({ ...sourceContext(record, this.planePoint), timestamp: nowMs }); } catch { }
        if (scroll?.move)
            this.moveCapturedScroll(record, current, nowMs);
        else
            this.stepCapturedScroll(record, current, nowMs);
    }

    commitPendingActivation(record, queue, nowMs) {
        if (record.phase !== "pending")
            return;
        if (typeof record.target?.activate === "function")
            this.pushEvent(queue, "activate", record, nowMs);
        record.phase = "hover";
        record.lastTransitionAtMs = nowMs;
    }

    updateCapturedScroll(record, handState, arbiter, queue, nowMs) {
        if (!record.target)
            return;
        if (!handState.pinch || handState.pinchJustReleased) {
            this.endCapture(record, arbiter, nowMs, "pinch-release");
            return;
        }
        if (!this.intersectCapturedPlane(record))
            return;
        record.hitPoint.copy(this.planePoint);
        this.worldToScrollLocal(record, this.planePoint, record.currentLocalPoint);
        const current = this.axisValue(record.currentLocalPoint, record.scrollAxis);
        if (record.target?.handRayScroll?.move)
            this.moveCapturedScroll(record, current, nowMs);
        else
            this.stepCapturedScroll(record, current, nowMs);
        arbiter?.submit?.({
            action: "drag-move",
            sourceKind: "hand",
            handedness: record.handedness,
            sourceId: record.sourceId,
            targetId: record.targetId,
            interactionType: XR_HAND_RAY_INTERACTION_TYPE,
            timestamp: nowMs,
        });
        void queue;
    }


    moveCapturedScroll(record, currentAxisValue, nowMs) {
        const start = this.axisValue(record.pendingLocalPoint, record.scrollAxis);
        const scale = this.scrollAxisWorldScale(record);
        const deltaMeters = (currentAxisValue - record.lastStepLocal) * scale;
        const totalDeltaMeters = (currentAxisValue - start) * scale;
        if (Math.abs(deltaMeters) < 1e-5)
            return;
        try {
            record.target?.handRayScroll?.move?.(deltaMeters, totalDeltaMeters, {
                ...sourceContext(record, this.planePoint),
                timestamp: nowMs,
                deltaMeters,
                totalDeltaMeters,
            });
        }
        catch { }
        record.lastStepLocal = currentAxisValue;
    }

    scrollAxisWorldScale(record) {
        const root = record.scrollRoot;
        if (!root?.isObject3D)
            return 1;
        root.updateWorldMatrix?.(true, false);
        root.getWorldScale(this.scaleScratch);
        const scale = record.scrollAxis === "x" ? this.scaleScratch.x : this.scaleScratch.y;
        return Math.max(1e-5, Math.abs(Number(scale) || 1));
    }

    stepCapturedScroll(record, currentAxisValue, nowMs) {
        const delta = currentAxisValue - record.lastStepLocal;
        if (Math.abs(delta) < record.scrollStepMeters)
            return;
        const direction = delta > 0 ? 1 : -1;
        let outcome = false;
        try {
            outcome = record.target?.handRayScroll?.step?.(direction, {
                ...sourceContext(record, this.planePoint),
                timestamp: nowMs,
                direction,
            });
        }
        catch {
            outcome = false;
        }
        // Advance the drag threshold even at a finite boundary so a held hand
        // does not hammer the existing scroll authority every XR frame.
        record.lastStepLocal += direction * record.scrollStepMeters;
        void outcome;
    }

    endCapture(record, arbiter, nowMs, reason) {
        if (!record.captured)
            return;
        if (record.captureKind === "telekinesis") {
            try { record.target?.handRayTelekinesis?.onPreview?.(0, 0, sourceContext(record, record.hitPoint)); } catch { }
            try { record.target?.handRayTelekinesis?.onEnd?.({ ...sourceContext(record, record.hitPoint), timestamp: nowMs, reason, committedSwipe: record.telekinesisCommitted }); } catch { }
        }
        else {
            try {
                record.target?.handRayScroll?.end?.({ ...sourceContext(record, record.hitPoint), timestamp: nowMs, reason });
            }
            catch { }
        }
        arbiter?.submit?.({
            action: "drag-end",
            sourceKind: "hand",
            handedness: record.handedness,
            sourceId: record.sourceId,
            targetId: record.targetId,
            interactionType: record.captureKind === "telekinesis" ? "immersive-rail-telekinesis" : XR_HAND_RAY_INTERACTION_TYPE,
            timestamp: nowMs,
        });
        record.captured = false;
        record.captureKind = null;
        record.telekinesisCommitted = false;
        record.telekinesisTension = 0;
        record.phase = record.hoverActive ? "hover" : "idle";
        record.scrollRoot = null;
        record.lastTransitionAtMs = nowMs;
    }

    cancelPending(record, arbiter, nowMs, reason) {
        if (record.captured)
            this.cancelCapture(record, arbiter, nowMs, reason);
        if (record.phase === "pending")
            record.phase = record.hoverActive ? "hover" : "idle";
    }

    cancelCapture(record, arbiter, nowMs, reason) {
        if (!record.captured)
            return;
        if (record.captureKind === "telekinesis") {
            try { record.target?.handRayTelekinesis?.onPreview?.(0, 0, sourceContext(record, record.hitPoint)); } catch { }
            try { record.target?.handRayTelekinesis?.onCancel?.({ ...sourceContext(record, record.hitPoint), timestamp: nowMs, reason }); } catch { }
        }
        else {
            try {
                record.target?.handRayScroll?.cancel?.({ ...sourceContext(record, record.hitPoint), timestamp: nowMs, reason });
            }
            catch { }
        }
        arbiter?.submit?.({
            action: "cancel",
            sourceKind: "hand",
            handedness: record.handedness,
            sourceId: record.sourceId,
            targetId: record.targetId,
            interactionType: record.captureKind === "telekinesis" ? "immersive-rail-telekinesis" : XR_HAND_RAY_INTERACTION_TYPE,
            timestamp: nowMs,
        });
        record.captured = false;
        record.captureKind = null;
        record.telekinesisCommitted = false;
        record.telekinesisTension = 0;
        record.phase = record.hoverActive ? "hover" : "idle";
        record.scrollRoot = null;
        record.lastTransitionAtMs = nowMs;
    }

    cancelPendingAndHover(record, arbiter, queue, nowMs, reason) {
        this.cancelPending(record, arbiter, nowMs, reason);
        this.endHover(record, queue, nowMs, reason);
        if (!record.captured) {
            record.target = null;
            record.targetId = null;
            record.object = null;
        }
    }

    cancelRecord(record, arbiter, queue, nowMs, reason) {
        record.pinchArmed = false;
        record.pendingKind = "none";
        record.pinchQualified = false;
        this.cancelCapture(record, arbiter, nowMs, reason);
        this.endHover(record, queue, nowMs, reason);
        record.target = null;
        record.targetId = null;
        record.object = null;
        record.phase = "idle";
        record.captureKind = null;
        record.telekinesisCommitted = false;
        record.telekinesisTension = 0;
        this.clearAimDiagnostics(record);
        record.hoverRetained = false;
        record.hoverLastGoodAtMs = Number.NEGATIVE_INFINITY;
        record.lastTransitionAtMs = nowMs;
    }

    finishSelectionHold(record, nowMs) {
        if (record.phase === "selected")
            record.phase = record.hoverActive ? "hover" : "idle";
        record.lastTransitionAtMs = nowMs;
    }

    intersectCapturedPlane(record) {
        const object = record.object ?? record.target?.object ?? null;
        if (!object?.isObject3D)
            return false;
        object.updateWorldMatrix?.(true, false);
        const e = object.matrixWorld.elements;
        this.planeNormal.set(e[8], e[9], e[10]);
        if (this.planeNormal.lengthSq() < 1e-10)
            return false;
        this.planeNormal.normalize();
        this.capturePlane.setFromNormalAndCoplanarPoint(this.planeNormal, record.pendingStartPoint);
        this.raycaster.ray.origin.copy(record.structuralRoot);
        this.raycaster.ray.direction.copy(record.filteredDirection);
        return !!this.raycaster.ray.intersectPlane(this.capturePlane, this.planePoint);
    }

    worldToScrollLocal(record, worldPoint, out) {
        out.copy(worldPoint);
        const root = record.scrollRoot;
        if (root?.isObject3D) {
            root.updateWorldMatrix?.(true, false);
            root.worldToLocal(out);
        }
        return out;
    }

    axisValue(point, axis) {
        return axis === "x" ? point.x : point.y;
    }

    pushEvent(queue, action, record, nowMs, reason = "") {
        if (!record?.target)
            return;
        queue?.push?.({
            action,
            sourceKind: "hand",
            handedness: record.handedness,
            interactionType: record.participation === XR_HAND_RAY_PARTICIPATION.ABOUT_ARC_GESTURE_ONLY
                ? XR_HAND_ABOUT_ARC_GESTURE_INTERACTION_TYPE
                : XR_HAND_RAY_INTERACTION_TYPE,
            targetId: record.targetId,
            target: record.target,
            targetObject: record.object,
            sourceId: record.sourceId,
            timestamp: nowMs,
            worldPosition: record.hitPoint.clone(),
            raw: reason ? { reason } : undefined,
        });
    }

    updatePointerVisual(record, pointerState, hasTarget, aimAvailable) {
        const visual = this.visuals.get(record.handedness);
        if (!visual)
            return;
        const phase = pointerState?.phase ?? "extended";
        const anchorValid = pointerState?.anchorValid === true;

        if (phase === "retracted") {
            visual.line.visible = false;
            visual.debugLine.visible = false;
            if (!anchorValid) {
                visual.root.visible = false;
                return;
            }
            visual.reticle.position.copy(pointerState.anchorPosition);
            visual.reticle.quaternion.copy(pointerState.anchorQuaternion);
            visual.reticle.scale.setScalar(Number(pointerState.anchorScale) || 1);
            visual.reticle.material.opacity = pointerState?.togglePhase === "qualified" ? 1 : 0.60;
            visual.reticle.material.color.setHex(pointerState?.togglePhase === "qualified" ? 0x9dffba : 0x8cf5ff);
            visual.reticle.visible = true;
            visual.root.visible = true;
            return;
        }

        const enteringTransition = record.previousPointerPhase !== phase
            && (phase === "retracting" || phase === "extending");
        if (enteringTransition) {
            if (phase === "retracting") {
                if (visual.root.visible && visual.reticle.visible) {
                    record.transitionVisualStartPoint.copy(visual.reticle.position);
                    record.transitionVisualStartQuaternion.copy(visual.reticle.quaternion);
                    record.transitionVisualStartScale = Number(visual.reticle.scale.x) || 1;
                }
                else if (aimAvailable) {
                    record.transitionVisualStartPoint.copy(record.origin).addScaledVector(record.filteredDirection, POINTER_STAGING_DISTANCE_METERS);
                    this.reticleDirection.copy(record.filteredDirection).negate();
                    record.transitionVisualStartQuaternion.setFromUnitVectors(this.reticleBaseNormal, this.reticleDirection);
                    record.transitionVisualStartScale = 1;
                }
                else if (anchorValid) {
                    record.transitionVisualStartPoint.copy(pointerState.anchorPosition);
                    record.transitionVisualStartQuaternion.copy(pointerState.anchorQuaternion);
                    record.transitionVisualStartScale = Number(pointerState.anchorScale) || 1;
                }
            }
            else if (anchorValid) {
                record.transitionVisualStartPoint.copy(pointerState.anchorPosition);
                record.transitionVisualStartQuaternion.copy(pointerState.anchorQuaternion);
                record.transitionVisualStartScale = Number(pointerState.anchorScale) || 1;
            }
        }

        if (phase === "retracting" || phase === "extending") {
            if (!anchorValid && !aimAvailable) {
                visual.root.visible = false;
                return;
            }
            const progress = THREE.MathUtils.clamp(Number(pointerState?.easedProgress) || 0, 0, 1);
            const transitionT = phase === "retracting" ? progress : progress;
            if (aimAvailable) {
                this.visualTargetPoint.copy(hasTarget ? record.hitPoint : record.origin)
                    .addScaledVector(record.filteredDirection, hasTarget ? 0 : POINTER_STAGING_DISTANCE_METERS);
                if (hasTarget)
                    this.visualTargetPoint.copy(record.hitPoint);
                this.reticleDirection.copy(record.filteredDirection).negate();
                this.visualTargetQuaternion.setFromUnitVectors(this.reticleBaseNormal, this.reticleDirection);
            }
            else if (anchorValid) {
                this.visualTargetPoint.copy(pointerState.anchorPosition);
                this.visualTargetQuaternion.copy(pointerState.anchorQuaternion);
            }

            if (phase === "retracting") {
                this.visualEnd.copy(record.transitionVisualStartPoint).lerp(pointerState.anchorPosition, transitionT);
                this.visualQuaternionScratch.copy(record.transitionVisualStartQuaternion).slerp(pointerState.anchorQuaternion, transitionT);
                visual.reticle.scale.setScalar(THREE.MathUtils.lerp(record.transitionVisualStartScale, Number(pointerState.anchorScale) || 1, transitionT));
            }
            else {
                this.visualEnd.copy(record.transitionVisualStartPoint).lerp(this.visualTargetPoint, transitionT);
                this.visualQuaternionScratch.copy(record.transitionVisualStartQuaternion).slerp(this.visualTargetQuaternion, transitionT);
                visual.reticle.scale.setScalar(THREE.MathUtils.lerp(record.transitionVisualStartScale, 1, transitionT));
            }
            visual.reticle.position.copy(this.visualEnd);
            visual.reticle.quaternion.copy(this.visualQuaternionScratch);
            visual.reticle.material.opacity = 0.88;
            visual.reticle.visible = true;
            visual.root.visible = true;

            if (aimAvailable) {
                this.retentionVector.copy(this.visualEnd).sub(record.origin);
                const forward = this.retentionVector.dot(record.filteredDirection);
                const lineVisible = forward > POINTER_LINE_MIN_FORWARD_METERS;
                this.visualStart.copy(record.origin);
                this.visualTargetPoint.copy(record.origin).addScaledVector(record.filteredDirection, Math.max(0, forward));
                this.writeLine(visual, this.visualStart, this.visualTargetPoint);
                visual.line.visible = lineVisible;
                visual.line.material.opacity = phase === "retracting" ? 0.72 * (1 - progress * 0.45) : 0.72 * Math.min(1, progress * 1.35);
            }
            else {
                visual.line.visible = false;
            }
            this.updateDebugVisual(visual, record, aimAvailable);
            return;
        }

        // Searching is visible but restrained, so enabled does not look broken.
        if (!aimAvailable) {
            visual.root.visible = false;
            return;
        }
        const distance = hasTarget ? record.origin.distanceTo(record.hitPoint) : POINTER_STAGING_DISTANCE_METERS;
        this.visualEnd.copy(record.origin).addScaledVector(record.filteredDirection, distance);
        this.writeLine(visual, record.origin, this.visualEnd);
        {
            visual.reticle.position.copy(hasTarget ? record.hitPoint : this.visualEnd);
            this.reticleDirection.copy(record.filteredDirection).negate();
            visual.reticle.quaternion.setFromUnitVectors(this.reticleBaseNormal, this.reticleDirection);
        }
        const telekinetic = record.captureKind === "telekinesis";
        const selected = record.phase === "selected" || record.phase === "pending" || record.captured;
        visual.line.material.opacity = hasTarget ? (selected ? 0.94 : 0.64) : 0.16;
        visual.reticle.material.opacity = hasTarget ? 0.92 : 0.30;
        visual.reticle.material.color.setHex(selected ? 0x9dffba : 0x8cf5ff);
        const reticleScale = telekinetic ? 1.0 + 0.35 * record.telekinesisTension : 1.0;
        visual.reticle.scale.setScalar(reticleScale);
        visual.line.visible = true;
        visual.reticle.visible = true;
        visual.root.visible = true;
        this.updateDebugVisual(visual, record, aimAvailable);
    }

    writeLine(visual, start, end) {
        const p = visual.positions;
        p[0] = start.x; p[1] = start.y; p[2] = start.z;
        p[3] = end.x; p[4] = end.y; p[5] = end.z;
        visual.line.geometry.attributes.position.needsUpdate = true;
    }

    updateDebugVisual(visual, record, aimAvailable) {
        if (!aimAvailable || !this.debugVisible) {
            visual.debugLine.visible = false;
            return;
        }
        const d = visual.debugPositions;
        const debugEnd = this.localScratch.copy(record.origin).addScaledVector(record.rawDirection, 0.75);
        d[0] = record.origin.x; d[1] = record.origin.y; d[2] = record.origin.z;
        d[3] = debugEnd.x; d[4] = debugEnd.y; d[5] = debugEnd.z;
        visual.debugLine.geometry.attributes.position.needsUpdate = true;
        visual.debugLine.visible = true;
    }

    hideVisual(handedness) {
        const visual = this.visuals.get(handedness);
        if (!visual)
            return;
        visual.root.visible = false;
        visual.debugLine.visible = false;
    }

    cancelHand(handedness, arbiter, queue, nowMs = performance.now(), reason = "hand-ray-cancel-hand") {
        const record = this.getRecord(handedness);
        if (!record)
            return false;
        this.cancelRecord(record, arbiter, queue, nowMs, reason);
        this.hideVisual(handedness);
        return true;
    }

    cancelTelekinesisCaptures(arbiter, queue, nowMs = performance.now(), reason = "immersive-rail-mode-dormant") {
        for (const record of this.records) {
            if (record.captureKind !== "telekinesis")
                continue;
            this.cancelRecord(record, arbiter, queue, nowMs, reason);
            this.hideVisual(record.handedness);
        }
    }

    cancelPolicyLane(key, arbiter, queue, nowMs = performance.now()) {
        this.records.forEach((record) => {
            const matches = key === "pinchTelekinesisRayEnabled"
                ? record.captureKind === "telekinesis" || record.participation === XR_HAND_RAY_PARTICIPATION.RAIL_GESTURE_ONLY
                : record.participation === XR_HAND_RAY_PARTICIPATION.ABOUT_ARC_GESTURE_ONLY;
            switch (matches) {
                case true: this.cancelHand(record.handedness, arbiter, queue, nowMs, `policy-changed:${key}`); break;
                default: break;
            }
        });
    }

    cancelAll(arbiter, queue, nowMs = performance.now()) {
        for (const record of this.records) {
            this.cancelRecord(record, arbiter, queue, nowMs, "hand-ray-cancel-all");
            this.hideVisual(record.handedness);
        }
    }

    dispose(arbiter, queue) {
        this.cancelAll(arbiter, queue);
        for (const visual of this.visuals.values()) {
            visual.root.removeFromParent?.();
            visual.line.geometry.dispose();
            visual.line.material.dispose();
            visual.reticle.geometry.dispose();
            visual.reticle.material.dispose();
            visual.debugLine.geometry.dispose();
            visual.debugLine.material.dispose();
        }
        this.visuals.clear();
    }
}
