import * as THREE from 'three';
export const XR_WATER_RIPPLE_MAX_CLICK_RIPPLES = 36;
export const XR_WATER_RIPPLE_MAX_DRAG_RIPPLES = 72;
export const XR_WATER_RIPPLE_VERTEX_SHADER = `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
export const XR_WATER_RIPPLE_FRAGMENT_SHADER = `
precision highp float;

#define MAX_CLICK_RIPPLES ${XR_WATER_RIPPLE_MAX_CLICK_RIPPLES}
#define MAX_DRAG_RIPPLES ${XR_WATER_RIPPLE_MAX_DRAG_RIPPLES}

varying vec2 vUv;

uniform float uTime;
uniform float uGlobalOpacity;
uniform float uIdleStrength;
uniform float uClickLife;
uniform float uDragLife;
uniform float uRippleScale;
uniform vec3 uPrimaryColor;
uniform vec3 uSecondaryColor;
uniform vec4 uClickRipples[MAX_CLICK_RIPPLES];
uniform vec4 uDragRipples[MAX_DRAG_RIPPLES];
uniform vec4 uLensExclusion;
uniform float uLensSoftness;
uniform sampler2D uBaseTexture;
uniform float uUseBaseTexture;
uniform float uBaseOpacity;
uniform vec4 uRoundedRect;
uniform float uRoundedRectEnabled;

float saturate(float v) {
  return clamp(v, 0.0, 1.0);
}

float easeOutCubic(float t) {
  t = saturate(t);
  return 1.0 - pow(1.0 - t, 3.0);
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}

float roundedRectMask(vec2 uv) {
  if (uRoundedRectEnabled <= 0.5) {
    return 1.0;
  }

  vec2 center = uRoundedRect.xy;
  vec2 halfSize = max(uRoundedRect.zw * 0.5, vec2(0.0001));
  float radius = clamp(uLensSoftness, 0.0001, min(halfSize.x, halfSize.y));
  vec2 q = abs(uv - center) - halfSize + radius;
  float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
  return 1.0 - smoothstep(0.0, 0.018, dist);
}

float lensExclusionMask(vec2 uv) {
  if (uLensExclusion.w <= 0.0) {
    return 1.0;
  }

  float dist = distance(uv, uLensExclusion.xy);
  float outer = uLensExclusion.z;
  float softness = max(0.0001, uLensSoftness);
  return smoothstep(outer - softness, outer + softness, dist);
}

float rippleWave(vec2 uv, vec4 ripple, float life, float scale, float dragBias) {
  float age = uTime - ripple.z;
  if (age < 0.0 || age > life || ripple.w <= 0.0001) {
    return 0.0;
  }

  float t = age / max(0.0001, life);
  float dist = distance(uv, ripple.xy);
  float radius = mix(0.015, 0.62 * scale, easeOutCubic(t));
  float width = mix(0.034, 0.010, t) + dragBias;
  float ring = exp(-pow(abs(dist - radius) / max(0.0001, width), 2.0));
  float wake = sin((dist - radius) * 55.0 - age * 16.0) * 0.5 + 0.5;
  float fade = pow(1.0 - t, 1.65);
  return ring * wake * fade * ripple.w;
}

void main() {
  vec2 uv = vUv;
  float clickEnergy = 0.0;
  float dragEnergy = 0.0;

  for (int i = 0; i < MAX_CLICK_RIPPLES; i++) {
    clickEnergy += rippleWave(uv, uClickRipples[i], uClickLife, uRippleScale, 0.0);
  }

  for (int i = 0; i < MAX_DRAG_RIPPLES; i++) {
    dragEnergy += rippleWave(uv, uDragRipples[i], uDragLife, uRippleScale * 0.72, 0.015);
  }

  float noise = hash21(floor((uv + uTime * 0.012) * 110.0));
  float idle = (sin((uv.x + uv.y) * 14.0 + uTime * 1.25) * 0.5 + 0.5) * uIdleStrength;
  float energy = saturate(clickEnergy + dragEnergy * 0.75 + idle * 0.18 + noise * idle * 0.22);

  vec2 refractUv = uv;
  float distortion = (clickEnergy * 0.016 + dragEnergy * 0.011 + idle * 0.003) * lensExclusionMask(uv);
  refractUv += normalize(uv - vec2(0.5) + vec2(0.0001)) * distortion;

  vec4 base = vec4(0.0);
  if (uUseBaseTexture > 0.5) {
    base = texture2D(uBaseTexture, clamp(refractUv, 0.001, 0.999)) * uBaseOpacity;
  }

  vec3 rippleColor = mix(uPrimaryColor, uSecondaryColor, saturate(energy * 1.35));
  float mask = roundedRectMask(uv);
  float alpha = saturate((energy * 0.92 + clickEnergy * 0.28 + dragEnergy * 0.18) * uGlobalOpacity) * mask;
  vec3 color = mix(base.rgb, rippleColor, saturate(alpha + 0.28));
  gl_FragColor = vec4(color, saturate(max(base.a, alpha)));
}
`;
export const XR_WORLD_RIPPLE_VERTEX_SHADER = `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
export const XR_WORLD_RIPPLE_FRAGMENT_SHADER = `
precision highp float;

varying vec2 vUv;

uniform float uAge;
uniform float uLife;
uniform float uStrength;
uniform float uGlobalOpacity;
uniform float uRippleScale;
uniform float uIdleStrength;
uniform vec3 uPrimaryColor;
uniform vec3 uSecondaryColor;
uniform float uShape;
uniform float uAspect;
uniform float uRimSoftness;

float saturate(float v) {
  return clamp(v, 0.0, 1.0);
}

float easeOutCubic(float t) {
  t = saturate(t);
  return 1.0 - pow(1.0 - t, 3.0);
}

float roundedBoxDistance(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 centered = vUv * 2.0 - 1.0;
  centered.x *= max(0.001, uAspect);

  float t = saturate(uAge / max(0.0001, uLife));
  float eased = easeOutCubic(t);
  float circleDistance = length(centered);
  float rectDistance = roundedBoxDistance(centered, vec2(0.78 * max(0.5, uAspect), 0.78), 0.18);
  float fieldDistance = mix(circleDistance, abs(rectDistance) + 0.04, saturate(uShape));

  float radius = mix(0.16, 0.96, eased) * max(0.25, uRippleScale);
  float width = mix(0.12, max(0.012, uRimSoftness), t);
  float ring = exp(-pow(abs(fieldDistance - radius) / max(0.001, width), 2.0));
  float innerGlow = smoothstep(radius, 0.0, fieldDistance) * 0.24;
  float shimmer = sin((fieldDistance - radius) * 42.0 - uAge * 20.0) * 0.5 + 0.5;
  float fade = pow(1.0 - t, 1.45);
  float energy = (ring * (0.72 + shimmer * 0.42) + innerGlow * uIdleStrength) * fade * uStrength;
  float edgeMask = 1.0 - smoothstep(0.88, 1.05, length(centered));
  float alpha = saturate(energy * uGlobalOpacity) * edgeMask;
  vec3 color = mix(uPrimaryColor, uSecondaryColor, saturate(energy * 1.45));

  gl_FragColor = vec4(color, alpha);
}
`;
function makeVector4Array(count) {
    return Array.from({ length: count }, () => new THREE.Vector4(-10, -10, -9999, 0));
}
function toUvVector2(input) {
    return input instanceof THREE.Vector2 ? input : new THREE.Vector2(input.x, input.y);
}
export function getXRWaterRippleSemanticProfile(semantic, strengthMultiplier = 1) {
    const strength = THREE.MathUtils.clamp(strengthMultiplier, 0, 4);
    switch (semantic) {
        case 'idle':
            return { semantic, lifeSeconds: 1.2, radiusMeters: 0.08, strength: 0.18 * strength, opacity: 0.26, rippleScale: 0.72, idleStrength: 0.16, wakeDensity: 0.25 };
        case 'hover':
            return { semantic, lifeSeconds: 0.85, radiusMeters: 0.11, strength: 0.42 * strength, opacity: 0.42, rippleScale: 0.84, idleStrength: 0.18, wakeDensity: 0.5 };
        case 'press':
            return { semantic, lifeSeconds: 0.78, radiusMeters: 0.145, strength: 1.15 * strength, opacity: 0.82, rippleScale: 1.0, idleStrength: 0.08, wakeDensity: 1.0 };
        case 'release':
            return { semantic, lifeSeconds: 0.96, radiusMeters: 0.18, strength: 0.95 * strength, opacity: 0.72, rippleScale: 1.12, idleStrength: 0.08, wakeDensity: 0.85 };
        case 'drag':
            return { semantic, lifeSeconds: 0.58, radiusMeters: 0.095, strength: 0.58 * strength, opacity: 0.52, rippleScale: 0.72, idleStrength: 0.12, wakeDensity: 1.2 };
        case 'grab':
            return { semantic, lifeSeconds: 1.05, radiusMeters: 0.2, strength: 1.25 * strength, opacity: 0.86, rippleScale: 1.24, idleStrength: 0.1, wakeDensity: 0.9 };
        case 'pinch':
            return { semantic, lifeSeconds: 0.72, radiusMeters: 0.13, strength: 1.05 * strength, opacity: 0.78, rippleScale: 0.95, idleStrength: 0.08, wakeDensity: 1.1 };
        case 'mode-transition':
            return { semantic, lifeSeconds: 1.8, radiusMeters: 0.64, strength: 0.85 * strength, opacity: 0.54, rippleScale: 1.55, idleStrength: 0.22, wakeDensity: 0.35 };
        default:
            return { semantic, lifeSeconds: 0.9, radiusMeters: 0.12, strength: 0.65 * strength, opacity: 0.55, rippleScale: 1.0, idleStrength: 0.12, wakeDensity: 0.7 };
    }
}
export function createXRWaterRippleMaterial(options = {}) {
    const material = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uGlobalOpacity: { value: THREE.MathUtils.clamp(options.opacity ?? 0.72, 0, 1) },
            uIdleStrength: { value: Math.max(0, options.idleStrength ?? 0.08) },
            uClickLife: { value: Math.max(0.05, options.clickLife ?? 0.82) },
            uDragLife: { value: Math.max(0.05, options.dragLife ?? 0.62) },
            uRippleScale: { value: Math.max(0.001, options.rippleScale ?? 1.0) },
            uPrimaryColor: { value: new THREE.Color(options.primaryColor ?? 0x00f0ff) },
            uSecondaryColor: { value: new THREE.Color(options.secondaryColor ?? 0xbff8ff) },
            uClickRipples: { value: makeVector4Array(XR_WATER_RIPPLE_MAX_CLICK_RIPPLES) },
            uDragRipples: { value: makeVector4Array(XR_WATER_RIPPLE_MAX_DRAG_RIPPLES) },
            uLensExclusion: { value: new THREE.Vector4(0.5, 0.5, 0, 0) },
            uLensSoftness: { value: Math.max(0.0001, options.lensSoftness ?? 0.035) },
            uBaseTexture: { value: options.baseTexture ?? null },
            uUseBaseTexture: { value: options.useBaseTexture || options.baseTexture ? 1 : 0 },
            uBaseOpacity: { value: 1 },
            uRoundedRect: { value: new THREE.Vector4(0.5, 0.5, 1.0, 1.0) },
            uRoundedRectEnabled: { value: 0 },
        },
        vertexShader: XR_WATER_RIPPLE_VERTEX_SHADER,
        fragmentShader: XR_WATER_RIPPLE_FRAGMENT_SHADER,
        transparent: true,
        depthTest: options.depthTest ?? true,
        depthWrite: options.depthWrite ?? false,
        blending: options.blending ?? THREE.AdditiveBlending,
        side: THREE.DoubleSide,
    });
    material.userData.xrWaterRipple = { clickIndex: 0, dragIndex: 0 };
    return material;
}
export function createXRWorldRippleMaterial(options = {}) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uAge: { value: 9999 },
            uLife: { value: 1 },
            uStrength: { value: 1 },
            uGlobalOpacity: { value: THREE.MathUtils.clamp(options.opacity ?? 0.74, 0, 1) },
            uRippleScale: { value: 1 },
            uIdleStrength: { value: 0.08 },
            uPrimaryColor: { value: new THREE.Color(options.primaryColor ?? 0x00f0ff) },
            uSecondaryColor: { value: new THREE.Color(options.secondaryColor ?? 0xbff8ff) },
            uShape: { value: 0 },
            uAspect: { value: 1 },
            uRimSoftness: { value: 0.034 },
        },
        vertexShader: XR_WORLD_RIPPLE_VERTEX_SHADER,
        fragmentShader: XR_WORLD_RIPPLE_FRAGMENT_SHADER,
        transparent: true,
        depthTest: options.depthTest ?? true,
        depthWrite: options.depthWrite ?? false,
        blending: options.blending ?? THREE.AdditiveBlending,
        side: THREE.DoubleSide,
    });
}
export function pushXRWaterRipple(material, options) {
    const state = material.userData.xrWaterRipple ?? { clickIndex: 0, dragIndex: 0 };
    material.userData.xrWaterRipple = state;
    const uv = toUvVector2(options.uv);
    const strength = THREE.MathUtils.clamp(options.strength ?? 1, 0, 4);
    if (options.kind === 'drag') {
        const index = state.dragIndex % XR_WATER_RIPPLE_MAX_DRAG_RIPPLES;
        material.uniforms.uDragRipples.value[index].set(uv.x, uv.y, options.timeSeconds, strength);
        state.dragIndex = (index + 1) % XR_WATER_RIPPLE_MAX_DRAG_RIPPLES;
    }
    else {
        const index = state.clickIndex % XR_WATER_RIPPLE_MAX_CLICK_RIPPLES;
        material.uniforms.uClickRipples.value[index].set(uv.x, uv.y, options.timeSeconds, strength);
        state.clickIndex = (index + 1) % XR_WATER_RIPPLE_MAX_CLICK_RIPPLES;
    }
}
export function resetXRWaterRipples(material) {
    for (const ripple of material.uniforms.uClickRipples.value) {
        ripple.set(-10, -10, -9999, 0);
    }
    for (const ripple of material.uniforms.uDragRipples.value) {
        ripple.set(-10, -10, -9999, 0);
    }
    material.userData.xrWaterRipple = { clickIndex: 0, dragIndex: 0 };
}
export function setXRWaterRippleTime(material, timeSeconds) {
    material.uniforms.uTime.value = timeSeconds;
}
export function setXRWaterRipplePalette(material, primaryColor, secondaryColor) {
    material.uniforms.uPrimaryColor.value.set(primaryColor);
    material.uniforms.uSecondaryColor.value.set(secondaryColor);
}
export function setXRWaterRippleLensExclusion(material, options) {
    if (!options.active) {
        material.uniforms.uLensExclusion.value.set(0.5, 0.5, 0, 0);
        return;
    }
    const center = options.centerUv ? toUvVector2(options.centerUv) : new THREE.Vector2(0.5, 0.5);
    material.uniforms.uLensExclusion.value.set(center.x, center.y, Math.max(0, options.radiusUv ?? 0.15), 1);
    if (options.softness !== undefined) {
        material.uniforms.uLensSoftness.value = Math.max(0.0001, options.softness);
    }
}
export function setXRWaterRippleRoundedRectMask(material, options) {
    material.uniforms.uRoundedRectEnabled.value = options.enabled ? 1 : 0;
    if (!options.enabled)
        return;
    const center = options.centerUv ? toUvVector2(options.centerUv) : new THREE.Vector2(0.5, 0.5);
    const size = options.sizeUv ? toUvVector2(options.sizeUv) : new THREE.Vector2(1, 1);
    material.uniforms.uRoundedRect.value.set(center.x, center.y, Math.max(0.001, size.x), Math.max(0.001, size.y));
    material.uniforms.uLensSoftness.value = Math.max(0.0001, options.cornerRadiusUv ?? material.uniforms.uLensSoftness.value);
}
