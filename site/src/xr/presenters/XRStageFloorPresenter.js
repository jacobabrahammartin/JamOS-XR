import * as THREE from 'three';
import { XRAuthoredMeshGroupPresenter } from './XRAuthoredMeshGroupPresenter.js';
import { sharedJamOSXRAssetRegistry } from '../assets/JamOSXRAssetRegistry.js';
// XR FLOOR DEFERRAL RULE:
// Do not replace the current working XR floor/grid visual in this pass.
// The authored baked grid floor remains inventoried but inactive by default,
// because its size/coverage is not final.  The current floor/grid remains the
// active floor owner until a later dedicated floor pass decides whether to
// resize, replace, tile, or redesign it.
export class XRStageFloorPresenter {
    root = new THREE.Group();
    presenter;
    active = false;
    targetScale = 1;
    authoredFloorEnabled = false;
    constructor(opts) {
        this.root.name = 'XRStageFloorRoot';
        this.root.visible = false;
        this.root.userData.jamosXRSemanticRole = 'grid-floor';
        this.root.userData.jamosXRVisualOwner = 'XRStageFloorPresenter';
        opts.parent.add(this.root);
        this.presenter = new XRAuthoredMeshGroupPresenter({
            assetId: 'xr-authored-grid-floor',
            counterpartKey: 'grid-floor',
            rootName: 'XRAuthoredGridFloorRoot',
            parent: this.root,
            normalize: { maxWidth: 9.0, maxDepth: 5.1, center: true },
        });
        // The imported floor is authored in X/Z extents. After centering, the floor
        // root is placed at local-floor y=0 and slightly behind the presentation stack.
        this.presenter.root.position.set(0, -0.012, -1.15);
        this.presenter.root.rotation.set(0, 0, 0);
        this.presenter.root.scale.setScalar(this.targetScale);
    }
    beginImmersiveSession(mode) {
        this.active = mode === 'xr-vr' || mode === 'xr-ar' || mode === 'vr' || mode === 'ar';
        // PASS 69.23: floor replacement is deferred.  Do not load or show the
        // authored floor by default; keep the current generated/working floor as
        // the floor owner.
        this.setVisible(false, 'floor-replacement-deferred');
    }
    endImmersiveSession() {
        this.active = false;
        this.setVisible(false, 'immersive-session-ended');
    }
    setVisible(visible, reason = 'manual') {
        const show = !!visible && this.active && this.authoredFloorEnabled;
        this.root.visible = show;
        this.presenter.setVisible(show, reason);
        sharedJamOSXRAssetRegistry.setDormancy(this.root, show ? 'visible-idle' : 'loaded-hidden', reason);
    }
    getReport() {
        return {
            active: this.active,
            visible: this.root.visible,
            loaded: this.presenter.getReady(),
            failed: this.presenter.getFailed(),
            floorReplacementDeferred: true,
            authoredFloorEnabled: this.authoredFloorEnabled,
            currentFloorOwner: 'existing-working-grid-floor',
            fallbackMode: 'disabled-authored-floor-inventoried-only',
            generatedFallbackConstructed: false,
            rootName: this.root.name,
        };
    }
}
