import * as THREE from "three";

// PASS69.501 — production voxel-transition material.
// Dense true-unlit cubic virtual matter only: no scan/circuit lines, Fresnel,
// PBR, reflection or transmission. The same material serves static certification
// and the short production materialize/dematerialize transition.
export const XR_HAND_VOXEL_VISUALS = Object.freeze({
    opacity: 0.88,
    intensity: 1.10,
    baseColor: 0x35eaff,
    hotColor: 0xd8fcff,
    cellFillRatio: 0.86,
    assemblyOffsetMeters: 0.0095,
    materializeLead: 0.14,
    materializeTrail: 0.18,
    dematerializeLead: 0.035,
    dematerializeTrail: 0.22,
});

const VERTEX_SHADER = /* glsl */`
attribute vec3 aVoxelCenter;
attribute vec4 aBoneIndices;
attribute vec4 aBoneWeights;
attribute float aVoxelEnergy;
attribute float aRevealCoordinate;

uniform highp sampler2D uBoneTexture;
uniform float uBoneTextureSize;
uniform mat4 uBindMatrix;
uniform mat4 uBindMatrixInverse;
uniform float uVoxelSize;
uniform float uMaterialization;
uniform float uTransitionKind;
uniform float uTransitionActive;
uniform float uAssemblyOffsetMeters;
uniform float uMaterializeLead;
uniform float uMaterializeTrail;
uniform float uDematerializeLead;
uniform float uDematerializeTrail;

varying float vVoxelEnergy;
varying float vCellAlpha;
varying float vHotMix;

mat4 readBoneMatrix(float boneIndex) {
    float j = boneIndex * 4.0;
    float size = max(4.0, uBoneTextureSize);
    float x = mod(j, size);
    float y = floor(j / size);
    float dx = 1.0 / size;
    float dy = 1.0 / size;
    y = dy * (y + 0.5);
    vec4 v1 = texture2D(uBoneTexture, vec2(dx * (x + 0.5), y));
    vec4 v2 = texture2D(uBoneTexture, vec2(dx * (x + 1.5), y));
    vec4 v3 = texture2D(uBoneTexture, vec2(dx * (x + 2.5), y));
    vec4 v4 = texture2D(uBoneTexture, vec2(dx * (x + 3.5), y));
    return mat4(v1, v2, v3, v4);
}

mat3 orthonormalRotation(mat4 transformMatrix) {
    vec3 xAxis = normalize(transformMatrix[0].xyz);
    vec3 yRaw = transformMatrix[1].xyz;
    vec3 yAxis = normalize(yRaw - xAxis * dot(xAxis, yRaw));
    vec3 zAxis = normalize(cross(xAxis, yAxis));
    return mat3(xAxis, yAxis, zAxis);
}

vec3 stableOffsetDirection(vec3 p, float seed) {
    vec3 q = p * 913.7 + vec3(seed * 17.13, seed * 31.71, seed * 47.27);
    vec3 h = vec3(
        sin(dot(q, vec3(12.9898, 78.233, 37.719))),
        sin(dot(q, vec3(39.3468, 11.135, 83.155))),
        sin(dot(q, vec3(73.156, 52.235, 9.151)))
    );
    float lenSq = max(dot(h, h), 0.000001);
    return h * inversesqrt(lenSq);
}

void main() {
    mat4 blendedBoneMatrix =
        readBoneMatrix(aBoneIndices.x) * aBoneWeights.x +
        readBoneMatrix(aBoneIndices.y) * aBoneWeights.y +
        readBoneMatrix(aBoneIndices.z) * aBoneWeights.z +
        readBoneMatrix(aBoneIndices.w) * aBoneWeights.w;
    mat4 skinMatrix = uBindMatrixInverse * blendedBoneMatrix * uBindMatrix;
    vec3 center = (skinMatrix * vec4(aVoxelCenter, 1.0)).xyz;
    mat3 rotationOnly = orthonormalRotation(skinMatrix);

    float cellAlpha = 1.0;
    float cellScale = 1.0;
    float offsetFactor = 0.0;
    float hotMix = 0.08;

    if (uTransitionActive > 0.5 && uTransitionKind > 0.5) {
        // Materialization: cells seed just ahead of the wrist->finger surface
        // reveal, converge onto their certified lattice position, then hand off
        // to the normal holographic hand behind the moving front.
        float delta = uMaterialization - aRevealCoordinate;
        float enter = smoothstep(-uMaterializeLead, -0.018, delta);
        float exit = smoothstep(0.030, uMaterializeTrail, delta);
        float convergence = smoothstep(-uMaterializeLead, 0.020, delta);
        cellAlpha = enter * (1.0 - exit);
        cellScale = mix(0.52, 1.0, convergence) * mix(1.0, 0.56, exit);
        offsetFactor = (1.0 - convergence) * enter;
        hotMix = 1.0 - smoothstep(0.0, 0.085, abs(delta));
    }
    else if (uTransitionActive > 0.5 && uTransitionKind < -0.5) {
        // Dematerialization is intentionally not a literal movie reverse. Cells
        // emerge from the retreating surface, loosen a few millimeters, then
        // shrink/dim as that surface region ceases to exist.
        float delta = aRevealCoordinate - uMaterialization;
        float emerge = smoothstep(-uDematerializeLead, 0.035, delta);
        float release = smoothstep(-0.015, 0.145, delta);
        float exit = smoothstep(0.075, uDematerializeTrail, delta);
        cellAlpha = emerge * (1.0 - exit);
        cellScale = mix(1.0, 0.46, release);
        offsetFactor = release * (1.0 - exit);
        hotMix = 1.0 - smoothstep(0.0, 0.090, abs(delta));
    }

    vec3 offsetDirection = stableOffsetDirection(aVoxelCenter, aVoxelEnergy);
    vec3 transitionOffset = offsetDirection * (uAssemblyOffsetMeters * offsetFactor);
    vec3 cubeOffset = rotationOnly * (position * uVoxelSize * cellScale);
    vec3 localPosition = center + cubeOffset + transitionOffset;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(localPosition, 1.0);
    vVoxelEnergy = aVoxelEnergy;
    vCellAlpha = clamp(cellAlpha, 0.0, 1.0);
    vHotMix = clamp(hotMix, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */`
uniform vec3 uBaseColor;
uniform vec3 uHotColor;
uniform float uOpacity;
uniform float uIntensity;
uniform float uStaticHotMix;

varying float vVoxelEnergy;
varying float vCellAlpha;
varying float vHotMix;

void main() {
    float alpha = clamp(uOpacity * vCellAlpha, 0.0, 1.0);
    if (alpha <= 0.012)
        discard;

    float cellVariation = mix(0.95, 1.055, clamp(vVoxelEnergy, 0.0, 1.0));
    float hotMix = max(clamp(uStaticHotMix, 0.0, 1.0), vHotMix);
    vec3 virtualMatter = mix(uBaseColor, uHotColor, hotMix);
    gl_FragColor = vec4(virtualMatter * uIntensity * cellVariation, alpha);
    #include <colorspace_fragment>
}
`;

export function createXRHandVoxelMaterial({ voxelSizeMeters = 0.00325 } = {}) {
    const material = new THREE.ShaderMaterial({
        name: "JamOSXRHandVoxelMaterial",
        uniforms: {
            uBoneTexture: { value: null },
            uBoneTextureSize: { value: 4 },
            uBindMatrix: { value: new THREE.Matrix4() },
            uBindMatrixInverse: { value: new THREE.Matrix4() },
            uVoxelSize: { value: Math.max(0.0005, Number(voxelSizeMeters) || 0.00325) * XR_HAND_VOXEL_VISUALS.cellFillRatio },
            uBaseColor: { value: new THREE.Color(XR_HAND_VOXEL_VISUALS.baseColor) },
            uHotColor: { value: new THREE.Color(XR_HAND_VOXEL_VISUALS.hotColor) },
            uOpacity: { value: XR_HAND_VOXEL_VISUALS.opacity },
            uIntensity: { value: XR_HAND_VOXEL_VISUALS.intensity },
            uStaticHotMix: { value: 0.08 },
            uMaterialization: { value: 1 },
            uTransitionKind: { value: 0 },
            uTransitionActive: { value: 0 },
            uAssemblyOffsetMeters: { value: XR_HAND_VOXEL_VISUALS.assemblyOffsetMeters },
            uMaterializeLead: { value: XR_HAND_VOXEL_VISUALS.materializeLead },
            uMaterializeTrail: { value: XR_HAND_VOXEL_VISUALS.materializeTrail },
            uDematerializeLead: { value: XR_HAND_VOXEL_VISUALS.dematerializeLead },
            uDematerializeTrail: { value: XR_HAND_VOXEL_VISUALS.dematerializeTrail },
        },
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        depthTest: true,
        // The voxel surface must obey scene/controller depth, but it must not
        // become an invisible depth mask over the normal hand while fading.
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.FrontSide,
        toneMapped: false,
    });
    material.userData = {
        ...(material.userData ?? {}),
        jamosXRHandVoxelMaterial: true,
        jamosXRSpatialAtmosphereExempt: true,
        jamosXRInputPresentation: true,
    };
    return material;
}
