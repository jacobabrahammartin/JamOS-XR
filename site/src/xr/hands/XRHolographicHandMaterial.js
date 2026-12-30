import * as THREE from "three";

// PASS69.473 — JamOS XR holographic hand skin material.
// Presentation timing is intentionally short and gesture-like. The command
// sequence is deliberate, so the visual response can be immediate without
// creating an always-on animation that competes with hand interaction.
// Presentation only: no tracking, gesture, collision or input authority lives here.

export const XR_HOLOGRAPHIC_HAND_VISUALS = Object.freeze({
    opacity: 0.56,
    baseIntensity: 0.64,
    rimIntensity: 1.32,
    scanStrength: 0.075,
    circuitStrength: 0.10,
    noiseStrength: 0.045,
    materializeSeconds: 0.24,
    dematerializeSeconds: 0.18,
});

const VERTEX_SHADER = /* glsl */`
#include <common>
#include <skinning_pars_vertex>

varying vec2 vHandUv;
varying vec3 vViewNormal;
varying vec3 vViewPosition;
varying vec3 vWorldPosition;
varying float vBindY;

void main() {
    vHandUv = uv;
    vBindY = position.y;

    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <defaultnormal_vertex>

    #include <begin_vertex>
    #include <skinning_vertex>

    vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    vViewNormal = normalize(transformedNormal);
    vViewPosition = -mvPosition.xyz;
    vWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
}
`;

const FRAGMENT_SHADER = /* glsl */`
uniform float uTime;
uniform float uOpacity;
uniform float uMaterialization;
uniform float uBaseIntensity;
uniform float uRimIntensity;
uniform float uScanStrength;
uniform float uCircuitStrength;
uniform float uNoiseStrength;
uniform float uWristBindY;
uniform float uFingerBindY;
uniform vec3 uBaseColor;
uniform vec3 uHotColor;
uniform vec3 uIndexTipWorld;
uniform vec3 uThumbTipWorld;

varying vec2 vHandUv;
varying vec3 vViewNormal;
varying vec3 vViewPosition;
varying vec3 vWorldPosition;
varying float vBindY;

float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
}

float linePulse(float value, float frequency, float halfWidth) {
    float d = abs(fract(value * frequency) - 0.5);
    return 1.0 - smoothstep(halfWidth, halfWidth + 0.035, d);
}

void main() {
    float revealSpan = max(0.001, uWristBindY - uFingerBindY);
    float alongHand = clamp((uWristBindY - vBindY) / revealSpan, 0.0, 1.0);

    float breakup = (hash31(vWorldPosition * 42.0 + vec3(uTime * 0.08)) - 0.5) * uNoiseStrength;
    float revealEdge = uMaterialization - alongHand + breakup;
    float reveal = smoothstep(-0.018, 0.026, revealEdge);
    if (reveal <= 0.012)
        discard;

    vec3 n = normalize(vViewNormal);
    vec3 v = normalize(vViewPosition);
    float fresnel = pow(1.0 - max(dot(n, v), 0.0), 2.15);

    float scanWave = 0.5 + 0.5 * sin(vHandUv.y * 250.0 + uTime * 2.15);
    float scan = smoothstep(0.88, 1.0, scanWave) * uScanStrength;

    float verticalTrace = linePulse(vHandUv.x, 9.0, 0.030);
    float horizontalTrace = linePulse(vHandUv.y, 14.0, 0.026);
    float traceGate = step(0.54, hash31(vec3(floor(vHandUv.x * 9.0), floor(vHandUv.y * 14.0), 0.37)));
    float circuit = max(verticalTrace * 0.72, horizontalTrace * traceGate) * uCircuitStrength;

    float indexTip = 1.0 - smoothstep(0.014, 0.046, distance(vWorldPosition, uIndexTipWorld));
    float thumbTip = 1.0 - smoothstep(0.014, 0.044, distance(vWorldPosition, uThumbTipWorld));
    float tipAccent = max(indexTip, thumbTip);

    float materializeEdge = 1.0 - smoothstep(0.0, 0.055, abs(revealEdge));
    vec3 color = uBaseColor * (uBaseIntensity + fresnel * uRimIntensity + scan + circuit);
    color += uHotColor * (tipAccent * 0.34 + materializeEdge * 0.22);

    float alpha = uOpacity * reveal;
    alpha *= clamp(0.74 + fresnel * 0.38 + scan * 0.7 + tipAccent * 0.12, 0.0, 1.0);

    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
}
`;

export function createXRHolographicHandMaterial() {
    const uniforms = {
        uTime: { value: 0 },
        uOpacity: { value: XR_HOLOGRAPHIC_HAND_VISUALS.opacity },
        uMaterialization: { value: 0 },
        uBaseIntensity: { value: XR_HOLOGRAPHIC_HAND_VISUALS.baseIntensity },
        uRimIntensity: { value: XR_HOLOGRAPHIC_HAND_VISUALS.rimIntensity },
        uScanStrength: { value: XR_HOLOGRAPHIC_HAND_VISUALS.scanStrength },
        uCircuitStrength: { value: XR_HOLOGRAPHIC_HAND_VISUALS.circuitStrength },
        uNoiseStrength: { value: XR_HOLOGRAPHIC_HAND_VISUALS.noiseStrength },
        uWristBindY: { value: 0.056 },
        uFingerBindY: { value: -0.134 },
        uBaseColor: { value: new THREE.Color(0x4fdcff) },
        uHotColor: { value: new THREE.Color(0xbaf7ff) },
        uIndexTipWorld: { value: new THREE.Vector3(999, 999, 999) },
        uThumbTipWorld: { value: new THREE.Vector3(999, 999, 999) },
    };

    const material = new THREE.ShaderMaterial({
        name: "JamOSXRHolographicHandMaterial",
        uniforms,
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        side: THREE.FrontSide,
        blending: THREE.NormalBlending,
        toneMapped: false,
    });
    return material;
}
