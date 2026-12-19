/*──────────────────────────────────────────────────────────────────────────────
  JamosLogoZenithFX.ts • JamOS Logo "Zenith" Reveal/Exit FX (Canvas/WebGL)
  Three.js + TypeScript • Optimized, deterministic, AAA-style neon reveal.

  UPDATED:
  - "Glass Apple" Shader: Crisp vector-like edges + 3D bevel normals.
  - Idle Shine: Periodically triggers a "sheen" sweep when in 'shown' state.
  - Smart Loop: Renders only when animating (sleeps during idle waits).
──────────────────────────────────────────────────────────────────────────────*/
import * as THREE from "three";
import { loadPreparedWelcomeWordmark } from "./WelcomeWordmarkAssets.js?v=welcome-111";
// #endregion
// #region --- Small Utils ---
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
/**
 * Robust-ish hue in [0,1). Works on linear RGB 0..1.
 */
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
            return await globalThis.createImageBitmap(blob);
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
// #endregion
// #region --- Core Class ---
export class JamosLogoZenithFX {
    onEnterComplete = null;
    onExitComplete = null;
    host;
    cfg;
    state = "hidden";
    desired = "hidden";
    renderer = null;
    scene = null;
    cam = null;
    border = null;
    fill = null;
    packedBorder = null;
    packedFill = null;
    raf = 0;
    running = false;
    runtimeEnabled = true;
    // Host size can be 0×0 while detached (e.g., inside CSS2D until first render).
    // We observe the host so we resize as soon as it is attached & laid out.
    ro = null;
    // If enter() is called before maps are loaded or before the host has real size,
    // we defer the animation until we're ready.
    pendingEnter = false;
    initState = "loading";
    initError = null;
    initPromise = null;
    // Animation clocks
    enterStart = 0;
    exitStart = 0;
    sweepStart = 0;
    isSweeping = false;
    // Idle Shine Timer
    shineTimer = null;
    borderHead = 0; // 0..1
    fillHead = 0; // 0..1
    sweepPos = -10; // off
    keyHandler = (e) => {
        if (!e.shiftKey)
            return;
        if (e.code !== "KeyI")
            return;
        // Don't hijack input/textarea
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
    exitOnceCbs = [];
    constructor(config) {
        this.host = config.host;
        this.cfg = {
            host: config.host,
            preparedTier: config.preparedTier ?? null,
            borderMapUrls: config.borderMapUrls,
            fillMapUrls: config.fillMapUrls,
            colorBorder: config.colorBorder ?? 0x47e6ff,
            colorFill: config.colorFill ?? 0x2fd7ff,
            enterBorderMs: config.enterBorderMs ?? 1100,
            enterFillMs: config.enterFillMs ?? 900,
            enterFillDelayNorm: config.enterFillDelayNorm ?? 0.5,
            sweepMs: config.sweepMs ?? 650,
            shineIntervalMs: config.shineIntervalMs ?? 5000,
            exitBorderMs: config.exitBorderMs ?? 1100,
            exitFillMs: config.exitFillMs ?? 900,
            exitBorderDelayMs: config.exitBorderDelayMs ?? 350,
            exposeGlobalApi: config.exposeGlobalApi ?? false,
            enableHotkey: config.enableHotkey ?? false,
        };
        // Optional debug API (OFF by default)
        if (this.cfg.exposeGlobalApi) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            window.JamosLogoZenithFX = {
                enter: () => this.enter(),
                exit: () => this.exit(),
                toggle: () => this.toggle(),
                destroy: () => this.destroy(),
                getState: () => this.state,
            };
        }
        // Optional hotkey (OFF by default)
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
            console.error("[JamosLogoZenithFX] initialization failed; boot coordinator may use its static fallback.", error);
            return false;
        });
    }
    whenReady() {
        return this.initPromise ?? Promise.resolve(this.initState === "ready");
    }
    isAvailable() {
        return this.initState === "ready";
    }
    // #region --- Public API ---
    enter() {
        if (!this.runtimeEnabled || this.initState === "failed")
            return false;
        this.desired = "shown";
        // If maps or host sizing aren't ready yet (common when mounted under CSS2D),
        // defer the animation until we have a real sized host + packed maps.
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
        if (this.state === "hidden")
            return;
        if (this.state === "exiting")
            return;
        // Cancel any pending idle shines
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
    /**
     * Force a resize/layout sync. Useful when the host element is created detached
     * (e.g., under CSS2D) and only later gets a real size.
     */
    resize() {
        this.onResize();
    }
    destroy() {
        if (this.cfg.enableHotkey) {
            window.removeEventListener("keydown", this.keyHandler);
        }
        if (this.cfg.exposeGlobalApi) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            if (window.JamosLogoZenithFX)
                delete window.JamosLogoZenithFX;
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
        if (this.renderer) {
            this.renderer.dispose();
            const c = this.renderer.domElement;
            c.remove();
            this.renderer = null;
        }
        this.scene = null;
        this.cam = null;
    }
    // #endregion
    // #region --- Init & Packing ---
    async init() {
        this.ensureRenderer();
        const [b, f] = await (this.cfg.preparedTier
            ? loadPreparedWelcomeWordmark(this.renderer, "jamos", this.cfg.preparedTier)
            : Promise.all([
            this.loadAndPackFromCandidates(this.cfg.borderMapUrls),
            this.loadAndPackFromCandidates(this.cfg.fillMapUrls),
        ]));
        this.packedBorder = b;
        this.packedFill = f;
        this.buildScene();
        this.installResizeObserver();
        // Sync sizing in case the host became connected/laid out while maps were loading.
        this.onResize();
        if (this.desired === "shown")
            this.enter();
        else
            this.renderOnce();
    }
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
        r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        const s0 = this.getHostSize();
        r.setSize(s0.w, s0.h, false);
        r.domElement.style.width = "100%";
        r.domElement.style.height = "100%";
        r.domElement.style.display = "block";
        r.domElement.style.pointerEvents = "none";
        this.host.appendChild(r.domElement);
        this.renderer = r;
        window.addEventListener("resize", this.onResize, { passive: true });
        // IMPORTANT: under CSS2D the host may not be laid out at construction time.
        // ResizeObserver ensures we resize as soon as layout happens.
        this.installResizeObserver();
    }
    getHostSize() {
        // When host is detached (common under CSS2D before first render), clientWidth/Height are 0.
        // We fall back to inline style sizes (px) so the first render buffer isn't 1×1.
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
    installResizeObserver() {
        // ResizeObserver fires when the host is attached + laid out (solves "rarely correct" sizing races).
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
            const ro = this.ro;
            if (ro)
                ro.observe(this.host);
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
        const s = this.getHostSize();
        return s.w > 1 && s.h > 1;
    }
    startEnterNow() {
        if (!this.runtimeEnabled)
            return;
        // If already showing/shown, do nothing unless we are exiting
        if (this.state === "shown")
            return;
        if (this.state === "entering")
            return;
        // Cancel any pending idle shines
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
        if (!this.runtimeEnabled)
            return;
        if (!this.pendingEnter)
            return;
        if (this.desired !== "shown")
            return;
        if (this.canStartEnter()) {
            this.pendingEnter = false;
            this.startEnterNow();
        }
    }
    onResize = () => {
        if (!this.renderer || !this.cam)
            return;
        const s = this.getHostSize();
        const w = Math.max(1, s.w);
        const h = Math.max(1, s.h);
        this.renderer.setSize(w, h, false);
        this.cam.left = -w / 2;
        this.cam.right = w / 2;
        this.cam.top = h / 2;
        this.cam.bottom = -h / 2;
        this.cam.updateProjectionMatrix();
        if (this.border && this.fill && this.packedBorder) {
            const fit = this.computeFitSize(w, h, this.packedBorder.w, this.packedBorder.h);
            this.border.mesh.scale.set(fit.w, -fit.h, 1);
            this.fill.mesh.scale.set(fit.w, -fit.h, 1);
        }
        this.renderOnce();
        this.tryStartPendingEnter();
    };
    async loadAndPackFromCandidates(urls) {
        let lastErr = null;
        for (const url of urls) {
            try {
                const bmp = await fetchImageBitmap(url);
                let packed;
                try { packed = this.packRainbowMap(bmp); } finally { bmp.close?.(); }
                // eslint-disable-next-line no-console
                console.info(`[JamosLogoZenithFX] Loaded map: ${url} (${packed.w}x${packed.h})`);
                return packed;
            }
            catch (e) {
                lastErr = e;
            }
        }
        // eslint-disable-next-line no-console
        console.error("[JamosLogoZenithFX] Failed to load maps:", urls, lastErr);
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
        // 1. Analyze hues to find rainbow sequence
        for (let y = 0; y < h; y += stride) {
            const row = y * w * 4;
            for (let x = 0; x < w; x += stride) {
                const i = row + x * 4;
                const r = src[i] / 255;
                const g = src[i + 1] / 255;
                const b = src[i + 2] / 255;
                const a = src[i + 3] / 255;
                const bright = Math.max(r, g, b);
                const m = a <= 0.001 ? 0 : (a < 0.999 ? a : bright);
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
        // 2. Pack data
        const dst = new Uint8Array(w * h * 4);
        for (let y = 0; y < h; y++) {
            const row = y * w * 4;
            for (let x = 0; x < w; x++) {
                const i = row + x * 4;
                const r = src[i] / 255;
                const g = src[i + 1] / 255;
                const b = src[i + 2] / 255;
                const a = src[i + 3] / 255;
                const bright = Math.max(r, g, b);
                const m = a <= 0.001 ? 0 : (a < 0.999 ? a : bright);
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
                dst[i] = (prog * 255) | 0; // R: progress
                dst[i + 1] = 0; // G: reserved
                dst[i + 2] = 255; // B: reserved
                dst[i + 3] = (clamp01(m) * 255) | 0; // A: alpha mask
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
        return { tex, w, h, texel: new THREE.Vector2(1 / w, 1 / h) };
    }
    // #endregion
    // #region --- Scene & Materials (GLASS APPLE SHADER) ---
    computeFitSize(hostW, hostH, texW, texH) {
        const aHost = hostW / hostH;
        const aTex = texW / texH;
        if (aTex >= aHost) {
            return { w: hostW, h: hostW / aTex };
        }
        else {
            return { w: hostH * aTex, h: hostH };
        }
    }
    buildScene() {
        if (!this.renderer)
            return;
        const s = this.getHostSize();
        const w = Math.max(1, s.w);
        const h = Math.max(1, s.h);
        const scene = new THREE.Scene();
        const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, -1, 1);
        cam.position.z = 1;
        const geo = new THREE.PlaneGeometry(1, 1);
        // BORDER: Additive "Glass Neon"
        const borderMat = this.makeGlassMaterial(this.packedBorder, false, this.cfg.colorBorder, true);
        // FILL: "Glass Gel"
        const fillMat = this.makeGlassMaterial(this.packedFill, false, this.cfg.colorFill, false);
        const borderMesh = new THREE.Mesh(geo, borderMat);
        const fillMesh = new THREE.Mesh(geo, fillMat);
        const fit = this.computeFitSize(w, h, this.packedBorder.w, this.packedBorder.h);
        borderMesh.scale.set(fit.w, -fit.h, 1);
        fillMesh.scale.set(fit.w, -fit.h, 1);
        fillMesh.renderOrder = 0;
        borderMesh.renderOrder = 1;
        scene.add(fillMesh);
        scene.add(borderMesh);
        this.scene = scene;
        this.cam = cam;
        this.border = { mesh: borderMesh, mat: borderMat };
        this.fill = { mesh: fillMesh, mat: fillMat };
        this.borderHead = 0;
        this.fillHead = 0;
        this.sweepPos = -10;
        this.applyUniforms(false);
        this.renderOnce();
    }
    /**
     * Generates the "Glass Apple" Shader.
     * Uses Alpha gradient to fake 3D normals for specular highlights.
     * Uses smoothstep to sharpen raster edges into "clean lines".
     */
    makeGlassMaterial(packed, reverse, hexColor, isBorder) {
        const col = new THREE.Color(hexColor);
        return new THREE.ShaderMaterial({
            transparent: true,
            depthTest: false,
            depthWrite: false,
            blending: isBorder ? THREE.AdditiveBlending : THREE.NormalBlending,
            uniforms: {
                uMap: { value: packed.tex },
                uTexel: { value: packed.texel.clone() },
                uColor: { value: new THREE.Vector3(col.r, col.g, col.b) },
                uHead: { value: 0.0 },
                uReverse: { value: reverse ? 1.0 : 0.0 },
                // Progress Feathering
                uFeather: { value: 0.015 },
                // Geometry Props
                uHeadWidth: { value: isBorder ? 0.020 : 0.028 },
                uTrail: { value: isBorder ? 0.18 : 0.22 },
                // Intensity
                uCoreStrength: { value: isBorder ? 1.0 : 0.8 },
                uGlowStrength: { value: isBorder ? 1.5 : 0.5 },
                uHeadStrength: { value: isBorder ? 2.5 : 1.8 },
                uGlobalAlpha: { value: 1.0 },
                // Sweep
                uSweepPos: { value: -10.0 },
                uSweepWidth: { value: isBorder ? 0.065 : 0.085 },
                uSweepStrength: { value: isBorder ? 1.2 : 0.8 },
                // --- GLASS / CLEAN LINE UNIFORMS ---
                // How much to "crunch" the alpha (higher = sharper lines)
                uEdgeMin: { value: 0.35 },
                uEdgeMax: { value: 0.65 },
                // Fake 3D Bevel strength (samples neighbors)
                uBevelSize: { value: 2.0 }, // in texels
                uBevelHeight: { value: 0.5 },
                // Specular (Shiny) properties
                uSpecularColor: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
                uShininess: { value: 16.0 },
                uSpecularStrength: { value: 0.8 },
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

        // Glass / Clean Line Props
        uniform float uEdgeMin;
        uniform float uEdgeMax;
        uniform float uBevelSize;
        uniform float uBevelHeight;
        uniform vec3  uSpecularColor;
        uniform float uShininess;
        uniform float uSpecularStrength;

        float sat(float x){ return clamp(x, 0.0, 1.0); }

        void main(){
          vec4 p = texture2D(uMap, vUv);
          float prog = p.r;
          float rawAlpha = p.a;
          if (p.b < 0.5) discard; // Invalid/incomplete sampler cannot paint the plane.

          if(rawAlpha <= 0.01) discard;

          // 1. CLEAN LINES: Sharpen the alpha
          // Turns fuzzy raster edges into crisp vectors using smoothstep
          float sharpAlpha = smoothstep(uEdgeMin, uEdgeMax, rawAlpha);

          // 2. GLASS BEVEL: Calculate pseudo-normal from alpha gradient
          // We sample top and right to see if the surface is "sloping" (the edge)
          vec2 offset = uTexel * uBevelSize;
          float aRight = texture2D(uMap, vUv + vec2(offset.x, 0.0)).a;
          float aTop   = texture2D(uMap, vUv + vec2(0.0, offset.y)).a;

          // Slopes
          float dX = (rawAlpha - aRight) * 5.0; // scale up for drama
          float dY = (rawAlpha - aTop) * 5.0;
          
          // Construct Normal (Z is up)
          vec3 N = normalize(vec3(dX, dY, uBevelHeight));

          // 3. LIGHTING (Pseudo-Specular)
          // Light coming from top-left
          vec3 L = normalize(vec3(-0.5, 0.8, 1.0));
          
          // Specular (Blinn-Phong-ish)
          // We use view vector = (0,0,1) roughly
          vec3 V = vec3(0.0, 0.0, 1.0);
          vec3 H = normalize(L + V);
          
          float NdotH = max(0.0, dot(N, H));
          float spec = pow(NdotH, uShininess) * uSpecularStrength;

          // 4. REVEAL LOGIC (Standard Zenith Logic)
          float vis;
          if (uReverse < 0.5) {
            vis = 1.0 - smoothstep(uHead, uHead + uFeather, prog);
          } else {
            vis = smoothstep(uHead - uFeather, uHead, prog);
          }
          // Combine visibility with sharp alpha
          vis *= sharpAlpha;

          float d = (uReverse < 0.5) ? (uHead - prog) : (prog - uHead);
          float behind = step(0.0, d);
          float trail = behind * sat(1.0 - d / max(1e-4, uTrail));

          float headBand = 1.0 - smoothstep(0.0, uHeadWidth, abs(prog - uHead));
          headBand *= sharpAlpha;

          // Sweep
          float sweep = 0.0;
          if (uSweepPos > -5.0) {
            float sd = abs(prog - uSweepPos) / max(1e-4, uSweepWidth);
            sweep = exp(-sd * sd * 3.5) * sharpAlpha;
          }

          // 5. COMPOSITION
          // Base Color + Glow
          vec3 baseColor = uColor * (uCoreStrength + (trail * 0.3));
          
          // Add Head Brightness
          baseColor += uColor * headBand * uHeadStrength;
          
          // Add Sweep
          baseColor += uSpecularColor * sweep * uSweepStrength;

          // ADD THE GLASS SPECULAR ON TOP
          // Only apply specular where visible and opaque
          baseColor += uSpecularColor * spec * vis;

          // Final Alpha
          float finalAlpha = vis * uGlobalAlpha;
          
          // Pre-multiply logic roughly
          gl_FragColor = vec4(baseColor * finalAlpha, finalAlpha);
        }
      `,
        });
    }
    // #endregion
    // #region --- Loop / Timeline ---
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
    /**
     * Schedule the next idle shine after a delay.
     */
    scheduleIdleShine() {
        if (this.shineTimer)
            clearTimeout(this.shineTimer);
        if (this.state !== "shown")
            return; // Safety check
        this.shineTimer = setTimeout(() => {
            this.triggerIdleShine();
        }, this.cfg.shineIntervalMs);
    }
    /**
     * Wake up the loop and trigger a shine.
     */
    triggerIdleShine() {
        if (this.state !== "shown")
            return;
        this.sweepStart = performance.now();
        this.isSweeping = true;
        this.sweepPos = -0.15;
        this.startLoop(); // Wake up!
    }
    update(now) {
        if (!this.border || !this.fill)
            return;
        // --- STATE: ENTERING ---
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
                // Immediately start the first sweep (no delay)
                this.triggerIdleShine();
                if (this.onEnterComplete)
                    this.onEnterComplete();
            }
            return;
        }
        // --- STATE: SHOWN (Idle + Sweeps) ---
        if (this.state === "shown") {
            if (this.isSweeping) {
                // We are currently animating a shine/sweep
                const t = clamp01((now - this.sweepStart) / this.cfg.sweepMs);
                const e = easeOutCubic(t);
                this.sweepPos = -0.15 + e * 1.30; // Move from left to right
                this.applySweep();
                if (t >= 1) {
                    // Shine done
                    this.isSweeping = false;
                    this.sweepPos = -10;
                    this.applySweep();
                    // Stop rendering to save battery/CPU
                    this.stopLoop();
                    // Schedule next shine
                    this.scheduleIdleShine();
                }
            }
            else {
                // Should not happen inside loop, but safety: stop loop if not sweeping
                this.stopLoop();
            }
            return;
        }
        // --- STATE: EXITING ---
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
