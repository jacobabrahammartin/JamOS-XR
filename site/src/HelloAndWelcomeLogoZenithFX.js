import * as THREE from "three";
import { loadPreparedWelcomeWordmark } from "./WelcomeWordmarkAssets.js?v=portrait-1";
import { computeWelcomeWordmarkFitPlane } from "./WelcomeWordmarkLayout.js?v=welcome-112";
function clamp01(x) {
    return x < 0 ? 0 : x > 1 ? 1 : x;
}
function easeOutCubic(t) {
    t = clamp01(t);
    const inv = 1 - t;
    return 1 - inv * inv * inv;
}
function invEaseOutCubic(y) {
    y = clamp01(y);
    return 1 - Math.pow(1 - y, 1 / 3);
}
function easeInOutQuint(t) {
    t = clamp01(t);
    return t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
}
function rgbToHue01(r, g, b) {
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    if (d <= 1e-6)
        return 0;
    let h = 0;
    if (max === r)
        h = ((g - b) / d) % 6;
    else if (max === g)
        h = (b - r) / d + 2;
    else
        h = (r - g) / d + 4;
    h *= 60;
    if (h < 0)
        h += 360;
    return h / 360;
}
async function fetchImageBitmap(url) {
    const res = await fetch(url, { cache: "force-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    const blob = await res.blob();
    // Some mobile browser decoders reject bitmap options or fail bitmap creation.
    // A decoded HTMLImageElement is also a valid drawImage source.
    try {
        if (typeof globalThis.createImageBitmap === "function")
            return await globalThis.createImageBitmap(blob, { imageOrientation: "none", premultiplyAlpha: "none", colorSpaceConversion: "none" });
    } catch (error) { console.warn("[JamOS welcome] bitmap decode retry", error); }
    const urlObject = URL.createObjectURL(blob);
    try {
        const img = new Image();
        await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = () => reject(new Error(`Image decode failed for ${url}`));
            img.src = urlObject;
        });
        if (!img.naturalWidth || !img.naturalHeight) throw new Error(`Empty image: ${url}`);
        return img;
    } finally { URL.revokeObjectURL(urlObject); }
}
function makeOffscreenCanvas(w, h) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const g = globalThis;
    try {
        if (typeof g.OffscreenCanvas !== "undefined") {
            const canvas = new g.OffscreenCanvas(w, h);
            if (canvas.getContext("2d", { willReadFrequently: true })) return canvas;
        }
    } catch { /* use DOM canvas on older mobile browsers */ }
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
}
function get2D(canvas) {
    const ctx = canvas.getContext
        ? canvas.getContext("2d", { willReadFrequently: true })
        : canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx)
        throw new Error("Failed to acquire 2D canvas context.");
    return ctx;
}
export class HelloAndWelcomeLogoZenithFX {
    onEnterComplete = null;
    onExitComplete = null;
    host;
    cfg;
    state = "hidden";
    desired = "hidden";
    renderer = null;
    renderClipEl = null;
    renderViewportEl = null;
    scene = null;
    cam = null;
    border = null;
    fill = null;
    packedBorder = null;
    packedFill = null;
    masterBounds = null;
    preparedKind = "hello";
    preparedRevision = 0;
    preparedTargetKind = null;
    preparedChange = null;
    disposed = false;
    raf = 0;
    running = false;
    runtimeEnabled = true;
    ro = null;
    pendingEnter = false;
    initState = "loading";
    initError = null;
    initPromise = null;
    enterStart = 0;
    exitStart = 0;
    sweepStart = 0;
    isSweeping = false;
    shineTimer = null;
    borderHead = 0;
    fillHead = 0;
    sweepPos = -10;
    exitOnceCbs = [];
    lastVisibleW = -1;
    lastVisibleH = -1;
    lastRenderW = -1;
    lastRenderH = -1;
    lastPixelRatio = -1;
    keyHandler = (e) => {
        if (!e.shiftKey || e.code !== "KeyI")
            return;
        const ae = document.activeElement;
        if (ae) {
            const tag = ae.tagName;
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            if (tag === "INPUT" || tag === "TEXTAREA" || ae.isContentEditable)
                return;
        }
        e.preventDefault();
        this.toggle();
    };
    constructor(config) {
        this.host = config.host;
        this.preparedKind = config.preparedKind ?? "hello";
        this.cfg = {
            host: config.host,
            preparedTier: config.preparedTier ?? null,
            borderMapUrls: config.borderMapUrls,
            fillMapUrls: config.fillMapUrls,
            enterBorderMs: config.enterBorderMs ?? 1100,
            enterFillMs: config.enterFillMs ?? 900,
            enterFillDelayNorm: config.enterFillDelayNorm ?? 0.52,
            sweepMs: config.sweepMs ?? 650,
            shineIntervalMs: config.shineIntervalMs ?? 5000,
            exitBorderMs: config.exitBorderMs ?? 1100,
            exitFillMs: config.exitFillMs ?? 900,
            exitBorderDelayMs: config.exitBorderDelayMs ?? 350,
            fillScale: config.fillScale ?? 1.0,
            fillOffsetXPx: config.fillOffsetXPx ?? 0,
            fillOffsetYPx: config.fillOffsetYPx ?? 0,
            desktopScale: config.desktopScale ?? 1.0,
            mobileScale: config.mobileScale ?? 0.965,
            desktopOffsetXPx: config.desktopOffsetXPx ?? 0,
            desktopOffsetYPx: config.desktopOffsetYPx ?? 0,
            mobileOffsetXPx: config.mobileOffsetXPx ?? 0,
            mobileOffsetYPx: config.mobileOffsetYPx ?? -1,
            desktopFillScale: config.desktopFillScale ?? 1.0,
            mobileFillScale: config.mobileFillScale ?? 1.0,
            desktopFillOffsetXPx: config.desktopFillOffsetXPx ?? 0,
            desktopFillOffsetYPx: config.desktopFillOffsetYPx ?? 0,
            mobileFillOffsetXPx: config.mobileFillOffsetXPx ?? 0,
            mobileFillOffsetYPx: config.mobileFillOffsetYPx ?? 0,
            desktopSafePadXPx: config.desktopSafePadXPx ?? 20,
            desktopSafePadYPx: config.desktopSafePadYPx ?? 10,
            mobileSafePadXPx: config.mobileSafePadXPx ?? 12,
            mobileSafePadYPx: config.mobileSafePadYPx ?? 6,
            desktopViewportScaleX: config.desktopViewportScaleX ?? 1.0,
            desktopViewportScaleY: config.desktopViewportScaleY ?? 1.0,
            mobileViewportScaleX: config.mobileViewportScaleX ?? 1.0,
            mobileViewportScaleY: config.mobileViewportScaleY ?? 1.0,
            desktopMaxPixelRatio: config.desktopMaxPixelRatio ?? 2.0,
            mobileMaxPixelRatio: config.mobileMaxPixelRatio ?? 1.5,
            maxRenderPixels: config.maxRenderPixels ?? 1_800_000,
            registrationBoundsMode: config.registrationBoundsMode ?? "border",
            borderDilatePx: config.borderDilatePx ?? 1.1,
            desktopFillInsetPx: config.desktopFillInsetPx ?? 1.25,
            mobileFillInsetPx: config.mobileFillInsetPx ?? 0.9,
            spectrumSaturation: config.spectrumSaturation ?? 0.82,
            spectrumValue: config.spectrumValue ?? 1.0,
            borderValueBoost: config.borderValueBoost ?? 1.10,
            fillValueBoost: config.fillValueBoost ?? 0.98,
            exposeGlobalApi: config.exposeGlobalApi ?? false,
            enableHotkey: config.enableHotkey ?? false,
        };
        if (this.cfg.exposeGlobalApi) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            window.HelloAndWelcomeLogoZenithFX = {
                enter: () => this.enter(),
                exit: () => this.exit(),
                toggle: () => this.toggle(),
                destroy: () => this.destroy(),
                resize: () => this.resize(),
                getState: () => this.state,
            };
        }
        if (this.cfg.enableHotkey) {
            window.addEventListener("keydown", this.keyHandler, { passive: false });
        }
        this.initPromise = this.init().then(() => {
            this.initState = "ready";
            return true;
        }).catch((error) => {
            this.initState = "failed";
            this.initError = error;
            this.pendingEnter = false;
            console.error("[HelloAndWelcomeLogoZenithFX] initialization failed; boot coordinator may use its static fallback.", error);
            return false;
        });
    }
    whenReady() {
        return this.initPromise ?? Promise.resolve(this.initState === "ready");
    }
    isAvailable() {
        return this.initState === "ready";
    }
    enter() {
        if (!this.runtimeEnabled || this.initState === "failed")
            return false;
        this.desired = "shown";
        if (!this.canStartEnter()) {
            this.pendingEnter = true;
            this.installResizeObserver();
            return;
        }
        this.pendingEnter = false;
        this.startEnterNow();
    }
    exit() {
        this.desired = "hidden";
        this.pendingEnter = false;
        if (!this.packedBorder || !this.packedFill)
            return;
        if (this.state === "hidden" || this.state === "exiting")
            return;
        if (this.shineTimer)
            clearTimeout(this.shineTimer);
        this.shineTimer = null;
        this.state = "exiting";
        this.exitStart = performance.now();
        this.sweepPos = -10;
        this.isSweeping = false;
        this.applyUniforms(true);
        this.startLoop();
    }
    toggle() {
        if (this.state === "hidden" || this.state === "exiting")
            this.enter();
        else
            this.exit();
    }
    setEnabled(value) {
        if (this.runtimeEnabled === value)
            return;
        this.runtimeEnabled = value;
        if (!value) {
            this.pendingEnter = false;
            this.desired = "hidden";
            if (this.shineTimer)
                clearTimeout(this.shineTimer);
            this.shineTimer = null;
            this.stopLoop();
            return;
        }
        if (this.desired === "shown" && this.canStartEnter()) {
            this.startEnterNow();
        }
    }
    onceExitComplete(cb) {
        this.exitOnceCbs.push(cb);
    }
    resize() {
        this.onResize();
    }
    destroy() {
        this.disposed = true;
        this.preparedRevision += 1;
        if (this.cfg.enableHotkey) {
            window.removeEventListener("keydown", this.keyHandler);
        }
        if (this.cfg.exposeGlobalApi) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            if (window.HelloAndWelcomeLogoZenithFX)
                delete window.HelloAndWelcomeLogoZenithFX;
        }
        this.stopLoop();
        window.removeEventListener("resize", this.onResize);
        if (this.ro) {
            try {
                this.ro.disconnect();
            }
            catch { }
            this.ro = null;
        }
        if (this.shineTimer)
            clearTimeout(this.shineTimer);
        if (this.border) {
            this.border.mat.dispose();
            this.border.mesh.geometry.dispose();
            this.border = null;
        }
        if (this.fill) {
            this.fill.mat.dispose();
            this.fill.mesh.geometry.dispose();
            this.fill = null;
        }
        if (this.packedBorder) {
            this.packedBorder.tex.dispose();
            this.packedBorder = null;
        }
        if (this.packedFill) {
            this.packedFill.tex.dispose();
            this.packedFill = null;
        }
        this.masterBounds = null;
        if (this.renderer) {
            this.renderer.dispose();
            this.renderer.domElement.remove();
            this.renderer = null;
        }
        if (this.renderViewportEl) {
            this.renderViewportEl.remove();
            this.renderViewportEl = null;
        }
        if (this.renderClipEl) {
            this.renderClipEl.remove();
            this.renderClipEl = null;
        }
        this.lastVisibleW = -1;
        this.lastVisibleH = -1;
        this.lastRenderW = -1;
        this.lastRenderH = -1;
        this.lastPixelRatio = -1;
        this.scene = null;
        this.cam = null;
    }
    async init() {
        this.ensureRenderer();
        const [rawBorder, rawFill] = await (this.cfg.preparedTier
            ? loadPreparedWelcomeWordmark(this.renderer, this.preparedKind, this.preparedKind === "hello-portrait" ? "mobile" : this.cfg.preparedTier)
            : Promise.all([
            this.loadAndPackFromCandidates(this.cfg.borderMapUrls),
            this.loadAndPackFromCandidates(this.cfg.fillMapUrls),
        ]));
        if (this.disposed) {
            rawBorder.tex.dispose(); rawFill.tex.dispose();
            return;
        }
        const border = !this.cfg.preparedTier && this.cfg.borderDilatePx > 0.01
            ? this.inflatePackedMap(rawBorder, this.cfg.borderDilatePx)
            : rawBorder;
        if (border !== rawBorder)
            rawBorder.tex.dispose();
        this.packedBorder = border;
        this.packedFill = rawFill;
        if (this.cfg.preparedTier) {
            const sourceTexel = this.sourceTexelForKind(this.preparedKind);
            border.texel.copy(sourceTexel);
            rawFill.texel.copy(sourceTexel);
        }
        this.masterBounds = this.cfg.registrationBoundsMode === "union"
            ? this.mergeBounds(border.contentBounds, rawFill.contentBounds)
            : { ...border.contentBounds };
        this.buildScene();
        this.installResizeObserver();
        this.onResize();
        if (this.desired === "shown")
            this.enter();
        else
            this.renderOnce();
    }
    // #region Orientation-only asset handoff
    sourceTexelForKind(kind) {
        return kind === "hello-portrait" ? new THREE.Vector2(1 / 3072, 1 / 896)
            : new THREE.Vector2(1 / 5946, 1 / 366);
    }
    selectPreparedKind(kind) {
        if (!this.cfg.preparedTier || this.disposed) return Promise.resolve(false);
        if (this.preparedTargetKind === kind && this.preparedChange) return this.preparedChange;
        const revision = ++this.preparedRevision;
        this.preparedTargetKind = kind;
        const current = () => !this.disposed && revision === this.preparedRevision;
        this.preparedChange = this.whenReady().then(async ready => {
            if (!ready || !current()) return false;
            if (this.preparedKind === kind) return true;
            const next = await loadPreparedWelcomeWordmark(this.renderer, kind,
                kind === "hello-portrait" ? "mobile" : this.cfg.preparedTier);
            if (!current()) {
                next.forEach(map => map.tex.dispose());
                return false;
            }
            const [border, fill] = next;
            const previous = [this.packedBorder, this.packedFill];
            const texel = this.sourceTexelForKind(kind);
            next.forEach(map => map.texel.copy(texel));
            this.packedBorder = border; this.packedFill = fill;
            this.masterBounds = this.cfg.registrationBoundsMode === "union"
                ? this.mergeBounds(border.contentBounds, fill.contentBounds) : { ...border.contentBounds };
            [[this.border, border], [this.fill, fill]].forEach(([part, map]) => {
                part.mat.uniforms.uMap.value = map.tex;
                part.mat.uniforms.uTexel.value.copy(texel);
            });
            this.preparedKind = kind;
            this.onResize();
            previous.forEach(map => map.tex.dispose());
            return true;
        }).catch(error => {
            current() && console.warn("[JamOS welcome] orientation texture handoff failed", error);
            return false;
        }).finally(() => { current() && (this.preparedChange = null); });
        return this.preparedChange;
    }
    // #endregion
    ensureRenderer() {
        if (this.renderer)
            return;
        const r = new THREE.WebGLRenderer({
            alpha: true,
            antialias: true,
            powerPreference: "high-performance",
            premultipliedAlpha: true,
        });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const anyTHREE = THREE;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const anyR = r;
        if (anyR.outputColorSpace !== undefined && anyTHREE.SRGBColorSpace !== undefined) {
            anyR.outputColorSpace = anyTHREE.SRGBColorSpace;
        }
        else if (anyR.outputEncoding !== undefined && anyTHREE.sRGBEncoding !== undefined) {
            anyR.outputEncoding = anyTHREE.sRGBEncoding;
        }
        const computedHostPosition = globalThis.getComputedStyle?.(this.host).position ?? "";
        if (!computedHostPosition || computedHostPosition === "static") {
            this.host.style.position = "relative";
        }
        const clip = document.createElement("div");
        clip.className = "hello-and-welcome-logo-zenithfx-render-clip";
        clip.style.position = "absolute";
        clip.style.left = "50%";
        clip.style.top = "50%";
        clip.style.pointerEvents = "none";
        clip.style.overflow = "hidden";
        clip.style.transform = "translate(-50%, -50%)";
        clip.style.contain = "layout paint size style";
        const viewport = document.createElement("div");
        viewport.className = "hello-and-welcome-logo-zenithfx-render-viewport";
        viewport.style.position = "absolute";
        viewport.style.left = "50%";
        viewport.style.top = "50%";
        viewport.style.pointerEvents = "none";
        viewport.style.willChange = "transform";
        viewport.style.transformOrigin = "center center";
        const s0 = this.getRenderSurfaceSize();
        const pixelRatio = this.getTargetPixelRatio(s0.renderW, s0.renderH);
        r.setPixelRatio(pixelRatio);
        r.setSize(s0.renderW, s0.renderH, false);
        r.domElement.style.width = "100%";
        r.domElement.style.height = "100%";
        r.domElement.style.display = "block";
        r.domElement.style.pointerEvents = "none";
        this.host.appendChild(clip);
        clip.appendChild(viewport);
        viewport.appendChild(r.domElement);
        this.renderClipEl = clip;
        this.renderViewportEl = viewport;
        this.renderer = r;
        this.updateRenderViewportStyle(s0.visibleW, s0.visibleH, s0.renderW, s0.renderH);
        this.lastVisibleW = s0.visibleW;
        this.lastVisibleH = s0.visibleH;
        this.lastRenderW = s0.renderW;
        this.lastRenderH = s0.renderH;
        this.lastPixelRatio = pixelRatio;
        window.addEventListener("resize", this.onResize, { passive: true });
        this.installResizeObserver();
    }
    getVisibleHostSize() {
        const cw = this.host.clientWidth;
        const ch = this.host.clientHeight;
        if (cw > 1 && ch > 1)
            return { w: cw, h: ch };
        const sw = parseFloat(this.host.style.width || "");
        const sh = parseFloat(this.host.style.height || "");
        if (sw > 1 && sh > 1)
            return { w: sw, h: sh };
        return { w: 1, h: 1 };
    }
    getRenderSurfaceSize() {
        const visible = this.getVisibleHostSize();
        const responsive = this.getResponsiveLayout();
        const renderW = Math.max(1, Math.round(visible.w * responsive.viewportScaleX));
        const renderH = Math.max(1, Math.round(visible.h * responsive.viewportScaleY));
        return {
            visibleW: Math.max(1, visible.w),
            visibleH: Math.max(1, visible.h),
            renderW,
            renderH,
        };
    }
    getTargetPixelRatio(renderW, renderH) {
        const mobile = this.isMobileWelcomeViewport();
        const baseCap = mobile ? this.cfg.mobileMaxPixelRatio : this.cfg.desktopMaxPixelRatio;
        const deviceRatio = Math.max(1, window.devicePixelRatio || 1);
        const area = Math.max(1, renderW * renderH);
        const areaCap = Math.sqrt(this.cfg.maxRenderPixels / area);
        return Math.max(1, Math.min(deviceRatio, baseCap, areaCap));
    }
    updateRenderViewportStyle(visibleW, visibleH, renderW, renderH) {
        if (!this.renderViewportEl || !this.renderClipEl)
            return;
        const uniformScale = Math.min(visibleW / Math.max(1, renderW), visibleH / Math.max(1, renderH));
        const clip = this.renderClipEl;
        clip.style.width = `${visibleW}px`;
        clip.style.height = `${visibleH}px`;
        const el = this.renderViewportEl;
        el.style.width = `${renderW}px`;
        el.style.height = `${renderH}px`;
        el.style.transformOrigin = "center center";
        el.style.transform = `translate(-50%, -50%) scale(${uniformScale})`;
    }
    installResizeObserver() {
        if (this.ro)
            return;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const g = globalThis;
        if (typeof g.ResizeObserver !== "function")
            return;
        this.ro = new g.ResizeObserver(() => {
            this.onResize();
            this.tryStartPendingEnter();
        });
        try {
            this.ro?.observe(this.host);
        }
        catch {
            // ignore
        }
    }
    canStartEnter() {
        if (!this.packedBorder || !this.packedFill)
            return false;
        if (!this.border || !this.fill)
            return false;
        if (!this.host.isConnected)
            return false;
        const s = this.getVisibleHostSize();
        return s.w > 1 && s.h > 1;
    }
    startEnterNow() {
        if (!this.runtimeEnabled)
            return;
        if (this.state === "shown" || this.state === "entering")
            return;
        if (this.shineTimer)
            clearTimeout(this.shineTimer);
        this.shineTimer = null;
        this.state = "entering";
        this.enterStart = performance.now();
        this.borderHead = 0;
        this.fillHead = 0;
        this.sweepPos = -10;
        this.isSweeping = false;
        this.applyUniforms(false);
        this.startLoop();
    }
    tryStartPendingEnter() {
        if (!this.runtimeEnabled || !this.pendingEnter || this.desired !== "shown")
            return;
        if (this.canStartEnter()) {
            this.pendingEnter = false;
            this.startEnterNow();
        }
    }
    onResize = () => {
        if (!this.renderer || !this.cam)
            return;
        const s = this.getRenderSurfaceSize();
        const w = Math.max(1, s.renderW);
        const h = Math.max(1, s.renderH);
        const pixelRatio = this.getTargetPixelRatio(w, h);
        const surfaceChanged = w !== this.lastRenderW || h !== this.lastRenderH || Math.abs(pixelRatio - this.lastPixelRatio) > 0.001;
        if (surfaceChanged) {
            this.renderer.setPixelRatio(pixelRatio);
            this.renderer.setSize(w, h, false);
            this.lastRenderW = w;
            this.lastRenderH = h;
            this.lastPixelRatio = pixelRatio;
        }
        if (s.visibleW !== this.lastVisibleW ||
            s.visibleH !== this.lastVisibleH ||
            surfaceChanged) {
            this.updateRenderViewportStyle(s.visibleW, s.visibleH, w, h);
            this.lastVisibleW = s.visibleW;
            this.lastVisibleH = s.visibleH;
        }
        this.cam.left = -w / 2;
        this.cam.right = w / 2;
        this.cam.top = h / 2;
        this.cam.bottom = -h / 2;
        this.cam.updateProjectionMatrix();
        this.applyMeshLayout(w, h);
        this.renderOnce();
        this.tryStartPendingEnter();
    };
    isMobileWelcomeViewport() {
        if (typeof window === "undefined")
            return false;
        try {
            const html = document.documentElement;
            const body = document.body;
            const runtimeSurface = html?.dataset?.jamosRuntimeSurface || body?.dataset?.jamosRuntimeSurface;
            const surfaceKind = html?.dataset?.jamosSurfaceKind || body?.dataset?.jamosSurfaceKind;
            const deviceClass = html?.dataset?.jamosDeviceClass || body?.dataset?.jamosDeviceClass;
            if (runtimeSurface === "xr-browser-web" || surfaceKind === "meta-quest-browser")
                return false;
            if (deviceClass === "handheld-mobile")
                return true;
        }
        catch {
            // fall through to viewport fallback
        }
        const mq = window.matchMedia?.("(max-width: 960px)")?.matches ?? false;
        return mq;
    }
    getResponsiveLayout() {
        const mobile = this.isMobileWelcomeViewport();
        return {
            scale: mobile ? this.cfg.mobileScale : this.cfg.desktopScale,
            offsetX: mobile ? this.cfg.mobileOffsetXPx : this.cfg.desktopOffsetXPx,
            offsetY: mobile ? this.cfg.mobileOffsetYPx : this.cfg.desktopOffsetYPx,
            fillScale: this.cfg.fillScale * (mobile ? this.cfg.mobileFillScale : this.cfg.desktopFillScale),
            fillOffsetX: this.cfg.fillOffsetXPx + (mobile ? this.cfg.mobileFillOffsetXPx : this.cfg.desktopFillOffsetXPx),
            fillOffsetY: this.cfg.fillOffsetYPx + (mobile ? this.cfg.mobileFillOffsetYPx : this.cfg.desktopFillOffsetYPx),
            fillInsetPx: mobile ? this.cfg.mobileFillInsetPx : this.cfg.desktopFillInsetPx,
            safePadX: mobile ? this.cfg.mobileSafePadXPx : this.cfg.desktopSafePadXPx,
            safePadY: mobile ? this.cfg.mobileSafePadYPx : this.cfg.desktopSafePadYPx,
            viewportScaleX: mobile ? this.cfg.mobileViewportScaleX : this.cfg.desktopViewportScaleX,
            viewportScaleY: mobile ? this.cfg.mobileViewportScaleY : this.cfg.desktopViewportScaleY,
        };
    }
    applyMeshLayout(hostW, hostH) {
        if (!this.border || !this.fill || !this.packedBorder || !this.packedFill || !this.masterBounds)
            return;
        const responsive = this.getResponsiveLayout();
        const master = this.masterBounds;
        const base = this.computeContentFitPlane(hostW, hostH, master, responsive.safePadX, responsive.safePadY, responsive.scale);
        const borderPlaneW = base.planeW;
        const borderPlaneH = base.planeH;
        const borderX = responsive.offsetX - this.contentCenterOffsetX(master, borderPlaneW);
        const borderY = responsive.offsetY - this.contentCenterOffsetY(master, borderPlaneH);
        this.border.mesh.scale.set(borderPlaneW, -borderPlaneH, 1);
        this.border.mesh.position.set(borderX, borderY, 0);
        const fillInsetPx = Math.max(0, responsive.fillInsetPx);
        const fillContentW = Math.max(1, base.contentW * responsive.fillScale - fillInsetPx * 2);
        const fillContentH = Math.max(1, base.contentH * responsive.fillScale - fillInsetPx * 2);
        const fillPlaneW = fillContentW / Math.max(1e-6, master.width);
        const fillPlaneH = fillContentH / Math.max(1e-6, master.height);
        const fillX = responsive.offsetX - this.contentCenterOffsetX(master, fillPlaneW) + responsive.fillOffsetX;
        const fillY = responsive.offsetY - this.contentCenterOffsetY(master, fillPlaneH) + responsive.fillOffsetY;
        this.fill.mesh.scale.set(fillPlaneW, -fillPlaneH, 1);
        this.fill.mesh.position.set(fillX, fillY, 0);
    }
    computeContentFitPlane(hostW, hostH, bounds, padX, padY, scale) {
        // Registration bounds are normalized UVs. Supply the actual texture
        // dimensions, including the selected mobile/desktop packed tier.
        return computeWelcomeWordmarkFitPlane(
            hostW, hostH, bounds, this.packedBorder.w, this.packedBorder.h,
            padX, padY, scale
        );
    }
    contentCenterOffsetX(bounds, planeW) {
        return (bounds.centerX - 0.5) * planeW;
    }
    contentCenterOffsetY(bounds, planeH) {
        return (0.5 - bounds.centerY) * planeH;
    }
    mergeBounds(a, b) {
        const minX = Math.min(a.minX, b.minX);
        const minY = Math.min(a.minY, b.minY);
        const maxX = Math.max(a.maxX, b.maxX);
        const maxY = Math.max(a.maxY, b.maxY);
        return {
            minX,
            minY,
            maxX,
            maxY,
            width: Math.max(1e-6, maxX - minX),
            height: Math.max(1e-6, maxY - minY),
            centerX: (minX + maxX) * 0.5,
            centerY: (minY + maxY) * 0.5,
        };
    }
    computeContentBoundsFromData(data, w, h, alphaThreshold01 = 0.02) {
        let found = false;
        let minX = w;
        let minY = h;
        let maxX = -1;
        let maxY = -1;
        const alphaThreshold255 = Math.max(0, Math.min(255, Math.round(alphaThreshold01 * 255)));
        for (let y = 0; y < h; y++) {
            const row = y * w * 4;
            for (let x = 0; x < w; x++) {
                const i = row + x * 4;
                if (data[i + 3] <= alphaThreshold255)
                    continue;
                found = true;
                if (x < minX)
                    minX = x;
                if (y < minY)
                    minY = y;
                if (x > maxX)
                    maxX = x;
                if (y > maxY)
                    maxY = y;
            }
        }
        return found
            ? {
                minX: minX / Math.max(1, w),
                minY: minY / Math.max(1, h),
                maxX: (maxX + 1) / Math.max(1, w),
                maxY: (maxY + 1) / Math.max(1, h),
                width: Math.max(1 / Math.max(1, w), (maxX - minX + 1) / Math.max(1, w)),
                height: Math.max(1 / Math.max(1, h), (maxY - minY + 1) / Math.max(1, h)),
                centerX: (minX + maxX + 1) * 0.5 / Math.max(1, w),
                centerY: (minY + maxY + 1) * 0.5 / Math.max(1, h),
            }
            : {
                minX: 0,
                minY: 0,
                maxX: 1,
                maxY: 1,
                width: 1,
                height: 1,
                centerX: 0.5,
                centerY: 0.5,
            };
    }
    inflatePackedMap(packed, radiusPx) {
        const src = packed.tex.image?.data;
        if (!src || radiusPx <= 0.01)
            return packed;
        const w = packed.w;
        const h = packed.h;
        const radius = Math.max(1, Math.ceil(radiusPx));
        const radiusSq = radiusPx * radiusPx;
        const dst = new Uint8Array(src.length);
        for (let y = 0; y < h; y++) {
            const row = y * w * 4;
            for (let x = 0; x < w; x++) {
                const i = row + x * 4;
                const baseA = src[i + 3];
                if (baseA > 0) {
                    dst[i] = src[i];
                    dst[i + 1] = src[i + 1];
                    dst[i + 2] = src[i + 2];
                    dst[i + 3] = baseA;
                    continue;
                }
                let bestProg = 0;
                let bestAlpha = 0;
                const y0 = Math.max(0, y - radius);
                const y1 = Math.min(h - 1, y + radius);
                const x0 = Math.max(0, x - radius);
                const x1 = Math.min(w - 1, x + radius);
                for (let yy = y0; yy <= y1; yy++) {
                    const dy = yy - y;
                    const dySq = dy * dy;
                    const nrow = yy * w * 4;
                    for (let xx = x0; xx <= x1; xx++) {
                        const dx = xx - x;
                        const distSq = dx * dx + dySq;
                        if (distSq > radiusSq)
                            continue;
                        const j = nrow + xx * 4;
                        const a = src[j + 3];
                        if (a <= 0)
                            continue;
                        const dist = Math.sqrt(distSq);
                        const falloff = Math.max(0, 1 - dist / Math.max(0.001, radiusPx));
                        const candidateAlpha = a * (0.35 + 0.65 * falloff);
                        if (candidateAlpha > bestAlpha) {
                            bestAlpha = candidateAlpha;
                            bestProg = src[j];
                        }
                    }
                }
                dst[i] = bestProg;
                dst[i + 1] = 0;
                dst[i + 2] = 255;
                dst[i + 3] = Math.max(0, Math.min(255, Math.round(bestAlpha)));
            }
        }
        const tex = new THREE.DataTexture(dst, w, h, THREE.RGBAFormat);
        tex.needsUpdate = true;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const anyTex = tex;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const anyTHREE = THREE;
        if (anyTex.colorSpace !== undefined) {
            anyTex.colorSpace = anyTHREE.NoColorSpace ?? anyTHREE.LinearSRGBColorSpace;
        }
        else if (anyTex.encoding !== undefined && anyTHREE.LinearEncoding !== undefined) {
            anyTex.encoding = anyTHREE.LinearEncoding;
        }
        return {
            tex,
            w,
            h,
            texel: packed.texel.clone(),
            contentBounds: this.computeContentBoundsFromData(dst, w, h, 0.03),
        };
    }
    async loadAndPackFromCandidates(urls) {
        let lastErr = null;
        for (const url of urls) {
            try {
                const bmp = await fetchImageBitmap(url);
                try { return this.packRainbowMap(bmp); } finally { bmp.close?.(); }
            }
            catch (e) {
                lastErr = e;
            }
        }
        console.error("[HelloAndWelcomeLogoZenithFX] Failed to load maps:", urls, lastErr);
        throw new Error("No usable wordmark texture: " + String(lastErr?.message ?? lastErr ?? "unknown")); 
    }
    packRainbowMap(bmp) {
        const w = bmp.naturalWidth || bmp.width;
        const h = bmp.naturalHeight || bmp.height;
        const canvas = makeOffscreenCanvas(w, h);
        const ctx = get2D(canvas);
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(bmp, 0, 0);
        const img = ctx.getImageData(0, 0, w, h);
        const src = img.data;
        const hist = new Float64Array(360);
        let totalW = 0;
        const stride = (w * h > 1_500_000) ? 2 : 1;
        for (let y = 0; y < h; y += stride) {
            const row = y * w * 4;
            for (let x = 0; x < w; x += stride) {
                const i = row + x * 4;
                const r = src[i] / 255;
                const g = src[i + 1] / 255;
                const b = src[i + 2] / 255;
                const a = src[i + 3] / 255;
                // Mobile-safe coverage rule:
                // fully transparent pixels can still carry non-zero RGB payload, especially
                // after decode/premultiply differences across browsers/GPUs. Treat alpha as
                // the visibility gate so hidden pixels never expand into a solid bar.
                if (a <= 0.001)
                    continue;
                const m = Math.max(a, Math.max(r, g, b) * a);
                if (m <= 0.02)
                    continue;
                const hue = rgbToHue01(r, g, b);
                const bin = Math.min(359, Math.max(0, (hue * 360) | 0));
                hist[bin] += m;
                totalW += m;
            }
        }
        if (!(totalW > 0)) throw new Error("Wordmark image has no visible coverage");
        const eps = totalW * 0.0005;
        let bestGapLen = -1;
        let bestGapStart = 0;
        let gapLen = 0;
        let gapStart = 0;
        for (let i = 0; i < 720; i++) {
            const bin = i % 360;
            const isLow = hist[bin] <= eps;
            if (isLow) {
                if (gapLen === 0)
                    gapStart = bin;
                gapLen++;
            }
            else {
                if (gapLen > bestGapLen) {
                    bestGapLen = gapLen;
                    bestGapStart = gapStart;
                }
                gapLen = 0;
            }
        }
        const startDeg = (bestGapStart + bestGapLen) % 360;
        const arcLen = Math.max(1, 360 - Math.min(360, Math.max(0, bestGapLen)));
        const dst = new Uint8Array(w * h * 4);
        for (let y = 0; y < h; y++) {
            const row = y * w * 4;
            for (let x = 0; x < w; x++) {
                const i = row + x * 4;
                const r = src[i] / 255;
                const g = src[i + 1] / 255;
                const b = src[i + 2] / 255;
                const a = src[i + 3] / 255;
                if (a <= 0.001) {
                    dst[i] = 0;
                    dst[i + 1] = 0;
                    dst[i + 2] = 255;
                    dst[i + 3] = 0;
                    continue;
                }
                const m = Math.max(a, Math.max(r, g, b) * a);
                if (m <= 0.01) {
                    dst[i] = 0;
                    dst[i + 1] = 0;
                    dst[i + 2] = 255;
                    dst[i + 3] = 0;
                    continue;
                }
                const hue01 = rgbToHue01(r, g, b);
                let hueDeg = hue01 * 360;
                if (hueDeg < startDeg)
                    hueDeg += 360;
                const prog = clamp01((hueDeg - startDeg) / arcLen);
                dst[i] = (prog * 255) | 0;
                dst[i + 1] = 0;
                dst[i + 2] = 255;
                dst[i + 3] = (clamp01(m) * 255) | 0;
            }
        }
        const tex = new THREE.DataTexture(dst, w, h, THREE.RGBAFormat);
        tex.needsUpdate = true;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const anyTex = tex;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const anyTHREE = THREE;
        if (anyTex.colorSpace !== undefined) {
            anyTex.colorSpace = anyTHREE.NoColorSpace ?? anyTHREE.LinearSRGBColorSpace;
        }
        else if (anyTex.encoding !== undefined && anyTHREE.LinearEncoding !== undefined) {
            anyTex.encoding = anyTHREE.LinearEncoding;
        }
        const contentBounds = this.computeContentBoundsFromData(dst, w, h, 0.02);
        return { tex, w, h, texel: new THREE.Vector2(1 / w, 1 / h), contentBounds };
    }
    buildScene() {
        if (!this.renderer || !this.packedBorder || !this.packedFill)
            return;
        const s = this.getRenderSurfaceSize();
        const w = Math.max(1, s.renderW);
        const h = Math.max(1, s.renderH);
        const scene = new THREE.Scene();
        const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, -1, 1);
        cam.position.z = 1;
        const geo = new THREE.PlaneGeometry(1, 1);
        const borderMat = this.makeJamosBorderMaterial(this.packedBorder);
        const fillMat = this.makeJamosInnerFillMaterial(this.packedFill);
        const borderMesh = new THREE.Mesh(geo, borderMat);
        const fillMesh = new THREE.Mesh(geo, fillMat);
        fillMesh.renderOrder = 0;
        borderMesh.renderOrder = 1;
        scene.add(fillMesh);
        scene.add(borderMesh);
        this.scene = scene;
        this.cam = cam;
        this.border = { mesh: borderMesh, mat: borderMat };
        this.fill = { mesh: fillMesh, mat: fillMat };
        this.applyMeshLayout(w, h);
        this.applyUniforms(false);
        this.renderOnce();
    }
    makeJamosBorderMaterial(packed) {
        const col = new THREE.Color(0x47e6ff);
        return new THREE.ShaderMaterial({
            transparent: true,
            depthTest: false,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            uniforms: {
                uMap: { value: packed.tex },
                uTexel: { value: packed.texel.clone() },
                uColor: { value: new THREE.Vector3(col.r, col.g, col.b) },
                uHead: { value: 0.0 },
                uReverse: { value: 0.0 },
                uFeather: { value: 0.015 },
                uHeadWidth: { value: 0.020 },
                uTrail: { value: 0.18 },
                uCoreStrength: { value: 1.0 },
                uGlowStrength: { value: 1.5 },
                uHeadStrength: { value: 2.5 },
                uGlobalAlpha: { value: 1.0 },
                uSweepPos: { value: -10.0 },
                uSweepWidth: { value: 0.065 },
                uSweepStrength: { value: 1.2 },
                uEdgeMin: { value: 0.35 },
                uEdgeMax: { value: 0.65 },
                uAlphaClip: { value: 0.01 },
                uBevelSize: { value: 2.0 },
                uBevelHeight: { value: 0.5 },
                uSpecularColor: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
                uShininess: { value: 16.0 },
                uSpecularStrength: { value: 0.8 },
                // Keep rainbow map data as behavior only, not visible color.
                uMapEnergyToSpec: { value: 0.08 },
                uMapEnergyToSweep: { value: 0.06 },
                uMapEnergyToGlow: { value: 0.06 },
            },
            vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main(){
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
            fragmentShader: /* glsl */ `
        precision highp float;

        varying vec2 vUv;

        uniform sampler2D uMap;
        uniform vec2 uTexel;
        uniform vec3 uColor;

        uniform float uHead;
        uniform float uReverse;
        uniform float uFeather;

        uniform float uHeadWidth;
        uniform float uTrail;
        uniform float uCoreStrength;
        uniform float uGlowStrength;
        uniform float uHeadStrength;
        uniform float uGlobalAlpha;

        uniform float uSweepPos;
        uniform float uSweepWidth;
        uniform float uSweepStrength;

        uniform float uEdgeMin;
        uniform float uEdgeMax;
        uniform float uAlphaClip;
        uniform float uBevelSize;
        uniform float uBevelHeight;
        uniform vec3  uSpecularColor;
        uniform float uShininess;
        uniform float uSpecularStrength;

        uniform float uMapEnergyToSpec;
        uniform float uMapEnergyToSweep;
        uniform float uMapEnergyToGlow;

        float sat(float x){ return clamp(x, 0.0, 1.0); }

        void main(){
          vec4 p = texture2D(uMap, vUv);
          float prog = p.r;
          float mapEnergy = p.g;
          float rawAlpha = p.a;
          if (p.b < 0.5) discard; // Invalid/incomplete sampler cannot paint the plane.

          if(rawAlpha <= uAlphaClip) discard;

          float aa = max(fwidth(rawAlpha) * 1.25, 0.0025);
          float sharpAlpha = smoothstep(uEdgeMin - aa, uEdgeMax + aa, rawAlpha);
          if (sharpAlpha <= 0.001) discard;

          vec2 offset = uTexel * uBevelSize;
          float aRight = texture2D(uMap, vUv + vec2(offset.x, 0.0)).a;
          float aTop   = texture2D(uMap, vUv + vec2(0.0, offset.y)).a;

          float dX = (rawAlpha - aRight) * 5.0;
          float dY = (rawAlpha - aTop) * 5.0;
          vec3 N = normalize(vec3(dX, dY, uBevelHeight));

          vec3 L = normalize(vec3(-0.5, 0.8, 1.0));
          vec3 V = vec3(0.0, 0.0, 1.0);
          vec3 H = normalize(L + V);

          float NdotH = max(0.0, dot(N, H));
          float spec = pow(NdotH, uShininess) * uSpecularStrength;

          float vis;
          if (uReverse < 0.5) {
            vis = 1.0 - smoothstep(uHead, uHead + uFeather, prog);
          } else {
            vis = smoothstep(uHead - uFeather, uHead, prog);
          }
          vis *= sharpAlpha;

          float d = (uReverse < 0.5) ? (uHead - prog) : (prog - uHead);
          float behind = step(0.0, d);
          float trail = behind * sat(1.0 - d / max(1e-4, uTrail));

          float headBand = 1.0 - smoothstep(0.0, uHeadWidth, abs(prog - uHead));
          headBand *= sharpAlpha;

          float sweep = 0.0;
          if (uSweepPos > -5.0) {
            float sd = abs(prog - uSweepPos) / max(1e-4, uSweepWidth);
            sweep = exp(-sd * sd * 3.5) * sharpAlpha;
          }

          float energySpec = mix(1.0, 1.0 + uMapEnergyToSpec, mapEnergy);
          float energySweep = mix(1.0, 1.0 + uMapEnergyToSweep, mapEnergy);
          float energyGlow = mix(1.0, 1.0 + uMapEnergyToGlow, mapEnergy);

          vec3 baseColor = uColor * (uCoreStrength + (trail * 0.3));
          baseColor += uColor * headBand * uHeadStrength;
          baseColor += uSpecularColor * sweep * uSweepStrength * energySweep;
          baseColor += uSpecularColor * spec * vis * energySpec;

          float finalAlpha = vis * uGlobalAlpha;
          vec3 finalColor = baseColor * finalAlpha;
          finalColor += uColor * vis * uGlowStrength * 0.22 * energyGlow;

          gl_FragColor = vec4(finalColor, finalAlpha);
        }
      `,
        });
    }
    makeJamosInnerFillMaterial(packed) {
        const col = new THREE.Color(0x2fd7ff);
        return new THREE.ShaderMaterial({
            transparent: true,
            depthTest: false,
            depthWrite: false,
            blending: THREE.NormalBlending,
            uniforms: {
                uMap: { value: packed.tex },
                uTexel: { value: packed.texel.clone() },
                uColor: { value: new THREE.Vector3(col.r, col.g, col.b) },
                uHead: { value: 0.0 },
                uReverse: { value: 0.0 },
                uFeather: { value: 0.015 },
                uHeadWidth: { value: 0.028 },
                uTrail: { value: 0.22 },
                uCoreStrength: { value: 0.8 },
                uGlowStrength: { value: 0.5 },
                uHeadStrength: { value: 1.8 },
                uGlobalAlpha: { value: 1.0 },
                uSweepPos: { value: -10.0 },
                uSweepWidth: { value: 0.085 },
                uSweepStrength: { value: 0.8 },
                uEdgeMin: { value: 0.35 },
                uEdgeMax: { value: 0.65 },
                uAlphaClip: { value: 0.005 },
                uBevelSize: { value: 2.0 },
                uBevelHeight: { value: 0.5 },
                uSpecularColor: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
                uShininess: { value: 16.0 },
                uSpecularStrength: { value: 0.8 },
                // Keep rainbow maps as behavior data only, not visible color.
                uMapEnergyToSpec: { value: 0.10 },
                uMapEnergyToSweep: { value: 0.08 },
                uMapEnergyToGlow: { value: 0.08 },
            },
            vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main(){
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
            fragmentShader: /* glsl */ `
        precision highp float;

        varying vec2 vUv;

        uniform sampler2D uMap;
        uniform vec2 uTexel;
        uniform vec3 uColor;

        uniform float uHead;
        uniform float uReverse;
        uniform float uFeather;

        uniform float uHeadWidth;
        uniform float uTrail;
        uniform float uCoreStrength;
        uniform float uGlowStrength;
        uniform float uHeadStrength;
        uniform float uGlobalAlpha;

        uniform float uSweepPos;
        uniform float uSweepWidth;
        uniform float uSweepStrength;

        uniform float uEdgeMin;
        uniform float uEdgeMax;
        uniform float uAlphaClip;
        uniform float uBevelSize;
        uniform float uBevelHeight;
        uniform vec3  uSpecularColor;
        uniform float uShininess;
        uniform float uSpecularStrength;

        uniform float uMapEnergyToSpec;
        uniform float uMapEnergyToSweep;
        uniform float uMapEnergyToGlow;

        float sat(float x){ return clamp(x, 0.0, 1.0); }

        void main(){
          vec4 p = texture2D(uMap, vUv);
          float prog = p.r;
          float mapEnergy = p.g;
          float rawAlpha = p.a;
          if (p.b < 0.5) discard; // Invalid/incomplete sampler cannot paint the plane.

          if(rawAlpha <= uAlphaClip) discard;

          float aa = max(fwidth(rawAlpha) * 1.25, 0.0025);
          float sharpAlpha = smoothstep(uEdgeMin - aa, uEdgeMax + aa, rawAlpha);
          if (sharpAlpha <= 0.001) discard;

          vec2 offset = uTexel * uBevelSize;
          float aRight = texture2D(uMap, vUv + vec2(offset.x, 0.0)).a;
          float aTop   = texture2D(uMap, vUv + vec2(0.0, offset.y)).a;

          float dX = (rawAlpha - aRight) * 5.0;
          float dY = (rawAlpha - aTop) * 5.0;
          vec3 N = normalize(vec3(dX, dY, uBevelHeight));

          vec3 L = normalize(vec3(-0.5, 0.8, 1.0));
          vec3 V = vec3(0.0, 0.0, 1.0);
          vec3 H = normalize(L + V);

          float NdotH = max(0.0, dot(N, H));
          float spec = pow(NdotH, uShininess) * uSpecularStrength;

          float vis;
          if (uReverse < 0.5) {
            vis = 1.0 - smoothstep(uHead, uHead + uFeather, prog);
          } else {
            vis = smoothstep(uHead - uFeather, uHead, prog);
          }
          vis *= sharpAlpha;

          float d = (uReverse < 0.5) ? (uHead - prog) : (prog - uHead);
          float behind = step(0.0, d);
          float trail = behind * sat(1.0 - d / max(1e-4, uTrail));

          float headBand = 1.0 - smoothstep(0.0, uHeadWidth, abs(prog - uHead));
          headBand *= sharpAlpha;

          float sweep = 0.0;
          if (uSweepPos > -5.0) {
            float sd = abs(prog - uSweepPos) / max(1e-4, uSweepWidth);
            sweep = exp(-sd * sd * 3.5) * sharpAlpha;
          }

          float energySpec = mix(1.0, 1.0 + uMapEnergyToSpec, mapEnergy);
          float energySweep = mix(1.0, 1.0 + uMapEnergyToSweep, mapEnergy);
          float energyGlow = mix(1.0, 1.0 + uMapEnergyToGlow, mapEnergy);

          vec3 baseColor = uColor * (uCoreStrength + (trail * 0.3));
          baseColor += uColor * headBand * uHeadStrength;
          baseColor += uSpecularColor * sweep * uSweepStrength * energySweep;
          baseColor += uSpecularColor * spec * vis * energySpec;

          float glassBand = smoothstep(0.16, 0.74, rawAlpha) * (1.0 - smoothstep(0.82, 1.0, rawAlpha));
          baseColor += uColor * glassBand * uGlowStrength * 0.28 * energyGlow;

          float finalAlpha = vis * uGlobalAlpha;
          gl_FragColor = vec4(baseColor, finalAlpha);
        }
      `,
        });
    }
    startLoop() {
        if (!this.runtimeEnabled)
            return;
        if (this.running)
            return;
        this.running = true;
        const tick = () => {
            this.raf = requestAnimationFrame(tick);
            this.update(performance.now());
            this.render();
        };
        this.raf = requestAnimationFrame(tick);
    }
    stopLoop() {
        if (!this.running)
            return;
        this.running = false;
        if (this.raf)
            cancelAnimationFrame(this.raf);
        this.raf = 0;
    }
    renderOnce() {
        this.render();
    }
    render() {
        if (!this.renderer || !this.scene || !this.cam)
            return;
        this.renderer.render(this.scene, this.cam);
    }
    scheduleIdleShine() {
        if (this.shineTimer)
            clearTimeout(this.shineTimer);
        if (this.state !== "shown")
            return;
        this.shineTimer = setTimeout(() => {
            this.triggerIdleShine();
        }, this.cfg.shineIntervalMs);
    }
    triggerIdleShine() {
        if (this.state !== "shown")
            return;
        this.sweepStart = performance.now();
        this.isSweeping = true;
        this.sweepPos = -0.15;
        this.startLoop();
    }
    update(now) {
        if (!this.border || !this.fill)
            return;
        if (this.state === "entering") {
            const tb = this.cfg.enterBorderMs;
            const tf = this.cfg.enterFillMs;
            const borderT = clamp01((now - this.enterStart) / tb);
            const borderE = easeOutCubic(borderT);
            this.borderHead = borderE;
            const fillDelayMs = this.cfg.enterBorderMs * invEaseOutCubic(this.cfg.enterFillDelayNorm);
            const fillT = clamp01((now - (this.enterStart + fillDelayMs)) / tf);
            const fillE = easeInOutQuint(fillT);
            this.fillHead = fillE;
            this.applyUniforms(false);
            if (borderT >= 1 && fillT >= 1) {
                this.state = "shown";
                this.triggerIdleShine();
                if (this.onEnterComplete)
                    this.onEnterComplete();
            }
            return;
        }
        if (this.state === "shown") {
            if (this.isSweeping) {
                const t = clamp01((now - this.sweepStart) / this.cfg.sweepMs);
                const e = easeOutCubic(t);
                this.sweepPos = -0.15 + e * 1.30;
                this.applySweep();
                if (t >= 1) {
                    this.isSweeping = false;
                    this.sweepPos = -10;
                    this.applySweep();
                    this.stopLoop();
                    this.scheduleIdleShine();
                }
            }
            else {
                this.stopLoop();
            }
            return;
        }
        if (this.state === "exiting") {
            const tf = this.cfg.exitFillMs;
            const tb = this.cfg.exitBorderMs;
            const fillT = clamp01((now - this.exitStart) / tf);
            const fillE = 1 - easeInOutQuint(fillT);
            this.fillHead = fillE;
            const borderDelay = this.cfg.exitBorderDelayMs;
            const borderT = clamp01((now - (this.exitStart + borderDelay)) / tb);
            const borderE = 1 - easeOutCubic(borderT);
            this.borderHead = borderE;
            this.applyUniforms(true);
            if (fillT >= 1 && borderT >= 1) {
                this.state = "hidden";
                this.stopLoop();
                if (this.onExitComplete)
                    this.onExitComplete();
                const cbs = this.exitOnceCbs.splice(0, this.exitOnceCbs.length);
                for (const cb of cbs)
                    cb();
            }
            return;
        }
        this.stopLoop();
    }
    applyUniforms(reverse) {
        if (!this.border || !this.fill)
            return;
        this.border.mat.uniforms.uReverse.value = reverse ? 1.0 : 0.0;
        this.fill.mat.uniforms.uReverse.value = reverse ? 1.0 : 0.0;
        this.border.mat.uniforms.uHead.value = this.borderHead;
        this.fill.mat.uniforms.uHead.value = this.fillHead;
        this.border.mat.uniforms.uSweepPos.value = this.sweepPos;
        this.fill.mat.uniforms.uSweepPos.value = this.sweepPos;
        this.border.mat.uniformsNeedUpdate = true;
        this.fill.mat.uniformsNeedUpdate = true;
    }
    applySweep() {
        if (!this.border || !this.fill)
            return;
        this.border.mat.uniforms.uSweepPos.value = this.sweepPos;
        this.fill.mat.uniforms.uSweepPos.value = this.sweepPos;
        this.border.mat.uniformsNeedUpdate = true;
        this.fill.mat.uniformsNeedUpdate = true;
    }
}
// Example:
//
// const fx = new HelloAndWelcomeLogoZenithFX({
//   host: document.getElementById("hello-welcome-host")!,
//   borderMapUrls: ["/textures/hello_and_welcome_to_outline_clean.png"],
//   fillMapUrls: ["/textures/hello_and_welcome_to_filled_clean.png"],
//   desktopScale: 1.0,
//   mobileScale: 0.965,
//   desktopFillScale: 1.0,
//   mobileFillScale: 1.0,
//   fillOffsetXPx: 0,
//   fillOffsetYPx: 0,
// });
//
// fx.enter();
