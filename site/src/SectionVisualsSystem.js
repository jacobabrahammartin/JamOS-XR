import * as THREE from "three";
// Pass 69.19: do not import/runtime-decode the legacy Jam OS GIF.
// Section visuals use a static SVG-frame logo texture; the animated web badge
// is owned only by JamOSWebBadgeSvgFramePlayer in Pass 69.25+
const starfieldGifUrl = "/assets/web/badge/svg_frames/jamos_frame_001.svg";
/*──────────────────────────────────────────────────────────────────────────────
  HELPER: ANIMATED GIF TEXTURE (OPTIMIZED & SAFE)
  - DOM nodes moved out of layout flow to prevent reflows.
  - Context hinted for frequent reading.
  - ★ FIXED: Dimension Safety Check to prevent GL_INVALID_VALUEvv
──────────────────────────────────────────────────────────────────────────────*/
class AnimatedGifTexture {
    texture;
    targetFps;
    domFreePreferred;
    domFallbackEnabled;
    canUseDomFreeDecoder;
    canUseBitmapFallback;
    canvas;
    ctx;
    image = null;
    decoder = null;
    decoderReady = false;
    pendingDecode = false;
    frameCount = 1;
    frameIndex = 0;
    frameDurationMs = 1000 / 30;
    frameAccMs = 0;
    active = false;
    disposed = false;
    objectUrl = null;
    constructor(url, targetFps = 30, options) {
        this.targetFps = Math.max(1, targetFps | 0);
        this.domFreePreferred = options?.domFreePreferred !== false;
        this.domFallbackEnabled = options?.domFallbackEnabled !== false;
        this.canUseDomFreeDecoder = this.domFreePreferred
            && typeof fetch === 'function'
            && typeof URL !== 'undefined'
            && typeof globalThis.ImageDecoder === 'function'
            && typeof OffscreenCanvas !== 'undefined';
        this.canUseBitmapFallback = this.domFreePreferred
            && typeof fetch === 'function'
            && typeof createImageBitmap === 'function'
            && typeof OffscreenCanvas !== 'undefined';
        this.canvas = (this.canUseDomFreeDecoder || this.canUseBitmapFallback)
            ? new OffscreenCanvas(2, 2)
            : document.createElement('canvas');
        this.canvas.width = 2;
        this.canvas.height = 2;
        this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
        this.texture = new THREE.CanvasTexture(this.canvas);
        this.texture.minFilter = THREE.LinearFilter;
        this.texture.magFilter = THREE.LinearFilter;
        this.texture.generateMipmaps = false;
        this.texture.colorSpace = THREE.SRGBColorSpace;
        if (this.canUseDomFreeDecoder) {
            void this.initDomFree(url);
        }
        else if (this.canUseBitmapFallback) {
            void this.initBitmapFallback(url);
        }
        else if (this.domFallbackEnabled) {
            this.initDomFallback(url);
        }
    }
    async initDomFree(url) {
        try {
            const response = await fetch(url, { cache: 'force-cache' });
            const blob = await response.blob();
            const objectUrl = URL.createObjectURL(blob);
            this.objectUrl = objectUrl;
            const ImageDecoderCtor = globalThis.ImageDecoder;
            const decoder = new ImageDecoderCtor({ data: blob.stream ? blob.stream() : blob, type: blob.type || 'image/gif' });
            if (decoder.tracks?.ready)
                await decoder.tracks.ready;
            this.decoder = decoder;
            const selectedTrack = decoder.tracks?.selectedTrack;
            this.frameCount = Math.max(1, Number(selectedTrack?.frameCount ?? 1) | 0);
            this.decoderReady = true;
            await this.decodeAndDrawFrame(0, true);
            this.active = true;
        }
        catch {
            if (!this.disposed) {
                if (this.canUseBitmapFallback)
                    void this.initBitmapFallback(url);
                else if (this.domFallbackEnabled)
                    this.initDomFallback(url);
            }
        }
    }
    async initBitmapFallback(url) {
        try {
            const response = await fetch(url, { cache: 'force-cache' });
            const blob = await response.blob();
            const bitmap = await createImageBitmap(blob);
            if (this.disposed || !this.ctx) {
                try {
                    bitmap.close?.();
                }
                catch { }
                ;
                return;
            }
            const width = Math.max(1, Number(bitmap.width ?? 1) | 0);
            const height = Math.max(1, Number(bitmap.height ?? 1) | 0);
            if (this.canvas.width !== width || this.canvas.height !== height) {
                this.canvas.width = width;
                this.canvas.height = height;
                this.texture.dispose();
                this.texture.image = this.canvas;
            }
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            this.ctx.drawImage(bitmap, 0, 0, this.canvas.width, this.canvas.height);
            this.texture.needsUpdate = true;
            this.frameDurationMs = 1000 / this.targetFps;
            this.active = true;
            try {
                bitmap.close?.();
            }
            catch { }
        }
        catch {
            if (!this.disposed && this.domFallbackEnabled)
                this.initDomFallback(url);
        }
    }
    initDomFallback(url) {
        const image = document.createElement('img');
        image.src = url;
        image.crossOrigin = 'Anonymous';
        image.decoding = 'async';
        image.loading = 'eager';
        image.onload = () => {
            if (this.disposed || !this.ctx)
                return;
            const imgW = Math.max(1, image.naturalWidth || 1);
            const imgH = Math.max(1, image.naturalHeight || 1);
            if (this.canvas.width !== imgW || this.canvas.height !== imgH) {
                this.canvas.width = imgW;
                this.canvas.height = imgH;
                this.texture.dispose();
                this.texture.image = this.canvas;
            }
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            this.ctx.drawImage(image, 0, 0, this.canvas.width, this.canvas.height);
            this.texture.needsUpdate = true;
            this.frameDurationMs = 1000 / this.targetFps;
            this.active = true;
        };
        this.image = image;
    }
    async decodeAndDrawFrame(index, allowClose = false) {
        if (this.disposed || !this.decoderReady || !this.decoder || !this.ctx)
            return;
        this.pendingDecode = true;
        try {
            const result = await this.decoder.decode({ frameIndex: index });
            const frame = result?.image;
            if (!frame || this.disposed)
                return;
            const width = Math.max(1, Number(frame.displayWidth ?? frame.codedWidth ?? this.canvas.width) | 0);
            const height = Math.max(1, Number(frame.displayHeight ?? frame.codedHeight ?? this.canvas.height) | 0);
            if (this.canvas.width !== width || this.canvas.height !== height) {
                this.canvas.width = width;
                this.canvas.height = height;
                this.texture.dispose();
                this.texture.image = this.canvas;
            }
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            this.ctx.drawImage(frame, 0, 0, this.canvas.width, this.canvas.height);
            this.texture.needsUpdate = true;
            const rawDuration = Number(frame.duration ?? 0);
            this.frameDurationMs = rawDuration > 0 ? Math.max(16, rawDuration / 1000) : 1000 / this.targetFps;
            if (allowClose) {
                try {
                    frame.close?.();
                }
                catch { }
            }
            else {
                queueMicrotask(() => { try {
                    frame.close?.();
                }
                catch { } });
            }
        }
        catch {
            // keep prior frame if decode fails
        }
        finally {
            this.pendingDecode = false;
        }
    }
    update(dtSeconds) {
        // Pass 52 completion: bail when DOM presenter computation is paused
        // (xr-vr/xr-ar). The XR-native scene visuals own the immersive
        // background; the DOM SectionVisualsSystem decoder loop should not
        // run while paused.
        try {
            const probe = window.__jamosPass51?.isDOMPresenterPaused;
            if (typeof probe === 'function' && probe('dom-section-visuals'))
                return;
        }
        catch { }
        if (this.disposed || !this.active || !this.ctx)
            return;
        if (this.decoderReady && this.canUseDomFreeDecoder) {
            this.frameAccMs += Math.max(0, dtSeconds) * 1000;
            if (this.pendingDecode || this.frameAccMs < this.frameDurationMs)
                return;
            this.frameAccMs = this.frameAccMs % this.frameDurationMs;
            this.frameIndex = (this.frameIndex + 1) % this.frameCount;
            void this.decodeAndDrawFrame(this.frameIndex);
            return;
        }
        if (!this.image || !this.image.complete || this.image.naturalWidth === 0)
            return;
        // DOM fallback path only used when ImageDecoder/OffscreenCanvas are unavailable.
        const imgW = Math.max(1, this.image.naturalWidth || 1);
        const imgH = Math.max(1, this.image.naturalHeight || 1);
        if (this.canvas.width !== imgW || this.canvas.height !== imgH) {
            this.canvas.width = imgW;
            this.canvas.height = imgH;
            this.texture.dispose();
            this.texture.image = this.canvas;
        }
        this.frameAccMs += Math.max(0, dtSeconds) * 1000;
        if (this.frameAccMs < this.frameDurationMs)
            return;
        this.frameAccMs = this.frameAccMs % this.frameDurationMs;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.drawImage(this.image, 0, 0, this.canvas.width, this.canvas.height);
        this.texture.needsUpdate = true;
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.active = false;
        this.texture.dispose();
        try {
            this.decoder?.close?.();
        }
        catch { }
        this.decoder = null;
        if (this.image) {
            this.image.src = '';
            this.image = null;
        }
        if (this.objectUrl) {
            try {
                URL.revokeObjectURL(this.objectUrl);
            }
            catch { }
            this.objectUrl = null;
        }
    }
}
export const SECTION_VISUALS_LIST = [
    "gifStarfield",
    "warpStarfield",
    "retroSun",
    "gridRunner",
    "cyberCity",
    "digitalRain3D",
    "nebulaVortex",
    "holographicHUD",
    "abstractShapes",
    "liquidMetal",
    "crystalCavern",
    "cyberGrid",
    "matrixRain",
    "voxelTerrain",
    "dataBlocks",
    "hyperCube",
    "equalizerColumns",
    "cryptoChain",
    "networkGrid",
    "voxelLava",
    "cubeBlobs",
    "hexWave",
    "dataSphere",
    "webOrbit",
    "circuitNetwork",
    "dnaStrand",
    "csharpStream",
    "schematicFlow",
    "connectionStream",
];
export const DEFAULT_SECTION_CONFIG = {
    home: {
        enabled: true,
        visualType: "gifStarfield",
        primaryColor: "#00ffff",
        secondaryColor: "#ff00aa",
        distortion: 0.5,
        speed: 0.5,
        opacity: 1.0,
        noiseScale: 1.0,
        scanlines: 0.0,
        fillStrength: 0.0,
    },
    about: {
        enabled: true,
        visualType: "dnaStrand",
        primaryColor: "#002244",
        secondaryColor: "#00aaff",
        distortion: 1.0,
        speed: 0.5,
        opacity: 0.8,
        noiseScale: 1.0,
        scanlines: 0.1,
        fillStrength: 0.0,
    },
    projects: {
        enabled: true,
        visualType: "schematicFlow",
        primaryColor: "#00ffff",
        secondaryColor: "#0033ff",
        distortion: 0.5,
        speed: 0.4,
        opacity: 0.8,
        noiseScale: 1.0,
        scanlines: 0.1,
        fillStrength: 0.0,
    },
    skills: {
        enabled: true,
        visualType: "dataBlocks",
        primaryColor: "#000000",
        secondaryColor: "#00ff44",
        distortion: 0.3,
        speed: 0.3,
        opacity: 0.7,
        noiseScale: 1.0,
        scanlines: 0.2,
        fillStrength: 0.0,
    },
    contact: {
        enabled: true,
        visualType: "connectionStream",
        primaryColor: "#00ffff",
        secondaryColor: "#0066ff",
        distortion: 0.3,
        speed: 0.5,
        opacity: 0.9,
        noiseScale: 1.0,
        scanlines: 0.2,
        fillStrength: 0.0,
    },
};
export class SectionVisualsSystem {
    root;
    isEnabled = false;
    currentRoute = "home";
    // Shared resources
    boxGeometry = null;
    planeGeometry = null;
    particleGeometry = null;
    lineGeometry = null;
    ringGeometry = null;
    // Ported resources
    glyphTexture = null;
    hexGeometry = null;
    // GIF handler
    activeGifHandler = null;
    browserShellSuppressed = false;
    xrNativeVisualOverrideEnabled = true;
    onBrowserShellState = (event) => {
        try {
            const detail = event.detail;
            this.browserShellSuppressed = !!(detail?.immersive || detail?.shellState === 'suppressed');
        }
        catch {
            this.browserShellSuppressed = false;
        }
    };
    // Tracking
    disposables = [];
    visuals = new Map();
    config;
    // PERF: fast-access arrays
    entriesByType = new Map();
    activeTypes = [];
    // State (target & current)
    targetState = {
        enabled: true,
        visualType: "gifStarfield",
        primaryColor: new THREE.Color(),
        secondaryColor: new THREE.Color(),
        distortion: 0,
        speed: 0,
        opacity: 0,
        noiseScale: 1,
        scanlines: 0,
        fillStrength: 0,
    };
    currentState = {
        enabled: true,
        primaryColor: new THREE.Color(),
        secondaryColor: new THREE.Color(),
        distortion: 0,
        speed: 0,
        opacity: 0,
        noiseScale: 1,
        scanlines: 0,
        fillStrength: 0,
    };
    // Shared uniforms
    globalUniforms;
    sharedUniformRefs;
    presentationMode = 'desktop';
    layerMode = 'world';
    xrStage = {
        depth: 4.8,
        height: 0.2,
        scale: 1.0,
        followStrength: 8.0,
    };
    xrHeadForward = new THREE.Vector3(0, 0, -1);
    xrTargetPos = new THREE.Vector3();
    xrAnchorPos = new THREE.Vector3();
    xrLookTarget = new THREE.Vector3();
    xrLookMat = new THREE.Matrix4();
    xrTargetQuat = new THREE.Quaternion();
    xrUp = new THREE.Vector3(0, 1, 0);
    xrAnchorInitialized = false;
    xrReadableColorA = new THREE.Color();
    xrReadableColorB = new THREE.Color();
    constructor() {
        this.root = new THREE.Group();
        this.root.name = "SectionVisuals_Root";
        this.root.position.z = -25;
        // PERF: The root itself does not need auto-update if children handle themselves.
        // However, to be safe if the parent moves this group, we leave it true.
        this.root.matrixAutoUpdate = true;
        // Deep-ish clone of defaults
        this.config = JSON.parse(JSON.stringify(DEFAULT_SECTION_CONFIG));
        this.globalUniforms = {
            uTime: { value: 0 },
            uColorA: { value: new THREE.Color() },
            uColorB: { value: new THREE.Color() },
            uGlobalIntensity: { value: 1.0 },
            uDistortion: { value: 0.5 },
            uResolution: { value: new THREE.Vector2(1, 1) },
            uLogoTexture: { value: null },
            uNoiseScale: { value: 1.0 },
            uScanlines: { value: 0.0 },
            uFillStrength: { value: 0.0 },
        };
        this.sharedUniformRefs = {
            uTime: this.globalUniforms.uTime,
            uColorA: this.globalUniforms.uColorA,
            uColorB: this.globalUniforms.uColorB,
            uGlobalIntensity: this.globalUniforms.uGlobalIntensity,
            uDistortion: this.globalUniforms.uDistortion,
            uResolution: this.globalUniforms.uResolution,
            uLogoTexture: this.globalUniforms.uLogoTexture,
            uNoiseScale: this.globalUniforms.uNoiseScale,
            uScanlines: this.globalUniforms.uScanlines,
            uFillStrength: this.globalUniforms.uFillStrength,
        };
        this.initResources();
        this.initAllVisuals();
        this.setRoute("home");
        this.applyLayerSettings();
        this.updateGlobalIntensity();
        try {
            this.browserShellSuppressed = document.documentElement.dataset.jamosBrowserShell === 'suppressed';
            window.addEventListener('jamos:browser-shell-state', this.onBrowserShellState);
        }
        catch { }
    }
    /*────────────────────────────────────────────────────────────────────────────
       PUBLIC API
     ────────────────────────────────────────────────────────────────────────────*/
    // [ADDED] Required for AccessibilityManager to control visibility
    setVisible(visible) {
        this.setEnabled(visible);
    }
    /**
      * OPTIMIZATION: Warm Up
      * Call this during your boot/loading sequence (e.g. inside `tick()` while bootCurtain is active).
      * This forces the GPU to compile all shaders immediately, preventing stalls during route changes.
      */
    warmUp(renderer, camera) {
        const originalVisible = this.root.visible;
        // 1. Force the group visible
        this.root.visible = true;
        // 2. Temporarily set all visuals to visible so Three.js sees them
        const visibilityMap = new Map();
        this.visuals.forEach((vis) => {
            visibilityMap.set(vis, vis.visible);
            vis.visible = true;
        });
        // 3. Force compilation of the entire hierarchy
        // NOTE: .compile() was added in Three.js r127. If older, use renderer.render(scene, camera) to a dummy target.
        renderer.compile(this.root, camera);
        // 4. Restore state
        this.visuals.forEach((vis) => {
            vis.visible = visibilityMap.get(vis) || false;
        });
        this.root.visible = originalVisible;
    }
    updateGifSource(url) {
        if (this.activeGifHandler) {
            this.activeGifHandler.dispose();
            this.activeGifHandler = null;
        }
        const immersive = this.presentationMode !== 'desktop';
        this.activeGifHandler = new AnimatedGifTexture(url, 30, { domFreePreferred: immersive, domFallbackEnabled: !immersive });
        const obj = this.visuals.get("gifStarfield");
        if (obj && obj.material) {
            const mat = obj.material;
            if (mat.uniforms && mat.uniforms.uTexture) {
                mat.uniforms.uTexture.value = this.activeGifHandler.texture;
                // OPTIMIZATION: Do not set needsUpdate = true here.
                // Changing a uniform value (texture) does not require a re-compile.
            }
        }
    }
    setLogoTexture(url) {
        const prev = this.globalUniforms.uLogoTexture.value;
        new THREE.TextureLoader().load(url, (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            this.globalUniforms.uLogoTexture.value = tex;
            if (prev)
                prev.dispose();
        }, undefined, () => { });
    }
    setEnabled(enabled) {
        if (this.isEnabled === enabled)
            return;
        this.isEnabled = enabled;
        this.root.visible = enabled;
    }
    setMode(mode) {
        if (this.presentationMode === mode)
            return;
        this.presentationMode = mode;
        this.updateGlobalIntensity();
        this.applyLayerSettings();
        const cfg = this.getSectionConfig(this.currentRoute);
        this.applyConfig(cfg);
    }
    setLayerMode(mode) {
        if (this.layerMode === mode)
            return;
        this.layerMode = mode;
        this.applyLayerSettings();
    }
    setZOffset(z) {
        this.root.position.z = z;
    }
    setXRStage(stage) {
        if (typeof stage.depth === 'number')
            this.xrStage.depth = Math.max(1.0, stage.depth);
        if (typeof stage.height === 'number')
            this.xrStage.height = THREE.MathUtils.clamp(stage.height, -1.5, 2.5);
        if (typeof stage.scale === 'number')
            this.xrStage.scale = THREE.MathUtils.clamp(stage.scale, 0.1, 8.0);
        if (typeof stage.followStrength === 'number')
            this.xrStage.followStrength = THREE.MathUtils.clamp(stage.followStrength, 1.0, 20.0);
    }
    updateXR(camera, dt) {
        void camera;
        if (this.presentationMode === 'desktop')
            return;
        // Pass 69.17: legacy section visuals may not follow headset/camera pose.
        // Keep them at their authored XR stage anchor if this compatibility path is
        // ever called; the current XR runtime should use XR-owned/safe-null visuals.
        this.xrTargetPos.set(0, this.xrStage.height, -this.xrStage.depth);
        const alpha = 1 - Math.exp(-this.xrStage.followStrength * Math.max(0, dt));
        const anchorDistance = this.root.position.distanceTo(this.xrTargetPos);
        if (!this.xrAnchorInitialized || anchorDistance > 2.25) {
            this.xrAnchorPos.copy(this.xrTargetPos);
            this.xrAnchorInitialized = true;
        }
        else if (anchorDistance > 1.15) {
            this.xrAnchorPos.lerp(this.xrTargetPos, alpha * 0.65);
        }
        else {
            this.xrAnchorPos.lerp(this.xrTargetPos, alpha * 0.14);
        }
        this.root.position.lerp(this.xrAnchorPos, alpha);
        this.xrLookTarget.copy(this.root.position).add(this.xrHeadForward);
        this.xrLookMat.lookAt(this.root.position, this.xrLookTarget, this.xrUp);
        this.xrTargetQuat.setFromRotationMatrix(this.xrLookMat);
        this.root.quaternion.slerp(this.xrTargetQuat, alpha * 0.42);
        this.root.scale.setScalar(this.xrStage.scale);
        this.root.updateMatrix();
    }
    resize(w, h) {
        this.globalUniforms.uResolution.value.set(Math.max(1, w), Math.max(1, h));
    }
    setRoute(route) {
        if (this.currentRoute === route)
            return; // Avoid redundant calculation
        this.currentRoute = route;
        let cfg = this.config[route];
        if (!cfg && route.includes(":")) {
            const base = route.split(":")[0];
            cfg = this.config[base];
        }
        if (!cfg)
            cfg = this.config["home"];
        this.applyConfig(cfg);
    }
    updateSectionConfig(route, params) {
        const normalized = {
            ...params,
            enabled: params.enabled ?? true,
            noiseScale: params.noiseScale ?? 1.0,
            scanlines: params.scanlines ?? 0.0,
            fillStrength: params.fillStrength ?? 0.0,
        };
        this.config[route] = normalized;
        const isExact = this.currentRoute === route;
        const isBaseOfCurrent = this.currentRoute.startsWith(route + ":") && !this.config[this.currentRoute];
        if (isExact || isBaseOfCurrent)
            this.applyConfig(normalized);
    }
    getSectionConfig(route) {
        const direct = this.config[route];
        if (direct)
            return direct;
        if (route.includes(":")) {
            const base = route.split(":")[0];
            const baseCfg = this.config[base];
            if (baseCfg)
                return baseCfg;
        }
        return this.config["home"];
    }
    resolveVisualTypeForPresentation(type) {
        if (!this.xrNativeVisualOverrideEnabled)
            return type;
        return type;
    }
    syncGifRuntimeForPresentation() {
        const wantsGifRuntime = this.targetState.visualType === 'gifStarfield'
            && this.presentationMode !== 'ar'
            && (this.presentationMode !== 'desktop' || !this.browserShellSuppressed);
        if (!wantsGifRuntime && this.activeGifHandler) {
            const gifEntry = this.entriesByType.get('gifStarfield');
            if (gifEntry) {
                for (const mat of gifEntry.materials) {
                    const uniforms = mat.uniforms;
                    if (uniforms?.uTexture)
                        uniforms.uTexture.value = null;
                }
            }
            this.activeGifHandler.dispose();
            this.activeGifHandler = null;
            return;
        }
        if (wantsGifRuntime && !this.activeGifHandler) {
            this.updateGifSource(starfieldGifUrl);
        }
    }
    update(dt) {
        if (!this.isEnabled)
            return;
        const t = Math.max(0, dt);
        // Smooth state transitions
        const lerpFactor = Math.min(1, 2.0 * t);
        this.currentState.enabled = this.targetState.enabled;
        this.currentState.primaryColor.lerp(this.targetState.primaryColor, lerpFactor);
        this.currentState.secondaryColor.lerp(this.targetState.secondaryColor, lerpFactor);
        this.currentState.distortion += (this.targetState.distortion - this.currentState.distortion) * lerpFactor;
        this.currentState.speed += (this.targetState.speed - this.currentState.speed) * lerpFactor;
        this.currentState.opacity += (this.targetState.opacity - this.currentState.opacity) * lerpFactor;
        this.currentState.noiseScale += (this.targetState.noiseScale - this.currentState.noiseScale) * lerpFactor;
        this.currentState.scanlines += (this.targetState.scanlines - this.currentState.scanlines) * lerpFactor;
        this.currentState.fillStrength += (this.targetState.fillStrength - this.currentState.fillStrength) * lerpFactor;
        // Drive uniforms
        this.globalUniforms.uTime.value += t * this.currentState.speed;
        this.globalUniforms.uDistortion.value = this.currentState.distortion;
        this.globalUniforms.uColorA.value.copy(this.applyXRReadableColorFloor(this.currentState.primaryColor, this.xrReadableColorA));
        this.globalUniforms.uColorB.value.copy(this.applyXRReadableColorFloor(this.currentState.secondaryColor, this.xrReadableColorB));
        const xrIntensityFloor = this.presentationMode === 'ar' ? 0.72 : this.presentationMode === 'vr' ? 1.18 : 0;
        this.globalUniforms.uGlobalIntensity.value = Math.max(this.currentState.opacity, xrIntensityFloor);
        this.globalUniforms.uNoiseScale.value = this.currentState.noiseScale;
        this.globalUniforms.uScanlines.value = this.currentState.scanlines;
        this.globalUniforms.uFillStrength.value = this.currentState.fillStrength;
        const effectiveTarget = this.currentState.enabled ? this.resolveVisualTypeForPresentation(this.targetState.visualType) : null;
        if (effectiveTarget)
            this.ensureActive(effectiveTarget);
        this.syncGifRuntimeForPresentation();
        const fadeSpeed = 3.0 * t;
        const opacityScale = this.presentationMode === 'desktop' ? this.currentState.opacity : Math.max(this.currentState.opacity, this.presentationMode === 'ar' ? 0.64 : 0.80);
        let gifWeight = 0; // Track if we need to update the GIF
        // PERF: Reverse loop for safe splicing without allocation overhead
        for (let i = this.activeTypes.length - 1; i >= 0; i--) {
            const type = this.activeTypes[i];
            const entry = this.entriesByType.get(type);
            if (!entry) {
                this.activeTypes.splice(i, 1);
                continue;
            }
            const isTarget = effectiveTarget === type;
            let w = entry.weight;
            if (isTarget)
                w = Math.min(1.0, w + fadeSpeed);
            else
                w = Math.max(0.0, w - fadeSpeed);
            entry.weight = w;
            if (w > 0.001) { // PERF: Epsilon cutoff prevents extremely low alpha draw calls
                if (!entry.object.visible)
                    entry.object.visible = true;
                const outOpacity = w * opacityScale;
                const mats = entry.materials;
                const matLen = mats.length;
                // PERF: cached length loop for simple array
                for (let m = 0; m < matLen; m++) {
                    mats[m].uniforms.uOpacity.value = outOpacity;
                }
                if (entry.extraUpdate)
                    entry.extraUpdate(t, this.currentState.speed);
                if (type === "gifStarfield")
                    gifWeight = w;
            }
            else {
                if (entry.object.visible)
                    entry.object.visible = false;
                if (!isTarget) {
                    this.activeTypes.splice(i, 1);
                }
            }
        }
        // PERF: Only burn CPU on GIF canvas updates if the visual is actually visible
        if (this.activeGifHandler && gifWeight > 0.001 && (this.presentationMode !== 'desktop' || !this.browserShellSuppressed)) {
            this.activeGifHandler.update(t);
        }
    }
    dispose() {
        const disposedMats = new Set();
        const disposedGeos = new Set();
        this.visuals.forEach((obj) => {
            this.root.remove(obj);
            obj.traverse((child) => {
                const anyChild = child;
                if (anyChild.material) {
                    const mats = Array.isArray(anyChild.material) ? anyChild.material : [anyChild.material];
                    for (const m of mats) {
                        if (!disposedMats.has(m)) {
                            disposedMats.add(m);
                            m.dispose();
                        }
                    }
                }
                if (anyChild.geometry && !disposedGeos.has(anyChild.geometry)) {
                    disposedGeos.add(anyChild.geometry);
                    anyChild.geometry.dispose();
                }
            });
        });
        this.visuals.clear();
        this.entriesByType.clear();
        this.activeTypes.length = 0;
        if (this.activeGifHandler) {
            this.activeGifHandler.dispose();
            this.activeGifHandler = null;
        }
        if (this.globalUniforms.uLogoTexture.value) {
            this.globalUniforms.uLogoTexture.value.dispose();
            this.globalUniforms.uLogoTexture.value = null;
        }
        try {
            window.removeEventListener('jamos:browser-shell-state', this.onBrowserShellState);
        }
        catch { }
        for (const d of this.disposables)
            d.dispose();
        this.disposables.length = 0;
        this.boxGeometry = null;
        this.planeGeometry = null;
        this.particleGeometry = null;
        this.lineGeometry = null;
        this.ringGeometry = null;
        this.glyphTexture = null;
        this.hexGeometry = null;
    }
    /*────────────────────────────────────────────────────────────────────────────
       INTERNALS
     ────────────────────────────────────────────────────────────────────────────*/
    applyLayerSettings() {
        let renderOrder = 0;
        let depthTest = true;
        let depthWrite = false;
        switch (this.layerMode) {
            case 'background':
                renderOrder = -999;
                depthTest = false;
                break;
            case 'overlay':
                renderOrder = 999;
                depthTest = false;
                break;
            case 'world':
            default:
                // Pass 25: scene visuals sit in front of the rear XR horizon/backdrop,
                // but behind rail/cards/folders/front-stage shell UI.
                renderOrder = -48;
                depthTest = true;
                break;
        }
        this.root.renderOrder = renderOrder;
        this.root.traverse((child) => {
            child.renderOrder = renderOrder;
            const anyChild = child;
            const mats = anyChild.material ? (Array.isArray(anyChild.material) ? anyChild.material : [anyChild.material]) : [];
            for (const mat of mats) {
                if (!mat)
                    continue;
                mat.depthTest = depthTest;
                mat.depthWrite = depthWrite;
                mat.transparent = true;
                mat.toneMapped = false;
                if (this.presentationMode !== 'desktop')
                    mat.blending = THREE.AdditiveBlending;
                mat.needsUpdate = true;
            }
        });
    }
    updateGlobalIntensity() {
        // Keep AR visuals passthrough-safe, but not invisible. Zero intensity made
        // section visuals disappear and made the rear box-art plane feel like a dimming overlay.
        this.globalUniforms.uGlobalIntensity.value = this.presentationMode === 'ar' ? 0.72 : this.presentationMode === 'vr' ? 1.18 : 1.0;
    }
    applyXRReadableColorFloor(source, target) {
        target.copy(source);
        if (this.presentationMode === 'desktop')
            return target;
        const hsl = { h: 0, s: 0, l: 0 };
        target.getHSL(hsl);
        const minLightness = this.presentationMode === 'ar' ? 0.46 : 0.38;
        const minSaturation = 0.55;
        hsl.l = Math.max(hsl.l, minLightness);
        hsl.s = Math.max(hsl.s, minSaturation);
        target.setHSL(hsl.h, hsl.s, hsl.l);
        return target;
    }
    isActive(type) {
        // PERF: simple loop is often faster than .includes() for small arrays in V8
        for (let i = 0; i < this.activeTypes.length; i++) {
            if (this.activeTypes[i] === type)
                return true;
        }
        return false;
    }
    ensureActive(type) {
        if (this.isActive(type))
            return;
        const entry = this.entriesByType.get(type);
        if (!entry)
            return;
        this.activeTypes.push(type);
    }
    makeUniforms(extra) {
        return { ...this.sharedUniformRefs, ...(extra ?? {}) };
    }
    registerVisual(type, object, materials, extraUpdate) {
        object.visible = false;
        // PERF: Disable frustum culling for background visuals that are always in view.
        // This saves bounding box/sphere calculations every frame.
        object.frustumCulled = false;
        // PERF: Disable matrix auto updates. 
        // Most visuals are static containers with shader-based movement.
        // If extraUpdate rotates the object, we manually call updateMatrix() there.
        object.matrixAutoUpdate = false;
        object.updateMatrix();
        // Traverse children to apply optimizations
        object.traverse((child) => {
            child.frustumCulled = false;
            child.matrixAutoUpdate = false;
            child.updateMatrix();
        });
        this.root.add(object);
        this.visuals.set(type, object);
        const entry = {
            type,
            object,
            materials,
            weight: 0,
            extraUpdate,
        };
        this.entriesByType.set(type, entry);
    }
    applyConfig(cfg) {
        this.targetState.enabled = cfg.enabled ?? true;
        this.targetState.visualType = cfg.visualType;
        this.syncGifRuntimeForPresentation();
        this.targetState.primaryColor.set(cfg.primaryColor);
        this.targetState.secondaryColor.set(cfg.secondaryColor);
        this.targetState.distortion = cfg.distortion;
        this.targetState.speed = cfg.speed;
        this.targetState.opacity = cfg.opacity;
        this.targetState.noiseScale = cfg.noiseScale ?? 1.0;
        this.targetState.scanlines = cfg.scanlines ?? 0.0;
        this.targetState.fillStrength = cfg.fillStrength ?? 0.0;
        if (this.targetState.enabled)
            this.ensureActive(this.targetState.visualType);
    }
    initResources() {
        // Helper to optimize geometry usage
        const setStatic = (geo) => {
            // PERF: Hint to GPU that this data will not change (StaticDrawUsage).
            // This allows the driver to place geometry in faster memory tiers.
            for (const key in geo.attributes) {
                const attr = geo.attributes[key];
                // FIX: Strict check for BufferAttribute to satisfy TypeScript 'setUsage' error
                if (attr instanceof THREE.BufferAttribute) {
                    attr.setUsage(THREE.StaticDrawUsage);
                }
            }
        };
        this.boxGeometry = new THREE.BoxGeometry(1, 1, 1);
        setStatic(this.boxGeometry);
        this.disposables.push(this.boxGeometry);
        this.planeGeometry = new THREE.PlaneGeometry(80, 50, 60, 40);
        setStatic(this.planeGeometry);
        this.disposables.push(this.planeGeometry);
        this.ringGeometry = new THREE.RingGeometry(10, 15, 64);
        setStatic(this.ringGeometry);
        this.disposables.push(this.ringGeometry);
        // Particle geometry
        {
            const count = 4000;
            const pos = new Float32Array(count * 3);
            const rand = new Float32Array(count);
            for (let i = 0; i < count; i++) {
                pos[i * 3 + 0] = (Math.random() - 0.5) * 80;
                pos[i * 3 + 1] = (Math.random() - 0.5) * 50;
                pos[i * 3 + 2] = (Math.random() - 0.5) * 40;
                rand[i] = Math.random();
            }
            this.particleGeometry = new THREE.BufferGeometry();
            this.particleGeometry.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.StaticDrawUsage));
            this.particleGeometry.setAttribute("aRandom", new THREE.BufferAttribute(rand, 1).setUsage(THREE.StaticDrawUsage));
            this.disposables.push(this.particleGeometry);
        }
        // Line geometry
        {
            const lineCount = 500;
            const linePos = new Float32Array(lineCount * 6);
            for (let i = 0; i < linePos.length; i++)
                linePos[i] = (Math.random() - 0.5) * 60;
            this.lineGeometry = new THREE.BufferGeometry();
            this.lineGeometry.setAttribute("position", new THREE.BufferAttribute(linePos, 3).setUsage(THREE.StaticDrawUsage));
            this.disposables.push(this.lineGeometry);
        }
        // Hex geometry (flat cylinder)
        {
            const cyl = new THREE.CylinderGeometry(1, 1, 0.2, 6);
            cyl.rotateX(Math.PI / 2);
            setStatic(cyl);
            this.hexGeometry = cyl;
            this.disposables.push(cyl);
        }
        // Glyph texture
        {
            const size = 512;
            const canvas = typeof OffscreenCanvas !== 'undefined'
                ? new OffscreenCanvas(size, size)
                : document.createElement("canvas");
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext("2d");
            if (ctx) {
                ctx.clearRect(0, 0, size, size);
                const rows = 8;
                const cols = 8;
                const cellW = size / cols;
                const cellH = size / rows;
                const chars = ["{", "}", "<", ">", "(", ")", "[", "]", ";", ":", "/", "*", "+", "=", "-", "!", "#", ".", "?", "&", "|", "%", "$", "@", "0", "1", "v", "o", "i", "d", "f", "x", "c"];
                ctx.fillStyle = "#ffffff";
                ctx.font = 'bold 36px "Courier New", monospace';
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                for (let i = 0; i < rows * cols; i++) {
                    const ch = chars[i % chars.length];
                    const col = i % cols;
                    const row = Math.floor(i / cols);
                    ctx.fillText(ch, col * cellW + cellW / 2, row * cellH + cellH / 2);
                }
                this.glyphTexture = new THREE.CanvasTexture(canvas);
                this.glyphTexture.magFilter = THREE.LinearFilter;
                this.glyphTexture.minFilter = THREE.LinearMipMapLinearFilter;
                this.glyphTexture.generateMipmaps = true;
                this.disposables.push(this.glyphTexture);
            }
        }
    }
    initAllVisuals() {
        for (const t of SECTION_VISUALS_LIST) {
            this.createVisual(t);
        }
    }
    createVisual(type) {
        if (type === "gifStarfield")
            return void this.createGifStarfield(type);
        if (type === "voxelTerrain")
            return void this.createVoxelTerrainVisual();
        if (type === "dataBlocks")
            return void this.createDataBlocksVisual();
        if (type === "hyperCube")
            return void this.createHyperCubeVisual();
        if (type === "equalizerColumns")
            return void this.createEqualizerVisual();
        if (type === "cryptoChain")
            return void this.createCryptoChainVisual();
        if (type === "networkGrid")
            return void this.createNetworkGridVisual();
        if (type === "voxelLava")
            return void this.createVoxelLavaVisual();
        if (type === "cubeBlobs")
            return void this.createCubeBlobsVisual();
        if (type === "hexWave")
            return void this.createHexWaveVisual();
        if (type === "matrixRain" || type === "csharpStream")
            return void this.createMatrixRainVisual(type);
        if (type === "webOrbit")
            return void this.createWebOrbitVisual();
        if (type === "dataSphere")
            return void this.createDataSphereVisual();
        if (type === "dnaStrand")
            return void this.createDnaVisual();
        if (type === "circuitNetwork")
            return void this.createCircuitVisual();
        if (type === "schematicFlow")
            return void this.createSchematicFlowVisual();
        if (type === "connectionStream")
            return void this.createConnectionStreamVisual();
        // clustered/instanced
        if (type === "cyberCity" || type === "digitalRain3D" || type === "abstractShapes") {
            return void this.createInstancedVisual(type);
        }
        // planes
        if (type === "retroSun" || type === "gridRunner" || type === "liquidMetal" || type === "cyberGrid" || type === "crystalCavern") {
            return void this.createPlaneVisual(type);
        }
        // particles
        if (type === "nebulaVortex" || type === "warpStarfield") {
            return void this.createParticleVisual(type);
        }
        // remaining “complex”
        this.createComplexVisual(type);
    }
    /*────────────────────────────────────────────────────────────────────────────
       VISUALS
     ────────────────────────────────────────────────────────────────────────────*/
    createGifStarfield(type) {
        const prefersDomFree = this.presentationMode !== 'desktop';
        this.activeGifHandler = new AnimatedGifTexture(starfieldGifUrl, 30, { domFreePreferred: prefersDomFree, domFallbackEnabled: !prefersDomFree });
        const base = new THREE.PlaneGeometry(3.0, 1.5);
        this.disposables.push(base);
        const count = 60;
        const instancedGeo = new THREE.InstancedBufferGeometry();
        instancedGeo.setAttribute("position", base.getAttribute("position"));
        instancedGeo.setAttribute("uv", base.getAttribute("uv"));
        const idx = base.getIndex();
        if (idx)
            instancedGeo.setIndex(idx);
        this.disposables.push(instancedGeo);
        const offsets = new Float32Array(count * 3);
        const speeds = new Float32Array(count);
        const rotationAxes = new Float32Array(count * 3);
        const rotationSpeeds = new Float32Array(count);
        const phases = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            offsets[i * 3 + 0] = (Math.random() - 0.5) * 60;
            offsets[i * 3 + 1] = (Math.random() - 0.5) * 40;
            offsets[i * 3 + 2] = Math.random() * 200 - 200;
            speeds[i] = 2.0 + Math.random() * 6.0;
            const axis = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
            rotationAxes[i * 3 + 0] = axis.x;
            rotationAxes[i * 3 + 1] = axis.y;
            rotationAxes[i * 3 + 2] = axis.z;
            rotationSpeeds[i] = Math.random() * 2.0 - 1.0;
            phases[i] = Math.random() * Math.PI * 2;
        }
        instancedGeo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 3).setUsage(THREE.StaticDrawUsage));
        instancedGeo.setAttribute("aSpeed", new THREE.InstancedBufferAttribute(speeds, 1).setUsage(THREE.StaticDrawUsage));
        instancedGeo.setAttribute("aRotationAxis", new THREE.InstancedBufferAttribute(rotationAxes, 3).setUsage(THREE.StaticDrawUsage));
        instancedGeo.setAttribute("aRotationSpeed", new THREE.InstancedBufferAttribute(rotationSpeeds, 1).setUsage(THREE.StaticDrawUsage));
        instancedGeo.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phases, 1).setUsage(THREE.StaticDrawUsage));
        const material = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({
                uTexture: { value: this.activeGifHandler.texture },
                uOpacity: { value: 0 },
            }),
            vertexShader: `
        uniform float uTime;
        attribute vec3 aOffset;
        attribute float aSpeed;
        attribute vec3 aRotationAxis;
        attribute float aRotationSpeed;
        attribute float aPhase;
        varying vec2 vUv;
        varying float vAlpha;

        mat4 rotation3d(vec3 axis, float angle) {
          axis = normalize(axis);
          float s = sin(angle);
          float c = cos(angle);
          float oc = 1.0 - c;

          return mat4(
            oc*axis.x*axis.x + c,         oc*axis.x*axis.y - axis.z*s,  oc*axis.z*axis.x + axis.y*s,  0.0,
            oc*axis.x*axis.y + axis.z*s,  oc*axis.y*axis.y + c,         oc*axis.y*axis.z - axis.x*s,  0.0,
            oc*axis.z*axis.x - axis.y*s,  oc*axis.y*axis.z + axis.x*s,  oc*axis.z*axis.z + c,         0.0,
            0.0,                          0.0,                          0.0,                          1.0
          );
        }

        void main() {
          vUv = uv;

          float depthRange = 200.0;
          float z = mod(aOffset.z + uTime * aSpeed * 5.0, depthRange) - 180.0;

          float rotAngle = uTime * aRotationSpeed + aPhase;
          mat4 tumble = rotation3d(aRotationAxis, rotAngle);

          vec4 rotatedPos = tumble * vec4(position, 1.0);
          vec3 finalPos = vec3(aOffset.x, aOffset.y, z) + rotatedPos.xyz;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(finalPos, 1.0);

          float fadeIn = smoothstep(-180.0, -120.0, z);
          float fadeOut = 1.0 - smoothstep(-20.0, 5.0, z);
          vAlpha = fadeIn * fadeOut;
        }
      `,
            fragmentShader: `
        uniform sampler2D uTexture;
        uniform vec3 uColorA;
        uniform float uOpacity;
        varying vec2 vUv;
        varying float vAlpha;

        void main() {
          vec4 texColor = texture2D(uTexture, vUv);
          if (texColor.a < 0.1) discard;

          vec3 tinted = mix(texColor.rgb, uColorA, 0.2);
          gl_FragColor = vec4(tinted, texColor.a * vAlpha * uOpacity);
        }
      `,
            transparent: true,
            blending: THREE.NormalBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        const mesh = new THREE.InstancedMesh(instancedGeo, material, count);
        mesh.renderOrder = 10;
        this.registerVisual(type, mesh, [material]);
    }
    createInstancedVisual(type) {
        if (!this.boxGeometry)
            return;
        const count = type === "cyberCity" ? 150 : 1200;
        const geo = new THREE.InstancedBufferGeometry();
        geo.setAttribute("position", this.boxGeometry.getAttribute("position"));
        geo.setAttribute("normal", this.boxGeometry.getAttribute("normal"));
        geo.setAttribute("uv", this.boxGeometry.getAttribute("uv"));
        const idx = this.boxGeometry.getIndex();
        if (idx)
            geo.setIndex(idx);
        this.disposables.push(geo);
        const offsets = new Float32Array(count * 3);
        const extras = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            offsets[i * 3 + 0] = (Math.random() - 0.5) * 70;
            offsets[i * 3 + 1] = (Math.random() - 0.5) * 40;
            offsets[i * 3 + 2] = (Math.random() - 0.5) * 30;
            extras[i] = Math.random();
        }
        geo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 3).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aExtra", new THREE.InstancedBufferAttribute(extras, 1).setUsage(THREE.StaticDrawUsage));
        let vertPos = `vec3 pos = aOffset + position;`;
        if (type === "cyberCity") {
            vertPos = `
        vec3 p = position;
        p.y *= 1.0 + aExtra * (15.0 * uNoiseScale);
        vec3 pos = aOffset + p;
        pos.y += sin(uTime + aOffset.x) * 2.0;
      `;
        }
        else if (type === "digitalRain3D") {
            vertPos = `
        vec3 pos = aOffset;
        float fall = mod(uTime * (5.0 + aExtra * 5.0), 50.0);
        pos.y = 25.0 - fall;
        pos += position * 0.2;
      `;
        }
        else if (type === "abstractShapes") {
            vertPos = `
        vec3 pos = aOffset + position;
        float wob = sin(uTime + aExtra * 12.0) * uDistortion * 2.0;
        pos.xyz += normalize(pos.xyz) * wob * uNoiseScale;
      `;
        }
        const mat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
            vertexShader: `
        uniform float uTime;
        uniform float uDistortion;
        uniform float uNoiseScale;
        attribute vec3 aOffset;
        attribute float aExtra;
        varying float vAlpha;
        varying vec2 vUv;

        void main() {
          vUv = uv;
          ${vertPos}
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          vAlpha = 0.3 + 0.7 * sin(uTime + aExtra * 10.0);
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        uniform float uFillStrength;
        varying float vAlpha;
        varying vec2 vUv;

        void main() {
          if (uOpacity < 0.01) discard;

          float edge = 1.0 - step(0.1, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));

          vec3 c = mix(uColorA, uColorB, vAlpha);
          float fill = mix(0.0, 0.5, uFillStrength);
          gl_FragColor = vec4(c + vec3(edge), vAlpha * uOpacity * (edge + fill));
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const mesh = new THREE.InstancedMesh(geo, mat, count);
        this.registerVisual(type, mesh, [mat]);
    }
    createPlaneVisual(type) {
        if (!this.planeGeometry)
            return;
        let vertLogic = `vec3 p = position;`;
        let fragLogic = `gl_FragColor = vec4(uColorA, uOpacity); return;`;
        let wireframe = false;
        if (type === "liquidMetal") {
            vertLogic = `
        vec3 p = position;
        p.z += sin(p.x * 0.2 * uNoiseScale + uTime) * cos(p.y * 0.2 + uTime) * (2.0 + uDistortion * 5.0);
      `;
            fragLogic = `
        float band = sin(vPos.z * 2.0 + uTime);
        vec3 c = mix(uColorA, uColorB, band * 0.5 + 0.5);
        gl_FragColor = vec4(c, uOpacity);
        return;
      `;
        }
        else if (type === "retroSun") {
            fragLogic = `
        vec2 uv = vUv - 0.5;
        if (length(uv) > 0.4) discard;

        float scan = step(0.1, sin(vUv.y * (50.0 * uNoiseScale) - uTime));
        vec3 c = mix(uColorB, uColorA, vUv.y);
        float finalAlpha = mix(scan, 1.0, uScanlines);
        gl_FragColor = vec4(c, uOpacity * finalAlpha);
        return;
      `;
        }
        else if (type === "gridRunner") {
            wireframe = true;
            vertLogic = `
        vec3 p = position;
        p.z += sin(p.x * 0.5 + uTime) * uDistortion * uNoiseScale;
      `;
            fragLogic = `
        float grid =
          step(0.95, fract(vUv.x * 20.0)) +
          step(0.95, fract(vUv.y * 20.0 + uTime));

        vec3 c = mix(uColorA, uColorB, vUv.y);
        gl_FragColor = vec4(c, uOpacity * grid * vUv.y);
        return;
      `;
        }
        else if (type === "crystalCavern") {
            wireframe = true;
            vertLogic = `
        vec3 p = position;
        p.z += sin(p.x * 0.5) * cos(p.y * 0.5) * 5.0 * uDistortion * uNoiseScale;
      `;
            fragLogic = `
        gl_FragColor = vec4(mix(uColorA, uColorB, vUv.x), uOpacity * 0.5);
        return;
      `;
        }
        else if (type === "cyberGrid") {
            wireframe = true;
            vertLogic = `
        vec3 p = position;
        p.z += sin(p.x + uTime) * uDistortion;
      `;
            fragLogic = `
        gl_FragColor = vec4(mix(uColorA, uColorB, vUv.y), uOpacity * 0.8);
        return;
      `;
        }
        const mat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
            vertexShader: `
        uniform float uTime;
        uniform float uDistortion;
        uniform float uNoiseScale;
        varying vec2 vUv;
        varying vec3 vPos;

        void main() {
          vUv = uv;
          ${vertLogic}
          vPos = p;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        uniform float uTime;
        uniform float uScanlines;
        uniform float uNoiseScale;
        varying vec2 vUv;
        varying vec3 vPos;

        void main() {
          ${fragLogic}
        }
      `,
            transparent: true,
            wireframe,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        const mesh = new THREE.Mesh(this.planeGeometry, mat);
        if (type === "gridRunner") {
            mesh.rotation.x = -Math.PI / 2;
            mesh.position.y = -5;
        }
        if (type === "retroSun")
            mesh.position.z = -15;
        if (type === "cyberGrid") {
            mesh.rotation.x = -Math.PI / 2;
            mesh.position.y = -10;
        }
        // PERF: Update Matrix once since we disabled auto-update
        mesh.updateMatrix();
        this.registerVisual(type, mesh, [mat]);
    }
    createParticleVisual(type) {
        if (!this.particleGeometry)
            return;
        let posLogic = `
      vec3 pos = position;
      pos.z = mod(pos.z + uTime * 5.0, 50.0) - 25.0;
    `;
        if (type === "nebulaVortex") {
            posLogic = `
        vec3 pos = position;
        float angle = uTime * 0.2 + length(pos.xy) * 0.1;
        float c = cos(angle);
        float s = sin(angle);
        pos.xy = mat2(c, -s, s, c) * pos.xy;
        pos.z += sin(uTime + pos.x) * uDistortion * 5.0 * uNoiseScale;
      `;
        }
        else if (type === "warpStarfield") {
            posLogic = `
        vec3 pos = position;
        float z = mod(pos.z + uTime * (20.0 + aRandom * 80.0), 200.0) - 120.0;
        pos.z = z;
        pos.xy *= (1.0 + (z / 120.0) * 0.35);
      `;
        }
        const mat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
            vertexShader: `
        uniform float uTime;
        uniform float uDistortion;
        uniform float uNoiseScale;
        attribute float aRandom;
        varying float vAlpha;

        void main() {
          ${posLogic}
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          gl_PointSize = (2.0 + aRandom * 4.0);
          vAlpha = 0.5 + 0.5 * sin(uTime * (0.5 + aRandom));
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        varying float vAlpha;

        void main() {
          if (uOpacity < 0.01) discard;
          vec2 coord = gl_PointCoord - vec2(0.5);
          if (length(coord) > 0.5) discard;

          vec3 c = mix(uColorA, uColorB, vAlpha);
          gl_FragColor = vec4(c, uOpacity);
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const mesh = new THREE.Points(this.particleGeometry, mat);
        // mild continuous spin on some particle visuals
        const extraUpdate = type === "nebulaVortex"
            ? (dt, sp) => {
                mesh.rotation.y += dt * 0.05 * sp;
                // PERF: Manually update matrix because auto-update is off
                mesh.updateMatrix();
            }
            : undefined;
        this.registerVisual(type, mesh, [mat], extraUpdate);
    }
    createComplexVisual(type) {
        if (type === "holographicHUD" && this.ringGeometry) {
            const group = new THREE.Group();
            const sMat = new THREE.ShaderMaterial({
                uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
                vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
                fragmentShader: `
          uniform vec3 uColorA;
          uniform vec3 uColorB;
          uniform float uOpacity;
          uniform float uScanlines;
          varying vec2 vUv;

          void main() {
            float d = distance(vUv, vec2(0.5));
            float ring = step(0.4, d) * step(d, 0.5);
            float grid = step(0.9, fract(vUv.x * 20.0));
            float scan = 0.5 + 0.5 * sin(vUv.y * 100.0 * max(0.001, uScanlines));
            vec3 c = mix(uColorA, uColorB, vUv.x);
            gl_FragColor = vec4(c, uOpacity * (ring + grid * 0.5) * scan);
          }
        `,
                transparent: true,
                side: THREE.DoubleSide,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            });
            const r1 = new THREE.Mesh(this.ringGeometry, sMat);
            const r2 = new THREE.Mesh(this.ringGeometry, sMat);
            r2.scale.setScalar(0.7);
            r2.rotation.y = 0.5;
            // PERF: Update matrices of children once
            r1.updateMatrix();
            r2.updateMatrix();
            group.add(r1, r2);
            this.registerVisual(type, group, [sMat], (dt, sp) => {
                group.rotation.z += dt * 0.1 * sp;
                // PERF: Manual update
                group.updateMatrix();
            });
            return;
        }
        // fallback: abstract line cloud
        if (this.lineGeometry) {
            const mat = new THREE.ShaderMaterial({
                uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
                vertexShader: `
          uniform float uTime;
          uniform float uDistortion;
          uniform float uNoiseScale;
          attribute vec3 position;

          void main() {
            vec3 pos = position;
            pos.x += sin(pos.y * 0.5 + uTime) * uDistortion * 2.0 * uNoiseScale;
            pos.z += cos(pos.x * 0.5 + uTime) * uDistortion * 2.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          }
        `,
                fragmentShader: `
          uniform vec3 uColorA;
          uniform vec3 uColorB;
          uniform float uOpacity;

          void main() {
            vec3 c = mix(uColorA, uColorB, 0.5);
            gl_FragColor = vec4(c, uOpacity);
          }
        `,
                transparent: true,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            });
            const mesh = new THREE.LineSegments(this.lineGeometry, mat);
            this.registerVisual(type, mesh, [mat]);
        }
    }
    /*────────────────────────────────────────────────────────────────────────────
       ADDITIONAL VISUAL CREATORS (FULL IMPLEMENTATIONS)
     ────────────────────────────────────────────────────────────────────────────*/
    createVoxelTerrainVisual() {
        if (!this.hexGeometry)
            return;
        const gridX = 34;
        const gridY = 22;
        const count = gridX * gridY;
        const geo = new THREE.InstancedBufferGeometry();
        geo.setAttribute("position", this.hexGeometry.getAttribute("position"));
        const n = this.hexGeometry.getAttribute("normal");
        if (n)
            geo.setAttribute("normal", n);
        const u = this.hexGeometry.getAttribute("uv");
        if (u)
            geo.setAttribute("uv", u);
        const idx = this.hexGeometry.getIndex?.();
        if (idx)
            geo.setIndex(idx);
        this.disposables.push(geo);
        const offsets = new Float32Array(count * 3);
        const extras = new Float32Array(count);
        let k = 0;
        for (let y = 0; y < gridY; y++) {
            for (let x = 0; x < gridX; x++) {
                const px = (x - gridX / 2) * 2.0 + (y % 2) * 1.0;
                const py = (y - gridY / 2) * 1.75;
                offsets[k * 3 + 0] = px;
                offsets[k * 3 + 1] = py;
                offsets[k * 3 + 2] = 0;
                extras[k] = Math.random();
                k++;
            }
        }
        geo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 3).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aExtra", new THREE.InstancedBufferAttribute(extras, 1).setUsage(THREE.StaticDrawUsage));
        const mat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
            vertexShader: `
        uniform float uTime;
        uniform float uDistortion;
        uniform float uNoiseScale;

        attribute vec3 aOffset;
        attribute float aExtra;

        varying float vH;

        void main() {
          vec3 p = position;

          float h =
            sin((aOffset.x * 0.15) * uNoiseScale + uTime) *
            cos((aOffset.y * 0.15) * uNoiseScale + uTime * 0.7);

          h += (aExtra - 0.5) * 0.35;
          h *= (1.0 + uDistortion * 2.0);

          p.z += h * 3.0;
          vH = h;

          vec3 pos = aOffset + p;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        uniform float uFillStrength;

        varying float vH;

        void main() {
          if (uOpacity < 0.01) discard;
          float t = clamp(vH * 0.5 + 0.5, 0.0, 1.0);
          vec3 c = mix(uColorA, uColorB, t);
          float fill = mix(0.35, 1.0, clamp(uFillStrength, 0.0, 1.0));
          gl_FragColor = vec4(c * fill, uOpacity);
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        const mesh = new THREE.InstancedMesh(geo, mat, count);
        mesh.scale.set(1.4, 1.4, 1.0);
        mesh.updateMatrix();
        this.registerVisual("voxelTerrain", mesh, [mat]);
    }
    createDataBlocksVisual() {
        if (!this.boxGeometry)
            return;
        const count = 900;
        const geo = new THREE.InstancedBufferGeometry();
        geo.setAttribute("position", this.boxGeometry.getAttribute("position"));
        geo.setAttribute("normal", this.boxGeometry.getAttribute("normal"));
        geo.setAttribute("uv", this.boxGeometry.getAttribute("uv"));
        const idx = this.boxGeometry.getIndex();
        if (idx)
            geo.setIndex(idx);
        this.disposables.push(geo);
        const offsets = new Float32Array(count * 3);
        const extras = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            offsets[i * 3 + 0] = (Math.random() - 0.5) * 70;
            offsets[i * 3 + 1] = (Math.random() - 0.5) * 40;
            offsets[i * 3 + 2] = (Math.random() - 0.5) * 20;
            extras[i] = Math.random();
        }
        geo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 3).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aExtra", new THREE.InstancedBufferAttribute(extras, 1).setUsage(THREE.StaticDrawUsage));
        const mat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
            vertexShader: `
        uniform float uTime;
        uniform float uNoiseScale;

        attribute vec3 aOffset;
        attribute float aExtra;

        varying float vPulse;

        void main() {
          vec3 p = position;

          float pulse = 0.5 + 0.5 * sin(uTime * (1.0 + aExtra * 2.0) + aOffset.x * 0.2);
          vPulse = pulse;

          vec3 pos = aOffset + p * vec3(0.35, 0.35 + pulse * 1.2 * uNoiseScale, 0.35);
          pos.z += mod(uTime * (2.0 + aExtra * 6.0), 30.0) - 15.0;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        uniform float uFillStrength;
        varying float vPulse;

        void main() {
          if (uOpacity < 0.01) discard;
          vec3 c = mix(uColorA, uColorB, vPulse);
          float fill = mix(0.2, 1.0, clamp(uFillStrength, 0.0, 1.0));
          gl_FragColor = vec4(c, uOpacity * (0.35 + 0.65 * fill));
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const mesh = new THREE.InstancedMesh(geo, mat, count);
        this.registerVisual("dataBlocks", mesh, [mat]);
    }
    createHyperCubeVisual() {
        const baseBox = new THREE.BoxGeometry(20, 20, 20);
        this.disposables.push(baseBox);
        const edges = new THREE.EdgesGeometry(baseBox, 1);
        this.disposables.push(edges);
        const mat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
            vertexShader: `
        uniform float uTime;
        uniform float uDistortion;
        attribute vec3 position;

        void main() {
          vec3 p = position;
          p += normalize(p) * sin(uTime + p.x * 0.1) * uDistortion * 2.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;

        void main() {
          vec3 c = mix(uColorA, uColorB, 0.5);
          gl_FragColor = vec4(c, uOpacity);
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const outer = new THREE.LineSegments(edges, mat);
        // Inner cube (scaled) shares material
        const innerEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(12, 12, 12), 1);
        this.disposables.push(innerEdges);
        const inner = new THREE.LineSegments(innerEdges, mat);
        inner.scale.setScalar(1.0);
        inner.rotation.y = 0.35;
        inner.rotation.x = 0.25;
        inner.updateMatrix();
        const group = new THREE.Group();
        group.add(outer, inner);
        this.registerVisual("hyperCube", group, [mat]);
    }
    createEqualizerVisual() {
        if (!this.boxGeometry)
            return;
        const columns = 64;
        const rows = 6;
        const count = columns * rows;
        const geo = new THREE.InstancedBufferGeometry();
        geo.setAttribute("position", this.boxGeometry.getAttribute("position"));
        geo.setAttribute("normal", this.boxGeometry.getAttribute("normal"));
        geo.setAttribute("uv", this.boxGeometry.getAttribute("uv"));
        const idx = this.boxGeometry.getIndex();
        if (idx)
            geo.setIndex(idx);
        this.disposables.push(geo);
        const offsets = new Float32Array(count * 3);
        const bands = new Float32Array(count);
        let i = 0;
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < columns; x++) {
                offsets[i * 3 + 0] = (x - columns / 2) * 1.1;
                offsets[i * 3 + 1] = (y - rows / 2) * 1.1 - 12;
                offsets[i * 3 + 2] = -5;
                bands[i] = x / Math.max(1, columns - 1);
                i++;
            }
        }
        geo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 3).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aBand", new THREE.InstancedBufferAttribute(bands, 1).setUsage(THREE.StaticDrawUsage));
        const mat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
            vertexShader: `
        uniform float uTime;
        uniform float uNoiseScale;

        attribute vec3 aOffset;
        attribute float aBand;

        varying float vA;

        void main() {
          float amp = 0.5 + 0.5 * sin(uTime * (1.5 + aBand * 2.0) + aBand * 10.0);
          amp = pow(amp, 1.5) * uNoiseScale;

          vec3 p = position;
          p.y *= (0.2 + amp * 6.0);

          vec3 pos = aOffset + p * vec3(0.4, 1.0, 0.4);
          vA = amp;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        varying float vA;

        void main() {
          if (uOpacity < 0.01) discard;
          vec3 c = mix(uColorA, uColorB, vA);
          gl_FragColor = vec4(c, uOpacity);
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const mesh = new THREE.InstancedMesh(geo, mat, count);
        this.registerVisual("equalizerColumns", mesh, [mat]);
    }
    createCryptoChainVisual() {
        const torus = new THREE.TorusGeometry(1.2, 0.25, 10, 24);
        this.disposables.push(torus);
        const count = 160;
        const geo = new THREE.InstancedBufferGeometry();
        geo.setAttribute("position", torus.getAttribute("position"));
        geo.setAttribute("normal", torus.getAttribute("normal"));
        geo.setAttribute("uv", torus.getAttribute("uv"));
        const idx = torus.getIndex();
        if (idx)
            geo.setIndex(idx);
        this.disposables.push(geo);
        const offsets = new Float32Array(count * 3);
        const angles = new Float32Array(count);
        const extras = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            const tt = i / count;
            const a = tt * Math.PI * 2;
            offsets[i * 3 + 0] = Math.cos(a) * 18;
            offsets[i * 3 + 1] = Math.sin(a) * 10;
            offsets[i * 3 + 2] = -10 + (tt - 0.5) * 10;
            angles[i] = a;
            extras[i] = Math.random();
        }
        geo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 3).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aAngle", new THREE.InstancedBufferAttribute(angles, 1).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aExtra", new THREE.InstancedBufferAttribute(extras, 1).setUsage(THREE.StaticDrawUsage));
        const mat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
            vertexShader: `
        uniform float uTime;
        uniform float uDistortion;

        attribute vec3 aOffset;
        attribute float aAngle;
        attribute float aExtra;

        varying float vT;

        mat2 rot2(float a) {
          float c = cos(a);
          float s = sin(a);
          return mat2(c, -s, s, c);
        }

        void main() {
          vec3 p = position;

          float wob = sin(uTime * (0.8 + aExtra) + aAngle * 2.0) * uDistortion;
          p.xy = rot2(aAngle + wob) * p.xy;

          vec3 pos = aOffset + p;

          // subtle orbit drift
          pos.xy = rot2(uTime * 0.08) * pos.xy;

          vT = 0.5 + 0.5 * sin(uTime + aAngle * 3.0);

          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        varying float vT;

        void main() {
          if (uOpacity < 0.01) discard;
          vec3 c = mix(uColorA, uColorB, vT);
          gl_FragColor = vec4(c, uOpacity);
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const mesh = new THREE.InstancedMesh(geo, mat, count);
        this.registerVisual("cryptoChain", mesh, [mat]);
    }
    createNetworkGridVisual() {
        // Node points
        const nodeCount = 900;
        const pos = new Float32Array(nodeCount * 3);
        const rnd = new Float32Array(nodeCount);
        for (let i = 0; i < nodeCount; i++) {
            pos[i * 3 + 0] = (Math.random() - 0.5) * 70;
            pos[i * 3 + 1] = (Math.random() - 0.5) * 40;
            pos[i * 3 + 2] = (Math.random() - 0.5) * 10;
            rnd[i] = Math.random();
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aRandom", new THREE.BufferAttribute(rnd, 1).setUsage(THREE.StaticDrawUsage));
        this.disposables.push(geo);
        const mat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
            vertexShader: `
        uniform float uTime;
        attribute float aRandom;
        varying float vA;

        void main() {
          vec3 p = position;
          float pulse = 0.5 + 0.5 * sin(uTime * (0.7 + aRandom * 1.5));
          vA = pulse;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = 2.0 + aRandom * 3.0;
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        varying float vA;

        void main() {
          if (uOpacity < 0.01) discard;
          vec2 d = gl_PointCoord - vec2(0.5);
          if (length(d) > 0.5) discard;
          vec3 c = mix(uColorA, uColorB, vA);
          gl_FragColor = vec4(c, uOpacity);
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const points = new THREE.Points(geo, mat);
        // Wire lines (reuse random line cloud)
        const group = new THREE.Group();
        group.add(points);
        let lMat = null;
        if (this.lineGeometry) {
            lMat = new THREE.ShaderMaterial({
                uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
                vertexShader: `
          uniform float uTime;
          uniform float uDistortion;
          attribute vec3 position;
          void main() {
            vec3 p = position;
            p.xy += sin(uTime + p.xy * 0.1) * uDistortion;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }
        `,
                fragmentShader: `
          uniform vec3 uColorA;
          uniform vec3 uColorB;
          uniform float uOpacity;
          void main() {
            vec3 c = mix(uColorA, uColorB, 0.35);
            gl_FragColor = vec4(c, uOpacity * 0.6);
          }
        `,
                transparent: true,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            });
            const lines = new THREE.LineSegments(this.lineGeometry, lMat);
            group.add(lines);
        }
        const mats = lMat ? [mat, lMat] : [mat];
        this.registerVisual("networkGrid", group, mats);
    }
    createVoxelLavaVisual() {
        if (!this.boxGeometry)
            return;
        const count = 1200;
        const geo = new THREE.InstancedBufferGeometry();
        geo.setAttribute("position", this.boxGeometry.getAttribute("position"));
        geo.setAttribute("normal", this.boxGeometry.getAttribute("normal"));
        geo.setAttribute("uv", this.boxGeometry.getAttribute("uv"));
        const idx = this.boxGeometry.getIndex();
        if (idx)
            geo.setIndex(idx);
        this.disposables.push(geo);
        const offsets = new Float32Array(count * 3);
        const extras = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            offsets[i * 3 + 0] = (Math.random() - 0.5) * 70;
            offsets[i * 3 + 1] = (Math.random() - 0.5) * 40;
            offsets[i * 3 + 2] = (Math.random() - 0.5) * 25;
            extras[i] = Math.random();
        }
        geo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 3).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aExtra", new THREE.InstancedBufferAttribute(extras, 1).setUsage(THREE.StaticDrawUsage));
        const mat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
            vertexShader: `
        uniform float uTime;
        uniform float uDistortion;
        uniform float uNoiseScale;
        attribute vec3 aOffset;
        attribute float aExtra;
        varying float vHeat;

        void main() {
          float heat = 0.5 + 0.5 * sin(uTime * (1.0 + aExtra * 2.0) + aOffset.x * 0.2);
          vHeat = heat;

          vec3 p = position;
          p.y *= 0.25 + heat * 2.5 * uNoiseScale;
          p.xz *= 0.35;

          vec3 pos = aOffset + p;
          pos.y += sin(uTime + aOffset.z * 0.2) * uDistortion;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        varying float vHeat;

        void main() {
          if (uOpacity < 0.01) discard;
          vec3 hot = mix(uColorA, uColorB, vHeat);
          gl_FragColor = vec4(hot, uOpacity);
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const mesh = new THREE.InstancedMesh(geo, mat, count);
        this.registerVisual("voxelLava", mesh, [mat]);
    }
    createCubeBlobsVisual() {
        const sphere = new THREE.IcosahedronGeometry(0.9, 1);
        this.disposables.push(sphere);
        const count = 900;
        const geo = new THREE.InstancedBufferGeometry();
        geo.setAttribute("position", sphere.getAttribute("position"));
        geo.setAttribute("normal", sphere.getAttribute("normal"));
        const idx = sphere.getIndex();
        if (idx)
            geo.setIndex(idx);
        this.disposables.push(geo);
        const offsets = new Float32Array(count * 3);
        const extras = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            offsets[i * 3 + 0] = (Math.random() - 0.5) * 65;
            offsets[i * 3 + 1] = (Math.random() - 0.5) * 40;
            offsets[i * 3 + 2] = (Math.random() - 0.5) * 20;
            extras[i] = Math.random();
        }
        geo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 3).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aExtra", new THREE.InstancedBufferAttribute(extras, 1).setUsage(THREE.StaticDrawUsage));
        const mat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
            vertexShader: `
        uniform float uTime;
        uniform float uDistortion;
        attribute vec3 aOffset;
        attribute float aExtra;
        varying float vW;

        void main() {
          float w = sin(uTime + aExtra * 10.0) * uDistortion;
          vW = 0.5 + 0.5 * sin(uTime * 0.7 + aExtra * 8.0);

          vec3 p = position;
          p *= (0.6 + vW * 0.9);
          p += normal * w;

          vec3 pos = aOffset + p;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        varying float vW;

        void main() {
          if (uOpacity < 0.01) discard;
          vec3 c = mix(uColorA, uColorB, vW);
          gl_FragColor = vec4(c, uOpacity);
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const mesh = new THREE.InstancedMesh(geo, mat, count);
        // subtle drift for a “living blob field”
        this.registerVisual("cubeBlobs", mesh, [mat], (dt, sp) => {
            mesh.rotation.y += dt * 0.03 * sp;
            mesh.updateMatrix();
        });
    }
    createHexWaveVisual() {
        if (!this.hexGeometry)
            return;
        const gridX = 38;
        const gridY = 18;
        const count = gridX * gridY;
        const geo = new THREE.InstancedBufferGeometry();
        geo.setAttribute("position", this.hexGeometry.getAttribute("position"));
        const n = this.hexGeometry.getAttribute("normal");
        if (n)
            geo.setAttribute("normal", n);
        const idx = this.hexGeometry.getIndex?.();
        if (idx)
            geo.setIndex(idx);
        this.disposables.push(geo);
        const offsets = new Float32Array(count * 3);
        const extras = new Float32Array(count);
        let k = 0;
        for (let y = 0; y < gridY; y++) {
            for (let x = 0; x < gridX; x++) {
                offsets[k * 3 + 0] = (x - gridX / 2) * 2.0 + (y % 2) * 1.0;
                offsets[k * 3 + 1] = (y - gridY / 2) * 1.75;
                offsets[k * 3 + 2] = -5;
                extras[k] = Math.random();
                k++;
            }
        }
        geo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 3).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aExtra", new THREE.InstancedBufferAttribute(extras, 1).setUsage(THREE.StaticDrawUsage));
        const mat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
            vertexShader: `
        uniform float uTime;
        uniform float uNoiseScale;
        uniform float uDistortion;
        attribute vec3 aOffset;
        attribute float aExtra;
        varying float vT;

        void main() {
          vec3 p = position;
          float w = sin(uTime + aOffset.x * 0.12 * uNoiseScale) + cos(uTime * 0.8 + aOffset.y * 0.14 * uNoiseScale);
          w += (aExtra - 0.5) * 0.5;
          w *= (0.6 + uDistortion * 2.0);

          p.z += w * 2.2;
          vT = 0.5 + 0.5 * sin(w);

          vec3 pos = aOffset + p;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        varying float vT;

        void main() {
          if (uOpacity < 0.01) discard;
          vec3 c = mix(uColorA, uColorB, vT);
          gl_FragColor = vec4(c, uOpacity);
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        const mesh = new THREE.InstancedMesh(geo, mat, count);
        mesh.scale.set(1.1, 1.1, 1.0);
        mesh.updateMatrix();
        this.registerVisual("hexWave", mesh, [mat]);
    }
    createMatrixRainVisual(type) {
        if (!this.glyphTexture)
            return;
        const base = new THREE.PlaneGeometry(0.8, 1.2);
        this.disposables.push(base);
        const count = 900;
        const geo = new THREE.InstancedBufferGeometry();
        geo.setAttribute("position", base.getAttribute("position"));
        geo.setAttribute("uv", base.getAttribute("uv"));
        const idx = base.getIndex();
        if (idx)
            geo.setIndex(idx);
        this.disposables.push(geo);
        const offsets = new Float32Array(count * 3);
        const speeds = new Float32Array(count);
        const glyphIndex = new Float32Array(count);
        const extras = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            offsets[i * 3 + 0] = (Math.random() - 0.5) * 70;
            offsets[i * 3 + 1] = 25 + Math.random() * 40;
            offsets[i * 3 + 2] = (Math.random() - 0.5) * 20;
            speeds[i] = 6 + Math.random() * 18;
            glyphIndex[i] = Math.floor(Math.random() * 64); // 8x8 atlas
            extras[i] = Math.random();
        }
        geo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 3).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aSpeed", new THREE.InstancedBufferAttribute(speeds, 1).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aGlyph", new THREE.InstancedBufferAttribute(glyphIndex, 1).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aExtra", new THREE.InstancedBufferAttribute(extras, 1).setUsage(THREE.StaticDrawUsage));
        const isCSharp = type === "csharpStream";
        const mat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({
                uOpacity: { value: 0 },
                uGlyphTex: { value: this.glyphTexture },
                uMode: { value: isCSharp ? 1.0 : 0.0 },
            }),
            vertexShader: `
        uniform float uTime;
        uniform float uNoiseScale;
        attribute vec3 aOffset;
        attribute float aSpeed;
        attribute float aGlyph;
        attribute float aExtra;

        varying vec2 vUv;
        varying float vAlpha;
        varying float vGlyph;

        void main() {
          vUv = uv;
          vGlyph = aGlyph;

          float fall = mod(uTime * aSpeed, 90.0);
          vec3 pos = aOffset;
          pos.y = 25.0 - fall;

          // subtle horizontal drift for "csharpStream"
          pos.x += sin(uTime * 0.6 + aExtra * 10.0) * (0.2 + uNoiseScale * 0.15);

          vAlpha = 0.5 + 0.5 * sin(uTime * 3.0 + aExtra * 12.0);

          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos + position, 1.0);
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        uniform sampler2D uGlyphTex;
        uniform float uMode;

        varying vec2 vUv;
        varying float vAlpha;
        varying float vGlyph;

        void main() {
          if (uOpacity < 0.01) discard;

          float gi = vGlyph;
          float gx = mod(gi, 8.0);
          float gy = floor(gi / 8.0);

          vec2 cell = vec2(1.0 / 8.0);
          vec2 uv = vUv * cell + vec2(gx, gy) * cell;

          vec4 g = texture2D(uGlyphTex, uv);
          float a = g.r;

          if (a < 0.05) discard;

          vec3 base = mix(uColorA, uColorB, vAlpha);
          // mode boosts "code-like" contrast
          base = mix(base, base * 1.5 + vec3(0.05), uMode);

          gl_FragColor = vec4(base, a * uOpacity);
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        const mesh = new THREE.InstancedMesh(geo, mat, count);
        this.registerVisual(type, mesh, [mat]);
    }
    createWebOrbitVisual() {
        const count = 1200;
        const pos = new Float32Array(count * 3);
        const rnd = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2;
            const r = 8 + Math.random() * 22;
            const y = (Math.random() - 0.5) * 18;
            pos[i * 3 + 0] = Math.cos(a) * r;
            pos[i * 3 + 1] = y;
            pos[i * 3 + 2] = Math.sin(a) * r - 8;
            rnd[i] = Math.random();
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aRandom", new THREE.BufferAttribute(rnd, 1).setUsage(THREE.StaticDrawUsage));
        this.disposables.push(geo);
        const mat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
            vertexShader: `
        uniform float uTime;
        attribute float aRandom;
        varying float vA;

        void main() {
          vec3 p = position;
          float w = uTime * (0.1 + aRandom * 0.25);
          float c = cos(w);
          float s = sin(w);
          p.xz = mat2(c, -s, s, c) * p.xz;

          vA = 0.5 + 0.5 * sin(uTime + aRandom * 10.0);

          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = 2.0 + aRandom * 3.0;
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        varying float vA;

        void main() {
          if (uOpacity < 0.01) discard;
          vec2 d = gl_PointCoord - vec2(0.5);
          if (length(d) > 0.5) discard;
          vec3 c = mix(uColorA, uColorB, vA);
          gl_FragColor = vec4(c, uOpacity);
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const points = new THREE.Points(geo, mat);
        this.registerVisual("webOrbit", points, [mat], (dt, sp) => {
            points.rotation.y += dt * 0.05 * sp;
            points.updateMatrix();
        });
    }
    createDataSphereVisual() {
        const count = 1500;
        const pos = new Float32Array(count * 3);
        const rnd = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            const u = Math.random();
            const v = Math.random();
            const theta = 2 * Math.PI * u;
            const phi = Math.acos(2 * v - 1);
            const r = 14 + Math.random() * 3;
            pos[i * 3 + 0] = r * Math.sin(phi) * Math.cos(theta);
            pos[i * 3 + 1] = r * Math.cos(phi);
            pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 8;
            rnd[i] = Math.random();
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aRandom", new THREE.BufferAttribute(rnd, 1).setUsage(THREE.StaticDrawUsage));
        this.disposables.push(geo);
        const mat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
            vertexShader: `
        uniform float uTime;
        attribute float aRandom;
        varying float vA;

        void main() {
          vec3 p = position;
          float wob = sin(uTime + aRandom * 10.0) * 0.4;
          p *= (1.0 + wob * 0.02);

          vA = 0.4 + 0.6 * aRandom;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = 2.0 + aRandom * 3.0;
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        varying float vA;

        void main() {
          if (uOpacity < 0.01) discard;
          vec2 d = gl_PointCoord - vec2(0.5);
          if (length(d) > 0.5) discard;
          vec3 c = mix(uColorA, uColorB, vA);
          gl_FragColor = vec4(c, uOpacity);
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const points = new THREE.Points(geo, mat);
        this.registerVisual("dataSphere", points, [mat]);
    }
    createDnaVisual() {
        const count = 1400;
        const tAttr = new Float32Array(count);
        const strandAttr = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            tAttr[i] = i / Math.max(1, count - 1);
            strandAttr[i] = i % 2; // 0 or 1
        }
        const geo = new THREE.BufferGeometry();
        // dummy positions (we compute helix positions in shader)
        geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aT", new THREE.BufferAttribute(tAttr, 1).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aStrand", new THREE.BufferAttribute(strandAttr, 1).setUsage(THREE.StaticDrawUsage));
        this.disposables.push(geo);
        const mat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
            vertexShader: `
        uniform float uTime;
        uniform float uNoiseScale;
        attribute float aT;
        attribute float aStrand;
        varying float vS;

        void main() {
          float t = aT;
          float strand = aStrand;

          float height = (t - 0.5) * 40.0;
          float ang = t * 18.0 + uTime * 0.8;

          float radius = 6.0 + sin(uTime + t * 6.0) * 0.4 * uNoiseScale;
          float phase = (strand > 0.5) ? 3.14159 : 0.0;

          vec3 p;
          p.x = cos(ang + phase) * radius;
          p.y = height;
          p.z = sin(ang + phase) * radius - 10.0;

          vS = strand;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = 2.0;
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        varying float vS;

        void main() {
          if (uOpacity < 0.01) discard;
          vec2 d = gl_PointCoord - vec2(0.5);
          if (length(d) > 0.5) discard;
          vec3 c = mix(uColorA, uColorB, vS);
          gl_FragColor = vec4(c, uOpacity);
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const points = new THREE.Points(geo, mat);
        this.registerVisual("dnaStrand", points, [mat]);
    }
    createCircuitVisual() {
        // simple “circuit” line network
        const segs = 1200;
        const pos = new Float32Array(segs * 2 * 3);
        const rnd = new Float32Array(segs * 2);
        for (let i = 0; i < segs * 2; i++) {
            pos[i * 3 + 0] = (Math.random() - 0.5) * 70;
            pos[i * 3 + 1] = (Math.random() - 0.5) * 40;
            pos[i * 3 + 2] = (Math.random() - 0.5) * 10;
            rnd[i] = Math.random();
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aRandom", new THREE.BufferAttribute(rnd, 1).setUsage(THREE.StaticDrawUsage));
        this.disposables.push(geo);
        const mat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
            vertexShader: `
        uniform float uTime;
        uniform float uDistortion;
        attribute float aRandom;
        varying float vA;

        void main() {
          vec3 p = position;
          float pulse = sin(uTime * 2.0 + aRandom * 10.0) * 0.5 + 0.5;
          vA = pulse;
          p.xy += sin(uTime + p.xy * 0.05) * uDistortion * 0.5;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        varying float vA;

        void main() {
          if (uOpacity < 0.01) discard;
          vec3 c = mix(uColorA, uColorB, vA);
          gl_FragColor = vec4(c, uOpacity * 0.8);
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const lines = new THREE.LineSegments(geo, mat);
        this.registerVisual("circuitNetwork", lines, [mat]);
    }
    createSchematicFlowVisual() {
        if (!this.glyphTexture)
            return;
        // We use a plane for each glyph
        const base = new THREE.PlaneGeometry(1.5, 1.5);
        this.disposables.push(base);
        const count = 600; // Minimal but populated
        const geo = new THREE.InstancedBufferGeometry();
        geo.setAttribute("position", base.getAttribute("position"));
        geo.setAttribute("uv", base.getAttribute("uv"));
        const idx = base.getIndex();
        if (idx)
            geo.setIndex(idx);
        this.disposables.push(geo);
        // Buffers
        const offsets = new Float32Array(count * 3);
        const speeds = new Float32Array(count);
        const glyphIndex = new Float32Array(count);
        const extras = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            // Spread loosely across the screen space
            offsets[i * 3 + 0] = (Math.random() - 0.5) * 100; // Wide X spread
            offsets[i * 3 + 1] = (Math.random() - 0.5) * 30; // Moderate Y spread
            offsets[i * 3 + 2] = (Math.random() - 0.5) * 20; // Shallow Z depth
            speeds[i] = 1.0 + Math.random() * 2.0; // Slow float
            glyphIndex[i] = Math.floor(Math.random() * 32); // Use first 32 symbols ({, }, <, >, etc)
            extras[i] = Math.random();
        }
        geo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 3).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aSpeed", new THREE.InstancedBufferAttribute(speeds, 1).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aGlyph", new THREE.InstancedBufferAttribute(glyphIndex, 1).setUsage(THREE.StaticDrawUsage));
        geo.setAttribute("aExtra", new THREE.InstancedBufferAttribute(extras, 1).setUsage(THREE.StaticDrawUsage));
        const mat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({
                uOpacity: { value: 0 },
                uGlyphTex: { value: this.glyphTexture },
            }),
            vertexShader: `
        uniform float uTime;
        uniform float uDistortion;
        
        attribute vec3 aOffset;
        attribute float aSpeed;
        attribute float aGlyph;
        attribute float aExtra;

        varying vec2 vUv;
        varying float vAlpha;
        varying float vGlyph;

        void main() {
          vUv = uv;
          vGlyph = aGlyph;

          // 1. Horizontal Flow Logic
          // Move continuously to the left (or right)
          float flow = mod(aOffset.x + uTime * aSpeed * 2.0, 100.0) - 50.0;
          
          vec3 pos = vec3(flow, aOffset.y, aOffset.z);

          // 2. Sine Wave "River" Motion
          // Creates that flowing, organic look matching the background curves
          float wave = sin(pos.x * 0.1 + uTime * 0.5) * 5.0 * uDistortion;
          pos.y += wave;
          pos.z += cos(pos.x * 0.15 + uTime * 0.3) * 3.0;

          // 3. Gentle Rotation (billboarding effect)
          // We don't fully billboard, but we rotate slightly to feel 3D
          float rot = uTime * (aExtra - 0.5);
          float c = cos(rot); float s = sin(rot);
          // Apply rotation to local vertex
          vec3 p = position; 
          p.xy = mat2(c, -s, s, c) * p.xy;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos + p, 1.0);

          // Fade edges so they don't pop in/out
          float edgeFade = 1.0 - smoothstep(40.0, 50.0, abs(pos.x));
          vAlpha = (0.3 + 0.7 * sin(uTime + aExtra * 10.0)) * edgeFade;
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        uniform sampler2D uGlyphTex;

        varying vec2 vUv;
        varying float vAlpha;
        varying float vGlyph;

        void main() {
          if (uOpacity < 0.01) discard;

          // Glyph Atlas Lookup (8x8 grid assumed from your initResources)
          float gi = vGlyph;
          float gx = mod(gi, 8.0);
          float gy = floor(gi / 8.0);
          vec2 cell = vec2(1.0 / 8.0);
          vec2 uv = vUv * cell + vec2(gx, gy) * cell;

          vec4 g = texture2D(uGlyphTex, uv);
          
          // Use Red channel as alpha mask (typical for text atlases)
          float mask = g.r; 
          if (mask < 0.1) discard;

          // Mix colors based on position in the wave (visual interest)
          vec3 color = mix(uColorA, uColorB, vAlpha);
          
          // Add a "holographic" additive glow
          gl_FragColor = vec4(color, mask * uOpacity * vAlpha);
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        const mesh = new THREE.InstancedMesh(geo, mat, count);
        // Slight tilt to match the perspective grid of the background image
        mesh.rotation.y = -0.1;
        mesh.rotation.z = 0.05;
        mesh.updateMatrix();
        this.registerVisual("schematicFlow", mesh, [mat]);
    }
    createConnectionStreamVisual() {
        const group = new THREE.Group();
        // ─────────────────────────────────────────────────────────────────────────
        // PART A: The Signal Arcs (Wi-Fi style waves)
        // ─────────────────────────────────────────────────────────────────────────
        // Use a 'Wedge' shape (Ring segment) to match Wi-Fi signal
        const arcGeo = new THREE.RingGeometry(1.0, 1.15, 64, 1, -Math.PI / 6, Math.PI / 3);
        this.disposables.push(arcGeo);
        const arcCount = 40;
        const arcInst = new THREE.InstancedBufferGeometry();
        arcInst.setAttribute("position", arcGeo.getAttribute("position"));
        arcInst.setAttribute("uv", arcGeo.getAttribute("uv"));
        const arcIdx = arcGeo.getIndex();
        if (arcIdx)
            arcInst.setIndex(arcIdx);
        this.disposables.push(arcInst);
        const arcOffsets = new Float32Array(arcCount * 3);
        const arcSpeeds = new Float32Array(arcCount);
        const arcExtras = new Float32Array(arcCount);
        for (let i = 0; i < arcCount; i++) {
            // Stack them slightly in depth
            arcOffsets[i * 3 + 0] = 0;
            arcOffsets[i * 3 + 1] = 0;
            arcOffsets[i * 3 + 2] = (Math.random() - 0.5) * 5.0;
            arcSpeeds[i] = 0.5 + Math.random() * 0.8;
            arcExtras[i] = i / arcCount; // phase offset
        }
        arcInst.setAttribute("aOffset", new THREE.InstancedBufferAttribute(arcOffsets, 3).setUsage(THREE.StaticDrawUsage));
        arcInst.setAttribute("aSpeed", new THREE.InstancedBufferAttribute(arcSpeeds, 1).setUsage(THREE.StaticDrawUsage));
        arcInst.setAttribute("aExtra", new THREE.InstancedBufferAttribute(arcExtras, 1).setUsage(THREE.StaticDrawUsage));
        const arcMat = new THREE.ShaderMaterial({
            uniforms: this.makeUniforms({ uOpacity: { value: 0 } }),
            vertexShader: `
        uniform float uTime;
        attribute vec3 aOffset;
        attribute float aSpeed;
        attribute float aExtra;
        varying float vAlpha;
        varying vec2 vUv;

        void main() {
          vUv = uv;
          
          // Expand outward loops
          float loop = mod(uTime * aSpeed + aExtra * 10.0, 10.0);
          float scale = 1.0 + loop * 2.5; // Grow larger
          
          vec3 p = position * scale;
          
          vec3 pos = aOffset + p;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);

          // Fade out as it expands
          vAlpha = (1.0 - smoothstep(0.0, 10.0, loop)) * 0.5;
        }
      `,
            fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        varying float vAlpha;
        varying vec2 vUv;

        void main() {
          if (uOpacity < 0.01) discard;
          // Soft edges along the arc length
          float edge = 1.0 - smoothstep(0.0, 0.5, abs(vUv.x - 0.5));
          vec3 c = mix(uColorA, uColorB, vUv.x);
          gl_FragColor = vec4(c, uOpacity * vAlpha * edge);
        }
      `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        const arcMesh = new THREE.InstancedMesh(arcInst, arcMat, arcCount);
        // Rotate Arcs to point Diagonal Up-Right (approx 45 deg Z)
        arcMesh.rotation.z = Math.PI / 4;
        arcMesh.updateMatrix();
        group.add(arcMesh);
        // ─────────────────────────────────────────────────────────────────────────
        // PART B: The Voice/Data Stream (Glyphs)
        // ─────────────────────────────────────────────────────────────────────────
        if (this.glyphTexture) {
            const glyphBase = new THREE.PlaneGeometry(0.6, 0.6);
            this.disposables.push(glyphBase);
            const glyphCount = 300;
            const glyphInst = new THREE.InstancedBufferGeometry();
            glyphInst.setAttribute("position", glyphBase.getAttribute("position"));
            glyphInst.setAttribute("uv", glyphBase.getAttribute("uv"));
            const gIdx = glyphBase.getIndex();
            if (gIdx)
                glyphInst.setIndex(gIdx);
            this.disposables.push(glyphInst);
            const gOffsets = new Float32Array(glyphCount * 3);
            const gSpeeds = new Float32Array(glyphCount);
            const gIndex = new Float32Array(glyphCount);
            const gExtras = new Float32Array(glyphCount);
            for (let i = 0; i < glyphCount; i++) {
                // Start near center (0,0,0)
                gOffsets[i * 3 + 0] = 0;
                gOffsets[i * 3 + 1] = 0;
                gOffsets[i * 3 + 2] = (Math.random() - 0.5) * 5.0;
                gSpeeds[i] = 3.0 + Math.random() * 4.0;
                gIndex[i] = Math.floor(Math.random() * 64);
                gExtras[i] = Math.random();
            }
            glyphInst.setAttribute("aOffset", new THREE.InstancedBufferAttribute(gOffsets, 3).setUsage(THREE.StaticDrawUsage));
            glyphInst.setAttribute("aSpeed", new THREE.InstancedBufferAttribute(gSpeeds, 1).setUsage(THREE.StaticDrawUsage));
            glyphInst.setAttribute("aGlyph", new THREE.InstancedBufferAttribute(gIndex, 1).setUsage(THREE.StaticDrawUsage));
            glyphInst.setAttribute("aExtra", new THREE.InstancedBufferAttribute(gExtras, 1).setUsage(THREE.StaticDrawUsage));
            const glyphMat = new THREE.ShaderMaterial({
                uniforms: this.makeUniforms({
                    uOpacity: { value: 0 },
                    uGlyphTex: { value: this.glyphTexture },
                }),
                vertexShader: `
          uniform float uTime;
          attribute vec3 aOffset;
          attribute float aSpeed;
          attribute float aGlyph;
          attribute float aExtra;
          varying vec2 vUv;
          varying float vAlpha;
          varying float vGlyph;

          void main() {
            vUv = uv;
            vGlyph = aGlyph;

            float dist = mod(uTime * aSpeed + aExtra * 20.0, 30.0);
            
            // Move strictly along +X axis (Mesh rotation handles direction)
            vec3 path = vec3(dist, 0.0, 0.0);
            
            // Spread slightly in Y (Cone shape)
            path.y += (aExtra - 0.5) * (dist * 0.3); // Widen as distance increases

            vec3 pos = aOffset + path;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos + position, 1.0);

            float fadeIn = smoothstep(0.0, 3.0, dist);
            float fadeOut = 1.0 - smoothstep(15.0, 30.0, dist);
            vAlpha = fadeIn * fadeOut;
          }
        `,
                fragmentShader: `
          uniform vec3 uColorA;
          uniform vec3 uColorB;
          uniform float uOpacity;
          uniform sampler2D uGlyphTex;
          varying vec2 vUv;
          varying float vAlpha;
          varying float vGlyph;

          void main() {
            if (uOpacity < 0.01) discard;

            float gi = vGlyph;
            float gx = mod(gi, 8.0);
            float gy = floor(gi / 8.0);
            vec2 cell = vec2(1.0 / 8.0);
            vec2 uv = vUv * cell + vec2(gx, gy) * cell;

            vec4 g = texture2D(uGlyphTex, uv);
            float mask = g.r;
            if (mask < 0.1) discard;

            vec3 c = mix(uColorA, uColorB, vAlpha);
            gl_FragColor = vec4(c, mask * uOpacity * vAlpha);
          }
        `,
                transparent: true,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                side: THREE.DoubleSide,
            });
            const glyphMesh = new THREE.InstancedMesh(glyphInst, glyphMat, glyphCount);
            glyphMesh.rotation.z = Math.PI / 4;
            glyphMesh.updateMatrix();
            group.add(glyphMesh);
            this.registerVisual("connectionStream", group, [arcMat, glyphMat]);
        }
        else {
            // Fallback if texture fails
            this.registerVisual("connectionStream", group, [arcMat]);
        }
    }
}
