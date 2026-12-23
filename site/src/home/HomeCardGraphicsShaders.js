// #region Shared card media shaders
export const HOME_GRAPHIC_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export const PORTRAIT_WAVE_FRAGMENT = /* glsl */ `
uniform sampler2D uNatural;
uniform sampler2D uWireframe;
uniform float uTime;
uniform float uMotion;
uniform float uSpectrum;
uniform vec4 uWireUv;
varying vec2 vUv;
void main() {
    vec4 natural = texture2D(uNatural, vUv);
    vec2 wireUv = (vUv - .5) * uWireUv.xy + .5 + uWireUv.zw;
    vec4 wire = texture2D(uWireframe, wireUv);
    float inBounds = step(0., wireUv.x) * step(wireUv.x, 1.) * step(0., wireUv.y) * step(wireUv.y, 1.);
    float phase = fract(uTime / 7.0);
    float center = mix(-.25, 1.25, phase);
    float bend = .035 * sin(vUv.x * 9.0 + uTime * .2);
    float distanceToWave = abs(vUv.y + .09 * (vUv.x - .5) + bend - center);
    float reveal = (1. - smoothstep(.045, .14, distanceToWave)) * wire.a * inBounds * uMotion;
    float luminance = dot(wire.rgb, vec3(.2126, .7152, .0722));
    vec3 spectrum = .6 + .4 * cos(6.2831853 * (vec3(0., .33, .67) + vUv.y * .7 + uTime * .04));
    vec3 tint = mix(vec3(.34, .82, 1.), spectrum, uSpectrum);
    vec3 digital = mix(wire.rgb, luminance * tint, .5);
    vec3 color = mix(natural.rgb, digital, reveal);
    float edge = (1. - smoothstep(.001, .012, abs(distanceToWave - .045))) * reveal;
    gl_FragColor = vec4(color + tint * edge * .1, natural.a);
    #include <colorspace_fragment>
}`;

export const GEAR_PIECE_FRAGMENT = /* glsl */ `
uniform sampler2D uArtwork;
uniform sampler2D uMask;
uniform float uFocus;
uniform float uActivation;
varying vec2 vUv;
void main() {
    vec4 artwork = texture2D(uArtwork, vUv);
    float mask = texture2D(uMask, vUv).a;
    float level = max(artwork.r, max(artwork.g, artwork.b));
    float silhouette = smoothstep(.014, .04, level);
    float alpha = mask * silhouette;
    float brightTrace = smoothstep(.36, .8, level);
    vec3 color = artwork.rgb * mix(.68, 1., uFocus) + artwork.rgb * brightTrace * uActivation * .32;
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
}`;

export const CIRCUIT_VERTEX = /* glsl */ `
attribute float pathDistance;
varying float vDistance;
void main() {
    vDistance = pathDistance;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;
export const CIRCUIT_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uMotion;
uniform float uFocus;
uniform float uActivation;
uniform vec3 uColor;
varying float vDistance;
void main() {
    float pulse = 1. - smoothstep(.015, .085, abs(vDistance - fract(uTime * .23)));
    float activation = 1. - smoothstep(.02, .13, abs(vDistance - uActivation));
    float light = .3 + .45 * uFocus + pulse * .45 * uMotion + activation * step(.001, uActivation) * .5;
    gl_FragColor = vec4(uColor * light, 1.);
    #include <colorspace_fragment>
}`;
// #endregion
