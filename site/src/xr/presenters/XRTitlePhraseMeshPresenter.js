import * as THREE from 'three';
// The preassembled XR layout is now owned by XRStaticControlSurfacePresenter.
// This presenter intentionally does not load or normalize xr-top-layout-preassembled
// as a title-only asset, because that full GLB contains the complete front-stage
// composition and must not be independently centered/scaled by a title path.
export class XRTitlePhraseMeshPresenter {
    root = new THREE.Group();
    activePhrase = 'home';
    constructor(parent) {
        this.root.name = 'XRTitlePhraseMeshPresenterRoot_RETIRED_PREASSEMBLED_LAYOUT_OWNER';
        this.root.visible = false;
        this.root.userData.jamosXRSemanticRole = 'title-phrase';
        this.root.userData.jamosXRVisualOwner = 'XRTitlePhraseMeshPresenter';
        this.root.userData.jamosXRPreassembledLayoutOwner = 'XRStaticControlSurfacePresenter';
        this.root.userData.jamosXRDoesNotNormalizePreassembledLayout = true;
        parent.add(this.root);
    }
    async ensureLoaded() {
        return false;
    }
    setActivePhrase(route) {
        this.activePhrase = String(route || 'home').toLowerCase();
    }
    setVisible(_visible, reason = 'title-visibility') {
        this.root.visible = false;
        this.root.userData.jamosXRLastVisibilityReason = reason;
    }
    getReport() {
        return {
            visible: false,
            loaded: false,
            failed: false,
            activePhrase: this.activePhrase,
            retiredAsIndependentPreassembledLayoutLoader: true,
            preassembledLayoutOwner: 'XRStaticControlSurfacePresenter',
        };
    }
}
