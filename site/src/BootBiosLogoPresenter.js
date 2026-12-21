import * as THREE from 'three';
import { createGLTFLoader } from './gltf/createGLTFLoader.js';

const DEFAULT_PIXEL_RATIO_CAP = 1.75;

/**
 * Isolated boot-only GLB presenter.
 *
 * The BIOS logo is rendered into its own transparent canvas so it can sit above
 * the existing black boot curtain without mutating the main scene/camera.
 * Rendering is event-driven: one frame on mount/resize only. CSS owns the blur
 * and opacity choreography, so this presenter has no permanent RAF loop.
 */
export class BootBiosLogoPresenter {
    host;
    modelUrl;
    pixelRatioCap;
    scene = null;
    camera = null;
    renderer = null;
    root = null;
    modelGroup = null;
    loadPromise = null;
    loadError = null;
    disposed = false;
    resizeObserver = null;
    layoutWidth = 0;
    layoutHeight = 0;
    layoutPixelRatio = 0;

    constructor({ host, modelUrl, pixelRatioCap = DEFAULT_PIXEL_RATIO_CAP } = {}) {
        if (!host)
            throw new Error('BootBiosLogoPresenter requires a host element');
        if (!modelUrl)
            throw new Error('BootBiosLogoPresenter requires a modelUrl');
        this.host = host;
        this.modelUrl = String(modelUrl);
        this.pixelRatioCap = Math.max(1, Number(pixelRatioCap) || DEFAULT_PIXEL_RATIO_CAP);
    }

    preload() {
        if (this.disposed)
            return Promise.reject(new Error('BootBiosLogoPresenter is disposed'));
        if (this.loadPromise)
            return this.loadPromise;
        this.loadPromise = new Promise((resolve, reject) => {
            const loader = createGLTFLoader();
            loader.load(this.modelUrl, (gltf) => {
                if (this.disposed) {
                    try { this.disposeObjectTree(gltf?.scene); } catch { }
                    reject(new Error('BootBiosLogoPresenter disposed during load'));
                    return;
                }
                try {
                    this.root = gltf?.scene ?? null;
                    if (!this.root)
                        throw new Error('BIOS GLB did not contain a scene root');
                    this.prepareRoot(this.root);
                    this.loadError = null;
                    resolve(this.root);
                }
                catch (error) {
                    this.loadError = error;
                    reject(error);
                }
            }, undefined, (error) => {
                this.loadError = error;
                reject(error);
            });
        });
        return this.loadPromise;
    }

    async ensureMounted() {
        if (this.disposed)
            return false;
        await this.preload();
        if (this.disposed || !this.root)
            return false;
        this.ensureRenderer();
        if (!this.modelGroup) {
            this.modelGroup = new THREE.Group();
            this.modelGroup.name = 'JamOSBootBiosLogoPresentationRoot';
            this.scene.add(this.modelGroup);
            this.modelGroup.add(this.root);
            this.fitModelToCamera();
        }
        this.resize();
        this.renderOnce();
        return true;
    }

    prepareRoot(root) {
        root.visible = true;
        root.traverse((object) => {
            if (!object?.isMesh)
                return;
            object.frustumCulled = false;
        });
    }

    ensureRenderer() {
        if (this.renderer)
            return;
        this.scene = new THREE.Scene();
        this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
        this.camera.position.set(0, 0, 6);
        this.camera.lookAt(0, 0, 0);

        this.renderer = new THREE.WebGLRenderer({
            alpha: true,
            antialias: true,
            powerPreference: 'high-performance',
        });
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pixelRatioCap));
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.NoToneMapping;
        const canvas = this.renderer.domElement;
        canvas.className = 'boot-bios-logo-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        this.host.appendChild(canvas);

        if (typeof ResizeObserver === 'function') {
            this.resizeObserver = new ResizeObserver(() => {
                if (this.disposed)
                    return;
                this.resize() && this.renderOnce();
            });
            this.resizeObserver.observe(this.host);
        }
    }

    fitModelToCamera() {
        if (!this.root || !this.modelGroup || !this.camera)
            return;
        const box = new THREE.Box3().setFromObject(this.root);
        if (box.isEmpty())
            return;
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        this.root.position.sub(center);

        const safeWidth = Math.max(0.001, size.x);
        const safeHeight = Math.max(0.001, size.y);
        const safeDepth = Math.max(0.001, size.z);
        const verticalHalf = Math.max(safeHeight * 0.58, safeWidth * 0.29, 0.6);
        this.camera.top = verticalHalf;
        this.camera.bottom = -verticalHalf;
        this.camera.near = 0.01;
        this.camera.far = Math.max(20, safeDepth * 12 + 10);
        this.camera.position.set(0, 0, Math.max(4, safeDepth * 8 + 2));
        this.camera.lookAt(0, 0, 0);
        this.camera.updateProjectionMatrix();
    }

    resize() {
        const width = this.host.clientWidth;
        const height = this.host.clientHeight;
        const ratio = Math.min(window.devicePixelRatio || 1, this.pixelRatioCap);
        const available = this.renderer && this.camera && width > 0 && height > 0;
        const changed = width !== this.layoutWidth || height !== this.layoutHeight || ratio !== this.layoutPixelRatio;
        return available && changed && this.applyProjection(width, height, ratio);
    }

    applyProjection(width, height, ratio) {
        ratio !== this.layoutPixelRatio && this.renderer.setPixelRatio(ratio);
        this.renderer.setSize(width, height, false);
        const aspect = width / height;
        const verticalHalf = Math.max(0.001, this.camera.top);
        this.camera.left = -verticalHalf * aspect;
        this.camera.right = verticalHalf * aspect;
        this.camera.updateProjectionMatrix();
        this.layoutWidth = width;
        this.layoutHeight = height;
        this.layoutPixelRatio = ratio;
        return true;
    }

    renderOnce() {
        if (!this.renderer || !this.scene || !this.camera || this.disposed)
            return;
        this.renderer.render(this.scene, this.camera);
    }

    disposeObjectTree(root) {
        if (!root)
            return;
        const textures = new Set();
        const materials = new Set();
        root.traverse((object) => {
            if (!object?.isMesh)
                return;
            try { object.geometry?.dispose?.(); } catch { }
            const materialList = Array.isArray(object.material) ? object.material : [object.material];
            for (const material of materialList) {
                if (!material || materials.has(material))
                    continue;
                materials.add(material);
                for (const value of Object.values(material)) {
                    if (value?.isTexture)
                        textures.add(value);
                }
            }
        });
        for (const texture of textures) {
            try { texture.dispose?.(); } catch { }
        }
        for (const material of materials) {
            try { material.dispose?.(); } catch { }
        }
    }

    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        try { this.resizeObserver?.disconnect?.(); } catch { }
        this.resizeObserver = null;
        try { this.disposeObjectTree(this.root); } catch { }
        this.root = null;
        this.modelGroup = null;
        try { this.renderer?.dispose?.(); } catch { }
        try { this.renderer?.forceContextLoss?.(); } catch { }
        try { this.renderer?.domElement?.remove?.(); } catch { }
        this.renderer = null;
        this.scene = null;
        this.camera = null;
    }
}
