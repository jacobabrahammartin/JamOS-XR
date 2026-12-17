import * as THREE from 'three';
/**
 * PASS69.189 deterministic section-card text-surface contract.
 *
 * The authored front-glass decal remains the only valid text surface. Runtime
 * GLTF node names are allowed to carry only GLTFLoader's deterministic unique
 * suffix or an authored semantic suffix. There is still no bounds fallback,
 * alternate mesh search, or frame-loop placement path.
 */
export const XR_SECTION_TEXT_GLASS_SURFACE_NAME = 'glass_backing_rounded_ROOT__BakedFrontGlassDecal';
/** Coplanar-safety epsilon only; intentionally below a perceptible parallax gap. */
export const XR_SECTION_TEXT_GLASS_SURFACE_EPSILON_Z = 0.0015;
/**
 * GLTFLoader sanitizes names and makes duplicate names unique globally. A rail
 * containing repeated authored card internals therefore produces names such as:
 *
 *   glass_backing_rounded_ROOT__BakedFrontGlassDecal
 *   glass_backing_rounded_ROOT__BakedFrontGlassDecal_1
 *   glass_backing_rounded_ROOT__BakedFrontGlassDecal_2
 *
 * Some authored cards also append a semantic label before loader uniquing, for
 * example "...BakedFrontGlassDecal developer-tools". These remain the same
 * authored surface contract, not fallbacks. Matching is constrained to the
 * canonical prefix followed by a separator so similarly named meshes cannot be
 * accepted accidentally.
 */
export function isXRSectionTextGlassSurface(object) {
    const name = String(object?.name ?? '');
    if (name === XR_SECTION_TEXT_GLASS_SURFACE_NAME)
        return true;
    if (!name.startsWith(XR_SECTION_TEXT_GLASS_SURFACE_NAME))
        return false;
    const suffix = name.slice(XR_SECTION_TEXT_GLASS_SURFACE_NAME.length);
    return suffix.length > 0 && /^[\s_-]/.test(suffix);
}
/**
 * Resolves one semantically exact authored glass mesh into the generated card
 * root's local space. Called once at GLB bind; never searches for an alternate
 * surface and never performs per-frame work.
 */
export function resolveXRSectionTextGlassSurfaceAnchor(glassSurface, cardRuntimeRoot) {
    if (!glassSurface || !cardRuntimeRoot || !isXRSectionTextGlassSurface(glassSurface))
        return null;
    glassSurface.updateWorldMatrix(true, true);
    cardRuntimeRoot.updateWorldMatrix(true, false);
    const inverseCardWorld = new THREE.Matrix4().copy(cardRuntimeRoot.matrixWorld).invert();
    const meshToCard = new THREE.Matrix4();
    const localBox = new THREE.Box3();
    const corner = new THREE.Vector3();
    let meshCount = 0;
    glassSurface.traverse((object) => {
        const mesh = object;
        if (!mesh.isMesh || !mesh.geometry)
            return;
        if (!mesh.geometry.boundingBox)
            mesh.geometry.computeBoundingBox();
        const geometryBox = mesh.geometry.boundingBox;
        if (!geometryBox || geometryBox.isEmpty())
            return;
        mesh.updateWorldMatrix(true, false);
        meshToCard.multiplyMatrices(inverseCardWorld, mesh.matrixWorld);
        const min = geometryBox.min;
        const max = geometryBox.max;
        for (const x of [min.x, max.x]) {
            for (const y of [min.y, max.y]) {
                for (const z of [min.z, max.z]) {
                    localBox.expandByPoint(corner.set(x, y, z).applyMatrix4(meshToCard));
                }
            }
        }
        meshCount++;
    });
    if (meshCount === 0 || localBox.isEmpty() || !Number.isFinite(localBox.max.z))
        return null;
    const glassSurfaceZ = localBox.max.z;
    return Object.freeze({
        glassSurfaceZ,
        textSurfaceZ: glassSurfaceZ + XR_SECTION_TEXT_GLASS_SURFACE_EPSILON_Z,
    });
}
