import * as THREE from 'three';
const VR_PROFILE = {
    mode: 'vr',
    controls: {
        anchorOffset: [0, 0.22, 0.13],
        cameraFallbackDistance: 1.18,
        cameraFallbackYOffset: -0.04,
        scale: 1.0,
        hitScale: [1.18, 1.28, 1.55],
        minHitDepth: 0.065,
    },
    panels: {
        forwardDistance: 1.24,
        heightOffset: 0.1,
        scale: 0.98,
        maxReadableY: 1.62,
        minReadableY: 0.62,
    },
    guidance: {
        instructionForwardDistance: 1.1,
        instructionHeightOffset: 0.48,
        cameraFallbackDistance: 1.16,
        cameraFallbackYOffset: -0.02,
        ttsOrbOffset: [0.34, 0.43, 0.08],
        ttsOrbScale: 1.0,
    },
    presentation: {
        textRenderOrder: 120,
        panelRenderOrder: 100,
    },
};
const AR_PROFILE = {
    mode: 'ar',
    controls: {
        anchorOffset: [0, 0.25, 0.18],
        cameraFallbackDistance: 1.08,
        cameraFallbackYOffset: -0.02,
        scale: 1.08,
        hitScale: [1.3, 1.4, 1.75],
        minHitDepth: 0.082,
    },
    panels: {
        forwardDistance: 1.08,
        heightOffset: 0.16,
        scale: 1.08,
        maxReadableY: 1.68,
        minReadableY: 0.68,
    },
    guidance: {
        instructionForwardDistance: 1.02,
        instructionHeightOffset: 0.52,
        cameraFallbackDistance: 1.02,
        cameraFallbackYOffset: 0.0,
        ttsOrbOffset: [0.38, 0.5, 0.1],
        ttsOrbScale: 1.12,
    },
    presentation: {
        textRenderOrder: 130,
        panelRenderOrder: 110,
    },
};
const TMP_VEC = new THREE.Vector3();
export function resolveXRDeviceComfortProfile(mode) {
    return mode === 'ar' ? AR_PROFILE : VR_PROFILE;
}
export function tupleToVector3(tuple, target = TMP_VEC) {
    return target.set(tuple[0], tuple[1], tuple[2]);
}
export function clampReadableHeight(object, profile) {
    object.position.y = THREE.MathUtils.clamp(object.position.y, profile.panels.minReadableY, profile.panels.maxReadableY);
}
export function inflateXRHitTarget(root, profile) {
    root.traverse((child) => {
        const mesh = child;
        if (!mesh?.geometry || !mesh?.material)
            return;
        if (child.userData?.kind !== 'button')
            return;
        mesh.scale.set(profile.controls.hitScale[0], profile.controls.hitScale[1], profile.controls.hitScale[2]);
        const box = mesh.geometry;
        if (box.boundingBox === null)
            box.computeBoundingBox();
    });
}
/**
 * PASS69.136: comfort profiles own placement/readability only.
 * Material, opacity, color-space, depth, and tone-mapping policy belongs to the
 * centralized XR unlit UI authority.  Keep this compatibility entry point so
 * existing presenters do not become a second material mutation path.
 */
export function applyXRReadableMaterialTuning(root, profile) {
    root.traverse((child) => {
        const mesh = child;
        if (!mesh?.material)
            return;
        const isText = child.userData?.jamosXRText === true
            || child.userData?.kind === 'text'
            || child.userData?.kind === 'label';
        const targetOrder = isText
            ? profile.presentation.textRenderOrder
            : profile.presentation.panelRenderOrder;
        mesh.renderOrder = Math.max(mesh.renderOrder || 0, targetOrder);
    });
}
