import * as THREE from 'three';
import { addXRBakedUILuminanceModeListener } from '../assets/JamOSXRBakedUILuminanceAuthority.js';

const AUTHORED_RIPPLE_ROOT = 'Circle ripple wire grid';
const TIME_WRAP_SECONDS = 4096;
const SHADER_CACHE_KEY = 'pass69.453-system-overview-embedded-digital-ripple-v1';

const DEFAULT_PROFILE = Object.freeze({
    ellipseRadii: Object.freeze([4.0, 2.261]),
    center: Object.freeze([0, 0]),
    amplitude: 0.14,
    spatialFrequency: 18.0,
    temporalFrequency: 1.28,
    phaseOffsetRadians: Math.PI * 0.5,
    edgeFadeStart: 0.90,
    edgeFadeEnd: 1.06,
    crestBrightness: 0.18,
    activationSeconds: 0.58,
});

function normalizedName(value) {
    return String(value ?? '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
}

function findExactNamedNode(root, expectedName) {
    const expected = normalizedName(expectedName);
    let match = null;
    root?.traverse?.((node) => {
        if (!match && normalizedName(node.name) === expected)
            match = node;
    });
    return match;
}

function easeOutCubic(value) {
    const t = THREE.MathUtils.clamp(value, 0, 1);
    return 1 - Math.pow(1 - t, 3);
}


function syncRuntimeMaterialFromManagedSource(source, runtime) {
    if (!source || !runtime)
        return;
    let programStateChanged = false;
    if (runtime.transparent !== source.transparent) {
        runtime.transparent = source.transparent;
        programStateChanged = true;
    }
    if (runtime.side !== source.side) {
        runtime.side = source.side;
        programStateChanged = true;
    }
    if (runtime.vertexColors !== source.vertexColors) {
        runtime.vertexColors = source.vertexColors;
        programStateChanged = true;
    }
    runtime.color?.copy?.(source.color);
    runtime.opacity = source.opacity;
    runtime.depthTest = source.depthTest;
    runtime.depthWrite = source.depthWrite;
    runtime.blending = source.blending;
    runtime.alphaTest = source.alphaTest;
    runtime.colorWrite = source.colorWrite;
    runtime.toneMapped = source.toneMapped;
    runtime.fog = source.fog;
    runtime.polygonOffset = source.polygonOffset;
    runtime.polygonOffsetFactor = source.polygonOffsetFactor;
    runtime.polygonOffsetUnits = source.polygonOffsetUnits;
    if (programStateChanged)
        runtime.needsUpdate = true;
}

export class XRSystemOverviewEmbeddedDigitalRipple {
    profile;
    targetRoot = null;
    materialBindings = [];
    materialClones = new Map();
    originalFrustumCulling = new Map();
    removeLuminanceListener = null;
    active = false;
    installed = false;
    disposed = false;
    elapsedSeconds = 0;
    rippleTimeSeconds = 0;
    startCount = 0;
    lastReason = 'constructed-dormant';
    uniforms;
    constructor(options = {}) {
        this.profile = Object.freeze({ ...DEFAULT_PROFILE, ...(options.profile ?? {}) });
        this.uniforms = {
            uJamosRippleTime: { value: 0 },
            uJamosRippleEllipseRadii: { value: new THREE.Vector2().fromArray(this.profile.ellipseRadii) },
            uJamosRippleCenter: { value: new THREE.Vector2().fromArray(this.profile.center) },
            uJamosRippleAmplitude: { value: this.profile.amplitude },
            uJamosRippleSpatialFrequency: { value: this.profile.spatialFrequency },
            uJamosRippleTemporalFrequency: { value: this.profile.temporalFrequency },
            uJamosRipplePhaseOffset: { value: this.profile.phaseOffsetRadians },
            uJamosRippleEdgeFade: { value: new THREE.Vector2(this.profile.edgeFadeStart, this.profile.edgeFadeEnd) },
            uJamosRippleActivation: { value: 0 },
            uJamosRippleCrestBrightness: { value: this.profile.crestBrightness },
        };
    }
    install(threeDInstance, reason = '3d-instance-mounted') {
        if (this.disposed || !threeDInstance)
            return false;
        this.uninstall('replace-installed-instance');
        const targetRoot = findExactNamedNode(threeDInstance, AUTHORED_RIPPLE_ROOT);
        if (!targetRoot) {
            this.lastReason = 'authored-circle-ripple-wire-grid-missing';
            return false;
        }
        const rippleMeshes = [];
        targetRoot.traverse((node) => {
            if (node.isMesh && node.geometry && node.material)
                rippleMeshes.push(node);
        });
        if (rippleMeshes.length === 0) {
            this.lastReason = 'authored-circle-ripple-wire-grid-has-no-meshes';
            return false;
        }
        for (const mesh of rippleMeshes) {
            const originalMaterial = mesh.material;
            const runtimeMaterial = Array.isArray(originalMaterial)
                ? originalMaterial.map((source) => this.getOrCreateRuntimeMaterial(source))
                : this.getOrCreateRuntimeMaterial(originalMaterial);
            this.materialBindings.push({ mesh, originalMaterial, runtimeMaterial });
            this.originalFrustumCulling.set(mesh, mesh.frustumCulled);
            mesh.material = runtimeMaterial;
            // The authored ripple is displaced beyond its paper-thin source bounds.
            // Only these two presentation meshes bypass source-bounds culling while visible.
            mesh.frustumCulled = false;
            mesh.userData.jamosXRDigitalRippleAnimator = 'XRSystemOverviewEmbeddedDigitalRipple';
        }
        this.targetRoot = targetRoot;
        this.targetRoot.userData.jamosXRDigitalRippleAuthority = 'embedded-authored-circle-ripple-wire-grid-gpu-deformation';
        this.targetRoot.userData.jamosXRDigitalRippleStartsAfterEmergence = true;
        this.targetRoot.userData.jamosXRDigitalRippleSourceAssetReused = true;
        this.removeLuminanceListener = addXRBakedUILuminanceModeListener(() => this.syncRuntimeMaterials());
        this.syncRuntimeMaterials();
        this.installed = true;
        this.active = false;
        this.elapsedSeconds = 0;
        this.rippleTimeSeconds = 0;
        this.uniforms.uJamosRippleTime.value = 0;
        this.uniforms.uJamosRippleActivation.value = 0;
        this.lastReason = reason;
        return true;
    }
    getOrCreateRuntimeMaterial(source) {
        if (!source)
            return source;
        const existing = this.materialClones.get(source);
        if (existing)
            return existing.runtime;
        const runtime = source.clone();
        runtime.name = `${source.name || 'SystemOverviewRipple'}__PASS69_453_RippleRuntime`;
        runtime.userData = {
            ...(runtime.userData ?? {}),
            jamosXRDigitalRippleMaterial: true,
            jamosXRDigitalRippleSourceMaterialUuid: source.uuid,
            jamosXRDigitalRippleShaderAuthority: SHADER_CACHE_KEY,
        };
        this.patchMaterial(runtime);
        this.materialClones.set(source, { source, runtime });
        return runtime;
    }
    patchMaterial(material) {
        const previousOnBeforeCompile = material.onBeforeCompile;
        const previousProgramCacheKey = material.customProgramCacheKey;
        const uniforms = this.uniforms;
        material.onBeforeCompile = (shader, renderer) => {
            previousOnBeforeCompile?.call(material, shader, renderer);
            Object.assign(shader.uniforms, uniforms);
            const vertexCommon = `
#include <common>
uniform float uJamosRippleTime;
uniform vec2 uJamosRippleEllipseRadii;
uniform vec2 uJamosRippleCenter;
uniform float uJamosRippleAmplitude;
uniform float uJamosRippleSpatialFrequency;
uniform float uJamosRippleTemporalFrequency;
uniform float uJamosRipplePhaseOffset;
uniform vec2 uJamosRippleEdgeFade;
uniform float uJamosRippleActivation;
varying float vJamosRippleCrest;
`;
            const beginVertex = `
#include <begin_vertex>
vec2 jamosRippleEllipse = (position.xy - uJamosRippleCenter) / max(uJamosRippleEllipseRadii, vec2(0.0001));
float jamosRippleRadius = length(jamosRippleEllipse);
float jamosRippleEdge = 1.0 - smoothstep(uJamosRippleEdgeFade.x, uJamosRippleEdgeFade.y, jamosRippleRadius);
float jamosRipplePhase = jamosRippleRadius * uJamosRippleSpatialFrequency
    - uJamosRippleTime * uJamosRippleTemporalFrequency
    + uJamosRipplePhaseOffset;
float jamosRippleWave = sin(jamosRipplePhase);
float jamosRippleWeight = jamosRippleEdge * uJamosRippleActivation;
transformed.z += jamosRippleWave * uJamosRippleAmplitude * jamosRippleWeight;
vJamosRippleCrest = max(0.0, jamosRippleWave) * jamosRippleWeight;
`;
            const fragmentCommon = `
#include <common>
uniform float uJamosRippleCrestBrightness;
varying float vJamosRippleCrest;
`;
            const colorFragment = `
#include <color_fragment>
diffuseColor.rgb *= 1.0 + vJamosRippleCrest * uJamosRippleCrestBrightness;
`;
            if (shader.vertexShader.includes('#include <common>'))
                shader.vertexShader = shader.vertexShader.replace('#include <common>', vertexCommon);
            if (shader.vertexShader.includes('#include <begin_vertex>'))
                shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', beginVertex);
            if (shader.fragmentShader.includes('#include <common>'))
                shader.fragmentShader = shader.fragmentShader.replace('#include <common>', fragmentCommon);
            if (shader.fragmentShader.includes('#include <color_fragment>'))
                shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', colorFragment);
            material.userData.jamosXRDigitalRippleShaderCompiled = true;
        };
        material.customProgramCacheKey = () => {
            const inherited = previousProgramCacheKey?.call(material) ?? '';
            return `${inherited}|${SHADER_CACHE_KEY}`;
        };
        material.needsUpdate = true;
    }
    syncRuntimeMaterials() {
        for (const { source, runtime } of this.materialClones.values())
            syncRuntimeMaterialFromManagedSource(source, runtime);
    }
    start(reason = '3d-emergence-complete') {
        if (this.disposed || !this.installed || !this.targetRoot)
            return false;
        this.elapsedSeconds = 0;
        this.rippleTimeSeconds = 0;
        this.uniforms.uJamosRippleTime.value = 0;
        this.uniforms.uJamosRippleActivation.value = 0;
        this.active = true;
        this.startCount += 1;
        this.lastReason = reason;
        this.targetRoot.userData.jamosXRDigitalRippleActive = true;
        this.targetRoot.userData.jamosXRDigitalRippleStartCount = this.startCount;
        this.targetRoot.userData.jamosXRDigitalRippleReason = reason;
        return true;
    }
    update(deltaSeconds) {
        if (!this.active || !this.installed || this.disposed)
            return false;
        const dt = THREE.MathUtils.clamp(Number.isFinite(deltaSeconds) ? deltaSeconds : 0, 0, 0.1);
        this.elapsedSeconds += dt;
        this.rippleTimeSeconds = (this.rippleTimeSeconds + dt) % TIME_WRAP_SECONDS;
        const activationProgress = this.profile.activationSeconds > 0
            ? this.elapsedSeconds / this.profile.activationSeconds
            : 1;
        this.uniforms.uJamosRippleTime.value = this.rippleTimeSeconds;
        this.uniforms.uJamosRippleActivation.value = easeOutCubic(activationProgress);
        return true;
    }
    stop(reason = 'digital-ripple-stopped') {
        const changed = this.active || this.uniforms.uJamosRippleActivation.value !== 0;
        this.active = false;
        this.elapsedSeconds = 0;
        this.rippleTimeSeconds = 0;
        this.uniforms.uJamosRippleTime.value = 0;
        this.uniforms.uJamosRippleActivation.value = 0;
        if (this.targetRoot) {
            this.targetRoot.userData.jamosXRDigitalRippleActive = false;
            this.targetRoot.userData.jamosXRDigitalRippleReason = reason;
        }
        this.lastReason = reason;
        return changed;
    }
    hasActiveFrameWork() {
        return this.active && this.installed && !this.disposed;
    }
    uninstall(reason = 'digital-ripple-uninstalled') {
        this.stop(reason);
        this.removeLuminanceListener?.();
        this.removeLuminanceListener = null;
        for (const binding of this.materialBindings) {
            binding.mesh.material = binding.originalMaterial;
            if (this.originalFrustumCulling.has(binding.mesh))
                binding.mesh.frustumCulled = this.originalFrustumCulling.get(binding.mesh);
            delete binding.mesh.userData.jamosXRDigitalRippleAnimator;
        }
        for (const { runtime } of this.materialClones.values())
            runtime.dispose();
        this.materialBindings.length = 0;
        this.materialClones.clear();
        this.originalFrustumCulling.clear();
        if (this.targetRoot) {
            this.targetRoot.userData.jamosXRDigitalRippleActive = false;
            this.targetRoot.userData.jamosXRDigitalRippleReason = reason;
        }
        this.targetRoot = null;
        this.installed = false;
        this.lastReason = reason;
    }
    getDiagnostics() {
        return {
            installed: this.installed,
            active: this.active,
            targetRoot: this.targetRoot?.name ?? null,
            meshCount: this.materialBindings.length,
            runtimeMaterialCount: this.materialClones.size,
            startCount: this.startCount,
            elapsedSeconds: this.elapsedSeconds,
            rippleTimeSeconds: this.rippleTimeSeconds,
            activation: this.uniforms.uJamosRippleActivation.value,
            profile: {
                ellipseRadii: [...this.profile.ellipseRadii],
                center: [...this.profile.center],
                amplitude: this.profile.amplitude,
                spatialFrequency: this.profile.spatialFrequency,
                temporalFrequency: this.profile.temporalFrequency,
                phaseOffsetRadians: this.profile.phaseOffsetRadians,
                edgeFadeStart: this.profile.edgeFadeStart,
                edgeFadeEnd: this.profile.edgeFadeEnd,
                crestBrightness: this.profile.crestBrightness,
                activationSeconds: this.profile.activationSeconds,
            },
            gpuPolicy: 'existing-authored-geometry-vertex-shader-only-no-cpu-vertex-rebuild-no-new-draw-calls',
            lifecyclePolicy: 'dormant-through-3d-emergence-starts-only-after-emergence-complete-stops-on-close',
            lastReason: this.lastReason,
        };
    }
    dispose() {
        if (this.disposed)
            return;
        this.uninstall('digital-ripple-disposed');
        this.disposed = true;
    }
}
