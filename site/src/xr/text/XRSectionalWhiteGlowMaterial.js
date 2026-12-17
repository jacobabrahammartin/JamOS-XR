import * as THREE from 'three';
/**
 * PASS69.209 — authored-glass character glow profile.
 *
 * The final glow-branch treatment intentionally avoids both of the visual
 * regressions that can occur around extruded glyphs:
 *
 * 1. Vertex-normal inflation rounds the bevel and produces a balloon/bubble
 *    silhouette around each character.
 * 2. A Fresnel/back-face rim can collapse into a hard white perimeter line.
 *
 * The core is therefore a plain unlit white MeshBasicMaterial. One exact-
 * geometry additive child is enlarged by a small, uniform local scale. This
 * preserves the authored character contour and the branch's effective 2.8
 * static glow contribution without normal expansion, rim math, outlines, or
 * frame work.
 */
export const XR_SECTIONAL_WHITE_GLOW_PROFILE = Object.freeze({
    // Retained compatibility fields now describe the deliberately neutral core.
    coreLuminance: 1,
    faceBoost: 0,
    rimStrength: 0,
    rimPower: 1,
    whiteRimMix: 0,
    emissionGain: 1,
    haloExpansion: 0,
    // Matches the final glow branch's authored static shell contract.
    haloScale: 1.022,
    haloOpacity: 0.56,
    haloIntensity: 5,
    haloRimPower: 0,
});
export const XR_SECTIONAL_WHITE_GLOW_PROGRAM_KEY = 'jamos-xr-sectional-white-glow-pass69.209-plain-core-v3';
export const XR_SECTIONAL_WHITE_HALO_PROGRAM_KEY = 'jamos-xr-sectional-white-glow-pass69.209-uniform-scale-shell-v3';
/**
 * Normalizes the shared character core without installing a Fresnel/rim
 * shader. The authored geometry remains the only visible character contour.
 */
export function configureXRSectionalWhiteGlowMaterial(material, profile = XR_SECTIONAL_WHITE_GLOW_PROFILE) {
    material.userData.jamosXRSectionalWhiteGlow = true;
    material.userData.jamosXRSectionalWhiteGlowMode = 'plain-white-core-no-fresnel-outline';
    material.userData.jamosXRSectionalWhiteGlowProfile = profile;
    material.userData.jamosXRHoverGlowExclude = true;
    material.color.setRGB(1, 1, 1);
    material.transparent = false;
    material.opacity = 1;
    material.depthTest = true;
    material.depthWrite = true;
    material.toneMapped = false;
    material.side = THREE.DoubleSide;
    material.needsUpdate = true;
    return material;
}
/**
 * Creates one shared low-cost additive shell material. The overbright color
 * and alpha reproduce the glow branch's 0.56 × 5.0 = 2.8 contribution. No
 * shader deformation or angle-dependent rim is used.
 */
export function createXRSectionalWhiteHaloMaterial(profile = XR_SECTIONAL_WHITE_GLOW_PROFILE) {
    const material = new THREE.MeshBasicMaterial({
        name: 'XRSectionalWhiteUniformScaleAdditiveGlowMaterial',
        color: new THREE.Color(0xffffff).multiplyScalar(profile.haloIntensity),
        transparent: true,
        opacity: profile.haloOpacity,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
        fog: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
    });
    material.dithering = true;
    material.userData.jamosXRSectionalWhiteGlow = true;
    material.userData.jamosXRSectionalWhiteGlowMode = 'uniform-local-scale-additive-shell';
    material.userData.jamosXRSectionalWhiteGlowProfile = profile;
    material.userData.jamosXRSectionalWhiteGlowProgramKey = XR_SECTIONAL_WHITE_HALO_PROGRAM_KEY;
    return material;
}
/** Attach one non-interactive contour-faithful glow shell to a live glyph. */
export function attachXRSectionalWhiteHalo(coreMesh, haloMaterial) {
    const profile = (haloMaterial.userData.jamosXRSectionalWhiteGlowProfile
        ?? XR_SECTIONAL_WHITE_GLOW_PROFILE);
    const halo = new THREE.Mesh(coreMesh.geometry, haloMaterial);
    halo.name = `${coreMesh.name}_XRWhiteGlowHalo`;
    halo.position.set(0, 0, 0);
    halo.quaternion.identity();
    halo.scale.setScalar(profile.haloScale);
    halo.updateMatrix();
    halo.matrixAutoUpdate = false;
    halo.castShadow = false;
    halo.receiveShadow = false;
    halo.frustumCulled = coreMesh.frustumCulled;
    // Render after the opaque glyph. The shell uses the same authored geometry
    // and a uniform scale, so it cannot form an inflated bevel/bubble or a
    // Fresnel-generated white perimeter line.
    halo.renderOrder = coreMesh.renderOrder + 1;
    halo.layers.mask = coreMesh.layers.mask;
    halo.userData.jamosXRSectionalWhiteGlowHalo = true;
    halo.userData.jamosXRSectionalWhiteGlowAuthority = 'PASS69.209-single-contour-faithful-static-additive-shell';
    halo.userData.jamosXRSectionalWhiteGlowGeometryPolicy = 'shared-exact-geometry-uniform-local-scale';
    halo.userData.jamosXRSectionalWhiteGlowWhiteLinePolicy = 'no-fresnel-no-edges-no-backface-rim';
    halo.userData.jamosXRSectionalWhiteGlowEffectiveAdditiveStrength = profile.haloOpacity * profile.haloIntensity;
    halo.userData.jamosXRHoverGlowShell = true;
    halo.userData.jamosXRHoverGlowExclude = true;
    halo.userData.jamosXRNoRenderedInteractionPixels = true;
    halo.userData.ignoreXRRaycast = true;
    halo.userData.jamosXRInputIgnore = true;
    halo.raycast = () => undefined;
    coreMesh.add(halo);
    return halo;
}
