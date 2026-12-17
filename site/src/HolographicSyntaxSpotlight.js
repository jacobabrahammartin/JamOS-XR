import * as THREE from 'three';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
const STYLE_ID = 'hs-spotlight-styles';
const ROOT_CLASS = 'hs-spotlight-root';
const CANVAS_CLASS = 'hs-spotlight-canvas';
const DEFAULTS = {
    fontUrl: 'https://unpkg.com/three@0.160.0/examples/fonts/helvetiker_bold.typeface.json',
    particleCountPerType: 150,
    renderTargetSize: 768,
    diskRadius: 7.25,
    numArms: 5,
    twistFactor: Math.PI * 4.0,
    pixelRatioMax: 2,
    pauseWhenHidden: true,
    autoStart: true,
    previewEnabled: true,
    reducedMotion: false,
    mode: 'desktop',
    coreScale: 0.46,
    coreIntensity: 0.58,
    streamIntensity: 1.18,
    streamWidth: 0.082,
    streamSharpness: 1.38,
    cameraZ: 20,
    maxDeltaSeconds: 1 / 30,
    colors: [
        new THREE.Color(0x00ffff),
        new THREE.Color(0x0088ff),
        new THREE.Color(0x00ff00),
        new THREE.Color(0xffa500),
    ],
    glyphs: ['{', '}', '<', '>', '/', 'TS', 'C#', 'THREE'],
};
function buildVortexVertexShader(numArms, twistFactor) {
    return `
precision highp float;

uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform float uTime;
uniform float uDiskRadius;
uniform float uGlobalIntensity;
uniform float uMotionScale;

attribute vec3 position;
attribute vec3 normal;
attribute mat4 instanceMatrix;
attribute vec3 aColor;
attribute float aRadiusBase;
attribute float aArmIndex;
attribute float aAngleOffset;
attribute float aAngularJitter;
attribute float aSpeed;
attribute float aSpinSpeed;
attribute float aPulseOffset;
attribute float aBrightness;

varying vec3 vColor;
varying vec3 vViewNormal;
varying vec3 vViewPosition;
varying float vAlpha;
varying float vPulse;
varying float vRadial;
varying float vBrightness;

const float TAU = 6.28318530718;
const float NUM_ARMS = ${numArms.toFixed(1)};
const float TWIST_FACTOR = ${twistFactor.toFixed(8)};

void main() {
    float timeFactor = uTime * uMotionScale;
    float progress = fract(aRadiusBase + (timeFactor * aSpeed * 0.048));
    float radialShape = pow(progress, 0.90);
    float radius = radialShape * uDiskRadius;

    float armAngle = (aArmIndex / max(1.0, NUM_ARMS)) * TAU;
    float twist = -progress * TWIST_FACTOR;
    float wobble = sin((timeFactor * 0.74) + aPulseOffset) * aAngularJitter * uMotionScale;
    float angle = armAngle + twist + aAngleOffset + wobble;

    float localSpin = (timeFactor * aSpinSpeed) + aPulseOffset;
    mat2 localRotation = mat2(cos(localSpin), -sin(localSpin), sin(localSpin), cos(localSpin));

    vec3 localPosition = position;
    localPosition.xy = localRotation * localPosition.xy;

    vec4 instancedLocal = instanceMatrix * vec4(localPosition, 1.0);
    vec3 orbitOffset = vec3(cos(angle) * radius, sin(angle) * radius, 0.0);
    vec3 worldPosition = instancedLocal.xyz + orbitOffset;

    vec4 mvPosition = modelViewMatrix * vec4(worldPosition, 1.0);
    vec3 mvNormal = normalize((modelViewMatrix * instanceMatrix * vec4(normal, 0.0)).xyz);

    float fadeIn = smoothstep(0.014, 0.082, progress);
    float fadeOut = 1.0 - smoothstep(0.84, 1.0, progress);
    float edgeAtten = 1.0 - smoothstep(0.88, 1.0, radialShape);
    float centerSuppression = smoothstep(0.03, 0.12, progress);
    float pulse = 0.90 + 0.10 * sin((timeFactor * 1.8) + aPulseOffset);

    vColor = aColor;
    vViewNormal = mvNormal;
    vViewPosition = -mvPosition.xyz;
    vPulse = pulse;
    vRadial = progress;
    vBrightness = aBrightness;
    vAlpha = fadeIn * fadeOut * edgeAtten * centerSuppression * uGlobalIntensity;

    gl_Position = projectionMatrix * mvPosition;
}
`;
}
const VORTEX_FRAGMENT_SHADER = `
precision highp float;

varying vec3 vColor;
varying vec3 vViewNormal;
varying vec3 vViewPosition;
varying float vAlpha;
varying float vPulse;
varying float vRadial;
varying float vBrightness;

void main() {
    vec3 normal = normalize(vViewNormal);
    vec3 viewDir = normalize(vViewPosition);

    float ndv = max(dot(normal, viewDir), 0.0);
    float fresnel = pow(1.0 - ndv, 3.35);
    float rim = pow(1.0 - ndv, 1.2);
    float centerGate = smoothstep(0.12, 0.34, vRadial);
    float outerGate = 1.0 - smoothstep(0.78, 1.0, vRadial);

    vec3 glassBase = vColor * (0.10 + centerGate * 0.14);
    vec3 edgeGlow = vColor * fresnel * 1.45;
    vec3 rimGlow = vColor * rim * 0.38;
    vec3 coolSpec = vec3(0.92, 0.98, 1.0) * (fresnel * 0.05 + rim * 0.04);

    vec3 finalColor = (glassBase + edgeGlow + rimGlow + coolSpec) * (vPulse * vBrightness) * outerGate;
    float alpha = vAlpha * (0.18 + fresnel * 0.34 + rim * 0.10) * centerGate * outerGate;

    if (alpha <= 0.004) discard;
    gl_FragColor = vec4(finalColor, alpha);
}
`;
const NEBULA_VERTEX_SHADER = `
varying vec2 vUv;

void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.999999, 1.0);
}
`;
const NEBULA_FRAGMENT_SHADER = `
precision mediump float;

uniform float uTime;
uniform float uIntensity;
uniform float uMotionScale;
uniform vec2 uResolution;

varying vec2 vUv;

vec2 hash2(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}

float noise(vec2 p) {
    const float K1 = 0.366025404;
    const float K2 = 0.211324865;

    vec2 i = floor(p + (p.x + p.y) * K1);
    vec2 a = p - i + (i.x + i.y) * K2;
    float m = step(a.y, a.x);
    vec2 o = vec2(m, 1.0 - m);
    vec2 b = a - o + K2;
    vec2 c = a - 1.0 + 2.0 * K2;

    vec3 h = max(0.5 - vec3(dot(a, a), dot(b, b), dot(c, c)), 0.0);
    vec3 n = h * h * h * h * vec3(
        dot(a, hash2(i + vec2(0.0))),
        dot(b, hash2(i + o)),
        dot(c, hash2(i + vec2(1.0)))
    );

    return dot(n, vec3(70.0));
}

float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    mat2 rot = mat2(0.877582562, 0.479425539, -0.479425539, 0.877582562);

    for (int i = 0; i < 4; i++) {
        value += amplitude * noise(p);
        p = rot * p * 2.02 + vec2(23.41, 41.37);
        amplitude *= 0.5;
    }

    return value;
}

void main() {
    vec2 uv = vUv * 2.0 - 1.0;
    uv.x *= uResolution.x / max(uResolution.y, 1.0);

    float radial = length(uv);
    float diskMask = 1.0 - smoothstep(0.82, 1.0, radial);
    float softDisk = 1.0 - smoothstep(0.02, 0.96, radial);

    float t = uTime * 0.18 * uMotionScale;
    vec2 p = uv * 2.0 + vec2(t * 0.58, -t * 0.42);

    float q = fbm(p);
    float r = fbm(p * 1.85 - vec2(t * 1.02, t * 0.64));
    float s = fbm(p * 0.72 + vec2(12.7, -8.4));

    vec3 col = vec3(0.0);
    col += vec3(0.0, 0.09, 0.17) * smoothstep(0.14, 0.98, q) * 0.22;
    col += vec3(0.0, 0.13, 0.08) * smoothstep(0.12, 0.96, r) * 0.16;
    col += vec3(0.14, 0.05, 0.0) * pow(max(s - q * 0.34, 0.0), 1.35) * 0.16;

    float core = exp(-radial * radial * 14.0);
    vec3 coreGlow = vec3(0.65, 0.88, 1.0) * core * 0.12;

    vec3 finalColor = (col * softDisk + coreGlow) * uIntensity;
    float alpha = diskMask * (0.42 + core * 0.10) * uIntensity;

    gl_FragColor = vec4(finalColor, alpha);
}
`;
const STREAMS_VERTEX_SHADER = `
varying vec2 vUv;

void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.999997, 1.0);
}
`;
function buildStreamsFragmentShader(numArms, twistFactor) {
    return `
precision highp float;

uniform float uTime;
uniform float uIntensity;
uniform float uMotionScale;
uniform float uCoreScale;
uniform float uStreamIntensity;
uniform float uStreamWidth;
uniform float uStreamSharpness;

varying vec2 vUv;

const float TAU = 6.28318530718;
const float NUM_ARMS = ${numArms.toFixed(1)};
const float TWIST_FACTOR = ${twistFactor.toFixed(8)};

float angleWrap(float a) {
    return atan(sin(a), cos(a));
}

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
    vec2 uv = vUv * 2.0 - 1.0;
    float radius = length(uv);
    float angle = atan(uv.y, uv.x);
    float timeFactor = uTime * uMotionScale;
    float swirlDrift = timeFactor * 0.14;

    float lane = 0.0;
    float dust = 0.0;
    float glint = 0.0;

    for (int i = 0; i < 8; i++) {
        if (float(i) >= NUM_ARMS) break;
        float armPhase = (float(i) / NUM_ARMS) * TAU + swirlDrift;
        float target = armPhase - radius * TWIST_FACTOR;
        float dist = abs(angleWrap(angle - target));

        float laneWidth = mix(0.010, 0.050, radius) * uStreamWidth;
        float laneProfile = exp(-pow(dist / max(laneWidth, 0.0001), 2.0) * (2.2 / max(uStreamSharpness, 0.001)));

        float dustWidth = laneWidth * 2.0;
        float dustProfile = exp(-pow(dist / max(dustWidth, 0.0001), 2.0) * 1.15);

        float pulse = 0.90 + 0.10 * sin(timeFactor * 2.0 + radius * 15.0 + float(i) * 1.13);
        float sparkle = 0.5 + 0.5 * sin(timeFactor * 5.0 + radius * 42.0 + float(i) * 1.87);

        lane += laneProfile * pulse;
        dust += dustProfile * (0.55 + 0.45 * sparkle);
        glint += laneProfile * pow(sparkle, 5.0);
    }

    float coreGuard = smoothstep(0.11 * uCoreScale + 0.02, 0.28 * uCoreScale + 0.08, radius);
    float innerBand = smoothstep(0.06, 0.18, radius);
    float outerMask = 1.0 - smoothstep(0.84, 1.0, radius);
    float ringMask = innerBand * outerMask * coreGuard;

    lane = pow(lane / max(NUM_ARMS, 1.0), 1.12);
    dust = pow(dust / max(NUM_ARMS, 1.0), 1.45);
    glint = pow(glint / max(NUM_ARMS, 1.0), 1.1);

    float noisy = hash(floor(uv * 180.0) + floor(timeFactor * 8.0));
    float twinkle = step(0.88, noisy) * dust * 0.35;

    float composition = ringMask * uIntensity * uStreamIntensity;

    vec3 whiteLane = vec3(1.0, 0.97, 0.93) * lane * composition * 0.82;
    vec3 cyanGlow = vec3(0.12, 0.95, 1.0) * lane * composition * 0.38;
    vec3 blueGlow = vec3(0.06, 0.42, 1.0) * dust * composition * 0.22;
    vec3 greenAccent = vec3(0.00, 1.0, 0.55) * dust * composition * 0.06;
    vec3 orangeAccent = vec3(1.0, 0.58, 0.10) * glint * composition * 0.11;
    vec3 starDust = vec3(1.0, 0.98, 0.96) * (glint * 0.30 + twinkle) * composition * 0.26;

    vec3 streamColor = whiteLane + cyanGlow + blueGlow + greenAccent + orangeAccent + starDust;
    float alpha = (lane * 0.30 + dust * 0.12 + glint * 0.06 + twinkle * 0.08) * composition;

    if (alpha <= 0.002) discard;
    gl_FragColor = vec4(streamColor, alpha);
}
`;
}
const CORE_VERTEX_SHADER = `
varying vec2 vUv;

void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.999998, 1.0);
}
`;
const CORE_FRAGMENT_SHADER = `
precision mediump float;

uniform float uTime;
uniform float uIntensity;
uniform float uMotionScale;
uniform float uCoreScale;
uniform float uCoreIntensity;

varying vec2 vUv;

void main() {
    vec2 uv = (vUv * 2.0 - 1.0) / max(uCoreScale, 0.0001);
    float radial = length(uv);

    float inner = exp(-radial * radial * 82.0);
    float halo = exp(-radial * radial * 14.0);
    float swirl = smoothstep(0.18, 0.04, abs(radial - 0.10));
    float pulse = 0.97 + 0.03 * sin(uTime * 2.1 * uMotionScale);

    vec3 color = vec3(1.0, 0.975, 0.93) * inner * 0.34;
    color += vec3(0.88, 0.95, 1.0) * halo * 0.10;
    color += vec3(0.05, 0.80, 1.0) * swirl * 0.05;

    float alpha = (inner * 0.24 + halo * 0.08 + swirl * 0.03) * uIntensity * uCoreIntensity * pulse;
    if (alpha <= 0.002) discard;
    gl_FragColor = vec4(color * uIntensity * uCoreIntensity * pulse, alpha);
}
`;
function injectStyles() {
    if (document.getElementById(STYLE_ID))
        return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
        .${ROOT_CLASS} {
            position: absolute;
            inset: 0;
            overflow: hidden;
            pointer-events: none;
            background: transparent;
            contain: strict;
        }

        .${CANVAS_CLASS} {
            display: block;
            width: 100%;
            height: 100%;
        }
    `;
    document.head.appendChild(style);
}
function removeStyles() {
    document.getElementById(STYLE_ID)?.remove();
}
function centerGeometry(geometry) {
    geometry.computeBoundingBox();
    geometry.center();
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
}
function createPuzzlePieceGeometry() {
    const shape = new THREE.Shape();
    const size = 0.50;
    shape.moveTo(-size, -size);
    shape.lineTo(-size * 0.5, -size);
    shape.bezierCurveTo(-size * 0.5, -size * 1.68, size * 0.5, -size * 1.68, size * 0.5, -size);
    shape.lineTo(size, -size);
    shape.lineTo(size, -size * 0.5);
    shape.bezierCurveTo(size * 1.68, -size * 0.5, size * 1.68, size * 0.5, size, size * 0.5);
    shape.lineTo(size, size);
    shape.lineTo(size * 0.5, size);
    shape.bezierCurveTo(size * 0.5, size * 0.28, -size * 0.5, size * 0.28, -size * 0.5, size);
    shape.lineTo(-size, size);
    shape.lineTo(-size, size * 0.5);
    shape.bezierCurveTo(-size * 0.28, size * 0.5, -size * 0.28, -size * 0.5, -size, -size * 0.5);
    shape.lineTo(-size, -size);
    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: 0.16,
        curveSegments: 6,
        bevelEnabled: true,
        bevelThickness: 0.028,
        bevelSize: 0.026,
        bevelOffset: 0,
        bevelSegments: 2,
    });
    return centerGeometry(geometry);
}
function createGlyphGeometry(font, glyph) {
    const size = glyph.length >= 5 ? 0.90 : glyph.length >= 2 ? 1.08 : 1.18;
    const depth = glyph.length >= 5 ? 0.14 : glyph.length >= 2 ? 0.17 : 0.19;
    const geometry = new TextGeometry(glyph, {
        font,
        size,
        depth,
        curveSegments: glyph.length >= 5 ? 2 : 3,
        bevelEnabled: true,
        bevelThickness: 0.022,
        bevelSize: 0.016,
        bevelOffset: 0,
        bevelSegments: 2,
    });
    return centerGeometry(geometry);
}
export class HolographicSyntaxSpotlight {
    static fontCache = new Map();
    static activeOwnedInstances = 0;
    ownsRenderer;
    renderer;
    mount;
    fontUrl;
    pauseWhenHidden;
    autoStart;
    pixelRatioMax;
    previewEnabled;
    particleCountPerType;
    renderTargetSize;
    diskRadius;
    numArms;
    twistFactor;
    mode;
    reducedMotion;
    coreScale;
    coreIntensity;
    streamIntensity;
    streamWidth;
    streamSharpness;
    scene;
    camera;
    previewScene;
    previewCamera;
    previewMaterial;
    previewRoot;
    renderTarget;
    resizeObserver = null;
    mountPositionPatched = false;
    disposableGeometries = [];
    meshes = [];
    vortexMaterial;
    nebulaMaterial;
    streamMaterial;
    coreMaterial;
    tempClearColor = new THREE.Color();
    animationFrameId = null;
    clock = new THREE.Clock(false);
    elapsed = 0;
    intensity = 1.0;
    blend = 1.0;
    enabled = true;
    initialized = false;
    initializing = null;
    disposed = false;
    playing = false;
    constructor(options = {}) {
        this.ownsRenderer = !options.renderer;
        this.renderer = options.renderer ?? new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            depth: true,
            stencil: false,
            powerPreference: 'high-performance',
            premultipliedAlpha: false,
        });
        this.mount = this.ownsRenderer ? (options.mount ?? document.body) : null;
        this.fontUrl = options.fontUrl ?? DEFAULTS.fontUrl;
        this.pauseWhenHidden = options.pauseWhenHidden ?? DEFAULTS.pauseWhenHidden;
        this.autoStart = options.autoStart ?? DEFAULTS.autoStart;
        this.pixelRatioMax = Math.max(1, options.pixelRatioMax ?? DEFAULTS.pixelRatioMax);
        this.previewEnabled = options.previewEnabled ?? DEFAULTS.previewEnabled;
        this.particleCountPerType = Math.max(1, Math.floor(options.particleCountPerType ?? DEFAULTS.particleCountPerType));
        this.renderTargetSize = Math.max(128, Math.floor(options.renderTargetSize ?? DEFAULTS.renderTargetSize));
        this.diskRadius = Math.max(1, options.diskRadius ?? DEFAULTS.diskRadius);
        this.numArms = Math.max(1, Math.floor(options.numArms ?? DEFAULTS.numArms));
        this.twistFactor = options.twistFactor ?? DEFAULTS.twistFactor;
        this.mode = options.mode ?? DEFAULTS.mode;
        this.reducedMotion = options.reducedMotion ?? DEFAULTS.reducedMotion;
        this.coreScale = THREE.MathUtils.clamp(options.coreScale ?? DEFAULTS.coreScale, 0.2, 1.6);
        this.coreIntensity = THREE.MathUtils.clamp(options.coreIntensity ?? DEFAULTS.coreIntensity, 0, 2);
        this.streamIntensity = THREE.MathUtils.clamp(options.streamIntensity ?? DEFAULTS.streamIntensity, 0, 2);
        this.streamWidth = THREE.MathUtils.clamp(options.streamWidth ?? DEFAULTS.streamWidth, 0.4, 2.5);
        this.streamSharpness = THREE.MathUtils.clamp(options.streamSharpness ?? DEFAULTS.streamSharpness, 0.35, 2.5);
        this.scene = new THREE.Scene();
        const halfFrustum = this.diskRadius * 1.18;
        this.camera = new THREE.OrthographicCamera(-halfFrustum, halfFrustum, halfFrustum, -halfFrustum, 0.1, 100);
        this.camera.position.set(0, 0, DEFAULTS.cameraZ);
        this.camera.lookAt(0, 0, 0);
        this.renderTarget = this.createRenderTarget(this.renderTargetSize);
        this.vortexMaterial = new THREE.RawShaderMaterial({
            vertexShader: buildVortexVertexShader(this.numArms, this.twistFactor),
            fragmentShader: VORTEX_FRAGMENT_SHADER,
            uniforms: {
                uTime: { value: 0 },
                uDiskRadius: { value: this.diskRadius },
                uGlobalIntensity: { value: this.intensity * this.blend },
                uMotionScale: { value: this.getMotionScale() },
            },
            transparent: true,
            depthWrite: false,
            depthTest: true,
            blending: THREE.NormalBlending,
            side: THREE.DoubleSide,
            toneMapped: false,
        });
        this.nebulaMaterial = new THREE.ShaderMaterial({
            vertexShader: NEBULA_VERTEX_SHADER,
            fragmentShader: NEBULA_FRAGMENT_SHADER,
            uniforms: {
                uTime: { value: 0 },
                uIntensity: { value: this.intensity * this.blend },
                uMotionScale: { value: this.getMotionScale() },
                uResolution: { value: new THREE.Vector2(this.renderTargetSize, this.renderTargetSize) },
            },
            transparent: true,
            depthWrite: false,
            depthTest: false,
            blending: THREE.NormalBlending,
            toneMapped: false,
        });
        this.streamMaterial = new THREE.ShaderMaterial({
            vertexShader: STREAMS_VERTEX_SHADER,
            fragmentShader: buildStreamsFragmentShader(this.numArms, this.twistFactor),
            uniforms: {
                uTime: { value: 0 },
                uIntensity: { value: this.intensity * this.blend },
                uMotionScale: { value: this.getMotionScale() },
                uCoreScale: { value: this.coreScale },
                uStreamIntensity: { value: this.streamIntensity },
                uStreamWidth: { value: this.streamWidth },
                uStreamSharpness: { value: this.streamSharpness },
            },
            transparent: true,
            depthWrite: false,
            depthTest: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
        });
        this.coreMaterial = new THREE.ShaderMaterial({
            vertexShader: CORE_VERTEX_SHADER,
            fragmentShader: CORE_FRAGMENT_SHADER,
            uniforms: {
                uTime: { value: 0 },
                uIntensity: { value: this.intensity * this.blend },
                uMotionScale: { value: this.getMotionScale() },
                uCoreScale: { value: this.coreScale },
                uCoreIntensity: { value: this.coreIntensity },
            },
            transparent: true,
            depthWrite: false,
            depthTest: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
        });
        const nebulaPlane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.nebulaMaterial);
        nebulaPlane.frustumCulled = false;
        nebulaPlane.renderOrder = 0;
        this.scene.add(nebulaPlane);
        this.disposableGeometries.push(nebulaPlane.geometry);
        const streamPlane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.streamMaterial);
        streamPlane.frustumCulled = false;
        streamPlane.renderOrder = 1;
        this.scene.add(streamPlane);
        this.disposableGeometries.push(streamPlane.geometry);
        const corePlane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.coreMaterial);
        corePlane.frustumCulled = false;
        corePlane.renderOrder = 2;
        this.scene.add(corePlane);
        this.disposableGeometries.push(corePlane.geometry);
        if (this.ownsRenderer) {
            injectStyles();
            HolographicSyntaxSpotlight.activeOwnedInstances += 1;
            this.renderer.outputColorSpace = THREE.SRGBColorSpace;
            this.renderer.setClearColor(0x000000, 0);
            this.renderer.domElement.className = CANVAS_CLASS;
            if (this.mount && this.previewEnabled) {
                const computed = window.getComputedStyle(this.mount);
                if (computed.position === 'static' && this.mount !== document.body) {
                    this.mount.style.position = 'relative';
                    this.mountPositionPatched = true;
                }
                const root = document.createElement('div');
                root.className = ROOT_CLASS;
                root.appendChild(this.renderer.domElement);
                this.mount.appendChild(root);
                this.previewRoot = root;
                this.previewScene = new THREE.Scene();
                this.previewCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
                this.previewMaterial = new THREE.MeshBasicMaterial({
                    map: this.renderTarget.texture,
                    transparent: true,
                    depthWrite: false,
                    depthTest: false,
                    toneMapped: false,
                });
                const previewQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.previewMaterial);
                previewQuad.frustumCulled = false;
                this.previewScene.add(previewQuad);
                this.disposableGeometries.push(previewQuad.geometry);
                if (typeof ResizeObserver !== 'undefined') {
                    this.resizeObserver = new ResizeObserver(this.handleOwnedResize);
                    this.resizeObserver.observe(this.mount);
                }
                window.addEventListener('resize', this.handleOwnedResize, { passive: true });
                this.handleOwnedResize();
            }
            else {
                this.previewRoot = null;
                this.previewScene = null;
                this.previewCamera = null;
                this.previewMaterial = null;
            }
            if (this.pauseWhenHidden) {
                document.addEventListener('visibilitychange', this.handleVisibilityChange, { passive: true });
            }
        }
        else {
            this.previewRoot = null;
            this.previewScene = null;
            this.previewCamera = null;
            this.previewMaterial = null;
        }
    }
    initialize() {
        if (this.initializing)
            return this.initializing;
        this.initializing = (async () => {
            const font = await HolographicSyntaxSpotlight.loadFont(this.fontUrl);
            if (this.disposed)
                return this;
            const geometries = [createPuzzlePieceGeometry()];
            for (const glyph of DEFAULTS.glyphs) {
                geometries.push(createGlyphGeometry(font, glyph));
            }
            for (const geometry of geometries) {
                this.createInstancedMesh(geometry, this.particleCountPerType);
            }
            this.initialized = true;
            this.syncUniformState();
            if (this.ownsRenderer && this.autoStart && this.enabled && (!document.hidden || !this.pauseWhenHidden)) {
                this.play();
            }
            return this;
        })();
        return this.initializing;
    }
    get texture() {
        return this.renderTarget.texture;
    }
    get target() {
        return this.renderTarget;
    }
    get isReady() {
        return this.initialized && !this.disposed;
    }
    setEnabled(value) {
        if (this.enabled === value)
            return;
        this.enabled = value;
        this.syncUniformState();
        if (!value) {
            this.pause();
        }
        else if (this.ownsRenderer && this.autoStart && this.initialized && (!document.hidden || !this.pauseWhenHidden)) {
            this.play();
        }
    }
    setBlend(value) {
        this.blend = THREE.MathUtils.clamp(value, 0, 1);
        this.syncUniformState();
    }
    setIntensity(value) {
        this.intensity = THREE.MathUtils.clamp(value, 0, 2);
        this.syncUniformState();
    }
    setReducedMotion(value) {
        if (this.reducedMotion === value)
            return;
        this.reducedMotion = value;
        this.syncUniformState();
    }
    setMode(mode) {
        if (this.mode === mode)
            return;
        this.mode = mode;
        this.syncUniformState();
    }
    setCoreScale(value) {
        this.coreScale = THREE.MathUtils.clamp(value, 0.2, 1.6);
        this.syncUniformState();
    }
    setCoreIntensity(value) {
        this.coreIntensity = THREE.MathUtils.clamp(value, 0, 2);
        this.syncUniformState();
    }
    setStreamIntensity(value) {
        this.streamIntensity = THREE.MathUtils.clamp(value, 0, 2);
        this.syncUniformState();
    }
    setStreamWidth(value) {
        this.streamWidth = THREE.MathUtils.clamp(value, 0.4, 2.5);
        this.syncUniformState();
    }
    setStreamSharpness(value) {
        this.streamSharpness = THREE.MathUtils.clamp(value, 0.35, 2.5);
        this.syncUniformState();
    }
    setRenderTargetSize(size) {
        const next = Math.max(128, Math.floor(size));
        if (next === this.renderTargetSize || this.disposed)
            return;
        this.renderTargetSize = next;
        this.renderTarget.dispose();
        this.renderTarget = this.createRenderTarget(this.renderTargetSize);
        this.nebulaMaterial.uniforms.uResolution.value.set(this.renderTargetSize, this.renderTargetSize);
        if (this.previewMaterial) {
            this.previewMaterial.map = this.renderTarget.texture;
            this.previewMaterial.needsUpdate = true;
        }
    }
    update(deltaSeconds) {
        if (!this.initialized || this.disposed)
            return;
        if (!this.enabled && this.blend <= 0.0001)
            return;
        const delta = Math.min(Math.max(0, deltaSeconds), DEFAULTS.maxDeltaSeconds);
        this.elapsed += delta;
        this.vortexMaterial.uniforms.uTime.value = this.elapsed;
        this.nebulaMaterial.uniforms.uTime.value = this.elapsed;
        this.streamMaterial.uniforms.uTime.value = this.elapsed;
        this.coreMaterial.uniforms.uTime.value = this.elapsed;
    }
    render() {
        if (!this.initialized || this.disposed)
            return;
        const previousTarget = this.renderer.getRenderTarget();
        const previousXREnabled = this.renderer.xr.enabled;
        const previousAutoClear = this.renderer.autoClear;
        this.renderer.getClearColor(this.tempClearColor);
        const previousClearAlpha = this.renderer.getClearAlpha();
        this.renderer.xr.enabled = false;
        this.renderer.autoClear = true;
        this.renderer.setRenderTarget(this.renderTarget);
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.clear(true, true, true);
        const visibleStrength = this.enabled ? this.blend * this.intensity : 0;
        if (visibleStrength > 0.0001) {
            this.renderer.render(this.scene, this.camera);
        }
        this.renderer.setRenderTarget(previousTarget);
        this.renderer.setClearColor(this.tempClearColor, previousClearAlpha);
        this.renderer.autoClear = previousAutoClear;
        this.renderer.xr.enabled = previousXREnabled;
        if (this.ownsRenderer && this.previewScene && this.previewCamera) {
            this.renderer.setRenderTarget(null);
            this.renderer.setClearColor(0x000000, 0);
            this.renderer.clear(true, true, true);
            this.renderer.render(this.previewScene, this.previewCamera);
            this.renderer.setClearColor(this.tempClearColor, previousClearAlpha);
        }
    }
    tick(deltaSeconds) {
        this.update(deltaSeconds);
        this.render();
    }
    play() {
        if (!this.ownsRenderer || this.playing || this.disposed || !this.initialized || !this.enabled)
            return;
        this.playing = true;
        this.clock.start();
        this.animate();
    }
    pause() {
        if (!this.playing)
            return;
        this.playing = false;
        this.clock.stop();
        if (this.animationFrameId !== null) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.pause();
        if (this.ownsRenderer) {
            if (this.pauseWhenHidden) {
                document.removeEventListener('visibilitychange', this.handleVisibilityChange);
            }
            window.removeEventListener('resize', this.handleOwnedResize);
            this.resizeObserver?.disconnect();
            this.resizeObserver = null;
            this.previewRoot?.remove();
            this.renderer.dispose();
            this.renderer.forceContextLoss();
            if (this.mount && this.mountPositionPatched) {
                this.mount.style.position = '';
                this.mountPositionPatched = false;
            }
            HolographicSyntaxSpotlight.activeOwnedInstances = Math.max(0, HolographicSyntaxSpotlight.activeOwnedInstances - 1);
            if (HolographicSyntaxSpotlight.activeOwnedInstances === 0) {
                removeStyles();
            }
        }
        for (const mesh of this.meshes) {
            this.scene.remove(mesh);
        }
        this.meshes.length = 0;
        for (const geometry of this.disposableGeometries) {
            geometry.dispose();
        }
        this.disposableGeometries.length = 0;
        this.vortexMaterial.dispose();
        this.nebulaMaterial.dispose();
        this.streamMaterial.dispose();
        this.coreMaterial.dispose();
        this.renderTarget.dispose();
        this.previewMaterial?.dispose();
    }
    createInstancedMesh(geometry, count) {
        const mesh = new THREE.InstancedMesh(geometry, this.vortexMaterial, count);
        mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
        mesh.frustumCulled = false;
        mesh.renderOrder = 3;
        const colors = new Float32Array(count * 3);
        const radiusBase = new Float32Array(count);
        const armIndex = new Float32Array(count);
        const angleOffset = new Float32Array(count);
        const angularJitter = new Float32Array(count);
        const speed = new Float32Array(count);
        const spinSpeed = new Float32Array(count);
        const pulseOffset = new Float32Array(count);
        const brightness = new Float32Array(count);
        const matrix = new THREE.Matrix4();
        const quaternion = new THREE.Quaternion();
        const euler = new THREE.Euler();
        const scale = new THREE.Vector3();
        const translation = new THREE.Vector3(0, 0, 0);
        for (let i = 0; i < count; i += 1) {
            const uniformScale = 0.11 + Math.random() * 0.22;
            scale.setScalar(uniformScale);
            euler.set((Math.random() - 0.5) * 0.14, (Math.random() - 0.5) * 0.14, Math.random() * Math.PI * 2);
            quaternion.setFromEuler(euler);
            matrix.compose(translation, quaternion, scale);
            mesh.setMatrixAt(i, matrix);
            const color = DEFAULTS.colors[(Math.random() * DEFAULTS.colors.length) | 0];
            const c = i * 3;
            colors[c + 0] = color.r;
            colors[c + 1] = color.g;
            colors[c + 2] = color.b;
            const radialSeed = Math.random();
            radiusBase[i] = Math.pow(radialSeed, 0.82);
            armIndex[i] = (Math.random() * this.numArms) | 0;
            angleOffset[i] = (Math.random() + Math.random() - 1.0) * 0.34;
            angularJitter[i] = 0.006 + Math.random() * 0.015;
            speed[i] = 0.42 + Math.random() * 0.78;
            spinSpeed[i] = (Math.random() - 0.5) * 3.8;
            pulseOffset[i] = Math.random() * Math.PI * 2;
            brightness[i] = 0.92 + Math.random() * 0.30;
        }
        geometry.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3).setUsage(THREE.StaticDrawUsage));
        geometry.setAttribute('aRadiusBase', new THREE.InstancedBufferAttribute(radiusBase, 1).setUsage(THREE.StaticDrawUsage));
        geometry.setAttribute('aArmIndex', new THREE.InstancedBufferAttribute(armIndex, 1).setUsage(THREE.StaticDrawUsage));
        geometry.setAttribute('aAngleOffset', new THREE.InstancedBufferAttribute(angleOffset, 1).setUsage(THREE.StaticDrawUsage));
        geometry.setAttribute('aAngularJitter', new THREE.InstancedBufferAttribute(angularJitter, 1).setUsage(THREE.StaticDrawUsage));
        geometry.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(speed, 1).setUsage(THREE.StaticDrawUsage));
        geometry.setAttribute('aSpinSpeed', new THREE.InstancedBufferAttribute(spinSpeed, 1).setUsage(THREE.StaticDrawUsage));
        geometry.setAttribute('aPulseOffset', new THREE.InstancedBufferAttribute(pulseOffset, 1).setUsage(THREE.StaticDrawUsage));
        geometry.setAttribute('aBrightness', new THREE.InstancedBufferAttribute(brightness, 1).setUsage(THREE.StaticDrawUsage));
        mesh.instanceMatrix.needsUpdate = true;
        this.meshes.push(mesh);
        this.disposableGeometries.push(geometry);
        this.scene.add(mesh);
    }
    animate = () => {
        if (!this.playing || this.disposed)
            return;
        this.animationFrameId = requestAnimationFrame(this.animate);
        const delta = Math.min(this.clock.getDelta(), DEFAULTS.maxDeltaSeconds);
        this.update(delta);
        this.render();
    };
    handleVisibilityChange = () => {
        if (!this.ownsRenderer || !this.pauseWhenHidden || this.disposed || !this.initialized)
            return;
        if (document.hidden) {
            this.pause();
        }
        else if (this.autoStart && this.enabled) {
            this.play();
        }
    };
    handleOwnedResize = () => {
        if (!this.ownsRenderer || this.disposed || !this.mount || !this.previewEnabled)
            return;
        const width = this.mount === document.body
            ? Math.max(1, window.innerWidth)
            : Math.max(1, Math.round(this.mount.getBoundingClientRect().width));
        const height = this.mount === document.body
            ? Math.max(1, window.innerHeight)
            : Math.max(1, Math.round(this.mount.getBoundingClientRect().height));
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pixelRatioMax));
        this.renderer.setSize(width, height, false);
    };
    createRenderTarget(size) {
        const target = new THREE.WebGLRenderTarget(size, size, {
            format: THREE.RGBAFormat,
            depthBuffer: true,
            stencilBuffer: false,
            magFilter: THREE.LinearFilter,
            minFilter: THREE.LinearFilter,
            generateMipmaps: false,
        });
        if ('samples' in target && this.renderer.capabilities.isWebGL2) {
            target.samples = 4;
        }
        return target;
    }
    syncUniformState() {
        const finalIntensity = this.enabled ? this.intensity * this.blend : 0;
        const motionScale = this.getMotionScale();
        this.vortexMaterial.uniforms.uGlobalIntensity.value = finalIntensity;
        this.vortexMaterial.uniforms.uMotionScale.value = motionScale;
        this.vortexMaterial.uniforms.uDiskRadius.value = this.diskRadius;
        this.nebulaMaterial.uniforms.uIntensity.value = finalIntensity;
        this.nebulaMaterial.uniforms.uMotionScale.value = motionScale;
        this.streamMaterial.uniforms.uIntensity.value = finalIntensity;
        this.streamMaterial.uniforms.uMotionScale.value = motionScale;
        this.streamMaterial.uniforms.uCoreScale.value = this.coreScale;
        this.streamMaterial.uniforms.uStreamIntensity.value = this.streamIntensity;
        this.streamMaterial.uniforms.uStreamWidth.value = this.streamWidth;
        this.streamMaterial.uniforms.uStreamSharpness.value = this.streamSharpness;
        this.coreMaterial.uniforms.uIntensity.value = finalIntensity;
        this.coreMaterial.uniforms.uMotionScale.value = motionScale;
        this.coreMaterial.uniforms.uCoreScale.value = this.coreScale;
        this.coreMaterial.uniforms.uCoreIntensity.value = this.coreIntensity;
    }
    getMotionScale() {
        if (this.reducedMotion)
            return 0.35;
        switch (this.mode) {
            case 'vr':
                return 0.92;
            case 'ar':
                return 0.82;
            default:
                return 1.0;
        }
    }
    static loadFont(fontUrl) {
        const cached = this.fontCache.get(fontUrl);
        if (cached)
            return cached;
        const loader = new FontLoader();
        const promise = new Promise((resolve, reject) => {
            loader.load(fontUrl, resolve, undefined, reject);
        });
        this.fontCache.set(fontUrl, promise);
        return promise;
    }
}
export default HolographicSyntaxSpotlight;
