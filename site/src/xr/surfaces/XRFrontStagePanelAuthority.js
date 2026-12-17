const FRONT_STAGE_DEPTH_CLONE_SOURCE = new WeakMap();
function depthInvariantMaterials(material) {
    return Array.isArray(material) ? material : [material];
}
/**
 * One-shot front-stage GLB material normalization.
 *
 * This function is intentionally called only when an authored overlay instance
 * is mounted or when a presenter deliberately replaces its materials. It does
 * no frame-loop work. Materials that already test depth are retained by
 * reference; only violating material slots receive an instance-owned clone.
 * Authored depthWrite/transparency/blending policy is preserved exactly.
 */
export function enforceXRFrontStageDepthTestInvariant(root, profile, reason) {
    if (!root)
        return null;
    let meshCount = 0;
    let materialSlotCount = 0;
    let correctedMaterialSlotCount = 0;
    const clonedMaterials = new Set();
    const cloneBySourceMaterial = new Map();
    root.traverse((object) => {
        const mesh = object;
        if (!mesh.isMesh || !mesh.material)
            return;
        // Input-only proxies are generated runtime controls, not authored GLB
        // pixels. Presenters should pass the authored instance before proxies are
        // installed, but this guard keeps the invariant narrowly visual.
        if (mesh.userData.jamosXRInputOnlyHitTarget === true || mesh.userData.jamosXRNoRenderedPixels === true)
            return;
        meshCount += 1;
        const sourceMaterials = depthInvariantMaterials(mesh.material);
        const nextMaterials = sourceMaterials.map((material) => {
            materialSlotCount += 1;
            if (material.depthTest === true)
                return material;
            let clone = cloneBySourceMaterial.get(material);
            if (!clone) {
                clone = material.clone();
                clone.name = `${material.name || 'XRAuthoredMaterial'}__FrontStageDepthTest`;
                clone.depthTest = true;
                clone.needsUpdate = true;
                clone.userData = {
                    ...(clone.userData ?? {}),
                    jamosXRFrontStageDepthTestOwnedClone: true,
                    jamosXRFrontStageDepthTestSourceMaterialUuid: material.uuid,
                    jamosXRFrontStageDepthTestProfile: profile,
                    jamosXRFrontStageDepthTestReason: reason,
                };
                FRONT_STAGE_DEPTH_CLONE_SOURCE.set(clone, material);
                cloneBySourceMaterial.set(material, clone);
                clonedMaterials.add(clone);
            }
            correctedMaterialSlotCount += 1;
            return clone;
        });
        mesh.material = Array.isArray(mesh.material) ? nextMaterials : nextMaterials[0];
        mesh.userData.jamosXRFrontStageDepthTestVerified = true;
    });
    const report = {
        authority: 'XRFrontStagePanelAuthority',
        profile,
        reason,
        status: 'verified',
        meshCount,
        materialSlotCount,
        correctedMaterialSlotCount,
        clonedMaterialCount: clonedMaterials.size,
        depthWritePreserved: true,
        verificationMode: 'one-shot-at-bind-cached-o1-report-no-frame-traversal',
    };
    root.userData.jamosXRFrontStageDepthTestRequired = true;
    root.userData.jamosXRFrontStageDepthTestVerified = true;
    root.userData.jamosXRFrontStageDepthInvariantReport = report;
    return report;
}
/** O(1) cached verification read; never traverses the scene graph. */
export function getXRFrontStageDepthTestInvariantReport(root) {
    return root?.userData?.jamosXRFrontStageDepthInvariantReport ?? null;
}
/**
 * Restores and disposes only material clones owned by the invariant. Call this
 * before releasing an authored instance back to its asset lifecycle owner.
 */
export function releaseXRFrontStageDepthTestInvariant(root) {
    if (!root)
        return;
    const disposed = new Set();
    root.traverse((object) => {
        const mesh = object;
        if (!mesh.isMesh || !mesh.material)
            return;
        const materials = depthInvariantMaterials(mesh.material);
        const restored = materials.map((material) => {
            const source = FRONT_STAGE_DEPTH_CLONE_SOURCE.get(material);
            if (!source)
                return material;
            disposed.add(material);
            return source;
        });
        mesh.material = Array.isArray(mesh.material) ? restored : restored[0];
    });
    for (const material of disposed) {
        FRONT_STAGE_DEPTH_CLONE_SOURCE.delete(material);
        material.dispose();
    }
    root.userData.jamosXRFrontStageDepthTestVerified = false;
    root.userData.jamosXRFrontStageDepthInvariantReport = null;
}
export function resolveRouteCardDimensionFamily(profile) {
    switch (profile) {
        case 'home-card': return 'home-large';
        case 'about-card': return 'about-compact';
        case 'projects-card': return 'projects-authored';
        case 'skills-card': return 'skills-standard';
        case 'contact-card': return 'contact-standard';
        case 'settings-card': return 'settings-standard';
    }
}
export function markXRRouteCardAuthority(root, profile, reason) {
    if (!root)
        return;
    const family = resolveRouteCardDimensionFamily(profile);
    root.userData.jamosXRSurfaceAuthorityKind = 'route-card';
    root.userData.jamosXRRouteCardProfile = profile;
    root.userData.jamosXRSurfaceDimensionFamily = family;
    root.userData.jamosXRSurfaceAuthorityReason = reason;
    root.userData.jamosXRFrontStagePanelProfile = null;
    root.userData.jamosXRAdaptiveGlassRole = 'fitted-support-only';
    root.userData.jamosXRGlassCanBePresenter = false;
    root.userData.jamosXRGlassProtrusionAllowed = false;
}
export function markXRFrontStagePanelAuthority(root, profile, reason) {
    if (!root)
        return;
    root.userData.jamosXRSurfaceAuthorityKind = 'front-stage-panel';
    root.userData.jamosXRFrontStagePanelProfile = profile;
    root.userData.jamosXRRouteCardProfile = null;
    root.userData.jamosXRSurfaceDimensionFamily = 'front-stage-authored-panel';
    root.userData.jamosXRPanelPlacementAuthority = 'XRFrontStagePanelAuthority';
    root.userData.jamosXRPanelMustBeInFrontOfCardRail = true;
    root.userData.jamosXRPanelIsImmersiveCardRailCard = false;
    root.userData.jamosXRPanelInheritsCardScale = false;
    root.userData.jamosXRPanelInheritsCardFocus = false;
    root.userData.jamosXRPanelInheritsCardCloneAuthority = false;
    root.userData.jamosXRFrontStageDepthTestRequired = true;
    root.userData.jamosXRFrontStageDepthVerificationPolicy = 'one-shot-on-authored-instance-bind-cached-report-no-frame-work';
    root.userData.jamosXRAdaptiveGlassRole = 'fitted-support-only';
    root.userData.jamosXRGlassCanBePresenter = false;
    root.userData.jamosXRGlassProtrusionAllowed = false;
    root.userData.jamosXRBorderPolicy = 'authored-no-generated-border';
    root.userData.jamosXRSurfaceAuthorityReason = reason;
}
export function markXRSegmentedPanelRowContentAuthority(root, reason) {
    if (!root)
        return;
    root.userData.jamosXRSegmentedPanelRowContentAuthority = 'authored-row-segment-local-parent';
    root.userData.jamosXRSegmentedPanelRowContentMustNotParentToCardRail = true;
    root.userData.jamosXRSegmentedPanelRowContentMustNotParentToWorldRoot = true;
    root.userData.jamosXRSegmentedPanelRowContentMustNotParentToGenericOverlayRoot = true;
    root.userData.jamosXRSegmentedPanelRowContentReason = reason;
}
