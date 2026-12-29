/*──────────────────────────────────────────────────────────────────────────────
  XRJamosBadgePresenter.ts — Pass 69.21 XR-native Jam OS badge counterpart

  IMMERSIVE XR BADGE RULE:
  Immersive XR badge presentation is GLB-only.
  Do not use GIF, atlas, canvas texture, DOM image, or frame-stepped animation here.
  The DOM atlas badge belongs only to desktop/mobile/xr-browser-web surfaces.
  XR badge animation is parent-pivot Y rotation only.
  The fill and tight-hug outline must remain aligned under one spin pivot.
──────────────────────────────────────────────────────────────────────────────*/
import * as THREE from 'three';
import { createGLTFLoader } from './gltf/createGLTFLoader.js';
import { loadGLTFWithJamOSAssetFallback, resolveJamOSAssetUrl } from './AssetUrlResolver.js';
import { JAM_OS_XR_ASSETS } from './xr/assets/JamOSXRAssetManifest.js';
import { applyXRBakedUILuminanceToRoot, unregisterXRBakedUILuminanceRoot, } from './xr/assets/JamOSXRBakedUILuminanceAuthority.js';
import { attachXRSectionIdentityConstantGlow, } from './xr/text/XRSectionIdentityConstantGlowAuthority.js';
const DEFAULT_XR_JAMOS_BADGE_GLB_URL = '/assets/xr/badge/jamos_fill_plus_tight_hug_outline_parent_optimized_balanced_outline_smoothed.glb';
export class XRJamosBadgePresenter {
    url;
    root = new THREE.Group();
    scalePivot = new THREE.Group();
    blurPivot = new THREE.Group();
    spinPivot = new THREE.Group();
    loader = createGLTFLoader();
    model = null;
    loaded = false;
    loading = false;
    targetWidth = 0.48;
    rotationSpeed = 0.55;
    visibleRequested = false;
    constantGlow = null;
    constructor(url = DEFAULT_XR_JAMOS_BADGE_GLB_URL) {
        this.url = resolveJamOSAssetUrl(url);
        this.root.name = 'XRJamosBadgePresenterRoot';
        this.scalePivot.name = 'XRJamosBadgeScaleAnimationPivot';
        this.blurPivot.name = 'XRJamosBadgeBlurFadeAnimationPivot';
        this.spinPivot.name = 'XRJamosBadgeSpinPivot';
        this.root.visible = false;
        this.root.userData.jamosBadgeRuntime = 'xr-glb-only';
        this.root.userData.jamosBadgeAsset = this.url;
        this.root.add(this.scalePivot);
        this.scalePivot.add(this.blurPivot);
        this.blurPivot.add(this.spinPivot);
    }
    ensureLoaded() {
        if (this.loaded || this.loading)
            return;
        this.loading = true;
        loadGLTFWithJamOSAssetFallback(this.loader, this.url, (gltf) => {
            this.loading = false;
            this.loaded = true;
            const model = gltf.scene || new THREE.Group();
            model.name = 'XRJamosBadgeAlignedFillOutlineModel';
            model.userData.jamosBadgeRuntime = 'xr-glb-only';
            model.traverse((obj) => {
                obj.frustumCulled = false;
                obj.userData = { ...(obj.userData ?? {}), jamosBadgeRuntime: 'xr-glb-only' };
            });
            const badgeEntry = JAM_OS_XR_ASSETS['xr-badge-optimized'];
            if (badgeEntry) {
                applyXRBakedUILuminanceToRoot(model, badgeEntry, { recaptureSnapshot: true });
                model.userData.jamosXRBakedUILuminanceAuthority = 'xr-badge-optimized-live-profile';
            }
            this.normalizeModel(model);
            this.constantGlow?.dispose();
            this.constantGlow = attachXRSectionIdentityConstantGlow(model, {
                scaleOrigin: 'geometry-center',
                layers: [
                    { scale: 1.018, opacity: 0.34, intensity: 2.4 },
                    { scale: 1.045, opacity: 0.14, intensity: 1.6 },
                ],
            });
            model.userData.jamosXRBadgeConstantSectionIdentityGlow = true;
            model.userData.jamosXRBadgeGlowScaleOrigin = 'geometry-center';
            model.userData.jamosXRBadgeGlowShellCount = this.constantGlow.shellCount;
            model.userData.jamosXRBadgeGlowProfile = 'persistent-static-tight-plus-soft-contour';
            this.model = model;
            this.spinPivot.add(model);
            this.root.visible = this.visibleRequested;
        }, undefined, () => {
            this.loading = false;
            this.root.visible = false;
        });
    }
    setPose(position, scale = 1) {
        this.root.position.set(position.x, position.y, position.z);
        this.root.scale.setScalar(Math.max(0.001, Number(scale) || 1));
    }
    setVisible(visible) {
        this.visibleRequested = !!visible;
        if (visible)
            this.ensureLoaded();
        this.root.visible = !!visible && (this.loaded || this.loading);
    }
    update(dt, active) {
        if (!active || !this.visibleRequested || !this.root.visible)
            return;
        this.spinPivot.rotation.y += Math.max(0, Math.min(0.1, Number(dt) || 0)) * this.rotationSpeed;
    }
    dispose() {
        this.constantGlow?.dispose();
        this.constantGlow = null;
        if (this.model) {
            unregisterXRBakedUILuminanceRoot(this.model);
            // Central authority owns the adopted badge materials/geometries.
            this.spinPivot.remove(this.model);
            this.model = null;
        }
        this.loaded = false;
        this.spinPivot.rotation.set(0, 0, 0);
    }
    normalizeModel(model) {
        // Normalize in parent/world units. Authored GLBs may place their visible
        // mesh several meters away from the scene root; centering before scaling
        // would leave that root translation unscaled and move the badge offstage.
        model.position.set(0, 0, 0);
        model.rotation.set(0, 0, 0);
        model.scale.setScalar(1);
        model.updateMatrixWorld(true);
        const sourceBox = new THREE.Box3().setFromObject(model);
        if (sourceBox.isEmpty())
            return;
        const sourceSize = sourceBox.getSize(new THREE.Vector3());
        const width = Math.max(0.0001, sourceSize.x);
        model.scale.setScalar(this.targetWidth / width);
        model.updateMatrixWorld(true);
        const scaledCenter = new THREE.Box3()
            .setFromObject(model)
            .getCenter(new THREE.Vector3());
        model.position.sub(scaledCenter);
        model.updateMatrixWorld(true);
    }
}
