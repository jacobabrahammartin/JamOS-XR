// @ts-nocheck
import * as THREE from 'three';
import { attachXRInteractionTarget, defaultXRInteractionTargetRegistry, detachXRInteractionTarget, notifyXRInteractionTargetStateChanged, } from '../../XRInteractionTargets.js';
import { getSharedXRInvisibleInteractionMaterial } from '../assets/JamOSXRBakedUILuminanceAuthority.js';
import { defaultXRHoverGlowStateMachine, notifyXRHoverGlowContentChanged } from '../interaction/XRHoverGlowStateMachine.js';
import { XRSpatialPlaylistAnimationController, } from '../../XRSpatialPlaylistAnimationController.js';
import { XRPlaylistGeneratedTitleAuthority, createXRPlaylistTitleFingerprint, } from './XRPlaylistGeneratedTitleAuthority.js';
const EXPECTED_PLAYLIST_PROXY_COUNT = 8;
const ADOPTION_RETRY_DELAYS_MS = Object.freeze([0, 16, 32, 50, 80, 120, 180, 250, 350, 500]);
const VISIBLE_SLOT_COUNT = 6;
const PHYSICAL_SLOT_COUNT = 7;
// The authored viewport exposes seven row panels: visual slot 0 is the
// partially masked top carry row, while visual slots 1..6 are the six fully
// selectable rows. Keep scroll-ring ownership unchanged; this boundary only
// defines which settled visual slots may own hover/trigger input.
const FIRST_INTERACTIVE_VISUAL_SLOT_INDEX = 1;
const LAST_INTERACTIVE_VISUAL_SLOT_INDEX = PHYSICAL_SLOT_COUNT - 1;
const STENCIL_REF = 71;
const PROXY_GROUP = 'xr-playlist-row-scroll';
const SUPPORT_MASK_EPSILON = 0.0005;
const EXPAND_MS = 340;
const COLLAPSE_MS = 280;
const SCROLL_MS = 220;
const EXPANDED_SCALE_MULTIPLIER = 2;
const COLLAPSED_SCALE_MULTIPLIER = 0.06;
const TOGGLE_DEBOUNCE_MS = 180;
const TOGGLE_PROXY_GROUP = 'xr-playlist-toggle';
const ROW_PROXY_WIDTH_RATIO = 0.985;
const ROW_PROXY_HEIGHT_RATIO = 0.94;
const ROW_PROXY_FRONT_OFFSET = 0.006;
const ACCORDION_COLLAPSED_X = 0.96;
const ACCORDION_COLLAPSED_Y = 0.06;
const ACCORDION_COLLAPSED_Z = 1;
const ROW_REVEAL_STAGGER = 0.055;
const ROWS_HANDLE_FINAL_GAP_METERS = 0.035;
const PROJECTS_MAX_ROWS_LOCAL_X_DEGREES = -40;
const PROJECTS_MAX_ROWS_DEFAULT_DURATION_MS = 320;
const PROJECTS_MAX_ROWS_X_AXIS = new THREE.Vector3(1, 0, 0);
// PASS69.258: raise the completed MP3PlaylistRowsComponentized_ROOT opening
// destination upward by one additional authored row-panel height. This is the
// row component root itself (the scrolling/hover/select surface), not the MP3
// player parent and not MP3PlaylistHandleLineChevron_ROOT.
// 0.11683767318725586 + 0.13683767318725586 = 0.2536753463745117 m.
const ROWS_SECTION_IDENTITY_CENTER_Y_OFFSET_METERS = 0.2536753463745117;
const ROWS_SECTION_IDENTITY_FRONT_GAP_METERS = 0.025;
// Viewer-facing separation requested after headset review. The authored bounds
// remain the authority; this additive trim places the playlist clearly in front.
const ROWS_SECTION_IDENTITY_VIEWER_NUDGE_METERS = 0.02;
const PLAYLIST_ROWS_DEV_Y_STEP_METERS = 0.05;
const PLAYLIST_ROWS_DEV_Y_MIN_METERS = -0.8;
const PLAYLIST_ROWS_DEV_Y_MAX_METERS = 0.4;
const PLAYLIST_PRESENTATION_TRANSITION_STATES = new Set([
    'opening',
    'normalizing-for-close',
    'closing',
]);
const PLAYLIST_STICK_DEADZONE = 0.52;
const PLAYLIST_STICK_RELEASE_DEADZONE = 0.24;
const PLAYLIST_STICK_REPEAT_MS = 260;
const EMPTY_RAYCAST_OBJECTS = Object.freeze([]);
const MASK_STATE_INSIDE = Object.freeze({ policy: 'inside', intersects: true, fullyInside: true, raycastEligible: true });
const MASK_STATE_BOTTOM_VISIBLE = Object.freeze({ policy: 'bottom-visible', intersects: true, fullyInside: false, raycastEligible: true });
const MASK_STATE_TOP_PASS_THROUGH = Object.freeze({ policy: 'top-pass-through', intersects: true, fullyInside: false, raycastEligible: false });
const MASK_STATE_SIDE_PASS_THROUGH = Object.freeze({ policy: 'side-pass-through', intersects: true, fullyInside: false, raycastEligible: false });
const MASK_STATE_OUTSIDE = Object.freeze({ policy: 'outside', intersects: false, fullyInside: false, raycastEligible: false });
const EXPECTED_PLAYLIST_PROXY_IDS = Object.freeze([
    'xr-playlist-scroll-viewport-hit',
    ...Array.from({ length: PHYSICAL_SLOT_COUNT }, (_, index) => `xr-playlist-scroll-row-${index}-hit`),
]);
const DIRECTION_PLANS = Object.freeze({
    '-1': Object.freeze({ step: -1, incomingVisualIndex: -1 }),
    '1': Object.freeze({ step: 1, incomingVisualIndex: 6 }),
});
function nowMs() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}
function waitMs(delayMs) {
    if (delayMs <= 0)
        return Promise.resolve();
    return new Promise((resolve) => setTimeout(resolve, delayMs));
}
function easeOutCubic(t) {
    const p = THREE.MathUtils.clamp(Number(t) || 0, 0, 1);
    return 1 - Math.pow(1 - p, 3);
}
function easeInOutCubic(t) {
    const p = THREE.MathUtils.clamp(Number(t) || 0, 0, 1);
    return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
}
function normalizePlaylistTitle(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}
function modulo(value, modulus) {
    return ((value % modulus) + modulus) % modulus;
}
function isInteractivePlaylistVisualSlot(visualSlotIndex) {
    const index = Math.trunc(Number(visualSlotIndex));
    return index >= FIRST_INTERACTIVE_VISUAL_SLOT_INDEX
        && index <= LAST_INTERACTIVE_VISUAL_SLOT_INDEX;
}
function playlistTrackIndexForSettledVisualSlot(firstInteractiveTrackIndex, visualSlotIndex) {
    return Math.round(Number(firstInteractiveTrackIndex) || 0)
        + Math.trunc(Number(visualSlotIndex))
        - FIRST_INTERACTIVE_VISUAL_SLOT_INDEX;
}
function sourceIdFromInteractionContext(context) {
    const explicit = String(context?.sourceId ?? '').trim();
    if (explicit)
        return explicit;
    const index = Number.isInteger(context?.controllerIndex) ? context.controllerIndex : 'none';
    const handedness = context?.handedness === 'left' || context?.handedness === 'right' ? context.handedness : 'none';
    const sourceKind = context?.sourceKind === 'hand' || context?.sourceKind === 'gaze' || context?.sourceKind === 'screen' || context?.sourceKind === 'unknown'
        ? context.sourceKind
        : 'controller';
    return `${sourceKind}:${handedness}:${index}`;
}
function playlistSlotTargetId(slot) {
    return slot.hitProxy?.name || `xr-playlist-scroll-row-${slot.physicalSlotIndex}-hit`;
}
function playlistSlotGlowTargetId(slot) {
    return `xr-playlist-row-hover-visual-${slot.physicalSlotIndex}`;
}
function createPlaylistRowHoverVisual(slot) {
    return {
        root: slot.slotRoot,
        profile: 'selection-glb',
        colorMode: 'native',
        ownershipKey: `xr-playlist-authored-row-${slot.physicalSlotIndex}`,
        bodyStrength: 1.18,
        textStrength: 1.24,
        rimStrength: 0.48,
        maxRimMeshes: 18,
        bodyShellMultiplier: 0.54,
        textShellMultiplier: 0.88,
        roundedPanel: null,
        surfaceContoursOnly: true,
        retainCompiledBindingsWhenIdle: true,
        modeScope: 'global',
    };
}
function createPlaylistRowHoverActorTarget(slot) {
    const id = playlistSlotGlowTargetId(slot);
    return {
        id,
        kind: 'xr-playlist-row-hover-visual',
        object: slot.slotRoot,
        root: slot.slotRoot,
        layer: 'XR_UI_TARGETS',
        hoverTarget: { id, type: 'xr-playlist-row-hover-visual', source: 'XRSpatialPlaylistUIRuntime' },
        hoverVisual: createPlaylistRowHoverVisual(slot),
        userData: {
            owner: 'XRSpatialPlaylistUIRuntime',
            visualOwner: 'authored-row-panel-and-mounted-title',
            physicalSlotIndex: slot.physicalSlotIndex,
            semanticRole: 'event-driven-playlist-row-hover-actor',
        },
    };
}
function collectHighlightMaterials(root) {
    const result = [];
    const seen = new Set();
    root.traverse((object) => {
        const mesh = object;
        if (!mesh.isMesh || !mesh.material || mesh.userData?.jamosHitProxy || mesh.userData?.jamosXRPrimitiveProxy)
            return;
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const raw of materials) {
            const material = raw;
            if (seen.has(material) || !material.color)
                continue;
            seen.add(material);
            result.push({ material, baseColor: material.color.clone() });
        }
    });
    return result;
}
function applyRowColorState(materials, state) {
    const scalar = state === 'pressed' ? 1.24 : state === 'hover' ? 1.18 : state === 'active' ? 1.09 : 1;
    const add = state === 'pressed' ? 0.045 : state === 'hover' ? 0.032 : state === 'active' ? 0.012 : 0;
    for (const entry of materials) {
        entry.material.color?.copy(entry.baseColor);
        if (state !== 'normal' && entry.material.color) {
            entry.material.color.multiplyScalar(scalar);
            entry.material.color.r += add;
            entry.material.color.g += add;
            entry.material.color.b += add;
        }
        // Hover/active feedback changes only color uniforms. Marking the material for
        // recompilation here caused needless shader-version churn on every hover.
    }
}
function collectVisibleVisualWorldBox(root) {
    const result = new THREE.Box3();
    if (!root)
        return result;
    root.updateWorldMatrix(true, true);
    root.traverseVisible((object) => {
        const mesh = object;
        if (!mesh.isMesh || mesh.userData?.jamosHitProxy || mesh.userData?.jamosXRPrimitiveProxy || !mesh.geometry)
            return;
        const geometry = mesh.geometry;
        if (!geometry.boundingBox)
            geometry.computeBoundingBox();
        if (!geometry.boundingBox)
            return;
        result.union(geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
    });
    return result;
}
/**
 * Collects the complete authored playlist composition even when slot roots are
 * temporarily hidden by support masking. This is required when caching the
 * expanded destination: the backing, rows, dividers, and mounted-title lanes
 * must be treated as one MP3PlaylistRowsComponentized_ROOT composition.
 */
function collectAuthoredPlaylistWorldBox(root) {
    const result = new THREE.Box3();
    if (!root)
        return result;
    root.updateWorldMatrix(true, true);
    root.traverse((object) => {
        const mesh = object;
        if (!mesh.isMesh
            || mesh.userData?.jamosHitProxy
            || mesh.userData?.jamosXRPrimitiveProxy
            || mesh.userData?.jamosXRInvisibleSurface
            || !mesh.geometry)
            return;
        const geometry = mesh.geometry;
        if (!geometry.boundingBox)
            geometry.computeBoundingBox();
        if (!geometry.boundingBox)
            return;
        result.union(geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
    });
    return result;
}
/**
 * Collects stable authored geometry for depth layering even when a phrase is
 * currently untyped/hidden. Invisible semantic planes and interaction proxies
 * are intentionally excluded. If a referenced presenter has not loaded its
 * mesh yet, its world origin still supplies a deterministic depth fallback.
 */
function collectDepthReferenceWorldBox(root) {
    const result = new THREE.Box3();
    if (!root)
        return result;
    root.updateWorldMatrix(true, true);
    root.traverse((object) => {
        const mesh = object;
        if (!mesh.isMesh
            || mesh.userData?.jamosHitProxy
            || mesh.userData?.jamosXRPrimitiveProxy
            || mesh.userData?.jamosXRInvisibleSurface
            || !mesh.geometry)
            return;
        const geometry = mesh.geometry;
        if (!geometry.boundingBox)
            geometry.computeBoundingBox();
        if (!geometry.boundingBox)
            return;
        result.union(geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
    });
    if (result.isEmpty())
        result.expandByPoint(root.getWorldPosition(new THREE.Vector3()));
    return result;
}
function worldBoxToOwnerLocalBox(owner, worldBox) {
    owner.updateWorldMatrix(true, true);
    const inverse = owner.matrixWorld.clone().invert();
    const corners = [
        new THREE.Vector3(worldBox.min.x, worldBox.min.y, worldBox.min.z),
        new THREE.Vector3(worldBox.min.x, worldBox.min.y, worldBox.max.z),
        new THREE.Vector3(worldBox.min.x, worldBox.max.y, worldBox.min.z),
        new THREE.Vector3(worldBox.min.x, worldBox.max.y, worldBox.max.z),
        new THREE.Vector3(worldBox.max.x, worldBox.min.y, worldBox.min.z),
        new THREE.Vector3(worldBox.max.x, worldBox.min.y, worldBox.max.z),
        new THREE.Vector3(worldBox.max.x, worldBox.max.y, worldBox.min.z),
        new THREE.Vector3(worldBox.max.x, worldBox.max.y, worldBox.max.z),
    ];
    const localBox = new THREE.Box3();
    for (const corner of corners)
        localBox.expandByPoint(corner.applyMatrix4(inverse));
    return localBox;
}
function transformLocalBoxBetweenOwners(fromOwner, toOwner, localBox) {
    fromOwner.updateWorldMatrix(true, false);
    toOwner.updateWorldMatrix(true, false);
    const transform = toOwner.matrixWorld.clone().invert().multiply(fromOwner.matrixWorld);
    const corners = [
        new THREE.Vector3(localBox.min.x, localBox.min.y, localBox.min.z),
        new THREE.Vector3(localBox.min.x, localBox.min.y, localBox.max.z),
        new THREE.Vector3(localBox.min.x, localBox.max.y, localBox.min.z),
        new THREE.Vector3(localBox.min.x, localBox.max.y, localBox.max.z),
        new THREE.Vector3(localBox.max.x, localBox.min.y, localBox.min.z),
        new THREE.Vector3(localBox.max.x, localBox.min.y, localBox.max.z),
        new THREE.Vector3(localBox.max.x, localBox.max.y, localBox.min.z),
        new THREE.Vector3(localBox.max.x, localBox.max.y, localBox.max.z),
    ];
    const transformed = new THREE.Box3();
    for (const corner of corners)
        transformed.expandByPoint(corner.applyMatrix4(transform));
    return transformed;
}
function isObjectInSubtree(object, root) {
    if (!object || !root)
        return false;
    let current = object;
    while (current) {
        if (current === root)
            return true;
        current = current.parent;
    }
    return false;
}
function isWorldVisible(object) {
    let node = object ?? null;
    while (node) {
        if (node.visible === false)
            return false;
        node = node.parent;
    }
    if (!object)
        return false;
    const scale = new THREE.Vector3();
    object.getWorldScale(scale);
    return scale.x > 0.0001 && scale.y > 0.0001 && scale.z > 0.0001;
}
function createPlaylistScrollBoxProxy(id, owner, localBox, activate, options) {
    const rawSize = localBox.getSize(new THREE.Vector3());
    const center = localBox.getCenter(new THREE.Vector3());
    const width = Math.max(0.02, rawSize.x * (Number(options.widthRatio) || 1));
    const height = Math.max(0.02, rawSize.y * (Number(options.heightRatio) || 1));
    const depth = Math.max(0.02, Number(options.depth) || Math.max(rawSize.z * 1.5, 0.025));
    const hit = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), getSharedXRInvisibleInteractionMaterial());
    hit.name = id;
    hit.position.set(center.x, center.y, (options.centerAtBounds === true ? center.z : localBox.max.z) + (Number(options.frontOffset) || 0));
    hit.visible = false;
    hit.frustumCulled = false;
    hit.renderOrder = 20000;
    Object.assign(hit.userData, {
        jamosHitProxy: true,
        jamosXRHitProxy: true,
        nonVisualInteractionProxy: true,
        jamosXRInputActive: false,
        ignoreXRRaycast: true,
        jamosXRPrimitiveProxy: true,
        jamosXRPrimitiveProxyGroup: PROXY_GROUP,
        jamosXRPrimitiveProxyRegisteredBeforeAttach: true,
        jamosXRVisualOwner: 'XRSpatialPlaylistUIRuntime',
        jamosXRSharedInvisibleInteractionMaterial: true,
        jamosXRSemanticRole: options.kind,
        ...(options.userData ?? {}),
    });
    owner.add(hit);
    const raycastObjects = Object.freeze([hit]);
    attachXRInteractionTarget(hit, {
        id,
        kind: options.kind,
        object: hit,
        root: owner,
        layer: 'XR_UI_TARGETS',
        priority: options.priority,
        groupId: PROXY_GROUP,
        blocksRaycastBehind: options.blocksRaycastBehind === true,
        acceptedModalities: ['controller'],
        acceptedInteractionTypes: options.acceptTrigger === false
            ? ['ray-hover']
            : ['ray-hover', 'trigger-press'],
        hoverTarget: { id, type: options.kind, source: 'XRSpatialPlaylistUIRuntime' },
        hoverVisual: options.hoverVisualFactory?.(hit) ?? options.hoverVisual,
        activate,
        onHoverChange: options.onHoverChange,
        onPressChange: options.onPressChange,
        handRayScroll: options.handRayScroll,
        getRaycastObjects: () => hit.visible && hit.userData.jamosXRInputActive !== false && hit.userData.ignoreXRRaycast !== true
            ? raycastObjects
            : EMPTY_RAYCAST_OBJECTS,
        userData: {
            owner: 'XRSpatialPlaylistUIRuntime',
            visualOwner: 'xr-top-layout-preassembled',
            placementAuthority: 'authored-playlist-row-scroll-local-bounds',
            groupId: PROXY_GROUP,
            ...(options.userData ?? {}),
        },
    });
    return hit;
}
/**
 * Sole XR playlist UI authority. It owns authored expansion/collapse, row/divider
 * choreography, masking, primitive proxies, controller hover, joystick steps,
 * trigger selection, finite/infinite modes, and active-state overlay presentation.
 * Row hover glow remains exclusively owned by XRHoverGlowStateMachine.
 *
 * It has no permanent update(dt) loop. Work is synchronous on semantic events,
 * with bounded requestAnimationFrame transitions only while a visual transition
 * is actually running.
 */
export class XRSpatialPlaylistUIRuntime extends THREE.Group {
    options;
    preparePromise = null;
    sessionGeneration = 0;
    sessionActive = false;
    disposed = false;
    ready = false;
    state = 'inactive';
    lastReason = 'never';
    lastError = null;
    prepareAttempts = 0;
    adoptionAttempts = 0;
    readyAtMs = 0;
    lastAttemptAtMs = 0;
    lastProxyReadiness = null;
    readyCallbackGeneration = -1;
    visibleWanted = false;
    xrSession = null;
    transitionScheduler = null;
    transitionSchedulerSession = null;
    preassembledMediaNodes = null;
    runtimeInitialized = false;
    tracks = [];
    activeTrackIndex = -1;
    activeMediaTrackIndex = -1;
    activeSongId = '';
    playlistUIState = 'collapsed';
    animationProgress = 0;
    animationController;
    animationTransitionDirection = 'settled';
    animationTransitionProgress = 0;
    animationTransitionStartOpenness = 0;
    visualBaselineScale = new THREE.Vector3(1, 1, 1);
    revealBaselineScale = new THREE.Vector3(1, 1, 1);
    rowsCollapsedLocalPosition = new THREE.Vector3();
    rowsExpandedLocalPosition = new THREE.Vector3();
    rowsProjectsMaxExpandedLocalPosition = new THREE.Vector3();
    rowsAuthoredLocalQuaternion = new THREE.Quaternion();
    rowsProjectsMaxLocalQuaternion = new THREE.Quaternion();
    projectsStagePose = 'regular-projects';
    projectsStagePoseProgress = 0;
    projectsStagePoseFrame = null;
    projectsStagePoseGeneration = 0;
    projectsStagePoseDurationMs = PROJECTS_MAX_ROWS_DEFAULT_DURATION_MS;
    projectsStagePoseRiseMeters = 0.63;
    projectsStagePoseHandlerWorldBox = null;
    projectsStagePoseDestinationCached = false;
    projectsStagePoseLastReason = 'constructed';
    gatewayStageAscendedWanted = false;
    gatewayStagePoseProgress = 0;
    gatewayStagePoseFrame = null;
    gatewayStagePoseGeneration = 0;
    gatewayStagePoseDurationMs = 320;
    gatewayStagePoseRiseMeters = 1.18;
    gatewayStagePoseLastReason = 'constructed';
    rowsExpandedDeveloperYOffsetMeters = 0;
    developerYTuningSnapshot = {
        offsetMeters: 0,
        targetCenterYOffsetMeters: ROWS_SECTION_IDENTITY_CENTER_Y_OFFSET_METERS,
        stepMeters: PLAYLIST_ROWS_DEV_Y_STEP_METERS,
        transitionActive: false,
        presentationState: 'collapsed',
    };
    rowsExpandedDestinationCached = false;
    rowsExpandedWorldGap = Number.NaN;
    rowsExpandedVerticalAuthority = 'uncached';
    rowsExpandedVerticalReferenceNames = [];
    rowsExpandedVerticalCenterOffset = Number.NaN;
    rowsExpandedDepthCached = false;
    rowsExpandedDepthGap = Number.NaN;
    rowsExpandedDepthDirection = 0;
    rowsExpandedDepthReferenceNames = [];
    playlistAnimationRoot = null;
    playlistRowsComponentRoot = null;
    scratchScale = new THREE.Vector3(1, 1, 1);
    rowScrollMode = 'finite';
    slots = [];
    titles = [];
    titleByNormalizedName = new Map();
    canonicalPositions = [];
    rowPitch = 0.8807647228240967;
    committedFirst = 0;
    desiredFirst = 0;
    infiniteScrollStepQueue = [];
    ringHead = 0;
    scrollActive = false;
    scrollStep = 0;
    bindingRevision = 0;
    viewportHit = null;
    stencilMask = null;
    runtimeMaterials = new Set();
    fixedPanelOpacityMaterials = [];
    titleByAuthoredTrackIndex = new Map();
    titleByRoot = new WeakMap();
    generatedTitleAuthority = new XRPlaylistGeneratedTitleAuthority();
    generatedTitleByFingerprint = new Map();
    generatedTitleMaxWidth = 0.42;
    generatedTitleTargetHeight = 0.045;
    trackListIndexBySongId = new Map();
    trackListIndexByMediaIndex = new Map();
    cachedProxyReadiness = null;
    proxyReadinessDirty = true;
    scratchWorldPoint = new THREE.Vector3();
    scratchBoxA = new THREE.Box3();
    scratchBoxB = new THREE.Box3();
    scratchBoxC = new THREE.Box3();
    scratchMatrixA = new THREE.Matrix4();
    scratchSizeA = new THREE.Vector3();
    scratchSizeB = new THREE.Vector3();
    scratchCenter = new THREE.Vector3();
    scratchCorners = Array.from({ length: 8 }, () => new THREE.Vector3());
    viewportMaskLocalBox = null;
    viewportMaskAuthority = null;
    hoverBySource = new Map();
    directionalStateBySource = new Map();
    directionalLeaseSourceId = null;
    viewportHoveredSourceIds = new Set();
    toggleProxy = null;
    toggleVisualRoot = null;
    toggleHighlightMaterials = [];
    toggleHoveredSourceIds = new Set();
    togglePressed = false;
    lastToggleActivationAtBySource = new Map();
    removedMiniPlaylist = null;
    proxyObjects = [];
    transitionFrame = null;
    transitionGeneration = 0;
    lastAppliedProgressBucket = -1;
    lastAppliedVisibilityKey = '';
    unsubscribeEvents = [];
    constructor(options) {
        super();
        this.options = options;
        this.animationController = new XRSpatialPlaylistAnimationController({
            openDurationMs: EXPAND_MS,
            defaultCloseDurationMs: COLLAPSE_MS,
            initialMode: options.initialAnimationMode,
        });
        this.name = 'XRSpatialPlaylistUIRuntime';
        this.visible = false;
        this.userData.jamosXRRuntimeAuthority = 'XRSpatialPlaylistUIRuntime';
        this.generatedTitleAuthority.setCompletionListener((presentation) => this.handleGeneratedTitleCompleted(presentation));
        this.unsubscribeEvents.push(options.events.on('catalog-changed', (event) => this.setTracks(event.tracks)), options.events.on('now-playing-changed', (event) => this.setNowPlaying(event)));
        this.publishPresentationState('constructor-initial-collapsed');
    }
    publishPresentationState(reason, phaseOverride) {
        const phase = phaseOverride ?? this.playlistUIState;
        this.options.events.emit({
            type: 'presentation-state-changed',
            phase,
            raisedWanted: phase === 'opening' || phase === 'expanded',
            reason,
        });
        this.userData.jamosXRPlaylistPresentationPhase = phase;
        this.userData.jamosXRPlaylistPresentationReason = reason;
    }
    beginSession(sessionOrReason = null, reason = 'begin-session') {
        if (this.disposed)
            return;
        const explicitSession = typeof sessionOrReason === 'string' ? null : sessionOrReason;
        const resolvedReason = typeof sessionOrReason === 'string' ? sessionOrReason : reason;
        this.sessionGeneration += 1;
        this.preparePromise = null;
        this.sessionActive = true;
        this.xrSession = explicitSession ?? this.options.getXRSession?.() ?? null;
        this.ready = false;
        this.state = 'inactive';
        this.lastReason = resolvedReason;
        this.lastError = null;
        this.readyAtMs = 0;
        this.lastProxyReadiness = null;
        this.readyCallbackGeneration = -1;
        this.proxyReadinessDirty = true;
    }
    endSession(reason = 'end-session') {
        if (this.disposed)
            return;
        this.cancelFiniteTransition(`${reason}:session-end`);
        this.cancelProjectsStagePoseTransition(`${reason}:session-end`);
        this.cancelGatewayStagePoseTransition(`${reason}:session-end`);
        this.projectsStagePose = 'regular-projects';
        this.projectsStagePoseProgress = 0;
        this.gatewayStageAscendedWanted = false;
        this.gatewayStagePoseProgress = 0;
        this.sessionGeneration += 1;
        this.preparePromise = null;
        this.sessionActive = false;
        this.xrSession = null;
        this.ready = false;
        this.state = 'ended';
        this.lastReason = reason;
        this.lastError = null;
        this.readyAtMs = 0;
        this.lastProxyReadiness = null;
        this.proxyReadinessDirty = true;
        this.setVisible(false, reason);
        this.clearHoverState(reason);
        this.releaseDirectionalInput(`${reason}:session-end`);
        this.publishPresentationState(`${reason}:inactive`, 'inactive');
    }
    setVisible(visible, reason = 'visibility') {
        this.visibleWanted = !!visible;
        this.visible = !!visible;
        if (!visible)
            this.releaseDirectionalInput(`${reason}:hidden`);
        this.applyVisibility(reason);
    }
    getAnimationMode() {
        return this.animationController.mode;
    }
    setAnimationMode(mode, reason = 'set-animation-mode') {
        if (this.playlistUIState === 'opening' || this.playlistUIState === 'closing' || this.playlistUIState === 'normalizing-for-close' || this.scrollActive) {
            this.userData.jamosXRPlaylistAnimationModeRejected = { mode, reason, state: this.playlistUIState, scrollActive: this.scrollActive };
            return false;
        }
        const changed = this.animationController.setMode(mode, reason);
        if (changed) {
            this.invalidateProgress(`${reason}:mode-change`);
            this.applyProgressIfChanged(this.animationProgress, `${reason}:mode-change`);
            this.options.onAnimationModeChange?.(this.animationController.mode, reason);
        }
        this.userData.jamosXRPlaylistAnimationMode = this.animationController.mode;
        return changed;
    }
    setProjectsStagePose(pose, request, reason = 'set-projects-stage-pose', immediate = false) {
        if (this.disposed)
            return false;
        const next = pose === 'maximized-clearance'
            ? 'maximized-clearance'
            : 'regular-projects';
        this.projectsStagePoseRiseMeters = Math.max(0, Number(request?.riseMeters) || 0);
        this.projectsStagePoseDurationMs = Math.max(1, Number(request?.durationMs) || PROJECTS_MAX_ROWS_DEFAULT_DURATION_MS);
        this.projectsStagePoseHandlerWorldBox = request?.handlerDestinationWorldBox?.clone() ?? null;
        this.projectsStagePoseLastReason = reason;
        this.refreshProjectsMaxRowsDestination(`${reason}:destination-refresh`);
        const target = next === 'maximized-clearance' ? 1 : 0;
        const unchanged = next === this.projectsStagePose && Math.abs(target - this.projectsStagePoseProgress) <= 0.000001;
        this.projectsStagePose = next;
        if (unchanged && !immediate)
            return false;
        if (immediate || !this.runtimeInitialized) {
            this.cancelProjectsStagePoseTransition(`${reason}:immediate`);
            this.projectsStagePoseProgress = target;
            this.invalidateProgress(`${reason}:projects-stage-pose-immediate`);
            this.applyProgressIfChanged(this.animationProgress, `${reason}:projects-stage-pose-immediate`);
            return true;
        }
        this.runProjectsStagePoseTransition(target, reason);
        return true;
    }
    setGatewayStageAscended(ascended, request = {}, reason = 'set-gateway-stage-ascended', immediate = false) {
        if (this.disposed)
            return false;
        const next = !!ascended;
        this.gatewayStagePoseRiseMeters = Math.max(0, Number(request?.riseMeters) || this.gatewayStagePoseRiseMeters || 1.18);
        this.gatewayStagePoseDurationMs = Math.max(1, Number(request?.durationMs) || this.gatewayStagePoseDurationMs || 320);
        this.gatewayStagePoseLastReason = reason;
        const target = next ? 1 : 0;
        const unchanged = next === this.gatewayStageAscendedWanted && Math.abs(target - this.gatewayStagePoseProgress) <= 0.000001;
        this.gatewayStageAscendedWanted = next;
        if (unchanged && !immediate)
            return false;
        if (immediate || !this.runtimeInitialized) {
            this.cancelGatewayStagePoseTransition(`${reason}:immediate`);
            this.gatewayStagePoseProgress = target;
            this.invalidateProgress(`${reason}:gateway-stage-pose-immediate`);
            if (this.runtimeInitialized)
                this.applyProgressIfChanged(this.animationProgress, `${reason}:gateway-stage-pose-immediate`);
            return true;
        }
        this.runGatewayStagePoseTransition(target, reason);
        return true;
    }
    requestProjectsRouteExitReset(reason = 'projects-route-exit', immediate = false) {
        const poseChanged = this.setProjectsStagePose('regular-projects', {
            riseMeters: this.projectsStagePoseRiseMeters,
            durationMs: this.projectsStagePoseDurationMs,
            handlerDestinationWorldBox: null,
        }, `${reason}:regular-pose`, immediate);
        const stateAction = Object.freeze({
            collapsed: 'retain-collapsed',
            opening: immediate ? 'settle-collapsed' : 'close',
            expanded: immediate ? 'settle-collapsed' : 'close',
            'normalizing-for-close': immediate ? 'settle-collapsed' : 'retain-closing',
            closing: immediate ? 'settle-collapsed' : 'retain-closing',
        });
        const action = stateAction[this.playlistUIState];
        const actions = Object.freeze({
            'retain-collapsed': () => this.publishPresentationState(`${reason}:collapsed-retained`),
            'retain-closing': () => this.publishPresentationState(`${reason}:closing-retained`, this.playlistUIState),
            close: () => this.close(`${reason}:route-exit`),
            'settle-collapsed': () => this.settleCollapsedImmediately(`${reason}:route-exit-immediate`),
        });
        actions[action]();
        this.userData.jamosXRPlaylistProjectsRouteExitResetReason = reason;
        return poseChanged || action !== 'retain-collapsed';
    }
    getDeveloperYTuningSnapshot() {
        const snapshot = this.developerYTuningSnapshot;
        snapshot.offsetMeters = this.rowsExpandedDeveloperYOffsetMeters;
        snapshot.targetCenterYOffsetMeters = ROWS_SECTION_IDENTITY_CENTER_Y_OFFSET_METERS
            + this.rowsExpandedDeveloperYOffsetMeters;
        snapshot.transitionActive = this.isPresentationAnimationActive();
        snapshot.presentationState = this.playlistUIState;
        return snapshot;
    }
    lowerExpandedRowsYOneStep(reason = 'developer-panel') {
        return this.adjustExpandedRowsYOffset(-PLAYLIST_ROWS_DEV_Y_STEP_METERS, reason);
    }
    setDeveloperBodyYOffsetMeters(value, reason = 'developer-panel-playlist-body-y') {
        if (this.isPresentationAnimationActive())
            return false;
        const next = THREE.MathUtils.clamp(Number.isFinite(Number(value)) ? Number(value) : 0, PLAYLIST_ROWS_DEV_Y_MIN_METERS, PLAYLIST_ROWS_DEV_Y_MAX_METERS);
        return this.adjustExpandedRowsYOffset(next - this.rowsExpandedDeveloperYOffsetMeters, reason);
    }
    adjustDeveloperBodyYOffsetMeters(deltaMeters, reason = 'developer-panel-playlist-body-y') {
        return this.adjustExpandedRowsYOffset(Number(deltaMeters) || 0, reason);
    }
    isPresentationAnimationActive() {
        return this.scrollActive || PLAYLIST_PRESENTATION_TRANSITION_STATES.has(this.playlistUIState);
    }
    adjustExpandedRowsYOffset(deltaMeters, reason) {
        if (this.isPresentationAnimationActive())
            return false;
        const current = this.rowsExpandedDeveloperYOffsetMeters;
        const next = THREE.MathUtils.clamp(current + (Number.isFinite(deltaMeters) ? deltaMeters : 0), PLAYLIST_ROWS_DEV_Y_MIN_METERS, PLAYLIST_ROWS_DEV_Y_MAX_METERS);
        const appliedDelta = next - current;
        if (Math.abs(appliedDelta) <= 0.000001)
            return false;
        this.rowsExpandedDeveloperYOffsetMeters = next;
        if (this.rowsExpandedDestinationCached)
            this.rowsExpandedLocalPosition.y += appliedDelta;
        if (this.projectsStagePoseDestinationCached)
            this.rowsProjectsMaxExpandedLocalPosition.y += appliedDelta;
        this.invalidateProgress(`${reason}:playlist-rows-dev-y`);
        this.applyProgressIfChanged(this.animationProgress, `${reason}:playlist-rows-dev-y`);
        this.syncSupportMaskVisibility(`${reason}:playlist-rows-dev-y`);
        this.setRowHitsActive(this.playlistUIState === 'expanded' && !this.scrollActive);
        this.userData.jamosXRPlaylistDeveloperYOffsetMeters = next;
        this.userData.jamosXRPlaylistDeveloperYOffsetStepMeters = PLAYLIST_ROWS_DEV_Y_STEP_METERS;
        this.userData.jamosXRPlaylistDeveloperYOffsetReason = reason;
        if (this.playlistRowsComponentRoot) {
            this.playlistRowsComponentRoot.userData.jamosXRPlaylistDeveloperYOffsetMeters = next;
            this.playlistRowsComponentRoot.userData.jamosXRPlaylistExpandedLocalPosition = this.rowsExpandedLocalPosition.toArray();
        }
        return true;
    }
    hasDirectionalInputLease() {
        return this.directionalLeaseSourceId != null;
    }
    claimDirectionalInput(controllers, timestamp = nowMs()) {
        const now = Number.isFinite(Number(timestamp)) ? Number(timestamp) : nowMs();
        const connected = Array.isArray(controllers) ? controllers : controllers ? Array.from(controllers) : [];
        // Controller count is normally one or two. A direct scan avoids allocating a
        // mapped controller cohort, a Set, candidate records, and a sort result on
        // every navigation arbitration frame.
        for (const sourceId of this.directionalStateBySource.keys()) {
            let stillConnected = false;
            for (let index = 0; index < connected.length; index += 1) {
                const controller = connected[index];
                if (!controller?.connected)
                    continue;
                const controllerId = String(controller?.id ?? `XRPointerController_${Number(controller?.index) || 0}`);
                if (controllerId === sourceId) {
                    stillConnected = true;
                    break;
                }
            }
            if (!stillConnected)
                this.directionalStateBySource.delete(sourceId);
        }
        if (!this.isProxyAlignedForInteraction() || this.playlistUIState !== 'expanded') {
            this.releaseDirectionalInput('playlist-not-directional-ready');
            return { kind: 'passed', reason: 'playlist-not-directional-ready' };
        }
        if (this.directionalLeaseSourceId) {
            let owner = null;
            for (let index = 0; index < connected.length; index += 1) {
                const controller = connected[index];
                if (!controller?.connected)
                    continue;
                const sourceId = String(controller?.id ?? `XRPointerController_${Number(controller?.index) || 0}`);
                if (sourceId === this.directionalLeaseSourceId) {
                    owner = controller;
                    break;
                }
            }
            const ownerSourceId = this.directionalLeaseSourceId;
            const ownerY = Number(owner?.thumbstickY) || 0;
            const ownerX = Number(owner?.thumbstickX) || 0;
            const ownerHovered = !!owner && this.hoverBySource.has(ownerSourceId);
            if (!owner || !ownerHovered || Math.abs(ownerY) <= PLAYLIST_STICK_RELEASE_DEADZONE) {
                this.releaseDirectionalInput('neutral-or-hover-release');
                return { kind: 'passed', reason: 'neutral-or-hover-release' };
            }
            const verticalIntent = Math.abs(ownerY) >= PLAYLIST_STICK_DEADZONE && Math.abs(ownerY) >= Math.abs(ownerX) * 0.85;
            if (!verticalIntent)
                return { kind: 'consumed', reason: 'playlist-lease-waiting-for-vertical-repeat', sourceId: ownerSourceId };
            const direction = ownerY > 0 ? 1 : -1;
            const state = this.directionalStateBySource.get(ownerSourceId) ?? { neutral: false, lastDirection: 0, lastAcceptedAtMs: 0 };
            const directionChanged = state.lastDirection !== direction;
            if (!directionChanged && now - state.lastAcceptedAtMs < PLAYLIST_STICK_REPEAT_MS) {
                return { kind: 'consumed', reason: 'playlist-held-stick-repeat-delay', sourceId: ownerSourceId, direction };
            }
            const outcome = this.requestScroll(direction, `master-directional-repeat:${ownerSourceId}`);
            state.neutral = false;
            state.lastDirection = direction;
            state.lastAcceptedAtMs = now;
            this.directionalStateBySource.set(ownerSourceId, state);
            return {
                kind: outcome === 'queued' ? 'scroll-queued' : outcome === 'accepted' ? 'scroll-requested' : 'consumed',
                reason: `playlist-repeat:${outcome}`, sourceId: ownerSourceId, direction, outcome,
            };
        }
        let candidate = null;
        let candidateSourceId = '';
        let candidateY = 0;
        let candidateMagnitude = -1;
        let candidateIndex = Number.POSITIVE_INFINITY;
        for (let index = 0; index < connected.length; index += 1) {
            const controller = connected[index];
            if (!controller?.connected)
                continue;
            const sourceId = String(controller?.id ?? `XRPointerController_${Number(controller?.index) || 0}`);
            if (!this.hoverBySource.has(sourceId))
                continue;
            const x = Number(controller?.thumbstickX) || 0;
            const y = Number(controller?.thumbstickY) || 0;
            const magnitude = Math.abs(y);
            if (magnitude < PLAYLIST_STICK_DEADZONE || magnitude < Math.abs(x) * 0.85)
                continue;
            const controllerIndex = Number(controller?.index) || 0;
            if (magnitude > candidateMagnitude || (magnitude === candidateMagnitude && controllerIndex < candidateIndex)) {
                candidate = controller;
                candidateSourceId = sourceId;
                candidateY = y;
                candidateMagnitude = magnitude;
                candidateIndex = controllerIndex;
            }
        }
        if (!candidate)
            return { kind: 'passed', reason: 'no-hovered-vertical-playlist-intent' };
        const direction = candidateY > 0 ? 1 : -1;
        this.directionalLeaseSourceId = candidateSourceId;
        const outcome = this.requestScroll(direction, `master-directional-initial:${candidateSourceId}`);
        this.directionalStateBySource.set(candidateSourceId, { neutral: false, lastDirection: direction, lastAcceptedAtMs: now });
        this.userData.jamosXRPlaylistDirectionalLease = { sourceId: candidateSourceId, direction, acquiredAtMs: now, outcome };
        return {
            kind: outcome === 'queued' ? 'scroll-queued' : outcome === 'accepted' ? 'scroll-requested' : 'consumed',
            reason: `playlist-initial:${outcome}`, sourceId: candidateSourceId, direction, outcome,
        };
    }
    releaseDirectionalInput(reason) {
        if (this.directionalLeaseSourceId) {
            const state = this.directionalStateBySource.get(this.directionalLeaseSourceId);
            if (state) {
                state.neutral = true;
                state.lastDirection = 0;
            }
        }
        this.directionalLeaseSourceId = null;
        this.userData.jamosXRPlaylistDirectionalLeaseReleaseReason = reason;
    }
    setScrollMode(mode) {
        const nextMode = mode === 'infinite' ? 'infinite' : 'finite';
        if (nextMode === this.rowScrollMode)
            return;
        this.rowScrollMode = nextMode;
        this.infiniteScrollStepQueue.length = 0;
        this.committedFirst = this.normalizeFirstIndex(this.committedFirst);
        this.desiredFirst = this.normalizeFirstIndex(this.desiredFirst);
        this.rebindSettledSlots(`scroll-mode:${nextMode}`);
    }
    setTracks(tracks) {
        this.tracks = Array.isArray(tracks) ? tracks.map((track, index) => ({
            songId: String(track.songId || `track-${index}`),
            trackIndex: Number.isInteger(track.trackIndex) ? track.trackIndex : index,
            displayTitle: String(track.displayTitle || `Track ${index + 1}`),
        })) : [];
        this.trackListIndexBySongId.clear();
        this.trackListIndexByMediaIndex.clear();
        for (let index = 0; index < this.tracks.length; index += 1) {
            const track = this.tracks[index];
            this.trackListIndexBySongId.set(track.songId, index);
            this.trackListIndexByMediaIndex.set(track.trackIndex, index);
        }
        if (this.activeSongId || this.activeMediaTrackIndex >= 0) {
            const bySongId = this.activeSongId ? (this.trackListIndexBySongId.get(this.activeSongId) ?? -1) : -1;
            const byMediaIndex = this.trackListIndexByMediaIndex.get(this.activeMediaTrackIndex) ?? -1;
            this.activeTrackIndex = bySongId >= 0 ? bySongId : byMediaIndex;
        }
        this.committedFirst = this.normalizeFirstIndex(this.committedFirst);
        this.desiredFirst = this.normalizeFirstIndex(this.desiredFirst);
        this.rebindSettledSlots('catalog-changed');
        this.prepareGeneratedTitlesForCatalog('catalog-changed');
    }
    setNowPlaying(event) {
        this.activeSongId = String(event.songId || '');
        this.activeMediaTrackIndex = Number.isInteger(Number(event.trackIndex)) ? Number(event.trackIndex) : -1;
        const bySongId = this.activeSongId ? (this.trackListIndexBySongId.get(this.activeSongId) ?? -1) : -1;
        const byMediaIndex = this.trackListIndexByMediaIndex.get(this.activeMediaTrackIndex) ?? -1;
        this.activeTrackIndex = bySongId >= 0 ? bySongId : byMediaIndex;
        this.ensureTrackVisible(this.activeTrackIndex, `now-playing:${event.reason}`);
        this.updateSlotVisualStates();
    }
    isReady() {
        if (this.disposed || !this.sessionActive || !this.ready)
            return false;
        const readiness = this.getProxyReadiness();
        this.lastProxyReadiness = readiness;
        return readiness.ready === true && Number(readiness.registeredCount) === EXPECTED_PLAYLIST_PROXY_COUNT;
    }
    prepare(reason = 'prepare') {
        this.lastReason = reason;
        if (this.disposed || !this.sessionActive)
            return Promise.resolve(false);
        if (this.isReady())
            return Promise.resolve(true);
        if (this.preparePromise)
            return this.preparePromise;
        const generation = this.sessionGeneration;
        this.prepareAttempts += 1;
        this.preparePromise = this.prepareForGeneration(generation, reason).finally(() => {
            if (generation === this.sessionGeneration)
                this.preparePromise = null;
        });
        return this.preparePromise;
    }
    async prepareForGeneration(generation, reason) {
        try {
            this.state = 'preloading';
            const presenter = this.options.getPresenter();
            await presenter.preload();
            if (!this.isGenerationCurrent(generation))
                return false;
            for (let attempt = 0; attempt < ADOPTION_RETRY_DELAYS_MS.length; attempt += 1) {
                const delayMs = ADOPTION_RETRY_DELAYS_MS[attempt];
                if (delayMs > 0) {
                    this.state = 'retrying';
                    await waitMs(delayMs);
                    if (!this.isGenerationCurrent(generation))
                        return false;
                }
                this.state = 'adopting';
                this.adoptionAttempts += 1;
                this.lastAttemptAtMs = nowMs();
                const adopted = this.adoptAuthoredNodes(`XRSpatialPlaylistUIRuntime:${reason}:attempt-${attempt + 1}`);
                if (!this.isGenerationCurrent(generation))
                    return false;
                const readiness = this.getProxyReadiness();
                this.lastProxyReadiness = readiness;
                if (adopted && readiness.ready === true && Number(readiness.registeredCount) === EXPECTED_PLAYLIST_PROXY_COUNT) {
                    this.ready = true;
                    this.state = 'ready';
                    this.lastError = null;
                    this.readyAtMs = nowMs();
                    if (this.readyCallbackGeneration !== generation) {
                        this.readyCallbackGeneration = generation;
                        this.options.onReady?.(reason);
                    }
                    return true;
                }
                this.lastError = `playlist-proxy-adoption-incomplete:${readiness.registeredCount}/${EXPECTED_PLAYLIST_PROXY_COUNT}`;
            }
            if (this.isGenerationCurrent(generation)) {
                this.state = 'failed';
                this.options.onNotReady?.(reason);
            }
            return false;
        }
        catch (error) {
            if (this.isGenerationCurrent(generation)) {
                this.ready = false;
                this.state = 'failed';
                this.lastError = error instanceof Error ? error.message : String(error);
                this.options.onNotReady?.(reason);
            }
            return false;
        }
    }
    isGenerationCurrent(generation) {
        return !this.disposed && this.sessionActive && generation === this.sessionGeneration;
    }
    adoptAuthoredNodes(reason) {
        if (this.runtimeInitialized && this.getProxyReadiness().ready === true) {
            this.applyVisibility(`${reason}:already-ready`);
            return true;
        }
        const nodes = this.options.getPresenter().getPreassembledMediaNodes?.() ?? null;
        if (!nodes?.playlist || !this.hasCompleteNodeSet(nodes))
            return false;
        this.preassembledMediaNodes = nodes;
        this.initializeRuntime(nodes, reason);
        this.attachToggleTargets(nodes);
        this.attachProxyTargets(nodes);
        this.invalidateProgress(reason);
        this.applyVisibility(reason);
        return this.getProxyReadiness().ready === true;
    }
    hasCompleteNodeSet(nodes) {
        const requiredNodes = [
            nodes?.playlist,
            nodes?.playlistViewportRoot ?? nodes?.playlistRevealRoot ?? nodes?.playlistRowsComponentRoot ?? nodes?.playlistRowsRoot,
            nodes?.playlistScrollContentRoot,
            nodes?.playlistTitleLibraryRoot,
            nodes?.playlistHandle,
        ];
        return requiredNodes.every(Boolean)
            && Array.isArray(nodes?.playlistSlots) && nodes.playlistSlots.length === PHYSICAL_SLOT_COUNT
            && Array.isArray(nodes?.playlistRows) && nodes.playlistRows.length === PHYSICAL_SLOT_COUNT
            && Array.isArray(nodes?.playlistTitleMounts) && nodes.playlistTitleMounts.length === PHYSICAL_SLOT_COUNT
            && Array.isArray(nodes?.playlistActiveStateAnchors) && nodes.playlistActiveStateAnchors.length === PHYSICAL_SLOT_COUNT;
    }
    initializeRuntime(nodes, reason) {
        if (this.runtimeInitialized)
            return;
        const rawSlots = [...nodes.playlistSlots].sort((a, b) => Number(a.userData?.jamosXRPhysicalSlotIndex) - Number(b.userData?.jamosXRPhysicalSlotIndex));
        if (rawSlots.length !== PHYSICAL_SLOT_COUNT)
            return;
        this.playlistRowsComponentRoot = nodes.playlistRowsComponentRoot ?? nodes.playlistRowsRoot ?? null;
        // PASS69.216: MP3PlaylistRowsComponentized_ROOT is the single transform
        // authority for the complete visible playlist composition. The authored GLB
        // stores PlaylistScrollContentRoot as a sibling, so moving only the panel
        // backing left rows, dividers, mounted 3D titles, and row proxies behind.
        // Reparent the scroll-content cohort once while preserving its world pose.
        this.establishRowsComponentTransformCohort(nodes, reason);
        this.playlistAnimationRoot = nodes.playlistMagnificationOrigin
            ?? nodes.playlistViewportRoot
            ?? nodes.playlistRevealRoot
            ?? this.playlistRowsComponentRoot;
        this.visualBaselineScale.copy(this.playlistAnimationRoot?.scale ?? new THREE.Vector3(1, 1, 1));
        this.revealBaselineScale.copy((nodes.playlistViewportRoot ?? nodes.playlistRevealRoot ?? this.playlistRowsComponentRoot)?.scale ?? new THREE.Vector3(1, 1, 1));
        if (this.playlistRowsComponentRoot) {
            this.rowsCollapsedLocalPosition.copy(this.playlistRowsComponentRoot.position);
            this.rowsExpandedLocalPosition.copy(this.rowsCollapsedLocalPosition);
            this.rowsProjectsMaxExpandedLocalPosition.copy(this.rowsCollapsedLocalPosition);
            this.rowsAuthoredLocalQuaternion.copy(this.playlistRowsComponentRoot.quaternion);
            this.rowsProjectsMaxLocalQuaternion.copy(this.rowsAuthoredLocalQuaternion)
                .multiply(new THREE.Quaternion().setFromAxisAngle(PROJECTS_MAX_ROWS_X_AXIS, THREE.MathUtils.degToRad(PROJECTS_MAX_ROWS_LOCAL_X_DEGREES)))
                .normalize();
            this.playlistRowsComponentRoot.userData.jamosXRPlaylistScaleMimicAuthority = 'XRSpatialPlaylistUIRuntime:ancestor-transform-inheritance';
            this.playlistRowsComponentRoot.userData.jamosXRProjectsMaxRotationFormula = 'authored-component-quaternion * local-x-minus-40-degrees';
            this.playlistRowsComponentRoot.userData.jamosXRPlaylistSupportProxyAuthority = 'cached-local-bounds-proxy-child';
        }
        if (this.playlistAnimationRoot) {
            this.playlistAnimationRoot.userData.jamosXRPlaylistAnimationAuthority = 'XRSpatialPlaylistUIRuntime:xr-session-finite-transition';
        }
        this.rowPitch = Number(nodes.playlistScrollContentRoot?.userData?.jamosXRRowPitch) || this.rowPitch;
        this.canonicalPositions = rawSlots.map((slot) => {
            const authored = slot.userData?.jamosXRCanonicalPosition;
            return Array.isArray(authored) && authored.length >= 3
                ? new THREE.Vector3(Number(authored[0]) || 0, Number(authored[1]) || 0, Number(authored[2]) || 0)
                : slot.position.clone();
        });
        const titleRoots = Array.isArray(nodes.playlistAuthoredTitles) ? nodes.playlistAuthoredTitles.slice() : [];
        this.titles = titleRoots.map((root) => ({
            root,
            authoredTrackIndex: Number.isInteger(Number(root.userData?.jamosXRTrackIndex)) ? Number(root.userData.jamosXRTrackIndex) : -1,
            normalizedTitle: normalizePlaylistTitle(String(root.name || '').replace(/^Playlist_Song_\d+_/i, '').replace(/_Root$/i, '').replace(/_/g, ' ')),
            localPosition: root.position.clone(),
            localQuaternion: root.quaternion.clone(),
            localScale: root.scale.clone(),
            opacityMaterials: [],
        }));
        this.titleByNormalizedName.clear();
        this.titleByAuthoredTrackIndex.clear();
        for (const title of this.titles) {
            this.titleByNormalizedName.set(title.normalizedTitle, title);
            if (title.authoredTrackIndex >= 0)
                this.titleByAuthoredTrackIndex.set(title.authoredTrackIndex, title);
            this.titleByRoot.set(title.root, title);
        }
        nodes.playlistTitleLibraryRoot.visible = false;
        nodes.playlistTitleLibraryRoot.add(this.generatedTitleAuthority.stagingRoot);
        const findChild = (slot, role, fallback) => {
            let result = null;
            slot.traverse((obj) => {
                if (result || obj === slot)
                    return;
                const nodeRole = String(obj.userData?.jamosXRRole ?? '');
                if (nodeRole === role || fallback.test(String(obj.name || '')))
                    result = obj;
            });
            return result;
        };
        const resolved = rawSlots.map((slotRoot, physicalSlotIndex) => ({
            physicalSlotIndex,
            slotRoot,
            row: findChild(slotRoot, 'playlist-slot-row', /RowsGroup__Row(?!.*Divider)/i),
            divider: findChild(slotRoot, 'playlist-slot-divider', /RowsGroup__Divider/i),
            titleMount: findChild(slotRoot, 'playlist-title-mount', /PlaylistTitleMount/i),
            activeStateAnchor: findChild(slotRoot, 'playlist-active-state-anchor', /PlaylistActiveStateAnchor/i),
        }));
        if (resolved.some((slot) => !slot.row || !slot.titleMount || !slot.activeStateAnchor))
            return;
        this.slots = resolved.map((slot) => ({
            physicalSlotIndex: slot.physicalSlotIndex,
            visualSlotIndex: slot.physicalSlotIndex,
            boundTrackIndex: -1,
            bindingRevision: 0,
            slotRoot: slot.slotRoot,
            row: slot.row,
            divider: slot.divider,
            titleMount: slot.titleMount,
            activeStateAnchor: slot.activeStateAnchor,
            canonicalPosition: this.canonicalPositions[slot.physicalSlotIndex].clone(),
            hitProxy: null,
            hitProxyFullLocalBox: null,
            rowFullLocalBox: null,
            hitProxyGeometrySize: null,
            hitProxyFullSize: null,
            hitProxyFullCenter: null,
            mountedTitle: null,
            opacityMaterials: [],
            activeOverlay: null,
            activeVisualState: 'normal',
            hoveredSourceIds: new Set(),
            hoverGlowTarget: null,
        }));
        this.updateGeneratedTitleMetrics();
        this.cacheExpandedRowsDestination(nodes, reason);
        this.removeLegacyAccordionVisuals(nodes, reason);
        this.configureStencilViewport(nodes);
        this.captureViewportSupportMask(nodes);
        this.fixedPanelOpacityMaterials = nodes.playlistFixedPanelRoot
            ? this.applyNonStencilOpacityOwnership(nodes.playlistFixedPanelRoot)
            : this.collectConfiguredRuntimeOpacityMaterials(nodes.playlistViewportRoot ?? nodes.playlistRevealRoot ?? this.playlistRowsComponentRoot);
        for (const slot of this.slots) {
            // PASS69.223 — the existing finite hover-glow authority operates directly
            // on the authored row panel and the mounted authored 3D title. Divider,
            // active-state, and invisible interaction subtrees are explicitly excluded.
            // No rounded helper panel, contour plane, or duplicate glow geometry is
            // permitted for playlist rows.
            slot.row.userData.jamosXRHoverGlowRole = 'body';
            slot.titleMount.userData.jamosXRHoverGlowRole = 'text';
            if (slot.divider)
                slot.divider.userData.jamosXRHoverGlowExclude = true;
            slot.activeStateAnchor.userData.jamosXRHoverGlowExclude = true;
            slot.hoverGlowTarget = createPlaylistRowHoverActorTarget(slot);
            slot.slotRoot.userData.jamosXRPlaylistHoverGlowAuthority = 'XRSpatialPlaylistUIRuntime:event-routed-to-XRHoverGlowStateMachine';
            slot.slotRoot.userData.jamosXRPlaylistHoverGlowGeometryPolicy = 'authored-materials-plus-existing-contour-shells-no-rounded-helper-panels';
            slot.slotRoot.userData.jamosXRPlaylistHoverGlowTargetId = playlistSlotGlowTargetId(slot);
            slot.activeOverlay = this.createSlotActiveOverlay(slot);
            slot.slotRoot.userData.jamosXRPlaylistRowVisualOwnership = {
                hoverGlow: 'XRHoverGlowStateMachine',
                activeSelected: 'XRSpatialPlaylistUIRuntime:PlaylistActiveStateAnchor-overlay',
                sharedMaterialChannel: false,
            };
        }
        this.runtimeInitialized = true;
        this.proxyReadinessDirty = true;
        this.userData.jamosXRPlaylistAnimationMode = this.animationController.mode;
        this.userData.jamosXRPlaylistAnimationControllerAuthority = 'subordinate-choreography-only';
        this.rebindSettledSlots('initial-adoption');
        this.prepareGeneratedTitlesForCatalog('initial-adoption');
        this.ensureTrackVisible(this.activeTrackIndex, 'initial-active-track');
    }
    establishRowsComponentTransformCohort(nodes, reason) {
        const rowsRoot = this.playlistRowsComponentRoot;
        const scrollContentRoot = nodes?.playlistScrollContentRoot;
        if (!rowsRoot || !scrollContentRoot || rowsRoot === scrollContentRoot)
            return;
        // Never create a cycle if a future authored asset changes hierarchy.
        if (isObjectInSubtree(rowsRoot, scrollContentRoot)) {
            rowsRoot.userData.jamosXRPlaylistTransformCohortError = 'scroll-content-is-ancestor-of-rows-root';
            return;
        }
        if (!isObjectInSubtree(scrollContentRoot, rowsRoot)) {
            rowsRoot.updateWorldMatrix(true, true);
            scrollContentRoot.updateWorldMatrix(true, true);
            rowsRoot.attach(scrollContentRoot);
            rowsRoot.updateWorldMatrix(true, true);
        }
        const cohortAuthority = 'XRSpatialPlaylistUIRuntime:MP3PlaylistRowsComponentized_ROOT-subtree';
        rowsRoot.userData.jamosXRPlaylistTransformCohortAuthority = cohortAuthority;
        rowsRoot.userData.jamosXRPlaylistTransformCohortReason = reason;
        rowsRoot.userData.jamosXRPlaylistScrollContentReparented = scrollContentRoot.parent === rowsRoot;
        scrollContentRoot.userData.jamosXRPlaylistTransformMimicAuthority = cohortAuthority;
        scrollContentRoot.userData.jamosXRPlaylistTransformCohortParent = rowsRoot.name;
        const members = [
            ...(Array.isArray(nodes?.playlistSlots) ? nodes.playlistSlots : []),
            ...(Array.isArray(nodes?.playlistRows) ? nodes.playlistRows : []),
            ...(Array.isArray(nodes?.playlistDividers) ? nodes.playlistDividers : []),
            ...(Array.isArray(nodes?.playlistTitleMounts) ? nodes.playlistTitleMounts : []),
            ...(Array.isArray(nodes?.playlistActiveStateAnchors) ? nodes.playlistActiveStateAnchors : []),
        ];
        for (const member of members) {
            member.userData.jamosXRPlaylistTransformMimicAuthority = cohortAuthority;
            member.userData.jamosXRPlaylistMovesWithRowsComponentRoot = isObjectInSubtree(member, rowsRoot);
        }
    }
    cacheExpandedRowsDestination(nodes, reason) {
        const rowsRoot = this.playlistRowsComponentRoot;
        const handle = nodes?.playlistHandle;
        const rowsParent = rowsRoot?.parent ?? null;
        if (!rowsRoot || !handle || !rowsParent)
            return;
        const visualRoot = this.playlistAnimationRoot
            ?? nodes.playlistMagnificationOrigin
            ?? nodes.playlistViewportRoot
            ?? nodes.playlistRevealRoot
            ?? rowsRoot;
        const revealRoot = nodes.playlistViewportRoot ?? nodes.playlistRevealRoot ?? rowsRoot;
        const savedRowsPosition = rowsRoot.position.clone();
        const savedScales = new Map();
        for (const object of [visualRoot, revealRoot]) {
            if (object && !savedScales.has(object))
                savedScales.set(object, object.scale.clone());
        }
        try {
            // Resolve the complete destination from authored production bounds, never
            // from the current partially animated pose.
            rowsRoot.position.copy(this.rowsCollapsedLocalPosition);
            if (visualRoot === revealRoot) {
                visualRoot.scale.set(this.visualBaselineScale.x * EXPANDED_SCALE_MULTIPLIER, this.visualBaselineScale.y * EXPANDED_SCALE_MULTIPLIER, this.visualBaselineScale.z * EXPANDED_SCALE_MULTIPLIER);
            }
            else {
                visualRoot.scale.copy(this.visualBaselineScale).multiplyScalar(EXPANDED_SCALE_MULTIPLIER);
                revealRoot.scale.copy(this.revealBaselineScale);
            }
            rowsParent.updateWorldMatrix(true, true);
            handle.updateWorldMatrix(true, true);
            // Slot roots can be masked/hidden while the destination is cached. Use
            // the complete authored subtree so the final top edge represents the
            // backing, rows, dividers, and 3D-title lanes that now move together.
            const rowsBox = collectAuthoredPlaylistWorldBox(rowsRoot);
            const handleBox = collectVisibleVisualWorldBox(handle);
            if (rowsBox.isEmpty() || handleBox.isEmpty())
                return;
            const references = this.options.getDepthLayerReferences?.() ?? {};
            const sectionalTextWorldBox = collectDepthReferenceWorldBox(references.sectionalTextRoot);
            const badgeWorldBox = collectDepthReferenceWorldBox(references.badgeRoot);
            const currentWorldOrigin = rowsParent.localToWorld(this.rowsCollapsedLocalPosition.clone());
            let worldDeltaY = 0;
            this.rowsExpandedVerticalReferenceNames = [];
            this.rowsExpandedVerticalCenterOffset = Number.NaN;
            if (!sectionalTextWorldBox.isEmpty()) {
                // PASS69.226: share the actual sectional typing text's vertical band.
                // This raises the complete rows composition away from the immersive
                // card rail while keeping it directly in front of the typed identity.
                const desiredRowsCenterWorldY = sectionalTextWorldBox.getCenter(new THREE.Vector3()).y
                    + ROWS_SECTION_IDENTITY_CENTER_Y_OFFSET_METERS;
                worldDeltaY = desiredRowsCenterWorldY - rowsBox.getCenter(new THREE.Vector3()).y;
                this.rowsExpandedVerticalAuthority = 'sectional-typing-authored-bounds-center';
                this.rowsExpandedVerticalReferenceNames.push(references.sectionalTextRoot?.name || references.sectionalTextRoot?.uuid || 'sectional-text-root');
                this.rowsExpandedVerticalCenterOffset = ROWS_SECTION_IDENTITY_CENTER_Y_OFFSET_METERS;
            }
            else {
                // Bounded fallback only when the authored text presenter has not loaded.
                const desiredRowsTopWorldY = handleBox.min.y - ROWS_HANDLE_FINAL_GAP_METERS;
                worldDeltaY = desiredRowsTopWorldY - rowsBox.max.y;
                this.rowsExpandedVerticalAuthority = 'fixed-handle-top-gap-fallback';
            }
            const desiredWorldOrigin = currentWorldOrigin.clone().add(new THREE.Vector3(0, worldDeltaY, 0));
            const desiredLocalOrigin = rowsParent.worldToLocal(desiredWorldOrigin);
            // Z follows the sectional typing text whenever it is available. The badge
            // is now a fallback rather than a union partner, preventing a neighboring
            // identity object from pulling the playlist beside the typed text.
            this.rowsExpandedDepthCached = false;
            this.rowsExpandedDepthGap = Number.NaN;
            this.rowsExpandedDepthDirection = 0;
            this.rowsExpandedDepthReferenceNames = [];
            const referenceWorldBox = !sectionalTextWorldBox.isEmpty()
                ? sectionalTextWorldBox
                : badgeWorldBox;
            const referenceRoot = !sectionalTextWorldBox.isEmpty()
                ? references.sectionalTextRoot
                : references.badgeRoot;
            if (!referenceWorldBox.isEmpty()) {
                this.rowsExpandedDepthReferenceNames.push(referenceRoot?.name || referenceRoot?.uuid || 'section-identity-root');
                const referenceLocalBox = worldBoxToOwnerLocalBox(rowsParent, referenceWorldBox);
                const rowsLocalBox = worldBoxToOwnerLocalBox(rowsParent, rowsBox);
                const referenceCenterZ = referenceLocalBox.getCenter(new THREE.Vector3()).z;
                // PASS69.231: choose the side facing the live XR viewer, not the side
                // inferred from the authored collapsed pose. The collapsed playlist and
                // sectional text can share nearly the same authored Z, which previously
                // selected the negative/back side and placed the expanded rows behind the
                // typing text. This finite event-time camera sample makes "in front"
                // unambiguous without adding a new anchor or any frame polling.
                const viewerWorldPosition = this.options.getViewerWorldPosition?.() ?? null;
                const viewerLocalPosition = viewerWorldPosition
                    ? rowsParent.worldToLocal(viewerWorldPosition.clone())
                    : null;
                const direction = viewerLocalPosition
                    ? (viewerLocalPosition.z >= referenceCenterZ ? 1 : -1)
                    : 1;
                const parentLocalZWorldScale = new THREE.Vector3(0, 0, 1)
                    .applyMatrix3(new THREE.Matrix3().setFromMatrix4(rowsParent.matrixWorld))
                    .length();
                const requestedWorldDepthGap = ROWS_SECTION_IDENTITY_FRONT_GAP_METERS
                    + ROWS_SECTION_IDENTITY_VIEWER_NUDGE_METERS;
                const localDepthGap = requestedWorldDepthGap / Math.max(0.000001, parentLocalZWorldScale);
                const desiredBackFaceZ = direction > 0
                    ? referenceLocalBox.max.z + localDepthGap
                    : referenceLocalBox.min.z - localDepthGap;
                const currentRowsBackFaceZ = direction > 0 ? rowsLocalBox.min.z : rowsLocalBox.max.z;
                desiredLocalOrigin.z = this.rowsCollapsedLocalPosition.z + (desiredBackFaceZ - currentRowsBackFaceZ);
                this.rowsExpandedDepthCached = true;
                this.rowsExpandedDepthGap = requestedWorldDepthGap;
                this.rowsExpandedDepthDirection = direction;
            }
            else {
                // Preserve authored depth until the sectional text or badge reference is
                // available. Opening refreshes this finite cache without polling.
                desiredLocalOrigin.z = this.rowsCollapsedLocalPosition.z;
            }
            // X stays authored. Y and Z are the only destination channels. The
            // developer inspector offset belongs only to the completed rows-component
            // destination; it never moves the MP3 parent or playlist handle.
            desiredLocalOrigin.x = this.rowsCollapsedLocalPosition.x;
            desiredLocalOrigin.y += this.rowsExpandedDeveloperYOffsetMeters;
            this.rowsExpandedLocalPosition.copy(desiredLocalOrigin);
            this.rowsExpandedDestinationCached = true;
            this.rowsExpandedWorldGap = this.rowsExpandedVerticalAuthority === 'fixed-handle-top-gap-fallback'
                ? ROWS_HANDLE_FINAL_GAP_METERS
                : Number.NaN;
            rowsRoot.userData.jamosXRPlaylistCollapsedLocalPosition = this.rowsCollapsedLocalPosition.toArray();
            rowsRoot.userData.jamosXRPlaylistExpandedLocalPosition = this.rowsExpandedLocalPosition.toArray();
            rowsRoot.userData.jamosXRPlaylistExpandedDestinationAuthority = 'XRSpatialPlaylistUIRuntime:sectional-typing-yz-bounds';
            rowsRoot.userData.jamosXRPlaylistExpandedDestinationReason = reason;
            rowsRoot.userData.jamosXRPlaylistVerticalAuthority = this.rowsExpandedVerticalAuthority;
            rowsRoot.userData.jamosXRPlaylistVerticalReferenceNames = [...this.rowsExpandedVerticalReferenceNames];
            rowsRoot.userData.jamosXRPlaylistSectionIdentityCenterYOffsetMeters = this.rowsExpandedVerticalCenterOffset;
            rowsRoot.userData.jamosXRPlaylistDeveloperYOffsetMeters = this.rowsExpandedDeveloperYOffsetMeters;
            rowsRoot.userData.jamosXRPlaylistDeveloperYOffsetStepMeters = PLAYLIST_ROWS_DEV_Y_STEP_METERS;
            rowsRoot.userData.jamosXRPlaylistHandleGapMeters = this.rowsExpandedWorldGap;
            rowsRoot.userData.jamosXRPlaylistDepthLayerGapMeters = this.rowsExpandedDepthGap;
            rowsRoot.userData.jamosXRPlaylistDepthLayerDirection = this.rowsExpandedDepthDirection;
            rowsRoot.userData.jamosXRPlaylistDepthReferenceNames = [...this.rowsExpandedDepthReferenceNames];
            this.refreshProjectsMaxRowsDestination(`${reason}:regular-destination-updated`);
            rowsRoot.userData.jamosXRPlaylistDepthLayerAuthority = this.rowsExpandedDepthCached
                ? (!sectionalTextWorldBox.isEmpty()
                    ? 'sectional-typing-authored-bounds-viewer-facing-plus-viewer-nudge'
                    : 'badge-authored-bounds-viewer-facing-fallback-plus-viewer-nudge')
                : 'authored-z-fallback-until-next-open';
        }
        finally {
            rowsRoot.position.copy(savedRowsPosition);
            for (const [object, scale] of savedScales)
                object.scale.copy(scale);
            rowsParent.updateWorldMatrix(true, true);
        }
    }
    removeLegacyAccordionVisuals(nodes, reason) {
        // PASS69.211: the failed accordion/mini-playlist path is physically removed.
        // The authored handle remains fixed under the MP3 player and is the sole
        // expand/collapse trigger. The scalable playlist body never reparents it.
        const mini = nodes?.miniPlaylist;
        if (mini?.parent) {
            this.removedMiniPlaylist = mini;
            mini.userData.jamosXRRemovedBy = 'PASS69.211-XRSpatialPlaylistUIRuntime';
            mini.userData.jamosXRRemovedReason = reason;
            mini.removeFromParent();
            nodes.miniPlaylist = null;
        }
        const handle = nodes?.playlistHandle;
        if (handle) {
            handle.visible = this.visibleWanted;
            handle.userData.jamosXRPlacementAuthority = 'fixed-authored-playlist-toggle-under-mp3';
            handle.userData.jamosXRAccordionAnimationRemoved = true;
        }
        this.userData.jamosXRPlaylistAccordionAnimationRemoved = true;
        this.userData.jamosXRPlaylistMiniVisualRemoved = !!this.removedMiniPlaylist;
    }
    configureRuntimeOpacityTree(root, stencilMode) {
        const opacityMaterials = [];
        const seen = new Set();
        root?.traverse((obj) => {
            const mesh = obj;
            if (!mesh.isMesh || mesh.userData?.jamosHitProxy || mesh === this.stencilMask || !mesh.material)
                return;
            const sourceMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            const clonedMaterials = sourceMaterials.map((material) => {
                let runtimeMaterial = material;
                if (!material.userData?.jamosXRPlaylistRuntimeOpacityMaterial) {
                    runtimeMaterial = material.clone();
                    runtimeMaterial.transparent = true;
                    runtimeMaterial.userData.jamosXRPlaylistRuntimeOpacityMaterial = true;
                    runtimeMaterial.userData.jamosXRPlaylistRuntimeBaseOpacity = Number(material.opacity ?? 1);
                    if (stencilMode === 'viewport') {
                        runtimeMaterial.stencilWrite = true;
                        runtimeMaterial.stencilRef = STENCIL_REF;
                        runtimeMaterial.stencilFunc = THREE.EqualStencilFunc;
                        runtimeMaterial.stencilFail = THREE.KeepStencilOp;
                        runtimeMaterial.stencilZFail = THREE.KeepStencilOp;
                        runtimeMaterial.stencilZPass = THREE.KeepStencilOp;
                    }
                    runtimeMaterial.needsUpdate = true;
                    this.runtimeMaterials.add(runtimeMaterial);
                }
                if (!seen.has(runtimeMaterial)) {
                    seen.add(runtimeMaterial);
                    opacityMaterials.push({
                        material: runtimeMaterial,
                        baseOpacity: Number(runtimeMaterial.userData.jamosXRPlaylistRuntimeBaseOpacity ?? runtimeMaterial.opacity ?? 1),
                    });
                }
                return runtimeMaterial;
            });
            mesh.material = Array.isArray(mesh.material) ? clonedMaterials : clonedMaterials[0];
        });
        return opacityMaterials;
    }
    applyStencilToObjectTree(root) {
        return this.configureRuntimeOpacityTree(root, 'viewport');
    }
    applyNonStencilOpacityOwnership(root) {
        return this.configureRuntimeOpacityTree(root, 'none');
    }
    collectConfiguredRuntimeOpacityMaterials(root) {
        const entries = [];
        const seen = new Set();
        root?.traverse((obj) => {
            const mesh = obj;
            if (!mesh.isMesh || !mesh.material)
                return;
            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const material of materials) {
                if (!material.userData?.jamosXRPlaylistRuntimeOpacityMaterial || seen.has(material))
                    continue;
                seen.add(material);
                entries.push({
                    material,
                    baseOpacity: Number(material.userData.jamosXRPlaylistRuntimeBaseOpacity ?? material.opacity ?? 1),
                });
            }
        });
        return entries;
    }
    setRuntimeMaterialOpacity(entries, opacity) {
        const multiplier = THREE.MathUtils.clamp(Number(opacity) || 0, 0, 1);
        for (let index = 0; index < entries.length; index += 1) {
            const entry = entries[index];
            const nextOpacity = THREE.MathUtils.clamp(entry.baseOpacity * multiplier, 0, 1);
            if (entry.material.opacity !== nextOpacity)
                entry.material.opacity = nextOpacity;
        }
    }
    computeRowsSupportLocalBox(nodes) {
        const authority = this.playlistRowsComponentRoot
            ?? nodes?.playlistRowsComponentRoot
            ?? nodes?.playlistRowsRoot
            ?? null;
        const result = new THREE.Box3();
        if (!authority)
            return result;
        authority.updateWorldMatrix(true, true);
        const scrollContentRoot = nodes?.playlistScrollContentRoot;
        for (const child of authority.children) {
            if (child === scrollContentRoot || child === this.viewportHit || child === this.stencilMask)
                continue;
            child.traverse((object) => {
                const mesh = object;
                if (!mesh.isMesh
                    || mesh.userData?.jamosHitProxy
                    || mesh.userData?.jamosXRPrimitiveProxy
                    || mesh.userData?.jamosXRInvisibleSurface
                    || !mesh.geometry)
                    return;
                const geometry = mesh.geometry;
                if (!geometry.boundingBox)
                    geometry.computeBoundingBox();
                if (!geometry.boundingBox)
                    return;
                const worldBox = geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
                result.union(worldBoxToOwnerLocalBox(authority, worldBox));
            });
        }
        // Fallback for alternate authored panels without a direct backing/body mesh.
        if (result.isEmpty()) {
            for (const slot of this.slots.slice(0, VISIBLE_SLOT_COUNT)) {
                slot.row.updateWorldMatrix(true, true);
                const worldBox = new THREE.Box3().setFromObject(slot.row);
                if (!worldBox.isEmpty())
                    result.union(worldBoxToOwnerLocalBox(authority, worldBox));
            }
        }
        return result;
    }
    configureStencilViewport(nodes) {
        // The clip plane belongs to the moving playlist composition. When the
        // MP3PlaylistRowsComponentized_ROOT changes Y/Z during opening or closing,
        // the stencil must inherit that transform with the rows and dividers.
        const viewport = this.playlistRowsComponentRoot
            ?? nodes.playlistRowsComponentRoot
            ?? nodes.playlistRowsRoot
            ?? nodes.playlistViewportRoot
            ?? nodes.playlistRevealRoot;
        if (!viewport || this.stencilMask)
            return;
        const viewportLocalBox = this.computeRowsSupportLocalBox(nodes);
        const size = viewportLocalBox.getSize(new THREE.Vector3());
        const center = viewportLocalBox.getCenter(new THREE.Vector3());
        const material = new THREE.MeshBasicMaterial({
            color: 0xffffff, side: THREE.DoubleSide, depthTest: false, depthWrite: false,
            colorWrite: false, transparent: false, toneMapped: false,
        });
        material.stencilWrite = true;
        material.stencilRef = STENCIL_REF;
        material.stencilFunc = THREE.AlwaysStencilFunc;
        material.stencilFail = THREE.ReplaceStencilOp;
        material.stencilZFail = THREE.ReplaceStencilOp;
        material.stencilZPass = THREE.ReplaceStencilOp;
        const mask = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.001, size.x), Math.max(0.001, size.y)), material);
        mask.name = 'PlaylistViewportStencilMask';
        mask.position.set(center.x, center.y, center.z + Math.max(0.05, size.z + 0.02));
        mask.frustumCulled = false;
        mask.renderOrder = 900;
        mask.userData.ignoreXRRaycast = true;
        viewport.add(mask);
        this.stencilMask = mask;
        for (const slot of this.slots)
            slot.opacityMaterials = this.applyStencilToObjectTree(slot.slotRoot);
        for (const title of this.titles)
            title.opacityMaterials = this.applyStencilToObjectTree(title.root);
    }
    collectAuthoredRaycastMeshes(root) {
        const meshes = [];
        root.traverse((object) => {
            const mesh = object;
            if (!mesh.isMesh || mesh.userData?.jamosHitProxy || mesh.userData?.jamosXRPrimitiveProxy)
                return;
            meshes.push(mesh);
        });
        return meshes;
    }
    attachToggleTargets(nodes) {
        if (this.toggleProxy)
            return;
        // Defensive eradication of the previous duplicate authored targets. There
        // is exactly one playlist toggle lane and it never shares the MP3 scope.
        for (const legacyId of ['xr-playlist-authored-handle-toggle', 'xr-playlist-authored-mini-toggle']) {
            const legacy = defaultXRInteractionTargetRegistry.getTargetById(legacyId);
            if (legacy?.object)
                detachXRInteractionTarget(legacy.object);
        }
        const handle = nodes?.playlistHandle;
        if (!handle || !handle.parent)
            return;
        const meshes = this.collectAuthoredRaycastMeshes(handle);
        if (!meshes.length)
            return;
        // The toggle proxy is cached inside the authored handle itself. This makes
        // the proxy inherit every later placement correction and guarantees its
        // X/Y alignment cannot drift below MP3PlaylistHandleLineChevron_ROOT.
        handle.updateWorldMatrix(true, true);
        const worldBox = new THREE.Box3().setFromObject(handle);
        if (worldBox.isEmpty())
            return;
        const localBox = worldBoxToOwnerLocalBox(handle, worldBox);
        const size = localBox.getSize(new THREE.Vector3());
        const center = localBox.getCenter(new THREE.Vector3());
        const hit = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.04, size.x), Math.max(0.04, size.y), Math.max(0.035, size.z * 1.1)), getSharedXRInvisibleInteractionMaterial());
        hit.name = 'xr-playlist-toggle-hit';
        hit.position.set(center.x, center.y, center.z + 0.004);
        hit.visible = true;
        hit.frustumCulled = false;
        hit.renderOrder = 20000;
        Object.assign(hit.userData, {
            jamosHitProxy: true,
            jamosXRHitProxy: true,
            nonVisualInteractionProxy: true,
            jamosXRInputActive: false,
            ignoreXRRaycast: true,
            jamosXRPrimitiveProxy: true,
            jamosXRPrimitiveProxyGroup: TOGGLE_PROXY_GROUP,
            jamosXRPrimitiveProxyRegisteredBeforeAttach: true,
            jamosXRSharedInvisibleInteractionMaterial: true,
            jamosXRVisualOwner: 'XRSpatialPlaylistUIRuntime',
            jamosXRTransformMimicAuthority: 'MP3PlaylistHandleLineChevron_ROOT-child-inheritance',
            jamosXRSpatialEntityId: 'xr-spatial-playlist-ui',
            interactionScopeId: 'xr-spatial-playlist-toggle',
            captureTriggerOnHover: true,
            playlistProxyRole: 'fixed-expand-collapse-toggle',
        });
        handle.add(hit);
        const raycastObjects = Object.freeze([hit]);
        attachXRInteractionTarget(hit, {
            id: 'xr-playlist-authored-handle-toggle',
            kind: 'xr-playlist-expand-collapse-toggle',
            object: hit,
            root: handle,
            layer: 'XR_UI_TARGETS',
            priority: 760,
            groupId: TOGGLE_PROXY_GROUP,
            blocksRaycastBehind: true,
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
            hoverTarget: {
                id: 'xr-playlist-authored-handle-toggle',
                type: 'xr-playlist-expand-collapse-toggle',
                source: handle.name || 'authored-playlist-handle',
            },
            activate: (context) => this.handleToggleActivated(context),
            onHoverChange: (hovered, context) => this.handleToggleHoverChanged(hovered, context),
            onPressChange: (pressed) => this.handleTogglePressChanged(pressed),
            getRaycastObjects: () => hit.visible
                && hit.userData.jamosXRInputActive !== false
                && hit.userData.ignoreXRRaycast !== true
                ? raycastObjects
                : EMPTY_RAYCAST_OBJECTS,
            userData: {
                owner: 'XRSpatialPlaylistUIRuntime',
                visualOwner: 'xr-top-layout-preassembled',
                placementAuthority: 'exact-authored-handle-local-bounds-child-follows-placement',
                spatialEntityId: 'xr-spatial-playlist-ui',
                interactionScopeId: 'xr-spatial-playlist-toggle',
                primitiveProxy: true,
                captureTriggerOnHover: true,
            },
        });
        this.toggleProxy = hit;
        this.toggleVisualRoot = handle;
        this.toggleHighlightMaterials = collectHighlightMaterials(handle);
        this.syncToggleTargetState('attach');
    }
    handleToggleActivated(context) {
        if (!this.runtimeInitialized || !this.visibleWanted || !this.sessionActive)
            return;
        const sourceId = sourceIdFromInteractionContext(context);
        const timestamp = nowMs();
        const previous = this.lastToggleActivationAtBySource.get(sourceId) ?? -Infinity;
        if (timestamp - previous < TOGGLE_DEBOUNCE_MS)
            return;
        this.lastToggleActivationAtBySource.set(sourceId, timestamp);
        this.toggleExpanded(`controller-trigger:${sourceId}`);
    }
    handleToggleHoverChanged(hovered, context) {
        const sourceId = sourceIdFromInteractionContext(context);
        if (hovered)
            this.toggleHoveredSourceIds.add(sourceId);
        else
            this.toggleHoveredSourceIds.delete(sourceId);
        this.applyToggleVisualState();
    }
    handleTogglePressChanged(pressed) {
        this.togglePressed = !!pressed;
        this.applyToggleVisualState();
    }
    applyToggleVisualState() {
        const state = this.togglePressed ? 'pressed' : this.toggleHoveredSourceIds.size > 0 ? 'hover' : 'normal';
        applyRowColorState(this.toggleHighlightMaterials, state);
        if (this.toggleVisualRoot) {
            this.toggleVisualRoot.userData.jamosXRPlaylistToggleHighlightState = state;
            this.toggleVisualRoot.userData.jamosXRPlaylistToggleHoveredSourceCount = this.toggleHoveredSourceIds.size;
        }
    }
    syncToggleTargetState(reason) {
        const hit = this.toggleProxy;
        const handle = this.toggleVisualRoot;
        if (!hit || !handle)
            return;
        // The fixed playlist toggle must remain available while the scalable body is
        // collapsed. Do not derive its input state from the body/ancestor visibility.
        const active = this.visibleWanted
            && this.runtimeInitialized
            && this.sessionActive
            && !!hit.parent
            && !!handle.parent;
        const changed = hit.userData.jamosXRInputActive !== active || hit.userData.ignoreXRRaycast === active;
        hit.visible = true;
        hit.userData.jamosXRInputActive = active;
        hit.userData.ignoreXRRaycast = !active;
        hit.userData.jamosXRPlaylistToggleState = this.playlistUIState;
        handle.visible = this.visibleWanted;
        if (!active) {
            this.toggleHoveredSourceIds.clear();
            this.togglePressed = false;
            this.applyToggleVisualState();
        }
        if (changed)
            notifyXRInteractionTargetStateChanged(hit, `playlist-toggle:${active}:${reason}`);
    }
    attachProxyTargets(nodes) {
        if (!this.runtimeInitialized)
            return;
        const rowsComponentRoot = nodes.playlistRowsComponentRoot ?? nodes.playlistRowsRoot ?? null;
        if (rowsComponentRoot && !this.viewportHit) {
            // Cache one support proxy directly under MP3PlaylistRowsComponentized_ROOT.
            // It is created with the row system, never respawned, and inherits the
            // exact expansion/collapse transform choreography of the authored root.
            rowsComponentRoot.updateWorldMatrix(true, true);
            // The viewport proxy must represent the authored support/mask bounds only.
            // Using the whole rows-component world box would include rows that are
            // currently above/below the mask and would keep hover/joystick routing
            // alive in visually clipped space.
            const bodyLocalBox = this.viewportMaskAuthority === rowsComponentRoot && this.viewportMaskLocalBox
                ? this.viewportMaskLocalBox.clone()
                : this.computeRowsSupportLocalBox(nodes);
            const fixedBackplateGlowRoot = nodes.playlistFixedPanelRoot ?? null;
            if (!bodyLocalBox.isEmpty()) {
                const bodySize = bodyLocalBox.getSize(new THREE.Vector3());
                const hit = createPlaylistScrollBoxProxy('xr-playlist-scroll-viewport-hit', rowsComponentRoot, bodyLocalBox, () => undefined, {
                    widthRatio: 1,
                    heightRatio: 1,
                    depth: Math.max(0.025, bodySize.z * 1.08),
                    frontOffset: 0.004,
                    centerAtBounds: true,
                    kind: 'xr-playlist-row-scroll-viewport',
                    priority: 520,
                    blocksRaycastBehind: false,
                    acceptTrigger: false,
                    onHoverChange: (hovered, context) => this.handleHoverChange(null, 'viewport', hovered, context),
                    handRayScroll: {
                        axis: 'y',
                        root: rowsComponentRoot,
                        stepMeters: Math.max(0.025, this.rowPitch * 0.55),
                        step: (direction, context) => {
                            const outcome = this.requestScroll(direction, `hand-ray:${context?.sourceId ?? 'hand'}:${direction}`);
                            return outcome === 'accepted' || outcome === 'queued';
                        },
                    },
                    // Explicitly bind support/backplate hover to the authored fixed panel.
                    // Leaving this implicit makes the proxy root (the whole rows component)
                    // a glow actor, which incorrectly enrolls the masked top row.
                    hoverVisual: fixedBackplateGlowRoot
                        ? {
                            root: fixedBackplateGlowRoot,
                            profile: 'selection-glb',
                            colorMode: 'native',
                            ownershipKey: 'xr-playlist-fixed-backplate',
                            bodyStrength: 0.88,
                            textStrength: 0,
                            rimStrength: 0.32,
                            maxRimMeshes: 8,
                            bodyShellMultiplier: 0.42,
                            textShellMultiplier: 0,
                            roundedPanel: null,
                            surfaceContoursOnly: true,
                            modeScope: 'global',
                        }
                        : {
                            root: this,
                            profile: 'selection-glb',
                            ownershipKey: 'xr-playlist-viewport-no-visual-fallback',
                            bodyStrength: 0,
                            textStrength: 0,
                            rimStrength: 0,
                            maxRimMeshes: 0,
                            bodyShellMultiplier: 0,
                            textShellMultiplier: 0,
                            roundedPanel: null,
                            surfaceContoursOnly: true,
                            modeScope: 'global',
                        },
                    userData: {
                        directionalDomainId: 'xr-playlist',
                        interactionScopeId: 'xr-playlist',
                        playlistProxyRole: 'rows-component-root-scroll-support',
                        authoredSourceRootName: rowsComponentRoot.name,
                        transformMimicAuthority: 'MP3PlaylistRowsComponentized_ROOT-child-inheritance',
                    },
                });
                hit.userData.jamosXRPlaylistViewportHit = true;
                hit.userData.jamosXRPlaylistRowsComponentProxy = true;
                hit.userData.jamosXRScrollProxyLifecycle = 'cached-with-scroll-system-mimics-expand-collapse';
                this.viewportHit = hit;
                this.proxyObjects.push(hit);
            }
        }
        for (const slot of this.slots) {
            if (slot.hitProxy)
                continue;
            slot.row.updateWorldMatrix(true, true);
            const rowLocalBox = worldBoxToOwnerLocalBox(slot.slotRoot, new THREE.Box3().setFromObject(slot.row));
            slot.rowFullLocalBox = rowLocalBox.clone();
            const hit = createPlaylistScrollBoxProxy(`xr-playlist-scroll-row-${slot.physicalSlotIndex}-hit`, slot.slotRoot, rowLocalBox, (context) => this.activateSlot(slot, context), {
                widthRatio: ROW_PROXY_WIDTH_RATIO,
                heightRatio: ROW_PROXY_HEIGHT_RATIO,
                depth: 0.03,
                frontOffset: ROW_PROXY_FRONT_OFFSET,
                kind: 'xr-playlist-row-scroll-row',
                priority: 560,
                blocksRaycastBehind: true,
                onHoverChange: (hovered, context) => this.handleHoverChange(slot, 'row', hovered, context),
                handRayScroll: {
                    axis: 'y',
                    root: rowsComponentRoot,
                    stepMeters: Math.max(0.025, this.rowPitch * 0.55),
                    step: (direction, context) => {
                        const outcome = this.requestScroll(direction, `hand-ray:${context?.sourceId ?? 'hand'}:${direction}`);
                        return outcome === 'accepted' || outcome === 'queued';
                    },
                },
                // The registered hit target deliberately owns no visible actor. The
                // runtime dispatches a separate authored-row actor only after the
                // mask/visual-slot guard accepts the hover. Trigger activation remains
                // attached to this same proxy and is not changed by the visual routing.
                hoverVisualFactory: (proxy) => ({
                    root: proxy,
                    profile: 'selection-glb',
                    ownershipKey: `xr-playlist-row-hit-no-visual-${slot.physicalSlotIndex}`,
                    bodyStrength: 0,
                    textStrength: 0,
                    rimStrength: 0,
                    maxRimMeshes: 0,
                    bodyShellMultiplier: 0,
                    textShellMultiplier: 0,
                    roundedPanel: null,
                    surfaceContoursOnly: true,
                    modeScope: 'global',
                }),
                onPressChange: (pressed) => {
                    slot.slotRoot.userData.jamosXRPlaylistPressedWeight = Number(pressed);
                    this.updateSlotVisualStates();
                },
                userData: {
                    captureTriggerOnHover: true,
                    directionalDomainId: 'xr-playlist',
                    interactionScopeId: 'xr-playlist-selection',
                    physicalSlotIndex: slot.physicalSlotIndex,
                    playlistProxyRole: 'row-scroll-row',
                },
            });
            hit.userData.jamosXRPlaylistRowIndex = slot.physicalSlotIndex;
            hit.userData.jamosXRPhysicalSlotIndex = slot.physicalSlotIndex;
            hit.userData.jamosXRScrollProxyLifecycle = 'created-before-expansion-active-after-expanded';
            const geometry = hit.geometry;
            if (!geometry.boundingBox)
                geometry.computeBoundingBox();
            const geometryBox = geometry.boundingBox?.clone() ?? new THREE.Box3();
            const localTransform = new THREE.Matrix4().compose(hit.position, hit.quaternion, hit.scale);
            slot.hitProxyFullLocalBox = geometryBox.applyMatrix4(localTransform);
            slot.hitProxyGeometrySize = hit.geometry.boundingBox.getSize(new THREE.Vector3());
            slot.hitProxyFullSize = slot.hitProxyFullLocalBox.getSize(new THREE.Vector3());
            slot.hitProxyFullCenter = slot.hitProxyFullLocalBox.getCenter(new THREE.Vector3());
            hit.userData.jamosXRPlaylistFullProxyLocalBoxMin = slot.hitProxyFullLocalBox.min.toArray();
            hit.userData.jamosXRPlaylistFullProxyLocalBoxMax = slot.hitProxyFullLocalBox.max.toArray();
            hit.userData.jamosXRPlaylistRaycastMaskVisible = false;
            hit.userData.jamosXRPlaylistRaycastEligible = false;
            hit.userData.jamosXRPlaylistRaycastFullyInsideMask = false;
            hit.userData.jamosXRPlaylistRaycastBoundaryPolicy = 'outside';
            hit.userData.jamosXRPlaylistRaycastBottomBoundaryEligible = false;
            hit.userData.jamosXRPlaylistRaycastTopBoundaryBlocked = false;
            hit.userData.jamosXRPlaylistRaycastClipFraction = 0;
            slot.hitProxy = hit;
            this.proxyObjects.push(hit);
            this.syncSlotHitBinding(slot);
        }
        this.proxyReadinessDirty = true;
        this.setRowHitsActive(false);
    }
    handleHoverChange(slot, kind, hovered, context) {
        const sourceId = sourceIdFromInteractionContext(context);
        if (hovered && slot && !this.isSlotHoverEligible(slot, context)) {
            this.rejectSlotHover(slot, sourceId, 'masked-or-noninteractive-row-hover');
            this.updateSlotVisualStates();
            return;
        }
        const physicalSlotIndex = slot?.physicalSlotIndex ?? null;
        const current = this.hoverBySource.get(sourceId) ?? null;
        const sameTarget = current?.kind === kind && current?.physicalSlotIndex === physicalSlotIndex;
        if (hovered) {
            if (!sameTarget) {
                const priorSlot = current?.physicalSlotIndex == null ? null : this.slots[current.physicalSlotIndex] ?? null;
                if (priorSlot)
                    this.removeSlotHoverSource(priorSlot, sourceId, 'hover-transfer');
                else
                    this.viewportHoveredSourceIds.delete(sourceId);
                this.hoverBySource.set(sourceId, { kind, physicalSlotIndex });
            }
            if (kind === 'row' && slot) {
                const alreadyHeld = slot.hoveredSourceIds.has(sourceId);
                slot.hoveredSourceIds.add(sourceId);
                if (!alreadyHeld)
                    this.dispatchSlotGlowEnter(slot, sourceId, 'eligible-row-hover-enter');
                if (!alreadyHeld && slot.hoveredSourceIds.size === 1)
                    slot.mountedTitle?.generatedPresentation?.setHovered(true);
            }
            if (kind === 'viewport')
                this.viewportHoveredSourceIds.add(sourceId);
        }
        else if (sameTarget) {
            if (kind === 'row' && slot)
                this.removeSlotHoverSource(slot, sourceId, 'hover-leave');
            else
                this.viewportHoveredSourceIds.delete(sourceId);
            this.hoverBySource.delete(sourceId);
        }
        if (!hovered && this.directionalLeaseSourceId === sourceId && !this.hoverBySource.has(sourceId)) {
            this.releaseDirectionalInput('hover-ended');
        }
        this.updateSlotVisualStates();
    }
    isSlotHoverEligible(slot, context) {
        return !!(slot.hitProxy?.userData?.jamosXRPlaylistRaycastMaskVisible === true
            && slot.hitProxy?.userData?.jamosXRPlaylistRaycastEligible === true
            && isInteractivePlaylistVisualSlot(slot.visualSlotIndex)
            && this.isWorldPointInsideSupportMask(context?.worldPoint ?? null));
    }
    rejectSlotHover(slot, sourceId, reason) {
        this.removeSlotHoverSource(slot, sourceId, reason);
        const current = this.hoverBySource.get(sourceId) ?? null;
        if (current?.kind === 'row' && current.physicalSlotIndex === slot.physicalSlotIndex) {
            this.hoverBySource.delete(sourceId);
        }
        this.queueSlotGlowLeave(slot, sourceId, `${reason}:post-semantic-enter-guard`);
        slot.slotRoot.userData.jamosXRPlaylistRejectedHoverReason = reason;
    }
    removeSlotHoverSource(slot, sourceId, reason) {
        const hadSource = slot.hoveredSourceIds.delete(sourceId);
        if (hadSource)
            this.dispatchSlotGlowLeave(slot, sourceId, reason);
        if (hadSource && slot.hoveredSourceIds.size === 0)
            slot.mountedTitle?.generatedPresentation?.setHovered(false);
    }
    dispatchSlotGlowEnter(slot, sourceId, reason) {
        const target = slot.hoverGlowTarget;
        if (!target)
            return;
        try {
            defaultXRHoverGlowStateMachine.dispatch({
                type: 'hover-enter',
                target,
                sourceKey: sourceId,
            });
        }
        catch { }
        slot.slotRoot.userData.jamosXRPlaylistGlowEnterReason = reason;
    }
    dispatchSlotGlowLeave(slot, sourceId, reason) {
        try {
            defaultXRHoverGlowStateMachine.dispatch({
                type: 'hover-leave',
                targetId: playlistSlotGlowTargetId(slot),
                sourceKey: sourceId,
            });
        }
        catch { }
        slot.slotRoot.userData.jamosXRPlaylistGlowLeaveReason = reason;
    }
    queueSlotGlowLeave(slot, sourceId, reason) {
        const run = () => this.dispatchSlotGlowLeave(slot, sourceId, reason);
        try {
            queueMicrotask(run);
        }
        catch {
            Promise.resolve().then(run).catch(() => undefined);
        }
    }
    clearHoverState(reason) {
        this.releaseDirectionalInput(`${reason}:hover-clear`);
        for (const slot of this.slots) {
            for (const sourceId of Array.from(slot.hoveredSourceIds)) {
                this.removeSlotHoverSource(slot, sourceId, `${reason}:glow-release`);
            }
        }
        this.hoverBySource.clear();
        this.viewportHoveredSourceIds.clear();
        this.userData.jamosXRPlaylistHoverClearReason = reason;
        this.updateSlotVisualStates();
    }
    clearRowHoverState(reason) {
        for (const [sourceId, record] of Array.from(this.hoverBySource.entries())) {
            if (record.kind !== 'row')
                continue;
            const slot = record.physicalSlotIndex == null ? null : this.slots[record.physicalSlotIndex] ?? null;
            if (slot)
                this.removeSlotHoverSource(slot, sourceId, reason);
            this.hoverBySource.delete(sourceId);
        }
        for (const slot of this.slots) {
            for (const sourceId of Array.from(slot.hoveredSourceIds))
                this.removeSlotHoverSource(slot, sourceId, reason);
        }
        this.userData.jamosXRPlaylistRowHoverClearReason = reason;
        this.updateSlotVisualStates();
    }
    activateSlot(slot, context) {
        const active = this.isProxyAlignedForInteraction()
            && !this.scrollActive
            && isInteractivePlaylistVisualSlot(slot.visualSlotIndex);
        const revisionMatches = Number(slot.hitProxy?.userData?.jamosXRPlaylistBindingRevision) === slot.bindingRevision;
        const validTrack = slot.boundTrackIndex >= 0 && slot.boundTrackIndex < this.tracks.length;
        const raycastMaskVisible = slot.hitProxy?.userData?.jamosXRPlaylistRaycastMaskVisible === true;
        const raycastEligible = slot.hitProxy?.userData?.jamosXRPlaylistRaycastEligible === true;
        const worldPointInsideMask = this.isWorldPointInsideSupportMask(context?.worldPoint ?? null);
        if (!active || !revisionMatches || !validTrack || !raycastMaskVisible || !raycastEligible || !worldPointInsideMask)
            return;
        const track = this.tracks[slot.boundTrackIndex];
        this.options.events.emit({
            type: 'track-selected',
            songId: track.songId,
            trackIndex: track.trackIndex,
            logicalRowIndex: slot.boundTrackIndex,
            physicalSlotIndex: slot.physicalSlotIndex,
            sourceId: sourceIdFromInteractionContext(context),
        });
    }
    updateGeneratedTitleMetrics() {
        const slot = this.slots[0] ?? null;
        if (!slot)
            return;
        try {
            const rowWorldBox = collectVisibleVisualWorldBox(slot.row);
            const rowLocalBox = worldBoxToOwnerLocalBox(slot.titleMount, rowWorldBox);
            const size = rowLocalBox.getSize(new THREE.Vector3());
            if (Number.isFinite(size.x) && size.x > 0.02)
                this.generatedTitleMaxWidth = size.x * 0.72;
            if (Number.isFinite(size.y) && size.y > 0.01)
                this.generatedTitleTargetHeight = size.y * 0.27;
        }
        catch { }
        this.userData.jamosXRPlaylistGeneratedTitleMetrics = {
            maxWidth: this.generatedTitleMaxWidth,
            targetHeight: this.generatedTitleTargetHeight,
        };
    }
    prepareGeneratedTitlesForCatalog(reason) {
        if (!this.runtimeInitialized || !this.tracks.length)
            return;
        for (const track of this.tracks) {
            const normalized = normalizePlaylistTitle(track.displayTitle);
            if (this.titleByNormalizedName.has(normalized))
                continue;
            void this.generatedTitleAuthority.request(track.songId, track.displayTitle, {
                maxWidth: this.generatedTitleMaxWidth,
                targetHeight: this.generatedTitleTargetHeight,
            });
        }
        this.userData.jamosXRPlaylistGeneratedTitlePrepareReason = reason;
    }
    handleGeneratedTitleCompleted(presentation) {
        if (this.disposed)
            return;
        const runtime = {
            root: presentation.root,
            authoredTrackIndex: -1,
            normalizedTitle: normalizePlaylistTitle(presentation.displayTitle),
            localPosition: new THREE.Vector3(),
            localQuaternion: new THREE.Quaternion(),
            localScale: new THREE.Vector3(1, 1, 1),
            opacityMaterials: presentation.opacityMaterials,
            songId: presentation.songId,
            fingerprint: presentation.fingerprint,
            generatedPresentation: presentation,
        };
        this.generatedTitleByFingerprint.set(presentation.fingerprint, runtime);
        this.titleByRoot.set(presentation.root, runtime);
        for (const slot of this.slots) {
            const track = this.tracks[slot.boundTrackIndex] ?? null;
            if (!track || track.songId !== presentation.songId)
                continue;
            if (createXRPlaylistTitleFingerprint(track.songId, track.displayTitle) !== presentation.fingerprint)
                continue;
            this.mountTitle(slot, slot.boundTrackIndex);
            notifyXRHoverGlowContentChanged(slot.slotRoot, `playlist-generated-title-complete:${presentation.songId}`);
        }
    }
    resolveTitleForTrack(trackIndex) {
        const track = this.tracks[trackIndex] ?? null;
        if (!track)
            return null;
        const normalized = normalizePlaylistTitle(track.displayTitle);
        const authored = this.titleByNormalizedName.get(normalized) ?? null;
        if (authored)
            return authored;
        const fingerprint = createXRPlaylistTitleFingerprint(track.songId, track.displayTitle);
        return this.generatedTitleByFingerprint.get(fingerprint) ?? null;
    }
    moveTitleToLibrary(title) {
        title.generatedPresentation?.resetConveyor();
        const library = title.generatedPresentation
            ? this.generatedTitleAuthority.stagingRoot
            : (this.preassembledMediaNodes?.playlistTitleLibraryRoot ?? null);
        if (!library)
            return;
        library.add(title.root);
        title.root.position.copy(title.localPosition);
        title.root.quaternion.copy(title.localQuaternion);
        title.root.scale.copy(title.localScale);
        title.root.visible = false;
    }
    mountTitle(slot, trackIndex) {
        while (slot.titleMount.children.length) {
            const child = slot.titleMount.children[0];
            const title = this.titleByRoot.get(child) ?? null;
            if (title)
                this.moveTitleToLibrary(title);
            else
                slot.titleMount.remove(child);
            slot.mountedTitle = null;
        }
        const title = this.resolveTitleForTrack(trackIndex);
        if (!title)
            return;
        slot.titleMount.add(title.root);
        slot.mountedTitle = title;
        title.root.position.set(0, 0, 0);
        title.root.quaternion.identity();
        title.root.scale.copy(title.localScale);
        title.root.visible = true;
        title.generatedPresentation?.setHovered(slot.hoveredSourceIds.size > 0);
    }
    bindSlot(slot, trackIndex) {
        const normalizedTrackIndex = this.normalizeTrackIndex(trackIndex);
        const usable = this.isTrackIndexUsable(normalizedTrackIndex);
        const validTrackIndex = usable ? normalizedTrackIndex : -1;
        slot.boundTrackIndex = validTrackIndex;
        slot.bindingRevision = ++this.bindingRevision;
        slot.slotRoot.userData.jamosXRPlaylistBoundTrackIndex = validTrackIndex;
        slot.slotRoot.userData.jamosXRPlaylistBindingRevision = slot.bindingRevision;
        this.mountTitle(slot, validTrackIndex);
        // Idle glow actors cache their mesh/material cohort. Row recycling changes
        // the mounted authored title, so notify the existing event-driven glow
        // system to rebuild this row actor before its next finite hover transition.
        notifyXRHoverGlowContentChanged(slot.slotRoot, `playlist-row-title-bound:${slot.physicalSlotIndex}:${validTrackIndex}`);
        this.syncSlotHitBinding(slot);
    }
    syncSlotHitBinding(slot) {
        if (!slot.hitProxy)
            return;
        slot.hitProxy.userData.jamosXRPlaylistTrackIndex = slot.boundTrackIndex;
        slot.hitProxy.userData.jamosXRPlaylistBindingRevision = slot.bindingRevision;
        slot.hitProxy.userData.jamosXRPlaylistVisualSlotIndex = slot.visualSlotIndex;
        slot.hitProxy.userData.jamosXRPlaylistVisualRole = slot.visualSlotIndex === 0 ? 'masked-top-carry' : 'interactive-visible';
        slot.hitProxy.userData.jamosXRPlaylistInteractionRole = isInteractivePlaylistVisualSlot(slot.visualSlotIndex)
            ? 'interactive-row'
            : 'masked-top-pass-through';
    }
    rebindSettledSlots(reason, activateHits = true) {
        if (!this.slots.length || !this.preassembledMediaNodes?.playlistTitleLibraryRoot)
            return;
        for (const title of this.titles)
            this.moveTitleToLibrary(title);
        for (let visualSlotIndex = 0; visualSlotIndex < PHYSICAL_SLOT_COUNT; visualSlotIndex += 1) {
            const physicalSlotIndex = modulo(this.ringHead + visualSlotIndex, PHYSICAL_SLOT_COUNT);
            const slot = this.slots[physicalSlotIndex];
            slot.visualSlotIndex = visualSlotIndex;
            slot.slotRoot.position.copy(this.canonicalPositions[visualSlotIndex]);
            slot.slotRoot.quaternion.identity();
            slot.slotRoot.scale.set(1, 1, 1);
            slot.slotRoot.userData.jamosXRVisualSlotIndex = visualSlotIndex;
            slot.slotRoot.userData.jamosXRVisualRole = visualSlotIndex === 0 ? 'masked-top-carry' : 'interactive-visible';
            slot.slotRoot.userData.jamosXRPlaylistInteractionRole = isInteractivePlaylistVisualSlot(visualSlotIndex)
                ? 'interactive-row'
                : 'masked-top-pass-through';
            this.bindSlot(slot, playlistTrackIndexForSettledVisualSlot(this.committedFirst, visualSlotIndex));
        }
        this.preassembledMediaNodes.playlistScrollContentRoot?.position.set(0, 0, 0);
        this.syncSupportMaskVisibility(`${reason}:rebind`);
        this.setRowHitsActive(activateHits && this.playlistUIState === 'expanded' && !this.scrollActive);
    }
    updateSlotVisualStates() {
        for (const slot of this.slots) {
            const active = slot.boundTrackIndex === this.activeTrackIndex && slot.boundTrackIndex >= 0;
            const hovered = slot.hoveredSourceIds.size > 0;
            const pressed = (Number(slot.slotRoot.userData?.jamosXRPlaylistPressedWeight) || 0) > 0.5;
            const enabled = this.playlistUIState === 'expanded' && !this.scrollActive
                && isInteractivePlaylistVisualSlot(slot.visualSlotIndex)
                && slot.boundTrackIndex >= 0;
            const nextState = !enabled
                ? 'normal'
                : pressed ? 'pressed' : active ? 'active' : 'normal';
            if (slot.activeVisualState !== nextState) {
                slot.activeVisualState = nextState;
                this.applySlotActiveOverlayState(slot, nextState);
            }
            slot.slotRoot.userData.jamosXRPlaylistActiveWeight = Number(active);
            slot.slotRoot.userData.jamosXRPlaylistHoverWeight = Number(hovered);
            slot.slotRoot.userData.jamosXRPlaylistEnabledWeight = Number(enabled);
            slot.slotRoot.userData.jamosXRPlaylistActiveOverlayState = nextState;
            slot.slotRoot.userData.jamosXRPlaylistHoverVisualOwner = 'XRHoverGlowStateMachine';
            slot.slotRoot.userData.jamosXRPlaylistActiveVisualOwner = 'XRSpatialPlaylistUIRuntime:PlaylistActiveStateAnchor-overlay';
        }
    }
    createSlotActiveOverlay(slot) {
        const rowWorldBox = collectVisibleVisualWorldBox(slot.row);
        const localBox = worldBoxToOwnerLocalBox(slot.activeStateAnchor, rowWorldBox);
        const size = localBox.getSize(new THREE.Vector3());
        const center = localBox.getCenter(new THREE.Vector3());
        const material = new THREE.MeshBasicMaterial({
            color: 0x00f0ff,
            transparent: true,
            opacity: 0,
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
        });
        const overlay = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.02, size.x * 0.96), Math.max(0.012, size.y * 0.84)), material);
        overlay.name = `PlaylistActiveStateOverlay_${slot.physicalSlotIndex}`;
        overlay.position.set(center.x, center.y, localBox.max.z + 0.004);
        overlay.visible = false;
        overlay.frustumCulled = false;
        overlay.renderOrder = 12600;
        Object.assign(overlay.userData, {
            ignoreXRRaycast: true,
            jamosXRPlaylistActiveStateOverlay: true,
            jamosXRVisualAuthority: 'XRSpatialPlaylistUIRuntime:active-selected-only',
            jamosXRHoverGlowExclude: true,
        });
        slot.activeStateAnchor.add(overlay);
        this.runtimeMaterials.add(material);
        return overlay;
    }
    applySlotActiveOverlayState(slot, state) {
        const overlay = slot.activeOverlay;
        if (!overlay)
            return;
        const opacity = state === 'pressed' ? 0.42 : state === 'active' ? 0.24 : 0;
        overlay.material.opacity = opacity;
        overlay.visible = opacity > 0.001;
        overlay.scale.setScalar(state === 'pressed' ? 1.025 : 1);
        overlay.userData.jamosXRPlaylistActiveOverlayState = state;
        overlay.userData.jamosXRPlaylistActiveOverlayOpacity = opacity;
    }
    getFiniteMaximumFirstIndex() {
        return Math.max(0, this.tracks.length - VISIBLE_SLOT_COUNT);
    }
    normalizeTrackIndex(trackIndex) {
        if (this.rowScrollMode !== 'infinite' || this.tracks.length <= 0)
            return trackIndex;
        return modulo(Math.round(trackIndex), this.tracks.length);
    }
    normalizeFirstIndex(firstIndex) {
        const value = Math.round(Number(firstIndex) || 0);
        if (this.rowScrollMode === 'infinite')
            return this.tracks.length > 0 ? modulo(value, this.tracks.length) : 0;
        return THREE.MathUtils.clamp(value, 0, this.getFiniteMaximumFirstIndex());
    }
    isTrackIndexUsable(trackIndex) {
        if (this.rowScrollMode === 'infinite')
            return this.tracks.length > 0;
        return trackIndex >= 0 && trackIndex < this.tracks.length;
    }
    ensureTrackVisible(trackIndex, reason) {
        if (!this.slots.length || trackIndex < 0 || trackIndex >= this.tracks.length)
            return;
        const nearestFirst = THREE.MathUtils.clamp(this.committedFirst, trackIndex - VISIBLE_SLOT_COUNT + 1, trackIndex);
        const targetFirst = this.rowScrollMode === 'infinite'
            ? this.normalizeFirstIndex(trackIndex)
            : THREE.MathUtils.clamp(nearestFirst, 0, this.getFiniteMaximumFirstIndex());
        if (this.playlistUIState === 'expanded') {
            this.desiredFirst = targetFirst;
            this.startNextScroll(reason);
        }
        else {
            this.committedFirst = targetFirst;
            this.desiredFirst = targetFirst;
            this.ringHead = modulo(targetFirst, PHYSICAL_SLOT_COUNT);
            this.rebindSettledSlots(`${reason}:immediate`);
        }
    }
    requestScroll(step, reason) {
        const available = this.playlistUIState === 'expanded'
            && this.slots.length === PHYSICAL_SLOT_COUNT
            && (this.rowScrollMode === 'finite' || this.tracks.length > 0);
        if (!available)
            return 'unavailable';
        const nextDesired = this.rowScrollMode === 'infinite'
            ? this.normalizeFirstIndex(this.desiredFirst + step)
            : THREE.MathUtils.clamp(this.desiredFirst + step, 0, this.getFiniteMaximumFirstIndex());
        if (nextDesired === this.desiredFirst && this.rowScrollMode === 'finite')
            return 'boundary';
        const alreadyMoving = this.scrollActive;
        this.desiredFirst = nextDesired;
        if (this.rowScrollMode === 'infinite') {
            // Preserve the actual requested direction across the wrap boundary. An
            // absolute desired index cannot distinguish 0 -> last as one backward
            // step from a long forward traversal.
            if (this.infiniteScrollStepQueue.length < 12)
                this.infiniteScrollStepQueue.push(step);
        }
        this.startNextScroll(reason);
        return alreadyMoving ? 'queued' : 'accepted';
    }
    startNextScroll(reason) {
        if (this.scrollActive || this.playlistUIState !== 'expanded')
            return;
        const step = this.rowScrollMode === 'infinite'
            ? (this.infiniteScrollStepQueue.shift() ?? 0)
            : Math.sign(this.desiredFirst - this.committedFirst);
        if (step === 0)
            return;
        const plan = DIRECTION_PLANS[String(step)];
        const bufferPhysicalIndex = step < 0
            ? modulo(this.ringHead + VISIBLE_SLOT_COUNT, PHYSICAL_SLOT_COUNT)
            : this.ringHead;
        const bufferSlot = this.slots[bufferPhysicalIndex];
        bufferSlot.visualSlotIndex = plan.incomingVisualIndex;
        bufferSlot.slotRoot.position.copy(step < 0
            ? this.canonicalPositions[0]
            : this.canonicalPositions[VISIBLE_SLOT_COUNT]);
        if (step < 0)
            bufferSlot.slotRoot.position.y += this.rowPitch;
        this.bindSlot(bufferSlot, step < 0 ? this.committedFirst - 1 : this.committedFirst + VISIBLE_SLOT_COUNT);
        this.scrollStep = step;
        this.scrollActive = true;
        this.preassembledMediaNodes.playlistScrollContentRoot?.position.set(0, 0, 0);
        this.clearHoverState(`${reason}:scroll-start`);
        this.setRowHitsActive(false);
        this.runFiniteTransition(SCROLL_MS, (progress) => {
            const root = this.preassembledMediaNodes?.playlistScrollContentRoot ?? null;
            if (root)
                root.position.set(0, this.scrollStep * this.rowPitch * easeInOutCubic(progress), 0);
            this.syncSupportMaskVisibility(`scroll:${this.scrollStep}`);
        }, () => this.settleScroll('animation-complete'), `scroll:${reason}`);
    }
    settleScroll(reason) {
        const step = this.scrollStep;
        this.committedFirst = this.rowScrollMode === 'infinite'
            ? this.normalizeFirstIndex(this.committedFirst + step)
            : THREE.MathUtils.clamp(this.committedFirst + step, 0, this.getFiniteMaximumFirstIndex());
        this.ringHead = modulo(this.ringHead + step, PHYSICAL_SLOT_COUNT);
        this.scrollStep = 0;
        this.scrollActive = false;
        this.preassembledMediaNodes?.playlistScrollContentRoot?.position.set(0, 0, 0);
        this.rebindSettledSlots(reason, false);
        const hasQueuedScroll = this.rowScrollMode === 'infinite'
            ? this.infiniteScrollStepQueue.length > 0
            : this.committedFirst !== this.desiredFirst;
        if (this.playlistUIState === 'expanded' && hasQueuedScroll)
            this.startNextScroll(`${reason}:queued`);
        else if (this.playlistUIState === 'expanded')
            this.setRowHitsActive(true);
        else if (this.playlistUIState === 'normalizing-for-close')
            this.beginCloseTransition(`${reason}:normalized`);
        notifyXRInteractionTargetStateChanged(this.viewportHit, `playlist-scroll-settled:${reason}`);
    }
    toggleExpanded(reason = 'playlist-toggle') {
        const opening = this.playlistUIState === 'collapsed' || this.playlistUIState === 'closing';
        if (opening)
            this.open(reason);
        else
            this.close(reason);
    }
    open(reason) {
        this.cancelFiniteTransition(`${reason}:open-restart`);
        // Refresh once per explicit open event so late-loaded badge/text geometry
        // can define the production Z layer. This is event-driven and adds no
        // settled-frame work.
        if (this.preassembledMediaNodes) {
            this.cacheExpandedRowsDestination(this.preassembledMediaNodes, `${reason}:open-depth-refresh`);
        }
        this.playlistUIState = 'opening';
        this.publishPresentationState(`${reason}:opening`);
        this.animationTransitionDirection = 'opening';
        this.animationTransitionProgress = 0;
        this.setRowHitsActive(false);
        const startProgress = THREE.MathUtils.clamp(this.animationProgress, 0, 1);
        this.animationTransitionStartOpenness = startProgress;
        const duration = this.animationController.getDurationMs('opening', startProgress);
        this.runFiniteTransition(duration, (progress) => {
            this.animationTransitionProgress = progress;
            this.animationProgress = THREE.MathUtils.lerp(startProgress, 1, easeInOutCubic(progress));
            this.applyProgressIfChanged(this.animationProgress, `opening:${reason}`);
            this.applyVisibility(`opening:${reason}`);
        }, () => {
            this.animationProgress = 1;
            this.animationTransitionProgress = 1;
            this.animationTransitionStartOpenness = 1;
            this.animationTransitionDirection = 'settled';
            this.playlistUIState = 'expanded';
            this.publishPresentationState(`${reason}:expanded`);
            this.applyVisibility(`opened:${reason}`);
            this.setRowHitsActive(!this.scrollActive);
        }, `open:${reason}`);
    }
    close(reason) {
        this.clearHoverState(`${reason}:close-request`);
        this.setRowHitsActive(false);
        if (this.scrollActive) {
            this.playlistUIState = 'normalizing-for-close';
            this.infiniteScrollStepQueue.length = 0;
            this.desiredFirst = this.normalizeFirstIndex(this.committedFirst + this.scrollStep);
            return;
        }
        this.beginCloseTransition(reason);
    }
    beginCloseTransition(reason) {
        this.cancelFiniteTransition(`${reason}:close-restart`);
        const startProgress = THREE.MathUtils.clamp(this.animationProgress, 0, 1);
        this.playlistUIState = 'closing';
        this.publishPresentationState(`${reason}:closing`);
        this.animationTransitionDirection = 'closing';
        this.animationTransitionProgress = 0;
        this.animationTransitionStartOpenness = startProgress;
        this.runFiniteTransition(this.animationController.getDurationMs('closing', startProgress), (progress) => {
            this.animationTransitionProgress = progress;
            this.animationProgress = THREE.MathUtils.lerp(startProgress, 0, easeInOutCubic(progress));
            this.applyProgressIfChanged(this.animationProgress, `closing:${reason}`);
            this.applyVisibility(`closing:${reason}`);
        }, () => {
            this.animationProgress = 0;
            this.animationTransitionProgress = 1;
            this.animationTransitionStartOpenness = 0;
            this.animationTransitionDirection = 'settled';
            this.playlistUIState = 'collapsed';
            this.publishPresentationState(`${reason}:collapsed`);
            this.applyVisibility(`collapsed:${reason}`);
            this.setRowHitsActive(false);
        }, `close:${reason}`);
    }
    scheduleFiniteTransitionFrame(callback) {
        const session = this.xrSession ?? this.options.getXRSession?.() ?? null;
        if (session && typeof session.requestAnimationFrame === 'function') {
            this.transitionScheduler = 'xr-session';
            this.transitionSchedulerSession = session;
            return session.requestAnimationFrame((timestamp) => callback(timestamp));
        }
        if (typeof globalThis.requestAnimationFrame === 'function') {
            this.transitionScheduler = 'window';
            this.transitionSchedulerSession = null;
            return globalThis.requestAnimationFrame(callback);
        }
        this.transitionScheduler = 'timeout';
        this.transitionSchedulerSession = null;
        return setTimeout(() => callback(nowMs()), 16);
    }
    cancelScheduledTransitionFrame() {
        if (this.transitionFrame == null)
            return;
        if (this.transitionScheduler === 'xr-session' && this.transitionSchedulerSession) {
            try {
                this.transitionSchedulerSession.cancelAnimationFrame(this.transitionFrame);
            }
            catch { }
        }
        else if (this.transitionScheduler === 'window' && typeof globalThis.cancelAnimationFrame === 'function') {
            globalThis.cancelAnimationFrame(this.transitionFrame);
        }
        else if (this.transitionScheduler === 'timeout') {
            clearTimeout(this.transitionFrame);
        }
        this.transitionFrame = null;
        this.transitionScheduler = null;
        this.transitionSchedulerSession = null;
    }
    runFiniteTransition(durationMs, apply, complete, reason) {
        this.cancelFiniteTransition(`${reason}:replace`);
        const generation = this.transitionGeneration;
        const duration = Math.max(1, Number(durationMs) || 1);
        let firstFrameTimestamp = null;
        apply(0);
        const frame = (timestamp) => {
            if (this.disposed || generation !== this.transitionGeneration)
                return;
            if (firstFrameTimestamp == null)
                firstFrameTimestamp = Number.isFinite(timestamp) ? timestamp : nowMs();
            const currentTimestamp = Number.isFinite(timestamp) ? timestamp : nowMs();
            const elapsed = Math.max(0, currentTimestamp - firstFrameTimestamp);
            const progress = THREE.MathUtils.clamp(elapsed / duration, 0, 1);
            apply(progress);
            if (progress < 1) {
                this.transitionFrame = this.scheduleFiniteTransitionFrame(frame);
            }
            else {
                this.transitionFrame = null;
                this.transitionScheduler = null;
                this.transitionSchedulerSession = null;
                complete();
            }
        };
        this.userData.jamosXRPlaylistFiniteTransitionReason = reason;
        this.transitionFrame = this.scheduleFiniteTransitionFrame(frame);
    }
    cancelFiniteTransition(reason, incrementGeneration = true) {
        if (incrementGeneration)
            this.transitionGeneration += 1;
        this.cancelScheduledTransitionFrame();
        this.userData.jamosXRPlaylistFiniteTransitionCancelReason = reason;
    }
    applyProgressIfChanged(progress, reason) {
        const p = THREE.MathUtils.clamp(Number(progress) || 0, 0, 1);
        const bucket = Math.round(p * 1000);
        const projectsPoseBucket = Math.round(this.projectsStagePoseProgress * 1000);
        const gatewayPoseBucket = Math.round(this.gatewayStagePoseProgress * 1000);
        const key = `${Number(this.visibleWanted)}|${this.playlistUIState}|${bucket}|${projectsPoseBucket}|${gatewayPoseBucket}`;
        if (this.lastAppliedProgressBucket === bucket && this.lastAppliedVisibilityKey === key)
            return;
        this.lastAppliedProgressBucket = bucket;
        this.lastAppliedVisibilityKey = key;
        this.applyProgress(p);
        this.userData.jamosXRPreassembledPlaylistLastApplyReason = reason;
    }
    invalidateProgress(reason) {
        this.lastAppliedProgressBucket = -1;
        this.lastAppliedVisibilityKey = `${reason}:${Date.now()}`;
    }
    applyProgress(progress) {
        const nodes = this.preassembledMediaNodes;
        if (!nodes)
            return;
        const p = THREE.MathUtils.clamp(Number(progress) || 0, 0, 1);
        const sample = this.animationController.sample({
            openness: p,
            direction: this.animationTransitionDirection,
            transitionProgress: this.animationTransitionProgress,
            transitionStartOpenness: this.animationTransitionStartOpenness,
            reason: `apply:${this.playlistUIState}`,
        });
        const eased = sample.scaleProgress;
        const rowsOpacity = sample.opacityProgress;
        const positionProgress = sample.positionProgress;
        const rowRevealProgress = sample.rowRevealProgress;
        const visualRoot = this.playlistAnimationRoot
            ?? nodes.playlistMagnificationOrigin
            ?? nodes.playlistViewportRoot
            ?? nodes.playlistRevealRoot
            ?? nodes.playlistRowsComponentRoot
            ?? nodes.playlistRowsRoot;
        const revealRoot = nodes.playlistViewportRoot ?? nodes.playlistRevealRoot ?? nodes.playlistRowsComponentRoot ?? nodes.playlistRowsRoot;
        const rowsComponentRoot = this.playlistRowsComponentRoot ?? nodes.playlistRowsComponentRoot ?? nodes.playlistRowsRoot;
        const scaleMultiplier = THREE.MathUtils.lerp(COLLAPSED_SCALE_MULTIPLIER, EXPANDED_SCALE_MULTIPLIER, eased);
        const bodyVisible = this.visibleWanted && p > 0.001;
        if (nodes.playlist)
            nodes.playlist.visible = this.visibleWanted;
        if (nodes.playlistHandle)
            nodes.playlistHandle.visible = this.visibleWanted;
        if (nodes.playlistMagnificationOrigin)
            nodes.playlistMagnificationOrigin.visible = bodyVisible;
        if (nodes.playlistViewportRoot)
            nodes.playlistViewportRoot.visible = bodyVisible;
        if (nodes.playlistFixedPanelRoot)
            nodes.playlistFixedPanelRoot.visible = bodyVisible;
        if (rowsComponentRoot)
            rowsComponentRoot.visible = bodyVisible;
        if (nodes.playlistScrollContentRoot)
            nodes.playlistScrollContentRoot.visible = bodyVisible;
        // PASS69.213: preserve the proven uniform magnification while restoring the
        // authored accordion reveal. The reveal root grows vertically from the
        // handle-side collapsed strip to its full authored bounds. Because the
        // support proxy and row proxies live below MP3PlaylistRowsComponentized_ROOT,
        // they inherit this exact choreography without respawn or per-frame rebinding.
        const accordionX = THREE.MathUtils.lerp(ACCORDION_COLLAPSED_X, 1, sample.revealProgress);
        const accordionY = Math.max(0.001, THREE.MathUtils.lerp(ACCORDION_COLLAPSED_Y, 1, sample.revealProgress));
        const accordionZ = THREE.MathUtils.lerp(ACCORDION_COLLAPSED_Z, 1, sample.revealProgress);
        if (visualRoot) {
            visualRoot.visible = bodyVisible;
            if (visualRoot === revealRoot) {
                visualRoot.scale.set(this.visualBaselineScale.x * scaleMultiplier * accordionX, this.visualBaselineScale.y * scaleMultiplier * accordionY, this.visualBaselineScale.z * scaleMultiplier * accordionZ);
            }
            else {
                visualRoot.scale.copy(this.visualBaselineScale).multiplyScalar(scaleMultiplier);
            }
            visualRoot.userData.jamosXRPlaylistScaleProgress = p;
            visualRoot.userData.jamosXRPlaylistScaleMultiplier = scaleMultiplier;
            visualRoot.userData.jamosXRPlaylistScaleAuthority = 'XRSpatialPlaylistUIRuntime:xr-session-bounded-transition';
        }
        if (revealRoot && revealRoot !== visualRoot) {
            revealRoot.visible = bodyVisible;
            revealRoot.scale.set(this.revealBaselineScale.x * accordionX, this.revealBaselineScale.y * accordionY, this.revealBaselineScale.z * accordionZ);
        }
        if (revealRoot) {
            revealRoot.userData.jamosXRPlaylistAccordionProgress = rowsOpacity;
            const accordionScale = revealRoot.userData.jamosXRPlaylistAccordionScale
                ?? (revealRoot.userData.jamosXRPlaylistAccordionScale = [0, 0, 0]);
            accordionScale[0] = accordionX;
            accordionScale[1] = accordionY;
            accordionScale[2] = accordionZ;
            revealRoot.userData.jamosXRPlaylistAccordionAuthority = 'XRSpatialPlaylistUIRuntime:authored-reveal-root-bounded-transition';
        }
        if (rowsComponentRoot) {
            if (this.rowsExpandedDestinationCached) {
                const effectiveExpandedPosition = this.scratchWorldPoint.lerpVectors(this.rowsExpandedLocalPosition, this.projectsStagePoseDestinationCached
                    ? this.rowsProjectsMaxExpandedLocalPosition
                    : this.rowsExpandedLocalPosition, this.projectsStagePoseProgress);
                rowsComponentRoot.position.lerpVectors(this.rowsCollapsedLocalPosition, effectiveExpandedPosition, positionProgress);
            }
            else {
                rowsComponentRoot.position.copy(this.rowsCollapsedLocalPosition);
            }
            if (this.gatewayStagePoseProgress > 0.000001 && rowsComponentRoot.parent) {
                rowsComponentRoot.parent.updateWorldMatrix(true, false);
                const parentScale = rowsComponentRoot.parent.getWorldScale(this.scratchScale);
                const localGatewayRise = (this.gatewayStagePoseRiseMeters * this.gatewayStagePoseProgress)
                    / Math.max(0.000001, Math.abs(parentScale.y));
                rowsComponentRoot.position.y += localGatewayRise;
            }
            const projectsRotationWeight = positionProgress * this.projectsStagePoseProgress;
            rowsComponentRoot.quaternion.copy(this.rowsAuthoredLocalQuaternion).slerp(this.rowsProjectsMaxLocalQuaternion, projectsRotationWeight);
            rowsComponentRoot.userData.jamosXRPlaylistProjectsMaxRotationWeight = projectsRotationWeight;
            rowsComponentRoot.userData.jamosXRPlaylistProjectsMaxLocalXDegrees = PROJECTS_MAX_ROWS_LOCAL_X_DEGREES;
            rowsComponentRoot.userData.jamosXRPlaylistVerticalPlacementProgress = positionProgress;
            rowsComponentRoot.position.toArray(rowsComponentRoot.userData.jamosXRPlaylistCurrentLocalPosition
                ?? (rowsComponentRoot.userData.jamosXRPlaylistCurrentLocalPosition = [0, 0, 0]));
            rowsComponentRoot.userData.jamosXRPlaylistInheritedScaleProgress = p;
            rowsComponentRoot.userData.jamosXRPlaylistInheritedScaleMultiplier = scaleMultiplier;
            rowsComponentRoot.userData.jamosXRPlaylistInheritedAccordionProgress = rowsOpacity;
            const inheritedAccordionScale = rowsComponentRoot.userData.jamosXRPlaylistInheritedAccordionScale
                ?? (rowsComponentRoot.userData.jamosXRPlaylistInheritedAccordionScale = [0, 0, 0]);
            inheritedAccordionScale[0] = accordionX;
            inheritedAccordionScale[1] = accordionY;
            inheritedAccordionScale[2] = accordionZ;
            rowsComponentRoot.userData.jamosXRPlaylistProxyAndVisualSpawnTogether = true;
            rowsComponentRoot.userData.jamosXRPlaylistProxyMimicsScaleAndAccordion = true;
        }
        this.setRuntimeMaterialOpacity(this.fixedPanelOpacityMaterials, rowsOpacity);
        for (let index = 0; index < this.slots.length; index += 1) {
            const slot = this.slots[index];
            const start = Math.min(index, VISIBLE_SLOT_COUNT - 1) * ROW_REVEAL_STAGGER;
            const rowT = THREE.MathUtils.clamp((rowRevealProgress - start) / Math.max(0.001, 1 - start), 0, 1);
            const rowOpacity = easeOutCubic(rowT);
            this.setRuntimeMaterialOpacity(slot.opacityMaterials, rowOpacity);
            if (slot.mountedTitle)
                this.setRuntimeMaterialOpacity(slot.mountedTitle.opacityMaterials, rowOpacity);
        }
        this.userData.jamosXRPlaylistAnimationMode = sample.mode;
        this.userData.jamosXRPlaylistAnimationDirection = sample.direction;
        this.userData.jamosXRPlaylistOpennessProgress = p;
        this.userData.jamosXRPlaylistScaleProgress = sample.scaleProgress;
        this.userData.jamosXRPlaylistScaleMultiplier = scaleMultiplier;
        this.userData.jamosXRPlaylistAccordionProgress = rowsOpacity;
        this.userData.jamosXRPlaylistAccordionScaleX = accordionX;
        this.userData.jamosXRPlaylistAccordionScaleY = accordionY;
    }
    refreshProjectsMaxRowsDestination(reason) {
        const rowsRoot = this.playlistRowsComponentRoot;
        const rowsParent = rowsRoot?.parent ?? null;
        if (!rowsRoot || !rowsParent || !this.rowsExpandedDestinationCached) {
            this.projectsStagePoseDestinationCached = false;
            return;
        }
        rowsParent.updateWorldMatrix(true, false);
        const parentScale = rowsParent.getWorldScale(new THREE.Vector3());
        const candidate = this.rowsExpandedLocalPosition.clone();
        candidate.y += this.projectsStagePoseRiseMeters / Math.max(0.000001, Math.abs(parentScale.y));
        candidate.x = this.rowsExpandedLocalPosition.x;
        candidate.z = this.rowsExpandedLocalPosition.z;
        const measured = this.measureRowsWorldBoxAtProjectsMaxPose(candidate);
        const handlerBox = this.projectsStagePoseHandlerWorldBox;
        if (measured && handlerBox && !measured.isEmpty() && !handlerBox.isEmpty()) {
            const allowedTopWorldY = handlerBox.min.y - ROWS_HANDLE_FINAL_GAP_METERS;
            const correctionWorldY = Math.min(0, allowedTopWorldY - measured.max.y);
            candidate.y += correctionWorldY / Math.max(0.000001, Math.abs(parentScale.y));
            this.rowsExpandedWorldGap = ROWS_HANDLE_FINAL_GAP_METERS;
        }
        this.rowsProjectsMaxExpandedLocalPosition.copy(candidate);
        this.projectsStagePoseDestinationCached = true;
        rowsRoot.userData.jamosXRPlaylistProjectsMaxExpandedLocalPosition = candidate.toArray();
        rowsRoot.userData.jamosXRPlaylistProjectsMaxRotationDegreesX = PROJECTS_MAX_ROWS_LOCAL_X_DEGREES;
        rowsRoot.userData.jamosXRPlaylistProjectsMaxClearanceMeters = ROWS_HANDLE_FINAL_GAP_METERS;
        rowsRoot.userData.jamosXRPlaylistProjectsMaxDestinationAuthority = 'event-time-handler-destination-bounds-below-clearance';
        rowsRoot.userData.jamosXRPlaylistProjectsMaxDestinationReason = reason;
    }
    measureRowsWorldBoxAtProjectsMaxPose(candidatePosition) {
        const rowsRoot = this.playlistRowsComponentRoot;
        const nodes = this.preassembledMediaNodes;
        if (!rowsRoot || !nodes)
            return null;
        const visualRoot = this.playlistAnimationRoot
            ?? nodes.playlistMagnificationOrigin
            ?? nodes.playlistViewportRoot
            ?? nodes.playlistRevealRoot
            ?? nodes.playlistRowsComponentRoot
            ?? nodes.playlistRowsRoot;
        const revealRoot = nodes.playlistViewportRoot ?? nodes.playlistRevealRoot ?? nodes.playlistRowsComponentRoot ?? nodes.playlistRowsRoot;
        const savedPosition = rowsRoot.position.clone();
        const savedQuaternion = rowsRoot.quaternion.clone();
        const savedVisualScale = visualRoot?.scale.clone() ?? null;
        const savedRevealScale = revealRoot && revealRoot !== visualRoot ? revealRoot.scale.clone() : null;
        rowsRoot.position.copy(candidatePosition);
        rowsRoot.quaternion.copy(this.rowsProjectsMaxLocalQuaternion);
        if (visualRoot)
            visualRoot.scale.copy(this.visualBaselineScale).multiplyScalar(EXPANDED_SCALE_MULTIPLIER);
        if (revealRoot && revealRoot !== visualRoot)
            revealRoot.scale.copy(this.revealBaselineScale);
        rowsRoot.updateWorldMatrix(true, true);
        const box = new THREE.Box3().makeEmpty();
        rowsRoot.traverse((object) => {
            const mesh = object;
            if (!mesh.isMesh)
                return;
            if (mesh.userData?.jamosXRHitProxy || mesh.userData?.jamosXRPrimitiveProxy || mesh.userData?.ignoreXRRaycast)
                return;
            const geometry = mesh.geometry;
            if (!geometry)
                return;
            if (!geometry.boundingBox)
                geometry.computeBoundingBox();
            const localBox = geometry.boundingBox?.clone();
            if (!localBox || localBox.isEmpty())
                return;
            box.union(localBox.applyMatrix4(mesh.matrixWorld));
        });
        rowsRoot.position.copy(savedPosition);
        rowsRoot.quaternion.copy(savedQuaternion);
        if (visualRoot && savedVisualScale)
            visualRoot.scale.copy(savedVisualScale);
        if (revealRoot && revealRoot !== visualRoot && savedRevealScale)
            revealRoot.scale.copy(savedRevealScale);
        rowsRoot.updateWorldMatrix(true, true);
        return box.isEmpty() ? null : box;
    }
    runProjectsStagePoseTransition(target, reason) {
        this.cancelProjectsStagePoseTransition(`${reason}:replace`);
        const generation = this.projectsStagePoseGeneration;
        const start = this.projectsStagePoseProgress;
        const startedAt = nowMs();
        const duration = Math.max(1, this.projectsStagePoseDurationMs * Math.abs(target - start));
        const frame = (timestamp) => {
            if (this.disposed || generation !== this.projectsStagePoseGeneration)
                return;
            const elapsed = Math.max(0, (Number.isFinite(timestamp) ? timestamp : nowMs()) - startedAt);
            const progress = THREE.MathUtils.clamp(elapsed / duration, 0, 1);
            this.projectsStagePoseProgress = THREE.MathUtils.lerp(start, target, easeInOutCubic(progress));
            this.invalidateProgress(`${reason}:projects-stage-pose-frame`);
            this.applyProgressIfChanged(this.animationProgress, `${reason}:projects-stage-pose-frame`);
            this.applyVisibility(`${reason}:projects-stage-pose-frame`);
            if (progress < 1) {
                this.projectsStagePoseFrame = this.scheduleProjectsStagePoseFrame(frame);
                return;
            }
            this.projectsStagePoseFrame = null;
            this.projectsStagePoseProgress = target;
            this.invalidateProgress(`${reason}:projects-stage-pose-settled`);
            this.applyProgressIfChanged(this.animationProgress, `${reason}:projects-stage-pose-settled`);
        };
        this.projectsStagePoseFrame = this.scheduleProjectsStagePoseFrame(frame);
    }
    runGatewayStagePoseTransition(target, reason) {
        this.cancelGatewayStagePoseTransition(`${reason}:replace`);
        const generation = this.gatewayStagePoseGeneration;
        const start = this.gatewayStagePoseProgress;
        const startedAt = nowMs();
        const duration = Math.max(1, this.gatewayStagePoseDurationMs * Math.abs(target - start));
        const frame = (timestamp) => {
            if (this.disposed || generation !== this.gatewayStagePoseGeneration)
                return;
            const elapsed = Math.max(0, (Number.isFinite(timestamp) ? timestamp : nowMs()) - startedAt);
            const progress = THREE.MathUtils.clamp(elapsed / duration, 0, 1);
            this.gatewayStagePoseProgress = THREE.MathUtils.lerp(start, target, easeInOutCubic(progress));
            this.invalidateProgress(`${reason}:gateway-stage-pose-frame`);
            this.applyProgressIfChanged(this.animationProgress, `${reason}:gateway-stage-pose-frame`);
            this.applyVisibility(`${reason}:gateway-stage-pose-frame`);
            if (progress < 1) {
                this.gatewayStagePoseFrame = this.scheduleProjectsStagePoseFrame(frame);
                return;
            }
            this.gatewayStagePoseFrame = null;
            this.gatewayStagePoseProgress = target;
            this.invalidateProgress(`${reason}:gateway-stage-pose-settled`);
            this.applyProgressIfChanged(this.animationProgress, `${reason}:gateway-stage-pose-settled`);
        };
        this.gatewayStagePoseFrame = this.scheduleProjectsStagePoseFrame(frame);
    }
    cancelGatewayStagePoseTransition(reason) {
        this.gatewayStagePoseGeneration += 1;
        const handle = this.gatewayStagePoseFrame;
        this.gatewayStagePoseFrame = null;
        if (handle == null)
            return;
        const session = this.xrSession ?? this.options.getXRSession?.() ?? null;
        try {
            session?.cancelAnimationFrame?.(handle);
        }
        catch { }
        try {
            window.cancelAnimationFrame?.(handle);
        }
        catch { }
        try {
            clearTimeout(handle);
        }
        catch { }
        this.userData.jamosXRPlaylistGatewayStagePoseCancelReason = reason;
    }
    scheduleProjectsStagePoseFrame(callback) {
        const session = this.xrSession ?? this.options.getXRSession?.() ?? null;
        if (session && typeof session.requestAnimationFrame === 'function') {
            return session.requestAnimationFrame((timestamp) => callback(timestamp));
        }
        if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
            return window.requestAnimationFrame(callback);
        }
        return setTimeout(() => callback(nowMs()), 16);
    }
    cancelProjectsStagePoseTransition(reason) {
        this.projectsStagePoseGeneration += 1;
        const handle = this.projectsStagePoseFrame;
        this.projectsStagePoseFrame = null;
        if (handle == null)
            return;
        const session = this.xrSession ?? this.options.getXRSession?.() ?? null;
        try {
            session?.cancelAnimationFrame?.(handle);
        }
        catch { }
        try {
            window.cancelAnimationFrame?.(handle);
        }
        catch { }
        try {
            clearTimeout(handle);
        }
        catch { }
        this.userData.jamosXRPlaylistProjectsStagePoseCancelReason = reason;
    }
    settleCollapsedImmediately(reason) {
        this.cancelFiniteTransition(`${reason}:cancel-open-close`);
        this.animationProgress = 0;
        this.animationTransitionProgress = 1;
        this.animationTransitionStartOpenness = 0;
        this.animationTransitionDirection = 'settled';
        this.playlistUIState = 'collapsed';
        this.publishPresentationState(`${reason}:collapsed`);
        this.invalidateProgress(`${reason}:collapsed`);
        this.applyVisibility(`${reason}:collapsed`);
        this.setRowHitsActive(false);
    }
    applyVisibility(reason) {
        const nodes = this.preassembledMediaNodes;
        if (!nodes)
            return;
        if (nodes.playlistTitleLibraryRoot)
            nodes.playlistTitleLibraryRoot.visible = false;
        this.applyProgressIfChanged(this.animationProgress, reason);
        this.syncSupportMaskVisibility(`${reason}:visibility`);
        this.setRowHitsActive(this.playlistUIState === 'expanded' && !this.scrollActive);
        this.syncToggleTargetState(reason);
    }
    captureViewportSupportMask(nodes) {
        const viewport = this.playlistRowsComponentRoot
            ?? nodes?.playlistRowsComponentRoot
            ?? nodes?.playlistRowsRoot
            ?? nodes?.playlistViewportRoot
            ?? nodes?.playlistRevealRoot
            ?? null;
        if (!viewport)
            return;
        // Mask coordinates are local to MP3PlaylistRowsComponentized_ROOT so the
        // support bounds travel with the complete row/text/proxy composition.
        const authority = viewport;
        this.viewportMaskAuthority = authority;
        const localBox = this.computeRowsSupportLocalBox(nodes);
        if (!localBox.isEmpty())
            this.viewportMaskLocalBox = localBox;
    }
    transformLocalBoxToOwner(fromOwner, toOwner, localBox, target) {
        fromOwner.updateWorldMatrix(true, false);
        toOwner.updateWorldMatrix(true, false);
        this.scratchMatrixA.copy(toOwner.matrixWorld).invert().multiply(fromOwner.matrixWorld);
        target.makeEmpty();
        const min = localBox.min;
        const max = localBox.max;
        for (let index = 0; index < 8; index += 1) {
            const corner = this.scratchCorners[index];
            corner.set((index & 4) ? max.x : min.x, (index & 2) ? max.y : min.y, (index & 1) ? max.z : min.z).applyMatrix4(this.scratchMatrixA);
            target.expandByPoint(corner);
        }
        return target;
    }
    // Visual masking keeps a row present whenever any authored portion intersects the support.
    // Raycast masking is intentionally asymmetric at the vertical edges:
    // - top-clipped rows pass through so they cannot interfere with the fixed handle;
    // - bottom-clipped rows remain interactive on their exact visible intersection.
    // Side-clipped or multi-edge rows remain pass-through.
    resolveSlotMaskRaycastState(slot) {
        const authority = this.viewportMaskAuthority;
        const maskBox = this.viewportMaskLocalBox;
        if (!authority || !maskBox) {
            return isInteractivePlaylistVisualSlot(slot.visualSlotIndex)
                ? MASK_STATE_INSIDE
                : MASK_STATE_OUTSIDE;
        }
        const rowLocalBox = slot.rowFullLocalBox;
        if (!rowLocalBox || rowLocalBox.isEmpty())
            return MASK_STATE_OUTSIDE;
        const localBox = this.transformLocalBoxToOwner(slot.slotRoot, authority, rowLocalBox, this.scratchBoxA);
        const intersects = localBox.max.x >= maskBox.min.x - SUPPORT_MASK_EPSILON
            && localBox.min.x <= maskBox.max.x + SUPPORT_MASK_EPSILON
            && localBox.max.y >= maskBox.min.y - SUPPORT_MASK_EPSILON
            && localBox.min.y <= maskBox.max.y + SUPPORT_MASK_EPSILON;
        if (!intersects)
            return MASK_STATE_OUTSIDE;
        const horizontalInside = localBox.min.x >= maskBox.min.x - SUPPORT_MASK_EPSILON
            && localBox.max.x <= maskBox.max.x + SUPPORT_MASK_EPSILON;
        const topInside = localBox.max.y <= maskBox.max.y + SUPPORT_MASK_EPSILON;
        const bottomInside = localBox.min.y >= maskBox.min.y - SUPPORT_MASK_EPSILON;
        if (horizontalInside && topInside && bottomInside)
            return MASK_STATE_INSIDE;
        const bottomVisibleOnly = horizontalInside && topInside && !bottomInside
            && localBox.max.y > maskBox.min.y + SUPPORT_MASK_EPSILON;
        if (bottomVisibleOnly)
            return MASK_STATE_BOTTOM_VISIBLE;
        const topClipped = horizontalInside && !topInside && bottomInside
            && localBox.min.y < maskBox.max.y - SUPPORT_MASK_EPSILON;
        if (topClipped)
            return MASK_STATE_TOP_PASS_THROUGH;
        return MASK_STATE_SIDE_PASS_THROUGH;
    }
    isSlotWithinSupportMask(slot) {
        return this.resolveSlotMaskRaycastState(slot).intersects;
    }
    isSlotFullyWithinSupportMask(slot) {
        return this.resolveSlotMaskRaycastState(slot).fullyInside;
    }
    isWorldPointInsideSupportMask(worldPoint) {
        const authority = this.viewportMaskAuthority;
        const maskBox = this.viewportMaskLocalBox;
        if (!worldPoint || !authority || !maskBox)
            return true;
        authority.updateWorldMatrix(true, false);
        const localPoint = authority.worldToLocal(this.scratchWorldPoint.copy(worldPoint));
        return localPoint.x >= maskBox.min.x - SUPPORT_MASK_EPSILON
            && localPoint.x <= maskBox.max.x + SUPPORT_MASK_EPSILON
            && localPoint.y >= maskBox.min.y - SUPPORT_MASK_EPSILON
            && localPoint.y <= maskBox.max.y + SUPPORT_MASK_EPSILON;
    }
    /**
     * Shrinks a row's primitive raycast box to the exact visible intersection of
     * that row proxy and the authored support mask. The visual row may remain
     * partially present through stencil clipping, but controller hover/trigger
     * can only land on the portion that is actually visible. No replacement
     * geometry is allocated while scrolling; the cached proxy is repositioned
     * and rescaled in place.
     */
    syncSlotProxyToVisibleMask(slot) {
        const hit = slot.hitProxy;
        const fullLocalBox = slot.hitProxyFullLocalBox;
        const geometrySize = slot.hitProxyGeometrySize;
        const fullSize = slot.hitProxyFullSize;
        const fullCenter = slot.hitProxyFullCenter;
        const authority = this.viewportMaskAuthority;
        const maskBox = this.viewportMaskLocalBox;
        if (!hit || !fullLocalBox || !geometrySize || !fullSize || !fullCenter)
            return false;
        let clippedSlotLocalBox = fullLocalBox;
        let visible = true;
        let fraction = 1;
        if (authority && maskBox) {
            const fullAuthorityBox = this.transformLocalBoxToOwner(slot.slotRoot, authority, fullLocalBox, this.scratchBoxA);
            const clippedAuthorityBox = this.scratchBoxB.copy(fullAuthorityBox);
            clippedAuthorityBox.min.x = Math.max(fullAuthorityBox.min.x, maskBox.min.x);
            clippedAuthorityBox.max.x = Math.min(fullAuthorityBox.max.x, maskBox.max.x);
            clippedAuthorityBox.min.y = Math.max(fullAuthorityBox.min.y, maskBox.min.y);
            clippedAuthorityBox.max.y = Math.min(fullAuthorityBox.max.y, maskBox.max.y);
            visible = !clippedAuthorityBox.isEmpty()
                && clippedAuthorityBox.max.x - clippedAuthorityBox.min.x > SUPPORT_MASK_EPSILON
                && clippedAuthorityBox.max.y - clippedAuthorityBox.min.y > SUPPORT_MASK_EPSILON;
            if (visible) {
                clippedSlotLocalBox = this.transformLocalBoxToOwner(authority, slot.slotRoot, clippedAuthorityBox, this.scratchBoxC);
                fullAuthorityBox.getSize(this.scratchSizeA);
                clippedAuthorityBox.getSize(this.scratchSizeB);
                const fullArea = Math.max(SUPPORT_MASK_EPSILON, this.scratchSizeA.x * this.scratchSizeA.y);
                fraction = THREE.MathUtils.clamp((this.scratchSizeB.x * this.scratchSizeB.y) / fullArea, 0, 1);
            }
            else {
                fraction = 0;
            }
        }
        if (visible) {
            clippedSlotLocalBox.getSize(this.scratchSizeA);
            clippedSlotLocalBox.getCenter(this.scratchCenter);
            hit.position.copy(this.scratchCenter);
            hit.scale.set(this.scratchSizeA.x / Math.max(SUPPORT_MASK_EPSILON, geometrySize.x), this.scratchSizeA.y / Math.max(SUPPORT_MASK_EPSILON, geometrySize.y), this.scratchSizeA.z / Math.max(SUPPORT_MASK_EPSILON, geometrySize.z));
        }
        else {
            hit.position.copy(fullCenter);
            hit.scale.set(fullSize.x / Math.max(SUPPORT_MASK_EPSILON, geometrySize.x), fullSize.y / Math.max(SUPPORT_MASK_EPSILON, geometrySize.y), fullSize.z / Math.max(SUPPORT_MASK_EPSILON, geometrySize.z));
        }
        hit.userData.jamosXRPlaylistRaycastMaskVisible = visible;
        hit.userData.jamosXRPlaylistRaycastClipFraction = fraction;
        hit.userData.jamosXRPlaylistRaycastClipPartial = visible && fraction < 0.999;
        hit.position.toArray(hit.userData.jamosXRPlaylistRaycastClipPosition
            ?? (hit.userData.jamosXRPlaylistRaycastClipPosition = [0, 0, 0]));
        hit.scale.toArray(hit.userData.jamosXRPlaylistRaycastClipScale
            ?? (hit.userData.jamosXRPlaylistRaycastClipScale = [0, 0, 0]));
        return visible;
    }
    clearHoverForSlot(slot, reason) {
        if (!slot.hoveredSourceIds.size)
            return;
        for (const sourceId of Array.from(slot.hoveredSourceIds)) {
            const current = this.hoverBySource.get(sourceId);
            if (current?.kind === 'row' && current.physicalSlotIndex === slot.physicalSlotIndex) {
                this.hoverBySource.delete(sourceId);
            }
            this.removeSlotHoverSource(slot, sourceId, reason);
        }
        slot.slotRoot.userData.jamosXRPlaylistHoverClearedByMaskReason = reason;
    }
    syncSupportMaskVisibility(reason) {
        for (const slot of this.slots) {
            const maskState = this.resolveSlotMaskRaycastState(slot);
            const maskVisible = maskState.intersects;
            const raycastIntersectsMask = this.syncSlotProxyToVisibleMask(slot);
            const fullyInsideMask = maskState.fullyInside;
            const interactionSlotEligible = isInteractivePlaylistVisualSlot(slot.visualSlotIndex);
            const raycastEligible = maskState.raycastEligible && interactionSlotEligible;
            const validTrack = slot.boundTrackIndex >= 0 && slot.boundTrackIndex < this.tracks.length;
            const visibleRow = maskVisible && validTrack;
            // PASS69.235 — top and bottom boundary behavior is deliberately asymmetric.
            // Top-clipped rows remain visually stencil-masked but pass through to the
            // viewport/fixed handle. Bottom-clipped rows keep a raycast target clipped
            // to their exact visible intersection, so the visible lower row remains
            // hoverable/selectable without exposing any masked geometry.
            const visibleRaycast = raycastIntersectsMask && raycastEligible && visibleRow;
            const topBoundaryBlocked = maskState.policy === 'top-pass-through';
            const bottomBoundaryEligible = maskState.policy === 'bottom-visible';
            slot.slotRoot.userData.jamosXRPlaylistSupportMaskVisible = visibleRow;
            slot.slotRoot.userData.jamosXRPlaylistRaycastMaskVisible = visibleRaycast;
            slot.slotRoot.userData.jamosXRPlaylistRaycastEligible = raycastEligible;
            slot.slotRoot.userData.jamosXRPlaylistInteractionOrderEligible = interactionSlotEligible;
            slot.slotRoot.userData.jamosXRPlaylistRaycastFullyInsideMask = fullyInsideMask;
            slot.slotRoot.userData.jamosXRPlaylistRaycastBoundaryPolicy = maskState.policy;
            slot.slotRoot.userData.jamosXRPlaylistRaycastBottomBoundaryEligible = bottomBoundaryEligible;
            slot.slotRoot.userData.jamosXRPlaylistRaycastTopBoundaryBlocked = topBoundaryBlocked;
            slot.row.userData.jamosXRPlaylistSupportMaskVisible = visibleRow;
            slot.row.userData.jamosXRPlaylistRaycastEligible = raycastEligible;
            slot.row.userData.jamosXRPlaylistInteractionOrderEligible = interactionSlotEligible;
            slot.row.userData.jamosXRPlaylistRaycastFullyInsideMask = fullyInsideMask;
            slot.row.userData.jamosXRPlaylistRaycastBoundaryPolicy = maskState.policy;
            if (slot.divider)
                slot.divider.userData.jamosXRPlaylistSupportMaskVisible = visibleRow;
            slot.titleMount.userData.jamosXRPlaylistSupportMaskVisible = visibleRow;
            slot.slotRoot.visible = visibleRow;
            slot.row.visible = visibleRow;
            if (slot.divider)
                slot.divider.visible = visibleRow;
            slot.titleMount.visible = visibleRow && slot.titleMount.children.length > 0;
            if (slot.hitProxy) {
                slot.hitProxy.userData.jamosXRPlaylistSupportMaskVisible = visibleRow;
                slot.hitProxy.userData.jamosXRPlaylistRaycastMaskVisible = visibleRaycast;
                slot.hitProxy.userData.jamosXRPlaylistRaycastEligible = raycastEligible;
                slot.hitProxy.userData.jamosXRPlaylistInteractionOrderEligible = interactionSlotEligible;
                slot.hitProxy.userData.jamosXRPlaylistRaycastFullyInsideMask = fullyInsideMask;
                slot.hitProxy.userData.jamosXRPlaylistRaycastBoundaryPolicy = maskState.policy;
                slot.hitProxy.userData.jamosXRPlaylistRaycastBottomBoundaryEligible = bottomBoundaryEligible;
                slot.hitProxy.userData.jamosXRPlaylistRaycastTopBoundaryBlocked = topBoundaryBlocked;
                slot.hitProxy.userData.jamosXRPlaylistRaycastPassThroughAtBoundary = !raycastEligible;
                slot.hitProxy.userData.jamosXRScrollClipVisible = visibleRaycast;
            }
            if (!visibleRaycast)
                this.clearHoverForSlot(slot, `${reason}:${maskState.policy}`);
        }
        this.userData.jamosXRPlaylistSupportMaskSyncReason = reason;
    }
    isProxyAlignedForInteraction() {
        return !!(this.runtimeInitialized
            && this.viewportHit
            && this.slots.length === PHYSICAL_SLOT_COUNT
            && this.slots.every((slot) => !!slot.hitProxy)
            && this.visibleWanted
            && this.playlistUIState === 'expanded'
            && this.animationProgress >= 0.999);
    }
    setRowHitsActive(active) {
        const aligned = this.isProxyAlignedForInteraction();
        const requested = !!active && aligned;
        for (const slot of this.slots) {
            const proxyRenderable = slot.slotRoot.userData.jamosXRPlaylistSupportMaskVisible !== false
                && slot.hitProxy?.userData?.jamosXRPlaylistRaycastMaskVisible === true
                && slot.hitProxy?.userData?.jamosXRPlaylistRaycastEligible === true
                && isInteractivePlaylistVisualSlot(slot.visualSlotIndex)
                && slot.boundTrackIndex >= 0;
            const targetActive = requested && proxyRenderable;
            if (!slot.hitProxy)
                continue;
            const changed = slot.hitProxy.visible !== proxyRenderable
                || slot.hitProxy.userData.jamosXRInputActive !== targetActive
                || slot.hitProxy.userData.ignoreXRRaycast === targetActive;
            slot.hitProxy.visible = proxyRenderable;
            slot.hitProxy.userData.jamosXRInputActive = targetActive;
            slot.hitProxy.userData.ignoreXRRaycast = !targetActive;
            slot.hitProxy.userData.jamosXRPlaylistProxyAligned = aligned;
            if (changed)
                notifyXRInteractionTargetStateChanged(slot.hitProxy, `playlist-row-active:${targetActive}`);
        }
        const viewportRenderable = this.visibleWanted && this.runtimeInitialized && !!this.viewportHit?.parent;
        if (this.viewportHit) {
            const changed = this.viewportHit.visible !== viewportRenderable
                || this.viewportHit.userData.jamosXRInputActive !== aligned
                || this.viewportHit.userData.ignoreXRRaycast === aligned;
            this.viewportHit.visible = viewportRenderable;
            this.viewportHit.userData.jamosXRInputActive = aligned;
            this.viewportHit.userData.ignoreXRRaycast = !aligned;
            this.viewportHit.userData.jamosXRPlaylistProxyAligned = aligned;
            if (changed)
                notifyXRInteractionTargetStateChanged(this.viewportHit, `playlist-viewport-active:${aligned}`);
        }
        if (!requested)
            this.clearRowHoverState('row-targets-disabled-or-not-aligned');
        this.updateSlotVisualStates();
    }
    getProxyReadiness() {
        if (!this.proxyReadinessDirty && this.cachedProxyReadiness)
            return this.cachedProxyReadiness;
        const missingIds = [];
        const registeredIds = [];
        const detachedIds = [];
        for (const id of EXPECTED_PLAYLIST_PROXY_IDS) {
            const target = defaultXRInteractionTargetRegistry.getTargetById(id);
            if (!target?.object) {
                missingIds.push(id);
                continue;
            }
            registeredIds.push(id);
            if (!target.object.parent)
                detachedIds.push(id);
        }
        let objectCount = this.viewportHit ? 1 : 0;
        for (const slot of this.slots)
            if (slot.hitProxy)
                objectCount += 1;
        const readiness = {
            ready: this.runtimeInitialized && objectCount === EXPECTED_PLAYLIST_PROXY_IDS.length && missingIds.length === 0 && detachedIds.length === 0,
            expectedCount: EXPECTED_PLAYLIST_PROXY_IDS.length,
            objectCount,
            registeredCount: registeredIds.length,
            expectedIds: EXPECTED_PLAYLIST_PROXY_IDS,
            registeredIds,
            missingIds,
            detachedIds,
            runtimeInitialized: this.runtimeInitialized,
            physicalSlotCount: this.slots.length,
        };
        this.cachedProxyReadiness = readiness;
        this.proxyReadinessDirty = false;
        return readiness;
    }
    getReport() {
        return {
            authority: 'XRSpatialPlaylistUIRuntime',
            ownership: [
                'expansion-collapse', 'controller-ray-hover', 'joystick-scroll', 'trigger-selection',
                'finite-infinite-mode', 'authored-row-divider-choreography', 'support-bound-masking',
                'visible-intersection-only-row-raycast', 'masked-row-hover-trigger-rejection',
                'top-boundary-row-pass-through-bottom-boundary-visible-intersection-raycast',
                'primitive-proxies', 'hover-and-active-highlighting',
            ],
            state: this.state,
            sessionActive: this.sessionActive,
            ready: this.isReady(),
            visibleWanted: this.visibleWanted,
            playlistUIState: this.playlistUIState,
            presentationEventAuthority: 'XRSpatialPlaylistEventChannel:presentation-state-changed',
            animationMode: this.animationController.mode,
            animationController: this.animationController.getSnapshot(),
            animationTransitionDirection: this.animationTransitionDirection,
            animationTransitionProgress: Number(this.animationTransitionProgress.toFixed(3)),
            animationTransitionStartOpenness: Number(this.animationTransitionStartOpenness.toFixed(3)),
            directionalInputAuthority: 'XRSpatialPlaylistUIRuntime:master-explicit-ownership-adapter',
            directionalLeaseSourceId: this.directionalLeaseSourceId,
            directionalInputSourceCount: this.directionalStateBySource.size,
            hoveredDirectionalSourceCount: this.hoverBySource.size,
            scrollMode: this.rowScrollMode,
            trackCount: this.tracks.length,
            activeTrackIndex: this.activeTrackIndex,
            activeMediaTrackIndex: this.activeMediaTrackIndex,
            activeSongId: this.activeSongId,
            committedFirst: this.committedFirst,
            desiredFirst: this.desiredFirst,
            queuedInfiniteScrollSteps: this.infiniteScrollStepQueue.length,
            scrollActive: this.scrollActive,
            finiteTransitionActive: this.transitionFrame != null,
            finiteTransitionScheduler: this.transitionScheduler,
            xrSessionFrameSchedulerAvailable: !!(this.xrSession ?? this.options.getXRSession?.()),
            opennessProgress: this.animationProgress,
            scaleProgress: Number(this.userData.jamosXRPlaylistScaleProgress ?? 0),
            scaleMultiplier: Number(this.userData.jamosXRPlaylistScaleMultiplier ?? 0),
            accordionAnimationRemoved: false,
            legacyHandleAccordionFollowerRemoved: true,
            authoredRowsAccordionExpansionActive: true,
            accordionProgress: Number(this.userData.jamosXRPlaylistAccordionProgress ?? 0),
            accordionScaleX: Number(this.userData.jamosXRPlaylistAccordionScaleX ?? 0),
            accordionScaleY: Number(this.userData.jamosXRPlaylistAccordionScaleY ?? 0),
            rowsExpandedDestinationCached: this.rowsExpandedDestinationCached,
            rowsCollapsedLocalPosition: this.rowsCollapsedLocalPosition.toArray(),
            rowsExpandedLocalPosition: this.rowsExpandedLocalPosition.toArray(),
            rowsProjectsMaxExpandedLocalPosition: this.rowsProjectsMaxExpandedLocalPosition.toArray(),
            projectsStagePose: this.projectsStagePose,
            projectsStagePoseProgress: this.projectsStagePoseProgress,
            projectsStagePoseTransitionActive: this.projectsStagePoseFrame != null,
            projectsStagePoseRotationLocalXDegrees: PROJECTS_MAX_ROWS_LOCAL_X_DEGREES,
            projectsStagePoseQuaternionFormula: 'authored-component-quaternion * local-x-minus-40-degrees',
            projectsStagePoseClearanceMeters: ROWS_HANDLE_FINAL_GAP_METERS,
            projectsStagePoseDestinationCached: this.projectsStagePoseDestinationCached,
            projectsStagePoseLastReason: this.projectsStagePoseLastReason,
            gatewayStageAscendedWanted: this.gatewayStageAscendedWanted,
            gatewayStagePoseProgress: this.gatewayStagePoseProgress,
            gatewayStagePoseRiseMeters: this.gatewayStagePoseRiseMeters,
            gatewayStagePoseTransitionActive: this.gatewayStagePoseFrame != null,
            gatewayStagePoseLastReason: this.gatewayStagePoseLastReason,
            gatewayStagePoseAuthority: 'XRSpatialPlaylistUIRuntime:additive-transient-gateway-world-y-channel',
            rowsCurrentLocalPosition: this.playlistRowsComponentRoot?.position.toArray() ?? null,
            rowsHandleFinalGapMeters: this.rowsExpandedWorldGap,
            rowsVerticalAuthority: this.rowsExpandedVerticalAuthority,
            rowsVerticalReferenceNames: [...this.rowsExpandedVerticalReferenceNames],
            rowsSectionIdentityCenterYOffsetMeters: this.rowsExpandedVerticalCenterOffset,
            rowsDepthLayerCached: this.rowsExpandedDepthCached,
            rowsDepthLayerGapMeters: this.rowsExpandedDepthGap,
            rowsDepthLayerDirection: this.rowsExpandedDepthDirection,
            rowsDepthReferenceNames: [...this.rowsExpandedDepthReferenceNames],
            rowsDepthLayerAuthority: this.playlistRowsComponentRoot?.userData?.jamosXRPlaylistDepthLayerAuthority ?? null,
            miniPlaylistRemoved: !!this.removedMiniPlaylist,
            toggleProxyId: this.toggleProxy?.name ?? null,
            toggleProxyParent: this.toggleProxy?.parent?.name ?? null,
            rowsComponentRootName: this.playlistRowsComponentRoot?.name ?? null,
            rowsComponentProxyId: this.viewportHit?.name ?? null,
            rowsComponentProxyParent: this.viewportHit?.parent?.name ?? null,
            rowsComponentProxyMimicsAnimation: this.viewportHit?.parent === this.playlistRowsComponentRoot,
            scrollContentParent: this.preassembledMediaNodes?.playlistScrollContentRoot?.parent?.name ?? null,
            rowsComponentTransformCohortEstablished: isObjectInSubtree(this.preassembledMediaNodes?.playlistScrollContentRoot, this.playlistRowsComponentRoot),
            allSlotsMoveWithRowsComponentRoot: this.slots.length === PHYSICAL_SLOT_COUNT
                && this.slots.every((slot) => isObjectInSubtree(slot.slotRoot, this.playlistRowsComponentRoot)),
            allRowProxiesMoveWithRowsComponentRoot: this.slots.length === PHYSICAL_SLOT_COUNT
                && this.slots.every((slot) => isObjectInSubtree(slot.hitProxy, this.playlistRowsComponentRoot)),
            mountedTitlesMoveWithRowsComponentRoot: this.slots.every((slot) => slot.titleMount.children.every((child) => isObjectInSubtree(child, this.playlistRowsComponentRoot))),
            toggleProxyRegistered: !!defaultXRInteractionTargetRegistry.getTargetById('xr-playlist-authored-handle-toggle'),
            toggleInteractionScope: 'xr-spatial-playlist-toggle',
            mediaInteractionScope: 'xr-mp3-player-controls',
            rowRaycastMaskState: this.slots.map((slot) => ({
                physicalSlotIndex: slot.physicalSlotIndex,
                visualSlotIndex: slot.visualSlotIndex,
                trackIndex: slot.boundTrackIndex,
                visible: slot.hitProxy?.userData?.jamosXRPlaylistRaycastMaskVisible === true,
                eligible: slot.hitProxy?.userData?.jamosXRPlaylistRaycastEligible === true,
                fullyInsideMask: slot.hitProxy?.userData?.jamosXRPlaylistRaycastFullyInsideMask === true,
                boundaryPolicy: slot.hitProxy?.userData?.jamosXRPlaylistRaycastBoundaryPolicy ?? null,
                bottomBoundaryEligible: slot.hitProxy?.userData?.jamosXRPlaylistRaycastBottomBoundaryEligible === true,
                topBoundaryBlocked: slot.hitProxy?.userData?.jamosXRPlaylistRaycastTopBoundaryBlocked === true,
                passThroughAtBoundary: slot.hitProxy?.userData?.jamosXRPlaylistRaycastPassThroughAtBoundary === true,
                clipFraction: Number(slot.hitProxy?.userData?.jamosXRPlaylistRaycastClipFraction ?? 0),
                inputActive: slot.hitProxy?.userData?.jamosXRInputActive === true,
            })),
            rowVisualOwnership: {
                hoverGlow: 'XRSpatialPlaylistUIRuntime:accepted-hover-events->XRHoverGlowStateMachine:synthetic-authored-row-actor',
                registeredHitProxyGlow: 'no-visual',
                hoverVisualScope: 'authored-row-panel-and-mounted-3d-title',
                activeSelected: 'XRSpatialPlaylistUIRuntime:PlaylistActiveStateAnchor-overlay',
                triggerSelection: 'existing-row-hit-proxy-activateSlot-path-unchanged',
                sharedMaterialChannel: false,
                rowMaterialColorMutation: false,
            },
            optimizationPass: 'PASS69.285-event-routed-playlist-row-hover-repair',
            optimizationPolicies: [
                'cached-opacity-material-cohorts',
                'allocation-free-scroll-mask-bounds',
                'cached-raycast-object-arrays',
                'allocation-light-directional-claim',
                'cached-track-and-title-lookups',
                'cached-proxy-readiness',
                'reused-animation-sample-buffers',
                'accepted-hover-only-synthetic-visual-targets',
                'retained-zero-idle-glow-bindings',
                'target-scoped-row-glow-disposal',
            ],
            permanentUpdateLoop: false,
            updateDtMethod: false,
            proxyReadiness: this.getProxyReadiness(),
            prepareAttempts: this.prepareAttempts,
            adoptionAttempts: this.adoptionAttempts,
            lastReason: this.lastReason,
            lastError: this.lastError,
            eventChannel: this.options.events.getReport(),
            generatedTitles: this.generatedTitleAuthority.getReport(),
        };
    }
    dispose(reason = 'dispose') {
        if (this.disposed)
            return;
        this.cancelFiniteTransition(reason);
        this.cancelProjectsStagePoseTransition(`${reason}:dispose`);
        this.sessionGeneration += 1;
        this.sessionActive = false;
        this.xrSession = null;
        this.ready = false;
        this.disposed = true;
        this.state = 'disposed';
        this.clearHoverState(`${reason}:dispose`);
        defaultXRHoverGlowStateMachine.clearTargetIds(this.slots.map((slot) => playlistSlotGlowTargetId(slot)), `${reason}:playlist-row-hover-actors-dispose`);
        this.directionalStateBySource.clear();
        for (const unsubscribe of this.unsubscribeEvents.splice(0))
            unsubscribe();
        if (this.toggleProxy) {
            detachXRInteractionTarget(this.toggleProxy);
            this.toggleProxy.parent?.remove(this.toggleProxy);
            this.toggleProxy.geometry?.dispose?.();
            this.toggleProxy = null;
        }
        applyRowColorState(this.toggleHighlightMaterials, 'normal');
        this.toggleHighlightMaterials = [];
        for (const proxy of this.proxyObjects) {
            detachXRInteractionTarget(proxy);
            proxy.parent?.remove(proxy);
            proxy.geometry?.dispose?.();
        }
        for (const slot of this.slots) {
            if (!slot.activeOverlay)
                continue;
            slot.activeOverlay.parent?.remove(slot.activeOverlay);
            slot.activeOverlay.geometry.dispose();
            slot.activeOverlay = null;
        }
        this.stencilMask?.parent?.remove(this.stencilMask);
        this.stencilMask?.geometry?.dispose?.();
        for (const material of this.runtimeMaterials)
            material.dispose();
        this.runtimeMaterials.clear();
        this.fixedPanelOpacityMaterials = [];
        this.generatedTitleAuthority.dispose();
        this.generatedTitleByFingerprint.clear();
        this.cachedProxyReadiness = null;
        this.proxyReadinessDirty = true;
        this.lastReason = reason;
    }
}
