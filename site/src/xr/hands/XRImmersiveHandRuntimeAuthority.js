import * as THREE from "three";
import { defaultXRInteractionTargetRegistry } from "../../XRInteractionTargets.js";
import { XRHandJointSampler } from "./XRHandJointSampler.js";
import { XRPhysicalPokeSystem } from "./XRPhysicalPokeSystem.js";
import { XRImmersiveCardRailHandInteraction } from "./XRImmersiveCardRailHandInteraction.js";
import { XRHolographicHandRenderer } from "./XRHolographicHandRenderer.js";
import { XRHandSprawlGestureResolver, XR_HAND_MANUAL_SPRAWL_CONTACT, XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE, XR_HAND_SPRAWL_GESTURE_PHASE } from "./XRHandSprawlGestureResolver.js";
import { XRHandSurfaceProxyRig, XR_HAND_SURFACE_PROXY_KIND, XR_SURFACE_PROXY_CONTACT, XR_SURFACE_PROXY_ELIGIBILITY } from "./XRHandSurfaceProxyRig.js";
import { XRWristControlPresenter } from "./XRWristControlPresenter.js";
import { XRHandPresentationAuthority, XR_HAND_ENTRY_MATERIALIZATION_POLICY } from "./XRHandPresentationAuthority.js";
import { XRHandMaterializationEffect } from "./XRHandMaterializationEffect.js";
import { XRHandDematerializationEffect } from "./XRHandDematerializationEffect.js";
import { XRHandRayPointerSystem, XR_HAND_RAY_INTERACTION_TYPE, XR_HAND_RAIL_GESTURE_INTERACTION_TYPE, XR_HAND_ABOUT_ARC_GESTURE_INTERACTION_TYPE, XR_HAND_RAY_PARTICIPATION } from "./XRHandRayPointerSystem.js";
import { XRAboutArcHandGestureResolver, XR_ABOUT_ARC_HAND_GESTURE_PHASE } from "./XRAboutArcHandGestureResolver.js";
import { XRIndexAimResolver } from "./XRIndexAimResolver.js";
import { XRStructuralPointerFrameResolver } from "./XRStructuralPointerFrameResolver.js";
import { XRHandPointerLifecycleAuthority } from "./XRHandPointerLifecycleAuthority.js";
import { XRHandConfirmGestureResolver } from "./XRHandConfirmGestureResolver.js";
import { XRImmersiveCardRailGestureSystem } from "./XRImmersiveCardRailGestureSystem.js";
import { XRHandGrabDragSystem } from "./XRHandGrabDragSystem.js";
import { XRPerSideLimbMotionAuthority } from "./XRPerSideLimbMotionAuthority.js";
import { XRImmersiveLimbNavigationGestureResolver } from "./XRImmersiveLimbNavigationGestureResolver.js";
import { XR_HAND_DISTANCE_POINTER_POLICY } from "./XRHandDistancePointerPolicy.js";
import { XR_HAND_VOXEL_CERTIFICATION_MODE } from "./XRHandVoxelCertificationPresenter.js";
import { resolveXRHandControllerCoexistence } from "./XRHandControllerCoexistencePolicy.js";

const IMMERSIVE_CARD_HAND_TYPE = "immersive-card-hand";
const DIRECT_POKE_TYPE = "direct-poke";
const SHARED_BOTTOM_IDS = new Set(["accessibility", "operatingInstructions", "switchGrid", "switchRail", "immersiveRail", "spatialRail", "back"]);
const EMPTY_ROOTS = Object.freeze([]);
const RESTRICTED_GESTURE_AIM_POINTER_STATE = Object.freeze({ phase: "extended" });

const MANUAL_SPRAWL_DEBUG_OPACITY_BY_CONTACT_PHASE = Object.freeze({
    [XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.CLEAR]: 0.18,
    [XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.CONTACT]: 0.46,
    [XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.HELD]: 0.78,
});
const MANUAL_SPRAWL_DEBUG_BASE_COLOR = Object.freeze({
    [XR_HAND_MANUAL_SPRAWL_CONTACT.THENAR_PROMINENCE]: 0x4fb6ff,
    [XR_HAND_MANUAL_SPRAWL_CONTACT.INDEX_PROXIMAL_SIDE]: 0xff8a00,
});
const MANUAL_SPRAWL_DEBUG_PRIMED_PHASES = new Set([
    XR_HAND_SPRAWL_GESTURE_PHASE.SPRAWL_PRIMED,
    XR_HAND_SPRAWL_GESTURE_PHASE.SPRAWL_ARMED,
]);

export const XR_HAND_MANUAL_PRESENTATION_COMMAND_LANE_PHASE = Object.freeze({
    DORMANT: "dormant",
    OWNED: "owned",
});

const XR_HAND_DEBUG_PRESENTATION_PHASE = Object.freeze({
    DORMANT: "dormant",
    ACTIVE: "active",
});

export const XR_HAND_SESSION_PRESENTATION_PHASE = Object.freeze({
    INACTIVE: "inactive",
    ACTIVE: "active",
    SUSPENDED: "suspended",
    RESUMING: "resuming",
});

export const XR_HAND_SESSION_PRESENTATION_EVENT = Object.freeze({
    SESSION_STARTED: "session-started",
    XR_VISIBILITY_SUSPENDED: "xr-visibility-suspended",
    XR_VISIBILITY_RESTORED: "xr-visibility-restored",
    PRESENTATION_RESUMED: "presentation-resumed",
    SESSION_STOPPED: "session-stopped",
});

const XR_HAND_SESSION_PRESENTATION_TRANSITIONS = Object.freeze({
    [XR_HAND_SESSION_PRESENTATION_PHASE.INACTIVE]: Object.freeze({
        [XR_HAND_SESSION_PRESENTATION_EVENT.SESSION_STARTED]: XR_HAND_SESSION_PRESENTATION_PHASE.ACTIVE,
    }),
    [XR_HAND_SESSION_PRESENTATION_PHASE.ACTIVE]: Object.freeze({
        [XR_HAND_SESSION_PRESENTATION_EVENT.XR_VISIBILITY_SUSPENDED]: XR_HAND_SESSION_PRESENTATION_PHASE.SUSPENDED,
        [XR_HAND_SESSION_PRESENTATION_EVENT.SESSION_STOPPED]: XR_HAND_SESSION_PRESENTATION_PHASE.INACTIVE,
    }),
    [XR_HAND_SESSION_PRESENTATION_PHASE.SUSPENDED]: Object.freeze({
        [XR_HAND_SESSION_PRESENTATION_EVENT.XR_VISIBILITY_RESTORED]: XR_HAND_SESSION_PRESENTATION_PHASE.RESUMING,
        [XR_HAND_SESSION_PRESENTATION_EVENT.SESSION_STOPPED]: XR_HAND_SESSION_PRESENTATION_PHASE.INACTIVE,
    }),
    [XR_HAND_SESSION_PRESENTATION_PHASE.RESUMING]: Object.freeze({
        [XR_HAND_SESSION_PRESENTATION_EVENT.PRESENTATION_RESUMED]: XR_HAND_SESSION_PRESENTATION_PHASE.ACTIVE,
        [XR_HAND_SESSION_PRESENTATION_EVENT.XR_VISIBILITY_SUSPENDED]: XR_HAND_SESSION_PRESENTATION_PHASE.SUSPENDED,
        [XR_HAND_SESSION_PRESENTATION_EVENT.SESSION_STOPPED]: XR_HAND_SESSION_PRESENTATION_PHASE.INACTIVE,
    }),
});

const XR_HAND_SESSION_VISIBILITY_EVENT = Object.freeze({
    visible: XR_HAND_SESSION_PRESENTATION_EVENT.XR_VISIBILITY_RESTORED,
    "visible-blurred": XR_HAND_SESSION_PRESENTATION_EVENT.XR_VISIBILITY_SUSPENDED,
    hidden: XR_HAND_SESSION_PRESENTATION_EVENT.XR_VISIBILITY_SUSPENDED,
});

const XR_CONTROLLER_PHYSICAL_PRESENTATION_EVENT = Object.freeze({
    ENSURE_MATERIALIZED: "ensure-materialized",
    OBSERVE_ONLY: "observe-only",
});

const XR_CONTROLLER_PHYSICAL_PRESENTATION_EVENT_BY_STATE = Object.freeze({
    "pickup-candidate": XR_CONTROLLER_PHYSICAL_PRESENTATION_EVENT.ENSURE_MATERIALIZED,
    held: XR_CONTROLLER_PHYSICAL_PRESENTATION_EVENT.ENSURE_MATERIALIZED,
    "release-candidate": XR_CONTROLLER_PHYSICAL_PRESENTATION_EVENT.OBSERVE_ONLY,
    released: XR_CONTROLLER_PHYSICAL_PRESENTATION_EVENT.OBSERVE_ONLY,
    unknown: XR_CONTROLLER_PHYSICAL_PRESENTATION_EVENT.OBSERVE_ONLY,
});

const PROFILE = Object.freeze({
    spatialCard: Object.freeze({
        regionRadiusMeters: 1.75,
        proximityMeters: 0.040,
        contactPaddingMeters: 0.003,
        pressDepthMeters: 0.006,
        releaseMeters: 0.022,
        behindReleaseMeters: 0.040,
        lateralPaddingMeters: 0.008,
        minApproachSpeedMetersPerSecond: 0.012,
        priority: 18,
    }),
    spatialAction: Object.freeze({
        regionRadiusMeters: 1.75,
        proximityMeters: 0.032,
        contactPaddingMeters: 0.0025,
        pressDepthMeters: 0.0045,
        releaseMeters: 0.018,
        behindReleaseMeters: 0.032,
        lateralPaddingMeters: 0.005,
        minApproachSpeedMetersPerSecond: 0.010,
        priority: 84,
    }),
    keyboardKey: Object.freeze({
        regionRadiusMeters: 0.95,
        proximityMeters: 0.032,
        contactPaddingMeters: 0.002,
        pressDepthMeters: 0.0045,
        releaseMeters: 0.018,
        behindReleaseMeters: 0.030,
        lateralPaddingMeters: 0.004,
        minApproachSpeedMetersPerSecond: 0.010,
        priority: 70,
    }),
    keyboardSearch: Object.freeze({
        regionRadiusMeters: 0.62,
        proximityMeters: 0.032,
        contactPaddingMeters: 0.0025,
        pressDepthMeters: 0.0045,
        releaseMeters: 0.018,
        behindReleaseMeters: 0.030,
        lateralPaddingMeters: 0.005,
        minApproachSpeedMetersPerSecond: 0.010,
        priority: 80,
    }),
    keyboardTheme: Object.freeze({
        regionRadiusMeters: 0.26,
        proximityMeters: 0.030,
        contactPaddingMeters: 0.0025,
        pressDepthMeters: 0.004,
        releaseMeters: 0.017,
        behindReleaseMeters: 0.028,
        lateralPaddingMeters: 0.004,
        minApproachSpeedMetersPerSecond: 0.009,
        priority: 78,
    }),
    sharedBottom: Object.freeze({
        regionRadiusMeters: 0.55,
        proximityMeters: 0.040,
        contactPaddingMeters: 0.003,
        pressDepthMeters: 0.006,
        releaseMeters: 0.020,
        behindReleaseMeters: 0.040,
        lateralPaddingMeters: 0.008,
        minApproachSpeedMetersPerSecond: 0.010,
        priority: 56,
        allowHiddenInteractionProxy: true,
    }),
    spatialBottom: Object.freeze({
        regionRadiusMeters: 0.34,
        proximityMeters: 0.035,
        contactPaddingMeters: 0.0025,
        pressDepthMeters: 0.005,
        releaseMeters: 0.020,
        behindReleaseMeters: 0.034,
        lateralPaddingMeters: 0.006,
        minApproachSpeedMetersPerSecond: 0.010,
        priority: 52,
        allowHiddenInteractionProxy: true,
    }),
    projectFolder: Object.freeze({
        regionRadiusMeters: 0.40,
        proximityMeters: 0.045,
        contactPaddingMeters: 0.004,
        pressDepthMeters: 0.006,
        releaseMeters: 0.022,
        behindReleaseMeters: 0.045,
        lateralPaddingMeters: 0.010,
        minApproachSpeedMetersPerSecond: 0.010,
        priority: 137,
        allowHiddenInteractionProxy: true,
    }),
    projectMediaSurface: Object.freeze({
        regionRadiusMeters: 1.10,
        proximityMeters: 0.040,
        contactPaddingMeters: 0.003,
        pressDepthMeters: 0.006,
        releaseMeters: 0.022,
        behindReleaseMeters: 0.040,
        lateralPaddingMeters: 0.008,
        minApproachSpeedMetersPerSecond: 0.010,
        priority: 108,
    }),
    projectMediaControl: Object.freeze({
        regionRadiusMeters: 0.95,
        proximityMeters: 0.034,
        contactPaddingMeters: 0.0025,
        pressDepthMeters: 0.0045,
        releaseMeters: 0.018,
        behindReleaseMeters: 0.032,
        lateralPaddingMeters: 0.005,
        minApproachSpeedMetersPerSecond: 0.009,
        priority: 145,
    }),
    projectVideoScaleControl: Object.freeze({
        regionRadiusMeters: 0.45,
        proximityMeters: 0.034,
        contactPaddingMeters: 0.0025,
        pressDepthMeters: 0.0045,
        releaseMeters: 0.018,
        behindReleaseMeters: 0.032,
        lateralPaddingMeters: 0.005,
        minApproachSpeedMetersPerSecond: 0.009,
        priority: 150,
        allowHiddenInteractionProxy: true,
    }),
    contactWebSnapshotSurface: Object.freeze({
        regionRadiusMeters: 0.85,
        proximityMeters: 0.040,
        contactPaddingMeters: 0.004,
        pressDepthMeters: 0.006,
        releaseMeters: 0.030,
        behindReleaseMeters: 0.045,
        lateralPaddingMeters: 0.010,
        minApproachSpeedMetersPerSecond: 0.008,
        priority: 108,
    }),
    contactWebSnapshotControl: Object.freeze({
        regionRadiusMeters: 0.85,
        proximityMeters: 0.036,
        contactPaddingMeters: 0.003,
        pressDepthMeters: 0.005,
        releaseMeters: 0.022,
        behindReleaseMeters: 0.038,
        lateralPaddingMeters: 0.008,
        minApproachSpeedMetersPerSecond: 0.008,
        priority: 176,
    }),
    projectMoreMenuIcon: Object.freeze({
        regionRadiusMeters: 0.70,
        proximityMeters: 0.035,
        contactPaddingMeters: 0.0025,
        pressDepthMeters: 0.005,
        releaseMeters: 0.020,
        behindReleaseMeters: 0.034,
        lateralPaddingMeters: 0.006,
        minApproachSpeedMetersPerSecond: 0.009,
        priority: 155,
    }),
    generalControl: Object.freeze({
        regionRadiusMeters: 0.85,
        proximityMeters: 0.036,
        contactPaddingMeters: 0.003,
        pressDepthMeters: 0.005,
        releaseMeters: 0.022,
        behindReleaseMeters: 0.038,
        lateralPaddingMeters: 0.007,
        minApproachSpeedMetersPerSecond: 0.008,
        allowHiddenInteractionProxy: true,
    }),
    panelControl: Object.freeze({
        regionRadiusMeters: 1.10,
        proximityMeters: 0.038,
        contactPaddingMeters: 0.003,
        pressDepthMeters: 0.005,
        releaseMeters: 0.024,
        behindReleaseMeters: 0.040,
        lateralPaddingMeters: 0.008,
        minApproachSpeedMetersPerSecond: 0.008,
        allowHiddenInteractionProxy: true,
    }),
    panelSurface: Object.freeze({
        regionRadiusMeters: 1.30,
        proximityMeters: 0.040,
        contactPaddingMeters: 0.004,
        pressDepthMeters: 0.006,
        releaseMeters: 0.028,
        behindReleaseMeters: 0.045,
        lateralPaddingMeters: 0.010,
        minApproachSpeedMetersPerSecond: 0.006,
        allowHiddenInteractionProxy: true,
        activateOnPress: false,
    }),
    scrollSurface: Object.freeze({
        regionRadiusMeters: 1.30,
        proximityMeters: 0.042,
        contactPaddingMeters: 0.004,
        pressDepthMeters: 0.006,
        releaseMeters: 0.032,
        behindReleaseMeters: 0.048,
        lateralPaddingMeters: 0.010,
        minApproachSpeedMetersPerSecond: 0.006,
        allowHiddenInteractionProxy: true,
    }),
    workspaceHeightHandle: Object.freeze({
        regionRadiusMeters: 0.42,
        proximityMeters: 0.042,
        contactPaddingMeters: 0.003,
        pressDepthMeters: 0.005,
        releaseMeters: 0.024,
        behindReleaseMeters: 0.040,
        lateralPaddingMeters: 0.008,
        minApproachSpeedMetersPerSecond: 0.006,
        priority: 170,
        activateOnPress: false,
    }),
    aboutArcControl: Object.freeze({
        regionRadiusMeters: 0.72,
        proximityMeters: 0.040,
        contactPaddingMeters: 0.003,
        pressDepthMeters: 0.006,
        releaseMeters: 0.022,
        behindReleaseMeters: 0.040,
        lateralPaddingMeters: 0.008,
        minApproachSpeedMetersPerSecond: 0.009,
        // Every Arc pill/card uses the same direct-touch priority so physical
        // proximity, not authored controller priority, resolves overlapping touch.
        priority: 128,
    }),
});

function appendUnique(array, value) {
    if (!array.includes(value))
        array.push(value);
}

function controlIdFromTargetId(id, prefix) {
    const text = String(id ?? "");
    return text.startsWith(prefix) ? text.slice(prefix.length) : "";
}

function sourceKey(context = {}) {
    return `${context.sourceKind ?? "unknown"}:${context.sourceId ?? context.handedness ?? "none"}`;
}

function createHandLaneRecord(handedness) {
    return {
        handedness,
        active: false,
        interactionArmed: false,
        manualPresentationCommandPhase: XR_HAND_MANUAL_PRESENTATION_COMMAND_LANE_PHASE.DORMANT,
        sourceRef: null,
        ownerEpoch: -1,
        transitionCount: 0,
        lastTransitionAtMs: 0,
        lastReason: "init",
    };
}

export class XRImmersiveHandRuntimeAuthority {
    constructor({ renderer, scene, input, arbiter, gestureContext = {}, wristControlContext = {}, entryMaterializationPolicy = XR_HAND_ENTRY_MATERIALIZATION_POLICY.SCENE_ENTRY }) {
        this.renderer = renderer;
        this.scene = scene;
        this.input = input;
        this.arbiter = arbiter;
        this.registry = defaultXRInteractionTargetRegistry;
        this.sampler = new XRHandJointSampler();
        this.poke = new XRPhysicalPokeSystem();
        this.handGrab = new XRHandGrabDragSystem();
        this.limbMotion = new XRPerSideLimbMotionAuthority();
        this.immersiveCards = new XRImmersiveCardRailHandInteraction();
        this.handMaterializationEffect = new XRHandMaterializationEffect();
        this.handDematerializationEffect = new XRHandDematerializationEffect();
        this.handPresentation = new XRHandPresentationAuthority({
            materializationEffect: this.handMaterializationEffect,
            dematerializationEffect: this.handDematerializationEffect,
        });
        this.entryMaterializationPolicy = entryMaterializationPolicy;
        this.handSurfaceProxyRig = new XRHandSurfaceProxyRig({ scene });
        this.handSprawlGesture = new XRHandSprawlGestureResolver({ surfaceProxyRig: this.handSurfaceProxyRig });
        this.wristControlPresenter = new XRWristControlPresenter({
            scene,
            surfaceProxyRig: this.handSurfaceProxyRig,
            onModeSelected: wristControlContext.onModeSelected ?? wristControlContext.onARVRAction,
            getCurrentMode: wristControlContext.getCurrentMode,
        });
        this.surfaceProxyEvents = [];
        this.manualSprawlContactDebug = this.createManualSprawlContactDebug(scene);
        this.debugPresentationPhase = XR_HAND_DEBUG_PRESENTATION_PHASE.DORMANT;
        this.holographicHands = new XRHolographicHandRenderer({
            scene,
            presentationAuthority: this.handPresentation,
        });
        this.indexAim = new XRIndexAimResolver();
        this.structuralPointerFrame = new XRStructuralPointerFrameResolver({ scene });
        this.pointerLifecycle = new XRHandPointerLifecycleAuthority();
        this.confirmGesture = new XRHandConfirmGestureResolver();
        this.handRay = new XRHandRayPointerSystem({ scene });
        this.handDistancePointerPolicy = XR_HAND_DISTANCE_POINTER_POLICY;
        this.pointerSettingsListener = (event) => this.applyPointerSettingsIntent(event?.detail);
        globalThis.addEventListener?.("jamos:xr-authored-settings-control-intent", this.pointerSettingsListener);
        this.pointerStateRequestListener = () => this.publishPointerSettingsState(true);
        globalThis.addEventListener?.("jamos:xr-hand-pointer-state-request", this.pointerStateRequestListener);
        this.pointerPublishedState = "";
        this.aboutArcGesture = new XRAboutArcHandGestureResolver();
        this.gestures = new XRImmersiveCardRailGestureSystem({
            renderer,
            getPresenterOwner: gestureContext.getPresenterOwner,
            getLayout: gestureContext.getLayout,
            getFrontStageRoot: gestureContext.getFrontStageRoot,
            getRail: gestureContext.getRail,
            isBackAvailable: gestureContext.isBackAvailable,
            performBack: gestureContext.performBack,
        });
        this.limbNavigationGestures = new XRImmersiveLimbNavigationGestureResolver({
            renderer,
            getPresenterOwner: gestureContext.getPresenterOwner,
            getLayout: gestureContext.getLayout,
            getFrontStageRoot: gestureContext.getFrontStageRoot,
            getRail: gestureContext.getRail,
            isBackAvailable: gestureContext.isBackAvailable,
            performBack: gestureContext.performBack,
        });
        this.session = null;
        this.events = [];
        this.sourceScratch = [];
        this.sourceSeen = new Set();
        this.augmentedTargets = new WeakSet();
        this.lastRegistryRevision = -1;
        this.aboutArcGestureLaneActive = false;
        this.feedbackByRoot = new Map();
        this.handLaneBySide = new Map([
            ["left", createHandLaneRecord("left")],
            ["right", createHandLaneRecord("right")],
        ]);
        this.gestureHandsScratch = [];
        this.materializationProxyContactEnabledBound = (handedness, hand) => this.isMaterializationProxyContactEnabled(handedness, hand);
        this.wristProxyContactEnabledBound = (wristHandedness, pressingHandedness, pressingHand) => this.isWristProxyContactEnabled(wristHandedness, pressingHandedness, pressingHand);
        this.surfaceProxyEligibilityForSideBound = (handedness, hand) => this.getSurfaceProxyEligibility(handedness, hand);
        this.surfaceProxyObservationPolicy = Object.freeze({
            materializationContactEnabled: this.materializationProxyContactEnabledBound,
            wristContactEnabled: this.wristProxyContactEnabledBound,
            eligibilityForSide: this.surfaceProxyEligibilityForSideBound,
        });
        this.controllerPhysicalStateBySide = new Map([
            ["left", "unknown"],
            ["right", "unknown"],
        ]);
        this.currentFrameNowMs = 0;
        this.handSessionPresentationPhase = XR_HAND_SESSION_PRESENTATION_PHASE.INACTIVE;
        this.handSessionPresentationReason = "created";
        this.isLimbBusyForNavigationBound = (handedness, modality) => this.isLimbBusyForNavigation(handedness, modality);
        this.isVisibilityGestureActiveBound = (handedness) => this.handSprawlGesture.ownsNavigationLane?.(handedness) === true;
        this.cancelLimbGestureHandRayBound = (handedness, reason) => this.handRay.cancelHand?.(handedness, this.arbiter, this.events, this.currentFrameNowMs, reason);
        this.running = false;
    }

    start(session) {
        const handEntryNowMs = performance.now();
        this.session = session ?? null;
        this.running = !!session;
        this.indexAim.reset?.();
        this.structuralPointerFrame.reset?.();
        this.pointerLifecycle.reset?.();
        if (this.handDistancePointerPolicy?.enabled !== true) {
            this.pointerLifecycle.forcePolicyRetract?.("left", performance.now());
            this.pointerLifecycle.forcePolicyRetract?.("right", performance.now());
            this.handRay.cancelAll?.(this.arbiter, this.events, performance.now());
        }
        this.confirmGesture.reset?.();
        this.handSprawlGesture.reset?.();
        this.handSurfaceProxyRig.reset?.("session-start");
        this.wristControlPresenter.dematerialize?.(performance.now());
        this.handPresentation.setEntryMaterializationPolicy?.(this.entryMaterializationPolicy);
        this.handPresentation.reset?.(performance.now());
        this.limbMotion.reset?.();
        // PASS69.500 — session coordinates are not reusable evidence. Reset the
        // sampler before attaching the new XRSession, and reset only holographic
        // spatial/grasp state while preserving already-loaded hand assets.
        this.sampler.reset?.();
        this.sampler.attachSession?.(session ?? null);
        this.holographicHands.start();
        this.holographicHands.beginSession?.();
        // PASS69.520 — session entry is deliberately dematerialized. Each side
        // arms its existing transition only after observeModality receives the
        // first current WebXR hand pose while the scene is active. This keeps the
        // transition visible to the user and makes controller presence irrelevant
        // to the entry decision.
        this.controllerPhysicalStateBySide.set("left", "unknown");
        this.controllerPhysicalStateBySide.set("right", "unknown");
        this.dispatchHandSessionPresentationEvent(
            XR_HAND_SESSION_PRESENTATION_EVENT.SESSION_STARTED,
            handEntryNowMs,
            "immersive-session-start",
        );
        for (const lane of this.handLaneBySide.values()) {
            lane.active = false;
            lane.interactionArmed = false;
            lane.manualPresentationCommandPhase = XR_HAND_MANUAL_PRESENTATION_COMMAND_LANE_PHASE.DORMANT;
            lane.sourceRef = null;
            lane.ownerEpoch = -1;
            lane.transitionCount = 0;
            lane.lastTransitionAtMs = 0;
            lane.lastReason = "session-start";
            this.holographicHands.setSourceSuppressed?.(lane.handedness, false);
        }
        this.lastRegistryRevision = -1;
        this.augmentTargetsIfNeeded(true);
    }

    getHandStates() {
        return this.sampler.getStates?.() ?? [];
    }

    getIndexAimState(handedness) {
        return this.indexAim.getState?.(handedness) ?? null;
    }

    getControllerPhysicalState(handedness) {
        return this.holographicHands
            ?.controllerGrasp
            ?.getState?.(handedness)
            ?.heldPresentation
            ?.physical
            ?.state ?? "unknown";
    }

    reconcileControllerPhysicalPresentation(nowMs) {
        for (const handedness of ["left", "right"]) {
            const physicalState = this.getControllerPhysicalState(handedness);
            const previousState = this.controllerPhysicalStateBySide.get(handedness) ?? "unknown";
            this.input?.observeControllerPhysicalState?.(handedness, physicalState, nowMs);
            if (physicalState === previousState)
                continue;
            this.controllerPhysicalStateBySide.set(handedness, physicalState);
            this.dispatchControllerPhysicalPresentationEvent(
                handedness,
                XR_CONTROLLER_PHYSICAL_PRESENTATION_EVENT_BY_STATE[physicalState]
                    ?? XR_CONTROLLER_PHYSICAL_PRESENTATION_EVENT.OBSERVE_ONLY,
                nowMs,
            );
        }
    }

    dispatchControllerPhysicalPresentationEvent(handedness, event, nowMs) {
        const handlers = {
            [XR_CONTROLLER_PHYSICAL_PRESENTATION_EVENT.ENSURE_MATERIALIZED]: () => this.handPresentation?.materializeHand?.(
                handedness,
                "automatic-controller-grasp",
                nowMs,
            ),
            [XR_CONTROLLER_PHYSICAL_PRESENTATION_EVENT.OBSERVE_ONLY]: () => null,
        };
        handlers[event]?.();
    }

    dispatchHandSessionPresentationEvent(event, nowMs, reason = event) {
        const nextPhase = XR_HAND_SESSION_PRESENTATION_TRANSITIONS[this.handSessionPresentationPhase]?.[event];
        if (!nextPhase)
            return false;
        const previousPhase = this.handSessionPresentationPhase;
        this.handSessionPresentationPhase = nextPhase;
        this.handSessionPresentationReason = reason;
        const effectKey = `${previousPhase}->${nextPhase}`;
        const effects = {
            [`${XR_HAND_SESSION_PRESENTATION_PHASE.ACTIVE}->${XR_HAND_SESSION_PRESENTATION_PHASE.SUSPENDED}`]: () => this.suspendHandPresentationForXRVisibility(nowMs),
            [`${XR_HAND_SESSION_PRESENTATION_PHASE.RESUMING}->${XR_HAND_SESSION_PRESENTATION_PHASE.SUSPENDED}`]: () => this.suspendHandPresentationForXRVisibility(nowMs),
            [`${XR_HAND_SESSION_PRESENTATION_PHASE.SUSPENDED}->${XR_HAND_SESSION_PRESENTATION_PHASE.RESUMING}`]: () => this.resumeHandPresentationAfterXRVisibility(nowMs),
            [`${XR_HAND_SESSION_PRESENTATION_PHASE.RESUMING}->${XR_HAND_SESSION_PRESENTATION_PHASE.ACTIVE}`]: () => null,
            [`${XR_HAND_SESSION_PRESENTATION_PHASE.INACTIVE}->${XR_HAND_SESSION_PRESENTATION_PHASE.ACTIVE}`]: () => null,
            [`${XR_HAND_SESSION_PRESENTATION_PHASE.ACTIVE}->${XR_HAND_SESSION_PRESENTATION_PHASE.INACTIVE}`]: () => null,
            [`${XR_HAND_SESSION_PRESENTATION_PHASE.SUSPENDED}->${XR_HAND_SESSION_PRESENTATION_PHASE.INACTIVE}`]: () => null,
            [`${XR_HAND_SESSION_PRESENTATION_PHASE.RESUMING}->${XR_HAND_SESSION_PRESENTATION_PHASE.INACTIVE}`]: () => null,
        };
        effects[effectKey]?.();
        return true;
    }

    handleSessionVisibilityState(visibilityState, nowMs = performance.now()) {
        const state = String(visibilityState ?? "visible");
        const event = XR_HAND_SESSION_VISIBILITY_EVENT[state];
        return event
            ? this.dispatchHandSessionPresentationEvent(event, nowMs, `xr-session-visibility:${state}`)
            : false;
    }

    suspendHandPresentationForXRVisibility(nowMs) {
        // PASS69.512 — XR visibility is session state, not hand visibility policy.
        // Reset the manual gesture transaction, but never rewrite either hand's
        // independent automatic/manual materialization target.
        this.handSprawlGesture.reset?.();
        this.handSurfaceProxyRig.suspendForVisibility?.(nowMs);
        this.wristControlPresenter.reconcile?.(nowMs);
        this.hideManualSprawlContactDebugHands();
        ["left", "right"].forEach((side) => {
            this.releaseHandInteractions(side, nowMs, "xr-visibility-suspended");
            this.pointerLifecycle.forcePolicyRetract(side, nowMs, "xr-visibility-suspended");
            this.getHandLane(side).interactionArmed = false;
        });
        void nowMs;
    }

    resumeHandPresentationAfterXRVisibility(nowMs) {
        // Reconcile only explicit manual targets. AUTOMATIC retains the presentation
        // lifecycle it already owned before suspension. Absolute-time samplers settle
        // any transition that completed while the session was not visible.
        this.handPresentation?.reconcileVisibilityPolicy?.("left", nowMs);
        this.handPresentation?.reconcileVisibilityPolicy?.("right", nowMs);
    }

    reconcileHandSessionPresentation(nowMs) {
        if (this.handSessionPresentationPhase !== XR_HAND_SESSION_PRESENTATION_PHASE.RESUMING)
            return false;
        const leftReconciled = this.handPresentation?.isVisibilityPolicySettled?.("left", nowMs) !== false;
        const rightReconciled = this.handPresentation?.isVisibilityPolicySettled?.("right", nowMs) !== false;
        return leftReconciled && rightReconciled
            ? this.dispatchHandSessionPresentationEvent(
                XR_HAND_SESSION_PRESENTATION_EVENT.PRESENTATION_RESUMED,
                nowMs,
                "xr-session-hand-visibility-policies-reconciled",
            )
            : false;
    }

    isManualPresentationGestureLaneOwned(handedness) {
        return this.getHandLane(handedness)?.manualPresentationCommandPhase
            === XR_HAND_MANUAL_PRESENTATION_COMMAND_LANE_PHASE.OWNED;
    }

    releaseCompetingHandInteractionsForManualPresentation(handedness, nowMs, reason) {
        // Committed work disqualifies the visibility attempt; it is never stolen.
        switch (this.getEstablishedHandCaptureOwner(handedness)) {
            case "none": break;
            default: return;
        }
        const sourceId = `hand:${handedness}`;
        this.handRay.cancelHand?.(handedness, this.arbiter, this.events, nowMs, reason);
        this.poke.cancelHand?.(handedness, this.events, nowMs, this.arbiter, reason);
        this.handGrab.cancelHand?.(handedness, this.events, nowMs, reason);
        this.immersiveCards.cancelHand?.(handedness, this.events, nowMs, reason);
        this.arbiter?.releaseSource?.(sourceId, reason);
        this.indexAim.suspend?.(handedness, nowMs);
        this.structuralPointerFrame.suspend?.(handedness, nowMs);
        this.pointerLifecycle.forcePolicyRetract?.(handedness, nowMs);
    }

    reconcileManualPresentationCommandLane(handedness, ownsLane, nowMs) {
        const lane = this.getHandLane(handedness);
        if (!lane)
            return XR_HAND_MANUAL_PRESENTATION_COMMAND_LANE_PHASE.DORMANT;
        const nextPhase = ownsLane === true
            ? XR_HAND_MANUAL_PRESENTATION_COMMAND_LANE_PHASE.OWNED
            : XR_HAND_MANUAL_PRESENTATION_COMMAND_LANE_PHASE.DORMANT;
        if (lane.manualPresentationCommandPhase === nextPhase)
            return nextPhase;
        lane.manualPresentationCommandPhase = nextPhase;
        lane.transitionCount += 1;
        lane.lastTransitionAtMs = nowMs;
        lane.lastReason = nextPhase === XR_HAND_MANUAL_PRESENTATION_COMMAND_LANE_PHASE.OWNED
            ? "manual-presentation-command-acquired"
            : "manual-presentation-command-released";
        lane.interactionArmed = false;
        if (nextPhase === XR_HAND_MANUAL_PRESENTATION_COMMAND_LANE_PHASE.OWNED)
            this.releaseCompetingHandInteractionsForManualPresentation(handedness, nowMs, lane.lastReason);
        return nextPhase;
    }

    getSurfaceProxyEligibility(handedness, hand) {
        if (this.handSessionPresentationPhase === XR_HAND_SESSION_PRESENTATION_PHASE.SUSPENDED)
            return XR_SURFACE_PROXY_ELIGIBILITY.VISIBILITY_SUSPENDED;
        const lane = this.input?.sourceRegistry?.getLane?.(handedness) ?? null;
        return lane?.ownerKind === "hand" && hand?.sourcePresent === true
            ? XR_SURFACE_PROXY_ELIGIBILITY.HAND_OWNED
            : hand
                ? XR_SURFACE_PROXY_ELIGIBILITY.CONTROLLER_OWNED
                : XR_SURFACE_PROXY_ELIGIBILITY.SOURCE_UNAVAILABLE;
    }

    isMaterializationProxyContactEnabled(handedness, hand) {
        return this.handSessionPresentationPhase === XR_HAND_SESSION_PRESENTATION_PHASE.ACTIVE
            && this.getSurfaceProxyEligibility(handedness, hand) === XR_SURFACE_PROXY_ELIGIBILITY.HAND_OWNED
            && this.isManualPresentationGestureLaneOwned(handedness) !== true;
    }

    isWristProxyContactEnabled(wristHandedness, pressingHandedness, pressingHand) {
        const wristHand = this.getHandStates().find((hand) => hand?.handedness === wristHandedness) ?? null;
        return this.handSessionPresentationPhase === XR_HAND_SESSION_PRESENTATION_PHASE.ACTIVE
            && this.getSurfaceProxyEligibility(wristHandedness, wristHand) === XR_SURFACE_PROXY_ELIGIBILITY.HAND_OWNED
            && this.getSurfaceProxyEligibility(pressingHandedness, pressingHand) === XR_SURFACE_PROXY_ELIGIBILITY.HAND_OWNED
            && this.isManualPresentationGestureLaneOwned(pressingHandedness) !== true;
    }

    createManualSprawlContactDebug(scene) {
        const root = new THREE.Group();
        root.name = "JamOSXRManualSprawlContactDebug";
        root.visible = false;
        root.userData.jamosXRInputActive = false;
        root.userData.ignoreXRRaycast = true;
        const geometry = new THREE.SphereGeometry(1, 16, 10);
        const bySide = new Map();
        for (const handedness of ["left", "right"]) {
            const sideRoot = new THREE.Group();
            sideRoot.name = `JamOSXRManualSprawlContactDebug:${handedness}`;
            sideRoot.userData.jamosXRInputActive = false;
            sideRoot.userData.ignoreXRRaycast = true;
            const contacts = new Map();
            for (const kind of [XR_HAND_MANUAL_SPRAWL_CONTACT.THENAR_PROMINENCE, XR_HAND_MANUAL_SPRAWL_CONTACT.INDEX_PROXIMAL_SIDE]) {
                const material = new THREE.MeshBasicMaterial({
                    color: MANUAL_SPRAWL_DEBUG_BASE_COLOR[kind],
                    transparent: true,
                    opacity: MANUAL_SPRAWL_DEBUG_OPACITY_BY_CONTACT_PHASE[XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.CLEAR],
                    depthWrite: false,
                    depthTest: true,
                    wireframe: false,
                });
                const mesh = new THREE.Mesh(geometry, material);
                mesh.name = `JamOSXRManualSprawlContact:${handedness}:${kind}`;
                mesh.visible = false;
                mesh.renderOrder = 980;
                mesh.userData.jamosXRInputActive = false;
                mesh.userData.ignoreXRRaycast = true;
                sideRoot.add(mesh);
                contacts.set(kind, mesh);
            }
            root.add(sideRoot);
            bySide.set(handedness, { root: sideRoot, contacts });
        }
        scene?.add?.(root);
        return { root, geometry, bySide };
    }

    hideManualSprawlContactDebugHands() {
        for (const side of this.manualSprawlContactDebug?.bySide?.values?.() ?? []) {
            for (const mesh of side.contacts.values())
                mesh.visible = false;
        }
    }

    updateManualSprawlContactDebugHand(handedness, eligible) {
        const side = this.manualSprawlContactDebug?.bySide?.get?.(handedness);
        if (!side)
            return;
        if (this.debugPresentationPhase !== XR_HAND_DEBUG_PRESENTATION_PHASE.ACTIVE)
            return;
        const gesturePhase = this.handSprawlGesture?.getRecord?.(handedness)?.phase ?? XR_HAND_SPRAWL_GESTURE_PHASE.NEUTRAL;
        const primed = MANUAL_SPRAWL_DEBUG_PRIMED_PHASES.has(gesturePhase);
        for (const kind of [XR_HAND_MANUAL_SPRAWL_CONTACT.THENAR_PROMINENCE, XR_HAND_MANUAL_SPRAWL_CONTACT.INDEX_PROXIMAL_SIDE]) {
            const mesh = side.contacts.get(kind);
            const contact = this.handSprawlGesture?.getContactRecord?.(handedness, kind);
            const zone = contact?.zone;
            const visible = eligible === true && zone?.valid === true;
            mesh.visible = visible;
            if (!visible)
                continue;
            mesh.position.copy(zone.center);
            mesh.quaternion.copy(zone.quaternion);
            mesh.scale.copy(zone.scale);
            mesh.material.color.setHex(primed ? 0xffffff : MANUAL_SPRAWL_DEBUG_BASE_COLOR[kind]);
            mesh.material.opacity = primed
                ? 0.92
                : MANUAL_SPRAWL_DEBUG_OPACITY_BY_CONTACT_PHASE[contact.phase]
                    ?? MANUAL_SPRAWL_DEBUG_OPACITY_BY_CONTACT_PHASE[XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.CLEAR];
            mesh.updateMatrix?.();
            mesh.updateMatrixWorld?.(true);
        }
    }

    disposeManualSprawlContactDebug() {
        const debug = this.manualSprawlContactDebug;
        if (!debug)
            return;
        for (const side of debug.bySide.values()) {
            for (const mesh of side.contacts.values())
                mesh.material?.dispose?.();
        }
        debug.geometry?.dispose?.();
        debug.root?.removeFromParent?.();
        this.manualSprawlContactDebug = null;
    }

    getDiagnostics() {
        return {
            running: this.running,
            handSessionPresentationPhase: this.handSessionPresentationPhase,
            handSessionPresentationReason: this.handSessionPresentationReason,
            sampler: this.sampler.getDiagnostics?.() ?? [],
            poke: this.poke.getDiagnostics?.() ?? null,
            immersiveCards: this.immersiveCards.getDiagnostics?.() ?? [],
            holographicHands: this.holographicHands.getDiagnostics?.() ?? [],
            indexAim: this.indexAim.getDiagnostics?.() ?? [],
            structuralPointerFrame: this.structuralPointerFrame.getDiagnostics?.() ?? [],
            pointerLifecycle: this.pointerLifecycle.getDiagnostics?.() ?? [],
            precisionConfirm: this.confirmGesture.getDiagnostics?.() ?? [],
            manualSprawlGesture: this.handSprawlGesture.getDiagnostics?.() ?? [],
            handSurfaceProxies: this.handSurfaceProxyRig.getDiagnostics?.() ?? [],
            wristControl: this.wristControlPresenter.getDiagnostics?.() ?? null,
            handPresentation: this.handPresentation.getDiagnostics?.(performance.now()) ?? [],
            limbMotion: this.limbMotion.getDiagnostics?.() ?? [],
            sourceRegistry: this.input?.sourceRegistry?.getLaneDiagnostics?.() ?? null,
            handDistancePointerPolicy: this.handDistancePointerPolicy,
            handRay: this.handRay.getDiagnostics?.() ?? [],
            immersiveRailGestures: this.gestures.getDiagnostics?.() ?? null,
            limbNavigationGestures: this.limbNavigationGestures.getDiagnostics?.() ?? null,
            sourceLanes: Array.from(this.handLaneBySide.values()).map((lane) => ({
                handedness: lane.handedness,
                active: lane.active,
                interactionArmed: lane.interactionArmed,
                manualPresentationCommandPhase: lane.manualPresentationCommandPhase,
                ownerEpoch: lane.ownerEpoch,
                transitionCount: lane.transitionCount,
                lastTransitionAtMs: lane.lastTransitionAtMs,
                lastReason: lane.lastReason,
            })),
            augmentedRevision: this.lastRegistryRevision,
            aboutArcGestureLaneActive: this.aboutArcGestureLaneActive,
        };
    }

    collectHandSources(session) {
        const out = this.sourceScratch;
        out.length = 0;
        this.sourceSeen.clear();
        const add = (source) => {
            if (!source?.hand || this.sourceSeen.has(source))
                return;
            // PASS69.498: sample physically present hands even while a same-side
            // controller owns interaction. Presence/pose sampling is required for
            // fast intent handoff and persistent visual embodiment; semantic
            // interaction remains gated later by the per-side owner.
            this.sourceSeen.add(source);
            out.push(source);
        };
        const inputSources = session?.inputSources;
        if (inputSources) {
            for (const source of inputSources)
                add(source);
        }
        const trackedSources = session?.trackedSources;
        if (trackedSources) {
            if (typeof trackedSources[Symbol.iterator] === "function") {
                for (const source of trackedSources)
                    add(source);
            }
            else {
                const length = Number(trackedSources.length) || 0;
                for (let i = 0; i < length; i++)
                    add(trackedSources[i]);
            }
        }
        return out;
    }

    getHandLane(handedness) {
        return this.handLaneBySide.get(handedness) ?? null;
    }

    reconcileHandLane(handState, nowMs) {
        const handedness = handState?.handedness;
        const lane = this.getHandLane(handedness);
        if (!lane)
            return false;
        const sourceLane = this.input?.sourceRegistry?.getLane?.(handedness) ?? null;
        const ownerEpoch = Number(sourceLane?.ownerEpoch ?? 0);
        const coexistence = resolveXRHandControllerCoexistence({
            handPresent: handState?.sourcePresent === true,
            handPoseReady: Number(handState?.validJoints ?? 0) > 0,
            controllerPresent: sourceLane?.controllerPresent === true,
            controllerPoseReady: sourceLane?.controllerPresent === true,
            ownerKind: sourceLane?.ownerKind ?? null,
        });
        const active = coexistence.handInteractionActive
            && this.handSessionPresentationPhase === XR_HAND_SESSION_PRESENTATION_PHASE.ACTIVE;
        const physicalSourceChanged = handState?.sourcePresent === true && lane.sourceRef !== handState?.sourceRef;
        const ownerEpochChanged = lane.ownerEpoch !== ownerEpoch;
        const becameInactive = lane.active && !active;
        const becameActive = !lane.active && active;

        if (becameInactive || (ownerEpochChanged && lane.active && sourceLane?.ownerKind !== "hand"))
            this.releaseHandInteractions(handedness, nowMs, "same-side-owner-yield");
        else if (physicalSourceChanged && lane.active)
            this.releaseHandInteractions(handedness, nowMs, "hand-source-object-rebind");

        if (sourceLane?.ownerKind === "controller" && ownerEpochChanged)
            this.pointerLifecycle.forceControllerRetract?.(handedness, nowMs);
        else if (sourceLane?.ownerKind === "hand" && ownerEpochChanged)
            this.pointerLifecycle.clearControllerBlock?.(handedness);

        if (becameInactive || becameActive || physicalSourceChanged || ownerEpochChanged) {
            lane.transitionCount += 1;
            lane.lastTransitionAtMs = nowMs;
            lane.lastReason = becameInactive
                ? "yielded-to-controller-or-source-lost"
                : becameActive
                    ? "hand-owner-acquired"
                    : physicalSourceChanged
                        ? "hand-source-object-rebind"
                        : "owner-epoch-change";
        }

        lane.active = active;
        lane.sourceRef = handState?.sourcePresent === true ? handState?.sourceRef ?? null : null;
        lane.ownerEpoch = ownerEpoch;

        // PASS69.498 hard boundary: controller ownership no longer suppresses the
        // holographic hand. Presentation pose/visibility is resolved independently.
        this.holographicHands.setSourceSuppressed?.(handedness, false);

        if (!active) {
            lane.interactionArmed = false;
            lane.manualPresentationCommandPhase = XR_HAND_MANUAL_PRESENTATION_COMMAND_LANE_PHASE.DORMANT;
            return false;
        }

        // Any ownership acquisition/rebind is a new semantic transaction even if
        // Quest kept the same XRInputSource object. Require a fresh neutral sample.
        if (becameActive || physicalSourceChanged || ownerEpochChanged) {
            lane.interactionArmed = false;
            this.pointerLifecycle.prepareSourceReentry?.(handedness);
            this.confirmGesture.prepareSourceReentry?.(handedness);
            this.handSprawlGesture.prepareSourceReentry?.(handedness);
            const presentationSourceCommand = physicalSourceChanged ? "sourceRebound" : "sourceReady";
            this.handPresentation?.[presentationSourceCommand]?.(handedness, nowMs);
        }
        if (lane.manualPresentationCommandPhase === XR_HAND_MANUAL_PRESENTATION_COMMAND_LANE_PHASE.OWNED) {
            lane.interactionArmed = false;
            return false;
        }
        if (!lane.interactionArmed) {
            const primaryNeutral = handState?.pinch !== true && handState?.runtimeSelect !== true;
            if (!primaryNeutral)
                return false;
            lane.interactionArmed = true;
            lane.lastReason = "hand-neutral-armed";
        }
        return true;
    }

    releaseHandInteractions(handedness, nowMs, reason) {
        const sourceId = `hand:${handedness}`;
        this.handRay.cancelHand?.(handedness, this.arbiter, this.events, nowMs, reason);
        this.poke.cancelHand?.(handedness, this.events, nowMs, this.arbiter, reason);
        this.handGrab.cancelHand?.(handedness, this.events, nowMs, reason);
        this.immersiveCards.cancelHand?.(handedness, this.events, nowMs, reason);
        this.arbiter?.releaseSource?.(sourceId, reason);
        this.indexAim.suspend?.(handedness, nowMs);
        this.structuralPointerFrame.suspend?.(handedness, nowMs);
        this.handSprawlGesture.releaseSource?.(handedness);
        // Presentation is intentionally untouched. A hand may remain visible in
        // dynamic-grasp presentation while its interaction lane is released.
    }

    // Compatibility alias for older internal call sites/debug tooling.
    releaseHandSource(handedness, nowMs, reason) {
        this.releaseHandInteractions(handedness, nowMs, reason);
    }

    setHandManualVisibility(handedness, visible, nowMs = performance.now()) {
        return this.handPresentation?.setManualVisibility?.(handedness, visible, nowMs) ?? "none";
    }

    toggleHandManualVisibility(handedness, nowMs = performance.now()) {
        return this.handPresentation?.toggleManualVisibility?.(handedness, nowMs) ?? "none";
    }

    setBothHandsManualVisibility(visible, nowMs = performance.now()) {
        return this.handPresentation?.setBothManualVisibility?.(visible, nowMs) ?? null;
    }

    requestHandPresentation(command, handedness = "both", nowMs = performance.now(), cause = "external-command", requestId = null) {
        return this.handPresentation?.requestVisibility?.(command, handedness, nowMs, cause, requestId) ?? [];
    }

    setHandVoxelMaterializationEnabled(enabled = true) {
        return this.holographicHands?.setVoxelMaterializationEnabled?.(enabled) === true;
    }

    setHandVoxelCertificationMode(mode = XR_HAND_VOXEL_CERTIFICATION_MODE.OFF) {
        return this.holographicHands?.setVoxelCertificationMode?.(mode) ?? XR_HAND_VOXEL_CERTIFICATION_MODE.OFF;
    }

    setHandVoxelCertificationPreset(preset = "dense") {
        return this.holographicHands?.setVoxelCertificationPreset?.(preset) === true;
    }

    setHandVoxelCertificationPitchMeters(pitchMeters) {
        return this.holographicHands?.setVoxelCertificationPitchMeters?.(pitchMeters) === true;
    }

    update(frame, dt = 1 / 72, nowMs = performance.now()) {
        this.removeAppliedFeedback();
        if (!this.running || !this.session || !frame)
            return;
        const referenceSpace = this.renderer?.xr?.getReferenceSpace?.() ?? null;
        if (!referenceSpace)
            return;
        this.augmentTargetsIfNeeded(false);
        const sources = this.collectHandSources(this.session);
        this.sampler.update(frame, referenceSpace, sources, dt, nowMs, this.session);
        const hands = this.sampler.getStates();
        const controllerStates = this.input?.getControllerStates?.() ?? [];

        // PASS69.514 — resolve fresh controller/hand physical relationship before
        // ownership. This observation does not mutate the holographic skeleton.
        this.holographicHands.observeControllerRelationships?.(hands, controllerStates, nowMs);
        this.reconcileControllerPhysicalPresentation(nowMs);

        // Feed current optical activity into the registry before the single
        // per-side ownership transaction for this XR sample.
        for (let i = 0; i < hands.length; i++) {
            const hand = hands[i];
            const handedness = hand?.handedness;
            this.input?.sourceRegistry?.observeHandState?.(
                handedness,
                {
                    meaningfulMovement: hand?.meaningfulMovement === true,
                    pinchJustStarted: hand?.pinchJustStarted === true,
                    runtimeSelectStarted: hand?.runtimeSelectStarted === true,
                    distanceRayIntentEligible: this.handDistancePointerPolicy?.enabled === true,
                },
                nowMs,
            );
        }
        this.input?.reconcilePerSideOwnership?.(nowMs);

        const gestureHands = this.gestureHandsScratch;
        gestureHands.length = 0;
        for (let i = 0; i < hands.length; i++) {
            const hand = hands[i];
            const handedness = hand?.handedness;
            const interactionReady = this.reconcileHandLane(hand, nowMs);
            const sourceLane = this.input?.sourceRegistry?.getLane?.(handedness) ?? null;
            this.handPresentation.observeModality?.(hand, sourceLane, nowMs);

            if (sourceLane?.ownerKind === "controller" && hand?.sourcePresent === true)
                this.pointerLifecycle.updateControllerBlocked?.(hand, nowMs);

            // Fist-to-sprawl is a presentation command lane, not a semantic
            // interaction lane.  It must continue to receive current optical
            // samples while a controller owns the same-side pointer/grab lane;
            // the reservation below suspends new interaction starts without
            // stealing an already committed capture.
            const manualSprawlEligible = this.handSessionPresentationPhase === XR_HAND_SESSION_PRESENTATION_PHASE.ACTIVE
                && hand?.sourcePresent === true
                && Number(hand?.validJoints ?? 0) > 0;
            if (manualSprawlEligible) {
                this.handPresentation.consumeSprawlCommit?.(
                    this.handSprawlGesture.observe?.(hand, nowMs, this.getEstablishedHandCaptureOwner(handedness)),
                    nowMs,
                );
            }
            else {
                this.handSprawlGesture.releaseSource?.(handedness);
            }

            const manualLaneOwned = manualSprawlEligible
                && this.handSprawlGesture.ownsManualPresentationLane?.(handedness) === true;
            this.reconcileManualPresentationCommandLane(handedness, manualLaneOwned, nowMs);
            this.updateManualSprawlContactDebugHand(handedness, manualSprawlEligible);

            if (!interactionReady || sourceLane?.ownerKind !== "hand" || manualLaneOwned)
                continue;
            gestureHands.push(hand);
        }

        this.handSurfaceProxyRig.observeCurrentSample?.(hands, nowMs, this.surfaceProxyObservationPolicy);
        this.surfaceProxyEvents.length = 0;
        this.handSurfaceProxyRig.consumeActivationEvents?.(this.surfaceProxyEvents);
        for (let i = 0; i < this.surfaceProxyEvents.length; i++) {
            const event = this.surfaceProxyEvents[i];
            this.wristControlPresenter.requestWrist?.(event?.wristHandedness, event?.atMs ?? nowMs);
        }
        this.wristControlPresenter.reconcile?.(nowMs);

        // Visual presentation is downstream of committed physical/ownership truth.
        // PASS69.513 still owns atomic COMPLETE_CURRENT skeleton authorization.
        this.holographicHands.update(hands, controllerStates, nowMs);
        this.limbMotion.update?.(hands, controllerStates, this.input?.sourceRegistry, dt, nowMs, this.input?.getPoseFrameId?.() ?? -1);
        this.gestures.reconcileAuthoritativeMode(gestureHands, nowMs);
        this.currentFrameNowMs = nowMs;
        this.reconcileHandSessionPresentation(nowMs);
        this.limbNavigationGestures.update?.(
            this.limbMotion,
            gestureHands,
            this.isLimbBusyForNavigationBound,
            this.isVisibilityGestureActiveBound,
            this.cancelLimbGestureHandRayBound,
            dt,
            nowMs,
        );
        if (this.gestures.consumeModeDeactivated()) {
            this.handRay.cancelTelekinesisCaptures?.(
                this.arbiter,
                this.events,
                nowMs,
                "immersive-rail-presenter-or-layout-dormant",
            );
        }
        const roots = this.input?.getInteractionScopeRoots?.() ?? EMPTY_ROOTS;
        // PASS69.509 — both direct-touch lanes share one transform-frame id for
        // region broad-phase sampling. This does not merge their contact state.
        const poseFrameId = Number(this.input?.getPoseFrameId?.());
        const directTouchTransformFrameId = Number.isFinite(poseFrameId) && poseFrameId >= 0
            ? poseFrameId
            : nowMs;
        // PASS69.488: About activation is cached from the registry lifecycle
        // revision, not rediscovered through a per-frame target scan. ArcSpine's
        // existing show/hide/input boundary invalidates that registry revision.
        const aboutArcGestureLaneActive = this.aboutArcGestureLaneActive;
        for (let i = 0; i < hands.length; i++) {
            const hand = hands[i];
            const handedness = hand?.handedness;
            const handLane = this.getHandLane(handedness);
            if (!handLane?.active
                || !handLane.interactionArmed
                || handLane.manualPresentationCommandPhase === XR_HAND_MANUAL_PRESENTATION_COMMAND_LANE_PHASE.OWNED)
                continue;
            const handDistancePointerEnabled = this.handDistancePointerPolicy?.enabled === true;
            const rayCaptured = handDistancePointerEnabled && this.handRay.isCaptured?.(handedness) === true;
            this.input?.sourceRegistry?.noteActivity?.(handedness, "hand", nowMs);

            const generalRayEnabled = handDistancePointerEnabled && this.handDistancePointerPolicy.generalRayEnabled === true;
            const pointerState = generalRayEnabled && this.handDistancePointerPolicy.indexRingRayEnabled === true
                ? this.pointerLifecycle.update(hand, this.isHandBusyForBilateralBack(handedness), nowMs)
                : this.pointerLifecycle.forcePolicyRetract?.(handedness, nowMs);
            const generalDistanceAimAwake = generalRayEnabled
                && this.pointerLifecycle.requiresDistanceAim(pointerState);
            const rail = this.gestures.getRailObject?.() ?? null;
            const railGestureAimRequested = handDistancePointerEnabled && this.handDistancePointerPolicy.pinchTelekinesisRayEnabled === true && !generalDistanceAimAwake && (
                rayCaptured
                    ? true
                    : (hand?.pinch === true || hand?.pinchJustStarted === true)
                        && this.gestures.canRequestTelekinesisAim?.(hand, rail) === true
            );
            const aboutArcGesturePhase = aboutArcGestureLaneActive
                ? this.aboutArcGesture.resolve(hand)
                : XR_ABOUT_ARC_HAND_GESTURE_PHASE.DORMANT;
            const aboutArcGestureAimRequested = handDistancePointerEnabled && !generalDistanceAimAwake
                && this.handDistancePointerPolicy.aboutArcDistanceRayEnabled === true
                && !railGestureAimRequested
                && aboutArcGestureLaneActive
                && (aboutArcGesturePhase === XR_ABOUT_ARC_HAND_GESTURE_PHASE.OPEN_PALM
                    || this.handRay.isAboutArcGestureEngaged?.(handedness) === true);
            const rayParticipation = generalDistanceAimAwake
                ? XR_HAND_RAY_PARTICIPATION.GENERAL
                : railGestureAimRequested
                    ? XR_HAND_RAY_PARTICIPATION.RAIL_GESTURE_ONLY
                    : aboutArcGestureAimRequested
                        ? XR_HAND_RAY_PARTICIPATION.ABOUT_ARC_GESTURE_ONLY
                        : XR_HAND_RAY_PARTICIPATION.DORMANT;
            const aimAwake = rayParticipation !== XR_HAND_RAY_PARTICIPATION.DORMANT;
            const aimPointerState = rayParticipation === XR_HAND_RAY_PARTICIPATION.RAIL_GESTURE_ONLY
                || rayParticipation === XR_HAND_RAY_PARTICIPATION.ABOUT_ARC_GESTURE_ONLY
                ? RESTRICTED_GESTURE_AIM_POINTER_STATE
                : pointerState;
            const structuralPointerFrame = aimAwake
                ? this.structuralPointerFrame.resolve(hand, aimPointerState, nowMs)
                : this.structuralPointerFrame.suspend(handedness, nowMs);
            const indexAim = aimAwake
                ? this.indexAim.resolve(hand, structuralPointerFrame, dt, nowMs)
                : this.indexAim.suspend(handedness, nowMs);
            this.structuralPointerFrame.syncResolvedAim?.(handedness, indexAim);
            const confirmState = handDistancePointerEnabled
                ? this.confirmGesture.update(hand, pointerState, indexAim, nowMs)
                : null;

            // PASS69.474 source priority: an established pinch-drag capture owns the
            // hand until release. Otherwise nearby physical contact wins over the
            // distance ray, preserving the existing direct-poke/card semantics.
            if (rayCaptured) {
                this.immersiveCards.cancelHand?.(handedness, this.events, nowMs, "hand-ray-scroll-capture-wins");
                if (handDistancePointerEnabled)
                    this.handRay.update(hand, indexAim, pointerState, confirmState, roots, this.registry, this.arbiter, this.events, dt, nowMs, false, rayParticipation, aboutArcGesturePhase);
                continue;
            }

            const ownedRayPhase = this.handRay.getRecord?.(handedness)?.phase;
            switch (ownedRayPhase) {
                case "pending":
                case "selected":
                    this.handRay.update(hand, indexAim, pointerState, confirmState, roots, this.registry, this.arbiter, this.events, dt, nowMs, false, rayParticipation, aboutArcGesturePhase);
                    continue;
                default: break;
            }
            this.handGrab.update(hand, roots, this.registry, this.arbiter, this.events, nowMs);
            const handGrabPhase = this.handGrab.getRecord?.(handedness)?.phase ?? "idle";
            if (handGrabPhase === "grabbed") {
                this.poke.cancelHand?.(handedness, this.events, nowMs, this.arbiter, "hand-grab-capture-wins");
                this.immersiveCards.cancelHand?.(handedness, this.events, nowMs, "hand-grab-capture-wins");
                if (handDistancePointerEnabled)
                    this.handRay.update(hand, indexAim, pointerState, confirmState, roots, this.registry, this.arbiter, this.events, dt, nowMs, true, rayParticipation, aboutArcGesturePhase);
                continue;
            }

            this.poke.update(hand, roots, this.registry, this.arbiter, this.events, nowMs, directTouchTransformFrameId);
            const pokePhase = this.poke.getRecord?.(handedness)?.phase ?? "idle";
            const pokeOwns = pokePhase === "contact" || pokePhase === "pressed" || pokePhase === "scroll";
            if (pokeOwns) {
                this.immersiveCards.cancelHand?.(
                    handedness,
                    this.events,
                    nowMs,
                    "direct-poke-control-contact-wins",
                );
                if (handDistancePointerEnabled)
                    this.handRay.update(hand, indexAim, pointerState, confirmState, roots, this.registry, this.arbiter, this.events, dt, nowMs, true, rayParticipation, aboutArcGesturePhase);
                continue;
            }

            this.immersiveCards.update(hand, roots, this.registry, this.arbiter, this.events, nowMs);
            const cardPhase = this.immersiveCards.getRecord?.(handedness)?.phase ?? "idle";
            const cardOwns = cardPhase !== "idle";
            const bilateralSuppressesRay = this.gestures.isBilateralHandRaySuppressed?.(handedness) === true;
            const limbGestureSuppressesRay = this.limbNavigationGestures.isHandRaySuppressed?.(handedness) === true;
            if (handDistancePointerEnabled)
                this.handRay.update(hand, indexAim, pointerState, confirmState, roots, this.registry, this.arbiter, this.events, dt, nowMs, cardOwns || bilateralSuppressesRay || limbGestureSuppressesRay, rayParticipation, aboutArcGesturePhase);
        }
        this.publishPointerSettingsState();
        // PASS69.499: bilateral Back is now resolved from authoritative per-side
        // limb motion so hand+hand, hand+controller, controller+hand, and
        // controller+controller all share one semantic Back recognizer. The older
        // hand-only bilateral recognizer remains dormant for rollback diagnostics.
    }

    isHandBusyForBilateralBack(handedness) {
        if (this.handRay.isCaptured?.(handedness) === true)
            return true;
        const rayPhase = this.handRay.getRecord?.(handedness)?.phase ?? "idle";
        if (rayPhase === "pending" || rayPhase === "selected" || rayPhase.startsWith("telekinetic-"))
            return true;
        const grabPhase = this.handGrab.getRecord?.(handedness)?.phase ?? "idle";
        if (grabPhase === "grabbed")
            return true;
        const pokePhase = this.poke.getRecord?.(handedness)?.phase ?? "idle";
        if (pokePhase === "contact" || pokePhase === "pressed" || pokePhase === "scroll")
            return true;
        const cardPhase = this.immersiveCards.getRecord?.(handedness)?.phase ?? "idle";
        return cardPhase !== "idle";
    }

    // #region Committed interaction ownership
    getEstablishedHandCaptureOwner(handedness) {
        const ray = this.handRay.getRecord?.(handedness);
        const poke = this.poke.getRecord?.(handedness);
        const card = this.immersiveCards.getRecord?.(handedness);
        switch (true) {
            case ray?.captured === true: return "distance-capture";
            case ray?.phase === "selected": return "distance-selection";
            case this.handGrab.getRecord?.(handedness)?.phase === "grabbed": return "physical-grab";
            case poke?.phase === "pressed":
            case poke?.surfaceScrollCaptured === true: return "physical-press-or-scroll";
            case card?.activated === true:
            case card?.swipeCommitted === true: return "card-committed";
            default: return "none";
        }
    }

    applyPointerSettingsIntent(intent) {
        switch (true) {
            case !this.running:
            case intent?.panelKind !== "settings":
            case intent?.controlType !== "toggle": return;
            default: break;
        }
        const nowMs = performance.now();
        const side = ({ "left-hand-pointer": "left", "right-hand-pointer": "right" })[intent.controlId];
        switch (side) {
            case "left":
            case "right":
                // The setting's own committed press may issue its command.
                // Every unrelated capture retains the ordinary ownership veto.
                const settingTargetId = `xr-settings-${intent.controlId}`;
                const rayPress = this.handRay.getRecord?.(side);
                const pokePress = this.poke?.getRecord?.(side);
                const ownSettingPress = intent.handedness === side
                    && ((rayPress?.phase === "selected" && rayPress.targetId === settingTargetId)
                        || (pokePress?.phase === "pressed" && pokePress.targetId === settingTargetId));
                switch (true) {
                    case this.input?.sourceRegistry?.getLane?.(side)?.ownerKind !== "hand":
                    case this.isManualPresentationGestureLaneOwned(side):
                    case this.getEstablishedHandCaptureOwner(side) !== "none" && !ownSettingPress: break;
                    default:
                        this.pointerLifecycle.requestVisibility(side, intent.toggleValue ? "extended" : "retracted", nowMs);
                }
                break;
            default: {
                const key = ({ "hand-telekinesis": "pinchTelekinesisRayEnabled", "hand-about-ray": "aboutArcDistanceRayEnabled" })[intent.controlId];
                switch (key == null) {
                    case true: return;
                    default:
                        this.handDistancePointerPolicy = Object.freeze({ ...this.handDistancePointerPolicy, [key]: intent.toggleValue === true });
                        this.handRay.cancelPolicyLane?.(key, this.arbiter, this.events, nowMs);
                        this.pointerLifecycle.prepareSourceReentry("left");
                        this.pointerLifecycle.prepareSourceReentry("right");
                }
            }
        }
        this.publishPointerSettingsState(true);
    }

    publishPointerSettingsState(force = false) {
        const detail = {
            "left-hand-pointer": ["extended", "extending"].includes(this.pointerLifecycle.getState("left")?.phase),
            "right-hand-pointer": ["extended", "extending"].includes(this.pointerLifecycle.getState("right")?.phase),
            "hand-telekinesis": this.handDistancePointerPolicy.pinchTelekinesisRayEnabled,
            "hand-about-ray": this.handDistancePointerPolicy.aboutArcDistanceRayEnabled,
        };
        const signature = Object.values(detail).join(":");
        switch (force || signature !== this.pointerPublishedState) {
            case true:
                this.pointerPublishedState = signature;
                globalThis.dispatchEvent?.(new CustomEvent("jamos:xr-hand-pointer-state", { detail }));
                break;
            default: break;
        }
    }
    // #endregion

    isLimbBusyForNavigation(handedness, modality) {
        if (modality === "hand")
            return this.isHandBusyForBilateralBack(handedness);
        if (modality !== "controller")
            return true;
        const controllers = this.input?.getControllerStates?.() ?? [];
        for (let i = 0; i < controllers.length; i++) {
            const controller = controllers[i];
            if (controller?.handedness !== handedness || controller?.sourcePresent !== true)
                continue;
            const stick = Math.max(Math.abs(Number(controller.thumbstickX) || 0), Math.abs(Number(controller.thumbstickY) || 0));
            return controller.selectPressed === true
                || controller.squeezePressed === true
                || controller.isPressed === true
                || controller.auxPrimaryPressed === true
                || controller.auxSecondaryPressed === true
                || controller.thumbstickPressed === true
                || stick > 0.16;
        }
        return true;
    }

    consumeSemanticEvents(out = []) {
        for (let i = 0; i < this.events.length; i++)
            out.push(this.events[i]);
        this.events.length = 0;
        return out;
    }

    augmentTargetsIfNeeded(force) {
        const revision = Number(this.registry?.getRevision?.() ?? -1);
        if (!force && revision === this.lastRegistryRevision)
            return;
        let changedObject = null;
        const targets = this.registry?.targetsById?.values?.();
        if (targets) {
            for (const target of targets) {
                if (!target || this.augmentedTargets.has(target))
                    continue;
                if (this.augmentTarget(target)) {
                    this.augmentedTargets.add(target);
                    changedObject ??= target.object ?? null;
                }
            }
        }
        if (changedObject)
            this.registry.noteTargetStateChanged?.(changedObject, "pass69.469-xr-session-hand-lanes-installed");
        this.lastRegistryRevision = Number(this.registry?.getRevision?.() ?? revision);
        this.aboutArcGestureLaneActive = (this.registry?.getRaycastObjectsForLane?.(
            "hand",
            XR_HAND_ABOUT_ARC_GESTURE_INTERACTION_TYPE,
        )?.length ?? 0) > 0;
    }

    augmentTarget(target) {
        const id = String(target.id ?? "");
        const kind = String(target.kind ?? "");
        let changed = false;

        if (kind === "spatial-keyboard-key" || kind === "xr-text-input-keyboard-key")
            changed = this.enableDirectPoke(target, PROFILE.keyboardKey) || changed;
        else if (kind === "spatial-keyboard-theme" || kind === "xr-text-input-keyboard-theme")
            changed = this.enableDirectPoke(target, PROFILE.keyboardTheme) || changed;
        else if (kind === "spatial-keyboard-search-field" || kind === "spatial-keyboard-search-control" || kind === "spatial-keyboard-voice-control")
            changed = this.enableDirectPoke(target, PROFILE.keyboardSearch) || changed;
        else if (kind === "spatial-card")
            changed = this.enableDirectPoke(target, PROFILE.spatialCard) || changed;
        else if (kind === "spatial-card-action" || kind === "spatial-folder-close")
            changed = this.enableDirectPoke(target, { ...PROFILE.spatialAction, priority: kind === "spatial-folder-close" ? 92 : 84 }) || changed;
        else if (kind === "xr-contact-web-snapshot-viewport")
            changed = this.enableDirectPoke(target, PROFILE.contactWebSnapshotSurface) || changed;
        else if (kind === "xr-contact-web-snapshot-control")
            changed = this.enableDirectPoke(target, PROFILE.contactWebSnapshotControl) || changed;
        else if (kind === "xr-contact-email-composer-field" || kind === "xr-contact-email-composer-control")
            changed = this.enableDirectPoke(target, PROFILE.contactWebSnapshotControl) || changed;

        if (id.startsWith("xr-spatial-bottom-control-projection-")) {
            const controlId = controlIdFromTargetId(id, "xr-spatial-bottom-control-projection-");
            if (SHARED_BOTTOM_IDS.has(controlId))
                changed = this.enableDirectPoke(target, { ...PROFILE.spatialBottom, priority: controlId === "back" ? 58 : 52 }) || changed;
        }

        if (id.startsWith("xr-bottom-control-primitive-")) {
            const controlId = controlIdFromTargetId(id, "xr-bottom-control-primitive-");
            if (SHARED_BOTTOM_IDS.has(controlId))
                changed = this.enableDirectPoke(target, { ...PROFILE.sharedBottom, priority: controlId === "back" ? 62 : 56 }) || changed;
        }

        if (kind === "xr-projects-section-dock-folder-command")
            changed = this.enableDirectPoke(target, PROFILE.projectFolder) || changed;
        else if (kind === "xr-projects-section-media-surface")
            changed = this.enableDirectPoke(target, PROFILE.projectMediaSurface) || changed;
        else if (kind.startsWith("xr-projects-section-media-control-"))
            changed = this.enableDirectPoke(target, PROFILE.projectMediaControl) || changed;
        else if (kind === "xr-project-video-maximize-control" || kind === "xr-project-video-default-control")
            changed = this.enableDirectPoke(target, PROFILE.projectVideoScaleControl) || changed;
        else if (kind === "xr-projects-more-menu-icon")
            changed = this.enableDirectPoke(target, PROFILE.projectMoreMenuIcon) || changed;

        if (kind === "timeline" && String(target.userData?.surface ?? "") === "arcspine3d") {
            changed = this.enableDirectPoke(target, { ...PROFILE.aboutArcControl, regionRoot: target.object }) || changed;
            changed = this.enableAboutArcHandGesture(target) || changed;
        }

        // PASS69.496 — controller-to-physical-hand parity enrollment. These are
        // presentation/input adapters only: every activation continues through the
        // target's existing callback/authority rather than a hand-specific state owner.
        const controllerTypes = Array.isArray(target.acceptedInteractionTypes) ? target.acceptedInteractionTypes : [];
        const controllerModalities = Array.isArray(target.acceptedModalities) ? target.acceptedModalities : [];
        const isControllerRayTarget = controllerModalities.includes("controller") && controllerTypes.includes("ray-hover");
        const isControllerSelectable = isControllerRayTarget && controllerTypes.includes("trigger-press") && typeof target.activate === "function";
        const targetPriority = Number(target.priority);
        const priorityProfile = (profile) => Number.isFinite(targetPriority) ? { ...profile, priority: targetPriority } : profile;

        if (kind === "xr-experience-mode-option")
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.panelControl)) || changed;
        else if (kind === "xr-experience-mode-header")
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.panelSurface)) || changed;
        else if (kind === "xr-window-control")
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.generalControl)) || changed;
        else if (kind === "xr-settings-accessibility-close"
            || kind === "xr-settings-toggle"
            || kind === "xr-settings-slider"
            || kind.endsWith("-panel-maximizing-scale-control")
            || kind.endsWith("-panel-return-default-scale-control"))
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.panelControl)) || changed;
        else if (kind === "xr-settings-accessibility-panel-title-glow" || kind === "xr-settings-accessibility-panel-surface")
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.panelSurface)) || changed;
        else if (kind === "xr-settings-accessibility-row-scroll-row" || kind === "xr-settings-accessibility-row-scroll-viewport") {
            changed = this.enableDirectSurfaceScrollFromHandRay(target) || changed;
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.scrollSurface)) || changed;
        }
        else if (kind === "xr-operating-instructions-close-control"
            || kind === "xr-operating-instructions-maximize-control"
            || kind === "xr-operating-instructions-return-default-control")
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.panelControl)) || changed;
        else if (kind === "operating-instructions-carrier-panel" || kind === "operating-instructions-conveyor-row") {
            changed = this.enableDirectSurfaceScrollFromHandRay(target) || changed;
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.scrollSurface)) || changed;
        }
        else if (kind === "xr-preassembled-mp3-authored-primitive-control"
            || kind === "xr-preassembled-media-control"
            || kind === "xr-control-button")
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.generalControl)) || changed;
        else if (kind === "xr-preassembled-mp3-hover-surface" || kind === "xr-preassembled-mp3-now-playing-hover-surface")
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.panelSurface)) || changed;
        else if (kind === "xr-playlist-expand-collapse-toggle")
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.generalControl)) || changed;
        else if (kind === "xr-playlist-row-scroll-row" || kind === "xr-playlist-row-scroll-viewport") {
            changed = this.enableDirectSurfaceScrollFromHandRay(target) || changed;
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.scrollSurface)) || changed;
        }
        else if (kind === "xr-system-overview-close"
            || kind === "xr-agent-tts-control"
            || kind === "guidance-button")
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.generalControl)) || changed;
        else if (kind === "xr-projects-section-dock-hover-region"
            || (kind.startsWith("xr-projects-section-dock-") && kind.endsWith("-icon")))
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.panelSurface)) || changed;
        else if (kind === "spatial-workspace-height-handle") {
            changed = this.enableDirectPoke(target, PROFILE.workspaceHeightHandle) || changed;
            changed = this.enableHandGrab(target, { proximityMeters: 0.055, priority: 180 }) || changed;
        }
        else if (kind === "gateway-challenge-control" || kind === "gateway-challenge-control-secret-keyboard-trigger" || kind === "gateway-keyboard-key")
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.generalControl)) || changed;
        else if (kind === "gateway-keyboard-dock")
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.panelSurface)) || changed;
        else if (kind === "video-modal-play" || kind === "video-modal-close" || kind === "video-modal-seek")
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.generalControl)) || changed;
        else if (isControllerSelectable && target.userData?.jamosXRProductionHandParity === true)
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.generalControl)) || changed;
        else if (isControllerRayTarget && target.userData?.jamosXRPhysicalContactHover === true)
            changed = this.enableDirectPoke(target, priorityProfile(PROFILE.panelSurface)) || changed;

        if (kind === "immersive-card-rail-generated-hit-plane")
            changed = this.enableImmersiveCardHand(target) || changed;

        // PASS69.474: any existing controller-ray target can opt into the hand
        // distance lane without duplicating application semantics. Targets still
        // control their own visibility/input gates and activate/scroll authority.
        changed = this.enableHandRay(target) || changed;
        return changed;
    }

    enableDirectSurfaceScrollFromHandRay(target) {
        if (target.directSurfaceScroll || !target.handRayScroll)
            return false;
        const scroll = target.handRayScroll;
        const sourceStates = new Map();
        const axis = scroll.axis === "x" ? "x" : "y";
        const root = scroll.root?.isObject3D ? scroll.root : (target.root?.isObject3D ? target.root : target.object);
        const sourceId = (context) => String(context?.sourceId ?? `hand:${context?.handedness ?? "none"}`);
        const resolveStepMetersWorld = () => {
            const authoredStep = Math.max(0.006, Number(scroll.stepMeters) || 0.035);
            if (!root?.isObject3D)
                return authoredStep;
            try {
                root.updateWorldMatrix?.(true, false);
                const elements = root.matrixWorld?.elements;
                if (!elements)
                    return authoredStep;
                const worldScale = axis === "x"
                    ? Math.hypot(elements[0], elements[1], elements[2])
                    : Math.hypot(elements[4], elements[5], elements[6]);
                return authoredStep * Math.max(0.00001, Math.abs(Number(worldScale) || 1));
            }
            catch {
                return authoredStep;
            }
        };
        target.directSurfaceScroll = {
            axis,
            root,
            commitMeters: 0.012,
            activateOnTap: typeof target.activate === "function",
            isEnabled: (context) => {
                try { return typeof scroll.isEnabled !== "function" || scroll.isEnabled(context) !== false; }
                catch { return false; }
            },
            isCaptureValid: (context) => {
                try { return typeof scroll.isCaptureValid !== "function" || scroll.isCaptureValid(context) !== false; }
                catch { return false; }
            },
            begin: (context) => {
                sourceStates.set(sourceId(context), { accumulatorMeters: 0, stepMetersWorld: resolveStepMetersWorld() });
                try { scroll.begin?.(context); } catch { }
            },
            move: (deltaMeters, totalDeltaMeters, context) => {
                if (typeof scroll.move === "function") {
                    try { scroll.move(deltaMeters, totalDeltaMeters, context); } catch { }
                    return;
                }
                if (typeof scroll.step !== "function")
                    return;
                const key = sourceId(context);
                const state = sourceStates.get(key) ?? { accumulatorMeters: 0, stepMetersWorld: resolveStepMetersWorld() };
                state.accumulatorMeters += Number(deltaMeters) || 0;
                sourceStates.set(key, state);
                const stepMeters = Math.max(0.001, Number(state.stepMetersWorld) || resolveStepMetersWorld());
                let safety = 0;
                while (Math.abs(state.accumulatorMeters) >= stepMeters && safety++ < 4) {
                    const direction = state.accumulatorMeters > 0 ? 1 : -1;
                    try { scroll.step(direction, { ...context, direction }); } catch { }
                    state.accumulatorMeters -= direction * stepMeters;
                }
            },
            end: (context) => {
                sourceStates.delete(sourceId(context));
                try { scroll.end?.(context); } catch { }
            },
            cancel: (context) => {
                sourceStates.delete(sourceId(context));
                try { scroll.cancel?.(context); } catch { }
            },
        };
        return true;
    }

    enableHandGrab(target, profile = {}) {
        target.acceptedModalities = Array.isArray(target.acceptedModalities) ? target.acceptedModalities.slice() : [];
        target.acceptedInteractionTypes = Array.isArray(target.acceptedInteractionTypes) ? target.acceptedInteractionTypes.slice() : [];
        appendUnique(target.acceptedModalities, "hand");
        appendUnique(target.acceptedInteractionTypes, "grab");
        target.handGrab = {
            proximityMeters: Math.max(0.02, Number(profile.proximityMeters) || 0.05),
            priority: Number.isFinite(Number(profile.priority)) ? Number(profile.priority) : (Number(target.priority) || 0),
            regionRoot: profile.regionRoot?.isObject3D ? profile.regionRoot : (target.root?.isObject3D ? target.root : target.object),
        };
        this.makeHoverSourceAware(target);
        return true;
    }

    enableHandRay(target) {
        const modalities = Array.isArray(target.acceptedModalities) ? target.acceptedModalities : [];
        const interactionTypes = Array.isArray(target.acceptedInteractionTypes) ? target.acceptedInteractionTypes : [];
        const controllerRayTarget = modalities.includes("controller") && interactionTypes.includes("ray-hover");
        const existingHandRayTarget = modalities.includes("hand")
            && (interactionTypes.includes(XR_HAND_RAY_INTERACTION_TYPE) || interactionTypes.includes("hand-ray-pinch"));
        if (!controllerRayTarget && !existingHandRayTarget)
            return false;

        target.acceptedModalities = modalities.slice();
        target.acceptedInteractionTypes = interactionTypes.slice();
        appendUnique(target.acceptedModalities, "hand");
        appendUnique(target.acceptedInteractionTypes, XR_HAND_RAY_INTERACTION_TYPE);
        this.makeHoverSourceAware(target);
        return true;
    }

    enableAboutArcHandGesture(target) {
        target.acceptedModalities = Array.isArray(target.acceptedModalities) ? target.acceptedModalities.slice() : [];
        target.acceptedInteractionTypes = Array.isArray(target.acceptedInteractionTypes) ? target.acceptedInteractionTypes.slice() : [];
        appendUnique(target.acceptedModalities, "hand");
        appendUnique(target.acceptedInteractionTypes, XR_HAND_ABOUT_ARC_GESTURE_INTERACTION_TYPE);
        // The Arc owns real visible semantic surfaces, so the existing registry
        // occlusion authority must stop both controller and hand rays at the
        // nearest eligible Arc object before target priority can select behind it.
        target.blocksRaycastBehind = true;
        this.makeHoverSourceAware(target);
        return true;
    }

    enableDirectPoke(target, profile) {
        target.acceptedModalities = Array.isArray(target.acceptedModalities) ? target.acceptedModalities.slice() : [];
        target.acceptedInteractionTypes = Array.isArray(target.acceptedInteractionTypes) ? target.acceptedInteractionTypes.slice() : [];
        appendUnique(target.acceptedModalities, "hand");
        appendUnique(target.acceptedInteractionTypes, DIRECT_POKE_TYPE);
        const projectGate = target.handRayProject?.isEnabled;
        const profileGate = profile.isEnabled;
        const directSurfaceGate = target.directSurfaceScroll?.isEnabled;
        target.directPoke = {
            ...profile,
            regionRoot: profile.regionRoot?.isObject3D ? profile.regionRoot : (target.root?.isObject3D ? target.root : target.object),
            ...(typeof projectGate === "function" || typeof profileGate === "function" || typeof directSurfaceGate === "function" ? {
                isEnabled: (handState, currentTarget, object) => {
                    if (typeof profileGate === "function" && profileGate(handState, currentTarget, object) === false)
                        return false;
                    if (typeof directSurfaceGate === "function" && directSurfaceGate({
                        sourceId: `hand:${handState?.handedness ?? "none"}`,
                        handedness: handState?.handedness ?? "none",
                        sourceKind: "hand",
                        interactionType: DIRECT_POKE_TYPE,
                    }) === false)
                        return false;
                    if (typeof projectGate === "function" && projectGate({
                        sourceId: `hand:${handState?.handedness ?? "none"}`,
                        handedness: handState?.handedness ?? "none",
                        sourceKind: "hand",
                        interactionType: DIRECT_POKE_TYPE,
                    }) === false)
                        return false;
                    return true;
                },
            } : {}),
        };
        this.makeHoverSourceAware(target);
        return true;
    }

    makeHoverSourceAware(target) {
        if (target.__jamosPass69469HoverWrapped || typeof target.onHoverChange !== "function")
            return;
        const original = target.onHoverChange;
        const sources = new Set();
        let aggregate = false;
        target.onHoverChange = (hovered, context = {}) => {
            const key = sourceKey(context);
            if (hovered)
                sources.add(key);
            else
                sources.delete(key);
            const next = sources.size > 0;
            if (next === aggregate)
                return;
            aggregate = next;
            original(next, context);
        };
        target.__jamosPass69469HoverWrapped = true;
    }

    findImmersiveRail(target) {
        let cursor = target?.root ?? target?.object ?? null;
        let guard = 0;
        while (cursor && guard++ < 40) {
            if (typeof cursor.next === "function"
                && typeof cursor.previous === "function"
                && typeof cursor.getFocusedIndex === "function")
                return cursor;
            cursor = cursor.parent ?? null;
        }
        return null;
    }

    enableImmersiveCardHand(target) {
        const rail = this.findImmersiveRail(target);
        if (!rail)
            return false;
        target.acceptedModalities = Array.isArray(target.acceptedModalities) ? target.acceptedModalities.slice() : [];
        target.acceptedInteractionTypes = Array.isArray(target.acceptedInteractionTypes) ? target.acceptedInteractionTypes.slice() : [];
        appendUnique(target.acceptedModalities, "hand");
        appendUnique(target.acceptedInteractionTypes, IMMERSIVE_CARD_HAND_TYPE);
        appendUnique(target.acceptedInteractionTypes, XR_HAND_RAIL_GESTURE_INTERACTION_TYPE);
        const cardIndex = Number(target.userData?.cardIndex);
        target.immersiveHand = {
            getLayout: () => rail.getLayout?.() ?? rail.getRequestedLayout?.() ?? "rail",
            isEnabled: () => rail.visible !== false
                && rail.isInteractionRegistrationActive?.() !== false
                && rail.isInteractionSuspended?.() !== true
                && Number.isInteger(cardIndex)
                && cardIndex === Number(rail.getFocusedIndex?.())
                && target.object?.userData?.jamosXRInputActive !== false
                && target.object?.userData?.ignoreXRRaycast !== true,
            onSwipe: (direction) => {
                if ((rail.getLayout?.() ?? "rail") !== "rail")
                    return false;
                if (direction === "next")
                    rail.next(1);
                else if (direction === "previous")
                    rail.previous(1);
                else
                    return false;
                rail.requestFiniteFrameWork?.(`pass69.469-immersive-hand-swipe:${direction}`);
                return true;
            },
            onPressFeedback: (amount) => {
                this.setFeedback(target.root ?? target.object, amount);
                rail.requestFiniteFrameWork?.("pass69.469-immersive-hand-press-feedback");
            },
        };
        target.handRayTelekinesis = {
            ownsPinch: () => this.handDistancePointerPolicy.pinchTelekinesisRayEnabled === true && this.gestures.ownsRailCardPinch(),
            isEnabled: (handState) => this.gestures.isTelekinesisEligible(handState, rail, cardIndex),
            isCaptureValid: (handState) => this.gestures.isTelekinesisCaptureValid(handState, rail, cardIndex),
            getSpaceRoot: () => this.gestures.getFrontStageRootObject(),
            onCaptureStart: (handState) => {
                this.gestures.markTelekinesisCaptureStarted(handState?.handedness);
                this.setFeedback(target.root ?? target.object, 0.18);
                rail.requestFiniteFrameWork?.("pass69.476-immersive-rail-telekinesis-capture-start");
            },
            onPreview: (_deltaX, tension) => {
                const amount = Math.max(0, Math.min(1, Number(tension) || 0));
                this.setFeedback(target.root ?? target.object, 0.18 + 0.30 * amount);
                rail.requestFiniteFrameWork?.("pass69.476-immersive-rail-telekinesis-preview");
            },
            onSwipe: (direction) => {
                if (!this.gestures.isRailModeActive() || !this.gestures.isRailSettled(rail))
                    return false;
                if (direction === "next")
                    rail.next(1);
                else if (direction === "previous")
                    rail.previous(1);
                else
                    return false;
                rail.requestFiniteFrameWork?.(`pass69.476-immersive-rail-telekinesis-swipe:${direction}`);
                return true;
            },
            onEnd: () => {
                this.setFeedback(target.root ?? target.object, 0);
                rail.requestFiniteFrameWork?.("pass69.476-immersive-rail-telekinesis-end");
            },
            onCancel: () => {
                this.setFeedback(target.root ?? target.object, 0);
                rail.requestFiniteFrameWork?.("pass69.476-immersive-rail-telekinesis-cancel");
            },
        };
        this.makeHoverSourceAware(target);
        return true;
    }

    setFeedback(root, amount) {
        if (!root?.isObject3D)
            return;
        const normalized = Math.max(0, Math.min(1, Number(amount) || 0));
        let record = this.feedbackByRoot.get(root);
        if (!record) {
            record = { amount: 0, appliedAmount: 0 };
            this.feedbackByRoot.set(root, record);
        }
        record.amount = normalized;
    }

    removeAppliedFeedback() {
        for (const [root, record] of this.feedbackByRoot) {
            const applied = Number(record.appliedAmount) || 0;
            if (applied > 0 && root?.isObject3D) {
                root.position.z += 0.012 * applied;
                const factor = 1 - 0.006 * applied;
                if (factor > 0.0001)
                    root.scale.multiplyScalar(1 / factor);
                root.updateMatrix?.();
            }
            record.appliedAmount = 0;
            if (record.amount <= 0)
                this.feedbackByRoot.delete(root);
        }
    }

    applyPostLayoutFeedback() {
        if (!this.running)
            return;
        for (const [root, record] of this.feedbackByRoot) {
            const amount = Number(record.amount) || 0;
            if (amount <= 0 || !root?.isObject3D)
                continue;
            root.position.z -= 0.012 * amount;
            root.scale.multiplyScalar(1 - 0.006 * amount);
            root.updateMatrix?.();
            root.updateMatrixWorld?.(true);
            record.appliedAmount = amount;
        }
    }

    setDebugVisible(visible) {
        const nextVisible = visible === true;
        this.debugPresentationPhase = nextVisible
            ? XR_HAND_DEBUG_PRESENTATION_PHASE.ACTIVE
            : XR_HAND_DEBUG_PRESENTATION_PHASE.DORMANT;
        this.structuralPointerFrame.setDebugVisible?.(nextVisible);
        this.handRay.setDebugVisible?.(nextVisible && this.handDistancePointerPolicy?.enabled === true);
        this.gestures.setDebugVisible?.(nextVisible);
        this.handSurfaceProxyRig.setDebugVisible?.(nextVisible);
        if (this.manualSprawlContactDebug?.root)
            this.manualSprawlContactDebug.root.visible = nextVisible;
    }

    dispose(reason = "dispose") {
        globalThis.removeEventListener?.("jamos:xr-authored-settings-control-intent", this.pointerSettingsListener);
        globalThis.removeEventListener?.("jamos:xr-hand-pointer-state-request", this.pointerStateRequestListener);
        void reason;
        this.removeAppliedFeedback();
        this.poke.cancelAll?.(this.events, performance.now(), this.arbiter);
        this.handGrab.cancelAll?.(this.events, performance.now(), "immersive-runtime-dispose");
        this.immersiveCards.cancelAll?.(this.events);
        this.gestures.resetGestureState?.(performance.now(), "immersive-runtime-dispose");
        this.limbNavigationGestures.reset?.(performance.now(), "immersive-runtime-dispose");
        this.sampler.reset?.();
        this.sampler.detachSession?.();
        this.indexAim.reset?.();
        this.structuralPointerFrame.reset?.();
        this.structuralPointerFrame.dispose?.();
        this.pointerLifecycle.reset?.();
        if (this.handDistancePointerPolicy?.enabled !== true) {
            this.pointerLifecycle.forcePolicyRetract?.("left", performance.now());
            this.pointerLifecycle.forcePolicyRetract?.("right", performance.now());
            this.handRay.cancelAll?.(this.arbiter, this.events, performance.now());
        }
        this.confirmGesture.reset?.();
        this.handSprawlGesture.reset?.();
        this.wristControlPresenter.dispose?.();
        this.handSurfaceProxyRig.dispose?.();
        this.disposeManualSprawlContactDebug();
        this.dispatchHandSessionPresentationEvent(
            XR_HAND_SESSION_PRESENTATION_EVENT.SESSION_STOPPED,
            performance.now(),
            "immersive-runtime-dispose",
        );
        this.handPresentation.dispose?.();
        this.handPresentation.reset?.(performance.now());
        this.handRay.dispose?.(this.arbiter, this.events);
        this.holographicHands.dispose?.();
        this.session = null;
        this.running = false;
        this.sourceScratch.length = 0;
        this.sourceSeen.clear();
        this.gestureHandsScratch.length = 0;
        this.controllerPhysicalStateBySide.set("left", "unknown");
        this.controllerPhysicalStateBySide.set("right", "unknown");
        for (const lane of this.handLaneBySide.values()) {
            lane.active = false;
            lane.interactionArmed = false;
            lane.manualPresentationCommandPhase = XR_HAND_MANUAL_PRESENTATION_COMMAND_LANE_PHASE.DORMANT;
            lane.sourceRef = null;
        }
        this.feedbackByRoot.clear();
    }
}
