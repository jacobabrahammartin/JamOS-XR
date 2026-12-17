import * as THREE from "three";
import { VideoLumaKeyMaterial } from "./VideoLumaKeyMaterial.js";
export class LogoMedia {
    group = new THREE.Group();
    mesh;
    state = "idle";
    width;
    height;
    staticTexture = null;
    videoEl = null;
    videoTexture = null;
    gifMat;
    videoMat = null;
    opts;
    planeGeom;
    elapsed = 0;
    runtimeMode = "web";
    constructor(opts) {
        this.opts = {
            gifUrl: opts.gifUrl,
            mp4Url: opts.mp4Url ?? null,
            width: Math.max(0.05, opts.width ?? 0.75),
            height: Math.max(0.05, opts.height ?? 0.22),
            contain: opts.contain !== false,
            gifTargetFps: Math.max(1, opts.gifTargetFps ?? 30),
            fallbackTimeoutMs: Math.max(250, opts.fallbackTimeoutMs ?? 1800),
        };
        this.width = this.opts.width;
        this.height = this.opts.height;
        this.planeGeom = new THREE.PlaneGeometry(this.width, this.height);
        this.gifMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 1 });
        this.mesh = new THREE.Mesh(this.planeGeom, this.gifMat);
        this.mesh.frustumCulled = false;
        this.mesh.raycast = () => null;
        this.group.add(this.mesh);
        this.startGif();
    }
    getState() { return this.state; }
    setRuntimeMode(mode) {
        if (this.runtimeMode === mode)
            return;
        this.runtimeMode = mode;
        if (mode === "xr") {
            if (this.state === "loading-video" || this.state === "ready-video") {
                this.videoEl?.pause();
                this.videoEl?.remove();
                this.videoTexture?.dispose();
                this.videoTexture = null;
                this.videoMat?.dispose();
                this.videoMat = null;
                this.mesh.material = this.gifMat;
            }
            if (this.staticTexture) {
                this.gifMat.map = this.staticTexture;
                this.gifMat.needsUpdate = true;
                this.state = "ready-gif";
            }
            return;
        }
        if ((this.state === "failed" || this.state === "ready-gif") && this.opts.mp4Url) {
            this.elapsed = 0;
        }
    }
    update(dt) {
        this.elapsed += Math.max(0, dt);
        if (this.state === "loading-gif" || this.state === "ready-gif") {
            if (this.staticTexture) {
                this.state = "ready-gif";
                this.gifMat.map = this.staticTexture;
                this.gifMat.needsUpdate = true;
            }
            else if (this.runtimeMode === "web" && this.opts.mp4Url && this.elapsed >= this.opts.fallbackTimeoutMs) {
                this.startVideoFallback();
            }
        }
    }
    startGif() {
        // PASS 69.29: do not use legacy GIF/sprite-atlas canvas playback.
        // LogoMedia now loads a static image texture as a passive fallback; animated
        // badge behavior is owned by the SVG frame-folder player on web and GLB badge
        // presenters in immersive XR.
        this.state = "loading-gif";
        this.elapsed = 0;
        this.staticTexture?.dispose();
        this.staticTexture = null;
        const loader = new THREE.TextureLoader();
        loader.load(this.opts.gifUrl, (texture) => {
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.minFilter = THREE.LinearFilter;
            texture.magFilter = THREE.LinearFilter;
            texture.generateMipmaps = false;
            this.staticTexture = texture;
            this.gifMat.map = texture;
            this.gifMat.needsUpdate = true;
            this.state = "ready-gif";
        }, undefined, () => {
            this.state = "failed";
        });
    }
    startVideoFallback() {
        if (this.runtimeMode !== "web" || !this.opts.mp4Url || this.state === "loading-video" || this.state === "ready-video")
            return;
        this.state = "loading-video";
        this.videoEl?.remove();
        this.videoEl = document.createElement("video");
        this.videoEl.src = this.opts.mp4Url;
        this.videoEl.crossOrigin = "anonymous";
        this.videoEl.muted = true;
        this.videoEl.loop = true;
        this.videoEl.playsInline = true;
        this.videoEl.preload = "auto";
        this.videoEl.style.display = "none";
        this.videoEl.addEventListener("loadeddata", () => {
            if (!this.videoEl)
                return;
            this.videoTexture = new THREE.VideoTexture(this.videoEl);
            this.videoTexture.colorSpace = THREE.SRGBColorSpace;
            this.videoTexture.minFilter = THREE.LinearFilter;
            this.videoTexture.magFilter = THREE.LinearFilter;
            this.videoMat?.dispose();
            this.videoMat = new VideoLumaKeyMaterial(this.videoTexture);
            this.mesh.material = this.videoMat;
            void this.videoEl.play().catch(() => { });
            this.state = "ready-video";
        }, { once: true });
        this.videoEl.addEventListener("error", () => {
            this.state = "failed";
        }, { once: true });
        this.videoEl.load();
    }
    dispose() {
        this.staticTexture?.dispose();
        this.videoTexture?.dispose();
        this.videoMat?.dispose();
        this.gifMat.dispose();
        this.planeGeom.dispose();
        this.videoEl?.pause();
        this.videoEl?.remove();
        this.videoEl = null;
    }
}
