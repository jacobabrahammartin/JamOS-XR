import * as THREE from "three";
import { createGLTFLoader } from "./gltf/createGLTFLoader.js";
const XR_FLYING_BADGE_GLB_URL = "./assets/xr/badge/jamos_fill_plus_tight_hug_outline_parent_optimized_balanced_outline_smoothed.glb";
// XR FLYING BADGE MESH REPLACEMENT RULE:
// DOM/web may clone DOM image frames for a browser-only screen effect. Confirmed
// immersive XR must never use sprite sheets, atlas pages, GIF/canvas frames, or
// TextureLoader plane particles for flying badges. XR flying badges clone the
// optimized 3D JAMOS GLB badge and animate only transforms.
export class FlyingBadgeSystem {
    root = new THREE.Group();
    isActive = false;
    isStopping = false;
    startedByHover = false;
    suspendedForImmersive = false;
    originalBadge;
    runtimeMode = "dom";
    container = null;
    domParticles = [];
    xrParticles = [];
    rafId = 0;
    lastSpawnMs = 0;
    ringCounter = 0;
    stoppingOpacity = 1.0;
    xrSpawnAccMs = 0;
    xrStage = { depth: 2.9, height: 1.42, scale: 1.0 };
    xrBadgePrototype = null;
    xrBadgePrototypeLoading = null;
    xrBadgeLoadFailed = false;
    config = {
        flowMode: "kaleidoscope",
        spawnRate: 1400,
        maxBadges: 120,
        baseSpeed: 10,
        spread: 600,
        spawnOffsetY: 0,
        twistSpeed: 0.005,
        wobbleIntensity: 0,
        scaleMin: 2.0,
        scaleMax: 2.5,
    };
    constructor(badgeEl) {
        this.originalBadge = badgeEl;
        this.root.name = 'FlyingBadgeXRRoot';
        this.root.visible = false;
        this.root.renderOrder = 980;
        this.root.position.set(0, this.xrStage.height, -this.xrStage.depth);
        this.root.scale.setScalar(this.xrStage.scale);
        this.root.userData.jamosXRFlyingBadgeRuntime = 'glb-clone-mesh';
        this.root.userData.jamosXROldSpriteAtlasActive = false;
    }
    setRuntimeMode(mode) {
        if (this.suspendedForImmersive && mode === 'xr')
            return;
        if (this.runtimeMode === mode)
            return;
        this.runtimeMode = mode;
        this.shutdownInternal(false);
        if (mode === 'dom') {
            this.ensureContainer();
            if (this.container)
                this.container.style.display = 'none';
            this.root.visible = false;
        }
        else {
            this.root.visible = false;
            this.disposeDomParticles();
            if (this.container) {
                this.container.remove();
                this.container = null;
            }
            void this.ensureXRBadgePrototype();
        }
    }
    releaseOwnershipForImmersive() {
        this.suspendedForImmersive = true;
        this.stopBrowserTickIfApplicable();
        this.shutdownInternal(false);
        this.root.visible = false;
        if (this.container)
            this.container.style.display = 'none';
        try {
            this.originalBadge.style.opacity = '1';
        }
        catch { }
    }
    acceptOwnershipForBrowserXR() {
        this.suspendedForImmersive = false;
        this.setRuntimeMode('dom');
    }
    setSuspended(suspended) {
        if (suspended)
            this.releaseOwnershipForImmersive();
        else
            this.acceptOwnershipForBrowserXR();
    }
    stopBrowserTickIfApplicable() {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
    }
    resumeBrowserTickIfApplicable() {
        if (this.runtimeMode === 'dom' && this.isActive && !this.rafId)
            this.tickDom();
    }
    setXRStage(stage) {
        if (typeof stage.depth === 'number')
            this.xrStage.depth = Math.max(1.2, stage.depth);
        if (typeof stage.height === 'number')
            this.xrStage.height = THREE.MathUtils.clamp(stage.height, -0.5, 4.0);
        if (typeof stage.scale === 'number')
            this.xrStage.scale = THREE.MathUtils.clamp(stage.scale, 0.1, 4.0);
        this.root.position.set(0, this.xrStage.height, -this.xrStage.depth);
        this.root.scale.setScalar(this.xrStage.scale);
    }
    start(fromHover = false) {
        if (this.suspendedForImmersive)
            return;
        if (this.isActive && !this.isStopping) {
            if (this.startedByHover && !fromHover)
                this.startedByHover = false;
            return;
        }
        this.isStopping = false;
        this.isActive = true;
        this.startedByHover = fromHover;
        this.stoppingOpacity = 1.0;
        this.lastSpawnMs = 0;
        this.xrSpawnAccMs = 0;
        if (this.runtimeMode === 'dom') {
            const container = this.ensureContainer();
            container.style.display = 'block';
            const currentTrans = this.originalBadge.style.transition;
            this.originalBadge.style.transition = currentTrans ? `${currentTrans}, opacity 0.5s` : 'opacity 0.5s';
            this.originalBadge.style.opacity = '0';
            cancelAnimationFrame(this.rafId);
            this.tickDom();
        }
        else {
            void this.ensureXRBadgePrototype();
            this.root.visible = true;
        }
    }
    stop() {
        this.isStopping = true;
        this.startedByHover = false;
    }
    setMode(mode) {
        this.config.flowMode = mode;
    }
    update(dt) {
        if (this.suspendedForImmersive)
            return;
        if (!this.isActive || this.runtimeMode !== 'xr')
            return;
        this.tickXR(Math.max(0, dt));
    }
    getReport() {
        return {
            runtimeMode: this.runtimeMode,
            xrRuntime: 'glb-clone-mesh',
            xrBadgeUrl: XR_FLYING_BADGE_GLB_URL,
            xrBadgePrototypeReady: !!this.xrBadgePrototype,
            xrBadgeLoadFailed: this.xrBadgeLoadFailed,
            xrParticleCount: this.xrParticles.length,
            oldTexturePlaneActive: false,
            oldSpriteAtlasActive: false,
            oldGifCanvasActive: false,
            rootVisible: this.root.visible,
        };
    }
    ensureContainer() {
        if (this.container)
            return this.container;
        const container = document.createElement('div');
        container.id = 'screensaver-overlay';
        container.style.cssText = `position: fixed; inset: 0; z-index: 9999; pointer-events: none; display: none; overflow: hidden; perspective: 800px;`;
        document.body.appendChild(container);
        this.container = container;
        return container;
    }
    ensureXRBadgePrototype() {
        if (this.xrBadgePrototype)
            return Promise.resolve(this.xrBadgePrototype);
        if (this.xrBadgePrototypeLoading)
            return this.xrBadgePrototypeLoading;
        this.xrBadgePrototypeLoading = createGLTFLoader().loadAsync(XR_FLYING_BADGE_GLB_URL)
            .then((gltf) => {
            const model = gltf.scene || new THREE.Group();
            const normalized = new THREE.Group();
            normalized.name = 'XRFlyingBadgeGLBPrototype';
            normalized.userData.jamosXRFlyingBadgePrototype = true;
            normalized.add(model);
            model.updateWorldMatrix(true, true);
            const box = new THREE.Box3().setFromObject(model);
            const size = box.getSize(new THREE.Vector3());
            const center = box.getCenter(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
            model.position.sub(center);
            model.scale.setScalar(1 / maxDim);
            normalized.traverse((obj) => {
                obj.userData.jamosXRFlyingBadgeRuntime = 'glb-clone-mesh';
                obj.userData.jamosXROldSpriteAtlasActive = false;
                const mesh = obj;
                if (mesh.isMesh) {
                    mesh.frustumCulled = false;
                    mesh.renderOrder = Math.max(mesh.renderOrder ?? 0, 981);
                }
            });
            this.xrBadgePrototype = normalized;
            this.xrBadgeLoadFailed = false;
            return normalized;
        })
            .catch((error) => {
            this.xrBadgeLoadFailed = true;
            try {
                console.warn('[FlyingBadgeSystem] XR GLB badge load failed; no sprite fallback will be used.', error);
            }
            catch { }
            return null;
        });
        return this.xrBadgePrototypeLoading;
    }
    spawnCommon() {
        if (this.config.flowMode === 'kaleidoscope') {
            const symmetry = 12;
            this.ringCounter++;
            const startZ = -4.5;
            const ringRadius = 0.95 + Math.random() * 0.55;
            const segment = (Math.PI * 2) / symmetry;
            const out = [];
            for (let i = 0; i < symmetry; i++) {
                out.push(this.makeParticle({ mode: 'kaleidoscope', index: i, totalInBatch: symmetry, z: startZ, radius: ringRadius, segment }));
            }
            return out;
        }
        return [this.makeParticle({ mode: this.config.flowMode })];
    }
    makeParticle(params) {
        const scale = this.config.scaleMin + Math.random() * (this.config.scaleMax - this.config.scaleMin);
        let startX = 0, startY = 0, startZ = -2.5, vx = 0, vy = 0, angle = 0, radius = 0;
        let isMirrored = false;
        if (params.mode === 'kaleidoscope') {
            startZ = params.z ?? -4.0;
            radius = params.radius ?? 0.6;
            const segment = params.segment ?? ((Math.PI * 2) / Math.max(1, params.totalInBatch ?? 1));
            angle = (params.index ?? 0) * segment;
            if (((params.index ?? 0) % 2) !== 0)
                isMirrored = true;
        }
        else if (params.mode === 'flying-os') {
            startZ = -6.0;
            angle = Math.random() * Math.PI * 2;
            const burstSpeed = 0.25 + Math.random() * 0.28;
            vx = Math.cos(angle) * burstSpeed;
            vy = Math.sin(angle) * burstSpeed;
        }
        else {
            startX = (Math.random() - 0.5) * (this.config.spread / 300);
            startY = (Math.random() - 0.5) * (this.config.spread / 300);
        }
        const startRot = params.mode === 'flying-os' ? 0 : Math.random() * 360;
        const finalRot = params.mode === 'kaleidoscope' ? (angle * (180 / Math.PI)) : startRot;
        return {
            x: startX,
            y: startY,
            z: startZ,
            vx,
            vy,
            speed: (this.config.baseSpeed * (0.8 + Math.random() * 0.4)) / 100,
            rot: finalRot,
            rotSpeed: (Math.random() - 0.5) * 3,
            initialAngle: angle,
            radius,
            scale,
            lifeTime: 0,
            ringId: this.ringCounter,
            isMirrored,
        };
    }
    spawnDom() {
        const container = this.ensureContainer();
        for (const base of this.spawnCommon()) {
            const clone = document.createElement('img');
            clone.src = this.originalBadge.currentSrc || this.originalBadge.src;
            clone.style.cssText = `position:absolute;left:50%;top:50%;width:200px;height:auto;transform-style:preserve-3d;will-change:transform,opacity,filter;${this.config.flowMode === 'kaleidoscope' ? 'mix-blend-mode:difference;' : ''}`;
            container.appendChild(clone);
            this.domParticles.push({ ...base, el: clone });
        }
    }
    spawnXR() {
        const prototype = this.xrBadgePrototype;
        if (!prototype) {
            void this.ensureXRBadgePrototype();
            return;
        }
        for (const base of this.spawnCommon()) {
            const root = prototype.clone(true);
            root.name = 'XRFlyingBadgeGLBClone';
            root.renderOrder = 981;
            root.traverse((obj) => {
                obj.userData.jamosXRFlyingBadgeRuntime = 'glb-clone-mesh';
                obj.userData.jamosXROldSpriteAtlasActive = false;
                const mesh = obj;
                if (mesh.isMesh) {
                    mesh.frustumCulled = false;
                    mesh.renderOrder = Math.max(mesh.renderOrder ?? 0, 981);
                }
            });
            this.root.add(root);
            this.xrParticles.push({ ...base, root });
        }
    }
    tickDom = () => {
        if (!this.isActive || this.runtimeMode !== 'dom')
            return;
        const now = performance.now();
        if (!this.isStopping && now - this.lastSpawnMs > this.config.spawnRate && this.domParticles.length < this.config.maxBadges) {
            this.spawnDom();
            this.lastSpawnMs = now;
        }
        let globalBlur = 0;
        if (this.isStopping) {
            this.stoppingOpacity -= 0.04;
            globalBlur = (1 - this.stoppingOpacity) * 20;
            if (this.stoppingOpacity <= 0) {
                this.shutdownInternal(true);
                return;
            }
        }
        for (let i = this.domParticles.length - 1; i >= 0; i--) {
            const p = this.domParticles[i];
            this.advanceParticle(p, 0.02);
            const render = this.getRenderState(p);
            p.el.style.transform = `translate3d(calc(-50% + ${render.x}px), calc(-50% + ${render.y}px), ${(p.z * 1000).toFixed(1)}px) rotate(${render.rot}deg) scale(${render.scaleX}, ${render.scaleY})`;
            p.el.style.opacity = String(render.opacity);
            let filterString = '';
            if (this.config.flowMode === 'kaleidoscope')
                filterString += 'contrast(1.3) brightness(1.1) ';
            if (this.isStopping)
                filterString += `blur(${globalBlur}px)`;
            p.el.style.filter = filterString;
            if (p.z > -0.1) {
                p.el.remove();
                this.domParticles.splice(i, 1);
            }
        }
        this.rafId = requestAnimationFrame(this.tickDom);
    };
    tickXR(dt) {
        this.xrSpawnAccMs += dt * 1000;
        if (!this.isStopping && this.xrSpawnAccMs >= this.config.spawnRate && this.xrParticles.length < this.config.maxBadges) {
            this.xrSpawnAccMs = 0;
            this.spawnXR();
        }
        if (this.isStopping) {
            this.stoppingOpacity -= dt * 2.4;
            if (this.stoppingOpacity <= 0) {
                this.shutdownInternal(true);
                return;
            }
        }
        this.root.visible = true;
        for (let i = this.xrParticles.length - 1; i >= 0; i--) {
            const p = this.xrParticles[i];
            this.advanceParticle(p, dt * 1.2);
            const render = this.getRenderState(p);
            p.root.position.set(render.x / 260, render.y / 260, p.z);
            p.root.rotation.set(0, THREE.MathUtils.degToRad(render.rot * 0.38), THREE.MathUtils.degToRad(render.rot));
            p.root.scale.set(0.20 * render.scaleX, 0.20 * render.scaleY, 0.20);
            p.root.traverse((obj) => {
                const mesh = obj;
                if (!mesh.isMesh)
                    return;
                const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
                for (const mat of mats) {
                    const m = mat;
                    if ('opacity' in m) {
                        m.transparent = true;
                        m.opacity = render.opacity;
                        m.needsUpdate = true;
                    }
                }
            });
            if (p.z > -0.08) {
                this.root.remove(p.root);
                this.xrParticles.splice(i, 1);
            }
        }
    }
    advanceParticle(p, dtStep) {
        p.lifeTime += dtStep;
        p.z += p.speed * Math.max(0.2, dtStep * 30);
        switch (this.config.flowMode) {
            case 'kaleidoscope': {
                const direction = p.ringId % 2 === 0 ? 1 : -1;
                const orbitSpeed = 0.5 * direction;
                const currentAngle = p.initialAngle + (p.lifeTime * orbitSpeed);
                const breathingRadius = p.radius + Math.sin(p.lifeTime * 2) * 0.08;
                p.x = Math.cos(currentAngle) * breathingRadius * 260;
                p.y = Math.sin(currentAngle) * breathingRadius * 260;
                p.rot = (currentAngle * (180 / Math.PI)) - 90 + (p.lifeTime * 20 * direction);
                break;
            }
            case 'flying-os':
                p.x += p.vx * 100;
                p.y += p.vy * 100;
                break;
            case 'vortex':
                p.initialAngle += this.config.twistSpeed * Math.max(0.2, dtStep * 30);
                p.x = Math.cos(p.initialAngle) * p.radius * 260;
                p.y = Math.sin(p.initialAngle) * p.radius * 260;
                p.rot += p.rotSpeed;
                break;
            case 'wave':
                p.rot += p.rotSpeed;
                p.x = p.x + Math.sin(p.lifeTime + p.z * 0.8) * 6;
                break;
            case 'chaos':
                p.rot += p.rotSpeed;
                p.x += (Math.random() - 0.5) * this.config.wobbleIntensity * 0.15;
                p.y += (Math.random() - 0.5) * this.config.wobbleIntensity * 0.15;
                break;
            default:
                p.rot += p.rotSpeed;
                break;
        }
    }
    getRenderState(p) {
        let renderX = p.x;
        let renderY = p.y + this.config.spawnOffsetY;
        const renderRot = p.rot;
        let scaleX = p.scale;
        let scaleY = p.scale;
        if (p.isMirrored)
            scaleX *= -1;
        const distOpacity = Math.min(1, Math.max(0, (p.z + 5.0) / 1.5));
        const distFromCenter = Math.sqrt(renderX * renderX + renderY * renderY);
        const safeZone = 400;
        let centerMask = 1.0;
        if (distFromCenter < safeZone)
            centerMask = Math.max(0, (distFromCenter - 150) / (safeZone - 150));
        const opacity = distOpacity * this.stoppingOpacity * centerMask;
        return { x: renderX, y: renderY, rot: renderRot, scaleX, scaleY, opacity };
    }
    disposeDomParticles() {
        for (const p of this.domParticles)
            p.el.remove();
        this.domParticles.length = 0;
        if (this.container)
            this.container.innerHTML = '';
    }
    disposeXRParticles() {
        for (const p of this.xrParticles)
            this.root.remove(p.root);
        this.xrParticles.length = 0;
        this.root.visible = false;
    }
    shutdownInternal(restoreBadge) {
        this.isActive = false;
        this.isStopping = false;
        this.startedByHover = false;
        this.stoppingOpacity = 0;
        cancelAnimationFrame(this.rafId);
        this.disposeDomParticles();
        this.disposeXRParticles();
        if (this.container)
            this.container.style.display = 'none';
        if (restoreBadge)
            this.originalBadge.style.opacity = '1';
    }
    dispose() {
        this.shutdownInternal(false);
        this.container?.remove();
        this.container = null;
    }
}
