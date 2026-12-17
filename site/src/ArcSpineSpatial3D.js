import * as THREE from "three";
import { attachXRInteractionTarget, detachXRInteractionTarget, notifyXRInteractionTargetStateChanged } from "./XRInteractionTargets.js";
import { registerAuthoredXRUIRoot, unregisterXRBakedUILuminanceRoot } from "./xr/assets/JamOSXRBakedUILuminanceAuthority.js";
import { XRRealityBendLocalField } from "./xr/about/XRRealityBendLocalField.js";
import { XRAboutArcOrbRippleTransition } from "./xr/about/XRAboutArcOrbRippleTransition.js";
// #endregion
const UP_AXIS = new THREE.Vector3(0, 1, 0);
// PASS69.173 — year pills are small, exact semantic controls and must not be
// swallowed by broad/stale registered surfaces while the About composition is
// active. Their target gate still disables them completely outside About.
const ARCSPINE_YEAR_PILL_PRIORITY = 1200;
const ARCSPINE_SETTLE_EPSILON = 0.001;
// PASS69.412 — presentation-only Arc entry/exit evolution. The Arc lifecycle
// remains the PASS69.410/PASS69.179 singleton show/update/hide contract. These
// constants only drive drawRange on the three already-built spine lines.
const ARCSPINE_ADVANCED_ENTRY_INITIAL_PROGRESS = 0.05;
const ARCSPINE_ADVANCED_ENTRY_DURATION_SECONDS = 0.72;
const ARCSPINE_ADVANCED_EXIT_DURATION_SECONDS = 0.60;
// PASS69.491 — headset-readable Arc reality-skip calibration. The medium
// white interaction orb keeps the write-head illusion first, then uses a
// reseal-locked transition before it can become a later interaction anchor.
// These are code-level tuning hooks only; no XR Settings UI or input emitter is
// introduced in this pass.
const ARCSPINE_REALITY_SKIP_CHOREOGRAPHY = Object.freeze({
    writeHeadLeadProgress: 0.036,
    orbRadius: 0.138,
    orbZBias: 0.060,
    apexLift: 0.54,
    apexForwardOffset: 0.032,
    headerLift: 0.18,
    headerForwardOffset: 0.020,
    curvedThreshold: 0.35,
    field: Object.freeze({
        duration: 0.98,
        maxRadius: 0.94,
        softness: 0.100,
        strength: 1.0,
        anisotropy: 0.52,
        displacementMeters: 0.038,
    }),
    transition: Object.freeze({
        curvedDuration: 0.94,
        flatDuration: 0.56,
        apexImpactAt: 0.72,
        orbLift: 0.205,
        curvedMaxRadius: 0.98,
        flatMaxRadius: 0.42,
        curvedSoftness: 0.102,
        flatSoftness: 0.078,
        curvedStrength: 0.92,
        flatStrength: 0.36,
        curvedAnisotropy: 0.58,
        flatAnisotropy: 0.24,
        apexImpactDuration: 0.66,
        apexImpactRadius: 0.56,
        apexImpactSoftness: 0.074,
        apexImpactStrength: 0.62,
        apexImpactAnisotropy: 0.18,
    }),
    response: Object.freeze({
        resealVisualThreshold: 0.012,
        strokeBaseOpacity: 0.56,
        glowBaseOpacity: 0.20,
        orbGlowBaseOpacity: 0.18,
        orbRimBaseOpacity: 0.20,
    }),
});
const ARCSPINE_REALITY_SKIP_WRITE_HEAD_LEAD_PROGRESS = ARCSPINE_REALITY_SKIP_CHOREOGRAPHY.writeHeadLeadProgress;
const ARCSPINE_REALITY_SKIP_ORB_RADIUS = ARCSPINE_REALITY_SKIP_CHOREOGRAPHY.orbRadius;
const ARCSPINE_REALITY_SKIP_ORB_Z_BIAS = ARCSPINE_REALITY_SKIP_CHOREOGRAPHY.orbZBias;
const ARCSPINE_REALITY_SKIP_APEX_LIFT = ARCSPINE_REALITY_SKIP_CHOREOGRAPHY.apexLift;
const ARCSPINE_REALITY_SKIP_HEADER_LIFT = ARCSPINE_REALITY_SKIP_CHOREOGRAPHY.headerLift;
const ARCSPINE_REALITY_SKIP_CURVED_THRESHOLD = ARCSPINE_REALITY_SKIP_CHOREOGRAPHY.curvedThreshold;
// PASS69.448 — About-only card-side presentation. This does not own Arc
// construction, route lifecycle, curvature, year expansion, or interaction
// registration. It only determines whether existing timeline cards use their
// authored alternating top/bottom side or temporarily gather on the top side.
const ARCSPINE_CARD_SIDE_PRESENTATION_MODE = Object.freeze({
    AUTHORED: "authored",
    TOP_ONLY: "top-only",
});
const ARCSPINE_CARD_SIDE_TRANSITION_DURATION_SECONDS = 0.34;
export class ArcSpineSpatial3D {
    group;
    enabled = false;
    scene;
    data;
    railPoseRef;
    anchorPoseRef;
    railQuaternionRef;
    listenToLegacyTimelineFakeHover;
    emitLegacyTimelineFakeHover;
    emitLegacyTimelineSelect;
    a11yContext;
    a11ySlot;
    followRailYaw = true;
    anchorYawOffset = 0;
    worldOffset;
    scale;
    spacing;
    yearGap;
    connectorHeight;
    autoExpandAllYears;
    preferredExpandedYear = null;
    palette;
    entries = [];
    yearMarkers = [];
    yearMap = new Map();
    layoutElements = [];
    clickables = [];
    registeredXRInteractionObjects = [];
    // PASS69.122 — shared per-build-generation geometry pool. Every entry used
    // to allocate its own node sphere (~342 verts), halo sphere, ring torus
    // (~500 verts) and connector line geometry, so instantiating the About
    // timeline manufactured N copies of identical geometry on the entry frame.
    // Entry animation only mutates mesh-level transforms and per-entry
    // materials, so the geometry itself is safe to share. The pool is created
    // once per build() and disposed exactly once in clearBuilt().
    sharedBuildGeometries = new Set();
    acquireSharedBuildGeometry(geo) {
        this.sharedBuildGeometries.add(geo);
        return geo;
    }
    activeIndex = 0;
    followRail = true;
    curvatureCurrent = 1.0;
    curvatureTarget = 1.0;
    spineMesh = null;
    spineStrokeMesh = null;
    spineGlowMesh = null;
    spinePositions = null;
    spineSegments;
    totalStreamLength = 0;
    interactionLayoutSettlePending = false;
    // PASS69.448 — presenter-local side arrangement state. The Arc singleton,
    // authored data, card groups, and connector geometries remain the same.
    cardSidePresentationMode = ARCSPINE_CARD_SIDE_PRESENTATION_MODE.AUTHORED;
    cardSideTargetPresentationMode = ARCSPINE_CARD_SIDE_PRESENTATION_MODE.AUTHORED;
    cardSideTransitionActive = false;
    cardSideTransitionElapsed = 0;
    cardSideTransitionSwitched = false;
    cardSideTransitionVisibility = 1;
    cardSideTransitionInputBlocked = false;
    // PASS69.412 — Basic/Advanced are presentation modes on ONE existing Arc.
    // None of these fields owns construction, route registration, or group visibility.
    presentationMode = "basic";
    presentationContentVisible = true;
    presentationInputBlocked = false;
    lineRevealProgress = 1;
    lineRevealActive = false;
    lineRevealElapsed = 0;
    lineUndrawActive = false;
    lineUndrawElapsed = 0;
    advancedExitReadyToHide = false;
    advancedEntryResolvedForVisibleCycle = false;
    lastPresentationFallbackReason = null;
    activeOutline = null;
    activeOutlineEntryIndex = -1;
    a11yImitationOutline = null;
    contentRoot = new THREE.Group();
    tmpCurveVec = new THREE.Vector3();
    tmpAnchorQuat = new THREE.Quaternion();
    tmpAnchorQuatOffset = new THREE.Quaternion();
    tmpAnchorEuler = new THREE.Euler();
    lastXRTextureRefreshReason = null;
    lastXRTextureRefreshAt = null;
    lastXRTextureRefreshCount = 0;
    lastXRRenderProfileMode = null;
    lastXRRenderProfileAt = null;
    lastXRRenderProfileMaterialCount = 0;
    domCleanup = [];
    realityBendLocalField = null;
    orbRippleTransition = null;
    writeHeadOrbRoot = null;
    writeHeadOrbCore = null;
    writeHeadOrbGlow = null;
    writeHeadOrbRim = null;
    tmpWriteHeadFrom = new THREE.Vector3();
    tmpWriteHeadTo = new THREE.Vector3();
    tmpWriteHeadApex = new THREE.Vector3();
    tmpWriteHeadHeader = new THREE.Vector3();
    tmpRealityBendDisplacement = new THREE.Vector3();
    tmpRealityBendSample = { displacement: new THREE.Vector3(), energy: 0, dimple: 0, crest: 0, echo: 0, pre: 0, boundary: 0, directional: 0, radial: 0 };
    realitySkipUserEnabled = true;
    realitySkipVisualResponse = 0;
    realitySkipResealLockActive = false;
    realitySkipResealLockReason = null;
    realitySkipResealLockStartedAt = 0;
    tuning = {
        activeLerpSpeed: 8,
        curveLerpSpeed: 8,
        layoutSmoothness: 0.10,
        cardScaleBase: 0.95,
        cardScaleAdd: 0.06,
        cardZPop: 0.14,
        nodeEmissiveBase: 0.12,
        nodeEmissiveAdd: 0.72,
        curveRadius: 5.20,
        cardToeIn: 0.72,
        connectorOpacity: 0.60,
        cardTiltX: 0.022,
        yearMarkerLift: 0.032,
    };
    // #region Agent / A11Y bridge state
    _agentYearOrder = [];
    _agentScrollOffsetX = 0;
    _agentScrollOffsetXCurrent = 0;
    _agentScrollRangeX = 0;
    _a11yLastId = null;
    _a11yTmpV = Array.from({ length: 8 }, () => new THREE.Vector3());
    _a11yTmpNdc = new THREE.Vector3();
    // #endregion
    constructor(opts) {
        try {
            window.__JAMOS_ARCSPINE3D__ = this;
        }
        catch { }
        this.scene = opts.scene;
        this.data = opts.data;
        this.railPoseRef = opts.railPoseRef;
        this.anchorPoseRef = opts.anchorPoseRef ?? null;
        this.railQuaternionRef = opts.railQuaternionRef ?? null;
        this.worldOffset = opts.worldOffset?.clone() ?? new THREE.Vector3(0, 1.05, 0);
        this.scale = opts.scale ?? 0.62;
        this.spacing = opts.spacing ?? 1.95;
        this.yearGap = opts.yearGap ?? 1.28;
        this.connectorHeight = opts.connectorHeight ?? 0.82;
        this.spineSegments = Math.max(16, Math.floor(opts.spineSegments ?? 72));
        this.autoExpandAllYears = opts.autoExpandAllYears ?? false;
        this.preferredExpandedYear = String(opts.preferredExpandedYear ?? "2025").trim() || null;
        this.followRailYaw = opts.followRailYaw ?? true;
        this.anchorYawOffset = opts.anchorYawOffset ?? 0;
        this.listenToLegacyTimelineFakeHover = opts.listenToLegacyTimelineFakeHover ?? true;
        this.emitLegacyTimelineFakeHover = opts.emitLegacyTimelineFakeHover ?? false;
        this.emitLegacyTimelineSelect = opts.emitLegacyTimelineSelect ?? false;
        this.a11yContext = String(opts.a11yContext ?? "arcspine").trim() || "arcspine";
        this.a11ySlot = String(opts.a11ySlot ?? "arcSpineHover").trim() || "arcSpineHover";
        this.palette = {
            neon: new THREE.Color(opts.palette?.neon ?? "#8dd8ff"),
            stroke: new THREE.Color(opts.palette?.stroke ?? "#2d86d6"),
            rail: new THREE.Color(opts.palette?.rail ?? "#0b2136"),
            dark: new THREE.Color(opts.palette?.dark ?? "#02070c"),
            text: new THREE.Color(opts.palette?.text ?? "#edf7ff"),
            meta: new THREE.Color(opts.palette?.meta ?? "#9fcfff"),
            glow: new THREE.Color(opts.palette?.glow ?? "#7ad7ff"),
            accent: new THREE.Color(opts.palette?.accent ?? "#d8f5ff"),
        };
        this.tuning.curveRadius = Math.max(0.5, opts.arcRadius ?? this.tuning.curveRadius);
        this.tuning.cardToeIn = THREE.MathUtils.clamp(opts.cardToeIn ?? this.tuning.cardToeIn, 0, 1.5);
        this.group = new THREE.Group();
        this.group.name = "ArcSpineSpatial3D";
        this.group.scale.setScalar(this.scale);
        this.contentRoot.name = "ArcSpine_ContentRoot";
        this.group.add(this.contentRoot);
        // Derive a stable year order from the supplied data instead of relying on
        // hard-coded sample years. This keeps agent/a11y pill indexing correct for
        // any dataset that Timeline3D can render.
        this._agentYearOrder = Array.from(new Set(this.data
            .map((item) => String(item?.year ?? "").trim())
            .filter((year) => year.length > 0)));
        this.build();
        const materialContract = {
            id: 'xr-about-arc-spine-spatial',
            src: 'procedural://ArcSpineSpatial3D',
            kind: 'panel',
            owner: 'ArcSpineSpatial3D',
            semanticRole: 'about-arc-spine-timeline',
            activation: 'route-active',
            visibleWhen: 'immersive XR About route is active',
            dormantWhen: 'immersive XR About route is inactive',
            disposePolicy: 'dispose-on-session-end',
            updatePolicy: 'animated-while-active',
        };
        registerAuthoredXRUIRoot(this.group, materialContract);
        this.hide(true);
        this.scene.add(this.group);
        this.registerDomBridges();
    }
    // #region Public Surface
    getHit(raycaster) {
        if (!this.isXRInteractionPickable() || this.clickables.length === 0)
            return null;
        const hits = raycaster.intersectObjects(this.clickables, true);
        if (!hits.length)
            return null;
        let obj = hits[0].object;
        while (obj && obj !== this.group) {
            if (obj.name.startsWith("ArcYearMarker_")) {
                const year = obj.name.replace("ArcYearMarker_", "");
                return { type: "year", id: year, year };
            }
            if (obj.name === "ArcSpine_Card") {
                let root = obj;
                while (root && root !== this.group && !root.name.startsWith("ArcSpine_Entry_"))
                    root = root.parent;
                if (root && root.name.startsWith("ArcSpine_Entry_")) {
                    const index = Number.parseInt(root.name.replace("ArcSpine_Entry_", ""), 10);
                    if (Number.isFinite(index) && this.entries[index]) {
                        const item = this.entries[index].item;
                        return {
                            type: "entry",
                            id: String(index),
                            index,
                            year: item.year,
                            title: item.title,
                        };
                    }
                }
                return null;
            }
            obj = obj.parent;
        }
        return null;
    }
    pick(raycaster) {
        const hit = this.getHit(raycaster);
        if (!hit)
            return false;
        if (hit.type === "year") {
            return this.activateYearPill(String(hit.year ?? hit.id));
        }
        return this.activateEntryCard(Number(hit.index));
    }
    activateYearPill(year) {
        const y = String(year ?? "").trim();
        if (!y || !this.yearMap.has(y))
            return false;
        this.toggleYear(y);
        this.dispatchSelect({ type: "year", id: y, year: y, surface: "arcspine3d" });
        return true;
    }
    activateEntryCard(index) {
        const i = Math.floor(Number(index));
        if (!Number.isFinite(i) || !this.entries[i])
            return false;
        this.setActiveEntry(i);
        this.entries[i].clickPulse = 1.0;
        const item = this.entries[i].item;
        this.dispatchSelect({
            type: "entry",
            id: String(i),
            index: i,
            year: item.year,
            title: item.title,
            surface: "arcspine3d",
        });
        return true;
    }
    toggleYear(year) {
        const state = this.yearMap.get(year);
        if (!state)
            return;
        state.expanded = !state.expanded;
        state.marker.setActive(state.expanded);
        this.interactionLayoutSettlePending = true;
        this.syncXRInteractionTargetState(`year-${year}-${state.expanded ? "expanded" : "collapsed"}`, true);
        this.requestXRFrameWork(`year-${year}-${state.expanded ? "expand" : "collapse"}`);
    }
    setEnabled(v) {
        if (v)
            this.show();
        else
            this.hide();
    }
    show(instant = false) {
        const wasLive = !!this.enabled && !!this.group.visible;
        if (instant)
            this.commitCurrentVisualStateImmediately();
        this.enabled = true;
        this.group.visible = true;
        if (!wasLive)
            this.advancedEntryResolvedForVisibleCycle = false;
        this.syncXRInteractionTargetState("show", true);
        if (instant)
            this.group.traverse((o) => { o.frustumCulled = true; });
    }
    hide(instant = false) {
        // Disable input/lifecycle first; the instant reset below only canonicalizes
        // reusable presentation state and can never reactivate a hidden Arc.
        this.enabled = false;
        if (instant)
            this.applyBasicVisibleState("hide-instant-reset");
        this.group.visible = false;
        this.advancedEntryResolvedForVisibleCycle = false;
        for (const state of this.yearMap.values())
            state.marker.setPressed(false);
        this.syncXRInteractionTargetState("hide", true);
        this.hideA11yImitationOutline();
        this._a11yLeave();
        this.emitFakeHover({ clear: true, surface: "arcspine3d" });
        this.orbRippleTransition?.cancel?.("arc-hide");
        this.realityBendLocalField?.clear?.("arc-hide");
        this.setWriteHeadOrbVisible(false);
        if (instant)
            this.group.traverse((o) => { o.frustumCulled = true; });
    }
    setActiveEntry(index) {
        const next = THREE.MathUtils.clamp(index, 0, Math.max(0, this.entries.length - 1));
        if (next === this.activeIndex && this.activeOutline?.visible)
            return;
        this.activeIndex = next;
        this.attachActiveOutlineToEntry(next);
        if (window.__AUTO_AGENT_ACTIVE__) {
            try {
                const cam = window.__JAMOS_CAMERA__;
                const rect = cam ? this.getEntryPageRect(this.activeIndex, cam) : null;
                this.emitFakeHover({ entryIndex: this.activeIndex, rect, surface: "arcspine3d" });
            }
            catch { }
        }
    }
    setLayoutMode(mode) {
        this.curvatureTarget = (mode === "arc" || mode === "rail") ? 1.0 : 0.0;
        this.interactionLayoutSettlePending = true;
    }
    normalizeCardSidePresentationMode(mode) {
        return mode === ARCSPINE_CARD_SIDE_PRESENTATION_MODE.TOP_ONLY
            ? ARCSPINE_CARD_SIDE_PRESENTATION_MODE.TOP_ONLY
            : ARCSPINE_CARD_SIDE_PRESENTATION_MODE.AUTHORED;
    }
    getCardSidePresentationMode() {
        return this.cardSideTargetPresentationMode;
    }
    setCardSidePresentationMode(mode, options = {}) {
        const next = this.normalizeCardSidePresentationMode(mode);
        const reason = String(options?.reason ?? "unspecified");
        if (next === this.cardSideTargetPresentationMode) {
            // A route hide can pause the finite side transition because the Arc's
            // normal presenter work sleeps while hidden. Entry preparation uses
            // animate:false, so canonicalize that local presentation state here
            // without placing any work inside Arc show()/hide() lifecycle methods.
            if (this.cardSideTransitionActive && (options?.animate === false || !this.enabled || !this.group.visible))
                this.finishCardSidePresentationTransitionImmediately(`resume-canonicalize:${reason}`);
            return false;
        }
        if (this.cardSideTransitionActive)
            this.finishCardSidePresentationTransitionImmediately(`retarget:${reason}`);
        this.cardSideTargetPresentationMode = next;
        const canAnimate = options?.animate !== false
            && this.enabled
            && this.group.visible
            && this.presentationContentVisible
            && !this.lineRevealActive
            && !this.lineUndrawActive
            && !this.advancedExitReadyToHide;
        if (!canAnimate) {
            this.applyCardSidePresentationMode(next);
            this.cardSideTransitionActive = false;
            this.cardSideTransitionElapsed = 0;
            this.cardSideTransitionSwitched = false;
            this.cardSideTransitionVisibility = 1;
            this.cardSideTransitionInputBlocked = false;
            this.syncXRInteractionTargetState(`card-side-${next}:${reason}`, true);
            return true;
        }
        this.cardSideTransitionActive = true;
        this.cardSideTransitionElapsed = 0;
        this.cardSideTransitionSwitched = false;
        this.cardSideTransitionVisibility = 1;
        this.cardSideTransitionInputBlocked = true;
        try {
            this.group.userData.jamosXRAboutArcCardSidePresentation = {
                from: this.cardSidePresentationMode,
                to: next,
                phase: "collapse",
                reason,
            };
        }
        catch { }
        this.syncXRInteractionTargetState(`card-side-transition-start:${reason}`, true);
        this.requestXRFrameWork(`PASS69.448:card-side-transition:${reason}`);
        return true;
    }
    applyCardSidePresentationMode(mode) {
        const next = this.normalizeCardSidePresentationMode(mode);
        for (const entry of this.entries) {
            const authoredDirY = entry.authoredDirY < 0 ? -1 : 1;
            const nextDirY = next === ARCSPINE_CARD_SIDE_PRESENTATION_MODE.TOP_ONLY ? 1 : authoredDirY;
            this.applyEntryCardSide(entry, nextDirY);
        }
        this.cardSidePresentationMode = next;
        this.cardSideTargetPresentationMode = next;
        this.interactionLayoutSettlePending = true;
        return next;
    }
    applyEntryCardSide(entry, dirY) {
        if (!entry)
            return;
        const nextDirY = dirY < 0 ? -1 : 1;
        entry.dirY = nextDirY;
        entry.baseY = this.connectorHeight * nextDirY;
        entry.cardSurfaceY = entry.cardSurfaceMagnitude * nextDirY;
        if (entry.connector)
            entry.connector.geometry = nextDirY > 0 ? entry.connectorUpGeometry : entry.connectorDownGeometry;
        if (entry.cardGroup)
            entry.cardGroup.rotation.x = nextDirY > 0 ? -this.tuning.cardTiltX : this.tuning.cardTiltX;
        this.normalizeCardCasingLocalPose(entry);
    }
    finishCardSidePresentationTransitionImmediately(reason = "immediate") {
        if (!this.cardSideTransitionActive)
            return false;
        this.applyCardSidePresentationMode(this.cardSideTargetPresentationMode);
        this.cardSideTransitionActive = false;
        this.cardSideTransitionElapsed = 0;
        this.cardSideTransitionSwitched = false;
        this.cardSideTransitionVisibility = 1;
        this.cardSideTransitionInputBlocked = false;
        try {
            this.group.userData.jamosXRAboutArcCardSidePresentation = {
                mode: this.cardSidePresentationMode,
                phase: "settled",
                reason,
            };
        }
        catch { }
        this.syncXRInteractionTargetState(`card-side-transition-finish:${reason}`, true);
        return true;
    }
    updateCardSidePresentationTransition(dt) {
        if (!this.cardSideTransitionActive)
            return;
        const delta = THREE.MathUtils.clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
        this.cardSideTransitionElapsed += delta;
        const raw = THREE.MathUtils.clamp(
            this.cardSideTransitionElapsed / ARCSPINE_CARD_SIDE_TRANSITION_DURATION_SECONDS,
            0,
            1,
        );
        if (raw < 0.5) {
            const phase = THREE.MathUtils.smoothstep(raw / 0.5, 0, 1);
            this.cardSideTransitionVisibility = 1 - phase;
        }
        else {
            if (!this.cardSideTransitionSwitched) {
                this.applyCardSidePresentationMode(this.cardSideTargetPresentationMode);
                this.cardSideTransitionSwitched = true;
                try {
                    const state = this.group.userData.jamosXRAboutArcCardSidePresentation ?? {};
                    this.group.userData.jamosXRAboutArcCardSidePresentation = { ...state, phase: "expand" };
                }
                catch { }
            }
            const phase = THREE.MathUtils.smoothstep((raw - 0.5) / 0.5, 0, 1);
            this.cardSideTransitionVisibility = phase;
        }
        if (raw >= 1) {
            this.cardSideTransitionActive = false;
            this.cardSideTransitionElapsed = 0;
            this.cardSideTransitionSwitched = false;
            this.cardSideTransitionVisibility = 1;
            this.cardSideTransitionInputBlocked = false;
            this.interactionLayoutSettlePending = true;
            try {
                this.group.userData.jamosXRAboutArcCardSidePresentation = {
                    mode: this.cardSidePresentationMode,
                    phase: "settled",
                };
            }
            catch { }
            this.syncXRInteractionTargetState("card-side-transition-complete", true);
            return;
        }
        this.requestXRFrameWork("PASS69.448:card-side-transition-active");
    }
    setMorph(t) {
        this.curvatureTarget = THREE.MathUtils.clamp(t, 0, 1);
        this.interactionLayoutSettlePending = true;
    }
    getMorph() {
        return this.curvatureCurrent;
    }
    getEntryCount() {
        return this.entries.length;
    }
    getActiveIndex() {
        return this.activeIndex;
    }
    getActiveYearLabel() {
        const entry = this.entries[this.activeIndex];
        const item = entry?.item ?? null;
        const y = item?.year ?? entry?.year ?? null;
        return y ? String(y) : null;
    }
    getActiveSpeechText() {
        const entry = this.entries[this.activeIndex];
        if (!entry)
            return null;
        const item = entry.item;
        const year = String(item?.year ?? "").trim();
        const title = String(item?.title ?? "").trim();
        const meta = String(item?.meta ?? "").trim();
        const bullets = Array.isArray(item?.bullets)
            ? item.bullets.map((b) => String(b ?? "").trim()).filter(Boolean)
            : [];
        const rest = [title, meta, bullets.join(". ")].filter(Boolean);
        if (year && rest.length > 0) {
            return `${year} — ${rest.join(". ")}`.replace(/\s+/g, " ").trim();
        }
        return [year, ...rest].filter(Boolean).join(". ").replace(/\s+/g, " ").trim() || null;
    }
    hasActiveFrameWork() {
        if (!this.enabled || !this.group.visible)
            return false;
        if (this.lineRevealActive || this.lineUndrawActive || this.advancedExitReadyToHide)
            return true;
        if (this.cardSideTransitionActive)
            return true;
        if (this.orbRippleTransition?.isActive?.())
            return true;
        if (this.realitySkipResealLockActive)
            return true;
        if (this.realityBendLocalField?.hasActiveWork?.())
            return true;
        if (this.interactionLayoutSettlePending)
            return true;
        if (Math.abs(this.curvatureCurrent - this.curvatureTarget) > ARCSPINE_SETTLE_EPSILON)
            return true;
        if (Math.abs(this._agentScrollOffsetXCurrent - this._agentScrollOffsetX) > ARCSPINE_SETTLE_EPSILON)
            return true;
        for (const state of this.yearMap.values()) {
            if (!state.marker.isSettled())
                return true;
        }
        for (let i = 0; i < this.entries.length; i++) {
            const entry = this.entries[i];
            const targetVisible = entry.yearState?.expanded === false ? 0 : 1;
            const targetActive = i === this.activeIndex ? 1 : 0;
            if (Math.abs(entry.visibleT - targetVisible) > ARCSPINE_SETTLE_EPSILON)
                return true;
            if (Math.abs(entry.t - targetActive) > ARCSPINE_SETTLE_EPSILON)
                return true;
            if (entry.clickPulse > ARCSPINE_SETTLE_EPSILON)
                return true;
        }
        return false;
    }
    // PASS69.412 — render a prefix of the three already-existing Arc line geometries.
    // This never constructs geometry, swaps materials, changes group visibility, or owns lifecycle.
    setLineRevealProgress(progress) {
        const p = THREE.MathUtils.clamp(Number.isFinite(progress) ? progress : 1, 0, 1);
        const lines = [this.spineMesh, this.spineStrokeMesh, this.spineGlowMesh];
        for (const line of lines) {
            const geometry = line?.geometry;
            const positions = geometry?.getAttribute?.("position");
            if (!geometry || !positions || positions.count < 2)
                continue;
            const total = positions.count;
            const visibleCount = p <= 0 ? 0 : Math.max(2, Math.min(total, Math.ceil(total * p)));
            geometry.setDrawRange(0, visibleCount);
        }
        this.lineRevealProgress = p;
        return p;
    }
    getLineRevealProgress() {
        return this.lineRevealProgress;
    }
    isArcPresentationContentVisible() {
        return this.presentationContentVisible;
    }
    isAdvancedEntryActive() {
        return this.lineRevealActive;
    }
    isAdvancedExitActive() {
        return this.lineUndrawActive;
    }
    isAdvancedExitReadyToHide() {
        return this.advancedExitReadyToHide;
    }
    getPresentationMode() {
        return this.presentationMode;
    }
    setArcPresentationContentVisible(visible) {
        const show = visible === true;
        this.presentationContentVisible = show;
        for (const state of this.yearMap.values()) {
            if (state?.marker?.group)
                state.marker.group.visible = show;
        }
        for (const entry of this.entries) {
            if (entry?.entry)
                entry.entry.visible = show;
        }
        this.syncXRInteractionTargetState(show ? "presentation-content-visible" : "presentation-content-hidden", true);
        return show;
    }
    applyBasicVisibleState(reason = "basic-visible-state") {
        this.presentationMode = "basic";
        this.lineRevealActive = false;
        this.lineRevealElapsed = 0;
        this.lineUndrawActive = false;
        this.lineUndrawElapsed = 0;
        this.advancedExitReadyToHide = false;
        this.presentationInputBlocked = false;
        this.realitySkipResealLockActive = false;
        this.realitySkipResealLockReason = null;
        this.realitySkipResealLockStartedAt = 0;
        this.setLineRevealProgress(1);
        this.setArcPresentationContentVisible(true);
        this.orbRippleTransition?.cancel?.(`basic-visible-state:${reason}`);
        this.realityBendLocalField?.clear?.(`basic-visible-state:${reason}`);
        this.setWriteHeadOrbVisible(false);
        try {
            this.group.userData.jamosXRAboutArcPresentation = {
                mode: "basic",
                reason,
                lineRevealProgress: 1,
            };
        }
        catch { }
        return true;
    }
    beginAdvancedEntry(reason = "about-entry") {
        try {
            if (!this.enabled || !this.group.visible)
                return false;
            if (this.lineRevealActive)
                return true;
            if (this.advancedEntryResolvedForVisibleCycle)
                return this.presentationMode === "advanced";
            this.advancedEntryResolvedForVisibleCycle = true;
            this.applyBasicVisibleState("advanced-entry-prime");
            this.presentationMode = "advanced";
            this.presentationInputBlocked = true;
            this.setRealitySkipInteractionLocked(true, 'advanced-entry-line-reveal');
            this.setArcPresentationContentVisible(false);
            this.setLineRevealProgress(ARCSPINE_ADVANCED_ENTRY_INITIAL_PROGRESS);
            this.syncWriteHeadOrbToLineProgress(ARCSPINE_ADVANCED_ENTRY_INITIAL_PROGRESS);
            this.setWriteHeadOrbVisible(true);
            this.lineRevealElapsed = 0;
            this.lineRevealActive = true;
            try {
                this.group.userData.jamosXRAboutArcPresentation = {
                    mode: "advanced",
                    phase: "entry-line-reveal",
                    reason,
                    lineRevealProgress: ARCSPINE_ADVANCED_ENTRY_INITIAL_PROGRESS,
                };
            }
            catch { }
            this.requestXRFrameWork(`PASS69.412:advanced-entry:${reason}`);
            return true;
        }
        catch (error) {
            this.lastPresentationFallbackReason = `advanced-entry:${reason}`;
            this.applyBasicVisibleState(`advanced-entry-fallback:${reason}`);
            this.advancedEntryResolvedForVisibleCycle = true;
            return false;
        }
    }
    cancelAdvancedEntry(reason = "cancel-entry") {
        if (!this.lineRevealActive)
            return false;
        this.lastPresentationFallbackReason = `cancel-entry:${reason}`;
        this.applyBasicVisibleState(`cancel-advanced-entry:${reason}`);
        this.advancedEntryResolvedForVisibleCycle = true;
        return true;
    }
    beginAdvancedExit(reason = "about-exit") {
        try {
            if (!this.group.visible)
                return false;
            if (this.lineUndrawActive || this.advancedExitReadyToHide)
                return true;
            // Canonicalize first so Advanced Exit can never inherit a partial entry drawRange.
            this.applyBasicVisibleState("advanced-exit-prime");
            this.presentationMode = "advanced";
            this.presentationInputBlocked = true;
            this.setArcPresentationContentVisible(false);
            this.setLineRevealProgress(1);
            this.lineUndrawElapsed = 0;
            this.lineUndrawActive = true;
            this.advancedExitReadyToHide = false;
            this.syncXRInteractionTargetState("advanced-exit-input-retired", true);
            try {
                this.group.userData.jamosXRAboutArcPresentation = {
                    mode: "advanced",
                    phase: "exit-line-undraw",
                    reason,
                    lineRevealProgress: 1,
                };
            }
            catch { }
            this.requestXRFrameWork(`PASS69.412:advanced-exit:${reason}`);
            return true;
        }
        catch (error) {
            this.lastPresentationFallbackReason = `advanced-exit:${reason}`;
            this.applyBasicVisibleState(`advanced-exit-fallback:${reason}`);
            return false;
        }
    }
    cancelAdvancedExit(reason = "cancel-exit") {
        if (!this.lineUndrawActive && !this.advancedExitReadyToHide)
            return false;
        this.lastPresentationFallbackReason = `cancel-exit:${reason}`;
        this.applyBasicVisibleState(`cancel-advanced-exit:${reason}`);
        this.advancedEntryResolvedForVisibleCycle = false;
        return true;
    }
    consumeAdvancedExitReadyToHide() {
        if (!this.advancedExitReadyToHide)
            return false;
        this.advancedExitReadyToHide = false;
        return true;
    }
    needsBasicEntryFallback() {
        if (!this.enabled || !this.group.visible)
            return false;
        return !!this.lineRevealActive
            || this.lineRevealProgress < 0.999999
            || !this.presentationContentVisible;
    }
    preparePreferredExpandedYearReveal() {
        const year = String(this.preferredExpandedYear ?? "").trim();
        const state = year ? this.yearMap.get(year) : null;
        if (!state?.expanded)
            return false;
        for (const entry of state.entries ?? []) {
            const index = this.entries.indexOf(entry);
            entry.visibleT = 0;
            entry.clickPulse = 0;
            if (index >= 0)
                this.applyEntryVisualState(entry, index, 0, 1);
        }
        this.syncXRInteractionTargetState(`preferred-year-${year}-reveal-start`, true);
        return true;
    }
    completeAdvancedEntry() {
        this.lineRevealActive = false;
        this.lineRevealElapsed = 0;
        this.setLineRevealProgress(1);
        // Reuse the Arc's existing visibleT/cardPivot animation for the already-expanded
        // preferred year instead of inventing another 2025 state machine.
        this.preparePreferredExpandedYearReveal();
        this.setArcPresentationContentVisible(true);
        this.presentationInputBlocked = false;
        this.presentationMode = "advanced";
        this.realitySkipResealLockActive = false;
        this.realitySkipResealLockReason = null;
        this.realitySkipResealLockStartedAt = 0;
        if (this.writeHeadOrbRoot) {
            this.writeHeadOrbRoot.scale.setScalar(1);
            this.setRealitySkipInteractionLocked(false, 'advanced-entry-complete');
        }
        this.syncXRInteractionTargetState("advanced-entry-complete", true);
        try {
            this.group.userData.jamosXRAboutArcPresentation = {
                mode: "advanced",
                phase: "active",
                lineRevealProgress: 1,
            };
        }
        catch { }
        this.requestXRFrameWork("PASS69.412:advanced-entry-complete");
    }
    updateAdvancedPresentation(dt) {
        const delta = THREE.MathUtils.clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
        try {
            if (this.lineRevealActive) {
                this.lineRevealElapsed += delta;
                const raw = THREE.MathUtils.clamp(this.lineRevealElapsed / ARCSPINE_ADVANCED_ENTRY_DURATION_SECONDS, 0, 1);
                const eased = 1 - Math.pow(1 - raw, 3);
                const progress = THREE.MathUtils.lerp(ARCSPINE_ADVANCED_ENTRY_INITIAL_PROGRESS, 1, eased);
                this.setLineRevealProgress(progress);
                this.syncWriteHeadOrbToLineProgress(progress);
                if (raw >= 1) {
                    this.lineRevealActive = false;
                    this.lineRevealElapsed = 0;
                    this.setLineRevealProgress(1);
                    if (!this.beginRealitySkipAfterLineReveal())
                        this.completeAdvancedEntry();
                }
                return;
            }
            if (this.orbRippleTransition?.isActive?.()) {
                const completed = this.orbRippleTransition.update(this.getCurrentRuntimeSeconds());
                if (completed)
                    this.beginRealitySkipResealLock('transition-complete');
                else
                    this.requestXRFrameWork("PASS69.491:arc-orb-reality-skip-active");
                return;
            }
            if (this.realitySkipResealLockActive) {
                this.updateRealitySkipResealLock(delta);
                return;
            }
            if (this.lineUndrawActive) {
                this.lineUndrawElapsed += delta;
                const raw = THREE.MathUtils.clamp(this.lineUndrawElapsed / ARCSPINE_ADVANCED_EXIT_DURATION_SECONDS, 0, 1);
                const eased = raw * raw * (3 - (2 * raw));
                this.setLineRevealProgress(THREE.MathUtils.lerp(1, 0, eased));
                if (raw >= 1) {
                    this.lineUndrawActive = false;
                    this.lineUndrawElapsed = 0;
                    this.setLineRevealProgress(0);
                    this.advancedExitReadyToHide = true;
                    this.requestXRFrameWork("PASS69.412:advanced-exit-ready-to-hide");
                }
            }
        }
        catch (error) {
            this.lastPresentationFallbackReason = "advanced-update-failure";
            this.applyBasicVisibleState("advanced-update-fallback");
        }
    }
    getWorldOffset() {
        return this.worldOffset.clone();
    }
    setWorldOffset(x, y, z) {
        this.worldOffset.set(x, y, z);
        this.syncWorldAnchorPosition();
    }
    getScale() {
        return this.scale;
    }
    setScale(v) {
        this.scale = Math.max(0.001, v);
        this.group.scale.setScalar(this.scale);
    }
    getSpacing() {
        return this.spacing;
    }
    setSpacing(v) {
        this.spacing = Math.max(0.05, v);
        this.interactionLayoutSettlePending = true;
    }
    getYearGap() {
        return this.yearGap;
    }
    setYearGap(v) {
        this.yearGap = Math.max(0.0, v);
        this.interactionLayoutSettlePending = true;
    }
    getFollowRail() {
        return this.followRail;
    }
    setFollowRail(v) {
        this.followRail = !!v;
        this.syncWorldAnchorPosition();
    }
    getFollowRailYaw() {
        return this.followRailYaw;
    }
    setFollowRailYaw(v) {
        this.followRailYaw = !!v;
    }
    getAnchorYawOffset() {
        return this.anchorYawOffset;
    }
    setAnchorYawOffset(v) {
        this.anchorYawOffset = Number.isFinite(v) ? v : 0;
    }
    getPalette() {
        return {
            neon: `#${this.palette.neon.getHexString()}`,
            stroke: `#${this.palette.stroke.getHexString()}`,
            rail: `#${this.palette.rail.getHexString()}`,
            dark: `#${this.palette.dark.getHexString()}`,
            text: `#${this.palette.text.getHexString()}`,
            meta: `#${this.palette.meta.getHexString()}`,
            glow: `#${this.palette.glow.getHexString()}`,
            accent: `#${this.palette.accent.getHexString()}`,
        };
    }
    setPalette(p) {
        if (p.neon)
            this.palette.neon.set(p.neon);
        if (p.stroke)
            this.palette.stroke.set(p.stroke);
        if (p.rail)
            this.palette.rail.set(p.rail);
        if (p.dark)
            this.palette.dark.set(p.dark);
        if (p.text)
            this.palette.text.set(p.text);
        if (p.meta)
            this.palette.meta.set(p.meta);
        if (p.glow)
            this.palette.glow.set(p.glow);
        if (p.accent)
            this.palette.accent.set(p.accent);
        this.rebuild();
    }
    getTuning() {
        return { ...this.tuning };
    }
    setTuning(partial) {
        this.tuning = {
            ...this.tuning,
            ...partial,
            curveRadius: Math.max(0.5, partial.curveRadius ?? this.tuning.curveRadius),
            cardToeIn: THREE.MathUtils.clamp(partial.cardToeIn ?? this.tuning.cardToeIn, 0, 1.5),
        };
        this.interactionLayoutSettlePending = true;
    }
    rebuild() {
        this.clearBuilt();
        this.build();
    }
    dispose() {
        this.hide(true);
        for (const off of this.domCleanup.splice(0)) {
            try {
                off();
            }
            catch { }
        }
        unregisterXRBakedUILuminanceRoot(this.group);
        this.clearBuilt();
        this.group.parent?.remove(this.group);
        try {
            const w = window;
            if (w.__JAMOS_ARCSPINE3D__ === this)
                delete w.__JAMOS_ARCSPINE3D__;
        }
        catch { }
    }
    update(dt = 0.016) {
        if (this.a11yImitationOutline?.visible && !window.__A11Y_ENABLED__) {
            this.hideA11yImitationOutline();
        }
        this.syncWorldAnchorPosition();
        if (this.followRailYaw) {
            this.syncAnchorYaw();
        }
        const scrollLerp = 1.0 - Math.exp(-10.0 * dt);
        this._agentScrollOffsetXCurrent = THREE.MathUtils.lerp(this._agentScrollOffsetXCurrent, this._agentScrollOffsetX, scrollLerp);
        this.contentRoot.position.set(this._agentScrollOffsetXCurrent, 0, 0);
        if (!this.enabled)
            return;
        const curveLerp = 1.0 - Math.exp(-this.tuning.curveLerpSpeed * dt);
        this.curvatureCurrent = THREE.MathUtils.lerp(this.curvatureCurrent, this.curvatureTarget, curveLerp);
        for (const state of this.yearMap.values())
            state.marker.update(dt);
        this.updateLayout(dt);
        this.updateAdvancedPresentation(dt);
        this.updateRealitySkipSystems(dt);
        this.updateSpineGeometry();
        this.updateCardSidePresentationTransition(dt);
        this.updateEntries(dt);
        this.updateActiveOutlinePulse();
        // Fail-open invariant: an active, visible Arc may never remain partially drawn
        // unless an Advanced transition explicitly owns that partial drawRange.
        if (!this.lineRevealActive
            && !this.lineUndrawActive
            && !this.advancedExitReadyToHide
            && this.lineRevealProgress < 0.999999) {
            this.lastPresentationFallbackReason = "partial-line-without-active-transition";
            this.applyBasicVisibleState("partial-line-watchdog");
        }
    }
    applyXRRenderProfile(mode = "immersive") {
        const baseRenderOrder = mode === "ar" ? 4620 : 4580;
        let materialCount = 0;
        this.group.traverse((child) => {
            child.frustumCulled = true;
            child.renderOrder = this.resolveXRRenderOrder(child, baseRenderOrder);
            const holder = child;
            if (!holder.material)
                return;
            materialCount += Array.isArray(holder.material) ? holder.material.length : 1;
        });
        this.lastXRRenderProfileMode = mode;
        this.lastXRRenderProfileAt = nowForArcSpineDiagnostics();
        this.lastXRRenderProfileMaterialCount = materialCount;
    }
    forceXRTextureRefresh(reason = "manual") {
        // PASS69.122 — a genuine re-upload is only warranted after an XR session
        // interruption, a reference-space reset, or a GL context event. Ordinary
        // route-entry refreshes are hardening-idempotent: already-uploaded canvas
        // textures are left alone so About entry does not pay a whole-timeline
        // GPU texture re-upload on its first rendered frame.
        const force = /session|reference-space|context|interrupt|resume/i.test(String(reason));
        let refreshed = 0;
        let skippedAlreadyHardened = 0;
        this.group.traverse((child) => {
            const holder = child;
            const mats = holder.material ? (Array.isArray(holder.material) ? holder.material : [holder.material]) : [];
            for (const mat of mats) {
                const textureProps = collectArcSpineMaterialTextures(mat);
                let materialTouched = false;
                for (const tex of textureProps) {
                    if (hardenArcSpineTextureForXR(tex, force)) {
                        refreshed += 1;
                        materialTouched = true;
                    }
                    else {
                        skippedAlreadyHardened += 1;
                    }
                }
                if (materialTouched)
                    mat.needsUpdate = true;
            }
        });
        this.lastXRTextureRefreshReason = `${reason}${force ? ':forced' : ''}:skipped-${skippedAlreadyHardened}`;
        this.lastXRTextureRefreshAt = nowForArcSpineDiagnostics();
        this.lastXRTextureRefreshCount = refreshed;
    }
    // PASS69.122 — expose the timeline's uploadable textures so the runtime can
    // stage renderer.initTexture() warmup while the user is still in XR Home.
    collectGPUWarmupTextures() {
        const unique = new Set();
        this.group.traverse((child) => {
            const holder = child;
            const mats = holder.material ? (Array.isArray(holder.material) ? holder.material : [holder.material]) : [];
            for (const mat of mats) {
                for (const tex of collectArcSpineMaterialTextures(mat)) {
                    if (arcSpineTextureHasRenderableSource(tex))
                        unique.add(tex);
                }
            }
        });
        return Array.from(unique);
    }
    collectXRRenderDiagnostics() {
        const materialTypeCounts = {};
        let visibleChildObjects = this.group.visible ? 1 : 0;
        let renderableMeshes = 0;
        let canvasTexturesFound = 0;
        let toneMappedFalseMaterials = 0;
        let depthWriteFalseMaterials = 0;
        let renderOrderMin = null;
        let renderOrderMax = null;
        this.group.traverse((child) => {
            if (child !== this.group && child.visible)
                visibleChildObjects += 1;
            const renderOrder = Number(child.renderOrder ?? 0);
            if (Number.isFinite(renderOrder)) {
                renderOrderMin = renderOrderMin === null ? renderOrder : Math.min(renderOrderMin, renderOrder);
                renderOrderMax = renderOrderMax === null ? renderOrder : Math.max(renderOrderMax, renderOrder);
            }
            const holder = child;
            if (holder.isMesh || holder.isLine)
                renderableMeshes += 1;
            const mats = holder.material ? (Array.isArray(holder.material) ? holder.material : [holder.material]) : [];
            for (const mat of mats) {
                const type = String(mat?.type ?? mat?.constructor?.name ?? "UnknownMaterial");
                materialTypeCounts[type] = (materialTypeCounts[type] ?? 0) + 1;
                if (mat.toneMapped === false)
                    toneMappedFalseMaterials += 1;
                if (mat.depthWrite === false)
                    depthWriteFalseMaterials += 1;
                canvasTexturesFound += collectArcSpineMaterialTextures(mat).filter(isArcSpineCanvasTexture).length;
            }
        });
        return {
            enabled: this.enabled,
            groupVisible: this.group.visible,
            visibleChildObjects,
            renderableMeshes,
            canvasTexturesFound,
            texturesRefreshed: this.lastXRTextureRefreshCount,
            materialTypeCounts,
            toneMappedFalseMaterials,
            depthWriteFalseMaterials,
            renderOrderMin,
            renderOrderMax,
            lastRefreshReason: this.lastXRTextureRefreshReason,
            lastRefreshTimestamp: this.lastXRTextureRefreshAt,
            lastRenderProfileMode: this.lastXRRenderProfileMode,
            lastRenderProfileTimestamp: this.lastXRRenderProfileAt,
            materialsProfiled: this.lastXRRenderProfileMaterialCount,
            realitySkip: this.collectRealitySkipDiagnostics?.() ?? null,
        };
    }
    // #endregion
    // #region PASS69.491 — Arc write-head reality-skip choreography calibration + reseal lock
    getCurrentRuntimeSeconds() {
        try { return performance.now() * 0.001; }
        catch { return Date.now() * 0.001; }
    }
    ensureRealitySkipPresentation() {
        if (this.realityBendLocalField && this.writeHeadOrbRoot && this.orbRippleTransition)
            return;
        this.disposeRealitySkipPresentation();
        const fieldConfig = ARCSPINE_REALITY_SKIP_CHOREOGRAPHY.field;
        this.realityBendLocalField = new XRRealityBendLocalField({
            maxSources: 3,
            duration: fieldConfig.duration,
            maxRadius: fieldConfig.maxRadius,
            softness: fieldConfig.softness,
            strength: fieldConfig.strength,
            anisotropy: fieldConfig.anisotropy,
            fieldDisplacementMeters: fieldConfig.displacementMeters,
            prismA: 0xffefd0,
            prismB: 0xb8d7ff,
            clearCore: 0xffffff,
        });
        this.realityBendLocalField.install(this.contentRoot);
        this.realityBendLocalField.setUserEnabled(this.realitySkipUserEnabled, 'arcspine-ensure-reality-skip-presentation');
        this.writeHeadOrbRoot = this.createWriteHeadOrb();
        this.contentRoot.add(this.writeHeadOrbRoot);
        this.orbRippleTransition = new XRAboutArcOrbRippleTransition({
            field: this.realityBendLocalField,
            orbRoot: this.writeHeadOrbRoot,
            ...ARCSPINE_REALITY_SKIP_CHOREOGRAPHY.transition,
        });
        this.setWriteHeadOrbVisible(false);
    }
    createWriteHeadOrb() {
        const root = new THREE.Group();
        root.name = 'ArcSpine_WriteHeadOrb_MediumWhiteInteractionSphere';
        root.userData.jamosXRAboutArcWriteHeadOrb = true;
        root.userData.jamosXRAboutArcOrbRole = 'write-head-line-lead-presentation-only-until-reseal';
        root.userData.jamosXRRealityRippleProtected = true;
        root.userData.jamosXRInputActive = false;
        root.userData.jamosXRInteractionBlocked = true;
        root.userData.jamosXRRealitySkipResealLocked = true;
        const coreGeo = new THREE.SphereGeometry(ARCSPINE_REALITY_SKIP_ORB_RADIUS, 32, 18);
        const glowGeo = new THREE.SphereGeometry(ARCSPINE_REALITY_SKIP_ORB_RADIUS * 1.42, 32, 18);
        const rimGeo = new THREE.TorusGeometry(ARCSPINE_REALITY_SKIP_ORB_RADIUS * 1.18, 0.0065, 10, 64);
        const core = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.96,
            depthTest: true,
            depthWrite: true,
            toneMapped: false,
            fog: false,
        }));
        core.name = 'ArcSpine_WriteHeadOrb_Core';
        const glow = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({
            color: 0xf5fbff,
            transparent: true,
            opacity: 0.18,
            blending: THREE.AdditiveBlending,
            depthTest: true,
            depthWrite: false,
            toneMapped: false,
            fog: false,
        }));
        glow.name = 'ArcSpine_WriteHeadOrb_Glow';
        const rim = new THREE.Mesh(rimGeo, new THREE.MeshBasicMaterial({
            color: 0xfff1cf,
            transparent: true,
            opacity: 0.20,
            blending: THREE.AdditiveBlending,
            depthTest: true,
            depthWrite: false,
            toneMapped: false,
            fog: false,
        }));
        rim.name = 'ArcSpine_WriteHeadOrb_PrismRim';
        rim.rotation.x = Math.PI * 0.5;
        core.renderOrder = 4732;
        glow.renderOrder = 4731;
        rim.renderOrder = 4733;
        root.add(glow, core, rim);
        this.writeHeadOrbCore = core;
        this.writeHeadOrbGlow = glow;
        this.writeHeadOrbRim = rim;
        return root;
    }
    disposeRealitySkipPresentation() {
        this.orbRippleTransition?.cancel?.('dispose-reality-skip-presentation');
        this.orbRippleTransition = null;
        this.realityBendLocalField?.dispose?.();
        this.realityBendLocalField = null;
        if (this.writeHeadOrbRoot) {
            this.writeHeadOrbRoot.parent?.remove(this.writeHeadOrbRoot);
            this.disposeObject3D(this.writeHeadOrbRoot);
        }
        this.writeHeadOrbRoot = null;
        this.writeHeadOrbCore = null;
        this.writeHeadOrbGlow = null;
        this.writeHeadOrbRim = null;
        this.realitySkipResealLockActive = false;
        this.realitySkipResealLockReason = null;
        this.realitySkipResealLockStartedAt = 0;
    }
    setWriteHeadOrbVisible(visible) {
        if (!this.writeHeadOrbRoot)
            return false;
        this.writeHeadOrbRoot.visible = visible === true;
        return this.writeHeadOrbRoot.visible;
    }
    setRealitySkipInteractionLocked(locked, reason = 'reality-skip-lock') {
        if (!this.writeHeadOrbRoot)
            return false;
        const shouldLock = locked === true;
        const data = this.writeHeadOrbRoot.userData ??= {};
        data.jamosXRInputActive = !shouldLock;
        data.jamosXRInteractionBlocked = shouldLock;
        data.jamosXRRealitySkipResealLocked = shouldLock;
        data.jamosXRAboutArcOrbRole = shouldLock
            ? `write-head-${reason}-presentation-only`
            : 'post-reseal-visual-anchor-awaiting-interaction-registration';
        return shouldLock;
    }
    beginRealitySkipResealLock(reason = 'transition-complete') {
        this.realitySkipResealLockActive = true;
        this.realitySkipResealLockReason = reason;
        this.realitySkipResealLockStartedAt = this.getCurrentRuntimeSeconds();
        this.presentationInputBlocked = true;
        this.setRealitySkipInteractionLocked(true, `reseal-lock:${reason}`);
        this.syncXRInteractionTargetState('reality-skip-reseal-lock-active', true);
        this.requestXRFrameWork(`PASS69.491:arc-orb-reseal-lock:${reason}`);
        return true;
    }
    updateRealitySkipResealLock(dt = 0.016) {
        if (!this.realitySkipResealLockActive)
            return false;
        this.presentationInputBlocked = true;
        this.setRealitySkipInteractionLocked(true, 'reseal-lock-active');
        const fieldActive = !!this.realityBendLocalField?.hasActiveWork?.();
        const visualActive = this.realitySkipVisualResponse > ARCSPINE_REALITY_SKIP_CHOREOGRAPHY.response.resealVisualThreshold;
        if (fieldActive || visualActive) {
            this.requestXRFrameWork(fieldActive
                ? 'PASS69.491:reality-skip-field-reseal-active'
                : 'PASS69.491:reality-skip-visual-reseal-active');
            return false;
        }
        this.realitySkipResealLockActive = false;
        this.realitySkipResealLockReason = null;
        this.realitySkipResealLockStartedAt = 0;
        this.setRealitySkipInteractionLocked(false, 'reseal-complete');
        this.syncXRInteractionTargetState('reality-skip-reseal-complete', true);
        this.completeAdvancedEntry();
        return true;
    }
    setRealitySkipChoreographyTuning(patch = {}, reason = 'external-tune') {
        if (!patch || typeof patch !== 'object')
            return this.collectRealitySkipDiagnostics();
        this.orbRippleTransition?.configure?.(patch.transition ?? patch, reason);
        return this.collectRealitySkipDiagnostics();
    }
    setRealitySkipEnabled(enabled, reason = 'external-toggle') {
        const next = enabled === true;
        if (this.realitySkipUserEnabled === next) {
            this.realityBendLocalField?.setUserEnabled?.(next, `arcspine-reality-skip:${reason}`);
            return next;
        }
        this.realitySkipUserEnabled = next;
        this.realityBendLocalField?.setUserEnabled?.(next, `arcspine-reality-skip:${reason}`);
        if (!next) {
            this.orbRippleTransition?.cancel?.(`reality-skip-disabled:${reason}`);
            this.realityBendLocalField?.clear?.(`reality-skip-disabled:${reason}`);
            this.realitySkipVisualResponse = 0;
            this.realitySkipResealLockActive = false;
            this.realitySkipResealLockReason = null;
            this.realitySkipResealLockStartedAt = 0;
            this.applyRealitySkipMaterialResponse(0);
            this.presentationInputBlocked = false;
            this.setRealitySkipInteractionLocked(false, `reality-skip-disabled:${reason}`);
            this.syncXRInteractionTargetState('reality-skip-disabled', true);
        }
        return next;
    }
    resolveSpinePositionAtProgress(progress, zBias, out) {
        const p = THREE.MathUtils.clamp(Number.isFinite(progress) ? progress : 0, 0, 1);
        const centerX = this.totalStreamLength * 0.5;
        const linearX = (this.totalStreamLength * p) - centerX;
        return this.resolveCurvePosition(linearX, this.curvatureCurrent, zBias, out);
    }
    syncWriteHeadOrbToLineProgress(progress) {
        if (!this.writeHeadOrbRoot)
            return false;
        const lead = THREE.MathUtils.clamp(
            (Number.isFinite(progress) ? progress : this.lineRevealProgress) + ARCSPINE_REALITY_SKIP_WRITE_HEAD_LEAD_PROGRESS,
            0,
            1,
        );
        this.resolveSpinePositionAtProgress(lead, ARCSPINE_REALITY_SKIP_ORB_Z_BIAS, this.tmpWriteHeadFrom);
        this.writeHeadOrbRoot.position.copy(this.tmpWriteHeadFrom);
        this.writeHeadOrbRoot.scale.setScalar(1);
        this.writeHeadOrbRoot.visible = true;
        this.setRealitySkipInteractionLocked(true, 'line-lead-writing-illusion');
        return true;
    }
    resolveRealitySkipApexPosition(out) {
        this.resolveSpinePositionAtProgress(0.5, ARCSPINE_REALITY_SKIP_ORB_Z_BIAS, out);
        out.y += ARCSPINE_REALITY_SKIP_APEX_LIFT;
        out.z += ARCSPINE_REALITY_SKIP_CHOREOGRAPHY.apexForwardOffset;
        return out;
    }
    resolveRealitySkipHeaderPosition(out) {
        this.resolveSpinePositionAtProgress(0.5, ARCSPINE_REALITY_SKIP_ORB_Z_BIAS, out);
        out.y += ARCSPINE_REALITY_SKIP_HEADER_LIFT;
        out.z += ARCSPINE_REALITY_SKIP_CHOREOGRAPHY.headerForwardOffset;
        return out;
    }
    beginRealitySkipAfterLineReveal() {
        this.ensureRealitySkipPresentation();
        if (!this.realitySkipUserEnabled) {
            this.realityBendLocalField?.clear?.('reality-skip-user-disabled');
            this.setWriteHeadOrbVisible(false);
            return false;
        }
        if (!this.orbRippleTransition || !this.writeHeadOrbRoot)
            return false;
        this.tmpWriteHeadFrom.copy(this.writeHeadOrbRoot.position);
        const now = this.getCurrentRuntimeSeconds();
        const curved = Math.max(this.curvatureCurrent, this.curvatureTarget) >= ARCSPINE_REALITY_SKIP_CURVED_THRESHOLD;
        const started = curved
            ? this.orbRippleTransition.beginCurvedSkip({
                from: this.tmpWriteHeadFrom,
                to: this.resolveRealitySkipApexPosition(this.tmpWriteHeadApex),
                now,
                reason: 'advanced-entry-curved-apex',
            })
            : this.orbRippleTransition.beginFlatReturn({
                from: this.tmpWriteHeadFrom,
                to: this.resolveRealitySkipHeaderPosition(this.tmpWriteHeadHeader),
                now,
                reason: 'advanced-entry-flat-header',
            });
        if (started) {
            this.presentationInputBlocked = true;
            this.realitySkipResealLockActive = false;
            this.setRealitySkipInteractionLocked(true, curved ? 'curved-skip-active' : 'flat-return-active');
            this.syncXRInteractionTargetState('reality-skip-input-blocked', true);
            this.requestXRFrameWork(curved
                ? 'PASS69.491:arc-orb-curved-reality-skip-begin'
                : 'PASS69.491:arc-orb-flat-return-begin');
        }
        return started;
    }
    updateRealitySkipSystems(dt = 0.016) {
        if (!this.realityBendLocalField)
            return;
        this.realityBendLocalField.setRuntimeEnabled(!!this.enabled && !!this.group.visible, 'arcspine-update-runtime');
        this.realityBendLocalField.update(dt, this.getCurrentRuntimeSeconds());
        this.updateRealitySkipMaterialResponse(dt);
        if (this.realityBendLocalField.hasActiveWork?.())
            this.requestXRFrameWork('PASS69.491:reality-bend-local-field-active');
        if (this.writeHeadOrbRim?.visible)
            this.writeHeadOrbRim.rotation.z += THREE.MathUtils.clamp(dt, 0, 0.05) * 1.4;
    }
    updateRealitySkipMaterialResponse(dt = 0.016) {
        const active = !!this.realityBendLocalField?.hasActiveWork?.();
        let target = 0;
        if (active) {
            const probe = this.writeHeadOrbRoot?.position ?? this.tmpWriteHeadApex;
            const sample = this.realityBendLocalField.sampleField?.(probe, this.tmpRealityBendSample, { maxDisplacement: 0 });
            if (sample)
                target = THREE.MathUtils.clamp((sample.energy * 0.55) + (sample.dimple * 0.45) + (sample.crest * 0.34) + (sample.echo * 0.18), 0, 1.25);
        }
        const delta = THREE.MathUtils.clamp(Number.isFinite(dt) ? dt : 0.016, 0, 0.08);
        const lerp = 1 - Math.exp(-18 * delta);
        this.realitySkipVisualResponse = THREE.MathUtils.lerp(this.realitySkipVisualResponse, target, lerp);
        if (!active && this.realitySkipVisualResponse < 0.001)
            this.realitySkipVisualResponse = 0;
        this.applyRealitySkipMaterialResponse(this.realitySkipVisualResponse);
    }
    applyRealitySkipMaterialResponse(level = 0) {
        const amount = THREE.MathUtils.clamp(Number(level) || 0, 0, 1.25);
        const response = ARCSPINE_REALITY_SKIP_CHOREOGRAPHY.response;
        this.applyMaterialOpacityBias(this.spineStrokeMesh?.material, response.strokeBaseOpacity, amount * 0.12);
        this.applyMaterialOpacityBias(this.spineGlowMesh?.material, response.glowBaseOpacity, amount * 0.22);
        this.applyMaterialOpacityBias(this.writeHeadOrbGlow?.material, response.orbGlowBaseOpacity, amount * 0.18);
        this.applyMaterialOpacityBias(this.writeHeadOrbRim?.material, response.orbRimBaseOpacity, amount * 0.16);
        if (this.writeHeadOrbCore)
            this.writeHeadOrbCore.scale.setScalar(1 + amount * 0.035);
    }
    applyMaterialOpacityBias(material, baseOpacity, bias) {
        if (!material || typeof material.opacity !== 'number')
            return false;
        const data = material.userData ??= {};
        if (!Number.isFinite(data.jamosXRRealitySkipBaseOpacity))
            data.jamosXRRealitySkipBaseOpacity = baseOpacity;
        const nextOpacity = THREE.MathUtils.clamp(data.jamosXRRealitySkipBaseOpacity + bias, 0, 1);
        if (Math.abs(material.opacity - nextOpacity) > 0.0001)
            material.opacity = nextOpacity;
        if (!material.transparent) {
            material.transparent = true;
            material.needsUpdate = true;
        }
        return true;
    }
    collectRealitySkipDiagnostics() {
        return {
            field: this.realityBendLocalField?.getDiagnostics?.() ?? null,
            transition: this.orbRippleTransition?.getDiagnostics?.() ?? null,
            orbVisible: !!this.writeHeadOrbRoot?.visible,
            orbRole: this.writeHeadOrbRoot?.userData?.jamosXRAboutArcOrbRole ?? null,
            userEnabled: this.realitySkipUserEnabled,
            visualResponse: this.realitySkipVisualResponse,
            resealLock: {
                active: this.realitySkipResealLockActive,
                reason: this.realitySkipResealLockReason,
                startedAt: this.realitySkipResealLockStartedAt,
                threshold: ARCSPINE_REALITY_SKIP_CHOREOGRAPHY.response.resealVisualThreshold,
            },
            choreography: ARCSPINE_REALITY_SKIP_CHOREOGRAPHY,
        };
    }
    // #endregion
    // #region Agent Control API
    setAgentYearOrder(order) {
        if (Array.isArray(order) && order.length > 0)
            this._agentYearOrder = [...order];
    }
    getPillCount() {
        const ordered = this._agentYearOrder.filter((y) => this.yearMap.has(y));
        return ordered.length > 0 ? ordered.length : this.yearMap.size;
    }
    async expandPill(index) {
        const year = this.getYearByAgentIndex(index);
        if (!year)
            return;
        const state = this.yearMap.get(year);
        if (!state)
            return;
        if (!state.expanded)
            this.toggleYear(year);
        await delay(450);
    }
    async collapsePill(index) {
        const year = this.getYearByAgentIndex(index);
        if (!year)
            return;
        const state = this.yearMap.get(year);
        if (!state)
            return;
        if (state.expanded)
            this.toggleYear(year);
        await delay(450);
    }
    getEntryIndicesForYear(year) {
        const y = String(year ?? "");
        if (!y)
            return [];
        const out = [];
        for (let i = 0; i < this.entries.length; i++) {
            if (String(this.entries[i]?.year ?? "") === y)
                out.push(i);
        }
        return out;
    }
    setActiveToYearStart(year) {
        const idxs = this.getEntryIndicesForYear(year);
        if (idxs.length > 0)
            this.setActiveEntry(idxs[0]);
    }
    getActiveEntryIndex() {
        return this.activeIndex;
    }
    setActiveEntryIndex(index) {
        this.setActiveEntry(index);
    }
    async closeAllPills() {
        const years = this._agentYearOrder.filter((y) => this.yearMap.has(y));
        const list = years.length > 0 ? years : Array.from(this.yearMap.keys());
        for (const year of list) {
            const st = this.yearMap.get(year);
            if (st?.expanded)
                this.toggleYear(year);
        }
        await delay(650);
    }
    setScrollProgress(progress) {
        const p = THREE.MathUtils.clamp(progress, 0, 1);
        this._agentScrollOffsetX = -this._agentScrollRangeX * p;
        if (!this.enabled)
            this.contentRoot.position.set(this._agentScrollOffsetX, 0, 0);
    }
    rebuildAgentScrollBounds() {
        const xs = this.layoutElements
            .filter((el) => el.type === "marker")
            .map((el) => el.group.position.x)
            .filter((v) => Number.isFinite(v));
        if (xs.length < 2) {
            this._agentScrollRangeX = 0;
            return;
        }
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        this._agentScrollRangeX = Math.max(0, maxX - minX);
    }
    getYearForPillIndex(pillIndex) {
        return this.getYearByAgentIndex(pillIndex);
    }
    getIndicesForYear(year) {
        return this.getEntryIndicesForYear(year);
    }
    // #endregion
    // #region A11Y Bridge
    getEntryPageRect(entryIndex, camera) {
        const idx = Math.floor(entryIndex);
        const entry = this.entries[idx];
        if (!entry?.card)
            return null;
        try {
            entry.card.updateWorldMatrix(true, false);
        }
        catch { }
        try {
            camera.updateMatrixWorld?.(true);
        }
        catch { }
        const canvasRect = this.a11yGetCanvasRect();
        return this.a11yMeshToPageRect(entry.card, camera, canvasRect, 6);
    }
    getNodePageRect(index, camera) {
        return this.getEntryPageRect(index, camera);
    }
    getYearPageRect(year, camera) {
        const y = String(year ?? "").trim();
        if (!y)
            return null;
        const badge = this.yearMap.get(y)?.marker?.getClickable() ?? null;
        if (!badge)
            return null;
        try {
            badge.updateWorldMatrix(true, false);
        }
        catch { }
        try {
            camera.updateMatrixWorld?.(true);
        }
        catch { }
        const canvasRect = this.a11yGetCanvasRect();
        return this.a11yMeshToPageRect(badge, camera, canvasRect, 6);
    }
    updateA11yHover(raycaster) {
        if (window.__AUTO_AGENT_ACTIVE__) {
            this._a11yLeave();
            return;
        }
        if (!window.__A11Y_ENABLED__) {
            this._a11yLeave();
            return;
        }
        const cam = raycaster.camera;
        if (!cam) {
            this._a11yLeave();
            return;
        }
        if (!this.clickables.length) {
            this._a11yLeave();
            return;
        }
        const hits = raycaster.intersectObjects(this.clickables, true);
        if (!hits.length) {
            this._a11yLeave();
            return;
        }
        let obj = hits[0].object;
        let type = "";
        let entryIndex = -1;
        let yearStr = "";
        let label = "";
        while (obj) {
            const ud = obj.userData;
            const t = String(ud?.__timelineType ?? ud?.__arcSpineType ?? "").toLowerCase();
            if (t === "entry") {
                type = "entry";
                entryIndex = Number.isFinite(ud?.__timelineEntryIndex) ? Math.floor(ud.__timelineEntryIndex) : -1;
                label = String(ud?.__timelineLabel ?? ud?.__arcSpineLabel ?? "Timeline Item");
                break;
            }
            if (t === "year") {
                type = "year";
                yearStr = String(ud?.__timelineYear ?? ud?.__arcSpineYear ?? ud?.__arcSpineLabel ?? "").trim();
                label = yearStr || String(ud?.__timelineLabel ?? ud?.__arcSpineLabel ?? "Year");
                break;
            }
            if (obj.parent === this.group)
                break;
            obj = obj.parent;
        }
        if (!type) {
            this._a11yLeave();
            return;
        }
        let targetMesh = null;
        if (type === "entry" && entryIndex >= 0)
            targetMesh = this.entries[entryIndex]?.card ?? null;
        if (type === "year" && yearStr)
            targetMesh = this.yearMap.get(yearStr)?.marker?.getClickable() ?? null;
        if (!targetMesh)
            targetMesh = hits[0].object;
        const canvasRect = this.a11yGetCanvasRect();
        try {
            targetMesh.updateWorldMatrix(true, false);
        }
        catch { }
        const rect = this.a11yMeshToPageRect(targetMesh, cam, canvasRect, 6);
        if (!rect) {
            this._a11yLeave();
            return;
        }
        const id = (type === "entry") ? `arcspine:entry:${entryIndex}` : `arcspine:year:${yearStr}`;
        const action = (this._a11yLastId === id) ? "move" : "enter";
        this._a11yLastId = id;
        this.a11yDispatch(action, {
            id,
            text: label,
            rect,
            shape: "rect",
            context: this.a11yContext,
            slot: this.a11ySlot,
            priority: 215,
        });
    }
    // #endregion
    // #region Build / Update Internals
    bindWindowEvent(name, handler) {
        try {
            window.addEventListener(name, handler);
            this.domCleanup.push(() => {
                try {
                    window.removeEventListener(name, handler);
                }
                catch { }
            });
        }
        catch { }
    }
    unregisterDomBridges() {
        for (const off of this.domCleanup.splice(0)) {
            try {
                off();
            }
            catch { }
        }
    }
    syncWorldAnchorPosition() {
        if (!this.followRail)
            return;
        const anchor = this.anchorPoseRef ?? this.railPoseRef;
        this.group.position.set(Number(anchor?.x ?? 0) + this.worldOffset.x, Number(anchor?.y ?? 0) + this.worldOffset.y, Number(anchor?.z ?? 0) + this.worldOffset.z);
    }
    syncAnchorYaw() {
        const q = this.resolveAnchorQuaternion();
        if (q) {
            this.group.quaternion.copy(q);
            if (this.anchorYawOffset !== 0) {
                this.tmpAnchorQuatOffset.setFromAxisAngle(UP_AXIS, this.anchorYawOffset);
                this.group.quaternion.multiply(this.tmpAnchorQuatOffset);
            }
            return;
        }
        const yaw = this.resolveAnchorYaw();
        this.group.rotation.set(0, yaw + this.anchorYawOffset, 0);
    }
    resolveAnchorQuaternion() {
        const src = this.anchorPoseRef?.quaternion ?? this.railQuaternionRef ?? this.railPoseRef?.quaternion ?? null;
        if (!src)
            return null;
        if (src instanceof THREE.Quaternion) {
            this.tmpAnchorQuat.copy(src);
            return this.tmpAnchorQuat;
        }
        const x = Number(src?.x);
        const y = Number(src?.y);
        const z = Number(src?.z);
        const w = Number(src?.w);
        if ([x, y, z, w].every(Number.isFinite)) {
            this.tmpAnchorQuat.set(x, y, z, w);
            this.tmpAnchorQuat.normalize();
            return this.tmpAnchorQuat;
        }
        return null;
    }
    resolveAnchorYaw() {
        const yaw = Number(this.anchorPoseRef?.yaw ?? this.railPoseRef?.yaw);
        if (Number.isFinite(yaw))
            return yaw;
        const q = this.resolveAnchorQuaternion();
        if (q) {
            this.tmpAnchorEuler.setFromQuaternion(q, "YXZ");
            return this.tmpAnchorEuler.y;
        }
        return 0;
    }
    registerDomBridges() {
        this.unregisterDomBridges();
        this.bindWindowEvent("jamos:fake-arcspine-hover", (ev) => {
            const target = this.resolveOutlineTargetFromEvent(ev?.detail, true);
            if (!target)
                this.hideA11yImitationOutline();
            else
                this.attachA11yImitationOutline(target);
        });
        if (this.listenToLegacyTimelineFakeHover) {
            this.bindWindowEvent("jamos:fake-timeline-hover", (ev) => {
                const target = this.resolveOutlineTargetFromEvent(ev?.detail, false);
                if (!target)
                    return;
                this.attachA11yImitationOutline(target);
            });
        }
        this.bindWindowEvent("jamos:agent-mode-change", (ev) => {
            const active = !!ev?.detail?.active;
            if (!active)
                this.hideA11yImitationOutline();
        });
        this.bindWindowEvent("jamos:a11y-enabled-change", (ev) => {
            const enabled = !!ev?.detail?.enabled;
            if (!enabled)
                this.hideA11yImitationOutline();
        });
    }
    build() {
        this.entries = [];
        this.yearMarkers = [];
        this.yearMap.clear();
        this.layoutElements = [];
        this.clickables = [];
        this.spineMesh = null;
        this.spineStrokeMesh = null;
        this.spineGlowMesh = null;
        this.spinePositions = null;
        // PASS69.122 — one geometry instance per shape for the whole build.
        const sharedNodeGeo = this.acquireSharedBuildGeometry(new THREE.SphereGeometry(0.042, 18, 18));
        const sharedHaloGeo = this.acquireSharedBuildGeometry(new THREE.SphereGeometry(0.072, 18, 18));
        const sharedRingGeo = this.acquireSharedBuildGeometry(new THREE.TorusGeometry(0.082, 0.006, 10, 48));
        const sharedConnectorUpGeo = this.acquireSharedBuildGeometry(new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, this.connectorHeight, 0),
        ]));
        const sharedConnectorDownGeo = this.acquireSharedBuildGeometry(new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, -this.connectorHeight, 0),
        ]));
        let currentYear = null;
        let sideToggle = true;
        for (let i = 0; i < this.data.length; i++) {
            const item = this.data[i];
            if (item.year !== currentYear) {
                currentYear = item.year;
                const marker = new YearMarker3D(item.year, this.palette);
                marker.group.position.set(0, 0, this.tuning.yearMarkerLift);
                marker.group.name = `ArcYearMarker_${item.year}`;
                this.contentRoot.add(marker.group);
                this.yearMarkers.push(marker);
                const markerClickable = marker.getClickable();
                markerClickable.userData.__timelineType = "year";
                markerClickable.userData.__timelineYear = item.year;
                markerClickable.userData.__timelineLabel = item.year;
                markerClickable.userData.__arcSpineType = "year";
                markerClickable.userData.__arcSpineYear = item.year;
                markerClickable.userData.__arcSpineLabel = item.year;
                this.clickables.push(markerClickable);
                const shouldExpand = this.autoExpandAllYears || (!!this.preferredExpandedYear && item.year === this.preferredExpandedYear);
                const yearState = {
                    year: item.year,
                    expanded: shouldExpand,
                    marker,
                    entries: [],
                };
                this.yearMap.set(item.year, yearState);
                marker.setActive(yearState.expanded);
                this.layoutElements.push({
                    type: "marker",
                    group: marker.group,
                    year: item.year,
                    nudgeX: 0,
                    currentStreamX: 0,
                    currentYaw: 0,
                    yearState,
                });
            }
            const yearState = this.yearMap.get(item.year);
            const entryRoot = new THREE.Group();
            entryRoot.name = `ArcSpine_Entry_${i}`;
            this.contentRoot.add(entryRoot);
            const nodeRoot = new THREE.Group();
            entryRoot.add(nodeRoot);
            const node = new THREE.Mesh(sharedNodeGeo, new THREE.MeshBasicMaterial({
                color: this.palette.stroke,
                transparent: false,
                depthTest: true,
                depthWrite: true,
                toneMapped: false,
                fog: false,
            }));
            node.scale.z = 0.75;
            nodeRoot.add(node);
            const halo = new THREE.Mesh(sharedHaloGeo, new THREE.MeshBasicMaterial({
                color: this.palette.glow,
                transparent: true,
                opacity: 0.14,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            }));
            halo.renderOrder = 5;
            nodeRoot.add(halo);
            const ring = new THREE.Mesh(sharedRingGeo, new THREE.MeshBasicMaterial({
                color: this.palette.neon,
                transparent: true,
                opacity: 0.55,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            }));
            ring.rotation.x = Math.PI * 0.5;
            ring.renderOrder = 6;
            nodeRoot.add(ring);
            const side = item.side ?? (sideToggle ? "top" : "bottom");
            sideToggle = !sideToggle;
            const dirY = side === "top" ? 1 : -1;
            const connector = new THREE.Line(dirY > 0 ? sharedConnectorUpGeo : sharedConnectorDownGeo, new THREE.LineBasicMaterial({
                color: this.palette.stroke,
                transparent: true,
                opacity: this.tuning.connectorOpacity,
            }));
            entryRoot.add(connector);
            const cardPivot = new THREE.Group();
            entryRoot.add(cardPivot);
            const cardGroup = new THREE.Group();
            cardGroup.rotation.x = dirY > 0 ? -this.tuning.cardTiltX : this.tuning.cardTiltX;
            cardPivot.add(cardGroup);
            const { card, width, height } = makeCardMesh(item, this.palette);
            const cardSurfaceY = dirY > 0 ? this.connectorHeight - (height * 0.5) : -this.connectorHeight + (height * 0.5);
            card.name = "ArcSpine_Card";
            card.userData.__timelineType = "entry";
            card.userData.__timelineEntryIndex = i;
            card.userData.__timelineLabel = item.title;
            card.userData.__timelineYear = item.year;
            card.userData.__arcSpineType = "entry";
            card.userData.__arcSpineEntryIndex = i;
            card.userData.__arcSpineLabel = item.title;
            card.userData.__arcSpineYear = item.year;
            const frame = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.045, height * 1.08), new THREE.MeshBasicMaterial({
                color: this.palette.stroke,
                transparent: true,
                opacity: 0.18,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            }));
            frame.name = "ArcSpine_CardGlassFrame";
            cardGroup.add(frame);
            const glow = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.08, height * 1.15), new THREE.MeshBasicMaterial({
                color: this.palette.glow,
                transparent: true,
                opacity: 0.08,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            }));
            glow.name = "ArcSpine_CardGlassGlow";
            cardGroup.add(glow);
            const shadow = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.10, height * 1.16), new THREE.MeshBasicMaterial({
                color: 0x000000,
                transparent: true,
                opacity: 0.22,
                depthWrite: false,
            }));
            shadow.name = "ArcSpine_CardGlassShadow";
            cardGroup.add(shadow);
            cardGroup.add(card);
            this.clickables.push(card);
            const entry = {
                item,
                entry: entryRoot,
                nodeRoot,
                node,
                halo,
                ring,
                connector,
                cardPivot,
                cardGroup,
                cardFrame: frame,
                cardGlow: glow,
                cardShadow: shadow,
                card,
                cardSurfaceY,
                cardSurfaceMagnitude: Math.abs(cardSurfaceY),
                baseY: this.connectorHeight * dirY,
                dirY,
                authoredDirY: dirY,
                connectorUpGeometry: sharedConnectorUpGeo,
                connectorDownGeometry: sharedConnectorDownGeo,
                t: 0,
                visibleT: (this.autoExpandAllYears || (!!this.preferredExpandedYear && item.year === this.preferredExpandedYear)) ? 1 : 0,
                clickPulse: 0,
                year: item.year,
                yearState,
            };
            this.normalizeCardCasingLocalPose(entry);
            this.entries.push(entry);
            yearState?.entries.push(entry);
            this.layoutElements.push({
                type: "entry",
                group: entryRoot,
                year: item.year,
                nudgeX: item.nudgeX ?? 0,
                currentStreamX: 0,
                currentYaw: 0,
                yearState,
            });
        }
        this.spinePositions = new Float32Array(this.spineSegments * 3);
        const spineGeo = new THREE.BufferGeometry();
        spineGeo.setAttribute("position", new THREE.BufferAttribute(this.spinePositions, 3));
        const strokeGeo = new THREE.BufferGeometry();
        strokeGeo.setAttribute("position", new THREE.BufferAttribute(this.spinePositions, 3));
        const glowGeo = new THREE.BufferGeometry();
        glowGeo.setAttribute("position", new THREE.BufferAttribute(this.spinePositions, 3));
        this.spineMesh = new THREE.Line(spineGeo, new THREE.LineBasicMaterial({ color: this.palette.dark, transparent: false }));
        this.spineMesh.name = "ArcSpine_Main";
        this.spineStrokeMesh = new THREE.Line(strokeGeo, new THREE.LineBasicMaterial({
            color: this.palette.stroke,
            transparent: true,
            opacity: 0.56,
        }));
        this.spineStrokeMesh.name = "ArcSpine_Stroke";
        this.spineGlowMesh = new THREE.Line(glowGeo, new THREE.LineBasicMaterial({
            color: this.palette.glow,
            transparent: true,
            opacity: 0.20,
            blending: THREE.AdditiveBlending,
        }));
        this.spineGlowMesh.name = "ArcSpine_Glow";
        this.contentRoot.add(this.spineMesh);
        this.contentRoot.add(this.spineStrokeMesh);
        this.contentRoot.add(this.spineGlowMesh);
        this.ensureRealitySkipPresentation();
        this.ensureActiveOutline();
        const initialActiveIndex = this.entries.findIndex((entry) => entry.yearState?.expanded !== false);
        this.activeIndex = -1;
        this.setActiveEntry(initialActiveIndex >= 0 ? initialActiveIndex : 0);
        // Rebuilds preserve the currently selected About card-side presentation.
        // Initial construction is AUTHORED; Spatial top-only is applied later by
        // the existing rail-presenter ownership seam before the Arc is revealed.
        this.applyCardSidePresentationMode(this.cardSidePresentationMode);
        this.commitCurrentVisualStateImmediately();
        this.rebuildAgentScrollBounds();
        this.registerXRInteractionTargets();
        this.syncXRInteractionTargetState("build-committed", true);
    }
    isXRInteractionPickable() {
        return !!this.enabled
            && !!this.group.visible
            && !!this.contentRoot.visible
            && !this.presentationInputBlocked
            && !this.cardSideTransitionInputBlocked
            && !!this.presentationContentVisible;
    }
    unregisterXRInteractionTargets() {
        for (const obj of this.registeredXRInteractionObjects.splice(0)) {
            try {
                detachXRInteractionTarget(obj);
            }
            catch { }
        }
    }
    registerXRInteractionTargets() {
        this.unregisterXRInteractionTargets();
        for (const [year, state] of this.yearMap.entries()) {
            const object = state.marker.getClickable();
            this.registeredXRInteractionObjects.push(object);
            attachXRInteractionTarget(object, {
                id: `arcspine:year:${year}`,
                kind: "timeline",
                layer: "arcspine3d",
                root: this.group,
                object,
                priority: ARCSPINE_YEAR_PILL_PRIORITY,
                // PASS69.488 — Arc controls are opaque semantic surfaces for XR
                // interaction. The registry's existing occlusion resolver therefore
                // stops the ray at the nearest visible Arc target before priority is
                // considered, preventing stacked pills/cards behind it from firing.
                blocksRaycastBehind: true,
                acceptedModalities: ["controller"],
                acceptedInteractionTypes: ["ray-hover", "trigger-press"],
                hoverTarget: {
                    id: `arcspine:year:${year}`,
                    type: "timeline",
                    source: "xr",
                    payload: { surface: "arcspine3d", timelineKind: "year", year },
                },
                getRaycastObjects: () => [object],
                onHoverChange: (hovered) => {
                    if (hovered)
                        this.emitFakeHover({ type: "year", year, surface: "arcspine3d" });
                },
                onPressChange: (pressed) => {
                    state.marker.setPressed(pressed);
                    this.requestXRFrameWork(`year-${year}-${pressed ? "press" : "release"}`);
                },
                activate: () => { this.activateYearPill(year); },
                userData: {
                    surface: "arcspine3d",
                    timelineKind: "year",
                    year,
                    captureTriggerOnHover: true,
                    interactionAuthority: "PASS69.173-same-controller-year-pill-press-capture",
                },
            });
        }
        for (let i = 0; i < this.entries.length; i++) {
            const entry = this.entries[i];
            const object = entry.card;
            this.registeredXRInteractionObjects.push(object);
            attachXRInteractionTarget(object, {
                id: `arcspine:entry:${i}`,
                kind: "timeline",
                layer: "arcspine3d",
                root: this.group,
                object,
                priority: 220,
                // PASS69.488 — same strict frontmost rule as the year pills.
                blocksRaycastBehind: true,
                acceptedModalities: ["controller"],
                acceptedInteractionTypes: ["ray-hover", "trigger-press"],
                hoverTarget: {
                    id: `arcspine:entry:${i}`,
                    type: "timeline",
                    source: "xr",
                    payload: { surface: "arcspine3d", timelineKind: "entry", entryIndex: i, year: entry.item.year, title: entry.item.title },
                },
                getRaycastObjects: () => [object],
                onHoverChange: (hovered) => {
                    if (hovered)
                        this.emitFakeHover({ type: "entry", entryIndex: i, index: i, year: entry.item.year, surface: "arcspine3d" });
                },
                activate: () => { this.activateEntryCard(i); },
                userData: { surface: "arcspine3d", timelineKind: "entry", entryIndex: i, year: entry.item.year, title: entry.item.title },
            });
        }
    }
    clearBuilt() {
        this.disposeRealitySkipPresentation();
        this.unregisterXRInteractionTargets();
        const children = [...this.contentRoot.children];
        for (const child of children) {
            this.contentRoot.remove(child);
            this.disposeObject3D(child);
        }
        // PASS69.122 — the shared per-build geometry pool is skipped by
        // disposeObject3D's traversal and released exactly once here, so a
        // rebuild never double-disposes or leaks the shared shapes.
        for (const geo of this.sharedBuildGeometries) {
            try {
                geo.dispose();
            }
            catch { }
        }
        this.sharedBuildGeometries.clear();
        this.entries = [];
        this.yearMarkers = [];
        this.yearMap.clear();
        this.layoutElements = [];
        this.clickables = [];
        this.spineMesh = null;
        this.spineStrokeMesh = null;
        this.spineGlowMesh = null;
        this.spinePositions = null;
        this.activeOutline = null;
        this.a11yImitationOutline = null;
        this.activeOutlineEntryIndex = -1;
        this.totalStreamLength = 0;
        this.interactionLayoutSettlePending = false;
        this.cardSideTargetPresentationMode = this.cardSidePresentationMode;
        this.cardSideTransitionActive = false;
        this.cardSideTransitionElapsed = 0;
        this.cardSideTransitionSwitched = false;
        this.cardSideTransitionVisibility = 1;
        this.cardSideTransitionInputBlocked = false;
        this.presentationMode = "basic";
        this.presentationContentVisible = true;
        this.presentationInputBlocked = false;
        this.lineRevealProgress = 1;
        this.lineRevealActive = false;
        this.lineRevealElapsed = 0;
        this.lineUndrawActive = false;
        this.lineUndrawElapsed = 0;
        this.advancedExitReadyToHide = false;
        this.advancedEntryResolvedForVisibleCycle = false;
        this._agentScrollOffsetX = 0;
        this._agentScrollOffsetXCurrent = 0;
        this.contentRoot.position.set(0, 0, 0);
    }
    disposeObject3D(root) {
        root.traverse((o) => {
            if (o.geometry && !this.sharedBuildGeometries.has(o.geometry))
                o.geometry.dispose?.();
            if (o.material) {
                const mats = Array.isArray(o.material) ? o.material : [o.material];
                for (const mat of mats) {
                    if (mat?.map)
                        mat.map.dispose?.();
                    mat?.dispose?.();
                }
            }
        });
    }
    resolveXRRenderOrder(child, baseRenderOrder) {
        const name = String(child.name ?? "");
        if (name.includes("RealityBend") || name.includes("WriteHeadOrb"))
            return baseRenderOrder + 165;
        if (name.includes("A11yImitation"))
            return baseRenderOrder + 150;
        if (name.includes("ActiveOutline"))
            return baseRenderOrder + 140;
        if (name === "ArcSpine_Card")
            return baseRenderOrder + 80;
        if (name === "ArcSpine_CardGlassFrame")
            return baseRenderOrder + 78;
        if (name === "ArcSpine_CardGlassGlow")
            return baseRenderOrder + 76;
        if (name === "ArcSpine_CardGlassShadow")
            return baseRenderOrder + 74;
        if (name.startsWith("ArcYearMarker_"))
            return baseRenderOrder + 90;
        if (name.includes("Glow") || name.includes("halo") || name.includes("Halo"))
            return baseRenderOrder + 20;
        if (name.includes("Stroke") || name.includes("Ring"))
            return baseRenderOrder + 35;
        if (name.includes("Main"))
            return baseRenderOrder + 10;
        return baseRenderOrder + 50;
    }
    updateLayout(dt, instant = false) {
        let streamX = 0;
        const layoutLerp = instant
            ? 1
            : THREE.MathUtils.clamp(this.tuning.layoutSmoothness * (dt * 60.0), 0, 1);
        let maxLayoutDelta = 0;
        for (let i = 0; i < this.layoutElements.length; i++) {
            const el = this.layoutElements[i];
            const width = this.getElementWidth(el);
            streamX += el.nudgeX;
            const nextStreamX = instant ? streamX : THREE.MathUtils.lerp(el.currentStreamX, streamX, layoutLerp);
            maxLayoutDelta = Math.max(maxLayoutDelta, Math.abs(nextStreamX - el.currentStreamX));
            el.currentStreamX = nextStreamX;
            streamX += width;
        }
        this.totalStreamLength = streamX;
        const centerX = this.totalStreamLength * 0.5;
        for (let i = 0; i < this.layoutElements.length; i++) {
            const el = this.layoutElements[i];
            const centeredX = el.currentStreamX - centerX;
            this.resolveCurvePosition(centeredX, this.curvatureCurrent, el.type === "marker" ? this.tuning.yearMarkerLift : 0, this.tmpCurveVec);
            maxLayoutDelta = Math.max(maxLayoutDelta, el.group.position.distanceTo(this.tmpCurveVec));
            el.group.position.copy(this.tmpCurveVec);
            const localAngle = centeredX / Math.max(0.0001, this.tuning.curveRadius);
            const yaw = -localAngle * this.curvatureCurrent * this.tuning.cardToeIn;
            const nextYaw = instant ? yaw : THREE.MathUtils.lerp(el.currentYaw, yaw, 0.22);
            maxLayoutDelta = Math.max(maxLayoutDelta, Math.abs(nextYaw - el.currentYaw));
            el.currentYaw = nextYaw;
            el.group.rotation.set(0, el.currentYaw, 0);
        }
        if (!instant && this.interactionLayoutSettlePending && maxLayoutDelta <= 0.0005) {
            this.interactionLayoutSettlePending = false;
            notifyXRInteractionTargetStateChanged(this.group, "arcspine-layout-settled");
        }
    }
    updateSpineGeometry() {
        if (!this.spinePositions || !this.spineMesh)
            return;
        const segs = this.spineSegments;
        const centerX = this.totalStreamLength * 0.5;
        for (let s = 0; s < segs; s++) {
            const t = segs <= 1 ? 0 : s / (segs - 1);
            const linearX = (this.totalStreamLength * t) - centerX;
            this.resolveCurvePosition(linearX, this.curvatureCurrent, 0, this.tmpCurveVec);
            if (this.realityBendLocalField?.hasActiveWork?.()) {
                this.realityBendLocalField.sampleDisplacement(
                    this.tmpCurveVec,
                    this.tmpRealityBendDisplacement,
                    { maxDisplacement: 0.032 },
                );
                this.tmpCurveVec.add(this.tmpRealityBendDisplacement);
            }
            const i3 = s * 3;
            this.spinePositions[i3 + 0] = this.tmpCurveVec.x;
            this.spinePositions[i3 + 1] = this.tmpCurveVec.y;
            this.spinePositions[i3 + 2] = this.tmpCurveVec.z;
        }
        this.markSpineGeometryDirty(this.spineMesh);
        if (this.spineStrokeMesh)
            this.markSpineGeometryDirty(this.spineStrokeMesh);
        if (this.spineGlowMesh)
            this.markSpineGeometryDirty(this.spineGlowMesh);
    }
    markSpineGeometryDirty(line) {
        const geo = line.geometry;
        const posAttr = geo.getAttribute("position");
        posAttr.needsUpdate = true;
        geo.computeBoundingSphere();
    }
    updateEntries(dt) {
        const activeLerp = THREE.MathUtils.clamp(dt * this.tuning.activeLerpSpeed, 0, 1);
        const visLerp = THREE.MathUtils.clamp(dt * 6.0, 0, 1);
        for (let i = 0; i < this.entries.length; i++) {
            const entry = this.entries[i];
            const isActive = i === this.activeIndex;
            const isExpanded = entry.yearState ? entry.yearState.expanded : true;
            const targetVisible = isExpanded ? 1.0 : 0.0;
            entry.visibleT = THREE.MathUtils.lerp(entry.visibleT, targetVisible, visLerp);
            entry.t = THREE.MathUtils.lerp(entry.t, isActive ? 1.0 : 0.0, activeLerp);
            entry.clickPulse = THREE.MathUtils.damp(entry.clickPulse, 0, 15, dt);
            this.applyEntryVisualState(entry, i, dt, targetVisible);
        }
        this.syncXRInteractionTargetState("entry-visibility-threshold");
    }
    applyEntryVisualState(entry, index, dt, targetVisible) {
        const sideVisibility = THREE.MathUtils.clamp(this.cardSideTransitionVisibility, 0, 1);
        const presentationVisibleT = entry.visibleT * sideVisibility;
        if (presentationVisibleT > 0.001 || (targetVisible > 0.001 && sideVisibility > 0.001)) {
            entry.connector.visible = true;
            entry.connector.scale.y = Math.max(0.001, presentationVisibleT);
            entry.cardPivot.position.y = entry.baseY * presentationVisibleT;
            entry.cardPivot.position.z = entry.t * this.tuning.cardZPop;
            const scaleBase = this.tuning.cardScaleBase + entry.t * this.tuning.cardScaleAdd;
            const clickScaleLoss = entry.clickPulse * 0.05;
            const appearScale = THREE.MathUtils.smoothstep(presentationVisibleT, 0.0, 0.7);
            const finalScale = Math.max(0.001, (scaleBase - clickScaleLoss) * appearScale);
            entry.cardGroup.scale.setScalar(finalScale);
            entry.cardGroup.visible = true;
            const nodeMat = entry.node.material;
            nodeMat.color.copy(this.palette.stroke).lerp(this.palette.neon, THREE.MathUtils.clamp(entry.t + entry.clickPulse * 0.5, 0, 1));
            const haloMat = entry.halo.material;
            haloMat.opacity = 0.10 + (entry.t * 0.14) + (entry.clickPulse * 0.18);
            entry.halo.scale.setScalar(1.0 + (entry.t * 0.18) + (entry.clickPulse * 0.18));
            const ringMat = entry.ring.material;
            ringMat.opacity = 0.34 + (entry.t * 0.18) + (entry.clickPulse * 0.22);
            entry.ring.rotation.z += dt * (0.55 + index * 0.01);
            const ringScale = 1.0 + (entry.t * 0.10) + (entry.clickPulse * 0.12);
            entry.ring.scale.setScalar(ringScale);
            const glowMat = entry.cardGlow.material;
            glowMat.opacity = 0.06 + (entry.t * 0.08) + (entry.clickPulse * 0.14);
            const frameMat = entry.cardFrame.material;
            frameMat.opacity = 0.14 + (entry.t * 0.08) + (entry.clickPulse * 0.12);
            const shadowMat = entry.cardShadow.material;
            shadowMat.opacity = 0.16 + (1.0 - entry.t) * 0.04;
        }
        else {
            entry.connector.visible = false;
            entry.cardGroup.visible = false;
        }
    }
    commitCurrentVisualStateImmediately() {
        this.curvatureCurrent = this.curvatureTarget;
        for (const state of this.yearMap.values())
            state.marker.setActive(state.expanded, true);
        for (let i = 0; i < this.entries.length; i++) {
            const entry = this.entries[i];
            const targetVisible = entry.yearState?.expanded === false ? 0 : 1;
            entry.visibleT = targetVisible;
            entry.t = i === this.activeIndex ? 1 : 0;
            entry.clickPulse = 0;
            this.normalizeCardCasingLocalPose(entry);
            this.applyEntryVisualState(entry, i, 0, targetVisible);
        }
        this.updateLayout(0, true);
        this.updateSpineGeometry();
        this.interactionLayoutSettlePending = false;
    }
    normalizeCardCasingLocalPose(entry) {
        // PASS69.412 — static casing authority only. Card content, glass frame and
        // glass glow share one local center; the authored shadow is the sole offset layer.
        const surfaceY = entry.cardSurfaceY;
        entry.cardPivot.position.x = 0;
        entry.cardPivot.quaternion.identity();
        entry.cardGroup.position.set(0, 0, 0);
        entry.cardFrame.position.set(0, surfaceY, -0.0015);
        entry.cardGlow.position.set(0, surfaceY, -0.0035);
        entry.cardShadow.position.set(0.018, surfaceY - (0.018 * entry.dirY), -0.006);
        entry.card.position.set(0, surfaceY, 0);
        entry.cardFrame.quaternion.identity();
        entry.cardGlow.quaternion.identity();
        entry.cardShadow.quaternion.identity();
        entry.card.quaternion.identity();
        entry.cardFrame.userData.jamosXRArcSpineCardCasingLayer = "glass-frame";
        entry.cardGlow.userData.jamosXRArcSpineCardCasingLayer = "glass-glow";
        entry.cardShadow.userData.jamosXRArcSpineCardCasingLayer = "glass-shadow";
        entry.card.userData.jamosXRArcSpineCardCasingLayer = "content-surface";
        entry.cardGroup.userData.jamosXRArcSpineCardCasingAuthority = "single-card-group-shared-local-y-tight-depth-stack";
    }
    syncXRInteractionTargetState(reason, forceNotify = false) {
        const pickable = this.isXRInteractionPickable();
        let changed = false;
        for (const state of this.yearMap.values()) {
            const object = state.marker.getClickable();
            const next = pickable;
            if (object.userData.jamosXRInputActive !== next) {
                object.userData.jamosXRInputActive = next;
                changed = true;
            }
        }
        for (const entry of this.entries) {
            const next = pickable
                && entry.yearState?.expanded !== false
                && entry.visibleT > 0.08
                && entry.cardGroup.visible;
            if (entry.card.userData.jamosXRInputActive !== next) {
                entry.card.userData.jamosXRInputActive = next;
                changed = true;
            }
        }
        if (changed || forceNotify)
            notifyXRInteractionTargetStateChanged(this.group, `arcspine:${reason}`);
    }
    updateActiveOutlinePulse() {
        if (!this.activeOutline?.visible)
            return;
        const tt = performance.now() * 0.001;
        const pulse = 0.6 + 0.4 * Math.sin(tt * 3.0);
        for (const child of this.activeOutline.children) {
            const line = child;
            const mat = line.material;
            const base = child.name.includes("Outer") ? 0.35 : 0.78;
            mat.opacity = base * pulse;
            mat.needsUpdate = true;
        }
    }
    // #endregion
    // #region Geometry / Outline / Event Helpers
    getElementWidth(el) {
        if (el.type === "marker")
            return this.yearGap;
        return el.yearState?.expanded === false ? 0.08 : this.spacing;
    }
    // Horizontal spine: stream progresses on X, bends in depth on Z, and keeps Y
    // at 0 so the spine never becomes a vertical arch.
    resolveCurvePosition(linearX, curve, zBias, out) {
        const radius = Math.max(0.0001, this.tuning.curveRadius);
        const angle = linearX / radius;
        const flatX = linearX;
        const flatZ = 0;
        const arcX = radius * Math.sin(angle);
        const arcZ = -radius * (1.0 - Math.cos(angle));
        out.set(THREE.MathUtils.lerp(flatX, arcX, curve), 0, THREE.MathUtils.lerp(flatZ, arcZ, curve) + zBias);
        return out;
    }
    dispatchSelect(detail) {
        try {
            window.dispatchEvent(new CustomEvent("jamos:arcspine-node-select", { detail }));
        }
        catch { }
        if (this.emitLegacyTimelineSelect) {
            try {
                window.dispatchEvent(new CustomEvent("jamos:timeline-node-select", { detail }));
            }
            catch { }
        }
    }
    requestXRFrameWork(reason) {
        try {
            window.dispatchEvent(new CustomEvent("jamos:arcspine-frame-work", {
                detail: { reason, surface: "arcspine3d" },
            }));
        }
        catch { }
    }
    emitFakeHover(detail) {
        try {
            window.dispatchEvent(new CustomEvent("jamos:fake-arcspine-hover", { detail }));
        }
        catch { }
        if (this.emitLegacyTimelineFakeHover) {
            try {
                window.dispatchEvent(new CustomEvent("jamos:fake-timeline-hover", { detail }));
            }
            catch { }
        }
    }
    ensureActiveOutline() {
        if (this.activeOutline)
            return;
        const g = new THREE.Group();
        g.name = "ArcSpine_ActiveOutline";
        const pts = [
            new THREE.Vector3(-0.5, -0.5, 0),
            new THREE.Vector3(0.5, -0.5, 0),
            new THREE.Vector3(0.5, 0.5, 0),
            new THREE.Vector3(-0.5, 0.5, 0),
            new THREE.Vector3(-0.5, -0.5, 0),
        ];
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const inner = new THREE.Line(geo, new THREE.LineBasicMaterial({
            color: this.palette.neon,
            transparent: true,
            opacity: 0.82,
            blending: THREE.AdditiveBlending,
        }));
        inner.name = "ArcSpine_ActiveOutlineInner";
        g.add(inner);
        const outer = new THREE.Line(geo, new THREE.LineBasicMaterial({
            color: this.palette.glow,
            transparent: true,
            opacity: 0.35,
            blending: THREE.AdditiveBlending,
        }));
        outer.name = "ArcSpine_ActiveOutlineOuter";
        outer.scale.set(1.05, 1.10, 1);
        g.add(outer);
        g.visible = false;
        this.activeOutline = g;
    }
    attachActiveOutlineToEntry(index) {
        this.ensureActiveOutline();
        if (!this.activeOutline)
            return;
        if (this.activeOutlineEntryIndex === index && this.activeOutline.visible)
            return;
        const entry = this.entries[index];
        if (!entry?.cardGroup || !entry?.card) {
            this.activeOutline.visible = false;
            this.activeOutlineEntryIndex = -1;
            return;
        }
        if (this.activeOutline.parent !== entry.cardGroup) {
            this.activeOutline.parent?.remove(this.activeOutline);
            entry.cardGroup.add(this.activeOutline);
        }
        let width = 1.65;
        let height = 0.90;
        const params = entry.card.geometry?.parameters;
        if (params && Number.isFinite(params.width))
            width = params.width;
        if (params && Number.isFinite(params.height))
            height = params.height;
        this.activeOutline.position.set(0, 0, 0.014);
        this.activeOutline.scale.set(width * 1.045, height * 1.11, 1);
        this.activeOutline.visible = true;
        this.activeOutlineEntryIndex = index;
    }
    ensureA11yImitationOutline() {
        if (this.a11yImitationOutline)
            return;
        const g = new THREE.Group();
        g.name = "ArcSpine_A11yImitationOutline";
        const pts = [
            new THREE.Vector3(-0.5, -0.5, 0),
            new THREE.Vector3(0.5, -0.5, 0),
            new THREE.Vector3(0.5, 0.5, 0),
            new THREE.Vector3(-0.5, 0.5, 0),
            new THREE.Vector3(-0.5, -0.5, 0),
        ];
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const inner = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffae00, transparent: true, opacity: 1.0 }));
        inner.name = "A11yImitationInner";
        inner.renderOrder = 9993;
        g.add(inner);
        const outer = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffae00, transparent: true, opacity: 0.45 }));
        outer.name = "A11yImitationOuter";
        outer.renderOrder = 9992;
        g.add(outer);
        g.visible = false;
        this.a11yImitationOutline = g;
    }
    hideA11yImitationOutline() {
        if (!this.a11yImitationOutline)
            return;
        this.a11yImitationOutline.visible = false;
    }
    isA11yEnabledForImitation() {
        try {
            if (!!window.__A11Y_ENABLED__)
                return true;
            const body = document.body;
            const root = document.documentElement;
            return !!(body?.classList?.contains("a11y-on") ||
                body?.classList?.contains("a11y-enabled") ||
                root?.classList?.contains("a11y-on") ||
                root?.classList?.contains("a11y-enabled"));
        }
        catch {
            return !!window.__A11Y_ENABLED__;
        }
    }
    resolveOutlineTargetFromEvent(detail, strictArcSurface) {
        const d = detail ?? {};
        if (d.clear)
            return null;
        const surface = String(d.surface ?? "").trim().toLowerCase();
        if (strictArcSurface) {
            if (surface && !surface.includes("arcspine"))
                return null;
        }
        else {
            if (surface && !surface.includes("arcspine"))
                return null;
        }
        const year = typeof d.year === "string" ? String(d.year).trim() : "";
        if (year)
            return { type: "year", year };
        const idxRaw = d.entryIndex ?? d.index;
        const idx = Number.isFinite(idxRaw) ? Math.floor(idxRaw) : -1;
        if (idx >= 0)
            return { type: "entry", index: idx };
        return null;
    }
    attachA11yImitationOutline(target) {
        if (!this.isA11yEnabledForImitation()) {
            this.hideA11yImitationOutline();
            return;
        }
        this.ensureA11yImitationOutline();
        const outline = this.a11yImitationOutline;
        if (!outline)
            return;
        if (target.type === "entry") {
            const entry = this.entries[target.index];
            if (!entry?.cardGroup || !entry?.card) {
                this.hideA11yImitationOutline();
                return;
            }
            if (outline.parent !== entry.cardGroup) {
                outline.parent?.remove(outline);
                entry.cardGroup.add(outline);
            }
            let width = 1.65;
            let height = 0.90;
            const params = entry.card.geometry?.parameters;
            if (params && Number.isFinite(params.width))
                width = params.width;
            if (params && Number.isFinite(params.height))
                height = params.height;
            outline.position.set(0, 0, 0.028);
            outline.scale.set(width * 1.065, height * 1.13, 1);
            const outer = outline.getObjectByName("A11yImitationOuter");
            if (outer)
                outer.scale.set(1.04, 1.06, 1);
            outline.visible = true;
            return;
        }
        const state = this.yearMap.get(target.year);
        if (!state?.marker?.group) {
            this.hideA11yImitationOutline();
            return;
        }
        if (outline.parent !== state.marker.group) {
            outline.parent?.remove(outline);
            state.marker.group.add(outline);
        }
        outline.position.set(0, 0, 0.028);
        outline.scale.set(0.58 * 1.18, 0.23 * 1.38, 1);
        const outer = outline.getObjectByName("A11yImitationOuter");
        if (outer)
            outer.scale.set(1.10, 1.22, 1);
        outline.visible = true;
    }
    getYearByAgentIndex(index) {
        if (!Number.isFinite(index))
            return null;
        const ordered = this._agentYearOrder.filter((y) => this.yearMap.has(y));
        const list = ordered.length > 0 ? ordered : Array.from(this.yearMap.keys());
        const i = Math.max(0, Math.min(list.length - 1, Math.floor(index)));
        return list[i] ?? null;
    }
    // #endregion
    // #region Page-space projection helpers
    a11yGetCanvasRect() {
        const c = document.querySelector("canvas");
        return c?.getBoundingClientRect?.() || new DOMRect(0, 0, window.innerWidth, window.innerHeight);
    }
    a11yProjectToPage(camera, world, canvasRect) {
        this._a11yTmpNdc.copy(world).project(camera);
        return {
            x: canvasRect.left + (this._a11yTmpNdc.x * 0.5 + 0.5) * canvasRect.width,
            y: canvasRect.top + (-this._a11yTmpNdc.y * 0.5 + 0.5) * canvasRect.height,
        };
    }
    a11yMeshToPageRect(mesh, camera, canvasRect, padPx = 6) {
        const m = mesh;
        const g = m.geometry;
        if (!g)
            return null;
        if (!g.boundingBox) {
            try {
                g.computeBoundingBox?.();
            }
            catch { }
        }
        const bb = g.boundingBox;
        if (!bb)
            return null;
        const min = bb.min;
        const max = bb.max;
        const v = this._a11yTmpV;
        v[0].set(min.x, min.y, min.z);
        v[1].set(max.x, min.y, min.z);
        v[2].set(max.x, max.y, min.z);
        v[3].set(min.x, max.y, min.z);
        v[4].set(min.x, min.y, max.z);
        v[5].set(max.x, min.y, max.z);
        v[6].set(max.x, max.y, max.z);
        v[7].set(min.x, max.y, max.z);
        for (let i = 0; i < 8; i++)
            v[i].applyMatrix4(mesh.matrixWorld);
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (let i = 0; i < 8; i++) {
            const s = this.a11yProjectToPage(camera, v[i], canvasRect);
            minX = Math.min(minX, s.x);
            minY = Math.min(minY, s.y);
            maxX = Math.max(maxX, s.x);
            maxY = Math.max(maxY, s.y);
        }
        if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY))
            return null;
        return {
            x: minX - padPx,
            y: minY - padPx,
            w: Math.max(1, (maxX - minX) + padPx * 2),
            h: Math.max(1, (maxY - minY) + padPx * 2),
        };
    }
    a11yDispatch(action, detail) {
        try {
            window.dispatchEvent(new CustomEvent("a11y:manual-hover", { detail: { action, ...detail } }));
        }
        catch { }
    }
    _a11yLeave() {
        if (!this._a11yLastId)
            return;
        this.a11yDispatch("leave", { id: this._a11yLastId, context: this.a11yContext, slot: this.a11ySlot });
        this._a11yLastId = null;
    }
}
const ARCSPINE_TEXTURE_PROPS = [
    "map",
    "emissiveMap",
    "alphaMap",
    "roughnessMap",
    "metalnessMap",
    "normalMap",
    "bumpMap",
    "displacementMap",
    "aoMap",
    "lightMap",
    "envMap",
    "gradientMap",
];
function nowForArcSpineDiagnostics() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}
function isArcSpineTexture(value) {
    return value instanceof THREE.Texture || !!(value && typeof value === "object" && value.isTexture);
}
function isArcSpineCanvasTexture(value) {
    return value instanceof THREE.CanvasTexture || !!(value && typeof value === "object" && value.isCanvasTexture);
}
function collectArcSpineMaterialTextures(mat) {
    const found = new Set();
    const anyMat = mat;
    for (const prop of ARCSPINE_TEXTURE_PROPS) {
        const tex = anyMat[prop];
        if (isArcSpineTexture(tex))
            found.add(tex);
    }
    if (anyMat.uniforms && typeof anyMat.uniforms === "object") {
        for (const uniform of Object.values(anyMat.uniforms)) {
            if (isArcSpineTexture(uniform?.value))
                found.add(uniform.value);
        }
    }
    return Array.from(found);
}
function arcSpineTextureHasRenderableSource(tex) {
    const image = tex?.image;
    if (!image)
        return false;
    try {
        if (typeof HTMLCanvasElement !== "undefined" && image instanceof HTMLCanvasElement) {
            return image.width > 0 && image.height > 0;
        }
    }
    catch { }
    try {
        if (typeof HTMLVideoElement !== "undefined" && image instanceof HTMLVideoElement) {
            return image.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && image.videoWidth > 0 && image.videoHeight > 0;
        }
    }
    catch { }
    try {
        if (typeof HTMLImageElement !== "undefined" && image instanceof HTMLImageElement) {
            return image.complete && image.naturalWidth > 0 && image.naturalHeight > 0;
        }
    }
    catch { }
    const width = Number(image?.width ?? 0);
    const height = Number(image?.height ?? 0);
    if (width > 0 && height > 0)
        return true;
    const data = image?.data;
    return !!data && Number(image?.width ?? 0) > 0 && Number(image?.height ?? 0) > 0;
}
function hardenArcSpineTextureForXR(tex, force = false) {
    // PASS69.122 — idempotent hardening. Re-flagging needsUpdate on every About
    // entry re-uploaded every ArcSpine canvas texture on the first destination
    // frame, which was a direct freeze-frame contributor. Once a texture has
    // been hardened with renderable source data, later refreshes are no-ops
    // unless explicitly forced (session interruption / reference-space reset).
    const userData = (tex.userData ??= {});
    if (!force && userData.jamosXRHardenedOnce === true)
        return false;
    try {
        tex.colorSpace = THREE.SRGBColorSpace;
    }
    catch { }
    try {
        tex.minFilter = THREE.LinearFilter;
    }
    catch { }
    try {
        tex.magFilter = THREE.LinearFilter;
    }
    catch { }
    try {
        tex.generateMipmaps = false;
    }
    catch { }
    // Pass 69.1: avoid THREE.WebGLRenderer warnings/noise from setting
    // needsUpdate on textures that have not decoded/received source data yet.
    // This was surfacing during ArcSpine XR route refresh in the headset error
    // panel and can produce black/missing surfaces on Quest.
    if (arcSpineTextureHasRenderableSource(tex)) {
        tex.needsUpdate = true;
        userData.jamosXRHardenedOnce = true;
        delete userData.jamosDeferredNeedsUpdate;
        return true;
    }
    userData.jamosDeferredNeedsUpdate = true;
    return false;
}
// #region Year Marker
class YearMarker3D {
    group;
    bg;
    glow;
    badge;
    hitArea;
    targetScale = 1.0;
    active = true;
    pressed = false;
    constructor(year, palette) {
        this.group = new THREE.Group();
        this.group.name = `ArcYearMarker_${year}`;
        const tex = makeYearBadgeTexture(year, palette);
        tex.colorSpace = THREE.SRGBColorSpace;
        const w = 0.58;
        const h = 0.23;
        this.glow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.16, h * 1.42), new THREE.MeshBasicMaterial({
            color: palette.glow,
            transparent: true,
            opacity: 0.12,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        }));
        this.glow.position.z = -0.014;
        this.group.add(this.glow);
        this.bg = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, h * 0.84), new THREE.MeshBasicMaterial({ color: palette.rail }));
        this.bg.position.z = -0.004;
        this.group.add(this.bg);
        this.badge = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, color: 0xffffff }));
        this.badge.name = `ArcYearMarker_${year}`;
        this.badge.position.z = 0.012;
        this.group.add(this.badge);
        this.hitArea = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.24, h * 1.72), new THREE.MeshBasicMaterial({
            transparent: true,
            opacity: 0,
            colorWrite: false,
            depthWrite: false,
            side: THREE.DoubleSide,
        }));
        this.hitArea.name = `ArcYearMarker_${year}`;
        this.hitArea.position.z = 0.035;
        this.group.add(this.hitArea);
    }
    getClickable() {
        return this.hitArea;
    }
    setActive(isActive, instant = false) {
        this.active = isActive;
        this.refreshTargetScale();
        this.badge.material.opacity = isActive ? 1.0 : 0.58;
        this.glow.material.opacity = isActive ? 0.12 : 0.04;
        if (instant)
            this.group.scale.setScalar(this.targetScale);
    }
    setPressed(pressed) {
        this.pressed = !!pressed;
        this.refreshTargetScale();
        const glow = this.glow.material;
        glow.opacity = this.pressed ? 0.22 : (this.active ? 0.12 : 0.04);
    }
    isSettled() {
        return Math.abs(this.group.scale.x - this.targetScale) <= ARCSPINE_SETTLE_EPSILON;
    }
    refreshTargetScale() {
        const base = this.active ? 1.0 : 0.86;
        this.targetScale = base * (this.pressed ? 0.94 : 1.0);
    }
    update(dt) {
        const s = THREE.MathUtils.lerp(this.group.scale.x, this.targetScale, dt * 5.0);
        this.group.scale.setScalar(s);
    }
}
// #endregion
// #region Texture / Canvas Helpers
function makeCardMesh(item, palette) {
    const tex = makeCardTexture(item, palette);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        color: 0xffffff,
        side: THREE.DoubleSide,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
    });
    const img = tex.image;
    const texW = img?.width ?? 512;
    const texH = img?.height ?? 220;
    const baseW = 1.65;
    const aspect = texH / Math.max(1, texW);
    const baseH = baseW * aspect;
    const geo = new THREE.PlaneGeometry(baseW, baseH);
    const card = new THREE.Mesh(geo, mat);
    return { card, width: baseW, height: baseH };
}
function makeCardTexture(item, palette) {
    const w = 512;
    const pad = 24;
    const titleLineH = 32;
    const metaLineH = 28;
    const bulletLineH = 24;
    const dummy = document.createElement("canvas");
    const dummyCtx = dummy.getContext("2d");
    let contentH = pad + 10;
    dummyCtx.font = "800 26px ui-sans-serif, system-ui, sans-serif";
    const titleLines = measureTextLines(dummyCtx, item.title, w - (pad * 2));
    contentH += titleLines * titleLineH + 6;
    contentH += metaLineH;
    dummyCtx.font = "400 16px ui-sans-serif, system-ui, sans-serif";
    for (const bullet of (item.bullets || []).slice(0, 4)) {
        const lines = measureTextLines(dummyCtx, bullet, w - (pad * 2) - 15);
        contentH += lines * bulletLineH;
    }
    contentH += 30;
    const h = Math.max(230, contentH);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, w);
    canvas.height = Math.max(1, h);
    const g = canvas.getContext("2d");
    const railHex = `#${palette.rail.getHexString()}`;
    const darkHex = `#${palette.dark.getHexString()}`;
    const strokeHex = `#${palette.stroke.getHexString()}`;
    const glowHex = `#${palette.glow.getHexString()}`;
    const textHex = `#${palette.text.getHexString()}`;
    const metaHex = `#${palette.meta.getHexString()}`;
    const accentHex = `#${palette.accent.getHexString()}`;
    const bgGrad = g.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, mixHex(railHex, accentHex, 0.12));
    bgGrad.addColorStop(0.58, railHex);
    bgGrad.addColorStop(1, mixHex(railHex, darkHex, 0.34));
    roundRect(g, 2, 2, w - 4, h - 4, 14);
    g.fillStyle = bgGrad;
    g.fill();
    const gloss = g.createLinearGradient(0, 0, w, h * 0.35);
    gloss.addColorStop(0, "rgba(255,255,255,0.13)");
    gloss.addColorStop(0.45, "rgba(255,255,255,0.035)");
    gloss.addColorStop(1, "rgba(255,255,255,0.00)");
    roundRect(g, 8, 8, w - 16, Math.max(54, h * 0.34), 12);
    g.fillStyle = gloss;
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = strokeHex;
    roundRect(g, 2, 2, w - 4, h - 4, 14);
    g.stroke();
    g.save();
    g.globalAlpha = 0.10;
    g.strokeStyle = glowHex;
    g.lineWidth = 1;
    for (let x = w - 124; x < w - 12; x += 12) {
        g.beginPath();
        g.moveTo(x, 22);
        g.lineTo(x - 24, h - 22);
        g.stroke();
    }
    g.restore();
    g.fillStyle = "rgba(122, 215, 255, 0.20)";
    roundRect(g, pad, 18, 88, 18, 9);
    g.fill();
    g.fillStyle = accentHex;
    g.font = "700 11px ui-sans-serif, system-ui, sans-serif";
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText("SPATIAL NODE", pad + 10, 27);
    let y = pad + 18;
    g.textAlign = "left";
    g.textBaseline = "top";
    g.fillStyle = textHex;
    g.font = "800 26px ui-sans-serif, system-ui, sans-serif";
    wrapText(g, item.title, pad, y, w - (pad * 2) - 18, titleLineH, 3);
    y += titleLines * titleLineH + 6;
    g.fillStyle = metaHex;
    g.font = "700 18px ui-sans-serif, system-ui, sans-serif";
    g.fillText(String(item.meta ?? "").toUpperCase(), pad, y);
    y += metaLineH;
    g.fillStyle = "rgba(237, 247, 255, 0.88)";
    g.font = "400 16px ui-sans-serif, system-ui, sans-serif";
    for (const bullet of (item.bullets || []).slice(0, 4)) {
        g.fillStyle = accentHex;
        g.fillText("•", pad, y);
        g.fillStyle = "rgba(237, 247, 255, 0.88)";
        const linesDrawn = wrapText(g, bullet, pad + 15, y, w - (pad * 2) - 15, bulletLineH, 3);
        y += linesDrawn * bulletLineH;
    }
    g.fillStyle = "rgba(141, 216, 255, 0.14)";
    g.fillRect(pad, h - 18, w - (pad * 2), 2);
    g.fillStyle = "rgba(216, 245, 255, 0.92)";
    g.fillRect(pad, h - 18, Math.min(w - (pad * 2), 90), 2);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
}
function makeYearBadgeTexture(year, palette) {
    const w = 128;
    const h = 64;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext("2d");
    const darkHex = `#${palette.dark.getHexString()}`;
    const railHex = `#${palette.rail.getHexString()}`;
    const accentHex = `#${palette.accent.getHexString()}`;
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, mixHex(railHex, accentHex, 0.14));
    grad.addColorStop(1, darkHex);
    roundRect(g, 4, 4, w - 8, h - 8, 24);
    g.fillStyle = grad;
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = "rgba(255,255,255,0.95)";
    g.stroke();
    g.fillStyle = "rgba(255,255,255,0.12)";
    roundRect(g, 10, 10, w - 20, 18, 10);
    g.fill();
    g.fillStyle = "#ffffff";
    g.font = "800 32px ui-sans-serif, system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(year, w * 0.5, h * 0.5 + 2);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
}
function roundRect(ctx, x, y, w, h, r) {
    let radius = r;
    if (w < 2 * radius)
        radius = w / 2;
    if (h < 2 * radius)
        radius = h / 2;
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + radius, y, radius);
    ctx.closePath();
}
function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
    const words = String(text ?? "").split(" ");
    let line = "";
    let lines = 1;
    for (let i = 0; i < words.length; i++) {
        const test = line + words[i] + " ";
        if (ctx.measureText(test).width > maxW && i > 0) {
            ctx.fillText(line.trim(), x, y);
            line = words[i] + " ";
            y += lineH;
            lines++;
            if (lines > maxLines)
                return maxLines;
        }
        else {
            line = test;
        }
    }
    ctx.fillText(line.trim(), x, y);
    return lines;
}
function measureTextLines(ctx, text, maxW) {
    const words = String(text ?? "").split(" ");
    let line = "";
    let lines = 1;
    for (let i = 0; i < words.length; i++) {
        const test = line + words[i] + " ";
        if (ctx.measureText(test).width > maxW && i > 0) {
            line = words[i] + " ";
            lines++;
        }
        else {
            line = test;
        }
    }
    return lines;
}
function mixHex(a, b, t) {
    const ca = new THREE.Color(a);
    const cb = new THREE.Color(b);
    const c = ca.lerp(cb, THREE.MathUtils.clamp(t, 0, 1));
    return `#${c.getHexString()}`;
}
function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
// #endregion
