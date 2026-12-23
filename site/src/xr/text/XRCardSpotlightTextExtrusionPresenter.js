import * as THREE from 'three';
import { createGLTFLoader } from '../../gltf/createGLTFLoader.js';
import { defaultXR3DGlowModeAuthority } from '../interaction/XR3DGlowModeAuthority.js';
import { sharedXRImmersiveCardRailTextOcclusionAuthority } from './XRImmersiveCardRailTextOcclusionAuthority.js';
const ROOT_URL = './assets/xr/text/card-spotlight-extrusion';
const FRONT_SURFACE_EPSILON = 0.00125;
const EXTRUSION_DURATION_SECONDS = 0.42;
const RETRACTION_DURATION_SECONDS = 0.26;
const SETTLE_EPSILON = 0.0001;
const AUTHORED_SIDEWALL_UV_START = 0.82;
const AUTHORED_SIDEWALL_REVEAL_START = 0.06;
const AUTHORED_SIDEWALL_REVEAL_END = 0.32;
const AUTHORED_SIDEWALL_BRIGHTNESS = 0.10;
const AUTHORED_SIDEWALL_OPACITY = 0.58;
/**
 * PASS69.192 authored card text pairs. Keys are semantic route + normalized
 * card label. There is no generic fallback: a missing pair fails closed. The
 * actual Projects route is intentionally deferred for a later pass; the Home
 * card labelled Projects is still covered because it is part of the Home rail.
 */
const AUTHORED_TEXT_ASSETS = Object.freeze({
    'home|about-me': { title: `${ROOT_URL}/home/about-me/title.glb`, subtitle: `${ROOT_URL}/home/about-me/subtitle.glb` },
    'home|projects': { title: `${ROOT_URL}/home/projects/title.glb` },
    'home|skills': { title: `${ROOT_URL}/home/skills/title.glb`, subtitle: `${ROOT_URL}/home/skills/subtitle.glb` },
    'home|contact': { title: `${ROOT_URL}/home/contact/title.glb`, subtitle: `${ROOT_URL}/home/contact/subtitle.glb` },
    'home|settings': { title: `${ROOT_URL}/home/settings/title.glb`, subtitle: `${ROOT_URL}/home/settings/subtitle.glb` },
    'about|who-i-am': { title: `${ROOT_URL}/about/who-i-am/title.glb`, subtitle: `${ROOT_URL}/about/who-i-am/subtitle.glb` },
    'about|how-i-work': { title: `${ROOT_URL}/about/how-i-work/title.glb`, subtitle: `${ROOT_URL}/about/how-i-work/subtitle.glb` },
    'about|pipeline': { title: `${ROOT_URL}/about/pipeline/title.glb`, subtitle: `${ROOT_URL}/about/pipeline/subtitle.glb` },
    'about|xr-stack': { title: `${ROOT_URL}/about/xr-stack/title.glb`, subtitle: `${ROOT_URL}/about/xr-stack/subtitle.glb` },
    'skills|unity-c-sharp': { title: `${ROOT_URL}/skills/unity-csharp/title.glb`, subtitle: `${ROOT_URL}/skills/unity-csharp/subtitle.glb` },
    'skills|three-js-typescript': { title: `${ROOT_URL}/skills/three-js-typescript/title.glb`, subtitle: `${ROOT_URL}/skills/three-js-typescript/subtitle.glb` },
    'skills|shaders': { title: `${ROOT_URL}/skills/shaders/title.glb`, subtitle: `${ROOT_URL}/skills/shaders/subtitle.glb` },
    'skills|ux-systems': { title: `${ROOT_URL}/skills/ux-systems/title.glb`, subtitle: `${ROOT_URL}/skills/ux-systems/subtitle.glb` },
    'skills|3d-modeling-blender': { title: `${ROOT_URL}/skills/3d-modeling-blender/title.glb`, subtitle: `${ROOT_URL}/skills/3d-modeling-blender/subtitle.glb` },
    'skills|3d-modeling-nomad-sculpt': { title: `${ROOT_URL}/skills/3d-modeling-nomad-sculpt/title.glb`, subtitle: `${ROOT_URL}/skills/3d-modeling-nomad-sculpt/subtitle.glb` },
    'contact|email': { title: `${ROOT_URL}/contact/email/title.glb`, subtitle: `${ROOT_URL}/contact/email/subtitle.glb` },
    'contact|linkedin': { title: `${ROOT_URL}/contact/linkedin/title.glb`, subtitle: `${ROOT_URL}/contact/linkedin/subtitle.glb` },
    'contact|github': { title: `${ROOT_URL}/contact/github/title.glb`, subtitle: `${ROOT_URL}/contact/github/subtitle.glb` },
    'contact|portfolio-ver-1-5': { title: `${ROOT_URL}/contact/portfolio-ver-1-5/title.glb`, subtitle: `${ROOT_URL}/contact/portfolio-ver-1-5/subtitle.glb` },
    'settings|os-settings': { title: `${ROOT_URL}/settings/os-settings/title.glb`, subtitle: `${ROOT_URL}/settings/os-settings/subtitle.glb` },
    'settings|accessibility': { title: `${ROOT_URL}/settings/accessibility/title.glb`, subtitle: `${ROOT_URL}/settings/accessibility/subtitle.glb` },
    'settings|system-overview': { title: `${ROOT_URL}/settings/system-overview/title.glb`, subtitle: `${ROOT_URL}/settings/system-overview/subtitle.glb` },
});
/**
 * PASS69.193 one-time authored visual-core calibration. These values are
 * generated offline from each GLB's embedded source texture by isolating the
 * near-white glyph body (RGB channels >= 235), then mapping that pixel box
 * through the GLB front-face UV transform into model-local coordinates.
 * Runtime performs no texture readback, image scan, or calibration search.
 */
const AUTHORED_TEXT_CORE_BOUNDS = Object.freeze({
    "./assets/xr/text/card-spotlight-extrusion/about/how-i-work/subtitle.glb": Object.freeze({ minX: -2.687392146, maxX: 2.707348018, minY: -0.299338237, maxY: 0.279382359, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/about/how-i-work/title.glb": Object.freeze({ minX: -1.974277862, maxX: 2.029337399, minY: -0.291028997, maxY: 0.291029006, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/about/pipeline/subtitle.glb": Object.freeze({ minX: -2.680464285, maxX: 2.699627543, minY: -0.213191528, maxY: 0.203609883, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/about/pipeline/title.glb": Object.freeze({ minX: -1.253653333, maxX: 1.275733335, minY: -0.353279999, maxY: 0.345919997, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/about/who-i-am/subtitle.glb": Object.freeze({ minX: -2.705377287, maxX: 2.709688644, minY: -0.194011111, maxY: 0.181077047, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/about/who-i-am/title.glb": Object.freeze({ minX: -1.621691072, maxX: 1.615350145, minY: -0.309120005, maxY: 0.299608615, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/about/xr-stack/subtitle.glb": Object.freeze({ minX: -2.691058308, maxX: 2.713999992, minY: -0.204180881, maxY: 0.195004214, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/about/xr-stack/title.glb": Object.freeze({ minX: -1.698006419, maxX: 1.707945965, minY: -0.319722195, maxY: 0.309782637, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/contact/email/subtitle.glb": Object.freeze({ minX: -2.705404590, maxX: 2.701106883, minY: -0.143973074, maxY: 0.143973092, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/contact/email/title.glb": Object.freeze({ minX: -0.866472725, maxX: 0.858978904, minY: -0.277271271, maxY: 0.320360728, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/contact/github/subtitle.glb": Object.freeze({ minX: -2.510110188, maxX: 2.528233723, minY: -0.169908170, maxY: 0.160846415, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/contact/github/title.glb": Object.freeze({ minX: -1.295516180, maxX: 1.295516179, minY: -0.307480111, maxY: 0.329345360, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/contact/linkedin/subtitle.glb": Object.freeze({ minX: -2.538903221, maxX: 2.553494609, minY: -0.160505363, maxY: 0.155641570, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/contact/linkedin/title.glb": Object.freeze({ minX: -1.294085040, maxX: 1.318425193, minY: -0.242049342, maxY: 0.274502888, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/contact/portfolio-ver-1-5/subtitle.glb": Object.freeze({ minX: -2.560954891, maxX: 2.581360909, minY: -0.147943606, maxY: 0.158146616, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/contact/portfolio-ver-1-5/title.glb": Object.freeze({ minX: -1.943534325, maxX: 1.981982090, minY: -0.234531346, maxY: 0.257600000, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/home/about-me/subtitle.glb": Object.freeze({ minX: -2.270016860, maxX: 2.270016861, minY: -0.218139770, maxY: 0.186327708, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/home/about-me/title.glb": Object.freeze({ minX: -2.100583781, maxX: 2.088648654, minY: -0.344129728, maxY: 0.364021621, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/home/contact/subtitle.glb": Object.freeze({ minX: -2.041568357, maxX: 2.058616944, minY: -0.223762712, maxY: 0.189665536, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/home/contact/title.glb": Object.freeze({ minX: -1.578385456, maxX: 1.600242421, minY: -0.327854547, maxY: 0.340344242, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/home/projects/title.glb": Object.freeze({ minX: -1.357247313, maxX: 1.390486025, minY: -0.362855910, maxY: 0.354546236, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/home/settings/subtitle.glb": Object.freeze({ minX: -2.162762121, maxX: 2.149370407, minY: -0.220963316, maxY: 0.216499412, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/home/settings/title.glb": Object.freeze({ minX: -1.439106144, maxX: 1.450618993, minY: -0.371289385, maxY: 0.356898327, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/home/skills/subtitle.glb": Object.freeze({ minX: -2.582794972, maxX: 2.597373308, minY: -0.213815573, maxY: 0.208956128, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/home/skills/title.glb": Object.freeze({ minX: -1.147545247, maxX: 1.130810208, minY: -0.362193974, maxY: 0.378929004, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/settings/accessibility/subtitle.glb": Object.freeze({ minX: -2.523091241, maxX: 2.554049421, minY: -0.180589357, maxY: 0.196068439, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/settings/accessibility/title.glb": Object.freeze({ minX: -1.795745349, maxX: 1.812311264, minY: -0.346227667, maxY: 0.283277169, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/settings/os-settings/subtitle.glb": Object.freeze({ minX: -2.481192210, maxX: 2.500787022, minY: -0.195948053, maxY: 0.166555843, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/settings/os-settings/title.glb": Object.freeze({ minX: -1.483663387, maxX: 1.509001094, minY: -0.312498368, maxY: 0.270268852, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/settings/system-overview/subtitle.glb": Object.freeze({ minX: -2.354007411, maxX: 2.386604946, minY: -0.190928393, maxY: 0.190928396, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/settings/system-overview/title.glb": Object.freeze({ minX: -1.766164858, maxX: 1.795792973, minY: -0.248546963, maxY: 0.218918850, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/skills/3d-modeling-blender/subtitle.glb": Object.freeze({ minX: -2.681497003, maxX: 2.709356692, minY: -0.201982901, maxY: 0.201982894, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/skills/3d-modeling-blender/title.glb": Object.freeze({ minX: -2.455299832, maxX: 2.483043338, minY: -0.254315426, maxY: 0.240443674, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/skills/3d-modeling-nomad-sculpt/subtitle.glb": Object.freeze({ minX: -2.700430016, maxX: 2.707215003, minY: -0.240867489, maxY: 0.227297500, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/skills/3d-modeling-nomad-sculpt/title.glb": Object.freeze({ minX: -2.501387019, maxX: 2.505771557, minY: -0.203881680, maxY: 0.195112569, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/skills/shaders/subtitle.glb": Object.freeze({ minX: -2.684385018, maxX: 2.697077137, minY: -0.190381920, maxY: 0.177689788, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/skills/shaders/title.glb": Object.freeze({ minX: -1.458503151, maxX: 1.455550718, minY: -0.320339252, maxY: 0.320339255, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/skills/three-js-typescript/subtitle.glb": Object.freeze({ minX: -2.705681262, maxX: 2.714000050, minY: -0.137259777, maxY: 0.137259775, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/skills/three-js-typescript/title.glb": Object.freeze({ minX: -2.493049179, maxX: 2.488445209, minY: -0.278540120, maxY: 0.232500434, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/skills/unity-csharp/subtitle.glb": Object.freeze({ minX: -2.704333038, maxX: 2.699499564, minY: -0.166755130, maxY: 0.166755119, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/skills/unity-csharp/title.glb": Object.freeze({ minX: -1.657310030, maxX: 1.687321680, minY: -0.368476370, maxY: 0.351803238, frontZ: 0.079999998 }),
    "./assets/xr/text/card-spotlight-extrusion/skills/ux-systems/subtitle.glb": Object.freeze({ minX: -2.681718060, maxX: 2.704776554, minY: -0.205221741, maxY: 0.195998297, frontZ: 0.055000000 }),
    "./assets/xr/text/card-spotlight-extrusion/skills/ux-systems/title.glb": Object.freeze({ minX: -1.908951577, maxX: 1.937875085, minY: -0.334428077, maxY: 0.301889129, frontZ: 0.079999998 }),
});
function normalizeSemanticKey(value) {
    return String(value ?? '')
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/&/g, ' and ')
        .replace(/#/g, ' sharp ')
        .replace(/\+/g, ' plus ')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}
function normalizeSectionKey(value) {
    const key = normalizeSemanticKey(value);
    if (key === 'about-me')
        return 'about';
    if (key === 'settings-system-config')
        return 'settings';
    return key || 'home';
}
function isDeferredProjectsSection(sectionKey) {
    return sectionKey === 'projects' || sectionKey.startsWith('projects-');
}
function smoothStep01(value) {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
}
function smootherStepRange(edge0, edge1, value) {
    const t = THREE.MathUtils.clamp((value - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1);
    return t * t * t * (t * (t * 6 - 15) + 10);
}
function moveToward(current, target, maxDelta) {
    if (Math.abs(target - current) <= maxDelta)
        return target;
    return current + Math.sign(target - current) * maxDelta;
}
function readTextureFromTarget(target) {
    const materials = Array.isArray(target.material) ? target.material : [target.material];
    for (const material of materials) {
        const texture = material.map;
        if (texture)
            return texture;
    }
    return null;
}
function readVisibleBoundsMetadata(target) {
    const texture = readTextureFromTarget(target);
    const raw = texture?.userData?.jamosXRTextVisibleBoundsPx;
    if (!raw)
        return null;
    const canvasWidth = Number(raw.canvasWidth);
    const canvasHeight = Number(raw.canvasHeight);
    const left = Number(raw.left);
    const right = Number(raw.right);
    const top = Number(raw.top);
    const bottom = Number(raw.bottom);
    if (![canvasWidth, canvasHeight, left, right, top, bottom].every(Number.isFinite))
        return null;
    if (!(canvasWidth > 0) || !(canvasHeight > 0) || !(right > left) || !(bottom > top))
        return null;
    return { canvasWidth, canvasHeight, left, right, top, bottom };
}
function resolveTargetLayout(target) {
    const metadata = readVisibleBoundsMetadata(target);
    if (!metadata)
        return null;
    target.geometry.computeBoundingBox();
    const bounds = target.geometry.boundingBox;
    if (!bounds)
        return null;
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    if (!(size.x > 0) || !(size.y > 0))
        return null;
    const normalizedLeft = metadata.left / metadata.canvasWidth;
    const normalizedRight = metadata.right / metadata.canvasWidth;
    const normalizedTop = metadata.top / metadata.canvasHeight;
    const normalizedBottom = metadata.bottom / metadata.canvasHeight;
    const normalizedCenterX = (normalizedLeft + normalizedRight) * 0.5;
    const normalizedCenterY = (normalizedTop + normalizedBottom) * 0.5;
    return {
        centerX: center.x + (normalizedCenterX - 0.5) * size.x,
        centerY: center.y + (0.5 - normalizedCenterY) * size.y,
        width: Math.max(0.0001, (normalizedRight - normalizedLeft) * size.x),
        height: Math.max(0.0001, (normalizedBottom - normalizedTop) * size.y),
    };
}
function finiteSignatureNumber(value) {
    return Number.isFinite(value) ? value.toFixed(7) : 'nan';
}
function targetBindingSignature(target) {
    if (!target)
        return 'none';
    target.updateMatrix();
    const layout = resolveTargetLayout(target);
    const layoutSignature = layout
        ? [layout.centerX, layout.centerY, layout.width, layout.height].map(finiteSignatureNumber).join(',')
        : 'layout-unavailable';
    const matrixSignature = target.matrix.elements.map(finiteSignatureNumber).join(',');
    return `${target.uuid}|${layoutSignature}|${matrixSignature}|${target.renderOrder}`;
}
function bindingPresentationSignature(sectionKey, binding) {
    return [
        sectionKey,
        normalizeSemanticKey(binding.itemLabel),
        binding.textRoot.uuid,
        targetBindingSignature(binding.titleTarget),
        targetBindingSignature(binding.subtitleTarget),
    ].join('::');
}
function cloneMaterialForExtrusion(source, geometry, progressUniform) {
    const material = source.clone();
    geometry.computeBoundingBox();
    const rawFrontZ = geometry.boundingBox?.max.z;
    if (typeof rawFrontZ !== 'number' || !Number.isFinite(rawFrontZ))
        return material;
    const frontZ = rawFrontZ;
    material.depthTest = true;
    material.depthWrite = false;
    material.toneMapped = false;
    material.transparent = true;
    // The authored GLBs are exported double-sided. Rendering their rear cap can
    // expose the same bright atlas pixels around the silhouette at oblique card
    // angles, so the camera presentation uses the correctly wound front/side
    // surfaces only. This does not modify geometry or alignment.
    material.side = THREE.FrontSide;
    material.userData = {
        ...(material.userData ?? {}),
        jamosXRSpotlightTextExtrusionMaterial: true,
        jamosXRSpotlightTextExtrusionFrontZ: frontZ,
        jamosXRSpotlightTextExtrusionUniform: progressUniform,
        jamosXRSpotlightTextCameraCleanSidewall: true,
        jamosXRSpotlightTextAuthoredSidewallUvStart: AUTHORED_SIDEWALL_UV_START,
    };
    const previousOnBeforeCompile = material.onBeforeCompile.bind(material);
    const previousCacheKey = material.customProgramCacheKey.bind(material);
    material.onBeforeCompile = (shader, renderer) => {
        previousOnBeforeCompile(shader, renderer);
        shader.uniforms.jamosXRCardTextExtrusionProgress = progressUniform;
        if (!shader.vertexShader.includes('jamosXRCardTextExtrusionProgress')) {
            shader.vertexShader = `uniform float jamosXRCardTextExtrusionProgress;\nvarying float jamosXRCardTextAtlasV;\n${shader.vertexShader}`;
            shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\n  jamosXRCardTextAtlasV = uv.y;\n#else\n  jamosXRCardTextAtlasV = 0.0;\n#endif`);
            shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed.z = mix(${frontZ.toFixed(9)}, transformed.z, smoothstep(0.0, 1.0, jamosXRCardTextExtrusionProgress));`);
        }
        if (!shader.fragmentShader.includes('jamosXRCardTextAtlasV')) {
            shader.fragmentShader = `uniform float jamosXRCardTextExtrusionProgress;\nvarying float jamosXRCardTextAtlasV;\n${shader.fragmentShader}`;
            shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n// The UV band above ${AUTHORED_SIDEWALL_UV_START.toFixed(2)} is the opaque pale sidewall strip baked into every supplied GLB atlas.\n// Fully remove it while the mesh is flat so collapsed side triangles cannot rasterize as a white perimeter.\n// As authored depth returns, reveal a subdued sidewall that communicates thickness without resembling a bounds outline.\nif (jamosXRCardTextAtlasV >= ${AUTHORED_SIDEWALL_UV_START.toFixed(4)}) {\n  float jamosXRSidewallReveal = smoothstep(${AUTHORED_SIDEWALL_REVEAL_START.toFixed(4)}, ${AUTHORED_SIDEWALL_REVEAL_END.toFixed(4)}, jamosXRCardTextExtrusionProgress);\n  diffuseColor.rgb *= ${AUTHORED_SIDEWALL_BRIGHTNESS.toFixed(4)};\n  diffuseColor.a *= jamosXRSidewallReveal * ${AUTHORED_SIDEWALL_OPACITY.toFixed(4)};\n  if (diffuseColor.a <= 0.001) discard;\n}`);
        }
    };
    material.customProgramCacheKey = () => `${previousCacheKey()}|jamos-xr-card-text-extrusion-camera-clean-sidewall:${frontZ.toFixed(7)}`;
    material.needsUpdate = true;
    return material;
}
function markPresentationSubtree(root) {
    root.traverse((object) => {
        object.frustumCulled = true;
        object.userData = {
            ...(object.userData ?? {}),
            jamosXRSpotlightCardTextExtrusion: true,
            jamosXRHoverGlowExclude: true,
            ignoreXRRaycast: true,
            jamosXRInputActive: false,
        };
    });
}
/**
 * PASS69.195 finite spotlight text extrusion presenter with exact visual-core registration.
 *
 * - Event-driven by the existing card-index settlement callbacks.
 * - One new runtime owner for the supplied non-Projects authored pair GLBs.
 * - No raycast, hover, timer, bounds polling, camera-visible bounds helper, or settled frame work.
 * - The front face is fixed on the generated 2D text surface; only back-facing
 *   vertex depth is restored, so this is not Object3D scale.z animation.
 */
export class XRCardSpotlightTextExtrusionPresenter {
    loader = createGLTFLoader();
    records = new Map();
    activeRecords = new Set();
    prototypeCache = new Map();
    immutableResourceLeases = new WeakMap();
    activeGeometryLeaseCount = 0;
    activeTextureLeaseCount = 0;
    deferredImmutableResourceDisposals = 0;
    maxCachedCardPairs;
    usageSerial = 0;
    activeSectionKey = 'home';
    activeRecordKey = null;
    glowEnabled = defaultXR3DGlowModeAuthority.isScopeEnabled('immersive-card-rail');
    unsubscribeGlowMode;
    disposed = false;
    routePresentationKind = 'idle';
    routePresentationProgress = 1;
    routePresentationIndex = -1;
    constructor(options = {}) {
        this.maxCachedCardPairs = THREE.MathUtils.clamp(Math.trunc(options.maxCachedCardPairs ?? 6), 1, 12);
        this.unsubscribeGlowMode = defaultXR3DGlowModeAuthority.subscribe((snapshot) => this.handleGlowModeChanged(snapshot), false);
    }
    bindCard(binding) {
        if (this.disposed)
            return;
        const sectionKey = normalizeSectionKey(binding.sectionKey);
        if (isDeferredProjectsSection(sectionKey)) {
            binding.cardRoot.userData.jamosXRSpotlightTextExtrusionBinding = {
                authority: 'PASS69.192-projects-route-explicitly-deferred',
                sectionKey,
                index: binding.index,
                deferred: true,
            };
            return;
        }
        const key = this.recordKey(sectionKey, binding.index);
        const nextBindingSignature = bindingPresentationSignature(sectionKey, binding);
        const existing = this.records.get(key);
        if (existing && existing.itemId === binding.itemId && existing.cardRoot === binding.cardRoot) {
            const presentationBindingChanged = existing.bindingSignature !== nextBindingSignature;
            if (presentationBindingChanged) {
                // A card can be rebound while an authored GLB pair is still loading or
                // after its generated canvas targets have been rebuilt. Invalidate the
                // old async work and presentation before swapping target references so
                // a layout measured from one target can never be applied to another.
                existing.loadRevision++;
                this.releasePresentation(existing, 'card-text-binding-layout-changed');
            }
            existing.itemLabel = binding.itemLabel;
            existing.textRoot = binding.textRoot;
            existing.titleTarget = binding.titleTarget;
            existing.subtitleTarget = binding.subtitleTarget;
            existing.bindingSignature = nextBindingSignature;
            existing.surfaceReady = binding.textRoot.visible;
            existing.requestFiniteFrameWork = binding.requestFiniteFrameWork ?? existing.requestFiniteFrameWork;
            this.writeRecordDiagnostics(existing);
            if (this.glowEnabled && this.activeRecordKey === key)
                void this.ensurePresentation(existing, 'rebind-active-card');
            return;
        }
        if (existing)
            this.disposeRecord(existing);
        const record = {
            key,
            sectionKey,
            index: binding.index,
            itemId: String(binding.itemId || `${sectionKey}-${binding.index}`),
            itemLabel: String(binding.itemLabel ?? ''),
            cardRoot: binding.cardRoot,
            textRoot: binding.textRoot,
            titleTarget: binding.titleTarget,
            subtitleTarget: binding.subtitleTarget,
            bindingSignature: nextBindingSignature,
            requestFiniteFrameWork: binding.requestFiniteFrameWork ?? (() => { }),
            presentationRoot: null,
            progressUniform: { value: 0 },
            progress: 0,
            targetProgress: 0,
            state: 'unloaded',
            loadRevision: 0,
            surfaceReady: binding.textRoot.visible,
            assetMode: 'none',
            assetIdentity: null,
            failure: null,
            generatedTargetsSuppressed: false,
            suppressedTitleVisibility: true,
            suppressedSubtitleVisibility: null,
            prototypeUrls: [],
            lastUsedSerial: ++this.usageSerial,
            routeDepthMultiplier: 1,
            routeMaterials: [],
        };
        this.records.set(key, record);
        binding.cardRoot.userData.jamosXRSpotlightTextExtrusionBinding = {
            authority: 'PASS69.195-existing-spotlight-index-event-core-registration-camera-clean-atlas-sidewall',
            sectionKey,
            index: binding.index,
            itemId: record.itemId,
            itemLabel: record.itemLabel,
            surfaceReady: record.surfaceReady,
        };
        if (this.glowEnabled && this.activeRecordKey === key)
            void this.ensurePresentation(record, 'bind-current-spotlight-card');
    }
    setActiveSection(sectionKey, reason = 'section-boundary') {
        if (this.disposed)
            return;
        const normalized = normalizeSectionKey(sectionKey);
        if (normalized === this.activeSectionKey)
            return;
        this.activeSectionKey = normalized;
        this.activeRecordKey = null;
        for (const record of this.records.values()) {
            this.restoreGeneratedTargets(record);
            if (record.presentationRoot)
                record.presentationRoot.visible = false;
            record.progress = 0;
            record.targetProgress = 0;
            record.progressUniform.value = 0;
            if (record.state !== 'loading' && record.state !== 'failed')
                record.state = 'flat';
        }
        this.activeRecords.clear();
        void reason;
    }
    activateCard(sectionKey, index, reason = 'spotlight-indexed') {
        if (this.disposed)
            return;
        const normalizedSection = normalizeSectionKey(sectionKey);
        this.activeSectionKey = normalizedSection;
        const nextKey = this.recordKey(normalizedSection, index);
        if (this.activeRecordKey && this.activeRecordKey !== nextKey) {
            const previous = this.records.get(this.activeRecordKey);
            if (previous)
                this.setTarget(previous, 0, `${reason}:previous-card-retract`);
        }
        if (isDeferredProjectsSection(normalizedSection)) {
            this.activeRecordKey = null;
            return;
        }
        this.activeRecordKey = nextKey;
        const record = this.records.get(nextKey);
        if (record)
            record.lastUsedSerial = ++this.usageSerial;
        if (!this.glowEnabled) {
            if (record)
                this.setTarget(record, 0, `${reason}:glow-mode-disabled`);
            return;
        }
        if (record)
            void this.ensurePresentation(record, reason);
    }
    notifyCardSurfaceCommitted(sectionKey, index, reason = 'authored-glass-surface-committed') {
        if (this.disposed)
            return;
        const normalizedSection = normalizeSectionKey(sectionKey);
        if (isDeferredProjectsSection(normalizedSection))
            return;
        const key = this.recordKey(normalizedSection, index);
        const record = this.records.get(key);
        if (!record)
            return;
        record.surfaceReady = true;
        record.cardRoot.userData.jamosXRSpotlightTextExtrusionSurfaceCommit = { reason, committed: true };
        if (this.glowEnabled && this.activeRecordKey === key) {
            record.progress = 0;
            record.progressUniform.value = 0;
            void this.ensurePresentation(record, `${reason}:active-card-restart-from-flat`);
        }
    }
    /** Synchronize the spotlit authored 3D title with the advanced deck handoff. */
    setRoutePresentation(kind, progress, index, reason = 'route-presentation') {
        if (this.disposed)
            return;
        const nextIndex = Math.trunc(index);
        const ownershipChanged = kind !== this.routePresentationKind || nextIndex !== this.routePresentationIndex;
        this.routePresentationKind = kind;
        this.routePresentationProgress = THREE.MathUtils.clamp(Number.isFinite(progress) ? progress : 0, 0, 1);
        this.routePresentationIndex = nextIndex;
        for (const record of this.records.values()) {
            if (record.sectionKey !== this.activeSectionKey || record.index !== this.routePresentationIndex)
                continue;
            this.applyRoutePresentationToRecord(record);
            if (ownershipChanged) {
                record.requestFiniteFrameWork(`advanced-route-spotlight-text:${reason}`);
                record.cardRoot.userData.jamosXRAdvancedRouteSpotlight3DText = {
                    kind,
                    reason,
                    policy: 'extrusion-depth-first-then-PS2-bloom-dissolve-and-reverse-on-entry',
                };
            }
        }
    }
    applyRoutePresentationToRecord(record) {
        const p = this.routePresentationProgress;
        let opacity = 1;
        let scale = 1;
        let depth = 1;
        if (this.routePresentationKind === 'stacking-out' || this.routePresentationKind === 'holding-stack') {
            const q = this.routePresentationKind === 'holding-stack' ? 1 : p;
            depth = 1 - smootherStepRange(0.08, 0.48, q);
            opacity = 1 - smootherStepRange(0.30, 0.92, q);
            const bloom = smootherStepRange(0.08, 0.42, q) * (1 - smootherStepRange(0.70, 1, q));
            scale = 1 + bloom * 0.085 - q * 0.06;
        }
        else if (this.routePresentationKind === 'unstacking-in') {
            opacity = smootherStepRange(0.04, 0.70, p);
            depth = smootherStepRange(0.42, 0.88, p);
            const bloom = smootherStepRange(0.02, 0.30, p) * (1 - smootherStepRange(0.62, 0.98, p));
            scale = 0.94 + smootherStepRange(0.18, 0.92, p) * 0.06 + bloom * 0.075;
        }
        record.routeDepthMultiplier = THREE.MathUtils.clamp(depth, 0, 1);
        record.progressUniform.value = smoothStep01(record.progress) * record.routeDepthMultiplier;
        if (!record.presentationRoot)
            return;
        record.presentationRoot.scale.setScalar(Math.max(0.001, scale));
        for (const routeMaterial of record.routeMaterials) {
            routeMaterial.material.opacity = routeMaterial.baseOpacity * opacity;
        }
    }
    hasActiveFrameWork() {
        return this.activeRecords.size > 0;
    }
    update(dt) {
        if (this.disposed || this.activeRecords.size === 0)
            return false;
        const safeDt = Math.max(0, Math.min(0.1, Number.isFinite(dt) ? dt : 0));
        for (const record of Array.from(this.activeRecords)) {
            const duration = record.targetProgress === 1 ? EXTRUSION_DURATION_SECONDS : RETRACTION_DURATION_SECONDS;
            record.progress = moveToward(record.progress, record.targetProgress, duration > 0 ? safeDt / duration : 1);
            record.progressUniform.value = smoothStep01(record.progress) * record.routeDepthMultiplier;
            if (record.targetProgress === 1) {
                record.state = record.progress >= 1 - SETTLE_EPSILON ? 'thick' : 'extruding';
            }
            else {
                record.state = record.progress <= SETTLE_EPSILON ? 'flat' : 'retracting';
            }
            this.writeRecordDiagnostics(record);
            if (Math.abs(record.progress - record.targetProgress) <= SETTLE_EPSILON) {
                record.progress = record.targetProgress;
                record.progressUniform.value = record.targetProgress * record.routeDepthMultiplier;
                if (record.targetProgress === 0) {
                    if (record.presentationRoot)
                        record.presentationRoot.visible = false;
                    this.restoreGeneratedTargets(record);
                }
                this.activeRecords.delete(record);
            }
        }
        return this.activeRecords.size > 0;
    }
    getReport() {
        return {
            authority: 'PASS69.194-spotlight-index-driven-core-registered-front-face-fixed-camera-clean-extrusion',
            activeSectionKey: this.activeSectionKey,
            activeRecordKey: this.activeRecordKey,
            records: Array.from(this.records.values()).map((record) => ({
                key: record.key,
                itemLabel: record.itemLabel,
                state: record.state,
                progress: Number(record.progress.toFixed(4)),
                surfaceReady: record.surfaceReady,
                assetMode: record.assetMode,
                assetIdentity: record.assetIdentity,
                failure: record.failure,
            })),
            activeFrameWork: this.hasActiveFrameWork(),
            prototypeCount: this.prototypeCache.size,
            maxCachedCardPairs: this.maxCachedCardPairs,
            cachedPresentationCount: Array.from(this.records.values()).filter((record) => record.presentationRoot !== null).length,
            immutableResourceLeasing: {
                authority: 'PASS69.509-prototype-owned-geometry-texture-final-lease-disposal',
                activeGeometryLeases: this.activeGeometryLeaseCount,
                activeTextureLeases: this.activeTextureLeaseCount,
                deferredDisposals: this.deferredImmutableResourceDisposals,
                presentationGeometryClonePolicy: 'shared-prototype-geometry',
                presentationTextureClonePolicy: 'shared-prototype-texture',
                presentationMaterialPolicy: 'private-material-and-uniform-state',
            },
            objectScaleZAnimation: false,
            vertexDepthRestoration: true,
            settledFrameWork: 0,
            raycastTargets: 0,
            timers: 0,
            cameraVisibleBoundsHelpers: 0,
            paleSidewallPerimeterCameraVisible: false,
            generated2DTextSuppressedOnlyWhileAuthored3DVisible: true,
            glowModeEnabled: this.glowEnabled,
            glowMode: defaultXR3DGlowModeAuthority.getSnapshot(),
            textOcclusion: sharedXRImmersiveCardRailTextOcclusionAuthority.getReport(),
        };
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.unsubscribeGlowMode();
        for (const record of this.records.values())
            this.disposeRecord(record);
        this.records.clear();
        this.activeRecords.clear();
        for (const entry of this.prototypeCache.values()) {
            if (entry.prototype)
                this.disposePrototype(entry.prototype);
        }
        this.prototypeCache.clear();
        this.activeRecordKey = null;
    }
    handleGlowModeChanged(snapshot) {
        const next = snapshot.effectiveImmersiveCardRailEnabled;
        if (next === this.glowEnabled || this.disposed)
            return;
        this.glowEnabled = next;
        if (!next) {
            for (const record of this.records.values())
                this.setTarget(record, 0, `glow-mode-disabled:${snapshot.reason}`);
            return;
        }
        if (!this.activeRecordKey)
            return;
        const record = this.records.get(this.activeRecordKey);
        if (record?.surfaceReady)
            void this.ensurePresentation(record, `glow-mode-enabled:${snapshot.reason}`);
    }
    async ensurePresentation(record, reason) {
        if (this.disposed || !this.glowEnabled || record.state === 'failed')
            return;
        if (record.presentationRoot) {
            if (record.surfaceReady && this.activeRecordKey === record.key)
                this.setTarget(record, 1, reason);
            return;
        }
        if (record.state === 'loading')
            return;
        const bindingSignature = record.bindingSignature;
        const titleTarget = record.titleTarget;
        const subtitleTarget = record.subtitleTarget;
        const titleLayout = resolveTargetLayout(titleTarget);
        if (!titleLayout) {
            this.failRecord(record, 'missing-deterministic-generated-title-visible-bounds');
            return;
        }
        const assetIdentity = `${record.sectionKey}|${normalizeSemanticKey(record.itemLabel)}`;
        const pair = AUTHORED_TEXT_ASSETS[assetIdentity] ?? null;
        if (!pair) {
            this.failRecord(record, `missing-authored-text-pair:${assetIdentity}`);
            return;
        }
        const revision = ++record.loadRevision;
        record.state = 'loading';
        record.failure = null;
        try {
            const subtitleLayout = pair.subtitle && subtitleTarget
                ? resolveTargetLayout(subtitleTarget)
                : null;
            const prototypeRequests = [this.loadAuthoredPrototype(pair.title)];
            if (pair.subtitle && subtitleTarget && subtitleLayout)
                prototypeRequests.push(this.loadAuthoredPrototype(pair.subtitle));
            const prototypes = await Promise.all(prototypeRequests);
            if (this.disposed
                || revision !== record.loadRevision
                || bindingSignature !== record.bindingSignature)
                return;
            const root = new THREE.Group();
            root.name = `XRCardSpotlightTextExtrusion_${record.sectionKey}_${record.index}`;
            root.visible = false;
            root.renderOrder = record.textRoot.renderOrder + 1;
            root.userData.jamosXRSpotlightTextExtrusionAuthority = 'PASS69.216-rebind-safe-authored-pair-layout';
            root.userData.jamosXRSpotlightTextExtrusionNoObjectScaleZ = true;
            root.userData.jamosXRSpotlightTextExtrusionCardKey = record.key;
            root.userData.jamosXRSpotlightTextExtrusionBindingSignature = bindingSignature;
            let prototypeIndex = 0;
            const usedUrls = [];
            const title = this.createAuthoredPartFromPrototype(prototypes[prototypeIndex++], pair.title, titleTarget, titleLayout, record.progressUniform, 'Title');
            root.add(title);
            usedUrls.push(pair.title);
            if (pair.subtitle && subtitleTarget && subtitleLayout) {
                const subtitle = this.createAuthoredPartFromPrototype(prototypes[prototypeIndex++], pair.subtitle, subtitleTarget, subtitleLayout, record.progressUniform, 'Subtitle');
                root.add(subtitle);
                usedUrls.push(pair.subtitle);
            }
            record.prototypeUrls = usedUrls;
            record.assetMode = 'authored-pair';
            record.assetIdentity = assetIdentity;
            if (this.disposed
                || revision !== record.loadRevision
                || bindingSignature !== record.bindingSignature) {
                this.disposePresentationRoot(root);
                return;
            }
            markPresentationSubtree(root);
            sharedXRImmersiveCardRailTextOcclusionAuthority.bindTextSubtree(root, 'authored-3d-spotlight-text', `${record.key}:authored-spotlight-presentation-committed`);
            root.userData.jamosXRImmersiveCardRailTextOcclusion = sharedXRImmersiveCardRailTextOcclusionAuthority.getReport();
            record.textRoot.add(root);
            record.presentationRoot = root;
            record.routeMaterials = [];
            const routeMaterialSet = new Set();
            root.traverse((object) => {
                const mesh = object;
                if (!mesh.isMesh)
                    return;
                if (Array.isArray(mesh.material)) {
                    for (const material of mesh.material) {
                        if (routeMaterialSet.has(material))
                            continue;
                        routeMaterialSet.add(material);
                        material.transparent = true;
                        record.routeMaterials.push({ material, baseOpacity: Number(material.opacity ?? 1) });
                    }
                }
                else if (mesh.material && !routeMaterialSet.has(mesh.material)) {
                    routeMaterialSet.add(mesh.material);
                    mesh.material.transparent = true;
                    record.routeMaterials.push({ material: mesh.material, baseOpacity: Number(mesh.material.opacity ?? 1) });
                }
            });
            record.state = 'flat';
            record.progress = 0;
            record.progressUniform.value = 0;
            record.lastUsedSerial = ++this.usageSerial;
            this.enforcePresentationBudget(record.key);
            this.trimPrototypeCache();
            this.writeRecordDiagnostics(record);
            if (this.glowEnabled && record.surfaceReady && this.activeRecordKey === record.key)
                this.setTarget(record, 1, `${reason}:presentation-ready`);
            if (record.index === this.routePresentationIndex && record.sectionKey === this.activeSectionKey)
                this.applyRoutePresentationToRecord(record);
        }
        catch (error) {
            if (revision !== record.loadRevision)
                return;
            this.failRecord(record, error instanceof Error ? error.message : String(error), true);
        }
    }
    createAuthoredPartFromPrototype(prototype, url, target, layout, progressUniform, role) {
        const model = prototype.clone(true);
        this.prepareModelMaterials(model, progressUniform);
        return this.alignModelToTarget(model, target, layout, role, url);
    }
    alignModelToTarget(model, target, layout, role, identity) {
        model.updateWorldMatrix(true, true);
        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        if (!(size.x > 0) || !(size.y > 0) || !(size.z >= 0)) {
            throw new Error(`invalid-text-model-bounds:${identity}`);
        }
        const core = AUTHORED_TEXT_CORE_BOUNDS[identity] ?? null;
        if (!core)
            throw new Error(`missing-authored-text-core-bounds:${identity}`);
        const coreWidth = core.maxX - core.minX;
        const coreHeight = core.maxY - core.minY;
        if (!(coreWidth > 0) || !(coreHeight > 0) || !Number.isFinite(core.frontZ)) {
            throw new Error(`invalid-authored-text-core-bounds:${identity}`);
        }
        // The generated 2D canvas metadata describes the visible white glyph body,
        // not its shadow halo. Align the corresponding white body inside the GLB's
        // embedded texture exactly in X and Y. The cyan halo remains outside that
        // body naturally, so the flat state reads as the same text becoming 3D.
        const scaleX = layout.width / coreWidth;
        const scaleY = layout.height / coreHeight;
        const depthScale = scaleY;
        const coreCenterX = (core.minX + core.maxX) * 0.5;
        const coreCenterY = (core.minY + core.maxY) * 0.5;
        const holder = new THREE.Group();
        holder.name = `XRCardSpotlightTextExtrusion_${role}`;
        target.updateMatrix();
        holder.position.set(layout.centerX, layout.centerY, FRONT_SURFACE_EPSILON).applyMatrix4(target.matrix);
        holder.quaternion.copy(target.quaternion);
        holder.scale.copy(target.scale);
        holder.renderOrder = target.renderOrder + 1;
        holder.userData.jamosXRSpotlightTextExtrusionRole = role;
        holder.userData.jamosXRSpotlightTextExtrusionTargetWidth = layout.width;
        holder.userData.jamosXRSpotlightTextExtrusionTargetHeight = layout.height;
        holder.userData.jamosXRSpotlightTextExtrusionModelWidth = size.x;
        holder.userData.jamosXRSpotlightTextExtrusionModelHeight = size.y;
        holder.userData.jamosXRSpotlightTextExtrusionCoreWidth = coreWidth;
        holder.userData.jamosXRSpotlightTextExtrusionCoreHeight = coreHeight;
        holder.userData.jamosXRSpotlightTextExtrusionScaleX = scaleX;
        holder.userData.jamosXRSpotlightTextExtrusionScaleY = scaleY;
        holder.userData.jamosXRSpotlightTextExtrusionDepthScale = depthScale;
        holder.userData.jamosXRSpotlightTextExtrusionExactCoreBoundsAuthority = 'PASS69.193-embedded-texture-white-glyph-core';
        holder.userData.jamosXRSpotlightTextExtrusionIdentity = identity;
        model.scale.set(scaleX, scaleY, depthScale);
        model.position.set(-coreCenterX * scaleX, -coreCenterY * scaleY, -core.frontZ * depthScale);
        holder.add(model);
        return holder;
    }
    prepareModelMaterials(model, progressUniform) {
        model.traverse((object) => {
            const mesh = object;
            if (!mesh.isMesh || !mesh.geometry)
                return;
            // PASS69.509 immutable-resource lease: Object3D.clone(true) already
            // preserves the prototype's immutable BufferGeometry reference. Keep
            // that geometry shared and give only material/program/uniform state a
            // private presentation instance.
            this.acquireImmutableResourceLease(mesh.geometry, 'geometry');
            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            const cloned = materials.map((material) => {
                const clonedMaterial = cloneMaterialForExtrusion(material, mesh.geometry, progressUniform);
                this.acquireMaterialTextureLeases(clonedMaterial);
                return clonedMaterial;
            });
            mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
            mesh.castShadow = false;
            mesh.receiveShadow = false;
            mesh.frustumCulled = true;
        });
    }
    loadAuthoredPrototype(url) {
        const cached = this.prototypeCache.get(url);
        if (cached) {
            cached.lastUsedSerial = ++this.usageSerial;
            return cached.promise;
        }
        const entry = {
            prototype: null,
            lastUsedSerial: ++this.usageSerial,
            promise: Promise.resolve(new THREE.Group()),
        };
        entry.promise = new Promise((resolve, reject) => {
            this.loader.load(url, (gltf) => {
                const scene = gltf.scene || new THREE.Group();
                scene.name = `XRCardSpotlightTextPrototype_${normalizeSemanticKey(url)}`;
                scene.updateWorldMatrix(true, true);
                let meshCount = 0;
                scene.traverse((object) => {
                    if (object.isMesh)
                        meshCount++;
                });
                if (meshCount === 0) {
                    reject(new Error(`authored-text-prototype-has-no-mesh:${url}`));
                    return;
                }
                markPresentationSubtree(scene);
                entry.prototype = scene;
                resolve(scene);
            }, undefined, (error) => reject(new Error(`authored-text-load-failed:${url}:${String(error?.message ?? error ?? 'unknown')}`)));
        }).catch((error) => {
            if (this.prototypeCache.get(url) === entry)
                this.prototypeCache.delete(url);
            throw error;
        });
        this.prototypeCache.set(url, entry);
        return entry.promise;
    }
    acquireMaterialTextureLeases(material) {
        const textures = new Set();
        for (const value of Object.values(material)) {
            if (value instanceof THREE.Texture)
                textures.add(value);
        }
        for (const texture of textures)
            this.acquireImmutableResourceLease(texture, 'texture');
    }
    acquireImmutableResourceLease(resource, kind) {
        if (!resource)
            return;
        const current = this.immutableResourceLeases.get(resource) ?? {
            kind,
            count: 0,
            disposePending: false,
        };
        current.count++;
        this.immutableResourceLeases.set(resource, current);
        if (kind === 'geometry')
            this.activeGeometryLeaseCount++;
        else if (kind === 'texture')
            this.activeTextureLeaseCount++;
    }
    releaseImmutableResourceLease(resource, kind) {
        if (!resource)
            return;
        const current = this.immutableResourceLeases.get(resource);
        if (!current || current.count <= 0)
            return;
        current.count--;
        if (kind === 'geometry')
            this.activeGeometryLeaseCount = Math.max(0, this.activeGeometryLeaseCount - 1);
        else if (kind === 'texture')
            this.activeTextureLeaseCount = Math.max(0, this.activeTextureLeaseCount - 1);
        if (current.count === 0 && current.disposePending) {
            try {
                resource.dispose();
            }
            catch { }
            this.deferredImmutableResourceDisposals = Math.max(0, this.deferredImmutableResourceDisposals - 1);
            this.immutableResourceLeases.delete(resource);
            return;
        }
        this.immutableResourceLeases.set(resource, current);
    }
    requestImmutableResourceDisposal(resource, kind) {
        if (!resource)
            return;
        const current = this.immutableResourceLeases.get(resource);
        if (!current || current.count <= 0) {
            try {
                resource.dispose();
            }
            catch { }
            return;
        }
        if (!current.disposePending) {
            current.disposePending = true;
            this.deferredImmutableResourceDisposals++;
        }
        current.kind = kind;
        this.immutableResourceLeases.set(resource, current);
    }
    enforcePresentationBudget(preserveKey) {
        const loaded = Array.from(this.records.values())
            .filter((record) => record.presentationRoot !== null)
            .sort((a, b) => a.lastUsedSerial - b.lastUsedSerial);
        while (loaded.length > this.maxCachedCardPairs) {
            const candidateIndex = loaded.findIndex((record) => record.key !== preserveKey && record.key !== this.activeRecordKey && !this.activeRecords.has(record));
            if (candidateIndex < 0)
                break;
            const [candidate] = loaded.splice(candidateIndex, 1);
            this.releasePresentation(candidate, 'lru-budget');
        }
    }
    trimPrototypeCache() {
        const maximumUrls = this.maxCachedCardPairs * 2;
        if (this.prototypeCache.size <= maximumUrls)
            return;
        const protectedUrls = new Set();
        for (const record of this.records.values()) {
            if (!record.presentationRoot)
                continue;
            for (const url of record.prototypeUrls)
                protectedUrls.add(url);
        }
        const candidates = Array.from(this.prototypeCache.entries())
            .filter(([url, entry]) => !protectedUrls.has(url) && entry.prototype !== null)
            .sort((a, b) => a[1].lastUsedSerial - b[1].lastUsedSerial);
        while (this.prototypeCache.size > maximumUrls && candidates.length > 0) {
            const [url, entry] = candidates.shift();
            if (this.prototypeCache.get(url) !== entry)
                continue;
            if (entry.prototype)
                this.disposePrototype(entry.prototype);
            this.prototypeCache.delete(url);
        }
    }
    releasePresentation(record, reason) {
        this.activeRecords.delete(record);
        this.restoreGeneratedTargets(record);
        if (record.presentationRoot) {
            const root = record.presentationRoot;
            if (root.parent)
                root.parent.remove(root);
            this.disposePresentationRoot(root);
        }
        record.presentationRoot = null;
        record.routeMaterials = [];
        record.prototypeUrls = [];
        record.progress = 0;
        record.targetProgress = 0;
        record.progressUniform.value = 0;
        record.state = 'unloaded';
        record.assetMode = 'none';
        record.assetIdentity = null;
        record.failure = null;
        record.cardRoot.userData.jamosXRSpotlightTextExtrusionCacheRelease = { reason, serial: ++this.usageSerial };
    }
    disposePrototype(root) {
        const geometries = new Set();
        const textures = new Set();
        root.traverse((object) => {
            const mesh = object;
            if (!mesh.isMesh)
                return;
            if (mesh.geometry)
                geometries.add(mesh.geometry);
            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const material of materials) {
                const record = material;
                for (const value of Object.values(record))
                    if (value instanceof THREE.Texture)
                        textures.add(value);
                try {
                    material.dispose();
                }
                catch { }
            }
        });
        for (const geometry of geometries)
            this.requestImmutableResourceDisposal(geometry, 'geometry');
        for (const texture of textures)
            this.requestImmutableResourceDisposal(texture, 'texture');
    }
    setTarget(record, target, reason) {
        if (target === 1 && !this.glowEnabled)
            target = 0;
        record.targetProgress = target;
        if (!record.presentationRoot)
            return;
        if (target === 1) {
            record.presentationRoot.visible = true;
            this.suppressGeneratedTargets(record);
        }
        if (Math.abs(record.progress - target) <= SETTLE_EPSILON) {
            record.progress = target;
            record.progressUniform.value = target * record.routeDepthMultiplier;
            record.state = target === 1 ? 'thick' : 'flat';
            if (target === 0) {
                record.presentationRoot.visible = false;
                this.restoreGeneratedTargets(record);
            }
            this.activeRecords.delete(record);
            this.writeRecordDiagnostics(record);
            return;
        }
        record.state = target === 1 ? 'extruding' : 'retracting';
        this.activeRecords.add(record);
        record.requestFiniteFrameWork(`spotlight-card-text-extrusion:${record.key}:${reason}`);
        if (record.index === this.routePresentationIndex && record.sectionKey === this.activeSectionKey)
            this.applyRoutePresentationToRecord(record);
        this.writeRecordDiagnostics(record);
    }
    suppressGeneratedTargets(record) {
        if (record.generatedTargetsSuppressed)
            return;
        record.suppressedTitleVisibility = record.titleTarget.visible;
        record.suppressedSubtitleVisibility = record.subtitleTarget ? record.subtitleTarget.visible : null;
        record.titleTarget.visible = false;
        if (record.subtitleTarget)
            record.subtitleTarget.visible = false;
        record.generatedTargetsSuppressed = true;
    }
    restoreGeneratedTargets(record) {
        if (!record.generatedTargetsSuppressed)
            return;
        record.titleTarget.visible = record.suppressedTitleVisibility;
        if (record.subtitleTarget && record.suppressedSubtitleVisibility != null) {
            record.subtitleTarget.visible = record.suppressedSubtitleVisibility;
        }
        record.generatedTargetsSuppressed = false;
        record.suppressedSubtitleVisibility = null;
    }
    failRecord(record, failure, retryable = false) {
        record.state = retryable ? 'unloaded' : 'failed';
        record.failure = failure;
        record.targetProgress = 0;
        record.progress = 0;
        record.progressUniform.value = 0;
        this.activeRecords.delete(record);
        if (record.presentationRoot)
            record.presentationRoot.visible = false;
        this.restoreGeneratedTargets(record);
        this.writeRecordDiagnostics(record);
    }
    writeRecordDiagnostics(record) {
        record.cardRoot.userData.jamosXRSpotlightTextExtrusion = {
            authority: 'PASS69.195-existing-card-index-core-registration-camera-clean-atlas-sidewall',
            key: record.key,
            state: record.state,
            progress: Number(record.progress.toFixed(4)),
            targetProgress: record.targetProgress,
            surfaceReady: record.surfaceReady,
            assetMode: record.assetMode,
            assetIdentity: record.assetIdentity,
            failure: record.failure,
            frontFaceFixed: true,
            objectScaleZAnimated: false,
            settledFrameWork: record.state === 'thick' || record.state === 'flat' ? 0 : 1,
            generated2DTextCameraVisible: !record.generatedTargetsSuppressed,
            bindingSignature: record.bindingSignature,
            cameraVisibleBoundsHelpers: 0,
            paleSidewallPerimeterCameraVisible: false,
        };
    }
    disposeRecord(record) {
        record.loadRevision++;
        this.releasePresentation(record, 'record-dispose');
    }
    disposePresentationRoot(root) {
        root.traverse((object) => {
            const mesh = object;
            if (!mesh.isMesh)
                return;
            if (mesh.geometry)
                this.releaseImmutableResourceLease(mesh.geometry, 'geometry');
            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const material of materials) {
                const textures = new Set();
                for (const value of Object.values(material))
                    if (value instanceof THREE.Texture)
                        textures.add(value);
                for (const texture of textures)
                    this.releaseImmutableResourceLease(texture, 'texture');
                try {
                    material.dispose();
                }
                catch { }
            }
        });
    }
    recordKey(sectionKey, index) {
        return `${normalizeSectionKey(sectionKey)}:${Math.max(0, Math.trunc(index))}`;
    }
}
