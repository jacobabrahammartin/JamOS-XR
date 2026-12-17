import * as THREE from "three";
import { XRAboutArcHandGestureResolver, XR_ABOUT_ARC_HAND_GESTURE_PHASE } from "./XRAboutArcHandGestureResolver.js";

export const XR_IMMERSIVE_LIMB_NAVIGATION_GESTURE_TYPE = "immersive-limb-navigation-gesture";

const OWNER_IMMERSIVE = "immersive-default";
const OWNER_SPATIAL = "spatial-alternate";
const LAYOUT_RAIL = "rail";
const LAYOUT_GRID = "grid";

export const XR_RAIL_GESTURE_PRESENTER_PHASE = Object.freeze({
    DORMANT: "dormant",
    IMMERSIVE_RAIL: "immersive-rail",
    SPATIAL_RAIL: "spatial-rail",
});

const PRESENTER_PHASE_BY_OWNER = Object.freeze({
    [OWNER_IMMERSIVE]: XR_RAIL_GESTURE_PRESENTER_PHASE.IMMERSIVE_RAIL,
    [OWNER_SPATIAL]: XR_RAIL_GESTURE_PRESENTER_PHASE.SPATIAL_RAIL,
});
const SIDES = Object.freeze(["left", "right"]);

// Deliberate smack/swish profile. These thresholds intentionally reject slow
// hello-style waving and ordinary hand repositioning.
const SINGLE_START_METERS = 0.034;
const SINGLE_COMMIT_METERS = 0.102;
const SINGLE_STRONG_COMMIT_METERS = 0.150;
const SINGLE_MIN_SPEED_MPS = 0.46;
const SINGLE_AXIS_DOMINANCE = 1.45;
const SINGLE_MAX_COMMIT_MS = 390;
const SINGLE_REARM_RETURN_METERS = 0.040;
const SINGLE_REARM_MAX_SPEED_MPS = 0.16;

const BILATERAL_SYNC_WINDOW_MS = 165;
const BILATERAL_COMMIT_METERS = 0.105;
const BILATERAL_STRONG_COMMIT_METERS = 0.155;
const BILATERAL_MIN_SPEED_MPS = 0.40;
const BILATERAL_AXIS_DOMINANCE = 1.35;

const PUSH_COMMIT_METERS = 0.038;
const PUSH_MIN_SPEED_MPS = 0.14;
const PUSH_MAX_LATERAL_METERS = 0.055;
const PUSH_FORWARD_DOMINANCE = 1.55;
const PUSH_MIN_COMMIT_MS = 45;
const PUSH_MAX_COMMIT_MS = 420;
const PUSH_REARM_METERS = 0.018;

const HEAD_X_HALF_WIDTH = 1.85;
const HEAD_Z_MIN = -1.55;
const HEAD_Z_MAX = 1.35;
const LIMB_X_HALF_WIDTH = 2.25;
const LIMB_Y_MIN = 0.28;
const LIMB_Y_MAX = 2.75;
const LIMB_Z_MIN = -2.30;
const LIMB_Z_MAX = 0.95;
const MIN_HEAD_FORWARD_DOT = Math.cos(THREE.MathUtils.degToRad(58));

function createRecord(handedness) {
    return {
        handedness,
        modality: "none",
        ownerEpoch: -1,
        valid: false,
        qualified: false,
        local: new THREE.Vector3(),
        previousLocal: new THREE.Vector3(),
        startLocal: new THREE.Vector3(),
        deltaLocal: new THREE.Vector3(),
        bilateralStartLocal: new THREE.Vector3(),
        velocityLocal: new THREE.Vector3(),
        initialized: false,
        phase: "idle",
        movementStartedAtMs: Number.NEGATIVE_INFINITY,
        bilateralStartedAtMs: Number.NEGATIVE_INFINITY,
        committedAtMs: Number.NEGATIVE_INFINITY,
        committedDirection: "none",
        lastReason: "init",
        pushPhase: "idle",
        pushStartWorld: new THREE.Vector3(),
        pushCommitWorld: new THREE.Vector3(),
        pushStartedAtMs: Number.NEGATIVE_INFINITY,
    };
}

function finiteDt(dt) {
    return Math.max(1 / 240, Math.min(0.1, Number.isFinite(dt) ? dt : 1 / 72));
}

function findHand(hands, side) {
    for (let i = 0; i < (hands?.length ?? 0); i++) {
        if (hands[i]?.handedness === side)
            return hands[i];
    }
    return null;
}

export class XRImmersiveLimbNavigationGestureResolver {
    constructor({ renderer, getPresenterOwner, getLayout, getFrontStageRoot, getRail, isBackAvailable, performBack } = {}) {
        this.renderer = renderer ?? null;
        this.getPresenterOwner = typeof getPresenterOwner === "function" ? getPresenterOwner : () => null;
        this.getLayout = typeof getLayout === "function" ? getLayout : () => null;
        this.getFrontStageRoot = typeof getFrontStageRoot === "function" ? getFrontStageRoot : () => null;
        this.getRail = typeof getRail === "function" ? getRail : () => null;
        this.isBackAvailable = typeof isBackAvailable === "function" ? isBackAvailable : () => false;
        this.performBack = typeof performBack === "function" ? performBack : () => false;
        this.openPalm = new XRAboutArcHandGestureResolver();
        this.left = createRecord("left");
        this.right = createRecord("right");
        this.records = [this.left, this.right];
        this.modeActive = false;
        this.layout = null;
        this.owner = null;
        this.presenterPhase = XR_RAIL_GESTURE_PRESENTER_PHASE.DORMANT;
        this.modeRevision = 0;
        this.lastModeReason = "initial";
        this.bilateralPhase = "idle";
        this.bilateralCommitAtMs = Number.NEGATIVE_INFINITY;
        this.bilateralReason = "initial";
        this.frontStageInverse = new THREE.Matrix4();
        this.frontStageQuaternion = new THREE.Quaternion();
        this.inverseFrontStageQuaternion = new THREE.Quaternion();
        this.cameraWorld = new THREE.Vector3();
        this.cameraForward = new THREE.Vector3(0, 0, -1);
        this.cameraLocal = new THREE.Vector3();
        this.cameraForwardLocal = new THREE.Vector3(0, 0, -1);
        this.worldDelta = new THREE.Vector3();
    }

    getRecord(handedness) {
        return handedness === "left" ? this.left : handedness === "right" ? this.right : null;
    }

    getRailObject() {
        try { return this.getRail?.() ?? null; } catch { return null; }
    }

    refreshMode(nowMs) {
        let owner = "";
        let layout = "";
        try { owner = String(this.getPresenterOwner?.() ?? ""); } catch { owner = ""; }
        try { layout = String(this.getLayout?.() ?? ""); } catch { layout = ""; }
        const ownerPhase = PRESENTER_PHASE_BY_OWNER[owner] ?? XR_RAIL_GESTURE_PRESENTER_PHASE.DORMANT;
        const presenterPhase = layout === LAYOUT_RAIL ? ownerPhase : XR_RAIL_GESTURE_PRESENTER_PHASE.DORMANT;
        const active = presenterPhase !== XR_RAIL_GESTURE_PRESENTER_PHASE.DORMANT;
        const changed = owner !== this.owner || layout !== this.layout || presenterPhase !== this.presenterPhase;
        this.owner = owner;
        this.layout = layout;
        this.presenterPhase = presenterPhase;
        this.modeActive = active;
        if (changed) {
            this.modeRevision++;
            this.lastModeReason = `presenter:${presenterPhase}|owner:${owner || "none"}|layout:${layout || "none"}`;
            this.reset(nowMs, "active-rail-presenter-change");
        }
        return active;
    }

    refreshFrontStageTransform() {
        const root = (() => { try { return this.getFrontStageRoot?.() ?? null; } catch { return null; } })();
        if (!root?.isObject3D)
            return null;
        root.updateWorldMatrix?.(true, false);
        this.frontStageInverse.copy(root.matrixWorld).invert();
        root.getWorldQuaternion(this.frontStageQuaternion);
        this.inverseFrontStageQuaternion.copy(this.frontStageQuaternion).invert();
        return root;
    }

    viewerInFrontStage() {
        if (!this.refreshFrontStageTransform())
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

    isLayoutSettled(rail = this.getRailObject()) {
        if (!rail || !this.modeActive)
            return false;
        try {
            if (rail.isInteractionRegistrationActive?.() === false || rail.isInteractionSuspended?.() === true || rail.isOwnershipActive?.() === false)
                return false;
            const requested = String(rail.getRequestedLayout?.() ?? rail.getLayout?.() ?? rail.getLayoutMode?.() ?? "");
            const settled = String(rail.getSettledLayout?.() ?? rail.getLayoutMode?.() ?? requested);
            if (requested !== LAYOUT_RAIL || settled !== LAYOUT_RAIL)
                return false;
            const spatialTransitionActive = rail.layoutTransitionVisual != null;
            if (rail.isLayoutTransitioning?.() === true || spatialTransitionActive)
                return false;
            if (typeof rail.isRailGestureInteractionSettled === "function")
                return rail.isRailGestureInteractionSettled() === true;
        }
        catch {
            return false;
        }
        return true;
    }

    qualifiesHand(handState) {
        if (!handState?.hasPriority || handState?.pinch === true)
            return false;
        try {
            return this.openPalm.resolve(handState) === XR_ABOUT_ARC_HAND_GESTURE_PHASE.OPEN_PALM;
        }
        catch {
            return false;
        }
    }

    sampleRecord(record, limbSample, handState, dt, nowMs, isBusy, visibilityGestureActive) {
        const valid = limbSample?.valid === true && (limbSample.modality === "hand" || limbSample.modality === "controller");
        const ownerChanged = Number(limbSample?.ownerEpoch ?? -1) !== record.ownerEpoch;
        record.ownerEpoch = Number(limbSample?.ownerEpoch ?? -1);
        record.modality = valid ? limbSample.modality : "none";
        record.qualified = valid
            && isBusy !== true
            && visibilityGestureActive !== true
            && (record.modality === "controller" || this.qualifiesHand(handState));
        record.valid = valid;
        if (!valid || !record.qualified) {
            record.initialized = false;
            record.velocityLocal.set(0, 0, 0);
            if (record.phase !== "committed")
                record.phase = "idle";
            record.movementStartedAtMs = Number.NEGATIVE_INFINITY;
            record.bilateralStartedAtMs = Number.NEGATIVE_INFINITY;
            if (record.pushPhase !== "release-required")
                record.pushPhase = "idle";
            record.lastReason = !valid ? "limb-unavailable" : visibilityGestureActive ? "visibility-gesture-owns" : isBusy ? "limb-busy" : "hand-not-open";
            return;
        }
        record.local.copy(limbSample.position).applyMatrix4(this.frontStageInverse);
        const inGate = Math.abs(record.local.x) <= LIMB_X_HALF_WIDTH
            && record.local.y >= LIMB_Y_MIN && record.local.y <= LIMB_Y_MAX
            && record.local.z >= LIMB_Z_MIN && record.local.z <= LIMB_Z_MAX;
        if (!inGate) {
            record.initialized = false;
            record.velocityLocal.set(0, 0, 0);
            record.phase = "idle";
            record.movementStartedAtMs = Number.NEGATIVE_INFINITY;
            record.pushPhase = "idle";
            record.lastReason = "limb-left-front-stage-gate";
            return;
        }
        if (ownerChanged || !record.initialized) {
            record.previousLocal.copy(record.local);
            record.startLocal.copy(record.local);
            record.bilateralStartLocal.copy(record.local);
            record.velocityLocal.set(0, 0, 0);
            record.initialized = true;
            record.phase = "idle";
            record.movementStartedAtMs = Number.NEGATIVE_INFINITY;
            record.pushPhase = "idle";
            record.lastReason = ownerChanged ? "owner-epoch-reset" : "limb-acquired";
            return;
        }
        record.velocityLocal.copy(record.local).sub(record.previousLocal).multiplyScalar(1 / finiteDt(dt));
        record.previousLocal.copy(record.local);
    }

    axisForLayout() {
        return this.layout === LAYOUT_GRID ? "y" : "x";
    }

    axisValue(vector) {
        return this.axisForLayout() === "y" ? vector.y : vector.x;
    }

    offAxisMagnitude(delta) {
        if (this.layout === LAYOUT_GRID)
            return Math.max(Math.abs(delta.x), Math.abs(delta.z));
        return Math.max(Math.abs(delta.y), Math.abs(delta.z));
    }

    directionFromDelta(deltaAxis) {
        if (this.layout === LAYOUT_GRID)
            return deltaAxis > 0 ? "up" : "down";
        return deltaAxis < 0 ? "next" : "previous";
    }

    isBackDirection(record) {
        if (this.layout !== LAYOUT_RAIL && this.layout !== LAYOUT_GRID)
            return false;
        const deltaX = record.local.x - record.startLocal.x;
        const offAxis = Math.max(Math.abs(record.local.y - record.startLocal.y), Math.abs(record.local.z - record.startLocal.z));
        return deltaX <= -SINGLE_START_METERS && -deltaX >= offAxis * BILATERAL_AXIS_DOMINANCE;
    }

    armSingles(nowMs) {
        for (const record of this.records) {
            if (!record.valid || !record.qualified || !record.initialized || record.phase !== "idle")
                continue;
            record.phase = "armed";
            record.startLocal.copy(record.local);
            record.bilateralStartLocal.copy(record.local);
            record.movementStartedAtMs = Number.NEGATIVE_INFINITY;
            record.bilateralStartedAtMs = Number.NEGATIVE_INFINITY;
            record.lastReason = "baseline-ready-armed";
        }
    }

    updateBilateral(nowMs, cancelHandRay) {
        let backAvailable = false;
        try { backAvailable = this.isBackAvailable?.() === true; } catch { backAvailable = false; }
        if (!backAvailable) {
            this.bilateralPhase = "idle";
            return false;
        }
        const left = this.left;
        const right = this.right;
        const bothEligible = left.valid && right.valid && left.qualified && right.qualified
            && left.initialized && right.initialized
            && left.phase !== "committed" && right.phase !== "committed";

        if (this.bilateralPhase === "committed") {
            const leftReturned = left.local.x >= left.bilateralStartLocal.x - SINGLE_REARM_RETURN_METERS;
            const rightReturned = right.local.x >= right.bilateralStartLocal.x - SINGLE_REARM_RETURN_METERS;
            const neutral = left.velocityLocal.length() <= SINGLE_REARM_MAX_SPEED_MPS
                && right.velocityLocal.length() <= SINGLE_REARM_MAX_SPEED_MPS;
            if (leftReturned && rightReturned && neutral) {
                this.bilateralPhase = "idle";
                this.bilateralReason = "bilateral-returned-neutral-rearmed";
                for (const record of this.records) {
                    record.phase = "idle";
                            record.movementStartedAtMs = Number.NEGATIVE_INFINITY;
                    record.bilateralStartedAtMs = Number.NEGATIVE_INFINITY;
                    record.committedDirection = "none";
                    record.startLocal.copy(record.local);
                    record.bilateralStartLocal.copy(record.local);
                }
                return false;
            }
            return true;
        }

        if (!bothEligible) {
            this.bilateralPhase = "idle";
            left.bilateralStartedAtMs = Number.NEGATIVE_INFINITY;
            right.bilateralStartedAtMs = Number.NEGATIVE_INFINITY;
            return false;
        }

        // Bilateral Back is always X-left, independent of Rail/Grid navigation axis.
        // It uses its own baseline/timestamps so Grid's vertical single-limb gesture
        // cannot disable or reinterpret Back.
        const leftDeltaX = left.local.x - left.bilateralStartLocal.x;
        const rightDeltaX = right.local.x - right.bilateralStartLocal.x;
        const leftOff = Math.max(Math.abs(left.local.y - left.bilateralStartLocal.y), Math.abs(left.local.z - left.bilateralStartLocal.z));
        const rightOff = Math.max(Math.abs(right.local.y - right.bilateralStartLocal.y), Math.abs(right.local.z - right.bilateralStartLocal.z));
        const leftDominant = -leftDeltaX >= leftOff * BILATERAL_AXIS_DOMINANCE;
        const rightDominant = -rightDeltaX >= rightOff * BILATERAL_AXIS_DOMINANCE;
        if (!Number.isFinite(left.bilateralStartedAtMs) && leftDeltaX <= -SINGLE_START_METERS && leftDominant)
            left.bilateralStartedAtMs = nowMs;
        if (!Number.isFinite(right.bilateralStartedAtMs) && rightDeltaX <= -SINGLE_START_METERS && rightDominant)
            right.bilateralStartedAtMs = nowMs;

        const leftStarted = Number.isFinite(left.bilateralStartedAtMs);
        const rightStarted = Number.isFinite(right.bilateralStartedAtMs);
        if (leftStarted !== rightStarted) {
            const first = leftStarted ? left.bilateralStartedAtMs : right.bilateralStartedAtMs;
            if (nowMs - first <= BILATERAL_SYNC_WINDOW_MS) {
                this.bilateralPhase = "awaiting-pair";
                this.bilateralReason = "single-left-evidence-awaiting-second-limb-without-ownership";
                return false;
            }
            if (leftStarted && !rightStarted) left.bilateralStartedAtMs = Number.NEGATIVE_INFINITY;
            if (rightStarted && !leftStarted) right.bilateralStartedAtMs = Number.NEGATIVE_INFINITY;
            this.bilateralPhase = "idle";
            this.bilateralReason = "single-left-evidence-expired";
            return false;
        }
        if (!leftStarted || !rightStarted)
            return false;
        if (Math.abs(left.bilateralStartedAtMs - right.bilateralStartedAtMs) > BILATERAL_SYNC_WINDOW_MS) {
            left.bilateralStartedAtMs = Number.NEGATIVE_INFINITY;
            right.bilateralStartedAtMs = Number.NEGATIVE_INFINITY;
            this.bilateralPhase = "idle";
            return false;
        }

        this.bilateralPhase = "tracking";
        this.bilateralReason = "mixed-modality-synchronized-left-swish";
        const pairStartedAtMs = Math.max(left.bilateralStartedAtMs, right.bilateralStartedAtMs);
        if (nowMs - pairStartedAtMs > SINGLE_MAX_COMMIT_MS) {
            left.bilateralStartedAtMs = Number.NEGATIVE_INFINITY;
            right.bilateralStartedAtMs = Number.NEGATIVE_INFINITY;
            this.bilateralPhase = "idle";
            this.bilateralReason = "bilateral-tracking-expired";
            return false;
        }
        if (left.modality === "hand") try { cancelHandRay?.("left", "bilateral-back-swish"); } catch { }
        if (right.modality === "hand") try { cancelHandRay?.("right", "bilateral-back-swish"); } catch { }
        const dominant = leftDominant && rightDominant;
        const fast = left.velocityLocal.x <= -BILATERAL_MIN_SPEED_MPS && right.velocityLocal.x <= -BILATERAL_MIN_SPEED_MPS;
        const normalCommit = leftDeltaX <= -BILATERAL_COMMIT_METERS && rightDeltaX <= -BILATERAL_COMMIT_METERS && dominant && fast;
        const strongCommit = leftDeltaX <= -BILATERAL_STRONG_COMMIT_METERS && rightDeltaX <= -BILATERAL_STRONG_COMMIT_METERS && dominant;
        if (!normalCommit && !strongCommit)
            return true;

        this.bilateralPhase = "committed";
        this.bilateralCommitAtMs = nowMs;
        this.bilateralReason = strongCommit ? "strong-displacement-commit" : "impulse-commit";
        for (const record of this.records) {
            record.phase = "committed";
            record.committedAtMs = nowMs;
            record.committedDirection = "back";
            record.lastReason = "bilateral-back-commit";
        }
        try { this.performBack?.("pass69.499-mixed-limb-bilateral-left-back"); } catch { }
        return true;
    }

    commitSingle(record, direction, strongCommit, nowMs) {
        const rail = this.getRailObject();
        let accepted = false;
        try {
            if (this.layout === LAYOUT_RAIL) {
                const railDirection = direction === "next" ? "right" : direction === "previous" ? "left" : "none";
                if (railDirection === "none")
                    return false;
                if (typeof rail?.requestRailDirection === "function") {
                    const outcome = rail.requestRailDirection(railDirection, {
                        sourceId: `limb:${record.handedness}:pass69.508`,
                        handedness: record.handedness,
                        modality: record.modality,
                    });
                    accepted = outcome?.kind === "accepted" || outcome?.kind === "rejected-boundary";
                }
                else {
                    if (direction === "next") rail?.next?.(1);
                    else rail?.previous?.(1);
                    accepted = true;
                }
            }
            else if (this.layout === LAYOUT_GRID) {
                const outcome = rail?.requestGridDirection?.(direction, {
                    sourceId: `limb:${record.handedness}:pass69.499`,
                    handedness: record.handedness,
                    modality: record.modality,
                });
                accepted = outcome?.kind !== "rejected-transition-in-progress";
            }
            rail?.requestFiniteFrameWork?.(`pass69.499-limb-swish:${this.layout}:${direction}:${record.modality}:${record.handedness}`);
        }
        catch {
            accepted = false;
        }
        if (!accepted)
            return false;
        record.phase = "committed";
        record.committedAtMs = nowMs;
        record.committedDirection = direction;
        record.lastReason = strongCommit ? "strong-swish-commit" : "impulse-swish-commit";
        this.bilateralPhase = "idle";
        this.bilateralReason = `single-${record.handedness}-commit-won`;
        for (const limb of this.records)
            limb.bilateralStartedAtMs = Number.NEGATIVE_INFINITY;
        const other = record.handedness === "left" ? this.right : this.left;
        if (other && other.phase !== "committed") {
            other.phase = "idle";
            other.movementStartedAtMs = Number.NEGATIVE_INFINITY;
            other.startLocal.copy(other.local);
            other.bilateralStartLocal.copy(other.local);
            other.lastReason = `opposite-single-cancelled-by-${record.handedness}-commit`;
        }
        return true;
    }

    updateSingle(record, nowMs, cancelHandRay) {
        if (!record.valid || !record.qualified || !record.initialized)
            return false;
        if (record.phase === "committed") {
            const returned = Math.abs(this.axisValue(record.local) - this.axisValue(record.startLocal)) <= SINGLE_REARM_RETURN_METERS;
            const neutral = record.velocityLocal.length() <= SINGLE_REARM_MAX_SPEED_MPS;
            if (returned && neutral) {
                record.phase = "idle";
                    record.movementStartedAtMs = Number.NEGATIVE_INFINITY;
                record.committedDirection = "none";
                record.lastReason = "returned-neutral-rearmed";
            }
            return true;
        }
        if (record.phase !== "armed" && record.phase !== "tracking")
            return false;

        record.deltaLocal.copy(record.local).sub(record.startLocal);
        const deltaAxis = this.axisValue(record.deltaLocal);
        const absAxis = Math.abs(deltaAxis);
        const offAxis = this.offAxisMagnitude(record.deltaLocal);
        const dominant = absAxis >= offAxis * SINGLE_AXIS_DOMINANCE;
        const speedAxis = Math.abs(this.axisValue(record.velocityLocal));
        if (!Number.isFinite(record.movementStartedAtMs) && absAxis >= SINGLE_START_METERS && dominant) {
            record.movementStartedAtMs = nowMs;
            record.phase = "tracking";
            record.lastReason = "decisive-swish-started";
            if (record.modality === "hand") try { cancelHandRay?.(record.handedness, "single-limb-swish-started"); } catch { }
        }
        if (!Number.isFinite(record.movementStartedAtMs))
            return false;
        const elapsed = nowMs - record.movementStartedAtMs;
        if (elapsed > SINGLE_MAX_COMMIT_MS) {
            record.phase = "idle";
            record.movementStartedAtMs = Number.NEGATIVE_INFINITY;
            record.lastReason = "swish-too-slow-reset";
            return false;
        }

        const normalCommit = absAxis >= SINGLE_COMMIT_METERS && dominant && speedAxis >= SINGLE_MIN_SPEED_MPS;
        const strongCommit = absAxis >= SINGLE_STRONG_COMMIT_METERS && dominant;
        if (!normalCommit && !strongCommit)
            return true;

        // PASS69.508 — a single Rail swipe commits as soon as it qualifies.
        // Bilateral Back promotes only after both limbs have independently crossed
        // the left-start threshold before either single reaches commit distance.
        const direction = this.directionFromDelta(deltaAxis);
        return this.commitSingle(record, direction, strongCommit, nowMs) || true;
    }

    updatePush(record, limbSample, handState, nowMs, cancelHandRay) {
        if (record.modality !== "hand" || !record.valid || !record.qualified || !limbSample?.position?.isVector3 || !handState)
            return false;
        if (record.phase === "tracking" || record.phase === "committed")
            return false;
        if (record.pushPhase === "idle") {
            record.pushPhase = "tracking";
            record.pushStartWorld.copy(limbSample.position);
            record.pushStartedAtMs = nowMs;
            return false;
        }
        if (record.pushPhase === "release-required") {
            this.worldDelta.copy(limbSample.position).sub(record.pushCommitWorld);
            const retreat = -this.worldDelta.dot(this.cameraForward);
            if (retreat >= PUSH_REARM_METERS) {
                record.pushPhase = "tracking";
                record.pushStartWorld.copy(limbSample.position);
                record.pushStartedAtMs = nowMs;
            }
            return true;
        }
        this.worldDelta.copy(limbSample.position).sub(record.pushStartWorld);
        const forward = this.worldDelta.dot(this.cameraForward);
        const lateralSq = Math.max(0, this.worldDelta.lengthSq() - forward * forward);
        const lateral = Math.sqrt(lateralSq);
        const elapsed = nowMs - record.pushStartedAtMs;
        const forwardSpeed = limbSample.velocity?.dot?.(this.cameraForward) ?? 0;
        const forwardDominant = forward > 0
            && forward >= lateral * PUSH_FORWARD_DOMINANCE;
        const commit = elapsed >= PUSH_MIN_COMMIT_MS && elapsed <= PUSH_MAX_COMMIT_MS
            && forward >= PUSH_COMMIT_METERS
            && forwardSpeed >= PUSH_MIN_SPEED_MPS
            && lateral <= PUSH_MAX_LATERAL_METERS
            && forwardDominant;
        if (!commit) {
            if (elapsed > PUSH_MAX_COMMIT_MS || forward < -0.012 || lateral > PUSH_MAX_LATERAL_METERS) {
                record.pushStartWorld.copy(limbSample.position);
                record.pushStartedAtMs = nowMs;
            }
            return false;
        }
        try { cancelHandRay?.(record.handedness, "spotlight-forward-push"); } catch { }
        const rail = this.getRailObject();
        try {
            if (typeof rail?.selectFocused === "function")
                rail.selectFocused("pass69.508-open-hand-forward-spotlight-press");
            else if (typeof rail?.selectByIndex === "function")
                rail.selectByIndex(Number(rail.getFocusedIndex?.() ?? 0));
            rail?.requestFiniteFrameWork?.("pass69.508-open-hand-forward-spotlight-press");
        }
        catch { }
        record.pushPhase = "release-required";
        record.pushCommitWorld.copy(limbSample.position);
        record.lastReason = "spotlight-forward-push-commit";
        return true;
    }

    update(limbMotion, hands, isLimbBusy, isVisibilityGestureActive, cancelHandRay, dt = 1 / 72, nowMs = performance.now()) {
        if (!this.refreshMode(nowMs) || !this.viewerInFrontStage() || !this.isLayoutSettled()) {
            this.reset(nowMs, "mode-viewer-or-layout-not-ready");
            return false;
        }
        const safeDt = finiteDt(dt);
        for (const side of SIDES) {
            const record = this.getRecord(side);
            const sample = limbMotion?.getSample?.(side) ?? null;
            const hand = findHand(hands, side);
            this.sampleRecord(
                record,
                sample,
                hand,
                safeDt,
                nowMs,
                isLimbBusy?.(side, sample?.modality) === true,
                isVisibilityGestureActive?.(side) === true,
            );
        }
        this.armSingles(nowMs);
        for (const record of this.records) {
            if (record.phase === "armed") {
                record.deltaLocal.copy(record.local).sub(record.startLocal);
                const deltaAxis = this.axisValue(record.deltaLocal);
                const absAxis = Math.abs(deltaAxis);
                const dominant = absAxis >= this.offAxisMagnitude(record.deltaLocal) * SINGLE_AXIS_DOMINANCE;
                if (absAxis >= SINGLE_START_METERS && dominant) {
                    record.phase = "tracking";
                    record.movementStartedAtMs = nowMs;
                    record.lastReason = "decisive-swish-started";
                    if (record.modality === "hand") try { cancelHandRay?.(record.handedness, "single-limb-swish-started"); } catch { }
                }
            }
        }
        const bilateralOwns = this.updateBilateral(nowMs, cancelHandRay);
        if (this.bilateralPhase === "committed" || bilateralOwns)
            return true;
        let active = false;
        const leftStartedAt = Number.isFinite(this.left.movementStartedAtMs) ? this.left.movementStartedAtMs : Number.POSITIVE_INFINITY;
        const rightStartedAt = Number.isFinite(this.right.movementStartedAtMs) ? this.right.movementStartedAtMs : Number.POSITIVE_INFINITY;
        const first = leftStartedAt <= rightStartedAt ? this.left : this.right;
        const second = first === this.left ? this.right : this.left;
        const firstWasCommitted = first.phase === "committed";
        active = this.updateSingle(first, nowMs, cancelHandRay) || active;
        const firstCommittedNow = !firstWasCommitted && first.phase === "committed";
        if (!firstCommittedNow)
            active = this.updateSingle(second, nowMs, cancelHandRay) || active;
        if (!active) {
            for (const record of this.records) {
                const sample = limbMotion?.getSample?.(record.handedness) ?? null;
                const hand = findHand(hands, record.handedness);
                active = this.updatePush(record, sample, hand, nowMs, cancelHandRay) || active;
            }
        }
        return active;
    }

    isHandRaySuppressed(handedness) {
        const record = this.getRecord(handedness);
        if (!record || record.modality !== "hand")
            return false;
        return this.bilateralPhase === "tracking"
            || record.phase === "tracking"
            || record.phase === "committed"
            || record.pushPhase === "release-required";
    }

    reset(nowMs = performance.now(), reason = "reset") {
        this.bilateralPhase = "idle";
        this.bilateralReason = reason;
        for (const record of this.records) {
            record.valid = false;
            record.qualified = false;
            record.initialized = false;
            record.velocityLocal.set(0, 0, 0);
            record.phase = "idle";
            record.movementStartedAtMs = Number.NEGATIVE_INFINITY;
            record.bilateralStartedAtMs = Number.NEGATIVE_INFINITY;
            record.committedDirection = "none";
            record.pushPhase = "idle";
            record.pushStartedAtMs = Number.NEGATIVE_INFINITY;
            record.lastReason = reason;
        }
    }

    getDiagnostics() {
        return {
            modeActive: this.modeActive,
            owner: this.owner,
            layout: this.layout,
            presenterPhase: this.presenterPhase,
            modeRevision: this.modeRevision,
            modeReason: this.lastModeReason,
            bilateral: {
                phase: this.bilateralPhase,
                reason: this.bilateralReason,
                commitAtMs: this.bilateralCommitAtMs,
            },
            limbs: this.records.map((record) => ({
                handedness: record.handedness,
                modality: record.modality,
                ownerEpoch: record.ownerEpoch,
                valid: record.valid,
                qualified: record.qualified,
                phase: record.phase,
                pushPhase: record.pushPhase,
                speedMetersPerSecond: record.velocityLocal.length(),
                committedDirection: record.committedDirection,
                lastReason: record.lastReason,
            })),
            profile: {
                semantic: "decisive-smack-swish-not-hello-wave",
                presenterRouting: "effective-immersive-or-spatial-rail-only",
                railAxis: "x",
                gridAxis: "protected-dormant-in-pass69.508",
                bilateralBack: "mixed-modality-paired-left-start-no-single-stall",
                forwardPress: "open-palm-forward-dominant-press-only",
            },
        };
    }
}
