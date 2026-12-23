import * as THREE from "three";
import { createXRSpatialLevelerIndicatorMaterial, setXRSpatialLevelerIndicatorActivity } from "./XRSpatialLevelerIndicatorMaterial.js";

export const XR_SPATIAL_WORKSPACE_HEIGHT_STATE = Object.freeze({
    LOCKED: "locked-horizontal",
    ROTATING_UP: "rotating-up",
    UNLOCKED: "unlocked-y",
    MOVING_UP: "moving-up",
    MOVING_DOWN: "moving-down",
    ROTATING_BACK: "rotating-back",
});

export const XR_SPATIAL_WORKSPACE_HEIGHT_TURN_PRESENTATION = Object.freeze({
    Z_UPRIGHT: "z-upright",
    X_ROLL_TEST: "x-roll-test",
});

export const XR_SPATIAL_WORKSPACE_HEIGHT_DEFAULTS = Object.freeze({
    minOffsetY: -0.42,
    maxOffsetY: 0.30,
    unlockDeadzoneRadians: THREE.MathUtils.degToRad(12),
    unlockAngleRadians: THREE.MathUtils.degToRad(68),
    lockReturnSeconds: 0.18,
    movementEpsilonMeters: 0.0015,
    directionDeadzoneMeters: 0.00065,
    directionIdleEpsilonMeters: 0.00004,
    visualEaseSeconds: 0.145,
    indicatorActivityFloor: 0.46,
    rotationIndicatorActivityFloor: 0.72,
    turnPresentationMode: XR_SPATIAL_WORKSPACE_HEIGHT_TURN_PRESENTATION.X_ROLL_TEST,
    handleRadius: 0.017,
    handleLength: 0.190,
    handleHitWidth: 0.260,
    handleHitHeight: 0.105,
    // Fallback pose only. SpatialCardRailKeyboardXR binds the handle to the
    // keyboard lower-deck center; X remains centered and Z remains stacked.
    handleX: 0,
    handleY: -0.2155,
    handleZ: 0.052,
    handleHitForwardOffset: 0.018,
    unlockHapticIntensity: 0.20,
    unlockHapticDurationMs: 22,
    commitHapticIntensity: 0.26,
    commitHapticDurationMs: 30,
});

const CYAN = 0x54e0ff;
const ORANGE = 0xff8a00;
const BODY = 0x132838;
const BODY_ACTIVE = 0x1d3a4d;
const DOT_GRAY = 0xaeb9bf;
const DOT_ORANGE = 0xff9f2f;
const INDICATOR_ARROW_URL = "./assets/xr/spatial-keyboard/leveler/leveler-direction-arrow-orange-rgba.png";
const INDICATOR_ROTATION_URL = "./assets/xr/spatial-keyboard/leveler/leveler-rotation-orange-rgba.png";

function clamp01(value) {
    return THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
}

function finiteNumber(value, fallback = 0) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
}

function normalizeTurnPresentationMode(value) {
    return value === XR_SPATIAL_WORKSPACE_HEIGHT_TURN_PRESENTATION.Z_UPRIGHT
        ? XR_SPATIAL_WORKSPACE_HEIGHT_TURN_PRESENTATION.Z_UPRIGHT
        : XR_SPATIAL_WORKSPACE_HEIGHT_TURN_PRESENTATION.X_ROLL_TEST;
}

function easeOutCubic(t) {
    const p = clamp01(t);
    return 1 - Math.pow(1 - p, 3);
}

function approach(current, target, dt, seconds) {
    const duration = Math.max(0.025, finiteNumber(seconds, 0.145));
    const alpha = 1 - Math.exp(-Math.max(0, finiteNumber(dt, 0)) / duration);
    return THREE.MathUtils.lerp(current, target, alpha);
}

function makeInvisibleMaterial() {
    return new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
        colorWrite: false,
    });
}

export class XRSpatialWorkspaceHeightAdjuster {
    constructor(options = {}) {
        this.options = { ...XR_SPATIAL_WORKSPACE_HEIGHT_DEFAULTS, ...(options.metrics ?? {}) };
        this.turnPresentationMode = normalizeTurnPresentationMode(this.options.turnPresentationMode);
        this.requestFiniteFrameWork = options.requestFiniteFrameWork ?? (() => {});
        this.pulse = options.pulse ?? (() => {});
        this.getHeightState = options.getHeightState ?? (() => ({ committedY: 0, previewY: 0 }));
        this.previewHeight = options.previewHeight ?? ((value) => value);
        this.commitHeight = options.commitHeight ?? ((value) => value);
        this.cancelPreview = options.cancelPreview ?? (() => 0);
        this.onHeightChanged = options.onHeightChanged ?? (() => {});
        this.isEnabled = options.isEnabled ?? (() => true);

        this.state = XR_SPATIAL_WORKSPACE_HEIGHT_STATE.LOCKED;
        this.hovered = false;
        this.accessibilityActive = false;
        this.presentationOpacity = 1;
        this.grabSourceId = null;
        this.grabControllerIndex = null;
        this.grabHandedness = "none";
        this.unlockProgress = 0;
        this.lockReturn = null;
        this.previewY = finiteNumber(this.getHeightState()?.previewY, 0);
        this.committedY = finiteNumber(this.getHeightState()?.committedY, this.previewY);
        this.unlockGripWorldY = 0;
        this.lastGripWorldY = 0;
        this.unlockHeightY = this.previewY;
        this.movementDirection = "neutral";
        this.directionAccumulatorY = 0;
        this.rotationDirection = "neutral";
        this.grabActivity = 0;
        this.grabActivityTarget = 0;
        this.rotationActivity = 0;
        this.rotationActivityTarget = 0;
        this.upActivity = 0;
        this.upActivityTarget = 0;
        this.downActivity = 0;
        this.downActivityTarget = 0;
        this.startQuaternion = new THREE.Quaternion();
        this.currentQuaternion = new THREE.Quaternion();
        this.relativeQuaternion = new THREE.Quaternion();
        this.anchorPosition = new THREE.Vector3(
            finiteNumber(this.options.handleX, 0),
            finiteNumber(this.options.handleY, 0),
            0,
        );
        this.anchorQuaternion = new THREE.Quaternion();
        this.lastLocalPitchDeltaRadians = 0;
        this.lockedRotorQuaternion = new THREE.Quaternion();
        this.zUprightRotorQuaternion = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2);
        this.xRollRotorQuaternion = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
        this.uprightRotorQuaternion = new THREE.Quaternion();
        this.rotorQuaternionScratch = new THREE.Quaternion();
        this.applyTurnPresentationModeQuaternion();
        this.dotGrayColor = new THREE.Color(DOT_GRAY);
        this.dotOrangeColor = new THREE.Color(DOT_ORANGE);
        this.dotColorScratch = new THREE.Color(DOT_GRAY);

        this.visualRoot = new THREE.Group();
        this.visualRoot.name = "SpatialCardRailWorkspaceHeightHandleVisual";
        this.visualRoot.position.copy(this.anchorPosition);
        this.visualRoot.position.z += this.options.handleZ;
        this.rotorRoot = new THREE.Group();
        this.rotorRoot.name = "SpatialCardRailWorkspaceHeightHandleRotor";
        this.visualRoot.add(this.rotorRoot);

        const geometry = new THREE.CapsuleGeometry(
            this.options.handleRadius,
            this.options.handleLength,
            5,
            18,
        );
        this.geometry = geometry;
        this.bodyMaterial = new THREE.MeshStandardMaterial({
            color: BODY,
            transparent: true,
            opacity: 1,
            emissive: 0x0b2940,
            emissiveIntensity: 0.78,
            metalness: 0.34,
            roughness: 0.31,
        });
        this.body = new THREE.Mesh(geometry, this.bodyMaterial);
        this.body.name = "SpatialCardRailWorkspaceHeightHandlePill";
        this.body.rotation.z = Math.PI / 2;
        this.body.renderOrder = 866;
        this.rotorRoot.add(this.body);

        this.glowMaterial = new THREE.MeshBasicMaterial({
            color: CYAN,
            transparent: true,
            opacity: 0.22,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            depthTest: true,
            fog: false,
            toneMapped: false,
        });
        this.glow = new THREE.Mesh(geometry, this.glowMaterial);
        this.glow.name = "SpatialCardRailWorkspaceHeightHandleGlow";
        this.glow.rotation.z = Math.PI / 2;
        this.glow.scale.set(1.16, 1, 1.16);
        this.glow.position.z = -0.003;
        this.glow.renderOrder = 867;
        this.rotorRoot.add(this.glow);

        this.gripDots = new THREE.Group();
        this.gripDots.name = "SpatialCardRailWorkspaceHeightHandleGripMarks";
        this.dotGeometry = new THREE.CircleGeometry(0.0085, 18);
        this.dotMaterial = new THREE.MeshBasicMaterial({
            color: DOT_GRAY,
            transparent: true,
            opacity: 0.82,
            depthWrite: false,
            depthTest: true,
            toneMapped: false,
        });
        for (const x of [-0.052, 0, 0.052]) {
            const dot = new THREE.Mesh(this.dotGeometry, this.dotMaterial);
            dot.position.set(x, 0, this.options.handleRadius + 0.004);
            dot.renderOrder = 868;
            this.gripDots.add(dot);
        }
        this.rotorRoot.add(this.gripDots);

        const loader = new THREE.TextureLoader();
        this.indicatorTextureLoadState = { direction: "loading", rotation: "loading" };
        const onTextureReady = (key, texture) => {
            this.indicatorTextureLoadState[key] = "ready";
            texture.needsUpdate = true;
            this.requestFiniteFrameWork(`spatial-workspace-height-handle-texture-${key}-ready`);
        };
        const onTextureError = (key) => {
            this.indicatorTextureLoadState[key] = "error";
            this.requestFiniteFrameWork(`spatial-workspace-height-handle-texture-${key}-error`);
        };
        this.directionTexture = loader.load(
            INDICATOR_ARROW_URL,
            (texture) => onTextureReady("direction", texture),
            undefined,
            () => onTextureError("direction"),
        );
        this.rotationTexture = loader.load(
            INDICATOR_ROTATION_URL,
            (texture) => onTextureReady("rotation", texture),
            undefined,
            () => onTextureError("rotation"),
        );
        this.indicatorGeometry = new THREE.PlaneGeometry(1, 1);
        this.upIndicatorMaterial = createXRSpatialLevelerIndicatorMaterial(this.directionTexture, { activity: 0, opacity: 1, visibility: 1 });
        this.downIndicatorMaterial = createXRSpatialLevelerIndicatorMaterial(this.directionTexture, { activity: 0, opacity: 1, visibility: 1 });
        this.rotationIndicatorMaterial = createXRSpatialLevelerIndicatorMaterial(this.rotationTexture, { activity: 0, opacity: 1, visibility: 0 });

        this.upIndicator = new THREE.Mesh(this.indicatorGeometry, this.upIndicatorMaterial);
        this.upIndicator.name = "SpatialCardRailWorkspaceHeightUpIndicator";
        this.upIndicator.position.set(0, 0.150, this.options.handleRadius + 0.009);
        this.upIndicator.scale.set(0.062, 0.062, 1);
        this.upIndicator.renderOrder = 869;
        this.visualRoot.add(this.upIndicator);

        this.downIndicator = new THREE.Mesh(this.indicatorGeometry, this.downIndicatorMaterial);
        this.downIndicator.name = "SpatialCardRailWorkspaceHeightDownIndicator";
        this.downIndicator.position.set(0, -0.150, this.options.handleRadius + 0.009);
        this.downIndicator.rotation.z = Math.PI;
        this.downIndicator.scale.set(0.062, 0.062, 1);
        this.downIndicator.renderOrder = 869;
        this.visualRoot.add(this.downIndicator);

        this.rotationIndicator = new THREE.Mesh(this.indicatorGeometry, this.rotationIndicatorMaterial);
        this.rotationIndicator.name = "SpatialCardRailWorkspaceHeightRotationIndicator";
        this.rotationIndicator.position.set(0.158, 0.055, this.options.handleRadius + 0.010);
        this.rotationIndicator.scale.set(0.070, 0.070, 1);
        this.rotationIndicator.renderOrder = 870;
        this.visualRoot.add(this.rotationIndicator);

        this.hitTarget = new THREE.Mesh(
            new THREE.PlaneGeometry(this.options.handleHitWidth, this.options.handleHitHeight),
            makeInvisibleMaterial(),
        );
        this.hitTarget.name = "SpatialCardRailWorkspaceHeightHandleHit";
        this.hitTarget.position.copy(this.anchorPosition);
        this.hitTarget.position.z += this.options.handleZ + this.options.handleHitForwardOffset;
        this.hitTarget.userData.jamosXRWorkspaceHeightHandle = true;

        this.applyVisualState();
    }

    applyTurnPresentationModeQuaternion() {
        const target = this.turnPresentationMode === XR_SPATIAL_WORKSPACE_HEIGHT_TURN_PRESENTATION.Z_UPRIGHT
            ? this.zUprightRotorQuaternion
            : this.xRollRotorQuaternion;
        this.uprightRotorQuaternion.copy(target);
    }

    setTurnPresentationMode(mode, reason = "runtime-mode-change") {
        const next = normalizeTurnPresentationMode(mode);
        if (next === this.turnPresentationMode)
            return true;
        if (this.isGrabActive || this.lockReturn !== null || this.state !== XR_SPATIAL_WORKSPACE_HEIGHT_STATE.LOCKED)
            return false;
        this.turnPresentationMode = next;
        this.options.turnPresentationMode = next;
        this.applyTurnPresentationModeQuaternion();
        this.applyRotorProgress(0);
        this.visualRoot.userData.jamosXRWorkspaceHeightTurnPresentationMode = next;
        this.visualRoot.userData.jamosXRWorkspaceHeightTurnPresentationReason = reason;
        this.applyVisualState();
        return true;
    }

    get isGrabActive() {
        return this.grabSourceId != null;
    }

    setAnchorPose(position, quaternion, reason = "keyboard-bottom-edge-anchor") {
        if (!position?.isVector3 || !quaternion?.isQuaternion)
            return false;
        this.anchorPosition.copy(position);
        this.anchorQuaternion.copy(quaternion).normalize();

        this.visualRoot.position.copy(this.anchorPosition);
        this.visualRoot.quaternion.copy(this.anchorQuaternion);
        this.visualRoot.translateZ(this.options.handleZ);

        this.hitTarget.position.copy(this.anchorPosition);
        this.hitTarget.quaternion.copy(this.anchorQuaternion);
        this.hitTarget.translateZ(this.options.handleZ + this.options.handleHitForwardOffset);

        this.visualRoot.userData.jamosXRWorkspaceHeightAnchorReason = reason;
        this.visualRoot.userData.jamosXRWorkspaceHeightAnchorPolicy = "PASS69.484-keyboard-bottom-edge-local-y-plus-z-stack";
        this.hitTarget.userData.jamosXRWorkspaceHeightAnchorPolicy = "PASS69.484-keyboard-bottom-edge-local-y-plus-z-stack";
        return true;
    }

    readLocalPitchDelta(context) {
        this.readQuaternion(context, this.currentQuaternion);
        // Express current grip orientation in the grab-start controller frame.
        // Then isolate quaternion twist around that frame's local X axis. Pure
        // yaw/roll no longer contributes to the unlock gesture.
        this.relativeQuaternion.copy(this.startQuaternion).invert().multiply(this.currentQuaternion).normalize();
        const twistLength = Math.hypot(this.relativeQuaternion.x, this.relativeQuaternion.w);
        if (twistLength <= 1e-7)
            return 0;
        const twistX = this.relativeQuaternion.x / twistLength;
        const twistW = this.relativeQuaternion.w / twistLength;
        const raw = 2 * Math.atan2(twistX, twistW);
        return Math.atan2(Math.sin(raw), Math.cos(raw));
    }

    getInteractionTargetDescriptor() {
        return {
            id: "spatial-card-rail-workspace-height-handle",
            kind: "spatial-workspace-height-handle",
            object: this.hitTarget,
            acceptedModalities: ["controller"],
            acceptedInteractionTypes: ["ray-hover"],
            hoverTarget: {
                id: "spatial-workspace-height-handle",
                type: "spatial-workspace-height-handle",
                source: "XRSpatialWorkspaceHeightAdjuster",
            },
            isEnabled: () => this.isEnabled() === true,
            onHoverChange: (hovered) => this.setHovered(hovered),
            onGrabStart: (context) => this.beginGrab(context),
            onGrabMove: (context) => this.updateGrab(context),
            onGrabEnd: (context) => this.endGrab(context),
            onGrabCancel: (context) => this.cancelGrab(context, "semantic-cancel"),
        };
    }

    setPresentationOpacity(value) {
        const next = clamp01(value);
        if (Math.abs(this.presentationOpacity - next) <= 0.0001)
            return false;
        this.presentationOpacity = next;
        this.visualRoot.visible = next > 0.002;
        this.applyVisualState();
        return true;
    }

    setAccessibilityActive(enabled) {
        const next = enabled === true;
        if (this.accessibilityActive === next)
            return false;
        this.accessibilityActive = next;
        this.applyVisualState();
        return true;
    }

    setHovered(hovered) {
        const next = hovered === true;
        if (this.hovered === next)
            return false;
        this.hovered = next;
        this.applyVisualState();
        return true;
    }

    contextHasGripPose(context) {
        return Number.isFinite(Number(context?.gripWorldY))
            && Number.isFinite(Number(context?.gripQuaternionX))
            && Number.isFinite(Number(context?.gripQuaternionY))
            && Number.isFinite(Number(context?.gripQuaternionZ))
            && Number.isFinite(Number(context?.gripQuaternionW));
    }

    readQuaternion(context, target = this.currentQuaternion) {
        return target.set(
            finiteNumber(context?.gripQuaternionX, 0),
            finiteNumber(context?.gripQuaternionY, 0),
            finiteNumber(context?.gripQuaternionZ, 0),
            finiteNumber(context?.gripQuaternionW, 1),
        ).normalize();
    }

    beginGrab(context = {}) {
        if (this.isEnabled() !== true || this.isGrabActive || !this.contextHasGripPose(context))
            return false;
        this.lockReturn = null;
        this.grabSourceId = String(context?.sourceId ?? `${context?.handedness ?? "none"}:${context?.controllerIndex ?? "unknown"}`);
        this.grabControllerIndex = Number.isInteger(context?.controllerIndex) ? context.controllerIndex : null;
        this.grabHandedness = context?.handedness ?? "none";
        this.readQuaternion(context, this.startQuaternion);
        this.currentQuaternion.copy(this.startQuaternion);
        const height = this.getHeightState?.() ?? {};
        this.committedY = finiteNumber(height.committedY, this.committedY);
        this.previewY = finiteNumber(height.previewY, this.committedY);
        this.unlockHeightY = this.previewY;
        this.unlockGripWorldY = finiteNumber(context?.gripWorldY, 0);
        this.lastGripWorldY = this.unlockGripWorldY;
        this.unlockProgress = 0;
        this.lastLocalPitchDeltaRadians = 0;
        this.movementDirection = "neutral";
        this.directionAccumulatorY = 0;
        this.rotationDirection = "unlocking";
        this.state = XR_SPATIAL_WORKSPACE_HEIGHT_STATE.ROTATING_UP;
        this.applyRotorProgress(0);
        this.applyVisualState();
        return true;
    }

    updateGrab(context = {}) {
        if (!this.isGrabActive || String(context?.sourceId ?? "") !== this.grabSourceId || !this.contextHasGripPose(context))
            return false;
        const pitchDelta = this.readLocalPitchDelta(context);
        this.lastLocalPitchDeltaRadians = pitchDelta;
        if (this.state === XR_SPATIAL_WORKSPACE_HEIGHT_STATE.ROTATING_UP) {
            // Preserve the proven grab-start-relative pitch input as the user's
            // physical key-turn signal. The presentation quaternion is selected
            // independently (PASS69.497 defaults to the X-roll test mode).
            const pitchMagnitude = Math.abs(pitchDelta);
            const denom = Math.max(0.001, this.options.unlockAngleRadians - this.options.unlockDeadzoneRadians);
            const progress = clamp01((pitchMagnitude - this.options.unlockDeadzoneRadians) / denom);
            this.unlockProgress = Math.max(this.unlockProgress, progress);
            this.applyRotorProgress(this.unlockProgress);
            this.applyVisualState();
            if (this.unlockProgress >= 0.999) {
                const height = this.getHeightState?.() ?? {};
                this.previewY = finiteNumber(height.previewY, this.previewY);
                this.committedY = finiteNumber(height.committedY, this.committedY);
                this.unlockGripWorldY = finiteNumber(context?.gripWorldY, this.unlockGripWorldY);
                this.lastGripWorldY = this.unlockGripWorldY;
                this.unlockHeightY = this.previewY;
                this.directionAccumulatorY = 0;
                this.rotationDirection = "neutral";
                this.state = XR_SPATIAL_WORKSPACE_HEIGHT_STATE.UNLOCKED;
                this.pulse(context, this.options.unlockHapticIntensity, this.options.unlockHapticDurationMs);
                this.applyVisualState();
            }
            return true;
        }
        if (this.state !== XR_SPATIAL_WORKSPACE_HEIGHT_STATE.UNLOCKED
            && this.state !== XR_SPATIAL_WORKSPACE_HEIGHT_STATE.MOVING_UP
            && this.state !== XR_SPATIAL_WORKSPACE_HEIGHT_STATE.MOVING_DOWN)
            return false;

        const currentGripWorldY = finiteNumber(context?.gripWorldY, this.lastGripWorldY);
        this.lastGripWorldY = currentGripWorldY;
        const deltaY = currentGripWorldY - this.unlockGripWorldY;
        const candidate = this.unlockHeightY + deltaY;
        const previousPreviewY = this.previewY;
        const applied = this.previewHeight(candidate, "controller-grip-y-preview");
        this.previewY = finiteNumber(applied, candidate);
        const appliedDeltaY = this.previewY - previousPreviewY;
        this.applyMovementDirection(appliedDeltaY);

        this.onHeightChanged(this.previewY, false, "controller-grip-y-preview");
        this.applyVisualState();
        return true;
    }

    applyMovementDirection(appliedDeltaY) {
        const delta = finiteNumber(appliedDeltaY, 0);
        const idleEpsilon = Math.max(0.000001, finiteNumber(this.options.directionIdleEpsilonMeters, 0.00004));
        const engageThreshold = Math.max(idleEpsilon, finiteNumber(this.options.directionDeadzoneMeters, 0.00065));

        // A clamped or physically stopped workspace becomes neutral immediately.
        // This preserves the PASS69.483.3 min/max behavior without requiring a
        // permanent timer or velocity sampler.
        if (Math.abs(delta) <= idleEpsilon) {
            this.directionAccumulatorY = 0;
            this.movementDirection = "neutral";
            this.state = XR_SPATIAL_WORKSPACE_HEIGHT_STATE.UNLOCKED;
            return;
        }

        const stepDirection = delta > 0 ? "up" : "down";
        if (this.movementDirection === stepDirection) {
            this.directionAccumulatorY = 0;
            this.state = stepDirection === "up"
                ? XR_SPATIAL_WORKSPACE_HEIGHT_STATE.MOVING_UP
                : XR_SPATIAL_WORKSPACE_HEIGHT_STATE.MOVING_DOWN;
            return;
        }

        if (this.movementDirection !== "neutral") {
            // Require meaningful accumulated travel before declaring a reversal.
            this.movementDirection = "neutral";
            this.directionAccumulatorY = delta;
        } else if (this.directionAccumulatorY !== 0 && Math.sign(this.directionAccumulatorY) !== Math.sign(delta)) {
            this.directionAccumulatorY = delta;
        } else {
            this.directionAccumulatorY += delta;
        }

        if (Math.abs(this.directionAccumulatorY) >= engageThreshold) {
            this.movementDirection = this.directionAccumulatorY > 0 ? "up" : "down";
            this.directionAccumulatorY = 0;
            this.state = this.movementDirection === "up"
                ? XR_SPATIAL_WORKSPACE_HEIGHT_STATE.MOVING_UP
                : XR_SPATIAL_WORKSPACE_HEIGHT_STATE.MOVING_DOWN;
            return;
        }

        this.state = XR_SPATIAL_WORKSPACE_HEIGHT_STATE.UNLOCKED;
    }

    endGrab(context = {}) {
        if (!this.isGrabActive || String(context?.sourceId ?? "") !== this.grabSourceId)
            return false;
        const wasUnlocked = this.state === XR_SPATIAL_WORKSPACE_HEIGHT_STATE.UNLOCKED
            || this.state === XR_SPATIAL_WORKSPACE_HEIGHT_STATE.MOVING_UP
            || this.state === XR_SPATIAL_WORKSPACE_HEIGHT_STATE.MOVING_DOWN;
        if (wasUnlocked) {
            const committed = this.commitHeight(this.previewY, "controller-grip-y-commit");
            this.committedY = finiteNumber(committed, this.previewY);
            this.previewY = this.committedY;
            this.onHeightChanged(this.committedY, true, "controller-grip-y-commit");
            this.pulse(context, this.options.commitHapticIntensity, this.options.commitHapticDurationMs);
        }
        this.releaseGrabIdentity();
        this.beginLockReturn("controller-grip-release");
        return true;
    }

    cancelGrab(context = {}, reason = "cancel") {
        if (!this.isGrabActive && this.state === XR_SPATIAL_WORKSPACE_HEIGHT_STATE.LOCKED)
            return false;
        const wasUnlocked = this.state === XR_SPATIAL_WORKSPACE_HEIGHT_STATE.UNLOCKED
            || this.state === XR_SPATIAL_WORKSPACE_HEIGHT_STATE.MOVING_UP
            || this.state === XR_SPATIAL_WORKSPACE_HEIGHT_STATE.MOVING_DOWN;
        if (wasUnlocked) {
            const restored = this.cancelPreview(reason);
            this.committedY = finiteNumber(restored, this.committedY);
            this.previewY = this.committedY;
            this.onHeightChanged(this.committedY, true, reason);
        }
        this.releaseGrabIdentity();
        this.beginLockReturn(reason);
        return true;
    }

    releaseGrabIdentity() {
        this.grabSourceId = null;
        this.grabControllerIndex = null;
        this.grabHandedness = "none";
    }

    beginLockReturn(reason = "lock-return") {
        const from = clamp01(this.unlockProgress);
        if (from <= 0.0001) {
            this.unlockProgress = 0;
            this.state = XR_SPATIAL_WORKSPACE_HEIGHT_STATE.LOCKED;
            this.applyRotorProgress(0);
            this.applyVisualState();
            return;
        }
        this.rotationDirection = "locking";
        this.movementDirection = "neutral";
        this.directionAccumulatorY = 0;
        this.state = XR_SPATIAL_WORKSPACE_HEIGHT_STATE.ROTATING_BACK;
        this.lockReturn = {
            elapsed: 0,
            duration: Math.max(0.05, this.options.lockReturnSeconds),
            from,
            reason,
        };
        this.requestFiniteFrameWork(`spatial-workspace-height-handle-lock:${reason}`);
        this.applyVisualState();
    }

    hasActiveFrameWork() {
        const visualSettling = Math.abs(this.grabActivity - this.grabActivityTarget) > 0.01
            || Math.abs(this.rotationActivity - this.rotationActivityTarget) > 0.01
            || Math.abs(this.upActivity - this.upActivityTarget) > 0.01
            || Math.abs(this.downActivity - this.downActivityTarget) > 0.01;
        return this.lockReturn !== null || visualSettling;
    }

    update(dt) {
        let changed = false;
        const transition = this.lockReturn;
        if (transition) {
            transition.elapsed += Math.max(0, Math.min(finiteNumber(dt, 0), 0.1));
            const p = clamp01(transition.elapsed / transition.duration);
            this.unlockProgress = THREE.MathUtils.lerp(transition.from, 0, easeOutCubic(p));
            this.applyRotorProgress(this.unlockProgress);
            changed = true;
            if (p >= 1) {
                this.lockReturn = null;
                this.unlockProgress = 0;
                this.rotationDirection = "neutral";
                this.state = XR_SPATIAL_WORKSPACE_HEIGHT_STATE.LOCKED;
                this.applyRotorProgress(0);
            }
        }

        const dtSafe = Math.max(0, Math.min(finiteNumber(dt, 0), 0.1));
        const seconds = this.options.visualEaseSeconds;
        const nextGrab = approach(this.grabActivity, this.grabActivityTarget, dtSafe, seconds);
        const nextRotation = approach(this.rotationActivity, this.rotationActivityTarget, dtSafe, seconds);
        const nextUp = approach(this.upActivity, this.upActivityTarget, dtSafe, seconds);
        const nextDown = approach(this.downActivity, this.downActivityTarget, dtSafe, seconds);
        if (Math.abs(nextGrab - this.grabActivity) > 0.0001
            || Math.abs(nextRotation - this.rotationActivity) > 0.0001
            || Math.abs(nextUp - this.upActivity) > 0.0001
            || Math.abs(nextDown - this.downActivity) > 0.0001) {
            this.grabActivity = nextGrab;
            this.rotationActivity = nextRotation;
            this.upActivity = nextUp;
            this.downActivity = nextDown;
            changed = true;
        }

        this.applyInterpolatedVisuals();
        if (changed) this.applyVisualState(false);
        return changed;
    }

    applyRotorProgress(progress) {
        const p = clamp01(progress);
        // One semantic key-turn path, selectable presentation axis. The body is
        // authored horizontal; rotorRoot interpolates to the selected test pose.
        this.rotorQuaternionScratch.slerpQuaternions(
            this.lockedRotorQuaternion,
            this.uprightRotorQuaternion,
            p,
        );
        this.rotorRoot.quaternion.copy(this.rotorQuaternionScratch);
    }

    requestVisualSettle(reason = "visual-state") {
        if (this.hasActiveFrameWork())
            this.requestFiniteFrameWork(`spatial-workspace-height-handle-vfx:${reason}`);
    }

    applyInterpolatedVisuals() {
        this.dotColorScratch.copy(this.dotGrayColor).lerp(this.dotOrangeColor, clamp01(this.grabActivity));
        this.dotMaterial.color.copy(this.dotColorScratch);
        this.dotMaterial.opacity = THREE.MathUtils.lerp(0.72, 1.0, clamp01(this.grabActivity)) * this.presentationOpacity;

        const movingUp = this.state === XR_SPATIAL_WORKSPACE_HEIGHT_STATE.MOVING_UP;
        const movingDown = this.state === XR_SPATIAL_WORKSPACE_HEIGHT_STATE.MOVING_DOWN;
        const rotating = this.state === XR_SPATIAL_WORKSPACE_HEIGHT_STATE.ROTATING_UP
            || this.state === XR_SPATIAL_WORKSPACE_HEIGHT_STATE.ROTATING_BACK;
        const directionFloor = clamp01(this.options.indicatorActivityFloor);
        const rotationFloor = clamp01(this.options.rotationIndicatorActivityFloor);
        const visibleUpActivity = movingUp ? Math.max(this.upActivity, directionFloor) : this.upActivity;
        const visibleDownActivity = movingDown ? Math.max(this.downActivity, directionFloor) : this.downActivity;
        const visibleRotationActivity = rotating ? Math.max(this.rotationActivity, rotationFloor) : this.rotationActivity;

        setXRSpatialLevelerIndicatorActivity(this.upIndicatorMaterial, visibleUpActivity, this.presentationOpacity, 1);
        setXRSpatialLevelerIndicatorActivity(this.downIndicatorMaterial, visibleDownActivity, this.presentationOpacity, 1);
        setXRSpatialLevelerIndicatorActivity(
            this.rotationIndicatorMaterial,
            visibleRotationActivity,
            this.presentationOpacity,
            rotating ? 1 : 0,
        );

        const rotationSign = this.rotationDirection === "locking" ? -1 : 1;
        this.rotationIndicator.scale.x = rotationSign * 0.070;
        this.rotationIndicator.scale.y = 0.070;
    }

    applyVisualState(requestSettle = true) {
        const grabbed = this.isGrabActive;
        const rotating = this.state === XR_SPATIAL_WORKSPACE_HEIGHT_STATE.ROTATING_UP
            || this.state === XR_SPATIAL_WORKSPACE_HEIGHT_STATE.ROTATING_BACK;
        const movingUp = this.state === XR_SPATIAL_WORKSPACE_HEIGHT_STATE.MOVING_UP;
        const movingDown = this.state === XR_SPATIAL_WORKSPACE_HEIGHT_STATE.MOVING_DOWN;
        const active = grabbed || rotating;

        this.grabActivityTarget = grabbed ? 1 : 0;
        this.rotationActivityTarget = rotating ? 1 : 0;
        this.upActivityTarget = movingUp ? 1 : 0;
        this.downActivityTarget = movingDown ? 1 : 0;

        // Keep the proven cyan body language. Orange is reserved for semantic
        // action cues: ownership dots, rotation, and movement direction.
        this.glowMaterial.color.setHex(CYAN);
        const glowOpacity = movingUp || movingDown
            ? 0.64
            : this.state === XR_SPATIAL_WORKSPACE_HEIGHT_STATE.UNLOCKED
                ? 0.54
                : active
                    ? 0.40 + (this.unlockProgress * 0.14)
                    : this.hovered
                        ? 0.36
                        : 0.22;
        this.glowMaterial.opacity = glowOpacity * this.presentationOpacity;
        this.bodyMaterial.opacity = this.presentationOpacity;
        this.bodyMaterial.color.setHex(active ? BODY_ACTIVE : BODY);
        this.bodyMaterial.emissive.setHex(active ? 0x0f5575 : 0x0b2940);
        this.bodyMaterial.emissiveIntensity = active ? 1.10 : this.hovered ? 0.96 : 0.78;

        this.applyInterpolatedVisuals();
        if (requestSettle) this.requestVisualSettle(this.state);

        this.visualRoot.userData.jamosXRWorkspaceHeightState = this.state;
        this.visualRoot.userData.jamosXRWorkspaceHeightUnlockProgress = this.unlockProgress;
        this.visualRoot.userData.jamosXRWorkspaceHeightMovementDirection = this.movementDirection;
        this.visualRoot.userData.jamosXRWorkspaceHeightRotationDirection = this.rotationDirection;
        this.visualRoot.userData.jamosXRWorkspaceHeightGrabActivity = this.grabActivity;
        this.visualRoot.userData.jamosXRWorkspaceHeightTurnPresentationMode = this.turnPresentationMode;
        this.visualRoot.userData.jamosXRWorkspaceHeightDirectionalVFX = "pass69.497-readable-gray-to-orange-unlit-rgba-with-independent-visibility";
    }

    resetSession(reason = "xr-session-reset") {
        if (this.isGrabActive || this.state !== XR_SPATIAL_WORKSPACE_HEIGHT_STATE.LOCKED)
            this.cancelGrab({ sourceId: this.grabSourceId }, `${reason}:cancel-active`);
        this.lockReturn = null;
        this.unlockProgress = 0;
        this.lastLocalPitchDeltaRadians = 0;
        this.movementDirection = "neutral";
        this.directionAccumulatorY = 0;
        this.rotationDirection = "neutral";
        this.grabActivity = this.grabActivityTarget = 0;
        this.rotationActivity = this.rotationActivityTarget = 0;
        this.upActivity = this.upActivityTarget = 0;
        this.downActivity = this.downActivityTarget = 0;
        this.state = XR_SPATIAL_WORKSPACE_HEIGHT_STATE.LOCKED;
        const committed = this.commitHeight(0, reason);
        this.committedY = finiteNumber(committed, 0);
        this.previewY = this.committedY;
        this.onHeightChanged(this.committedY, true, reason);
        this.applyRotorProgress(0);
        this.applyVisualState();
        return this.committedY;
    }

    getDiagnostics() {
        const height = this.getHeightState?.() ?? {};
        return Object.freeze({
            state: this.state,
            activeSourceId: this.grabSourceId,
            handedness: this.grabHandedness,
            controllerIndex: this.grabControllerIndex,
            unlockProgress: this.unlockProgress,
            unlockAngleDegrees: THREE.MathUtils.radToDeg(this.options.unlockAngleRadians),
            unlockGestureAxis: "grab-start-local-x-pitch-only",
            localPitchDeltaDegrees: THREE.MathUtils.radToDeg(this.lastLocalPitchDeltaRadians),
            turnPresentationMode: this.turnPresentationMode,
            visualUnlockAxis: this.turnPresentationMode === XR_SPATIAL_WORKSPACE_HEIGHT_TURN_PRESENTATION.X_ROLL_TEST
                ? "keyboard-local-x-quaternion-roll-test"
                : "keyboard-local-z-quaternion-key-turn",
            visualUnlockPose: this.turnPresentationMode === XR_SPATIAL_WORKSPACE_HEIGHT_TURN_PRESENTATION.X_ROLL_TEST
                ? "horizontal-locked-to-x-axis-90deg-roll-test"
                : "horizontal-locked-to-upright-unlocked",
            visualUnlockDriver: "grab-start-local-x-pitch-progress",
            originalZTurnModePreserved: true,
            rotationDirection: this.rotationDirection,
            movementDirection: this.movementDirection,
            anchorPolicy: "keyboard-bottom-edge-centered-x-plus-local-z-stack",
            anchorLocal: Object.freeze({
                x: this.anchorPosition.x,
                y: this.anchorPosition.y,
                z: this.anchorPosition.z,
                visualZOffset: finiteNumber(this.options.handleZ, 0),
                hitForwardOffset: finiteNumber(this.options.handleHitForwardOffset, 0),
            }),
            committedOffsetY: finiteNumber(height.committedY, this.committedY),
            previewOffsetY: finiteNumber(height.previewY, this.previewY),
            minOffsetY: finiteNumber(height.minY, this.options.minOffsetY),
            maxOffsetY: finiteNumber(height.maxY, this.options.maxOffsetY),
            movementAxis: "world-y-only",
            movementDirectionEngageMeters: finiteNumber(this.options.directionDeadzoneMeters, 0.00065),
            movementDirectionIdleMeters: finiteNumber(this.options.directionIdleEpsilonMeters, 0.00004),
            triggerMovesWorkspace: false,
            squeezeGripRequired: true,
            persistence: "xr-session-local",
            indicatorPolicy: "dots=grab;rotation=turning-visible-immediately;arrows=accumulated-movement;gray=inactive;authored-orange=active",
            indicatorTextureLoadState: Object.freeze({ ...this.indicatorTextureLoadState }),
            indicatorVisibilityActivityDecoupled: true,
            idleFrameWork: false,
            hasActiveFrameWork: this.hasActiveFrameWork(),
        });
    }

    dispose() {
        this.releaseGrabIdentity();
        this.lockReturn = null;
        try { this.bodyMaterial?.dispose?.(); } catch {}
        try { this.glowMaterial?.dispose?.(); } catch {}
        try { this.dotMaterial?.dispose?.(); } catch {}
        try { this.dotGeometry?.dispose?.(); } catch {}
        try { this.upIndicatorMaterial?.dispose?.(); } catch {}
        try { this.downIndicatorMaterial?.dispose?.(); } catch {}
        try { this.rotationIndicatorMaterial?.dispose?.(); } catch {}
        try { this.indicatorGeometry?.dispose?.(); } catch {}
        try { this.directionTexture?.dispose?.(); } catch {}
        try { this.rotationTexture?.dispose?.(); } catch {}
        try { this.hitTarget?.material?.dispose?.(); } catch {}
        try { this.hitTarget?.geometry?.dispose?.(); } catch {}
        try { this.geometry?.dispose?.(); } catch {}
    }
}
