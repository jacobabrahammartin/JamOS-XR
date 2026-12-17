import * as THREE from 'three';
/* -------------------------------------------------------------------------- */
/* SHARED GLSL                                 */
/* -------------------------------------------------------------------------- */
const VERTEX_SHADER_BASE = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;
const FRAGMENT_HEAD = `
  precision mediump float;
  varying vec2 vUv;
  
  uniform float uTime;
  uniform vec2 uResolution;
  uniform float uOpacity;
  uniform float uIntensity;
  uniform float uSpeed;
  uniform float uSeed;
  uniform float uReducedMotion; // 0.0 or 1.0

  #define PI 3.14159265359
`;
const FRAGMENT_UTILS = `
  // -- Utils --
  float random(vec2 st) {
    return fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453123);
  }

  float random(float n) {
    return fract(sin(n) * 43758.5453123);
  }

  vec2 rotate2D(vec2 _st, float _angle) {
    _st -= 0.5;
    _st =  mat2(cos(_angle),-sin(_angle), sin(_angle),cos(_angle)) * _st;
    _st += 0.5;
    return _st;
  }

  // 2D Noise
  float noise(in vec2 st) {
    vec2 i = floor(st);
    vec2 f = fract(st);
    float a = random(i);
    float b = random(i + vec2(1.0, 0.0));
    float c = random(i + vec2(0.0, 1.0));
    float d = random(i + vec2(1.0, 1.0));
    vec2 u = f*f*(3.0-2.0*f);
    return mix(a, b, u.x) + (c - a)* u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
  }
`;
/* -------------------------------------------------------------------------- */
/* UNIFORM FACTORY                             */
/* -------------------------------------------------------------------------- */
const createBaseUniforms = () => ({
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uOpacity: { value: 1.0 },
    uIntensity: { value: 1.0 },
    uSpeed: { value: 1.0 },
    uSeed: { value: Math.random() * 100.0 },
    uReducedMotion: { value: 0.0 }
});
/* -------------------------------------------------------------------------- */
/* VISUAL DEFINITIONS                          */
/* -------------------------------------------------------------------------- */
const VISUALS = {};
/** 1. C# / Matrix Stream */
VISUALS['csharp'] = {
    id: 'csharp',
    title: 'Matrix Stream',
    vertexShader: VERTEX_SHADER_BASE,
    createUniforms: createBaseUniforms,
    fragmentShader: `
    ${FRAGMENT_HEAD}
    ${FRAGMENT_UTILS}

    float textChar(vec2 gridPos, float t) {
      float r = random(floor(gridPos) + floor(t * 8.0));
      vec2 f = fract(gridPos);
      return step(0.5, random(floor(f * 3.0) + r * 10.0));
    }

    void main() {
      float rows = 40.0;
      vec2 st = vUv;
      st.x *= uResolution.x / uResolution.y;
      vec2 ipos = floor(st * rows);
      
      float moveSpeed = (uReducedMotion > 0.5) ? 0.0 : 1.0;
      float t = uTime * uSpeed * moveSpeed + uSeed;

      float fallSpeed = random(ipos.x) * 0.5 + 0.5;
      float y = -vUv.y - t * fallSpeed;
      
      float streamPos = fract(y);
      float trail = smoothstep(0.8, 1.0, streamPos);
      float fade = smoothstep(0.0, 0.4, streamPos);
      
      float glyph = textChar(st * rows, t);
      
      vec3 color = vec3(0.0, 1.0, 0.4); 
      float alpha = glyph * trail * fade;
      
      if(streamPos > 0.95) {
        color = vec3(0.8, 1.0, 0.9);
        alpha += 0.5;
      }

      alpha *= uOpacity * uIntensity;
      
      alpha *= smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
      alpha *= smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.9, vUv.y);

      gl_FragColor = vec4(color * alpha, alpha);
    }
  `
};
/** 2. Three.js / Web Network */
VISUALS['threejs'] = {
    id: 'threejs',
    title: 'Web Network',
    vertexShader: VERTEX_SHADER_BASE,
    createUniforms: createBaseUniforms,
    fragmentShader: `
    ${FRAGMENT_HEAD}
    ${FRAGMENT_UTILS}
    #define NODES 12

    void main() {
      vec2 uv = vUv;
      uv.x *= uResolution.x / uResolution.y;
      
      float t = uTime * 0.2 * uSpeed;
      if (uReducedMotion > 0.5) t = 0.0;
      t += uSeed;

      float alphaAcc = 0.0;
      vec2 points[NODES];
      
      for(int i = 0; i < NODES; i++) {
        float fi = float(i);
        float r = 0.3 + random(fi) * 0.4;
        float ang = t * (random(fi + 1.0) - 0.5) + fi;
        vec2 center = vec2(0.5 * uResolution.x / uResolution.y, 0.5);
        points[i] = center + vec2(cos(ang), sin(ang)) * r;
      }

      for(int i = 0; i < NODES; i++) {
        vec2 p = points[i];
        float dist = length(uv - p);
        float glow = 0.005 / (dist * dist + 0.0001);
        alphaAcc += clamp(glow, 0.0, 1.0) * 0.5;

        for(int j = i + 1; j < NODES; j++) {
          vec2 p2 = points[j];
          vec2 dir = p2 - p;
          float len = length(dir);
          if(len < 0.35) {
            vec2 pa = uv - p;
            float h = clamp(dot(pa, dir)/dot(dir,dir), 0.0, 1.0);
            float dLine = length(pa - dir * h);
            float lineInt = smoothstep(0.005 * uIntensity, 0.001, dLine);
            lineInt *= (1.0 - len / 0.35); 
            alphaAcc += lineInt * 0.4;
          }
        }
      }

      vec3 c1 = vec3(0.1, 0.4, 0.9);
      vec3 c2 = vec3(0.9, 0.5, 0.1);
      vec3 color = mix(c1, c2, sin(t + uv.x)*0.5 + 0.5);
      
      float finalAlpha = min(alphaAcc, 1.0) * uOpacity * uIntensity;
      gl_FragColor = vec4(color * finalAlpha, finalAlpha);
    }
  `
};
VISUALS['webdev'] = { ...VISUALS['threejs'], id: 'webdev' };
/** 3. Circuit */
VISUALS['circuit'] = {
    id: 'circuit',
    title: 'Hardware Trace',
    vertexShader: VERTEX_SHADER_BASE,
    createUniforms: createBaseUniforms,
    fragmentShader: `
    ${FRAGMENT_HEAD}
    ${FRAGMENT_UTILS}

    void main() {
      vec2 st = vUv;
      vec2 grid = vec2(10.0, 10.0);
      vec2 ipos = floor(st * grid);
      
      float t = uTime * uSpeed + uSeed;
      if (uReducedMotion > 0.5) t = uSeed;

      float n = noise(ipos * 0.5 + t * 0.1);
      vec2 f = fract(st * grid);
      float line = 0.0;
      
      if (n > 0.5) line = step(0.45, f.y) - step(0.55, f.y);
      else line = step(0.45, f.x) - step(0.55, f.x);
      
      float pulse = fract(st.x + st.y - t * 0.5);
      float pulseMask = smoothstep(0.4, 0.6, pulse) - smoothstep(0.6, 0.8, pulse);
      
      vec3 color = vec3(1.0, 0.8, 0.2);
      float alpha = line * (0.2 + pulseMask * 0.8) * uOpacity * uIntensity;
      gl_FragColor = vec4(color * alpha, alpha);
    }
  `
};
/** 4. Hologrid */
VISUALS['hologrid'] = {
    id: 'hologrid',
    title: 'Security Scan',
    vertexShader: VERTEX_SHADER_BASE,
    createUniforms: createBaseUniforms,
    fragmentShader: `
    ${FRAGMENT_HEAD}
    ${FRAGMENT_UTILS}

    void main() {
      vec2 uv = vUv - 0.5;
      uv.y += 0.25;
      float fov = 0.5 / max(abs(uv.y), 0.001);
      vec2 gridUv = vec2(uv.x * fov, fov);
      
      float t = uTime * uSpeed + uSeed;
      if (uReducedMotion > 0.5) t = uSeed;
      gridUv.y += t;

      vec2 grid = fract(gridUv * 2.0);
      float line = step(0.95, grid.x) + step(0.95, grid.y);
      float scan = fract(t * 0.5 - uv.y * 2.0);
      float beam = smoothstep(0.0, 0.2, scan) * smoothstep(0.5, 0.0, scan);
      float mask = smoothstep(0.0, 0.2, abs(uv.y)) * smoothstep(0.5, 0.0, abs(uv.x));

      vec3 col = vec3(1.0, 0.1, 0.3);
      float alpha = (line * 0.3 + beam) * mask * uOpacity * uIntensity;
      gl_FragColor = vec4(col * alpha, alpha);
    }
  `
};
/** 5. Neon Waves */
VISUALS['neonwaves'] = {
    id: 'neonwaves',
    title: 'Creative Flow',
    vertexShader: VERTEX_SHADER_BASE,
    createUniforms: createBaseUniforms,
    fragmentShader: `
    ${FRAGMENT_HEAD}
    ${FRAGMENT_UTILS}

    float fbm(in vec2 st) {
      float v = 0.0;
      float a = 0.5;
      vec2 shift = vec2(100.0);
      mat2 rot = mat2(cos(0.5), sin(0.5), -sin(0.5), cos(0.50));
      for (int i = 0; i < 4; ++i) {
        v += a * noise(st);
        st = rot * st * 2.0 + shift;
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 st = vUv * 3.0;
      float t = uTime * 0.2 * uSpeed + uSeed;
      if (uReducedMotion > 0.5) t = uSeed;

      vec2 q = vec2(0.);
      q.x = fbm(st + 0.00 * t);
      q.y = fbm(st + vec2(1.0));

      vec2 r = vec2(0.);
      r.x = fbm(st + 1.0 * q + vec2(1.7, 9.2) + 0.15 * t);
      r.y = fbm(st + 1.0 * q + vec2(8.3, 2.8) + 0.126 * t);

      float f = fbm(st + r);

      vec3 c1 = vec3(0.1, 0.0, 0.3);
      vec3 c2 = vec3(0.0, 0.6, 0.9);
      vec3 c3 = vec3(0.9, 0.1, 0.6);

      vec3 color = mix(c1, c2, clamp(length(q), 0.0, 1.0));
      color = mix(color, c3, clamp(length(r), 0.0, 1.0));
      
      float alpha = smoothstep(0.1, 0.9, f*f*f + 0.6 * f*f + 0.5 * f);
      alpha *= uOpacity * uIntensity;

      gl_FragColor = vec4(color * alpha, alpha);
    }
  `
};
/** 6. Constellation */
VISUALS['constellation'] = {
    id: 'constellation',
    title: 'Cloud Data',
    vertexShader: VERTEX_SHADER_BASE,
    createUniforms: createBaseUniforms,
    fragmentShader: `
    ${FRAGMENT_HEAD}
    ${FRAGMENT_UTILS}

    void main() {
      vec2 st = vUv;
      st.x *= uResolution.x/uResolution.y;
      
      float t = uTime * 0.05 * uSpeed + uSeed;
      if (uReducedMotion > 0.5) t = uSeed;

      vec2 grid = vec2(8.0);
      vec2 ipos = floor(st * grid);
      vec2 fpos = fract(st * grid);

      vec2 starPos = vec2(random(ipos), random(ipos + 1.0));
      starPos += 0.2 * vec2(sin(t + starPos.x*10.0), cos(t + starPos.y*10.0));
      
      float dist = length(fpos - starPos);
      float glow = 0.02 / dist;
      float twinkle = 0.5 + 0.5 * sin(t * 5.0 + random(ipos)*10.0);
      
      vec3 color = vec3(0.8, 0.9, 1.0);
      float alpha = smoothstep(0.1, 0.9, glow * twinkle);
      
      float neb = noise(st * 2.0 + t * 0.2);
      alpha += neb * 0.1;

      alpha *= uOpacity * uIntensity;
      gl_FragColor = vec4(color * alpha, alpha);
    }
  `
};
/** 7. Voxel Fog */
VISUALS['voxelfog'] = {
    id: 'voxelfog',
    title: 'System Block',
    vertexShader: VERTEX_SHADER_BASE,
    createUniforms: createBaseUniforms,
    fragmentShader: `
    ${FRAGMENT_HEAD}
    ${FRAGMENT_UTILS}

    void main() {
      vec2 uv = vUv;
      uv.x *= uResolution.x/uResolution.y;
      
      vec2 iso = rotate2D(uv, PI / 4.0);
      iso.y *= 0.577;
      
      float scale = 20.0;
      vec2 grid = floor(iso * scale);
      
      float t = uTime * uSpeed * 0.5 + uSeed;
      if (uReducedMotion > 0.5) t = uSeed;

      float h = noise(grid * 0.2 + t);
      
      vec2 f = fract(iso * scale);
      float border = step(0.05, f.x) * step(0.05, f.y) * step(f.x, 0.95) * step(f.y, 0.95);
      
      float alpha = (1.0 - border) * 0.5;
      alpha += step(0.6, h) * 0.3;
      
      vec3 color = vec3(0.7, 0.8, 0.9);
      alpha *= uOpacity * uIntensity;
      gl_FragColor = vec4(color * alpha, alpha);
    }
  `
};
/** 8. Glitch Bars */
VISUALS['glitchbars'] = {
    id: 'glitchbars',
    title: 'QA Glitch',
    vertexShader: VERTEX_SHADER_BASE,
    createUniforms: createBaseUniforms,
    fragmentShader: `
    ${FRAGMENT_HEAD}
    ${FRAGMENT_UTILS}

    void main() {
      vec2 uv = vUv;
      float t = uTime * uSpeed * 2.0 + uSeed;
      if (uReducedMotion > 0.5) t = floor(t * 0.1);

      float bar = step(0.95, random(floor(uv.y * 20.0) + t));
      float shift = (random(t) - 0.5) * 0.1 * bar;
      
      float r = 1.0 - smoothstep(0.4, 0.5, length(vec2(uv.x + shift, uv.y) - 0.5));
      float g = 1.0 - smoothstep(0.4, 0.5, length(vec2(uv.x, uv.y) - 0.5));
      float b = 1.0 - smoothstep(0.4, 0.5, length(vec2(uv.x - shift, uv.y) - 0.5));
      
      vec3 color = vec3(r, g, b);
      float scan = sin(uv.y * 200.0) * 0.1;
      
      float alpha = ((r+g+b) * 0.3 + bar * 0.2 + scan) * uOpacity * uIntensity;
      gl_FragColor = vec4(color * alpha, alpha);
    }
  `
};
/* -------------------------------------------------------------------------- */
/* EXPORTS                                     */
/* -------------------------------------------------------------------------- */
export const SKILLS_BACKDROP_VISUALS = VISUALS;
export const SKILLS_BACKDROP_VISUAL_LIST = [
    VISUALS.csharp,
    VISUALS.threejs,
    VISUALS.circuit,
    VISUALS.hologrid,
    VISUALS.neonwaves,
    VISUALS.constellation,
    VISUALS.voxelfog,
    VISUALS.glitchbars
];
