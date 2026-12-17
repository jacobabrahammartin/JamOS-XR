import * as THREE from 'three';

// PASS69.439 — persistent track-derived card surface conformance.
//
// PASS69.437 established the correct visual contract: visible Spatial Rail card
// surfaces conform to the same master track that owns card-center placement.
// PASS69.439 keeps that exact output but removes per-mesh onBeforeRender /
// onAfterRender uniform shuttling. Each card owns one persistent set of uniform
// objects. All patched materials on that card reference those same objects, so a
// frame writes five scalar values once per card and the renderer draws normally.
//
// Raycasting stays CPU-side. The low-poly hit plane is still mutated in place from
// the exact same math, but SpatialCardRailXR can defer those writes while its
// interaction lease is closed and flush them once before interaction re-opens.

const DEFAULT_HORIZONTAL_SEGMENTS = 12;
const HIT_EPSILON = 1e-5;

const clamp01 = (value) => Math.max(0, Math.min(1, Number(value) || 0));
const lerp = (a, b, t) => a + (b - a) * t;

export function createSpatialCardSurfaceConformanceState() {
    const uniforms = {
        railRadius: { value: 1.34 },
        railCurvature: { value: 0.45 },
        trackPosition: { value: 0 },
        cardWorldScale: { value: 1 },
        surfaceMorph: { value: 0 },
    };
    return {
        railRadius: 1.34,
        railCurvature: 0.45,
        trackPosition: 0,
        surfaceMorph: 0,
        cardWorldScale: 1,
        uniforms,
        materialCount: 0,
        meshCount: 0,
        lastHitTrackPosition: Number.NaN,
        lastHitRadius: Number.NaN,
        lastHitCurvature: Number.NaN,
        lastHitSurfaceMorph: Number.NaN,
        lastHitScale: Number.NaN,
    };
}

export function createSpatialCardHitSurfaceGeometry(width, height, horizontalSegments = 8) {
    const geometry = new THREE.PlaneGeometry(
        Math.max(0.001, Number(width) || 0.44),
        Math.max(0.001, Number(height) || 0.275),
        Math.max(2, Math.floor(Number(horizontalSegments) || 8)),
        1,
    );
    geometry.computeBoundingSphere();
    if (geometry.boundingSphere)
        geometry.boundingSphere.radius *= 1.12;
    return geometry;
}

function ensurePlaneHorizontalSegments(mesh, minimumSegments = DEFAULT_HORIZONTAL_SEGMENTS) {
    const geometry = mesh?.geometry;
    if (!geometry || geometry.type !== 'PlaneGeometry')
        return;
    const width = Number(geometry.parameters?.width);
    const height = Number(geometry.parameters?.height);
    const widthSegments = Number(geometry.parameters?.widthSegments) || 1;
    const heightSegments = Number(geometry.parameters?.heightSegments) || 1;
    if (!Number.isFinite(width) || !Number.isFinite(height) || widthSegments >= minimumSegments)
        return;
    const replacement = new THREE.PlaneGeometry(width, height, minimumSegments, Math.max(1, heightSegments));
    replacement.name = geometry.name;
    replacement.userData = { ...(geometry.userData ?? {}) };
    mesh.geometry = replacement;
    geometry.dispose();
}

function computeCardLocalXOffset(mesh, cardSurfaceRoot) {
    let offset = 0;
    let node = mesh;
    while (node && node !== cardSurfaceRoot) {
        offset += Number(node.position?.x) || 0;
        node = node.parent;
    }
    return offset;
}

function installMaterialPatch(material, state, meshCardLocalXOffset) {
    if (!material || material.isShaderMaterial || material.isRawShaderMaterial)
        return false;
    if (!state?.uniforms)
        return false;

    material.userData = material.userData ?? {};
    if (material.userData.jamosSpatialSurfacePatchInstalled) {
        // All current Spatial card shell/content materials are card-owned. Keep a
        // diagnostic owner marker so an accidental cross-card material share is
        // detectable rather than silently receiving another card's uniforms.
        const owner = material.userData.jamosSpatialSurfaceState;
        if (owner && owner !== state)
            return false;
        material.userData.jamosSpatialSurfaceMeshOffsetUniform.value = Number(meshCardLocalXOffset) || 0;
        return true;
    }

    material.userData.jamosSpatialSurfacePatchInstalled = true;
    material.userData.jamosSpatialSurfaceState = state;
    material.userData.jamosSpatialSurfaceMeshOffsetUniform = { value: Number(meshCardLocalXOffset) || 0 };

    const previousOnBeforeCompile = material.onBeforeCompile;
    const previousProgramCacheKey = material.customProgramCacheKey;
    material.onBeforeCompile = function onBeforeCompile(shader, renderer) {
        if (typeof previousOnBeforeCompile === 'function')
            previousOnBeforeCompile.call(this, shader, renderer);
        const ownedState = this.userData.jamosSpatialSurfaceState;
        const shared = ownedState?.uniforms;
        if (!shared)
            return;
        shader.uniforms.jamosRailRadius = shared.railRadius;
        shader.uniforms.jamosRailCurvature = shared.railCurvature;
        shader.uniforms.jamosTrackPosition = shared.trackPosition;
        shader.uniforms.jamosCardWorldScale = shared.cardWorldScale;
        shader.uniforms.jamosSurfaceMorph = shared.surfaceMorph;
        shader.uniforms.jamosMeshCardLocalXOffset = this.userData.jamosSpatialSurfaceMeshOffsetUniform;
        shader.vertexShader = `
            uniform float jamosRailRadius;
            uniform float jamosRailCurvature;
            uniform float jamosTrackPosition;
            uniform float jamosCardWorldScale;
            uniform float jamosSurfaceMorph;
            uniform float jamosMeshCardLocalXOffset;

            vec2 jamosSpatialSampleRail(float t) {
                float safeRadius = max(jamosRailRadius, 0.0001);
                float curvedX = sin(t) * safeRadius;
                float curvedZ = safeRadius - cos(t) * safeRadius;
                float flatX = t * safeRadius;
                float x = mix(flatX, curvedX, clamp(jamosRailCurvature, 0.0, 1.0));
                float z = curvedZ * clamp(jamosRailCurvature, 0.0, 1.0);
                return vec2(x, z);
            }
        ` + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            float jamosMorph = clamp(jamosSurfaceMorph, 0.0, 1.0);
            if (jamosMorph > 0.0001) {
                float jamosSafeScale = max(jamosCardWorldScale, 0.0001);
                float jamosCardLocalX = transformed.x + jamosMeshCardLocalXOffset;
                float jamosLocalWorldX = jamosCardLocalX * jamosSafeScale;
                float jamosVertexTrackPosition = jamosTrackPosition + jamosLocalWorldX / max(jamosRailRadius, 0.0001);
                vec2 jamosCenterPoint = jamosSpatialSampleRail(jamosTrackPosition);
                vec2 jamosVertexPoint = jamosSpatialSampleRail(jamosVertexTrackPosition);
                vec2 jamosCurveOffset = (jamosVertexPoint - jamosCenterPoint) / jamosSafeScale;
                transformed.x += (jamosCurveOffset.x - jamosCardLocalX) * jamosMorph;
                transformed.z += jamosCurveOffset.y * jamosMorph;
            }`
        );
    };
    material.customProgramCacheKey = function customProgramCacheKey() {
        const previous = typeof previousProgramCacheKey === 'function'
            ? previousProgramCacheKey.call(this)
            : '';
        return `${previous}|jamos-spatial-surface-conformance-v2-persistent-uniforms`;
    };
    material.needsUpdate = true;
    return true;
}

function bindMeshToState(mesh, state, cardSurfaceRoot) {
    if (!mesh?.isMesh || !mesh.geometry || !mesh.material)
        return false;
    ensurePlaneHorizontalSegments(mesh);
    const localXOffset = computeCardLocalXOffset(mesh, cardSurfaceRoot);
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    let patched = false;
    for (const material of materials) {
        if (installMaterialPatch(material, state, localXOffset)) {
            patched = true;
            state.materialCount += 1;
        }
    }
    if (!patched)
        return false;
    state.meshCount += 1;
    mesh.userData = mesh.userData ?? {};
    mesh.userData.jamosSpatialSurfaceConformanceState = state;
    mesh.userData.jamosSpatialSurfaceCardLocalXOffset = localXOffset;
    return true;
}

export function attachSpatialCardSurfaceConformance(cardSurfaceRoot, state) {
    if (!cardSurfaceRoot || !state)
        return state;
    cardSurfaceRoot.traverse((object) => bindMeshToState(object, state, cardSurfaceRoot));
    return state;
}

export function writeSpatialCardSurfaceConformanceState(
    state,
    railRadius,
    railCurvature,
    trackPosition,
    surfaceMorph,
    cardWorldScale,
) {
    if (!state)
        return;
    const radius = Math.max(0.0001, Number(railRadius) || 1.34);
    const curvature = clamp01(railCurvature);
    const track = Number(trackPosition) || 0;
    const morph = clamp01(surfaceMorph);
    const scale = Math.max(0.0001, Number(cardWorldScale) || 1);
    state.railRadius = radius;
    state.railCurvature = curvature;
    state.trackPosition = track;
    state.surfaceMorph = morph;
    state.cardWorldScale = scale;
    if (state.uniforms) {
        state.uniforms.railRadius.value = radius;
        state.uniforms.railCurvature.value = curvature;
        state.uniforms.trackPosition.value = track;
        state.uniforms.surfaceMorph.value = morph;
        state.uniforms.cardWorldScale.value = scale;
    }
}

export function updateSpatialCardHitSurfaceConformance(geometry, basePositions, state) {
    if (!geometry?.attributes?.position || !basePositions || !state)
        return false;
    const radius = Math.max(0.0001, Number(state.railRadius) || 1.34);
    const curvature = clamp01(state.railCurvature);
    const trackPosition = Number(state.trackPosition) || 0;
    const morph = clamp01(state.surfaceMorph);
    const scale = Math.max(0.0001, Number(state.cardWorldScale) || 1);
    if (morph <= HIT_EPSILON && state.lastHitSurfaceMorph <= HIT_EPSILON)
        return false;
    if (
        Math.abs(trackPosition - state.lastHitTrackPosition) < HIT_EPSILON
        && Math.abs(radius - state.lastHitRadius) < HIT_EPSILON
        && Math.abs(curvature - state.lastHitCurvature) < HIT_EPSILON
        && Math.abs(morph - state.lastHitSurfaceMorph) < HIT_EPSILON
        && Math.abs(scale - state.lastHitScale) < HIT_EPSILON
    ) {
        return false;
    }
    const positions = geometry.attributes.position.array;
    const centerCurvedX = Math.sin(trackPosition) * radius;
    const centerCurvedZ = radius - Math.cos(trackPosition) * radius;
    const centerFlatX = trackPosition * radius;
    const centerX = lerp(centerFlatX, centerCurvedX, curvature);
    const centerZ = centerCurvedZ * curvature;
    for (let i = 0; i < positions.length; i += 3) {
        const baseX = basePositions[i];
        const baseY = basePositions[i + 1];
        const baseZ = basePositions[i + 2];
        const localWorldX = baseX * scale;
        const vertexTrackPosition = trackPosition + localWorldX / radius;
        const vertexCurvedX = Math.sin(vertexTrackPosition) * radius;
        const vertexCurvedZ = radius - Math.cos(vertexTrackPosition) * radius;
        const vertexFlatX = vertexTrackPosition * radius;
        const pointX = lerp(vertexFlatX, vertexCurvedX, curvature);
        const pointZ = vertexCurvedZ * curvature;
        const curvedLocalX = (pointX - centerX) / scale;
        const curvedLocalZ = (pointZ - centerZ) / scale;
        positions[i] = lerp(baseX, curvedLocalX, morph);
        positions[i + 1] = baseY;
        positions[i + 2] = baseZ + curvedLocalZ * morph;
    }
    geometry.attributes.position.needsUpdate = true;
    state.lastHitTrackPosition = trackPosition;
    state.lastHitRadius = radius;
    state.lastHitCurvature = curvature;
    state.lastHitSurfaceMorph = morph;
    state.lastHitScale = scale;
    return true;
}
