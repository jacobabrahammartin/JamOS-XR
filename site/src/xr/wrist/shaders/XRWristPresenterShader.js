export const XR_WRIST_PRESENTER_VERTEX_GLSL = /* glsl */`
precision highp float;

uniform float uSourceCenterlineRadius;
uniform float uCenterlineRadius;
uniform float uRadialThicknessScale;
uniform float uAxialWidthScale;

varying vec2 vUv;
varying vec3 vLocalPosition;
varying vec3 vNormalView;

void main() {
    vUv = uv;
    float sourceRadius = max(0.000001, length(position.xy));
    vec2 radialDirection = position.xy / sourceRadius;
    float sourceRadialOffset = sourceRadius - uSourceCenterlineRadius;
    float targetRadius = uCenterlineRadius + sourceRadialOffset * uRadialThicknessScale;
    vec3 deformedPosition = vec3(radialDirection * targetRadius, position.z * uAxialWidthScale);

    float normalRadial = dot(normal.xy, radialDirection);
    float normalAxial = normal.z;
    vec3 deformedNormalLocal = normalize(vec3(
        radialDirection * (normalRadial / max(0.0001, uRadialThicknessScale)),
        normalAxial / max(0.0001, uAxialWidthScale)
    ));

    vLocalPosition = deformedPosition;
    vNormalView = normalize(normalMatrix * deformedNormalLocal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(deformedPosition, 1.0);
}
`;

export const XR_WRIST_PRESENTER_FRAGMENT_GLSL = /* glsl */`
precision highp float;

uniform vec3 uGlassTint;
uniform float uOpacity;
uniform float uHaze;
uniform float uMilkiness;
uniform float uProfileLift;
uniform float uMicroGrain;
uniform float uBrightness;
uniform float uPresentationAlpha;
uniform float uDimFactor;

varying vec2 vUv;
varying vec3 vLocalPosition;
varying vec3 vNormalView;

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

void main() {
    float grain = hash12(floor(gl_FragCoord.xy * 0.35)) - 0.5;
    float profileT = fract(vUv.y);
    float profileCenter = 1.0 - abs(profileT * 2.0 - 1.0);
    float profileLift = smoothstep(0.08, 0.78, profileCenter) * uProfileLift;
    float haze = uHaze + profileLift + grain * uMicroGrain;
    float milk = uMilkiness * (0.72 + 0.28 * profileCenter);
    vec3 neutralGlass = uGlassTint * (uBrightness + haze + milk);
    float alpha = clamp((uOpacity + haze * 0.11) * uPresentationAlpha, 0.0, 0.68);
    neutralGlass *= clamp(uDimFactor, 0.0, 1.0);
    gl_FragColor = vec4(neutralGlass * alpha, alpha);
}
`;
