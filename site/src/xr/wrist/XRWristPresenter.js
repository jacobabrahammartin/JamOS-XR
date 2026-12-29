import * as THREE from 'three';
import { sharedJamOSXRAssetRegistry } from '../assets/JamOSXRAssetRegistry.js';
import { createXRWristPresenterGlassMaterial } from './XRWristMaterials.js';

const ASSET_ID = 'xr-wrist-presenter';
const SOURCE_CENTERLINE_RADIUS = 0.050;
const SOURCE_RADIAL_THICKNESS = 0.008;
const SOURCE_AXIAL_WIDTH = 0.024;

export class XRWristPresenter {
    constructor() {
        this.root = new THREE.Group();
        this.root.name = 'XRWristPresenterRoot';
        this.root.visible = false;
        this.instance = null;
        this.material = createXRWristPresenterGlassMaterial();
        this.loadRevision = 0;
        this.snapshot = null;
    }

    async prepare(snapshot) {
        this.snapshot = snapshot;
        this.applyGeometrySnapshot(snapshot);
        if (this.instance)
            return this.instance;
        const revision = ++this.loadRevision;
        await sharedJamOSXRAssetRegistry.ensure(ASSET_ID);
        if (revision !== this.loadRevision)
            return null;
        const instance = sharedJamOSXRAssetRegistry.createInstance(ASSET_ID, {
            name: 'XRWristPresenterAuthoredInstance',
            renderOrder: 44,
        });
        if (!instance)
            return null;
        instance.traverse((object) => {
            if (!object?.isMesh)
                return;
            object.material = this.material;
            object.frustumCulled = false;
            object.userData.jamosXRWristPresenterMesh = true;
        });
        this.instance = instance;
        this.root.add(instance);
        instance.visible = true;
        this.setPresentationAlpha(0);
        return instance;
    }

    applyGeometrySnapshot(snapshot) {
        this.snapshot = snapshot;
        const p = snapshot?.profile;
        if (!p)
            return;
        const uniforms = this.material.uniforms;
        uniforms.uSourceCenterlineRadius.value = SOURCE_CENTERLINE_RADIUS;
        uniforms.uCenterlineRadius.value = p.centerlineRadius;
        uniforms.uRadialThicknessScale.value = p.presenterRadialThickness / SOURCE_RADIAL_THICKNESS;
        uniforms.uAxialWidthScale.value = p.bandAxialWidth / SOURCE_AXIAL_WIDTH;
    }

    setPresentationAlpha(value) {
        this.material.uniforms.uPresentationAlpha.value = THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
        this.root.visible = this.material.uniforms.uPresentationAlpha.value > 0.001;
    }

    setDimFactor(value) {
        this.material.uniforms.uDimFactor.value = THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
    }

    acquirePresentation() {
        this.setPresentationAlpha(1);
        this.root.userData.jamosXRWristPresentationOwner = 'presenter';
    }

    relinquishPresentation() {
        this.setPresentationAlpha(0);
        this.root.userData.jamosXRWristPresentationOwner = 'none';
    }

    dispose() {
        ++this.loadRevision;
        if (this.instance) {
            sharedJamOSXRAssetRegistry.releaseInstance(this.instance);
            this.instance.removeFromParent();
        }
        this.instance = null;
        this.material.dispose();
        this.root.removeFromParent();
    }
}
