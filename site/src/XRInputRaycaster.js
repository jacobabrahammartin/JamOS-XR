// @ts-nocheck
import * as THREE from "three";
import { XRControllerModelFactory } from "three/examples/jsm/webxr/XRControllerModelFactory.js";
import { defaultXRInteractionTargetRegistry, getXRInteractionTarget, XR_INTERACTION_LAYER } from "./XRInteractionTargets.js";
import { XRInputSourceRegistry } from "./xr/input/XRInputSourceRegistry.js";
import { XRActivityMonitor } from "./xr/input/XRActivityMonitor.js";
import { XRControllerInputSystem } from "./xr/controllers/XRControllerInputSystem.js";
import { XRControllerRaySystem } from "./xr/controllers/XRControllerRaySystem.js";
import { XRControllerGrabDragSystem } from "./xr/controllers/XRControllerGrabDragSystem.js";
import { XRControllerWireframeVFXAuthority } from "./xr/controllers/XRControllerWireframeVFXAuthority.js";
import { XRControllerEntryPresentationAuthority } from "./xr/controllers/XRControllerEntryPresentationAuthority.js";
import { sharedXRSectionNavigationAuthority } from "./xr/navigation/XRSectionNavigationAuthority.js";
import { certifyControllerGripPoseFrame, getControllerPoseFrameDiagnostics } from "./xr/input/XRInputPoseFrame.js";
import { resolveXRHandControllerCoexistence } from "./xr/hands/XRHandControllerCoexistencePolicy.js";
const RAY_COLOR_IDLE = new THREE.Color(0x00baff);
const RAY_COLOR_ACTIVE = new THREE.Color(0x7efcff);
const RAY_COLOR_PRESS = new THREE.Color(0xb9ffff);
const HAND_RAY_COLOR_IDLE = new THREE.Color(0x6fe2ff);
const HAND_RAY_COLOR_ACTIVE = new THREE.Color(0xb2ffff);
const HEAD_RAY_COLOR_IDLE = new THREE.Color(0x76e7ff);
const HEAD_RAY_COLOR_ACTIVE = new THREE.Color(0xe2ffff);
const HEAD_POINTER_DWELL_SECONDS = 1.0;
const HEAD_POINTER_COOLDOWN_SECONDS = 0.35;
const HAND_PINCH_ON_DISTANCE = 0.028;
const HAND_PINCH_OFF_DISTANCE = 0.036;
const HAND_CONFIDENCE_MIN_DIRECTION = 0.0025;
const HAND_DIRECTION_SMOOTHING = 18;
const HAND_ORIGIN_SMOOTHING = 22;
const HAND_PINCH_DISTANCE_SMOOTHING = 26;
const AXIS_INPUT_DEADZONE = 0.12;
const HOVER_RETENTION_BONUS = 0.18;
// PASS69.125 — bounded exit-watch cadence while a hover session is open and
// the ray is stationary (a target can move or retire under a still ray).
const HOVER_SESSION_STATIONARY_SAMPLE_INTERVAL_MS = 90;
const HOVER_RETENTION_DISTANCE_BONUS = 0.08;
const HOVER_RETENTION_DISTANCE_SLACK = 0.1;
// PASS69.173 — selection is a continuation of the same controller's hover
// session, not a fresh global priority contest. When trigger-down begins, the
// exact target already hovered by that pointer owns the activation provided the
// current ray still intersects one of that target's trigger-enabled surfaces.
// This prevents unrelated/stale high-priority targets from stealing a year-pill
// press between the ray-hover and trigger-press lanes.
const PRESS_CAPTURE_INTERACTION_TYPE = "trigger-press";
// Per-level weight for XRInteractionTarget.priority in the ray hit score. Far larger
// than any distance (<~20m) or hover-retention bonus (<0.5), so a higher-priority target
// (e.g. a project folder icon, priority 20) always beats a lower-priority catch-all hit
// plane (priority 0) it overlaps — fixing icons being "swallowed" by the card plane.
const XR_INTERACTION_PRIORITY_SCALE = 1000;
const CONTROLLER_RAY_FAR = 12;
const HAND_RAY_FAR = 7;
const HEAD_RAY_FAR = 8;
const CONTROLLER_RAYCAST_POSITION_EPSILON_SQ = 0.000144; // ~1.2cm; below this, reuse the last semantic ray result.
const HAND_RAYCAST_POSITION_EPSILON_SQ = 0.0004; // ~2cm; hand tracking jitters more than controllers.
const CONTROLLER_RAYCAST_DIRECTION_DOT_MIN = 0.99975; // ~1.3deg.
const HAND_RAYCAST_DIRECTION_DOT_MIN = 0.9994; // ~2deg.
const EMPTY_GAMEPAD_BUTTONS = Object.freeze([]);
const EMPTY_GAMEPAD_AXES = Object.freeze([]);

// PASS69.500 — source presence, spatial pose, ownership, and interaction are
// separate truths. A WebXR source may exist before a current-frame pose does;
// unresolved pose must never render or emit a spatial interaction at XR origin.
const XR_CONTROLLER_POSE_PHASE = Object.freeze({
    UNAVAILABLE: "unavailable",
    AWAITING_CURRENT_POSE: "awaiting-current-pose",
    TRACKED: "tracked",
    DEGRADED: "degraded",
    POSE_LOST: "pose-lost",
});
// PASS69.506 — target-ray presentation continuity is allowed a short typed
// degraded interval after a proven pose. Interaction remains TRACKED-only.
const CONTROLLER_TARGET_RAY_DEGRADED_GRACE_MS = 120;
const XR_CONTROLLER_GRIP_MEMORY_PHASE = Object.freeze({
    EMPTY: "empty",
    PROVEN: "proven",
});
const XR_CONTROLLER_INDEX_BY_HANDEDNESS = Object.freeze({
    left: 0,
    right: 1,
});
const XR_CONTROLLER_PHYSICAL_STATE_TRANSITION_ACTION = Object.freeze({
    changed: 'controllerPhysicalStateObserved',
});

function resolveControllerPosePhase(previousPhase, sourcePresent, pose) {
    if (!sourcePresent)
        return XR_CONTROLLER_POSE_PHASE.UNAVAILABLE;
    if (pose)
        return XR_CONTROLLER_POSE_PHASE.TRACKED;
    return previousPhase === XR_CONTROLLER_POSE_PHASE.TRACKED
        || previousPhase === XR_CONTROLLER_POSE_PHASE.POSE_LOST
        ? XR_CONTROLLER_POSE_PHASE.POSE_LOST
        : XR_CONTROLLER_POSE_PHASE.AWAITING_CURRENT_POSE;
}

function resolveControllerTargetRayPosePhase(previousPhase, sourcePresent, pose, lastTrackedAtMs, nowMs) {
    if (!sourcePresent)
        return XR_CONTROLLER_POSE_PHASE.UNAVAILABLE;
    if (pose)
        return XR_CONTROLLER_POSE_PHASE.TRACKED;
    const previouslySpatial = previousPhase === XR_CONTROLLER_POSE_PHASE.TRACKED
        || previousPhase === XR_CONTROLLER_POSE_PHASE.DEGRADED
        || previousPhase === XR_CONTROLLER_POSE_PHASE.POSE_LOST;
    if (!previouslySpatial)
        return XR_CONTROLLER_POSE_PHASE.AWAITING_CURRENT_POSE;
    const ageMs = Math.max(0, (Number(nowMs) || 0) - (Number(lastTrackedAtMs) || 0));
    return ageMs <= CONTROLLER_TARGET_RAY_DEGRADED_GRACE_MS
        ? XR_CONTROLLER_POSE_PHASE.DEGRADED
        : XR_CONTROLLER_POSE_PHASE.POSE_LOST;
}

function readCurrentXRPose(frame, space, referenceSpace) {
    if (!frame || !space || !referenceSpace)
        return null;
    try {
        return frame.getPose(space, referenceSpace) ?? null;
    }
    catch {
        return null;
    }
}
export class XRInputRaycaster {
    optimizationAuthority = "PASS69.217-zero-visual-delta-xr-hot-path";
    renderer;
    controllerModelFactory = new XRControllerModelFactory();
    tempMatrix = new THREE.Matrix4();
    origin = new THREE.Vector3();
    direction = new THREE.Vector3();
    hits = [];
    // PASS69.150: retain one semantic hit per controller source. The array is
    // still ordered with the primary cursor hit first, but secondary controller
    // observations are no longer discarded before semantic hover reconciliation.
    lastSemanticHitByPointerId = new Map();
    controllers = [];
    hands = []; // PASS69.113: retained empty for API/diagnostic compatibility; hand interaction is disabled.
    headPointer;
    colorScratch = new THREE.Color();
    poseScratchA = new THREE.Vector3();
    poseScratchB = new THREE.Vector3();
    poseScratchC = new THREE.Vector3();
    headOrigin = new THREE.Vector3();
    headDirection = new THREE.Vector3();
    headTarget = new THREE.Vector3();
    pointerStates = [];
    inputSourceScratch = [];
    usedInputSourceScratch = new Set();
    controllerPoseSession = null;
    poseFrameId = 0;
    poseFrameCertificationPosition = new THREE.Vector3();
    poseFrameCertificationQuaternion = new THREE.Quaternion();
    poseFrameCertificationScale = new THREE.Vector3();
    intersectionsScratch = [];
    pressCaptureObjectsScratch = [];
    // PASS69.391 — structural interaction ownership. Empty means the existing
    // global JamOS interaction lane. Gateway installs one scoped root only while
    // it owns XR input, then removes it on teardown; no per-target mode branches.
    interactionScopeRoots = [];
    capturedPressHitScratch = {
        target: null,
        object: null,
        point: new THREE.Vector3(),
        distance: 0,
    };
    diagnosticsSnapshot = {
        leftControllerConnected: false,
        rightControllerConnected: false,
        handsActive: false,
        headPointerActive: false,
        dominantInputSource: "unknown",
        pinchDetected: false,
        triggerPressed: false,
        squeezePressed: false,
        auxPressed: false,
        hoveredTargetId: null,
        activeSemanticTargetId: null,
    };
    hasTrackedControllerForSort = false;
    hasTrackedHandForSort = false;
    frameDt = 1 / 72;
    lastHoveredTargetId = null;
    firstValidRayHitDescriptorSignature = "";
    activeSemanticTargetId = null;
    externalSemanticDistanceByPointerId = new Map();
    externalSemanticUnboundedPointerIds = new Set();
    sourceRegistry = new XRInputSourceRegistry();
    activityMonitor = new XRActivityMonitor();
    controllerInputSystem = new XRControllerInputSystem();
    controllerRaySystem = new XRControllerRaySystem();
    controllerGrabDragSystem = new XRControllerGrabDragSystem();
    controllerWireframeVFX = new XRControllerWireframeVFXAuthority();
    controllerEntryPresentation = new XRControllerEntryPresentationAuthority(this.controllerWireframeVFX);
    // PASS69.113: controller-only XR interaction. Hand ray, pinch, physical poke, and hand grab systems are intentionally not instantiated.
    semanticEventQueue = [];
    rayHitScratch = [];
    interactionRaysSampledThisFrame = false;
    nativeCursorSystem = null;
    // Pass 64: native cursor processing/ownership is separate from visual drawing.
    nativeCursorEnabled = true;
    nativeCursorVisualState = 'authored-mesh';
    nativeCursorFallbackPoint = new THREE.Vector3();
    nativeCursorFallbackNormal = new THREE.Vector3();
    // PASS69.274: WebXR event edges are latched independently from gamepad
    // button reporting. This guarantees a press/release ripple can be placed at
    // the native cursor fallback point even when the controller ray hits nothing.
    nativeCursorSelectStartPending = new Set();
    nativeCursorSelectEndPending = new Set();
    nativeCursorSqueezeStartPending = new Set();
    nativeCursorSqueezeEndPending = new Set();
    nativeCursorEmptySpacePressEdgeCount = 0;
    nativeCursorEmptySpaceReleaseEdgeCount = 0;
    nativeCursorHitStateScratch = {
        hasHit: false,
        point: null,
        normal: null,
        target: null,
        sourceId: '',
        sourceKind: 'unknown',
        handedness: 'none',
    };
    constructor(renderer) {
        this.renderer = renderer;
        this.installControllers();
        this.headPointer = this.createPointerState("head:0", -1, "head", "none");
        this.headPointer.dwellTargetId = "";
        this.headPointer.dwellTime = 0;
        this.headPointer.dwellCooldown = 0;
        this.headPointer.distanceBias = 1.5;
        this.headPointer.group.name = "XRHeadPointer";
        this.headPointer.line.visible = false;
        // Pass 69.17: head/gaze/dwell input is forbidden for Jam OS XR UI.
        // Keep the legacy headPointer object only for diagnostics/reset safety; never include it
        // in active pointer states, raycast targets, native cursor source selection, or hit scoring.
        this.pointerStates.push(...this.controllers);
    }
    didSampleInteractionThisFrame() {
        return this.interactionRaysSampledThisFrame;
    }
    setControllerWireframeProfile(profileName, durationMs = 340) {
        this.controllerWireframeVFX.setAmbientProfile(profileName, durationMs);
    }
    setControllerWireframeColor(color) {
        this.controllerWireframeVFX.setColor(color);
    }
    getControllerWireframeDiagnostics() {
        return this.controllerWireframeVFX.getDiagnostics();
    }
    getControllerEntryPresentationDiagnostics() {
        return this.controllerEntryPresentation.getDiagnostics();
    }
    observeControllerPhysicalState(handedness, physicalState, nowMs = performance.now()) {
        const lane = this.sourceRegistry.getLane?.(handedness) ?? null;
        const previousState = lane?.controllerPhysicalState ?? 'unknown';
        const ownershipChanged = this.sourceRegistry.observeControllerPhysicalState?.(handedness, physicalState, nowMs) ?? false;
        const nextState = lane?.controllerPhysicalState ?? 'unknown';
        const transition = previousState === nextState ? 'stable' : 'changed';
        const action = XR_CONTROLLER_PHYSICAL_STATE_TRANSITION_ACTION[transition];
        this.controllerEntryPresentation[action]?.(
            XR_CONTROLLER_INDEX_BY_HANDEDNESS[handedness],
            nextState,
            nowMs,
        );
        return ownershipChanged;
    }
    setControllerLocatorVisualState(controllerIndex, state, nowMs = performance.now(), detail = null) {
        // Presentation consumes the locator's existing semantic transition detail;
        // it does not infer or create controller ownership. Body transition is
        // prepared first so locator wireframe and authored-body choreography can
        // share the same timestamp without either becoming semantic authority.
        const bodyChanged = this.controllerEntryPresentation.setLocatorBodyPresentation?.(
            controllerIndex,
            state,
            nowMs,
            detail,
        ) ?? false;
        const wireChanged = this.controllerWireframeVFX.setLocatorState?.(
            controllerIndex,
            state,
            nowMs,
            detail,
        ) ?? false;
        return wireChanged || bodyChanged;
    }
    isControllerLocatorVisible(controllerIndex) {
        return this.controllerWireframeVFX.isLocatorVisible?.(controllerIndex) === true;
    }
    getInteractionRegistryRevision() {
        return Number(defaultXRInteractionTargetRegistry.getRevision?.() ?? 0);
    }
    setInteractionScopeRoots(roots, reason = 'interaction-scope') {
        const next = [];
        const seen = new Set();
        for (const root of roots ?? []) {
            if (!root?.isObject3D || seen.has(root))
                continue;
            seen.add(root);
            next.push(root);
        }
        const unchanged = next.length === this.interactionScopeRoots.length
            && next.every((root, index) => root === this.interactionScopeRoots[index]);
        if (unchanged)
            return false;
        this.interactionScopeRoots = next;
        // Wake the existing event-sourced raycast lane exactly once at this scope
        // boundary. No additional revision arithmetic or per-frame Gateway check.
        defaultXRInteractionTargetRegistry.invalidateRaycastCaches?.(`interaction-scope:${reason}`);
        this.lastSemanticHitByPointerId.clear();
        this.lastHoveredTargetId = null;
        this.activeSemanticTargetId = null;
        for (const entry of this.controllers) {
            entry.lastTargetId = null;
            entry.lastTargetDistance = Number.POSITIVE_INFINITY;
            entry.hovered = false;
            entry.__jamosRaycastInitialized = false;
        }
        try {
            this.nativeCursorSystem?.clearTransientState?.();
        }
        catch { }
        try {
            document.body.dataset.jamosXRInteractionScope = next.length ? reason : 'global-jamos';
            document.body.dataset.jamosXRInteractionScopeRootCount = String(next.length);
        }
        catch { }
        return true;
    }
    clearInteractionScopeRoots(reason = 'interaction-scope-clear') {
        return this.setInteractionScopeRoots([], reason);
    }
    getInteractionScopeRoots() {
        return this.interactionScopeRoots.slice();
    }
    getPointerInteractionType(entry) {
        // PASS69.113: only controller pointers may produce XR semantic interaction.
        if (entry.kind !== "controller")
            return "disabled";
        return (entry.justPressed || entry.isPressed || this.nativeCursorSelectStartPending.has(entry.id)) ? "trigger-press" : "ray-hover";
    }
    isTargetAllowedForPressCapture(target) {
        if (!target)
            return false;
        if (target.userData?.captureTriggerOnHover !== true)
            return false;
        const modalities = target.acceptedModalities;
        if (modalities?.length && !modalities.includes("controller"))
            return false;
        const interactionTypes = target.acceptedInteractionTypes;
        if (interactionTypes?.length && !interactionTypes.includes(PRESS_CAPTURE_INTERACTION_TYPE))
            return false;
        return true;
    }
    isPressCaptureRaycastObjectEnabled(object) {
        if (!object || object.visible === false)
            return false;
        const data = object.userData ?? {};
        if (data.ignoreXRRaycast === true || data.jamosXRInputActive === false)
            return false;
        return true;
    }
    resolvePressCaptureObjects(target) {
        const out = this.pressCaptureObjectsScratch;
        out.length = 0;
        const dynamic = target.getRaycastObjects?.({
            modality: "controller",
            interactionType: PRESS_CAPTURE_INTERACTION_TYPE,
        });
        if (dynamic) {
            for (let i = 0; i < dynamic.length; i++) {
                const object = dynamic[i];
                if (this.isPressCaptureRaycastObjectEnabled(object))
                    out.push(object);
            }
            return out;
        }
        const object = target.object ?? null;
        if (this.isPressCaptureRaycastObjectEnabled(object))
            out.push(object);
        return out;
    }
    resolveCapturedPressHit(entry, preferredTargetId) {
        if (!entry.justPressed || !preferredTargetId)
            return null;
        const target = defaultXRInteractionTargetRegistry.getTargetById(preferredTargetId);
        if (!this.isTargetAllowedForPressCapture(target))
            return null;
        const objects = this.resolvePressCaptureObjects(target);
        if (!objects.length)
            return null;
        const previousLayerMask = entry.raycaster.layers.mask;
        entry.raycaster.layers.set(XR_INTERACTION_LAYER);
        this.intersectionsScratch.length = 0;
        const intersections = entry.raycaster.intersectObjects(objects, false, this.intersectionsScratch);
        entry.raycaster.layers.mask = previousLayerMask;
        if (!intersections.length) {
            this.intersectionsScratch.length = 0;
            return null;
        }
        let nearest = intersections[0];
        for (let i = 1; i < intersections.length; i++) {
            if (intersections[i].distance < nearest.distance)
                nearest = intersections[i];
        }
        this.intersectionsScratch.length = 0;
        const result = this.capturedPressHitScratch;
        result.target = target;
        result.object = nearest.object;
        result.point.copy(nearest.point);
        result.distance = nearest.distance;
        return result;
    }
    /**
     * PASS69.125 — explicit hover-lifecycle interaction phase machine.
     *
     * Interaction is modeled as going IN and OUT of hovering, because what
     * follows a hover is only ever another hover or a selection:
     *
     *   detached — pointer not connected/visible; owes exactly one settle
     *              sample on the transition so stale hover state is released.
     *   idle     — connected, ray stationary, no hover session: ZERO raycasts.
     *   seeking  — the ray is in motion with no session open; sampling exists
     *              to observe the hover-enter transition.
     *   hovering — a hover session is open. The SESSION owns sampling: exit
     *              and selection are only observable from inside it, so it
     *              samples every frame while the ray moves and at a bounded
     *              90 ms session cadence while the ray is still (a target can
     *              move or retire under a stationary ray).
     *   engaged  — press/squeeze is held inside the session; samples every
     *              frame until release settles back into hovering/seeking.
     *
     * Every transition has a typed cause recorded on the pointer. The two
     * event inputs — ray pose motion (a WebXR pose is a sampled fact, not a
     * dirty flag) and the event-sourced target-registry revision — open a
     * phase; nothing here is an accumulated "dirty" bit that something else
     * must remember to clear.
     */
    resolvePointerInteractionPhase(entry, registryRevision, interactionType, force) {
        if (entry.kind !== "controller")
            return { phase: 'detached', sample: false, cause: 'non-controller-pointer' };
        if (entry.targetRayPosePhase === XR_CONTROLLER_POSE_PHASE.DEGRADED) {
            return {
                phase: entry.lastTargetId ? 'hovering' : 'idle',
                sample: false,
                cause: 'target-ray-degraded-retain-last-proven-presentation',
            };
        }
        if (force)
            return { phase: entry.__jamosInteractionPhase ?? 'seeking', sample: true, cause: 'forced-active-drag-or-grab' };
        if (!entry.connected || !entry.group.visible) {
            const owesSettle = entry.__jamosRaycastLastConnected === true || !!entry.lastTargetId;
            return { phase: 'detached', sample: owesSettle, cause: owesSettle ? 'detach-settle-release-hover' : 'detached' };
        }
        if (!entry.__jamosRaycastInitialized || entry.__jamosRaycastLastConnected !== true) {
            return { phase: 'seeking', sample: true, cause: 'attach-settle' };
        }
        // Event-sourced reconcile: the interaction target set changed
        // (registration / eligibility transition), or this pointer's lane moved.
        if (entry.__jamosRaycastRegistryRevision !== registryRevision)
            return { phase: 'seeking', sample: true, cause: 'target-set-revision' };
        if (entry.__jamosRaycastInteractionType !== interactionType)
            return { phase: 'seeking', sample: true, cause: 'interaction-lane-change' };
        const sessionOpen = !!entry.lastTargetId;
        const pressActive = entry.justPressed || entry.isPressed || entry.squeezeJustPressed || entry.squeezePressed || entry.auxButtonJustPressed || entry.thumbstickJustPressed
            || this.nativeCursorSelectStartPending.has(entry.id) || this.nativeCursorSelectEndPending.has(entry.id)
            || this.nativeCursorSqueezeStartPending.has(entry.id) || this.nativeCursorSqueezeEndPending.has(entry.id);
        if (pressActive) {
            return sessionOpen
                ? { phase: 'engaged', sample: true, cause: 'selection-engaged-inside-hover-session' }
                : { phase: 'seeking', sample: true, cause: 'press-outside-session-seek-target' };
        }
        const ray = entry.raycaster.ray;
        const posEpsilonSq = entry.kind === "hand" ? HAND_RAYCAST_POSITION_EPSILON_SQ : CONTROLLER_RAYCAST_POSITION_EPSILON_SQ;
        const dirDotMin = entry.kind === "hand" ? HAND_RAYCAST_DIRECTION_DOT_MIN : CONTROLLER_RAYCAST_DIRECTION_DOT_MIN;
        const rayMoved = entry.__jamosRaycastOrigin.distanceToSquared(ray.origin) > posEpsilonSq
            || entry.__jamosRaycastDirection.dot(ray.direction) < dirDotMin;
        if (sessionOpen) {
            if (rayMoved)
                return { phase: 'hovering', sample: true, cause: 'hover-session-ray-motion' };
            const lastAt = Number(entry.__jamosHoverSessionLastSampleAt ?? 0);
            const nowMs = this.getNowMs();
            if (nowMs - lastAt >= HOVER_SESSION_STATIONARY_SAMPLE_INTERVAL_MS) {
                return { phase: 'hovering', sample: true, cause: 'hover-session-cadence-exit-watch' };
            }
            return { phase: 'hovering', sample: false, cause: 'hover-session-stationary-between-cadence' };
        }
        if (rayMoved)
            return { phase: 'seeking', sample: true, cause: 'ray-motion-seek-hover-enter' };
        return { phase: 'idle', sample: false, cause: 'stationary-no-session' };
    }
    shouldSamplePointerRay(entry, registryRevision, interactionType, force = false) {
        const decision = this.resolvePointerInteractionPhase(entry, registryRevision, interactionType, force);
        entry.__jamosInteractionPhase = decision.phase;
        entry.__jamosInteractionPhaseCause = decision.cause;
        return decision.sample;
    }
    markPointerRaySampled(entry, registryRevision, interactionType) {
        entry.__jamosHoverSessionLastSampleAt = this.getNowMs();
        entry.__jamosRaycastInitialized = true;
        entry.__jamosRaycastLastConnected = !!entry.connected;
        entry.__jamosRaycastRegistryRevision = registryRevision;
        entry.__jamosRaycastInteractionType = interactionType;
        entry.__jamosRaycastOrigin.copy(entry.raycaster.ray.origin);
        entry.__jamosRaycastDirection.copy(entry.raycaster.ray.direction);
    }
    shouldSampleInteractionRays(force = false) {
        if (force)
            return true;
        const registryRevision = this.getInteractionRegistryRevision();
        for (const entry of this.getPointerStates()) {
            const interactionType = this.getPointerInteractionType(entry);
            if (this.shouldSamplePointerRay(entry, registryRevision, interactionType, false))
                return true;
        }
        return false;
    }
    markInteractionRaysSkipped() {
        this.interactionRaysSampledThisFrame = false;
    }
    getThumbstickVector(index) {
        const state = this.getControllerState(index);
        if (!state)
            return null;
        return { x: state.thumbstickX, y: state.thumbstickY };
    }
    getNavigationController() {
        for (let i = 0; i < this.controllers.length; i++) {
            const entry = this.controllers[i];
            if (entry.connected && (Math.abs(entry.thumbstickX) > 0.2 || Math.abs(entry.thumbstickY) > 0.2))
                return entry;
        }
        return this.getPrimaryController();
    }
    getControllerGroups() {
        return this.controllers.flatMap((entry) => entry.gripGroup ? [entry.group, entry.gripGroup] : [entry.group]);
    }
    getControllerStates() {
        return this.controllers;
    }
    getPoseFrameId() {
        return this.poseFrameId;
    }
    getPoseFrameDiagnostics() {
        return this.controllers.map((controller) => getControllerPoseFrameDiagnostics(controller));
    }
    reconcilePerSideOwnership(nowMs = performance.now()) {
        for (const entry of this.controllers) {
            const handedness = entry?.handedness;
            if (handedness !== "left" && handedness !== "right")
                continue;
            const lane = this.sourceRegistry.getLane?.(handedness) ?? null;
            const ownerEpoch = Number(lane?.ownerEpoch ?? 0);
            const coexistence = resolveXRHandControllerCoexistence({
                handPresent: lane?.handPresent === true,
                handPoseReady: lane?.handPresent === true,
                controllerPresent: entry.sourcePresent === true,
                controllerPoseReady: entry.targetRayPosePhase === XR_CONTROLLER_POSE_PHASE.TRACKED
                    || entry.targetRayPosePhase === XR_CONTROLLER_POSE_PHASE.DEGRADED,
                ownerKind: lane?.ownerKind ?? null,
            });
            const controllerOwned = coexistence.controllerInteractionActive;
            if (entry.lastOwnerEpoch !== ownerEpoch) {
                if (entry.connected && !controllerOwned)
                    this.releaseControllerInteractions(entry, "post-hand-intent-owner-yield", nowMs);
                entry.lastOwnerEpoch = ownerEpoch;
                entry.interactionArmed = controllerOwned ? false : entry.interactionArmed;
                entry.lastSourceTransitionAtMs = nowMs;
                entry.lastSourceTransitionReason = controllerOwned
                    ? "post-hand-intent-controller-owner-await-neutral"
                    : "post-hand-intent-controller-yield";
            }
            // PASS69.506 — presentation ownership and interaction arming are
            // separate truths. A controller-owned ray stays present while input
            // waits for a neutral re-arm after a pose/ownership interruption.
            entry.connected = controllerOwned;
            if (!controllerOwned) {
                entry.group.visible = false;
                entry.line.visible = false;
                entry.selectPressed = false;
                entry.selectJustPressed = false;
                entry.squeezePressed = false;
                entry.squeezeJustPressed = false;
                entry.isPressed = false;
                entry.justPressed = false;
                entry.thumbstickX = 0;
                entry.thumbstickY = 0;
                entry.rawThumbstickX = 0;
                entry.rawThumbstickY = 0;
            }
        }
    }
    getPointerStates() {
        return this.pointerStates;
    }
    consumeSemanticEvents(out = []) {
        for (const event of this.semanticEventQueue)
            out.push(event);
        this.semanticEventQueue.length = 0;
        return out;
    }
    setInputArbiter(arbiter) {
        this.__jamosInputArbiter = arbiter;
    }
    setNativeCursorSystem(system) {
        if (this.nativeCursorSystem === system)
            return;
        this.nativeCursorSystem?.setInputRaycasterActive?.(false, 'raycaster-system-detach');
        this.nativeCursorSystem?.clearTransientState?.();
        this.nativeCursorSystem = system;
        if (this.nativeCursorSystem) {
            this.nativeCursorSystem.setVisualState?.(this.nativeCursorVisualState, 'raycaster-system-attach');
            this.nativeCursorSystem.setInputRaycasterActive?.(this.nativeCursorEnabled, 'raycaster-system-attach');
        }
    }
    setNativeCursorEnabled(enabled) {
        this.nativeCursorEnabled = !!enabled;
        if (!this.nativeCursorSystem)
            return;
        this.nativeCursorSystem.setInputRaycasterActive?.(this.nativeCursorEnabled, this.nativeCursorEnabled
            ? 'raycaster-native-cursor-enabled'
            : 'raycaster-native-cursor-disabled');
        if (!this.nativeCursorEnabled) {
            this.nativeCursorSystem.clearTransientState?.();
        }
    }
    setNativeCursorVisualState(state) {
        if (state !== 'authored-mesh' && state !== 'minimal-native' && state !== 'hidden')
            return;
        if (this.nativeCursorVisualState === state)
            return;
        this.nativeCursorVisualState = state;
        this.nativeCursorSystem?.setVisualState?.(state, 'raycaster-visual-state');
    }
    setNativeCursorVisualEnabled(enabled) {
        this.setNativeCursorVisualState(enabled ? 'authored-mesh' : 'hidden');
    }
    clearNativeCursorState() {
        this.nativeCursorSystem?.clearTransientState?.();
    }
    getInputArbiterDiagnostics(arbiter) {
        return {
            sources: this.sourceRegistry.getDiagnostics(),
            sourceLanes: this.sourceRegistry.getLaneDiagnostics?.() ?? null,
            activity: this.activityMonitor.getDiagnostics(),
            targets: defaultXRInteractionTargetRegistry.getDiagnostics(),
            poke: { enabled: false, disabledReason: "pass69.113-controller-only" },
            controllerGrabTargets: this.controllerGrabDragSystem.getActiveTargetIds(),
            controllerPoseFrames: this.getPoseFrameDiagnostics(),
            controllerGrabPoseReuse: this.controllerGrabDragSystem.getDiagnostics?.() ?? null,
            handGrabTargets: [],
            arbiter: arbiter?.getDiagnostics?.() ?? null,
        };
    }
    setActiveSemanticTargetId(id) {
        this.activeSemanticTargetId = typeof id === "string" && id.trim().length > 0 ? id.trim() : null;
    }
    getHoveredTargetId() {
        return this.lastHoveredTargetId;
    }
    getActiveSemanticTargetId() {
        return this.activeSemanticTargetId;
    }
    applyExternalSemanticHits(hits) {
        this.externalSemanticDistanceByPointerId.clear();
        this.externalSemanticUnboundedPointerIds.clear();
        for (const hit of hits) {
            const pointerId = typeof hit?.pointerId === "string" ? hit.pointerId.trim() : "";
            const distance = Number(hit?.distance);
            if (!pointerId || !Number.isFinite(distance) || distance <= 0.01)
                continue;
            const unbounded = hit?.unboundedRayDistance === true;
            const resolvedDistance = unbounded
                ? Math.max(0.05, distance)
                : THREE.MathUtils.clamp(distance, 0.05, CONTROLLER_RAY_FAR);
            const existing = this.externalSemanticDistanceByPointerId.get(pointerId);
            if (existing == null || resolvedDistance < existing)
                this.externalSemanticDistanceByPointerId.set(pointerId, resolvedDistance);
            if (unbounded)
                this.externalSemanticUnboundedPointerIds.add(pointerId);
        }
        for (const entry of this.pointerStates) {
            if (!entry.connected)
                continue;
            const distance = this.externalSemanticDistanceByPointerId.get(entry.id);
            if (!Number.isFinite(distance))
                continue;
            // ArcSpine's dedicated About hit is an exact spatial hit and must own
            // its controller-ray length even if an unrelated central UI surface
            // happened to report a nearer hover in the parallel registry query.
            // Normal external semantics retain the prior non-overriding behavior.
            if (entry.hovered && !this.externalSemanticUnboundedPointerIds.has(entry.id))
                continue;
            entry.hovered = true;
            entry.line.scale.z = Math.max(0.05, Number(distance));
            this.applyLineVisual(entry);
        }
    }
    getDiagnosticsSnapshot() {
        const snapshot = this.diagnosticsSnapshot;
        let leftControllerConnected = false;
        let rightControllerConnected = false;
        const handsActive = false;
        const pinchDetected = false;
        let triggerPressed = false;
        let squeezePressed = false;
        let auxPressed = false;
        let activeController = null;
        let primary = null;
        for (const entry of this.controllers) {
            if (!entry.connected)
                continue;
            primary ??= entry;
            if (entry.selectJustPressed || entry.selectPressed || entry.squeezePressed || entry.hovered)
                primary = entry;
            if (entry.handedness === "left")
                leftControllerConnected = true;
            if (entry.handedness === "right")
                rightControllerConnected = true;
            if (entry.selectPressed)
                triggerPressed = true;
            if (entry.squeezePressed)
                squeezePressed = true;
            if (entry.auxButtonPressed)
                auxPressed = true;
            if (!activeController && (entry.selectPressed || entry.justPressed || entry.squeezePressed || entry.auxButtonPressed || entry.hovered)) {
                activeController = entry;
            }
        }
        activeController ??= primary;
        const headActive = this.headPointer.connected;
        let dominantInputSource = "unknown";
        if (activeController?.connected) {
            dominantInputSource = activeController.handedness === "left" ? "left-controller"
                : activeController.handedness === "right" ? "right-controller"
                    : "unknown";
        }
        else if (headActive) {
            dominantInputSource = "head";
        }
        snapshot.leftControllerConnected = leftControllerConnected;
        snapshot.rightControllerConnected = rightControllerConnected;
        snapshot.handsActive = handsActive;
        snapshot.headPointerActive = headActive;
        snapshot.dominantInputSource = dominantInputSource;
        snapshot.pinchDetected = pinchDetected;
        snapshot.triggerPressed = triggerPressed;
        snapshot.squeezePressed = squeezePressed;
        snapshot.auxPressed = auxPressed;
        snapshot.hoveredTargetId = this.lastHoveredTargetId;
        snapshot.activeSemanticTargetId = this.activeSemanticTargetId;
        snapshot.inputSources = this.sourceRegistry.getDiagnostics();
        snapshot.inputSourceLanes = this.sourceRegistry.getLaneDiagnostics?.() ?? null;
        snapshot.activityLevels = this.activityMonitor.getDiagnostics();
        snapshot.physicalPokeEnabled = false;
        snapshot.handPhysicsRigEnabled = false;
        snapshot.pokeStates = { enabled: false, disabledReason: "pass69.113-controller-only" };
        snapshot.grabTargets = [...this.controllerGrabDragSystem.getActiveTargetIds()];
        snapshot.controllerPoseFrameId = this.poseFrameId;
        snapshot.controllerPoseFrames = this.getPoseFrameDiagnostics();
        snapshot.controllerGrabPoseReuse = this.controllerGrabDragSystem.getDiagnostics?.() ?? null;
        snapshot.registeredTargets = defaultXRInteractionTargetRegistry.getDiagnostics();
        return snapshot;
    }
    getPrimaryController() {
        let selecting = null;
        let squeezing = null;
        let hovered = null;
        let right = null;
        let firstConnected = null;
        for (let i = 0; i < this.controllers.length; i++) {
            const entry = this.controllers[i];
            if (!entry.connected)
                continue;
            firstConnected ??= entry;
            if (entry.selectJustPressed)
                return entry;
            if (!selecting && entry.selectPressed)
                selecting = entry;
            if (!squeezing && entry.squeezePressed)
                squeezing = entry;
            if (!hovered && entry.hovered)
                hovered = entry;
            if (!right && entry.handedness === "right")
                right = entry;
        }
        return selecting ?? squeezing ?? hovered ?? right ?? firstConnected ?? this.controllers[0] ?? null;
    }
    getControllerState(index) {
        for (let i = 0; i < this.controllers.length; i++) {
            if (this.controllers[i].index === index)
                return this.controllers[i];
        }
        return null;
    }
    getControllerByHandedness(handedness) {
        let firstConnected = null;
        for (let i = 0; i < this.controllers.length; i++) {
            const entry = this.controllers[i];
            if (!entry.connected)
                continue;
            firstConnected ??= entry;
            if (entry.handedness === handedness)
                return entry;
        }
        return firstConnected;
    }
    resolveControllerSource(inputSources, entry, used) {
        const groupData = (entry.group.userData ?? {});
        const ref = groupData.__jamosInputSourceRef;
        if (ref && !used.has(ref) && !ref.hand) {
            for (let i = 0; i < inputSources.length; i++) {
                if (inputSources[i] === ref) {
                    used.add(ref);
                    return ref;
                }
            }
        }
        const preferred = entry.handedness !== "none" ? entry.handedness : (entry.index === 0 ? "left" : "right");
        const firstHand = preferred === "right" ? "right" : "left";
        const secondHand = preferred === "none" ? "right" : "none";
        const thirdHand = preferred === "left" ? "right" : preferred === "right" ? "left" : "none";
        for (let orderIndex = 0; orderIndex < 3; orderIndex++) {
            const hand = orderIndex === 0 ? firstHand : orderIndex === 1 ? secondHand : thirdHand;
            for (let i = 0; i < inputSources.length; i++) {
                const source = inputSources[i];
                if (source.hand || used.has(source) || source.handedness !== hand)
                    continue;
                used.add(source);
                return source;
            }
        }
        for (let i = 0; i < inputSources.length; i++) {
            const source = inputSources[i];
            if (source.hand || used.has(source) || source.targetRayMode !== "tracked-pointer")
                continue;
            used.add(source);
            return source;
        }
        for (let i = 0; i < inputSources.length; i++) {
            const source = inputSources[i];
            if (source.hand || used.has(source))
                continue;
            used.add(source);
            return source;
        }
        return null;
    }
    resolveHandSource(inputSources, entry, used) {
        const preferred = entry.handedness !== "none" ? entry.handedness : (entry.index === 0 ? "left" : "right");
        for (let i = 0; i < inputSources.length; i++) {
            const source = inputSources[i];
            if (used.has(source) || !source.hand || source.handedness !== preferred)
                continue;
            used.add(source);
            return source;
        }
        for (let i = 0; i < inputSources.length; i++) {
            const source = inputSources[i];
            if (used.has(source) || !source.hand)
                continue;
            used.add(source);
            return source;
        }
        return null;
    }
    releaseControllerInteractions(entry, reason = "controller-owner-yield", nowMs = performance.now()) {
        if (!entry)
            return;
        const sourceId = entry.id;
        const handedness = entry.handedness === "left" || entry.handedness === "right" ? entry.handedness : "none";
        this.controllerGrabDragSystem.cancelSource?.(sourceId, this.semanticEventQueue, handedness, reason);
        this.__jamosInputArbiter?.releaseSource?.(sourceId, reason);
        this.lastSemanticHitByPointerId.delete(sourceId);
        this.nativeCursorSelectStartPending.delete(sourceId);
        this.nativeCursorSelectEndPending.delete(sourceId);
        this.nativeCursorSqueezeStartPending.delete(sourceId);
        this.nativeCursorSqueezeEndPending.delete(sourceId);
        entry.lastTargetId = null;
        entry.lastTargetDistance = Number.POSITIVE_INFINITY;
        entry.hovered = false;
        entry.selectPressed = false;
        entry.selectJustPressed = false;
        entry.squeezePressed = false;
        entry.squeezeJustPressed = false;
        entry.isPressed = false;
        entry.justPressed = false;
        entry.auxPrimaryPressed = false;
        entry.auxPrimaryJustPressed = false;
        entry.auxSecondaryPressed = false;
        entry.auxSecondaryJustPressed = false;
        entry.auxButtonPressed = false;
        entry.auxButtonJustPressed = false;
        entry.thumbstickPressed = false;
        entry.thumbstickJustPressed = false;
        entry.interactionArmed = false;
        entry.__jamosInteractionPhase = "detached";
        entry.__jamosInteractionPhaseCause = reason;
        entry.__jamosRaycastInitialized = false;
        // Preserve one detached settle sample so XRSemanticBridge emits the
        // source-local hover/press end instead of leaving stale visual ownership.
        entry.__jamosRaycastLastConnected = true;
        entry.lastSourceTransitionAtMs = nowMs;
        entry.lastSourceTransitionReason = reason;
    }

    advanceControllerSourceEpoch(entry) {
        if (!entry)
            return 0;
        entry.controllerSourceEpoch = Math.max(0, Number(entry.controllerSourceEpoch ?? 0)) + 1;
        if (!Number.isSafeInteger(entry.controllerSourceEpoch))
            entry.controllerSourceEpoch = 1;
        return entry.controllerSourceEpoch;
    }

    releaseControllerSource(entry, previousSource, reason = "controller-source-lost", nowMs = performance.now()) {
        if (!entry)
            return;
        this.releaseControllerInteractions(entry, reason, nowMs);
        // Physical source loss must also clear transient WebXR button edges.
        // Otherwise a later same-object/source reacquisition could inherit a stale
        // select/squeeze press even though semantic ownership was correctly reset.
        entry.transientSelectPressed = false;
        entry.transientSqueezePressed = false;
        if (previousSource)
            this.advanceControllerSourceEpoch(entry);
        entry.__jamosBoundSourceRef = null;
        entry.sourcePresent = false;
        entry.poseSampleInitialized = false;
        entry.gripPosePhase = XR_CONTROLLER_POSE_PHASE.UNAVAILABLE;
        entry.gripPoseFrameId = -1;
        entry.targetRayPoseFrameId = -1;
        entry.targetRayPosePhase = XR_CONTROLLER_POSE_PHASE.UNAVAILABLE;
        entry.lastTargetRayPoseTrackedAtMs = 0;
        if (entry.gripGroup)
            entry.gripGroup.visible = this.controllerWireframeVFX.isLocatorVisible?.(entry.index) === true
                && entry.gripPoseMemoryPhase === XR_CONTROLLER_GRIP_MEMORY_PHASE.PROVEN;
        this.controllerEntryPresentation.controllerPoseLost(entry.index, nowMs);
        const actuator = previousSource?.gamepad?.hapticActuators?.[0];
        try { actuator?.reset?.(); } catch { }
    }

    updateControllers(frame, camera, dt = 1 / 72) {
        this.poseFrameId += 1;
        if (!Number.isSafeInteger(this.poseFrameId) || this.poseFrameId < 0)
            this.poseFrameId = 1;
        this.frameDt = Math.max(1 / 240, Math.min(0.1, dt));
        if (this.nativeCursorSystem && camera) {
            this.nativeCursorSystem.setCamera?.(camera);
        }
        const session = this.renderer.xr.getSession();
        const referenceSpace = this.renderer.xr.getReferenceSpace?.();

        if (this.controllerPoseSession !== session) {
            this.controllerPoseSession = session ?? null;
            for (const entry of this.controllers) {
                // Session identity is part of controller-source identity. Even if a
                // runtime reuses an XRInputSource object, grasp/calibration truth
                // from the previous session cannot cross this epoch boundary.
                this.advanceControllerSourceEpoch(entry);
                entry.gripPosePhase = XR_CONTROLLER_POSE_PHASE.UNAVAILABLE;
                entry.gripPoseFrameId = -1;
                entry.targetRayPoseFrameId = -1;
                entry.targetRayPosePhase = XR_CONTROLLER_POSE_PHASE.UNAVAILABLE;
                entry.lastTargetRayPoseTrackedAtMs = 0;
                entry.gripPoseMemoryPhase = XR_CONTROLLER_GRIP_MEMORY_PHASE.EMPTY;
                entry.poseSampleInitialized = false;
                entry.spatialPoseEpoch += 1;
                if (entry.gripGroup)
                    entry.gripGroup.visible = false;
            }
        }

        const inputSources = this.inputSourceScratch;
        inputSources.length = 0;
        const sessionSources = session?.inputSources;
        if (sessionSources) {
            for (const source of sessionSources)
                inputSources.push(source);
        }
        const nowMs = performance.now();
        // PASS69.500 — registry observes both standard inputSources and any
        // additional tracked hand sources. Controller resolution below remains
        // on JAM's established inputSources transport.
        this.sourceRegistry.updateFromSession(session, nowMs);
        const usedSources = this.usedInputSourceScratch;
        usedSources.clear();
        let hasController = false;
        for (const entry of this.controllers) {
            const source = this.resolveControllerSource(inputSources, entry, usedSources);
            const isControllerSource = !!source && !source.hand;
            const physicalHandedness = source?.handedness === "left" || source?.handedness === "right"
                ? source.handedness
                : entry.handedness;

            const previousSource = entry.__jamosBoundSourceRef ?? null;
            const sourceChanged = isControllerSource && previousSource !== source;
            if (previousSource && (!isControllerSource || sourceChanged))
                this.releaseControllerSource(entry, previousSource, sourceChanged ? "controller-source-object-rebind" : "controller-source-lost", nowMs);
            if (sourceChanged) {
                if (!previousSource)
                    this.advanceControllerSourceEpoch(entry);
                entry.__jamosBoundSourceRef = source;
                entry.sourcePresent = true;
                entry.poseSampleInitialized = false;
                entry.interactionArmed = false;
                entry.lastSourceTransitionAtMs = nowMs;
                entry.lastSourceTransitionReason = "controller-source-available-await-owner";
            }
            else {
                entry.sourcePresent = isControllerSource;
            }
            // Preserve the established Three.js controller group world-matrix
            // maintenance for downstream consumers, but do not use that matrix
            // as proof of current pose validity.
            entry.group.updateMatrixWorld(true);

            const gripPose = isControllerSource
                ? readCurrentXRPose(frame, source?.gripSpace, referenceSpace)
                : null;
            const targetRayPose = isControllerSource
                ? readCurrentXRPose(frame, source?.targetRaySpace, referenceSpace)
                : null;

            const previousGripPosePhase = entry.gripPosePhase;
            const nextGripPosePhase = resolveControllerPosePhase(
                previousGripPosePhase,
                isControllerSource,
                gripPose,
            );
            entry.gripPosePhase = nextGripPosePhase;
            if (previousGripPosePhase !== nextGripPosePhase) {
                entry.spatialPoseEpoch += 1;
                entry.lastGripPoseTransitionAtMs = nowMs;
                if (nextGripPosePhase === XR_CONTROLLER_POSE_PHASE.TRACKED)
                    this.controllerEntryPresentation.controllerPoseTracked(entry.index, nowMs);
                else if (previousGripPosePhase === XR_CONTROLLER_POSE_PHASE.TRACKED
                    || nextGripPosePhase === XR_CONTROLLER_POSE_PHASE.POSE_LOST
                    || nextGripPosePhase === XR_CONTROLLER_POSE_PHASE.AWAITING_CURRENT_POSE)
                    this.controllerEntryPresentation.controllerPoseLost(entry.index, nowMs);
            }

            const previousTargetRayPosePhase = entry.targetRayPosePhase;
            entry.targetRayPosePhase = resolveControllerTargetRayPosePhase(
                previousTargetRayPosePhase,
                isControllerSource,
                targetRayPose,
                entry.lastTargetRayPoseTrackedAtMs,
                nowMs,
            );
            if (targetRayPose)
                entry.lastTargetRayPoseTrackedAtMs = nowMs;
            if (previousTargetRayPosePhase !== entry.targetRayPosePhase) {
                entry.spatialPoseEpoch += 1;
                entry.lastTargetRayPoseTransitionAtMs = nowMs;
                if (entry.targetRayPosePhase === XR_CONTROLLER_POSE_PHASE.DEGRADED) {
                    // A pose dropout never manufactures a later press edge. The
                    // ray remains visually continuous, but semantic input must
                    // return through a neutral sample before it can re-arm.
                    entry.interactionArmed = false;
                    entry.lastSourceTransitionAtMs = nowMs;
                    entry.lastSourceTransitionReason = "target-ray-degraded-await-neutral";
                }
            }

            if (gripPose) {
                const position = gripPose.transform.position;
                const orientation = gripPose.transform.orientation;
                entry.gripPosePosition.set(position.x, position.y, position.z);
                entry.gripPoseQuaternion.set(
                    orientation.x,
                    orientation.y,
                    orientation.z,
                    orientation.w,
                ).normalize();
                entry.gripPoseMemoryPhase = XR_CONTROLLER_GRIP_MEMORY_PHASE.PROVEN;
                entry.gripPoseFrameId = this.poseFrameId;
                certifyControllerGripPoseFrame(entry, this.poseFrameId, {
                    position: this.poseFrameCertificationPosition,
                    quaternion: this.poseFrameCertificationQuaternion,
                    scale: this.poseFrameCertificationScale,
                });
            }
            else {
                entry.gripPoseFrameId = -1;
            }

            const targetRayTracked = entry.targetRayPosePhase === XR_CONTROLLER_POSE_PHASE.TRACKED;
            if (targetRayPose) {
                const position = targetRayPose.transform.position;
                const orientation = targetRayPose.transform.orientation;
                entry.targetRayPosePosition.set(position.x, position.y, position.z);
                entry.targetRayPoseQuaternion.set(
                    orientation.x,
                    orientation.y,
                    orientation.z,
                    orientation.w,
                ).normalize();
                entry.targetRayPoseFrameId = this.poseFrameId;

                this.origin.copy(entry.targetRayPosePosition);
                this.direction
                    .set(0, 0, -1)
                    .applyQuaternion(entry.targetRayPoseQuaternion)
                    .normalize();
                entry.raycaster.set(this.origin, this.direction);
                entry.currentPoseQuaternion.copy(entry.targetRayPoseQuaternion);
            }
            else {
                entry.targetRayPoseFrameId = -1;
            }

            if (entry.gripGroup) {
                const locatorVisible = this.controllerWireframeVFX.isLocatorVisible?.(entry.index) === true;
                const retainedLocatorPose = locatorVisible
                    && entry.gripPoseMemoryPhase === XR_CONTROLLER_GRIP_MEMORY_PHASE.PROVEN
                    && entry.gripPosePhase !== XR_CONTROLLER_POSE_PHASE.TRACKED;
                if (retainedLocatorPose) {
                    // The stored WebXR grip pose is reference-space/world-local truth.
                    // Reapply it only while the locator owns visual retention; no ray
                    // or interaction lane consumes this retained transform.
                    entry.gripGroup.position.copy(entry.gripPosePosition);
                    entry.gripGroup.quaternion.copy(entry.gripPoseQuaternion);
                    entry.gripGroup.updateMatrixWorld(true);
                }
                entry.gripGroup.visible = entry.gripPosePhase === XR_CONTROLLER_POSE_PHASE.TRACKED
                    || entry.gripPosePhase === XR_CONTROLLER_POSE_PHASE.POSE_LOST
                    || retainedLocatorPose;
            }

            const buttons = source?.gamepad?.buttons ?? EMPTY_GAMEPAD_BUTTONS;
            const axes = source?.gamepad?.axes ?? EMPTY_GAMEPAD_AXES;
            const thumbButtonIndex = this.resolveThumbstickButtonIndex(buttons, axes);
            const thumbAxesStart = this.resolveThumbstickAxesStart(axes);
            const thumbAxesFallbackStart = thumbAxesStart === 2 ? 0 : 2;
            const nextThumbX = this.readAxis(axes, thumbAxesStart, thumbAxesFallbackStart);
            const nextThumbY = this.readAxis(axes, thumbAxesStart + 1, thumbAxesFallbackStart + 1);
            const rawThumbAxesStart = this.resolveRawThumbstickAxesStart(axes);
            const rawThumbX = THREE.MathUtils.clamp(Number(axes?.[rawThumbAxesStart]) || 0, -1, 1);
            const rawThumbY = THREE.MathUtils.clamp(Number(axes?.[rawThumbAxesStart + 1]) || 0, -1, 1);
            const rawSelectPressed = isControllerSource && this.readButtonPressedAt(buttons, 0);
            const rawSqueezePressed = isControllerSource && (this.readButtonPressedAt(buttons, 1)
                || (thumbButtonIndex !== 2 && this.readButtonPressedAt(buttons, 2)));
            const rawAuxPrimaryPressed = isControllerSource && this.readButtonPressedAt(buttons, 4);
            const rawAuxSecondaryPressed = isControllerSource && this.readButtonPressedAt(buttons, 5);
            const rawThumbPress = isControllerSource && this.readButtonPressedAt(buttons, thumbButtonIndex);
            const hasSelectButtonData = isControllerSource && (buttons?.length ?? 0) > 0;
            const stickMagnitude = Math.max(Math.abs(nextThumbX), Math.abs(nextThumbY));
            const controllerNeutral = isControllerSource
                && !rawSelectPressed
                && !rawSqueezePressed
                && !entry.transientSelectPressed
                && !entry.transientSqueezePressed
                && !rawAuxPrimaryPressed
                && !rawAuxSecondaryPressed
                && !rawThumbPress
                && stickMagnitude <= AXIS_INPUT_DEADZONE;

            const motion = targetRayTracked && entry.poseSampleInitialized
                ? this.origin.distanceTo(entry.lastOrigin)
                : 0;
            const angularMotion = targetRayTracked && entry.poseSampleInitialized
                ? entry.currentPoseQuaternion.angleTo(entry.lastPoseQuaternion)
                : 0;
            if (isControllerSource) {
                if (targetRayTracked) {
                    entry.lastOrigin.copy(this.origin);
                    entry.lastPoseQuaternion.copy(entry.currentPoseQuaternion);
                    entry.poseSampleInitialized = true;
                }
                else {
                    // Do not bridge motion across a pose-loss interval; the first
                    // reacquired pose is a new spatial sample, not a teleport.
                    entry.poseSampleInitialized = false;
                }
                this.sourceRegistry.observeControllerState?.(
                    physicalHandedness,
                    {
                        translationMeters: motion,
                        angularRadians: angularMotion,
                        stickMagnitude,
                        buttonsActive: rawSelectPressed
                            || rawSqueezePressed
                            || entry.transientSelectPressed
                            || entry.transientSqueezePressed
                            || rawAuxPrimaryPressed
                            || rawAuxSecondaryPressed
                            || rawThumbPress,
                        neutral: controllerNeutral,
                    },
                    nowMs,
                );
            }

            const sourceLane = this.sourceRegistry.getLane?.(physicalHandedness) ?? null;
            const controllerOwned = isControllerSource && sourceLane?.ownerKind === "controller";
            const ownerEpoch = Number(sourceLane?.ownerEpoch ?? 0);
            if (entry.lastOwnerEpoch !== ownerEpoch) {
                if (entry.connected && !controllerOwned)
                    this.releaseControllerInteractions(entry, "controller-owner-yield", nowMs);
                entry.lastOwnerEpoch = ownerEpoch;
                entry.interactionArmed = false;
                entry.lastSourceTransitionAtMs = nowMs;
                entry.lastSourceTransitionReason = controllerOwned
                    ? "controller-owner-acquired-await-neutral"
                    : "controller-owner-yield";
            }

            if (controllerOwned)
                hasController = true;

            if (controllerOwned && !entry.interactionArmed) {
                // Ownership re-entry is a new transaction even when the physical
                // WebXR source object never disconnected. Drop edges captured while
                // another same-side modality owned the lane, then require neutral.
                this.nativeCursorSelectStartPending.delete(entry.id);
                this.nativeCursorSelectEndPending.delete(entry.id);
                this.nativeCursorSqueezeStartPending.delete(entry.id);
                this.nativeCursorSqueezeEndPending.delete(entry.id);
                if (controllerNeutral) {
                    entry.interactionArmed = true;
                    entry.lastSourceTransitionAtMs = nowMs;
                    entry.lastSourceTransitionReason = "controller-neutral-armed";
                }
            }
            const controllerSpatiallyTracked =
                entry.targetRayPosePhase === XR_CONTROLLER_POSE_PHASE.TRACKED;
            const controllerRayPresentationEligible = controllerSpatiallyTracked
                || entry.targetRayPosePhase === XR_CONTROLLER_POSE_PHASE.DEGRADED;
            if (controllerOwned && !controllerSpatiallyTracked && !controllerNeutral)
                entry.interactionArmed = false;
            const controllerCanInteract =
                controllerOwned
                && entry.interactionArmed
                && controllerSpatiallyTracked;

            // WebXR select/squeeze events are authoritative fallbacks on Quest-class
            // runtimes. Some browser/gamepad model combinations expose a grip button
            // object but keep its pressed/value false while the WebXR squeezestart event
            // is the only reliable signal. Do not clear transientSqueezePressed just
            // because button[1]/button[2] reads false; squeezeend/disconnect/visibility
            // cleanup is responsible for clearing it.
            if (hasSelectButtonData && !rawSelectPressed && entry.transientSelectPressed)
                entry.transientSelectPressed = false;
            const nextSelect = controllerCanInteract && (rawSelectPressed || (!hasSelectButtonData && entry.transientSelectPressed));
            const nextSqueeze = controllerCanInteract && (rawSqueezePressed || entry.transientSqueezePressed);
            const nextAuxPrimary = controllerCanInteract && rawAuxPrimaryPressed;
            const nextAuxSecondary = controllerCanInteract && rawAuxSecondaryPressed;
            const nextAux = controllerCanInteract && !!(nextAuxPrimary || nextAuxSecondary);
            const nextThumbPress = controllerCanInteract && rawThumbPress;
            entry.selectJustPressed = nextSelect && !entry.selectPressed;
            entry.squeezeJustPressed = nextSqueeze && !entry.squeezePressed;
            entry.auxPrimaryJustPressed = nextAuxPrimary && !entry.auxPrimaryPressed;
            entry.auxSecondaryJustPressed = nextAuxSecondary && !entry.auxSecondaryPressed;
            entry.auxButtonJustPressed = nextAux && !entry.auxButtonPressed;
            entry.thumbstickJustPressed = nextThumbPress && !entry.thumbstickPressed;
            entry.selectPressed = nextSelect;
            entry.squeezePressed = nextSqueeze;
            entry.auxPrimaryPressed = nextAuxPrimary;
            entry.auxSecondaryPressed = nextAuxSecondary;
            entry.auxButtonPressed = nextAux;
            entry.thumbstickPressed = nextThumbPress;
            entry.justPressed = entry.selectJustPressed;
            entry.isPressed = entry.selectPressed;
            if (isControllerSource)
                entry.handedness = physicalHandedness;
            entry.connected = controllerOwned;
            entry.thumbstickX = controllerCanInteract ? nextThumbX : 0;
            entry.thumbstickY = controllerCanInteract ? nextThumbY : 0;
            entry.rawThumbstickX = controllerCanInteract ? rawThumbX : 0;
            entry.rawThumbstickY = controllerCanInteract ? rawThumbY : 0;
            entry.confidence = entry.connected && controllerRayPresentationEligible ? 1 : 0;

            const controllerInputSample = this.controllerInputSystem.sample(source);
            const activeStickMotion = controllerCanInteract ? stickMagnitude : 0;
            const moved = controllerOwned && (motion > 0.0025 || angularMotion > 0.025 || activeStickMotion > 0.22);
            entry.movementPulse = moved ? 1.0 : Math.max(0, entry.movementPulse * 0.9 - 0.035);
            this.activityMonitor.recordControllerState(entry.handedness, controllerOwned && !!(entry.selectPressed
                || controllerInputSample.select.pressed
                || entry.squeezePressed
                || controllerInputSample.squeeze.pressed
                || entry.auxButtonPressed
                || entry.thumbstickPressed
                || motion > 0.004
                || angularMotion > 0.035));

            entry.hovered = false;
            entry.group.visible = entry.connected && controllerRayPresentationEligible;
            entry.line.visible = entry.connected && controllerRayPresentationEligible;
            if (!entry.connected) {
                entry.line.scale.z = 3;
                entry.thumbstickX = 0;
                entry.thumbstickY = 0;
                entry.rawThumbstickX = 0;
                entry.rawThumbstickY = 0;
                entry.selectPressed = false;
                entry.selectJustPressed = false;
                entry.squeezePressed = false;
                entry.squeezeJustPressed = false;
                entry.auxPrimaryPressed = false;
                entry.auxPrimaryJustPressed = false;
                entry.auxSecondaryPressed = false;
                entry.auxSecondaryJustPressed = false;
                entry.auxButtonPressed = false;
                entry.auxButtonJustPressed = false;
                entry.thumbstickPressed = false;
                entry.thumbstickJustPressed = false;
                entry.isPressed = false;
                entry.justPressed = false;
            }
            if (!isControllerSource) {
                entry.transientSelectPressed = false;
                entry.transientSqueezePressed = false;
                entry.interactionArmed = false;
            }
            this.applyLineVisual(entry);
        }
        if (this.controllerEntryPresentation.hasActiveFrameWork?.() === true)
            this.controllerEntryPresentation.update(nowMs);
        if (this.controllerWireframeVFX.hasActiveFrameWork?.() === true)
            this.controllerWireframeVFX.update(nowMs);
        this.activityMonitor.decay(nowMs);
        this.externalSemanticDistanceByPointerId.clear();
        this.externalSemanticUnboundedPointerIds.clear();
        if (this.nativeCursorSystem && this.nativeCursorEnabled) {
            let hasActivePointer = false;
            for (let i = 0; i < this.controllers.length; i++) {
                const entry = this.controllers[i];
                if (entry.connected && entry.group.visible) {
                    hasActivePointer = true;
                    break;
                }
            }
            if (!hasActivePointer)
                this.nativeCursorSystem.clearTransientState?.();
        }
        // Pass 69.17: head/gaze/dwell pointer is explicitly hard-disabled.
        // PASS69.125 (C-15): a permanently forbidden pointer needs zero frame
        // maintenance. The hard-disable state is committed once; the 15+ field
        // rewrites no longer run every controller update.
        if (!this.headPointerHardDisableCommitted) {
            this.headPointerHardDisableCommitted = true;
            this.hardDisableHeadPointer('update-controller-states-once');
        }
    }
    headPointerHardDisableCommitted = false;
    // PASS69.125 (C-20): the true raycast workload for telemetry — the size of
    // the registry lane actually intersected, not a defunct root count.
    lastRaycastLaneTargetCount = 0;
    getLastRaycastLaneTargetCount() { return this.lastRaycastLaneTargetCount; }
    castAgainstObjects(interactiveRoots, options = {}) {
        this.hits.length = 0;
        const pointers = this.controllers;
        const registryRevision = this.getInteractionRegistryRevision();
        const force = options.force === true;
        let sampledAnyPointer = false;
        // PASS69.112 — deterministic interaction presenter sampling:
        // controller pose updates can happen every XR frame, but expensive
        // ray intersection does not. We sample only on explicit input, target-registry
        // revision changes, connect/disconnect, or meaningful ray pose deltas. Stable
        // frames preserve the last semantic hover and do not rediscover ray targets.
        for (const entry of pointers) {
            const interactionType = this.getPointerInteractionType(entry);
            const samplePointer = this.shouldSamplePointerRay(entry, registryRevision, interactionType, force);
            if (!entry.connected || !entry.group.visible) {
                if (samplePointer) {
                    sampledAnyPointer = true;
                    entry.lastTargetId = null;
                    entry.lastTargetDistance = Number.POSITIVE_INFINITY;
                    entry.__jamosRaycastLastConnected = false;
                    entry.__jamosRaycastInitialized = true;
                    entry.__jamosRaycastRegistryRevision = registryRevision;
                    entry.__jamosRaycastInteractionType = interactionType;
                }
                this.lastSemanticHitByPointerId.delete(entry.id);
                this.applyLineVisual(entry);
                continue;
            }
            if (!samplePointer) {
                const cached = this.lastSemanticHitByPointerId.get(entry.id);
                if (cached) {
                    this.hits.push({
                        ...cached,
                        handedness: entry.handedness,
                        isPressed: entry.isPressed,
                        justPressed: entry.justPressed,
                        controllerIndex: entry.index,
                        pointerId: entry.id,
                        pointerKind: entry.kind,
                        confidence: entry.confidence,
                    });
                }
                this.applyLineVisual(entry);
                continue;
            }
            sampledAnyPointer = true;
            this.markPointerRaySampled(entry, registryRevision, interactionType);
            const preferredTargetId = entry.lastTargetId ?? undefined;
            this.intersectionsScratch.length = 0;
            this.rayHitScratch.length = 0;
            const capturedPressHit = this.resolveCapturedPressHit(entry, preferredTargetId);
            if (capturedPressHit) {
                this.rayHitScratch.push(capturedPressHit);
            }
            else {
                this.controllerRaySystem.raycastRegisteredTargets(entry.raycaster, this.interactionScopeRoots, defaultXRInteractionTargetRegistry, this.rayHitScratch, interactionType);
            }
            try {
                this.lastRaycastLaneTargetCount = defaultXRInteractionTargetRegistry.getLaneObjectCountForDiagnostics?.(interactionType) ?? this.lastRaycastLaneTargetCount;
            }
            catch { }
            for (const rayHit of this.rayHitScratch)
                this.intersectionsScratch.push(rayHit);
            let added = false;
            let chosenHit = null;
            let chosenTarget = null;
            let chosenScore = -Infinity;
            for (const hit of this.intersectionsScratch) {
                const target = getXRInteractionTarget(hit.object);
                if (!target)
                    continue;
                let score = (target.priority ?? 0) * XR_INTERACTION_PRIORITY_SCALE - hit.distance;
                const lastTargetDistance = Number.isFinite(entry.lastTargetDistance) ? entry.lastTargetDistance : hit.distance;
                if (preferredTargetId && target.id === preferredTargetId)
                    score += HOVER_RETENTION_BONUS;
                if (preferredTargetId && target.id === preferredTargetId && hit.distance <= lastTargetDistance + HOVER_RETENTION_DISTANCE_SLACK) {
                    score += HOVER_RETENTION_DISTANCE_BONUS;
                }
                if (score <= chosenScore)
                    continue;
                chosenScore = score;
                chosenHit = hit;
                chosenTarget = target;
            }
            this.intersectionsScratch.length = 0;
            if (chosenHit && chosenTarget) {
                entry.line.scale.z = Math.max(0.05, chosenHit.distance);
                entry.hovered = true;
                entry.lastTargetId = chosenTarget.id;
                entry.lastTargetDistance = chosenHit.distance;
                if (entry.kind === "controller" && entry.justPressed) {
                    this.pulseControllerHaptics(entry.index, 0.35, 35);
                }
                const semanticHit = {
                    target: chosenTarget,
                    object: chosenHit.object,
                    point: chosenHit.point.clone(),
                    distance: chosenHit.distance + entry.distanceBias,
                    handedness: entry.handedness,
                    isPressed: entry.isPressed,
                    justPressed: entry.justPressed,
                    controllerIndex: entry.index,
                    pointerId: entry.id,
                    pointerKind: entry.kind,
                    confidence: entry.confidence,
                };
                this.lastSemanticHitByPointerId.set(entry.id, semanticHit);
                this.hits.push(semanticHit);
                const descriptorSignature = sharedXRSectionNavigationAuthority.getActiveDescriptor()?.signature ?? '';
                if (descriptorSignature && descriptorSignature !== this.firstValidRayHitDescriptorSignature) {
                    this.firstValidRayHitDescriptorSignature = descriptorSignature;
                    sharedXRSectionNavigationAuthority.noteMarker('first-valid-ray-hit', `target:${chosenTarget.id}`);
                }
                added = true;
            }
            if (!added) {
                this.lastSemanticHitByPointerId.delete(entry.id);
                entry.lastTargetId = null;
                entry.lastTargetDistance = Number.POSITIVE_INFINITY;
                entry.line.scale.z = 3;
            }
            this.applyLineVisual(entry);
        }
        this.interactionRaysSampledThisFrame = sampledAnyPointer;
        if (sampledAnyPointer)
            this.updatePhysicalInteractions(interactiveRoots);
        this.hasTrackedControllerForSort = false;
        this.hasTrackedHandForSort = false;
        for (const entry of this.controllers)
            if (entry.connected && entry.group.visible) {
                this.hasTrackedControllerForSort = true;
                break;
            }
        if (this.hits.length > 1) {
            let bestIndex = 0;
            let bestScore = this.scoreHit(this.hits[0]);
            for (let i = 1; i < this.hits.length; i++) {
                const score = this.scoreHit(this.hits[i]);
                if (score > bestScore || (score === bestScore && this.hits[i].distance < this.hits[bestIndex].distance)) {
                    bestIndex = i;
                    bestScore = score;
                }
            }
            if (bestIndex !== 0) {
                const previousPrimary = this.hits[0];
                this.hits[0] = this.hits[bestIndex];
                this.hits[bestIndex] = previousPrimary;
            }
        }
        if (sampledAnyPointer) {
            this.lastHoveredTargetId = this.hits[0]?.target?.id ?? null;
            if (options.deferNativeCursorSync !== true)
                this.syncNativeCursorFromHits(this.hits);
        }
        return this.hits;
    }
    syncNativeCursorFromHits(hits) {
        const cursor = this.nativeCursorSystem;
        if (!cursor)
            return;
        if (!this.nativeCursorEnabled) {
            cursor.clearTransientState?.();
            return;
        }
        const best = hits[0] ?? null;
        let pointer = null;
        if (best) {
            for (let i = 0; i < this.controllers.length; i++) {
                const entry = this.controllers[i];
                if (entry.id === best.pointerId) {
                    pointer = entry;
                    break;
                }
            }
        }
        else {
            for (let i = 0; i < this.controllers.length; i++) {
                const entry = this.controllers[i];
                if (entry.connected && entry.group.visible && (entry.isPressed || entry.hovered)) {
                    pointer = entry;
                    break;
                }
            }
            if (!pointer) {
                for (let i = 0; i < this.controllers.length; i++) {
                    const entry = this.controllers[i];
                    if (entry.connected && entry.group.visible) {
                        pointer = entry;
                        break;
                    }
                }
            }
        }
        if (!pointer) {
            cursor.clearTransientState?.();
            return;
        }
        const sourceKind = this.resolveNativeCursorSourceKind(pointer.kind);
        const handedness = pointer.handedness === "left" || pointer.handedness === "right" ? pointer.handedness : "none";
        this.nativeCursorFallbackNormal.copy(pointer.raycaster.ray.direction).multiplyScalar(-1).normalize();
        const cursorHitState = this.nativeCursorHitStateScratch;
        cursorHitState.normal = this.nativeCursorFallbackNormal;
        cursorHitState.sourceKind = sourceKind;
        cursorHitState.handedness = handedness;
        cursorHitState.uv = null;
        cursorHitState.surface = null;
        if (best) {
            cursorHitState.hasHit = true;
            cursorHitState.point = best.point;
            cursorHitState.target = best.object;
            cursorHitState.sourceId = best.pointerId;
            cursor.setRaycastHit?.(cursorHitState);
            cursor.setHoverState?.(true);
            this.commitNativeCursorInteractionEdges(cursor, pointer, !!best.isPressed, !!pointer.squeezePressed, false);
            return;
        }
        const far = CONTROLLER_RAY_FAR;
        this.nativeCursorFallbackPoint.copy(pointer.raycaster.ray.origin).addScaledVector(pointer.raycaster.ray.direction, Math.min(far, 2.5));
        cursorHitState.hasHit = false;
        cursorHitState.point = this.nativeCursorFallbackPoint;
        cursorHitState.target = null;
        cursorHitState.sourceId = pointer.id;
        cursor.setRaycastHit?.(cursorHitState);
        cursor.setHoverState?.(false);
        this.commitNativeCursorInteractionEdges(cursor, pointer, !!pointer.isPressed, !!pointer.squeezePressed, true);
    }
    commitNativeCursorInteractionEdges(cursor, pointer, pressedFallback, grabbedFallback, emptySpace) {
        const id = pointer.id;
        const selectStart = this.nativeCursorSelectStartPending.delete(id);
        const selectEnd = this.nativeCursorSelectEndPending.delete(id);
        const squeezeStart = this.nativeCursorSqueezeStartPending.delete(id);
        const squeezeEnd = this.nativeCursorSqueezeEndPending.delete(id);
        // Preserve edge order for a complete click that starts and ends between two
        // XR frames. commitInteractionSignal is idempotent, so the following
        // fallback state cannot duplicate a semantic event.
        if (selectStart) {
            cursor.setPressState?.(true);
            if (emptySpace)
                this.nativeCursorEmptySpacePressEdgeCount += 1;
        }
        if (selectEnd) {
            cursor.setPressState?.(false);
            if (emptySpace)
                this.nativeCursorEmptySpaceReleaseEdgeCount += 1;
        }
        if (!selectStart && !selectEnd)
            cursor.setPressState?.(pressedFallback);
        if (squeezeStart)
            cursor.setGrabState?.(true);
        if (squeezeEnd)
            cursor.setGrabState?.(false);
        if (!squeezeStart && !squeezeEnd)
            cursor.setGrabState?.(grabbedFallback);
        try {
            globalThis.__JAMOS_XR_NATIVE_CURSOR_INPUT_EDGE_DIAGNOSTICS__ = Object.freeze({
                pendingSelectStartCount: this.nativeCursorSelectStartPending.size,
                pendingSelectEndCount: this.nativeCursorSelectEndPending.size,
                pendingSqueezeStartCount: this.nativeCursorSqueezeStartPending.size,
                pendingSqueezeEndCount: this.nativeCursorSqueezeEndPending.size,
                emptySpacePressEdgeCount: this.nativeCursorEmptySpacePressEdgeCount,
                emptySpaceReleaseEdgeCount: this.nativeCursorEmptySpaceReleaseEdgeCount,
                lastPointerId: id,
                lastEmptySpace: emptySpace,
            });
        }
        catch { }
    }
    resolveNativeCursorSourceKind(pointerKind) {
        if (pointerKind === "controller")
            return "controller-ray";
        if (pointerKind === "head")
            return "unknown";
        return "unknown";
    }
    isDeveloperPanelHit(hit) {
        const id = String(hit?.target?.id ?? hit?.object?.name ?? '').toLowerCase();
        const kind = String(hit?.target?.kind ?? hit?.target?.targetKind ?? '').toLowerCase();
        return id.includes('developer-panel') || id.includes('error-console') || kind.includes('developer-panel');
    }
    scoreHit(hit) {
        const hasTrackedController = this.hasTrackedControllerForSort;
        const hasTrackedHand = this.hasTrackedHandForSort;
        const sourceBias = hit.pointerKind === "controller"
            ? 22
            : hit.pointerKind === "hand"
                ? (hasTrackedController ? 10 : 18)
                : (hasTrackedController || hasTrackedHand ? -48 : -6);
        const activeBias = hit.target.id === this.activeSemanticTargetId ? 10 : 0;
        const developerPanelBias = this.isDeveloperPanelHit(hit) ? 34 : 0;
        return (hit.justPressed ? 100 : 0)
            + (hit.isPressed ? 26 : 0)
            + 8
            + Math.round((hit.confidence ?? 0) * 10)
            + sourceBias
            + activeBias
            + developerPanelBias;
    }
    updateHandPointer(entry, source, frame, referenceSpace) {
        const hand = source.hand;
        if (!hand)
            return false;
        const wrist = this.readJointPosition(frame, referenceSpace, hand, "wrist", this.poseScratchA);
        const indexTip = this.readJointPosition(frame, referenceSpace, hand, "index-finger-tip", this.poseScratchB);
        const thumbTip = this.readJointPosition(frame, referenceSpace, hand, "thumb-tip", this.poseScratchC);
        if (!wrist || !indexTip)
            return false;
        const direction = this.direction.copy(indexTip).sub(wrist);
        const directionLengthSq = direction.lengthSq();
        if (directionLengthSq < HAND_CONFIDENCE_MIN_DIRECTION)
            return false;
        direction.normalize();
        const pinchDistance = thumbTip ? thumbTip.distanceTo(indexTip) : Number.POSITIVE_INFINITY;
        if (!entry.wasTracked || !Number.isFinite(entry.filteredPinchDistance))
            entry.filteredPinchDistance = pinchDistance;
        const pinchSmoothAlpha = 1 - Math.exp(-HAND_PINCH_DISTANCE_SMOOTHING * this.frameDt);
        entry.filteredPinchDistance = Number.isFinite(pinchDistance)
            ? THREE.MathUtils.lerp(entry.filteredPinchDistance, pinchDistance, pinchSmoothAlpha)
            : Number.POSITIVE_INFINITY;
        const pinchThreshold = entry.lastPinching ? HAND_PINCH_OFF_DISTANCE : HAND_PINCH_ON_DISTANCE;
        const pinching = entry.filteredPinchDistance <= pinchThreshold;
        entry.selectJustPressed = pinching && !entry.selectPressed;
        entry.selectPressed = pinching;
        entry.isPressed = pinching;
        entry.justPressed = entry.selectJustPressed;
        entry.squeezePressed = false;
        entry.squeezeJustPressed = false;
        entry.auxPrimaryPressed = false;
        entry.auxPrimaryJustPressed = false;
        entry.auxSecondaryPressed = false;
        entry.auxSecondaryJustPressed = false;
        entry.auxButtonPressed = false;
        entry.auxButtonJustPressed = false;
        entry.thumbstickPressed = false;
        entry.thumbstickJustPressed = false;
        entry.lastPinching = pinching;
        entry.handedness = source.handedness ?? entry.handedness;
        if (pinching && thumbTip)
            this.origin.lerpVectors(thumbTip, indexTip, 0.5);
        else
            this.origin.copy(indexTip);
        const originAlpha = entry.wasTracked ? (1 - Math.exp(-HAND_ORIGIN_SMOOTHING * this.frameDt)) : 1;
        const directionAlpha = entry.wasTracked ? (1 - Math.exp(-HAND_DIRECTION_SMOOTHING * this.frameDt)) : 1;
        entry.smoothedOrigin.lerp(this.origin, originAlpha);
        entry.smoothedDirection.lerp(direction, directionAlpha).normalize();
        if (entry.smoothedDirection.lengthSq() <= 1e-6)
            entry.smoothedDirection.copy(direction);
        entry.raycaster.set(entry.smoothedOrigin, entry.smoothedDirection);
        this.headTarget.copy(entry.smoothedOrigin).add(entry.smoothedDirection);
        entry.group.position.copy(entry.smoothedOrigin);
        entry.group.lookAt(this.headTarget);
        const motion = entry.smoothedOrigin.distanceTo(entry.lastOrigin);
        entry.movementPulse = pinching || motion > 0.0015 ? 1.0 : Math.max(0, entry.movementPulse * 0.9 - 0.03);
        entry.lastOrigin.copy(entry.smoothedOrigin);
        entry.line.scale.z = pinching ? 1.4 : 2.2;
        entry.wasTracked = true;
        return true;
    }
    getHeadPointerDiagnostics() {
        return {
            exists: !!this.headPointer,
            active: !!this.headPointer?.connected,
            inPointerStates: this.pointerStates.includes(this.headPointer),
            groupVisible: !!this.headPointer?.group?.visible,
            lineVisible: !!this.headPointer?.line?.visible,
            dwellTargetId: this.headPointer?.dwellTargetId ?? '',
            dwellTime: this.headPointer?.dwellTime ?? 0,
            dwellCooldown: this.headPointer?.dwellCooldown ?? 0,
        };
    }
    hardDisableHeadPointer(reason = 'pass69.17-no-head-gaze-ui') {
        const entry = this.headPointer;
        entry.connected = false;
        entry.hovered = false;
        entry.group.visible = false;
        entry.line.visible = false;
        entry.confidence = 0;
        entry.justPressed = false;
        entry.isPressed = false;
        entry.selectJustPressed = false;
        entry.selectPressed = false;
        entry.squeezePressed = false;
        entry.squeezeJustPressed = false;
        entry.lastTargetId = null;
        entry.lastTargetDistance = Number.POSITIVE_INFINITY;
        this.clearHeadDwell(entry);
        entry.group.userData.jamosHeadPointerDisabledReason = reason;
    }
    updateHeadPointer(camera, enabled) {
        void camera;
        void enabled;
        this.hardDisableHeadPointer('updateHeadPointer-forbidden');
    }
    updateHeadDwell(targetId, entry) {
        void targetId;
        this.clearHeadDwell(entry);
    }
    clearHeadDwell(entry) {
        entry.dwellTargetId = "";
        entry.dwellTime = 0;
        entry.justPressed = false;
        entry.isPressed = false;
        entry.selectJustPressed = false;
        entry.selectPressed = false;
    }
    updatePhysicalInteractions(interactiveRoots) {
        void interactiveRoots;
        const now = performance.now();
        const arbiter = this.__jamosInputArbiter ?? null;
        if (!arbiter)
            return;
        for (const controller of this.controllers) {
            if (!controller.connected)
                continue;
            const target = controller.lastTargetId ? defaultXRInteractionTargetRegistry.getTargetById(controller.lastTargetId) : null;
            this.controllerGrabDragSystem.update({
                controllerIndex: controller.index,
                handedness: controller.handedness,
                sourceId: controller.id,
                squeezePressed: controller.squeezePressed,
                squeezeJustPressed: controller.squeezeJustPressed,
                target,
                gripObject: controller.gripGroup,
                sourcePresent: controller.sourcePresent,
                gripPosePhase: controller.gripPosePhase,
                gripPosePosition: controller.gripPosePosition,
                gripPoseQuaternion: controller.gripPoseQuaternion,
                gripPoseFrameId: controller.gripPoseFrameId,
                poseFrameId: this.poseFrameId,
                poseFrameReuseCertified: controller.__jamosPoseFrameReuseCertified === true,
                timestamp: now,
            }, arbiter, this.semanticEventQueue);
        }
    }
    readJointPosition(frame, referenceSpace, hand, jointName, out) {
        const joint = hand.get(jointName);
        if (!joint)
            return null;
        if (typeof frame.getJointPose !== "function")
            return null;
        const pose = frame.getJointPose(joint, referenceSpace);
        if (!pose)
            return null;
        const position = pose.transform.position;
        out.set(position.x, position.y, position.z);
        return out;
    }
    getNowMs() {
        try {
            return performance.now();
        }
        catch {
            return Date.now();
        }
    }
    readButtonPressedAt(buttons, index) {
        const value = buttons?.[index];
        if (!value)
            return false;
        return !!value.pressed || Number(value.value ?? 0) >= 0.65;
    }
    resolveThumbstickAxesStart(axes) {
        const rawA = Math.abs(Number(axes?.[2]) || 0) + Math.abs(Number(axes?.[3]) || 0);
        const rawB = Math.abs(Number(axes?.[0]) || 0) + Math.abs(Number(axes?.[1]) || 0);
        if (rawA > 0.08 || rawB > 0.08)
            return rawA >= rawB ? 2 : 0;
        const pairADeclared = Number.isFinite(Number(axes?.[2])) || Number.isFinite(Number(axes?.[3]));
        return pairADeclared ? 2 : 0;
    }
    resolveRawThumbstickAxesStart(axes) {
        const rawAX = THREE.MathUtils.clamp(Number(axes?.[2]) || 0, -1, 1);
        const rawAY = THREE.MathUtils.clamp(Number(axes?.[3]) || 0, -1, 1);
        const rawBX = THREE.MathUtils.clamp(Number(axes?.[0]) || 0, -1, 1);
        const rawBY = THREE.MathUtils.clamp(Number(axes?.[1]) || 0, -1, 1);
        const strengthA = Math.abs(rawAX) + Math.abs(rawAY);
        const strengthB = Math.abs(rawBX) + Math.abs(rawBY);
        if (strengthA > 0.08 || strengthB > 0.08)
            return strengthA >= strengthB ? 2 : 0;
        const pairADeclared = Number.isFinite(Number(axes?.[2])) || Number.isFinite(Number(axes?.[3]));
        return pairADeclared ? 2 : 0;
    }
    resolveThumbstickButtonIndex(buttons, axes) {
        const hasDeclaredSecondaryAxes = Number.isFinite(Number(axes?.[2])) || Number.isFinite(Number(axes?.[3]));
        return (buttons?.length ?? 0) > 4 || hasDeclaredSecondaryAxes ? 3 : 2;
    }
    readAxis(axes, preferredIndex, fallbackIndex) {
        const preferred = Number(axes?.[preferredIndex]);
        const fallback = Number(axes?.[fallbackIndex]);
        const raw = Number.isFinite(preferred) ? preferred : (Number.isFinite(fallback) ? fallback : 0);
        const magnitude = Math.abs(raw);
        if (magnitude < AXIS_INPUT_DEADZONE)
            return 0;
        const normalized = THREE.MathUtils.clamp((magnitude - AXIS_INPUT_DEADZONE) / (1 - AXIS_INPUT_DEADZONE), 0, 1);
        const curved = normalized * normalized * (3 - 2 * normalized);
        return Math.sign(raw) * curved;
    }
    createPointerLine(id, kind) {
        const geometry = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, 0, -1),
        ]);
        const material = new THREE.LineBasicMaterial({
            color: 0x00baff,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            depthTest: false,
            toneMapped: false,
        });
        const line = new THREE.Line(geometry, material);
        line.name = `${id}-ray`;
        line.scale.z = kind === "head" ? 1.8 : 3;
        line.renderOrder = 10000;
        line.frustumCulled = false;
        line.visible = false;
        return line;
    }
    createPointerState(id, index, kind, handedness, group) {
        const pointerGroup = group ?? new THREE.Group();
        const line = this.createPointerLine(id, kind);
        const isController = kind === "controller";
        const isHand = kind === "hand";
        const raycaster = new THREE.Raycaster();
        raycaster.near = 0.01;
        raycaster.far = isController ? CONTROLLER_RAY_FAR : isHand ? HAND_RAY_FAR : HEAD_RAY_FAR;
        pointerGroup.name = id;
        pointerGroup.visible = false;
        pointerGroup.add(line);
        return {
            id,
            index,
            kind,
            handedness,
            group: pointerGroup,
            line,
            raycaster,
            connected: false,
            sourcePresent: false,
            interactionArmed: false,
            lastOwnerEpoch: -1,
            currentPoseQuaternion: new THREE.Quaternion(),
            lastPoseQuaternion: new THREE.Quaternion(),
            poseSampleInitialized: false,
            gripPosePhase: XR_CONTROLLER_POSE_PHASE.UNAVAILABLE,
            targetRayPosePhase: XR_CONTROLLER_POSE_PHASE.UNAVAILABLE,
            gripPoseMemoryPhase: XR_CONTROLLER_GRIP_MEMORY_PHASE.EMPTY,
            gripPosePosition: new THREE.Vector3(),
            gripPoseQuaternion: new THREE.Quaternion(),
            gripPoseFrameId: -1,
            targetRayPosePosition: new THREE.Vector3(),
            targetRayPoseQuaternion: new THREE.Quaternion(),
            targetRayPoseFrameId: -1,
            lastTargetRayPoseTrackedAtMs: 0,
            spatialPoseEpoch: 0,
            lastGripPoseTransitionAtMs: 0,
            lastTargetRayPoseTransitionAtMs: 0,
            __jamosBoundSourceRef: null,
            controllerSourceEpoch: 0,
            controllerPresentationObservedNodes: new WeakSet(),
            controllerPresentationListenerNodes: new Set(),
            controllerPresentationChildAddedHandler: null,
            lastSourceTransitionAtMs: 0,
            lastSourceTransitionReason: "created",
            isPressed: false,
            justPressed: false,
            squeezePressed: false,
            squeezeJustPressed: false,
            hovered: false,
            movementPulse: 0,
            confidence: 0,
            distanceBias: 0,
            lastTargetId: null,
            lastTargetDistance: Number.POSITIVE_INFINITY,
            selectPressed: false,
            selectJustPressed: false,
            auxPrimaryPressed: false,
            auxPrimaryJustPressed: false,
            auxSecondaryPressed: false,
            auxSecondaryJustPressed: false,
            auxButtonPressed: false,
            auxButtonJustPressed: false,
            thumbstickPressed: false,
            thumbstickJustPressed: false,
            __jamosRaycastInitialized: false,
            __jamosRaycastLastConnected: false,
            __jamosRaycastRegistryRevision: -1,
            __jamosRaycastInteractionType: '',
            __jamosRaycastOrigin: new THREE.Vector3(),
            __jamosRaycastDirection: new THREE.Vector3(0, 0, -1),
            __jamosInteractionPhase: 'detached',
            __jamosInteractionPhaseCause: 'created',
            __jamosHoverSessionLastSampleAt: 0,
        };
    }
    makeControllerModelExposureIndependent(root, reason) {
        if (!root)
            return 0;
        root.userData = {
            ...(root.userData ?? {}),
            jamosXRSpatialAtmosphereExempt: true,
            jamosXRInputPresentation: true,
        };
        let materialCount = 0;
        root.traverse((object) => {
            object.userData = {
                ...(object.userData ?? {}),
                jamosXRSpatialAtmosphereExempt: true,
                jamosXRInputPresentation: true,
            };
            const mesh = object;
            if (!mesh.isMesh || !mesh.material)
                return;
            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const material of materials) {
                if (!material)
                    continue;
                if (material.toneMapped !== false) {
                    material.toneMapped = false;
                    material.needsUpdate = true;
                }
                material.userData = {
                    ...(material.userData ?? {}),
                    jamosXRSpatialAtmosphereExempt: true,
                    jamosXRInputPresentation: true,
                };
                materialCount += 1;
            }
            mesh.userData = {
                ...(mesh.userData ?? {}),
                jamosXRExposureIndependent: true,
                jamosXRExposureIndependentReason: reason,
            };
        });
        root.userData = {
            ...(root.userData ?? {}),
            jamosXRExposureIndependent: true,
            jamosXRExposureIndependentMaterialCount: materialCount,
            jamosXRExposureIndependentReason: reason,
        };
        return materialCount;
    }
    isControllerPresentationGeneratedNode(node) {
        return node?.userData?.jamosXRControllerWireOverlay === true
            || node?.userData?.jamosXRControllerEntryOverlay === true
            || node?.userData?.jamosXRControllerEntryVoxel === true;
    }

    synchronizeControllerModelPresentation(controllerIndex, controllerModel, reason, gripGroup = null, observationRoot = controllerModel) {
        if (!controllerModel || !observationRoot || this.isControllerPresentationGeneratedNode(observationRoot))
            return 0;
        const materialCount = this.makeControllerModelExposureIndependent(observationRoot, reason);
        this.controllerWireframeVFX.installModel(controllerIndex, observationRoot);
        this.controllerEntryPresentation.installModel(controllerIndex, controllerModel, gripGroup, performance.now(), observationRoot);
        return materialCount;
    }

    enrollControllerModelSubtree(pointer, subtree, reason) {
        if (!pointer || !subtree || this.isControllerPresentationGeneratedNode(subtree))
            return 0;
        const observedNodes = pointer.controllerPresentationObservedNodes;
        const listenerNodes = pointer.controllerPresentationListenerNodes;
        const handler = pointer.controllerPresentationChildAddedHandler;
        if (!observedNodes || !listenerNodes || typeof handler !== "function")
            return 0;
        let newNodeCount = 0;
        subtree.traverse((node) => {
            if (this.isControllerPresentationGeneratedNode(node) || observedNodes.has(node))
                return;
            observedNodes.add(node);
            newNodeCount += 1;
            node.addEventListener?.("childadded", handler);
            listenerNodes.add(node);
        });
        if (newNodeCount === 0)
            return 0;
        const materialCount = this.synchronizeControllerModelPresentation(
            pointer.index, pointer.controllerModel, reason, pointer.gripGroup, subtree,
        );
        pointer.controllerExposureMaterialCount += materialCount;
        return materialCount;
    }

    installControllers() {
        for (let i = 0; i < 2; i++) {
            const controllerGroup = this.renderer.xr.getController(i);
            controllerGroup.name = `XRPointerController_${i}`;
            controllerGroup.userData = {
                ...(controllerGroup.userData ?? {}),
                jamosXRSpatialAtmosphereExempt: true,
                jamosXRInputPresentation: true,
            };
            const gripGroup = this.renderer.xr.getControllerGrip(i);
            gripGroup.name = `XRControllerGrip_${i}`;
            gripGroup.userData = {
                ...(gripGroup.userData ?? {}),
                jamosXRSpatialAtmosphereExempt: true,
                jamosXRInputPresentation: true,
            };
            gripGroup.visible = false;
            // PASS69.503 — explicit controller grasp frame. This identity child is
            // the stable WebXR grip-space contract used by hand embodiment. It is
            // intentionally separate from the asynchronously loaded controller
            // model hierarchy, whose profile-specific root nodes may animate.
            const graspFrame = new THREE.Group();
            graspFrame.name = `XRControllerGraspFrame_${i}`;
            graspFrame.userData = {
                ...(graspFrame.userData ?? {}),
                jamosXRControllerGraspFrame: true,
                jamosXRGripSpaceConvention: "webxr-standard",
                jamosXRSpatialAtmosphereExempt: true,
                jamosXRInputPresentation: true,
                ignoreXRRaycast: true,
            };
            graspFrame.raycast = () => undefined;
            gripGroup.add(graspFrame);
            const controllerModel = this.controllerModelFactory.createControllerModel(gripGroup);
            controllerModel.name = `XRControllerModel_${i}`;
            gripGroup.add(controllerModel);
            const pointer = this.createPointerState(`XRPointerController_${i}`, i, "controller", i === 0 ? "left" : "right", controllerGroup);
            pointer.gripGroup = gripGroup;
            pointer.graspFrame = graspFrame;
            pointer.controllerModel = controllerModel;
            pointer.controllerExposureMaterialCount = 0;
            pointer.controllerPresentationChildAddedHandler = (event) => {
                const child = event?.child ?? null;
                if (!child || this.isControllerPresentationGeneratedNode(child))
                    return;
                this.enrollControllerModelSubtree(pointer, child, "controller-model-child-added");
            };
            this.enrollControllerModelSubtree(pointer, controllerModel, "controller-model-created");
            controllerGroup.addEventListener?.("connected", ((event) => {
                (pointer.group.userData ??= {}).__jamosInputSourceRef = event?.data ?? null;
                pointer.handedness = event?.data?.handedness ?? pointer.handedness;
                pointer.interactionArmed = false;
                pointer.gripPosePhase = XR_CONTROLLER_POSE_PHASE.AWAITING_CURRENT_POSE;
                pointer.gripPoseFrameId = -1;
                pointer.targetRayPoseFrameId = -1;
                pointer.targetRayPosePhase = XR_CONTROLLER_POSE_PHASE.AWAITING_CURRENT_POSE;
                pointer.lastTargetRayPoseTrackedAtMs = 0;
                pointer.poseSampleInitialized = false;
                pointer.lastSourceTransitionAtMs = performance.now();
                pointer.lastSourceTransitionReason = "controller-connected-await-current-pose";
                const controllerConnectedAtMs = performance.now();
                this.controllerWireframeVFX.controllerConnected(i, controllerConnectedAtMs);
                this.controllerEntryPresentation.controllerConnected(i, controllerConnectedAtMs);
            }));
            controllerGroup.addEventListener?.("disconnected", (() => {
                const previousSource = pointer.__jamosBoundSourceRef ?? pointer.group.userData?.__jamosInputSourceRef ?? null;
                this.releaseControllerSource(pointer, previousSource, "controller-disconnected-event", performance.now());
                if (pointer.group.userData)
                    delete pointer.group.userData.__jamosInputSourceRef;
                pointer.transientSelectPressed = false;
                pointer.transientSqueezePressed = false;
                this.nativeCursorSelectStartPending.delete(pointer.id);
                this.nativeCursorSelectEndPending.delete(pointer.id);
                this.nativeCursorSqueezeStartPending.delete(pointer.id);
                this.nativeCursorSqueezeEndPending.delete(pointer.id);
                this.controllerEntryPresentation.controllerDisconnected(i);
                this.controllerWireframeVFX.controllerDisconnected(i);
                pointer.gripPosePhase = XR_CONTROLLER_POSE_PHASE.UNAVAILABLE;
                pointer.gripPoseFrameId = -1;
                pointer.targetRayPoseFrameId = -1;
                pointer.targetRayPosePhase = XR_CONTROLLER_POSE_PHASE.UNAVAILABLE;
                pointer.lastTargetRayPoseTrackedAtMs = 0;
                pointer.poseSampleInitialized = false;
                if (pointer.gripGroup)
                    pointer.gripGroup.visible = this.controllerWireframeVFX.isLocatorVisible?.(i) === true
                        && pointer.gripPoseMemoryPhase === XR_CONTROLLER_GRIP_MEMORY_PHASE.PROVEN;
            }));
            controllerGroup.addEventListener?.("selectstart", (() => {
                pointer.transientSelectPressed = true;
                this.nativeCursorSelectStartPending.add(pointer.id);
                this.controllerWireframeVFX.selectStarted(i, performance.now());
            }));
            controllerGroup.addEventListener?.("selectend", (() => {
                pointer.transientSelectPressed = false;
                this.nativeCursorSelectEndPending.add(pointer.id);
                this.controllerWireframeVFX.selectEnded(i, performance.now());
            }));
            controllerGroup.addEventListener?.("squeezestart", (() => {
                pointer.transientSqueezePressed = true;
                this.nativeCursorSqueezeStartPending.add(pointer.id);
                this.controllerWireframeVFX.squeezeStarted(i, performance.now());
            }));
            controllerGroup.addEventListener?.("squeezeend", (() => {
                pointer.transientSqueezePressed = false;
                this.nativeCursorSqueezeEndPending.add(pointer.id);
                this.controllerWireframeVFX.squeezeEnded(i, performance.now());
            }));
            pointer.lastOrigin = new THREE.Vector3();
            controllerGroup.visible = false;
            pointer.thumbstickX = 0;
            pointer.thumbstickY = 0;
            pointer.rawThumbstickX = 0;
            pointer.rawThumbstickY = 0;
            pointer.auxPrimaryPressed = false;
            pointer.auxPrimaryJustPressed = false;
            pointer.auxSecondaryPressed = false;
            pointer.auxSecondaryJustPressed = false;
            pointer.auxButtonPressed = false;
            pointer.auxButtonJustPressed = false;
            pointer.thumbstickPressed = false;
            pointer.thumbstickJustPressed = false;
            pointer.transientSelectPressed = false;
            pointer.transientSqueezePressed = false;
            this.controllers.push(pointer);
        }
    }
    installHands() {
        // PASS69.113: Hand raycast input is disabled; do not call renderer.xr.getHand() or create hand pointer groups.
        this.hands.length = 0;
    }
    applyLineVisual(entry) {
        const material = entry.line.material;
        if (!entry.connected && material.opacity === 0 && entry.line.visible === false)
            return;
        let activeBlend = (entry.hovered ? 0.55 : 0) + (entry.movementPulse * 0.35);
        if (entry.selectPressed)
            activeBlend = Math.max(activeBlend, 0.92);
        if (entry.squeezePressed)
            activeBlend = Math.max(activeBlend, 0.8);
        activeBlend = THREE.MathUtils.clamp(activeBlend, 0, 1);
        if (entry.selectPressed || entry.squeezePressed) {
            this.colorScratch.copy(RAY_COLOR_PRESS);
        }
        else {
            const idle = entry.kind === "hand" ? HAND_RAY_COLOR_IDLE : entry.kind === "head" ? HEAD_RAY_COLOR_IDLE : RAY_COLOR_IDLE;
            const active = entry.kind === "hand" ? HAND_RAY_COLOR_ACTIVE : entry.kind === "head" ? HEAD_RAY_COLOR_ACTIVE : RAY_COLOR_ACTIVE;
            this.colorScratch.lerpColors(idle, active, activeBlend);
        }
        material.color.copy(this.colorScratch);
        const nativeTrailActive = this.nativeCursorSystem?.getTrailAuthorityDiagnostics?.().active === true;
        const baseOpacity = nativeTrailActive ? 0.30 : 0.72;
        const activeOpacityGain = nativeTrailActive ? 0.20 : 0.28;
        material.opacity = entry.connected ? THREE.MathUtils.clamp(baseOpacity + activeBlend * activeOpacityGain, 0, 1) : 0;
        entry.line.visible = entry.connected;
    }
    pulseControllerHaptics(index, intensity, durationMs) {
        const state = this.getControllerState(index);
        const sourceRef = state?.group.userData?.__jamosInputSourceRef;
        const preferredHand = state?.handedness && state.handedness !== "none" ? state.handedness : null;
        let firstController = null;
        let preferredController = null;
        let trackedPointerController = null;
        for (let i = 0; i < this.inputSourceScratch.length; i++) {
            const candidate = this.inputSourceScratch[i];
            if (candidate.hand)
                continue;
            if (!firstController)
                firstController = candidate;
            if (sourceRef && candidate === sourceRef) {
                firstController = candidate;
                break;
            }
            if (preferredHand && !preferredController && candidate.handedness === preferredHand)
                preferredController = candidate;
            if (!trackedPointerController && candidate.targetRayMode === "tracked-pointer")
                trackedPointerController = candidate;
        }
        const source = (sourceRef && firstController === sourceRef ? sourceRef : null)
            ?? preferredController
            ?? trackedPointerController
            ?? firstController;
        const actuators = source?.gamepad?.hapticActuators;
        const actuator = actuators?.[0];
        if (!actuator || typeof actuator.pulse !== "function")
            return;
        try {
            void actuator.pulse(THREE.MathUtils.clamp(intensity, 0, 1), Math.max(1, Math.round(durationMs)));
        }
        catch { }
    }
    dispose() {
        for (const entry of [...this.controllers, this.headPointer]) {
            if (entry.controllerPresentationChildAddedHandler) {
                for (const node of entry.controllerPresentationListenerNodes ?? [])
                    node.removeEventListener?.("childadded", entry.controllerPresentationChildAddedHandler);
                entry.controllerPresentationListenerNodes?.clear?.();
                entry.controllerPresentationChildAddedHandler = null;
            }
            entry.group.remove(entry.line);
            entry.line.geometry.dispose();
            entry.line.material.dispose();
            entry.group.visible = false;
            entry.line.visible = false;
            entry.connected = false;
            entry.selectPressed = false;
            entry.squeezePressed = false;
            entry.auxPrimaryPressed = false;
            entry.auxPrimaryJustPressed = false;
            entry.auxSecondaryPressed = false;
            entry.auxSecondaryJustPressed = false;
            entry.auxButtonPressed = false;
            entry.auxButtonJustPressed = false;
            entry.thumbstickPressed = false;
            entry.thumbstickJustPressed = false;
            entry.rawThumbstickX = 0;
            entry.rawThumbstickY = 0;
            entry.isPressed = false;
            entry.justPressed = false;
            entry.hovered = false;
        }
        this.lastHoveredTargetId = null;
        this.activeSemanticTargetId = null;
        this.externalSemanticDistanceByPointerId.clear();
        this.externalSemanticUnboundedPointerIds.clear();
        this.sourceRegistry.reset();
        this.activityMonitor.reset();
        this.controllerInputSystem.reset();
        this.controllerGrabDragSystem.cancelAll(this.semanticEventQueue);
        this.controllerEntryPresentation.dispose();
        this.controllerWireframeVFX.dispose();
        this.controllerPoseSession = null;
    }
}
