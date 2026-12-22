import { resolveAnimatedLabelEdge } from "./web/system-overview/SystemOverviewConnectors.js?v=overview-12";
import { resolveOverviewSpacing } from "./web/system-overview/SystemOverviewLayout.js?v=overview-11.1";
import { getDOMPresenterEventOwner, getDOMPresenterPauseResumeDetail, isOfficialDOMPresenterPauseResumeEvent, reportBlockedDOMPresenterPauseResumeEvent } from './DOMPresenterEventGuard.js';
// DomStackStorage.ts
// Standalone “DOM Stack” visual for JamOS System Overview.
// Three.js + TypeScript + CSS2D labels. Provides enter()/exit() stack animations.
import * as THREE from "three";
import { CSS2DRenderer, CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
const PASS66_DOM_STACK_STORAGE_OWNER = 'dom-dom-stack-storage';
function pass66DomStackStoragePaused() { try {
    return window.__jamosPass51?.isDOMPresenterPaused?.(PASS66_DOM_STACK_STORAGE_OWNER) === true || window.__jamosBrowserAnimationGate?.isOwnerPaused?.(PASS66_DOM_STACK_STORAGE_OWNER) === true || window.__jamosPass51?.isDOMPresenterPaused?.('dom-storage-visuals') === true;
}
catch { } return false; }
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function easeOutCubic(t) { t = clamp01(t); return 1 - Math.pow(1 - t, 3); }
function easeInOutCubic(t) {
    t = clamp01(t);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
function makeHiDPICanvas(size) {
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    return c;
}
function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
}
function makeIconTexture(kind, color = "#ffffff") {
    const size = 256;
    const canvas = makeHiDPICanvas(size);
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, size, size);
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    const cx = size * 0.5;
    const cy = size * 0.5;
    switch (kind) {
        case "pointer": {
            ctx.beginPath();
            ctx.moveTo(cx - 35, cy - 55);
            ctx.lineTo(cx + 70, cy);
            ctx.lineTo(cx + 10, cy + 10);
            ctx.lineTo(cx + 25, cy + 70);
            ctx.lineTo(cx - 5, cy + 25);
            ctx.lineTo(cx - 35, cy + 55);
            ctx.closePath();
            ctx.stroke();
            break;
        }
        case "code": {
            ctx.beginPath();
            ctx.moveTo(cx - 70, cy);
            ctx.lineTo(cx - 25, cy - 45);
            ctx.moveTo(cx - 70, cy);
            ctx.lineTo(cx - 25, cy + 45);
            ctx.moveTo(cx + 70, cy);
            ctx.lineTo(cx + 25, cy - 45);
            ctx.moveTo(cx + 70, cy);
            ctx.lineTo(cx + 25, cy + 45);
            ctx.moveTo(cx - 10, cy + 60);
            ctx.lineTo(cx + 10, cy - 60);
            ctx.stroke();
            break;
        }
        case "nodes": {
            const r = 14;
            const p1 = new THREE.Vector2(cx - 55, cy + 20);
            const p2 = new THREE.Vector2(cx, cy - 40);
            const p3 = new THREE.Vector2(cx + 55, cy + 20);
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.lineTo(p3.x, p3.y);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(p1.x, p1.y, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(p2.x, p2.y, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(p3.x, p3.y, r, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case "chat": {
            const w = 120, h = 85, rx = 22;
            const x = cx - w * 0.5, y = cy - h * 0.5;
            roundRectPath(ctx, x, y, w, h, rx);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(cx - 20, y + h);
            ctx.lineTo(cx - 55, y + h + 28);
            ctx.lineTo(cx - 5, y + h - 5);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(cx - 25, cy, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(cx, cy, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(cx + 25, cy, 10, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case "cube": {
            const s = 70;
            const x = cx - s * 0.5;
            const y = cy - s * 0.5;
            ctx.strokeRect(x, y, s, s);
            ctx.strokeRect(x + 18, y - 18, s, s);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + 18, y - 18);
            ctx.moveTo(x + s, y);
            ctx.lineTo(x + s + 18, y - 18);
            ctx.moveTo(x, y + s);
            ctx.lineTo(x + 18, y + s - 18);
            ctx.moveTo(x + s, y + s);
            ctx.lineTo(x + s + 18, y + s - 18);
            ctx.stroke();
            break;
        }
        case "audio": {
            ctx.lineWidth = 12;
            ctx.beginPath();
            const left = cx - 90;
            const right = cx + 90;
            const mid = cy + 10;
            for (let i = 0; i <= 12; i++) {
                const t = i / 12;
                const x = left + (right - left) * t;
                const amp = Math.sin(t * Math.PI * 4) * 25 + Math.sin(t * Math.PI * 10) * 10;
                const y = mid - amp;
                if (i === 0)
                    ctx.moveTo(x, y);
                else
                    ctx.lineTo(x, y);
            }
            ctx.stroke();
            break;
        }
        case "state": {
            ctx.lineWidth = 10;
            ctx.beginPath();
            ctx.ellipse(cx, cy - 25, 70, 24, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(cx, cy + 5, 70, 24, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(cx, cy + 35, 70, 24, 0, 0, Math.PI * 2);
            ctx.stroke();
            break;
        }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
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
export class DomStackStorage {
    cfg;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    labelRenderer = new CSS2DRenderer();
    // Internal wrapper that clips ONLY the WebGL canvas to rounded corners,
    // allowing CSS2D labels + z-index text to overflow without being cut off by the frame.
    webglClipEl = null;
    prevContainerOverflow = "";
    prevContainerPosition = "";
    // When true, this instance does NOT draw its own WebGL canvas; the controller composites it into a shared canvas.
    // CSS2D labels still render normally.
    externalWebGL = false;
    root = new THREE.Group();
    stackGroup = new THREE.Group();
    lineGroup = new THREE.Group();
    labelGroup = new THREE.Group();
    zGuideGroup = new THREE.Group();
    stackPivot = new THREE.Group();
    clock = new THREE.Clock();
    raf = 0;
    pass66DomPresenterPaused = false;
    pass66DomPresenterPauseBound = (e) => { if (!isOfficialDOMPresenterPauseResumeEvent(e)) {
        reportBlockedDOMPresenterPauseResumeEvent('pause', e);
        return;
    } const d = getDOMPresenterPauseResumeDetail(e); const eventOwner = getDOMPresenterEventOwner(e); if (eventOwner === PASS66_DOM_STACK_STORAGE_OWNER || eventOwner === 'dom-storage-visuals')
        this.setPass66DOMPresenterPaused(true, String(d.reason ?? 'pause-event')); };
    pass66DomPresenterResumeBound = (e) => { if (!isOfficialDOMPresenterPauseResumeEvent(e)) {
        reportBlockedDOMPresenterPauseResumeEvent('resume', e);
        return;
    } const d = getDOMPresenterPauseResumeDetail(e); const eventOwner = getDOMPresenterEventOwner(e); if (eventOwner === PASS66_DOM_STACK_STORAGE_OWNER || eventOwner === 'dom-storage-visuals')
        this.setPass66DOMPresenterPaused(false, String(d.reason ?? 'resume-event')); };
    _fitBox = new THREE.Box3();
    _fitSphere = new THREE.Sphere();
    _fitTarget = new THREE.Vector3(0, 0.25, 0);
    _baseCamDir = new THREE.Vector3();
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
    labelPxHeights = [];
    labelPxMax = 30;
    metricsFrame = 0;
    _tmp0 = new THREE.Vector3();
    _tmp1 = new THREE.Vector3();
    _tmp2 = new THREE.Vector3();
    _tmp3 = new THREE.Vector3();
    _tmp4 = new THREE.Vector3();
    _tmp5 = new THREE.Vector3();
    _tmpDir = new THREE.Vector3();
    zEls = [];
    zTW = [];
    zTitleEl;
    specs = [
        { color: "#ff7a18", icon: "pointer", label: "Pointer / Keyboard\nEvents", zText: "0.000" },
        { color: "#6a6cff", icon: "code", label: "DOM Elements", zText: "0.020" },
        { color: "#ff2bd6", icon: "nodes", label: "Accessibility Tree", zText: "0.020" },
        { color: "#ffb000", icon: "chat", label: "Overlay Divs / Tooltips\nSpeech Queue", zText: "0.030" },
        { color: "#2eff64", icon: "cube", label: "Three.js Canvas", zText: "0.000" },
        { color: "#37b7ff", icon: "audio", label: "WebAudio", zText: "-0.050" },
        { color: "#21d3ff", icon: "state", label: "State Store", zText: "-0.050" },
    ];
    constructor(cfg) {
        this.cfg = {
            container: cfg.container,
            mirrored: cfg.mirrored ?? false,
            showZGuides: cfg.showZGuides ?? true,
            labelSide: cfg.labelSide ?? "right",
            labelTextEnabled: cfg.labelTextEnabled ?? true,
            enterStaggerSec: cfg.enterStaggerSec ?? 0.18,
            riseDurationSec: cfg.riseDurationSec ?? 0.55,
            labelInDurationSec: cfg.labelInDurationSec ?? 0.35,
            typeSpeedCps: cfg.typeSpeedCps ?? 42,
            // Tuned to match the reference stack perspective:
            // - slightly more yaw (see the slab's side face)
            // - tiny forward pitch (top faces read clearly)
            // - tiny roll (keeps the stack feeling "locked" to the base)
            // Locked “reference diagram” perspective (match the stacked-layer mock)
            // Camera-corrected “mock” perspective (upright stack, subtle depth)
            yawRad: cfg.yawRad ?? (((cfg.labelSide ?? "right") === "right") ? 0.62 : -0.62),
            pitchRad: cfg.pitchRad ?? 0.11,
            rollRad: cfg.rollRad ?? 0.00,
            frontCorner: cfg.frontCorner ?? true,
            cornerXPad: cfg.cornerXPad ?? 0.030,
            cornerZPad: cfg.cornerZPad ?? 0.030,
            // Fit defaults tuned to preserve perspective (avoid "flattening" from overly-far camera).
            fitToView: cfg.fitToView ?? true,
            fitMode: cfg.fitMode ?? "box",
            // IMPORTANT: keep camera fit based on 3D stack only.
            // UI pads tend to push the camera back (flattening perspective).
            fitIncludeUiPads: cfg.fitIncludeUiPads ?? false,
            fitPadding: cfg.fitPadding ?? 1.02,
            fitBiasX: cfg.fitBiasX ?? 0.00,
            fitBiasY: cfg.fitBiasY ?? 0.00,
            // A slightly wider FOV matches the reference while keeping the stack readable.
            cameraFov: cfg.cameraFov ?? 40,
            cameraPos: cfg.cameraPos ?? new THREE.Vector3(0.00, 1.60, 3.55),
            target: cfg.target ?? new THREE.Vector3(0, 0.62, 0),
            // UI safety defaults
            useInternalClipWrapper: cfg.useInternalClipWrapper ?? true,
            forceContainerOverflowVisible: cfg.forceContainerOverflowVisible ?? true,
            labelColumnOffset: cfg.labelColumnOffset ?? 0.22,
            stackScale: cfg.stackScale ?? 1.0,
            labelStackOffsetX: cfg.labelStackOffsetX ?? 0,
            stackOffsetX: cfg.stackOffsetX ?? 0.0,
            stackOffsetY: cfg.stackOffsetY ?? 0.0,
        };
        this.scene.background = null;
        this.scene.add(this.root);
        this.root.add(this.stackPivot, this.labelGroup, this.zGuideGroup);
        this.stackPivot.add(this.stackGroup, this.lineGroup);
        this.applyFacing();
        this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.labelRenderer.domElement.style.position = "absolute";
        this.labelRenderer.domElement.style.top = "0";
        this.labelRenderer.domElement.style.left = "0";
        this.labelRenderer.domElement.style.pointerEvents = "auto";
        this.labelRenderer.domElement.style.width = "100%";
        this.labelRenderer.domElement.style.height = "100%";
        // Keep previous container styling so we can restore on destroy().
        this.prevContainerPosition = this.cfg.container.style.position;
        this.prevContainerOverflow = this.cfg.container.style.overflow;
        if (!this.cfg.container.style.position)
            this.cfg.container.style.position = "relative";
        if (this.cfg.forceContainerOverflowVisible)
            this.cfg.container.style.overflow = "visible";
        // Clip ONLY the WebGL canvas (rounded-frame safe) and allow labels to overflow without being cut off.
        if (this.cfg.useInternalClipWrapper) {
            this.webglClipEl = document.createElement("div");
            this.webglClipEl.className = "domstack-webgl-clip";
            // Inline styles as a safe fallback (CSS is also injected in injectCSS()).
            this.webglClipEl.style.position = "absolute";
            this.webglClipEl.style.inset = "0";
            this.webglClipEl.style.overflow = "hidden";
            this.webglClipEl.style.borderRadius = "inherit";
            this.cfg.container.appendChild(this.webglClipEl);
            this.webglClipEl.appendChild(this.renderer.domElement);
        }
        else {
            this.cfg.container.appendChild(this.renderer.domElement);
        }
        this.renderer.domElement.style.width = "100%";
        this.renderer.domElement.style.height = "100%";
        this.renderer.domElement.style.display = this.externalWebGL ? "none" : "block";
        this.labelRenderer.domElement.classList.add("domstack-label-layer");
        this.labelRenderer.domElement.style.overflow = "visible";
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
        this.zTitleEl = document.createElement("div");
        this.zTitleEl.className = "domstack-z-title";
        this.zTitleEl.textContent = "Z-INDEX";
        this.cfg.container.appendChild(this.zTitleEl);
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
        // Keep the stack sized to its container even while the overlay animates.
        try {
            this.ro = new ResizeObserver(() => {
                if (this.resizeRaf !== null)
                    return;
                this.resizeRaf = requestAnimationFrame(() => {
                    this.resizeRaf = null;
                    if (this.pass66DomPresenterPaused || pass66DomStackStoragePaused())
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
                console.debug('[DOMPresenterPause] DomStackStorage canceled RAF', { reason });
            }
            catch { }
        }
        else if (!pass66DomStackStoragePaused()) {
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
        // Remove internal clip wrapper (if used).
        try {
            if (this.webglClipEl && this.webglClipEl.parentElement) {
                this.webglClipEl.parentElement.removeChild(this.webglClipEl);
            }
        }
        catch { }
        this.webglClipEl = null;
        // Remove canvases.
        try {
            this.cfg.container.removeChild(this.renderer.domElement);
        }
        catch { }
        try {
            this.cfg.container.removeChild(this.labelRenderer.domElement);
        }
        catch { }
        // Restore container styles we may have overridden.
        try {
            this.cfg.container.style.overflow = this.prevContainerOverflow;
        }
        catch { }
        try {
            this.cfg.container.style.position = this.prevContainerPosition;
        }
        catch { }
        try {
            this.cfg.container.removeChild(this.zTitleEl);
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
            this.labelEls[i].textContent = "";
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
    setMirrored(v) {
        this.cfg.mirrored = v;
        this.applyMirror();
        this.applyFacing();
    }
    // ───────────────────────────────────────────────────────────
    // Expose scene/camera for shared-canvas compositing (Option B).
    getScene() { return this.scene; }
    getCamera() { return this.camera; }
    // In shared-canvas mode, hide our internal WebGL canvas and skip WebGL renders inside tick().
    // CSS2D labels remain active so pills/connectors still work.
    setExternalWebGLRender(on) {
        this.externalWebGL = !!on;
        try {
            this.renderer.domElement.style.display = on ? "none" : "block";
        }
        catch { }
    }
    injectCSS() {
        const id = "domstack-storage-css";
        const style = document.getElementById(id) ?? document.createElement("style");
        style.id = id;
        style.textContent = `
      .domstack-webgl-clip{
        position:absolute;
        inset:0;
        overflow:hidden;
        border-radius: inherit;
        /* Helps Safari avoid clipping artifacts with translucent canvases */
        -webkit-mask-image: -webkit-radial-gradient(white, black);
      }

      .domstack-label-layer{
        position:absolute;
        inset:0;
        overflow: visible;
      }

      .domstack-pill-wrap{
        pointer-events:none;
        will-change: transform;
      }
      .domstack-pill {
        display:inline-flex;
        align-items:center;
        justify-content:center;
        min-width: clamp(104px, 12.5vw, 168px);
        max-width: none;
        height: clamp(26px, 3.6vh, 34px);
        padding: 0 clamp(8px, 1.0vw, 12px);
        border-radius:999px;
        border:1.5px solid rgba(255,255,255,0.14);
        background: rgba(0,0,0,0.18);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        box-shadow: 0 0 20px rgba(0,0,0,0.45);
        color: rgba(255,255,255,0.95);
        font: 800 clamp(9px, 0.85vw, 12px)/1.05 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
        letter-spacing: 0.2px;
        white-space: pre-line;
        text-align: center;
        transform-origin: left center;
        will-change: transform, opacity, filter;
        pointer-events:auto;
      }
.domstack-pill.blank { color: transparent; }

      .domstack-z-title {
        position:absolute;
        left: clamp(12px, 1.2vw, 18px);
        top: clamp(56px, 5.8vh, 88px);
        font: 800 clamp(10px, 0.85vw, 12px)/1 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
        letter-spacing: 1.4px;
        color: rgba(255,255,255,0.85);
        user-select:none;
        pointer-events:none;
      }

      .domstack-z-item {
        position:absolute;
        left: clamp(12px, 1.2vw, 18px);
        transform: translateY(-50%);
        font: 800 clamp(10px, 0.9vw, 13px)/1 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
        letter-spacing: 0.6px;
        text-shadow: 0 0 14px rgba(0,0,0,0.75);
        user-select:none;
        pointer-events:none;
        opacity: 0.95;
      }
    `;
        if (!style.parentElement)
            document.head.appendChild(style);
    }
    makePlatformMesh(w, h, d, glowColor, emissive) {
        const glow = new THREE.Color(glowColor);
        // Rounded "glass plate" (thin, edge-lit) to better match the mock.
        const radius = THREE.MathUtils.clamp(Math.min(w, h) * 0.16, 0.03, 0.12);
        const segs = 6;
        const geo = new RoundedBoxGeometry(w, d, h, segs, radius);
        const mat = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color("#061427"),
            transparent: true,
            opacity: 0.44,
            roughness: 0.18,
            metalness: 0.0,
            transmission: 0.62,
            thickness: 0.6,
            ior: 1.35,
            emissive: glow,
            emissiveIntensity: emissive,
        });
        const mesh = new THREE.Mesh(geo, mat);
        // Additive rim shell (keeps glow edge-driven instead of filling the whole slab).
        const rimGeo = new RoundedBoxGeometry(w * 1.012, d * 1.06, h * 1.012, segs, radius * 1.02);
        const rimMat = new THREE.MeshBasicMaterial({
            color: glow,
            transparent: true,
            opacity: 0.16,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            depthTest: true,
        });
        const rim = new THREE.Mesh(rimGeo, rimMat);
        rim.renderOrder = 3;
        mesh.add(rim);
        // Crisp edge lines.
        const edgeMat = new THREE.LineBasicMaterial({
            color: glow,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            depthTest: true,
        });
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(rimGeo, 14), edgeMat);
        edges.renderOrder = 4;
        mesh.add(edges);
        // Soft top-glow (very subtle).
        const topGlow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.06, h * 1.06), new THREE.MeshBasicMaterial({
            color: glow,
            transparent: true,
            opacity: 0.09,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        }));
        topGlow.rotation.x = -Math.PI * 0.5;
        topGlow.position.y = d * 0.51;
        topGlow.renderOrder = 2;
        mesh.add(topGlow);
        // Subtle under-glow for depth separation from the background.
        const underGlow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.12, h * 1.12), new THREE.MeshBasicMaterial({
            color: glow,
            transparent: true,
            opacity: 0.055,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        }));
        underGlow.rotation.x = -Math.PI * 0.5;
        underGlow.position.y = -d * 0.51;
        underGlow.renderOrder = 1;
        mesh.add(underGlow);
        // Store refs for optional pulsing.
        mesh.userData.__neon = { rimMat, edgeMat, topMat: topGlow.material, underMat: underGlow.material };
        return mesh;
    }
    build() {
        // Pedestal: thicker fused “tower” blocks (no separation) like the mock.
        const pedestalGlow = "#36baff";
        const pedestal = new THREE.Group();
        this.stackGroup.add(pedestal);
        // IMPORTANT: RoundedBoxGeometry signature we use is (xWidth, yThickness, zDepth).
        // The original version accidentally used the zDepth value to stack blocks vertically.
        // This produced a subtly "wrong" tower silhouette and camera fit (flattened perspective).
        // Below we keep naming explicit: x = width, z = depth, t = thickness.
        const blocks = [
            { x: 1.78, z: 1.52, t: 0.32, e: 0.075 },
            { x: 1.60, z: 1.38, t: 0.30, e: 0.075 },
            { x: 1.42, z: 1.24, t: 0.28, e: 0.075 },
            { x: 1.26, z: 1.10, t: 0.26, e: 0.075 },
            { x: 1.12, z: 0.98, t: 0.24, e: 0.075 },
        ];
        let y = -1.06;
        for (let i = 0; i < blocks.length; i++) {
            const b = blocks[i];
            const m = this.makePlatformMesh(b.x, b.z, b.t, pedestalGlow, b.e);
            m.position.set(0, y + b.t * 0.5, 0);
            m.userData.__plateW = b.x;
            m.userData.__plateZ = b.z;
            m.userData.__plateT = b.t;
            pedestal.add(m);
            // Slight overlap to remove “gaps” visually.
            //y += b.t * 0.92;
        }
        // A subtle top “puck” (anchor) like the mock’s small node.
        const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.08, 56), new THREE.MeshStandardMaterial({
            color: new THREE.Color("#0a1a33"),
            metalness: 0.15,
            roughness: 0.30,
            emissive: new THREE.Color("#20b0ff"),
            emissiveIntensity: 0.32,
        }));
        puck.position.set(0, y + 0.08, 0);
        this.stackGroup.add(puck);
        // Main plates (match the reference: near-square footprint, readable thickness, tighter stack).
        const plateW = 1.26; // x-width
        const plateZ = 1.08; // z-depth
        const plateT = 0.14; // y-thickness
        const gap = 0.22; // center-to-center spacing
        // Keep plates anchored above the pedestal regardless of thickness tuning.
        const baseY = puck.position.y + 0.24;
        const stackedY = baseY;
        for (let i = 0; i < this.specs.length; i++) {
            const spec = this.specs[i];
            const finalY = baseY + (this.specs.length - 1 - i) * gap;
            const layer = this.makePlatformMesh(plateW, plateZ, plateT, spec.color, 0.15);
            layer.position.set(0, finalY, 0);
            layer.userData.__plateW = plateW;
            layer.userData.__plateZ = plateZ;
            layer.userData.__plateT = plateT;
            this.stackGroup.add(layer);
            this.layers.push(layer);
            this.layerTargetY.push(finalY);
            this.layerStartY.push(stackedY);
            // Top-face icon decal (bigger to read at the new scale).
            const iconTex = makeIconTexture(spec.icon, "#ffffff");
            const icon = new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.40), new THREE.MeshBasicMaterial({ map: iconTex, transparent: true, depthWrite: false }));
            icon.position.set(0, plateT * 0.53, plateZ * 0.10);
            icon.rotation.x = -Math.PI * 0.5;
            icon.renderOrder = 5;
            layer.add(icon);
            // Connector infrastructure (anchor + bullet node parented to the plate so they can’t drift).
            const anchor = new THREE.Object3D();
            layer.add(anchor);
            this.anchors.push(anchor);
            const node = new THREE.Mesh(new THREE.SphereGeometry(0.030, 24, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(spec.color), transparent: true, opacity: 0 }));
            node.renderOrder = 4;
            layer.add(node);
            this.nodes.push(node);
            const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
            const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: new THREE.Color(spec.color), transparent: true, opacity: 0 }));
            this.lineGroup.add(line);
            this.lines.push(line);
            this.lineDraw.push(0);
            // Label pill (keep same size as v1; wrapper so CSS2D doesn't stomp transforms).
            const pillWrap = document.createElement("div");
            pillWrap.className = "domstack-pill-wrap";
            const pill = document.createElement("div");
            pill.className = "domstack-pill";
            if (!this.cfg.labelTextEnabled)
                pill.classList.add("blank");
            pill.textContent = "";
            pill.style.opacity = "0";
            pill.style.transform = "translateX(20px) scale(0.95)";
            pill.style.filter = "blur(1px)";
            pill.style.borderColor = `${spec.color}55`;
            pill.style.boxShadow = `0 0 32px ${spec.color}55, 0 0 10px ${spec.color}33, 0 0 24px rgba(0,0,0,0.45)`;
            pillWrap.appendChild(pill);
            const lo = new CSS2DObject(pillWrap);
            this.labelGroup.add(lo);
            this.labelObjs.push(lo);
            this.labelEls.push(pill);
            this.labelTW.push(new Typewriter());
            const zEl = document.createElement("div");
            zEl.className = "domstack-z-item";
            zEl.style.color = spec.color;
            zEl.textContent = "";
            this.cfg.container.appendChild(zEl);
            this.zEls.push(zEl);
            this.zTW.push(new Typewriter());
        }
        this.applyMirror();
        this.updateAnchorsAndConnectors(true);
        this.buildZGuides();
        this.enter();
    }
    buildZGuides() {
        this.zGuideGroup.clear();
        if (!this.cfg.showZGuides)
            return;
        for (let i = 0; i < this.layers.length; i++) {
            const y = this.layers[i].position.y + 0.06;
            const pts = [new THREE.Vector3(-1.95, y, 0), new THREE.Vector3(-1.10, y, 0)];
            const geo = new THREE.BufferGeometry().setFromPoints(pts);
            const mat = new THREE.LineBasicMaterial({ color: new THREE.Color("#ffffff"), transparent: true, opacity: 0.22 });
            this.zGuideGroup.add(new THREE.Line(geo, mat));
        }
    }
    applyFacing() {
        // Rotate ONLY the 3D stack + connector lines.
        // Keep guides + CSS labels visually “flat” (UI stays crisp).
        const yaw = this.cfg.yawRad;
        const pitch = this.cfg.pitchRad;
        const roll = this.cfg.rollRad;
        this.root.rotation.set(0, 0, 0);
        this.stackPivot.rotation.set(pitch, yaw, roll);
        this.stackPivot.position.x = this.cfg.stackOffsetX;
        this.stackPivot.position.y = this.cfg.stackOffsetY;
        const s = Math.max(0.0001, this.cfg.stackScale);
        // If we're auto-fitting (Option A), scale is handled via camera distance (see fitToViewIfNeeded).
        // In non-fit mode (Option B), we apply true world scaling to the stack pivot.
        this.stackPivot.scale.setScalar(this.cfg.fitToView ? 1.0 : s);
        // Nudge the label column outward WITHOUT biasing the camera fit.
        const side = (this.cfg.labelSide === "right" ? 1 : -1) * (this.cfg.mirrored ? -1 : 1);
        this.labelGroup.position.set(side * this.cfg.labelColumnOffset, 0, 0);
        // Guides remain un-rotated so the Z-axis UI reads correctly.
        this.zGuideGroup.rotation.set(0, 0, 0);
    }
    applyMirror() {
        const mirror = this.cfg.mirrored ? -1 : 1;
        this.stackGroup.scale.x = mirror;
        this.labelGroup.scale.x = mirror;
        this.lineGroup.scale.x = mirror;
    }
    overviewLabelPose = [];
    setLabelAlpha(i, a01) {
        const t = clamp01(a01);
        const el = this.labelEls[i];
        el.style.opacity = `${t}`;
        const dir = (this.cfg.labelSide === "right" ? 1 : -1) * (this.cfg.mirrored ? -1 : 1);
        const x = (1 - t) * 14 * dir;
        const s = 0.84 + 0.16 * t;
        const pose = this.overviewLabelPose[i] ??= {x:0,scale:1};
        pose.x=x; pose.scale=s;
        const blur = (1 - t) * 1.0;
        el.style.transform = `translateX(${x}px) scale(${s})`;
        el.style.filter = `blur(${blur}px)`;
    }
    setConnectorAlpha(i, a01) {
        const t = clamp01(a01);
        this.nodes[i].material.opacity = 0.95 * t;
        this.lines[i].material.opacity = 0.85 * t;
    }
    setLineDraw(i, d01) {
        const d = clamp01(d01);
        this.lineDraw[i] = d;
        const line = this.lines[i];
        const geo = line.geometry;
        const pos = geo.getAttribute("position");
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
        // Read DOM height occasionally (layout read); keep it throttled via metricsFrame in tick().
        let maxH = 0;
        for (let i = 0; i < n; i++) {
            const el = this.labelEls[i];
            // offsetHeight is fast; getBoundingClientRect is more accurate under transforms.
            const h = Math.max(1, Math.round(el.getBoundingClientRect().height || el.offsetHeight || 0));
            this.labelPxHeights[i] = h;
            if (h > maxH)
                maxH = h;
        }
        if (maxH > 0)
            this.labelPxMax = maxH;
    }
    updateAnchorsAndConnectors(force = false) {
        const n = this.layers.length;
        if (n === 0)
            return;
        // Keep label metrics fresh (but do not do layout reads every frame unless forced).
        if (force || this.labelPxHeights.length !== n)
            this.refreshLabelMetrics(true);
        const viewW = Math.max(1, this.cfg.container.clientWidth);
        const viewH = Math.max(1, this.cfg.container.clientHeight);
        // Local side for attaching bullets to plates (accounts for mirroring).
        const sideLocal = (this.cfg.labelSide === "right" ? 1 : -1) * (this.cfg.mirrored ? -1 : 1);
        const padX = this.cfg.cornerXPad;
        const padZ = this.cfg.cornerZPad;
        // Screen-rail: X anchored to the projected FRAME border of the 3D stack (so it moves with the stack),
        // then shifted by labelStackOffsetX (px). This matches the mock: labels hug the visible stack edge.
        //
        // IMPORTANT: we intentionally compute the border in SCREEN space (projected pixels), not a constant NDC,
        // otherwise the rail won't track the stack when the camera fit bias / layout changes.
        this._fitBox.setFromObject(this.stackGroup);
        const bmin = this._fitBox.min;
        const bmax = this._fitBox.max;
        let frameMinXPx = Number.POSITIVE_INFINITY;
        let frameMaxXPx = Number.NEGATIVE_INFINITY;
        // Project the 8 AABB corners to screen to estimate the visible "frame" border.
        // (Cheap + stable for this small scene; avoids per-mesh bounds.)
        const projX = (x, y, z) => {
            this._tmp0.set(x, y, z).project(this.camera);
            return (this._tmp0.x * 0.5 + 0.5) * viewW;
        };
        const x0 = projX(bmin.x, bmin.y, bmin.z);
        frameMinXPx = Math.min(frameMinXPx, x0);
        frameMaxXPx = Math.max(frameMaxXPx, x0);
        const x1 = projX(bmin.x, bmin.y, bmax.z);
        frameMinXPx = Math.min(frameMinXPx, x1);
        frameMaxXPx = Math.max(frameMaxXPx, x1);
        const x2 = projX(bmin.x, bmax.y, bmin.z);
        frameMinXPx = Math.min(frameMinXPx, x2);
        frameMaxXPx = Math.max(frameMaxXPx, x2);
        const x3 = projX(bmin.x, bmax.y, bmax.z);
        frameMinXPx = Math.min(frameMinXPx, x3);
        frameMaxXPx = Math.max(frameMaxXPx, x3);
        const x4 = projX(bmax.x, bmin.y, bmin.z);
        frameMinXPx = Math.min(frameMinXPx, x4);
        frameMaxXPx = Math.max(frameMaxXPx, x4);
        const x5 = projX(bmax.x, bmin.y, bmax.z);
        frameMinXPx = Math.min(frameMinXPx, x5);
        frameMaxXPx = Math.max(frameMaxXPx, x5);
        const x6 = projX(bmax.x, bmax.y, bmin.z);
        frameMinXPx = Math.min(frameMinXPx, x6);
        frameMaxXPx = Math.max(frameMaxXPx, x6);
        const x7 = projX(bmax.x, bmax.y, bmax.z);
        frameMinXPx = Math.min(frameMinXPx, x7);
        frameMaxXPx = Math.max(frameMaxXPx, x7);
        if (!Number.isFinite(frameMinXPx) || !Number.isFinite(frameMaxXPx)) {
            frameMinXPx = 0;
            frameMaxXPx = viewW;
        }
        const baseRailPxX = (this.cfg.labelSide === "right") ? frameMaxXPx : frameMinXPx;
        const railPxX = this.cfg.overviewRailFraction * viewW || (baseRailPxX + (Number.isFinite(this.cfg.labelStackOffsetX) ? Number(this.cfg.labelStackOffsetX) : 0));
        const railNdcX = THREE.MathUtils.clamp((railPxX / Math.max(1, viewW)) * 2 - 1, -0.98, 0.98);
        // Desired label Y in PIXELS (blend projected Y with uniform spacing to match the mock).
        const desiredYPx = new Array(n);
        const anchorNdcZ = new Array(n);
        const autoTop = Math.round(viewH * 0.18);
        const autoBot = Math.round(viewH * 0.12);
        const topMarginPx = autoTop;
        const botMarginPx = autoBot;
        const uniformBlend = this.cfg.overviewSlots ? 1 : .90;
        // Pass A: compute anchor positions + desired label Y.
        for (let i = 0; i < n; i++) {
            const layer = this.layers[i];
            const plateW = layer.userData.__plateW ?? 1.0;
            const plateZ = layer.userData.__plateZ ?? layer.userData.__plateH ?? 0.34;
            const axL = (plateW * 0.50 + padX) * sideLocal;
            const azL = this.cfg.frontCorner ? (plateZ * 0.50 - padZ) : 0;
            // Anchor + bullet (layer-local).
            this.anchors[i].position.set(axL, 0, azL);
            this.nodes[i].position.set(axL, 0, azL);
            // Anchor world + projection for baseline desired Y and depth.
            this.anchors[i].getWorldPosition(this._tmp0);
            this._tmp1.copy(this._tmp0).project(this.camera);
            anchorNdcZ[i] = THREE.MathUtils.clamp(this._tmp1.z, -0.99, 0.99);
            const projYpx = (-this._tmp1.y * 0.5 + 0.5) * viewH;
            // Uniform distribution top->bottom (stable "list" feel like the mock).
            const t = (n <= 1) ? 0 : (i / (n - 1));
            const uniformYpx = (this.cfg.overviewSlots?.[i] * viewH) || (topMarginPx + t * Math.max(1, (viewH - topMarginPx - botMarginPx)));
            desiredYPx[i] = projYpx * (1 - uniformBlend) + uniformYpx * uniformBlend;
        }
        // Collision resolve in PIXELS (stable with CSS sizing).
        const paddingPx = 10;
        const heightsPx = (this.labelPxHeights.length === n)
            ? this.labelPxHeights
            : new Array(n).fill(Math.max(18, this.labelPxMax || 30));
        const idx = new Array(n);
        for (let i = 0; i < n; i++)
            idx[i] = i;
        idx.sort((a, b) => desiredYPx[a] - desiredYPx[b]); // top-to-bottom in screen space
        const yAdjPx = desiredYPx.slice();
        // Forward pass (top to bottom)
        let prevY = Number.NEGATIVE_INFINITY;
        for (let k = 0; k < n; k++) {
            const i = idx[k];
            let y = yAdjPx[i];
            if (prevY !== Number.NEGATIVE_INFINITY) {
                const prevIdx = idx[k - 1];
                const reqGap = (heightsPx[prevIdx] + heightsPx[i]) * 0.5 + paddingPx;
                y = Math.max(y, prevY + reqGap);
            }
            yAdjPx[i] = y;
            prevY = y;
        }
        // Elbow segment direction in camera-space (keeps connectors readable).
        const elbowSign = (this.cfg.labelSide === "left") ? 1 : -1;
        this._tmpDir.set(1, 0, 0).applyQuaternion(this.camera.quaternion).multiplyScalar(0.16 * elbowSign);
        // Pass B: position labels on the rail + update connector polylines.
        for (let i = 0; i < n; i++) {
            // Re-fetch anchor world (cheap; ensures correctness during animation).
            this.anchors[i].getWorldPosition(this._tmp0); // anchorWorld
            // Rail pixel Y -> NDC Y
            const ndcY = 1 - (yAdjPx[i] / viewH) * 2;
            const ndcZ = anchorNdcZ[i];
            // Label world position at the anchor depth.
            this._tmp2.set(railNdcX, ndcY, ndcZ).unproject(this.camera); // labelWorld
            this._tmp3.copy(this._tmp2);
            // Apply to CSS2D label object (labelGroup local).
            this._tmp4.copy(this._tmp3);
            this.labelGroup.worldToLocal(this._tmp4);
            this.labelObjs[i].position.copy(this._tmp4);
            switch (this.cfg.overviewRailFraction) {
                case undefined: break;
                default:
                    this._tmp3.set((resolveAnimatedLabelEdge(railPxX,this.cfg.overviewLabelWidth ?? 0,-1,this.overviewLabelPose[i]?.x ?? 0,this.overviewLabelPose[i]?.scale ?? 1))/viewW*2-1,ndcY,ndcZ).unproject(this.camera);
            }
            // Connector polyline: p0 label edge -> p1 elbow -> p2 anchorWorld
            const p0w = this._tmp3;
            const p1w = this._tmp5.copy(p0w).add(this._tmpDir);
            switch (this.cfg.overviewElbowFraction) {
                case undefined: break;
                default: p1w.set(this.cfg.overviewElbowFraction*2-1,ndcY,ndcZ).unproject(this.camera);
            }
            const p2w = this._tmp0;
            const p0 = this._tmp1.copy(p0w);
            this.lineGroup.worldToLocal(p0);
            const p1 = this._tmp2.copy(p1w);
            this.lineGroup.worldToLocal(p1);
            const p2 = this._tmp4.copy(p2w);
            this.lineGroup.worldToLocal(p2);
            const geo = this.lines[i].geometry;
            const pos = geo.getAttribute("position");
            pos.setXYZ(0, p0.x, p0.y, p0.z);
            pos.setXYZ(1, p1.x, p1.y, p1.z);
            pos.setXYZ(2, p2.x, p2.y, p2.z);
            pos.needsUpdate = true;
            this.setLineDraw(i, this.lineDraw[i]);
        }
    }
    /* #region Responsive exploded spacing — preserves current animation progress */
    applyOverviewSpacing(nextGap) {
        const pose = resolveOverviewSpacing({
            positions:this.layers.map(layer=>layer.position.y), targets:this.layerTargetY,
            starts:this.layerStartY, previousGap:this.overviewGap ?? .22, nextGap});
        this.layers.forEach((layer,index)=>{layer.position.y=pose.positions[index];});
        this.layerTargetY=pose.targets;
        this.overviewGap=nextGap;
    }
    /* #endregion */
    resize = () => {
        const w = this.cfg.container.clientWidth;
        const h = this.cfg.container.clientHeight;
        this.camera.aspect = w / Math.max(1, h);
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h, false);
        this.renderer.domElement.style.width = "100%";
        this.renderer.domElement.style.height = "100%";
        this.renderer.domElement.style.display = this.externalWebGL ? "none" : "block";
        this.labelRenderer.setSize(w, h);
        this.labelRenderer.domElement.style.width = "100%";
        this.labelRenderer.domElement.style.height = "100%";
        try {
            this.refreshLabelMetrics(true);
        }
        catch { }
        this.fitToViewIfNeeded();
        this.camera.projectionMatrix.elements[8] -= this.cfg.overviewFrameNdcX ?? 0;
        this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    };
    fitToViewIfNeeded() {
        if (!this.cfg.fitToView)
            return;
        // Ensure anchors/lines have up-to-date positions before measuring.
        try {
            this.updateAnchorsAndConnectors(true);
        }
        catch { }
        // Fit only to the actual 3D stack geometry.
        // Note: CSS2D label objects are intentionally excluded from fit bounds.
        const pose = this.layers.map(layer=>layer.position.y);
        this.layers.forEach((layer,index)=>{layer.position.y=this.layerTargetY[index];});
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
        this.layers.forEach((layer,index)=>{layer.position.y=pose[index];});
        this.root.updateMatrixWorld(true);
        if (this.cfg.fitIncludeUiPads) {
            // Reserve extra space for pills + Z guides.
            // Keep these conservative so the camera doesn't get pushed too far (flattening perspective).
            const pillDir = (this.cfg.labelSide === "right") ? 1 : -1;
            const zDir = -pillDir;
            const padPill = 0.62;
            const padZ = 0.90;
            const pillX = (pillDir > 0) ? (this._fitBox.max.x + padPill) : (this._fitBox.min.x - padPill);
            const zX = (zDir > 0) ? (this._fitBox.max.x + padZ) : (this._fitBox.min.x - padZ);
            const y0 = this._fitBox.min.y;
            const y1 = this._fitBox.max.y;
            this._fitBox.expandByPoint(new THREE.Vector3(zX, y0, this._fitBox.min.z));
            this._fitBox.expandByPoint(new THREE.Vector3(zX, y1, this._fitBox.max.z));
            this._fitBox.expandByPoint(new THREE.Vector3(pillX, y0, this._fitBox.min.z));
            this._fitBox.expandByPoint(new THREE.Vector3(pillX, y1, this._fitBox.max.z));
        }
        this._fitBox.expandByScalar(0.08);
        if (this._fitBox.isEmpty())
            return;
        // Center + size.
        const center = this._fitSphere.center;
        const size = this._tmp0;
        this._fitBox.getCenter(center);
        this._fitBox.getSize(size);
        // Bias left/right so the pill side has breathing room inside the column.
        const pillDir = (this.cfg.labelSide === "right") ? 1 : -1;
        center.x += pillDir * this.cfg.fitBiasX;
        center.y -= this.cfg.fitBiasY;
        // Distance required to fit bounds.
        const vFov = THREE.MathUtils.degToRad(this.camera.fov);
        const hFov = 2 * Math.atan(Math.tan(vFov * 0.5) * this.camera.aspect);
        let dist = 1.0;
        if (this.cfg.fitMode === "sphere") {
            this._fitBox.getBoundingSphere(this._fitSphere);
            const radius = Math.max(0.001, this._fitSphere.radius);
            const minFov = Math.min(vFov, hFov);
            dist = (radius / Math.tan(minFov * 0.5));
            // getBoundingSphere overwrites sphere.center; restore our biased box-center.
            this._fitBox.getCenter(center);
            center.x += pillDir * this.cfg.fitBiasX;
            center.y -= this.cfg.fitBiasY;
        }
        else {
            const halfY = Math.max(0.001, size.y * 0.5);
            const halfX = Math.max(0.001, size.x * 0.5);
            const distY = halfY / (Math.tan(vFov * 0.5) * (this.cfg.overviewViewHeight ?? 1));
            const distX = halfX / (Math.tan(hFov * 0.5) * (this.cfg.overviewViewWidth ?? 1));
            dist = Math.max(distX, distY);
            // A tiny depth bias so the far edge doesn't clip at extreme yaw.
            dist *= 1.04;
        }
        dist *= this.cfg.fitPadding;
        // stackScale acts like a view-scale when fitToView is enabled.
        dist /= Math.max(0.0001, this.cfg.stackScale);
        this._fitTarget.copy(center);
        this.camera.position.copy(center).add(this._baseCamDir.clone().multiplyScalar(dist));
        this.camera.lookAt(center);
    }
    projectToScreen(pos) {
        const v = pos.clone().project(this.camera);
        const w = this.cfg.container.clientWidth;
        const h = this.cfg.container.clientHeight;
        return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h };
    }
    updateZPositions() {
        if (!this.cfg.showZGuides)
            return;
        for (let i = 0; i < this.layers.length; i++) {
            // Y only; avoid x-dependence so mirroring can't affect the z-index column.
            const local = new THREE.Vector3(0, this.layers[i].position.y + 0.06, 0);
            const world = this.stackGroup.localToWorld(local);
            const p = this.projectToScreen(world);
            this.zEls[i].style.top = `${p.y}px`;
        }
    }
    tick = () => {
        if (this.pass66DomPresenterPaused || pass66DomStackStoragePaused()) {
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
            m.emissiveIntensity = 0.12 + 0.10 + 0.04 * Math.sin(t * 1.4 + i * 0.7);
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
            const revealStart = start + riseDur * 0.45;
            const revealT = clamp01((this.phaseTime - revealStart) / labelDur);
            const revealE = easeOutCubic(revealT);
            this.setConnectorAlpha(idx, revealE);
            this.setLineDraw(idx, revealE);
            this.setLabelAlpha(idx, revealE);
            const typeStart = revealStart + labelDur * 0.55;
            if (this.phaseTime >= typeStart && this.labelEls[idx].dataset["typingStarted"] !== "1") {
                this.labelEls[idx].dataset["typingStarted"] = "1";
                if (this.cfg.labelTextEnabled)
                    this.labelTW[idx].start(this.specs[idx].label, this.cfg.typeSpeedCps);
                this.zTW[idx].start(this.specs[idx].zText, this.cfg.typeSpeedCps);
            }
            if (this.cfg.labelTextEnabled && this.labelEls[idx].dataset["typingStarted"] === "1") {
                this.labelEls[idx].textContent = this.labelTW[idx].update(dt);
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
                this.labelEls[i].textContent = "";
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
