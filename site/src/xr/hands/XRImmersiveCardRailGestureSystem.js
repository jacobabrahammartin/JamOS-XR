import * as THREE from "three";

export const XR_IMMERSIVE_RAIL_TELEKINESIS_TYPE = "immersive-rail-telekinesis";
export const XR_IMMERSIVE_RAIL_BILATERAL_BACK_TYPE = "immersive-rail-bilateral-back";

const OWNER_IMMERSIVE = "immersive-default";
const LAYOUT_RAIL = "rail";
const NEUTRAL_HOLD_MS = 90;
const BILATERAL_SYNC_WINDOW_MS = 165;
const BILATERAL_START_METERS = 0.026;
const BILATERAL_COMMIT_METERS = 0.105;
const BILATERAL_STRONG_COMMIT_METERS = 0.155;
const BILATERAL_MIN_SPEED_MPS = 0.24;
const BILATERAL_AXIS_DOMINANCE = 1.25;
const RESET_RETURN_METERS = 0.035;
const RESET_MAX_SPEED_MPS = 0.14;
const OPEN_FINGER_RATIO = 0.80;
const OPEN_THUMB_RATIO = 0.72;
const INDEX_CHAIN = Object.freeze(["index-finger-phalanx-proximal", "index-finger-phalanx-intermediate", "index-finger-phalanx-distal", "index-finger-tip"]);
const MIDDLE_CHAIN = Object.freeze(["middle-finger-phalanx-proximal", "middle-finger-phalanx-intermediate", "middle-finger-phalanx-distal", "middle-finger-tip"]);
const RING_CHAIN = Object.freeze(["ring-finger-phalanx-proximal", "ring-finger-phalanx-intermediate", "ring-finger-phalanx-distal", "ring-finger-tip"]);
const PINKY_CHAIN = Object.freeze(["pinky-finger-phalanx-proximal", "pinky-finger-phalanx-intermediate", "pinky-finger-phalanx-distal", "pinky-finger-tip"]);
const HEAD_X_HALF_WIDTH = 1.85;
const HEAD_Z_MIN = -1.55;
const HEAD_Z_MAX = 1.35;
const HAND_X_HALF_WIDTH = 2.25;
const HAND_Y_MIN = 0.28;
const HAND_Y_MAX = 2.75;
const HAND_Z_MIN = -2.30;
const HAND_Z_MAX = 0.95;
const MIN_HEAD_FORWARD_DOT = Math.cos(THREE.MathUtils.degToRad(58));

function createPalmRecord(side) {
    return {
        side,
        local: new THREE.Vector3(),
        previousLocal: new THREE.Vector3(),
        startLocal: new THREE.Vector3(),
        velocityLocal: new THREE.Vector3(),
        initialized: false,
        valid: false,
        open: false,
        openConfidence: 0,
        movementStartedAtMs: Number.NEGATIVE_INFINITY,
        neutralSinceMs: Number.NEGATIVE_INFINITY,
    };
}

function finiteDt(dt) {
    return Math.max(1 / 240, Math.min(0.1, Number.isFinite(dt) ? dt : 1 / 72));
}

function joint(state, name) {
    const value = state?.joints?.get?.(name);
    return value?.valid ? value : null;
}

function chainExtensionRatio(state, names) {
    const a = joint(state, names[0]);
    const b = joint(state, names[1]);
    const c = joint(state, names[2]);
    const d = joint(state, names[3]);
    if (!a || !b || !c || !d)
        return 0;
    const chain = a.position.distanceTo(b.position)
        + b.position.distanceTo(c.position)
        + c.position.distanceTo(d.position);
    if (chain <= 1e-5)
        return 0;
    return THREE.MathUtils.clamp(a.position.distanceTo(d.position) / chain, 0, 1);
}

function thumbExtensionRatio(state) {
    const a = joint(state, "thumb-metacarpal");
    const b = joint(state, "thumb-phalanx-proximal");
    const c = joint(state, "thumb-phalanx-distal");
    const d = joint(state, "thumb-tip");
    if (!a || !b || !c || !d)
        return 0;
    const chain = a.position.distanceTo(b.position)
        + b.position.distanceTo(c.position)
        + c.position.distanceTo(d.position);
    if (chain <= 1e-5)
        return 0;
    return THREE.MathUtils.clamp(a.position.distanceTo(d.position) / chain, 0, 1);
}

export class XRImmersiveCardRailGestureSystem {
    constructor({ renderer, getPresenterOwner, getLayout, getFrontStageRoot, getRail, isBackAvailable, performBack } = {}) {
        this.renderer = renderer ?? null;
        this.getPresenterOwner = typeof getPresenterOwner === "function" ? getPresenterOwner : () => null;
        this.getLayout = typeof getLayout === "function" ? getLayout : () => null;
        this.getFrontStageRoot = typeof getFrontStageRoot === "function" ? getFrontStageRoot : () => null;
        this.getRail = typeof getRail === "function" ? getRail : () => null;
        this.isBackAvailable = typeof isBackAvailable === "function" ? isBackAvailable : () => false;
        this.performBack = typeof performBack === "function" ? performBack : () => false;
        this.modeActive = false;
        this.modeRevision = 0;
        this.modeReason = "initial";
        this.lastOwner = null;
        this.lastLayout = null;
        this.modeDeactivated = false;
        this.debugVisible = false;
        this.pinchReady = { left: false, right: false };
        this.leftPalm = createPalmRecord("left");
        this.rightPalm = createPalmRecord("right");
        this.palms = [this.leftPalm, this.rightPalm];
        this.bilateralPhase = "idle";
        this.bilateralCommitAtMs = Number.NEGATIVE_INFINITY;
        this.bilateralReason = "initial";
        this.frontStageInverse = new THREE.Matrix4();
        this.frontStageWorldQuaternion = new THREE.Quaternion();
        this.inverseFrontStageQuaternion = new THREE.Quaternion();
        this.cameraWorld = new THREE.Vector3();
        this.cameraForward = new THREE.Vector3(0, 0, -1);
        this.cameraLocal = new THREE.Vector3();
        this.cameraForwardLocal = new THREE.Vector3(0, 0, -1);
        this.palmWorldScratch = new THREE.Vector3();
    }

    setDebugVisible(visible) {
        this.debugVisible = visible === true;
    }

    getRailObject() {
        try { return this.getRail?.() ?? null; } catch { return null; }
    }

    getFrontStageRootObject() {
        try { return this.getFrontStageRoot?.() ?? null; } catch { return null; }
    }

    reconcileAuthoritativeMode(hands, nowMs = performance.now()) {
        let owner = null;
        let layout = null;
        try { owner = String(this.getPresenterOwner?.() ?? ""); } catch { owner = ""; }
        try { layout = String(this.getLayout?.() ?? ""); } catch { layout = ""; }
        const nextActive = owner === OWNER_IMMERSIVE && layout === LAYOUT_RAIL;
        this.modeDeactivated = this.modeActive && !nextActive;
        const changed = owner !== this.lastOwner || layout !== this.lastLayout || nextActive !== this.modeActive;
        this.lastOwner = owner;
        this.lastLayout = layout;
        if (changed) {
            this.modeActive = nextActive;
            this.modeRevision++;
            this.modeReason = `owner:${owner || "none"}|layout:${layout || "none"}`;
            this.resetGestureState(nowMs, nextActive ? "mode-activated-fresh-neutral-required" : "mode-dormant");
        }
        if (!nextActive)
            return false;
        for (let i = 0; i < hands.length; i++) {
            const hand = hands[i];
            const side = hand?.handedness;
            if (side !== "left" && side !== "right")
                continue;
            if (hand?.hasPriority && hand?.pinch === false)
                this.pinchReady[side] = true;
        }
        return true;
    }

    consumeModeDeactivated() {
        const value = this.modeDeactivated;
        this.modeDeactivated = false;
        return value;
    }

    resetGestureState(nowMs = performance.now(), reason = "reset") {
        this.pinchReady.left = false;
        this.pinchReady.right = false;
        this.bilateralPhase = "idle";
        this.bilateralCommitAtMs = Number.NEGATIVE_INFINITY;
        this.bilateralReason = reason;
        for (const palm of this.palms) {
            palm.initialized = false;
            palm.valid = false;
            palm.open = false;
            palm.openConfidence = 0;
            palm.movementStartedAtMs = Number.NEGATIVE_INFINITY;
            palm.neutralSinceMs = nowMs;
            palm.velocityLocal.set(0, 0, 0);
        }
    }

    markTelekinesisCaptureStarted(handedness) {
        if (handedness === "left" || handedness === "right")
            this.pinchReady[handedness] = false;
    }

    isRailModeActive() {
        return this.modeActive === true;
    }

    isBilateralHandRaySuppressed(handedness) {
        if (!this.modeActive)
            return false;
        if (this.bilateralPhase === "tracking" || this.bilateralPhase === "committed")
            return true;
        const palm = handedness === "left" ? this.leftPalm : handedness === "right" ? this.rightPalm : null;
        return !!palm && Number.isFinite(palm.movementStartedAtMs);
    }

    isRailSettled(rail = this.getRailObject()) {
        if (!rail)
            return false;
        try {
            if (rail.isInteractionRegistrationActive?.() === false || rail.isInteractionSuspended?.() === true)
                return false;
            if ((rail.getRequestedLayout?.() ?? rail.getLayout?.()) !== LAYOUT_RAIL)
                return false;
            if ((rail.getSettledLayout?.() ?? LAYOUT_RAIL) !== LAYOUT_RAIL)
                return false;
            if (typeof rail.isRailGestureInteractionSettled === "function")
                return rail.isRailGestureInteractionSettled() === true;
        }
        catch {
            return false;
        }
        return true;
    }

    refreshFrontStageTransform() {
        const root = (() => { try { return this.getFrontStageRoot?.() ?? null; } catch { return null; } })();
        if (!root?.isObject3D)
            return null;
        root.updateWorldMatrix?.(true, false);
        this.frontStageInverse.copy(root.matrixWorld).invert();
        root.getWorldQuaternion(this.frontStageWorldQuaternion);
        this.inverseFrontStageQuaternion.copy(this.frontStageWorldQuaternion).invert();
        return root;
    }

    viewerInFrontStage() {
        const root = this.refreshFrontStageTransform();
        if (!root)
            return false;
        let xrCamera = null;
        try { xrCamera = this.renderer?.xr?.getCamera?.() ?? null; } catch { xrCamera = null; }
        if (!xrCamera?.isCamera)
            return false;
        xrCamera.getWorldPosition(this.cameraWorld);
        xrCamera.getWorldDirection(this.cameraForward);
        this.cameraLocal.copy(this.cameraWorld).applyMatrix4(this.frontStageInverse);
        this.cameraForwardLocal.copy(this.cameraForward).applyQuaternion(this.inverseFrontStageQuaternion).normalize();
        return Math.abs(this.cameraLocal.x) <= HEAD_X_HALF_WIDTH
            && this.cameraLocal.z >= HEAD_Z_MIN
            && this.cameraLocal.z <= HEAD_Z_MAX
            && this.cameraForwardLocal.z <= -MIN_HEAD_FORWARD_DOT;
    }

    handInFrontStage(handState) {
        const wrist = handState?.wristPosition;
        if (!wrist || handState?.capabilities?.palmValid !== true)
            return false;
        this.palmWorldScratch.copy(wrist).applyMatrix4(this.frontStageInverse);
        return Math.abs(this.palmWorldScratch.x) <= HAND_X_HALF_WIDTH
            && this.palmWorldScratch.y >= HAND_Y_MIN
            && this.palmWorldScratch.y <= HAND_Y_MAX
            && this.palmWorldScratch.z >= HAND_Z_MIN
            && this.palmWorldScratch.z <= HAND_Z_MAX;
    }

    ownsRailCardPinch() {
        return this.modeActive === true;
    }

    canRequestTelekinesisAim(handState, rail = this.getRailObject()) {
        const side = handState?.handedness;
        if (!this.modeActive || (side !== "left" && side !== "right") || !this.pinchReady[side])
            return false;
        if (!handState?.hasPriority || handState?.capabilities?.directionValid !== true || handState?.capabilities?.pinchValid !== true)
            return false;
        if (!this.isRailSettled(rail))
            return false;
        if (!this.viewerInFrontStage() || !this.handInFrontStage(handState))
            return false;
        return true;
    }

    isTelekinesisEligible(handState, rail = this.getRailObject(), cardIndex = -1) {
        if (!this.canRequestTelekinesisAim(handState, rail))
            return false;
        if (Number.isInteger(cardIndex)) {
            const focused = Number(rail?.getFocusedIndex?.());
            if (!Number.isInteger(focused) || focused !== cardIndex)
                return false;
        }
        return true;
    }

    isTelekinesisCaptureValid(handState, rail = this.getRailObject(), cardIndex = -1) {
        if (!this.modeActive || !handState?.hasPriority || handState?.capabilities?.directionValid !== true || handState?.capabilities?.pinchValid !== true)
            return false;
        if (!this.isRailSettled(rail))
            return false;
        if (!this.viewerInFrontStage() || !this.handInFrontStage(handState))
            return false;
        if (Number.isInteger(cardIndex)) {
            const focused = Number(rail?.getFocusedIndex?.());
            if (!Number.isInteger(focused) || focused !== cardIndex)
                return false;
        }
        return true;
    }

    updateBilateralBack(hands, isHandBusy, cancelHandRay, dt = 1 / 72, nowMs = performance.now()) {
        if (!this.modeActive || !this.isRailSettled()) {
            if (this.bilateralPhase !== "idle")
                this.resetBilateral(nowMs, "rail-mode-or-settlement-invalid");
            return false;
        }
        if (!this.viewerInFrontStage()) {
            if (this.bilateralPhase !== "idle")
                this.resetBilateral(nowMs, "viewer-left-front-stage-gate");
            return false;
        }
        let backAvailable = false;
        try { backAvailable = this.isBackAvailable?.() === true; } catch { backAvailable = false; }
        if (!backAvailable) {
            if (this.bilateralPhase !== "idle")
                this.resetBilateral(nowMs, "back-unavailable");
            return false;
        }

        let leftHand = null;
        let rightHand = null;
        for (let i = 0; i < hands.length; i++) {
            const hand = hands[i];
            if (hand?.handedness === "left") leftHand = hand;
            else if (hand?.handedness === "right") rightHand = hand;
        }
        const safeDt = finiteDt(dt);
        this.updatePalm(this.leftPalm, leftHand, safeDt, nowMs);
        this.updatePalm(this.rightPalm, rightHand, safeDt, nowMs);

        const bothFree = !(isHandBusy?.("left") === true) && !(isHandBusy?.("right") === true);
        const bothOpen = this.leftPalm.valid && this.rightPalm.valid && this.leftPalm.open && this.rightPalm.open;
        const bothInGate = this.handInFrontStage(leftHand) && this.handInFrontStage(rightHand);
        if (!bothFree || !bothOpen || !bothInGate) {
            if (this.bilateralPhase !== "committed")
                this.resetBilateral(nowMs, !bothFree ? "hand-busy" : !bothOpen ? "open-hand-qualification-lost" : "hand-left-front-stage-gate");
            else if (!bothOpen)
                this.resetBilateral(nowMs, "committed-release-open-hand-lost");
            return false;
        }

        const leftNeutral = this.leftPalm.velocityLocal.length() <= RESET_MAX_SPEED_MPS;
        const rightNeutral = this.rightPalm.velocityLocal.length() <= RESET_MAX_SPEED_MPS;
        if (leftNeutral) {
            if (!Number.isFinite(this.leftPalm.neutralSinceMs)) this.leftPalm.neutralSinceMs = nowMs;
        } else this.leftPalm.neutralSinceMs = Number.NEGATIVE_INFINITY;
        if (rightNeutral) {
            if (!Number.isFinite(this.rightPalm.neutralSinceMs)) this.rightPalm.neutralSinceMs = nowMs;
        } else this.rightPalm.neutralSinceMs = Number.NEGATIVE_INFINITY;

        if (this.bilateralPhase === "committed") {
            const leftReturned = this.leftPalm.local.x >= this.leftPalm.startLocal.x - RESET_RETURN_METERS;
            const rightReturned = this.rightPalm.local.x >= this.rightPalm.startLocal.x - RESET_RETURN_METERS;
            if (leftReturned && rightReturned && leftNeutral && rightNeutral)
                this.resetBilateral(nowMs, "committed-hands-returned-neutral");
            return true;
        }

        if (this.bilateralPhase === "idle") {
            const leftReady = Number.isFinite(this.leftPalm.neutralSinceMs) && nowMs - this.leftPalm.neutralSinceMs >= NEUTRAL_HOLD_MS;
            const rightReady = Number.isFinite(this.rightPalm.neutralSinceMs) && nowMs - this.rightPalm.neutralSinceMs >= NEUTRAL_HOLD_MS;
            if (!leftReady || !rightReady)
                return false;
            this.bilateralPhase = "armed";
            this.bilateralReason = "both-open-neutral-armed";
            this.leftPalm.startLocal.copy(this.leftPalm.local);
            this.rightPalm.startLocal.copy(this.rightPalm.local);
            this.leftPalm.movementStartedAtMs = Number.NEGATIVE_INFINITY;
            this.rightPalm.movementStartedAtMs = Number.NEGATIVE_INFINITY;
            return false;
        }

        const leftDeltaX = this.leftPalm.local.x - this.leftPalm.startLocal.x;
        const rightDeltaX = this.rightPalm.local.x - this.rightPalm.startLocal.x;
        const leftDominant = -leftDeltaX >= Math.max(Math.abs(this.leftPalm.local.y - this.leftPalm.startLocal.y), Math.abs(this.leftPalm.local.z - this.leftPalm.startLocal.z)) * BILATERAL_AXIS_DOMINANCE;
        const rightDominant = -rightDeltaX >= Math.max(Math.abs(this.rightPalm.local.y - this.rightPalm.startLocal.y), Math.abs(this.rightPalm.local.z - this.rightPalm.startLocal.z)) * BILATERAL_AXIS_DOMINANCE;

        if (!Number.isFinite(this.leftPalm.movementStartedAtMs) && leftDeltaX <= -BILATERAL_START_METERS && leftDominant)
            this.leftPalm.movementStartedAtMs = nowMs;
        if (!Number.isFinite(this.rightPalm.movementStartedAtMs) && rightDeltaX <= -BILATERAL_START_METERS && rightDominant)
            this.rightPalm.movementStartedAtMs = nowMs;

        const leftStarted = Number.isFinite(this.leftPalm.movementStartedAtMs);
        const rightStarted = Number.isFinite(this.rightPalm.movementStartedAtMs);
        if (leftStarted) {
            try { cancelHandRay?.("left", "bilateral-back-left-sweep-started"); } catch { }
        }
        if (rightStarted) {
            try { cancelHandRay?.("right", "bilateral-back-right-sweep-started"); } catch { }
        }
        if (leftStarted !== rightStarted) {
            const firstAt = leftStarted ? this.leftPalm.movementStartedAtMs : this.rightPalm.movementStartedAtMs;
            if (nowMs - firstAt > BILATERAL_SYNC_WINDOW_MS) {
                this.resetBilateral(nowMs, "bilateral-start-sync-timeout");
                return false;
            }
        }
        if (!leftStarted || !rightStarted)
            return false;
        if (Math.abs(this.leftPalm.movementStartedAtMs - this.rightPalm.movementStartedAtMs) > BILATERAL_SYNC_WINDOW_MS) {
            this.resetBilateral(nowMs, "bilateral-start-not-synchronized");
            return false;
        }

        this.bilateralPhase = "tracking";
        this.bilateralReason = "synchronized-left-sweep-tracking";
        try { cancelHandRay?.("left", "bilateral-back-tracking"); } catch { }
        try { cancelHandRay?.("right", "bilateral-back-tracking"); } catch { }

        const leftFast = this.leftPalm.velocityLocal.x <= -BILATERAL_MIN_SPEED_MPS;
        const rightFast = this.rightPalm.velocityLocal.x <= -BILATERAL_MIN_SPEED_MPS;
        const displacementCommit = leftDeltaX <= -BILATERAL_COMMIT_METERS
            && rightDeltaX <= -BILATERAL_COMMIT_METERS
            && leftDominant && rightDominant
            && leftFast && rightFast;
        const strongCommit = leftDeltaX <= -BILATERAL_STRONG_COMMIT_METERS
            && rightDeltaX <= -BILATERAL_STRONG_COMMIT_METERS
            && leftDominant && rightDominant;
        if (!displacementCommit && !strongCommit)
            return true;

        this.bilateralPhase = "committed";
        this.bilateralCommitAtMs = nowMs;
        this.bilateralReason = strongCommit ? "strong-displacement-commit" : "synchronized-displacement-velocity-commit";
        try {
            this.performBack?.("pass69.476-bilateral-open-hand-back");
        }
        catch { }
        return true;
    }

    updatePalm(record, handState, dt, nowMs) {
        record.valid = false;
        record.open = false;
        record.openConfidence = 0;
        if (!handState?.hasPriority || handState?.capabilities?.palmValid !== true || handState?.pinch === true) {
            record.initialized = false;
            record.velocityLocal.set(0, 0, 0);
            record.neutralSinceMs = Number.NEGATIVE_INFINITY;
            return;
        }
        const wrist = joint(handState, "wrist");
        const indexMeta = joint(handState, "index-finger-metacarpal");
        const middleMeta = joint(handState, "middle-finger-metacarpal");
        const ringMeta = joint(handState, "ring-finger-metacarpal");
        const pinkyMeta = joint(handState, "pinky-finger-metacarpal");
        if (!wrist || !indexMeta || !middleMeta || !ringMeta || !pinkyMeta) {
            record.initialized = false;
            record.velocityLocal.set(0, 0, 0);
            record.neutralSinceMs = Number.NEGATIVE_INFINITY;
            return;
        }
        this.palmWorldScratch.copy(wrist.position)
            .add(indexMeta.position)
            .add(middleMeta.position)
            .add(ringMeta.position)
            .add(pinkyMeta.position)
            .multiplyScalar(0.2)
            .applyMatrix4(this.frontStageInverse);
        record.local.copy(this.palmWorldScratch);
        if (!record.initialized) {
            record.previousLocal.copy(record.local);
            record.velocityLocal.set(0, 0, 0);
            record.initialized = true;
            record.neutralSinceMs = nowMs;
        }
        else {
            record.velocityLocal.copy(record.local).sub(record.previousLocal).multiplyScalar(1 / dt);
            record.previousLocal.copy(record.local);
        }
        const index = chainExtensionRatio(handState, INDEX_CHAIN);
        const middle = chainExtensionRatio(handState, MIDDLE_CHAIN);
        const ring = chainExtensionRatio(handState, RING_CHAIN);
        const pinky = chainExtensionRatio(handState, PINKY_CHAIN);
        const thumb = thumbExtensionRatio(handState);
        record.openConfidence = (index + middle + ring + pinky + thumb) / 5;
        record.open = index >= OPEN_FINGER_RATIO
            && middle >= OPEN_FINGER_RATIO
            && ring >= OPEN_FINGER_RATIO
            && pinky >= OPEN_FINGER_RATIO
            && thumb >= OPEN_THUMB_RATIO;
        record.valid = true;
    }

    resetBilateral(nowMs = performance.now(), reason = "bilateral-reset") {
        this.bilateralPhase = "idle";
        this.bilateralReason = reason;
        for (const palm of this.palms) {
            palm.movementStartedAtMs = Number.NEGATIVE_INFINITY;
            palm.neutralSinceMs = nowMs;
            if (palm.valid)
                palm.startLocal.copy(palm.local);
        }
    }

    getDiagnostics() {
        return {
            modeActive: this.modeActive,
            modeRevision: this.modeRevision,
            owner: this.lastOwner,
            layout: this.lastLayout,
            modeReason: this.modeReason,
            pinchReady: { ...this.pinchReady },
            bilateral: {
                phase: this.bilateralPhase,
                reason: this.bilateralReason,
                commitAtMs: this.bilateralCommitAtMs,
                leftOpen: this.leftPalm.open,
                rightOpen: this.rightPalm.open,
                leftOpenConfidence: this.leftPalm.openConfidence,
                rightOpenConfidence: this.rightPalm.openConfidence,
                leftVelocityX: this.leftPalm.velocityLocal.x,
                rightVelocityX: this.rightPalm.velocityLocal.x,
            },
            policy: "immersive-default-plus-rail-only-spatial-and-grid-dormant",
        };
    }
}
