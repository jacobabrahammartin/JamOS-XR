import { resolveAnimatedLabelEdge } from "./web/system-overview/SystemOverviewConnectors.js?v=overview-12";
import { resolveOverviewSpacing } from "./web/system-overview/SystemOverviewLayout.js?v=overview-11.1";
import { getDOMPresenterEventOwner, getDOMPresenterPauseResumeDetail, isOfficialDOMPresenterPauseResumeEvent, reportBlockedDOMPresenterPauseResumeEvent } from './DOMPresenterEventGuard.js';
// CardStackStorage.ts
// Standalone “Card Stack” visual for JamOS System Overview.
// 12-layer stack + numbered label pills on the left + typed Z values on the right.
import * as THREE from "three";
import { CSS2DRenderer, CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
const PASS66_CARD_STACK_STORAGE_OWNER = 'dom-card-stack-storage';
function pass66CardStackStoragePaused() { try {
    return window.__jamosPass51?.isDOMPresenterPaused?.(PASS66_CARD_STACK_STORAGE_OWNER) === true || window.__jamosBrowserAnimationGate?.isOwnerPaused?.(PASS66_CARD_STACK_STORAGE_OWNER) === true || window.__jamosPass51?.isDOMPresenterPaused?.('dom-storage-visuals') === true;
}
catch { } return false; }
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function easeOutCubic(t) { t = clamp01(t); return 1 - Math.pow(1 - t, 3); }
function easeInOutCubic(t) {
    t = clamp01(t);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
class Typewriter {
    full = "";
    cps = 40;
    t = 0;
    active = false;
    start(fullText, cps) {
        this.full = fullText ?? "";
        this.cps = Math.max(6, cps);
        this.t = 0;
        this.active = true;
    }
    stop() { this.active = false; }
    update(dt) {
        if (!this.active)
            return this.full;
        this.t += dt;
        const n = Math.floor(this.t * this.cps);
        if (n >= this.full.length) {
            this.active = false;
            return this.full;
        }
        return this.full.slice(0, Math.max(0, n));
    }
    isDone() { return !this.active; }
}
export class CardStackStorage {
    cfg;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    labelRenderer = new CSS2DRenderer();
    // When true, this instance does NOT draw its own WebGL canvas; the controller composites it into a shared canvas.
    // CSS2D labels remain active.
    externalWebGL = false;
    root = new THREE.Group();
    stackGroup = new THREE.Group();
    lineGroup = new THREE.Group();
    labelGroup = new THREE.Group();
    clock = new THREE.Clock();
    raf = 0;
    pass66DomPresenterPaused = false;
    pass66DomPresenterPauseBound = (e) => { if (!isOfficialDOMPresenterPauseResumeEvent(e)) {
        reportBlockedDOMPresenterPauseResumeEvent('pause', e);
        return;
    } const d = getDOMPresenterPauseResumeDetail(e); const eventOwner = getDOMPresenterEventOwner(e); if (eventOwner === PASS66_CARD_STACK_STORAGE_OWNER || eventOwner === 'dom-storage-visuals')
        this.setPass66DOMPresenterPaused(true, String(d.reason ?? 'pause-event')); };
    pass66DomPresenterResumeBound = (e) => { if (!isOfficialDOMPresenterPauseResumeEvent(e)) {
        reportBlockedDOMPresenterPauseResumeEvent('resume', e);
        return;
    } const d = getDOMPresenterPauseResumeDetail(e); const eventOwner = getDOMPresenterEventOwner(e); if (eventOwner === PASS66_CARD_STACK_STORAGE_OWNER || eventOwner === 'dom-storage-visuals')
        this.setPass66DOMPresenterPaused(false, String(d.reason ?? 'resume-event')); };
    _fitBox = new THREE.Box3();
    _fitSphere = new THREE.Sphere();
    _fitTarget = new THREE.Vector3(0, 0.25, 0);
    _baseCamDir = new THREE.Vector3();
    // Projection center base (preserved across resize); used for pure screen-space framing shifts.
    _projBase8 = 0;
    _projBase9 = 0;
    // Pivot recentering (Option B mock): rotate around exploded stack center.
    _pivotOffset = new THREE.Vector3();
    _pivotCenter = new THREE.Vector3();
    _labelYMin = 0;
    _labelYMax = 0;
    // Canvas clipping wrapper (prevents rounded frame from cutting off labels).
    webglClipEl = null;
    prevContainerOverflow = "";
    prevContainerPosition = "";
    prevContainerContain = "";
    ro = null;
    resizeRaf = null;
    phase = "idle";
    phaseTime = 0;
    layers = [];
    layerStartY = [];
    layerTargetY = [];
    anchors = [];
    nodes = [];
    lines = [];
    lineDraw = [];
    labelObjs = [];
    labelEls = [];
    labelTW = [];
    railEl = null;
    _anchorNdcZ = [];
    _anchorWorlds = [];
    // SVG connector overlay (unclipped, can bleed past rounded frames).
    connectorSvg = null;
    connectorPaths = [];
    connectorDots = [];
    connectorLen = [];
    labelPxHeights = [];
    labelPxWidths = [];
    labelPxMax = 32;
    metricsFrame = 0;
    _tmp0 = new THREE.Vector3();
    _tmp1 = new THREE.Vector3();
    _tmp2 = new THREE.Vector3();
    _tmp3 = new THREE.Vector3();
    _tmp4 = new THREE.Vector3();
    _tmp5 = new THREE.Vector3();
    _tmpDir = new THREE.Vector3();
    _decalCache = new Map();
    zEls = [];
    zTW = [];
    specs = [
        { number: 1, label: "A11Y Highlight\n(Current target)", color: "#ff8a2a", zText: "2.0000", thickness: 0.07 },
        { number: 2, label: "A11Y Highlight\n(Title)", color: "#ff8a2a", zText: "2.0000", thickness: 0.05 },
        { number: 3, label: "A11Y Highlight\n(Doc/Cyan Box)", color: "#ff8a2a", zText: "2.0020", thickness: 0.08 },
        { number: 4, label: "A11Y Outline\n(Full Card)", color: "#ff42d9", zText: "2.0030", thickness: 0.10 },
        { number: 5, label: "Card Border\nStroke (Glow Frame)", color: "#3db7ff", zText: "2.0020", thickness: 0.10 },
        { number: 6, label: "Card Title\nText mesh", color: "#bfeaff", zText: "2.0030", thickness: 0.04 },
        { number: 7, label: "Cyan Doc\nText", color: "#7ff7ff", zText: "2.0040", thickness: 0.04 },
        { number: 8, label: "Doc Blackbox\nPanel", color: "#c8ff7a", zText: "2.0050", thickness: 0.11 },
        { number: 9, label: "Video Plane", color: "#69d7ff", zText: "2.0050", thickness: 0.05 },
        { number: 10, label: "Card Inner Panel", color: "#45c5ff", zText: "2.0050", thickness: 0.09 },
        { number: 11, label: "Primary Backplate", color: "#2fa8ff", zText: "2.0050", thickness: 0.12 },
        { number: 12, label: "Secondary Backplate", color: "#1b86ff", zText: "2.0050", thickness: 0.14 },
    ];
    constructor(cfg) {
        this.cfg = {
            container: cfg.container,
            mirrored: cfg.mirrored ?? false,
            labelSide: cfg.labelSide ?? "left",
            zSide: cfg.zSide ?? "right",
            labelTextEnabled: cfg.labelTextEnabled ?? true,
            allowOverflow: cfg.allowOverflow ?? true,
            clampLabelColumnToViewport: cfg.clampLabelColumnToViewport ?? false,
            labelPointerEvents: cfg.labelPointerEvents ?? "none",
            overlayZIndex: cfg.overlayZIndex ?? 3,
            pillMaxWidth: cfg.pillMaxWidth ?? "none",
            enterStaggerSec: cfg.enterStaggerSec ?? 0.14,
            riseDurationSec: cfg.riseDurationSec ?? 0.50,
            labelInDurationSec: cfg.labelInDurationSec ?? 0.32,
            typeSpeedCps: cfg.typeSpeedCps ?? 44,
            connectorMode: cfg.connectorMode ?? "webgl",
            connectorStrokeWidthPx: cfg.connectorStrokeWidthPx ?? 2,
            connectorDotRadiusPx: cfg.connectorDotRadiusPx ?? 4,
            connectorPathStyle: cfg.connectorPathStyle ?? "straight",
            connectorElbowMinPx: cfg.connectorElbowMinPx ?? 18,
            connectorElbowMaxPx: cfg.connectorElbowMaxPx ?? 64,
            connectorStartFromPillEdge: cfg.connectorStartFromPillEdge ?? true,
            connectorStartInsetPx: cfg.connectorStartInsetPx ?? 8,
            useInternalClipWrapper: cfg.useInternalClipWrapper ?? true,
            forceContainerOverflowVisible: cfg.forceContainerOverflowVisible ?? true,
            webglClipClassName: cfg.webglClipClassName ?? "cardstack-webgl-clip",
            frameNdcX: cfg.frameNdcX ?? 0.00,
            frameNdcY: cfg.frameNdcY ?? 0.00,
            // Perspective preset: match DomStackStorage framing.
            // Keep the camera direction centered (no side offset), and rotate the stack via yaw/pitch.
            yawRad: cfg.yawRad ?? -0.62,
            pitchRad: cfg.pitchRad ?? 0.11,
            frontCorner: cfg.frontCorner ?? true,
            cornerXPad: cfg.cornerXPad ?? 0.026,
            cornerZPad: cfg.cornerZPad ?? 0.006,
            // Option B: screen-space label rail (matches mockup column on the left).
            labelRailMode: cfg.labelRailMode ?? "screenRail",
            labelRailNdcX: cfg.labelRailNdcX ?? (((cfg.labelSide ?? "left") === "left") ? -0.88 : 0.88),
            // When in screenRail mode, you can anchor the rail to the projected stack frame edge.
            // This ensures moving/scaling the stack also moves the rail.
            labelRailAnchorToFrameEdge: cfg.labelRailAnchorToFrameEdge ?? true,
            labelRailAnchorEdge: cfg.labelRailAnchorEdge ?? (cfg.labelSide ?? "left"),
            // Pixel offset applied after anchoring (positive = right, negative = left).
            labelStackOffsetX: cfg.labelStackOffsetX ?? 0,
            labelRailUniformBlend: cfg.labelRailUniformBlend ?? 0.90,
            labelRailTopMarginPx: cfg.labelRailTopMarginPx ?? 0,
            labelRailBottomMarginPx: cfg.labelRailBottomMarginPx ?? 0,
            labelRailClampToViewport: cfg.labelRailClampToViewport ?? false,
            labelRailPaddingPx: cfg.labelRailPaddingPx ?? 10,
            fitToView: cfg.fitToView ?? true,
            // Camera fit is deliberately stack-focused; UI pads can be enabled if you ever need them.
            fitMode: cfg.fitMode ?? "box",
            fitIncludeUiPads: cfg.fitIncludeUiPads ?? false,
            fitPadding: cfg.fitPadding ?? 1.02,
            fitBiasX: cfg.fitBiasX ?? 0.00,
            fitBiasY: cfg.fitBiasY ?? 0.00,
            stackScale: cfg.stackScale ?? 1.0,
            stackOffsetX: cfg.stackOffsetX ?? 0.0,
            stackOffsetY: cfg.stackOffsetY ?? 0.0,
            // Slightly wider FOV + higher camera gives the same readable top-face as the mock.
            cameraFov: cfg.cameraFov ?? 40,
            cameraPos: cfg.cameraPos ?? new THREE.Vector3(0.00, 1.60, 3.55),
            target: cfg.target ?? new THREE.Vector3(0, 0.62, 0),
            centerPivot: cfg.centerPivot ?? true,
        };
        this.scene.background = null;
        this.scene.add(this.root);
        this.root.add(this.stackGroup, this.lineGroup, this.labelGroup);
        this.applyFacing();
        this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.labelRenderer.domElement.style.position = "absolute";
        this.labelRenderer.domElement.style.top = "0";
        this.labelRenderer.domElement.style.left = "0";
        this.labelRenderer.domElement.style.pointerEvents = this.cfg.labelPointerEvents;
        this.labelRenderer.domElement.style.zIndex = String(this.cfg.overlayZIndex);
        this.labelRenderer.domElement.style.overflow = "visible";
        this.labelRenderer.domElement.style.contain = "none";
        this.labelRenderer.domElement.style.width = "100%";
        this.labelRenderer.domElement.style.height = "100%";
        // Preserve existing inline container styling (we restore in destroy()).
        this.prevContainerOverflow = this.cfg.container.style.overflow ?? "";
        this.prevContainerPosition = this.cfg.container.style.position ?? "";
        this.prevContainerContain = this.cfg.container.style.contain ?? "";
        // The container must be positioned for absolute overlays (canvas clip + CSS2D).
        try {
            const computedPos = getComputedStyle(this.cfg.container).position;
            if (!computedPos || computedPos === "static")
                this.cfg.container.style.position = "relative";
        }
        catch {
            this.cfg.container.style.position = "relative";
        }
        // Let CSS2D labels + overlay text overflow the rounded frame.
        if (this.cfg.allowOverflow || this.cfg.forceContainerOverflowVisible) {
            this.cfg.container.style.overflow = "visible";
            this.cfg.container.style.contain = "none";
        }
        // IMPORTANT: clip ONLY the WebGL canvas (rounded). Labels remain unclipped.
        let webglHost = this.cfg.container;
        if (this.cfg.useInternalClipWrapper) {
            const clip = document.createElement("div");
            clip.className = this.cfg.webglClipClassName;
            clip.style.position = "absolute";
            clip.style.inset = "0";
            clip.style.overflow = "hidden";
            clip.style.borderRadius = "inherit";
            clip.style.zIndex = "0";
            this.cfg.container.appendChild(clip);
            this.webglClipEl = clip;
            webglHost = clip;
        }
        webglHost.appendChild(this.renderer.domElement);
        this.renderer.domElement.style.width = "100%";
        this.renderer.domElement.style.height = "100%";
        this.renderer.domElement.style.display = "block";
        // Optional SVG connector overlay (lets connector lines bleed past rounded frames).
        if (this.cfg.connectorMode === "svg") {
            const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            svg.classList.add("cardstack-connector-svg");
            svg.style.position = "absolute";
            svg.style.inset = "0";
            svg.style.pointerEvents = "none";
            svg.style.overflow = "visible";
            svg.style.zIndex = String(Math.max(0, this.cfg.overlayZIndex - 1));
            svg.setAttribute("preserveAspectRatio", "none");
            // NOTE: viewBox is set in resize().
            this.cfg.container.appendChild(svg);
            this.connectorSvg = svg;
        }
        this.cfg.container.appendChild(this.labelRenderer.domElement);
        this.camera.fov = this.cfg.cameraFov;
        this.camera.position.copy(this.cfg.cameraPos);
        this._fitTarget.copy(this.cfg.target);
        this.camera.lookAt(this._fitTarget);
        this._baseCamDir.copy(this.camera.position).sub(this._fitTarget).normalize();
        const amb = new THREE.AmbientLight(0xffffff, 0.65);
        const key = new THREE.DirectionalLight(0xffffff, 1.2);
        key.position.set(2, 4, 3);
        this.scene.add(amb, key);
        this.injectCSS();
        this.syncResponsiveClasses();
        this.build();
        this.resize();
        window.addEventListener("resize", this.resize);
        try {
            window.addEventListener('jamos:dom-presenter-pause', this.pass66DomPresenterPauseBound);
        }
        catch { }
        try {
            window.addEventListener('jamos:dom-presenter-resume', this.pass66DomPresenterResumeBound);
        }
        catch { }
        try {
            this.ro = new ResizeObserver(() => {
                if (this.resizeRaf !== null)
                    return;
                this.resizeRaf = requestAnimationFrame(() => {
                    this.resizeRaf = null;
                    if (this.pass66DomPresenterPaused || pass66CardStackStoragePaused())
                        return;
                    this.resize();
                });
            });
            this.ro.observe(this.cfg.container);
        }
        catch { }
        this.tick();
    }
    setPass66DOMPresenterPaused(paused, reason = '') {
        if (this.pass66DomPresenterPaused === paused)
            return;
        this.pass66DomPresenterPaused = paused;
        if (paused) {
            try {
                if (this.resizeRaf !== null)
                    cancelAnimationFrame(this.resizeRaf);
            }
            catch { }
            this.resizeRaf = null;
            try {
                if (this.raf)
                    cancelAnimationFrame(this.raf);
            }
            catch { }
            this.raf = 0;
            try {
                this.renderer.domElement.dataset.jamosPass66Paused = 'true';
            }
            catch { }
            try {
                console.debug('[DOMPresenterPause] CardStackStorage canceled RAF', { reason });
            }
            catch { }
        }
        else if (!pass66CardStackStoragePaused()) {
            try {
                this.renderer.domElement.dataset.jamosPass66Paused = 'false';
            }
            catch { }
            if (!this.raf)
                this.tick();
        }
    }
    releaseBrowserPresenterForImmersive(reason = 'immersive-entry') { this.setPass66DOMPresenterPaused(true, reason); }
    resumeBrowserPresenterAfterImmersive(reason = 'immersive-exit') { this.setPass66DOMPresenterPaused(false, reason); }
    destroy() {
        window.removeEventListener("resize", this.resize);
        try {
            window.removeEventListener('jamos:dom-presenter-pause', this.pass66DomPresenterPauseBound);
        }
        catch { }
        try {
            window.removeEventListener('jamos:dom-presenter-resume', this.pass66DomPresenterResumeBound);
        }
        catch { }
        cancelAnimationFrame(this.raf);
        try {
            this.ro?.disconnect();
        }
        catch { }
        this.ro = null;
        try {
            if (this.resizeRaf !== null)
                cancelAnimationFrame(this.resizeRaf);
        }
        catch { }
        this.resizeRaf = null;
        try {
            if (this.webglClipEl && this.webglClipEl.parentElement === this.cfg.container) {
                this.cfg.container.removeChild(this.webglClipEl);
            }
            else {
                this.cfg.container.removeChild(this.renderer.domElement);
            }
        }
        catch { }
        this.webglClipEl = null;
        // Restore container styles we may have overridden for overflow behavior.
        try {
            this.cfg.container.style.overflow = this.prevContainerOverflow;
        }
        catch { }
        try {
            this.cfg.container.style.position = this.prevContainerPosition;
        }
        catch { }
        try {
            this.cfg.container.style.contain = this.prevContainerContain;
        }
        catch { }
        // SVG connector overlay
        try {
            if (this.connectorSvg)
                this.cfg.container.removeChild(this.connectorSvg);
        }
        catch { }
        this.connectorSvg = null;
        this.connectorPaths.length = 0;
        this.connectorDots.length = 0;
        this.connectorLen.length = 0;
        try {
            this.cfg.container.removeChild(this.labelRenderer.domElement);
        }
        catch { }
        for (const el of this.zEls) {
            try {
                this.cfg.container.removeChild(el);
            }
            catch { }
        }
        this.renderer.dispose();
    }
    enter() {
        this.phase = "entering";
        this.phaseTime = 0;
        for (let i = 0; i < this.layers.length; i++) {
            this.layers[i].position.y = this.layerStartY[i];
            this.setLabelAlpha(i, 0);
            this.setConnectorAlpha(i, 0);
            this.setLineDraw(i, 0);
            this.labelEls[i].dataset["typingStarted"] = "0";
            const tEl = this.labelEls[i].querySelector(".t");
            if (tEl)
                tEl.textContent = "";
            this.zEls[i].textContent = "";
            this.labelTW[i].stop();
            this.zTW[i].stop();
        }
    }
    exit() {
        if (this.phase === "exiting")
            return;
        this.phase = "exiting";
        this.phaseTime = 0;
    }
    // Expose scene/camera for shared-canvas compositing (Option B).
    getScene() { return this.scene; }
    getCamera() { return this.camera; }
    // In shared-canvas mode, hide our internal WebGL canvas and skip WebGL renders inside tick().
    // CSS2D labels remain active so pills/connector hit-tests still work.
    setExternalWebGLRender(on) {
        this.externalWebGL = !!on;
        try {
            const canvas = this.renderer.domElement;
            if (on) {
                canvas.style.display = "none";
                if (this.webglClipEl)
                    this.webglClipEl.style.display = "none";
            }
            else {
                if (this.webglClipEl)
                    this.webglClipEl.style.display = "block";
                canvas.style.display = "block";
            }
        }
        catch { }
    }
    setMirrored(v) {
        this.cfg.mirrored = v;
        this.applyMirror();
        this.recenterPivotToExplodedBounds();
        this.applyStackTransform();
        this.updateAnchorsAndConnectors(true);
        this.fitToViewIfNeeded();
    }
    isLandscapeMobileLike() {
        const vv = window.visualViewport;
        const w = Math.round(vv?.width ?? window.innerWidth);
        const h = Math.round(vv?.height ?? window.innerHeight);
        const coarse = window.matchMedia?.("(pointer: coarse)").matches ??
            ("ontouchstart" in window);
        const uaMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(navigator.userAgent || "");
        const touchPoints = Math.max(0, navigator.maxTouchPoints || 0);
        return w > h && Math.min(w, h) <= 720 && Math.max(w, h) <= 1400 && (uaMobile || touchPoints > 0 || coarse);
    }
    syncResponsiveClasses() {
        const mobileLandscapeLike = this.isLandscapeMobileLike();
        this.cfg.container.classList.toggle("cardstack-mobile", mobileLandscapeLike);
    }
    injectCSS() {
        const id = "cardstack-storage-css";
        const style = document.getElementById(id) ?? document.createElement("style");
        style.id = id;
        style.textContent = `
      .cardstack-pill-wrap{
        pointer-events:none;
        will-change: transform;
      }
      .cardstack-pill{
        display:inline-flex;
        align-items:center;
        justify-content:center;
        gap:10px;
        padding: 2px 0;
        background: transparent;
        border: 0;
        border-radius: 0;
        box-shadow: none;
        color: rgba(255,255,255,0.92);
        font: 900 clamp(9px, 0.75vw, 12px)/1.02 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
        letter-spacing: 0.25px;
        text-align:center;
        white-space: pre-line;
        text-shadow: 0 0 14px rgba(0,0,0,0.82), 0 0 18px rgba(0,0,0,0.62);
        will-change: transform, opacity, filter;
        max-width: ${this.cfg.pillMaxWidth};
        pointer-events: none;
      }
.cardstack-pill .n{
        width: clamp(26px, 2.2vw, 32px);
        height: clamp(26px, 2.2vw, 32px);
        display:inline-flex;
        align-items:center;
        justify-content:center;
        border-radius:999px;
        border:1.8px solid rgba(255,255,255,0.22);
        background: radial-gradient(circle at 30% 30%, rgba(255,255,255,0.16), rgba(0,0,0,0.12) 56%, rgba(0,0,0,0.22));
        font: 950 clamp(12px, 1.0vw, 15px)/1 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
        box-shadow: 0 0 18px rgba(0,0,0,0.65), 0 0 22px currentColor;
        flex:0 0 auto;
      }
      .cardstack-pill .t{
        display:block;
        text-align:center;
      }

      .cardstack-mobile .cardstack-pill{
        gap:4px;
        padding: 0;
        font: 900 clamp(6px, 0.95vw, 8px)/0.86 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
        letter-spacing: 0.05px;
      }
      .cardstack-mobile .cardstack-pill .n{
        width: clamp(18px, 1.45vw, 21px);
        height: clamp(18px, 1.45vw, 21px);
        font: 950 clamp(9px, 0.82vw, 11px)/1 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
      }
      .cardstack-mobile .cardstack-pill .t{
        text-align: center;
      }
      .cardstack-mobile .cardstack-z{
        right: clamp(7px, 0.9vw, 11px);
        font: 800 clamp(7px, 0.72vw, 9px)/1 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
        letter-spacing: 0.32px;
      }

      .cardstack-rail{
        position:absolute;
        width: 2px;
        border-radius: 2px;
        background: linear-gradient(to bottom, rgba(255,255,255,0.00), rgba(255,255,255,0.22), rgba(255,255,255,0.00));
        box-shadow: 0 0 18px rgba(0,0,0,0.55);
        pointer-events:none;
        opacity: 0.75;
      }

      .cardstack-z{
        color: rgba(200,225,255,0.70);
        position:absolute;
        right: clamp(12px, 1.2vw, 18px);
        transform: translateY(-50%);
        font: 800 clamp(10px, 0.85vw, 12px)/1 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
        letter-spacing: 0.6px;
        text-shadow: 0 0 14px rgba(0,0,0,0.75);
        user-select:none;
        pointer-events:none;
        opacity: 0.98;
      }

      .cardstack-connector-svg{
        overflow: visible;
      }
      .cardstack-connector-svg path{
        fill: none;
        stroke-linecap: round;
        stroke-linejoin: round;
        filter: drop-shadow(0 0 10px rgba(0,0,0,0.55));
      }
      .cardstack-connector-svg circle{
        filter: drop-shadow(0 0 10px rgba(0,0,0,0.65));
      }
    `;
        if (!style.parentElement)
            document.head.appendChild(style);
    }
    makeSharpPlatformMesh(w, h, d, glowColor, emissive, decal) {
        const glow = new THREE.Color(glowColor);
        const radius = Math.max(0.001, Math.min(w, h) * 0.085);
        const geo = new RoundedBoxGeometry(w, d, h, 6, radius);
        const mat = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color("#061427"),
            transparent: true,
            opacity: 0.62,
            roughness: 0.16,
            metalness: 0.02,
            transmission: 0.22,
            thickness: 0.55,
            ior: 1.35,
            clearcoat: 1.0,
            clearcoatRoughness: 0.09,
            emissive: glow,
            emissiveIntensity: emissive,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.userData.__plateW = w;
        mesh.userData.__plateH = h;
        mesh.userData.__plateD = d;
        // Rim shell
        const rimGeo = new RoundedBoxGeometry(w * 1.012, d * 1.06, h * 1.012, 6, radius * 1.04);
        const rimMat = new THREE.MeshBasicMaterial({
            color: glow,
            transparent: true,
            opacity: 0.14,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            depthTest: true,
        });
        const rim = new THREE.Mesh(rimGeo, rimMat);
        rim.renderOrder = 3;
        mesh.add(rim);
        // Edges
        const edgeMat = new THREE.LineBasicMaterial({
            color: glow,
            transparent: true,
            opacity: 0.78,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            depthTest: true,
        });
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(rimGeo, 10), edgeMat);
        edges.renderOrder = 4;
        mesh.add(edges);
        // Top glow
        const topGlow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.05, h * 1.05), new THREE.MeshBasicMaterial({
            color: glow,
            transparent: true,
            opacity: 0.08,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            depthTest: false,
        }));
        topGlow.rotation.x = -Math.PI * 0.5;
        topGlow.position.y = d * 0.51;
        topGlow.renderOrder = 2;
        mesh.add(topGlow);
        // Under glow
        const underGlow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.10, h * 1.10), new THREE.MeshBasicMaterial({
            color: glow,
            transparent: true,
            opacity: 0.045,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            depthTest: false,
        }));
        underGlow.rotation.x = -Math.PI * 0.5;
        underGlow.position.y = -d * 0.51;
        underGlow.renderOrder = 1;
        mesh.add(underGlow);
        // Optional top decal (symbolic “meaning” per layer).
        if (decal) {
            const dc = decal.color ?? "#ffffff";
            const tex = this.getDecalTexture(decal.kind, dc, decal.text);
            const decalMesh = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.84, h * 0.84), new THREE.MeshBasicMaterial({
                map: tex,
                transparent: true,
                opacity: 0.95,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                depthTest: true,
            }));
            decalMesh.rotation.x = -Math.PI * 0.5;
            decalMesh.position.y = d * 0.51 + 0.002;
            decalMesh.renderOrder = 5;
            mesh.add(decalMesh);
        }
        mesh.userData.__neon = { rimMat, edgeMat, topMat: topGlow.material, underMat: underGlow.material };
        return mesh;
    }
    build() {
        // No extra pedestal blocks here — the mock stack is only the 12 logical layers.
        // Main layers (scaled up, individualized) — tuned for the mock's exploded spacing.
        const gap = 0.28;
        const baseY = -0.98;
        const stackedY = baseY;
        const dimsFor = (spec) => {
            switch (spec.number) {
                // Top "target" plate (dashed outline).
                case 1: return { w: 1.46, h: 0.78, d: 0.10, decal: { kind: "target", color: spec.color } };
                // Title highlight is a *thin bar* in the mock.
                case 2: return { w: 1.16, h: 0.30, d: 0.08, decal: { kind: "titlebar", color: spec.color } };
                // Doc/cyan box highlight (full plate, slightly larger than title bar).
                case 3: return { w: 1.48, h: 0.82, d: 0.12, decal: { kind: "doc", color: spec.color } };
                // Full card outline (purple frame) — bigger and thicker.
                case 4: return { w: 1.56, h: 0.88, d: 0.16, decal: { kind: "frame", color: spec.color } };
                // Glow stroke frame (blue) — sits under the purple outline.
                case 5: return { w: 1.58, h: 0.92, d: 0.18, decal: { kind: "glowframe", color: spec.color } };
                // Header text "mesh" plate (in the mock it reads as its own slab).
                case 6: return { w: 1.46, h: 0.88, d: 0.12, decal: { kind: "radiance", color: "#ffffff", text: "Header" } };
                // Cyan doc text slab.
                case 7: return { w: 1.46, h: 0.88, d: 0.12, decal: { kind: "text", color: spec.color } };
                // Doc blackbox panel (green) — thickest mid-stack layer.
                case 8: return { w: 1.58, h: 0.58, d: 0.22, decal: { kind: "doc", color: spec.color } };
                // Video plane (cyan).
                case 9: return { w: 1.56, h: 0.56, d: 0.13, decal: { kind: "video", color: spec.color } };
                // Inner panel (deep blue).
                case 10: return { w: 1.62, h: 0.60, d: 0.18, decal: { kind: "frame", color: spec.color } };
                // Primary backplate (bigger, thicker).
                case 11: return { w: 1.74, h: 0.64, d: 0.24, decal: { kind: "radiance", color: "#ffffff", text: "Radiance" } };
                // Secondary backplate (largest, thickest).
                case 12: return { w: 1.86, h: 0.68, d: 0.27, decal: { kind: "frame", color: "#ffffff" } };
                default: return { w: 1.54, h: 0.54, d: 0.16, decal: { kind: "frame", color: spec.color } };
            }
        };
        for (let i = 0; i < this.specs.length; i++) {
            const spec = this.specs[i];
            const finalY = baseY + (this.specs.length - 1 - i) * gap;
            const dd = dimsFor(spec);
            const thick = THREE.MathUtils.clamp(spec.thickness, 0.055, 0.165);
            const layer = this.makeSharpPlatformMesh(dd.w, dd.h, thick, spec.color, 0.12, dd.decal);
            layer.position.set(0, finalY, 0);
            this.stackGroup.add(layer);
            this.layers.push(layer);
            this.layerTargetY.push(finalY);
            this.layerStartY.push(stackedY);
            // Anchor + node are parented to the layer itself so the “bullet” endpoint
            // always stays glued to the correct plate corner (even with yaw/mirror/unstack).
            const anchor = new THREE.Object3D();
            layer.add(anchor);
            this.anchors.push(anchor);
            const node = new THREE.Mesh(new THREE.SphereGeometry(0.026, 24, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(spec.color), transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
            node.renderOrder = 55;
            layer.add(node);
            this.nodes.push(node);
            const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
            const line = new THREE.Line(geo, new THREE.LineBasicMaterial({
                color: new THREE.Color(spec.color),
                transparent: true,
                opacity: 0,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                depthTest: false,
            }));
            line.renderOrder = 50;
            this.lineGroup.add(line);
            this.lines.push(line);
            this.lineDraw.push(0);
            // Pill wrapper (required so CSS2D doesn't overwrite per-pill transforms).
            const pillWrap = document.createElement("div");
            pillWrap.className = "cardstack-pill-wrap";
            const pill = document.createElement("div");
            pill.className = "cardstack-pill";
            pill.style.opacity = "0";
            pill.style.transform = "translateX(24px) scale(0.95)";
            pill.style.filter = "blur(1px)";
            pill.style.borderColor = `${spec.color}55`;
            pill.style.boxShadow = `0 0 28px ${spec.color}55, 0 0 10px ${spec.color}33, 0 0 24px rgba(0,0,0,0.45)`;
            pill.dataset.layerNumber = String(spec.number);
            pill.dataset.layerLabel = String(spec.label ?? "").replace(/\s+/g, " ").trim();
            const num = document.createElement("span");
            num.className = "n";
            num.textContent = String(spec.number);
            num.style.borderColor = `${spec.color}88`;
            num.style.color = spec.color;
            num.style.boxShadow = `0 0 18px ${spec.color}55, 0 0 12px rgba(0,0,0,0.45)`;
            const txt = document.createElement("span");
            txt.className = "t";
            txt.textContent = "";
            pill.appendChild(num);
            pill.appendChild(txt);
            const pillSpeechLabel = [pill.dataset.layerNumber, pill.dataset.layerLabel].filter(Boolean).join(". ").trim();
            if (pillSpeechLabel)
                pill.setAttribute("aria-label", pillSpeechLabel);
            pillWrap.appendChild(pill);
            const lo = new CSS2DObject(pillWrap);
            // Match DomStackStorage: keep the CSS2D anchor centered so rail placement is symmetric.
            // Overlap into the center gutter is controlled via labelRailNdcX / labelStackOffsetX (not per-label anchoring).
            pill.style.transformOrigin = "center center";
            this.labelGroup.add(lo);
            this.labelObjs.push(lo);
            this.labelEls.push(pill);
            this.labelTW.push(new Typewriter());
            const zEl = document.createElement("div");
            zEl.className = "cardstack-z";
            zEl.textContent = "";
            const zLayerLabel = String(spec.label ?? "").replace(/\s+/g, " ").trim();
            const zValueText = String(spec.zText ?? "").replace(/\s+/g, " ").trim();
            zEl.dataset.layerLabel = zLayerLabel;
            zEl.dataset.valueText = zValueText;
            if (zLayerLabel || zValueText) {
                zEl.setAttribute("aria-label", [zLayerLabel, zValueText ? `layer depth ${zValueText}` : ""].filter(Boolean).join(", "));
            }
            zEl.style.zIndex = String(this.cfg.overlayZIndex);
            this.cfg.container.appendChild(zEl);
            this.zEls.push(zEl);
            this.zTW.push(new Typewriter());
        }
        // Screen-space rail for the left-stacked label column (Option B).
        if (!this.railEl) {
            const rail = document.createElement("div");
            rail.className = "cardstack-rail";
            rail.style.zIndex = String(this.cfg.overlayZIndex);
            rail.style.left = "0px";
            rail.style.top = "0px";
            rail.style.height = "0px";
            // Put the rail in the same stacking context as the z-text (container overlay).
            this.cfg.container.appendChild(rail);
            this.railEl = rail;
        }
        this.applyMirror();
        this.recenterPivotToExplodedBounds();
        this.applyStackTransform();
        this.updateAnchorsAndConnectors(true);
        this.enter();
    }
    applyFacing() {
        const yaw = this.cfg.yawRad;
        const pitch = this.cfg.pitchRad;
        this.root.rotation.set(pitch, yaw, 0);
    }
    applyMirror() {
        const mirror = this.cfg.mirrored ? -1 : 1;
        this.stackGroup.scale.x = mirror;
        this.labelGroup.scale.x = mirror;
        this.lineGroup.scale.x = mirror;
    }
    applyStackTransform() {
        const s = Number.isFinite(this.cfg.stackScale) ? Math.max(0.0001, Number(this.cfg.stackScale)) : 1.0;
        this.root.scale.setScalar(s);
        const ox = Number.isFinite(this.cfg.stackOffsetX) ? Number(this.cfg.stackOffsetX) : 0.0;
        const oy = Number.isFinite(this.cfg.stackOffsetY) ? Number(this.cfg.stackOffsetY) : 0.0;
        this.root.position.set(ox, oy, 0);
    }
    recenterPivotToExplodedBounds() {
        if (!this.cfg.centerPivot)
            return;
        const n = this.layers.length;
        if (n === 0)
            return;
        // Pivot should be stable during enter animation, so compute it from the *exploded target* pose.
        const savedY = new Array(n);
        for (let i = 0; i < n; i++) {
            savedY[i] = this.layers[i].position.y;
            if (this.layerTargetY[i] !== undefined)
                this.layers[i].position.y = this.layerTargetY[i];
        }
        this.root.updateMatrixWorld(true);
        this._fitBox.setFromObject(this.stackGroup);
        // Restore current pose.
        for (let i = 0; i < n; i++)
            this.layers[i].position.y = savedY[i];
        this.root.updateMatrixWorld(true);
        if (this._fitBox.isEmpty())
            return;
        this._fitBox.getCenter(this._pivotCenter);
        this.root.worldToLocal(this._pivotCenter);
        // Shift children so exploded-center == root origin.
        this._tmp0.copy(this._pivotCenter).sub(this._pivotOffset);
        if (this._tmp0.lengthSq() < 1e-12)
            return;
        this.stackGroup.position.sub(this._tmp0);
        this.lineGroup.position.sub(this._tmp0);
        this.labelGroup.position.sub(this._tmp0);
        this._pivotOffset.add(this._tmp0);
    }
    overviewLabelPose = [];
    setLabelAlpha(i, a01) {
        const t = clamp01(a01);
        const el = this.labelEls[i];
        el.style.opacity = `${t}`;
        const dir = (this.cfg.labelSide === "right" ? 1 : -1) * (this.cfg.mirrored ? -1 : 1);
        const x = (1 - t) * 16 * dir;
        const s = 0.84 + 0.16 * t;
        const pose = this.overviewLabelPose[i] ??= {x:0,scale:1};
        pose.x=x; pose.scale=s;
        const blur = (1 - t) * 1.0;
        el.style.transform = `translateX(${x}px) scale(${s})`;
        el.style.filter = `blur(${blur}px)`;
    }
    setConnectorAlpha(i, a01) {
        const t = clamp01(a01);
        if (this.cfg.connectorMode === "svg") {
            // Hide WebGL connectors (they would be clipped by the rounded frame).
            this.nodes[i].material.opacity = 0;
            this.lines[i].material.opacity = 0;
            const p = this.connectorPaths[i];
            if (p)
                p.style.opacity = `${0.85 * t}`;
            const c = this.connectorDots[i];
            if (c)
                c.style.opacity = `${1.0 * t}`;
            return;
        }
        this.nodes[i].material.opacity = 1.0 * t;
        this.lines[i].material.opacity = 0.85 * t;
    }
    setLineDraw(i, d01) {
        const d = clamp01(d01);
        this.lineDraw[i] = d;
        // SVG draw reveal (stroke-dash)
        if (this.cfg.connectorMode === "svg") {
            const p = this.connectorPaths[i];
            const len = this.connectorLen[i] ?? 0;
            if (p && len > 0.001) {
                p.style.strokeDasharray = `${len}`;
                p.style.strokeDashoffset = `${(1 - d) * len}`;
            }
            return;
        }
        const geo = this.lines[i].geometry;
        const pos = geo.getAttribute("position");
        // Lerp point 2 toward point 1 without per-frame allocations.
        this._tmp0.set(pos.getX(1), pos.getY(1), pos.getZ(1));
        this._tmp1.set(pos.getX(2), pos.getY(2), pos.getZ(2));
        this._tmp0.lerp(this._tmp1, d);
        pos.setXYZ(2, this._tmp0.x, this._tmp0.y, this._tmp0.z);
        pos.needsUpdate = true;
    }
    refreshLabelMetrics(force = false) {
        void force;
        const n = this.labelEls.length;
        if (n === 0)
            return;
        if (this.labelPxHeights.length !== n)
            this.labelPxHeights = new Array(n).fill(0);
        if (this.labelPxWidths.length !== n)
            this.labelPxWidths = new Array(n).fill(0);
        let maxH = 0;
        for (let i = 0; i < n; i++) {
            const el = this.labelEls[i];
            // NOTE: getBoundingClientRect is the most reliable once CSS2D has laid out the element.
            const r = el.getBoundingClientRect();
            const h = Math.max(1, Math.round((r.height || el.offsetHeight || 0)));
            const w = Math.max(1, Math.round((r.width || el.offsetWidth || 0)));
            this.labelPxHeights[i] = h;
            this.labelPxWidths[i] = w;
            if (h > maxH)
                maxH = h;
        }
        if (maxH > 0)
            this.labelPxMax = maxH;
    }
    getDecalTexture(kind, color, text) {
        const key = `${kind}|${color}|${text ?? ""}`;
        const cached = this._decalCache.get(key);
        if (cached)
            return cached;
        const size = 512;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, size, size);
        // subtle translucent base
        ctx.fillStyle = "rgba(0,0,0,0.10)";
        ctx.fillRect(0, 0, size, size);
        const c = color;
        ctx.strokeStyle = c;
        ctx.fillStyle = c;
        const inset = 64;
        const x0 = inset;
        const y0 = inset;
        const w = size - inset * 2;
        const h = size - inset * 2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        const drawDashedRect = (lw, dash) => {
            ctx.save();
            ctx.lineWidth = lw;
            ctx.setLineDash(dash);
            ctx.strokeRect(x0, y0, w, h);
            ctx.restore();
        };
        switch (kind) {
            case "target": {
                drawDashedRect(10, [16, 14]);
                ctx.setLineDash([]);
                ctx.lineWidth = 10;
                ctx.beginPath();
                ctx.arc(size * 0.5, size * 0.5, 86, 0, Math.PI * 2);
                ctx.stroke();
                ctx.lineWidth = 6;
                ctx.beginPath();
                ctx.arc(size * 0.5, size * 0.5, 28, 0, Math.PI * 2);
                ctx.stroke();
                break;
            }
            case "titlebar": {
                ctx.setLineDash([]);
                ctx.lineWidth = 10;
                ctx.strokeRect(x0, y0, w, h);
                ctx.fillStyle = c;
                ctx.globalAlpha = 0.35;
                ctx.fillRect(x0 + 24, y0 + 36, w - 48, 38);
                ctx.globalAlpha = 1;
                break;
            }
            case "doc": {
                ctx.setLineDash([]);
                ctx.lineWidth = 10;
                ctx.strokeRect(x0, y0, w, h);
                ctx.lineWidth = 8;
                ctx.globalAlpha = 0.9;
                for (let i = 0; i < 5; i++) {
                    const yy = y0 + 92 + i * 62;
                    ctx.beginPath();
                    ctx.moveTo(x0 + 64, yy);
                    ctx.lineTo(x0 + w - 64, yy);
                    ctx.stroke();
                }
                ctx.globalAlpha = 1;
                break;
            }
            case "frame": {
                ctx.setLineDash([]);
                ctx.lineWidth = 12;
                ctx.strokeRect(x0, y0, w, h);
                ctx.globalAlpha = 0.35;
                ctx.lineWidth = 6;
                ctx.strokeRect(x0 + 34, y0 + 34, w - 68, h - 68);
                ctx.globalAlpha = 1;
                break;
            }
            case "glowframe": {
                ctx.setLineDash([]);
                ctx.lineWidth = 14;
                ctx.strokeRect(x0, y0, w, h);
                ctx.globalAlpha = 0.25;
                ctx.lineWidth = 10;
                ctx.strokeRect(x0 + 22, y0 + 22, w - 44, h - 44);
                ctx.globalAlpha = 1;
                break;
            }
            case "text": {
                ctx.setLineDash([]);
                ctx.lineWidth = 10;
                ctx.strokeRect(x0, y0, w, h);
                ctx.globalAlpha = 0.75;
                ctx.lineWidth = 7;
                for (let i = 0; i < 4; i++) {
                    const yy = y0 + 120 + i * 72;
                    ctx.beginPath();
                    ctx.moveTo(x0 + 68, yy);
                    ctx.lineTo(x0 + w - 68, yy);
                    ctx.stroke();
                }
                ctx.globalAlpha = 1;
                break;
            }
            case "video": {
                ctx.setLineDash([]);
                ctx.lineWidth = 10;
                ctx.strokeRect(x0, y0, w, h);
                ctx.globalAlpha = 0.6;
                ctx.fillStyle = c;
                ctx.beginPath();
                ctx.moveTo(size * 0.48, size * 0.40);
                ctx.lineTo(size * 0.48, size * 0.60);
                ctx.lineTo(size * 0.62, size * 0.50);
                ctx.closePath();
                ctx.fill();
                ctx.globalAlpha = 1;
                break;
            }
            case "radiance": {
                ctx.setLineDash([]);
                ctx.lineWidth = 10;
                ctx.strokeRect(x0, y0, w, h);
                ctx.globalAlpha = 0.9;
                ctx.font = "900 72px system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(text ?? "Radiance", size * 0.5, size * 0.52);
                ctx.globalAlpha = 0.35;
                ctx.lineWidth = 10;
                ctx.beginPath();
                ctx.moveTo(x0 + 70, y0 + h - 110);
                ctx.lineTo(x0 + w - 70, y0 + h - 110);
                ctx.stroke();
                ctx.globalAlpha = 1;
                break;
            }
            default: {
                ctx.setLineDash([]);
                ctx.lineWidth = 10;
                ctx.strokeRect(x0, y0, w, h);
                break;
            }
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        this._decalCache.set(key, tex);
        return tex;
    }
    ensureSvgConnector(i, color) {
        if (!this.connectorSvg)
            return null;
        if (this.connectorPaths[i] && this.connectorDots[i]) {
            return { path: this.connectorPaths[i], dot: this.connectorDots[i] };
        }
        // Ensure arrays are long enough.
        while (this.connectorPaths.length <= i)
            this.connectorPaths.push(null);
        while (this.connectorDots.length <= i)
            this.connectorDots.push(null);
        while (this.connectorLen.length <= i)
            this.connectorLen.push(0);
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", color);
        path.setAttribute("stroke-width", String(Math.max(1, this.cfg.connectorStrokeWidthPx)));
        path.style.opacity = "0";
        const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        dot.setAttribute("r", String(Math.max(1, this.cfg.connectorDotRadiusPx)));
        dot.setAttribute("fill", color);
        dot.style.opacity = "0";
        this.connectorSvg.appendChild(path);
        this.connectorSvg.appendChild(dot);
        this.connectorPaths[i] = path;
        this.connectorDots[i] = dot;
        return { path, dot };
    }
    updateAnchorsAndConnectors(force = false) {
        const n = this.layers.length;
        if (n === 0)
            return;
        if (force || this.labelPxHeights.length !== n)
            this.refreshLabelMetrics(true);
        const viewW = Math.max(1, this.cfg.container.clientWidth);
        const viewH = Math.max(1, this.cfg.container.clientHeight);
        // Label side in local space (accounts for mirroring).
        const sideLocal = (this.cfg.labelSide === "right" ? 1 : -1) * (this.cfg.mirrored ? -1 : 1);
        const padX = this.cfg.cornerXPad;
        const padZ = this.cfg.cornerZPad;
        // Ensure caches.
        if (this._anchorWorlds.length !== n) {
            this._anchorWorlds.length = 0;
            for (let i = 0; i < n; i++)
                this._anchorWorlds.push(new THREE.Vector3());
        }
        if (this._anchorNdcZ.length !== n)
            this._anchorNdcZ = new Array(n).fill(0);
        // Desired label Y (in pixels). We blend projected anchor Y with uniform spacing to match the mock column.
        const desiredYPx = new Array(n);
        // Auto margins: roughly match the mock's vertical "rail" placement.
        const autoTop = Math.round(viewH * 0.18);
        const autoBot = Math.round(viewH * 0.12);
        const topMarginPx = (this.cfg.labelRailTopMarginPx > 0) ? this.cfg.labelRailTopMarginPx : autoTop;
        const botMarginPx = (this.cfg.labelRailBottomMarginPx > 0) ? this.cfg.labelRailBottomMarginPx : autoBot;
        const uniformBlend = THREE.MathUtils.clamp(this.cfg.labelRailUniformBlend, 0, 1);
        const paddingPx = Math.max(0, this.cfg.labelRailPaddingPx);
        const heightsPx = (this.labelPxHeights.length === n)
            ? this.labelPxHeights
            : new Array(n).fill(Math.max(18, this.labelPxMax || 32));
        const topCenterPx = topMarginPx + (heightsPx[0] ?? 0) * 0.5;
        const bottomCenterPx = viewH - botMarginPx - (heightsPx[Math.max(0, n - 1)] ?? 0) * 0.5;
        // Pass A: compute anchors + desired screen Y.
        for (let i = 0; i < n; i++) {
            const layer = this.layers[i];
            const plateW = layer.userData.__plateW ?? 1.2;
            const plateZ = layer.userData.__plateH ?? 0.40;
            const axL = (plateW * 0.50 + padX) * sideLocal;
            const azL = this.cfg.frontCorner ? (plateZ * 0.50 - padZ) : 0;
            this.anchors[i].position.set(axL, 0, azL);
            this.nodes[i].position.set(axL, 0, azL);
            // Anchor world.
            this.anchors[i].getWorldPosition(this._tmp0);
            this._anchorWorlds[i].copy(this._tmp0);
            // Anchor projection (for depth + baseline desired Y).
            this._tmp1.copy(this._tmp0).project(this.camera);
            this._anchorNdcZ[i] = THREE.MathUtils.clamp(this._tmp1.z, -0.99, 0.99);
            const projY = (-this._tmp1.y * 0.5 + 0.5) * viewH;
            // Uniform spacing by index (1..n) across the usable viewport height.
            // Use label centers rather than raw margins so label 1 hugs the top-left band
            // and label 12 hugs the bottom-left band without bleeding outside the pane.
            const t = (n <= 1) ? 0 : (i / (n - 1));
            const uniformY = topCenterPx + t * Math.max(1, (bottomCenterPx - topCenterPx));
            desiredYPx[i] = projY * (1 - uniformBlend) + uniformY * uniformBlend;
        }
        // Collision resolve in PIXELS (stable, matches CSS2D sizing).
        const idx = new Array(n);
        for (let i = 0; i < n; i++)
            idx[i] = i;
        idx.sort((a, b) => desiredYPx[a] - desiredYPx[b]); // top-to-bottom in screen space
        const yAdj = desiredYPx.slice();
        // Forward pass (top to bottom)
        let prevY = Number.NEGATIVE_INFINITY;
        for (let k = 0; k < n; k++) {
            const i = idx[k];
            let y = yAdj[i];
            if (prevY !== Number.NEGATIVE_INFINITY) {
                const prevIdx = idx[k - 1];
                const reqGap = (heightsPx[prevIdx] + heightsPx[i]) * 0.5 + paddingPx;
                y = Math.max(y, prevY + reqGap);
            }
            yAdj[i] = y;
            prevY = y;
        }
        // Optional clamp as a final group shift (OFF by default for Option B overlap aesthetics).
        if (this.cfg.labelRailClampToViewport) {
            let minTop = Number.POSITIVE_INFINITY;
            let maxBottom = Number.NEGATIVE_INFINITY;
            for (let i = 0; i < n; i++) {
                const halfH = (heightsPx[i] ?? 0) * 0.5;
                minTop = Math.min(minTop, yAdj[i] - halfH);
                maxBottom = Math.max(maxBottom, yAdj[i] + halfH);
            }
            let shift = 0;
            if (minTop < topMarginPx)
                shift += (topMarginPx - minTop);
            if (maxBottom > (viewH - botMarginPx))
                shift -= (maxBottom - (viewH - botMarginPx));
            if (Math.abs(shift) > 1e-3)
                for (let i = 0; i < n; i++)
                    yAdj[i] += shift;
        }
        // Determine rail X in pixels. In screenRail mode we can anchor to the projected
        // stack frame edge so moving/scaling the stack also moves the label rail.
        let railXPx = (this.cfg.labelRailNdcX * 0.5 + 0.5) * viewW;
        if (this.cfg.labelRailMode === "screenRail" && this.cfg.labelRailAnchorToFrameEdge) {
            try {
                this.root.updateMatrixWorld(true);
                this._fitBox.setFromObject(this.stackGroup);
                if (!this._fitBox.isEmpty()) {
                    const bmin = this._fitBox.min;
                    const bmax = this._fitBox.max;
                    let minXPx = Number.POSITIVE_INFINITY;
                    let maxXPx = Number.NEGATIVE_INFINITY;
                    // Project the 8 AABB corners to get a stable screen-space frame edge.
                    for (let ix = 0; ix < 2; ix++) {
                        for (let iy = 0; iy < 2; iy++) {
                            for (let iz = 0; iz < 2; iz++) {
                                this._tmp1.set(ix ? bmax.x : bmin.x, iy ? bmax.y : bmin.y, iz ? bmax.z : bmin.z).project(this.camera);
                                const xPx = (this._tmp1.x * 0.5 + 0.5) * viewW;
                                minXPx = Math.min(minXPx, xPx);
                                maxXPx = Math.max(maxXPx, xPx);
                            }
                        }
                    }
                    const edge = (this.cfg.labelRailAnchorEdge ?? this.cfg.labelSide);
                    railXPx = (edge === "right") ? maxXPx : minXPx;
                }
            }
            catch { }
        }
        railXPx = this.cfg.overviewRailFraction * viewW || (railXPx + this.cfg.labelStackOffsetX);
        // Convert to NDC for label placement / unprojection.
        const railNdcX = (railXPx / viewW) * 2 - 1;
        // Update rail element (purely decorative).
        if (this.railEl) {
            let minY = Number.POSITIVE_INFINITY;
            let maxY = Number.NEGATIVE_INFINITY;
            for (let i = 0; i < n; i++) {
                const halfH = (heightsPx[i] ?? 0) * 0.5;
                minY = Math.min(minY, yAdj[i] - halfH);
                maxY = Math.max(maxY, yAdj[i] + halfH);
            }
            this.railEl.style.left = `${Math.round(railXPx)}px`;
            this.railEl.style.top = `${Math.round(minY)}px`;
            this.railEl.style.height = `${Math.max(0, Math.round(maxY - minY))}px`;
            this.railEl.style.display = (this.cfg.labelRailMode === "screenRail") ? "block" : "none";
        }
        // Camera-space "right" vector for the elbow segment (keeps connectors readable).
        const elbowSign = (this.cfg.labelSide === "left") ? 1 : -1;
        this._tmpDir.set(1, 0, 0).applyQuaternion(this.camera.quaternion).multiplyScalar(0.18 * elbowSign);
        // Pass B: position labels + connectors.
        let labelYMin = Number.POSITIVE_INFINITY;
        let labelYMax = Number.NEGATIVE_INFINITY;
        const useScreenRail = (this.cfg.labelRailMode === "screenRail");
        for (let i = 0; i < n; i++) {
            const layer = this.layers[i];
            const anchorWorld = this._anchorWorlds[i];
            // If we're not in screen rail mode, keep the previous world-corner placement.
            if (!useScreenRail) {
                const plateW = layer.userData.__plateW ?? 1.2;
                const plateZ = layer.userData.__plateH ?? 0.40;
                const axL = ((plateW * 0.50) + padX) * sideLocal;
                const azL = this.cfg.frontCorner ? ((plateZ * 0.50) - padZ) : 0;
                const labelY = this.layers[i].position.y + 0.08;
                // Root-local corner
                this._tmp1.copy(anchorWorld);
                this.root.worldToLocal(this._tmp1);
                const labelOut = THREE.MathUtils.clamp(plateW * 0.62, 0.86, 1.28);
                this._tmp2.set(this._tmp1.x + labelOut * sideLocal, labelY, this._tmp1.z);
                this._tmp3.copy(this._tmp2);
                this.root.localToWorld(this._tmp3); // labelWorld
                this._tmp4.copy(this._tmp3);
                this.labelGroup.worldToLocal(this._tmp4);
                this.labelObjs[i].position.copy(this._tmp4);
                // Connector
                this._tmp5.set(axL + sideLocal, 0, azL);
                layer.localToWorld(this._tmp5);
                this._tmpDir.copy(this._tmp5).sub(anchorWorld).normalize();
                const p0w = this._tmp3;
                const p1w = this._tmp5.copy(p0w).addScaledVector(this._tmpDir, 0.16);
                const p2w = anchorWorld;
                const p0 = this._tmp4.copy(p0w);
                this.lineGroup.worldToLocal(p0);
                const p1 = this._tmp2.copy(p1w);
                this.lineGroup.worldToLocal(p1);
                const p2 = this._tmp1.copy(p2w);
                this.lineGroup.worldToLocal(p2);
                const geo = this.lines[i].geometry;
                const pos = geo.getAttribute("position");
                pos.setXYZ(0, p0.x, p0.y, p0.z);
                pos.setXYZ(1, p1.x, p1.y, p1.z);
                pos.setXYZ(2, p2.x, p2.y, p2.z);
                pos.needsUpdate = true;
                if (this.cfg.connectorMode === "svg") {
                    const conn = this.ensureSvgConnector(i, this.specs[i]?.color ?? "#ffffff");
                    if (conn) {
                        // Project world points to local SVG pixel space.
                        this._tmp0.copy(p0w).project(this.camera);
                        const x0 = (this._tmp0.x * 0.5 + 0.5) * viewW;
                        const y0 = (-this._tmp0.y * 0.5 + 0.5) * viewH;
                        this._tmp0.copy(p1w).project(this.camera);
                        this._tmp0.copy(p2w).project(this.camera);
                        const x2 = (this._tmp0.x * 0.5 + 0.5) * viewW;
                        const y2 = (-this._tmp0.y * 0.5 + 0.5) * viewH;
                        conn.path.setAttribute("stroke", this.specs[i]?.color ?? "#ffffff");
                        conn.dot.setAttribute("fill", this.specs[i]?.color ?? "#ffffff");
                        // Start the connector at the pill edge (toward the node), so the line is only as long as it needs to be.
                        const pillW = (this.labelPxWidths[i] ?? 0) || Math.round(this.labelEls[i].getBoundingClientRect().width || 0);
                        const inset = Math.max(0, this.cfg.connectorStartInsetPx);
                        const dir = Math.sign(x2 - x0) || 1; // toward node in screen space
                        const edgeX = (this.cfg.connectorStartFromPillEdge && pillW > 1)
                            ? (x0 + dir * Math.max(0, pillW * 0.5 - inset))
                            : x0;
                        const edgeY = y0;
                        let dStr = "";
                        const minEl = Math.max(4, this.cfg.connectorElbowMinPx);
                        if (this.cfg.connectorPathStyle === "straight" || Math.abs(x2 - edgeX) < minEl) {
                            dStr = `M ${edgeX.toFixed(2)} ${edgeY.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)}`;
                        }
                        else {
                            const maxEl = Math.max(minEl, this.cfg.connectorElbowMaxPx);
                            let elbow = Math.min(Math.abs(x2 - edgeX) * 0.45, maxEl);
                            elbow = Math.max(elbow, minEl);
                            let xEl = edgeX + dir * elbow;
                            // Keep elbow between start and end.
                            if (dir > 0)
                                xEl = Math.min(xEl, x2 - 2);
                            else
                                xEl = Math.max(xEl, x2 + 2);
                            dStr = `M ${edgeX.toFixed(2)} ${edgeY.toFixed(2)} L ${xEl.toFixed(2)} ${edgeY.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)}`;
                        }
                        conn.path.setAttribute("d", dStr);
                        conn.dot.setAttribute("cx", x2.toFixed(2));
                        conn.dot.setAttribute("cy", y2.toFixed(2));
                        // Cache length for stroke-dash reveal.
                        try {
                            this.connectorLen[i] = conn.path.getTotalLength();
                        }
                        catch {
                            this.connectorLen[i] = 0;
                        }
                    }
                }
                this.setLineDraw(i, this.lineDraw[i]);
                continue;
            }
            // Screen-rail label: constant NDC X + stacked Y (px) -> NDC Y.
            const ndcY = 1 - (yAdj[i] / viewH) * 2;
            const ndcZ = this._anchorNdcZ[i];
            this._tmp2.set(railNdcX, ndcY, ndcZ).unproject(this.camera); // labelWorld
            this._tmp3.copy(this._tmp2);
            // Apply to CSS2D label object (labelGroup local).
            this._tmp4.copy(this._tmp3);
            this.labelGroup.worldToLocal(this._tmp4);
            this.labelObjs[i].position.copy(this._tmp4);
            // Track extents (root-local Y).
            this._tmp5.copy(this._tmp3);
            this.root.worldToLocal(this._tmp5);
            labelYMin = Math.min(labelYMin, this._tmp5.y);
            labelYMax = Math.max(labelYMax, this._tmp5.y);
            switch (this.cfg.overviewRailFraction) {
                case undefined: break;
                default:
                    this._tmp3.set((resolveAnimatedLabelEdge(railXPx,this.cfg.overviewLabelWidth ?? 0,1,this.overviewLabelPose[i]?.x ?? 0,this.overviewLabelPose[i]?.scale ?? 1))/viewW*2-1,ndcY,ndcZ).unproject(this.camera);
            }
            // Connector polyline: p0 label edge -> p1 elbow -> p2 anchorWorld.
            const p0w = this._tmp3;
            const p1w = this._tmp0.copy(p0w).add(this._tmpDir);
            switch (this.cfg.overviewElbowFraction) {
                case undefined: break;
                default: p1w.set(this.cfg.overviewElbowFraction*2-1,ndcY,ndcZ).unproject(this.camera);
            }
            const p2w = anchorWorld;
            const p0 = this._tmp4.copy(p0w);
            this.lineGroup.worldToLocal(p0);
            const p1 = this._tmp2.copy(p1w);
            this.lineGroup.worldToLocal(p1);
            const p2 = this._tmp1.copy(p2w);
            this.lineGroup.worldToLocal(p2);
            const geo = this.lines[i].geometry;
            const pos = geo.getAttribute("position");
            pos.setXYZ(0, p0.x, p0.y, p0.z);
            pos.setXYZ(1, p1.x, p1.y, p1.z);
            pos.setXYZ(2, p2.x, p2.y, p2.z);
            pos.needsUpdate = true;
            if (this.cfg.connectorMode === "svg") {
                const conn = this.ensureSvgConnector(i, this.specs[i]?.color ?? "#ffffff");
                if (conn) {
                    this._tmp0.copy(p0w).project(this.camera);
                    const x0 = (this._tmp0.x * 0.5 + 0.5) * viewW;
                    const y0 = (-this._tmp0.y * 0.5 + 0.5) * viewH;
                    this._tmp0.copy(p1w).project(this.camera);
                    this._tmp0.copy(p2w).project(this.camera);
                    const x2 = (this._tmp0.x * 0.5 + 0.5) * viewW;
                    const y2 = (-this._tmp0.y * 0.5 + 0.5) * viewH;
                    conn.path.setAttribute("stroke", this.specs[i]?.color ?? "#ffffff");
                    conn.dot.setAttribute("fill", this.specs[i]?.color ?? "#ffffff");
                    conn.path.setAttribute("stroke-width", String(Math.max(1, this.cfg.connectorStrokeWidthPx)));
                    conn.dot.setAttribute("r", String(Math.max(1, this.cfg.connectorDotRadiusPx)));
                    // Start the connector at the pill edge (toward the node), so the line is only as long as it needs to be.
                    const pillW = (this.labelPxWidths[i] ?? 0) || Math.round(this.labelEls[i].getBoundingClientRect().width || 0);
                    const inset = Math.max(0, this.cfg.connectorStartInsetPx);
                    const dir = Math.sign(x2 - x0) || 1; // toward node in screen space
                    const edgeX = (this.cfg.overviewRailFraction === undefined && this.cfg.connectorStartFromPillEdge && pillW > 1)
                        ? (x0 + dir * Math.max(0, pillW * 0.5 - inset))
                        : x0;
                    const edgeY = y0;
                    let dStr = "";
                    const minEl = Math.max(4, this.cfg.connectorElbowMinPx);
                    if (this.cfg.connectorPathStyle === "straight" || Math.abs(x2 - edgeX) < minEl) {
                        dStr = `M ${edgeX.toFixed(2)} ${edgeY.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)}`;
                    }
                    else {
                        const maxEl = Math.max(minEl, this.cfg.connectorElbowMaxPx);
                        let elbow = Math.min(Math.abs(x2 - edgeX) * 0.45, maxEl);
                        elbow = Math.max(elbow, minEl);
                        let xEl = edgeX + dir * elbow;
                        // Keep elbow between start and end.
                        if (dir > 0)
                            xEl = Math.min(xEl, x2 - 2);
                        else
                            xEl = Math.max(xEl, x2 + 2);
                        dStr = `M ${edgeX.toFixed(2)} ${edgeY.toFixed(2)} L ${xEl.toFixed(2)} ${edgeY.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)}`;
                    }
                    conn.path.setAttribute("d", dStr);
                    conn.dot.setAttribute("cx", x2.toFixed(2));
                    conn.dot.setAttribute("cy", y2.toFixed(2));
                    try {
                        this.connectorLen[i] = conn.path.getTotalLength();
                    }
                    catch {
                        this.connectorLen[i] = 0;
                    }
                }
            }
            this.setLineDraw(i, this.lineDraw[i]);
        }
        // For optional camera fit that includes UI pads.
        if (labelYMin !== Number.POSITIVE_INFINITY) {
            this._labelYMin = labelYMin;
            this._labelYMax = labelYMax;
        }
    }
    applyProjectionShift() {
        const ndcX = this.cfg.frameNdcX;
        const ndcY = this.cfg.frameNdcY;
        // Base values are captured after updateProjectionMatrix() in resize().
        const e = this.camera.projectionMatrix.elements;
        e[8] = this._projBase8 - ndcX;
        e[9] = this._projBase9 - ndcY;
        this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    }
    /* #region Responsive exploded spacing — preserves current animation progress */
    applyOverviewPresentation(layout) {
        this.overviewCameraBaseline ??= {fov:this.camera.fov, far:this.camera.far, direction:this._baseCamDir.clone()};
        switch (layout.profile) {
            case "portrait":
                this.camera.fov=14;
                this.camera.far=1000;
                this._baseCamDir.set(0,.55,1).normalize();
                break;
            default:
                this.camera.fov=this.overviewCameraBaseline.fov;
                this.camera.far=this.overviewCameraBaseline.far;
                this._baseCamDir.copy(this.overviewCameraBaseline.direction);
        }
        this.cfg.overviewCaptions=layout.cardCaptions;
        this.labelTW.forEach((writer,index)=>{
            const caption=layout.cardCaptions?.[index] ?? this.specs[index].label;
            const progress=Math.min(1,writer.t*writer.cps/Math.max(1,writer.full.length));
            writer.full=caption;
            writer.t=progress*caption.length/writer.cps;
            this.labelEls[index].title=this.labelEls[index].dataset.layerLabel;
            switch (this.phase) {
                case "shown": this.labelEls[index].querySelector(".t").textContent=caption; break;
            }
        });
    }
    applyOverviewSpacing(nextGap) {
        const pose = resolveOverviewSpacing({
            positions:this.layers.map(layer=>layer.position.y), targets:this.layerTargetY,
            starts:this.layerStartY, previousGap:this.overviewGap ?? .28, nextGap});
        this.layers.forEach((layer,index)=>{layer.position.y=pose.positions[index];});
        this.layerTargetY=pose.targets;
        this.overviewGap=nextGap;
    }
    /* #endregion */
    resize = () => {
        this.syncResponsiveClasses();
        const w = this.cfg.container.clientWidth;
        const h = this.cfg.container.clientHeight;
        this.camera.aspect = w / Math.max(1, h);
        this.camera.updateProjectionMatrix();
        const e = this.camera.projectionMatrix.elements;
        this._projBase8 = e[8];
        this._projBase9 = e[9];
        this.applyProjectionShift();
        this.renderer.setSize(w, h, false);
        this.renderer.domElement.style.width = "100%";
        this.renderer.domElement.style.height = "100%";
        this.renderer.domElement.style.display = "block";
        this.labelRenderer.setSize(w, h);
        this.labelRenderer.domElement.style.width = "100%";
        this.labelRenderer.domElement.style.height = "100%";
        if (this.connectorSvg) {
            this.connectorSvg.setAttribute("viewBox", `0 0 ${Math.max(1, w)} ${Math.max(1, h)}`);
            this.connectorSvg.setAttribute("width", "100%");
            this.connectorSvg.setAttribute("height", "100%");
        }
        try {
            this.refreshLabelMetrics(true);
        }
        catch { }
        this.recenterPivotToExplodedBounds();
        this.fitToViewIfNeeded();
    };
    fitToViewIfNeeded() {
        if (!this.cfg.fitToView)
            return;
        try {
            this.updateAnchorsAndConnectors(true);
        }
        catch { }
        // Fit ONLY to 3D geometry (CSS2D objects must not participate).
        // IMPORTANT: fit against the *exploded pose* (layerTargetY), not the current pose.
        // Otherwise the camera can fit the initial "stacked" state and then crop once layers rise.
        const n = this.layers.length;
        const savedY = new Array(n);
        for (let i = 0; i < n; i++) {
            savedY[i] = this.layers[i].position.y;
            if (this.layerTargetY[i] !== undefined)
                this.layers[i].position.y = this.layerTargetY[i];
        }
        this.root.updateMatrixWorld(true);
        switch (this.cfg.overviewFitBounds) {
            case "layers":
                this._overviewLayerBounds ??= new THREE.Box3();
                this._fitBox.makeEmpty();
                this.layers.forEach(layer=>{
                    this._overviewLayerBounds.setFromObject(layer);
                    this._fitBox.union(this._overviewLayerBounds);
                });
                break;
            default: this._fitBox.setFromObject(this.stackGroup);
        }
        for (let i = 0; i < n; i++)
            this.layers[i].position.y = savedY[i];
        this.root.updateMatrixWorld(true);
        this._fitBox.expandByScalar(0.06);
        if (this._fitBox.isEmpty())
            return;
        // Optionally reserve breathing-room for the left pill column + right Z column.
        // Default is OFF so the stack stays large and keeps a strong “mock” perspective.
        if (this.cfg.fitIncludeUiPads) {
            const labelDir = (this.cfg.labelSide === "right") ? 1 : -1;
            const zDir = (this.cfg.zSide === "right") ? 1 : -1;
            const padLabel = 0.38;
            const padZ = 0.56;
            const labelX = (labelDir > 0) ? (this._fitBox.max.x + padLabel) : (this._fitBox.min.x - padLabel);
            const zX = (zDir > 0) ? (this._fitBox.max.x + padZ) : (this._fitBox.min.x - padZ);
            const y0 = Math.min(this._fitBox.min.y, this._labelYMin);
            const y1 = Math.max(this._fitBox.max.y, this._labelYMax);
            this._fitBox.expandByPoint(new THREE.Vector3(labelX, y0, this._fitBox.min.z));
            this._fitBox.expandByPoint(new THREE.Vector3(labelX, y1, this._fitBox.max.z));
            this._fitBox.expandByPoint(new THREE.Vector3(zX, y0, this._fitBox.min.z));
            this._fitBox.expandByPoint(new THREE.Vector3(zX, y1, this._fitBox.max.z));
        }
        // Compute a target center (stack-centered) with an optional small bias.
        this._fitBox.getCenter(this._fitTarget);
        if (this.cfg.fitBiasX !== 0) {
            const labelDir = (this.cfg.labelSide === "right") ? 1 : -1;
            const zDir = (this.cfg.zSide === "right") ? 1 : -1;
            this._fitTarget.x += (labelDir * this.cfg.fitBiasX) - (zDir * this.cfg.fitBiasX * 0.10);
        }
        if (this.cfg.fitBiasY !== 0) {
            this._fitTarget.y += this.cfg.fitBiasY;
        }
        const vFov = THREE.MathUtils.degToRad(this.camera.fov);
        const hFov = 2 * Math.atan(Math.tan(vFov * 0.5) * this.camera.aspect);
        let dist = 1.0;
        if (this.cfg.fitMode === "sphere") {
            this._fitBox.getBoundingSphere(this._fitSphere);
            const radius = Math.max(0.001, this._fitSphere.radius);
            const minFov = Math.min(vFov, hFov);
            dist = (radius / Math.tan(minFov * 0.5));
        }
        else {
            // Box-fit keeps the camera closer than a sphere-fit, preserving perspective.
            this._fitBox.getSize(this._tmp0);
            const halfX = Math.max(0.001, this._tmp0.x * 0.5);
            const halfY = Math.max(0.001, this._tmp0.y * 0.5);
            const distX = halfX / (Math.tan(hFov * 0.5) * (this.cfg.overviewViewWidth ?? 1));
            const distY = halfY / (Math.tan(vFov * 0.5) * (this.cfg.overviewViewHeight ?? 1));
            dist = Math.max(distX, distY) * 1.06;
        }
        dist *= this.cfg.fitPadding;
        // Place camera along the configured direction (baseCamDir) at the computed distance.
        this.camera.position.copy(this._fitTarget);
        this._tmp0.copy(this._baseCamDir).multiplyScalar(dist);
        this.camera.position.add(this._tmp0);
        this.camera.lookAt(this._fitTarget);
        // Viewport composition shift (projection-center).
        // This is a *pure screen-space* shift that does NOT move the camera or change the perspective.
        // It prevents the “tilt/orbit” artifacts you get when panning the camera in world space.
        this.applyProjectionShift();
    }
    projectToScreen(pos) {
        const v = pos.clone().project(this.camera);
        const w = this.cfg.container.clientWidth;
        const h = this.cfg.container.clientHeight;
        return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h };
    }
    updateZPositions() {
        const side = this.cfg.zSide === "right" ? 1 : -1;
        const xLocal = 2.10 * side;
        for (let i = 0; i < this.layers.length; i++) {
            const local = new THREE.Vector3(xLocal, this.layers[i].position.y + 0.06, 0);
            const world = this.stackGroup.localToWorld(local);
            const p = this.projectToScreen(world);
            this.zEls[i].style.top = `${p.y}px`;
            if (this.cfg.zSide === "left") {
                this.zEls[i].style.left = "18px";
                this.zEls[i].style.right = "";
            }
            else {
                this.zEls[i].style.right = (this.cfg.overviewZRight ?? 18) + "px";
                this.zEls[i].style.left = "";
            }
        }
    }
    tick = () => {
        if (this.pass66DomPresenterPaused || pass66CardStackStoragePaused()) {
            this.raf = 0;
            return;
        }
        this.raf = requestAnimationFrame(this.tick);
        const dt = Math.min(0.05, this.clock.getDelta());
        const t = this.clock.getElapsedTime();
        if ((this.metricsFrame++ & 15) === 0) {
            try {
                this.refreshLabelMetrics(false);
            }
            catch { }
        }
        for (let i = 0; i < this.layers.length; i++) {
            const m = this.layers[i].material;
            m.emissiveIntensity = 0.12 + 0.08 + 0.04 * Math.sin(t * 1.35 + i * 0.55);
            const neon = this.layers[i].userData.__neon;
            if (neon) {
                const k = THREE.MathUtils.clamp(m.emissiveIntensity * 2.4, 0.0, 1.0);
                neon.rimMat.opacity = 0.11 + 0.12 * k;
                neon.edgeMat.opacity = 0.55 + 0.35 * k;
                neon.topMat.opacity = 0.06 + 0.07 * k;
                neon.underMat.opacity = 0.04 + 0.05 * k;
            }
        }
        if (this.phase === "entering")
            this.updateEnter(dt);
        else if (this.phase === "exiting")
            this.updateExit(dt);
        this.updateAnchorsAndConnectors(false);
        this.updateZPositions();
        if (!this.externalWebGL)
            this.renderer.render(this.scene, this.camera);
        this.labelRenderer.render(this.scene, this.camera);
    };
    updateEnter(dt) {
        this.phaseTime += dt;
        const stagger = this.cfg.enterStaggerSec;
        const riseDur = this.cfg.riseDurationSec;
        const labelDur = this.cfg.labelInDurationSec;
        let allDone = true;
        for (let idx = this.layers.length - 1; idx >= 0; idx--) {
            const order = (this.layers.length - 1 - idx);
            const start = order * stagger;
            const local = this.phaseTime - start;
            const riseT = clamp01(local / riseDur);
            const riseE = easeInOutCubic(riseT);
            this.layers[idx].position.y = THREE.MathUtils.lerp(this.layerStartY[idx], this.layerTargetY[idx], riseE);
            const revealStart = start + riseDur * 0.40;
            const revealT = clamp01((this.phaseTime - revealStart) / labelDur);
            const revealE = easeOutCubic(revealT);
            this.setConnectorAlpha(idx, revealE);
            this.setLineDraw(idx, revealE);
            this.setLabelAlpha(idx, revealE);
            const typeStart = revealStart + labelDur * 0.55;
            if (this.phaseTime >= typeStart && this.labelEls[idx].dataset["typingStarted"] !== "1") {
                this.labelEls[idx].dataset["typingStarted"] = "1";
                if (this.cfg.labelTextEnabled)
                    this.labelTW[idx].start(this.cfg.overviewCaptions?.[idx] ?? this.specs[idx].label, this.cfg.typeSpeedCps);
                this.zTW[idx].start(this.specs[idx].zText, this.cfg.typeSpeedCps);
            }
            if (this.cfg.labelTextEnabled && this.labelEls[idx].dataset["typingStarted"] === "1") {
                const tEl = this.labelEls[idx].querySelector(".t");
                if (tEl)
                    tEl.textContent = this.labelTW[idx].update(dt);
            }
            if (this.labelEls[idx].dataset["typingStarted"] === "1") {
                this.zEls[idx].textContent = this.zTW[idx].update(dt);
            }
            const done = riseT >= 1 &&
                revealT >= 1 &&
                (this.cfg.labelTextEnabled ? this.labelTW[idx].isDone() : true) &&
                this.zTW[idx].isDone();
            if (!done)
                allDone = false;
        }
        if (allDone) {
            this.phase = "shown";
            this.phaseTime = 0;
        }
    }
    updateExit(dt) {
        this.phaseTime += dt;
        const stagger = this.cfg.enterStaggerSec;
        const riseDur = this.cfg.riseDurationSec;
        const labelDur = this.cfg.labelInDurationSec;
        let allDone = true;
        for (let i = 0; i < this.layers.length; i++) {
            const start = i * stagger;
            const hideT = clamp01((this.phaseTime - start) / labelDur);
            const hideE = 1 - easeOutCubic(hideT);
            this.setLabelAlpha(i, hideE);
            this.setConnectorAlpha(i, hideE);
            this.setLineDraw(i, hideE);
            if (hideT > 0.35) {
                const tEl = this.labelEls[i].querySelector(".t");
                if (tEl)
                    tEl.textContent = "";
                this.zEls[i].textContent = "";
            }
            const collapseStart = start + labelDur * 0.55;
            const collapseT = clamp01((this.phaseTime - collapseStart) / riseDur);
            const collapseE = easeInOutCubic(collapseT);
            this.layers[i].position.y = THREE.MathUtils.lerp(this.layerTargetY[i], this.layerStartY[i], collapseE);
            const done = hideT >= 1 && collapseT >= 1;
            if (!done)
                allDone = false;
        }
        if (allDone) {
            this.phase = "idle";
            this.phaseTime = 0;
            for (let i = 0; i < this.layers.length; i++) {
                this.layers[i].position.y = this.layerStartY[i];
                this.setLabelAlpha(i, 0);
                this.setConnectorAlpha(i, 0);
                this.setLineDraw(i, 0);
            }
        }
    }
}
