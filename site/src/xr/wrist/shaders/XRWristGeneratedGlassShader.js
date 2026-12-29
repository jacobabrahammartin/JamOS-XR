export const XR_WRIST_GENERATED_GLASS_VERTEX_GLSL = /* glsl */`
precision highp float;

attribute float aPathT;
attribute float aHemisphere;
attribute vec3 aFaceCenter;
attribute float aSeed;
attribute vec3 aSpawnDirection;
attribute float aLayerKind;

uniform float uProgress;
uniform float uHeadWidth;
uniform float uSpawnDistance;
uniform float uJitterDistance;
uniform float uMinimumFaceScale;

varying vec2 vUv;
varying float vActivation;
varying float vHead;
varying float vSeed;
varying float vLayerKind;

float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
}

void main() {
    float activation = smoothstep(aPathT, aPathT + max(0.0001, uHeadWidth), uProgress);
    float head = 1.0 - smoothstep(0.0, max(0.0001, uHeadWidth * 1.25), abs(uProgress - aPathT));
    vec3 localFromCenter = position - aFaceCenter;
    float faceScale = mix(uMinimumFaceScale, 1.0, activation);
    vec3 seedJitter = vec3(
        hash11(aSeed * 17.17) - 0.5,
        hash11(aSeed * 29.31 + 1.7) - 0.5,
        hash11(aSeed * 47.03 + 9.1) - 0.5
    );
    seedJitter -= aSpawnDirection * dot(seedJitter, aSpawnDirection);
    vec3 animatedPosition = aFaceCenter
        + localFromCenter * faceScale
        + aSpawnDirection * (1.0 - activation) * uSpawnDistance * mix(0.72, 1.28, aSeed)
        + seedJitter * (1.0 - activation) * uJitterDistance;

    vUv = uv;
    vActivation = activation;
    vHead = head;
    vSeed = aSeed;
    vLayerKind = aLayerKind;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(animatedPosition, 1.0);
}
`;

export const XR_WRIST_GENERATED_GLASS_FRAGMENT_GLSL = /* glsl */`
precision highp float;

uniform vec3 uGlassTint;
uniform vec3 uHeadColor;
uniform float uOpacity;
uniform float uHeadIntensity;
uniform float uStaticHaze;
uniform float uDimFactor;

varying vec2 vUv;
varying float vActivation;
varying float vHead;
varying float vSeed;
varying float vLayerKind;

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

void main() {
    float screenGrain = hash12(floor(gl_FragCoord.xy * 0.42)) - 0.5;
    float settled = smoothstep(0.05, 0.92, vActivation);
    float ghost = vHead * (1.0 - settled) * 0.42;
    float layerMilk = mix(0.035, 0.065, step(0.5, vLayerKind));
    float haze = uStaticHaze + layerMilk + screenGrain * 0.018 + (vSeed - 0.5) * 0.012;
    vec3 base = uGlassTint * (0.82 + haze);
    vec3 head = uHeadColor * vHead * uHeadIntensity;
    vec3 color = (base + head) * clamp(uDimFactor, 0.0, 1.0);
    float alpha = clamp(uOpacity * max(settled, ghost), 0.0, 0.74);
    if (alpha < 0.003)
        discard;
    gl_FragColor = vec4(color * alpha, alpha);
}
`;
