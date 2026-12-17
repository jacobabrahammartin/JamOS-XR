// @ts-nocheck
import * as THREE from "three";
const DEFAULT_MESSAGE = [
    "PLACE PANELS BACK STATIONARY",
    "TO RETURN TO DEFAULT IMMERSIVE CARD RAIL",
];
const SYMBOLIC_CODE_LINES = [
    "import * as THREE from 'three';",
    "type RailOwner = 'immersive' | 'spatial';",
    "type LayoutMode = 'rail' | 'grid';",
    "const dockAnchor = returnBeacon.getAnchor();",
    "const spatialState = spatialRail.getStationaryState();",
    "const shouldReturn = spatialRail.isGrabbed() && !spatialRail.isStationary();",
    "const defaultRail = immersiveCardRail.restoreMaximized();",
    "const ray = new THREE.Raycaster();",
    "const root = new THREE.Group();",
    "const mode = xrOwnership.activeRailOwner;",
    "const target = cardRailCoordinator.resolveReturnTarget();",
    "spatialRail.forceAnchorAtDock(returnAnchor);",
    "returnBeacon.setMessageLines(messageLines);",
    "nebulaRays.material.uniforms.uTime.value = elapsed;",
    "const panelState = 'grabbed' satisfies SpatialPanelState;",
    "const transition = coordinator.beginSpatialToImmersiveSwap();",
    "const focusIndex = semanticState.focusedIndex;",
    "const gridMode = semanticState.layoutMode === 'grid';",
    "const railMode = semanticState.layoutMode === 'rail';",
    "returnTarget.position.copy(defaultDockWorld);",
];
const SCRAMBLE_GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_<>/\\{}[]()=+-*#$%@&?:;.|";
const _V0 = new THREE.Vector3();
const _V1 = new THREE.Vector3();
const _E0 = new THREE.Euler();
const _DUMMY = new THREE.Object3D();
function clamp01(v) {
    return v <= 0 ? 0 : v >= 1 ? 1 : v;
}
function safeFinite(v, fallback) {
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : fallback;
}
function smoothstep(edge0, edge1, x) {
    if (edge0 === edge1)
        return x < edge0 ? 0 : 1;
    const t = clamp01((x - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
}
function damp(current, target, sharpness, dt) {
    return current + (target - current) * (1 - Math.exp(-Math.max(0.001, sharpness) * Math.max(0, dt)));
}
function lerp(a, b, t) {
    return a + (b - a) * t;
}
function minimumJerk01(value) {
    const t = clamp01(value);
    return t * t * t * (10 + t * (-15 + 6 * t));
}
function seeded01(seed) {
    const s = Math.sin(seed * 12.9898) * 43758.5453123;
    return s - Math.floor(s);
}
function normalizeId(value, fallback) {
    const s = String(value ?? "").trim();
    return s.length ? s : fallback;
}
function disposeMaterial(material) {
    if (!material)
        return;
    if (Array.isArray(material)) {
        for (const m of material)
            disposeMaterial(m);
        return;
    }
    material.dispose();
}
function disposeObjectTree(root) {
    root.traverse((obj) => {
        const anyObj = obj;
        if (anyObj.geometry)
            anyObj.geometry.dispose();
        if (anyObj.material)
            disposeMaterial(anyObj.material);
    });
}
function resolveQualityDefaults(quality) {
    if (quality === "low")
        return { puzzlePieceCount: 34, codeRingCount: 5, raySheetCount: 3, baseRingCount: 3 };
    if (quality === "high")
        return { puzzlePieceCount: 118, codeRingCount: 11, raySheetCount: 7, baseRingCount: 5 };
    return { puzzlePieceCount: 72, codeRingCount: 8, raySheetCount: 5, baseRingCount: 4 };
}
function resolveOptions(options) {
    const quality = options.quality ?? "medium";
    const q = resolveQualityDefaults(quality);
    return {
        id: normalizeId(options.id, "spatial-card-rail-return-beacon"),
        quality,
        height: safeFinite(options.height, 1.45),
        baseRadius: safeFinite(options.baseRadius, 0.16),
        topRadius: safeFinite(options.topRadius, 0.78),
        colorPrimary: new THREE.Color(options.colorPrimary ?? "#20d9ff"),
        colorSecondary: new THREE.Color(options.colorSecondary ?? "#0574ff"),
        colorAccent: new THREE.Color(options.colorAccent ?? "#9eeeff"),
        colorViolet: new THREE.Color(options.colorViolet ?? "#6b5cff"),
        intensity: safeFinite(options.intensity, 1.0),
        fadeSharpness: safeFinite(options.fadeSharpness, 7.8),
        decryptSharpness: safeFinite(options.decryptSharpness, 5.6),
        nearDecryptDistance: safeFinite(options.nearDecryptDistance, 1.15),
        farDecryptDistance: safeFinite(options.farDecryptDistance, 3.0),
        puzzlePieceCount: Math.max(0, Math.floor(options.puzzlePieceCount ?? q.puzzlePieceCount)),
        codeRingCount: Math.max(0, Math.floor(options.codeRingCount ?? q.codeRingCount)),
        raySheetCount: Math.max(0, Math.floor(options.raySheetCount ?? q.raySheetCount)),
        baseRingCount: Math.max(1, Math.floor(options.baseRingCount ?? q.baseRingCount)),
        messageLines: (options.messageLines?.length ? options.messageLines : DEFAULT_MESSAGE).map((s) => String(s)),
        autoFaceCamera: options.autoFaceCamera !== false,
        yawFaceOnly: options.yawFaceOnly !== false,
        messageUpdateRate: Math.max(2, safeFinite(options.messageUpdateRate, 14)),
        codeUpdateRate: Math.max(1, safeFinite(options.codeUpdateRate, 8)),
        returnRadius: safeFinite(options.returnRadius, 0.44),
        compactOpeningOccupancy: clamp01(safeFinite(options.compactOpeningOccupancy, 0.84)),
        compactTopGap: Math.max(0, safeFinite(options.compactTopGap, 0.012)),
        compactScaleMin: Math.max(0.001, safeFinite(options.compactScaleMin, 0.05)),
        compactScaleMax: Math.max(0.001, safeFinite(options.compactScaleMax, 0.24)),
        compactTransitionSeconds: Math.max(0.08, safeFinite(options.compactTransitionSeconds, 0.62)),
        returnTransitionSeconds: Math.max(0.08, safeFinite(options.returnTransitionSeconds, 0.58)),
        renderOrderBase: Math.floor(options.renderOrderBase ?? 11800),
    };
}
const BaseEmitterVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const BaseEmitterFragmentShader = `
  precision highp float;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uIntensity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uRingIndex;
  varying vec2 vUv;
  void main() {
    vec2 c = vUv - vec2(0.5);
    float r = length(c) * 2.0;
    float ring = 1.0 - smoothstep(0.76, 1.0, abs(r - 0.84));
    float scan = 0.5 + 0.5 * sin((r * 18.0) - uTime * (2.4 + uRingIndex * 0.25));
    float pulse = 0.7 + 0.3 * sin(uTime * 2.1 + uRingIndex * 1.77);
    float radial = smoothstep(1.0, 0.18, r);
    float alpha = (ring * 0.75 + radial * 0.28 + scan * ring * 0.20) * pulse;
    alpha *= uOpacity * uIntensity;
    vec3 color = mix(uColorB, uColorA, clamp(ring + radial * 0.25, 0.0, 1.0));
    gl_FragColor = vec4(color, alpha);
  }
`;
const NebulaRayVertexShader = `
  varying vec2 vUv;
  varying vec3 vLocal;
  void main() {
    vUv = uv;
    vLocal = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const NebulaRayFragmentShader = `
  precision highp float;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uIntensity;
  uniform float uDissolve;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  uniform float uPhase;
  varying vec2 vUv;
  varying vec3 vLocal;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0; float a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.02; a *= 0.52; }
    return v;
  }
  void main() {
    float x = abs(vUv.x - 0.5) * 2.0;
    float edge = smoothstep(1.0, 0.15, x);
    float verticalIn = smoothstep(0.0, 0.09, vUv.y);
    float verticalOut = 1.0 - smoothstep(0.86, 1.0, vUv.y);
    float vertical = verticalIn * verticalOut;
    vec2 flowUv = vec2(vUv.x * 3.2 + sin(vUv.y * 5.5 + uPhase) * 0.16, vUv.y * 3.8 - uTime * 0.16 + uPhase);
    float neb = fbm(flowUv * 2.0);
    float vein = smoothstep(0.58, 0.94, fbm(vec2(vUv.x * 5.5 + uTime * 0.12, vUv.y * 8.0 - uTime * 0.38 + uPhase)));
    float lightning = smoothstep(0.965, 1.0, sin((vUv.y * 13.0 + vUv.x * 4.0 - uTime * 1.25 + uPhase) * 3.14159));
    float wire = smoothstep(0.986, 1.0, abs(sin((vUv.y * 9.0 + vUv.x * 3.0 + uTime * 0.72 + uPhase) * 3.14159)));
    float dissolveGate = smoothstep(0.02, 0.22, uDissolve) * (1.0 - smoothstep(0.95, 1.0, vUv.y - (1.0 - uDissolve) * 0.08));
    float alpha = edge * vertical * (0.12 + neb * 0.34 + vein * 0.40 + lightning * 0.18 + wire * 0.09);
    alpha *= uOpacity * uIntensity * dissolveGate;
    vec3 base = mix(uColorB, uColorA, clamp(neb + vein * 0.35, 0.0, 1.0));
    base = mix(base, uColorC, lightning * 0.35);
    gl_FragColor = vec4(base, alpha);
  }
`;
const PuzzleGlassVertexShader = `
  varying vec2 vUv;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vNormalW = normalize(mat3(modelMatrix * instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const PuzzleGlassFragmentShader = `
  precision highp float;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uIntensity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    float edge = max(max(1.0 - smoothstep(0.0, 0.18, vUv.x), 1.0 - smoothstep(0.0, 0.18, vUv.y)), max(smoothstep(0.82, 1.0, vUv.x), smoothstep(0.82, 1.0, vUv.y)));
    float shimmer = 0.5 + 0.5 * sin((vWorld.y * 9.0 + vWorld.x * 4.0 + uTime * 2.3));
    float rim = pow(1.0 - abs(vNormalW.z), 1.8);
    float alpha = (0.08 + edge * 0.35 + rim * 0.25 + shimmer * 0.08) * uOpacity * uIntensity;
    vec3 color = mix(uColorB, uColorA, clamp(edge + shimmer * 0.18, 0.0, 1.0));
    gl_FragColor = vec4(color, alpha);
  }
`;
function makeShaderMaterial(vertexShader, fragmentShader, uniforms) {
    return new THREE.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
    });
}
const GLYPH_5X7 = {
    A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"], B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"], C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"], D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"], E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"], F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"], G: ["01111", "10000", "10000", "10011", "10001", "10001", "01111"], H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"], I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"], J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"], K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"], L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"], M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"], N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"], O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"], P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"], Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"], R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"], S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"], T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"], U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"], V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"], W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"], X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"], Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"], Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"], "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"], "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"], "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"], "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"], "5": ["11111", "10000", "10000", "11110", "00001", "00001", "11110"], "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"], "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"], "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"], "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
    ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"], ",": ["00000", "00000", "00000", "00000", "00000", "01100", "01000"], ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"], ";": ["00000", "01100", "01100", "00000", "01100", "01000", "10000"], "'": ["01100", "00100", "01000", "00000", "00000", "00000", "00000"], '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"], "`": ["01000", "00100", "00010", "00000", "00000", "00000", "00000"], "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"], "_": ["00000", "00000", "00000", "00000", "00000", "00000", "11111"], "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"], "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"], "*": ["00000", "10101", "01110", "11111", "01110", "10101", "00000"], "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"], "\\": ["10000", "01000", "01000", "00100", "00010", "00010", "00001"], "|": ["00100", "00100", "00100", "00100", "00100", "00100", "00100"], "<": ["00010", "00100", "01000", "10000", "01000", "00100", "00010"], ">": ["01000", "00100", "00010", "00001", "00010", "00100", "01000"], "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"], ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"], "[": ["01110", "01000", "01000", "01000", "01000", "01000", "01110"], "]": ["01110", "00010", "00010", "00010", "00010", "00010", "01110"], "{": ["00110", "00100", "00100", "11000", "00100", "00100", "00110"], "}": ["01100", "00100", "00100", "00011", "00100", "00100", "01100"], "#": ["01010", "11111", "01010", "01010", "11111", "01010", "00000"], "$": ["00100", "01111", "10100", "01110", "00101", "11110", "00100"], "%": ["11001", "11010", "00100", "01000", "10110", "00110", "00000"], "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"], "@": ["01110", "10001", "10111", "10101", "10111", "10000", "01111"], "?": ["01110", "10001", "00001", "00010", "00100", "00000", "00100"], "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"], " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};
function normalizeGlyphChar(ch) {
    const c = ch.length ? ch[0] : " ";
    if (GLYPH_5X7[c])
        return c;
    const up = c.toUpperCase();
    if (GLYPH_5X7[up])
        return up;
    return "?";
}
function fitTextToLength(text, length) {
    const safeLength = Math.max(1, Math.floor(length));
    const s = String(text ?? "");
    if (s.length === safeLength)
        return s;
    if (s.length > safeLength)
        return s.slice(0, safeLength);
    return s + " ".repeat(Math.max(0, safeLength - s.length));
}
function repeatTextToLength(text, length) {
    const s = String(text ?? "").length ? String(text) : " ";
    let out = "";
    while (out.length < length)
        out += out.length ? "  " + s : s;
    return out.slice(0, length);
}
function addCellRect(vertices, p0, p1, p2, p3) {
    vertices.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z, p3.x, p3.y, p3.z, p0.x, p0.y, p0.z);
}
function mapHelixPoint(charT, xSub, ySub, radius, angularSpan, phase, rowY, yDrift, charHeight) {
    const angle = phase + (charT - 0.5) * angularSpan + xSub * (angularSpan / 64);
    return new THREE.Vector3(Math.cos(angle) * radius, rowY + ySub * charHeight + (charT - 0.5) * yDrift, Math.sin(angle) * radius);
}
function createVectorTextGeometry(options) {
    const charCount = Math.max(1, Math.floor(options.charCount));
    const text = fitTextToLength(options.text, charCount);
    const charWidth = options.charWidth ?? 0.030;
    const charHeight = options.charHeight ?? 0.050;
    const pixelFill = options.pixelFill ?? 0.66;
    const vertices = [];
    const radius = options.radius ?? 0.5;
    const angularSpan = options.angularSpan ?? Math.PI * 2;
    const phase = options.phase ?? 0;
    const rowY = options.y ?? 0;
    const yDrift = options.yDrift ?? 0;
    const flatWidth = options.flatWidth ?? charCount * charWidth;
    const flatY = options.flatY ?? 0;
    const flatZ = options.flatZ ?? 0;
    const pixelW = charWidth / 5;
    const pixelH = charHeight / 7;
    const halfCellW = pixelW * pixelFill * 0.5;
    const halfCellH = pixelH * pixelFill * 0.5;
    for (let ci = 0; ci < charCount; ci++) {
        const ch = normalizeGlyphChar(text[ci] ?? " ");
        const pattern = GLYPH_5X7[ch] ?? GLYPH_5X7["?"];
        if (ch === " ")
            continue;
        for (let py = 0; py < 7; py++) {
            const row = pattern[py] ?? "00000";
            for (let px = 0; px < 5; px++) {
                if (row[px] !== "1")
                    continue;
                const gx = ((px + 0.5) / 5 - 0.5) * charWidth;
                const gy = (0.5 - (py + 0.5) / 7) * charHeight;
                if (options.mode === "helix") {
                    const charT = (ci + 0.5) / charCount;
                    const subX0 = (gx - halfCellW) / charWidth;
                    const subX1 = (gx + halfCellW) / charWidth;
                    const subY0 = gy - halfCellH;
                    const subY1 = gy + halfCellH;
                    const p0 = mapHelixPoint(charT, subX0, subY0 / charHeight, radius, angularSpan, phase, rowY, yDrift, charHeight);
                    const p1 = mapHelixPoint(charT, subX1, subY0 / charHeight, radius, angularSpan, phase, rowY, yDrift, charHeight);
                    const p2 = mapHelixPoint(charT, subX1, subY1 / charHeight, radius, angularSpan, phase, rowY, yDrift, charHeight);
                    const p3 = mapHelixPoint(charT, subX0, subY1 / charHeight, radius, angularSpan, phase, rowY, yDrift, charHeight);
                    addCellRect(vertices, p0, p1, p2, p3);
                }
                else {
                    const baseX = -flatWidth * 0.5 + (ci + 0.5) * (flatWidth / charCount);
                    const x0 = baseX + gx - halfCellW;
                    const x1 = baseX + gx + halfCellW;
                    const y0 = flatY + gy - halfCellH;
                    const y1 = flatY + gy + halfCellH;
                    addCellRect(vertices, new THREE.Vector3(x0, y0, flatZ), new THREE.Vector3(x1, y0, flatZ), new THREE.Vector3(x1, y1, flatZ), new THREE.Vector3(x0, y1, flatZ));
                }
            }
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geometry.computeBoundingSphere();
    return geometry;
}
function scrambleLine(target, decryptT, time, seed, preserveSpaces = true) {
    const t = clamp01(decryptT);
    let out = "";
    const source = String(target ?? "");
    for (let i = 0; i < source.length; i++) {
        const ch = source[i] ?? " ";
        if (preserveSpaces && ch === " ") {
            out += " ";
            continue;
        }
        const reveal = clamp01((t - seeded01(seed + i * 17.3) * 0.38) / 0.72);
        if (reveal > 0.74) {
            out += ch;
            continue;
        }
        if (reveal > 0.48 && seeded01(seed + i * 33.7 + Math.floor(time * 8)) > 0.42) {
            out += ch;
            continue;
        }
        const glyphIndex = Math.floor(seeded01(seed * 9.1 + i * 11.71 + Math.floor(time * 13.0)) * SCRAMBLE_GLYPHS.length);
        out += SCRAMBLE_GLYPHS[glyphIndex] ?? "#";
    }
    return out;
}
function createPuzzlePieceShape() {
    const s = new THREE.Shape();
    const w = 0.22, h = 0.22, r = 0.028, tab = 0.043;
    s.moveTo(-w * 0.5 + r, -h * 0.5);
    s.lineTo(-0.10, -h * 0.5);
    s.quadraticCurveTo(-0.07, -h * 0.5 - tab, -0.03, -h * 0.5);
    s.lineTo(w * 0.5 - r, -h * 0.5);
    s.quadraticCurveTo(w * 0.5, -h * 0.5, w * 0.5, -h * 0.5 + r);
    s.lineTo(w * 0.5, -0.04);
    s.quadraticCurveTo(w * 0.5 + tab, 0.00, w * 0.5, 0.04);
    s.lineTo(w * 0.5, h * 0.5 - r);
    s.quadraticCurveTo(w * 0.5, h * 0.5, w * 0.5 - r, h * 0.5);
    s.lineTo(0.04, h * 0.5);
    s.quadraticCurveTo(0.0, h * 0.5 + tab, -0.04, h * 0.5);
    s.lineTo(-w * 0.5 + r, h * 0.5);
    s.quadraticCurveTo(-w * 0.5, h * 0.5, -w * 0.5, h * 0.5 - r);
    s.lineTo(-w * 0.5, 0.08);
    s.quadraticCurveTo(-w * 0.5 - tab, 0.04, -w * 0.5, -0.01);
    s.lineTo(-w * 0.5, -h * 0.5 + r);
    s.quadraticCurveTo(-w * 0.5, -h * 0.5, -w * 0.5 + r, -h * 0.5);
    return s;
}
function createTaperedSheetGeometry(height, baseRadius, topRadius) {
    const bottomWidth = Math.max(0.035, baseRadius * 0.82);
    const topWidth = Math.max(0.15, topRadius * 0.72);
    const positions = new Float32Array([-bottomWidth, 0, 0, bottomWidth, 0, 0, topWidth, height, 0, -topWidth, height, 0]);
    const uvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.computeBoundingSphere();
    return geometry;
}
export class SpatialCardRailReturnBeacon extends THREE.Group {
    baseEmitterRoot = new THREE.Group();
    nebulaConeRoot = new THREE.Group();
    codeHelixRoot = new THREE.Group();
    puzzleVortexRoot = new THREE.Group();
    messageRowsRoot = new THREE.Group();
    glowRoot = new THREE.Group();
    options;
    materials = { base: [], rays: [], puzzle: null, codeCore: [], codeGlow: [], messageCore: [], messageGlow: [] };
    puzzleInstances = [];
    puzzleMesh = null;
    codeRows = [];
    instructionRows = [];
    elapsed = 0;
    visibilityT = 0;
    targetVisible = 0;
    decryptT = 0;
    targetDecrypt = 0;
    distanceToUser = Number.POSITIVE_INFINITY;
    disposed = false;
    grabbedSpatialRail = false;
    withinReturnZone = false;
    state = "hidden";
    presentationMode = "dormant";
    presentationState = "dormant";
    compactDockTargetLocalPosition = new THREE.Vector3();
    compactDockScale = 1;
    hasCompactDockTarget = false;
    motionStartPosition = new THREE.Vector3();
    motionStartScale = 1;
    motionElapsed = 0;
    motionDuration = 0;
    constructor(options = {}) {
        super();
        this.options = resolveOptions(options);
        this.name = this.options.id;
        this.visible = false;
        this.matrixAutoUpdate = true;
        this.baseEmitterRoot.name = `${this.options.id}:baseEmitterRoot`;
        this.nebulaConeRoot.name = `${this.options.id}:nebulaConeRoot`;
        this.codeHelixRoot.name = `${this.options.id}:codeHelixRoot`;
        this.puzzleVortexRoot.name = `${this.options.id}:puzzleVortexRoot`;
        this.messageRowsRoot.name = `${this.options.id}:messageRowsRoot`;
        this.glowRoot.name = `${this.options.id}:glowRoot`;
        this.add(this.baseEmitterRoot, this.nebulaConeRoot, this.codeHelixRoot, this.puzzleVortexRoot, this.messageRowsRoot, this.glowRoot);
        this.buildBaseEmitter();
        this.buildNebulaCone();
        this.buildCodeHelixRows();
        this.buildPuzzleVortex();
        this.rebuildInstructionRows();
        this.setLayerOpacity(0);
    }
    getState() { return this.state; }
    getPresentationState() { return this.presentationState; }
    getSnapshot() {
        return {
            state: this.state,
            presentationMode: this.presentationMode,
            presentationState: this.presentationState,
            visible: this.visible,
            visibilityT: this.visibilityT,
            decryptT: this.decryptT,
            distanceToUser: this.distanceToUser,
            withinReturnZone: this.withinReturnZone,
            compactDockScale: this.compactDockScale,
            hasCompactDockTarget: this.hasCompactDockTarget,
            messageVisible: this.messageRowsRoot.visible,
        };
    }
    show(anchorWorldPosition, immediate = false) {
        if (anchorWorldPosition)
            this.setAnchorPosition(anchorWorldPosition);
        this.targetVisible = 1;
        if (immediate)
            this.visibilityT = 1;
        this.visible = true;
        this.state = immediate ? "active-encrypted" : "fading-in";
        if (immediate)
            this.setLayerOpacity(1);
    }
    hide(immediate = false) {
        this.targetVisible = 0;
        if (immediate) {
            this.visibilityT = 0;
            this.targetDecrypt = 0;
            this.decryptT = 0;
            this.visible = false;
            this.state = "hidden";
            this.setLayerOpacity(0);
            return;
        }
        if (this.state !== "hidden")
            this.state = "fading-out";
    }
    setActive(enabled, immediate = false) {
        this.setPresentationMode(enabled ? "return-landmark" : "dormant", immediate);
    }
    setGrabbedSpatialRailState(isGrabbed) {
        this.grabbedSpatialRail = !!isGrabbed;
        this.setActive(this.grabbedSpatialRail, false);
    }
    setDockState(isSpatialGrabbed) { this.setGrabbedSpatialRailState(isSpatialGrabbed); }
    setPresentationMode(mode, immediate = false) {
        const next = mode === "spatial-compact"
            ? "spatial-compact"
            : mode === "return-landmark"
                ? "return-landmark"
                : "dormant";
        if (next === "spatial-compact") {
            if (this.presentationMode === next && (this.presentationState === "launch-pending" || this.presentationState === "launching-to-spatial" || this.presentationState === "spatial-compact"))
                return;
            this.presentationMode = next;
            this.setInstructionPresentationEnabled(false);
            this.show(undefined, true);
            if (immediate && this.hasCompactDockTarget) {
                this.position.copy(this.compactDockTargetLocalPosition);
                this.scale.setScalar(this.compactDockScale);
                this.quaternion.identity();
                this.presentationState = "spatial-compact";
                return;
            }
            this.presentationState = "launch-pending";
            if (this.hasCompactDockTarget)
                this.beginLaunchToSpatial();
            return;
        }
        if (next === "return-landmark") {
            if (this.presentationMode === next && this.presentationState === "return-landmark")
                return;
            this.presentationMode = next;
            this.presentationState = "return-landmark";
            this.position.set(0, 0, 0);
            this.quaternion.identity();
            this.scale.setScalar(1);
            this.setInstructionPresentationEnabled(true);
            this.show(undefined, immediate);
            return;
        }
        if (this.presentationMode === "dormant" && (this.presentationState === "dormant" || this.presentationState === "returning-home")) {
            if (immediate)
                this.forceDormant();
            return;
        }
        this.presentationMode = "dormant";
        this.setInstructionPresentationEnabled(false);
        if (immediate) {
            this.forceDormant();
            return;
        }
        this.beginReturnHome();
    }
    setSpatialCompactDockTarget(worldPosition, openingRadius) {
        if (!worldPosition)
            return false;
        const safeOpeningRadius = Math.max(0.0001, safeFinite(openingRadius, 0));
        const desiredRadius = safeOpeningRadius * this.options.compactOpeningOccupancy;
        const rawScale = desiredRadius / Math.max(0.0001, this.options.topRadius);
        const minScale = Math.min(this.options.compactScaleMin, this.options.compactScaleMax);
        const maxScale = Math.max(this.options.compactScaleMin, this.options.compactScaleMax);
        this.compactDockScale = THREE.MathUtils.clamp(rawScale, minScale, maxScale);
        _V1.copy(worldPosition);
        _V1.y -= this.options.height * this.compactDockScale + this.options.compactTopGap;
        if (this.parent)
            this.parent.worldToLocal(_V1);
        this.compactDockTargetLocalPosition.copy(_V1);
        this.hasCompactDockTarget = true;
        if (this.presentationMode === "spatial-compact" && this.presentationState === "launch-pending")
            this.beginLaunchToSpatial();
        return true;
    }
    setInstructionPresentationEnabled(enabled) {
        const next = !!enabled;
        this.messageRowsRoot.visible = next;
        if (!next) {
            for (const mat of this.materials.messageCore)
                mat.opacity = 0;
            for (const mat of this.materials.messageGlow)
                mat.opacity = 0;
        }
    }
    beginLaunchToSpatial() {
        if (!this.hasCompactDockTarget)
            return;
        this.motionStartPosition.copy(this.position);
        this.motionStartScale = Math.max(0.0001, this.scale.x);
        this.motionElapsed = 0;
        this.motionDuration = this.options.compactTransitionSeconds;
        this.presentationState = "launching-to-spatial";
        this.targetVisible = 1;
        this.visible = true;
    }
    beginReturnHome() {
        if (!this.visible && this.visibilityT <= 0.0001) {
            this.forceDormant();
            return;
        }
        this.motionStartPosition.copy(this.position);
        this.motionStartScale = Math.max(0.0001, this.scale.x);
        this.motionElapsed = 0;
        this.motionDuration = this.options.returnTransitionSeconds;
        this.presentationState = "returning-home";
        this.targetVisible = 1;
        this.visible = true;
    }
    forceDormant() {
        this.presentationMode = "dormant";
        this.presentationState = "dormant";
        this.motionElapsed = 0;
        this.motionDuration = 0;
        this.position.set(0, 0, 0);
        this.quaternion.identity();
        this.scale.setScalar(1);
        this.setInstructionPresentationEnabled(false);
        this.hide(true);
    }
    setAnchorPosition(position) { if (position)
        this.position.copy(position); }
    setAnchorFromObject(object) { if (!object)
        return; object.getWorldPosition(_V0); this.setAnchorPosition(_V0); }
    setMessageLines(lines) {
        this.options.messageLines = (Array.isArray(lines) && lines.length ? lines : DEFAULT_MESSAGE).map((s) => String(s));
        this.rebuildInstructionRows();
    }
    setIntensity(value) { this.options.intensity = Math.max(0, safeFinite(value, this.options.intensity)); }
    setUserDistance(distance) {
        this.distanceToUser = Math.max(0, safeFinite(distance, this.distanceToUser));
        this.targetDecrypt = 1.0 - smoothstep(this.options.nearDecryptDistance, this.options.farDecryptDistance, this.distanceToUser);
    }
    isWithinReturnZone(panelWorldPosition) {
        if (!panelWorldPosition)
            return false;
        this.getWorldPosition(_V0);
        return panelWorldPosition.distanceTo(_V0) <= this.options.returnRadius;
    }
    update(dt, camera) {
        if (this.disposed)
            return;
        const safeDt = Math.min(0.1, Math.max(0, safeFinite(dt, 0)));
        this.elapsed += safeDt;
        this.updatePresentationMotion(safeDt);
        this.updateVisibility(safeDt);
        if (!this.visible && this.visibilityT <= 0.0001)
            return;
        this.updateProximity(camera);
        this.updateCameraFacing(camera);
        this.updateCodeRows(safeDt);
        this.updateInstructionRows();
        this.updatePuzzleInstances();
        this.updateUniforms();
    }
    updatePresentationMotion(dt) {
        if (this.presentationState === "launching-to-spatial") {
            if (!this.hasCompactDockTarget)
                return;
            this.motionElapsed = Math.min(this.motionDuration, this.motionElapsed + dt);
            const raw = this.motionDuration <= 0 ? 1 : this.motionElapsed / this.motionDuration;
            const eased = minimumJerk01(raw);
            this.position.lerpVectors(this.motionStartPosition, this.compactDockTargetLocalPosition, eased);
            this.scale.setScalar(lerp(this.motionStartScale, this.compactDockScale, eased));
            this.quaternion.identity();
            if (raw >= 1) {
                this.position.copy(this.compactDockTargetLocalPosition);
                this.scale.setScalar(this.compactDockScale);
                this.presentationState = "spatial-compact";
            }
            return;
        }
        if (this.presentationState === "spatial-compact") {
            if (this.hasCompactDockTarget) {
                this.position.copy(this.compactDockTargetLocalPosition);
                this.scale.setScalar(this.compactDockScale);
                this.quaternion.identity();
            }
            return;
        }
        if (this.presentationState === "returning-home") {
            this.motionElapsed = Math.min(this.motionDuration, this.motionElapsed + dt);
            const raw = this.motionDuration <= 0 ? 1 : this.motionElapsed / this.motionDuration;
            const eased = minimumJerk01(raw);
            this.position.lerpVectors(this.motionStartPosition, _V0.set(0, 0, 0), eased);
            this.scale.setScalar(lerp(this.motionStartScale, 1, eased));
            this.quaternion.identity();
            if (raw >= 1)
                this.forceDormant();
        }
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        for (const row of [...this.codeRows, ...this.instructionRows]) {
            row.core.geometry.dispose();
            row.glow.geometry.dispose();
            row.core.material.dispose();
            row.glow.material.dispose();
        }
        disposeObjectTree(this);
        this.materials.base.length = 0;
        this.materials.rays.length = 0;
        this.materials.codeCore.length = 0;
        this.materials.codeGlow.length = 0;
        this.materials.messageCore.length = 0;
        this.materials.messageGlow.length = 0;
        this.puzzleMesh = null;
        this.codeRows.length = 0;
        this.instructionRows.length = 0;
    }
    buildBaseEmitter() {
        const count = this.options.baseRingCount;
        for (let i = 0; i < count; i++) {
            const t = count <= 1 ? 0 : i / (count - 1);
            const inner = this.options.baseRadius * (0.24 + t * 0.56);
            const outer = inner + this.options.baseRadius * (0.06 + t * 0.028);
            const geom = new THREE.RingGeometry(inner, outer, 112, 3);
            const mat = makeShaderMaterial(BaseEmitterVertexShader, BaseEmitterFragmentShader, {
                uTime: { value: 0 }, uOpacity: { value: 0 }, uIntensity: { value: this.options.intensity }, uColorA: { value: this.options.colorAccent.clone() }, uColorB: { value: this.options.colorSecondary.clone() }, uRingIndex: { value: i },
            });
            this.materials.base.push(mat);
            const mesh = new THREE.Mesh(geom, mat);
            mesh.name = `${this.options.id}:baseRing:${i}`;
            mesh.rotation.x = -Math.PI * 0.5;
            mesh.renderOrder = this.options.renderOrderBase + i;
            this.baseEmitterRoot.add(mesh);
        }
        const coreGeom = new THREE.CircleGeometry(this.options.baseRadius * 0.26, 72);
        const coreMat = makeShaderMaterial(BaseEmitterVertexShader, BaseEmitterFragmentShader, {
            uTime: { value: 0 }, uOpacity: { value: 0 }, uIntensity: { value: this.options.intensity * 1.15 }, uColorA: { value: this.options.colorAccent.clone() }, uColorB: { value: this.options.colorPrimary.clone() }, uRingIndex: { value: 9 },
        });
        this.materials.base.push(coreMat);
        const core = new THREE.Mesh(coreGeom, coreMat);
        core.name = `${this.options.id}:baseCore`;
        core.rotation.x = -Math.PI * 0.5;
        core.renderOrder = this.options.renderOrderBase + 6;
        this.baseEmitterRoot.add(core);
    }
    buildNebulaCone() {
        const count = Math.max(1, this.options.raySheetCount);
        const geom = createTaperedSheetGeometry(this.options.height, this.options.baseRadius, this.options.topRadius);
        for (let i = 0; i < count; i++) {
            const phase = (i / count) * Math.PI * 2;
            const mat = makeShaderMaterial(NebulaRayVertexShader, NebulaRayFragmentShader, {
                uTime: { value: 0 }, uOpacity: { value: 0 }, uIntensity: { value: this.options.intensity }, uDissolve: { value: 0 }, uColorA: { value: this.options.colorAccent.clone() }, uColorB: { value: this.options.colorPrimary.clone() }, uColorC: { value: this.options.colorViolet.clone() }, uPhase: { value: phase },
            });
            this.materials.rays.push(mat);
            const mesh = new THREE.Mesh(geom.clone(), mat);
            mesh.name = `${this.options.id}:nebulaRaySheet:${i}`;
            mesh.rotation.y = phase;
            mesh.renderOrder = this.options.renderOrderBase + 10 + i;
            this.nebulaConeRoot.add(mesh);
        }
    }
    buildPuzzleVortex() {
        if (this.options.puzzlePieceCount <= 0)
            return;
        const geometry = new THREE.ExtrudeGeometry(createPuzzlePieceShape(), { depth: 0.011, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.004, bevelSegments: 2 });
        geometry.computeVertexNormals();
        const mat = makeShaderMaterial(PuzzleGlassVertexShader, PuzzleGlassFragmentShader, {
            uTime: { value: 0 }, uOpacity: { value: 0 }, uIntensity: { value: this.options.intensity }, uColorA: { value: this.options.colorAccent.clone() }, uColorB: { value: this.options.colorPrimary.clone() },
        });
        this.materials.puzzle = mat;
        const mesh = new THREE.InstancedMesh(geometry, mat, this.options.puzzlePieceCount);
        mesh.name = `${this.options.id}:puzzleVortex`;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.renderOrder = this.options.renderOrderBase + 30;
        this.puzzleVortexRoot.add(mesh);
        this.puzzleMesh = mesh;
        for (let i = 0; i < this.options.puzzlePieceCount; i++) {
            const p = seeded01(i * 19.91 + 7);
            const heightT = Math.pow(seeded01(i * 13.37 + 2.4), 0.68);
            this.puzzleInstances.push({
                angle: seeded01(i * 7.19 + 3.1) * Math.PI * 2,
                heightT,
                radiusBias: 0.74 + seeded01(i * 5.43 + 1.9) * 0.42,
                scale: lerp(0.38, 1.15, Math.pow(p, 1.25)),
                orbitSpeed: lerp(0.05, 0.17, seeded01(i * 9.91 + 4.2)) * (seeded01(i * 3.17) > 0.5 ? 1 : -1),
                spinSpeed: lerp(0.25, 0.82, seeded01(i * 8.23 + 1.5)),
                wobble: lerp(0.008, 0.038, seeded01(i * 1.43 + 8.0)),
                phase: seeded01(i * 6.17 + 5.3) * Math.PI * 2,
            });
        }
    }
    buildCodeHelixRows() {
        const count = Math.max(0, this.options.codeRingCount);
        for (let i = 0; i < count; i++) {
            const heightT = count <= 1 ? 0.5 : i / (count - 1);
            const y = lerp(this.options.height * 0.14, this.options.height * 0.91, heightT);
            const radius = lerp(this.options.baseRadius * 1.35, this.options.topRadius * 0.96, heightT);
            const seed = 1000 + i * 31.7;
            const charCount = Math.max(56, Math.floor(lerp(58, 112, heightT)));
            const targetText = repeatTextToLength(SYMBOLIC_CODE_LINES[i % SYMBOLIC_CODE_LINES.length], charCount);
            const row = this.createCodeRibbonRow({ targetText, charCount, radius, height: y, phase: seeded01(seed) * Math.PI * 2, angularSpan: Math.PI * 2.18, spinSpeed: lerp(-0.12, 0.16, seeded01(seed + 9.2)), yDrift: lerp(-0.025, 0.025, seeded01(seed + 4.1)), decryptBias: lerp(0.24, 0.62, seeded01(seed + 1.5)), seed, instruction: false, opacity: 0.92 });
            this.codeRows.push(row);
            this.codeHelixRoot.add(row.root);
        }
    }
    rebuildInstructionRows() {
        for (const row of this.instructionRows) {
            this.messageRowsRoot.remove(row.root);
            row.core.geometry.dispose();
            row.glow.geometry.dispose();
            row.core.material.dispose();
            row.glow.material.dispose();
        }
        this.instructionRows.length = 0;
        const lines = this.options.messageLines.length ? this.options.messageLines : DEFAULT_MESSAGE;
        const lineHeight = 0.084;
        const startY = this.options.height * 0.60 + (lines.length - 1) * lineHeight * 0.5;
        for (let i = 0; i < lines.length; i++) {
            const line = String(lines[i] ?? "").toUpperCase();
            const charCount = Math.max(36, Math.min(64, Math.ceil(line.length + 4)));
            const row = this.createCodeRibbonRow({ targetText: fitTextToLength(line, charCount), charCount, radius: 0, height: startY - i * lineHeight, phase: 0, angularSpan: Math.PI * 1.4, spinSpeed: 0, yDrift: 0, decryptBias: 0, seed: 5000 + i * 97.1, instruction: true, opacity: 1.0 });
            row.root.name = `${this.options.id}:instructionRow:${i}`;
            row.root.position.set(0, row.height, -this.options.topRadius * 0.72);
            this.instructionRows.push(row);
            this.messageRowsRoot.add(row.root);
        }
    }
    createCodeRibbonRow(args) {
        const root = new THREE.Group();
        root.name = args.instruction ? `${this.options.id}:instructionCodeRow` : `${this.options.id}:spiralCodeRow`;
        const displayedText = scrambleLine(fitTextToLength(args.targetText, args.charCount), 0, this.elapsed, args.seed, true);
        const geom = args.instruction
            ? createVectorTextGeometry({ mode: "flat", text: displayedText, charCount: args.charCount, charWidth: 0.027, charHeight: 0.048, pixelFill: 0.62, flatWidth: Math.min(1.42, args.charCount * 0.027), flatY: 0, flatZ: 0 })
            : createVectorTextGeometry({ mode: "helix", text: displayedText, charCount: args.charCount, radius: args.radius, angularSpan: args.angularSpan, phase: args.phase, y: args.height, yDrift: args.yDrift, charWidth: 0.026, charHeight: 0.044, pixelFill: 0.58 });
        const coreMat = new THREE.LineBasicMaterial({ color: args.instruction ? this.options.colorAccent : this.options.colorPrimary, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true });
        const glowMat = new THREE.LineBasicMaterial({ color: args.instruction ? this.options.colorAccent : this.options.colorSecondary, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true });
        if (args.instruction) {
            this.materials.messageCore.push(coreMat);
            this.materials.messageGlow.push(glowMat);
        }
        else {
            this.materials.codeCore.push(coreMat);
            this.materials.codeGlow.push(glowMat);
        }
        const glow = new THREE.LineSegments(geom.clone(), glowMat);
        const core = new THREE.LineSegments(geom, coreMat);
        glow.name = `${root.name}:glow`;
        core.name = `${root.name}:core`;
        glow.renderOrder = this.options.renderOrderBase + (args.instruction ? 44 : 22);
        core.renderOrder = glow.renderOrder + 1;
        root.add(glow, core);
        return { root, core, glow, targetText: fitTextToLength(args.targetText, args.charCount), displayedText, charCount: args.charCount, radius: args.radius, height: args.height, angularSpan: args.angularSpan, phase: args.phase, spinSpeed: args.spinSpeed, yDrift: args.yDrift, decryptBias: args.decryptBias, opacity: args.opacity, lastTextUpdate: -999, seed: args.seed, instruction: args.instruction };
    }
    updateVisibility(dt) {
        this.visibilityT = damp(this.visibilityT, this.targetVisible, this.options.fadeSharpness, dt);
        this.decryptT = damp(this.decryptT, this.targetDecrypt * this.visibilityT, this.options.decryptSharpness, dt);
        if (this.visibilityT > 0.002)
            this.visible = true;
        if (this.targetVisible <= 0 && this.visibilityT <= 0.003) {
            this.visible = false;
            this.state = "hidden";
            this.visibilityT = 0;
            this.decryptT = 0;
            this.targetDecrypt = 0;
            this.setLayerOpacity(0);
            return;
        }
        if (this.targetVisible > 0) {
            if (this.visibilityT < 0.96)
                this.state = "fading-in";
            else if (this.decryptT > 0.82)
                this.state = "active-readable";
            else if (this.decryptT > 0.08)
                this.state = "active-decrypting";
            else
                this.state = "active-encrypted";
        }
        else
            this.state = "fading-out";
        this.setLayerOpacity(this.visibilityT);
    }
    updateProximity(camera) {
        void camera;
        // Pass 69.17: no headset/camera proximity-driven UI state. Beacon text
        // readability is driven by its own visible/decrypt state, not head distance.
        if (this.targetVisible > 0)
            this.targetDecrypt = 1;
        else
            this.targetDecrypt = 0;
    }
    updateCameraFacing(camera) {
        void camera;
        // Pass 69.17: ReturnBeacon rows are beacon/stage anchored. No Jam OS XR UI
        // may face or follow the headset camera.
        return;
    }
    updateCodeRows(dt) {
        const cadence = 1 / this.options.codeUpdateRate;
        for (const row of this.codeRows) {
            row.root.rotation.y += row.spinSpeed * dt;
            const localDecrypt = clamp01((this.decryptT * 0.62) - row.decryptBias);
            const nextText = scrambleLine(row.targetText, localDecrypt, this.elapsed, row.seed, true);
            if (nextText !== row.displayedText && this.elapsed - row.lastTextUpdate >= cadence) {
                row.displayedText = nextText;
                row.lastTextUpdate = this.elapsed;
                this.replaceCodeRowGeometry(row, nextText);
            }
            const op = this.visibilityT * row.opacity * (0.32 + 0.38 * localDecrypt);
            row.core.material.opacity = op * 0.74;
            row.glow.material.opacity = op * 0.28;
        }
    }
    updateInstructionRows() {
        if (!this.messageRowsRoot.visible)
            return;
        const cadence = 1 / this.options.messageUpdateRate;
        for (const row of this.instructionRows) {
            const nextText = scrambleLine(row.targetText, this.decryptT, this.elapsed, row.seed, true);
            if (nextText !== row.displayedText && this.elapsed - row.lastTextUpdate >= cadence) {
                row.displayedText = nextText;
                row.lastTextUpdate = this.elapsed;
                this.replaceCodeRowGeometry(row, nextText);
            }
            const readability = smoothstep(0.18, 0.82, this.decryptT);
            const op = this.visibilityT * (0.26 + readability * 0.84) * row.opacity;
            row.core.material.opacity = op;
            row.glow.material.opacity = op * (0.38 + readability * 0.34);
        }
    }
    replaceCodeRowGeometry(row, text) {
        const nextGeometry = row.instruction
            ? createVectorTextGeometry({ mode: "flat", text, charCount: row.charCount, charWidth: 0.027, charHeight: 0.048, pixelFill: 0.62, flatWidth: Math.min(1.42, row.charCount * 0.027), flatY: 0, flatZ: 0 })
            : createVectorTextGeometry({ mode: "helix", text, charCount: row.charCount, radius: row.radius, angularSpan: row.angularSpan, phase: row.phase, y: row.height, yDrift: row.yDrift, charWidth: 0.026, charHeight: 0.044, pixelFill: 0.58 });
        const oldCore = row.core.geometry, oldGlow = row.glow.geometry;
        row.core.geometry = nextGeometry;
        row.glow.geometry = nextGeometry.clone();
        oldCore.dispose();
        oldGlow.dispose();
    }
    updatePuzzleInstances() {
        if (!this.puzzleMesh)
            return;
        const h = this.options.height, base = this.options.baseRadius, top = this.options.topRadius;
        const visibleScale = smoothstep(0.05, 0.85, this.visibilityT);
        for (let i = 0; i < this.puzzleInstances.length; i++) {
            const p = this.puzzleInstances[i];
            let heightT = p.heightT + this.elapsed * 0.018 * (0.55 + p.scale * 0.25);
            heightT = heightT - Math.floor(heightT);
            const radius = lerp(base * 1.8, top * 1.04, heightT) * p.radiusBias;
            const spiral = heightT * Math.PI * 4.8;
            const angle = p.angle + this.elapsed * p.orbitSpeed + spiral;
            const wobble = Math.sin(this.elapsed * 1.6 + p.phase) * p.wobble;
            _DUMMY.position.set(Math.cos(angle) * (radius + wobble), h * heightT + Math.sin(this.elapsed * 0.9 + p.phase) * 0.025, Math.sin(angle) * (radius + wobble));
            _E0.set(Math.sin(this.elapsed * p.spinSpeed + p.phase) * 0.35, angle + Math.PI * 0.5, Math.cos(this.elapsed * p.spinSpeed * 0.8 + p.phase) * 0.25);
            _DUMMY.quaternion.setFromEuler(_E0);
            _DUMMY.scale.setScalar(p.scale * lerp(0.036, 0.078, heightT) * visibleScale);
            _DUMMY.updateMatrix();
            this.puzzleMesh.setMatrixAt(i, _DUMMY.matrix);
        }
        this.puzzleMesh.instanceMatrix.needsUpdate = true;
    }
    updateUniforms() {
        const visible = this.visibilityT, dissolve = smoothstep(0.0, 1.0, visible), intensity = this.options.intensity;
        for (let i = 0; i < this.materials.base.length; i++) {
            const mat = this.materials.base[i];
            mat.uniforms.uTime.value = this.elapsed;
            mat.uniforms.uOpacity.value = visible * (0.76 + Math.sin(this.elapsed * 1.6 + i) * 0.06);
            mat.uniforms.uIntensity.value = intensity;
        }
        for (const mat of this.materials.rays) {
            mat.uniforms.uTime.value = this.elapsed;
            mat.uniforms.uOpacity.value = visible;
            mat.uniforms.uIntensity.value = intensity;
            mat.uniforms.uDissolve.value = dissolve;
        }
        if (this.materials.puzzle) {
            this.materials.puzzle.uniforms.uTime.value = this.elapsed;
            this.materials.puzzle.uniforms.uOpacity.value = visible * 0.82;
            this.materials.puzzle.uniforms.uIntensity.value = intensity;
        }
        const breathe = 0.92 + Math.sin(this.elapsed * 1.35) * 0.08;
        this.nebulaConeRoot.scale.setScalar(lerp(0.92, 1.0, visible) * breathe);
        this.baseEmitterRoot.scale.setScalar(lerp(0.86, 1.0, visible));
        this.codeHelixRoot.scale.setScalar(lerp(0.88, 1.0, visible));
        this.puzzleVortexRoot.scale.setScalar(lerp(0.82, 1.0, visible));
    }
    setLayerOpacity(opacity) {
        const v = clamp01(opacity);
        for (const mat of this.materials.base)
            mat.uniforms.uOpacity.value = v;
        for (const mat of this.materials.rays)
            mat.uniforms.uOpacity.value = v;
        if (this.materials.puzzle)
            this.materials.puzzle.uniforms.uOpacity.value = v;
        for (const mat of this.materials.codeCore)
            mat.opacity = v * 0.3;
        for (const mat of this.materials.codeGlow)
            mat.opacity = v * 0.14;
        for (const mat of this.materials.messageCore)
            mat.opacity = v * 0.3;
        for (const mat of this.materials.messageGlow)
            mat.opacity = v * 0.14;
    }
}
export default SpatialCardRailReturnBeacon;
