import * as THREE from 'three';
/**
 * XR-only, finite card-rail text occlusion policy.
 *
 * The card rail's generated 2D text used to opt out of depth testing so it
 * could never be hidden by its own glass surface. That also made the text draw
 * through unrelated XR meshes placed in front of the rail. This authority
 * fixes the source materials rather than manufacturing protective panels or
 * modifying every possible foreground object.
 *
 * Depth writes stay disabled, preserving the existing transparent-text
 * optimization. Depth testing is enabled with LessEqualDepth so already
 * rendered foreground meshes occlude the rail text normally. The authored
 * text surface epsilon remains the self-occlusion safeguard.
 */
export class XRImmersiveCardRailTextOcclusionAuthority {
    boundRoots = 0;
    normalizedMeshes = 0;
    normalizedMaterials = 0;
    bindTextSubtree(root, role, reason = 'bind') {
        if (!root)
            return;
        this.boundRoots += 1;
        root.userData = {
            ...(root.userData ?? {}),
            jamosXRImmersiveCardRailTextOcclusionAuthority: 'PASS69.228-depth-tested-text-no-helper-geometry',
            jamosXRImmersiveCardRailTextOcclusionRole: role,
            jamosXRImmersiveCardRailTextOcclusionReason: reason,
            jamosXRImmersiveCardRailTextOcclusionFrameWork: 'none',
            jamosXRImmersiveCardRailTextOcclusionHelperGeometry: false,
        };
        root.traverse((object) => {
            const mesh = object;
            if (!mesh.isMesh)
                return;
            if (mesh.userData?.jamosXRInputOnlyHitTarget === true || mesh.userData?.jamosXRNoRenderedPixels === true)
                return;
            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            let normalizedAny = false;
            for (const material of materials) {
                if (!material || material.colorWrite === false)
                    continue;
                normalizedAny = this.normalizeMaterial(material, role) || normalizedAny;
            }
            if (!normalizedAny)
                return;
            this.normalizedMeshes += 1;
            mesh.userData = {
                ...(mesh.userData ?? {}),
                jamosXRImmersiveCardRailTextOcclusion: true,
                jamosXRImmersiveCardRailTextOcclusionRole: role,
            };
        });
    }
    normalizeMaterial(material, role) {
        const changed = material.depthTest !== true
            || material.depthWrite !== false
            || material.depthFunc !== THREE.LessEqualDepth;
        material.depthTest = true;
        material.depthWrite = false;
        material.depthFunc = THREE.LessEqualDepth;
        material.userData = {
            ...(material.userData ?? {}),
            jamosXRImmersiveCardRailTextOcclusionAuthority: 'PASS69.228-depth-tested-text-no-helper-geometry',
            jamosXRImmersiveCardRailTextOcclusionRole: role,
            jamosXRImmersiveCardRailTextDepthWriteRetainedOff: true,
            jamosXRImmersiveCardRailTextDepthTestEnabled: true,
        };
        if (changed) {
            // depthTest/depthWrite/depthFunc are renderer state. They do not
            // alter the material shader program and therefore do not require
            // material.needsUpdate.
            this.normalizedMaterials += 1;
        }
        return changed;
    }
    getReport() {
        return Object.freeze({
            authority: 'PASS69.228-depth-tested-text-no-helper-geometry',
            boundRoots: this.boundRoots,
            normalizedMeshes: this.normalizedMeshes,
            normalizedMaterials: this.normalizedMaterials,
            helperGeometryCreated: false,
            frameWorkRequired: false,
        });
    }
}
export const sharedXRImmersiveCardRailTextOcclusionAuthority = new XRImmersiveCardRailTextOcclusionAuthority();
