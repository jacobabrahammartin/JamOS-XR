import * as THREE from 'three';
function makeHaloMaterial(source, opacity, intensity) {
    const baseColor = source.color instanceof THREE.Color ? source.color.clone() : new THREE.Color(0xffffff);
    if (Math.max(baseColor.r, baseColor.g, baseColor.b) <= 0.0025)
        baseColor.set(0xffffff);
    const material = new THREE.MeshBasicMaterial({
        color: baseColor.multiplyScalar(intensity),
        map: source.map ?? source.emissiveMap ?? null,
        alphaMap: source.alphaMap ?? null,
        alphaTest: Number(source.alphaTest ?? 0),
        vertexColors: source.vertexColors === true,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        side: source.side ?? THREE.DoubleSide,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
        fog: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
    });
    material.userData.jamosXRSectionIdentityConstantGlow = true;
    material.userData.jamosXRSectionIdentityGlowPolicy = 'exact-source-geometry-source-chroma-static-additive';
    return material;
}
/**
 * Adds the same contour-faithful constant identity glow used by the sectional
 * typing presentation to another identity root. The source geometry is shared;
 * no rectangular panel, helper plane, bounds shell, or frame loop is created.
 */
export function attachXRSectionIdentityConstantGlow(root, options = {}) {
    const defaultLayer = {
        scale: Math.max(1, Number(options.scale ?? 1.018)),
        opacity: THREE.MathUtils.clamp(Number(options.opacity ?? 0.30), 0, 1),
        intensity: Math.max(0, Number(options.intensity ?? 2.2)),
    };
    const layers = (options.layers?.length ? options.layers : [defaultLayer]).map((layer) => ({
        scale: Math.max(1, Number(layer.scale) || 1),
        opacity: THREE.MathUtils.clamp(Number(layer.opacity) || 0, 0, 1),
        intensity: Math.max(0, Number(layer.intensity) || 0),
    }));
    const scaleOrigin = options.scaleOrigin ?? 'local-origin';
    const sourceMeshes = [];
    root.traverse((object) => {
        const mesh = object;
        if (mesh.isMesh !== true)
            return;
        if (mesh.userData?.jamosXRSectionIdentityConstantGlowHalo === true)
            return;
        sourceMeshes.push(mesh);
    });
    const halos = [];
    for (const sourceMesh of sourceMeshes) {
        const sourceMaterials = Array.isArray(sourceMesh.material) ? sourceMesh.material : [sourceMesh.material];
        sourceMesh.userData.jamosXRSectionIdentityConstantGlowTarget = true;
        sourceMesh.userData.jamosXRSectionIdentityGlowTargetMode = 'persistent-static';
        sourceMesh.geometry.computeBoundingBox();
        const geometryCenter = sourceMesh.geometry.boundingBox?.getCenter(new THREE.Vector3()) ?? null;
        layers.forEach((layer, layerIndex) => {
            const haloMaterials = sourceMaterials.map((material) => makeHaloMaterial(material, layer.opacity, layer.intensity));
            const halo = new THREE.Mesh(sourceMesh.geometry, Array.isArray(sourceMesh.material) ? haloMaterials : haloMaterials[0]);
            halo.name = `${sourceMesh.name || 'XRSectionIdentity'}_ConstantGlowHalo_${layerIndex + 1}`;
            halo.position.set(0, 0, 0);
            halo.quaternion.identity();
            halo.scale.setScalar(layer.scale);
            if (scaleOrigin === 'geometry-center' && geometryCenter) {
                // Scale exact shared geometry about its own visible center. This keeps
                // imported meshes registered even when authored pivots are elsewhere.
                halo.position.copy(geometryCenter).multiplyScalar(1 - layer.scale);
                halo.userData.jamosXRSectionIdentityGlowScaleCenter = geometryCenter.toArray();
            }
            halo.castShadow = false;
            halo.receiveShadow = false;
            halo.frustumCulled = sourceMesh.frustumCulled;
            halo.renderOrder = sourceMesh.renderOrder + 1 + layerIndex;
            halo.layers.mask = sourceMesh.layers.mask;
            halo.userData.jamosXRSectionIdentityConstantGlowHalo = true;
            halo.userData.jamosXRSectionIdentityGlowScaleOrigin = scaleOrigin;
            halo.userData.jamosXRSectionIdentityGlowLayerIndex = layerIndex;
            halo.userData.jamosXRSectionIdentityGlowLayerProfile = { ...layer };
            halo.userData.jamosXRHoverGlowShell = true;
            halo.userData.jamosXRHoverGlowExclude = true;
            halo.userData.jamosXRNoRenderedInteractionPixels = true;
            halo.userData.ignoreXRRaycast = true;
            halo.userData.jamosXRInputIgnore = true;
            halo.raycast = () => undefined;
            sourceMesh.add(halo);
            halos.push(halo);
        });
    }
    root.userData.jamosXRSectionIdentityConstantGlow = true;
    root.userData.jamosXRSectionIdentityGlowAuthority = 'exact-geometry-no-panel-static-authority';
    root.userData.jamosXRSectionIdentityGlowLayerCount = layers.length;
    return Object.freeze({
        shellCount: halos.length,
        dispose: () => {
            for (const halo of halos.splice(0)) {
                halo.parent?.remove(halo);
                const materials = Array.isArray(halo.material) ? halo.material : [halo.material];
                for (const material of materials) {
                    try {
                        material.dispose();
                    }
                    catch { }
                }
            }
        },
    });
}
