import * as THREE from 'three';
import { sharedJamOSXRAssetRegistry } from '../assets/JamOSXRAssetRegistry.js';
import { sharedXRAuthoredMeshCounterpartRegistry } from '../assets/XRAuthoredMeshCounterpartRegistry.js';
export class XRAuthoredMeshGroupPresenter {
    opts;
    root = new THREE.Group();
    instance = null;
    loadState = 'unloaded';
    loadingPromise = null;
    requestedVisible = false;
    constructor(opts) {
        this.opts = opts;
        this.root.name = opts.rootName;
        this.root.visible = false;
        this.root.userData.jamosXRVisualOwner = opts.rootName;
        this.root.userData.jamosXRAssetId = opts.assetId;
        this.root.userData.jamosXRDormancyState = 'unloaded';
        opts.parent.add(this.root);
    }
    async ensureLoaded() {
        if (this.loadState === 'loaded')
            return true;
        if (this.loadState === 'failed')
            return false;
        if (this.loadState === 'loading' && this.loadingPromise)
            return this.loadingPromise;
        this.loadState = 'loading';
        const request = this.loadAuthoredInstance();
        this.loadingPromise = request;
        try {
            return await request;
        }
        catch {
            this.loadState = 'failed';
            sharedXRAuthoredMeshCounterpartRegistry.setFallbackActive(this.opts.counterpartKey, true);
            return false;
        }
        finally {
            if (this.loadingPromise === request)
                this.loadingPromise = null;
        }
    }
    // PASS69.125 (C-10) — async resource epoch. Every load request captures the
    // presenter's current epoch; dispose() (and any future supersession)
    // advances it. A completion whose epoch is stale can no longer attach,
    // normalize, bind the counterpart registry, or mutate visibility after
    // ownership has ended — it settles as a discarded completion instead.
    loadEpoch = 0;
    async loadAuthoredInstance() {
        const epoch = this.loadEpoch;
        const prototype = await sharedJamOSXRAssetRegistry.ensure(this.opts.assetId);
        if (epoch !== this.loadEpoch)
            return false;
        if (!prototype) {
            this.loadState = 'failed';
            sharedXRAuthoredMeshCounterpartRegistry.setFallbackActive(this.opts.counterpartKey, true);
            return false;
        }
        const instance = sharedJamOSXRAssetRegistry.createInstance(this.opts.assetId, {
            name: `${this.opts.rootName}_Instance`,
            renderOrder: this.opts.renderOrder,
        });
        if (epoch !== this.loadEpoch) {
            // Stale completion after dispose/supersession: release, never attach.
            try {
                instance?.traverse?.((obj) => { obj.geometry?.dispose?.(); });
            }
            catch { }
            return false;
        }
        if (!instance) {
            this.loadState = 'failed';
            sharedXRAuthoredMeshCounterpartRegistry.setFallbackActive(this.opts.counterpartKey, true);
            return false;
        }
        this.instance = instance;
        this.root.add(instance);
        this.applyNormalization(instance);
        this.loadState = 'loaded';
        sharedXRAuthoredMeshCounterpartRegistry.bindRoot(this.opts.counterpartKey, this.root, 'authored');
        this.setVisible(this.requestedVisible, 'asset-loaded');
        return true;
    }
    setPose(position, quaternion, scale = 1) {
        if (position)
            this.root.position.set(position.x, position.y, position.z);
        if (quaternion)
            this.root.quaternion.copy(quaternion);
        this.root.scale.setScalar(Math.max(0.0001, Number(scale) || 1));
    }
    setVisible(visible, reason = 'visibility-changed') {
        this.requestedVisible = !!visible;
        if (visible && this.loadState === 'unloaded')
            void this.ensureLoaded();
        const canShow = !!visible && this.loadState === 'loaded';
        this.root.visible = canShow;
        if (this.instance)
            this.instance.visible = canShow;
        sharedJamOSXRAssetRegistry.setDormancy(this.root, canShow ? 'visible-idle' : this.loadState === 'loaded' ? 'loaded-hidden' : 'unloaded', reason);
        sharedXRAuthoredMeshCounterpartRegistry.setVisible(this.opts.counterpartKey, canShow, reason);
    }
    getReady() { return this.loadState === 'loaded'; }
    getFailed() { return this.loadState === 'failed'; }
    getInstance() { return this.instance; }
    getCertifiedLocalBounds() {
        return sharedJamOSXRAssetRegistry.getCertifiedLocalBounds(this.opts.assetId);
    }
    dispose() {
        // PASS69.125 (C-10): advancing the epoch invalidates every in-flight load;
        // a late completion observes the mismatch and discards itself.
        this.loadEpoch++;
        this.root.visible = false;
        if (this.root.parent)
            this.root.parent.remove(this.root);
        sharedJamOSXRAssetRegistry.releaseInstance(this.instance);
        this.root.clear();
        this.instance = null;
        const disposedState = this.loadState;
        this.loadState = 'unloaded';
        this.loadingPromise = null;
        sharedXRAuthoredMeshCounterpartRegistry.bindRoot(this.opts.counterpartKey, null, disposedState === 'failed' ? 'fallback' : 'none');
    }
    applyNormalization(group) {
        const normalize = this.opts.normalize;
        if (!normalize)
            return;
        const box = new THREE.Box3().setFromObject(group);
        if (!Number.isFinite(box.min.x) || !Number.isFinite(box.max.x))
            return;
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        if (normalize.center !== false)
            group.position.sub(center);
        const scales = [
            normalize.maxWidth ? normalize.maxWidth / Math.max(0.0001, size.x) : Infinity,
            normalize.maxHeight ? normalize.maxHeight / Math.max(0.0001, size.y) : Infinity,
            normalize.maxDepth ? normalize.maxDepth / Math.max(0.0001, size.z) : Infinity,
        ].filter(Number.isFinite);
        if (scales.length) {
            const s = Math.min(...scales);
            if (Number.isFinite(s) && s > 0)
                group.scale.multiplyScalar(s);
        }
    }
}
