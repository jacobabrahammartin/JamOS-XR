export const XR_WRIST_BUTTON_INTERFILL_VERTEX_GLSL = /* glsl */`
precision highp float;

varying vec3 vLocalPosition;

void main() {
    vLocalPosition = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const XR_WRIST_BUTTON_INTERFILL_FRAGMENT_GLSL = /* glsl */`
precision highp float;

uniform vec3 uColor;
uniform float uProgress;
uniform float uHover;
uniform float uPress;
uniform float uCurrentMode;
uniform float uSelectionPulse;
uniform float uReady;
uniform float uOpacity;

varying vec3 vLocalPosition;

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

void main() {
    vec2 cell = floor((vLocalPosition.xy + vec2(0.55, 0.28)) * vec2(34.0, 44.0));
    float threshold = hash12(cell);
    float granularBoot = smoothstep(threshold - 0.08, threshold + 0.08, uProgress);
    // The terminal completion gate guarantees a completely resolved semantic
    // interfill at the handoff instead of leaving high-threshold cells dim.
    float terminalLock = smoothstep(0.985, 1.0, uProgress);
    float boot = max(granularBoot, terminalLock);
    float interactionLift = uHover * 0.30 + uPress * 0.20;
    float currentLift = uCurrentMode * (0.08 + uReady * 0.08);
    float selectionLift = uSelectionPulse * 0.46;
    float intensity = 0.80 + boot * 0.20 + interactionLift + currentLift + selectionLift;
    float alpha = uOpacity * boot;
    if (alpha < 0.003)
        discard;
    vec3 color = uColor * intensity;
    gl_FragColor = vec4(color * alpha, alpha);
}
`;

export const XR_WRIST_BUTTON_BORDER_VERTEX_GLSL = /* glsl */`
precision highp float;

varying vec2 vUv;

void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const XR_WRIST_BUTTON_BORDER_FRAGMENT_GLSL = /* glsl */`
precision highp float;

uniform vec3 uColor;
uniform vec3 uHeadColor;
uniform float uProgress;
uniform float uHeadWidth;
uniform float uHover;
uniform float uPress;
uniform float uCurrentMode;
uniform float uSelectionPulse;
uniform float uReady;
uniform float uOpacity;

varying vec2 vUv;

void main() {
    float pathT = clamp(vUv.x, 0.0, 1.0);
    float feather = max(0.0001, uHeadWidth * 0.40);
    // UV.x is the authored longitudinal travel coordinate. This formulation
    // resolves both endpoints completely when uProgress reaches 1.0.
    float reveal = smoothstep(pathT - feather, pathT, uProgress);
    float startGate = smoothstep(0.0005, 0.010, uProgress);
    reveal *= startGate;
    float headGate = smoothstep(0.002, 0.030, uProgress) * (1.0 - smoothstep(0.965, 1.0, uProgress));
    float head = (1.0 - smoothstep(0.0, max(0.0001, uHeadWidth), abs(pathT - uProgress))) * headGate;
    float interactionLift = uHover * 0.28 + uPress * 0.20;
    float currentLift = uCurrentMode * (0.10 + uReady * 0.08);
    float selectionLift = uSelectionPulse * 0.52;
    vec3 color = uColor * (0.92 + interactionLift + currentLift + selectionLift)
        + uHeadColor * head * 0.78;
    float alpha = uOpacity * reveal;
    if (alpha < 0.003)
        discard;
    gl_FragColor = vec4(color * alpha, alpha);
}
`;
