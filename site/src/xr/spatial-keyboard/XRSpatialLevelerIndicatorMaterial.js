import * as THREE from "three";

const VERTEX_SHADER = /* glsl */`
varying vec2 vUv;
void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */`
uniform sampler2D uMap;
uniform float uActivity;
uniform float uOpacity;
uniform float uVisibility;
varying vec2 vUv;

void main() {
    vec4 texel = texture2D(uMap, vUv);
    float activity = smoothstep(0.0, 1.0, clamp(uActivity, 0.0, 1.0));
    float visibility = clamp(uVisibility, 0.0, 1.0);
    float luma = dot(texel.rgb, vec3(0.299, 0.587, 0.114));

    // PASS69.497: visibility and orange activity are separate contracts.
    // Inactive arrows remain readable gray, while an active authored RGBA
    // texture receives a stronger unlit energy lift so its baked halo survives
    // Quest compositing instead of reading as a faint translucent decal.
    vec3 inactive = vec3(luma) * 0.68;
    vec3 active = texel.rgb * 1.55;
    vec3 color = mix(inactive, active, activity);
    float alpha = texel.a * mix(0.70, 1.0, activity) * uOpacity * visibility;

    if (alpha <= 0.001) discard;
    gl_FragColor = vec4(color, alpha);
}
`;

export function createXRSpatialLevelerIndicatorMaterial(texture, options = {}) {
    if (texture) {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = true;
    }
    return new THREE.ShaderMaterial({
        uniforms: {
            uMap: { value: texture ?? null },
            uActivity: { value: Number(options.activity) || 0 },
            uOpacity: { value: Number.isFinite(Number(options.opacity)) ? Number(options.opacity) : 1 },
            uVisibility: { value: Number.isFinite(Number(options.visibility)) ? Number(options.visibility) : 1 },
        },
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide,
        toneMapped: false,
        fog: false,
    });
}

export function setXRSpatialLevelerIndicatorActivity(material, activity, opacity = null, visibility = null) {
    const uniforms = material?.uniforms;
    if (!uniforms) return false;
    uniforms.uActivity.value = THREE.MathUtils.clamp(Number(activity) || 0, 0, 1);
    if (opacity != null && Number.isFinite(Number(opacity))) {
        uniforms.uOpacity.value = THREE.MathUtils.clamp(Number(opacity), 0, 1);
    }
    if (visibility != null && Number.isFinite(Number(visibility))) {
        uniforms.uVisibility.value = THREE.MathUtils.clamp(Number(visibility), 0, 1);
    }
    return true;
}
