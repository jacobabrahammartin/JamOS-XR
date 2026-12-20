// #region JamOS Glass — pure material timeline and video-space geometry
export const GLASS_DURATION_MS = 800;
const clamp01 = value => Math.min(1, Math.max(0, value));
const destinations = Object.freeze({ classic: 0, glass: 1 });
const opposite = Object.freeze({ classic: 'glass', glass: 'classic' });
const easing = t => t * t * (3 - 2 * t);

export const createGlassTransition = (destination = 'classic', from = destinations[destination], now = 0, duration = GLASS_DURATION_MS) =>
    Object.freeze({ destination, from: clamp01(from), to: destinations[destination], start: now,
        duration: Math.max(0, duration * Math.abs(destinations[destination] - clamp01(from))) });

export const sampleGlassTransition = (transition, now) =>
    transition.from + (transition.to - transition.from) *
        easing(clamp01((now - transition.start) / Math.max(Number.EPSILON, transition.duration)));

export const completeGlassTransition = (transition, now) =>
    now >= transition.start + transition.duration;

export const resolveGlassAmount = (transition, now) =>
    completeGlassTransition(transition, now) ? transition.to : sampleGlassTransition(transition, now);

export const reverseGlassTransition = (transition, now, duration = GLASS_DURATION_MS) =>
    createGlassTransition(opposite[transition.destination], resolveGlassAmount(transition, now), now, duration);

export const glassPhase = (transition, now) => completeGlassTransition(transition, now)
    ? transition.destination : `to-${transition.destination}`;

// The projection ratios originate in VideoModalSystem's existing camera fit.
// DOM coordinates are in CSS pixels, never renderer device pixels.
export function resolveVideoDockUv(viewport, dock, projection, radius) {
    const width = viewport.width * projection.width;
    const height = viewport.height * projection.height;
    const left = viewport.left + (viewport.width - width) * .5;
    const bottom = viewport.top + (viewport.height + height) * .5;
    const x0 = clamp01((dock.left - left) / Math.max(width, Number.EPSILON));
    const y0 = clamp01((bottom - dock.bottom) / Math.max(height, Number.EPSILON));
    const x1 = clamp01((dock.right - left) / Math.max(width, Number.EPSILON));
    const y1 = clamp01((bottom - dock.top) / Math.max(height, Number.EPSILON));
    return { x: x0, y: y0, width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0),
        radius: Math.min(radius / Math.max(height, Number.EPSILON), (y1-y0)*.5, (x1-x0)*width/Math.max(height, Number.EPSILON)*.5) };
}
// #endregion

// #region GLSL — modal-only optical extension
// Retain the original rounded-mask, texture metadata, opacity and blur contract.
// Screen-space lens approximation: rounded SDF, edge-weighted UV refraction,
// bounded diffusion taps on fine-pointer devices, tinted transmission and rim light.
const glassUniforms = /* glsl */ `
  uniform float jamosGlassAmount;
  uniform vec4 jamosGlassRect;
  uniform float jamosGlassRadius;
`;
const glassSampling = /* glsl */ `
    vec2 glassMetric = vec2(aspect, 1.0);
    vec2 glassHalf = max(jamosGlassRect.zw * glassMetric * 0.5, vec2(0.0001));
    vec2 glassP = (vUv - jamosGlassRect.xy - jamosGlassRect.zw * 0.5) * glassMetric;
    float glassR = clamp(jamosGlassRadius, 0.0, min(glassHalf.x, glassHalf.y));
    float glassDist = sdRoundedBox(glassP, glassHalf, glassR);
    float glassMask = (1.0 - smoothstep(-max(fwidth(glassDist), 0.0001), 0.0, glassDist));
    float glassWeight = glassMask * clamp(jamosGlassAmount, 0.0, 1.0);
    float glassRim = 1.0 - smoothstep(0.0, max(0.004, glassR * 0.22), abs(glassDist));
    vec2 glassNormal = clamp(glassP / glassHalf, -1.0, 1.0);
    vec2 glassBend = glassNormal * (0.0016 + 0.009 * glassRim) / glassMetric;
    vec2 glassUv = clamp(vUv + glassBend * glassWeight, 0.0, 1.0);
    vec4 texColor = vec4(0.0);
`;
const diffusion = /* glsl */ `
    vec2 glassTexel = 1.0 / max(resolution, vec2(1.0));
    vec2 glassSpread = glassTexel * 2.5 * glassWeight;
    vec4 glassSoft = (texture2D(map, clamp(glassUv + glassSpread, 0.0, 1.0))
                    + texture2D(map, clamp(glassUv - glassSpread, 0.0, 1.0))) * 0.5;
    texColor = mix(texColor, glassSoft, glassWeight * 0.42);
`;
const finish = /* glsl */ `
    float glassSweep = 1.0 - smoothstep(0.0, 0.32, abs(glassP.x / max(glassHalf.x, 0.0001)
                       - (jamosGlassAmount * 2.6 - 1.3)));
    float glassTransit = 4.0 * jamosGlassAmount * (1.0 - jamosGlassAmount);
    vec3 glassTint = mix(texColor.rgb, vec3(0.045, 0.23, 0.34), 0.28);
    glassTint += vec3(0.16, 0.57, 0.76) * glassRim * 0.31;
    glassTint += vec3(0.21, 0.47, 0.59) * glassSweep * glassTransit * 0.14;
    texColor.rgb = mix(texColor.rgb, glassTint, glassWeight);
    vec4 finalColor = mix(bgColor, texColor, maskAlpha);
`;
const diffusionProfiles = Object.freeze({ optical: diffusion, compact: '' });

export const createGlassFragment = (source, profile = 'compact') => source
    .replace('uniform float opacity;', 'uniform float opacity;' + glassUniforms)
    .replace('vec4 texColor = vec4(0.0);', glassSampling)
    .replaceAll('texture2D(map, vUv', 'texture2D(map, glassUv')
    .replace('vec4 finalColor = mix(bgColor, texColor, maskAlpha);', diffusionProfiles[profile] + finish);
// #endregion
