/*──────────────────────────────────────────────────────────────────────────────
  RoundedVideoMaterial.ts
  - Aspect-ratio corrected rounded corners (perfect circles).
  - Resolution-aware blur.
  - Proper transparency masking.
  - [FIX] Auto-updates aspect ratio when Video Metadata loads.
  - [OPT] Explicit listener cleanup to prevent memory leaks during texture swaps.
──────────────────────────────────────────────────────────────────────────────*/
import * as THREE from "three";
/* #region ─── GLSL (Unchanged) ─────────────────────────────────────────── */
const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const fragment = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform sampler2D map;
  uniform float radius;      
  uniform float aspect;      
  uniform vec2 resolution;   
  uniform float blur;        
  uniform vec4 bgColor;      
  uniform float opacity;

  // Standard SDF for a rounded box
  float sdRoundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  void main() {
    // 1. Correct UVs for Aspect Ratio
    vec2 centeredUv = vUv - 0.5;
    vec2 correctedUv = centeredUv;
    correctedUv.x *= aspect;

    // 2. Define the Box Geometry
    vec2 boxSize = vec2(0.5 * aspect, 0.5); 
    
    // 3. Calculate Distance
    float maxR = min(boxSize.x, boxSize.y);
    float r = clamp(radius, 0.0, maxR);
    
    float dist = sdRoundedBox(correctedUv, boxSize, r);

    // 4. Smooth Masking
    float maskAlpha = 1.0 - smoothstep(-fwidth(dist), 0.0, dist);

    // 5. Blur Sampling
    vec4 texColor = vec4(0.0);
    
    // Optimization: Only run blur logic if necessary
    if (blur > 0.0) {
        vec2 texel = (1.0 / resolution) * blur * 4.0;
        texColor += texture2D(map, vUv + vec2(-1.0, -1.0) * texel) * 0.0625;
        texColor += texture2D(map, vUv + vec2( 0.0, -1.0) * texel) * 0.1250;
        texColor += texture2D(map, vUv + vec2( 1.0, -1.0) * texel) * 0.0625;
        texColor += texture2D(map, vUv + vec2(-1.0,  0.0) * texel) * 0.1250;
        texColor += texture2D(map, vUv                            ) * 0.2500;
        texColor += texture2D(map, vUv + vec2( 1.0,  0.0) * texel) * 0.1250;
        texColor += texture2D(map, vUv + vec2(-1.0,  1.0) * texel) * 0.0625;
        texColor += texture2D(map, vUv + vec2( 0.0,  1.0) * texel) * 0.1250;
        texColor += texture2D(map, vUv + vec2( 1.0,  1.0) * texel) * 0.0625;
    } else {
        texColor = texture2D(map, vUv);
    }

    vec4 finalColor = mix(bgColor, texColor, maskAlpha);
    finalColor.a = texColor.a * maskAlpha * opacity;

    if (finalColor.a < 0.01) discard;

    gl_FragColor = finalColor;
  }
`;
/* #endregion */
export class RoundedVideoMaterial extends THREE.ShaderMaterial {
    _texture;
    // ★ OPTIMIZATION: Track active listener to prevent memory leaks
    _boundMetaHandler = null;
    _boundVideoEl = null;
    constructor(texture, radius = 0.1, blur = 0.0) {
        const { width, height } = texture.image ? texture.image : { width: 1024, height: 1024 };
        super({
            uniforms: {
                map: { value: texture },
                radius: { value: radius },
                aspect: { value: width / height || 1.0 },
                resolution: { value: new THREE.Vector2(width, height) },
                blur: { value: blur },
                bgColor: { value: new THREE.Vector4(0.0, 0.0, 0.0, 0.0) },
                opacity: { value: 1.0 },
            },
            vertexShader: vertex,
            fragmentShader: fragment,
            transparent: true,
            depthTest: true,
            depthWrite: false,
            toneMapped: false,
        });
        this.userData.jamosXRMaterialAuthority = 'unlit-media-content';
        this._texture = texture;
        // Use the robust setup immediately
        this.hookVideoMetadata();
        this.updateTextureMetadata();
    }
    setRadius(r) { this.uniforms.radius.value = r; }
    setBlur(b) { this.uniforms.blur.value = Math.max(0, b); }
    setOpacity(o) { this.uniforms.opacity.value = THREE.MathUtils.clamp(o, 0, 1); }
    setTexture(t) {
        // 1. Clean up previous listener
        this.cleanupListener();
        // 2. Assign new
        this.uniforms.map.value = t;
        this._texture = t;
        // 3. Hook new
        this.hookVideoMetadata();
        this.updateTextureMetadata();
    }
    // ★ NEW: Explicit Cleanup
    cleanupListener() {
        if (this._boundVideoEl && this._boundMetaHandler) {
            this._boundVideoEl.removeEventListener("loadedmetadata", this._boundMetaHandler);
            this._boundVideoEl = null;
            this._boundMetaHandler = null;
        }
    }
    hookVideoMetadata() {
        const img = this._texture.image;
        if (img && img instanceof HTMLVideoElement) {
            // If metadata is already loaded, we're good
            if (img.readyState >= 1) { // HAVE_METADATA
                this.updateTextureMetadata();
            }
            else {
                // Wait for it
                this._boundVideoEl = img;
                this._boundMetaHandler = () => {
                    this.updateTextureMetadata();
                    this.cleanupListener(); // Self-clean once fired
                };
                img.addEventListener("loadedmetadata", this._boundMetaHandler);
            }
        }
    }
    updateTextureMetadata() {
        const img = this._texture.image;
        if (!img)
            return;
        // Support Video or Image dimensions
        const w = img.videoWidth || img.width || 1024;
        const h = img.videoHeight || img.height || 1024;
        if (h === 0)
            return;
        // Update Uniforms
        this.uniforms.aspect.value = w / h;
        this.uniforms.resolution.value.set(w, h);
    }
    // ★ OPTIMIZATION: Ensure we clean up if the material is destroyed
    dispose() {
        this.cleanupListener();
        super.dispose();
    }
}
