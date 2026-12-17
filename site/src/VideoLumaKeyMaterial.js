import * as THREE from "three";
const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const fragmentShader = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uMap;
  uniform float uThreshold;
  uniform float uSoftness;
  uniform float uOpacity;
  void main() {
    vec4 tex = texture2D(uMap, vUv);
    float luma = dot(tex.rgb, vec3(0.2126, 0.7152, 0.0722));
    float alpha = smoothstep(uThreshold - uSoftness, uThreshold + uSoftness, luma);
    alpha *= uOpacity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(tex.rgb, alpha);
  }
`;
export class VideoLumaKeyMaterial extends THREE.ShaderMaterial {
    constructor(texture, threshold = 0.08, softness = 0.04) {
        super({
            transparent: true,
            depthWrite: false,
            uniforms: {
                uMap: { value: texture },
                uThreshold: { value: threshold },
                uSoftness: { value: softness },
                uOpacity: { value: 1.0 },
            },
            vertexShader,
            fragmentShader,
        });
    }
    setTexture(texture) {
        this.uniforms.uMap.value = texture;
    }
    setOpacity(opacity) {
        this.uniforms.uOpacity.value = THREE.MathUtils.clamp(opacity, 0, 1);
    }
}
