import * as THREE from "three";
import { applyXRDomVisibility, isXRPresentationMode, onXRPresentationModeChange } from "./XRModeHooks.js";
import { TTSOrbVisualizer } from "./TTSOrbVisualizer.js";
function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
}
function parseZIndex(v) {
    if (!v)
        return Number.NaN;
    const n = Number.parseInt(v, 10);
    return Number.isFinite(n) ? n : Number.NaN;
}
export class TTSOrbCanvasOverlayComponent {
    object3d;
    _mainRenderer;
    _hudLayer;
    _host;
    _canvas;
    _renderer;
    _scene;
    _camera;
    _orb;
    _origin = new THREE.Vector3(0, 0, 0);
    _worldTarget = new THREE.Vector3();
    _tmpNdc = new THREE.Vector3();
    _tmpCam = new THREE.Vector3();
    _tmpCamPos = new THREE.Vector3();
    _screenOffsetX = 0;
    _screenOffsetY = 0;
    _activeTarget = false;
    _hasTarget = false;
    _worldRadius = 0.08;
    _scaleMultiplier = 1.0;
    _visualPreset = "default";
    _maxPixelRatio = 2.0;
    _minCanvasPx = 160;
    _maxCanvasPx = 420;
    _lastCssSize = -1;
    _lastCssLeft = Number.NaN;
    _lastCssTop = Number.NaN;
    _lastDpr = -1;
    _lastHudZ = Number.NaN;
    _disposed = false;
    _xrModeActive = isXRPresentationMode();
    _unbindXRMode = null;
    constructor(mainRenderer, opts) {
        this._unbindXRMode = onXRPresentationModeChange((active) => this._handleXRModeChanged(active));
        this._mainRenderer = mainRenderer;
        this._worldRadius = Number.isFinite(opts?.radius) ? clamp(Number(opts.radius), 0.02, 0.6) : 0.08;
        this._maxPixelRatio = Number.isFinite(opts?.maxPixelRatio)
            ? clamp(Number(opts.maxPixelRatio), 0.75, 3.0)
            : 2.0;
        this._minCanvasPx = Number.isFinite(opts?.minCanvasPx)
            ? clamp(Math.round(Number(opts.minCanvasPx)), 96, 512)
            : 160;
        this._maxCanvasPx = Number.isFinite(opts?.maxCanvasPx)
            ? clamp(Math.round(Number(opts.maxCanvasPx)), this._minCanvasPx, 1024)
            : 420;
        this._injectHudCss();
        this._hudLayer = this._ensureHudLayer();
        // IMPORTANT: keep the orb ABOVE tutorial/agent blur overlays.
        this._refreshHudZIndex();
        const existingHost = document.getElementById("tts-orb-host");
        this._host = existingHost ?? document.createElement("div");
        this._host.id = "tts-orb-host";
        this._host.setAttribute("aria-hidden", "true");
        this._host.classList.add("tts-orb-host");
        this._host.style.display = "none";
        // Intra-HUD stacking only (HUD itself is lifted above tutorial/agent overlays).
        this._host.style.zIndex = String((opts?.zIndex ?? 10) | 0);
        this._host.style.pointerEvents = "none";
        this._host.style.background = "transparent";
        this._host.style.isolation = "isolate";
        this._host.style.contain = "layout style paint size";
        this._host.style.willChange = "transform,width,height";
        // styles.css sets a default offscreen transform for safety; override it here.
        this._host.style.left = "0px";
        this._host.style.top = "0px";
        this._host.style.transform = "translate3d(0px, 0px, 0)";
        if (!this._host.parentElement)
            this._hudLayer.appendChild(this._host);
        else if (this._host.parentElement !== this._hudLayer)
            this._hudLayer.appendChild(this._host);
        // Reuse existing canvas if present; otherwise create a dedicated orb canvas.
        const existingCanvas = this._host.querySelector(":scope > canvas#tts-orb-overlay-canvas");
        if (existingCanvas) {
            this._canvas = existingCanvas;
        }
        else {
            this._canvas = document.createElement("canvas");
            this._canvas.id = "tts-orb-overlay-canvas";
            this._canvas.setAttribute("aria-hidden", "true");
            this._host.appendChild(this._canvas);
        }
        this._canvas.style.position = "absolute";
        this._canvas.style.inset = "0";
        this._canvas.style.width = "100%";
        this._canvas.style.height = "100%";
        this._canvas.style.display = "block";
        this._canvas.style.pointerEvents = "none";
        this._canvas.style.background = "transparent";
        // Helps some browsers avoid weird compositing heuristics on tiny transparent overlays.
        this._canvas.style.transform = "translateZ(0)";
        this._renderer = new THREE.WebGLRenderer({
            canvas: this._canvas,
            antialias: true,
            alpha: true,
            premultipliedAlpha: false,
            powerPreference: "high-performance",
        });
        this._renderer.outputColorSpace = THREE.SRGBColorSpace;
        this._renderer.toneMapping = THREE.NoToneMapping;
        this._renderer.autoClear = true;
        this._renderer.setClearColor(0x000000, 0);
        this._renderer.domElement.style.pointerEvents = "none";
        this._renderer.domElement.style.touchAction = "none";
        this._scene = new THREE.Scene();
        this._camera = new THREE.PerspectiveCamera(45, 1, 0.01, 10);
        this._camera.position.set(0, 0, 2.35);
        this._camera.lookAt(0, 0, 0);
        this._camera.updateProjectionMatrix();
        this._orb = new TTSOrbVisualizer(this._scene, {
            bandCount: Math.max(8, Math.min(128, (opts?.bandCount ?? 48) | 0)),
            // Keep the orb core radius stable; outer canvas size handles world-space size adaptation.
            radius: 0.092,
        });
        this._orb.setTargetWorldPosition(this._origin);
        this.object3d = this._orb.object3d;
        try {
            window.__JAMOS_TTS_ORB_CANVAS__ = this._canvas;
        }
        catch { }
        try {
            window.__JAMOS_TTS_ORB_OVERLAY_HOST__ = this._host;
        }
        catch { }
        try {
            window.__JAMOS_TTS_ORB_OVERLAY_COMPONENT__ = this;
        }
        catch { }
    }
    _injectHudCss() {
        const css = `
      #jam-hud-layer {
        position: fixed;
        inset: 0;
        pointer-events: none;
        /* z-index is set dynamically in code to sit ABOVE tutorial/agent blur overlays */
        overflow: hidden;
        contain: layout paint style;
        isolation: isolate;
      }
      #tts-orb-host.tts-orb-host {
        position: absolute;
        left: 0;
        top: 0;
        width: 1px;
        height: 1px;
        pointer-events: none;
        overflow: hidden;
        background: transparent;
        transform: translate3d(-99999px,-99999px,0);
      }
      #tts-orb-host.tts-orb-host canvas {
        display: block;
        width: 100%;
        height: 100%;
        pointer-events: none;
        background: transparent !important;
      }
      /* Keep automated/manual a11y DOM strokes above orb HUD (AccessibilityManager uses huge z-index values). */
      .a11y-highlight { pointer-events: none; }
    `;
        let styleEl = document.getElementById("hud-custom-styles");
        if (!styleEl) {
            styleEl = document.createElement("style");
            styleEl.id = "hud-custom-styles";
            document.head.appendChild(styleEl);
        }
        const tag = "/* tts-orb-overlay-component */";
        if (!styleEl.textContent || !styleEl.textContent.includes(tag)) {
            styleEl.textContent = `${styleEl.textContent ?? ""}
${tag}
${css}`;
        }
    }
    _ensureHudLayer() {
        let layer = document.getElementById("jam-hud-layer");
        if (layer)
            return layer;
        layer = document.createElement("div");
        layer.id = "jam-hud-layer";
        layer.setAttribute("aria-hidden", "true");
        // Always mount to <body> so the orb cannot inherit blur/filter from a blurred UI root.
        document.body.appendChild(layer);
        return layer;
    }
    _computeHudZIndex() {
        // Default HUD layer z-index if nothing else is present.
        let z = 1000;
        // If tutorial overlay exists, sit above it so the orb is never blurred.
        try {
            const tut = document.querySelector(".jamos-tutorial-root");
            if (tut) {
                const cz = parseZIndex(getComputedStyle(tut).zIndex);
                if (Number.isFinite(cz))
                    z = Math.max(z, cz + 10);
            }
        }
        catch { }
        // If some agent overlay exists, sit above it too.
        try {
            const agent = document.querySelector(".jamos-agent-root, .agent-root, #agent-root");
            if (agent) {
                const cz = parseZIndex(getComputedStyle(agent).zIndex);
                if (Number.isFinite(cz))
                    z = Math.max(z, cz + 10);
            }
        }
        catch { }
        return z;
    }
    _refreshHudZIndex() {
        const z = this._computeHudZIndex();
        if (Number.isFinite(z) && z !== this._lastHudZ) {
            this._lastHudZ = z;
            try {
                this._hudLayer.style.zIndex = String(z);
            }
            catch { }
        }
    }
    dispose() {
        this._unbindXRMode?.();
        this._unbindXRMode = null;
        if (this._disposed)
            return;
        this._disposed = true;
        try {
            this._orb.dispose();
        }
        catch { }
        try {
            this._renderer.dispose();
        }
        catch { }
        try {
            this._host.style.display = "none";
        }
        catch { }
        try {
            this._canvas.remove();
        }
        catch { }
    }
    setActive(on) {
        this._activeTarget = !!on;
    }
    setTargetWorldPosition(pos) {
        if (!pos || !pos.isVector3)
            return;
        this._worldTarget.copy(pos);
        this._hasTarget = true;
    }
    setScreenOffsetPx(dx, dy) {
        if (!Number.isFinite(dx))
            dx = 0;
        if (!Number.isFinite(dy))
            dy = 0;
        const ndx = Math.max(-4096, Math.min(4096, dx));
        const ndy = Math.max(-4096, Math.min(4096, dy));
        if (ndx !== this._screenOffsetX || ndy !== this._screenOffsetY) {
            this._screenOffsetX = ndx;
            this._screenOffsetY = ndy;
        }
    }
    setScreenOffsetY(dy) { this.setScreenOffsetPx(this._screenOffsetX, dy); }
    setScreenOffsetX(dx) { this.setScreenOffsetPx(dx, this._screenOffsetY); }
    setRadius(r) {
        if (!Number.isFinite(r))
            return;
        this._worldRadius = clamp(Number(r), 0.02, 0.6);
        // NOTE: Do NOT forward to this._orb.setRadius — the inner orb's radius is fixed at
        // 0.092 (set at construction). This._worldRadius is only used by _computeCanvasSizePx
        // to determine how large the CSS canvas should be. The 3-D composition stays constant.
    }
    setScaleMultiplier(v) {
        if (!Number.isFinite(v))
            return;
        this._scaleMultiplier = clamp(Number(v), 0.2, 4.0);
        // NOTE: Do NOT forward to this._orb.setScaleMultiplier — the inner orb lives in an
        // isolated scene with a fixed camera at z=2.35. Its world-space scale must stay
        // constant so the visual composition (point density, halo ring, shell) always fills
        // the canvas correctly. Apparent on-screen size is handled entirely by _computeCanvasSizePx
        // which uses this._scaleMultiplier to size the CSS canvas, not the 3-D object.
    }
    setOverlayPush(v) {
        try {
            this._orb.setOverlayPush?.(clamp(Number(v), 0.0, 0.12));
        }
        catch { }
    }
    setVisualPreset(name) {
        this._visualPreset = String(name ?? "default");
        // Forward to inner orb so it can adjust halo/aesthetic variants per preset,
        // but NOT the presetMultiplier that shrinks world-space scale (same reason as above).
        // We call it so aesthetic flags (cleanY2K vs retro, etc.) propagate, then immediately
        // override any scale side-effects by keeping the orb radius fixed.
        try {
            this._orb.setVisualPreset?.(this._visualPreset);
        }
        catch { }
        // Re-lock the inner orb's scale to its construction radius so preset scale-down
        // inside TTSOrbVisualizer._presetMultiplier cannot collapse the visual.
        try {
            this._orb.setRadius?.(0.092);
        }
        catch { }
    }
    start() { this.setActive(true); }
    stop() { this.setActive(false); }
    pause() { this.setActive(false); }
    resume() { this.setActive(true); }
    setTarget(pos, _quat, radius) {
        if (pos && pos.isVector3)
            this.setTargetWorldPosition(pos);
        if (Number.isFinite(radius))
            this.setRadius(Number(radius));
    }
    update(dt, worldCamera, bands) {
        if (this._disposed)
            return;
        if (this._xrModeActive) {
            this._host.style.display = "none";
            return;
        }
        // Keep HUD layer above tutorial/agent blur overlays even if they appear later.
        this._refreshHudZIndex();
        const anchor = this._projectAnchor(worldCamera);
        // If anchor is invalid, fade out without rendering large stale artifacts.
        const shouldDriveOrb = this._activeTarget && anchor.visible;
        this._orb.setActive(shouldDriveOrb);
        this._orb.setTargetWorldPosition(this._origin);
        this._orb.update(dt, this._camera, bands);
        const orbVisible = !!this._orb.object3d.visible;
        if (!anchor.visible || !orbVisible) {
            this._host.style.display = "none";
            return;
        }
        const cssSize = this._computeCanvasSizePx(worldCamera, anchor.canvasRectHeight);
        this._syncCanvasSize(cssSize);
        this._positionHost(anchor.screenX, anchor.screenY, cssSize);
        this._host.style.display = "block";
        this._renderer.clear();
        this._renderer.render(this._scene, this._camera);
    }
    _handleXRModeChanged(active) {
        this._xrModeActive = active;
        applyXRDomVisibility(this._host, active);
    }
    _syncCanvasSize(cssSize) {
        const dpr = clamp(window.devicePixelRatio || 1, 0.75, this._maxPixelRatio);
        if (cssSize !== this._lastCssSize || Math.abs(dpr - this._lastDpr) > 1e-6) {
            this._lastCssSize = cssSize;
            this._lastDpr = dpr;
            this._camera.aspect = 1;
            this._camera.updateProjectionMatrix();
            this._renderer.setPixelRatio(dpr);
            this._renderer.setSize(cssSize, cssSize, false);
            this._host.style.width = `${cssSize}px`;
            this._host.style.height = `${cssSize}px`;
        }
    }
    _positionHost(screenX, screenY, cssSize) {
        const hudRect = this._hudLayer.getBoundingClientRect();
        const half = cssSize * 0.5;
        const margin = 4;
        const localX = (screenX - hudRect.left) + this._screenOffsetX;
        const localY = (screenY - hudRect.top) + this._screenOffsetY;
        const clampedX = clamp(localX, half + margin, Math.max(half + margin, hudRect.width - half - margin));
        const clampedY = clamp(localY, half + margin, Math.max(half + margin, hudRect.height - half - margin));
        const tx = Math.round(clampedX - half);
        const ty = Math.round(clampedY - half);
        if (tx !== this._lastCssLeft || ty !== this._lastCssTop) {
            this._lastCssLeft = tx;
            this._lastCssTop = ty;
            // Keep left/top stable and drive placement via transform to avoid layout thrash.
            // This also overrides the default offscreen transform from styles.css.
            this._host.style.left = "0px";
            this._host.style.top = "0px";
            this._host.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
        }
    }
    _projectAnchor(worldCamera) {
        const rect = this._mainRenderer.domElement.getBoundingClientRect();
        const rectW = Math.max(1, rect.width || window.innerWidth || 1);
        const rectH = Math.max(1, rect.height || window.innerHeight || 1);
        if (!this._hasTarget) {
            return { visible: false, screenX: 0, screenY: 0, canvasRectHeight: rectH };
        }
        // Reject targets behind the camera to avoid mirror-flips/jumps.
        this._tmpCam.copy(this._worldTarget).applyMatrix4(worldCamera.matrixWorldInverse);
        if (!Number.isFinite(this._tmpCam.z) || this._tmpCam.z >= -0.0001) {
            return { visible: false, screenX: 0, screenY: 0, canvasRectHeight: rectH };
        }
        this._tmpNdc.copy(this._worldTarget).project(worldCamera);
        if (!Number.isFinite(this._tmpNdc.x) || !Number.isFinite(this._tmpNdc.y) || !Number.isFinite(this._tmpNdc.z)) {
            return { visible: false, screenX: 0, screenY: 0, canvasRectHeight: rectH };
        }
        // Allow small overscan margin so the orb can fade at edges instead of hard popping.
        const overscan = 0.18;
        const onScreen = this._tmpNdc.z >= -1.0 && this._tmpNdc.z <= 1.0 &&
            this._tmpNdc.x >= -1.0 - overscan && this._tmpNdc.x <= 1.0 + overscan &&
            this._tmpNdc.y >= -1.0 - overscan && this._tmpNdc.y <= 1.0 + overscan;
        if (!onScreen) {
            return { visible: false, screenX: 0, screenY: 0, canvasRectHeight: rectH };
        }
        const screenX = rect.left + (this._tmpNdc.x * 0.5 + 0.5) * rectW;
        const screenY = rect.top + (-this._tmpNdc.y * 0.5 + 0.5) * rectH;
        return { visible: true, screenX, screenY, canvasRectHeight: rectH };
    }
    _computeCanvasSizePx(worldCamera, canvasRectHeight) {
        let pxFromWorld = 200;
        if (worldCamera.isPerspectiveCamera) {
            const cam = worldCamera;
            worldCamera.getWorldPosition(this._tmpCamPos);
            const dist = Math.max(0.01, this._tmpCamPos.distanceTo(this._worldTarget));
            const fovRad = THREE.MathUtils.degToRad(cam.fov);
            const worldHeightAtDist = 2 * Math.tan(fovRad * 0.5) * dist;
            const pxPerWorld = canvasRectHeight / Math.max(0.0001, worldHeightAtDist);
            // The orb visual extends well beyond the semantic anchor radius (halo + shell points + additive bloom).
            // We intentionally oversize the canvas to avoid clipping and edge blowout artifacts.
            const presetMul = this._presetCanvasScaleMultiplier();
            const effectiveRadius = this._worldRadius * clamp(this._scaleMultiplier, 0.2, 4.0);
            const projectedDiameterPx = Math.max(2, effectiveRadius * 2 * pxPerWorld);
            pxFromWorld = projectedDiameterPx * 4.0 * presetMul + 52;
        }
        else if (worldCamera.isOrthographicCamera) {
            const cam = worldCamera;
            const worldHeight = Math.max(0.0001, Math.abs(cam.top - cam.bottom) / Math.max(0.0001, cam.zoom));
            const pxPerWorld = canvasRectHeight / worldHeight;
            const presetMul = this._presetCanvasScaleMultiplier();
            const effectiveRadius = this._worldRadius * clamp(this._scaleMultiplier, 0.2, 4.0);
            const projectedDiameterPx = Math.max(2, effectiveRadius * 2 * pxPerWorld);
            pxFromWorld = projectedDiameterPx * 4.0 * presetMul + 52;
        }
        return clamp(Math.round(pxFromWorld), this._minCanvasPx, this._maxCanvasPx);
    }
    _presetCanvasScaleMultiplier() {
        switch (this._visualPreset) {
            case "timeline-year": return 0.88;
            case "timeline-entry": return 1.05;
            case "grid": return 1.0;
            case "rail": return 1.0;
            case "zenith-card":
            case "zenith":
            case "spotlight-card":
                return 0.76;
            default: return 1.0;
        }
    }
}
export { TTSOrbCanvasOverlayComponent as TTSOrbCanvasOverlay };
