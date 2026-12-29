import { getDOMPresenterEventOwner, getDOMPresenterPauseResumeDetail, isOfficialDOMPresenterPauseResumeEvent, reportBlockedDOMPresenterPauseResumeEvent } from './DOMPresenterEventGuard.js';
import { jamosInteractionSurface } from './input/JamOSInteractionSurface.js?v=keyboard-interaction-1';
// src/CursorSystem.ts
const PASS66_CURSOR_OWNER = 'dom-cursor-system';
function pass66CursorOwnerPaused() { try {
    return window.__jamosPass51?.isDOMPresenterPaused?.(PASS66_CURSOR_OWNER) === true || window.__jamosBrowserAnimationGate?.isOwnerPaused?.(PASS66_CURSOR_OWNER) === true;
}
catch { } return false; }
function lerpNumber(a, b, t) {
    return a + (b - a) * t;
}
function dampNumber(current, target, lambda, dt) {
    if (!Number.isFinite(current))
        return target;
    if (!Number.isFinite(target))
        return current;
    const safeLambda = Math.max(0, Number(lambda) || 0);
    const safeDt = Math.max(0, Number(dt) || 0);
    return lerpNumber(current, target, 1 - Math.exp(-safeLambda * safeDt));
}
// #endregion
export class JamOSCursor {
    // #region Constants
    static STYLE_ID = 'jamos-cursor-style';
    // #endregion
    // #region Config + State
    config;
    baseSkinSizes = null;
    isHoveringInteractable = false;
    isGrabbing = false;
    // When true, blocks real mouse/touch input and allows the tutorial to drive the cursor.
    isGhostDriving = false;
    lastVisualState = 'arrow';
    currentFrameIndex = 0;
    lastFrameTime = 0;
    mouse = { x: -100, y: -100 };
    lastMouse = { x: -100, y: -100 };
    history = [];
    ripples = [];
    cursorEl;
    cursorCoreGroupEl = null;
    arrowLayerEl = null;
    handLayerEl = null;
    dockStandInRingEl = null;
    dockLensViewportEl = null;
    dockLensCanvasEl = null;
    dockLensCtx = null;
    dockLensGlareEl = null;
    dockLensCaptureCanvas = null;
    dockLensCaptureCtx = null;
    dockLensDpr = 1;
    dockLensRenderFrame = 0;
    _dockShapeBlendT = 0;
    _dockShapeBlendTargetT = 0;
    _dockShapeBlendLastTs = 0;
    _dockHoverScaleBlendT = 0;
    _dockHoverScaleBlendTargetT = 0;
    _dockShapeDisplayW = 0;
    _dockShapeDisplayH = 0;
    _dockShapeMetricsInitialized = false;
    _lastDockVisualHoverKind = 'none';
    _dockTransitionRestoreRaf = null;
    dockLensConfig = {
        enabled: true,
        zoom: 1.65,
        capturePaddingPx: 10,
        maxDevicePixelRatio: 1.75,
        frameSkip: 2,
        tintCss: 'rgba(64, 188, 255, 0.08)',
        vignetteStrength: 0.18,
        glareOpacity: 0.20,
    };
    isHoveringDock = false;
    isHoveringDockIcon = false;
    dockLensSampleRect = null;
    dockHoverKind = 'none';
    dockHoverVisualScale = 1;
    canvas;
    ctx;
    debugContainer = null;
    debugContent = null;
    isHoveringInterface = false;
    rafId = null;
    disposed = false;
    pass66DomPresenterPaused = false;
    dpr = 1;
    assetsPreloaded = false;
    inputEnabled = true;
    effectsEnabled = true;
    requestedVisible = true;
    bootHoldActive = false;
    revealTimer = null;
    externalCursorVisualOwnerActive = false;
    xrBrowserWebModalActive = false;
    trailOriginOverride = null;
    onResizeBound = () => this.resize();
    onKeydownBound = (e) => this.onKeyDown(e);
    onFocusInBound = (e) => this.onFocusIn(e);
    onMouseMoveBound = (e) => this.onMouseMove(e);
    onMouseDownBound = (e) => this.onMouseDown(e);
    onTouchStartBound = (e) => this.onTouchStart(e);
    onTouchMoveBound = (e) => this.onTouchMove(e);
    onPointerMoveBound = (e) => this.onPointerMove(e);
    onPointerDownBound = (e) => this.onPointerDown(e);
    onXRBrowserWebModalChangeBound = (e) => this.onXRBrowserWebModalChange(e);
    pass66DomPresenterPauseBound = (e) => { if (!isOfficialDOMPresenterPauseResumeEvent(e)) {
        reportBlockedDOMPresenterPauseResumeEvent('pause', e);
        return;
    } const d = getDOMPresenterPauseResumeDetail(e); if (getDOMPresenterEventOwner(e) === PASS66_CURSOR_OWNER)
        this.setPass66DOMPresenterPaused(true, String(d.reason ?? 'pause-event')); };
    pass66DomPresenterResumeBound = (e) => { if (!isOfficialDOMPresenterPauseResumeEvent(e)) {
        reportBlockedDOMPresenterPauseResumeEvent('resume', e);
        return;
    } const d = getDOMPresenterPauseResumeDetail(e); if (getDOMPresenterEventOwner(e) === PASS66_CURSOR_OWNER)
        this.setPass66DOMPresenterPaused(false, String(d.reason ?? 'resume-event')); };
    // #endregion
    // #region Ctor
    constructor(overrides) {
        const defaults = {
            features: { showTrail: true, showCode: true, showSwipe: true, showClick: true, showMesh: true },
            geometry: { cursorSize: 32, apexOffset: { x: 0, y: -14 } },
            physics: { trailLength: 20, trailConnectDist: 60, moveThreshold: 2, swipeThreshold: 4, rippleSpeed: 2.5, rippleLife: 50 },
            colors: { trail: '#00f0ff', ripple: '#00f0ff' },
            skin: {
                enabled: true,
                animationSpeed: 45,
                assets: {
                    arrow: '/images/cursor-arrow.png',
                    handOpen: '/images/hand-01-open.png',
                    handClosed: '/images/hand-07-powered.png',
                    grabSequence: [
                        '/images/hand-01-open.png',
                        '/images/hand-02-closing.png',
                        '/images/hand-03-closed.png',
                        '/images/hand-04-fist.png',
                        '/images/hand-05-ignite.png',
                        '/images/hand-06-spread.png',
                        '/images/hand-07-powered.png'
                    ]
                },
                sizes: { arrow: 32, hand: 32, grab: 32 }
            },
            boot: {
                deferSkinPreload: false,
                startVisible: true,
                startInteractive: true
            }
        };
        this.config = { ...defaults, ...overrides };
        if (overrides?.features)
            this.config.features = { ...defaults.features, ...overrides.features };
        if (overrides?.geometry)
            this.config.geometry = { ...defaults.geometry, ...overrides.geometry };
        if (overrides?.skin) {
            this.config.skin = { ...defaults.skin, ...overrides.skin };
            if (overrides.skin.assets) {
                this.config.skin.assets = { ...defaults.skin.assets, ...overrides.skin.assets };
            }
            if (overrides.skin.sizes) {
                this.config.skin.sizes = { ...defaults.skin.sizes, ...overrides.skin.sizes };
            }
        }
        if (overrides?.boot) {
            this.config.boot = { ...defaults.boot, ...overrides.boot };
        }
        if (this.config.skin) {
            this.baseSkinSizes = { ...this.config.skin.sizes };
            if (!this.config.boot?.deferSkinPreload) {
                this.primeAssets();
            }
        }
        this.requestedVisible = this.config.boot?.startVisible ?? true;
        const startInteractive = this.config.boot?.startInteractive ?? true;
        this.inputEnabled = startInteractive;
        this.effectsEnabled = startInteractive;
        this.syncCursorModeGlobals();
        try {
            window.addEventListener('jamos:dom-presenter-pause', this.pass66DomPresenterPauseBound);
        }
        catch { }
        try {
            window.addEventListener('jamos:dom-presenter-resume', this.pass66DomPresenterResumeBound);
        }
        catch { }
        this.cursorEl = document.getElementById('custom-cursor');
        this.canvas = document.getElementById('cursor-canvas');
        this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
        if (this.cursorEl && this.canvas && this.ctx) {
            this.init();
        }
    }
    // #endregion
    // #region Preloading
    preloadImages() {
        if (this.assetsPreloaded)
            return;
        const skin = this.config.skin;
        if (!skin)
            return;
        this.assetsPreloaded = true;
        const urls = new Set();
        urls.add(skin.assets.arrow);
        urls.add(skin.assets.handOpen);
        urls.add(skin.assets.handClosed);
        skin.assets.grabSequence?.forEach((src) => urls.add(src));
        urls.forEach((src) => {
            const img = new Image();
            img.src = src;
        });
    }
    // #endregion
    // #region Public API
    setPass66DOMPresenterPaused(paused, reason = '') {
        if (this.pass66DomPresenterPaused === paused)
            return;
        this.pass66DomPresenterPaused = paused;
        if (paused) {
            if (this.rafId !== null) {
                try {
                    cancelAnimationFrame(this.rafId);
                }
                catch { }
                this.rafId = null;
            }
            if (this._dockTransitionRestoreRaf !== null) {
                try {
                    cancelAnimationFrame(this._dockTransitionRestoreRaf);
                }
                catch { }
                this._dockTransitionRestoreRaf = null;
            }
            this.isGhostDriving = false;
            this.applyInterfaceHoverState(false);
            this.clearTransientEffects();
            try {
                this.cursorEl?.setAttribute('data-jamos-pass66-paused', 'true');
            }
            catch { }
            try {
                if (this.canvas)
                    this.canvas.dataset.jamosPass66Paused = 'true';
            }
            catch { }
            try {
                console.debug('[DOMPresenterPause] CursorSystem released browser presenter for immersive', { reason });
            }
            catch { }
        }
        else {
            try {
                this.cursorEl?.removeAttribute('data-jamos-pass66-paused');
            }
            catch { }
            try {
                if (this.canvas)
                    delete this.canvas.dataset.jamosPass66Paused;
            }
            catch { }
            if (!this.disposed && this.rafId === null)
                this.animate();
        }
        this.syncVisibility();
    }
    releaseBrowserPresenterForImmersive(reason = 'immersive-entry') { this.setPass66DOMPresenterPaused(true, reason); }
    resumeBrowserPresenterAfterImmersive(reason = 'immersive-exit') { this.setPass66DOMPresenterPaused(false, reason); }
    setHoverState(hovering) {
        if (this.isHoveringInteractable === hovering)
            return;
        this.isHoveringInteractable = hovering;
        this.updateVisualState();
    }
    setGrabState(grabbing) {
        if (this.isGrabbing === grabbing)
            return;
        this.isGrabbing = grabbing;
        this.updateVisualState();
    }
    setDockHoverState(overDock, overIcon, hoverKind = 'icon') {
        const nextDock = !!overDock;
        const nextIcon = !!overIcon;
        const nextKind = nextIcon
            ? (hoverKind === 'folder' ? 'folder' : 'icon')
            : 'none';
        if (this.isHoveringDock === nextDock && this.isHoveringDockIcon === nextIcon && this.dockHoverKind === nextKind)
            return;
        this.isHoveringDock = nextDock;
        this.isHoveringDockIcon = nextIcon;
        this.dockHoverKind = nextKind;
        if (!nextIcon)
            this.dockLensSampleRect = null;
        this.updateVisualState();
    }
    setDockLensSampleRect(rect) {
        if (!rect) {
            this.dockLensSampleRect = null;
            return;
        }
        const x = Number(rect.x);
        const y = Number(rect.y);
        const w = Number(rect.w);
        const h = Number(rect.h);
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
            this.dockLensSampleRect = null;
            return;
        }
        this.dockLensSampleRect = {
            x,
            y,
            w,
            h,
            shape: rect.shape === 'rounded-rect' ? 'rounded-rect' : 'circle',
            hoverKind: rect.hoverKind === 'folder'
                ? 'folder'
                : (rect.hoverKind === 'icon' ? 'icon' : undefined),
            cornerRadiusPx: Number.isFinite(Number(rect.cornerRadiusPx)) ? Math.max(0, Number(rect.cornerRadiusPx)) : undefined,
            captureX: Number.isFinite(Number(rect.captureX)) ? Number(rect.captureX) : undefined,
            captureY: Number.isFinite(Number(rect.captureY)) ? Number(rect.captureY) : undefined,
            captureW: Number.isFinite(Number(rect.captureW)) ? Math.max(1, Number(rect.captureW)) : undefined,
            captureH: Number.isFinite(Number(rect.captureH)) ? Math.max(1, Number(rect.captureH)) : undefined,
            captureCornerRadiusPx: Number.isFinite(Number(rect.captureCornerRadiusPx)) ? Math.max(0, Number(rect.captureCornerRadiusPx)) : undefined,
        };
    }
    setDockHoverVisualScale(scale) {
        const next = Math.max(0.75, Math.min(2.5, Number(scale) || 1));
        if (Math.abs(this.dockHoverVisualScale - next) < 0.001)
            return;
        this.dockHoverVisualScale = next;
        this.updateVisualState();
    }
    setSemanticDockHoverState(state) {
        this.setDockHoverState(!!state?.isDockBackgroundHoverActive, !!state?.isDockIconHoverActive, state?.hoverKind === 'folder' ? 'folder' : 'icon');
    }
    // Backward-compatible alias for older main.ts paths used in this conversation.
    setDockIconArrowSuppressed(suppressed) {
        this.setDockHoverState(!!suppressed, !!suppressed);
    }
    // Backward-compatible alias for the retired inner-core approach.
    setInnerCoreSuppressed(suppressed) {
        this.setDockHoverState(!!suppressed, !!suppressed);
    }
    setSkinEnabled(enabled) {
        if (this.config.skin) {
            this.config.skin.enabled = enabled;
            this.syncCursorModeGlobals();
            this.updateVisualState();
        }
    }
    setCursorScale(scale) {
        this.config.geometry.cursorSize = 32 * scale;
        if (this.config.skin && this.baseSkinSizes) {
            this.config.skin.sizes.arrow = this.baseSkinSizes.arrow * scale;
            this.config.skin.sizes.hand = this.baseSkinSizes.hand * scale;
            this.config.skin.sizes.grab = this.baseSkinSizes.grab * scale;
        }
        this.updateVisualState();
    }
    primeAssets() {
        this.preloadImages();
    }
    setInteractionEnabled(enabled) {
        if (this.inputEnabled === enabled && this.effectsEnabled === enabled)
            return;
        this.inputEnabled = enabled;
        this.effectsEnabled = enabled;
        if (!enabled) {
            this.clearTransientEffects();
            return;
        }
        this.lastMouse = { x: this.mouse.x, y: this.mouse.y };
        this.updateVisualState();
    }
    setBootHoldActive(active) {
        if (this.bootHoldActive === active)
            return;
        this.bootHoldActive = active;
        if (this.revealTimer !== null) {
            clearTimeout(this.revealTimer);
            this.revealTimer = null;
        }
        if (active)
            this.setInteractionEnabled(false);
        this.syncVisibility();
    }
    revealAfterBootFade(durationMs = 900, onComplete) {
        this.primeAssets();
        this.bootHoldActive = false;
        this.syncVisibility();
        if (!this.requestedVisible) {
            this.setInteractionEnabled(true);
            onComplete?.();
            return;
        }
        this.setInteractionEnabled(false);
        if (!this.cursorEl) {
            this.setInteractionEnabled(true);
            onComplete?.();
            return;
        }
        const duration = Math.max(0, durationMs | 0);
        this.cursorEl.style.display = 'block';
        this.cursorEl.style.opacity = '0';
        this.cursorEl.style.transition = `opacity ${duration}ms ease`;
        if (this.canvas) {
            this.canvas.style.display = 'block';
            this.canvas.style.opacity = '0';
            this.canvas.style.transition = `opacity ${duration}ms ease`;
        }
        requestAnimationFrame(() => {
            if (this.cursorEl)
                this.cursorEl.style.opacity = '1';
            if (this.canvas)
                this.canvas.style.opacity = '1';
        });
        const finish = () => {
            this.revealTimer = null;
            if (this.cursorEl)
                this.cursorEl.style.transition = '';
            if (this.canvas)
                this.canvas.style.transition = '';
            this.setInteractionEnabled(true);
            onComplete?.();
        };
        if (duration <= 0) {
            finish();
            return;
        }
        this.revealTimer = window.setTimeout(finish, duration);
    }
    setVisible(visible) {
        this.requestedVisible = visible;
        this.syncVisibility();
    }
    getCursorPosition() {
        return { x: this.mouse.x, y: this.mouse.y };
    }
    isEffectivelyVisible() {
        return this.requestedVisible && !this.bootHoldActive && !this.externalCursorVisualOwnerActive;
    }
    isCustomCursorVisualVisible() {
        return this.requestedVisible && !this.bootHoldActive && !this.externalCursorVisualOwnerActive;
    }
    setExternalCursorVisualOwnerActive(active) {
        const next = !!active;
        if (this.externalCursorVisualOwnerActive === next)
            return;
        this.externalCursorVisualOwnerActive = next;
        this.syncVisibility();
    }
    setTrailOriginOverride(x, y) {
        if (Number.isFinite(x) && Number.isFinite(y)) {
            this.trailOriginOverride = { x: Number(x), y: Number(y) };
            return;
        }
        this.trailOriginOverride = null;
    }
    setDebugVisible(visible) {
        if (!this.debugContainer)
            return;
        this.debugContainer.style.display = visible ? 'flex' : 'none';
        if (!visible)
            this.applyInterfaceHoverState(false);
        else
            this.recheckHoverAtCurrentPointer();
    }
    setDebugPosition(x, y) {
        if (!this.debugContainer)
            return;
        this.debugContainer.style.left = `${x}px`;
        this.debugContainer.style.top = `${y}px`;
        this.debugContainer.style.bottom = 'auto';
        this.debugContainer.style.right = 'auto';
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        if (this.rafId !== null)
            cancelAnimationFrame(this.rafId);
        try {
            window.removeEventListener('jamos:dom-presenter-pause', this.pass66DomPresenterPauseBound);
        }
        catch { }
        try {
            window.removeEventListener('jamos:dom-presenter-resume', this.pass66DomPresenterResumeBound);
        }
        catch { }
        if (this.revealTimer !== null)
            clearTimeout(this.revealTimer);
        if (this._dockTransitionRestoreRaf !== null)
            cancelAnimationFrame(this._dockTransitionRestoreRaf);
        window.removeEventListener('resize', this.onResizeBound);
        window.removeEventListener('keydown', this.onKeydownBound);
        window.removeEventListener('jamos:xr-browser-modal-change', this.onXRBrowserWebModalChangeBound);
        document.removeEventListener('focusin', this.onFocusInBound, true);
        const usePointer = 'PointerEvent' in window;
        if (usePointer) {
            document.removeEventListener('pointermove', this.onPointerMoveBound);
            document.removeEventListener('pointerdown', this.onPointerDownBound);
        }
        else {
            document.removeEventListener('mousemove', this.onMouseMoveBound);
            document.removeEventListener('mousedown', this.onMouseDownBound);
        }
        if (this.debugContainer?.parentElement)
            this.debugContainer.parentElement.removeChild(this.debugContainer);
        const style = document.getElementById(JamOSCursor.STYLE_ID);
        if (style?.parentElement)
            style.parentElement.removeChild(style);
        document.documentElement.classList.remove('jam-cursor-hide-native');
        document.body.classList.remove('jam-cursor-hide-native');
        document.documentElement.style.cursor = '';
        document.body.style.cursor = '';
    }
    // #endregion
    // #region Init
    init() {
        this.ensureCursorCSS();
        this.ensureCursorGraphicLayers();
        this.resize();
        window.addEventListener('resize', this.onResizeBound);
        window.addEventListener('jamos:xr-browser-modal-change', this.onXRBrowserWebModalChangeBound);
        this.cursorEl.style.pointerEvents = 'none';
        if (this.canvas)
            this.canvas.style.pointerEvents = 'none';
        this.syncVisibility();
        this.updateVisualState();
        if (!this.inputEnabled) {
            this.clearTransientEffects();
        }
        this.applyInterfaceHoverState(false);
        this.createDebugPanel();
        const usePointer = 'PointerEvent' in window;
        if (usePointer) {
            document.addEventListener('pointermove', this.onPointerMoveBound, { passive: true });
            document.addEventListener('pointerdown', this.onPointerDownBound, { passive: true });
        }
        else {
            document.addEventListener('mousemove', this.onMouseMoveBound, { passive: true });
            document.addEventListener('mousedown', this.onMouseDownBound, { passive: true });
            document.addEventListener('touchstart', this.onTouchStartBound, { passive: true });
            document.addEventListener('touchmove', this.onTouchMoveBound, { passive: true });
        }
        document.addEventListener('focusin', this.onFocusInBound, true);
        window.addEventListener('keydown', this.onKeydownBound);
        if (!this.pass66DomPresenterPaused && !pass66CursorOwnerPaused())
            this.animate();
    }
    // #endregion
    // #region Visuals & CSS
    ensureCursorCSS() {
        if (document.getElementById(JamOSCursor.STYLE_ID))
            return;
        const style = document.createElement('style');
        style.id = JamOSCursor.STYLE_ID;
        style.textContent = `
      html.jam-cursor-hide-native, body.jam-cursor-hide-native { cursor: none !important; }
      #cursor-debug-panel, #cursor-debug-panel *, #gui-host, #gui-host *, .t3d-debug-container, .t3d-debug-container * { cursor: auto !important; }

      #cursor-canvas {
        position: fixed;
        inset: 0;
        width: 100%;
        height: 100%;
        z-index: 2147483646 !important;
        pointer-events: none !important;
      }

      #custom-cursor {
        position: fixed;
        top: 0;
        left: 0;
        z-index: 2147483647 !important;
        pointer-events: none !important;
        transform-origin: center center;
        will-change: transform, opacity;
        overflow: visible;
      }

      #custom-cursor.graphic-mode {
        background: transparent !important;
        transition: width 0.1s ease-out, height 0.1s ease-out;
      }

      #custom-cursor .jamos-cursor-core-group {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        opacity: 1;
        filter: blur(0px);
        transition: opacity 0.3s ease-out, filter 0.3s ease-out;
        will-change: opacity, filter;
        pointer-events: none !important;
      }

      #custom-cursor .jamos-cursor-arrow-layer,
      #custom-cursor .jamos-cursor-hand-layer,
      #custom-cursor .jamos-dock-stand-in-ring {
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        background-color: transparent;
        background-repeat: no-repeat;
        background-position: center;
        background-size: contain;
        pointer-events: none !important;
      }

      #custom-cursor .jamos-cursor-arrow-layer {
        z-index: 0;
        will-change: transform, opacity;
      }

      #custom-cursor .jamos-cursor-hand-layer {
        z-index: 1;
        opacity: 0;
        will-change: transform, opacity, filter;
        transition: opacity 0.12s ease, width 0.1s ease-out, height 0.1s ease-out;
      }

      #custom-cursor .jamos-dock-stand-in-ring {
        z-index: 2;
        box-sizing: border-box;
        border-radius: var(--jamos-dock-ring-radius, 50%);
        overflow: hidden;
        opacity: 0;
        filter: blur(10px);
        transform: translate(-50%, -50%) scale(var(--jamos-dock-ring-scale, 1));
        transition: opacity 0.3s ease-out, filter 0.3s ease-out;
        will-change: opacity, filter, transform, width, height, border-radius;
      }

      #custom-cursor .jamos-dock-lens-viewport,
      #custom-cursor .jamos-dock-lens-glare {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        pointer-events: none !important;
      }

      #custom-cursor .jamos-dock-lens-viewport {
        overflow: hidden;
        opacity: 0;
        transition: opacity 0.18s ease-out;
        background: rgba(5, 10, 18, 0.08);
      }

      #custom-cursor .jamos-dock-lens-canvas {
        display: block;
        width: 100%;
        height: 100%;
        border-radius: inherit;
      }

      #custom-cursor .jamos-dock-lens-glare {
        opacity: 0;
        transition: opacity 0.18s ease-out;
        background:
          radial-gradient(circle at 33% 28%, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.12) 16%, rgba(255,255,255,0.00) 38%),
          linear-gradient(140deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.00) 38%, rgba(255,255,255,0.09) 100%);
        mix-blend-mode: screen;
      }

      /* Rounded-rect folder hover: stretch the glare highlight to fill the wider shape */
      #custom-cursor .jamos-dock-lens-glare[data-dock-hover-shape="rounded-rect"] {
        background:
          radial-gradient(ellipse at 33% 28%, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.12) 20%, rgba(255,255,255,0.00) 44%),
          linear-gradient(140deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.00) 38%, rgba(255,255,255,0.09) 100%);
      }

      #custom-cursor.state-hover .jamos-cursor-hand-layer,
      #custom-cursor.state-grab .jamos-cursor-hand-layer {
        opacity: 1;
      }

      #custom-cursor.state-dock-hover .jamos-cursor-core-group {
        opacity: 0;
        filter: blur(10px);
      }

      #custom-cursor.state-dock-hover .jamos-dock-stand-in-ring {
        opacity: 1;
        filter: blur(0px);
      }

      @keyframes cursor-cooldown-fade {
        0% { filter: drop-shadow(0 0 15px rgba(255, 140, 0, 0.9)); }
        100% { filter: drop-shadow(0 0 0 rgba(255, 140, 0, 0)); }
      }

      #custom-cursor .jamos-cursor-hand-layer.cooldown-active {
        animation: cursor-cooldown-fade 1.5s ease-out forwards;
      }

      @keyframes cursor-entry-fade {
        0% { filter: drop-shadow(0 0 20px rgba(0, 240, 255, 0.9)); }
        100% { filter: drop-shadow(0 0 0 rgba(0, 240, 255, 0)); }
      }

      #custom-cursor .jamos-cursor-hand-layer.entry-active {
        animation: cursor-entry-fade 2s ease-out forwards;
      }
    `.trim();
        document.head.appendChild(style);
    }
    ensureCursorGraphicLayers() {
        if (!this.cursorEl)
            return;
        let coreGroup = this.cursorEl.querySelector('.jamos-cursor-core-group');
        if (!coreGroup) {
            coreGroup = document.createElement('div');
            coreGroup.className = 'jamos-cursor-core-group';
            this.cursorEl.appendChild(coreGroup);
        }
        let arrow = coreGroup.querySelector('.jamos-cursor-arrow-layer');
        if (!arrow) {
            arrow = document.createElement('div');
            arrow.className = 'jamos-cursor-arrow-layer';
            coreGroup.appendChild(arrow);
        }
        let hand = coreGroup.querySelector('.jamos-cursor-hand-layer');
        if (!hand) {
            hand = document.createElement('div');
            hand.className = 'jamos-cursor-hand-layer';
            coreGroup.appendChild(hand);
        }
        let dockRing = this.cursorEl.querySelector('.jamos-dock-stand-in-ring');
        if (!dockRing) {
            dockRing = document.createElement('div');
            dockRing.className = 'jamos-dock-stand-in-ring';
            this.cursorEl.appendChild(dockRing);
        }
        let dockLensViewport = dockRing.querySelector('.jamos-dock-lens-viewport');
        if (!dockLensViewport) {
            dockLensViewport = document.createElement('div');
            dockLensViewport.className = 'jamos-dock-lens-viewport';
            dockRing.appendChild(dockLensViewport);
        }
        let dockLensCanvas = dockLensViewport.querySelector('.jamos-dock-lens-canvas');
        if (!dockLensCanvas) {
            dockLensCanvas = document.createElement('canvas');
            dockLensCanvas.className = 'jamos-dock-lens-canvas';
            dockLensViewport.appendChild(dockLensCanvas);
        }
        let dockLensGlare = dockRing.querySelector('.jamos-dock-lens-glare');
        if (!dockLensGlare) {
            dockLensGlare = document.createElement('div');
            dockLensGlare.className = 'jamos-dock-lens-glare';
            dockRing.appendChild(dockLensGlare);
        }
        Object.assign(coreGroup.style, {
            display: 'block',
            pointerEvents: 'none'
        });
        Object.assign(arrow.style, {
            display: 'block',
            pointerEvents: 'none'
        });
        Object.assign(hand.style, {
            display: 'block',
            pointerEvents: 'none'
        });
        Object.assign(dockRing.style, {
            display: 'block',
            pointerEvents: 'none'
        });
        Object.assign(dockLensViewport.style, {
            display: 'block',
            pointerEvents: 'none'
        });
        Object.assign(dockLensCanvas.style, {
            display: 'block',
            pointerEvents: 'none'
        });
        Object.assign(dockLensGlare.style, {
            display: 'block',
            pointerEvents: 'none'
        });
        this.cursorCoreGroupEl = coreGroup;
        this.arrowLayerEl = arrow;
        this.handLayerEl = hand;
        this.dockStandInRingEl = dockRing;
        this.dockLensViewportEl = dockLensViewport;
        this.dockLensCanvasEl = dockLensCanvas;
        this.dockLensCtx = dockLensCanvas.getContext('2d', { alpha: true });
        this.dockLensGlareEl = dockLensGlare;
        if (!this.dockLensCaptureCanvas) {
            this.dockLensCaptureCanvas = document.createElement('canvas');
            this.dockLensCaptureCtx = this.dockLensCaptureCanvas.getContext('2d', { alpha: true, willReadFrequently: false });
        }
    }
    // #region Web Dock Magnifier Anchor
    // The cursor itself remains pointer-owned, but the visible dock lens must
    // travel with the card target it is magnifying. CardRail supplies this
    // measured screen-space rect after layout/rail/grid transforms are applied.
    _getDockLensAnchorOffsetPx() {
        const rect = this.dockLensSampleRect;
        if (!this.isHoveringDockIcon || !rect)
            return { x: 0, y: 0 };
        const x = Number(rect.x) + Number(rect.w) * 0.5 - Number(this.mouse.x);
        const y = Number(rect.y) + Number(rect.h) * 0.5 - Number(this.mouse.y);
        return {
            x: Number.isFinite(x) ? x : 0,
            y: Number.isFinite(y) ? y : 0,
        };
    }
    // #endregion

    getActiveDockHoverKind() {
        if (!this.isHoveringDockIcon)
            return 'none';
        const rectKind = this.dockLensSampleRect?.hoverKind;
        if (this.dockHoverKind === 'folder' || rectKind === 'folder')
            return 'folder';
        if (this.dockHoverKind === 'icon' || rectKind === 'icon')
            return 'icon';
        // Legacy fallback only when an explicit hover kind was not supplied by the bridge.
        if (this.dockLensSampleRect?.shape === 'rounded-rect')
            return 'folder';
        return 'icon';
    }
    getActiveDockLensShape() {
        return this.getActiveDockHoverKind() === 'folder' ? 'rounded-rect' : 'circle';
    }
    getActiveDockLensCornerRadiusPx() {
        if (this.getActiveDockLensShape() !== 'rounded-rect')
            return 0;
        const rect = this.dockLensSampleRect;
        if (!rect)
            return Math.max(8, 10 * this.dockHoverVisualScale);
        const minSide = Math.max(1, Math.min(rect.w, rect.h));
        const base = Number(rect.cornerRadiusPx);
        if (Number.isFinite(base) && base > 0) {
            return Math.max(8, Math.min(minSide * 0.28, base * 0.72 * this.dockHoverVisualScale));
        }
        return Math.max(8, Math.min(minSide * 0.24, minSide * 0.24 * this.dockHoverVisualScale));
    }
    getDockHoverDefaultShapeBoost(shape) {
        if (shape !== 'circle')
            return 1;
        // Normal icon hover should visibly outgrow the cursor before morphing back out.
        // Keep zenith/maximized mode from over-inflating by using a milder baseline there.
        if (this.dockHoverVisualScale > 1.001)
            return 1.04;
        return 1.12;
    }
    _getDockShapeBlendTargetT() {
        return this.isHoveringDockIcon && this.getActiveDockHoverKind() === 'folder' ? 1 : 0;
    }
    _getDockHoverScaleBoostTarget() {
        const kind = this.getActiveDockHoverKind();
        if (kind === 'folder')
            return this.dockHoverVisualScale > 1.001 ? 1.20 : 1.26;
        if (kind === 'icon')
            return this.dockHoverVisualScale > 1.001 ? 1.16 : 1.24;
        return 1;
    }
    _getDockHoverAnimatedScaleMultiplier() {
        return lerpNumber(1, this._getDockHoverScaleBoostTarget(), this._dockHoverScaleBlendT);
    }
    _getDockRingDefaultBaseSizePx() {
        const skin = this.config.skin;
        if (skin && skin.enabled)
            return Math.max(8, Math.round(skin.sizes.arrow * this.dockHoverVisualScale));
        const cursorSize = Math.max(18, Math.round(this.config.geometry.cursorSize));
        const defaultRingSize = Math.max(18, Math.round(cursorSize * 1.08));
        return Math.max(8, Math.round(defaultRingSize * this.dockHoverVisualScale));
    }
    _getBlendedCornerPx(w, h, rectCornerRadiusPx) {
        const safeW = Math.max(1, Number(w) || 0);
        const safeH = Math.max(1, Number(h) || 0);
        const circleCornerPx = Math.min(safeW, safeH) * 0.5;
        const rectCornerPx = Math.max(0, Math.min(Number(rectCornerRadiusPx) || 0, Math.min(safeW, safeH) * 0.5));
        return lerpNumber(circleCornerPx, rectCornerPx, this._dockShapeBlendT);
    }
    _getDockShapeTargetMetrics() {
        const sampleRect = this.dockLensSampleRect;
        const visualScale = this.dockHoverVisualScale;
        const hoverScale = this._getDockHoverAnimatedScaleMultiplier();
        const activeDockKind = this.getActiveDockHoverKind();
        const defaultSize = this._getDockRingDefaultBaseSizePx() * hoverScale;
        let baseW = sampleRect ? Math.max(8, sampleRect.w * visualScale * hoverScale) : defaultSize;
        let baseH = sampleRect ? Math.max(8, sampleRect.h * visualScale * hoverScale) : defaultSize;
        if (activeDockKind === 'folder') {
            // Folder hover should animate larger, but still stay a rounded box
            // that hugs the folder instead of turning into a long pill or a circle.
            baseW *= 0.92;
            baseH *= 0.92;
            const sourceAspect = sampleRect ? (sampleRect.w / Math.max(1, sampleRect.h)) : 1.2;
            const targetFolderAspect = Math.max(1.14, Math.min(1.30, sourceAspect));
            if (baseW > baseH * targetFolderAspect)
                baseW = baseH * targetFolderAspect;
            if (baseW < baseH * targetFolderAspect)
                baseW = baseH * targetFolderAspect;
        }
        const circleSize = Math.max(baseW, baseH) * this.getDockHoverDefaultShapeBoost('circle');
        const t = this._dockShapeBlendT;
        const w = lerpNumber(circleSize, baseW, t);
        const h = lerpNumber(circleSize, baseH, t);
        const rectCornerPx = sampleRect
            ? this.getActiveDockLensCornerRadiusPx()
            : 0;
        const blendedCornerPx = this._getBlendedCornerPx(w, h, rectCornerPx);
        return {
            w,
            h,
            rectCornerPx,
            blendedCornerPx,
            datasetShape: t > 0.5 ? 'rounded-rect' : 'circle',
        };
    }
    _getDisplayedDockShapeMetrics() {
        const target = this._getDockShapeTargetMetrics();
        if (!this._dockShapeMetricsInitialized || !Number.isFinite(this._dockShapeDisplayW) || !Number.isFinite(this._dockShapeDisplayH) || this._dockShapeDisplayW <= 0 || this._dockShapeDisplayH <= 0) {
            this._dockShapeDisplayW = target.w;
            this._dockShapeDisplayH = target.h;
            this._dockShapeMetricsInitialized = true;
        }
        const w = this._dockShapeDisplayW > 0 ? this._dockShapeDisplayW : target.w;
        const h = this._dockShapeDisplayH > 0 ? this._dockShapeDisplayH : target.h;
        return {
            w,
            h,
            rectCornerPx: target.rectCornerPx,
            blendedCornerPx: this._getBlendedCornerPx(w, h, target.rectCornerPx),
            datasetShape: target.datasetShape,
        };
    }
    _tickDockShapeBlend(now) {
        const ts = Number(now);
        if (!Number.isFinite(ts))
            return;
        if (!(this._dockShapeBlendLastTs > 0)) {
            this._dockShapeBlendLastTs = ts;
        }
        const dt = Math.max(0.0001, Math.min(0.05, (ts - this._dockShapeBlendLastTs) / 1000));
        this._dockShapeBlendLastTs = ts;
        const prevT = this._dockShapeBlendT;
        const prevHoverScaleT = this._dockHoverScaleBlendT;
        const prevW = this._dockShapeDisplayW;
        const prevH = this._dockShapeDisplayH;
        this._dockShapeBlendTargetT = this._getDockShapeBlendTargetT();
        this._dockHoverScaleBlendTargetT = this.isHoveringDockIcon ? 1 : 0;
        const shouldSnapClosed = this._dockShapeBlendTargetT <= 0.0001 &&
            this._dockHoverScaleBlendTargetT <= 0.0001;
        if (shouldSnapClosed) {
            this._dockShapeBlendT = 0;
            this._dockHoverScaleBlendT = 0;
            const target = this._getDockShapeTargetMetrics();
            this._dockShapeDisplayW = target.w;
            this._dockShapeDisplayH = target.h;
            this._dockShapeMetricsInitialized = true;
        }
        else {
            const shapeBlendLambda = this._dockShapeBlendTargetT > this._dockShapeBlendT ? 24 : 18;
            this._dockShapeBlendT = dampNumber(this._dockShapeBlendT, this._dockShapeBlendTargetT, shapeBlendLambda, dt);
            if (Math.abs(this._dockShapeBlendT - this._dockShapeBlendTargetT) < 0.001) {
                this._dockShapeBlendT = this._dockShapeBlendTargetT;
            }
            // Important: circle icon hover must animate too, not just folder morph.
            // Before this, icon hover snapped directly to full size because the non-folder
            // path was treated like a fully-closed state.
            const hoverScaleLambda = this._dockHoverScaleBlendTargetT > this._dockHoverScaleBlendT ? 26 : 15;
            this._dockHoverScaleBlendT = dampNumber(this._dockHoverScaleBlendT, this._dockHoverScaleBlendTargetT, hoverScaleLambda, dt);
            if (Math.abs(this._dockHoverScaleBlendT - this._dockHoverScaleBlendTargetT) < 0.001) {
                this._dockHoverScaleBlendT = this._dockHoverScaleBlendTargetT;
            }
            const target = this._getDockShapeTargetMetrics();
            if (!this._dockShapeMetricsInitialized || !Number.isFinite(this._dockShapeDisplayW) || !Number.isFinite(this._dockShapeDisplayH) || this._dockShapeDisplayW <= 0 || this._dockShapeDisplayH <= 0) {
                this._dockShapeDisplayW = target.w;
                this._dockShapeDisplayH = target.h;
                this._dockShapeMetricsInitialized = true;
            }
            else {
                const metricLambda = this._dockHoverScaleBlendTargetT > prevHoverScaleT ? 24 : 18;
                this._dockShapeDisplayW = dampNumber(this._dockShapeDisplayW, target.w, metricLambda, dt);
                this._dockShapeDisplayH = dampNumber(this._dockShapeDisplayH, target.h, metricLambda, dt);
                if (Math.abs(this._dockShapeDisplayW - target.w) < 0.01)
                    this._dockShapeDisplayW = target.w;
                if (Math.abs(this._dockShapeDisplayH - target.h) < 0.01)
                    this._dockShapeDisplayH = target.h;
            }
        }
        const changed = Math.abs(this._dockShapeBlendT - prevT) > 0.0005 ||
            Math.abs(this._dockHoverScaleBlendT - prevHoverScaleT) > 0.0005 ||
            Math.abs(this._dockShapeDisplayW - prevW) > 0.01 ||
            Math.abs(this._dockShapeDisplayH - prevH) > 0.01;
        if (changed)
            this.updateVisualState();
    }
    _traceRoundRectPath(ctx, x, y, w, h, radiusPx) {
        const r = Math.max(0, Math.min(radiusPx, Math.min(w, h) * 0.5));
        if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(x, y, w, h, r);
            return;
        }
        if (r <= 0.5) {
            ctx.rect(x, y, w, h);
            return;
        }
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }
    applyDockLensClipPath(ctx, w, h, cornerRadiusPx) {
        ctx.beginPath();
        this._traceRoundRectPath(ctx, 0, 0, w, h, cornerRadiusPx);
        ctx.clip();
    }
    clearDockHoverLensOutput() {
        if (this.dockLensCtx && this.dockLensCanvasEl) {
            this.dockLensCtx.clearRect(0, 0, this.dockLensCanvasEl.width, this.dockLensCanvasEl.height);
        }
        if (this.dockLensCaptureCtx && this.dockLensCaptureCanvas) {
            this.dockLensCaptureCtx.clearRect(0, 0, this.dockLensCaptureCanvas.width, this.dockLensCaptureCanvas.height);
        }
    }
    applyDockHoverTransitionMode(mode) {
        const coreGroup = this.cursorCoreGroupEl;
        const dockRing = this.dockStandInRingEl;
        const lensViewport = this.dockLensViewportEl;
        const lensGlare = this.dockLensGlareEl;
        const useDefault = mode === 'default';
        const coreTransition = useDefault ? 'opacity 0.3s ease-out, filter 0.3s ease-out' : 'none';
        const ringTransition = useDefault ? 'opacity 0.3s ease-out, filter 0.3s ease-out, transform 0.14s ease-out' : 'none';
        const lensTransition = useDefault ? 'opacity 0.18s ease-out' : 'none';
        if (coreGroup)
            coreGroup.style.transition = coreTransition;
        if (dockRing)
            dockRing.style.transition = ringTransition;
        if (lensViewport)
            lensViewport.style.transition = lensTransition;
        if (lensGlare)
            lensGlare.style.transition = lensTransition;
    }
    queueRestoreDockHoverTransitions() {
        if (this._dockTransitionRestoreRaf !== null) {
            cancelAnimationFrame(this._dockTransitionRestoreRaf);
            this._dockTransitionRestoreRaf = null;
        }
        this._dockTransitionRestoreRaf = requestAnimationFrame(() => {
            this._dockTransitionRestoreRaf = null;
            this.applyDockHoverTransitionMode('default');
        });
    }
    getOrderedMagnifiableCanvases() {
        const canvases = [];
        const jamosCanvas = window.__JAMOS_CANVAS__;
        if (jamosCanvas)
            canvases.push(jamosCanvas);
        const allCanvases = Array.from(document.querySelectorAll('canvas'));
        allCanvases.sort((a, b) => {
            if (a === b)
                return 0;
            const za = Number.parseFloat(getComputedStyle(a).zIndex || '0');
            const zb = Number.parseFloat(getComputedStyle(b).zIndex || '0');
            if (Number.isFinite(za) && Number.isFinite(zb) && za !== zb)
                return za - zb;
            const pos = a.compareDocumentPosition(b);
            if (pos & Node.DOCUMENT_POSITION_FOLLOWING)
                return -1;
            if (pos & Node.DOCUMENT_POSITION_PRECEDING)
                return 1;
            return 0;
        });
        for (const canvas of allCanvases) {
            if (canvases.includes(canvas))
                continue;
            if (canvas === this.canvas)
                continue;
            if (canvas === this.dockLensCanvasEl)
                continue;
            if (canvas === this.dockLensCaptureCanvas)
                continue;
            if (canvas.id === 'cursor-canvas')
                continue;
            if (canvas.dataset.magnifierExclude === 'true')
                continue;
            if (this.cursorEl?.contains(canvas))
                continue;
            canvases.push(canvas);
        }
        return canvases;
    }
    blitDockLensCanvasIntersection(canvas, captureX, captureY, captureCssW, captureCssH, dpr) {
        const captureCtx = this.dockLensCaptureCtx;
        if (!captureCtx)
            return;
        if (!canvas || canvas.width <= 0 || canvas.height <= 0)
            return;
        if (canvas.offsetWidth <= 0 || canvas.offsetHeight <= 0)
            return;
        const style = getComputedStyle(canvas);
        if (style.display === 'none' || style.visibility === 'hidden')
            return;
        const opacity = Number.parseFloat(style.opacity || '1');
        if (opacity < 0.01)
            return;
        const rect = canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0)
            return;
        const ix0 = Math.max(captureX, rect.left);
        const iy0 = Math.max(captureY, rect.top);
        const ix1 = Math.min(captureX + captureCssW, rect.right);
        const iy1 = Math.min(captureY + captureCssH, rect.bottom);
        if (ix1 <= ix0 || iy1 <= iy0)
            return;
        const sourceScaleX = canvas.width / rect.width;
        const sourceScaleY = canvas.height / rect.height;
        const sx = Math.max(0, (ix0 - rect.left) * sourceScaleX);
        const sy = Math.max(0, (iy0 - rect.top) * sourceScaleY);
        const sw = Math.max(0, (ix1 - ix0) * sourceScaleX);
        const sh = Math.max(0, (iy1 - iy0) * sourceScaleY);
        const dx = (ix0 - captureX) * dpr;
        const dy = (iy0 - captureY) * dpr;
        const dw = (ix1 - ix0) * dpr;
        const dh = (iy1 - iy0) * dpr;
        if (sw <= 0 || sh <= 0 || dw <= 0 || dh <= 0)
            return;
        try {
            captureCtx.globalAlpha = opacity;
            captureCtx.drawImage(canvas, sx, sy, sw, sh, dx, dy, dw, dh);
            captureCtx.globalAlpha = 1;
        }
        catch {
            captureCtx.globalAlpha = 1;
        }
    }
    renderDockHoverLens() {
        if (!this.dockLensConfig.enabled)
            return;
        if (!this.dockStandInRingEl || !this.dockLensCanvasEl || !this.dockLensCtx)
            return;
        if (!this.dockLensCaptureCanvas || !this.dockLensCaptureCtx)
            return;
        const lensRect = this.dockStandInRingEl.getBoundingClientRect();
        const cssW = Math.max(8, Math.round(lensRect.width));
        const cssH = Math.max(8, Math.round(lensRect.height));
        if (cssW <= 0 || cssH <= 0)
            return;
        this.dockLensDpr = Math.max(1, Math.min(window.devicePixelRatio || 1, this.dockLensConfig.maxDevicePixelRatio));
        const targetPxW = Math.max(16, Math.round(cssW * this.dockLensDpr));
        const targetPxH = Math.max(16, Math.round(cssH * this.dockLensDpr));
        if (this.dockLensCanvasEl.width !== targetPxW || this.dockLensCanvasEl.height !== targetPxH) {
            this.dockLensCanvasEl.width = targetPxW;
            this.dockLensCanvasEl.height = targetPxH;
            this.dockLensCtx = this.dockLensCanvasEl.getContext('2d', { alpha: true });
            if (!this.dockLensCtx)
                return;
        }
        const sampleRect = this.dockLensSampleRect;
        let captureX;
        let captureY;
        let captureCssW;
        let captureCssH;
        let localCenterX;
        let localCenterY;
        let visibleSpanX;
        let visibleSpanY;
        if (sampleRect) {
            const desiredCaptureX = Number.isFinite(Number(sampleRect.captureX)) ? Number(sampleRect.captureX) : sampleRect.x;
            const desiredCaptureY = Number.isFinite(Number(sampleRect.captureY)) ? Number(sampleRect.captureY) : sampleRect.y;
            const desiredCaptureW = Number.isFinite(Number(sampleRect.captureW)) ? Number(sampleRect.captureW) : sampleRect.w;
            const desiredCaptureH = Number.isFinite(Number(sampleRect.captureH)) ? Number(sampleRect.captureH) : sampleRect.h;
            captureCssW = Math.min(window.innerWidth, Math.max(sampleRect.w, Math.ceil(desiredCaptureW)));
            captureCssH = Math.min(window.innerHeight, Math.max(sampleRect.h, Math.ceil(desiredCaptureH)));
            const maxX = Math.max(0, window.innerWidth - captureCssW);
            const maxY = Math.max(0, window.innerHeight - captureCssH);
            captureX = Math.min(maxX, Math.max(0, Math.round(desiredCaptureX)));
            captureY = Math.min(maxY, Math.max(0, Math.round(desiredCaptureY)));
            const sampleCenterX = sampleRect.x + sampleRect.w * 0.5;
            const sampleCenterY = sampleRect.y + sampleRect.h * 0.5;
            localCenterX = Math.max(0, Math.min(1, (sampleCenterX - captureX) / Math.max(1, captureCssW)));
            localCenterY = Math.max(0, Math.min(1, (sampleCenterY - captureY) / Math.max(1, captureCssH)));
            visibleSpanX = Math.max(0.02, Math.min(1, sampleRect.w / Math.max(1, captureCssW)));
            visibleSpanY = Math.max(0.02, Math.min(1, sampleRect.h / Math.max(1, captureCssH)));
        }
        else {
            const visibleSourceDiameter = Math.max(8, Math.min(cssW, cssH) / Math.max(1.01, this.dockLensConfig.zoom));
            captureCssW = Math.min(window.innerWidth, Math.ceil(visibleSourceDiameter + this.dockLensConfig.capturePaddingPx * 2));
            captureCssH = Math.min(window.innerHeight, Math.ceil(visibleSourceDiameter + this.dockLensConfig.capturePaddingPx * 2));
            const maxX = Math.max(0, window.innerWidth - captureCssW);
            const maxY = Math.max(0, window.innerHeight - captureCssH);
            captureX = Math.min(maxX, Math.max(0, Math.round(this.mouse.x - captureCssW * 0.5)));
            captureY = Math.min(maxY, Math.max(0, Math.round(this.mouse.y - captureCssH * 0.5)));
            localCenterX = Math.max(0, Math.min(1, (this.mouse.x - captureX) / Math.max(1, captureCssW)));
            localCenterY = Math.max(0, Math.min(1, (this.mouse.y - captureY) / Math.max(1, captureCssH)));
            visibleSpanX = Math.max(0, Math.min(1, visibleSourceDiameter / Math.max(1, captureCssW)));
            visibleSpanY = Math.max(0, Math.min(1, visibleSourceDiameter / Math.max(1, captureCssH)));
        }
        const capturePxW = Math.max(1, Math.round(captureCssW * this.dockLensDpr));
        const capturePxH = Math.max(1, Math.round(captureCssH * this.dockLensDpr));
        if (this.dockLensCaptureCanvas.width !== capturePxW || this.dockLensCaptureCanvas.height !== capturePxH) {
            this.dockLensCaptureCanvas.width = capturePxW;
            this.dockLensCaptureCanvas.height = capturePxH;
        }
        const captureCtx = this.dockLensCaptureCtx;
        captureCtx.clearRect(0, 0, this.dockLensCaptureCanvas.width, this.dockLensCaptureCanvas.height);
        const canvases = this.getOrderedMagnifiableCanvases();
        for (const canvas of canvases) {
            this.blitDockLensCanvasIntersection(canvas, captureX, captureY, captureCssW, captureCssH, this.dockLensDpr);
        }
        const ctx = this.dockLensCtx;
        const w = this.dockLensCanvasEl.width;
        const h = this.dockLensCanvasEl.height;
        const cx = this.dockLensCaptureCanvas.width * localCenterX;
        const cy = this.dockLensCaptureCanvas.height * localCenterY;
        const sampleW = Math.max(1, this.dockLensCaptureCanvas.width * visibleSpanX);
        const sampleH = Math.max(1, this.dockLensCaptureCanvas.height * visibleSpanY);
        const sx = Math.max(0, Math.min(this.dockLensCaptureCanvas.width - sampleW, cx - sampleW * 0.5));
        const sy = Math.max(0, Math.min(this.dockLensCaptureCanvas.height - sampleH, cy - sampleH * 0.5));
        const displayedMetrics = this._getDisplayedDockShapeMetrics();
        const cornerRadiusPx = Math.max(0, displayedMetrics.blendedCornerPx * this.dockLensDpr);
        const activeDockKind = this.getActiveDockHoverKind();
        let drawSx = sx;
        let drawSy = sy;
        let drawSw = sampleW;
        let drawSh = sampleH;
        // Preserve the folder icon proportions inside the rounded-box lens so the
        // folder artwork does not look horizontally squashed when the hover shape widens.
        if (activeDockKind === 'folder') {
            const srcAspect = sampleW / Math.max(1, sampleH);
            const dstAspect = w / Math.max(1, h);
            if (Math.abs(srcAspect - dstAspect) > 0.01) {
                if (srcAspect > dstAspect) {
                    const targetSw = Math.max(1, sampleH * dstAspect);
                    drawSx = sx + (sampleW - targetSw) * 0.5;
                    drawSw = targetSw;
                }
                else {
                    const targetSh = Math.max(1, sampleW / dstAspect);
                    drawSy = sy + (sampleH - targetSh) * 0.5;
                    drawSh = targetSh;
                }
            }
        }
        ctx.clearRect(0, 0, w, h);
        ctx.save();
        this.applyDockLensClipPath(ctx, w, h, cornerRadiusPx);
        ctx.drawImage(this.dockLensCaptureCanvas, drawSx, drawSy, drawSw, drawSh, 0, 0, w, h);
        ctx.fillStyle = this.dockLensConfig.tintCss;
        ctx.fillRect(0, 0, w, h);
        // ── Shape-matched vignette ────────────────────────────────────
        // Blend the outer reach from a circular edge radius to the half-diagonal
        // so the darkening follows the morph instead of snapping.
        const vigInner = Math.min(w, h) * 0.18;
        const circleOuter = Math.min(w, h) * 0.5;
        const rectOuter = Math.sqrt(w * w + h * h) * 0.5;
        const vigOuter = lerpNumber(circleOuter, rectOuter, this._dockShapeBlendT);
        const vignette = ctx.createRadialGradient(w * 0.5, h * 0.5, vigInner, w * 0.5, h * 0.5, vigOuter);
        vignette.addColorStop(0, 'rgba(0,0,0,0)');
        vignette.addColorStop(1, `rgba(0,0,0,${this.dockLensConfig.vignetteStrength})`);
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
    }
    clearTransientEffects() {
        this.history = [];
        this.ripples = [];
        this.isHoveringInteractable = false;
        this.isGrabbing = false;
        this.isHoveringDock = false;
        this.isHoveringDockIcon = false;
        this.dockLensSampleRect = null;
        this.dockHoverKind = 'none';
        this._dockShapeBlendT = 0;
        this._dockShapeBlendTargetT = 0;
        this._dockShapeBlendLastTs = 0;
        this._dockHoverScaleBlendT = 0;
        this._dockHoverScaleBlendTargetT = 0;
        this._dockShapeDisplayW = 0;
        this._dockShapeDisplayH = 0;
        this._dockShapeMetricsInitialized = false;
        this.currentFrameIndex = 0;
        this.clearDockHoverLensOutput();
        if (this.ctx)
            this.ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        this.updateVisualState();
    }
    syncVisibility() {
        if (!this.cursorEl)
            return;
        const effectiveVisible = this.requestedVisible && !this.bootHoldActive;
        const cursorVisualVisible = effectiveVisible && !this.externalCursorVisualOwnerActive;
        this.cursorEl.style.transition = 'opacity 220ms ease';
        this.cursorEl.style.display = cursorVisualVisible ? 'block' : 'none';
        this.cursorEl.style.opacity = cursorVisualVisible ? '1' : '0';
        if (this.canvas) {
            this.canvas.style.display = cursorVisualVisible ? 'block' : 'none';
            this.canvas.style.opacity = cursorVisualVisible ? (this.canvas.style.opacity || '1') : '0';
        }
        const html = document.documentElement;
        const body = document.body;
        if (!cursorVisualVisible) {
            this.isHoveringInterface = false;
            this.clearDockHoverLensOutput();
            html.classList.remove('jam-cursor-hide-native');
            body.classList.remove('jam-cursor-hide-native');
            html.style.cursor = '';
            body.style.cursor = '';
            return;
        }
        if (this.isHoveringInterface) {
            html.classList.remove('jam-cursor-hide-native');
            body.classList.remove('jam-cursor-hide-native');
            html.style.cursor = 'auto';
            body.style.cursor = 'auto';
            return;
        }
        html.classList.add('jam-cursor-hide-native');
        body.classList.add('jam-cursor-hide-native');
        html.style.cursor = 'none';
        body.style.cursor = 'none';
    }
    // CORE VISUAL UPDATE LOGIC
    updateVisualState() {
        if (!this.cursorEl)
            return;
        const skin = this.config.skin;
        const dockIconHoverActive = this.isHoveringDockIcon && !this.isGrabbing && this.currentFrameIndex <= 0;
        const currentDockVisualHoverKind = dockIconHoverActive ? this.getActiveDockHoverKind() : 'none';
        const exitingFolderDockHover = this._lastDockVisualHoverKind === 'folder' && currentDockVisualHoverKind !== 'folder';
        const enteringFolderDockHover = this._lastDockVisualHoverKind !== 'folder' && currentDockVisualHoverKind === 'folder';
        if (enteringFolderDockHover) {
            this.applyDockHoverTransitionMode('default');
        }
        else if (exitingFolderDockHover) {
            this.applyDockHoverTransitionMode('instant-close');
        }
        this.syncCursorModeGlobals();
        let currentState = 'arrow';
        if (this.isGrabbing || this.currentFrameIndex > 0) {
            currentState = 'grab';
        }
        else if (this.isHoveringInteractable && !dockIconHoverActive) {
            currentState = 'hover';
        }
        if (skin && skin.enabled && !dockIconHoverActive && this.lastVisualState === 'arrow' && currentState === 'hover') {
            this.triggerEntryEffect();
        }
        this.lastVisualState = currentState;
        if (skin && skin.enabled) {
            this.ensureCursorGraphicLayers();
            const arrowLayer = this.arrowLayerEl;
            const handLayer = this.handLayerEl;
            const coreGroup = this.cursorCoreGroupEl;
            const dockRing = this.dockStandInRingEl;
            const maxSize = Math.max(skin.sizes.arrow, skin.sizes.hand, skin.sizes.grab);
            this.cursorEl.classList.add('graphic-mode');
            this.cursorEl.classList.remove('state-arrow', 'state-hover', 'state-grab', 'state-dock-hover');
            this.cursorEl.classList.add(`state-${currentState}`);
            if (dockIconHoverActive)
                this.cursorEl.classList.add('state-dock-hover');
            this.cursorEl.style.width = `${maxSize}px`;
            this.cursorEl.style.height = `${maxSize}px`;
            this.cursorEl.style.backgroundImage = 'none';
            this.cursorEl.style.backgroundSize = '';
            this.cursorEl.style.backgroundRepeat = '';
            this.cursorEl.style.backgroundPosition = '';
            if (coreGroup) {
                coreGroup.style.opacity = dockIconHoverActive ? '0' : '1';
                coreGroup.style.filter = dockIconHoverActive ? 'blur(10px)' : 'blur(0px)';
            }
            if (arrowLayer) {
                arrowLayer.style.backgroundImage = `url("${skin.assets.arrow}")`;
                arrowLayer.style.width = `${skin.sizes.arrow}px`;
                arrowLayer.style.height = `${skin.sizes.arrow}px`;
                arrowLayer.style.opacity = '1';
            }
            if (handLayer) {
                let handAssetUrl = skin.assets.handOpen;
                let handSize = skin.sizes.hand;
                let handOpacity = '0';
                if (currentState === 'grab') {
                    handSize = skin.sizes.grab;
                    handOpacity = '1';
                    handAssetUrl = skin.assets.handClosed;
                    if (skin.assets.grabSequence && skin.assets.grabSequence.length > 0) {
                        const idx = Math.max(0, Math.min(this.currentFrameIndex, skin.assets.grabSequence.length - 1));
                        handAssetUrl = skin.assets.grabSequence[idx];
                    }
                }
                else if (currentState === 'hover') {
                    handOpacity = '1';
                    handAssetUrl = (skin.assets.grabSequence && skin.assets.grabSequence.length > 0)
                        ? skin.assets.grabSequence[0]
                        : skin.assets.handOpen;
                }
                else {
                    handAssetUrl = (skin.assets.grabSequence && skin.assets.grabSequence.length > 0)
                        ? skin.assets.grabSequence[0]
                        : skin.assets.handOpen;
                    handLayer.classList.remove('entry-active', 'cooldown-active');
                }
                handLayer.style.backgroundImage = `url("${handAssetUrl}")`;
                handLayer.style.width = `${handSize}px`;
                handLayer.style.height = `${handSize}px`;
                handLayer.style.opacity = dockIconHoverActive ? '0' : handOpacity;
            }
            if (dockRing) {
                const ringMetrics = this._getDisplayedDockShapeMetrics();
                const ringW = ringMetrics.w;
                const ringH = ringMetrics.h;
                const activeDockKind = this.getActiveDockHoverKind();
                const borderWidth = activeDockKind === 'folder'
                    ? Math.max(1.0, Math.min(ringW, ringH) * 0.022)
                    : Math.max(1.75, Math.min(ringW, ringH) * 0.05);
                const glowSize = activeDockKind === 'folder'
                    ? Math.max(6, Math.max(ringW, ringH) * 0.17)
                    : Math.max(10, Math.max(ringW, ringH) * 0.34);
                const ringColor = dockIconHoverActive ? 'rgba(255, 138, 0, 0.98)' : 'rgba(0, 240, 255, 0.82)';
                const glowColor = dockIconHoverActive ? 'rgba(255, 138, 0, 0.40)' : 'rgba(0, 240, 255, 0.38)';
                const radiusCss = `${ringMetrics.blendedCornerPx}px`;
                const anchorOffset = this._getDockLensAnchorOffsetPx();
                dockRing.style.width = `${ringW}px`;
                dockRing.style.height = `${ringH}px`;
                // Keep the magnifying glass geometrically attached to the
                // measured card/dock target instead of leaving it at the
                // pointer while only the sampled pixels move.
                dockRing.style.transform = `translate(calc(-50% + ${anchorOffset.x.toFixed(2)}px), calc(-50% + ${anchorOffset.y.toFixed(2)}px)) scale(var(--jamos-dock-ring-scale, 1))`;
                dockRing.style.border = `${borderWidth}px solid ${ringColor}`;
                dockRing.style.boxShadow = `0 0 ${glowSize}px ${glowColor}`;
                dockRing.style.background = dockIconHoverActive
                    ? (activeDockKind === 'folder' ? 'rgba(8, 12, 20, 0.03)' : 'rgba(8, 12, 20, 0.08)')
                    : 'transparent';
                dockRing.style.opacity = dockIconHoverActive ? '1' : '0';
                dockRing.style.filter = dockIconHoverActive ? 'blur(0px)' : 'blur(10px)';
                dockRing.style.setProperty('--jamos-dock-ring-scale', '1');
                dockRing.style.setProperty('--jamos-dock-ring-radius', radiusCss);
                dockRing.dataset.dockHoverKind = this.getActiveDockHoverKind();
                dockRing.dataset.dockHoverShape = ringMetrics.datasetShape;
            }
        }
        else {
            this.cursorEl.classList.add('graphic-mode');
            this.cursorEl.classList.remove('state-arrow', 'state-hover', 'state-grab', 'state-dock-hover');
            this.cursorEl.classList.add(`state-${currentState}`);
            if (dockIconHoverActive)
                this.cursorEl.classList.add('state-dock-hover');
            this.applyDefaultCursorLayers(dockIconHoverActive);
            this.updateCursorStyle();
        }
        const dockLensMetrics = this._getDisplayedDockShapeMetrics();
        const dockLensRadiusCss = `${dockLensMetrics.blendedCornerPx}px`;
        const dockLensShape = dockLensMetrics.datasetShape;
        if (this.dockLensViewportEl) {
            this.dockLensViewportEl.style.opacity = dockIconHoverActive ? '1' : '0';
            this.dockLensViewportEl.style.borderRadius = dockLensRadiusCss;
            this.dockLensViewportEl.dataset.dockHoverKind = this.getActiveDockHoverKind();
            this.dockLensViewportEl.dataset.dockHoverShape = dockLensShape;
        }
        if (this.dockLensGlareEl) {
            this.dockLensGlareEl.style.opacity = dockIconHoverActive ? `${this.dockLensConfig.glareOpacity}` : '0';
            this.dockLensGlareEl.style.borderRadius = dockLensRadiusCss;
            this.dockLensGlareEl.dataset.dockHoverKind = this.getActiveDockHoverKind();
            this.dockLensGlareEl.dataset.dockHoverShape = dockLensShape;
        }
        if (this.dockLensCanvasEl) {
            this.dockLensCanvasEl.style.borderRadius = dockLensRadiusCss;
            this.dockLensCanvasEl.dataset.dockHoverKind = this.getActiveDockHoverKind();
            this.dockLensCanvasEl.dataset.dockHoverShape = dockLensShape;
        }
        if (!dockIconHoverActive) {
            this.clearDockHoverLensOutput();
            this.dockLensRenderFrame = 0;
        }
        this._lastDockVisualHoverKind = currentDockVisualHoverKind;
        if (exitingFolderDockHover) {
            this.queueRestoreDockHoverTransitions();
        }
    }
    syncCursorModeGlobals() {
        try {
            const autoAgentActive = !!(window.__AUTO_AGENT_ACTIVE__);
            const retroSkin = !!(this.config.skin?.enabled);
            window.__JAMOS_CURSOR_RETRO_SKIN__ = retroSkin;
            window.__JAMOS_CURSOR_DOCK_ICON_NATIVE__ = !(retroSkin || autoAgentActive);
        }
        catch { }
    }
    buildDefaultCoreSvgDataUri(strokeHex, fillCss, coreHex) {
        const svg = `
      <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M20 4L8 30L20 24L32 30L20 4Z" stroke="${strokeHex}" stroke-width="2" fill="${fillCss}"/>
        <circle cx="20" cy="20" r="4" fill="${coreHex}"/>
      </svg>
    `.replace(/\s+/g, ' ').trim();
        return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    }
    applyDefaultCursorLayers(dockIconHoverActive) {
        if (!this.cursorEl)
            return;
        this.ensureCursorGraphicLayers();
        const coreGroup = this.cursorCoreGroupEl;
        const arrowLayer = this.arrowLayerEl;
        const handLayer = this.handLayerEl;
        const dockRing = this.dockStandInRingEl;
        const cursorSize = Math.max(18, Math.round(this.config.geometry.cursorSize));
        const coreSize = Math.max(14, Math.round(cursorSize * 0.86));
        const normalStroke = '#00f0ff';
        const normalFill = 'rgba(0, 240, 255, 0.18)';
        const dockStroke = '#ff8a00';
        const dockFill = 'rgba(255, 138, 0, 0.20)';
        this.cursorEl.classList.add('graphic-mode');
        this.cursorEl.classList.remove('state-arrow', 'state-hover', 'state-grab', 'state-dock-hover');
        this.cursorEl.style.width = `${cursorSize}px`;
        this.cursorEl.style.height = `${cursorSize}px`;
        this.cursorEl.style.backgroundImage = 'none';
        this.cursorEl.style.backgroundSize = '';
        this.cursorEl.style.backgroundRepeat = '';
        this.cursorEl.style.backgroundPosition = '';
        if (coreGroup) {
            coreGroup.style.opacity = dockIconHoverActive ? '0' : '1';
            coreGroup.style.filter = dockIconHoverActive ? 'blur(10px)' : 'blur(0px)';
        }
        if (arrowLayer) {
            arrowLayer.style.width = `${coreSize}px`;
            arrowLayer.style.height = `${coreSize}px`;
            arrowLayer.style.opacity = '1';
            arrowLayer.style.backgroundImage = this.buildDefaultCoreSvgDataUri(dockIconHoverActive ? dockStroke : normalStroke, dockIconHoverActive ? dockFill : normalFill, dockIconHoverActive ? dockStroke : normalStroke);
        }
        if (handLayer) {
            handLayer.style.opacity = '0';
            handLayer.style.backgroundImage = 'none';
            handLayer.classList.remove('entry-active', 'cooldown-active');
        }
        if (dockRing) {
            const ringMetrics = this._getDisplayedDockShapeMetrics();
            const ringW = ringMetrics.w;
            const ringH = ringMetrics.h;
            const activeDockKind = this.getActiveDockHoverKind();
            const borderWidth = activeDockKind === 'folder'
                ? Math.max(0.95, Math.min(ringW, ringH) * 0.02)
                : Math.max(1.5, Math.min(ringW, ringH) * 0.07);
            const ringColor = dockIconHoverActive ? 'rgba(255, 138, 0, 0.98)' : 'rgba(0, 240, 255, 0.84)';
            const glowColor = dockIconHoverActive ? 'rgba(255, 138, 0, 0.40)' : 'rgba(0, 240, 255, 0.30)';
            const glowSize = dockIconHoverActive
                ? (activeDockKind === 'folder'
                    ? Math.max(6, Math.max(ringW, ringH) * 0.18)
                    : Math.max(10, Math.max(ringW, ringH) * 0.42))
                : Math.max(8, Math.max(ringW, ringH) * 0.30);
            const radiusCss = `${ringMetrics.blendedCornerPx}px`;
            dockRing.style.width = `${ringW}px`;
            dockRing.style.height = `${ringH}px`;
            dockRing.style.background = dockIconHoverActive ? 'rgba(8, 12, 20, 0.08)' : 'transparent';
            dockRing.style.opacity = '1';
            dockRing.style.filter = 'blur(0px)';
            dockRing.style.border = `${borderWidth}px solid ${ringColor}`;
            dockRing.style.boxShadow = `0 0 ${glowSize}px ${glowColor}`;
            dockRing.style.setProperty('--jamos-dock-ring-scale', '1');
            dockRing.style.setProperty('--jamos-dock-ring-radius', radiusCss);
            dockRing.dataset.dockHoverKind = this.getActiveDockHoverKind();
            dockRing.dataset.dockHoverShape = ringMetrics.datasetShape;
        }
    }
    updateCursorStyle() {
        if (!this.cursorEl || this.config.skin?.enabled)
            return;
        this.cursorEl.style.width = `${this.config.geometry.cursorSize}px`;
        this.cursorEl.style.height = `${this.config.geometry.cursorSize}px`;
    }
    getEffectTarget() {
        return this.handLayerEl || this.cursorEl;
    }
    triggerEntryEffect() {
        const target = this.getEffectTarget();
        if (!target)
            return;
        target.classList.remove('entry-active', 'cooldown-active');
        void target.offsetWidth;
        target.classList.add('entry-active');
    }
    triggerCooldownEffect() {
        const target = this.getEffectTarget();
        if (!target)
            return;
        target.classList.remove('entry-active', 'cooldown-active');
        void target.offsetWidth;
        target.classList.add('cooldown-active');
    }
    // #endregion
    // #region Input Logic & Animation Loop (Unchanged, see full file if needed)
    resize() {
        if (!this.canvas || !this.ctx)
            return;
        this.dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
        this.canvas.width = Math.floor(window.innerWidth * this.dpr);
        this.canvas.height = Math.floor(window.innerHeight * this.dpr);
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }
    elementAt(x, y) { return document.elementFromPoint(x, y); }
    isDebugInterfaceTarget(target) {
        if (!(target instanceof Element))
            return false;
        return (!!target.closest('#cursor-debug-panel') || !!target.closest('#gui-host') || !!target.closest('.t3d-debug-container'));
    }
    isXRBrowserWebModalActiveForDomCursor() {
        try {
            return this.xrBrowserWebModalActive && document.documentElement.classList.contains('jamos-xr-browser-web-modal-active');
        }
        catch {
            return false;
        }
    }
    onXRBrowserWebModalChange(e) {
        const detail = e?.detail ?? {};
        this.xrBrowserWebModalActive = Boolean(detail.active) && detail.kind === 'experience-mode';
        if (this.xrBrowserWebModalActive) {
            this.applyInterfaceHoverState(false);
            this.clearTransientEffects();
            this.lastMouse = { x: this.mouse.x, y: this.mouse.y };
        }
    }
    applyInterfaceHoverState(isHovering) {
        if (!this.cursorEl)
            return;
        if (!this.requestedVisible || this.bootHoldActive || this.externalCursorVisualOwnerActive) {
            this.isHoveringInterface = false;
            this.syncVisibility();
            return;
        }
        if (isHovering === this.isHoveringInterface)
            return;
        this.isHoveringInterface = isHovering;
        this.cursorEl.style.opacity = isHovering ? '0' : '1';
        if (this.isCustomCursorVisualVisible()) {
            document.documentElement.style.cursor = isHovering ? 'auto' : 'none';
            document.body.style.cursor = isHovering ? 'auto' : 'none';
        }
        else {
            document.documentElement.style.cursor = '';
            document.body.style.cursor = '';
        }
        if (isHovering)
            this.lastMouse = { x: this.mouse.x, y: this.mouse.y };
    }
    recheckHoverAtCurrentPointer() {
        const el = this.elementAt(this.mouse.x, this.mouse.y);
        this.applyInterfaceHoverState(this.isDebugInterfaceTarget(el));
    }
    onPointerMove(e) {
        switch (jamosInteractionSurface.ownsKeyboard(e)) {
            case true: this.trackInteractionPosition(e.clientX, e.clientY); return;
        }
        this.handleMove(e.clientX, e.clientY);
    }
    onPointerDown(e) {
        switch (jamosInteractionSurface.ownsKeyboard(e)) {
            case true: this.trackInteractionPosition(e.clientX, e.clientY); return;
        }
        this.handleClick(e.clientX, e.clientY);
        this.lastMouse = { x: e.clientX, y: e.clientY };
        this.mouse = { x: e.clientX, y: e.clientY };
    }
    trackInteractionPosition(x, y) {
        this.mouse.x = x;
        this.mouse.y = y;
        this.lastMouse.x = x;
        this.lastMouse.y = y;
        this.cursorEl?.style.setProperty('transform', `translate(${x}px, ${y}px) translate(-50%, -50%)`);
    }
    onMouseMove(e) { this.handleMove(e.clientX, e.clientY); }
    onMouseDown(e) { this.handleClick(e.clientX, e.clientY); }
    onTouchStart(e) {
        const t = e.touches[0];
        if (!t)
            return;
        this.handleClick(t.clientX, t.clientY);
        this.lastMouse = { x: t.clientX, y: t.clientY };
        this.mouse = { x: t.clientX, y: t.clientY };
    }
    onTouchMove(e) {
        const t = e.touches[0];
        if (!t)
            return;
        this.handleMove(t.clientX, t.clientY);
    }
    onFocusIn(e) {
        this.applyInterfaceHoverState(this.isDebugInterfaceTarget(e.target));
    }
    onKeyDown(e) {
        if (!(e.shiftKey && e.key.toLowerCase() === 'c'))
            return;
        if (!this.debugContainer)
            return;
        const currentDisplay = this.debugContainer.style.display;
        const willShow = currentDisplay === 'none';
        this.debugContainer.style.display = willShow ? 'flex' : 'none';
        if (!willShow)
            this.applyInterfaceHoverState(false);
        else
            this.recheckHoverAtCurrentPointer();
    }
    handleMove(x, y) {
        // PASS 69.27 — XR-browser-web experience prompt cursor release:
        // The Home environment/experience chooser is a browser modal, not tutorial
        // ghost-driving.  While that modal is visible the custom cursor must still
        // follow real pointer/controller-browser movement so the user can choose a
        // mode.  Stale tutorial ghost flags are therefore not allowed to freeze the
        // cursor over the experience prompt.
        if (this.isXRBrowserWebModalActiveForDomCursor()) {
            this._doMove(x, y);
            this.applyInterfaceHoverState(false);
            return;
        }
        if (this.isGhostDriving)
            return; // Block real mouse only while a real tutorial ghost is driving.
        this._doMove(x, y);
    }
    simulateMove(x, y) {
        this._doMove(x, y);
    }
    simulateClick(x, y) {
        this.handleClick(x, y);
    }
    _doMove(x, y) {
        if (!this.cursorEl)
            return;
        this.mouse.x = x;
        this.mouse.y = y;
        this.cursorEl.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
        if (!this.inputEnabled) {
            this.lastMouse = { x, y };
            return;
        }
        const el = this.elementAt(x, y);
        this.applyInterfaceHoverState(this.isDebugInterfaceTarget(el));
        if (this.isHoveringInterface) {
            this.lastMouse = { x, y };
            return;
        }
        const dx = x - this.lastMouse.x;
        const dy = y - this.lastMouse.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (this.config.features.showTrail && dist >= this.config.physics.moveThreshold) {
            const trailSource = this.trailOriginOverride
                ? { x: this.trailOriginOverride.x, y: this.trailOriginOverride.y }
                : { x: x + this.config.geometry.apexOffset.x, y: y + this.config.geometry.apexOffset.y };
            this.history.push({ x: trailSource.x, y: trailSource.y, age: 0, codeChar: Math.random() > 0.5 ? '1' : '0' });
            if (this.history.length > this.config.physics.trailLength)
                this.history.shift();
            if (this.config.features.showSwipe)
                this.detectSwipe(x, y, dx, dy, dist);
            this.lastMouse = { x, y };
        }
    }
    detectSwipe(x, y, dx, dy, speed) {
        if (speed <= this.config.physics.swipeThreshold)
            return;
        const angle = Math.atan2(dy, dx);
        this.ripples.push({ x, y, vx: Math.cos(angle) * this.config.physics.rippleSpeed, vy: Math.sin(angle) * this.config.physics.rippleSpeed, age: 0, type: 'swipe', angle });
    }
    handleClick(x, y) {
        if (this.isXRBrowserWebModalActiveForDomCursor()) {
            // Keep visual cursor state synchronized while the native modal button
            // receives the real click.  Do not synthesize app/CardRail actions here.
            this._doMove(x, y);
            this.applyInterfaceHoverState(false);
            return;
        }
        if (!this.inputEnabled)
            return;
        const el = this.elementAt(x, y);
        this.applyInterfaceHoverState(this.isDebugInterfaceTarget(el));
        if (this.isHoveringInterface)
            return;
        if (this.config.features.showClick) {
            this.ripples.push({ x, y, vx: 0, vy: 0, age: 0, type: 'click', angle: 0 });
        }
    }
    // --- REVERSIBLE ANIMATION LOGIC ---
    animate = () => {
        if (this.disposed)
            return;
        if (this.pass66DomPresenterPaused || pass66CursorOwnerPaused()) {
            this.rafId = null;
            return;
        }
        const skin = this.config.skin;
        if (skin && skin.enabled && skin.assets.grabSequence) {
            const sequence = skin.assets.grabSequence;
            const totalFrames = sequence.length;
            const now = performance.now();
            const speed = skin.animationSpeed || 30; // Default 30ms
            if (now - this.lastFrameTime > speed) {
                if (this.isGrabbing) {
                    // Play Forward
                    if (this.currentFrameIndex < totalFrames - 1) {
                        this.currentFrameIndex++;
                        this.updateVisualState();
                        this.lastFrameTime = now;
                    }
                }
                else {
                    // Play Backward
                    if (this.currentFrameIndex > 0) {
                        this.currentFrameIndex--;
                        this.updateVisualState();
                        this.lastFrameTime = now;
                        // Cooldown trigger on return to 0
                        if (this.currentFrameIndex === 0) {
                            this.triggerCooldownEffect();
                        }
                    }
                }
            }
        }
        this._tickDockShapeBlend(performance.now());
        const dockLensActive = this.dockLensConfig.enabled &&
            this.isHoveringDockIcon &&
            !this.isGrabbing &&
            this.currentFrameIndex <= 0 &&
            !this.externalCursorVisualOwnerActive &&
            this.isEffectivelyVisible() &&
            !this.isHoveringInterface;
        if (dockLensActive) {
            this.dockLensRenderFrame++;
            if (this.dockLensRenderFrame === 1 || this.dockLensRenderFrame % this.dockLensConfig.frameSkip === 0) {
                this.renderDockHoverLens();
            }
        }
        else if (this.dockLensRenderFrame !== 0) {
            this.dockLensRenderFrame = 0;
            this.clearDockHoverLensOutput();
        }
        if (!this.ctx || !this.canvas)
            return;
        this.ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        if (this.effectsEnabled) {
            if (this.config.features.showTrail)
                this.drawTrail();
            if (this.config.features.showClick || this.config.features.showSwipe)
                this.drawRipples();
        }
        if (this.pass66DomPresenterPaused || pass66CursorOwnerPaused()) {
            this.rafId = null;
            return;
        }
        this.rafId = requestAnimationFrame(this.animate);
    };
    // ... Draw functions and Debug Panel creation logic included ...
    drawTrail() {
        if (!this.ctx)
            return;
        this.ctx.strokeStyle = this.config.colors.trail;
        this.ctx.fillStyle = this.config.colors.trail;
        const n = this.history.length;
        for (let i = 0; i < n; i++) {
            const point = this.history[i];
            point.age++;
            const alpha = 1 - (point.age / this.config.physics.trailLength);
            if (alpha <= 0 || alpha < 0.02)
                continue;
            if (this.config.features.showCode && i % 3 === 0) {
                this.ctx.globalAlpha = alpha;
                this.ctx.font = '10px "Courier New"';
                this.ctx.fillText(point.codeChar, point.x + 10, point.y);
            }
            if (i > 0) {
                const prev = this.history[i - 1];
                if ((1 - prev.age / this.config.physics.trailLength) > 0) {
                    this.ctx.beginPath();
                    this.ctx.moveTo(prev.x, prev.y);
                    this.ctx.lineTo(point.x, point.y);
                    this.ctx.globalAlpha = alpha * 0.5;
                    this.ctx.stroke();
                }
            }
            if (this.config.features.showMesh) {
                const maxLinksBack = Math.min(i, 24);
                for (let j = i - 1; j >= i - maxLinksBack; j--) {
                    const other = this.history[j];
                    if ((1 - other.age / this.config.physics.trailLength) <= 0)
                        continue;
                    if (Math.hypot(point.x - other.x, point.y - other.y) < this.config.physics.trailConnectDist) {
                        this.ctx.beginPath();
                        this.ctx.moveTo(other.x, other.y);
                        this.ctx.lineTo(point.x, point.y);
                        this.ctx.globalAlpha = alpha * 0.15;
                        this.ctx.stroke();
                    }
                }
            }
        }
        this.ctx.globalAlpha = 1;
    }
    drawRipples() {
        if (!this.ctx)
            return;
        this.ripples = this.ripples.filter((r) => r.age < this.config.physics.rippleLife);
        for (const r of this.ripples) {
            r.age++;
            r.x += r.vx;
            r.y += r.vy;
            const alpha = 1 - (r.age / this.config.physics.rippleLife);
            const size = r.age * (r.type === 'click' ? 2 : 1.5);
            this.ctx.strokeStyle = this.config.colors.ripple;
            this.ctx.lineWidth = 2;
            this.ctx.globalAlpha = alpha;
            this.ctx.beginPath();
            if (r.type === 'click')
                this.ctx.arc(r.x, r.y, size, 0, Math.PI * 2);
            else {
                const arcSpread = Math.PI / 1.5;
                this.ctx.arc(r.x, r.y, size, r.angle - arcSpread / 2, r.angle + arcSpread / 2);
            }
            this.ctx.stroke();
        }
        this.ctx.globalAlpha = 1;
    }
    createDebugPanel() {
        this.debugContainer = document.createElement('div');
        this.debugContainer.id = 'cursor-debug-panel';
        Object.assign(this.debugContainer.style, {
            position: 'fixed', bottom: '10px', left: '10px', width: '280px', backgroundColor: 'rgba(5, 12, 22, 0.96)',
            backdropFilter: 'blur(16px)', border: '1px solid rgba(79, 182, 255, 0.35)', boxShadow: '0 12px 40px rgba(0,0,0,0.8)',
            borderRadius: '8px', color: '#bfe9ff', fontFamily: '"Consolas", "Monaco", monospace', fontSize: '11px', zIndex: '999999',
            display: 'none', flexDirection: 'column', transition: 'left 0.6s cubic-bezier(0.16, 1, 0.3, 1), top 0.6s cubic-bezier(0.16, 1, 0.3, 1)'
        });
        // ... (rest of debug panel logic standard) ...
        const header = document.createElement('div');
        Object.assign(header.style, { padding: '10px', cursor: 'move', borderBottom: '1px solid rgba(79, 182, 255, 0.15)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(79, 182, 255, 0.05)', borderRadius: '8px 8px 0 0' });
        header.innerHTML = `<span style="color: #4FB6FF; font-weight: 700; letter-spacing: 1px;">CURSOR_SYS</span><div style="display:flex; gap:8px;"><span style="opacity:0.5; font-size:9px;">[SHIFT+C]</span><button id="cursor-toggle" style="background:none; border:none; color:#4FB6FF; cursor:pointer;">▼</button></div>`;
        this.debugContainer.appendChild(header);
        this.debugContent = document.createElement('div');
        Object.assign(this.debugContent.style, { padding: '12px', display: 'block', maxHeight: '60vh', overflowY: 'auto' });
        this.debugContainer.appendChild(this.debugContent);
        const createSection = (name) => { const el = document.createElement('div'); el.innerHTML = `<div style="color: #6a8ea8; margin: 12px 0 6px 0; text-transform: uppercase; font-size: 10px; font-weight: 700; border-bottom: 1px solid #1e3a50; padding-bottom: 3px;">${name}</div>`; this.debugContent.appendChild(el); };
        const createRow = () => { const el = document.createElement('div'); Object.assign(el.style, { display: 'flex', alignItems: 'center', marginBottom: '6px', gap: '8px' }); this.debugContent.appendChild(el); return el; };
        const createCheckbox = (label, cat, key) => { const row = createRow(); const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = this.config[cat][key]; Object.assign(cb.style, { cursor: 'pointer', accentColor: '#4FB6FF' }); cb.onchange = (e) => { this.config[cat][key] = e.target.checked; }; const lbl = document.createElement('span'); lbl.innerText = label; Object.assign(lbl.style, { color: '#9ec8ff' }); row.appendChild(cb); row.appendChild(lbl); };
        const createSlider = (label, cat, key, min, max, step, subKey) => { const row = createRow(); const lbl = document.createElement('label'); lbl.innerText = label; Object.assign(lbl.style, { flex: '0 0 80px', color: '#9ec8ff' }); const input = document.createElement('input'); input.type = 'range'; input.min = String(min); input.max = String(max); input.step = String(step); const raw = this.config[cat][key]; const val = subKey ? raw[subKey] : raw; input.value = String(val); Object.assign(input.style, { flex: '1', cursor: 'pointer', accentColor: '#4FB6FF', height: '6px' }); const disp = document.createElement('span'); Object.assign(disp.style, { width: '30px', textAlign: 'right', color: '#fff', fontSize: '10px' }); disp.innerText = Number(val).toFixed(step < 1 ? 1 : 0); input.oninput = (e) => { const v = parseFloat(e.target.value); disp.innerText = v.toFixed(step < 1 ? 1 : 0); if (subKey)
            this.config[cat][key][subKey] = v;
        else
            this.config[cat][key] = v; if (key === 'cursorSize')
            this.updateCursorStyle(); }; row.appendChild(lbl); row.appendChild(input); row.appendChild(disp); };
        createSection('Features');
        createCheckbox('Wireframe Trail', 'features', 'showTrail');
        createCheckbox('Binary Code', 'features', 'showCode');
        createCheckbox('Swipe Ripples', 'features', 'showSwipe');
        createCheckbox('Click Ripples', 'features', 'showClick');
        createCheckbox('Mesh Connections', 'features', 'showMesh');
        createSection('Geometry');
        createSlider('Size', 'geometry', 'cursorSize', 16, 64, 1);
        createSlider('Apex X', 'geometry', 'apexOffset', -50, 50, 1, 'x');
        createSlider('Apex Y', 'geometry', 'apexOffset', -50, 50, 1, 'y');
        createSection('Physics');
        createSlider('Trail Length', 'physics', 'trailLength', 5, 100, 1);
        createSlider('Mesh Dist', 'physics', 'trailConnectDist', 10, 150, 5);
        createSlider('Ripple Speed', 'physics', 'rippleSpeed', 0.5, 10, 0.1);
        document.body.appendChild(this.debugContainer);
        let isOpen = true;
        const toggleBtn = header.querySelector('#cursor-toggle');
        toggleBtn.onclick = () => { isOpen = !isOpen; this.debugContent.style.display = isOpen ? 'block' : 'none'; toggleBtn.innerText = isOpen ? '▼' : '▲'; };
        let isDragging = false;
        let startX = 0;
        let startY = 0;
        header.onmousedown = (e) => { if (!this.debugContainer)
            return; isDragging = true; const r = this.debugContainer.getBoundingClientRect(); startX = e.clientX - r.left; startY = e.clientY - r.top; const onMove = (ev) => { if (!isDragging || !this.debugContainer)
            return; this.debugContainer.style.left = (ev.clientX - startX) + 'px'; this.debugContainer.style.top = (ev.clientY - startY) + 'px'; this.debugContainer.style.bottom = 'auto'; this.debugContainer.style.right = 'auto'; }; const onUp = () => { isDragging = false; document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); }; document.addEventListener('mousemove', onMove); document.addEventListener('mouseup', onUp); };
        queueMicrotask(() => this.applyInterfaceHoverState(false));
    }
}
