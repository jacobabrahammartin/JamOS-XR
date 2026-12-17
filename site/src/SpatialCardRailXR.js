import * as THREE from "three";
import { attachXRInteractionTarget, detachXRInteractionTarget, notifyXRInteractionTargetStateChanged, batchXRInteractionTargetMutation, XR_INTERACTION_LAYER } from "./XRInteractionTargets.js";
import { XR_IMMERSIVE_GRID_GAP_X_BASELINE, XR_IMMERSIVE_GRID_GAP_Y_BASELINE } from "./XRLayoutRuntime.js";
import {
    resolveSpatialCardRailTrackGeometry,
    writeSpatialCardRailPoseAtTrackPositionInto,
    resolveSpatialCardRailSlotPoseInto,
} from "./xr/spatial-rail/SpatialCardRailPoseResolver.js";
import { SpatialCardRailMotionMachine, SPATIAL_RAIL_MOTION_KIND, SPATIAL_RAIL_MOTION_EVENT, SPATIAL_RAIL_MOTION_EFFECT } from "./xr/spatial-rail/SpatialCardRailMotionMachine.js";
import {
    resolveSpatialCardGridLayout,
    resolveSpatialCardCenterStackLayout,
    getSpatialCardGridNeighbor,
} from "./xr/spatial-grid/SpatialCardGridLayoutResolver.js";
import {
    advanceSpatialCardLayoutTransition,
    createSpatialCardLayoutTransitionSnapshot,
    getSpatialCardLayoutTransitionProgress,
    resolveSpatialCardLayoutTransitionSurfaceTrackPosition,
    sampleSpatialCardLayoutTransitionInto,
} from "./xr/spatial-grid/SpatialCardLayoutTransitionResolver.js";
import { SpatialCardLayoutGuideField } from "./xr/spatial-layout/SpatialCardLayoutGuideField.js";
import { XRSpatialCardRailAquaGlassAuthority } from "./xr/XRSpatialCardRailAquaGlassAuthority.js";
import { XRCardRailAccessibilityAccentAuthority } from "./xr/XRCardRailAccessibilityAccentAuthority.js";
import {
    attachSpatialCardSurfaceConformance,
    createSpatialCardHitSurfaceGeometry,
    createSpatialCardSurfaceConformanceState,
    writeSpatialCardSurfaceConformanceState,
    updateSpatialCardHitSurfaceConformance,
} from "./xr/spatial-rail/SpatialCardSurfaceConformance.js";
const _FRONTAL_RAIL_POSE_OPTIONS = Object.freeze({ orientationStrength: 0 });
const XR_DEVELOPER_LAYOUT_BASELINE = Object.freeze({
    railScale: 1.0,
    railSpacing: 3.60,
    gridScale: 0.72,
    gridGapX: XR_IMMERSIVE_GRID_GAP_X_BASELINE,
    gridGapY: XR_IMMERSIVE_GRID_GAP_Y_BASELINE,
    normalCardScale: 1.0,
    railVisualDamping: 2.35,
    railConstraintDamping: 4.2,
});
const DEFAULT_STYLE = {
    cardWidth: 0.44,
    cardHeight: 0.275,
    cardRadius: 0.055,
    cardPlateDepth: 0.006,
    cardRingDepth: 0.01,
    innerInset: 0.014,
    innerThickness: 0.008,
    outerGap: 0.006,
    outerThickness: 0.012,
    contentInsetX: 0.045,
    contentInsetY: 0.04,
    railRadius: 1.34,
    railYawSpanRadians: 1.08,
    railPitchRadians: -0.045,
    railHeightOffset: 1.35,
    // PASS69.431 compact search/navigation rail baseline: preserve the existing card
    // composition but render normal Spatial rail cards as smaller landscape takes.
    // PASS69.432 keeps that rail baseline intact and gives Grid its own matching
    // compact presentation scale. About retains its authored Rail exception below.
    railCardPresentationScale: 0.66,
    gridCardPresentationScale: 0.66,
    focusScale: 1.10,
    focusLift: 0.038,
    hoverScale: 1.035,
    hiddenScale: 0.001,
    actionRadius: 0.026,
    actionSpacing: 0.066,
    actionY: -0.22,
    actionZ: 0.03,
    actionDepth: 0.006,
    folderOffsetY: -0.015,
    folderOffsetZ: 0.19,
    folderScale: 0.88,
    cardHitDepth: 0.055,
    gridColumns: 4,
    gridStrideX: 0.64,
    gridStrideY: 0.40,
    gridFrontZ: -0.22,
    gridArcRadius: 2.20,
    gridArcCurvature: 0,
    gridArcDirection: 1,
    gridRowDepthStep: 0,
    transitionSharpness: 12,
    controllerRayLength: 3.2,
    railForwardDistance: 1.05,
};
function isProjectsSpatialSpec(spec) {
    const payload = (spec?.payload ?? {});
    return String(spec?.section ?? '').toLowerCase() === 'projects'
        || String(payload?.route ?? '').toLowerCase() === 'projects'
        || payload?.kind === 'project'
        || payload?.supportsProjectFolder === true
        || payload?.projectId != null;
}
const DEFAULT_COLORS = {
    plateTint: 0x01254d,
    plateEdgeTint: 0x013b76,
    innerStroke: 0x8ceffb,
    outerStroke: 0x047acd,
    glowBlue: 0x03559e,
    actionBlue: 0x5bdcff,
    closeRed: 0xff5e82,
};
const SPATIAL_RAIL_MOTION_TUNING = Object.freeze({
    navigationStackSeconds: 0.48,
    navigationUnstackSeconds: 0.66,
    navigationStaggerSeconds: 0.045,
    searchConvergeSeconds: 0.46,
    searchUnstackSeconds: 0.68,
    searchStaggerSeconds: 0.042,
    searchStatusFrontOffsetMeters: -0.020,
});
const SPATIAL_RAIL_PRESENTATION_LEASE_KIND = Object.freeze({
    NONE: "none",
    MOTION: "motion",
});
const SPATIAL_RAIL_STATUS_KIND = Object.freeze({
    HIDDEN: "hidden",
    SEARCHING: "searching",
    NO_MATCH: "no-match",
});
const SPATIAL_RAIL_STATUS_KIND_SET = new Set(Object.values(SPATIAL_RAIL_STATUS_KIND));
const SPATIAL_RAIL_ANIMATED_KINDS = new Set([
    SPATIAL_RAIL_MOTION_KIND.NAV_STACKING,
    SPATIAL_RAIL_MOTION_KIND.NAV_UNSTACKING,
    SPATIAL_RAIL_MOTION_KIND.SEARCH_CONVERGING,
    SPATIAL_RAIL_MOTION_KIND.SEARCH_UNSTACKING,
]);
const SPATIAL_RAIL_SEARCH_KINDS = new Set([
    SPATIAL_RAIL_MOTION_KIND.SEARCH_CONVERGING,
    SPATIAL_RAIL_MOTION_KIND.SEARCH_HOLD,
    SPATIAL_RAIL_MOTION_KIND.SEARCH_NO_MATCH,
    SPATIAL_RAIL_MOTION_KIND.SEARCH_AWAITING_ROUTE,
    SPATIAL_RAIL_MOTION_KIND.SEARCH_UNSTACKING,
]);
const SPATIAL_RAIL_CENTER_STACK_KINDS = new Set([
    SPATIAL_RAIL_MOTION_KIND.SEARCH_CONVERGING,
    SPATIAL_RAIL_MOTION_KIND.SEARCH_HOLD,
    SPATIAL_RAIL_MOTION_KIND.SEARCH_NO_MATCH,
    SPATIAL_RAIL_MOTION_KIND.SEARCH_AWAITING_ROUTE,
]);
const _V0 = new THREE.Vector3();
const _V1 = new THREE.Vector3();
const _V2 = new THREE.Vector3();
const _V3 = new THREE.Vector3();
const _Q0 = new THREE.Quaternion();
const _Q1 = new THREE.Quaternion();
const _M0 = new THREE.Matrix4();
const _M1 = new THREE.Matrix4();
const _UP = new THREE.Vector3(0, 1, 0);
const _LOOK_TARGET = new THREE.Vector3(0, 0, 0.82);
const _Y_AXIS = new THREE.Vector3(0, 1, 0);
const _X_AXIS = new THREE.Vector3(1, 0, 0);
const SPATIAL_RAIL_STATE_ADOPT_STRATEGIES = Object.freeze({
    [SPATIAL_RAIL_MOTION_KIND.STEADY]: (rail, state, event, previous) => rail.adoptSteadyPresentationState(state, event, previous),
    [SPATIAL_RAIL_MOTION_KIND.NAV_STACKING]: (rail, state, event, previous) => rail.adoptAnimatedPresentationState(state, event, previous),
    [SPATIAL_RAIL_MOTION_KIND.NAV_AWAITING_ROUTE]: (rail, state) => rail.adoptAwaitingRoutePresentationState(state),
    [SPATIAL_RAIL_MOTION_KIND.NAV_UNSTACKING]: (rail, state, event, previous) => rail.adoptAnimatedPresentationState(state, event, previous),
    [SPATIAL_RAIL_MOTION_KIND.SEARCH_CONVERGING]: (rail, state, event, previous) => rail.adoptSearchConvergingPresentationState(state, event, previous),
    [SPATIAL_RAIL_MOTION_KIND.SEARCH_HOLD]: (rail, state) => rail.adoptSearchHoldPresentationState(state),
    [SPATIAL_RAIL_MOTION_KIND.SEARCH_NO_MATCH]: (rail, state) => rail.adoptSearchNoMatchPresentationState(state),
    [SPATIAL_RAIL_MOTION_KIND.SEARCH_AWAITING_ROUTE]: (rail, state) => rail.adoptSearchAwaitingRoutePresentationState(state),
    [SPATIAL_RAIL_MOTION_KIND.SEARCH_UNSTACKING]: (rail, state, event, previous) => rail.adoptSearchUnstackingPresentationState(state, event, previous),
    [SPATIAL_RAIL_MOTION_KIND.SEARCH_SETTLED]: (rail, state, event, previous) => rail.adoptSearchSettledPresentationState(state, event, previous),
});
const SPATIAL_RAIL_MOTION_SAMPLERS = Object.freeze({
    [SPATIAL_RAIL_MOTION_KIND.NAV_STACKING]: (rail, visual) => rail.sampleNavigationStack(visual),
    [SPATIAL_RAIL_MOTION_KIND.NAV_UNSTACKING]: (rail, visual) => rail.sampleNavigationUnstack(visual),
    [SPATIAL_RAIL_MOTION_KIND.SEARCH_CONVERGING]: (rail, visual) => rail.sampleSearchConverge(visual),
    [SPATIAL_RAIL_MOTION_KIND.SEARCH_UNSTACKING]: (rail, visual) => rail.sampleSearchUnstack(visual),
});
export class SpatialCardRailXR extends THREE.Group {
    object3d = this;
    workspaceHeightRoot = new THREE.Group();
    railRoot = new THREE.Group();
    cardsRoot = new THREE.Group();
    hitsRoot = new THREE.Group();
    fxRoot = new THREE.Group();
    presentationHitsRoot = new THREE.Group();
    motionMachine = new SpatialCardRailMotionMachine();
    motionVisual = null;
    presentationInteractionLease = Object.freeze({ kind: SPATIAL_RAIL_PRESENTATION_LEASE_KIND.NONE, revision: 0 });
    searchStatusPresentation = Object.freeze({ kind: SPATIAL_RAIL_STATUS_KIND.HIDDEN, textStage: -1 });
    searchStatusRoot = null;
    searchStatusTextMesh = null;
    searchStatusTextTexture = null;
    searchStatusTextures = null;
    searchStatusHit = null;
    resolvedRailGeometry = null;
    resolvedGridLayout = null;
    layoutGuideField = new SpatialCardLayoutGuideField();
    layoutTransitionVisual = null;
    spatialGridHealth = { available: true, retryable: true, state: 'ready', revision: 0, attemptRevision: 0, reason: 'module-ready', error: null };
    style;
    raycaster = new THREE.Raycaster();
    cards = [];
    activeSectionDeck = null;
    warmSectionDeck = null;
    pendingSectionDeck = null;
    sharedCardGeometry = null;
    aquaGlassAuthority = null;
    accessibilityAccentAuthority = null;
    workspaceHeightCommittedY = 0;
    workspaceHeightPreviewY = 0;
    workspaceHeightMinY = -0.42;
    workspaceHeightMaxY = 0.30;
    pickTargetsScratch = [];
    pickHitsScratch = [];
    visibleRuntimeIndices = [];
    visibleCardsCache = [];
    visibleOrdinalByRuntimeIndex = [];
    visibleCardCacheDirty = true;
    visibleCardCacheRevision = 0;
    semanticHoverBySource = new Map();
    semanticHoverDirty = true;
    miniSpotlightTargetCache = { cardIndex: -1, source: 'rail-center', cardObject: null, cardFrame: null };
    renderer = null;
    xrSession = null;
    xrControllers = { 0: null, 1: null };
    onEvent;
    requestFiniteFrameWork;
    baseRailRadius;
    baseGridStrideX;
    baseGridStrideY;
    baseTransitionSharpness;
    developerRailScale = XR_DEVELOPER_LAYOUT_BASELINE.railScale;
    developerRailSpacing = XR_DEVELOPER_LAYOUT_BASELINE.railSpacing;
    developerGridScale = XR_DEVELOPER_LAYOUT_BASELINE.gridScale;
    developerGridGapX = XR_DEVELOPER_LAYOUT_BASELINE.gridGapX;
    developerGridGapY = XR_DEVELOPER_LAYOUT_BASELINE.gridGapY;
    normalRailCardScaleMultiplier = XR_DEVELOPER_LAYOUT_BASELINE.normalCardScale;
    railVisualDampingStrength = XR_DEVELOPER_LAYOUT_BASELINE.railVisualDamping;
    railConstraintDampingStrength = XR_DEVELOPER_LAYOUT_BASELINE.railConstraintDamping;
    layoutMode;
    // Pass 69.16: dirty flag so the per-frame update() does not re-run the full
    // layout-target recomputation (filter + per-card trig/lookAt/matrix) when
    // nothing that affects targets changed. Every explicit mutator that affects
    // layout (setLayoutMode/transitionTo/reveal/hide) sets this and rebuilds; the
    // per-frame interpolation toward targets still runs every frame in animateCards.
    layoutTargetsDirty = true;
    poseState = "stationary";
    sizeState = "mini";
    shapeMode = "curved";
    ownershipActive = true;
    interactionRegistrationActive = true;
    transitionIntent = "none";
    focusedIndex = 0;
    gridFocusIndex = 0;
    spotlightIndex = 0;
    activeIndex = -1;
    expandedIndex = -1;
    inputLocked = false;
    xrInputLocked = false;
    directionalHoverSuppressed = false;
    bootAnimation = 0;
    lastRoute = "";
    disposed = false;
    lastActivationSignature = "";
    lastActivationAtMs = 0;
    selectListener = null;
    endListener = null;
    inputSourcesListener = null;
    constructor(options = {}) {
        super();
        this.name = "SpatialCardRailXR";
        this.style = { ...DEFAULT_STYLE, ...(options.style ?? {}) };
        this.layoutMode = options.layoutMode ?? "rail";
        this.onEvent = options.onEvent;
        this.requestFiniteFrameWork = options.requestFiniteFrameWork ?? (() => { });
        this.aquaGlassAuthority = new XRSpatialCardRailAquaGlassAuthority({
            requestFiniteFrameWork: (reason) => this.requestFiniteFrameWork(reason),
        });
        this.accessibilityAccentAuthority = new XRCardRailAccessibilityAccentAuthority({ scope: 'spatial-card-rail' });
        this.baseRailRadius = this.style.railRadius;
        this.baseGridStrideX = this.style.gridStrideX;
        this.baseGridStrideY = this.style.gridStrideY;
        this.baseTransitionSharpness = this.style.transitionSharpness;
        // PASS69.460: one constrained Y-only transform sits above the existing
        // railRoot. railRoot keeps its authored local pose/scale authority exactly
        // as before; seated/standing adjustment moves the complete Spatial
        // workspace without rewriting card/search/keyboard child coordinates.
        this.workspaceHeightRoot.name = "SpatialCardRailWorkspaceHeightRoot";
        this.workspaceHeightRoot.position.set(0, 0, 0);
        this.workspaceHeightRoot.quaternion.identity();
        this.workspaceHeightRoot.scale.setScalar(1);
        this.add(this.workspaceHeightRoot);
        this.workspaceHeightRoot.add(this.railRoot);
        this.railRoot.add(this.cardsRoot);
        this.railRoot.add(this.hitsRoot);
        this.railRoot.add(this.fxRoot);
        this.railRoot.add(this.presentationHitsRoot);
        this.presentationHitsRoot.name = "SpatialCardRailPresentationHits";
        this.railRoot.position.set(0, this.style.railHeightOffset, -this.style.railForwardDistance);
        this.railRoot.rotation.x = this.style.railPitchRadians;
        this.createSearchStatusPresentation();
        if (options.items?.length) {
            this.transitionTo(options.items, this.layoutMode);
        }
    }
    markVisibleCardCacheDirty(reason = "visible-card-set-mutated") {
        this.visibleCardCacheDirty = true;
        this.userData.jamosXRVisibleCardCacheDirtyReason = reason;
    }
    refreshVisibleCardCache(reason = "visible-card-cache-refresh") {
        const indices = this.visibleRuntimeIndices;
        const visibleCards = this.visibleCardsCache;
        const ordinalByIndex = this.visibleOrdinalByRuntimeIndex;
        indices.length = 0;
        visibleCards.length = 0;
        ordinalByIndex.length = this.cards.length;
        ordinalByIndex.fill(-1);
        for (let i = 0; i < this.cards.length; i += 1) {
            const card = this.cards[i];
            if (card.hidden)
                continue;
            ordinalByIndex[i] = indices.length;
            indices.push(i);
            visibleCards.push(card);
        }
        this.visibleCardCacheDirty = false;
        this.visibleCardCacheRevision += 1;
        this.userData.jamosXRVisibleCardCache = {
            revision: this.visibleCardCacheRevision,
            count: indices.length,
            reason,
            policy: 'event-bound-visible-card-cache-no-frame-filter-allocation',
        };
        return visibleCards;
    }
    ensureVisibleCardCache(reason = "visible-card-cache-read") {
        if (this.visibleCardCacheDirty)
            this.refreshVisibleCardCache(reason);
        return this.visibleCardsCache;
    }
    getVisibleRuntimeIndicesCache(reason = "visible-card-index-read") {
        this.ensureVisibleCardCache(reason);
        return this.visibleRuntimeIndices;
    }
    markSpatialGridAvailable(reason = "spatial-grid-ready") {
        if (this.disposed)
            return this.getSpatialGridHealthSnapshot();
        const wasAvailable = this.spatialGridHealth.available === true;
        this.spatialGridHealth = {
            available: true,
            retryable: true,
            state: 'ready',
            revision: Number(this.spatialGridHealth.revision || 0) + 1,
            attemptRevision: Number(this.spatialGridHealth.attemptRevision || 0),
            reason: String(reason),
            error: null,
        };
        this.userData.jamosXRSpatialGridHealth = this.getSpatialGridHealthSnapshot();
        if (!wasAvailable)
            this.emit({ type: 'spatial-grid-capability-changed', available: true, reason: String(reason), error: null });
        return this.getSpatialGridHealthSnapshot();
    }
    beginSpatialGridExplicitAttempt(reason = "explicit-grid-request") {
        if (this.disposed)
            return this.getSpatialGridHealthSnapshot();
        const wasAvailable = this.spatialGridHealth.available === true;
        this.spatialGridHealth = {
            available: true,
            retryable: true,
            state: 'attempting',
            revision: Number(this.spatialGridHealth.revision || 0) + 1,
            attemptRevision: Number(this.spatialGridHealth.attemptRevision || 0) + 1,
            reason: String(reason),
            error: null,
        };
        this.userData.jamosXRSpatialGridHealth = this.getSpatialGridHealthSnapshot();
        if (!wasAvailable)
            this.emit({ type: 'spatial-grid-capability-changed', available: true, retryable: true, state: 'attempting', reason: String(reason), error: null });
        return this.getSpatialGridHealthSnapshot();
    }
    markSpatialGridUnavailable(reason = "spatial-grid-failure", error = null) {
        const message = String(error?.message ?? error ?? '');
        this.spatialGridHealth = {
            available: false,
            retryable: !this.disposed,
            state: 'fallback-ready',
            revision: Number(this.spatialGridHealth.revision || 0) + 1,
            attemptRevision: Number(this.spatialGridHealth.attemptRevision || 0),
            reason: String(reason),
            error: message || null,
        };
        this.layoutTransitionVisual = null;
        this.userData.jamosXRSpatialGridHealth = this.getSpatialGridHealthSnapshot();
        this.syncCardInteractionTargetGate(`grid-unavailable:${reason}`);
        this.emit({ type: 'spatial-grid-capability-changed', available: false, retryable: !this.disposed, reason: String(reason), error: message || null });
        return this.getSpatialGridHealthSnapshot();
    }
    getSpatialGridHealthSnapshot() {
        return Object.freeze({
            available: this.spatialGridHealth.available === true && !this.disposed,
            retryable: this.spatialGridHealth.retryable !== false && !this.disposed,
            state: this.disposed ? 'disposed' : String(this.spatialGridHealth.state || 'ready'),
            revision: Number(this.spatialGridHealth.revision || 0),
            attemptRevision: Number(this.spatialGridHealth.attemptRevision || 0),
            reason: String(this.spatialGridHealth.reason || ''),
            error: this.spatialGridHealth.error ?? null,
            policy: 'recoverable-per-request-grid-capability-with-immersive-fallback-only-for-the-failed-attempt',
        });
    }
    isCardInteractionGateOpen() {
        return this.visible
            && this.ownershipActive
            && this.interactionRegistrationActive
            && !this.layoutTransitionVisual
            && this.presentationInteractionLease.kind === SPATIAL_RAIL_PRESENTATION_LEASE_KIND.NONE
            && !this.inputLocked
            && !this.xrInputLocked
            && !this.disposed;
    }
    syncCardInteractionTargetGate(reason = "interaction-gate-sync") {
        const enabled = this.isCardInteractionGateOpen();
        // PASS69.439: CPU hit surfaces sleep while interaction is intentionally
        // gated (search convergence/unstack + Rail/Grid morph). Synchronize them
        // once before the semantic bridge can target them again.
        if (enabled)
            this.flushDeferredHitSurfaces();
        let changed = 0;
        batchXRInteractionTargetMutation(`spatial-card-rail:${reason}`, () => {
            for (const card of this.cards) {
                const targets = [card.hitTarget, card.folderCloseHit];
                for (const action of card.actionRuntimes)
                    targets.push(action.hit);
                for (const target of targets) {
                    if (!target?.userData || target.userData.jamosXRInputActive === enabled)
                        continue;
                    target.userData.jamosXRInputActive = enabled;
                    changed += 1;
                    notifyXRInteractionTargetStateChanged(target, `PASS69.433:${reason}:${enabled ? 'enabled' : 'disabled'}`);
                }
            }
        });
        this.userData.jamosXRSpatialCardInteractionGate = {
            enabled,
            changed,
            reason,
            policy: 'persistent-hit-targets-gated-not-unregistered-or-recreated',
        };
        return enabled;
    }
    updateCardHitSurfaceConformance(card) {
        if (!card?.hitTarget?.geometry || !card.hitBasePositions || !card.surfaceConformance)
            return false;
        const changed = updateSpatialCardHitSurfaceConformance(
            card.hitTarget.geometry,
            card.hitBasePositions,
            card.surfaceConformance,
        );
        card.hitSurfaceDirty = false;
        return changed;
    }
    flushDeferredHitSurfaces() {
        for (const card of this.cards) {
            if (!card?.hitSurfaceDirty)
                continue;
            this.updateCardHitSurfaceConformance(card);
        }
    }
    getInteractiveRoots() {
        if (!this.visible || !this.ownershipActive || this.layoutTransitionVisual)
            return [];
        const roots = [];
        if (this.interactionRegistrationActive && this.presentationInteractionLease.kind === SPATIAL_RAIL_PRESENTATION_LEASE_KIND.NONE)
            roots.push(this.hitsRoot);
        if (SPATIAL_RAIL_SEARCH_KINDS.has(this.motionMachine.getState().kind) && this.searchStatusHit?.visible)
            roots.push(this.presentationHitsRoot);
        return roots;
    }
    createSearchStatusPresentation() {
        const shell = createNeonShell(this.style, {
            id: "spatial-search-status",
            opacity: 0.16,
            plateTint: 0x03141f,
            accentColor: 0x35d9ff,
            innerStroke: 0xe9fbff,
            outerStroke: 0x35d9ff,
            glowColor: 0x35d9ff,
        }, this.getSharedCardGeometry());
        const root = new THREE.Group();
        root.name = "SpatialCardRailSearchStatusCard";
        root.userData.jamosXRSpatialSearchStatusCard = true;
        root.add(shell.root);
        const searchingTexture = createSpatialSearchStatusTexture("Searching…");
        const noMatchTexture = createSpatialSearchStatusTexture("No match");
        this.searchStatusTextures = Object.freeze({ searching: searchingTexture, noMatch: noMatchTexture });
        const textMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(this.style.cardWidth * 0.76, this.style.cardHeight * 0.42, 12, 1),
            new THREE.MeshBasicMaterial({
                map: searchingTexture,
                transparent: true,
                depthWrite: false,
                toneMapped: false,
                side: THREE.DoubleSide,
            }),
        );
        textMesh.position.z = 0.012;
        root.add(textMesh);
        root.visible = false;
        this.fxRoot.add(root);
        const hit = new THREE.Mesh(
            new THREE.BoxGeometry(this.style.cardWidth, this.style.cardHeight, this.style.cardHitDepth),
            new THREE.MeshBasicMaterial({ visible: false }),
        );
        hit.name = "SpatialCardRailSearchStatusBlocker";
        hit.visible = false;
        hit.layers.set(XR_INTERACTION_LAYER);
        this.presentationHitsRoot.add(hit);
        attachXRInteractionTarget(hit, {
            id: "spatial-card-rail-search-status-blocker",
            kind: "spatial-card-rail-search-status",
            object: hit,
            root: this.presentationHitsRoot,
            layer: "spatial-card-rail:presentation-status",
            blocksRaycastBehind: true,
            acceptedModalities: ["controller"],
            acceptedInteractionTypes: ["ray-hover", "trigger-press"],
        });
        this.searchStatusRoot = root;
        this.searchStatusTextMesh = textMesh;
        this.searchStatusTextTexture = searchingTexture;
        this.searchStatusHit = hit;
        this.updateSearchStatusPose();
    }
    setSearchStatusPresentation(kind, textStage = 3) {
        const normalizedKind = SPATIAL_RAIL_STATUS_KIND_SET.has(kind) ? kind : SPATIAL_RAIL_STATUS_KIND.HIDDEN;
        const normalizedStage = normalizedKind === SPATIAL_RAIL_STATUS_KIND.SEARCHING
            ? THREE.MathUtils.clamp(Math.round(Number(textStage) || 0), 0, 3)
            : -1;
        const current = this.searchStatusPresentation;
        if (current.kind === normalizedKind && current.textStage === normalizedStage)
            return;
        this.searchStatusPresentation = Object.freeze({ kind: normalizedKind, textStage: normalizedStage });
        const material = this.searchStatusTextMesh?.material;
        if (material) {
            const nextTexture = normalizedKind === SPATIAL_RAIL_STATUS_KIND.NO_MATCH
                ? this.searchStatusTextures?.noMatch
                : this.searchStatusTextures?.searching;
            if (nextTexture && material.map !== nextTexture) {
                material.map = nextTexture;
                material.needsUpdate = true;
            }
            this.searchStatusTextTexture = nextTexture ?? this.searchStatusTextTexture;
        }
        if (this.searchStatusRoot)
            this.searchStatusRoot.visible = normalizedKind !== SPATIAL_RAIL_STATUS_KIND.HIDDEN;
        this.updateSearchStatusPose();
    }
    updateSearchStatusPose() {
        if (!this.searchStatusRoot || !this.searchStatusHit)
            return;
        const geometry = this.resolvedRailGeometry ?? resolveSpatialCardRailTrackGeometry(this.style, Math.max(1, this.getVisibleCardCount()), { projectsOnly: false });
        writeSpatialCardRailPoseAtTrackPositionInto(
            this.searchStatusRoot.position,
            this.searchStatusRoot.quaternion,
            0,
            geometry,
            { depthOffset: SPATIAL_RAIL_MOTION_TUNING.searchStatusFrontOffsetMeters },
        );
        const statusScale = Math.max(0.01, Number(geometry?.cardScale) || Number(this.style.railCardPresentationScale) || 1);
        this.searchStatusRoot.scale.setScalar(statusScale * 1.02);
        this.searchStatusHit.position.copy(this.searchStatusRoot.position);
        this.searchStatusHit.quaternion.copy(this.searchStatusRoot.quaternion);
        this.searchStatusHit.scale.copy(this.searchStatusRoot.scale);
        this.searchStatusHit.visible = SPATIAL_RAIL_SEARCH_KINDS.has(this.motionMachine.getState().kind);
    }
    acquirePresentationInteractionLease(state) {
        const revision = Number(state?.revision) || 0;
        this.presentationInteractionLease = Object.freeze({ kind: SPATIAL_RAIL_PRESENTATION_LEASE_KIND.MOTION, revision });
        this.clearXRHover();
        this.syncCardInteractionTargetGate(`presentation-lease-acquired:${revision}`);
    }
    releasePresentationInteractionLease(revision) {
        const lease = this.presentationInteractionLease;
        if (lease.kind === SPATIAL_RAIL_PRESENTATION_LEASE_KIND.NONE)
            return;
        if (Number.isFinite(Number(revision)) && Number(revision) !== lease.revision)
            return;
        this.presentationInteractionLease = Object.freeze({ kind: SPATIAL_RAIL_PRESENTATION_LEASE_KIND.NONE, revision: lease.revision });
        this.syncCardInteractionTargetGate(`presentation-lease-released:${lease.revision}`);
    }
    requestNavigationTransition(options = {}) {
        if (this.layoutMode !== "rail" || !this.visible || !this.ownershipActive)
            return false;
        const result = this.dispatchPresentationMotionEvent({
            type: SPATIAL_RAIL_MOTION_EVENT.NAVIGATION_REQUESTED,
            activeRoute: String(options.activeRoute ?? this.lastRoute ?? ""),
            targetRoute: String(options.targetRoute ?? ""),
            source: String(options.source ?? "spatial-navigation"),
            itemIndex: Number.isInteger(options.itemIndex) ? options.itemIndex : -1,
        });
        return result.accepted;
    }
    canHandleSearchPresentationEvent(event = {}) {
        return this.layoutMode === "rail"
            && this.visible
            && this.ownershipActive
            && !!event?.type
            && this.motionMachine.canDispatch(event.type);
    }
    handleSearchPresentationEvent(event = {}, activeRoute = this.lastRoute) {
        if (!this.canHandleSearchPresentationEvent(event))
            return Object.freeze({ accepted: false, reason: "presentation-unavailable" });
        return this.dispatchPresentationMotionEvent({
            ...event,
            activeRoute: String(activeRoute ?? this.lastRoute ?? ""),
            restoreIndex: this.focusedIndex,
            restoreEntryId: this.cards[this.focusedIndex]?.spec?.id ?? "restore-current",
        });
    }
    getPresentationRouteExpectation() {
        return this.motionMachine.getRouteExpectation();
    }
    isNavigationPresentationActive() {
        return this.motionMachine.isNavigationOwned();
    }
    notifyPresentationRouteReady(route, identity = {}) {
        const expectation = this.motionMachine.getRouteExpectation();
        const revision = Number(identity.revision);
        if (!expectation || !Number.isFinite(revision) || revision <= 0)
            return false;
        if (revision !== Number(expectation.revision))
            return false;
        if (String(route ?? "") !== String(expectation.route ?? ""))
            return false;
        const result = this.dispatchPresentationMotionEvent({
            type: SPATIAL_RAIL_MOTION_EVENT.ROUTE_READY,
            route: String(route ?? ""),
            revision,
            searchTransactionRevision: Number(identity.searchTransactionRevision) || 0,
        });
        return result.accepted;
    }
    cancelPresentationMotion(reason = "cancel") {
        const result = this.dispatchPresentationMotionEvent({
            type: SPATIAL_RAIL_MOTION_EVENT.CANCEL,
            reason: String(reason),
            activeRoute: String(this.lastRoute ?? ""),
            restoreIndex: this.focusedIndex,
            restoreEntryId: this.cards[this.focusedIndex]?.spec?.id ?? "restore-current",
        });
        return result.accepted;
    }
    dispatchPresentationMotionEvent(event = {}) {
        const previous = this.motionMachine.getState();
        const result = this.motionMachine.dispatch(event);
        if (!result.accepted)
            return result;
        const next = result.nextState;
        const presentationIdentityChanged = next.kind !== previous.kind || next.revision !== previous.revision;
        if (presentationIdentityChanged) {
            const adopter = SPATIAL_RAIL_STATE_ADOPT_STRATEGIES[next.kind];
            if (typeof adopter === "function")
                adopter(this, next, event, previous);
        }
        else if (next.kind === SPATIAL_RAIL_MOTION_KIND.SEARCH_CONVERGING) {
            this.setSearchStatusPresentation(
                next.holdKind === SPATIAL_RAIL_MOTION_KIND.SEARCH_NO_MATCH ? SPATIAL_RAIL_STATUS_KIND.NO_MATCH : SPATIAL_RAIL_STATUS_KIND.SEARCHING,
                this.searchStatusPresentation.textStage < 0 ? 0 : this.searchStatusPresentation.textStage,
            );
        }
        for (const effect of result.effects) {
            this.emit({
                type: "spatial-motion-effect",
                effect,
                motionState: next,
            });
        }
        this.updateSearchStatusPose();
        return result;
    }
    adoptSteadyPresentationState(state, _event, previous) {
        this.motionVisual = null;
        this.setSearchStatusPresentation(SPATIAL_RAIL_STATUS_KIND.HIDDEN);
        for (const card of this.cards) {
            card.presentationTrackPosition = card.settledTrackPosition;
            card.surfaceTrackPosition = card.settledTrackPosition;
            card.presentationVisibility = card.hidden ? 0 : 1;
            card.presentationPosition.copy(card.settledPosition);
            card.presentationQuaternion.copy(card.settledQuaternion);
        }
        this.releasePresentationInteractionLease(previous?.revision);
        this.updateSearchStatusPose();
    }
    adoptAnimatedPresentationState(state) {
        this.acquirePresentationInteractionLease(state);
        this.setSearchStatusPresentation(SPATIAL_RAIL_STATUS_KIND.HIDDEN);
        this.startMotionVisual(state);
    }
    adoptAwaitingRoutePresentationState(state) {
        this.acquirePresentationInteractionLease(state);
        this.motionVisual = null;
        this.setSearchStatusPresentation(SPATIAL_RAIL_STATUS_KIND.HIDDEN);
    }
    adoptSearchConvergingPresentationState(state) {
        this.acquirePresentationInteractionLease(state);
        this.setSearchStatusPresentation(
            state.holdKind === SPATIAL_RAIL_MOTION_KIND.SEARCH_NO_MATCH ? SPATIAL_RAIL_STATUS_KIND.NO_MATCH : SPATIAL_RAIL_STATUS_KIND.SEARCHING,
            0,
        );
        this.startMotionVisual(state);
    }
    adoptSearchHoldPresentationState(state) {
        this.acquirePresentationInteractionLease(state);
        this.motionVisual = null;
        for (const card of this.cards)
            if (!card.hidden)
                card.presentationVisibility = 0;
        this.setSearchStatusPresentation(SPATIAL_RAIL_STATUS_KIND.SEARCHING, 3);
    }
    adoptSearchNoMatchPresentationState(state) {
        this.acquirePresentationInteractionLease(state);
        this.motionVisual = null;
        for (const card of this.cards)
            if (!card.hidden)
                card.presentationVisibility = 0;
        this.setSearchStatusPresentation(SPATIAL_RAIL_STATUS_KIND.NO_MATCH);
    }
    adoptSearchAwaitingRoutePresentationState(state) {
        this.acquirePresentationInteractionLease(state);
        this.motionVisual = null;
        this.setSearchStatusPresentation(SPATIAL_RAIL_STATUS_KIND.HIDDEN);
    }
    adoptSearchUnstackingPresentationState(state) {
        this.acquirePresentationInteractionLease(state);
        this.setSearchStatusPresentation(SPATIAL_RAIL_STATUS_KIND.HIDDEN);
        const targetIndex = THREE.MathUtils.clamp(Number(state.target?.cardIndex) || 0, 0, Math.max(0, this.cards.length - 1));
        for (const card of this.cards) {
            if (card.hidden)
                continue;
            card.presentationVisibility = card.runtimeIndex === targetIndex ? 1 : 0;
        }
        this.startMotionVisual(state);
    }
    adoptSearchSettledPresentationState(state, _event, previous) {
        this.motionVisual = null;
        this.setSearchStatusPresentation(SPATIAL_RAIL_STATUS_KIND.HIDDEN);
        for (const card of this.cards) {
            if (card.hidden)
                continue;
            this.applyPresentationPose(card, card.settledTrackPosition, 1);
        }
        this.releasePresentationInteractionLease(previous?.revision);
        this.updateSearchStatusPose();
    }
    startMotionVisual(state) {
        if (!SPATIAL_RAIL_ANIMATED_KINDS.has(state.kind)) {
            this.motionVisual = null;
            return;
        }
        const sourceTrackPositions = this.cards.map((card) => Number(card.presentationTrackPosition) || 0);
        const sourcePresentationVisibility = this.cards.map((card) => Number(card.presentationVisibility) > 0 ? 1 : 0);
        const durationByKind = {
            [SPATIAL_RAIL_MOTION_KIND.NAV_STACKING]: SPATIAL_RAIL_MOTION_TUNING.navigationStackSeconds,
            [SPATIAL_RAIL_MOTION_KIND.NAV_UNSTACKING]: SPATIAL_RAIL_MOTION_TUNING.navigationUnstackSeconds,
            [SPATIAL_RAIL_MOTION_KIND.SEARCH_CONVERGING]: SPATIAL_RAIL_MOTION_TUNING.searchConvergeSeconds,
            [SPATIAL_RAIL_MOTION_KIND.SEARCH_UNSTACKING]: SPATIAL_RAIL_MOTION_TUNING.searchUnstackSeconds,
        };
        this.motionVisual = {
            kind: state.kind,
            revision: state.revision,
            elapsed: 0,
            duration: durationByKind[state.kind],
            sourceTrackPositions,
            sourcePresentationVisibility,
            targetIndex: Number.isInteger(state.target?.cardIndex) ? state.target.cardIndex : this.focusedIndex,
            queryRevision: Number(state.queryRevision) || 0,
            purpose: String(state.purpose ?? ""),
        };
        try { this.requestFiniteFrameWork(`spatial-arc-track-motion:${state.kind}:${state.revision}`); }
        catch { }
    }
    seedCardsForCurrentPresentationState() {
        if (this.layoutMode !== "rail" || !this.cards.length)
            return;
        const state = this.motionMachine.getState();
        const visible = this.ensureVisibleCardCache('visible-card-consumer');
        if (!visible.length)
            return;
        if (state.kind === SPATIAL_RAIL_MOTION_KIND.NAV_AWAITING_ROUTE) {
            const anchorTrackPosition = visible[0]?.settledTrackPosition ?? 0;
            for (let ordinal = 0; ordinal < visible.length; ordinal += 1)
                this.applyPresentationPose(visible[ordinal], anchorTrackPosition, ordinal === 0 ? 1 : 0);
            return;
        }
        if (SPATIAL_RAIL_CENTER_STACK_KINDS.has(state.kind)) {
            const targetIndex = Number.isInteger(state.target?.cardIndex) ? state.target.cardIndex : -1;
            const showDestinationTarget = state.kind === SPATIAL_RAIL_MOTION_KIND.SEARCH_AWAITING_ROUTE && targetIndex >= 0;
            for (const card of visible)
                this.applyPresentationPose(card, 0, showDestinationTarget && card.runtimeIndex === targetIndex ? 1 : 0);
            return;
        }
        if (state.kind === SPATIAL_RAIL_MOTION_KIND.SEARCH_SETTLED) {
            for (const card of visible)
                this.applyPresentationPose(card, card.settledTrackPosition, 1);
        }
    }
    samplePresentationMotion(dt) {
        const visual = this.motionVisual;
        if (!visual)
            return;
        const state = this.motionMachine.getState();
        if (visual.revision !== state.revision || visual.kind !== state.kind) {
            this.motionVisual = null;
            return;
        }
        visual.elapsed += Math.max(0, Number(dt) || 0);
        const sampler = SPATIAL_RAIL_MOTION_SAMPLERS[visual.kind];
        const complete = typeof sampler === "function" ? sampler(this, visual) : true;
        if (!complete)
            return;
        this.motionVisual = null;
        this.dispatchPresentationMotionEvent({
            type: SPATIAL_RAIL_MOTION_EVENT.ANIMATION_COMPLETE,
            revision: visual.revision,
        });
    }
    sampleNavigationStack(visual) {
        const visible = this.ensureVisibleCardCache('visible-card-consumer');
        if (!visible.length)
            return true;
        const maxOrdinal = Math.max(0, visible.length - 1);
        const anchorTrackPosition = visible[0].settledTrackPosition;
        let complete = true;
        for (let ordinal = 0; ordinal < visible.length; ordinal += 1) {
            const card = visible[ordinal];
            const delay = (maxOrdinal - ordinal) * SPATIAL_RAIL_MOTION_TUNING.navigationStaggerSeconds;
            const t = resolveSpatialRailMotionProgress(visual.elapsed, visual.duration, delay);
            const eased = easeSpatialRailInOut(t);
            const trackPosition = THREE.MathUtils.lerp(
                visual.sourceTrackPositions[card.runtimeIndex] ?? card.presentationTrackPosition,
                anchorTrackPosition,
                eased,
            );
            const sourceVisible = visual.sourcePresentationVisibility[card.runtimeIndex] ?? 1;
            const presentationVisible = ordinal === 0 ? 1 : (t < 0.985 ? sourceVisible : 0);
            this.applyPresentationPose(card, trackPosition, presentationVisible);
            complete = complete && t >= 1;
        }
        return complete;
    }
    sampleNavigationUnstack(visual) {
        const visible = this.ensureVisibleCardCache('visible-card-consumer');
        let complete = true;
        for (let ordinal = 0; ordinal < visible.length; ordinal += 1) {
            const card = visible[ordinal];
            const delay = ordinal * SPATIAL_RAIL_MOTION_TUNING.navigationStaggerSeconds;
            const t = resolveSpatialRailMotionProgress(visual.elapsed, visual.duration, delay);
            const eased = easeSpatialRailOut(t);
            const trackPosition = THREE.MathUtils.lerp(
                visual.sourceTrackPositions[card.runtimeIndex] ?? card.presentationTrackPosition,
                card.settledTrackPosition,
                eased,
            );
            const sourceVisible = visual.sourcePresentationVisibility[card.runtimeIndex] ?? 0;
            const presentationVisible = ordinal === 0 || t > 0.001 ? 1 : sourceVisible;
            this.applyPresentationPose(card, trackPosition, presentationVisible);
            complete = complete && t >= 1;
        }
        return complete;
    }
    sampleSearchConverge(visual) {
        const visible = this.ensureVisibleCardCache('visible-card-consumer');
        if (!visible.length)
            return true;
        const midpoint = (visible.length - 1) * 0.5;
        const maxDistance = Math.max(0.5, midpoint);
        let complete = true;
        for (let ordinal = 0; ordinal < visible.length; ordinal += 1) {
            const card = visible[ordinal];
            const distance = Math.abs(ordinal - midpoint);
            const delay = (maxDistance - distance) * SPATIAL_RAIL_MOTION_TUNING.searchStaggerSeconds;
            const t = resolveSpatialRailMotionProgress(visual.elapsed, visual.duration, delay);
            const eased = easeSpatialRailInOut(t);
            const trackPosition = THREE.MathUtils.lerp(
                visual.sourceTrackPositions[card.runtimeIndex] ?? card.presentationTrackPosition,
                0,
                eased,
            );
            const sourceVisible = visual.sourcePresentationVisibility[card.runtimeIndex] ?? 1;
            const presentationVisible = t < 0.985 ? sourceVisible : 0;
            this.applyPresentationPose(card, trackPosition, presentationVisible);
            complete = complete && t >= 1;
        }
        const state = this.motionMachine.getState();
        if (state.holdKind !== SPATIAL_RAIL_MOTION_KIND.SEARCH_NO_MATCH) {
            const stage = THREE.MathUtils.clamp(Math.floor((visual.elapsed / Math.max(0.001, visual.duration)) * 4), 0, 3);
            this.setSearchStatusPresentation(SPATIAL_RAIL_STATUS_KIND.SEARCHING, stage);
        }
        return complete;
    }
    sampleSearchUnstack(visual) {
        const visible = this.ensureVisibleCardCache('visible-card-consumer');
        if (!visible.length)
            return true;
        const targetIndex = THREE.MathUtils.clamp(visual.targetIndex, 0, this.cards.length - 1);
        let complete = true;
        for (const card of visible) {
            const semanticDistance = Math.abs(card.runtimeIndex - targetIndex);
            const delay = semanticDistance * SPATIAL_RAIL_MOTION_TUNING.searchStaggerSeconds;
            const t = resolveSpatialRailMotionProgress(visual.elapsed, visual.duration, delay);
            const eased = easeSpatialRailOut(t);
            const trackPosition = THREE.MathUtils.lerp(
                visual.sourceTrackPositions[card.runtimeIndex] ?? card.presentationTrackPosition,
                card.settledTrackPosition,
                eased,
            );
            const sourceVisible = visual.sourcePresentationVisibility[card.runtimeIndex] ?? 0;
            const presentationVisible = semanticDistance === 0 || t > 0.001 ? 1 : sourceVisible;
            this.applyPresentationPose(card, trackPosition, presentationVisible);
            complete = complete && t >= 1;
        }
        return complete;
    }
    applyPresentationPose(card, trackPosition, presentationVisibility = card.presentationVisibility) {
        card.presentationTrackPosition = Number(trackPosition) || 0;
        card.surfaceTrackPosition = card.presentationTrackPosition;
        card.presentationVisibility = presentationVisibility > 0 ? 1 : 0;
        writeSpatialCardRailPoseAtTrackPositionInto(
            card.presentationPosition,
            card.presentationQuaternion,
            card.presentationTrackPosition,
            this.resolvedRailGeometry,
            _FRONTAL_RAIL_POSE_OPTIONS,
        );
    }
    getSearchGlyphMorph() {
        const state = this.motionMachine.getState();
        const visual = this.motionVisual;
        if (state.kind === SPATIAL_RAIL_MOTION_KIND.SEARCH_CONVERGING) {
            const progress = visual ? THREE.MathUtils.clamp(visual.elapsed / Math.max(0.001, visual.duration), 0, 1) : 1;
            return THREE.MathUtils.smoothstep(progress, 0.18, 0.82);
        }
        if (state.kind === SPATIAL_RAIL_MOTION_KIND.SEARCH_HOLD
            || state.kind === SPATIAL_RAIL_MOTION_KIND.SEARCH_NO_MATCH
            || state.kind === SPATIAL_RAIL_MOTION_KIND.SEARCH_AWAITING_ROUTE)
            return 1;
        if (state.kind === SPATIAL_RAIL_MOTION_KIND.SEARCH_UNSTACKING) {
            const progress = visual ? THREE.MathUtils.clamp(visual.elapsed / Math.max(0.001, visual.duration), 0, 1) : 1;
            return 1 - THREE.MathUtils.smoothstep(progress, 0.08, 0.72);
        }
        return 0;
    }
    getPresentationDiagnostics() {
        return {
            state: this.motionMachine.getState(),
            visual: this.motionVisual ? {
                kind: this.motionVisual.kind,
                revision: this.motionVisual.revision,
                elapsed: this.motionVisual.elapsed,
                duration: this.motionVisual.duration,
                targetIndex: this.motionVisual.targetIndex,
                purpose: this.motionVisual.purpose,
            } : null,
            interactionLease: this.presentationInteractionLease,
            searchStatus: this.searchStatusPresentation,
            geometry: this.resolvedRailGeometry,
            policy: "pass69.437-track-conforming-rail-surfaces-persistent-guide-morph-flat-spatial-grid",
        };
    }
    attachXR(renderer) {
        this.renderer = renderer;
        this.xrControllers[0] = renderer.xr.getController(0);
        this.xrControllers[1] = renderer.xr.getController(1);
        const session = renderer.xr.getSession();
        if (session)
            this.bindSession(session);
    }
    refreshXRBindings() {
        if (!this.renderer)
            return;
        this.xrControllers[0] = this.renderer.xr.getController(0);
        this.xrControllers[1] = this.renderer.xr.getController(1);
        const session = this.renderer.xr.getSession();
        if (session !== this.xrSession) {
            this.unbindSession();
            if (session)
                this.bindSession(session);
        }
    }
    detachXR() {
        this.unbindSession();
        this.xrControllers[0] = null;
        this.xrControllers[1] = null;
        this.renderer = null;
        this.clearXRHover();
    }
    setLayoutMode(mode, options = {}) {
        const nextMode = mode === "grid" ? "grid" : "rail";
        const explicitGridRequest = nextMode === 'grid' && options?.explicitRequest === true;
        const emitLayoutEvent = options?.emitLayoutEvent !== false;
        const requestReason = String(options?.reason || `layout-switch:${this.layoutMode}-to-${nextMode}`);
        const activeLayoutTransition = this.layoutTransitionVisual;
        if (activeLayoutTransition && activeLayoutTransition.toLayout === nextMode) {
            return Object.freeze({
                ...this.getLayoutTransitionSnapshot(),
                accepted: true,
                reason: 'layout-transition-already-active',
                gridHealth: this.getSpatialGridHealthSnapshot(),
            });
        }
        if (nextMode === 'grid' && explicitGridRequest)
            this.beginSpatialGridExplicitAttempt(requestReason);
        if (nextMode === 'grid' && !this.isSpatialGridAvailable()) {
            return Object.freeze({
                ...this.getLayoutTransitionSnapshot(),
                accepted: false,
                reason: 'spatial-grid-unavailable',
                retryable: !this.disposed,
                gridHealth: this.getSpatialGridHealthSnapshot(),
            });
        }
        if (this.layoutMode === nextMode) {
            // A repeated explicit Grid request is a recovery/reassert transaction.
            // Rebuild the dedicated Spatial Grid targets while the presenter is still
            // hidden behind the fallback, then publish readiness only after success.
            if (nextMode === 'grid' && explicitGridRequest) {
                try {
                    this.layoutTargetsDirty = true;
                    this.rebuildLayoutTargets();
                    for (const card of this.cards) {
                        card.presentationPosition.copy(card.settledPosition);
                        card.presentationQuaternion.copy(card.settledQuaternion);
                        card.presentationTrackPosition = card.settledTrackPosition ?? 0;
                        card.surfaceTrackPosition = card.presentationTrackPosition;
                        card.presentationVisibility = card.hidden ? 0 : 1;
                    }
                    this.markSpatialGridAvailable('same-grid-explicit-reassert-ready');
                    this.syncCardInteractionTargetGate('same-grid-explicit-reassert-ready');
                    return Object.freeze({
                        ...this.getLayoutTransitionSnapshot(),
                        accepted: true,
                        reasserted: true,
                        reason: 'same-grid-explicit-reassert-ready',
                        gridHealth: this.getSpatialGridHealthSnapshot(),
                    });
                }
                catch (error) {
                    this.markSpatialGridUnavailable('same-grid-explicit-reassert-failed', error);
                    return Object.freeze({
                        ...this.getLayoutTransitionSnapshot(),
                        accepted: false,
                        reason: 'same-grid-explicit-reassert-failed',
                        gridHealth: this.getSpatialGridHealthSnapshot(),
                    });
                }
            }
            return Object.freeze({
                ...this.getLayoutTransitionSnapshot(),
                accepted: true,
                reason: 'layout-already-active',
                gridHealth: this.getSpatialGridHealthSnapshot(),
            });
        }
        this.cancelPresentationMotion(requestReason);
        const previousMode = this.layoutMode;
        const preservedIndex = this.getSpotlightIndex();
        const previousRailGeometry = this.resolvedRailGeometry;
        const previousGridLayout = this.resolvedGridLayout;
        const sourceCards = this.cards.map((card, index) => ({
            index,
            position: card.presentationPosition.clone(),
            quaternion: card.presentationQuaternion.clone(),
            trackPosition: Number(card.surfaceTrackPosition ?? card.presentationTrackPosition) || 0,
        }));
        try {
            // Truthy pending marker prevents target rebuild from overwriting the source
            // presentation pose before the finite center-stack morph has been captured.
            // It also closes the persistent interaction gate before any card begins to move.
            this.layoutTransitionVisual = { pending: true, fromLayout: previousMode, toLayout: nextMode, preservedIndex };
            this.syncCardInteractionTargetGate(`layout-transition-start:${previousMode}-to-${nextMode}`);
            this.layoutMode = nextMode;
            this.layoutTargetsDirty = true;
            this.rebuildLayoutTargets();
            const targetCards = this.cards.map((card, index) => ({
                index,
                position: card.settledPosition.clone(),
                quaternion: card.settledQuaternion.clone(),
                trackPosition: Number(card.settledTrackPosition) || 0,
            }));
            const visibleRuntimeIndices = this.getVisibleRuntimeIndicesCache('layout-transition-stack');
            const visibleStackLayout = resolveSpatialCardCenterStackLayout(this.style, visibleRuntimeIndices.length, {
                centerZ: this.style.gridFrontZ,
            });
            const stackLayout = Object.freeze({
                ...visibleStackLayout,
                cells: Object.freeze(visibleStackLayout.cells.map((cell) => Object.freeze({
                    ...cell,
                    index: visibleRuntimeIndices[cell.index],
                }))),
            });
            this.layoutTransitionVisual = createSpatialCardLayoutTransitionSnapshot({
                fromLayout: previousMode,
                toLayout: nextMode,
                sourceCards,
                targetCards,
                stackLayout,
                preservedIndex,
            });
            this.layoutGuideField.beginTransition({
                fromLayout: previousMode,
                toLayout: nextMode,
                railGeometry: nextMode === 'rail' ? this.resolvedRailGeometry : previousRailGeometry,
                gridLayout: nextMode === 'grid' ? this.resolvedGridLayout : previousGridLayout,
                cardHeight: this.style.cardHeight,
            });
            this.userData.jamosXRSpatialLayoutGuideField = this.layoutGuideField.getDiagnosticSnapshot();
            this.gridFocusIndex = this.clampVisibleIndex(preservedIndex);
            this.focusedIndex = this.gridFocusIndex;
            this.spotlightIndex = this.focusedIndex;
            this.clearXRHover();
            if (nextMode === 'grid')
                this.markSpatialGridAvailable('layout-transition-prepared');
            if (emitLayoutEvent)
                this.emit({ type: "layout-changed", layoutMode: nextMode, cardIndex: this.focusedIndex, cardId: this.cards[this.focusedIndex]?.spec.id });
            try { this.requestFiniteFrameWork(`spatial-layout-transition:${previousMode}-to-${nextMode}`); } catch { }
            return Object.freeze({
                ...this.getLayoutTransitionSnapshot(),
                accepted: true,
                reason: 'layout-transition-prepared',
                gridHealth: this.getSpatialGridHealthSnapshot(),
            });
        }
        catch (error) {
            this.layoutTransitionVisual = null;
            if (nextMode === 'grid')
                this.markSpatialGridUnavailable('layout-transition-initialization-failed', error);
            this.layoutMode = previousMode;
            this.layoutTargetsDirty = true;
            try { this.rebuildLayoutTargets(); } catch { }
            if (previousMode === 'rail' && previousRailGeometry)
                this.layoutGuideField.configureRail({ geometry: previousRailGeometry, cardHeight: this.style.cardHeight });
            else if (previousMode === 'grid' && previousGridLayout)
                this.layoutGuideField.configureGrid({ layout: previousGridLayout });
            this.syncCardInteractionTargetGate(`layout-transition-failed:${previousMode}-to-${nextMode}`);
            return Object.freeze({
                ...this.getLayoutTransitionSnapshot(),
                accepted: false,
                reason: 'layout-transition-initialization-failed',
                gridHealth: this.getSpatialGridHealthSnapshot(),
            });
        }
    }
    getLayoutMode() {
        return this.layoutMode;
    }
    isSpatialGridAvailable() {
        return this.spatialGridHealth.available === true && !this.disposed;
    }
    getLayoutTransitionSnapshot() {
        const visual = this.layoutTransitionVisual;
        return Object.freeze({
            accepted: true,
            active: !!visual,
            fromLayout: visual?.fromLayout ?? this.layoutMode,
            toLayout: visual?.toLayout ?? this.layoutMode,
            preservedIndex: Number.isInteger(visual?.preservedIndex) ? visual.preservedIndex : this.getSpotlightIndex(),
            stackKind: visual?.stackKind ?? null,
            progress: visual?.pending ? 0 : getSpatialCardLayoutTransitionProgress(visual),
            policy: 'rail-grid-natural-center-stack-semantic-spotlight-preserved',
        });
    }
    sampleLayoutTransition(dt) {
        const visual = this.layoutTransitionVisual;
        if (!visual || visual.pending)
            return;
        try {
            advanceSpatialCardLayoutTransition(visual, dt);
            const progress = getSpatialCardLayoutTransitionProgress(visual);
            this.layoutGuideField.updateTransition(progress);
            this.userData.jamosXRSpatialGuideSurfaceMorph = this.layoutGuideField.surfaceMorph;
            for (let i = 0; i < this.cards.length; i += 1) {
                const card = this.cards[i];
                sampleSpatialCardLayoutTransitionInto(card.presentationPosition, card.presentationQuaternion, visual, i);
                card.presentationVisibility = card.hidden ? 0 : 1;
                card.presentationTrackPosition = 0;
                card.surfaceTrackPosition = resolveSpatialCardLayoutTransitionSurfaceTrackPosition(visual, i);
            }
        }
        catch (error) {
            const failedGridPath = visual.toLayout === 'grid' || visual.fromLayout === 'grid';
            this.layoutTransitionVisual = null;
            if (failedGridPath)
                this.markSpatialGridUnavailable('layout-transition-sampler-failed', error);
            if (this.layoutMode === 'rail' && this.resolvedRailGeometry)
                this.layoutGuideField.configureRail({ geometry: this.resolvedRailGeometry, cardHeight: this.style.cardHeight });
            else if (this.layoutMode === 'grid' && this.resolvedGridLayout)
                this.layoutGuideField.configureGrid({ layout: this.resolvedGridLayout });
            this.syncCardInteractionTargetGate('layout-transition-sampler-failed');
            return;
        }
        if (!visual.complete)
            return;
        const preserved = this.clampVisibleIndex(visual.preservedIndex);
        for (const card of this.cards) {
            card.presentationPosition.copy(card.settledPosition);
            card.presentationQuaternion.copy(card.settledQuaternion);
            card.presentationTrackPosition = card.settledTrackPosition ?? 0;
            card.surfaceTrackPosition = card.presentationTrackPosition;
            card.presentationVisibility = card.hidden ? 0 : 1;
        }
        this.layoutTransitionVisual = null;
        if (this.layoutMode === 'rail' && this.resolvedRailGeometry)
            this.layoutGuideField.configureRail({ geometry: this.resolvedRailGeometry, cardHeight: this.style.cardHeight });
        else if (this.layoutMode === 'grid' && this.resolvedGridLayout)
            this.layoutGuideField.configureGrid({ layout: this.resolvedGridLayout });
        this.userData.jamosXRSpatialLayoutGuideField = this.layoutGuideField.getDiagnosticSnapshot();
        this.focusedIndex = preserved;
        this.gridFocusIndex = preserved;
        this.spotlightIndex = preserved;
        this.syncCardInteractionTargetGate(`layout-transition-complete:${visual.fromLayout}-to-${visual.toLayout}`);
        this.emitFocusChanged();
        this.emit({ type: "layout-transition-complete", layoutMode: this.layoutMode, cardIndex: preserved, cardId: this.cards[preserved]?.spec.id });
    }
    commitDeveloperCardControlMutation(reason, rebuildLayout = true) {
        if (rebuildLayout)
            this.layoutTargetsDirty = true;
        this.userData.jamosXRDeveloperCardControlLastWakeReason = `developer-card-control:${reason}`;
        this.userData.jamosXRDeveloperCardControlLastWakeAt = performance.now();
        this.userData.jamosXRDeveloperCardControlPolicy = 'event-command-mutation-bounded-rail-presenter-wake-no-frame-polling';
        try {
            this.requestFiniteFrameWork(`developer-card-control:${reason}`);
        }
        catch { }
    }
    updateDeveloperTransitionSharpness() {
        const visualRatio = this.railVisualDampingStrength / XR_DEVELOPER_LAYOUT_BASELINE.railVisualDamping;
        const constraintRatio = this.railConstraintDampingStrength / XR_DEVELOPER_LAYOUT_BASELINE.railConstraintDamping;
        this.style.transitionSharpness = THREE.MathUtils.clamp(this.baseTransitionSharpness * visualRatio * constraintRatio, 0.25, 64);
    }
    getScale() { return this.developerRailScale; }
    setScale(value, reason = 'set-card-base-scale') {
        const next = THREE.MathUtils.clamp(Number.isFinite(value) ? value : XR_DEVELOPER_LAYOUT_BASELINE.railScale, 0.08, 2.0);
        if (Math.abs(next - this.developerRailScale) <= 1e-6)
            return this.developerRailScale;
        this.developerRailScale = next;
        this.userData.jamosXRCardBaseScale = next;
        this.commitDeveloperCardControlMutation(`rail-scale:${reason}`);
        return this.developerRailScale;
    }
    getRailSpacing() { return this.developerRailSpacing; }
    setRailSpacing(value, reason = 'set-rail-spacing') {
        const next = THREE.MathUtils.clamp(Number.isFinite(value) ? value : XR_DEVELOPER_LAYOUT_BASELINE.railSpacing, 3.10, 7.50);
        if (Math.abs(next - this.developerRailSpacing) <= 1e-6)
            return this.developerRailSpacing;
        this.developerRailSpacing = next;
        this.style.railRadius = this.baseRailRadius * (next / XR_DEVELOPER_LAYOUT_BASELINE.railSpacing);
        this.userData.jamosXRRailSpacing = next;
        this.commitDeveloperCardControlMutation(`rail-spacing:${reason}`);
        return this.developerRailSpacing;
    }
    getGridScale() { return this.developerGridScale; }
    setGridScale(value, reason = 'set-grid-scale') {
        const next = THREE.MathUtils.clamp(Number.isFinite(value) ? value : XR_DEVELOPER_LAYOUT_BASELINE.gridScale, 0.12, 2.5);
        if (Math.abs(next - this.developerGridScale) <= 1e-6)
            return this.developerGridScale;
        this.developerGridScale = next;
        this.userData.jamosXRGridScale = next;
        this.commitDeveloperCardControlMutation(`grid-scale:${reason}`);
        return this.developerGridScale;
    }
    getGridGapX() { return this.developerGridGapX; }
    setGridGapX(value, reason = 'set-grid-gap-x') {
        const next = THREE.MathUtils.clamp(Number.isFinite(value) ? value : XR_DEVELOPER_LAYOUT_BASELINE.gridGapX, 0.4, 12.0);
        if (Math.abs(next - this.developerGridGapX) <= 1e-6)
            return this.developerGridGapX;
        this.developerGridGapX = next;
        this.style.gridStrideX = this.baseGridStrideX * (next / XR_DEVELOPER_LAYOUT_BASELINE.gridGapX);
        this.userData.jamosXRGridGapX = next;
        this.commitDeveloperCardControlMutation(`grid-gap-x:${reason}`);
        return this.developerGridGapX;
    }
    getGridGapY() { return this.developerGridGapY; }
    setGridGapY(value, reason = 'set-grid-gap-y') {
        const next = THREE.MathUtils.clamp(Number.isFinite(value) ? value : XR_DEVELOPER_LAYOUT_BASELINE.gridGapY, 0.3, 10.0);
        if (Math.abs(next - this.developerGridGapY) <= 1e-6)
            return this.developerGridGapY;
        this.developerGridGapY = next;
        this.style.gridStrideY = this.baseGridStrideY * (next / XR_DEVELOPER_LAYOUT_BASELINE.gridGapY);
        this.userData.jamosXRGridGapY = next;
        this.commitDeveloperCardControlMutation(`grid-gap-y:${reason}`);
        return this.developerGridGapY;
    }
    getNormalRailCardScaleMultiplier() { return this.normalRailCardScaleMultiplier; }
    setNormalRailCardScaleMultiplier(value, reason = 'set-normal-card-scale') {
        const next = THREE.MathUtils.clamp(Number.isFinite(value) ? value : 1, 1, 8);
        if (Math.abs(next - this.normalRailCardScaleMultiplier) <= 1e-6)
            return this.normalRailCardScaleMultiplier;
        this.normalRailCardScaleMultiplier = next;
        this.userData.jamosXRNormalRailCardScaleMultiplier = next;
        this.commitDeveloperCardControlMutation(`normal-card-scale:${reason}`);
        return this.normalRailCardScaleMultiplier;
    }
    scaleNormalRailCardsUp2x() { return this.setNormalRailCardScaleMultiplier(this.normalRailCardScaleMultiplier * 2, 'developer-scale-up-2x'); }
    scaleNormalRailCardsDownHalf() { return this.setNormalRailCardScaleMultiplier(this.normalRailCardScaleMultiplier / 2, 'developer-scale-down-half'); }
    resetNormalRailCardScale() { return this.setNormalRailCardScaleMultiplier(1, 'developer-scale-reset'); }
    getRailVisualDampingStrength() { return this.railVisualDampingStrength; }
    setRailVisualDampingStrength(value, reason = 'set-rail-damping') {
        const next = THREE.MathUtils.clamp(Number.isFinite(value) ? value : XR_DEVELOPER_LAYOUT_BASELINE.railVisualDamping, 0.18, 8.0);
        if (Math.abs(next - this.railVisualDampingStrength) <= 1e-6)
            return this.railVisualDampingStrength;
        this.railVisualDampingStrength = next;
        this.updateDeveloperTransitionSharpness();
        this.commitDeveloperCardControlMutation(`rail-visual-damping:${reason}`);
        return this.railVisualDampingStrength;
    }
    adjustRailVisualDamping(direction) {
        return this.setRailVisualDampingStrength(this.railVisualDampingStrength * (direction > 0 ? 1.25 : 0.8), direction > 0 ? 'developer-damping-up' : 'developer-damping-down');
    }
    getRailConstraintDampingStrength() { return this.railConstraintDampingStrength; }
    setRailConstraintDampingStrength(value, reason = 'set-rail-constraint-damping') {
        const next = THREE.MathUtils.clamp(Number.isFinite(value) ? value : XR_DEVELOPER_LAYOUT_BASELINE.railConstraintDamping, 0.18, 18.0);
        if (Math.abs(next - this.railConstraintDampingStrength) <= 1e-6)
            return this.railConstraintDampingStrength;
        this.railConstraintDampingStrength = next;
        this.updateDeveloperTransitionSharpness();
        this.commitDeveloperCardControlMutation(`rail-constraint-damping:${reason}`);
        return this.railConstraintDampingStrength;
    }
    adjustRailConstraintDamping(direction) {
        return this.setRailConstraintDampingStrength(this.railConstraintDampingStrength * (direction > 0 ? 1.25 : 0.8), direction > 0 ? 'developer-constraint-damping-up' : 'developer-constraint-damping-down');
    }
    setPoseState(state) {
        const next = state === "grabbed" || state === "undocked" ? state : "stationary";
        if (this.poseState === next)
            return;
        this.poseState = next;
        this.emit({ type: "pose-changed", cardIndex: this.focusedIndex, poseState: next, cardId: this.cards[this.focusedIndex]?.spec.id });
    }
    getPoseState() { return this.poseState; }
    isStationary() { return this.poseState === "stationary"; }
    isGrabbed() { return this.poseState === "grabbed"; }
    isUndocked() { return this.poseState === "undocked"; }
    setSizeState(state) {
        const next = state === "expanded" ? "expanded" : "mini";
        if (this.sizeState === next)
            return false;
        this.sizeState = next;
        const scale = next === "expanded" ? this.style.stationaryExpandedScale ?? 1.18 : this.style.stationaryMiniScale ?? 1.0;
        this.railRoot.scale.setScalar(scale);
        this.emit({ type: "size-changed", cardIndex: this.focusedIndex, sizeState: next, cardId: this.cards[this.focusedIndex]?.spec.id });
        return true;
    }
    getSizeState() { return this.sizeState; }
    maximizeStationary() { if (!this.isStationary())
        return false; return this.setSizeState("expanded"); }
    minimizeStationary() { return this.setSizeState("mini"); }
    toggleSizeState() { return this.setSizeState(this.sizeState === "expanded" ? "mini" : "expanded"); }
    setShapeMode(mode) {
        const next = mode === "flat" ? "flat" : "curved";
        if (this.shapeMode === next)
            return;
        this.shapeMode = next;
        this.emit({ type: "shape-changed", cardIndex: this.focusedIndex, shapeMode: next, cardId: this.cards[this.focusedIndex]?.spec.id });
        this.layoutTargetsDirty = true;
        this.rebuildLayoutTargets();
    }
    getShapeMode() { return this.shapeMode; }
    toggleShapeMode() { this.setShapeMode(this.shapeMode === "flat" ? "curved" : "flat"); return this.shapeMode; }
    setAquaGlassPresentationState(state, reason = 'spatial-rail-presentation') {
        return this.aquaGlassAuthority?.setPresentationState?.(state, reason) ?? 'dormant';
    }
    getAquaGlassDiagnostics() {
        return this.aquaGlassAuthority?.getDiagnostics?.() ?? null;
    }
    getAccessibilityAccentDiagnostics() {
        return this.accessibilityAccentAuthority?.getDiagnostics?.() ?? null;
    }
    suspendOwnership() {
        if (!this.ownershipActive)
            return;
        this.cancelPresentationMotion("ownership-suspended");
        this.ownershipActive = false;
        this.visible = false;
        this.syncCardInteractionTargetGate('ownership-suspended');
        this.emit({ type: "ownership-suspended", cardIndex: this.focusedIndex, ownershipActive: false });
    }
    resumeOwnership() {
        if (this.ownershipActive)
            return;
        this.ownershipActive = true;
        this.visible = true;
        this.syncCardInteractionTargetGate('ownership-resumed');
        this.emit({ type: "ownership-resumed", cardIndex: this.focusedIndex, ownershipActive: true });
    }
    isOwnershipActive() { return this.ownershipActive; }
    setInteractionRegistrationActive(active) {
        const next = !!active;
        if (this.interactionRegistrationActive === next)
            return;
        this.interactionRegistrationActive = next;
        this.syncCardInteractionTargetGate(`interaction-registration:${next ? 'active' : 'inactive'}`);
        this.emit({ type: "interaction-registration-changed", cardIndex: this.focusedIndex, interactionRegistrationActive: next });
    }
    isInteractionRegistrationActive() { return this.interactionRegistrationActive; }
    beginBlurFadeIn(intent = "swap-in") {
        this.transitionIntent = intent;
        this.visible = true;
        this.emit({ type: "blur-fade-in", cardIndex: this.focusedIndex, transitionIntent: intent });
    }
    beginBlurFadeOut(intent = "swap-out") {
        this.transitionIntent = intent;
        this.emit({ type: "blur-fade-out", cardIndex: this.focusedIndex, transitionIntent: intent });
    }
    completeTransition() {
        this.transitionIntent = "none";
        this.emit({ type: "transition-complete", cardIndex: this.focusedIndex, cardId: this.cards[this.focusedIndex]?.spec.id });
    }
    forceAnchorNow() {
        this.poseState = "stationary";
        this.transitionIntent = "none";
        this.ownershipActive = true;
        this.interactionRegistrationActive = true;
        this.syncCardInteractionTargetGate('force-anchor-now');
        this.emit({ type: "force-anchored", cardIndex: this.focusedIndex, poseState: this.poseState });
    }
    forceAnchorAtWorld(position, quaternion) {
        this.setRailAnchor(position, quaternion);
        this.forceAnchorNow();
    }
    forceAnchorFromObject(object) {
        object.getWorldPosition(_V0);
        object.getWorldQuaternion(_Q0);
        this.forceAnchorAtWorld(_V0, _Q0);
    }
    getSemanticHoverSourceKey(context = {}, fallback = "semantic") {
        if (context?.sourceId != null)
            return String(context.sourceId);
        const sourceKind = String(context?.sourceKind ?? fallback);
        const handedness = String(context?.handedness ?? "none");
        const controllerIndex = Number.isInteger(context?.controllerIndex) ? context.controllerIndex : -1;
        return `${sourceKind}:${handedness}:${controllerIndex}`;
    }
    setSemanticHoverSource(hovered, context = {}, target = {}) {
        const key = this.getSemanticHoverSourceKey(context, target.kind ?? "semantic");
        if (hovered) {
            const state = {
                kind: target.kind ?? "card",
                cardIndex: Number(target.cardIndex ?? -1),
                actionIndex: Number(target.actionIndex ?? -1),
                object: target.object ?? null,
                cardId: Number(target.cardIndex ?? -1) >= 0 ? this.cards[target.cardIndex]?.spec?.id ?? null : null,
                handedness: String(context?.handedness ?? "none"),
                sourceId: context?.sourceId ?? key,
            };
            this.semanticHoverBySource.set(key, state);
            if (state.cardIndex >= 0 && state.cardId) {
                this.emit({
                    type: "hover-start",
                    cardIndex: state.cardIndex,
                    cardId: state.cardId,
                    actionIndex: state.actionIndex >= 0 ? state.actionIndex : undefined,
                    actionId: state.kind === "action" ? this.cards[state.cardIndex]?.actionRuntimes[state.actionIndex]?.spec.id : undefined,
                    handedness: state.handedness,
                });
            }
            if (state.kind === "card" && state.cardIndex >= 0 && this.focusedIndex !== state.cardIndex) {
                this.focusedIndex = state.cardIndex;
                this.gridFocusIndex = state.cardIndex;
                this.spotlightIndex = state.cardIndex;
                this.emitFocusChanged(state.handedness);
            }
        }
        else {
            const previous = this.semanticHoverBySource.get(key);
            if (previous?.cardIndex >= 0 && previous.cardId) {
                this.emit({
                    type: "hover-end",
                    cardIndex: previous.cardIndex,
                    cardId: previous.cardId,
                    actionIndex: previous.actionIndex >= 0 ? previous.actionIndex : undefined,
                    actionId: previous.kind === "action" ? this.cards[previous.cardIndex]?.actionRuntimes[previous.actionIndex]?.spec.id : undefined,
                    handedness: previous.handedness ?? "none",
                });
            }
            this.semanticHoverBySource.delete(key);
        }
        this.semanticHoverDirty = true;
        this.applyHoverTargets();
    }
    getHoveredCardIndex() {
        for (const state of this.semanticHoverBySource.values()) {
            if (state.cardIndex >= 0 && this.cards[state.cardIndex])
                return state.cardIndex;
        }
        return -1;
    }
    getActiveMiniSpotlightIndex() {
        const hovered = this.getHoveredCardIndex();
        return hovered >= 0 ? hovered : this.getSpotlightIndex();
    }
    getCardObject3D(index) {
        return this.getCardGroup(index);
    }
    getMiniSpotlightTarget(source = "rail-center") {
        const hovered = this.getHoveredCardIndex();
        const cardIndex = hovered >= 0 ? hovered : this.getSpotlightIndex();
        const target = this.miniSpotlightTargetCache;
        target.cardIndex = cardIndex;
        target.source = hovered >= 0 ? "ray-hover" : source;
        target.cardObject = this.getCardObject3D(cardIndex);
        target.cardFrame = target.cardObject ? null : this.getCardPlaneFrameForIndex(cardIndex);
        return target;
    }
    getOwnershipSnapshot() {
        return {
            activePresenter: this.ownershipActive,
            interactionRegistrationActive: this.interactionRegistrationActive,
            poseState: this.poseState,
            sizeState: this.sizeState,
            shapeMode: this.shapeMode,
            layoutMode: this.layoutMode,
            focusedIndex: this.focusedIndex,
            hoveredIndex: this.getHoveredCardIndex(),
            spotlightIndex: this.getSpotlightIndex(),
            transitionIntent: this.transitionIntent,
        };
    }
    setFocusedIndex(index) {
        const next = this.clampVisibleIndex(index);
        if (next === this.focusedIndex)
            return;
        this.focusedIndex = next;
        this.gridFocusIndex = next;
        this.spotlightIndex = next;
        this.emitFocusChanged();
    }
    setXRHover(hit) {
        const keyContext = { sourceId: "external-xr-hover", sourceKind: "external", handedness: "none", controllerIndex: -1 };
        this.semanticHoverBySource.delete("external-xr-hover");
        this.semanticHoverDirty = true;
        if (!hit || hit.cardIndex == null || hit.cardIndex < 0 || !this.cards[hit.cardIndex]) {
            this.applyHoverTargets();
            return;
        }
        this.setSemanticHoverSource(true, keyContext, {
            kind: hit.kind ?? "card",
            cardIndex: hit.cardIndex,
            actionIndex: hit.actionIndex ?? -1,
            object: null,
        });
    }
    clearXRHover() {
        if (!this.semanticHoverBySource.size && !this.semanticHoverDirty)
            return;
        this.semanticHoverBySource.clear();
        this.semanticHoverDirty = true;
        this.applyHoverTargets();
    }
    clearHover() { this.clearXRHover(); }
    setGridHoverNavigationSuppressed(suppressed, reason = 'directional-navigation') {
        const next = !!suppressed;
        if (this.directionalHoverSuppressed === next)
            return;
        this.directionalHoverSuppressed = next;
        this.userData.jamosXRSpatialDirectionalHoverSuppressed = next;
        this.userData.jamosXRSpatialDirectionalHoverSuppressedReason = reason;
        if (next)
            this.clearXRHover();
        try { this.requestFiniteFrameWork(`directional-hover-suppression:${next ? 'on' : 'off'}:${reason}`); } catch { }
    }
    setGridFocusIndex(index) {
        this.gridFocusIndex = this.clampVisibleIndex(index);
        if (this.layoutMode === "grid") {
            this.focusedIndex = this.gridFocusIndex;
            this.spotlightIndex = this.focusedIndex;
            this.emitFocusChanged();
        }
    }
    setGridFocusRow(row) {
        const layout = this.resolvedGridLayout;
        if (!layout)
            return;
        const currentRuntimeIndex = this.gridFocusIndex;
        const currentOrdinal = layout.visibleRuntimeIndices.indexOf(currentRuntimeIndex);
        const currentCell = currentOrdinal >= 0 ? layout.cells[currentOrdinal] : layout.cells[0];
        const targetRow = THREE.MathUtils.clamp(Math.floor(Number(row) || 0), 0, Math.max(0, layout.rowCount - 1));
        const rowCells = layout.topology.cellsByRow[targetRow] ?? [];
        if (!rowCells.length)
            return;
        let best = rowCells[0];
        for (const candidate of rowCells) {
            if (currentCell && Math.abs(candidate.localX - currentCell.localX) < Math.abs(best.localX - (currentCell?.localX ?? 0)))
                best = candidate;
        }
        this.setGridFocusIndex(layout.visibleRuntimeIndices[best.index] ?? this.gridFocusIndex);
    }
    getGridStrideX() {
        return this.resolvedGridLayout?.strideX ?? this.style.gridStrideX;
    }
    getGridStrideY() {
        return this.resolvedGridLayout?.strideY ?? this.style.gridStrideY;
    }
    getGridColumnCount() {
        return this.resolvedGridLayout?.columns ?? this.style.gridColumns;
    }
    getGridFocusColumn() {
        const layout = this.resolvedGridLayout;
        if (!layout)
            return 0;
        const ordinal = layout.visibleRuntimeIndices.indexOf(this.gridFocusIndex);
        return ordinal >= 0 ? (layout.cells[ordinal]?.column ?? 0) : 0;
    }
    getFocusedIndex() { return this.focusedIndex; }
    getDestinationIndex() { return this.focusedIndex; }
    getCardCount() { return this.cards.length; }
    getLength() { return this.cards.length; }
    requestRailDirection(direction, context = {}) {
        if (this.layoutTransitionVisual)
            return { kind: 'rejected-transition-active', direction };
        if (this.layoutMode !== 'rail' || (direction !== 'left' && direction !== 'right'))
            return { kind: 'rejected-layout-or-axis', direction };
        const visibleRuntimeIndices = this.getVisibleRuntimeIndicesCache('rail-direction');
        if (!visibleRuntimeIndices.length)
            return { kind: 'rejected-empty', direction };
        const cachedOrdinal = this.visibleOrdinalByRuntimeIndex[this.focusedIndex] ?? -1;
        const currentOrdinal = cachedOrdinal >= 0 ? cachedOrdinal : 0;
        const nextOrdinal = currentOrdinal + (direction === 'right' ? 1 : -1);
        if (nextOrdinal < 0 || nextOrdinal >= visibleRuntimeIndices.length)
            return { kind: 'rejected-boundary', direction, destinationIndex: this.focusedIndex };
        const destinationIndex = visibleRuntimeIndices[nextOrdinal];
        this.setGridHoverNavigationSuppressed(true, `spatial-rail-joystick:${context?.sourceId ?? 'unknown'}:${direction}`);
        this.setFocusedIndex(destinationIndex);
        return { kind: 'accepted', direction, destinationIndex, sourceId: context?.sourceId ?? null };
    }
    requestGridDirection(direction, context = {}) {
        if (this.layoutTransitionVisual)
            return { kind: 'rejected-transition-active', direction };
        if (this.layoutMode !== 'grid')
            return { kind: 'rejected-layout', direction };
        // PASS69.432 axis ownership: vertical joystick movement belongs to Spatial
        // Grid; horizontal joystick movement remains the Spatial Rail vocabulary.
        if (direction !== 'up' && direction !== 'down')
            return { kind: 'rejected-axis-owned-by-spatial-rail', direction };
        const grid = this.resolvedGridLayout;
        if (!grid)
            return { kind: 'rejected-grid-unavailable', direction };
        const currentOrdinal = grid.visibleRuntimeIndices.indexOf(this.gridFocusIndex);
        if (currentOrdinal < 0)
            return { kind: 'rejected-focus-unavailable', direction };
        const destinationOrdinal = getSpatialCardGridNeighbor(grid, currentOrdinal, direction);
        if (!Number.isInteger(destinationOrdinal))
            return { kind: 'rejected-boundary', direction, destinationIndex: this.gridFocusIndex };
        const destinationIndex = grid.visibleRuntimeIndices[destinationOrdinal];
        this.setGridHoverNavigationSuppressed(true, `spatial-grid-joystick:${context?.sourceId ?? 'unknown'}:${direction}`);
        this.setGridFocusIndex(destinationIndex);
        return { kind: 'accepted', direction, destinationIndex, sourceId: context?.sourceId ?? null };
    }
    getSpatialHandoffSnapshot(routeKey = this.lastRoute) {
        const index = this.clampVisibleIndex(this.getSpotlightIndex());
        const card = this.cards[index]?.spec ?? null;
        return Object.freeze({
            routeKey: String(routeKey ?? ''),
            // Handoff section identity is the section currently being presented,
            // not the card's target section (Home cards may point at Projects,
            // Skills, etc.). itemId carries card identity independently.
            sectionKey: String(card?.payload?.route ?? routeKey ?? card?.section ?? ''),
            index,
            itemId: card?.id ?? null,
            cardCount: this.cards.length,
            layout: this.layoutMode,
            source: 'spatial-card-rail',
        });
    }
    selectByIndex(index) {
        const next = this.clampVisibleIndex(index);
        this.focusedIndex = next;
        this.activeIndex = next;
        this.spotlightIndex = next;
        this.emit({ type: "activate-card", cardIndex: next, cardId: this.cards[next]?.spec.id, handedness: "none" });
    }
    getCardSummary(index) {
        const card = this.cards[index]?.spec;
        if (!card)
            return null;
        return {
            label: card.label,
            sub: card.subLabel,
            desc: card.description,
            section: card.section,
        };
    }
    queueSectionDeckPreparation(routeKey, specs = []) {
        if (this.disposed || !Array.isArray(specs))
            return Object.freeze({ kind: 'rejected', reason: 'invalid-or-disposed' });
        const signature = makeSpatialSectionDeckSignature(specs);
        if (this.activeSectionDeck?.signature === signature)
            return Object.freeze({ kind: 'already-active', signature });
        if (this.warmSectionDeck?.signature === signature)
            return Object.freeze({ kind: 'already-warm', signature });
        if (this.pendingSectionDeck?.signature === signature)
            return Object.freeze({ kind: this.pendingSectionDeck.complete ? 'already-prepared' : 'already-queued', signature });
        if (this.pendingSectionDeck)
            this.disposeSectionDeck(this.pendingSectionDeck);
        this.pendingSectionDeck = {
            routeKey: String(routeKey ?? ''),
            signature,
            specs: specs.slice(),
            cards: [],
            buildCursor: 0,
            complete: specs.length === 0,
            attached: false,
        };
        try { this.requestFiniteFrameWork(`spatial-section-deck-prepare:${routeKey}:${specs.length}`); } catch { }
        return Object.freeze({ kind: 'queued', signature, cardCount: specs.length });
    }
    stepPendingSectionDeck(cardBudget = 1) {
        const deck = this.pendingSectionDeck;
        if (!deck || deck.complete || this.disposed)
            return false;
        const budget = Math.max(1, Math.floor(Number(cardBudget) || 1));
        const end = Math.min(deck.specs.length, deck.buildCursor + budget);
        while (deck.buildCursor < end) {
            const index = deck.buildCursor;
            deck.cards.push(this.createCardRuntime(deck.specs[index], index));
            deck.buildCursor += 1;
        }
        deck.complete = deck.buildCursor >= deck.specs.length;
        if (!deck.complete) {
            try { this.requestFiniteFrameWork(`spatial-section-deck-prepare-continue:${deck.routeKey}:${deck.buildCursor}`); } catch { }
        }
        this.userData.jamosXRSpatialSectionPreparation = {
            routeKey: deck.routeKey,
            signature: deck.signature,
            built: deck.buildCursor,
            total: deck.specs.length,
            complete: deck.complete,
            policy: 'bounded-active-warm-pending-decks-incremental-build',
        };
        return true;
    }
    finishPendingSectionDeck(signature) {
        const deck = this.pendingSectionDeck;
        if (!deck || deck.signature !== signature)
            return null;
        while (!deck.complete)
            this.stepPendingSectionDeck(Math.max(1, deck.specs.length - deck.buildCursor));
        this.pendingSectionDeck = null;
        return deck;
    }
    buildSectionDeckNow(routeKey, specs, signature = makeSpatialSectionDeckSignature(specs)) {
        const deck = {
            routeKey: String(routeKey ?? ''),
            signature,
            specs: specs.slice(),
            cards: [],
            buildCursor: 0,
            complete: false,
            attached: false,
        };
        try {
            for (let i = 0; i < specs.length; i += 1) {
                deck.cards.push(this.createCardRuntime(specs[i], i));
                deck.buildCursor = i + 1;
            }
            deck.complete = true;
            return deck;
        }
        catch (error) {
            this.disposeSectionDeck(deck);
            throw error;
        }
    }
    detachCardInteractionTargets(card) {
        try { detachXRInteractionTarget(card.hitTarget); } catch { }
        try { detachXRInteractionTarget(card.folderCloseHit); } catch { }
        for (const action of card.actionRuntimes) {
            try { detachXRInteractionTarget(action.hit); } catch { }
        }
    }
    detachSectionDeck(deck) {
        if (!deck?.cards?.length)
            return;
        for (const card of deck.cards) {
            this.detachCardInteractionTargets(card);
            try { this.cardsRoot.remove(card.root); } catch { }
            try { this.hitsRoot.remove(card.hitTarget); } catch { }
            try { this.hitsRoot.remove(card.folderCloseHit); } catch { }
            for (const action of card.actionRuntimes) {
                try { this.hitsRoot.remove(action.hit); } catch { }
            }
        }
        deck.attached = false;
    }
    disposeCardRuntime(card) {
        if (!card)
            return;
        this.detachCardInteractionTargets(card);
        try { this.cardsRoot.remove(card.root); } catch { }
        try { this.hitsRoot.remove(card.hitTarget); } catch { }
        try { this.hitsRoot.remove(card.folderCloseHit); } catch { }
        for (const action of card.actionRuntimes) {
            try { this.hitsRoot.remove(action.hit); } catch { }
            try { disposeObjectTree(action.hit); } catch { }
        }
        try { disposeObjectTree(card.root); } catch { }
        try { disposeObjectTree(card.hitTarget); } catch { }
        try { disposeObjectTree(card.folderCloseHit); } catch { }
    }
    disposeSectionDeck(deck) {
        if (!deck?.cards)
            return;
        for (const card of deck.cards)
            this.disposeCardRuntime(card);
        deck.cards.length = 0;
        deck.specs.length = 0;
        deck.complete = true;
        deck.attached = false;
    }
    parkActiveSectionDeck() {
        const outgoing = this.activeSectionDeck;
        if (!outgoing)
            return;
        this.clearXRHover();
        this.detachSectionDeck(outgoing);
        if (this.warmSectionDeck && this.warmSectionDeck !== outgoing)
            this.disposeSectionDeck(this.warmSectionDeck);
        this.warmSectionDeck = outgoing;
        this.activeSectionDeck = null;
    }
    takePreparedSectionDeck(signature) {
        if (this.warmSectionDeck?.signature === signature) {
            const deck = this.warmSectionDeck;
            this.warmSectionDeck = null;
            return deck;
        }
        return this.finishPendingSectionDeck(signature);
    }
    activateSectionDeck(deck) {
        this.cards = deck?.cards ?? [];
        deck.attached = true;
        this.activeSectionDeck = deck;
        for (let i = 0; i < this.cards.length; i += 1) {
            const card = this.cards[i];
            card.runtimeIndex = i;
            card.root.userData.cardIndex = i;
            card.hitTarget.userData.cardIndex = i;
            card.folderCloseHit.userData.cardIndex = i;
            for (let a = 0; a < card.actionRuntimes.length; a += 1) {
                card.actionRuntimes[a].hit.userData.cardIndex = i;
                card.actionRuntimes[a].hit.userData.actionIndex = a;
            }
            this.cardsRoot.add(card.root);
            this.hitsRoot.add(card.hitTarget);
            this.hitsRoot.add(card.folderCloseHit);
            for (const action of card.actionRuntimes)
                this.hitsRoot.add(action.hit);
        }
    }
    transitionTo(newItems, mode = this.layoutMode) {
        const requestedMode = mode === 'grid' ? 'grid' : 'rail';
        const nextMode = requestedMode === 'grid' && !this.isSpatialGridAvailable() ? 'rail' : requestedMode;
        const specs = Array.isArray(newItems) ? newItems : [];
        const nextSignature = makeSpatialSectionDeckSignature(specs);
        const sameCardIdentity = specs.length === this.cards.length
            && specs.every((item, index) => item?.id === this.cards[index]?.spec?.id);
        if (sameCardIdentity) {
            for (let i = 0; i < specs.length; i += 1)
                this.cards[i].spec = specs[i];
            if (this.activeSectionDeck) {
                this.activeSectionDeck.signature = nextSignature;
                this.activeSectionDeck.specs = specs.slice();
            }
            if (this.layoutMode !== nextMode)
                this.setLayoutMode(nextMode);
            else {
                this.layoutTargetsDirty = true;
                this.rebuildLayoutTargets();
            }
            return;
        }
        const focusedId = this.cards[this.focusedIndex]?.spec.id ?? null;
        this.layoutTransitionVisual = null;
        let nextDeck = this.takePreparedSectionDeck(nextSignature);
        const reusedPreparedDeck = !!nextDeck;
        if (!nextDeck)
            nextDeck = this.buildSectionDeckNow(String(specs[0]?.section ?? specs[0]?.payload?.route ?? ''), specs, nextSignature);
        this.parkActiveSectionDeck();
        this.layoutMode = nextMode;
        this.activateSectionDeck(nextDeck);
        this.markVisibleCardCacheDirty('transition-to-card-set-replaced');
        const preserved = focusedId ? this.cards.findIndex((card) => card.spec.id === focusedId) : -1;
        this.focusedIndex = preserved >= 0 ? preserved : this.clampVisibleIndex(0);
        this.gridFocusIndex = this.focusedIndex;
        this.spotlightIndex = this.focusedIndex;
        this.activeIndex = THREE.MathUtils.clamp(this.activeIndex, -1, this.cards.length - 1);
        this.expandedIndex = -1;
        this.bootAnimation = 1;
        this.layoutTargetsDirty = true;
        try {
            this.rebuildLayoutTargets();
        }
        catch (error) {
            if (this.layoutMode !== 'grid')
                throw error;
            this.markSpatialGridUnavailable('grid-initial-layout-failed', error);
            this.layoutMode = 'rail';
            this.layoutTargetsDirty = true;
            this.rebuildLayoutTargets();
        }
        this.seedCardsForCurrentPresentationState();
        this.applyImmediateVisualState();
        this.object3d.userData.jamosXRSpatialModeAuthority = 'spatial-mode-only-no-immersive-clone-leak';
        this.registerInteractionTargets();
        this.userData.jamosXRSpatialSectionDeckCommit = {
            signature: nextSignature,
            cardCount: this.cards.length,
            reusedPreparedDeck,
            warmDeckRetained: !!this.warmSectionDeck,
            policy: 'prepared-swap-with-one-warm-deck-no-wholesale-route-commit-rebuild',
        };
        this.emit({ type: "transition-complete", cardIndex: this.focusedIndex, cardId: this.cards[this.focusedIndex]?.spec.id });
    }
    registerInteractionTargets() {
        for (let i = 0; i < this.cards.length; i += 1) {
            const card = this.cards[i];
            card.hitTarget.layers.set(XR_INTERACTION_LAYER);
            card.hitTarget.userData.jamosXRInteractionGroupId = 'spatial-card-rail:targets';
            card.folderCloseHit.layers.set(XR_INTERACTION_LAYER);
            card.folderCloseHit.userData.jamosXRInteractionGroupId = 'spatial-card-rail:targets';
            for (const action of card.actionRuntimes) {
                action.hit.layers.set(XR_INTERACTION_LAYER);
                action.hit.userData.jamosXRInteractionGroupId = 'spatial-card-rail:targets';
            }
            attachXRInteractionTarget(card.hitTarget, {
                id: 'spatial-card-' + card.spec.id + '-' + i,
                kind: "spatial-card",
                object: card.hitTarget,
                root: this.hitsRoot,
                layer: "spatial-card-rail:targets",
                acceptedModalities: ["controller"],
                acceptedInteractionTypes: ["ray-hover", "trigger-press"],
                hoverTarget: { id: card.spec.id, type: "spatial-card", source: "SpatialCardRailXR", payload: { cardIndex: i } },
                activate: () => { this.activateXRHit({ kind: "card", cardIndex: i }); },
                onHoverChange: (hovered, context) => {
                    this.setSemanticHoverSource(hovered, context, { kind: "card", cardIndex: i, actionIndex: -1 });
                },
                onPressChange: (pressed) => { if (pressed)
                    card.targetFocusWeight = 1; },
            });
            attachXRInteractionTarget(card.folderCloseHit, {
                id: 'spatial-card-folder-close-' + card.spec.id + '-' + i,
                kind: "spatial-folder-close",
                object: card.folderCloseHit,
                root: this.hitsRoot,
                layer: "spatial-card-rail:targets",
                acceptedModalities: ["controller"],
                acceptedInteractionTypes: ["ray-hover", "trigger-press"],
                activate: () => { this.activateXRHit({ kind: "folder-close", cardIndex: i }); },
                onHoverChange: (hovered, context) => {
                    this.setSemanticHoverSource(hovered, context, { kind: "folder-close", cardIndex: i, actionIndex: -1 });
                },
            });
            for (let a = 0; a < card.actionRuntimes.length; a += 1) {
                const action = card.actionRuntimes[a];
                attachXRInteractionTarget(action.hit, {
                    id: 'spatial-card-action-' + card.spec.id + '-' + action.spec.id + '-' + i + '-' + a,
                    kind: "spatial-card-action",
                    object: action.hit,
                    root: this.hitsRoot,
                    layer: "spatial-card-rail:targets",
                    acceptedModalities: ["controller"],
                    acceptedInteractionTypes: ["ray-hover", "trigger-press"],
                    hoverTarget: { id: action.spec.id, type: "spatial-card-action", source: "SpatialCardRailXR", payload: { cardIndex: i, actionIndex: a } },
                    activate: () => { this.activateXRHit({ kind: "action", cardIndex: i, actionIndex: a }); },
                    onHoverChange: (hovered, context) => {
                        this.setSemanticHoverSource(hovered, context, { kind: "action", cardIndex: i, actionIndex: a });
                    },
                });
            }
        }
        this.syncCardInteractionTargetGate('interaction-targets-registered');
    }
    revealItemByLabel(label) {
        const needle = label.trim().toLowerCase();
        for (const card of this.cards) {
            if (card.spec.label.trim().toLowerCase() === needle) {
                card.hidden = false;
                card.spec.hidden = false;
                card.targetRevealWeight = 1;
            }
        }
        this.markVisibleCardCacheDirty('reveal-item');
        this.layoutTargetsDirty = true;
        this.rebuildLayoutTargets();
    }
    hideItemByLabel(label) {
        const needle = label.trim().toLowerCase();
        for (const card of this.cards) {
            if (card.spec.label.trim().toLowerCase() === needle) {
                card.hidden = true;
                card.spec.hidden = true;
                card.targetRevealWeight = 0;
            }
        }
        this.markVisibleCardCacheDirty('hide-item');
        this.focusedIndex = this.clampVisibleIndex(this.focusedIndex);
        this.layoutTargetsDirty = true;
        this.rebuildLayoutTargets();
    }
    forceSpotlightUpdate() {
        this.spotlightIndex = this.focusedIndex;
    }
    pick(raycaster) {
        const targets = this.pickTargetsScratch;
        targets.length = 0;
        for (const card of this.cards)
            targets.push(card.hitTarget);
        const hits = this.pickHitsScratch;
        hits.length = 0;
        raycaster.intersectObjects(targets, false, hits);
        const index = Number(hits[0]?.object.userData.cardIndex ?? -1);
        hits.length = 0;
        return index >= 0 && this.cards[index] ? index : null;
    }
    pickDock(raycaster) {
        const actionHits = this.pickTargetsScratch;
        actionHits.length = 0;
        for (const card of this.cards) {
            for (const action of card.actionRuntimes)
                actionHits.push(action.hit);
        }
        const hits = this.pickHitsScratch;
        hits.length = 0;
        raycaster.intersectObjects(actionHits, false, hits);
        const index = Number(hits[0]?.object.userData.cardIndex ?? -1);
        hits.length = 0;
        return index >= 0 && this.cards[index] ? index : null;
    }
    pickAction(raycaster) {
        const actionHits = this.pickTargetsScratch;
        actionHits.length = 0;
        for (const card of this.cards)
            for (const action of card.actionRuntimes)
                actionHits.push(action.hit);
        const hits = this.pickHitsScratch;
        hits.length = 0;
        raycaster.intersectObjects(actionHits, false, hits);
        if (!hits.length)
            return null;
        const obj = hits[0].object;
        hits.length = 0;
        const cardIndex = Number(obj.userData.cardIndex ?? -1);
        const actionIndex = Number(obj.userData.actionIndex ?? -1);
        if (cardIndex < 0 || actionIndex < 0)
            return null;
        return { cardIndex, actionIndex };
    }
    setInputLocked(locked) {
        this.inputLocked = !!locked;
        this.syncCardInteractionTargetGate(`input-lock:${this.inputLocked ? 'on' : 'off'}`);
    }
    setXRInputLock(locked) {
        this.xrInputLocked = !!locked;
        this.syncCardInteractionTargetGate(`xr-input-lock:${this.xrInputLocked ? 'on' : 'off'}`);
    }
    isInputLocked() {
        return this.inputLocked;
    }
    isXRInputLocked() {
        return this.xrInputLocked;
    }
    acceptsActivation(signature) {
        if (!this.visible || !this.ownershipActive || !this.interactionRegistrationActive || this.layoutTransitionVisual || this.presentationInteractionLease.kind !== SPATIAL_RAIL_PRESENTATION_LEASE_KIND.NONE || this.inputLocked || this.xrInputLocked || this.disposed)
            return false;
        const now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
        if (this.lastActivationSignature === signature && now - this.lastActivationAtMs < 180)
            return false;
        this.lastActivationSignature = signature;
        this.lastActivationAtMs = now;
        return true;
    }
    activateXRHit(hit) {
        if (!this.visible || !this.ownershipActive || !this.interactionRegistrationActive || this.layoutTransitionVisual || this.presentationInteractionLease.kind !== SPATIAL_RAIL_PRESENTATION_LEASE_KIND.NONE || this.inputLocked || this.xrInputLocked)
            return false;
        if (!hit || hit.cardIndex == null || hit.cardIndex < 0 || !this.cards[hit.cardIndex])
            return false;
        const handedness = "none";
        const kind = hit.kind ?? "card";
        if (kind === "card") {
            if (!this.acceptsActivation(`card:${hit.cardIndex}`))
                return false;
            this.focusedIndex = hit.cardIndex;
            this.activeIndex = hit.cardIndex;
            this.spotlightIndex = hit.cardIndex;
            this.emitFocusChanged();
            this.emit({ type: "activate-card", cardIndex: hit.cardIndex, cardId: this.cards[hit.cardIndex].spec.id, handedness });
            return true;
        }
        if (kind === "action") {
            const actionIndex = hit.actionIndex ?? -1;
            const action = this.cards[hit.cardIndex].actionRuntimes[actionIndex];
            if (!action || !this.acceptsActivation(`action:${hit.cardIndex}:${action.spec.id}`))
                return false;
            this.emit({
                type: "activate-action",
                cardIndex: hit.cardIndex,
                cardId: this.cards[hit.cardIndex].spec.id,
                actionIndex,
                actionId: action.spec.id,
                handedness,
            });
            return true;
        }
        if (kind === "folder-close") {
            if (!this.acceptsActivation(`folder-close:${hit.cardIndex}`))
                return false;
            void this.closeFolderAt(hit.cardIndex);
            return true;
        }
        return false;
    }
    updateXR(dt) {
        this.update(dt, this.lastRoute);
    }
    setCardExclusiveLayer(cardIndex, layer) {
        const card = this.cards[cardIndex];
        if (!card)
            return;
        card.root.traverse((obj) => obj.layers.set(layer));
        card.hitTarget.layers.set(layer);
        card.folderCloseHit.layers.set(layer);
        for (const action of card.actionRuntimes)
            action.hit.layers.set(layer);
    }
    restoreCardDefaultLayer(cardIndex) {
        const card = this.cards[cardIndex];
        if (!card)
            return;
        card.root.traverse((obj) => obj.layers.set(0));
        card.hitTarget.layers.set(0);
        card.folderCloseHit.layers.set(0);
        for (const action of card.actionRuntimes)
            action.hit.layers.set(0);
    }
    getZenithExpandedIndex() {
        return this.expandedIndex;
    }
    getForegroundOverlayCardIndex() {
        return this.expandedIndex >= 0 ? this.expandedIndex : this.focusedIndex;
    }
    isZenithExpanded() {
        return this.expandedIndex >= 0;
    }
    setZenithExpanded(cardIndex, expanded) {
        if (expanded) {
            void this.openFolderAt(cardIndex);
        }
        else if (this.expandedIndex === cardIndex) {
            void this.closeFolderAt(cardIndex);
        }
    }
    getCardPlaneFrameForIndex(index) {
        const card = this.cards[index];
        if (!card)
            return null;
        const plane = card.plate;
        plane.updateWorldMatrix(true, false);
        const center = plane.getWorldPosition(new THREE.Vector3());
        const quaternion = plane.getWorldQuaternion(new THREE.Quaternion());
        const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion).normalize();
        const hw = this.style.cardWidth * 0.5 * card.root.scale.x;
        const hh = this.style.cardHeight * 0.5 * card.root.scale.y;
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion).multiplyScalar(hw);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion).multiplyScalar(hh);
        return {
            center,
            normal,
            width: this.style.cardWidth * card.root.scale.x,
            height: this.style.cardHeight * card.root.scale.y,
            corners: [
                center.clone().sub(right).add(up),
                center.clone().add(right).add(up),
                center.clone().add(right).sub(up),
                center.clone().sub(right).sub(up),
            ],
        };
    }
    getSpotlightIndex() {
        return this.expandedIndex >= 0 ? this.expandedIndex : this.spotlightIndex;
    }
    getOrbAnchorForIndex(index, out = new THREE.Vector3()) {
        const card = this.cards[index];
        if (!card)
            return out.set(0, 0, 0);
        card.root.getWorldPosition(out);
        out.y += this.style.cardHeight * 0.45 * card.root.scale.y;
        out.z += 0.03;
        return out;
    }
    getUnderAnchorForIndex(index, out = new THREE.Vector3(), pad = 0.06) {
        const card = this.cards[index];
        if (!card)
            return out.set(0, 0, 0);
        card.root.getWorldPosition(out);
        out.y -= this.style.cardHeight * 0.5 * card.root.scale.y + pad;
        return out;
    }
    triggerBootAnimation() {
        this.bootAnimation = 1;
    }
    hasActiveFrameWork(epsilon = 0.001) {
        if (this.disposed || !this.visible)
            return false;
        if (this.motionVisual)
            return true;
        if (this.pendingSectionDeck && !this.pendingSectionDeck.complete)
            return true;
        if (this.layoutTransitionVisual)
            return true;
        if (this.layoutTargetsDirty)
            return true;
        if (Math.abs(this.bootAnimation) > epsilon)
            return true;
        if (this.transitionIntent !== "none")
            return true;
        for (const card of this.cards) {
            if (Math.abs(card.focusWeight - card.targetFocusWeight) > epsilon)
                return true;
            if (Math.abs(card.hoverWeight - card.targetHoverWeight) > epsilon)
                return true;
            if (Math.abs(card.openWeight - card.targetOpenWeight) > epsilon)
                return true;
            if (Math.abs(card.revealWeight - card.targetRevealWeight) > epsilon)
                return true;
            for (const action of card.actionRuntimes) {
                if (Math.abs(action.hover - action.targetHover) > epsilon)
                    return true;
            }
        }
        return false;
    }
    update(dt, route = "", hoveredIndex) {
        if (this.disposed)
            return;
        this.lastRoute = route;
        this.refreshXRBindings();
        if (this.pendingSectionDeck && !this.pendingSectionDeck.complete)
            this.stepPendingSectionDeck(1);
        if (typeof hoveredIndex === "number" && hoveredIndex >= 0 && this.cards[hoveredIndex]) {
            this.focusedIndex = hoveredIndex;
            this.spotlightIndex = hoveredIndex;
        }
        // PASS69.439: hover comes from the central semantic interaction bridge.
        // Do not raycast the same Spatial targets a second time inside this presenter.
        this.applyHoverTargets();
        this.rebuildLayoutTargets();
        this.sampleLayoutTransition(dt);
        if (!this.layoutTransitionVisual)
            this.samplePresentationMotion(dt);
        this.animateCards(dt);
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.detachXR();
        try { this.aquaGlassAuthority?.dispose?.(); } catch { }
        this.aquaGlassAuthority = null;
        try { this.accessibilityAccentAuthority?.dispose?.(); } catch { }
        this.accessibilityAccentAuthority = null;
        this.clearCards();
        try { if (this.searchStatusHit) detachXRInteractionTarget(this.searchStatusHit); } catch { }
        try {
            if (this.searchStatusTextMesh?.material)
                this.searchStatusTextMesh.material.map = null;
            if (this.searchStatusRoot)
                disposeObjectTree(this.searchStatusRoot);
        } catch { }
        try { if (this.searchStatusHit) disposeObjectTree(this.searchStatusHit); } catch { }
        try { this.searchStatusTextures?.searching?.dispose?.(); } catch { }
        try { this.searchStatusTextures?.noMatch?.dispose?.(); } catch { }
        this.searchStatusTextures = null;
        this.searchStatusTextTexture = null;
        this.disposeSharedCardGeometry();
        this.searchStatusRoot = null;
        this.searchStatusTextMesh = null;
        this.searchStatusTextTexture = null;
        this.searchStatusHit = null;
        this.motionVisual = null;
        this.motionMachine.reset();
        this.presentationInteractionLease = Object.freeze({ kind: SPATIAL_RAIL_PRESENTATION_LEASE_KIND.NONE, revision: 0 });
    }
    enterProjectsSubdirectory(_key) {
        // Intentionally left as a no-op in the pure XR rail.
        // Projects subdirectory behavior should be provided as folder content in XR.
    }
    exitProjectsSubdirectory() {
        // Intentionally a no-op for the same reason as enterProjectsSubdirectory.
    }
    getActiveProjectsSubdirKey() {
        return null;
    }
    isProjectsSubdirActive() {
        return false;
    }
    getActiveIndex() {
        return this.activeIndex;
    }
    isFolderOpenAt(index) {
        return this.expandedIndex === index;
    }
    isFolderClosingAt(index) {
        const card = this.cards[index];
        if (!card)
            return false;
        return this.expandedIndex !== index && card.openWeight > 0.001;
    }
    isFolderHoverSuppressedAt(index) {
        return this.expandedIndex >= 0 && this.expandedIndex !== index;
    }
    async openFolderAt(index) {
        const card = this.cards[index];
        if (!card || isProjectsSpatialSpec(card.spec) || !card.spec.folderContentFactory)
            return;
        if (this.expandedIndex === index)
            return;
        if (this.expandedIndex >= 0 && this.expandedIndex !== index) {
            await this.closeFolderAt(this.expandedIndex);
        }
        if (!card.folderInstance) {
            const instance = card.spec.folderContentFactory();
            instance.visible = true;
            card.folderInstance = instance;
            card.folderRoot.add(instance);
        }
        this.expandedIndex = index;
        this.activeIndex = index;
        card.targetOpenWeight = 1;
        this.emit({ type: "folder-open", cardIndex: index, cardId: card.spec.id });
    }
    async closeFolderAt(index) {
        const card = this.cards[index];
        if (!card)
            return;
        card.targetOpenWeight = 0;
        if (this.expandedIndex === index)
            this.expandedIndex = -1;
        this.emit({ type: "folder-close", cardIndex: index, cardId: card.spec.id });
    }
    hasFolderAt(index) {
        return !!this.cards[index]?.spec.folderContentFactory;
    }
    getFolderScreenAt(index) {
        return this.cards[index]?.folderInstance ?? null;
    }
    getActiveFolderScreen() {
        if (this.expandedIndex < 0)
            return null;
        return this.cards[this.expandedIndex]?.folderInstance ?? null;
    }
    getActiveTitleText() {
        const card = this.getFocusedCard();
        return card?.label ?? null;
    }
    getActiveBodyFullText() {
        const card = this.getFocusedCard();
        return card?.description ?? null;
    }
    getActiveBodyVisibleText() {
        return this.getActiveBodyFullText();
    }
    getActiveRailBodyText() {
        return this.getActiveBodyFullText();
    }
    getActiveRailTitleText() {
        return this.getActiveTitleText();
    }
    getActiveRailBodyVisibleText() {
        return this.getActiveBodyVisibleText();
    }
    getCardPlane(cardIndex) {
        return this.cards[cardIndex]?.plate ?? null;
    }
    getCardGroup(cardIndex) {
        return this.cards[cardIndex]?.root ?? null;
    }
    clampWorkspaceHeightOffset(value) {
        return THREE.MathUtils.clamp(
            Number.isFinite(Number(value)) ? Number(value) : this.workspaceHeightCommittedY,
            this.workspaceHeightMinY,
            this.workspaceHeightMaxY,
        );
    }
    applyWorkspaceHeightOffset(value, reason = "workspace-height-preview", commit = false) {
        const next = this.clampWorkspaceHeightOffset(value);
        this.workspaceHeightPreviewY = next;
        if (commit)
            this.workspaceHeightCommittedY = next;
        // This root is intentionally translation-only and Y-only. Reassert the
        // invariant on every semantic write so no gesture path can accumulate
        // X/Z drift, rotation, or scale.
        this.workspaceHeightRoot.position.set(0, next, 0);
        this.workspaceHeightRoot.quaternion.identity();
        this.workspaceHeightRoot.scale.setScalar(1);
        this.workspaceHeightRoot.updateMatrixWorld(true);
        this.workspaceHeightRoot.userData.jamosXRWorkspaceHeightOffsetY = next;
        this.workspaceHeightRoot.userData.jamosXRWorkspaceHeightCommittedY = this.workspaceHeightCommittedY;
        this.workspaceHeightRoot.userData.jamosXRWorkspaceHeightReason = reason;
        this.workspaceHeightRoot.userData.jamosXRWorkspaceHeightPolicy = "PASS69.460-session-local-y-only-above-railRoot";
        return next;
    }
    previewWorkspaceHeightOffset(value, reason = "workspace-height-preview") {
        return this.applyWorkspaceHeightOffset(value, reason, false);
    }
    commitWorkspaceHeightOffset(value, reason = "workspace-height-commit") {
        return this.applyWorkspaceHeightOffset(value, reason, true);
    }
    cancelWorkspaceHeightPreview(reason = "workspace-height-cancel") {
        return this.applyWorkspaceHeightOffset(this.workspaceHeightCommittedY, reason, false);
    }
    resetWorkspaceHeightOffset(reason = "workspace-height-session-reset") {
        this.workspaceHeightCommittedY = 0;
        this.workspaceHeightPreviewY = 0;
        return this.applyWorkspaceHeightOffset(0, reason, true);
    }
    getWorkspaceHeightState() {
        return Object.freeze({
            committedY: this.workspaceHeightCommittedY,
            previewY: this.workspaceHeightPreviewY,
            minY: this.workspaceHeightMinY,
            maxY: this.workspaceHeightMaxY,
            axis: "world-y-only",
            persistence: "xr-session-local",
        });
    }
    setRailAnchor(position, quaternion) {
        // forceAnchorAtWorld supplies a world-space pose. Convert it into the new
        // workspaceHeightRoot parent so a committed ergonomic Y offset never
        // corrupts world anchoring or introduces a double-height translation.
        _V2.set(position.x, position.y, position.z);
        this.workspaceHeightRoot.updateWorldMatrix(true, false);
        this.workspaceHeightRoot.worldToLocal(_V2);
        this.railRoot.position.copy(_V2);
        if (quaternion) {
            _Q1.set(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
            this.workspaceHeightRoot.getWorldQuaternion(_Q0).invert();
            _Q1.premultiply(_Q0);
            this.railRoot.quaternion.copy(_Q1);
        }
    }
    restoreStationaryStageLocalPose() {
        if (!this.isStationary())
            return false;
        // PASS69.429: the stationary presenter is stage-anchored. Restore only the
        // authored local rail frame; preserve scale/size state, Arc Track card
        // presentation, semantic focus, search state, and finite motion ownership.
        this.railRoot.position.set(0, this.style.railHeightOffset, -this.style.railForwardDistance);
        this.railRoot.rotation.set(this.style.railPitchRadians, 0, 0);
        this.railRoot.updateMatrixWorld(true);
        return true;
    }
    recenterInFrontOf(reference, distance = this.style.railForwardDistance, heightOffset = -0.08) {
        // PASS69.429 regression guard: this method is viewer/head-reference math.
        // A floor/stage root is never a legal input for stationary Spatial recovery.
        if (reference?.name === "XRFrontStageRoot")
            return false;
        reference.getWorldPosition(_V0);
        reference.getWorldQuaternion(_Q0);
        // Pass 24 Phase 1: stationary XR placement uses camera yaw only.
        // Full headset pitch/roll can tilt the rail or place its readable front behind the user.
        _V1.set(0, 0, -1).applyQuaternion(_Q0);
        _V1.y = 0;
        if (_V1.lengthSq() < 1e-6)
            _V1.set(0, 0, -1);
        _V1.normalize();
        _V2.copy(_V0).addScaledVector(_V1, Math.max(0.35, distance));
        _V2.y += heightOffset;
        const yawWorldQuat = _Q1.setFromUnitVectors(_V3.set(0, 0, -1), _V1);
        if (this.workspaceHeightRoot) {
            this.workspaceHeightRoot.updateWorldMatrix(true, false);
            this.workspaceHeightRoot.worldToLocal(_V2);
            this.workspaceHeightRoot.getWorldQuaternion(_Q0).invert();
            yawWorldQuat.premultiply(_Q0);
        }
        this.railRoot.position.copy(_V2);
        this.railRoot.quaternion.copy(yawWorldQuat);
        this.railRoot.rotation.x += this.style.railPitchRadians;
    }
    bindSession(session) {
        this.xrSession = session;
        this.selectListener = (event) => {
            this.handleSelect(event);
        };
        this.endListener = () => {
            this.detachXR();
        };
        this.inputSourcesListener = () => {
            this.refreshXRBindings();
        };
        // Direct select is disabled in production central-input mode; XRInputRaycaster/XRSemanticBridge owns activation.
        session.addEventListener("end", this.endListener);
        session.addEventListener("inputsourceschange", this.inputSourcesListener);
    }
    unbindSession() {
        // selectListener is retained as fallback reference but was never registered
        // on the session (central XR input owns activation); no removeEventListener needed.
        if (this.xrSession && this.endListener)
            this.xrSession.removeEventListener("end", this.endListener);
        if (this.xrSession && this.inputSourcesListener)
            this.xrSession.removeEventListener("inputsourceschange", this.inputSourcesListener);
        this.selectListener = null;
        this.endListener = null;
        this.inputSourcesListener = null;
        this.xrSession = null;
    }
    handleSelect(event) {
        if (this.inputLocked || this.xrInputLocked || this.presentationInteractionLease.kind !== SPATIAL_RAIL_PRESENTATION_LEASE_KIND.NONE)
            return;
        const handedness = (event.inputSource?.handedness ?? "none");
        const slot = handedness === "left" ? 0 : 1;
        const controller = this.xrControllers[slot] ?? this.xrControllers[slot === 0 ? 1 : 0];
        if (!controller) {
            this.selectByIndex(this.focusedIndex);
            return;
        }
        const hit = this.intersectInteractiveTargets(controller);
        if (!hit) {
            this.selectByIndex(this.focusedIndex);
            return;
        }
        if (hit.kind === "action") {
            const action = this.cards[hit.cardIndex]?.actionRuntimes[hit.actionIndex];
            if (!action)
                return;
            this.emit({
                type: "activate-action",
                handedness,
                cardIndex: hit.cardIndex,
                cardId: this.cards[hit.cardIndex].spec.id,
                actionIndex: hit.actionIndex,
                actionId: action.spec.id,
            });
            return;
        }
        if (hit.kind === "folder-close") {
            void this.closeFolderAt(hit.cardIndex);
            return;
        }
        this.focusedIndex = hit.cardIndex;
        this.activeIndex = hit.cardIndex;
        this.spotlightIndex = hit.cardIndex;
        this.emitFocusChanged(handedness);
        this.emit({ type: "activate-card", cardIndex: hit.cardIndex, cardId: this.cards[hit.cardIndex].spec.id, handedness });
    }
    getSharedCardGeometry() {
        if (!this.sharedCardGeometry)
            this.sharedCardGeometry = createSpatialCardSharedGeometry(this.style);
        return this.sharedCardGeometry;
    }
    disposeSharedCardGeometry() {
        if (!this.sharedCardGeometry)
            return;
        for (const geometry of Object.values(this.sharedCardGeometry)) {
            try { geometry?.dispose?.(); } catch { }
        }
        this.sharedCardGeometry = null;
    }
    createCardRuntime(spec, index) {
        const shell = createNeonShell(this.style, spec, this.getSharedCardGeometry());
        this.aquaGlassAuthority?.registerPlate?.(shell.plate, { cardId: spec.id, index, section: spec.section ?? this.lastRoute });
        this.accessibilityAccentAuthority?.registerSpatialShell?.(shell, { cardId: spec.id, index, section: spec.section ?? this.lastRoute });
        const root = new THREE.Group();
        root.name = `SpatialCard_${spec.id}`;
        root.userData.cardId = spec.id;
        root.userData.cardIndex = index;
        root.add(shell.root);
        const contentRoot = new THREE.Group();
        contentRoot.position.z = this.style.cardPlateDepth * 0.62;
        shell.root.add(contentRoot);
        if (spec.contentTexture) {
            const plane = new THREE.Mesh(new THREE.PlaneGeometry(this.style.cardWidth - this.style.contentInsetX * 2, this.style.cardHeight - this.style.contentInsetY * 2, 12, 1), new THREE.MeshBasicMaterial({
                map: spec.contentTexture,
                transparent: true,
                depthWrite: false,
                side: THREE.DoubleSide,
            }));
            plane.position.z = 0.005;
            contentRoot.add(plane);
        }
        if (spec.contentFactory) {
            const content = spec.contentFactory();
            contentRoot.add(content);
        }
        const surfaceConformance = createSpatialCardSurfaceConformanceState();
        surfaceConformance.surfaceMorph = this.layoutMode === 'rail' ? 1 : 0;
        attachSpatialCardSurfaceConformance(shell.root, surfaceConformance);
        const hitGeometry = createSpatialCardHitSurfaceGeometry(this.style.cardWidth, this.style.cardHeight, 8);
        const hitBasePositions = hitGeometry.attributes.position.array.slice();
        const hitMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
        hitMaterial.visible = false;
        const hitTarget = new THREE.Mesh(hitGeometry, hitMaterial);
        hitTarget.userData.kind = "card";
        hitTarget.userData.cardIndex = index;
        hitTarget.userData.cardId = spec.id;
        const actionDock = new THREE.Group();
        actionDock.position.set(0, this.style.actionY, this.style.actionZ);
        shell.root.add(actionDock);
        const actionRuntimes = this.createActionDock(spec, index, actionDock);
        const folderRoot = new THREE.Group();
        folderRoot.position.set(0, this.style.folderOffsetY, this.style.folderOffsetZ);
        folderRoot.scale.setScalar(this.style.folderScale);
        shell.root.add(folderRoot);
        const folderCloseHit = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.05), new THREE.MeshBasicMaterial({ visible: false }));
        folderCloseHit.userData.kind = "folder-close";
        folderCloseHit.userData.cardIndex = index;
        folderCloseHit.visible = false;
        return {
            spec,
            root,
            shellRoot: shell.root,
            plate: shell.plate,
            innerRing: shell.innerRing,
            outerRing: shell.outerRing,
            innerGlow: shell.innerGlow,
            outerGlow: shell.outerGlow,
            contentRoot,
            surfaceConformance,
            hitTarget,
            hitBasePositions,
            hitSurfaceDirty: true,
            actionDock,
            actionRuntimes,
            folderRoot,
            folderInstance: null,
            folderCloseHit,
            runtimeIndex: index,
            visibleOrdinal: -1,
            settledTrackPosition: 0,
            presentationTrackPosition: 0,
            surfaceTrackPosition: 0,
            presentationVisibility: spec.hidden ? 0 : 1,
            settledPosition: new THREE.Vector3(),
            settledQuaternion: new THREE.Quaternion(),
            presentationPosition: new THREE.Vector3(),
            presentationQuaternion: new THREE.Quaternion(),
            layoutPosition: new THREE.Vector3(),
            layoutQuaternion: new THREE.Quaternion(),
            focusWeight: 0,
            targetFocusWeight: 0,
            hoverWeight: 0,
            targetHoverWeight: 0,
            openWeight: 0,
            targetOpenWeight: 0,
            revealWeight: spec.hidden ? 0 : 1,
            targetRevealWeight: spec.hidden ? 0 : 1,
            hidden: !!spec.hidden,
        };
    }
    createActionDock(spec, cardIndex, parent) {
        if (isProjectsSpatialSpec(spec))
            return [];
        const actions = (spec.actions ?? []).filter((action) => action.visible !== false);
        if (!actions.length)
            return [];
        const runtimes = [];
        const totalWidth = (actions.length - 1) * this.style.actionSpacing;
        for (let i = 0; i < actions.length; i += 1) {
            const actionSpec = actions[i];
            const root = new THREE.Group();
            root.position.x = i * this.style.actionSpacing - totalWidth * 0.5;
            const accent = new THREE.Color(actionSpec.accentColor ?? DEFAULT_COLORS.actionBlue);
            const ring = createActionRing(this.style, accent);
            const glow = createActionGlow(this.style, accent);
            root.add(glow, ring);
            if (actionSpec.texture) {
                const iconPlane = new THREE.Mesh(new THREE.PlaneGeometry(this.style.actionRadius * 1.4, this.style.actionRadius * 1.4, 1, 1), new THREE.MeshBasicMaterial({
                    map: actionSpec.texture,
                    transparent: true,
                    depthWrite: false,
                    side: THREE.DoubleSide,
                }));
                iconPlane.position.z = this.style.actionDepth * 0.8;
                root.add(iconPlane);
            }
            else if (actionSpec.iconFactory) {
                const icon = actionSpec.iconFactory();
                root.add(icon);
            }
            const hit = new THREE.Mesh(new THREE.CylinderGeometry(this.style.actionRadius * 0.9, this.style.actionRadius * 0.9, 0.04, 18, 1, false), new THREE.MeshBasicMaterial({ visible: false }));
            hit.rotation.x = Math.PI * 0.5;
            hit.userData.kind = "action";
            hit.userData.cardIndex = cardIndex;
            hit.userData.actionIndex = i;
            hit.position.copy(root.position);
            parent.add(root);
            runtimes.push({
                spec: actionSpec,
                root,
                hit,
                ring,
                glow,
                targetHover: 0,
                hover: 0,
            });
        }
        return runtimes;
    }
    resolveAuthoredRailCardPresentationScale(spec) {
        const section = String(spec?.section ?? spec?.payload?.route ?? '').toLowerCase();
        if (section === 'about')
            return 1;
        return Math.max(0.05, Number(this.style.railCardPresentationScale) || 1);
    }
    resolveRailEnvelopeScale(visibleCards) {
        const layoutScale = this.developerRailScale / XR_DEVELOPER_LAYOUT_BASELINE.railScale;
        let maxSectionScale = 0;
        for (const card of visibleCards) {
            const authored = this.resolveAuthoredRailCardPresentationScale(card.spec);
            const section = String(card.spec?.section ?? card.spec?.payload?.route ?? '').toLowerCase();
            const developerSectionScale = section === 'about' ? 1 : this.normalRailCardScaleMultiplier;
            maxSectionScale = Math.max(maxSectionScale, authored * developerSectionScale);
        }
        return Math.max(0.01, maxSectionScale || Number(this.style.railCardPresentationScale) || 1) * layoutScale;
    }
    rebuildLayoutTargets() {
        // Pass 69.16: gate the expensive recompute. update() calls this every frame,
        // but the targets only change when layout mode / visible-card set changes.
        if (!this.layoutTargetsDirty) {
            try {
                window.__JAMOS_XR_PERFORMANCE_MONITOR__?.count && (window.__JAMOS_XR_PERFORMANCE_MONITOR__.count.dirtySkippedLayouts++);
            }
            catch { }
            return;
        }
        this.layoutTargetsDirty = false;
        this.rebuildLayoutTargetsNow();
    }
    rebuildLayoutTargetsNow() {
        const visible = this.ensureVisibleCardCache('visible-card-consumer');
        if (!visible.length)
            return;
        const motionState = this.motionMachine.getState();
        const presentationSteady = motionState.kind === SPATIAL_RAIL_MOTION_KIND.STEADY;
        if (this.layoutMode === "rail") {
            this.resolvedGridLayout = null;
            const count = visible.length;
            const projectsOnly = visible.every((card) => isProjectsSpatialSpec(card.spec));
            const cardScale = this.resolveRailEnvelopeScale(visible);
            const railGeometry = resolveSpatialCardRailTrackGeometry(this.style, count, { projectsOnly, cardScale });
            this.resolvedRailGeometry = railGeometry;
            this.userData.jamosXRResolvedRailGeometry = {
                routeClass: projectsOnly ? "projects" : "default",
                count,
                radius: railGeometry.radius,
                yawSpanRadians: railGeometry.yawSpanRadians,
                projectsExpandedProfile: projectsOnly && railGeometry.expanded === true,
                capacityAdjusted: railGeometry.capacityAdjusted === true,
                slotStepRadians: railGeometry.slotStepRadians,
                cardScale: railGeometry.cardScale,
                cardEnvelopeWidth: railGeometry.cardEnvelopeWidth,
                cardEnvelopeWidthUnscaled: railGeometry.cardEnvelopeWidthUnscaled,
                neighborGapMeters: railGeometry.neighborGapMeters,
                curvature: railGeometry.curvature,
                orientationStrength: railGeometry.orientationStrength,
                bendDirection: railGeometry.bendDirection,
                visualOrientationStrength: 0,
                surfaceConformance: 'master-track-derived-mesh-curvature',
                policy: "pass69.437-pass69.436-card-centers-preserved-y-toe-in-zero-track-conforming-surface",
            };
            this.layoutGuideField.configureRail({ geometry: railGeometry, cardHeight: this.style.cardHeight });
            this.userData.jamosXRSpatialLayoutGuideField = this.layoutGuideField.getDiagnosticSnapshot();
            let visibleOrdinal = 0;
            for (let i = 0; i < this.cards.length; i += 1) {
                const card = this.cards[i];
                card.runtimeIndex = i;
                if (card.hidden) {
                    card.visibleOrdinal = -1;
                    card.settledTrackPosition = 0;
                    card.settledPosition.set(0, -100, 0);
                    card.settledQuaternion.identity();
                    card.layoutPosition.copy(card.settledPosition);
                    card.layoutQuaternion.copy(card.settledQuaternion);
                    if (presentationSteady && !this.layoutTransitionVisual) {
                        card.presentationPosition.copy(card.settledPosition);
                        card.presentationQuaternion.copy(card.settledQuaternion);
                        card.presentationTrackPosition = 0;
                        card.surfaceTrackPosition = 0;
                        card.presentationVisibility = card.hidden ? 0 : 1;
                    }
                    continue;
                }
                card.visibleOrdinal = visibleOrdinal;
                const resolved = resolveSpatialCardRailSlotPoseInto(
                    card.settledPosition,
                    card.settledQuaternion,
                    visibleOrdinal,
                    count,
                    railGeometry,
                    _FRONTAL_RAIL_POSE_OPTIONS,
                );
                card.settledTrackPosition = resolved.trackPosition;
                card.layoutPosition.copy(card.settledPosition);
                card.layoutQuaternion.copy(card.settledQuaternion);
                if (presentationSteady && !this.layoutTransitionVisual) {
                    card.presentationPosition.copy(card.settledPosition);
                    card.presentationQuaternion.copy(card.settledQuaternion);
                    card.presentationTrackPosition = card.settledTrackPosition;
                    card.surfaceTrackPosition = card.settledTrackPosition;
                    card.presentationVisibility = card.hidden ? 0 : 1;
                }
                visibleOrdinal += 1;
            }
            this.updateSearchStatusPose();
        }
        else {
            this.resolvedRailGeometry = null;
            if (!this.isSpatialGridAvailable())
                throw new Error(`Spatial Grid unavailable: ${this.spatialGridHealth.reason || 'unknown'}`);
            const visibleRuntimeIndices = this.getVisibleRuntimeIndicesCache('grid-layout-resolve');
            const gridScale = this.developerGridScale / XR_DEVELOPER_LAYOUT_BASELINE.gridScale;
            let resolved = null;
            try {
                resolved = resolveSpatialCardGridLayout(this.style, visibleRuntimeIndices.length, {
                    columns: 4,
                    cardScale: Math.max(0.01, Number(this.style.gridCardPresentationScale) || 0.66) * gridScale,
                });
                if (!resolved || !Array.isArray(resolved.cells) || resolved.cells.length !== visibleRuntimeIndices.length)
                    throw new Error('Spatial Grid resolver returned an incomplete layout');
            }
            catch (error) {
                this.markSpatialGridUnavailable('grid-layout-resolver-failed', error);
                throw error;
            }
            this.resolvedGridLayout = Object.freeze({ ...resolved, visibleRuntimeIndices: Object.freeze(visibleRuntimeIndices.slice()) });
            this.userData.jamosXRResolvedSpatialGridLayout = {
                columns: resolved.columns,
                rows: resolved.rowCount,
                strideX: resolved.strideX,
                strideY: resolved.strideY,
                radius: resolved.radius,
                curvature: resolved.curvature,
                cardFaces: 'flat-identity-quaternion',
                rowGeometry: 'flat-master-row-guides',
                surfaceConformance: 'flat-zero-morph',
                policy: resolved.policy,
            };
            this.layoutGuideField.configureGrid({ layout: this.resolvedGridLayout });
            this.userData.jamosXRSpatialLayoutGuideField = this.layoutGuideField.getDiagnosticSnapshot();
            let visibleOrdinal = 0;
            for (let i = 0; i < this.cards.length; i += 1) {
                const card = this.cards[i];
                card.runtimeIndex = i;
                card.settledTrackPosition = 0;
                if (card.hidden) {
                    card.visibleOrdinal = -1;
                    card.settledPosition.set(0, -100, 0);
                    card.settledQuaternion.identity();
                }
                else {
                    card.visibleOrdinal = visibleOrdinal;
                    const cell = resolved.cells[visibleOrdinal];
                    card.settledPosition.fromArray(cell?.position ?? [0, 0, this.style.gridFrontZ]);
                    // Grid is a true flat-row layout. Card faces and row master guides
                    // are identity/flat; Rail curvature returns only through the shared morph.
                    card.settledQuaternion.identity();
                    visibleOrdinal += 1;
                }
                card.layoutPosition.copy(card.settledPosition);
                card.layoutQuaternion.copy(card.settledQuaternion);
                if (!this.layoutTransitionVisual) {
                    card.presentationPosition.copy(card.settledPosition);
                    card.presentationQuaternion.copy(card.settledQuaternion);
                    card.presentationTrackPosition = 0;
                    card.surfaceTrackPosition = 0;
                    card.presentationVisibility = card.hidden ? 0 : 1;
                }
            }
            this.updateSearchStatusPose();
        }
    }
    applyImmediateVisualState() {
        for (let i = 0; i < this.cards.length; i += 1) {
            const card = this.cards[i];
            card.focusWeight = i === this.focusedIndex ? 1 : 0;
            card.targetFocusWeight = card.focusWeight;
            card.hoverWeight = 0;
            card.targetHoverWeight = 0;
            card.openWeight = i === this.expandedIndex ? 1 : 0;
            card.targetOpenWeight = card.openWeight;
            card.revealWeight = card.hidden ? 0 : 1;
            card.targetRevealWeight = card.revealWeight;
            for (const action of card.actionRuntimes) {
                action.hover = 0;
                action.targetHover = 0;
            }
            this.applyCardVisual(card, 1);
        }
    }
    animateCards(dt) {
        const sharpness = Math.max(0.0001, this.style.transitionSharpness);
        const alpha = 1 - Math.exp(-sharpness * Math.max(0.0001, dt));
        this.bootAnimation = THREE.MathUtils.lerp(this.bootAnimation, 0, alpha * 0.6);
        for (let i = 0; i < this.cards.length; i += 1) {
            const card = this.cards[i];
            card.targetFocusWeight = i === this.focusedIndex ? 1 : 0;
            card.targetOpenWeight = i === this.expandedIndex ? 1 : 0;
            card.targetRevealWeight = card.hidden ? 0 : 1;
            card.focusWeight = THREE.MathUtils.lerp(card.focusWeight, card.targetFocusWeight, alpha);
            card.hoverWeight = THREE.MathUtils.lerp(card.hoverWeight, card.targetHoverWeight, alpha);
            card.openWeight = THREE.MathUtils.lerp(card.openWeight, card.targetOpenWeight, alpha);
            card.revealWeight = THREE.MathUtils.lerp(card.revealWeight, card.targetRevealWeight, alpha);
            for (const action of card.actionRuntimes) {
                action.hover = THREE.MathUtils.lerp(action.hover, action.targetHover, alpha);
            }
            this.applyCardVisual(card, alpha);
        }
    }
    applyCardVisual(card, _alpha) {
        const focus = card.focusWeight;
        const hover = card.hoverWeight;
        const open = card.openWeight;
        const reveal = card.revealWeight;
        const boot = this.bootAnimation;
        const bootScale = 1 + boot * 0.08;
        const revealScale = THREE.MathUtils.lerp(this.style.hiddenScale, 1, reveal);
        const layoutScale = this.layoutMode === 'grid'
            ? this.developerGridScale / XR_DEVELOPER_LAYOUT_BASELINE.gridScale
            : this.developerRailScale / XR_DEVELOPER_LAYOUT_BASELINE.railScale;
        const section = String(card.spec.section ?? card.spec.payload?.route ?? '').toLowerCase();
        const sectionScale = this.layoutMode === 'rail' && section !== 'about' ? this.normalRailCardScaleMultiplier : 1;
        const authoredPresentationScale = this.layoutMode === 'rail'
            ? this.resolveAuthoredRailCardPresentationScale(card.spec)
            : Math.max(0.01, Number(this.style.gridCardPresentationScale) || 0.66);
        const scale = (1 + (this.style.focusScale - 1) * focus + (this.style.hoverScale - 1) * hover)
            * bootScale * revealScale * layoutScale * sectionScale * authoredPresentationScale;
        card.root.position.copy(card.presentationPosition);
        card.root.position.y += this.style.focusLift * focus + boot * 0.03;
        card.root.position.z += -0.055 * focus - 0.018 * hover - 0.1 * open;
        card.root.quaternion.copy(card.presentationQuaternion);
        card.root.scale.setScalar(scale);
        card.root.visible = reveal > 0.002 && card.presentationVisibility > 0.5;
        const plateMat = card.plate.material;
        const innerMat = card.innerRing.material;
        const outerMat = card.outerRing.material;
        const innerGlowMat = card.innerGlow.material;
        const outerGlowMat = card.outerGlow.material;
        plateMat.opacity = (card.spec.opacity ?? 0.1) + focus * 0.05 + open * 0.04;
        innerMat.opacity = THREE.MathUtils.clamp(0.88 + focus * 0.08 + hover * 0.03 + open * 0.01, 0, 1);
        outerMat.opacity = THREE.MathUtils.clamp(0.84 + focus * 0.09 + hover * 0.03 + open * 0.02, 0, 1);
        innerGlowMat.opacity = 0.14 + focus * 0.18 + hover * 0.05 + open * 0.12;
        outerGlowMat.opacity = 0.17 + focus * 0.16 + hover * 0.05 + open * 0.1;
        writeSpatialCardSurfaceConformanceState(
            card.surfaceConformance,
            this.layoutGuideField.railRadius,
            this.layoutGuideField.railCurvature,
            Number(card.surfaceTrackPosition ?? card.presentationTrackPosition) || 0,
            this.layoutGuideField.surfaceMorph,
            scale,
        );
        if (this.isCardInteractionGateOpen())
            this.updateCardHitSurfaceConformance(card);
        else
            card.hitSurfaceDirty = true;
        card.hitTarget.position.copy(card.root.position);
        card.hitTarget.quaternion.copy(card.root.quaternion);
        card.hitTarget.scale.copy(card.root.scale);
        card.hitTarget.visible = card.root.visible;
        card.actionDock.visible = card.actionRuntimes.length > 0 && (focus > 0.18 || open > 0.12);
        card.actionDock.position.y = this.style.actionY - open * 0.02;
        card.actionDock.position.z = this.style.actionZ + open * 0.03;
        // PASS69.471: action hit meshes live under hitsRoot, while the visible
        // action controls live under cardsRoot/card/actionDock.  The old code copied
        // WORLD action poses directly into hitsRoot LOCAL transforms, which displaced
        // the invisible Open/Link target whenever railRoot carried its normal pitch /
        // forward / height transform.  That let the link target intercept the card
        // body. Convert the visible action's world matrix into hitsRoot-local space
        // before applying the cylinder's fixed face-forward orientation.
        this.hitsRoot.updateWorldMatrix(true, false);
        _M0.copy(this.hitsRoot.matrixWorld).invert();
        for (let i = 0; i < card.actionRuntimes.length; i += 1) {
            const action = card.actionRuntimes[i];
            const material = action.ring.material;
            const glowMaterial = action.glow.material;
            const actionScale = 1 + action.hover * 0.08 + focus * 0.04;
            action.root.scale.setScalar(actionScale);
            action.hit.visible = card.actionDock.visible;
            action.root.updateWorldMatrix(true, false);
            _M1.multiplyMatrices(_M0, action.root.matrixWorld);
            _M1.decompose(_V0, _Q0, _V1);
            action.hit.position.copy(_V0);
            action.hit.quaternion.copy(_Q0).multiply(_Q1.setFromAxisAngle(_X_AXIS, Math.PI * 0.5));
            action.hit.scale.copy(_V1);
            action.hit.userData.jamosXRActionHitPoseAuthority = 'PASS69.471-visible-action-world-to-hitsRoot-local';
            material.opacity = THREE.MathUtils.clamp(0.82 + action.hover * 0.15 + focus * 0.03, 0, 1);
            glowMaterial.opacity = 0.15 + action.hover * 0.16 + focus * 0.04;
        }
        const folderVisible = !isProjectsSpatialSpec(card.spec) && !!card.spec.folderContentFactory && (open > 0.01 || card.folderInstance !== null);
        card.folderRoot.visible = folderVisible;
        card.folderRoot.position.set(0, this.style.folderOffsetY + open * 0.015, this.style.folderOffsetZ + open * 0.06);
        card.folderRoot.scale.setScalar(this.style.folderScale * (0.8 + open * 0.2));
        if (card.folderInstance) {
            card.folderInstance.visible = open > 0.01;
        }
        card.folderCloseHit.visible = folderVisible && open > 0.08;
        if (card.folderCloseHit.visible) {
            // Same transform-space rule as action hits: folderCloseHit is a
            // hitsRoot child, so derive its local pose from the visible folderRoot
            // instead of writing world coordinates into a local transform.
            card.folderRoot.updateWorldMatrix(true, false);
            _M1.multiplyMatrices(_M0, card.folderRoot.matrixWorld);
            _M1.decompose(_V0, _Q0, _V1);
            _V2.set(0, this.style.cardHeight * 0.4, 0.02).applyMatrix4(_M1);
            card.folderCloseHit.position.copy(_V2);
            card.folderCloseHit.quaternion.copy(_Q0);
            card.folderCloseHit.scale.copy(_V1);
            card.folderCloseHit.userData.jamosXRFolderCloseHitPoseAuthority = 'PASS69.471-visible-folder-world-to-hitsRoot-local';
        }
    }
    applyHoverTargets() {
        if (!this.semanticHoverDirty)
            return;
        this.semanticHoverDirty = false;
        for (const card of this.cards) {
            card.targetHoverWeight = 0;
            for (const action of card.actionRuntimes)
                action.targetHover = 0;
        }
        for (const state of this.semanticHoverBySource.values()) {
            if (state.cardIndex < 0 || !this.cards[state.cardIndex])
                continue;
            const card = this.cards[state.cardIndex];
            if (state.kind === "card")
                card.targetHoverWeight = Math.max(card.targetHoverWeight, 1);
            else if (state.kind === "action") {
                card.targetHoverWeight = Math.max(card.targetHoverWeight, 0.55);
                const action = card.actionRuntimes[state.actionIndex];
                if (action)
                    action.targetHover = 1;
            }
            else if (state.kind === "folder-close")
                card.targetHoverWeight = Math.max(card.targetHoverWeight, 0.4);
        }
    }
    intersectInteractiveTargets(controller) {
        this.raycaster.far = this.style.controllerRayLength;
        this.setRayFromController(controller);
        const targets = this.pickTargetsScratch;
        targets.length = 0;
        for (const card of this.cards) {
            if (card.hitTarget.visible)
                targets.push(card.hitTarget);
            if (card.folderCloseHit.visible)
                targets.push(card.folderCloseHit);
            for (const action of card.actionRuntimes)
                if (action.hit.visible)
                    targets.push(action.hit);
        }
        const intersections = this.pickHitsScratch;
        intersections.length = 0;
        this.raycaster.intersectObjects(targets, false, intersections);
        if (!intersections.length)
            return null;
        const hit = intersections[0].object;
        intersections.length = 0;
        const kind = hit.userData.kind ?? "card";
        const cardIndex = Number(hit.userData.cardIndex ?? -1);
        const actionIndex = Number(hit.userData.actionIndex ?? -1);
        if (cardIndex < 0 || !this.cards[cardIndex])
            return null;
        return { kind, cardIndex, actionIndex, object: hit };
    }
    setRayFromController(controller) {
        const maybeFn = this.raycaster.setFromXRController;
        if (typeof maybeFn === "function") {
            maybeFn.call(this.raycaster, controller);
            return;
        }
        controller.updateWorldMatrix(true, false);
        const origin = controller.getWorldPosition(_V0);
        const direction = _V1.set(0, 0, -1).applyQuaternion(controller.getWorldQuaternion(_Q0)).normalize();
        this.raycaster.set(origin, direction);
    }
    clampVisibleIndex(index) {
        const visibleIndices = this.getVisibleRuntimeIndicesCache('clamp-visible-index');
        if (!visibleIndices.length)
            return 0;
        const clamped = THREE.MathUtils.clamp(index, 0, this.cards.length - 1);
        const ordinal = this.visibleOrdinalByRuntimeIndex[clamped] ?? -1;
        if (ordinal >= 0)
            return clamped;
        const first = visibleIndices[0];
        let nearest = first;
        let bestDist = Math.abs(first - clamped);
        for (const i of visibleIndices) {
            const dist = Math.abs(i - clamped);
            if (dist < bestDist) {
                nearest = i;
                bestDist = dist;
            }
        }
        return nearest;
    }
    getVisibleCardCount() {
        return this.getVisibleRuntimeIndicesCache('visible-card-count').length;
    }
    getFocusedCard() {
        return this.cards[this.focusedIndex]?.spec ?? null;
    }
    emitFocusChanged(handedness = "none") {
        this.emit({
            type: "focus-changed",
            cardIndex: this.focusedIndex,
            cardId: this.cards[this.focusedIndex]?.spec.id,
            handedness,
        });
    }
    emit(event) {
        this.onEvent?.(event);
    }
    clearCards() {
        const decks = [this.activeSectionDeck, this.warmSectionDeck, this.pendingSectionDeck].filter(Boolean);
        const seenCards = new Set();
        for (const deck of decks) {
            if (!deck?.cards)
                continue;
            for (const card of deck.cards) {
                if (seenCards.has(card))
                    continue;
                seenCards.add(card);
                this.disposeCardRuntime(card);
            }
            deck.cards.length = 0;
        }
        for (const card of this.cards) {
            if (seenCards.has(card))
                continue;
            this.disposeCardRuntime(card);
        }
        this.activeSectionDeck = null;
        this.warmSectionDeck = null;
        this.pendingSectionDeck = null;
        this.cards = [];
        this.semanticHoverBySource.clear();
        this.semanticHoverDirty = true;
        this.visibleRuntimeIndices.length = 0;
        this.visibleCardsCache.length = 0;
        this.visibleOrdinalByRuntimeIndex.length = 0;
        this.visibleCardCacheDirty = true;
        this.focusedIndex = 0;
        this.gridFocusIndex = 0;
        this.spotlightIndex = 0;
        this.activeIndex = -1;
        this.expandedIndex = -1;
    }
    getGatewayPresentationRoot() {
        return this.railRoot ?? this;
    }
}
function makeSpatialSectionDeckSignature(specs = []) {
    return specs.map((spec, index) => {
        const actionIds = Array.isArray(spec?.actions) ? spec.actions.map((action) => String(action?.id ?? '')).join(',') : '';
        return [
            index,
            String(spec?.id ?? ''),
            String(spec?.section ?? spec?.payload?.route ?? ''),
            String(spec?.label ?? ''),
            String(spec?.subLabel ?? ''),
            String(spec?.description ?? ''),
            spec?.hidden ? '1' : '0',
            actionIds,
        ].join('~');
    }).join('||');
}
function resolveSpatialRailMotionProgress(elapsed, duration, delay) {
    return THREE.MathUtils.clamp((Math.max(0, elapsed) - Math.max(0, delay)) / Math.max(0.001, duration), 0, 1);
}
function easeSpatialRailInOut(t) {
    const p = THREE.MathUtils.clamp(t, 0, 1);
    return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) * 0.5;
}
function easeSpatialRailOut(t) {
    const p = THREE.MathUtils.clamp(t, 0, 1);
    return 1 - Math.pow(1 - p, 4);
}
function createSpatialSearchStatusTexture(text) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowColor = "rgba(53,217,255,0.70)";
        ctx.shadowBlur = 28;
        ctx.fillStyle = "#effcff";
        ctx.font = "800 92px Inter, Avenir Next, Segoe UI, Arial, sans-serif";
        ctx.fillText(String(text || ""), canvas.width * 0.5, canvas.height * 0.5);
        ctx.shadowBlur = 0;
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    return texture;
}
function createSpatialCardSharedGeometry(style) {
    const mark = (geometry, role) => {
        geometry.userData = geometry.userData ?? {};
        geometry.userData.jamosSpatialSharedGeometry = true;
        geometry.userData.jamosSpatialSharedGeometryRole = role;
        return geometry;
    };
    const plateShape = createRoundedRectShape(style.cardWidth, style.cardHeight, style.cardRadius, 12);
    const plateGeometry = mark(extrudeShape(plateShape, style.cardPlateDepth, 18), 'plate');
    const makeRing = (outerWidth, outerHeight, outerRadius, thickness, depth, curveSegments, role) => {
        const innerWidth = Math.max(0.001, outerWidth - thickness * 2);
        const innerHeight = Math.max(0.001, outerHeight - thickness * 2);
        const innerRadius = Math.max(0.001, outerRadius - thickness);
        const ringShape = createRingShape(outerWidth, outerHeight, outerRadius, innerWidth, innerHeight, innerRadius, 12);
        return mark(extrudeShape(ringShape, depth, curveSegments), role);
    };
    return Object.freeze({
        plateGeometry,
        innerRingGeometry: makeRing(
            style.cardWidth - style.innerInset * 2,
            style.cardHeight - style.innerInset * 2,
            Math.max(0.001, style.cardRadius - style.innerInset),
            style.innerThickness,
            style.cardRingDepth,
            18,
            'inner-ring',
        ),
        outerRingGeometry: makeRing(
            style.cardWidth + style.outerGap * 2 + style.outerThickness * 2,
            style.cardHeight + style.outerGap * 2 + style.outerThickness * 2,
            style.cardRadius + style.outerGap + style.outerThickness,
            style.outerThickness,
            style.cardRingDepth,
            18,
            'outer-ring',
        ),
        innerGlowGeometry: makeRing(
            style.cardWidth - style.innerInset * 2 + 0.012,
            style.cardHeight - style.innerInset * 2 + 0.012,
            Math.max(0.001, style.cardRadius - style.innerInset + 0.006),
            style.innerThickness + 0.016,
            0.0015,
            16,
            'inner-glow',
        ),
        outerGlowGeometry: makeRing(
            style.cardWidth + style.outerGap * 2 + 0.022,
            style.cardHeight + style.outerGap * 2 + 0.022,
            style.cardRadius + style.outerGap + 0.011,
            style.outerThickness + 0.028,
            0.0015,
            16,
            'outer-glow',
        ),
    });
}
function createNeonShell(style, spec, sharedGeometry = null) {
    const root = new THREE.Group();
    const plateTint = new THREE.Color(spec.plateTint ?? DEFAULT_COLORS.plateTint);
    const edgeTint = new THREE.Color(spec.accentColor ?? DEFAULT_COLORS.plateEdgeTint);
    const innerStroke = new THREE.Color(spec.innerStroke ?? DEFAULT_COLORS.innerStroke);
    const outerStroke = new THREE.Color(spec.outerStroke ?? DEFAULT_COLORS.outerStroke);
    const glowColor = new THREE.Color(spec.glowColor ?? spec.accentColor ?? DEFAULT_COLORS.glowBlue);
    const plateGeometry = sharedGeometry?.plateGeometry ?? (() => {
        const plateShape = createRoundedRectShape(style.cardWidth, style.cardHeight, style.cardRadius, 12);
        return extrudeShape(plateShape, style.cardPlateDepth, 18);
    })();
    const plate = new THREE.Mesh(plateGeometry, new THREE.MeshBasicMaterial({
        color: plateTint,
        transparent: true,
        opacity: spec.opacity ?? 0.1,
        depthTest: true,
        depthWrite: false,
        side: THREE.FrontSide,
        toneMapped: false,
        fog: false,
    }));
    const innerRing = createRingMesh({
        outerWidth: style.cardWidth - style.innerInset * 2,
        outerHeight: style.cardHeight - style.innerInset * 2,
        outerRadius: Math.max(0.001, style.cardRadius - style.innerInset),
        thickness: style.innerThickness,
        depth: style.cardRingDepth,
        color: innerStroke,
        opacity: 0.98,
        emissiveIntensity: 1.9,
    }, sharedGeometry?.innerRingGeometry);
    const outerRing = createRingMesh({
        outerWidth: style.cardWidth + style.outerGap * 2 + style.outerThickness * 2,
        outerHeight: style.cardHeight + style.outerGap * 2 + style.outerThickness * 2,
        outerRadius: style.cardRadius + style.outerGap + style.outerThickness,
        thickness: style.outerThickness,
        depth: style.cardRingDepth,
        color: outerStroke,
        opacity: 0.96,
        emissiveIntensity: 1.45,
    }, sharedGeometry?.outerRingGeometry);
    const innerGlow = createGlowRing({
        outerWidth: style.cardWidth - style.innerInset * 2 + 0.012,
        outerHeight: style.cardHeight - style.innerInset * 2 + 0.012,
        outerRadius: Math.max(0.001, style.cardRadius - style.innerInset + 0.006),
        thickness: style.innerThickness + 0.016,
        depth: 0.0015,
        color: innerStroke,
        opacity: 0.14,
    }, sharedGeometry?.innerGlowGeometry);
    const outerGlow = createGlowRing({
        outerWidth: style.cardWidth + style.outerGap * 2 + 0.022,
        outerHeight: style.cardHeight + style.outerGap * 2 + 0.022,
        outerRadius: style.cardRadius + style.outerGap + 0.011,
        thickness: style.outerThickness + 0.028,
        depth: 0.0015,
        color: glowColor,
        opacity: 0.18,
    }, sharedGeometry?.outerGlowGeometry);
    outerGlow.position.z = -0.009;
    outerRing.position.z = -0.004;
    plate.position.z = 0;
    innerRing.position.z = 0.005;
    innerGlow.position.z = 0.009;
    root.add(outerGlow, outerRing, plate, innerRing, innerGlow);
    return { root, plate, innerRing, outerRing, innerGlow, outerGlow };
}
function createActionRing(style, color) {
    const shape = createRingShape(style.actionRadius * 2.2, style.actionRadius * 2.2, style.actionRadius * 1.1, style.actionRadius * 1.3, style.actionRadius * 1.3, style.actionRadius * 0.65);
    const geometry = extrudeShape(shape, style.actionDepth, 14);
    return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.97,
        depthTest: true,
        depthWrite: false,
        side: THREE.FrontSide,
        toneMapped: false,
        fog: false,
    }));
}
function createActionGlow(style, color) {
    const shape = createRingShape(style.actionRadius * 2.5, style.actionRadius * 2.5, style.actionRadius * 1.24, style.actionRadius * 1.05, style.actionRadius * 1.05, style.actionRadius * 0.52);
    const geometry = extrudeShape(shape, 0.001, 12);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.15,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
    }));
    mesh.position.z = -0.004;
    return mesh;
}
function createRingMesh(options, sharedGeometry = null) {
    const innerWidth = Math.max(0.001, options.outerWidth - options.thickness * 2);
    const innerHeight = Math.max(0.001, options.outerHeight - options.thickness * 2);
    const innerRadius = Math.max(0.001, options.outerRadius - options.thickness);
    const geometry = sharedGeometry ?? (() => {
        const ringShape = createRingShape(options.outerWidth, options.outerHeight, options.outerRadius, innerWidth, innerHeight, innerRadius, 12);
        return extrudeShape(ringShape, options.depth, 18);
    })();
    return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        color: options.color,
        transparent: options.opacity < 0.999,
        opacity: options.opacity,
        depthTest: true,
        depthWrite: options.opacity >= 0.999,
        side: THREE.FrontSide,
        toneMapped: false,
        fog: false,
    }));
}
function createGlowRing(options, sharedGeometry = null) {
    const innerWidth = Math.max(0.001, options.outerWidth - options.thickness * 2);
    const innerHeight = Math.max(0.001, options.outerHeight - options.thickness * 2);
    const innerRadius = Math.max(0.001, options.outerRadius - options.thickness);
    const geometry = sharedGeometry ?? (() => {
        const ringShape = createRingShape(options.outerWidth, options.outerHeight, options.outerRadius, innerWidth, innerHeight, innerRadius, 12);
        return extrudeShape(ringShape, options.depth, 16);
    })();
    return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        color: options.color,
        transparent: true,
        opacity: options.opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
    }));
}
function createRoundedRectShape(width, height, radius, horizontalSegments = 1) {
    const hw = width * 0.5;
    const hh = height * 0.5;
    const r = Math.min(radius, hw, hh);
    const segments = Math.max(1, Math.floor(Number(horizontalSegments) || 1));
    const shape = new THREE.Shape();
    shape.moveTo(-hw + r, -hh);
    for (let i = 1; i <= segments; i += 1)
        shape.lineTo(THREE.MathUtils.lerp(-hw + r, hw - r, i / segments), -hh);
    shape.absarc(hw - r, -hh + r, r, -Math.PI * 0.5, 0, false);
    shape.lineTo(hw, hh - r);
    shape.absarc(hw - r, hh - r, r, 0, Math.PI * 0.5, false);
    for (let i = 1; i <= segments; i += 1)
        shape.lineTo(THREE.MathUtils.lerp(hw - r, -hw + r, i / segments), hh);
    shape.absarc(-hw + r, hh - r, r, Math.PI * 0.5, Math.PI, false);
    shape.lineTo(-hw, -hh + r);
    shape.absarc(-hw + r, -hh + r, r, Math.PI, Math.PI * 1.5, false);
    shape.closePath();
    return shape;
}
function createRingShape(outerWidth, outerHeight, outerRadius, innerWidth, innerHeight, innerRadius, horizontalSegments = 1) {
    const outer = createRoundedRectShape(outerWidth, outerHeight, outerRadius, horizontalSegments);
    const hole = createRoundedRectShape(innerWidth, innerHeight, innerRadius, horizontalSegments);
    outer.holes.push(new THREE.Path(hole.getPoints(64).reverse()));
    return outer;
}
function extrudeShape(shape, depth, curveSegments) {
    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: false,
        curveSegments,
        steps: 1,
    });
    geometry.translate(0, 0, -depth * 0.5);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    geometry.computeVertexNormals();
    return geometry;
}
function disposeObjectTree(root) {
    root.traverse((obj) => {
        const maybeMesh = obj;
        if (maybeMesh.geometry && maybeMesh.geometry.userData?.jamosSpatialSharedGeometry !== true)
            maybeMesh.geometry.dispose();
        const material = (maybeMesh.material ?? null);
        if (Array.isArray(material)) {
            for (const mat of material)
                disposeMaterial(mat);
        }
        else if (material) {
            disposeMaterial(material);
        }
    });
}
function disposeMaterial(material) {
    const texKeys = [
        "map",
        "alphaMap",
        "emissiveMap",
        "normalMap",
        "roughnessMap",
        "metalnessMap",
        "transmissionMap",
    ];
    for (const key of texKeys) {
        const tex = material[key];
        if (tex)
            tex.dispose();
    }
    material.dispose();
}
