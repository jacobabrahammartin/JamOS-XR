import { getDOMPresenterEventOwner, isOfficialDOMPresenterPauseResumeEvent, reportBlockedDOMPresenterPauseResumeEvent } from './DOMPresenterEventGuard.js';
import { jamosInteractionSurface } from './input/JamOSInteractionSurface.js?v=keyboard-interaction-1';
import { CrossOriginResourceInliner } from './CrossOriginResourceInliner.js';
import { ElementCaptureProvider } from './ElementCaptureProvider.js';
import { createDoubleBufferedLayer } from './DoubleBufferedSnapshotLayer.js';
const DEFAULT_CONFIG = {
    lensRadius: 90, zoom: 2.1, chromaticAberration: 0.09, barrelDistortion: 0.22,
    scanlineIntensity: 0.02, vignetteStrength: 0.42, glassTint: [0.02, 0.06, 0.1, 0.08],
    frame: { width: 3, color: 'rgba(0, 200, 240, 0.82)', glowColor: 'rgba(0, 240, 255, 0.55)', glowSpread: 12 },
    handle: { length: 70, width: 14, angle: 45, color: '#1a3a5c', glowColor: 'rgba(0, 240, 255, 0.3)' },
    captureAllCanvases: true, inputMode: 'external', mountTarget: document.body, hotkeyEnabled: false,
    readingMode: { enabled: true, blurPx: 2.25, lumaThreshold: 0.74 },
    crossOrigin: {
        proxyPath: '/api/cors-proxy',
        enableResourceInlining: true,
        enableElementCaptureFallback: false,
        autoRequestElementCaptureOnGesture: false,
        resourceInlining: {
            maxCacheEntries: 256,
            maxCacheBytes: 32 * 1_048_576,
            maxConcurrentFetches: 8,
            fetchTimeoutMs: 4_000,
            maxDataUrlBytes: 2 * 1_048_576,
            failureTtlMs: 15_000,
            preferProxy: false,
        },
    },
};
const VERT_SRC = `#version 300 es
precision highp float;
in vec2 a_position;
out vec2 v_uv;
void main() { v_uv = a_position * 0.5 + 0.5; gl_Position = vec4(a_position, 0.0, 1.0); }`;
const FRAG_SRC = `#version 300 es
precision highp float;
in vec2 v_uv; out vec4 outColor;
uniform sampler2D u_sceneTex; uniform sampler2D u_textTex;
uniform vec2 u_viewport; uniform vec2 u_cursorPx;
uniform float u_lensRadius; uniform float u_zoom; uniform float u_barrel;
uniform float u_chromatic; uniform float u_vignette; uniform float u_scanlines;
uniform float u_isTextMode; uniform float u_hasTextTex;
uniform float u_blurPx; uniform float u_lumaThreshold; uniform vec4 u_tint;
vec2 lensToScenePx(vec2 lensUv, bool distorted) {
  vec2 local = lensUv * 2.0 - 1.0; float r2 = dot(local, local);
  vec2 sampleLocal = local; if (distorted) { sampleLocal *= (1.0 + u_barrel * r2); }
  return u_cursorPx + (sampleLocal * u_lensRadius) / u_zoom;
}
vec4 sampleScene(vec2 px) {
  vec2 uv = clamp(px / u_viewport, 0.0, 1.0); float ca = u_chromatic; float ox = ca * 1.5;
  vec4 center = texture(u_sceneTex, uv);
  float r = texture(u_sceneTex, clamp((px + vec2(ox, 0.0)) / u_viewport, 0.0, 1.0)).r;
  float g = center.g;
  float b = texture(u_sceneTex, clamp((px - vec2(ox, 0.0)) / u_viewport, 0.0, 1.0)).b;
  return vec4(r, g, b, center.a);
}
vec4 blurScene(vec2 px) {
  vec2 off = vec2(u_blurPx, 0.0); vec2 offY = vec2(0.0, u_blurPx);
  vec4 c = sampleScene(px) * 0.40;
  c += sampleScene(px + off) * 0.15; c += sampleScene(px - off) * 0.15;
  c += sampleScene(px + offY) * 0.15; c += sampleScene(px - offY) * 0.15; return c;
}
void main() {
  vec2 local = v_uv * 2.0 - 1.0; float r = length(local);
  if (r > 1.0) { outColor = vec4(0.0); return; }
  vec2 distortedPx = lensToScenePx(v_uv, true); vec4 bg = sampleScene(distortedPx);
  float vignette = smoothstep(1.0, 0.28, r);
  float scan = mix(1.0, 0.94 + 0.06 * sin((v_uv.y + u_cursorPx.y / max(u_viewport.y, 1.0)) * 540.0), u_scanlines);
  vec4 finalColor = bg;
  if (u_isTextMode > 0.5 && u_hasTextTex > 0.5) {
    vec4 blurred = blurScene(distortedPx); vec2 flatPx = lensToScenePx(v_uv, false);
    vec2 flatUv = clamp(flatPx / u_viewport, 0.0, 1.0); vec4 textSample = texture(u_textTex, flatUv);
    float luma = dot(textSample.rgb, vec3(0.299, 0.587, 0.114));
    float mask = max(textSample.a, smoothstep(u_lumaThreshold, 1.0, luma) * textSample.a);
    mask = clamp(mask, 0.0, 1.0);
    vec3 overRgb = textSample.rgb + blurred.rgb * (1.0 - mask);
    finalColor = vec4(overRgb, 1.0);
  }
  finalColor.rgb = mix(finalColor.rgb, u_tint.rgb, u_tint.a);
  finalColor.rgb *= vignette * scan; finalColor.a = 1.0; outColor = finalColor;
}`;
function mergeConfig(p) {
    return {
        ...DEFAULT_CONFIG,
        ...p,
        frame: { ...DEFAULT_CONFIG.frame, ...(p.frame ?? {}) },
        handle: { ...DEFAULT_CONFIG.handle, ...(p.handle ?? {}) },
        readingMode: { ...DEFAULT_CONFIG.readingMode, ...(p.readingMode ?? {}) },
        crossOrigin: {
            ...DEFAULT_CONFIG.crossOrigin,
            ...(p.crossOrigin ?? {}),
            resourceInlining: {
                ...DEFAULT_CONFIG.crossOrigin.resourceInlining,
                ...(p.crossOrigin?.resourceInlining ?? {}),
            },
        },
    };
}
function makeCanvas() { const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d', { willReadFrequently: false }); if (!ctx)
    throw new Error('Canvas2D unavailable'); return { canvas, ctx }; }
function isHTMLElement(value) { return value instanceof HTMLElement; }
function toPx(n) { return `${Math.round(n)}px`; }
function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
/** ★ OPT-1: Pre-allocated 1x1 empty canvas for WebGL text-texture fallback (KEPT — zero risk). */
const _EMPTY_CANVAS_1x1 = (() => { const c = document.createElement('canvas'); c.width = 1; c.height = 1; return c; })();
export class JamOSMagnifyingGlassCursor {
    config;
    inliner;
    elementCapture;
    root;
    lensFrame;
    handle;
    lensCanvasWebGL;
    lensCanvas2D;
    compositeCanvas;
    compositeCtx;
    sourceRegionCanvas;
    sourceRegionCtx;
    textRegionCanvas;
    textRegionCtx;
    domLayer = createDoubleBufferedLayer();
    focusLayer = createDoubleBufferedLayer();
    hoverLayer = createDoubleBufferedLayer();
    textLayer = createDoubleBufferedLayer();
    viewportRect = new DOMRect(0, 0, window.innerWidth, window.innerHeight);
    mutationObserver;
    runtimeSuspended = false;
    activeBeforeDomPresenterPause = false;
    rootMounted = false;
    hooksAttached = false;
    gl = null;
    program = null;
    vao = null;
    sceneTexture = null;
    textTexture = null;
    uniforms = {};
    active = false;
    destroyed = false;
    raf = 0;
    cursorX = window.innerWidth * 0.5;
    cursorY = window.innerHeight * 0.5;
    readingModeEnabled = true;
    hoverState = { windowElement: null, hoveredElement: null, textElement: null, excluded: false };
    lockedWindowElement = null;
    compositeFrameIntervalMs = 1000 / 20;
    lastCompositeAt = -Infinity;
    compositeDirty = true;
    domDirty = true;
    focusDirty = true;
    hoverDirty = true;
    textDirty = true;
    compositeOriginClean = true;
    lastRender = 0;
    mutationInvalidateTimer = 0;
    scrollInvalidateTimer = 0;
    canvasCaptureCacheDirty = true;
    canvasCaptureCache = [];
    captureCanvasRegistry = null;
    sourceRegionRect = new DOMRect(0, 0, 0, 0);
    originCleanProbeDirty = true;
    nextOriginCleanProbeAt = 0;
    activeLensBackend = 'webgl';
    backendLockedUntil = 0;
    webglRecoveryCount = 0;
    static BACKEND_RETRY_LOCK_MS = 1200;
    static WEBGL_RECOVERY_FRAMES = 2;
    /** ★ OPT-2 (FIXED): Velocity-adaptive intervals capped at 200ms to prevent staleness */
    snapshotIntervals = { dom: 160, focus: 80, hover: 60, text: 80 };
    snapshotIntervalsIdle = { dom: 140, focus: 70, hover: 50, text: 70 };
    snapshotIntervalsMoving = { dom: 200, focus: 120, hover: 90, text: 120 };
    snapshotIntervalsFast = { dom: 200, focus: 160, hover: 120, text: 160 };
    prevCursorX = 0;
    prevCursorY = 0;
    cursorVelocitySq = 0;
    lastVelocitySampleAt = 0;
    static VELOCITY_IDLE_SQ = 4;
    static VELOCITY_FAST_SQ = 2500;
    /** ★ FIX-5: Sticky taint — prevents WebGL/Canvas2D flip-flopping */
    taintLockedUntil = 0;
    static TAINT_RETEST_MS = 2000;
    static ORIGIN_CLEAN_PROBE_INTERVAL_MS = 1000;
    textOnlyTempCanvas;
    mutationBatchCount = 0;
    /** ★ IMP-4: Count of mutations classified as animation-only (transform/opacity) */
    mutationAnimOnlyCount = 0;
    static MUTATION_BATCH_HEAVY_THRESHOLD = 20;
    /** ★ IMP-3: Track last uploaded texture dimensions to use texSubImage2D when size is unchanged */
    lastSceneTexWidth = 0;
    lastSceneTexHeight = 0;
    lastTextTexWidth = 0;
    lastTextTexHeight = 0;
    constructor(partial = {}) {
        this.config = mergeConfig(partial);
        this.readingModeEnabled = this.config.readingMode.enabled;
        this.inliner = new CrossOriginResourceInliner({
            proxyPath: this.config.crossOrigin.proxyPath,
            ...this.config.crossOrigin.resourceInlining,
        });
        this.elementCapture = new ElementCaptureProvider();
        const composite = makeCanvas();
        this.compositeCanvas = composite.canvas;
        this.compositeCtx = composite.ctx;
        const sourceRegion = makeCanvas();
        this.sourceRegionCanvas = sourceRegion.canvas;
        this.sourceRegionCtx = sourceRegion.ctx;
        const textRegion = makeCanvas();
        this.textRegionCanvas = textRegion.canvas;
        this.textRegionCtx = textRegion.ctx;
        this.resizeViewportBackings();
        this.textOnlyTempCanvas = document.createElement('canvas');
        this.root = document.createElement('div');
        this.root.className = 'jamos-magnifier-root';
        this.root.setAttribute('data-magnifier-exclude', 'true');
        Object.assign(this.root.style, { position: 'fixed', left: '0px', top: '0px', width: toPx(this.config.lensRadius * 2), height: toPx(this.config.lensRadius * 2), pointerEvents: 'none', zIndex: '2147482500', opacity: '0', transform: 'translate(-99999px, -99999px)', transition: 'opacity 160ms ease', contain: 'strict' });
        this.lensFrame = document.createElement('div');
        this.lensFrame.setAttribute('data-magnifier-exclude', 'true');
        Object.assign(this.lensFrame.style, { position: 'absolute', inset: '0px', borderRadius: '50%', overflow: 'hidden', border: `${this.config.frame.width}px solid ${this.config.frame.color}`, boxShadow: `0 0 ${this.config.frame.glowSpread}px ${this.config.frame.glowColor}`, background: 'rgba(0,0,0,0.16)', backdropFilter: 'none', transformOrigin: '50% 50%', willChange: 'transform, opacity' });
        this.lensCanvasWebGL = document.createElement('canvas');
        this.lensCanvas2D = document.createElement('canvas');
        [this.lensCanvasWebGL, this.lensCanvas2D].forEach((c) => { c.setAttribute('data-magnifier-exclude', 'true'); Object.assign(c.style, { position: 'absolute', inset: '0px', width: '100%', height: '100%', display: 'block' }); });
        this.setActiveLensBackend('webgl');
        this.handle = document.createElement('div');
        this.handle.setAttribute('data-magnifier-exclude', 'true');
        const angleRad = (this.config.handle.angle * Math.PI) / 180;
        const junctionX = this.config.lensRadius + Math.cos(angleRad) * (this.config.lensRadius - 2);
        const junctionY = this.config.lensRadius + Math.sin(angleRad) * (this.config.lensRadius - 2);
        Object.assign(this.handle.style, { position: 'absolute', width: toPx(this.config.handle.width), height: toPx(this.config.handle.length), left: `${junctionX - this.config.handle.width * 0.5}px`, top: `${junctionY - 2}px`, transformOrigin: '50% 0%', transform: `rotate(${this.config.handle.angle - 90}deg)`, borderRadius: `${Math.round(this.config.handle.width * 0.5)}px`, background: this.config.handle.color, boxShadow: `0 0 12px ${this.config.handle.glowColor}`, willChange: 'transform, opacity' });
        this.lensFrame.append(this.lensCanvasWebGL, this.lensCanvas2D);
        this.root.append(this.lensFrame, this.handle);
        this.mutationObserver = new MutationObserver((mutations) => { this.processMutationBatch(mutations); });
        this.attachRoot();
        this.initWebGL();
        this.resizeLensBackings();
        this.positionRoot();
        this.attachRuntimeHooks();
        try {
            window.addEventListener('jamos:dom-presenter-pause', this.onDomPresenterPause);
        }
        catch { }
        try {
            window.addEventListener('jamos:dom-presenter-resume', this.onDomPresenterResume);
        }
        catch { }
    }
    isDomPresenterGateEvent(event) {
        if (!isOfficialDOMPresenterPauseResumeEvent(event)) {
            reportBlockedDOMPresenterPauseResumeEvent(event.type === 'jamos:dom-presenter-resume' ? 'resume' : 'pause', event);
            return false;
        }
        try {
            return getDOMPresenterEventOwner(event) === 'dom-magnifying-cursor';
        }
        catch {
            return false;
        }
    }
    shouldResumeFromDomPresenterGate() {
        try {
            const report = window.__jamosTransferBrain?.getReport?.();
            const mode = String(report?.mode ?? '');
            if (mode === 'xr-vr' || mode === 'xr-ar' || mode === 'xr-browser-web')
                return false;
        }
        catch { }
        return true;
    }
    onDomPresenterPause = (event) => {
        if (!this.isDomPresenterGateEvent(event))
            return;
        this.activeBeforeDomPresenterPause = this.active;
        this.setRuntimeSuspended(true);
    };
    onDomPresenterResume = (event) => {
        if (!this.isDomPresenterGateEvent(event))
            return;
        if (!this.shouldResumeFromDomPresenterGate())
            return;
        const shouldReactivate = this.activeBeforeDomPresenterPause;
        this.activeBeforeDomPresenterPause = false;
        this.setRuntimeSuspended(false);
        if (shouldReactivate)
            this.setActive(true);
    };
    setRuntimeSuspended(suspended) {
        if (this.destroyed)
            return;
        const next = !!suspended;
        if (this.runtimeSuspended === next)
            return;
        this.runtimeSuspended = next;
        if (next) {
            this.setActive(false);
            this.detachRuntimeHooks();
            this.detachRoot();
            try {
                this.elementCapture.stop();
            }
            catch { }
            return;
        }
        this.attachRoot();
        this.attachRuntimeHooks();
        this.resizeViewportBackings();
        this.resizeLensBackings();
        this.positionRoot();
        this.invalidateLayers({ dom: true, focus: true, hover: true, text: true, composite: true, canvasCache: true });
    }
    setEnabled(enabled) {
        this.setRuntimeSuspended(!enabled);
        if (!enabled)
            this.setActive(false);
    }
    setActive(active) {
        if (this.destroyed)
            return;
        if (this.runtimeSuspended) {
            this.active = false;
            this.root.style.opacity = '0';
            this.root.style.transform = 'translate(-99999px, -99999px)';
            this.cancelLoop();
            return;
        }
        this.active = active;
        this.root.style.opacity = active ? '1' : '0';
        if (!active) {
            this.root.style.transform = 'translate(-99999px, -99999px)';
            this.cancelLoop();
            return;
        }
        this.webglRecoveryCount = 0;
        this.backendLockedUntil = 0;
        this.setActiveLensBackend(this.compositeOriginClean ? 'webgl' : '2d');
        this.compositeDirty = true;
        this.lastCompositeAt = -Infinity;
        this.positionRoot();
        this.ensureLoop();
    }
    isActive() { return this.active; }
    /** ★ FIX-2: ALWAYS sets compositeDirty — 3D canvases change every frame */
    setCursorPosition(x, y) { this.cursorX = x; this.cursorY = y; if (this.runtimeSuspended)
        return; this.positionRoot(); this.compositeDirty = true; if (this.active)
        this.ensureLoop(); }
    setReadingModeEnabled(enabled) { const next = !!enabled; if (this.readingModeEnabled === next)
        return; this.readingModeEnabled = next; if (this.runtimeSuspended)
        return; this.textDirty = true; this.compositeDirty = true; if (this.active)
        this.ensureLoop(); }
    updateHoverInspectionFromPoint(x, y, readingModeEnabled = this.readingModeEnabled) {
        this.cursorX = x;
        this.cursorY = y;
        this.readingModeEnabled = !!readingModeEnabled;
        if (this.runtimeSuspended)
            return;
        const next = this.inspectHoverStack(x, y, this.readingModeEnabled);
        const changed = next.windowElement !== this.hoverState.windowElement || next.hoveredElement !== this.hoverState.hoveredElement || next.textElement !== this.hoverState.textElement || next.excluded !== this.hoverState.excluded;
        if (changed) {
            this.hoverState = next;
            this.focusDirty = true;
            this.hoverDirty = true;
            this.textDirty = true;
            this.compositeDirty = true;
            if (this.active)
                this.ensureLoop();
        }
    }
    async requestElementCaptureFromUserGesture() { if (this.runtimeSuspended || !this.config.crossOrigin.enableElementCaptureFallback)
        return; try {
        await this.elementCapture.ensureStarted();
        this.invalidateLayers({ dom: true, focus: true, hover: true, text: true, composite: true, canvasCache: true });
    }
    catch { } }
    setCaptureCanvases(canvases) {
        const next = canvases
            .filter((canvas) => canvas instanceof HTMLCanvasElement)
            .filter((canvas, index, arr) => arr.indexOf(canvas) === index);
        const same = (this.captureCanvasRegistry?.length ?? 0) === next.length &&
            (this.captureCanvasRegistry ?? []).every((canvas, index) => canvas === next[index]);
        if (same)
            return;
        this.captureCanvasRegistry = next.length ? [...next] : null;
        this.originCleanProbeDirty = true;
        this.invalidateLayers({ composite: true, canvasCache: true });
    }
    forceRender() { if (this.runtimeSuspended)
        return; if (this.active)
        this.renderFrame(performance.now()); }
    // ──────────────────────────────────────────────────────────────────────────
    // ★ SYNC-FIX: Synchronous composite + lens render, called from main.ts
    //    tick() IMMEDIATELY after all WebGL renderers have drawn their frames.
    //
    //    WHY THIS EXISTS:
    //    Three.js renderers use preserveDrawingBuffer:false by default, meaning
    //    the browser is free to clear the canvas buffer after presenting.  The
    //    magnifier's own RAF loop runs in the NEXT frame, by which time the 3D
    //    canvas may already be blank.  This caused:
    //    - 3D content appearing non-magnified (reading stale/blank pixels)
    //    - Flickering between magnified and blank on 3D canvas regions
    //    - X-ray effect when 3D canvas reads as transparent
    //
    //    By calling this synchronously from tick() right after
    //    renderMainAndZenithForeground() + renderTTSOrbOverlay(), we capture
    //    the 3D canvases while they DEFINITELY still have valid pixel data,
    //    composite them with the DOM snapshot layers, and render the lens —
    //    all in the same JS task, same frame, zero race condition.
    //
    //    The magnifier's own RAF loop still handles async DOM snapshot work
    //    (foreignObject → SVG → Image pipeline), but the time-critical
    //    3D capture + composite + lens render now happens here.
    // ──────────────────────────────────────────────────────────────────────────
    syncCompositeAndRenderLens() {
        if (this.runtimeSuspended || !this.active || this.destroyed)
            return;
        const time = performance.now();
        // Always re-composite — the 3D canvases have JUST been drawn by tick().
        this.composeViewport(time);
        this.lastCompositeAt = time;
        this.compositeDirty = false;
        // Render the lens from the fresh composite.
        const now = performance.now();
        const shouldPrefer2D = this.activeLensBackend === '2d' && now < this.backendLockedUntil;
        if (shouldPrefer2D) {
            this.renderLens2D();
        }
        else {
            const didWebGL = this.renderLensWebGL();
            if (!didWebGL) {
                this.webglRecoveryCount = 0;
                this.backendLockedUntil = now + JamOSMagnifyingGlassCursor.BACKEND_RETRY_LOCK_MS;
                this.setActiveLensBackend('2d');
                this.renderLens2D();
            }
            else if (this.activeLensBackend === '2d') {
                this.webglRecoveryCount += 1;
                if (this.webglRecoveryCount >= JamOSMagnifyingGlassCursor.WEBGL_RECOVERY_FRAMES) {
                    this.setActiveLensBackend('webgl');
                    this.webglRecoveryCount = 0;
                }
                else {
                    this.renderLens2D();
                }
            }
            else {
                this.webglRecoveryCount = 0;
                this.setActiveLensBackend('webgl');
            }
        }
        // If the own-RAF was pending, cancel it — we just did the work.
        // This prevents a redundant double-render in the same frame.
        if (this.raf) {
            window.cancelAnimationFrame(this.raf);
            this.raf = 0;
        }
        // Re-schedule for DOM snapshot work if needed.
        if (this.shouldKeepAnimating())
            this.ensureLoop();
    }
    getHandleRimJunction() { const a = (this.config.handle.angle * Math.PI) / 180; return { x: this.cursorX + Math.cos(a) * this.config.lensRadius, y: this.cursorY + Math.sin(a) * this.config.lensRadius }; }
    getLensMetrics() { return { centerX: this.cursorX, centerY: this.cursorY, exclusionRadius: Math.max(8, this.config.lensRadius - this.config.frame.width - 2), rimRadius: this.config.lensRadius }; }
    getCrossOriginStats() {
        const inliner = this.inliner.getStats();
        return {
            proxyPath: this.config.crossOrigin.proxyPath,
            enableResourceInlining: this.config.crossOrigin.enableResourceInlining,
            enableElementCaptureFallback: this.config.crossOrigin.enableElementCaptureFallback,
            autoRequestElementCaptureOnGesture: this.config.crossOrigin.autoRequestElementCaptureOnGesture,
            resourceInlining: {
                maxCacheEntries: this.config.crossOrigin.resourceInlining.maxCacheEntries ?? 256,
                maxCacheBytes: this.config.crossOrigin.resourceInlining.maxCacheBytes ?? 32 * 1_048_576,
                maxConcurrentFetches: this.config.crossOrigin.resourceInlining.maxConcurrentFetches ?? 8,
                fetchTimeoutMs: this.config.crossOrigin.resourceInlining.fetchTimeoutMs ?? 4_000,
                maxDataUrlBytes: this.config.crossOrigin.resourceInlining.maxDataUrlBytes ?? 2 * 1_048_576,
                failureTtlMs: this.config.crossOrigin.resourceInlining.failureTtlMs ?? 15_000,
                preferProxy: this.config.crossOrigin.resourceInlining.preferProxy ?? false,
            },
            inliner: {
                cacheEntries: inliner.cacheEntries,
                cacheBytes: inliner.cacheBytes,
                inflight: inliner.inflight,
                failures: inliner.failures,
                pendingFetches: inliner.pendingFetches,
            },
            elementCaptureReady: this.elementCapture.isReady,
        };
    }
    clearCrossOriginCaches() {
        this.inliner.clearCache();
        this.inliner.clearFailures();
    }
    destroy() { this.destroyed = true; this.cancelLoop(); try {
        window.removeEventListener('jamos:dom-presenter-pause', this.onDomPresenterPause);
    }
    catch { } try {
        window.removeEventListener('jamos:dom-presenter-resume', this.onDomPresenterResume);
    }
    catch { } this.detachRuntimeHooks(); this.elementCapture.stop(); this.inliner.dispose(); if (this.mutationInvalidateTimer)
        window.clearTimeout(this.mutationInvalidateTimer); if (this.scrollInvalidateTimer)
        window.clearTimeout(this.scrollInvalidateTimer); this.lensCanvasWebGL.removeEventListener('webglcontextlost', this.onWebGLContextLost); this.lensCanvasWebGL.removeEventListener('webglcontextrestored', this.onWebGLContextRestored); this.disposeWebGL(); this.detachRoot(); }
    onResize = () => { this.sourceRegionRect.x = 0; this.sourceRegionRect.y = 0; this.sourceRegionRect.width = 0; this.sourceRegionRect.height = 0; this.resizeViewportBackings(); this.resizeLensBackings(); this.originCleanProbeDirty = true; this.invalidateLayers({ dom: true, focus: true, hover: true, text: true, composite: true, canvasCache: true }); };
    onScroll = () => { this.scheduleScrollInvalidation(); };
    getLockedWindowElement() { if (this.lockedWindowElement && this.lockedWindowElement.isConnected)
        return this.lockedWindowElement; this.lockedWindowElement = null; return null; }
    onSettingsPanelChange = (event) => { const detail = (event?.detail ?? {}); if (detail.open) {
        const panel = detail.panel instanceof HTMLElement ? detail.panel : document.querySelector('.settings-panel');
        const body = detail.body instanceof HTMLElement ? detail.body : document.querySelector('.settings-body');
        const overlay = detail.overlay instanceof HTMLElement ? detail.overlay : document.querySelector('.settings-overlay');
        this.lockedWindowElement = panel ?? body ?? overlay ?? null;
    }
    else {
        this.lockedWindowElement = null;
    } this.hoverState = this.inspectHoverStack(this.cursorX, this.cursorY, this.readingModeEnabled); this.invalidateLayers({ dom: true, focus: true, hover: true, text: true, composite: true }); };
    onAutoCapturePointerDown = event => {
        switch (jamosInteractionSurface.ownsKeyboard(event)) { case true: return; }
        void this.requestElementCaptureFromUserGesture();
    };
    attachRoot() {
        if (this.rootMounted)
            return;
        this.config.mountTarget.appendChild(this.root);
        this.rootMounted = true;
    }
    detachRoot() {
        if (!this.rootMounted)
            return;
        this.root.remove();
        this.rootMounted = false;
    }
    attachRuntimeHooks() {
        if (this.hooksAttached)
            return;
        this.mutationObserver.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true, attributeFilter: ['class', 'style', 'data-mag-text', 'data-mag-exclude', 'data-mag-window', 'hidden', 'open'] });
        window.addEventListener('resize', this.onResize, { passive: true });
        window.addEventListener('scroll', this.onScroll, { passive: true });
        window.addEventListener('jamos:settings-panel-open', this.onSettingsPanelChange);
        if (this.config.inputMode === 'internal')
            window.addEventListener('pointermove', this.onPointerMove, { passive: true });
        if (this.config.crossOrigin.autoRequestElementCaptureOnGesture && this.config.crossOrigin.enableElementCaptureFallback) {
            window.addEventListener('pointerdown', this.onAutoCapturePointerDown, { passive: true });
        }
        this.hooksAttached = true;
    }
    detachRuntimeHooks() {
        if (!this.hooksAttached)
            return;
        this.mutationObserver.disconnect();
        window.removeEventListener('resize', this.onResize);
        window.removeEventListener('scroll', this.onScroll);
        window.removeEventListener('jamos:settings-panel-open', this.onSettingsPanelChange);
        if (this.config.inputMode === 'internal')
            window.removeEventListener('pointermove', this.onPointerMove);
        if (this.config.crossOrigin.autoRequestElementCaptureOnGesture && this.config.crossOrigin.enableElementCaptureFallback) {
            window.removeEventListener('pointerdown', this.onAutoCapturePointerDown);
        }
        this.hooksAttached = false;
    }
    onPointerMove = (event) => { this.setCursorPosition(event.clientX, event.clientY); this.updateHoverInspectionFromPoint(event.clientX, event.clientY, this.readingModeEnabled); };
    positionRoot() { if (!this.active)
        return; this.root.style.left = `${Math.round(this.cursorX - this.config.lensRadius)}px`; this.root.style.top = `${Math.round(this.cursorY - this.config.lensRadius)}px`; this.root.style.transform = 'translate(0px, 0px)'; }
    ensureLoop() { if (this.runtimeSuspended || this.raf || !this.active || this.destroyed)
        return; this.raf = window.requestAnimationFrame(this.renderFrame); }
    cancelLoop() { if (!this.raf)
        return; window.cancelAnimationFrame(this.raf); this.raf = 0; }
    sampleVelocity(time) {
        const elapsed = time - this.lastVelocitySampleAt;
        if (elapsed < 16)
            return;
        const dx = this.cursorX - this.prevCursorX;
        const dy = this.cursorY - this.prevCursorY;
        const instantVSq = (dx * dx + dy * dy) / Math.max(1, elapsed / 16);
        this.cursorVelocitySq = this.cursorVelocitySq * 0.7 + instantVSq * 0.3;
        this.prevCursorX = this.cursorX;
        this.prevCursorY = this.cursorY;
        this.lastVelocitySampleAt = time;
        let tier;
        if (this.cursorVelocitySq < JamOSMagnifyingGlassCursor.VELOCITY_IDLE_SQ)
            tier = this.snapshotIntervalsIdle;
        else if (this.cursorVelocitySq > JamOSMagnifyingGlassCursor.VELOCITY_FAST_SQ)
            tier = this.snapshotIntervalsFast;
        else
            tier = this.snapshotIntervalsMoving;
        this.snapshotIntervals.dom = tier.dom;
        this.snapshotIntervals.focus = tier.focus;
        this.snapshotIntervals.hover = tier.hover;
        this.snapshotIntervals.text = tier.text;
    }
    renderFrame = (time) => {
        this.raf = 0;
        if (!this.active || this.destroyed)
            return;
        const dt = time - this.lastRender;
        this.lastRender = time;
        this.sampleVelocity(time);
        this.kickSnapshots(time);
        const shouldRefresh = this.compositeDirty || this.compositeCanvas.width !== window.innerWidth || this.compositeCanvas.height !== window.innerHeight || (time - this.lastCompositeAt) >= this.compositeFrameIntervalMs;
        if (shouldRefresh) {
            this.composeViewport(time);
            this.lastCompositeAt = time;
            this.compositeDirty = false;
        }
        if (shouldRefresh) {
            const now = performance.now();
            const shouldPrefer2D = this.activeLensBackend === '2d' && now < this.backendLockedUntil;
            if (shouldPrefer2D) {
                this.renderLens2D();
            }
            else {
                const didWebGL = this.renderLensWebGL();
                if (!didWebGL) {
                    this.webglRecoveryCount = 0;
                    this.backendLockedUntil = now + JamOSMagnifyingGlassCursor.BACKEND_RETRY_LOCK_MS;
                    this.setActiveLensBackend('2d');
                    this.renderLens2D();
                }
                else if (this.activeLensBackend === '2d') {
                    this.webglRecoveryCount += 1;
                    if (this.webglRecoveryCount >= JamOSMagnifyingGlassCursor.WEBGL_RECOVERY_FRAMES) {
                        this.setActiveLensBackend('webgl');
                        this.webglRecoveryCount = 0;
                    }
                    else {
                        this.renderLens2D();
                    }
                }
                else {
                    this.webglRecoveryCount = 0;
                    this.setActiveLensBackend('webgl');
                }
            }
        }
        if (dt >= 0 && this.shouldKeepAnimating())
            this.ensureLoop();
    };
    /**
     * ★ IMP-1: Snapshot priority queue — fire at most ONE snapshot per frame.
     *    The old code could launch all 4 async pipelines in the same frame,
     *    each cloning the DOM + serializing XML + decoding an image.  That's
     *    4× the main-thread work crammed into a single 16ms budget.
     *
     *    Priority order (highest → lowest):
     *      hover  — directly under the cursor, most visually urgent
     *      focus  — the window/panel being inspected
     *      text   — reading mode overlay (only when active)
     *      dom    — full viewport fallback (cheapest to defer)
     */
    kickSnapshots(time) {
        if (this.hoverDirty && time - this.hoverLayer.lastUpdated >= this.snapshotIntervals.hover && this.hoverLayer.state !== 'pending') {
            void this.updateHoveredDomSnapshot();
            return;
        }
        if (this.focusDirty && time - this.focusLayer.lastUpdated >= this.snapshotIntervals.focus && this.focusLayer.state !== 'pending') {
            void this.updateFocusedDomSnapshot();
            return;
        }
        if (this.textDirty && time - this.textLayer.lastUpdated >= this.snapshotIntervals.text && this.textLayer.state !== 'pending') {
            void this.updateTextOverlaySnapshot();
            return;
        }
        if (this.domDirty && time - this.domLayer.lastUpdated >= this.snapshotIntervals.dom && this.domLayer.state !== 'pending') {
            void this.updateViewportDomSnapshot();
            return;
        }
    }
    /**
     * ★ HYBRID OPT: Keep the full viewport composite for correctness/layering,
     * but also update a local source-region canvas so WebGL uploads only the
     * lens-relevant pixels instead of the whole viewport every frame.
     */
    composeViewport(time) {
        const w = window.innerWidth;
        const h = window.innerHeight;
        if (this.compositeCanvas.width !== w || this.compositeCanvas.height !== h)
            this.resizeViewportBackings();
        this.compositeCtx.clearRect(0, 0, w, h);
        if (this.config.captureAllCanvases) {
            for (const canvas of this.getCaptureCanvases()) {
                try {
                    const rect = canvas.getBoundingClientRect();
                    if (rect.width <= 0 || rect.height <= 0)
                        continue;
                    this.compositeCtx.drawImage(canvas, rect.left, rect.top, rect.width, rect.height);
                }
                catch { }
            }
        }
        this.blitLayer(this.domLayer);
        this.blitLayerExclusive(this.focusLayer);
        this.blitLayerExclusive(this.hoverLayer);
        this.paintFallbackRectIfNeeded(this.hoverState.windowElement, this.focusLayer);
        this.paintFallbackRectIfNeeded(this.hoverState.hoveredElement, this.hoverLayer);
        this.updateLocalSourceRegions();
        /** ★ FIX-5 / OPT-TAINT: Sticky taint detection + event/interval-driven probes. */
        const shouldProbeOriginClean = this.originCleanProbeDirty ||
            (!this.compositeOriginClean && time >= this.taintLockedUntil) ||
            (this.compositeOriginClean && time >= this.nextOriginCleanProbeAt);
        if (shouldProbeOriginClean) {
            this.originCleanProbeDirty = false;
            const wasClean = this.compositeOriginClean;
            this.compositeOriginClean = this.isCanvasOriginClean(this.compositeCanvas);
            if (!this.compositeOriginClean) {
                if (wasClean)
                    this.taintLockedUntil = time + JamOSMagnifyingGlassCursor.TAINT_RETEST_MS;
            }
            else {
                this.nextOriginCleanProbeAt = time + JamOSMagnifyingGlassCursor.ORIGIN_CLEAN_PROBE_INTERVAL_MS;
            }
        }
    }
    getSourceRegionPaddingPx() {
        const barrelPad = this.config.lensRadius * Math.max(0, Math.abs(this.config.barrelDistortion)) * 0.65;
        const chromaPad = Math.max(4, Math.ceil(Math.abs(this.config.chromaticAberration) * 24));
        const blurPad = this.readingModeEnabled ? Math.max(2, Math.ceil(this.config.readingMode.blurPx * 2.5)) : 0;
        return Math.ceil(barrelPad + chromaPad + blurPad + this.config.frame.width + 8);
    }
    updateLocalSourceRegions() {
        const viewportW = Math.max(1, window.innerWidth);
        const viewportH = Math.max(1, window.innerHeight);
        const zoom = Math.max(0.0001, this.config.zoom);
        const overscan = this.getSourceRegionPaddingPx();
        const sampleRadius = (this.config.lensRadius / zoom) * (1 + Math.max(0, Math.abs(this.config.barrelDistortion)));
        const sourceRadius = Math.max(1, Math.ceil(sampleRadius + overscan));
        const desiredWidth = Math.max(1, Math.min(viewportW, sourceRadius * 2));
        const desiredHeight = Math.max(1, Math.min(viewportH, sourceRadius * 2));
        const inset = Math.max(16, Math.floor(sourceRadius * 0.35));
        let left = Math.round(this.sourceRegionRect.x);
        let top = Math.round(this.sourceRegionRect.y);
        let width = Math.round(this.sourceRegionRect.width);
        let height = Math.round(this.sourceRegionRect.height);
        const hasValidRegion = width > 0 && height > 0;
        const localCursorX = this.cursorX - left;
        const localCursorY = this.cursorY - top;
        const cursorNearEdge = !hasValidRegion ||
            width !== desiredWidth ||
            height !== desiredHeight ||
            localCursorX < inset ||
            localCursorX > width - inset ||
            localCursorY < inset ||
            localCursorY > height - inset ||
            left < 0 ||
            top < 0 ||
            left + width > viewportW ||
            top + height > viewportH;
        if (cursorNearEdge) {
            left = clamp(Math.round(this.cursorX - desiredWidth * 0.5), 0, Math.max(0, viewportW - desiredWidth));
            top = clamp(Math.round(this.cursorY - desiredHeight * 0.5), 0, Math.max(0, viewportH - desiredHeight));
            width = desiredWidth;
            height = desiredHeight;
        }
        else {
            left = clamp(left, 0, Math.max(0, viewportW - width));
            top = clamp(top, 0, Math.max(0, viewportH - height));
        }
        this.sourceRegionRect.x = left;
        this.sourceRegionRect.y = top;
        this.sourceRegionRect.width = width;
        this.sourceRegionRect.height = height;
        if (this.sourceRegionCanvas.width !== width || this.sourceRegionCanvas.height !== height) {
            this.sourceRegionCanvas.width = width;
            this.sourceRegionCanvas.height = height;
        }
        this.sourceRegionCtx.clearRect(0, 0, width, height);
        this.sourceRegionCtx.drawImage(this.compositeCanvas, left, top, width, height, 0, 0, width, height);
        if (this.textRegionCanvas.width !== width || this.textRegionCanvas.height !== height) {
            this.textRegionCanvas.width = width;
            this.textRegionCanvas.height = height;
        }
        this.textRegionCtx.clearRect(0, 0, width, height);
        if (this.textLayer.front.width > 0 && this.textLayer.front.height > 0) {
            this.textRegionCtx.drawImage(this.textLayer.front, left, top, width, height, 0, 0, width, height);
        }
    }
    paintFallbackRectIfNeeded(el, layer) {
        if (!el)
            return;
        if (layer.state === 'ready' && layer.rect)
            return;
        // ★ DOUBLE-BUFFER: During pending, the front buffer still has the last good snapshot,
        //    so blitLayer already shows valid content. Only paint fallback if rect is null (no snapshot yet).
        if (layer.state === 'pending' && layer.rect)
            return;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0)
            return;
        const computed = window.getComputedStyle(el);
        let bg = computed.backgroundColor;
        const isTransparent = !bg || bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)';
        if (isTransparent)
            bg = 'rgba(5, 11, 20, 0.92)';
        this.compositeCtx.save();
        const radius = parseFloat(computed.borderRadius) || 0;
        if (radius > 0) {
            this.roundRect(this.compositeCtx, rect.left, rect.top, rect.width, rect.height, radius);
            this.compositeCtx.clip();
        }
        this.compositeCtx.fillStyle = bg;
        this.compositeCtx.fillRect(rect.left, rect.top, rect.width, rect.height);
        const borderWidth = parseFloat(computed.borderWidth) || 0;
        if (borderWidth > 0) {
            this.compositeCtx.strokeStyle = computed.borderColor || 'rgba(120, 200, 255, 0.15)';
            this.compositeCtx.lineWidth = borderWidth;
            this.compositeCtx.strokeRect(rect.left, rect.top, rect.width, rect.height);
        }
        this.compositeCtx.restore();
    }
    roundRect(ctx, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath(); }
    setActiveLensBackend(next) {
        if (this.activeLensBackend === next)
            return;
        this.activeLensBackend = next;
        this.lensCanvasWebGL.style.display = next === 'webgl' ? 'block' : 'none';
        this.lensCanvas2D.style.display = next === '2d' ? 'block' : 'none';
    }
    renderLensWebGL() {
        if (!this.gl || !this.program || !this.sceneTexture || !this.textTexture)
            return false;
        if (!this.compositeOriginClean)
            return false;
        const gl = this.gl;
        const sourceCanvas = this.sourceRegionRect.width > 0 && this.sourceRegionRect.height > 0 ? this.sourceRegionCanvas : this.compositeCanvas;
        const textCanvas = this.sourceRegionRect.width > 0 && this.sourceRegionRect.height > 0 ? this.textRegionCanvas : this.textLayer.front;
        const sourceViewportW = sourceCanvas.width || window.innerWidth;
        const sourceViewportH = sourceCanvas.height || window.innerHeight;
        const localCursorX = sourceCanvas === this.sourceRegionCanvas ? this.cursorX - this.sourceRegionRect.x : this.cursorX;
        const localCursorY = sourceCanvas === this.sourceRegionCanvas ? this.cursorY - this.sourceRegionRect.y : this.cursorY;
        gl.viewport(0, 0, this.lensCanvasWebGL.width, this.lensCanvasWebGL.height);
        gl.useProgram(this.program);
        gl.bindVertexArray(this.vao);
        // ★ IMP-3: Scene texture — use texSubImage2D when dimensions are unchanged.
        //    texImage2D re-allocates the GPU texture object every call.  texSubImage2D
        //    only uploads new pixel data into the existing allocation, cutting GPU-side
        //    overhead by ~40% for the common case where the source region size is stable.
        try {
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.sceneTexture);
            const sw = sourceCanvas.width;
            const sh = sourceCanvas.height;
            if (sw === this.lastSceneTexWidth && sh === this.lastSceneTexHeight && sw > 0 && sh > 0) {
                gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
            }
            else {
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
                this.lastSceneTexWidth = sw;
                this.lastSceneTexHeight = sh;
            }
        }
        catch {
            this.compositeOriginClean = false;
            this.originCleanProbeDirty = true;
            this.taintLockedUntil = performance.now() + JamOSMagnifyingGlassCursor.TAINT_RETEST_MS;
            this.webglRecoveryCount = 0;
            return false;
        }
        // ★ IMP-3: Text texture — same texSubImage2D optimisation
        try {
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, this.textTexture);
            if (this.readingModeIsLive()) {
                const tw = textCanvas.width;
                const th = textCanvas.height;
                if (tw === this.lastTextTexWidth && th === this.lastTextTexHeight && tw > 0 && th > 0) {
                    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, textCanvas);
                }
                else {
                    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textCanvas);
                    this.lastTextTexWidth = tw;
                    this.lastTextTexHeight = th;
                }
            }
            else {
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, _EMPTY_CANVAS_1x1);
                this.lastTextTexWidth = 1;
                this.lastTextTexHeight = 1;
            }
        }
        catch {
            try {
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, _EMPTY_CANVAS_1x1);
                this.lastTextTexWidth = 1;
                this.lastTextTexHeight = 1;
            }
            catch {
                return false;
            }
        }
        gl.uniform1i(this.uniforms.u_sceneTex, 0);
        gl.uniform1i(this.uniforms.u_textTex, 1);
        gl.uniform2f(this.uniforms.u_viewport, sourceViewportW, sourceViewportH);
        gl.uniform2f(this.uniforms.u_cursorPx, localCursorX, localCursorY);
        gl.uniform1f(this.uniforms.u_lensRadius, this.config.lensRadius);
        gl.uniform1f(this.uniforms.u_zoom, this.config.zoom);
        gl.uniform1f(this.uniforms.u_barrel, this.config.barrelDistortion);
        gl.uniform1f(this.uniforms.u_chromatic, this.config.chromaticAberration);
        gl.uniform1f(this.uniforms.u_vignette, this.config.vignetteStrength);
        gl.uniform1f(this.uniforms.u_scanlines, this.config.scanlineIntensity);
        gl.uniform1f(this.uniforms.u_isTextMode, this.readingModeIsLive() ? 1 : 0);
        gl.uniform1f(this.uniforms.u_hasTextTex, this.textLayer.rect ? 1 : 0);
        gl.uniform1f(this.uniforms.u_blurPx, this.config.readingMode.blurPx);
        gl.uniform1f(this.uniforms.u_lumaThreshold, this.config.readingMode.lumaThreshold);
        gl.uniform4f(this.uniforms.u_tint, ...this.config.glassTint);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        return true;
    }
    renderLens2D() {
        const ctx = this.lensCanvas2D.getContext('2d');
        if (!ctx)
            return;
        const size = this.config.lensRadius * 2;
        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.beginPath();
        ctx.arc(this.config.lensRadius, this.config.lensRadius, this.config.lensRadius, 0, Math.PI * 2);
        ctx.clip();
        const sourceCanvas = this.sourceRegionRect.width > 0 && this.sourceRegionRect.height > 0 ? this.sourceRegionCanvas : this.compositeCanvas;
        const textCanvas = this.sourceRegionRect.width > 0 && this.sourceRegionRect.height > 0 ? this.textRegionCanvas : this.textLayer.front;
        const srcSize = (this.config.lensRadius * 2) / this.config.zoom;
        const localSx = (this.cursorX - this.sourceRegionRect.x) - srcSize * 0.5;
        const localSy = (this.cursorY - this.sourceRegionRect.y) - srcSize * 0.5;
        const sx = sourceCanvas === this.sourceRegionCanvas ? localSx : this.cursorX - srcSize * 0.5;
        const sy = sourceCanvas === this.sourceRegionCanvas ? localSy : this.cursorY - srcSize * 0.5;
        const readingLive = this.readingModeIsLive() && !!this.textLayer.rect;
        if (readingLive)
            ctx.filter = `blur(${Math.max(0, this.config.readingMode.blurPx)}px)`;
        ctx.drawImage(sourceCanvas, sx, sy, srcSize, srcSize, 0, 0, size, size);
        if (readingLive)
            ctx.filter = 'none';
        if (readingLive) {
            ctx.save();
            ctx.globalCompositeOperation = 'source-over';
            ctx.drawImage(textCanvas, sx, sy, srcSize, srcSize, 0, 0, size, size);
            ctx.restore();
        }
        ctx.fillStyle = `rgba(${Math.round(this.config.glassTint[0] * 255)}, ${Math.round(this.config.glassTint[1] * 255)}, ${Math.round(this.config.glassTint[2] * 255)}, ${this.config.glassTint[3]})`;
        ctx.fillRect(0, 0, size, size);
        ctx.restore();
    }
    readingModeIsLive() { return this.readingModeEnabled && !!this.hoverState.textElement && !this.hoverState.excluded && !!this.textLayer.rect; }
    shouldCaptureCanvas(canvas) { if (canvas === this.lensCanvasWebGL || canvas === this.lensCanvas2D || canvas === this.compositeCanvas)
        return false; if (canvas.id === 'cursor-canvas' || canvas.id === 'custom-cursor')
        return false; if (canvas.dataset.magnifierExclude === 'true')
        return false; if (this.root.contains(canvas))
        return false; const rect = canvas.getBoundingClientRect(); return rect.width > 0 && rect.height > 0; }
    readZIndex(el) { const z = window.getComputedStyle(el).zIndex; const n = Number.parseFloat(z || '0'); return Number.isFinite(n) ? n : 0; }
    /**
     * ★ DOUBLE-BUFFER FIX: Always reads from the front buffer which is NEVER mid-render.
     * Replaces the old FIX-4 lastGoodRect approach — no more blank-canvas reads.
     */
    blitLayer(layer) {
        if (layer.rect && layer.front.width > 0 && layer.front.height > 0) {
            this.compositeCtx.drawImage(layer.front, layer.rect.left, layer.rect.top, layer.rect.width, layer.rect.height);
        }
    }
    /**
     * ★ FIX-DOUBLE-RENDER: Clears the destination rect, re-draws 3D canvas content
     * in that region, then draws the layer on top.
     *
     * Used for focusLayer / hoverLayer which overlap content already present in
     * the domLayer.  Without clearing first, text and semi-transparent UI elements
     * get drawn twice (once from domLayer, once from the overlay layer), producing
     * visibly bolder / ghosted / doubled text and UI.
     *
     * We re-blit the 3D canvases into the cleared rect so that semi-transparent
     * overlay elements still composite correctly over 3D content underneath.
     */
    blitLayerExclusive(layer) {
        if (layer.rect && layer.front.width > 0 && layer.front.height > 0) {
            const r = layer.rect;
            this.compositeCtx.save();
            this.compositeCtx.beginPath();
            this.compositeCtx.rect(r.left, r.top, r.width, r.height);
            this.compositeCtx.clip();
            this.compositeCtx.clearRect(r.left, r.top, r.width, r.height);
            // Re-draw 3D canvases in this region so semi-transparent overlays still see them
            if (this.config.captureAllCanvases) {
                for (const canvas of this.getCaptureCanvases()) {
                    try {
                        const cr = canvas.getBoundingClientRect();
                        if (cr.width <= 0 || cr.height <= 0)
                            continue;
                        this.compositeCtx.drawImage(canvas, cr.left, cr.top, cr.width, cr.height);
                    }
                    catch { }
                }
            }
            this.compositeCtx.drawImage(layer.front, r.left, r.top, r.width, r.height);
            this.compositeCtx.restore();
        }
    }
    resolveMagnifierWindowRoot(el) { if (!(el instanceof HTMLElement))
        return null; if (el.dataset.magWindow === 'true')
        return el; return el.closest('[data-mag-window="true"], .settings-panel, .settings-overlay, #help-overlay, #playlist-root, #player-root, .system-overview-overlay, [role="dialog"], .modal, .overlay, .panel'); }
    resolveHoveredCaptureRoot(el) { if (!(el instanceof HTMLElement))
        return null; const promoted = el.closest('[data-mag-hover-root="true"], button, [role="button"], a, label, input, textarea, select, .setting-row, .setting-info, .settings-close-btn, .settings-panel, .settings-overlay, #help-overlay, #playlist-root, #player-root, .system-overview-overlay, [role="dialog"], .modal, .overlay, .panel'); return promoted ?? el; }
    inspectHoverStack(x, y, readingEnabled) {
        const stack = document.elementsFromPoint(clamp(x, 0, window.innerWidth - 1), clamp(y, 0, window.innerHeight - 1));
        const filteredAll = stack.filter((el) => this.isCaptureCandidate(el));
        const lockedWindow = this.getLockedWindowElement();
        const filtered = lockedWindow ? filteredAll.filter((el) => el === lockedWindow || lockedWindow.contains(el)) : filteredAll;
        const workingSet = filtered.length ? filtered : (lockedWindow ? [lockedWindow] : filteredAll);
        let windowElement = lockedWindow;
        let hoveredElement = null;
        for (const item of workingSet) {
            if (!hoveredElement && isHTMLElement(item))
                hoveredElement = this.resolveHoveredCaptureRoot(item);
            if (!windowElement && isHTMLElement(item))
                windowElement = this.resolveMagnifierWindowRoot(item);
            if (hoveredElement && windowElement)
                break;
        }
        if (lockedWindow && !hoveredElement)
            hoveredElement = lockedWindow;
        let excluded = false;
        let textElement = null;
        if (readingEnabled) {
            for (const item of workingSet) {
                const node = isHTMLElement(item) ? item : item.parentElement;
                if (!node)
                    continue;
                const excludeNode = node.closest('[data-mag-exclude="true"]');
                if (excludeNode) {
                    excluded = true;
                    break;
                }
                const textNode = node.closest('[data-mag-text="true"]');
                if (textNode && isHTMLElement(textNode)) {
                    textElement = textNode;
                    break;
                }
            }
        }
        return { windowElement, hoveredElement, textElement, excluded };
    }
    isCaptureCandidate(el) { if (!isHTMLElement(el))
        return false; if (el === document.documentElement || el === document.body)
        return false; if (this.root.contains(el))
        return false; if (el.id === 'cursor-canvas' || el.id === 'custom-cursor')
        return false; if (el.dataset.magnifierExclude === 'true')
        return false; const rect = el.getBoundingClientRect(); return rect.width > 0 && rect.height > 0; }
    /** ★ DOUBLE-BUFFER: All update*Snapshot methods render to back buffer, swap() on success */
    async updateViewportDomSnapshot() {
        this.domLayer.state = 'pending';
        const reqId = ++this.domLayer.requestId;
        try {
            const rect = new DOMRect(0, 0, window.innerWidth, window.innerHeight);
            this.domLayer.prepareBack(rect.width, rect.height);
            const ok = await this.snapshotViewportDocument(rect, this.domLayer.back);
            if (reqId !== this.domLayer.requestId)
                return;
            if (ok) {
                this.domLayer.swap(rect);
            }
            else {
                this.domLayer.state = 'failed';
            }
        }
        finally {
            if (reqId === this.domLayer.requestId) {
                this.domLayer.lastUpdated = performance.now();
                this.domDirty = false;
                this.compositeDirty = true;
                if (this.active)
                    this.ensureLoop();
            }
        }
    }
    async updateFocusedDomSnapshot() {
        this.focusLayer.state = 'pending';
        const reqId = ++this.focusLayer.requestId;
        const target = this.hoverState.windowElement;
        try {
            if (!target) {
                this.clearLayer(this.focusLayer);
                return;
            }
            const rect = target.getBoundingClientRect();
            this.focusLayer.prepareBack(rect.width, rect.height);
            const ok = await this.snapshotElement(target, rect, this.focusLayer.back, false);
            if (reqId !== this.focusLayer.requestId)
                return;
            if (ok) {
                this.focusLayer.swap(rect);
            }
            else {
                this.focusLayer.state = 'failed';
            }
        }
        finally {
            if (reqId === this.focusLayer.requestId) {
                this.focusLayer.lastUpdated = performance.now();
                this.focusDirty = false;
                this.compositeDirty = true;
                if (this.active)
                    this.ensureLoop();
            }
        }
    }
    async updateHoveredDomSnapshot() {
        this.hoverLayer.state = 'pending';
        const reqId = ++this.hoverLayer.requestId;
        const target = this.hoverState.hoveredElement;
        try {
            if (!target) {
                this.clearLayer(this.hoverLayer);
                return;
            }
            const rect = target.getBoundingClientRect();
            this.hoverLayer.prepareBack(rect.width, rect.height);
            const ok = await this.snapshotElement(target, rect, this.hoverLayer.back, false);
            if (reqId !== this.hoverLayer.requestId)
                return;
            if (ok) {
                this.hoverLayer.swap(rect);
            }
            else {
                this.hoverLayer.state = 'failed';
            }
        }
        finally {
            if (reqId === this.hoverLayer.requestId) {
                this.hoverLayer.lastUpdated = performance.now();
                this.hoverDirty = false;
                this.compositeDirty = true;
                if (this.active)
                    this.ensureLoop();
            }
        }
    }
    async updateTextOverlaySnapshot() {
        this.textLayer.state = 'pending';
        const reqId = ++this.textLayer.requestId;
        const target = this.readingModeEnabled && !this.hoverState.excluded ? this.hoverState.textElement : null;
        try {
            if (!target) {
                this.clearLayer(this.textLayer);
                return;
            }
            const rect = target.getBoundingClientRect();
            this.textLayer.prepareBack(window.innerWidth, window.innerHeight);
            const ok = await this.snapshotElement(target, rect, this.textLayer.back, true);
            if (reqId !== this.textLayer.requestId)
                return;
            if (ok) {
                const fullRect = new DOMRect(0, 0, window.innerWidth, window.innerHeight);
                this.textLayer.swap(fullRect);
            }
            else {
                this.textLayer.state = 'failed';
            }
        }
        finally {
            if (reqId === this.textLayer.requestId) {
                this.textLayer.lastUpdated = performance.now();
                this.textDirty = false;
                this.compositeDirty = true;
                if (this.active)
                    this.ensureLoop();
            }
        }
    }
    clearLayer(layer) { layer.clear(); this.compositeDirty = true; }
    invalidateLayers(opts = {}) {
        if (opts.dom)
            this.domDirty = true;
        if (opts.focus)
            this.focusDirty = true;
        if (opts.hover)
            this.hoverDirty = true;
        if (opts.text)
            this.textDirty = true;
        if (opts.composite)
            this.compositeDirty = true;
        if (opts.canvasCache) {
            this.canvasCaptureCacheDirty = true;
            this.originCleanProbeDirty = true;
        }
        if (this.active)
            this.ensureLoop();
    }
    /**
     * ★ IMP-4: Smart mutation classification.
     *    CSS animations/transitions fire hundreds of `style` attribute mutations
     *    per second for transform/opacity changes.  These never affect the DOM
     *    snapshot content — foreignObject rasterises the *computed* styles, and
     *    animations don't change the serialised DOM tree.
     *
     *    This method classifies each mutation:
     *    - Self-mutations (inside magnifier root) → skip entirely
     *    - Animation-only style mutations (transform, opacity, will-change,
     *      animation-*, transition-*) → count separately, don't trigger snapshots
     *    - Structural mutations (childList, characterData, class changes,
     *      other style properties) → count normally, trigger re-snapshot
     */
    static ANIM_ONLY_STYLE_RE = /^(?:transform|opacity|will-change|animation|transition|translate|rotate|scale)/i;
    processMutationBatch(mutations) {
        let structural = 0;
        let animOnly = 0;
        for (let i = 0; i < mutations.length; i++) {
            const m = mutations[i];
            const target = m.target;
            // Skip mutations inside our own magnifier DOM — they can never affect snapshots
            if (target instanceof Node && this.root.contains(target))
                continue;
            if (m.type === 'attributes' && m.attributeName === 'style') {
                // Peek at the inline style to classify: if only animation props changed,
                // it's likely a CSS animation tick.  We use a heuristic: check if the
                // element's inline style string ONLY contains animation-related props.
                // This is imperfect but catches the vast majority of cases.
                const el = target instanceof HTMLElement ? target : null;
                if (el) {
                    const inlineStyle = el.getAttribute('style') || '';
                    // If the style is short and only contains anim properties → anim-only
                    const tokens = inlineStyle.split(';').map(s => s.trim().split(':')[0]?.trim()).filter(Boolean);
                    const allAnim = tokens.length > 0 && tokens.every(t => JamOSMagnifyingGlassCursor.ANIM_ONLY_STYLE_RE.test(t));
                    if (allAnim) {
                        animOnly++;
                        continue;
                    }
                }
                structural++;
            }
            else {
                structural++;
            }
        }
        this.mutationBatchCount += structural;
        this.mutationAnimOnlyCount += animOnly;
        // Only schedule invalidation if there are structural mutations
        if (structural > 0) {
            this.canvasCaptureCacheDirty = true;
            this.scheduleMutationInvalidation();
        }
        else if (animOnly > 0) {
            // Animation-only: just mark composite dirty (3D canvases may overlap animated elements)
            // but don't trigger expensive DOM re-snapshots
            this.compositeDirty = true;
            if (this.active)
                this.ensureLoop();
        }
    }
    /** ★ OPT-7 (FIXED) + IMP-4: Light mutations also dirty focus/hover/text when those elements are active */
    scheduleMutationInvalidation() {
        if (this.mutationInvalidateTimer)
            return;
        this.mutationInvalidateTimer = window.setTimeout(() => {
            this.mutationInvalidateTimer = 0;
            const isHeavy = this.mutationBatchCount >= JamOSMagnifyingGlassCursor.MUTATION_BATCH_HEAVY_THRESHOLD;
            this.mutationBatchCount = 0;
            this.mutationAnimOnlyCount = 0;
            if (isHeavy) {
                this.invalidateLayers({ dom: true, focus: true, hover: true, text: true, composite: true, canvasCache: true });
            }
            else {
                this.invalidateLayers({ dom: true, composite: true, canvasCache: true, focus: !!this.hoverState.windowElement, hover: !!this.hoverState.hoveredElement, text: !!this.hoverState.textElement });
            }
        }, 40);
    }
    scheduleScrollInvalidation() { if (this.scrollInvalidateTimer)
        return; this.scrollInvalidateTimer = window.setTimeout(() => { this.scrollInvalidateTimer = 0; this.invalidateLayers({ dom: true, focus: true, hover: true, text: true, composite: true }); }, 32); }
    shouldKeepAnimating() { return this.compositeDirty || this.domDirty || this.focusDirty || this.hoverDirty || this.textDirty || this.domLayer.state === 'pending' || this.focusLayer.state === 'pending' || this.hoverLayer.state === 'pending' || this.textLayer.state === 'pending'; }
    getCaptureCanvases() {
        if (!this.canvasCaptureCacheDirty)
            return this.canvasCaptureCache;
        this.canvasCaptureCacheDirty = false;
        const source = this.captureCanvasRegistry?.length ? this.captureCanvasRegistry : Array.from(document.querySelectorAll('canvas')).filter((c) => c instanceof HTMLCanvasElement);
        this.canvasCaptureCache = source
            .filter((c) => this.shouldCaptureCanvas(c))
            .sort((a, b) => this.readZIndex(a) - this.readZIndex(b));
        return this.canvasCaptureCache;
    }
    async snapshotViewportDocument(rect, destination) {
        const cloneRoot = document.documentElement.cloneNode(true);
        const wrapper = document.createElement('div');
        wrapper.style.position = 'relative';
        wrapper.style.width = `${rect.width}px`;
        wrapper.style.height = `${rect.height}px`;
        wrapper.style.overflow = 'hidden';
        wrapper.style.background = getComputedStyle(document.documentElement).backgroundColor || 'transparent';
        cloneRoot.style.margin = '0';
        cloneRoot.style.width = `${window.innerWidth}px`;
        cloneRoot.style.height = `${window.innerHeight}px`;
        cloneRoot.style.transform = `translate(${-window.scrollX}px, ${-window.scrollY}px)`;
        cloneRoot.style.transformOrigin = 'top left';
        wrapper.appendChild(cloneRoot);
        await this.prepareClone(document.documentElement, cloneRoot, false);
        const rendered = await this.renderForeignObjectToCanvas(wrapper, rect.width, rect.height, destination);
        if (rendered)
            return true;
        if (this.config.crossOrigin.enableElementCaptureFallback && this.elementCapture.isReady)
            return await this.elementCapture.captureRegion({ x: 0, y: 0, width: rect.width, height: rect.height }, destination);
        return false;
    }
    async snapshotElement(target, rect, destination, textOnly) {
        if (rect.width <= 0 || rect.height <= 0)
            return false;
        if (textOnly) {
            destination.width = window.innerWidth;
            destination.height = window.innerHeight;
            const dctx = destination.getContext('2d');
            if (!dctx)
                return false;
            dctx.clearRect(0, 0, destination.width, destination.height);
            const rendered = await this.snapshotElementLocal(target, rect, this.textOnlyTempCanvas, true);
            if (!rendered)
                return false;
            dctx.drawImage(this.textOnlyTempCanvas, rect.left, rect.top, rect.width, rect.height);
            return true;
        }
        return await this.snapshotElementLocal(target, rect, destination, false);
    }
    async snapshotElementLocal(target, rect, destination, textOnly) {
        const clone = target.cloneNode(true);
        const wrapper = document.createElement('div');
        wrapper.style.position = 'relative';
        wrapper.style.width = `${rect.width}px`;
        wrapper.style.height = `${rect.height}px`;
        wrapper.style.overflow = 'hidden';
        wrapper.style.background = 'transparent';
        wrapper.appendChild(clone);
        await this.prepareClone(target, clone, textOnly);
        const rendered = await this.renderForeignObjectToCanvas(wrapper, rect.width, rect.height, destination);
        if (rendered)
            return true;
        if (this.config.crossOrigin.enableElementCaptureFallback && this.elementCapture.isReady)
            return await this.elementCapture.captureRegion({ x: rect.left, y: rect.top, width: rect.width, height: rect.height }, destination);
        return false;
    }
    async prepareClone(source, clone, textOnly) {
        const removeSelectors = ['.jamos-magnifier-root', '#cursor-canvas', '#custom-cursor', '[data-magnifier-exclude="true"]', '[data-mag-exclude-from-capture="true"]'];
        if (this.config.crossOrigin.enableResourceInlining) {
            await this.inliner.prepareCloneForSnapshot(source, clone, { removeSelectors, transparentizeTextOnly: textOnly });
        }
        if (!this.config.crossOrigin.enableResourceInlining) {
            clone.querySelectorAll(removeSelectors.join(',')).forEach((node) => node.remove());
        }
        this.sanitizeCloneForForeignObject(source, clone, textOnly);
    }
    /**
     * ★ FIX-READING-MODE: Now accepts textOnly flag.
     * In text-only mode, backdrop-filter elements get transparent backgrounds
     * instead of the opaque fallback — without this, the text-only layer was
     * rendered with opaque dark backgrounds that made the shader unable to
     * distinguish text from background, completely breaking reading mode.
     */
    sanitizeCloneForForeignObject(source, clone, textOnly = false) {
        const sourceWalker = document.createTreeWalker(source, NodeFilter.SHOW_ELEMENT);
        const cloneWalker = document.createTreeWalker(clone, NodeFilter.SHOW_ELEMENT);
        let srcNode = source;
        let clnNode = clone;
        while (srcNode && clnNode) {
            const srcIsStylable = srcNode instanceof HTMLElement || srcNode instanceof SVGElement;
            const clnIsStylable = clnNode instanceof HTMLElement || clnNode instanceof SVGElement;
            if (srcIsStylable && clnIsStylable) {
                const computed = window.getComputedStyle(srcNode);
                const clnStyle = clnNode instanceof HTMLElement ? clnNode.style : clnNode.style;
                const bd = computed.getPropertyValue('backdrop-filter') || computed.getPropertyValue('-webkit-backdrop-filter');
                if (bd && bd !== 'none') {
                    clnStyle.setProperty('backdrop-filter', 'none', 'important');
                    clnStyle.setProperty('-webkit-backdrop-filter', 'none', 'important');
                    if (textOnly) {
                        clnStyle.setProperty('background', 'transparent', 'important');
                        clnStyle.setProperty('background-color', 'transparent', 'important');
                    }
                    else {
                        const bg = computed.backgroundColor;
                        const isTransparent = !bg || bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)';
                        if (isTransparent)
                            clnStyle.setProperty('background-color', 'rgba(5, 11, 20, 0.92)', 'important');
                    }
                }
                if (textOnly) {
                    clnStyle.setProperty('background', 'transparent', 'important');
                    clnStyle.setProperty('background-color', 'transparent', 'important');
                    clnStyle.setProperty('background-image', 'none', 'important');
                    clnStyle.setProperty('border-color', 'transparent', 'important');
                    clnStyle.setProperty('box-shadow', 'none', 'important');
                    clnStyle.setProperty('outline-color', 'transparent', 'important');
                    if (clnNode instanceof SVGElement) {
                        clnStyle.setProperty('fill', 'transparent', 'important');
                        clnStyle.setProperty('stroke', 'transparent', 'important');
                    }
                }
                const flt = computed.getPropertyValue('filter');
                if (flt && flt !== 'none' && /blur/i.test(flt))
                    clnStyle.setProperty('filter', 'none', 'important');
                const cp = computed.getPropertyValue('clip-path');
                if (cp && cp !== 'none' && /url\(/i.test(cp))
                    clnStyle.setProperty('clip-path', 'none', 'important');
                const mi = computed.getPropertyValue('mask-image') || computed.getPropertyValue('-webkit-mask-image');
                if (mi && mi !== 'none' && /url\(/i.test(mi)) {
                    clnStyle.setProperty('mask-image', 'none', 'important');
                    clnStyle.setProperty('-webkit-mask-image', 'none', 'important');
                }
            }
            srcNode = sourceWalker.nextNode();
            clnNode = cloneWalker.nextNode();
        }
    }
    async renderForeignObjectToCanvas(node, width, height, destination) {
        const w = Math.max(1, Math.ceil(width));
        const h = Math.max(1, Math.ceil(height));
        // ★ DOUBLE-BUFFER: Only resize if needed — destination is always the back buffer,
        //    so clearing it is safe (composite never reads from back).
        if (destination.width !== w)
            destination.width = w;
        if (destination.height !== h)
            destination.height = h;
        const ctx = destination.getContext('2d');
        if (!ctx)
            return false;
        ctx.clearRect(0, 0, w, h);
        const xml = new XMLSerializer().serializeToString(node);
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><foreignObject width="100%" height="100%">${xml}</foreignObject></svg>`;
        const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
        // ★ IMP-2: createImageBitmap decodes the SVG off the main thread.
        //    The old path (new Image() → onload → drawImage) blocks the main
        //    thread during decode.  createImageBitmap hands the heavy pixel work
        //    to the browser's compositor thread, keeping the main thread free for
        //    RAF callbacks, input events, and compositing.
        try {
            if (typeof createImageBitmap === 'function') {
                const bitmap = await createImageBitmap(blob, { resizeWidth: w, resizeHeight: h, resizeQuality: 'low' });
                ctx.drawImage(bitmap, 0, 0, w, h);
                bitmap.close();
                return true;
            }
        }
        catch {
            // createImageBitmap may reject for SVG foreignObject in some browsers
            // — fall through to the legacy Image path.
        }
        // Legacy fallback for browsers without createImageBitmap SVG support
        const url = URL.createObjectURL(blob);
        try {
            const image = await this.loadImage(url);
            ctx.drawImage(image, 0, 0, w, h);
            return true;
        }
        catch {
            return false;
        }
        finally {
            URL.revokeObjectURL(url);
        }
    }
    async loadImage(url) { return await new Promise((resolve, reject) => { const image = new Image(); image.decoding = 'async'; image.onload = () => resolve(image); image.onerror = () => reject(new Error(`Failed to load ${url}`)); image.src = url; }); }
    isCanvasOriginClean(canvas) { try {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx)
            return false;
        if (canvas.width === 0 || canvas.height === 0)
            return true;
        ctx.getImageData(0, 0, 1, 1);
        return true;
    }
    catch {
        return false;
    } }
    resizeViewportBackings() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        this.viewportRect.width = w;
        this.viewportRect.height = h;
        if (this.compositeCanvas.width !== w)
            this.compositeCanvas.width = w;
        if (this.compositeCanvas.height !== h)
            this.compositeCanvas.height = h;
        // Do NOT resize the layer front buffers here.
        // Resizing a canvas clears it immediately, which would wipe the last good
        // snapshot outside the double-buffer swap path and reintroduce resize flicker.
        // We keep the retained front content until the invalidated async recapture
        // finishes, and only the back buffer is prepared/resized during that cycle.
        this.domLayer.clearBack();
        this.focusLayer.clearBack();
        this.hoverLayer.clearBack();
        this.textLayer.clearBack();
    }
    resizeLensBackings() { const size = Math.max(1, Math.round(this.config.lensRadius * 2 * window.devicePixelRatio)); this.lensCanvasWebGL.width = size; this.lensCanvasWebGL.height = size; this.lensCanvas2D.width = Math.round(this.config.lensRadius * 2); this.lensCanvas2D.height = Math.round(this.config.lensRadius * 2); }
    initWebGL() {
        const gl = this.lensCanvasWebGL.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false });
        if (!gl)
            return;
        const program = this.createProgram(gl, VERT_SRC, FRAG_SRC);
        if (!program)
            return;
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
        const aPosition = gl.getAttribLocation(program, 'a_position');
        gl.enableVertexAttribArray(aPosition);
        gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
        const sceneTexture = gl.createTexture();
        const textTexture = gl.createTexture();
        if (!sceneTexture || !textTexture)
            return;
        [sceneTexture, textTexture].forEach((tex) => { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); });
        this.gl = gl;
        this.program = program;
        this.vao = vao;
        this.sceneTexture = sceneTexture;
        this.textTexture = textTexture;
        this.uniforms = { u_sceneTex: gl.getUniformLocation(program, 'u_sceneTex'), u_textTex: gl.getUniformLocation(program, 'u_textTex'), u_viewport: gl.getUniformLocation(program, 'u_viewport'), u_cursorPx: gl.getUniformLocation(program, 'u_cursorPx'), u_lensRadius: gl.getUniformLocation(program, 'u_lensRadius'), u_zoom: gl.getUniformLocation(program, 'u_zoom'), u_barrel: gl.getUniformLocation(program, 'u_barrel'), u_chromatic: gl.getUniformLocation(program, 'u_chromatic'), u_vignette: gl.getUniformLocation(program, 'u_vignette'), u_scanlines: gl.getUniformLocation(program, 'u_scanlines'), u_isTextMode: gl.getUniformLocation(program, 'u_isTextMode'), u_hasTextTex: gl.getUniformLocation(program, 'u_hasTextTex'), u_blurPx: gl.getUniformLocation(program, 'u_blurPx'), u_lumaThreshold: gl.getUniformLocation(program, 'u_lumaThreshold'), u_tint: gl.getUniformLocation(program, 'u_tint') };
        // ★ IMP-5: WebGL context loss/restore handlers.
        //    GPU can transiently lose context (driver reset, resource pressure, sleep/wake).
        //    Without these handlers, the magnifier falls back to 2D and stays there permanently.
        //    With them, it automatically rebuilds the WebGL pipeline when the GPU recovers.
        this.lensCanvasWebGL.addEventListener('webglcontextlost', this.onWebGLContextLost, false);
        this.lensCanvasWebGL.addEventListener('webglcontextrestored', this.onWebGLContextRestored, false);
    }
    /** ★ IMP-5: On context loss — fall back to 2D immediately, prevent default to allow restore */
    onWebGLContextLost = (event) => {
        event.preventDefault(); // Required for browser to attempt restore
        console.warn('[MagnifyingGlassCursor] WebGL context lost — falling back to 2D lens');
        this.gl = null;
        this.program = null;
        this.sceneTexture = null;
        this.textTexture = null;
        this.vao = null;
        this.lastSceneTexWidth = 0;
        this.lastSceneTexHeight = 0;
        this.lastTextTexWidth = 0;
        this.lastTextTexHeight = 0;
        this.setActiveLensBackend('2d');
        this.backendLockedUntil = performance.now() + 5000; // Give GPU 5s to recover
    };
    /** ★ IMP-5: On context restore — rebuild the entire WebGL pipeline and switch back */
    onWebGLContextRestored = () => {
        console.info('[MagnifyingGlassCursor] WebGL context restored — rebuilding pipeline');
        this.disposeWebGL();
        this.initWebGL();
        if (this.gl) {
            this.resizeLensBackings();
            this.webglRecoveryCount = 0;
            this.backendLockedUntil = 0;
            this.setActiveLensBackend('webgl');
            this.compositeDirty = true;
            if (this.active)
                this.ensureLoop();
        }
    };
    createProgram(gl, vertSrc, fragSrc) { const vert = this.compileShader(gl, gl.VERTEX_SHADER, vertSrc); const frag = this.compileShader(gl, gl.FRAGMENT_SHADER, fragSrc); if (!vert || !frag)
        return null; const program = gl.createProgram(); if (!program)
        return null; gl.attachShader(program, vert); gl.attachShader(program, frag); gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.warn('[MagnifyingGlassCursor] Program link failed:', gl.getProgramInfoLog(program));
        gl.deleteProgram(program);
        return null;
    } gl.deleteShader(vert); gl.deleteShader(frag); return program; }
    compileShader(gl, type, source) { const shader = gl.createShader(type); if (!shader)
        return null; gl.shaderSource(shader, source); gl.compileShader(shader); if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.warn('[MagnifyingGlassCursor] Shader compile failed:', gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
    } return shader; }
    disposeWebGL() { if (!this.gl)
        return; if (this.sceneTexture)
        this.gl.deleteTexture(this.sceneTexture); if (this.textTexture)
        this.gl.deleteTexture(this.textTexture); if (this.program)
        this.gl.deleteProgram(this.program); if (this.vao)
        this.gl.deleteVertexArray(this.vao); this.gl = null; this.sceneTexture = null; this.textTexture = null; this.program = null; this.vao = null; this.lastSceneTexWidth = 0; this.lastSceneTexHeight = 0; this.lastTextTexWidth = 0; this.lastTextTexHeight = 0; }
}
export function createJamOSMagnifyingGlass(config = {}) { return new JamOSMagnifyingGlassCursor(config); }
