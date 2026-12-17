import * as THREE from "three";
export class MaskCard extends THREE.Mesh {
    // We track custom uniforms separately because MeshPhysicalMaterial doesn't expose them natively
    customUniforms;
    constructor(params = {}) {
        // 1. Geometry: Needs segments for potential vertex displacement (optional)
        const geometry = new THREE.PlaneGeometry(1, 1, 32, 32);
        // 2. Physical Material: This enables the real background blur (Transmission)
        const material = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(params.color ?? "#ffffff"),
            metalness: params.metalness ?? 0.1, // Slight reflection
            roughness: params.roughness ?? 0.2, // Frosted glass look
            transmission: 1.0, // OPTICAL GLASS ENABLED
            thickness: 1.5, // Volume for refraction
            transparent: true,
            side: THREE.DoubleSide,
        });
        // 3. Custom Uniforms for Liquid Logic
        const customUniforms = {
            uTime: { value: 0 },
            uDimensions: { value: new THREE.Vector2(params.width ?? 1, params.height ?? 1) },
            uRadius: { value: params.radius ?? 0.1 },
            uBorderWidth: { value: params.borderWidth ?? 0.015 },
            uBorderColor: { value: new THREE.Color(params.borderColor ?? "#ffffff") },
            uLiquidIntensity: { value: 0.3 }, // How strong the "melt" is
        };
        // 4. Inject GLSL to warp the glass surface
        material.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, customUniforms);
            // A. Vertex Shader: Pass Dimensions
            shader.vertexShader = `
        varying vec2 vUv;
        varying vec2 vPos;
        uniform vec2 uDimensions;
        ${shader.vertexShader}
      `.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vUv = uv;
        vPos = (uv - 0.5) * uDimensions;
        `);
            // B. Fragment Shader: Inject Noise & SDF
            shader.fragmentShader = `
        varying vec2 vUv;
        varying vec2 vPos;
        uniform float uTime;
        uniform vec2 uDimensions;
        uniform float uRadius;
        uniform float uBorderWidth;
        uniform vec3 uBorderColor;
        uniform float uLiquidIntensity;

        // Simplex Noise
        vec3 permute(vec3 x) { return mod(((x*34.0)+1.0)*x, 289.0); }
        float snoise(vec2 v){
          const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
          vec2 i  = floor(v + dot(v, C.yy) );
          vec2 x0 = v -   i + dot(i, C.xx);
          vec2 i1;
          i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
          vec4 x12 = x0.xyxy + C.xxzz;
          x12.xy -= i1;
          i = mod(i, 289.0);
          vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 )) + i.x + vec3(0.0, i1.x, 1.0 ));
          vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
          m = m*m ; m = m*m ;
          vec3 x = 2.0 * fract(p * C.www) - 1.0;
          vec3 h = abs(x) - 0.5;
          vec3 ox = floor(x + 0.5);
          vec3 a0 = x - ox;
          m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
          vec3 g;
          g.x  = a0.x  * x0.x  + h.x  * x0.y;
          g.yz = a0.yz * x12.xz + h.yz * x12.yw;
          return 130.0 * dot(m, g);
        }

        float sdRoundedBox(vec2 p, vec2 b, float r) {
          vec2 q = abs(p) - b + r;
          return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
        }

        ${shader.fragmentShader}
      `;
            // C. Clipping Logic
            shader.fragmentShader = shader.fragmentShader.replace('#include <alphamap_fragment>', `
        #include <alphamap_fragment>
        vec2 halfSize = uDimensions * 0.5;
        float r = min(uRadius, min(halfSize.x, halfSize.y));
        float dist = sdRoundedBox(vPos, halfSize, r);
        float alphaShape = 1.0 - smoothstep(0.0, 0.015, dist);
        if (alphaShape < 0.01) discard;
        diffuseColor.a *= alphaShape;
        `);
            // D. Liquid Normal Logic (The "Melting" Effect)
            shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', `
        #include <normal_fragment_begin>
        float timeScale = uTime * 0.2;
        vec2 noiseUV = vUv * vec2(uDimensions.x / uDimensions.y, 1.0);
        float n1 = snoise(noiseUV * 2.0 + vec2(timeScale));
        float n2 = snoise(noiseUV * 3.0 - vec2(timeScale * 0.5) + n1 * 0.5);
        vec3 liquidNormal = normal;
        liquidNormal.x += n1 * uLiquidIntensity * 0.5;
        liquidNormal.y += n2 * uLiquidIntensity * 0.5;
        liquidNormal = normalize(liquidNormal);
        normal = liquidNormal;
        `);
            // E. Border Logic (Post-Process Color)
            shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', `
        #include <dithering_fragment>
        float borderAlpha = 1.0 - smoothstep(-uBorderWidth - 0.01, -uBorderWidth, dist);
        float isBorder = alphaShape - borderAlpha;
        if (isBorder > 0.01) {
           gl_FragColor.rgb = mix(gl_FragColor.rgb, uBorderColor, isBorder * 0.8);
           gl_FragColor.a = max(gl_FragColor.a, 0.8);
        }
        `);
        };
        super(geometry, material);
        this.customUniforms = customUniforms;
        this.scale.set(params.width ?? 1, params.height ?? 1, 1);
    }
    update(dt) {
        this.customUniforms.uTime.value += dt;
    }
    setColor(hex) {
        this.material.color.setHex(hex);
    }
}
