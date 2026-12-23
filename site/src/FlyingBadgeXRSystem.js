import * as THREE from "three";
import { createGLTFLoader } from "./gltf/createGLTFLoader.js";
const XR_FLYING_BADGE_GLB_URL = "./assets/xr/badge/jamos_fill_plus_tight_hug_outline_parent_optimized_balanced_outline_smoothed.glb";
const GLB_LOADER = createGLTFLoader();
let XR_BADGE_PROTOTYPE_PROMISE = null;
let XR_BADGE_PROTOTYPE = null;
function normalizeBadgePrototype(root) {
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
    root.position.sub(center);
    root.scale.setScalar(1 / maxDim);
    root.traverse((obj) => {
        obj.frustumCulled = false;
        obj.userData.jamosXRFlyingBadgeRuntime = "glb-clone-mesh";
        const mesh = obj;
        const material = mesh.material;
        if (material) {
            const mats = Array.isArray(material) ? material : [material];
            for (const mat of mats) {
                mat.transparent = true;
                mat.depthWrite = false;
                mat.toneMapped = false;
                mat.needsUpdate = true;
            }
        }
    });
    root.userData.jamosXRFlyingBadgePrototype = true;
    root.userData.jamosOldSpriteAtlasActive = false;
    return root;
}
function loadXRBadgePrototype() {
    if (XR_BADGE_PROTOTYPE)
        return Promise.resolve(XR_BADGE_PROTOTYPE);
    if (!XR_BADGE_PROTOTYPE_PROMISE) {
        XR_BADGE_PROTOTYPE_PROMISE = GLB_LOADER.loadAsync(XR_FLYING_BADGE_GLB_URL)
            .then((gltf) => {
            const prototype = normalizeBadgePrototype(gltf.scene.clone(true));
            XR_BADGE_PROTOTYPE = prototype;
            return prototype;
        });
    }
    return XR_BADGE_PROTOTYPE_PROMISE;
}
function cloneBadgePrototype() {
    if (!XR_BADGE_PROTOTYPE)
        return null;
    const clone = XR_BADGE_PROTOTYPE.clone(true);
    clone.userData.jamosXRFlyingBadgeRuntime = "glb-clone-mesh";
    clone.userData.jamosOldSpriteAtlasActive = false;
    clone.traverse((obj) => {
        obj.frustumCulled = false;
        obj.userData.jamosXRFlyingBadgeRuntime = "glb-clone-mesh";
        const mesh = obj;
        const material = mesh.material;
        if (material) {
            const mats = Array.isArray(material) ? material : [material];
            mesh.material = mats.map((mat) => mat.clone());
            const cloned = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const mat of cloned) {
                mat.transparent = true;
                mat.depthWrite = false;
                mat.toneMapped = false;
                mat.needsUpdate = true;
            }
        }
    });
    return clone;
}
function setBadgeOpacity(root, opacity) {
    root.traverse((obj) => {
        const mesh = obj;
        const material = mesh.material;
        if (!material)
            return;
        const mats = Array.isArray(material) ? material : [material];
        for (const mat of mats) {
            mat.opacity = THREE.MathUtils.clamp(opacity, 0, 1);
            mat.transparent = mat.opacity < 0.999;
            mat.needsUpdate = true;
        }
    });
}
export class FlyingBadgeXRSystem {
    root = new THREE.Group();
    isActive = false;
    isStopping = false;
    startedByHover = false;
    immersiveOwnerActive = false;
    config = {
        flowMode: "kaleidoscope",
        spawnRate: 1400,
        maxBadges: 80,
        baseSpeed: 10,
        spread: 600,
        spawnOffsetY: 0,
        twistSpeed: 0.005,
        wobbleIntensity: 0,
        scaleMin: 0.38,
        scaleMax: 0.55,
    };
    particles = [];
    stage = { depth: 2.9, height: 1.42, scale: 1.0 };
    ringCounter = 0;
    xrSpawnAccMs = 0;
    stoppingOpacity = 1.0;
    prototypeReady = false;
    prototypeLoadFailed = false;
    constructor(_badgeSrc = "") {
        this.root.name = "FlyingBadgeXRRoot_GLBCloneMeshOnly";
        this.root.visible = false;
        this.root.renderOrder = 980;
        this.root.position.set(0, this.stage.height, -this.stage.depth);
        this.root.scale.setScalar(this.stage.scale);
        this.root.userData.jamosXRFlyingBadgeRuntime = "glb-clone-mesh";
        this.root.userData.oldSpriteAtlasActive = false;
    }
    acceptOwnershipForImmersive(_mode = 'xr-vr') {
        this.immersiveOwnerActive = true;
        this.root.visible = this.isActive || this.particles.length > 0;
        this.ensurePrototype();
    }
    releaseOwnershipToBrowser() {
        this.immersiveOwnerActive = false;
        this.shutdownInternal(false);
    }
    setVisible(visible) {
        this.root.visible = !!visible && this.immersiveOwnerActive && (this.isActive || this.particles.length > 0 || !this.isStopping);
    }
    stopOrSuspend() {
        this.stop();
        if (!this.immersiveOwnerActive)
            this.shutdownInternal(false);
    }
    setXRStage(stage) {
        if (typeof stage.depth === "number")
            this.stage.depth = Math.max(1.2, stage.depth);
        if (typeof stage.height === "number")
            this.stage.height = THREE.MathUtils.clamp(stage.height, -0.5, 4.0);
        if (typeof stage.scale === "number")
            this.stage.scale = THREE.MathUtils.clamp(stage.scale, 0.1, 4.0);
        this.root.position.set(0, this.stage.height, -this.stage.depth);
        this.root.scale.setScalar(this.stage.scale);
    }
    setMode(mode) {
        this.config.flowMode = mode;
    }
    start(fromHover = false) {
        if (!this.immersiveOwnerActive)
            return;
        if (this.isActive && !this.isStopping) {
            if (this.startedByHover && !fromHover)
                this.startedByHover = false;
            return;
        }
        this.isActive = true;
        this.isStopping = false;
        this.startedByHover = fromHover;
        this.xrSpawnAccMs = 0;
        this.stoppingOpacity = 1.0;
        this.ensurePrototype();
        this.root.visible = true;
    }
    stop() {
        this.isStopping = true;
        this.startedByHover = false;
    }
    update(dt) {
        if (!this.immersiveOwnerActive || !this.isActive)
            return;
        this.tickXR(Math.max(0, dt));
    }
    dispose() {
        this.shutdownInternal(true);
    }
    getAtlasDebugSnapshot() {
        return {
            runtime: "glb-clone-mesh",
            atlasEnabled: false,
            spriteSheetEnabled: false,
            oldSpriteAtlasActive: false,
            prototypeReady: this.prototypeReady,
            prototypeLoadFailed: this.prototypeLoadFailed,
            particleCount: this.particles.length,
            assetUrl: XR_FLYING_BADGE_GLB_URL,
        };
    }
    ensurePrototype() {
        if (this.prototypeReady || this.prototypeLoadFailed)
            return;
        void loadXRBadgePrototype().then(() => {
            this.prototypeReady = true;
        }).catch((error) => {
            this.prototypeLoadFailed = true;
            console.warn("[FlyingBadgeXRSystem] GLB badge prototype failed to load; XR flying badges remain hidden.", error);
        });
    }
    spawnCommon() {
        if (this.config.flowMode === "kaleidoscope") {
            const symmetry = 12;
            this.ringCounter++;
            const startZ = -4.5;
            const ringRadius = 0.95 + Math.random() * 0.55;
            const segment = (Math.PI * 2) / symmetry;
            const out = [];
            for (let i = 0; i < symmetry; i++)
                out.push(this.makeParticle({ mode: "kaleidoscope", index: i, totalInBatch: symmetry, z: startZ, radius: ringRadius, segment }));
            return out;
        }
        return [this.makeParticle({ mode: this.config.flowMode })];
    }
    makeParticle(params) {
        const scale = this.config.scaleMin + Math.random() * (this.config.scaleMax - this.config.scaleMin);
        let startX = 0, startY = 0, startZ = -2.5, vx = 0, vy = 0, speed = this.config.baseSpeed, rotSpeed = (Math.random() - 0.5) * 1.2;
        const mode = params.mode;
        const angle = params.segment !== undefined && params.index !== undefined ? params.segment * params.index : Math.random() * Math.PI * 2;
        const radius = params.radius ?? 0.8 + Math.random() * 0.6;
        if (mode === "kaleidoscope") {
            startZ = params.z ?? -4.5;
            startX = Math.cos(angle) * radius;
            startY = Math.sin(angle) * radius + this.config.spawnOffsetY;
            vx = Math.cos(angle) * 0.14;
            vy = Math.sin(angle) * 0.14;
            speed = this.config.baseSpeed * (0.58 + Math.random() * 0.18);
            rotSpeed = (params.index ?? 0) % 2 === 0 ? 0.75 : -0.75;
        }
        else {
            startX = (Math.random() - 0.5) * 1.4;
            startY = (Math.random() - 0.5) * 0.8 + this.config.spawnOffsetY;
            vx = (Math.random() - 0.5) * 0.8;
            vy = (Math.random() - 0.5) * 0.8;
        }
        return { x: startX, y: startY, z: startZ, vx, vy, speed, rot: angle, rotSpeed, initialAngle: angle, radius, scale, lifeTime: 0, ringId: this.ringCounter, isMirrored: Math.random() > 0.5 };
    }
    spawnXR(seed) {
        if (!this.prototypeReady || this.prototypeLoadFailed || this.particles.length >= this.config.maxBadges)
            return;
        const root = cloneBadgePrototype();
        if (!root)
            return;
        root.position.set(seed.x, seed.y, seed.z);
        root.rotation.set(0, seed.rot, 0);
        root.scale.setScalar(seed.scale);
        setBadgeOpacity(root, this.stoppingOpacity);
        this.root.add(root);
        this.particles.push({ ...seed, root, opacityMultiplier: 0.92 + Math.random() * 0.08 });
    }
    tickXR(dt) {
        if (this.isStopping) {
            this.stoppingOpacity = Math.max(0, this.stoppingOpacity - dt * 1.75);
            if (this.stoppingOpacity <= 0) {
                this.shutdownInternal(false);
                return;
            }
        }
        else {
            this.stoppingOpacity = Math.min(1, this.stoppingOpacity + dt * 2.0);
            this.xrSpawnAccMs += dt * 1000;
            const interval = Math.max(24, this.config.spawnRate / Math.max(1, this.config.maxBadges / 14));
            while (this.xrSpawnAccMs >= interval && this.particles.length < this.config.maxBadges) {
                this.xrSpawnAccMs -= interval;
                for (const seed of this.spawnCommon())
                    this.spawnXR(seed);
            }
        }
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.lifeTime += dt;
            p.z += p.speed * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (this.config.flowMode === "kaleidoscope") {
                const spiral = p.initialAngle + p.lifeTime * this.config.twistSpeed * 80;
                p.x += Math.cos(spiral) * 0.005;
                p.y += Math.sin(spiral) * 0.005;
            }
            p.rot += p.rotSpeed * dt;
            p.root.position.set(p.x, p.y, p.z);
            p.root.rotation.set(0, p.rot, 0);
            p.root.scale.setScalar(p.scale * (1 + Math.sin(p.lifeTime * 3) * 0.035));
            setBadgeOpacity(p.root, this.stoppingOpacity * p.opacityMultiplier);
            if (p.z > 1.2 || p.lifeTime > 8 || this.stoppingOpacity <= 0.01) {
                this.root.remove(p.root);
                this.disposeParticleRoot(p.root);
                this.particles.splice(i, 1);
            }
        }
        if (this.isStopping && this.particles.length === 0)
            this.shutdownInternal(false);
        this.root.visible = this.immersiveOwnerActive && (this.isActive || this.particles.length > 0);
    }
    shutdownInternal(disposeAll) {
        this.isActive = false;
        this.isStopping = false;
        this.startedByHover = false;
        for (const p of this.particles.splice(0)) {
            this.root.remove(p.root);
            this.disposeParticleRoot(p.root);
        }
        if (disposeAll)
            this.root.parent?.remove(this.root);
        this.root.visible = false;
    }
    disposeParticleRoot(root) {
        root.traverse((obj) => {
            const mesh = obj;
            const material = mesh.material;
            if (material) {
                const mats = Array.isArray(material) ? material : [material];
                for (const mat of mats)
                    mat.dispose();
            }
        });
    }
}
