import * as THREE from "three";
import { XR_IMMERSIVE_RAIL_SPACING_BASELINE, XR_IMMERSIVE_RAIL_SPACING_MAX, XR_IMMERSIVE_RAIL_SPACING_MIN, XR_IMMERSIVE_RAIL_SPACING_STEP, XR_IMMERSIVE_GRID_GAP_X_BASELINE, XR_IMMERSIVE_GRID_GAP_Y_BASELINE, } from './XRLayoutRuntime.js';
import { ImmersiveCardRailXR as RewriteImmersiveCardRailXR, } from "./xr/ImmersiveCardRailXR.js?v=home-card-graphics-1";
import { sharedXRSectionNavigationAuthority, XR_SECTION_DIRTY, } from "./xr/navigation/XRSectionNavigationAuthority.js";
import { attachXRInteractionTarget, detachXRInteractionTarget, detachXRInteractionTargetGroup, batchXRInteractionTargetMutation, XR_INTERACTION_LAYER, } from "./XRInteractionTargets.js";
const XR_GRID_HOVER_STABILITY_MS = 72;
const XR_GRID_HOVER_EXIT_GRACE_MS = 96;
const XR_RAIL_HOVER_SOURCE_EXIT_GRACE_MS = 54;
const DEFAULT_STYLE = {
    // The rewrite uses CardRail's source layout units directly and the wrapper
    // applies xrUnitScale to the rewrite object. This preserves CardRail math
    // while reaching the required ~80-inch XR scale.
    xrUnitScale: 0.36,
    cardWidth: 3.6,
    cardHeight: 2.0,
    spacing: XR_IMMERSIVE_RAIL_SPACING_BASELINE,
    // Canonical authored card scale.
    scale: 1.0,
    cornerRadius: 0.3,
    roundedCorners: true,
    frameScaleX: 1.52,
    frameScaleY: 1.63,
    cardColor: "#0b2136",
    frameColor: "#1e6aa8",
    textColor: "#e6f2ff",
    subTextColor: "#9ec8ff",
    glowColor: "#78c8ff",
    textGlow: 0.8,
    glowGain: 1.2,
    borderWidth: 0.03,
    cardGlow: 0.8,
    fillAlpha: 0.58,
    depthStep: 0.88,
    depthPow: 1.08,
    yStep: 0.08,
    tiltDeg: 13,
    scaleDrop: 0.18,
    scalePow: 1.0,
    alphaFalloff: 0.16,
    gridCols: 3,
    gridGapX: XR_IMMERSIVE_GRID_GAP_X_BASELINE,
    gridGapY: XR_IMMERSIVE_GRID_GAP_Y_BASELINE,
    gridScale: 0.72,
    gridZStep: 0.0,
    gridOffsetY: 0.52,
    videoCornerRadius: 0.12,
    videoScale: 0.90,
    spotDim: 0.42,
    marginTitleToSub: 0.04,
    marginSubToIcons: 0.06,
    marginIconsToVideo: 0.08,
    marginVideoToDesc: 0.08,
    bottomHeaderFrac: 0.25,
    bottomHeaderPad: 0.12,
    iconMaxWidthFrac: 0.86,
    videoLift: 0.0,
    railVisibleDistance: 4.0,
    gridVisibleRows: 3,
    gridVisibleCols: 2,
    transitionSharpness: 12.0,
    movementSharpness: 12.0,
    opacitySharpness: 14.0,
    typewriterRate: 42.0,
    hitDepth: 0.055,
    actionRadius: 0.19,
    actionSpacing: 0.38,
    actionDockY: -1.31,
    actionDockZ: 0.06,
    recenterForwardDistance: 2.32,
    recenterHeight: 1.12,
    recenterPitchDeg: -4.0,
    renderOrderBase: 2000,
};
const FRAME_TEXTURE_URLS = Array.from({ length: 10 }, (_, i) => {
    const n = String(i + 1).padStart(2, "0");
    return `/xr_primitives/cardrail_frames/neon_frame_morph_${n}_true_alpha.png`;
});
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q0 = new THREE.Quaternion();
const _raycaster = new THREE.Raycaster();
const IMMERSIVE_CARD_BODY_TARGET_GROUP = "immersive-card-rail:generated-hit-plane";
const IMMERSIVE_CARD_BODY_LOCAL_FRONT_OFFSET = 0.004;
function normalizeId(input, fallback) {
    const s = String(input ?? "").trim();
    if (!s)
        return fallback;
    return s.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || fallback;
}
function actionIconKey(actionId, label = "") {
    const key = `${actionId} ${label}`.toLowerCase();
    if (key.includes("subdir:unity") || key.includes("unity"))
        return "unity";
    if (key.includes("subdir:ux") || key.includes(" ux") || key.endsWith("ux"))
        return "ux";
    if (key.includes("subdir:3d") || key.includes("3d"))
        return "3d";
    if (key.includes("curriculum"))
        return "curriculum";
    if (key.includes("folder"))
        return "folder";
    if (key.includes("video") || key.includes("play") || key.includes("preview"))
        return "play";
    if (key.includes("doc") || key.includes("document") || key.includes("resume"))
        return "document";
    if (key.includes("github"))
        return "github";
    if (key.includes("linkedin"))
        return "linkedin";
    if (key.includes("mail") || key.includes("email"))
        return "mail";
    if (key.includes("link") || key.includes("open"))
        return "link";
    return actionId || "link";
}
function itemIconKey(item) {
    const section = String(item.section ?? "").toLowerCase();
    const label = String(item.label ?? "").toLowerCase();
    const key = `${section} ${label}`;
    if (key.includes("project"))
        return "projects";
    if (key.includes("skill"))
        return "skills";
    if (key.includes("contact"))
        return "contact";
    if (key.includes("resume"))
        return "resume";
    if (key.includes("setting"))
        return "settings";
    if (key.includes("media") || key.includes("video"))
        return "media";
    return "about";
}
function normalizeActionKey(input) {
    return normalizeId(input, "");
}
function itemRoute(item) {
    return String(item?.payload?.route ?? item?.section ?? "").toLowerCase();
}
function itemTargetRoute(item) {
    return String(item?.payload?.targetRoute ?? item?.payload?.routeTarget ?? "").toLowerCase();
}
function isProjectItem(item) {
    const route = itemRoute(item);
    const payload = (item?.payload ?? {});
    return route === "projects" || String(item?.section ?? "").toLowerCase() === "projects" || payload.kind === "project" || payload.projectId != null;
}
function isVideoAction(actionId) {
    const key = normalizeActionKey(actionId);
    return ["video", "play", "preview", "media", "open-video", "project-video"].includes(key);
}
export class ImmersiveCardRailXR extends THREE.Group {
    railRoot = new THREE.Group();
    cardsRoot = new THREE.Group();
    hitsRoot = new THREE.Group();
    fxRoot = new THREE.Group();
    style;
    ownerId;
    onEvent;
    rewrite;
    counterparts;
    items = [];
    convertedItems = [];
    lastAppliedItemSignature = "";
    lastAppliedRouteKey = "";
    sectionRouteDescriptor = null;
    interactionRegistrationActive = true;
    hoveredCardIndex = null;
    railHoverBySource = new Map();
    railHoverAuthoritySourceId = null;
    railHoverAuthorityReleaseDueAt = 0;
    railHoverPendingNavigation = null;
    gridHoverBySource = new Map();
    gridHoverAuthoritySourceId = null;
    gridHoverPendingCommit = null;
    gridHoverNavigationSuppressed = false;
    gridHoverViewportSuppressed = false;
    requestFiniteFrameWork;
    interactionSuspensionReasons = new Set();
    selectedCardIndex = null;
    accessibilityFramesEnabled = false;
    registeredObjects = [];
    retiredProxyGeometry = new THREE.PlaneGeometry(1, 1, 1, 1);
    retiredInvisibleHitMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, depthTest: false, colorWrite: false, side: THREE.DoubleSide, toneMapped: false });
    debugGeneratedHitPlaneMaterial = new THREE.MeshBasicMaterial({ color: 0x00eaff, transparent: true, opacity: 0.18, depthWrite: false, depthTest: false, colorWrite: true, wireframe: true, side: THREE.DoubleSide, toneMapped: false });
    retiredCardHitProxyPool = [];
    activeGeneratedCardHitPlanes = [];
    generatedCardHitPlaneByIndex = new Map();
    generatedCardHitPlaneMeta = new WeakMap();
    interactionLayerDirty = true;
    routeTransitionPending = false;
    pendingLayoutRecovery = false;
    pendingLayoutRecoveryReason = '';
    lastGeneratedHitPlaneSelectionArmedKey = '';
    primitiveProxyDebugVisible = false;
    lastActivationSignature = "";
    lastActivationAtMs = 0;
    authoredCardRailCloneSource = null;
    authoredCardRailCloneSignature = '';
    authoredCardRailCloneIntegrated = false;
    authoredCardRailCloneHidden = false;
    authoredRailScaleCalibrationLocked = false;
    authoredRailScaleCalibrationReport = { source: 'not-captured', locked: false };
    constructor(options = {}) {
        super();
        this.ownerId = normalizeId(options.id, "immersive-card-rail-xr");
        // Pass 41: preserve every CardRail layout/style override from the integration
        // layer instead of throwing away rail/grid spacing and scale values. The previous
        // compatibility merge only honored shell values, which made the rewritten rail
        // render tiny and compressed even when main.ts passed larger mockup-aligned values.
        this.style = {
            ...DEFAULT_STYLE,
            ...(options.style ?? {}),
            xrUnitScale: Number(options.style?.xrUnitScale ?? DEFAULT_STYLE.xrUnitScale),
            cardWidth: Number(options.style?.cardWidth ?? DEFAULT_STYLE.cardWidth),
            cardHeight: Number(options.style?.cardHeight ?? DEFAULT_STYLE.cardHeight),
            spacing: THREE.MathUtils.clamp(Number(options.style?.spacing ?? DEFAULT_STYLE.spacing), XR_IMMERSIVE_RAIL_SPACING_MIN, XR_IMMERSIVE_RAIL_SPACING_MAX),
            scale: Number(options.style?.scale ?? DEFAULT_STYLE.scale),
            frameScaleX: Number(options.style?.frameScaleX ?? DEFAULT_STYLE.frameScaleX),
            frameScaleY: Number(options.style?.frameScaleY ?? DEFAULT_STYLE.frameScaleY),
            depthStep: Number(options.style?.depthStep ?? DEFAULT_STYLE.depthStep),
            depthPow: Number(options.style?.depthPow ?? DEFAULT_STYLE.depthPow),
            yStep: Number(options.style?.yStep ?? DEFAULT_STYLE.yStep),
            tiltDeg: Number(options.style?.tiltDeg ?? DEFAULT_STYLE.tiltDeg),
            scaleDrop: Number(options.style?.scaleDrop ?? DEFAULT_STYLE.scaleDrop),
            scalePow: Number(options.style?.scalePow ?? DEFAULT_STYLE.scalePow),
            alphaFalloff: Number(options.style?.alphaFalloff ?? DEFAULT_STYLE.alphaFalloff),
            gridCols: Math.max(1, Math.round(Number(options.style?.gridCols ?? DEFAULT_STYLE.gridCols))),
            gridGapX: Number(options.style?.gridGapX ?? DEFAULT_STYLE.gridGapX),
            gridGapY: Number(options.style?.gridGapY ?? DEFAULT_STYLE.gridGapY),
            gridScale: Number(options.style?.gridScale ?? DEFAULT_STYLE.gridScale),
            gridZStep: Number(options.style?.gridZStep ?? DEFAULT_STYLE.gridZStep),
            gridOffsetY: Number(options.style?.gridOffsetY ?? DEFAULT_STYLE.gridOffsetY),
            gridVisibleRows: Math.max(1, Math.round(Number(options.style?.gridVisibleRows ?? DEFAULT_STYLE.gridVisibleRows))),
            gridVisibleCols: Math.max(1, Math.round(Number(options.style?.gridVisibleCols ?? DEFAULT_STYLE.gridVisibleCols))),
            spotDim: Number(options.style?.spotDim ?? DEFAULT_STYLE.spotDim),
            recenterForwardDistance: Number(options.style?.recenterForwardDistance ?? DEFAULT_STYLE.recenterForwardDistance),
            recenterHeight: Number(options.style?.recenterHeight ?? DEFAULT_STYLE.recenterHeight),
            recenterPitchDeg: Number(options.style?.recenterPitchDeg ?? DEFAULT_STYLE.recenterPitchDeg),
            renderOrderBase: Number(options.style?.renderOrderBase ?? DEFAULT_STYLE.renderOrderBase),
        };
        this.onEvent = options.onEvent;
        this.requestFiniteFrameWork = options.requestFiniteFrameWork;
        this.counterparts = options.counterparts ?? {};
        this.name = this.ownerId;
        this.railRoot.name = `${this.ownerId}:rewriteRailRoot`;
        this.cardsRoot.name = `${this.ownerId}:compatCardsRoot`;
        this.hitsRoot.name = `${this.ownerId}:compatHitsRoot`;
        this.fxRoot.name = `${this.ownerId}:compatFxRoot`;
        this.rewrite = new RewriteImmersiveCardRailXR([], {
            name: `${this.ownerId}:rewrite`,
            cardWidth: this.style.cardWidth,
            cardHeight: this.style.cardHeight,
            spacing: this.style.spacing,
            scale: this.style.scale,
            frameScaleX: this.style.frameScaleX,
            frameScaleY: this.style.frameScaleY,
            depthStep: this.style.depthStep,
            depthPow: this.style.depthPow,
            yStep: this.style.yStep,
            tiltDeg: this.style.tiltDeg,
            scaleDrop: this.style.scaleDrop,
            scalePow: this.style.scalePow,
            alphaFalloff: this.style.alphaFalloff,
            spotDim: this.style.spotDim,
            gridCols: this.style.gridCols,
            gridGapX: this.style.gridGapX,
            gridGapY: this.style.gridGapY,
            gridScale: this.style.gridScale,
            gridZStep: this.style.gridZStep,
            gridOffsetY: this.style.gridOffsetY,
            gridVisibleRows: this.style.gridVisibleRows,
            frameTextureUrls: FRAME_TEXTURE_URLS,
            frameOpacity: 1,
            backingColor: this.style.cardColor,
            backingOpacity: this.style.fillAlpha > 0 ? Math.max(0.50, Math.min(0.82, this.style.fillAlpha)) : 0.62,
            textColor: String(this.style.textColor),
            subTextColor: String(this.style.subTextColor),
            glowColor: String(this.style.glowColor),
            renderOrderBase: this.style.renderOrderBase,
            requestFiniteFrameWork: options.requestFiniteFrameWork,
            onProjectVideoStarted: options.onProjectVideoStarted,
            onProjectVideoStopped: options.onProjectVideoStopped,
            onProjectVideoEvent: options.onProjectVideoEvent,
            getProjectScreenAnchor: options.getProjectScreenAnchor,
            presentProjectSpatialAtmosphereBlend: options.presentProjectSpatialAtmosphereBlend,
            callbacks: {
                onFocusChanged: ({ index, item, layout }) => this.handleRewriteFocusChanged(index, item, layout),
                onCardSelected: ({ index, item, layout }) => this.handleRewriteCardSelected(index, item, layout),
                onActionSelected: ({ index, item, action, actionKey, layout }) => this.handleRewriteActionSelected(index, item, action, actionKey, layout),
                onProjectsMoreMenuSelected: ({ key, label, cardIndex }) => this.handleRewriteProjectsMoreMenuSelected(key, label, cardIndex),
                onLayoutChanged: ({ layout }) => this.emit({ type: "layout-changed", layoutMode: layout, cardIndex: this.getFocusedIndex() }),
            },
        });
        this.railRoot.add(this.rewrite.object3d);
        this.rewrite.object3d.scale.setScalar(this.style.xrUnitScale);
        this.userData.jamosXRRailSpacingAuthority = 'PASS69.137-XRLayoutRuntime-single-immersive-positive-gap-authority';
        this.userData.jamosXRRailSpacingBaseline = XR_IMMERSIVE_RAIL_SPACING_BASELINE;
        this.userData.jamosXRRailSpacingMinimum = XR_IMMERSIVE_RAIL_SPACING_MIN;
        this.add(this.railRoot, this.cardsRoot, this.hitsRoot, this.fxRoot);
        this.hitsRoot.name = `${this.ownerId}:sectionGeneratedHitPlaneInteractionLayer`;
        this.hitsRoot.userData.jamosXRInteractionLayerOwner = 'ImmersiveCardRailXR';
        this.hitsRoot.userData.jamosXRInteractionLayerRole = 'section-generated-hit-plane-layer';
        this.accessibilityFramesEnabled = !!options.accessibilityFramesEnabled;
        this.rewrite.setAccessibilityEnabled(this.accessibilityFramesEnabled, true);
        this.setItems(options.items ?? []);
        this.setLayout(options.layoutMode ?? "rail", true);
        this.emit({ type: "ready", layoutMode: this.getLayout() });
    }
    lockAuthoredRailScaleCalibration(reason = 'authored-rail-scale-lock') {
        if (this.authoredRailScaleCalibrationLocked)
            return;
        this.authoredRailScaleCalibrationLocked = true;
        this.authoredRailScaleCalibrationReport = {
            source: 'retired-preassembled-card-rail-clone-not-active',
            locked: true,
            reason,
            capturedFromRoute: 'home-baseline-or-first-authored-clone-adoption',
            xrUnitScale: this.style.xrUnitScale,
            cardWidth: this.style.cardWidth,
            cardHeight: this.style.cardHeight,
            spacing: this.style.spacing,
            gridGapX: this.style.gridGapX,
            gridGapY: this.style.gridGapY,
            gridScale: this.style.gridScale,
            perRouteScaleOverrideActive: false,
        };
        this.userData.jamosXRCardRailScaleCalibration = this.authoredRailScaleCalibrationReport;
    }
    adoptAuthoredCardRailClone(referenceNode, reason = 'preassembled-card-rail-clone') {
        // PASS69.96: the immersive rail now uses /assets/xr/immersive-card-rail/<section>/
        // live section GLBs as the visual/card hierarchy authority. The older
        // preassembled static-control card-rail clone must not register as a shell
        // prototype or force setItems()/layout recovery. Hide any supplied reference
        // as a cold template and report non-integration.
        if (referenceNode) {
            referenceNode.visible = false;
            referenceNode.userData.jamosXRCardRailCloneRole = 'retired-template-hidden-section-glb-live-hierarchy-active';
            referenceNode.userData.jamosXRCardRailCloneIntegrationReason = reason;
        }
        this.authoredCardRailCloneSource = referenceNode ?? null;
        this.authoredCardRailCloneSignature = '';
        this.authoredCardRailCloneIntegrated = false;
        this.authoredCardRailCloneHidden = !!referenceNode;
        this.userData.jamosXRAuthoredRailCloneIntegrated = false;
        this.userData.jamosXRAuthoredRailCloneRetiredBy = 'PASS69.96-section-glb-live-hierarchy-boundary-authority';
        this.lockAuthoredRailScaleCalibration(reason + ':retired-clone-calibration-only');
        return false;
    }
    getAuthoredCardRailCloneReport() {
        return {
            integrated: false,
            sourceNodeName: this.authoredCardRailCloneSource?.name ?? null,
            sourceNodeVisible: this.authoredCardRailCloneSource?.visible ?? null,
            cloneSignature: this.authoredCardRailCloneSignature,
            cloneIntegrated: this.authoredCardRailCloneIntegrated,
            hiddenAsTemplate: this.authoredCardRailCloneHidden,
            source: 'retired-preassembled-card-rail-clone-not-active',
            liveSectionGlbHierarchyOwnsBehavior: true,
            scaleCalibration: this.authoredRailScaleCalibrationReport,
            cache: 'not-used-by-immersive-section-rail',
        };
    }
    syncRewriteProjectsMoreMenuInteractionGate(reason) {
        const active = this.visible && this.interactionRegistrationActive && !this.isInteractionSuspended();
        try {
            this.rewrite.setProjectsMoreMenuInteractionRegistrationActive?.(active, reason);
        }
        catch { }
    }
    setSectionRouteDescriptor(descriptor, reason = 'section-route-descriptor') {
        const nextSignature = descriptor?.signature ?? '';
        if ((this.sectionRouteDescriptor?.signature ?? '') === nextSignature)
            return false;
        this.sectionRouteDescriptor = descriptor;
        this.userData.jamosXRSectionRouteDescriptor = descriptor;
        this.userData.jamosXRSectionRouteDescriptorReason = reason;
        try {
            this.rewrite.setSectionRouteDescriptor?.(descriptor, reason);
        }
        catch { }
        if (descriptor) {
            sharedXRSectionNavigationAuthority.markDirty(descriptor.entryDirtyMask, `${reason}:descriptor`);
            this.markInteractionLayerDirty(`${reason}:descriptor`);
        }
        return true;
    }
    attachXR(renderer) {
        void renderer;
        this.interactionRegistrationActive = true;
        this.markInteractionLayerDirty('attach-xr');
        this.syncRewriteProjectsMoreMenuInteractionGate('attach-xr');
        this.registerTargets();
    }
    detachXR() {
        this.clearXRHoverState();
        try {
            this.rewrite.setProjectsMoreMenuInteractionRegistrationActive?.(false, 'detach-xr');
        }
        catch { }
        this.unregisterTargets();
    }
    setCounterparts(counterparts) {
        this.counterparts = { ...this.counterparts, ...(counterparts ?? {}) };
        this.counterparts.folder?.setProjects?.(this.items);
    }
    deriveRouteKey(items) {
        const first = Array.isArray(items) ? items.find((item) => !item.hidden) : null;
        return String(first?.payload?.route ?? first?.section ?? "").toLowerCase();
    }
    setItems(items) {
        const nextItems = (Array.isArray(items) ? items : []).filter((item) => !item.hidden);
        const nextSignature = this.makeItemSignature(nextItems, this.getLayout());
        if (nextSignature === this.lastAppliedItemSignature && this.convertedItems.length === nextItems.length) {
            // PASS69.73: same-section sync is no longer allowed to reassert layout,
            // rebuild generated-hit-plane targets, or indirectly pull the rail back to index 0.
            // Existing authored cards, interaction panels, animation state, and the
            // explicit section-directory index remain valid.
            this.lastAppliedRouteKey = this.deriveRouteKey(nextItems) || this.lastAppliedRouteKey;
            this.userData.jamosXRWrapperSameItemsPolicy = 'preserve-existing-rail-index-and-targets-no-rebuild';
            return;
        }
        this.unregisterTargets();
        const previousRouteKey = this.lastAppliedRouteKey;
        const nextRouteKey = this.deriveRouteKey(nextItems);
        // Pass 56: only triggered route-exclusive path when BOTH previous and
        // next route keys were non-empty AND different. That left a hole on
        // first-time entry (previousRouteKey="" — the lazy-mount path that
        // happens when the immersive rail is first created at a non-Home
        // route, or when the rail has only ever been built once and the wrap-
        // per's lastAppliedRouteKey was reset by a build that came in with an
        // empty section). Pass 57 lowers the bar: trigger route-exclusive
        // whenever the route key actually changes (including non-empty -> non-
        // empty AND empty -> non-empty), AND treats a count-difference as a
        // strong signal to dispose old cards immediately rather than fading
        // them under the new route's cards.
        const routeKeyChanged = (previousRouteKey || "") !== (nextRouteKey || "");
        const itemCountChanged = this.convertedItems.length !== nextItems.length;
        const routeChanged = routeKeyChanged && (!!previousRouteKey || itemCountChanged);
        try {
            if (routeKeyChanged) {
                console.info('[Pass57][RouteLifecycle][ClearStaleCards]', {
                    from: previousRouteKey || '(initial)',
                    to: nextRouteKey || '(empty)',
                    itemCountChanged,
                    routeExclusive: routeChanged,
                });
            }
        }
        catch { }
        this.items = nextItems;
        this.convertedItems = this.items.map((item, index) => this.toRewriteItem(item, index));
        this.lastAppliedItemSignature = nextSignature;
        this.lastAppliedRouteKey = nextRouteKey;
        sharedXRSectionNavigationAuthority.markDirty(XR_SECTION_DIRTY.Layout | XR_SECTION_DIRTY.Interaction | XR_SECTION_DIRTY.Text | XR_SECTION_DIRTY.Material
            | (this.sectionRouteDescriptor?.capabilities.media ? XR_SECTION_DIRTY.Media : 0)
            | (this.sectionRouteDescriptor?.capabilities.scrolling ? XR_SECTION_DIRTY.Scroll : 0), `immersive-card-items:${previousRouteKey || '(initial)'}->${nextRouteKey || '(empty)'}`);
        if (routeChanged && typeof this.rewrite.setItemsRouteExclusive === "function") {
            this.rewrite.setItemsRouteExclusive(this.convertedItems, this.getLayout(), `pass57-route-exclusive:${previousRouteKey || '(initial)'}->${nextRouteKey}`);
        }
        else {
            this.rewrite.setItems(this.convertedItems, this.getLayout());
        }
        this.counterparts.folder?.setProjects?.(this.items);
        this.routeTransitionPending = !!this.rewrite.hasPendingRouteTransition?.();
        this.setInteractionSuspended('route-transition-preparing', this.routeTransitionPending, 'PASS69.121-route-entry-frame-continuity');
        if (this.routeTransitionPending) {
            try {
                this.requestFiniteFrameWork?.('immersive-route-transition-preparation-start');
            }
            catch { }
            this.markInteractionLayerDirty('items-route-transition-preparing-no-stale-target-registration');
            this.userData.jamosXRPass69121RouteTransition = {
                from: previousRouteKey || '(initial)',
                to: nextRouteKey || '(empty)',
                policy: 'old-section-remains-rendered-but-non-interactive-until-atomic-destination-commit',
            };
        }
        else {
            this.requestLayoutRecovery('items-route-card-set-changed');
            this.presentInteractionLayer('items-route-card-set-changed');
        }
    }
    // PASS69.122 — forward the GPU warmup provider (renderer/camera/scene) into
    // the scene-owned rewrite rail so route-entry preparation can upload
    // textures and compile shader programs before the atomic commit frame.
    setGPUWarmupProvider(provider) {
        try {
            this.rewrite.setGPUWarmupProvider?.(provider);
        }
        catch { }
    }
    setResourceAdmissionAuthority(authority) {
        try {
            this.rewrite.setResourceAdmissionAuthority?.(authority);
        }
        catch { }
    }
    setRouteTransitionAnimationMode(mode, reason = 'wrapper-route-transition-mode') {
        try {
            return !!this.rewrite.setRouteTransitionAnimationMode?.(mode, reason);
        }
        catch {
            return false;
        }
    }
    getRouteTransitionAnimationMode() {
        try {
            return this.rewrite.getRouteTransitionAnimationMode?.() === 'basic' ? 'basic' : 'advanced';
        }
        catch {
            return 'advanced';
        }
    }
    setRouteTransitionCommitHold(held, reason = 'wrapper-route-transition-commit-hold') {
        try {
            this.rewrite.setRouteTransitionCommitHold?.(held, reason);
        }
        catch { }
    }
    getRoutePresentationSnapshot() {
        try {
            return this.rewrite.getRoutePresentationSnapshot?.() ?? { mode: this.getRouteTransitionAnimationMode(), kind: 'idle', progress: 1 };
        }
        catch {
            return { mode: this.getRouteTransitionAnimationMode(), kind: 'idle', progress: 1 };
        }
    }
    prewarmItems(items, reason = 'home-focus-section-prewarm') {
        const nextItems = (Array.isArray(items) ? items : []).filter((item) => !item.hidden);
        if (!nextItems.length)
            return;
        const converted = nextItems.map((item, index) => this.toRewriteItem(item, index));
        try {
            this.rewrite.prewarmSectionForItems?.(converted, reason);
        }
        catch { }
    }
    getItems() {
        return this.items.slice();
    }
    get length() {
        return this.items.length;
    }
    setLayout(mode, immediate = false) {
        const next = mode === "grid" ? "grid" : "rail";
        this.clearRailHoverSources('layout-transition-request');
        this.clearGridHoverSources('layout-transition-request');
        this.gridHoverViewportSuppressed = false;
        this.rewrite.setHoveredIndex(null, 'layout-transition');
        // Layout morphs intentionally suspend interaction. Drop the existing card
        // hit targets before the rewrite starts moving cards so stale rail targets
        // cannot keep sending transient grid hover ownership while the preserved
        // spotlight index is the sole transition destination.
        this.unregisterTargets();
        this.rewrite.setLayout(next, immediate, 'layout-api');
        this.lastAppliedItemSignature = this.makeItemSignature(this.items, next);
        this.requestLayoutRecovery('layout-changed:' + next);
        this.presentInteractionLayer('layout-changed:' + next);
    }
    switchToGrid(immediate = false) { this.setLayout("grid", immediate); }
    switchToRail(immediate = false) { this.setLayout("rail", immediate); }
    toggleLayout() { this.setLayout(this.getLayout() === "rail" ? "grid" : "rail"); }
    handleLayoutButton(actionId, immediate = false) {
        const key = normalizeId(actionId, "");
        if (["grid", "switch-to-grid", "layout-grid", "grid-mode"].includes(key)) {
            this.switchToGrid(immediate);
            return true;
        }
        if (["rail", "switch-to-rail", "layout-rail", "rail-mode", "carousel", "carousel-mode"].includes(key)) {
            this.switchToRail(immediate);
            return true;
        }
        if (["toggle", "toggle-layout", "switch-layout", "rail-grid-toggle"].includes(key)) {
            this.toggleLayout();
            return true;
        }
        return false;
    }
    getLayout() { return this.rewrite.getRequestedLayout(); }
    getRequestedLayout() { return this.rewrite.getRequestedLayout(); }
    getSettledLayout() { return this.rewrite.getSettledLayout(); }
    getLayoutPhase() { return this.rewrite.getLayoutPhase(); }
    getLayoutPresentationSnapshot() {
        return this.rewrite.getLayoutPresentationSnapshot('wrapper-layout-presentation-snapshot');
    }
    subscribeLayoutPresentation(listener, emitCurrent = true) {
        try {
            return this.rewrite.subscribeLayoutPresentation(listener, emitCurrent);
        }
        catch {
            return () => undefined;
        }
    }
    isLayoutTransitioning() { return this.rewrite.isLayoutTransitioning(); }
    isRailGestureInteractionSettled() {
        if (this.getRequestedLayout() !== 'rail' || this.getSettledLayout() !== 'rail')
            return false;
        if (this.routeTransitionPending || this.pendingLayoutRecovery)
            return false;
        if (this.rewrite?.isLayoutTransitioning?.() === true || this.rewrite?.routeTransitionHasActive?.() === true)
            return false;
        return this.rewrite?.isSettledForInteraction?.() === true;
    }
    notifySpotlightAtTarget(atTarget) { this.rewrite.notifySpotlightAtTarget(atTarget); }
    getLayoutToggleState() { return { layoutMode: this.getLayout(), toggleLabel: this.getLayout() === "grid" ? "Switch to Rail" : "Switch to Grid" }; }
    syncSpotlightScaleModeContext(reason = 'wrapper-spotlight-scale-context-sync') {
        try {
            const snapshot = this.rewrite.syncSpotlightScaleModeContext?.(reason);
            if (snapshot)
                this.userData.jamosXRSpotlightScaleModeSnapshot = snapshot;
            return snapshot ?? null;
        }
        catch {
            return null;
        }
    }
    setSpotlightScaleMode(mode, reason = 'wrapper-spotlight-scale-mode') {
        try {
            const snapshot = this.rewrite.setSpotlightScaleMode?.(mode, reason);
            if (snapshot) {
                this.userData.jamosXRSpotlightScaleMode = snapshot.mode;
                this.userData.jamosXRSpotlightScaleModeSnapshot = snapshot;
                this.userData.jamosXRSpotlightScaleModePolicy = 'wrapper-forwards-to-immersive-rail-owned-master-state';
            }
            return snapshot ?? null;
        }
        catch {
            return null;
        }
    }
    getSpotlightScaleMode() {
        try {
            return this.rewrite.getSpotlightScaleMode?.() === 'maximized' ? 'maximized' : 'default';
        }
        catch {
            return 'default';
        }
    }
    getSpotlightScaleModeSnapshot() {
        try {
            return this.rewrite.getSpotlightScaleModeSnapshot?.() ?? null;
        }
        catch {
            return null;
        }
    }
    subscribeSpotlightScaleMode(listener) {
        try {
            return this.rewrite.subscribeSpotlightScaleMode?.(listener) ?? (() => undefined);
        }
        catch {
            return () => undefined;
        }
    }
    getSpotlightRailGapModeSnapshot() {
        try {
            return this.rewrite.getSpotlightRailGapModeSnapshot?.() ?? null;
        }
        catch {
            return null;
        }
    }
    isSpotlightScaleMaximized() {
        try {
            return !!this.rewrite.isSpotlightScaleMaximized?.();
        }
        catch {
            return false;
        }
    }
    setZenithExpanded(index, expanded, camera, rect, opts) {
        try {
            this.rewrite.setZenithExpanded?.(index, expanded, camera, rect, opts);
        }
        catch { }
    }
    isZenithExpanded() {
        return this.isSpotlightScaleMaximized();
    }
    getZenithExpandedIndex() {
        try {
            return this.rewrite.getZenithExpandedIndex?.() ?? null;
        }
        catch {
            return null;
        }
    }
    getScale() {
        return Number(this.rewrite.getScale?.() ?? this.style.scale);
    }
    setScale(value, reason = 'wrapper-set-card-base-scale') {
        const next = Number(this.rewrite.setScale?.(value, reason) ?? value);
        this.style.scale = Number.isFinite(next) ? next : this.style.scale;
        this.userData.jamosXRCardBaseScale = this.style.scale;
        this.userData.jamosXRCardBaseScalePolicy = 'wrapper-forwards-scale-to-rewrite-no-local-wrapper-rescale';
        this.userData.jamosXRCardBaseScaleReason = reason;
        return this.style.scale;
    }
    getNormalRailCardScaleMultiplier() {
        return Number(this.rewrite.getNormalRailCardScaleMultiplier?.() ?? 1);
    }
    setNormalRailCardScaleMultiplier(value, reason = 'wrapper-set-normal-card-scale') {
        const next = Number(this.rewrite.setNormalRailCardScaleMultiplier?.(value, reason) ?? value);
        this.userData.jamosXRNormalRailCardScaleMultiplier = next;
        this.userData.jamosXRNormalRailCardScalePolicy = 'developer-panel-normal-cards-only-about-isolated';
        return next;
    }
    scaleNormalRailCardsUp2x() {
        const next = Number(this.rewrite.scaleNormalRailCardsUp2x?.() ?? this.getNormalRailCardScaleMultiplier());
        this.userData.jamosXRNormalRailCardScaleMultiplier = next;
        this.userData.jamosXRNormalRailCardScalePolicy = 'developer-panel-normal-cards-only-about-isolated';
        return next;
    }
    scaleNormalRailCardsDownHalf() {
        const next = Number(this.rewrite.scaleNormalRailCardsDownHalf?.() ?? this.getNormalRailCardScaleMultiplier());
        this.userData.jamosXRNormalRailCardScaleMultiplier = next;
        this.userData.jamosXRNormalRailCardScalePolicy = 'developer-panel-normal-cards-only-about-isolated';
        return next;
    }
    resetNormalRailCardScale() {
        const next = Number(this.rewrite.resetNormalRailCardScale?.() ?? 1);
        this.userData.jamosXRNormalRailCardScaleMultiplier = next;
        this.userData.jamosXRNormalRailCardScalePolicy = 'developer-panel-normal-cards-only-about-isolated';
        return next;
    }
    getProjectsDockScaleMultiplier() {
        const next = Number(this.rewrite.getProjectsDockScaleMultiplier?.() ?? (1 / 2));
        return Number.isFinite(next) ? next : (1 / 2);
    }
    setProjectsDockScaleMultiplier(value, reason = 'wrapper-set-projects-dock-scale') {
        const next = Number(this.rewrite.setProjectsDockScaleMultiplier?.(value, reason) ?? value);
        const applied = Number.isFinite(next) ? next : this.getProjectsDockScaleMultiplier();
        this.userData.jamosXRProjectsDockScaleMultiplier = applied;
        this.userData.jamosXRProjectsDockScalePolicy = 'PASS69.327-wrapper-forward-only-folder-independent';
        return applied;
    }
    adjustProjectsDockScale(direction, reason = 'wrapper-adjust-projects-dock-scale') {
        const next = Number(this.rewrite.adjustProjectsDockScale?.(direction, reason) ?? this.getProjectsDockScaleMultiplier());
        const applied = Number.isFinite(next) ? next : this.getProjectsDockScaleMultiplier();
        this.userData.jamosXRProjectsDockScaleMultiplier = applied;
        this.userData.jamosXRProjectsDockScalePolicy = 'PASS69.327-wrapper-forward-only-folder-independent';
        return applied;
    }
    getProjectsPosterScreenDepth() {
        const next = Number(this.rewrite.getProjectsPosterScreenDepth?.() ?? 0.084);
        return Number.isFinite(next) ? next : 0.084;
    }
    setProjectsPosterScreenDepth(value, reason = 'wrapper-set-projects-poster-screen-depth') {
        const next = Number(this.rewrite.setProjectsPosterScreenDepth?.(value, reason) ?? value);
        const applied = Number.isFinite(next) ? next : this.getProjectsPosterScreenDepth();
        this.userData.jamosXRProjectsPosterScreenDepth = applied;
        this.userData.jamosXRProjectsPosterScreenDepthPolicy = 'PASS69.440-wrapper-forward-only-project-poster-z-depth';
        return applied;
    }
    adjustProjectsPosterScreenDepth(direction, reason = 'wrapper-adjust-projects-poster-screen-depth') {
        const next = Number(this.rewrite.adjustProjectsPosterScreenDepth?.(direction, reason) ?? this.getProjectsPosterScreenDepth());
        const applied = Number.isFinite(next) ? next : this.getProjectsPosterScreenDepth();
        this.userData.jamosXRProjectsPosterScreenDepth = applied;
        this.userData.jamosXRProjectsPosterScreenDepthPolicy = 'PASS69.440-wrapper-forward-only-project-poster-z-depth';
        return applied;
    }
    getRailVisualDampingStrength() {
        return Number(this.rewrite.getRailVisualDampingStrength?.() ?? 2.35);
    }
    adjustRailVisualDamping(direction) {
        const next = Number(this.rewrite.adjustRailVisualDamping?.(direction) ?? this.getRailVisualDampingStrength());
        this.userData.jamosXRRailVisualDampingStrength = next;
        this.userData.jamosXRRailVisualDampingPolicy = 'animation-only-no-index-authority';
        return next;
    }
    getRailConstraintDampingStrength() {
        return Number(this.rewrite.getRailConstraintDampingStrength?.() ?? 4.2);
    }
    adjustRailConstraintDamping(direction) {
        const next = Number(this.rewrite.adjustRailConstraintDamping?.(direction) ?? this.getRailConstraintDampingStrength());
        this.userData.jamosXRRailConstraintDampingStrength = next;
        this.userData.jamosXRRailConstraintDampingPolicy = 'developer-panel-live-transform-damping-wrapper';
        return next;
    }
    getRailSpacing() {
        return Number(this.rewrite.getRailSpacing?.() ?? this.style.spacing);
    }
    getEffectiveRailSpacing() {
        return Number(this.rewrite.getEffectiveRailSpacing?.() ?? this.style.spacing);
    }
    setRailSpacing(value, reason = 'developer-panel-rail-spacing') {
        const next = Number(this.rewrite.setRailSpacing?.(value, reason) ?? value);
        this.style.spacing = next;
        this.userData.jamosXRRailSpacing = next;
        this.userData.jamosXRRailSpacingPolicy = 'xr-immersive-rail-spacing-single-authority-no-web-indexhtml';
        this.userData.jamosXRRailSpacingReason = reason;
        return next;
    }
    adjustRailSpacing(direction) {
        const next = Number(this.rewrite.adjustRailSpacing?.(direction) ?? this.setRailSpacing(this.getRailSpacing() + XR_IMMERSIVE_RAIL_SPACING_STEP * direction, direction > 0 ? 'developer-rail-spacing-up' : 'developer-rail-spacing-down'));
        this.style.spacing = next;
        this.userData.jamosXRRailSpacing = next;
        this.userData.jamosXRRailSpacingPolicy = 'xr-immersive-rail-spacing-single-authority-no-web-indexhtml';
        return next;
    }
    getGridScale() { return Number(this.rewrite.getGridScale?.() ?? this.style.gridScale); }
    setGridScale(value, reason = 'wrapper-set-grid-scale') {
        const next = Number(this.rewrite.setGridScale?.(value, reason) ?? value);
        this.style.gridScale = next;
        this.userData.jamosXRGridScale = next;
        return next;
    }
    getGridGapX() { return Number(this.rewrite.getGridGapX?.() ?? this.style.gridGapX); }
    setGridGapX(value, reason = 'wrapper-set-grid-gap-x') {
        const next = Number(this.rewrite.setGridGapX?.(value, reason) ?? value);
        this.style.gridGapX = next;
        this.userData.jamosXRGridGapX = next;
        return next;
    }
    getGridGapY() { return Number(this.rewrite.getGridGapY?.() ?? this.style.gridGapY); }
    setGridGapY(value, reason = 'wrapper-set-grid-gap-y') {
        const next = Number(this.rewrite.setGridGapY?.(value, reason) ?? value);
        this.style.gridGapY = next;
        this.userData.jamosXRGridGapY = next;
        return next;
    }
    getGridOffsetY() { return Number(this.rewrite.getGridOffsetY()); }
    setGridOffsetY(value, reason = 'wrapper-set-grid-offset-y') {
        const next = this.rewrite.setGridOffsetY(value, reason);
        this.style.gridOffsetY = next;
        this.userData.jamosXRGridOffsetY = next;
        return next;
    }
    getGridVisibleRows() { return Number(this.rewrite.getGridVisibleRows()); }
    setGridVisibleRows(value, reason = 'wrapper-set-grid-visible-rows') {
        const next = this.rewrite.setGridVisibleRows(value, reason);
        this.style.gridVisibleRows = next;
        this.userData.jamosXRGridVisibleRows = next;
        return next;
    }
    setGridOptions(options, reason = 'wrapper-set-grid-options') {
        const report = this.rewrite.setGridOptions(options, reason);
        this.style.gridCols = report.columns;
        this.style.gridGapX = report.gapX;
        this.style.gridGapY = report.gapY;
        this.style.gridScale = report.scale;
        this.style.gridOffsetY = report.offsetY;
        this.style.gridVisibleRows = report.visibleRows;
        return report;
    }
    getGridRuntimeReport() { return this.rewrite.getGridRuntimeReport(); }
    getGatewayPresentationRoot() {
        // Gateway moves the rail's intrinsic presentation subtree rather than this
        // outer front-stage anchor wrapper. Card shells, generated card text,
        // spotlight text extrusion, and authored card-local media all inherit this
        // exact transform, while JamOS remains free to reassert the outer anchor.
        return this.railRoot ?? this;
    }
    getFocusedIndex() {
        return this.rewrite.getFocusedIndex();
    }
    getActiveCardIndex() { return this.getFocusedIndex(); }
    getHoveredCardIndex() { return this.hoveredCardIndex; }
    getSelectedOpenedCardIndex() { return this.selectedCardIndex ?? this.getFocusedIndex(); }
    getCurrentSection() { return String(this.getActiveItem()?.section ?? ""); }
    getActiveItem() { return this.items[this.getFocusedIndex()] ?? null; }
    getGridFocusedRow() { return Math.floor(this.getFocusedIndex() / Math.max(1, this.style.gridCols)); }
    getGridFocusedColumn() { return this.getFocusedIndex() % Math.max(1, this.style.gridCols); }
    getGridColumnCount() { return this.rewrite.getGridColumnCount(); }
    dispatchSpotlightCommand(command) {
        const outcome = this.rewrite.dispatchSpotlightCommand(command);
        this.userData.jamosXRZenithSpotlightCommandOutcome = outcome;
        return outcome;
    }
    prepareSpatialPresenterHandoff(handoff, reason = 'spatial-presenter-handoff') {
        const outcome = this.rewrite.preparePresenterHandoff(handoff, reason);
        this.userData.jamosXRSpatialPresenterHandoffOutcome = outcome;
        return outcome;
    }
    requestIndex(index, source = 'programmatic-demo') {
        const outcome = this.rewrite.requestIndex(index, source);
        this.userData.jamosXRZenithSpotlightCommandOutcome = outcome;
        return outcome;
    }
    getActiveIndex() { return this.getFocusedIndex(); }
    getDestinationIndex() { return this.rewrite.getDestinationIndex(); }
    getTriggerActivationOutcome(index) {
        return this.rewrite.getTriggerActivationOutcome(index);
    }
    markProjectsMediaOpen(index, reason = 'projects-media-open') {
        return this.rewrite.markProjectsMediaOpen(index, reason);
    }
    markProjectsMediaClosed(index = null, reason = 'projects-media-closed') {
        this.rewrite.markProjectsMediaClosed(index, reason);
    }
    releaseProjectVideoPlayback(reason = 'release-project-video-playback') {
        this.rewrite.releaseProjectVideoPlayback(reason);
    }
    getProjectVideoPlaybackReport() {
        return this.rewrite.getProjectVideoPlaybackReport();
    }
    setProjectCardMediaTexture(index, texture, state = 'poster', reason = 'set-project-card-media-texture') {
        return this.rewrite.setProjectCardMediaTexture(index, texture, state, reason);
    }
    setProjectCardMediaHoverState(index, hovered, reason = 'project-card-media-hover') {
        this.rewrite.setProjectCardMediaHoverState(index, hovered, reason);
    }
    getLayoutMode() { return this.getLayout(); }
    setLayoutMode(mode, immediate = false) { this.setLayout(mode, immediate); }
    next(count = 1) {
        if (this.isInteractionSuspended())
            return;
        for (let i = 0; i < Math.max(1, Math.floor(count)); i++) {
            const outcome = this.rewrite.focusNext(this.getLayout() === 'grid' ? 'joystick-grid' : 'joystick-horizontal');
            this.userData.jamosXRZenithSpotlightCommandOutcome = outcome;
        }
    }
    previous(count = 1) {
        if (this.isInteractionSuspended())
            return;
        for (let i = 0; i < Math.max(1, Math.floor(count)); i++) {
            const outcome = this.rewrite.focusPrevious(this.getLayout() === 'grid' ? 'joystick-grid' : 'joystick-horizontal');
            this.userData.jamosXRZenithSpotlightCommandOutcome = outcome;
        }
    }
    focusNext() { this.next(); }
    focusPrevious() { this.previous(); }
    focusUp() {
        if (this.isInteractionSuspended())
            return;
        this.rewrite.focusUp();
    }
    focusDown() {
        if (this.isInteractionSuspended())
            return;
        this.rewrite.focusDown();
    }
    requestGridDirection(direction, context) {
        if (this.isInteractionSuspended()) {
            return { kind: 'rejected-transition-in-progress', fromIndex: this.getFocusedIndex(), toIndex: this.getFocusedIndex() };
        }
        const outcome = this.rewrite.requestGridDirection(direction, 'joystick-grid', context?.sourceId ?? 'joystick-grid');
        this.userData.jamosXRZenithSpotlightCommandOutcome = outcome;
        this.userData.jamosXRLastGridDirectionSource = {
            direction,
            sourceId: context?.sourceId ?? null,
            controllerIndex: context?.controllerIndex ?? null,
            handedness: context?.handedness ?? 'none',
        };
        return outcome;
    }
    moveGridFocus(deltaCol, deltaRow) {
        if (this.isInteractionSuspended())
            return;
        const columnMagnitude = Math.abs(deltaCol);
        const rowMagnitude = Math.abs(deltaRow);
        if (columnMagnitude <= 0 && rowMagnitude <= 0)
            return;
        if (columnMagnitude >= rowMagnitude)
            this.requestGridDirection(deltaCol < 0 ? 'left' : 'right');
        else
            this.requestGridDirection(deltaRow < 0 ? 'up' : 'down');
    }
    selectFocused(source = "api") { if (this.isInteractionSuspended())
        return; this.selectCard(this.getFocusedIndex(), source); }
    selectCard(index, source = "api") {
        if (this.isInteractionSuspended() || !Number.isInteger(index))
            return;
        const idx = index;
        if (idx < 0 || idx >= this.items.length)
            return;
        const triggerOutcome = this.getTriggerActivationOutcome(idx);
        this.userData.jamosXRTriggerOutcome = triggerOutcome;
        if (triggerOutcome.kind !== 'accepted') {
            if (triggerOutcome.kind === 'rejected-not-settled-index')
                this.requestIndex(idx, 'programmatic-demo');
            return;
        }
        const item = this.items[idx];
        if (!item)
            return;
        this.selectedCardIndex = idx;
        this.emit({ type: 'activate-card', cardIndex: idx, cardId: item.id, item, layoutMode: this.getLayout(), payload: { ...(item.payload ?? {}), source } });
    }
    selectAction(index, actionId, source = "api") {
        if (this.isInteractionSuspended() || !Number.isInteger(index))
            return;
        const idx = index;
        if (idx < 0 || idx >= this.items.length)
            return;
        const triggerOutcome = this.getTriggerActivationOutcome(idx);
        this.userData.jamosXRTriggerOutcome = triggerOutcome;
        if (triggerOutcome.kind !== 'accepted') {
            if (triggerOutcome.kind === 'rejected-not-settled-index')
                this.requestIndex(idx, 'programmatic-demo');
            return;
        }
        void source;
        this.handleActionSelected(idx, actionId, undefined);
    }
    selectMedia(index, source = "api") {
        this.selectAction(index, "video", source);
    }
    setAccessibilityFramesEnabled(enabled) { this.accessibilityFramesEnabled = !!enabled; this.rewrite.setAccessibilityEnabled(this.accessibilityFramesEnabled); }
    isAccessibilityFramesEnabled() { return this.accessibilityFramesEnabled; }
    setInteractionRegistrationActive(active) {
        this.interactionRegistrationActive = !!active;
        if (!active)
            this.clearXRHoverState();
        this.markInteractionLayerDirty(active ? 'registration-reactivated' : 'registration-deactivated');
        this.syncRewriteProjectsMoreMenuInteractionGate(active ? 'registration-reactivated' : 'registration-deactivated');
        if (active)
            this.registerTargets();
        else
            this.unregisterTargets();
    }
    isInteractionRegistrationActive() { return this.interactionRegistrationActive; }
    // PASS 69.26 — XR OVERLAY NON-DESTRUCTIVE LOCK RULE:
    // Overlay panels can suspend CardRail movement/select without hiding the rail
    // or changing route/index/spotlight state. This is not a second input system.
    setInteractionSuspended(reason, suspended, source = 'manual') {
        const key = String(reason || 'unspecified');
        if (suspended)
            this.interactionSuspensionReasons.add(key);
        else
            this.interactionSuspensionReasons.delete(key);
        this.userData.jamosXRInteractionSuspended = this.isInteractionSuspended();
        this.userData.jamosXRInteractionSuspensionReasons = Array.from(this.interactionSuspensionReasons);
        this.userData.jamosXRInteractionSuspensionSource = source;
        if (this.isInteractionSuspended())
            this.clearXRHoverState();
        this.syncRewriteProjectsMoreMenuInteractionGate(`interaction-suspension:${key}:${suspended ? 'on' : 'off'}`);
    }
    isInteractionSuspended() { return this.interactionSuspensionReasons.size > 0 || this.rewrite.isLayoutTransitioning(); }
    suspendOwnership() { this.setInteractionRegistrationActive(false); this.visible = false; }
    resumeOwnership() { this.visible = true; this.setInteractionRegistrationActive(true); }
    setAquaGlassPresentationState(state, reason = 'immersive-wrapper-presentation') {
        return this.rewrite.setAquaGlassPresentationState?.(state, reason) ?? 'dormant';
    }
    getAquaGlassDiagnostics() { return this.rewrite.getAquaGlassDiagnostics?.() ?? null; }
    clearXRHoverState() {
        this.clearRailHoverSources('clear-xr-hover-state');
        this.clearGridHoverSources('clear-xr-hover-state');
        this.gridHoverViewportSuppressed = false;
        this.hoveredCardIndex = null;
        this.rewrite.setHoveredIndex(null, 'wrapper-clear-xr-hover');
        this.rewrite.clearProjectsSpotlightTransientHover('wrapper-clear-xr-hover');
    }
    getGeneratedCostReport() {
        return {
            ownerId: this.ownerId,
            visible: this.visible,
            items: this.items.length,
            layout: this.getLayout(),
            interactionRegistrationActive: this.interactionRegistrationActive,
            interactionSuspended: this.isInteractionSuspended(),
            interactionSuspensionReasons: Array.from(this.interactionSuspensionReasons),
            rewrite: this.rewrite?.getGeneratedCostReport?.() ?? null,
            authoredRailClone: this.getAuthoredCardRailCloneReport(),
            authoredRailCloneSignature: this.authoredCardRailCloneSignature,
            authoredRailCloneIntegrated: this.authoredCardRailCloneIntegrated,
            authoredRailScaleCalibration: this.authoredRailScaleCalibrationReport,
        };
    }
    getCardGroup(index) { return this.getRuntimeCard(index)?.root ?? null; }
    getCardHoverVisualRoot(index) { return this.rewrite.getCardHoverVisualRoot?.(index) ?? null; }
    getCardHoverRoundedPanel(index) { return this.rewrite.getCardHoverRoundedPanel?.(index) ?? null; }
    getMoreMenuHoverVisualRoot(key, cardIndex) {
        return this.rewrite.getProjectsMoreMenuHoverVisualRoot?.(key, cardIndex) ?? null;
    }
    getDockHoverVisualRoot(cardIndex) {
        return this.rewrite.getProjectsDockHoverVisualRoot?.(cardIndex) ?? null;
    }
    getCardPlane(index) { const card = this.getRuntimeCard(index); return card?.media ?? card?.frame ?? null; }
    setVideoVisible(index, visible) { const card = this.getRuntimeCard(index); if (card?.media)
        card.media.visible = !!visible; }
    /** Pass 57 — alias for clearXRHoverState used by route lifecycle cleanup. */
    clearHover() { this.clearXRHoverState(); }
    getCardWorldPosition(index, target = new THREE.Vector3()) {
        const group = this.getCardGroup(index);
        if (!group)
            return target.set(0, 0, 0);
        return group.getWorldPosition(target);
    }
    getCardLocalPose(index) { return this.rewrite.getCardLocalPose?.(index) ?? null; }
    getCardWorldPose(index) { return this.rewrite.getCardWorldPose?.(index) ?? null; }
    getFocusedCardWorldCenter(target = new THREE.Vector3()) {
        const p = this.rewrite.getFocusedCardWorldCenter?.(target);
        return p ?? this.getCardWorldPosition(this.getFocusedIndex(), target);
    }
    getFocusedCardWorldBounds() { return this.rewrite.getFocusedCardWorldBounds?.() ?? null; }
    getSpotlightTargetWorldPosition(target = new THREE.Vector3()) {
        return this.rewrite.getSpotlightTargetWorldPosition(target);
    }
    getProjectExpansionTargetWorldPosition(index = this.getFocusedIndex(), target = new THREE.Vector3()) {
        const frame = this.getCardPlaneFrameForIndex(index);
        if (frame)
            return target.copy(frame.center).addScaledVector(frame.normal, 0.22);
        return this.getCardWorldPosition(index, target).add(new THREE.Vector3(0, 0, 0.22));
    }
    getCardPlaneFrameForIndex(index) {
        const card = this.getRuntimeCard(index);
        const frame = card?.frame ?? card?.backing ?? null;
        if (!frame)
            return null;
        frame.updateWorldMatrix(true, false);
        const center = frame.getWorldPosition(new THREE.Vector3());
        const quaternion = frame.getWorldQuaternion(new THREE.Quaternion());
        const scale = frame.getWorldScale(new THREE.Vector3());
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion).normalize();
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion).normalize();
        const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion).normalize();
        const params = frame.geometry?.parameters ?? {};
        const width = Math.abs(Number(params.width ?? this.style.cardWidth * this.style.frameScaleX) * scale.x);
        const height = Math.abs(Number(params.height ?? this.style.cardHeight * this.style.frameScaleY) * scale.y);
        const hw = width * 0.5;
        const hh = height * 0.5;
        const c0 = center.clone().addScaledVector(right, -hw).addScaledVector(up, hh);
        const c1 = center.clone().addScaledVector(right, hw).addScaledVector(up, hh);
        const c2 = center.clone().addScaledVector(right, hw).addScaledVector(up, -hh);
        const c3 = center.clone().addScaledVector(right, -hw).addScaledVector(up, -hh);
        return { center, normal, width, height, corners: [c0, c1, c2, c3] };
    }
    getInteractiveRoots() {
        if (!this.visible || !this.interactionRegistrationActive || this.isInteractionSuspended())
            return [];
        const roots = [];
        roots.push(...this.getRaycastObjects());
        const append = (list) => { if (Array.isArray(list))
            roots.push(...list.filter(Boolean)); };
        append(this.counterparts.dock?.getInteractiveRoots?.());
        append(this.counterparts.folder?.getInteractiveRoots?.());
        append(this.counterparts.video?.getInteractiveRoots?.());
        return Array.from(new Set(roots));
    }
    getRaycastObjects() {
        return this.getHoverRaycastObjects();
    }
    getHoverRaycastObjects() {
        if (!this.visible || !this.interactionRegistrationActive || this.isInteractionSuspended())
            return [];
        if (this.interactionLayerDirty)
            this.rebuildImmersiveCardInteractionLayer();
        return this.activeGeneratedCardHitPlanes.filter((proxy) => proxy.visible
            && proxy.userData.jamosXRInputActive !== false
            && proxy.userData.jamosXRGridViewportInteractionEligible !== false
            && proxy.userData.ignoreXRRaycast !== true);
    }
    pickDock(raycaster, _opts) {
        if (!this.visible || !this.interactionRegistrationActive || this.isInteractionSuspended())
            return null;
        return this.rewrite.pickProjectsDock(raycaster);
    }
    pickVideoSurface(raycaster) {
        if (!this.visible || !this.interactionRegistrationActive || this.isInteractionSuspended())
            return null;
        return this.rewrite.pickProjectsMediaSurface(raycaster);
    }
    pickMoreMenuHover(raycaster, _opts) {
        if (!this.visible || !this.interactionRegistrationActive || this.isInteractionSuspended())
            return null;
        return this.rewrite.pickProjectsMoreMenu(raycaster);
    }
    setMoreMenuHover(key, cardIndex) {
        this.rewrite.setProjectsMoreMenuHover(key, cardIndex);
    }
    getMoreMenuOptionsForCard(cardIndex) {
        return this.rewrite.getProjectsMoreMenuOptions(cardIndex);
    }
    enterProjectsSubdirectory(key) {
        // PASS69.164: deactivate the authored chooser immediately on accepted
        // selection. The existing XR router remains the only authority that loads
        // exactly the selected subsection route; sibling subsection rails stay dormant.
        const accepted = this.getFocusedIndex() === 9
            && this.rewrite.deactivateProjectsMoreMenuForSelection(key);
        this.userData.jamosXRPass69130SelectedSubsectionIntent = {
            key: String(key || ''),
            activeCardIndex: this.getFocusedIndex(),
            accepted,
            policy: 'selected-subsection-route-only-no-sibling-preload',
        };
    }
    getSelectRaycastObjects() {
        if (!this.visible || !this.interactionRegistrationActive || this.isInteractionSuspended())
            return [];
        if (this.interactionLayerDirty)
            this.rebuildImmersiveCardInteractionLayer();
        const activeIndex = this.getFocusedIndex();
        const proxy = this.generatedCardHitPlaneByIndex.get(activeIndex) ?? null;
        if (!proxy || proxy.visible === false || proxy.userData.jamosXRInputActive === false || proxy.userData.ignoreXRRaycast === true)
            return [];
        if (!this.rewrite.isProjectsSpotlightInteractionReady(activeIndex))
            return [];
        return [proxy];
    }
    isGeneratedHitPlaneSelectArmed(meta) {
        const activeIndex = this.getFocusedIndex();
        const armed = meta.cardIndex === activeIndex && this.rewrite.isProjectsSpotlightInteractionReady(activeIndex);
        const reportKey = `${this.hoveredCardIndex ?? 'none'}:${activeIndex}:${meta.cardIndex}:${armed}`;
        if (reportKey !== this.lastGeneratedHitPlaneSelectionArmedKey) {
            this.lastGeneratedHitPlaneSelectionArmedKey = reportKey;
            this.userData.jamosXRGeneratedHitPlaneSelectionArmed = {
                hoveredCardIndex: this.hoveredCardIndex,
                spotlitCardIndex: activeIndex,
                requestedCardIndex: meta.cardIndex,
                armed,
                policy: 'pass69-111-stable-selection-arm-report-only-on-change',
            };
        }
        return armed;
    }
    raycastFromObject(source) {
        if (!source || !this.visible || !this.interactionRegistrationActive || this.isInteractionSuspended())
            return null;
        source.updateWorldMatrix(true, false);
        const origin = source.getWorldPosition(_v0);
        const direction = _v1.set(0, 0, -1).applyQuaternion(source.getWorldQuaternion(_q0)).normalize();
        _raycaster.set(origin, direction);
        _raycaster.far = 8;
        const hit = this.rewrite.pick(_raycaster);
        if (!hit)
            return null;
        return this.toCompatHit(hit);
    }
    setXRHover(hit) {
        const idx = typeof hit?.cardIndex === "number" ? hit.cardIndex : null;
        return this.applyXRHoverIndex(idx, false, 'legacy-hover-source');
    }
    applyXRHoverIndex(idx, forceNavigation, sourceId = 'legacy-hover-source') {
        const previous = this.hoveredCardIndex;
        const changed = previous !== idx;
        if (!changed && !forceNavigation)
            return null;
        this.hoveredCardIndex = idx;
        const outcome = this.rewrite.setHoveredIndex(idx, sourceId);
        if (changed && previous != null && previous >= 0) {
            this.emit({ type: "hover-end", cardIndex: previous, cardId: this.items[previous]?.id, item: this.items[previous] });
        }
        if (changed && idx != null && idx >= 0) {
            this.emit({ type: "hover-start", cardIndex: idx, cardId: this.items[idx]?.id, item: this.items[idx] });
        }
        if (this.rewrite?.isGridViewportMotionActive?.()) {
            this.gridHoverViewportSuppressed = true;
            this.userData.jamosXRGridHoverViewportSuppressed = {
                suppressed: true,
                lockedCardIndex: idx,
                sourceId,
                policy: 'navigational-hover-keeps-initiating-card-new-hover-retargeting-disabled-during-scroll',
            };
        }
        return outcome;
    }
    resolveGridHoverSource(context) {
        if (context?.sourceId)
            return context.sourceId;
        if (context?.controllerIndex !== null && context?.controllerIndex !== undefined)
            return `controller-${context.controllerIndex}`;
        if (context?.handedness && context.handedness !== 'none')
            return `controller-${context.handedness}`;
        return 'legacy-hover-source';
    }
    resolveGridHoverHandedness(context) {
        return context?.handedness === 'left' || context?.handedness === 'right' ? context.handedness : 'none';
    }
    gridHoverNowMs() {
        return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    }
    isRailHoverRetryOutcome(outcome) {
        return outcome?.kind === 'ignored-hover-during-motion'
            || outcome?.kind === 'rejected-transition-in-progress';
    }
    isRailSpotlightBusy() {
        if (this.routeTransitionPending || this.pendingLayoutRecovery || this.rewrite.isLayoutTransitioning())
            return true;
        try {
            return this.rewrite.getDestinationIndex() !== this.rewrite.getFocusedIndex();
        }
        catch {
            return true;
        }
    }
    requestRailHoverNavigation(record, reason) {
        if (this.getRequestedLayout() !== 'rail')
            return;
        const outcome = this.applyXRHoverIndex(record.cardIndex, true);
        if (this.isRailHoverRetryOutcome(outcome)) {
            this.railHoverPendingNavigation = { sourceId: record.sourceId, cardIndex: record.cardIndex, reason };
            try {
                this.requestFiniteFrameWork?.(`immersive-rail-hover-retry:${reason}`);
            }
            catch { }
        }
        else {
            this.railHoverPendingNavigation = null;
        }
        this.userData.jamosXRRailHoverNavigation = {
            sourceId: record.sourceId,
            controllerIndex: record.controllerIndex,
            handedness: record.handedness,
            cardIndex: record.cardIndex,
            reason,
            outcome,
            pendingRetry: this.railHoverPendingNavigation != null,
            policy: 'rail-hover-retries-after-current-motion-settles-joystick-command-path-unchanged',
        };
    }
    flushRailHoverPendingNavigation() {
        const pending = this.railHoverPendingNavigation;
        if (!pending)
            return;
        if (this.getRequestedLayout() !== 'rail' || this.isInteractionSuspended()) {
            this.railHoverPendingNavigation = null;
            return;
        }
        const record = this.railHoverBySource?.get(pending.sourceId) ?? null;
        if (!record
            || this.railHoverAuthoritySourceId !== pending.sourceId
            || record.cardIndex !== pending.cardIndex) {
            this.railHoverPendingNavigation = null;
            return;
        }
        if (this.isRailSpotlightBusy())
            return;
        this.requestRailHoverNavigation(record, `settled-retry:${pending.reason}`);
    }
    flushRailHoverAuthorityRelease() {
        if (!(this.railHoverAuthorityReleaseDueAt > 0))
            return;
        const now = this.gridHoverNowMs();
        if (now < this.railHoverAuthorityReleaseDueAt)
            return;
        this.railHoverAuthorityReleaseDueAt = 0;
        const departingSourceId = this.railHoverAuthoritySourceId;
        if (departingSourceId && this.railHoverBySource?.has(departingSourceId))
            return;
        let fallback = null;
        for (const record of this.railHoverBySource?.values?.() ?? []) {
            if (!fallback || record.enteredAt > fallback.enteredAt)
                fallback = record;
        }
        if (fallback) {
            this.railHoverAuthoritySourceId = fallback.sourceId;
            this.requestRailHoverNavigation(fallback, 'source-exit-promote-most-recent-live-ray');
        }
        else {
            this.railHoverAuthoritySourceId = null;
            this.railHoverPendingNavigation = null;
            this.applyXRHoverIndex(null, false);
        }
        this.userData.jamosXRRailHoverAuthority = {
            releasedSourceId: departingSourceId,
            activeSourceId: this.railHoverAuthoritySourceId,
            cardIndex: fallback?.cardIndex ?? null,
            sourceCount: this.railHoverBySource?.size ?? 0,
            policy: 'single-live-ray-owner-with-short-card-to-card-exit-grace',
        };
    }
    clearRailHoverSources(reason) {
        this.railHoverBySource?.clear?.();
        this.railHoverAuthoritySourceId = null;
        this.railHoverAuthorityReleaseDueAt = 0;
        this.railHoverPendingNavigation = null;
        this.hoveredCardIndex = null;
        this.userData.jamosXRRailHoverSourcesCleared = { reason, at: Date.now() };
    }
    handleRailGeneratedHitPlaneHover(meta, context) {
        const sourceId = this.resolveGridHoverSource(context);
        if (!meta) {
            this.railHoverBySource.delete(sourceId);
            if (this.railHoverAuthoritySourceId === sourceId) {
                this.railHoverAuthorityReleaseDueAt = this.gridHoverNowMs() + XR_RAIL_HOVER_SOURCE_EXIT_GRACE_MS;
                try {
                    this.requestFiniteFrameWork?.('immersive-rail-hover-source-exit-grace');
                }
                catch { }
            }
            return;
        }
        const record = {
            sourceId,
            controllerIndex: context?.controllerIndex ?? null,
            handedness: this.resolveGridHoverHandedness(context),
            cardIndex: meta.cardIndex,
            enteredAt: this.gridHoverNowMs(),
        };
        this.railHoverBySource.set(sourceId, record);
        if (this.railHoverAuthoritySourceId == null || this.railHoverAuthoritySourceId === sourceId) {
            this.railHoverAuthoritySourceId = sourceId;
            this.railHoverAuthorityReleaseDueAt = 0;
            this.requestRailHoverNavigation(record, 'source-hover-enter');
            return;
        }
        this.userData.jamosXRRailHoverIgnoredCompetingSource = {
            activeSourceId: this.railHoverAuthoritySourceId,
            ignoredSourceId: sourceId,
            ignoredCardIndex: meta.cardIndex,
            policy: 'active-ray-remains-owner-until-short-exit-grace-completes',
        };
    }
    scheduleGridHoverCommit(sourceId, cardIndex, delayMs, reason) {
        this.gridHoverPendingCommit = {
            sourceId,
            cardIndex,
            dueAt: this.gridHoverNowMs() + Math.max(0, delayMs),
            reason,
        };
        try {
            this.requestFiniteFrameWork?.(`immersive-grid-hover-stability:${reason}`);
        }
        catch { }
    }
    flushGridHoverCommit() {
        const pending = this.gridHoverPendingCommit;
        if (!pending)
            return;
        if (this.isGridHoverRetargetingSuppressed() || this.getRequestedLayout() !== 'grid') {
            this.gridHoverPendingCommit = null;
            return;
        }
        if (this.gridHoverNowMs() < pending.dueAt)
            return;
        this.gridHoverPendingCommit = null;
        if (pending.cardIndex == null) {
            if (this.gridHoverAuthoritySourceId != null)
                return;
            this.applyXRHoverIndex(null, false, pending.sourceId ?? 'grid-hover-exit');
        }
        else {
            const record = pending.sourceId ? this.gridHoverBySource.get(pending.sourceId) : null;
            if (!record
                || this.gridHoverAuthoritySourceId !== pending.sourceId
                || record.cardIndex !== pending.cardIndex)
                return;
            this.applyXRHoverIndex(pending.cardIndex, false, pending.sourceId ?? 'grid-hover');
        }
        this.userData.jamosXRGridHoverAuthority = {
            reason: pending.reason,
            activeSourceId: this.gridHoverAuthoritySourceId,
            cardIndex: pending.cardIndex,
            sourceCount: this.gridHoverBySource.size,
            policy: 'sticky-single-ray-owner-stable-card-dwell-exit-grace-fresh-source-required',
        };
    }
    isGridHoverRetargetingSuppressed() {
        return this.gridHoverNavigationSuppressed
            || this.gridHoverViewportSuppressed
            || !!this.rewrite?.isGridHoverRetargetingSuppressed?.();
    }
    clearGridHoverSources(reason, preserveActiveTarget = false) {
        this.gridHoverBySource.clear();
        this.gridHoverAuthoritySourceId = null;
        this.gridHoverPendingCommit = null;
        if (!preserveActiveTarget)
            this.hoveredCardIndex = null;
        this.userData.jamosXRGridHoverSourcesCleared = { reason, preserveActiveTarget, at: Date.now() };
    }
    promoteMostRecentLiveGridHoverSource(reason) {
        if (this.isGridHoverRetargetingSuppressed())
            return;
        const candidates = Array.from(this.gridHoverBySource.values())
            .sort((a, b) => b.enteredAt - a.enteredAt);
        const next = candidates[0] ?? null;
        if (!next) {
            this.gridHoverAuthoritySourceId = null;
            this.scheduleGridHoverCommit(null, null, XR_GRID_HOVER_EXIT_GRACE_MS, `${reason}:no-live-source`);
            return;
        }
        this.gridHoverAuthoritySourceId = next.sourceId;
        this.scheduleGridHoverCommit(next.sourceId, next.cardIndex, XR_GRID_HOVER_STABILITY_MS, `${reason}:promoted-live-source`);
        this.userData.jamosXRGridHoverPromotedSource = {
            reason,
            sourceId: next.sourceId,
            cardIndex: next.cardIndex,
            sourceCount: this.gridHoverBySource.size,
            policy: 'most-recent-still-live-controller-ray-promoted-without-leave-reenter',
        };
    }
    setGridHoverNavigationSuppressed(suppressed, reason = 'joystick-navigation-lease') {
        const next = !!suppressed;
        if (next === this.gridHoverNavigationSuppressed) {
            if (!next) {
                try {
                    this.rewrite?.releaseGridJoystickOwnership?.(null, reason);
                }
                catch { }
            }
            return;
        }
        this.gridHoverNavigationSuppressed = next;
        this.clearGridHoverSources(`${reason}:${next ? 'suspend' : 'fresh-ray-reconcile'}`);
        if (next) {
            this.rewrite.setHoveredIndex(null, 'joystick-navigation');
            this.rewrite.clearProjectsSpotlightTransientHover(`grid-hover-suppressed:${reason}`);
        }
        else {
            try {
                this.rewrite?.releaseGridJoystickOwnership?.(null, reason);
            }
            catch { }
            this.rewrite.clearProjectsSpotlightTransientHover(`grid-hover-rearmed:${reason}`);
            // Re-register the existing card targets once after joystick ownership
            // returns to neutral. This produces a fresh geometric reconciliation for
            // a stationary ray without a permanent polling loop.
            this.markInteractionLayerDirty(`grid-hover-rearmed:${reason}`);
            try {
                this.requestFiniteFrameWork?.(`immersive-grid-hover-rearm:${reason}`);
            }
            catch { }
        }
        this.userData.jamosXRGridHoverNavigationSuppressed = {
            suppressed: next,
            reason,
            policy: 'exclusive-joystick-owner-latent-rays-only-fresh-geometric-reconcile-after-neutral',
        };
    }
    activateXRHit(hit, context) {
        if (!this.visible || !this.interactionRegistrationActive || this.isInteractionSuspended() || !hit || hit.kind === "none")
            return false;
        const rawIndex = hit.cardIndex;
        if (!Number.isInteger(rawIndex))
            return false;
        const idx = rawIndex;
        if (idx < 0 || idx >= this.items.length)
            return false;
        // PASS69.75: hover may move/index the rail, but trigger selection is only
        // armed for the currently spotlit/indexed card. Trigger is activation, not
        // navigation, so selecting a non-spotlit card must not snap focus or drive
        // the rail to that card.
        const triggerOutcome = this.getTriggerActivationOutcome(idx);
        this.userData.jamosXRTriggerOutcome = triggerOutcome;
        if (triggerOutcome.kind !== 'accepted')
            return false;
        if (!this.acceptsActivation(`${hit.kind}:${idx}:${hit.actionId ?? hit.actionIndex ?? "card"}`, context))
            return false;
        this.selectedCardIndex = idx;
        if (hit.kind === "action" || hit.kind === "media") {
            const actionId = String(hit.actionId ?? this.getActionIdForIndex(idx, Number(hit.actionIndex ?? -1)) ?? (hit.kind === "media" ? "video" : ""));
            this.handleActionSelected(idx, actionId, context);
            return true;
        }
        const item = this.items[idx];
        this.emit({ type: "activate-card", cardIndex: idx, cardId: item?.id, item, handedness: this.contextHandedness(context), worldPoint: context?.worldPoint ?? null, payload: { ...(item?.payload ?? {}), source: "xr-hit", spotlitOnlySelection: true } });
        return true;
    }
    recenterInFrontOf(reference, distance = this.style.recenterForwardDistance) {
        reference.updateWorldMatrix(true, false);
        const pos = reference.getWorldPosition(_v0);
        const quat = reference.getWorldQuaternion(_q0);
        const forward = _v1.set(0, 0, -1).applyQuaternion(quat).normalize();
        const flatForward = _v2.set(forward.x, 0, forward.z);
        if (flatForward.lengthSq() < 0.0001)
            flatForward.set(0, 0, -1);
        flatForward.normalize();
        this.position.copy(pos).addScaledVector(flatForward, distance);
        this.position.y = this.style.recenterHeight;
        const yaw = Math.atan2(flatForward.x, flatForward.z);
        this.rotation.set(THREE.MathUtils.degToRad(this.style.recenterPitchDeg), yaw + Math.PI, 0);
    }
    hasActiveFrameWork() {
        return !!(this.routeTransitionPending
            || this.pendingLayoutRecovery
            || this.interactionLayerDirty
            || this.railHoverPendingNavigation
            || this.railHoverAuthorityReleaseDueAt > 0
            || this.gridHoverPendingCommit
            || this.rewrite?.hasActiveFrameWork?.());
    }
    update(dt) {
        // PASS69.111: deterministic presenter order.  Dirty route/card/layout
        // recovery is presented before the rewrite motion/layout tick so the same
        // frame consumes the explicit state change; interaction targets rebuild
        // after card roots/poses are current, then the wrapper sleeps again.
        this.flushRailHoverAuthorityRelease();
        this.flushGridHoverCommit();
        if (this.rewrite?.isGridViewportMotionActive?.())
            this.gridHoverViewportSuppressed = true;
        if (this.pendingLayoutRecovery && !this.routeTransitionPending)
            this.flushPendingLayoutRecovery();
        const wasRouteTransitionPending = this.routeTransitionPending;
        const wasLayoutTransitioning = this.rewrite.isLayoutTransitioning();
        this.rewrite.update(dt);
        let deferInteractionRebuildForGridRearm = false;
        if (this.rewrite?.consumeGridViewportRearmRequest?.()) {
            this.gridHoverViewportSuppressed = false;
            this.clearGridHoverSources('grid-viewport-settled-ray-reconcile', true);
            this.scheduleGridHoverCommit(null, null, XR_GRID_HOVER_EXIT_GRACE_MS, 'viewport-rearm-no-live-ray-fallback');
            try {
                this.rewrite?.completeGridViewportRearm?.('wrapper-grid-viewport-interaction-rearmed');
            }
            catch { }
            this.markInteractionLayerDirty('grid-viewport-settled-interaction-rearm');
            try {
                this.requestFiniteFrameWork?.('immersive-grid-viewport-settled-interaction-rearm');
            }
            catch { }
            deferInteractionRebuildForGridRearm = true;
            this.userData.jamosXRGridViewportHoverRearm = {
                policy: 'one-frame-post-settle-hit-plane-refresh-then-stationary-ray-reconciliation',
                at: Date.now(),
            };
        }
        const isLayoutTransitioning = this.rewrite.isLayoutTransitioning();
        if (wasLayoutTransitioning && !isLayoutTransitioning) {
            // The previous implementation could consume the dirty interaction flag
            // while the layout was still suspended, leaving grid cards permanently
            // absent from the central raycast/hover lane after settlement.
            this.markInteractionLayerDirty('layout-transition-settled-interaction-rearm');
            try {
                this.requestFiniteFrameWork?.('immersive-grid-layout-settled-interaction-rearm');
            }
            catch { }
        }
        this.flushRailHoverPendingNavigation();
        this.routeTransitionPending = !!this.rewrite.hasPendingRouteTransition?.();
        if (wasRouteTransitionPending && !this.routeTransitionPending) {
            this.setInteractionSuspended('route-transition-preparing', false, 'PASS69.121-route-entry-atomic-commit-complete');
            this.requestLayoutRecovery('route-transition-atomic-commit-complete');
            this.markInteractionLayerDirty('route-transition-atomic-commit-complete');
            this.userData.jamosXRPass69121RouteTransitionCommitted = {
                route: this.lastAppliedRouteKey,
                policy: 'interaction-registers-only-after-new-card-roots-exist',
            };
        }
        if (!this.routeTransitionPending && this.pendingLayoutRecovery)
            this.flushPendingLayoutRecovery();
        // Keep the dirty flag alive while route/layout ownership intentionally
        // suspends interaction. Rebuild only after the visible grid is settled so
        // hover and spotlight targets cannot be cleared and forgotten mid-morph.
        if (!this.routeTransitionPending
            && this.interactionLayerDirty
            && !this.isInteractionSuspended()
            && !deferInteractionRebuildForGridRearm) {
            this.rebuildImmersiveCardInteractionLayer();
        }
    }
    dispose() {
        this.detachXR();
        this.releaseAllGeneratedHitPlanes(true);
        try {
            this.retiredProxyGeometry.dispose();
        }
        catch { }
        try {
            this.retiredInvisibleHitMaterial.dispose();
        }
        catch { }
        try {
            this.debugGeneratedHitPlaneMaterial.dispose();
        }
        catch { }
        this.rewrite.dispose();
        if (this.parent)
            this.parent.remove(this);
        this.clear();
    }
    emit(event) { try {
        this.onEvent?.(event);
    }
    catch { } }
    makeItemSignature(items, layoutMode) {
        return `${layoutMode}|${items.map((item, index) => [
            item.id ?? `idx-${index}`,
            item.label ?? "",
            item.sub ?? item.subLabel ?? "",
            item.desc ?? item.description ?? "",
            item.href ?? "",
            item.video?.src ?? "",
            (item.actions ?? []).map((a) => `${a.id}:${a.label ?? ""}:${typeof a.texture === "string" ? a.texture : ""}`).join(","),
        ].join("~")).join("|")}`;
    }
    toRewriteItem(item, index) {
        const projectCard = isProjectItem(item);
        const actions = projectCard
            ? []
            : (Array.isArray(item.actions) ? item.actions : []).filter((a) => a && a.visible !== false).map((action) => {
                const key = String(action.id ?? action.label ?? "action").trim() || "action";
                const texture = action.texture instanceof THREE.Texture ? action.texture : null;
                const iconTextureUrl = typeof action.texture === "string" ? action.texture : undefined;
                return { key, label: action.label ?? key, iconKey: actionIconKey(key, action.label), iconTexture: texture, iconTextureUrl };
            });
        if (!actions.length && !projectCard) {
            const section = String(item.section ?? "").toLowerCase();
            if (item.href)
                actions.push({ key: "link", label: item.external ? "Open" : "Link", iconKey: "link" });
            if (itemTargetRoute(item) || section === "home")
                actions.push({ key: "open", label: "Open", iconKey: "link" });
        }
        return {
            id: item.id ?? `card-${index}`,
            label: String(item.label ?? `Card ${index + 1}`),
            sub: String(item.sub ?? item.subLabel ?? item.section ?? ""),
            desc: String(item.desc ?? item.description ?? ""),
            section: String(item.section ?? "default"),
            hidden: item.hidden,
            iconKey: itemIconKey(item),
            mediaTexture: item.contentTexture ?? item.mediaTexture ?? item.video?.texture ?? item.video?.posterTexture ?? null,
            mediaUrl: item.mediaUrl ?? item.video?.posterUrl,
            mediaAspect: item.mediaAspect ?? item.video?.aspect ?? 16 / 9,
            video: item.video ? {
                src: item.video.src,
                texture: item.video.texture ?? null,
                posterTexture: item.video.posterTexture ?? null,
                posterUrl: item.video.posterUrl,
                aspect: item.video.aspect ?? item.mediaAspect ?? 16 / 9,
            } : undefined,
            actions,
            userData: { originalItem: item, payload: item.payload, index },
        };
    }
    toCompatHit(hit) {
        const actionIndex = hit.actionKey ? this.findActionIndex(hit.index, hit.actionKey) : null;
        return { kind: hit.kind === "action" ? "action" : hit.kind === "media" ? "media" : "card", cardIndex: hit.index, actionIndex, actionId: hit.actionKey ?? null };
    }
    handleRewriteFocusChanged(index, _item, layout) {
        const type = layout === "grid" ? "grid-focus-changed" : "focus-changed";
        const profile = this.getInteractionProfile(this.getCurrentSectionId());
        if (profile !== 'project-domain') {
            this.presentInteractionLayer('rewrite-focus-changed:' + index);
        }
        else {
            // PASS69.130: Projects card hover planes are registered once for the
            // section. Active-index trigger eligibility is derived dynamically by
            // isGeneratedHitPlaneSelectArmed(), so an index change does not tear down
            // or rebuild ten otherwise stable lightweight navigation targets.
            this.userData.jamosXRProjectsStableRaycastRegistration = {
                activeIndex: index,
                registeredCardPlanes: this.activeGeneratedCardHitPlanes.length,
                triggerOwner: index,
                policy: 'all-full-size-cards-hover-only-active-index-trigger-no-registration-churn',
            };
        }
        this.emit({ type, cardIndex: index, cardId: this.items[index]?.id, item: this.items[index], layoutMode: layout });
    }
    handleRewriteCardSelected(index, _item, layout) {
        this.selectedCardIndex = index;
        this.emit({ type: "activate-card", cardIndex: index, cardId: this.items[index]?.id, item: this.items[index], layoutMode: layout, payload: { ...(this.items[index]?.payload ?? {}), source: "rewrite-select" } });
    }
    handleRewriteProjectsMoreMenuSelected(key, label, cardIndex) {
        const index = Math.max(0, Math.round(cardIndex));
        const item = this.items[index];
        if (!item || index !== 9)
            return;
        this.selectedCardIndex = index;
        this.emit({
            type: 'activate-action',
            cardIndex: index,
            cardId: item.id,
            actionId: `subdir:${String(key || '').trim()}`,
            actionIndex: -1,
            item,
            layoutMode: this.getLayout(),
            payload: {
                ...(item.payload ?? {}),
                intent: `subdir:${String(key || '').trim()}`,
                subdirKey: String(key || '').trim(),
                label: String(label || key || ''),
                projectIndex: index,
                source: 'central-xr-more-menu-target',
            },
        });
    }
    handleRewriteActionSelected(index, _item, action, actionKey, layout) {
        this.selectedCardIndex = index;
        void layout;
        this.handleActionSelected(index, actionKey || action?.key || "action");
    }
    handleActionSelected(index, actionId, context) {
        const item = this.items[index];
        const actionIndex = this.findActionIndex(index, actionId);
        const actionPayload = item?.actions?.[actionIndex]?.payload ?? {};
        const normalizedAction = normalizeActionKey(actionPayload?.intent ?? actionId);
        const projectCard = isProjectItem(item);
        this.emit({ type: "activate-action", cardIndex: index, cardId: item?.id, actionId, actionIndex, item, handedness: this.contextHandedness(context), worldPoint: context?.worldPoint ?? null, payload: { ...(item?.payload ?? {}), ...actionPayload, normalizedAction, projectCard } });
        if (isVideoAction(normalizedAction) || isVideoAction(actionId)) {
            const hasMedia = !!(item?.video?.texture || item?.video?.posterTexture || item?.video?.src || item?.contentTexture);
            if (!hasMedia) {
                try {
                    console.info("[Pass45][ProjectVideo] blocked media action without media", { index, actionId, item: item?.label, route: itemRoute(item) });
                }
                catch { }
                return;
            }
            try {
                this.counterparts.video?.openForCard?.(index, item, this.getCardPlane(index));
            }
            catch { }
            this.emit({ type: "video-open", cardIndex: index, cardId: item?.id, actionId, item, payload: item?.payload });
            return;
        }
        if (normalizedAction === "dock") {
            try {
                this.counterparts.dock?.activateForCard?.(index, item);
            }
            catch { }
        }
    }
    findActionIndex(cardIndex, actionId) {
        const actionKey = String(actionId ?? "");
        const card = this.getRuntimeCard(cardIndex);
        const runtimeIndex = card?.actions?.findIndex((a) => String(a.action?.key ?? "") === actionKey);
        if (typeof runtimeIndex === "number" && runtimeIndex >= 0)
            return runtimeIndex;
        const sourceIndex = this.items[cardIndex]?.actions?.findIndex((a) => String(a.id ?? "") === actionKey);
        return typeof sourceIndex === "number" ? sourceIndex : -1;
    }
    getActionIdForIndex(cardIndex, actionIndex) {
        const card = this.getRuntimeCard(cardIndex);
        return String(card?.actions?.[actionIndex]?.action?.key ?? this.items[cardIndex]?.actions?.[actionIndex]?.id ?? "") || null;
    }
    getRuntimeCard(index) {
        const cards = this.rewrite.cards;
        return Array.isArray(cards) ? cards[Math.max(0, Math.round(index))] ?? null : null;
    }
    registerTargets() {
        if (!this.interactionRegistrationActive || this.isInteractionSuspended() || !this.visible) {
            this.unregisterTargets();
            return;
        }
        if (this.interactionLayerDirty)
            this.rebuildImmersiveCardInteractionLayer();
        try {
            console.info('[Pass69.70][ImmersiveCardRailXR][RegisterGeneratedHitPlaneInteractionLayer]', {
                owner: this.ownerId,
                registeredCount: this.registeredObjects.length,
                activeGeneratedHitPlanePanels: this.activeGeneratedCardHitPlanes.length,
                profile: this.getInteractionProfile(this.getCurrentSectionId()),
                route: this.lastAppliedRouteKey || '(unknown)',
                targetGroup: IMMERSIVE_CARD_BODY_TARGET_GROUP,
            });
        }
        catch { }
    }
    unregisterTargets() {
        const prior = this.registeredObjects.length;
        for (const obj of this.registeredObjects)
            detachXRInteractionTarget(obj);
        detachXRInteractionTargetGroup(IMMERSIVE_CARD_BODY_TARGET_GROUP);
        this.registeredObjects.length = 0;
        this.releaseAllGeneratedHitPlanes(false);
        if (prior > 0) {
            try {
                console.info('[Pass69.70][ImmersiveCardRailXR][UnregisterGeneratedHitPlaneInteractionLayer]', {
                    owner: this.ownerId,
                    unregisteredCount: prior,
                    route: this.lastAppliedRouteKey || '(unknown)',
                });
            }
            catch { }
        }
    }
    markInteractionLayerDirty(reason) {
        this.interactionLayerDirty = true;
        this.userData.jamosXRImmersiveCardInteractionLayerDirtyReason = reason;
    }
    presentInteractionLayer(reason) {
        this.markInteractionLayerDirty(reason);
        if (this.isInteractionSuspended()) {
            this.unregisterTargets();
            return;
        }
        if (this.visible && this.interactionRegistrationActive)
            this.registerTargets();
    }
    requestLayoutRecovery(reason) {
        this.pendingLayoutRecovery = true;
        this.pendingLayoutRecoveryReason = reason;
        this.userData.jamosXRImmersiveCardLayoutRecoveryQueuedReason = reason;
    }
    flushPendingLayoutRecovery() {
        if (!this.pendingLayoutRecovery)
            return;
        const reason = this.pendingLayoutRecoveryReason || 'explicit-dirty-recovery';
        this.pendingLayoutRecovery = false;
        this.pendingLayoutRecoveryReason = '';
        if (this.rewrite.getRequestedLayout() === 'grid') {
            // PASS69.175: grid recovery stays inside the live topology/viewport
            // presentation contract. Do not re-issue setLayout('grid') while the
            // original rail-to-grid transaction is still active; doing so restarts a
            // same-grid transition and widens the interval in which step commands are
            // rejected and hover targets are suspended.
            if (this.rewrite.isLayoutTransitioning()) {
                this.userData.jamosXRGridRecoveryDeferredToActiveLayoutTransaction = {
                    reason,
                    policy: 'active-grid-layout-transaction-remains-sole-finite-owner',
                };
                return;
            }
            this.rewrite.setLayout('grid', false, 'grid-dirty-recovery:' + reason);
            return;
        }
        // Rail recovery remains exactly as before.
        this.rewrite.recoverLayoutIfStacked?.('dirty-recovery:' + reason);
    }
    setPrimitiveProxyDebugVisible(visible) {
        this.primitiveProxyDebugVisible = !!visible;
        for (const proxy of this.activeGeneratedCardHitPlanes) {
            proxy.material = this.primitiveProxyDebugVisible ? this.debugGeneratedHitPlaneMaterial : this.retiredInvisibleHitMaterial;
            proxy.visible = true;
            proxy.userData.jamosXRDevMenuPrimitiveVisible = this.primitiveProxyDebugVisible;
            proxy.userData.jamosXRGeneratedHitPlaneHitPanelVisibleInDeveloperProxyMode = this.primitiveProxyDebugVisible;
            proxy.userData.jamosXRNoRenderedPixels = !this.primitiveProxyDebugVisible;
            proxy.userData.jamosXRHoverGlowExclude = true;
            proxy.userData.jamosXRInputActive = true;
            proxy.userData.ignoreXRRaycast = false;
        }
        this.userData.jamosXRGeneratedHitPlaneProxyDebugVisible = this.primitiveProxyDebugVisible;
    }
    releaseAllGeneratedHitPlanes(dispose) {
        for (const proxy of this.activeGeneratedCardHitPlanes) {
            detachXRInteractionTarget(proxy);
            this.generatedCardHitPlaneMeta.delete(proxy);
            const isGeneratedSectionHitPlane = proxy.userData?.jamosXRSectionGeneratedHitPlane === true || proxy.userData?.immersiveCardRailXR === true;
            if (!isGeneratedSectionHitPlane)
                proxy.parent?.remove(proxy);
            proxy.userData.jamosXRInputActive = false;
            proxy.userData.ignoreXRRaycast = true;
            if (dispose) {
                // Shared geometry/materials are disposed once by ImmersiveCardRailXR.dispose().
                // Do not dispose proxy.material here because pooled proxies share the generated-hit-plane hit materials.
            }
            else if (!isGeneratedSectionHitPlane) {
                this.retiredCardHitProxyPool.push(proxy);
            }
        }
        this.activeGeneratedCardHitPlanes.length = 0;
        this.generatedCardHitPlaneByIndex.clear();
    }
    getCurrentSectionId() {
        const descriptorKey = this.sectionRouteDescriptor?.sectionKey;
        if (descriptorKey)
            return normalizeId(descriptorKey, 'default');
        const first = this.items[this.getFocusedIndex()] ?? this.items[0] ?? null;
        const payload = (first?.payload ?? {});
        return normalizeId(payload.route ?? first?.section ?? this.lastAppliedRouteKey ?? 'default', 'default');
    }
    getInteractionProfile(sectionId) {
        const key = normalizeId(sectionId, 'default');
        if (key === 'home' || key === 'root' || key === 'main')
            return 'xr-homebase';
        if (key === 'projects' || key === 'all-projects' || key === 'allprojects' || key.startsWith('projects-subsection'))
            return 'project-domain';
        if (key === 'settings' || key === 'system-overview' || key === 'systemoverview' || key === 'accessibility' || key === 'xr-settings')
            return 'system-overlay-control';
        return 'idle-navigation';
    }
    shouldRegisterGeneratedHitPlaneForCard(_profile, _index) {
        // PASS69.130: card planes are the lightweight persistent interaction layer.
        // Register them once; runtime trigger authority is derived from activeIndex.
        return true;
    }
    rebuildImmersiveCardInteractionLayer() {
        batchXRInteractionTargetMutation(`immersive-card-target-rebuild:${this.lastAppliedRouteKey || 'unknown'}`, () => {
            this.interactionLayerDirty = false;
            detachXRInteractionTargetGroup(IMMERSIVE_CARD_BODY_TARGET_GROUP);
            this.releaseAllGeneratedHitPlanes(false);
            this.registeredObjects.length = 0;
            if (!this.visible || !this.interactionRegistrationActive || this.isInteractionSuspended())
                return;
            const sectionId = this.getCurrentSectionId();
            const profile = this.getInteractionProfile(sectionId);
            const cards = this.rewrite.cards ?? [];
            let deferredByProjectsBudget = 0;
            for (let i = 0; i < cards.length; i++) {
                if (!this.shouldRegisterGeneratedHitPlaneForCard(profile, i)) {
                    deferredByProjectsBudget++;
                    continue;
                }
                const card = cards[i];
                const generatedHitPlane = (card?.hitPlane && card.hitPlane.isMesh) ? card.hitPlane : null;
                if (!generatedHitPlane)
                    continue;
                const proxy = generatedHitPlane;
                proxy.name = proxy.name || `${this.ownerId}:GeneratedHitPlane:${sectionId}:${i}`;
                proxy.visible = true;
                proxy.frustumCulled = false;
                // Reassert the wrapper-owned visual policy every time the interaction
                // layer is rebuilt. The plane stays live for raycasting, but cannot leak
                // its rectangular carrier geometry into the headset image unless the
                // explicit developer proxy visualization is enabled.
                proxy.material = this.primitiveProxyDebugVisible
                    ? this.debugGeneratedHitPlaneMaterial
                    : this.retiredInvisibleHitMaterial;
                proxy.layers.set(XR_INTERACTION_LAYER);
                proxy.userData.jamosXRSectionGeneratedHitPlane = true;
                proxy.userData.jamosXRInputOnlyHitTarget = true;
                proxy.userData.jamosXRNoRenderedPixels = !this.primitiveProxyDebugVisible;
                proxy.userData.jamosXRHoverGlowExclude = true;
                proxy.userData.jamosXRInputActive = true;
                proxy.userData.ignoreXRRaycast = false;
                proxy.userData.jamosXRGeneratedHitPlaneHitPanelPlacementAuthority = 'PASS69.96-boundary-scoped-generated-hitPlane-only-no-proxy-fallback-no-anchor-traverse';
                proxy.userData.jamosXRGeneratedHitPlaneLocalFrontOffset = IMMERSIVE_CARD_BODY_LOCAL_FRONT_OFFSET;
                proxy.userData.jamosXRGeneratedHitPlaneHitPanelVisibleInDeveloperProxyMode = this.primitiveProxyDebugVisible;
                const item = this.items[i] ?? card?.item;
                const cardName = normalizeId(item?.id ?? item?.label ?? card?.root?.name ?? `card-${i}`, `card-${i}`);
                const meta = {
                    owner: 'ImmersiveCardRailXR',
                    sectionId,
                    cardIndex: i,
                    cardName,
                    profile,
                    targetKind: 'generated-section-hit-plane',
                    actionId: `${sectionId}:card:${i}:select`,
                };
                this.generatedCardHitPlaneMeta.set(proxy, meta);
                proxy.userData.jamosXRGeneratedHitPlaneHitTargetMeta = meta;
                const target = {
                    id: `${this.ownerId}:generated-hit-plane:${sectionId}:${i}:${cardName}`,
                    kind: 'immersive-card-rail-generated-hit-plane',
                    object: proxy,
                    root: card?.root ?? proxy,
                    layer: IMMERSIVE_CARD_BODY_TARGET_GROUP,
                    priority: 1,
                    // The More card is a real geometric boundary. Its four registered icon
                    // targets sit in front at much higher priority; everything behind the
                    // card is occluded instead of receiving a ghost ray-through hit.
                    blocksRaycastBehind: sectionId === 'projects' && i === 9,
                    acceptedModalities: ['controller', 'screen', 'unknown'],
                    acceptedInteractionTypes: ['ray-hover', 'trigger-press', 'screen'],
                    handRayProject: sectionId === 'projects' ? {
                        layer: 'card-body',
                        cardIndex: i,
                        projectId: item?.payload?.projectId ?? item?.id ?? null,
                        isEnabled: () => {
                            const presenter = this.rewrite?.projectFolderPresenter ?? null;
                            const folderFrontmost = presenter
                                ? presenter.requestedEndpoint !== 'closed' || (Number(presenter.progress) || 0) > 0.0005
                                : false;
                            return !folderFrontmost;
                        },
                    } : undefined,
                    hoverVisual: {
                        root: card?.root ?? proxy,
                        profile: 'selection-glb',
                        preserveTextCoreColor: true,
                        textShellMultiplier: 0,
                        roundedPanel: this.rewrite.getCardHoverRoundedPanel(i),
                        surfaceContoursOnly: true,
                        modeScope: 'immersive-card-rail',
                    },
                    hoverTarget: { id: `${this.ownerId}:hover:generated-hit-plane:${sectionId}:${i}`, type: 'generated-section-hit-plane', source: this.ownerId, payload: meta },
                    activate: (context) => this.handleGeneratedHitPlaneProxySelect(meta, context),
                    onHoverChange: (hovered, context) => this.handleGeneratedHitPlaneProxyHover(hovered ? meta : null, context),
                    getRaycastObjects: (context) => {
                        const type = String(context?.interactionType ?? 'ray-hover');
                        if (proxy.userData.jamosXRGridViewportInteractionEligible === false
                            || proxy.userData.jamosXRInputActive === false
                            || proxy.userData.ignoreXRRaycast === true)
                            return [];
                        if (type === 'trigger-press')
                            return this.isGeneratedHitPlaneSelectArmed(meta) ? [proxy] : [];
                        return [proxy];
                    },
                    userData: { ...meta, groupId: IMMERSIVE_CARD_BODY_TARGET_GROUP },
                };
                attachXRInteractionTarget(proxy, target);
                this.registeredObjects.push(proxy);
                this.generatedCardHitPlaneByIndex.set(i, proxy);
                this.activeGeneratedCardHitPlanes.push(proxy);
            }
            this.userData.jamosXRImmersiveCardInteractionLayer = {
                owner: 'ImmersiveCardRailXR',
                group: IMMERSIVE_CARD_BODY_TARGET_GROUP,
                activePanels: this.activeGeneratedCardHitPlanes.length,
                profile,
                sectionId,
                pooled: this.retiredCardHitProxyPool.length,
                visualAuthority: 'section-generated-hitPlane-only',
                hoverTargets: this.activeGeneratedCardHitPlanes.length,
                selectTargets: this.getSelectRaycastObjects().length,
                deferredByProjectsBudget,
                projectsRaycastBudget: profile === 'project-domain' ? this.items.length : 'unlimited-non-project-section',
                selectPolicy: 'only-current-indexed-spotlit-card-accepts-trigger',
                projectsRaycastPolicy: 'PASS69.130-stable-card-hover-planes-registered-once-trigger-derived-from-current-index',
                pass6996ProxyFallbackRemoved: true,
            };
            sharedXRSectionNavigationAuthority.consumeDirtyMask(XR_SECTION_DIRTY.Interaction);
            sharedXRSectionNavigationAuthority.noteMarker('target-group-committed', `immersive-card-targets:${sectionId}`);
        });
    }
    handleGeneratedHitPlaneProxyHover(meta, context) {
        if (this.getRequestedLayout() !== 'grid') {
            this.handleRailGeneratedHitPlaneHover(meta, context);
            return;
        }
        const sourceId = this.resolveGridHoverSource(context);
        if (!meta) {
            this.gridHoverBySource.delete(sourceId);
            if (this.gridHoverAuthoritySourceId === sourceId) {
                this.gridHoverAuthoritySourceId = null;
                if (!this.isGridHoverRetargetingSuppressed()) {
                    this.promoteMostRecentLiveGridHoverSource('active-source-hover-exit');
                }
            }
            return;
        }
        const proxy = this.generatedCardHitPlaneByIndex.get(meta.cardIndex);
        const retargetingSuppressed = this.isGridHoverRetargetingSuppressed();
        const interactionEligible = !!proxy
            && proxy.userData.jamosXRGridViewportInteractionEligible !== false
            && proxy.userData.jamosXRInputActive !== false
            && proxy.userData.ignoreXRRaycast !== true;
        // While joystick or viewport movement owns the grid, ray hits are retained
        // only as latent observations. They cannot move the spotlight, commit an
        // index, or redirect the active atomic viewport transaction.
        if (retargetingSuppressed) {
            const latentRecord = {
                sourceId,
                controllerIndex: context?.controllerIndex ?? null,
                handedness: this.resolveGridHoverHandedness(context),
                cardIndex: meta.cardIndex,
                enteredAt: this.gridHoverNowMs(),
            };
            this.gridHoverBySource.set(sourceId, latentRecord);
            const destination = (() => { try {
                return this.rewrite.getDestinationIndex();
            }
            catch {
                return -1;
            } })();
            this.userData.jamosXRGridLatentHoverObservation = {
                sourceId,
                cardIndex: meta.cardIndex,
                agreesWithNavigationDestination: destination === meta.cardIndex,
                viewportSuppressed: this.gridHoverViewportSuppressed,
                joystickSuppressed: this.gridHoverNavigationSuppressed,
                policy: 'observation-only-no-command-until-owner-releases-and-geometry-reconciles',
            };
            return;
        }
        if (!interactionEligible)
            return;
        const record = {
            sourceId,
            controllerIndex: context?.controllerIndex ?? null,
            handedness: this.resolveGridHoverHandedness(context),
            cardIndex: meta.cardIndex,
            enteredAt: this.gridHoverNowMs(),
        };
        this.gridHoverBySource.set(sourceId, record);
        if (this.gridHoverAuthoritySourceId == null)
            this.gridHoverAuthoritySourceId = sourceId;
        if (this.gridHoverAuthoritySourceId !== sourceId) {
            this.userData.jamosXRGridHoverIgnoredCompetingSource = {
                activeSourceId: this.gridHoverAuthoritySourceId,
                ignoredSourceId: sourceId,
                ignoredCardIndex: meta.cardIndex,
                policy: 'active-ray-remains-owner-but-live-secondary-is-retained-for-promotion',
            };
            return;
        }
        if (this.hoveredCardIndex === meta.cardIndex) {
            this.gridHoverPendingCommit = null;
            return;
        }
        this.scheduleGridHoverCommit(sourceId, meta.cardIndex, XR_GRID_HOVER_STABILITY_MS, 'source-hover-stable-enter');
    }
    handleGeneratedHitPlaneProxySelect(meta, context) {
        const activeIndex = this.getFocusedIndex();
        if (meta.cardIndex !== activeIndex) {
            this.userData.jamosXRGeneratedHitPlaneSelectRejectedNonSpotlit = { requestedIndex: meta.cardIndex, activeIndex, sectionId: meta.sectionId };
            return;
        }
        this.activateXRHit({ kind: 'card', cardIndex: activeIndex }, context);
    }
    acceptsActivation(signature, context) {
        const now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
        const source = `${context?.sourceKind ?? "unknown"}:${context?.interactionType ?? "activate"}:${context?.handedness ?? "none"}:${context?.controllerIndex ?? "none"}`;
        const key = `${signature}:${source}`;
        if (this.lastActivationSignature === key && now - this.lastActivationAtMs < 180)
            return false;
        this.lastActivationSignature = key;
        this.lastActivationAtMs = now;
        return true;
    }
    contextHandedness(context) {
        return context?.handedness === "left" || context?.handedness === "right" ? context.handedness : "none";
    }
}
export default ImmersiveCardRailXR;
