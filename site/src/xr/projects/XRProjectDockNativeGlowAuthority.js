import * as THREE from "three";
const GLOW_DIRECTION_SPEED = Object.freeze({
    rising: (profile) => profile.enterSpeed,
    falling: (profile) => profile.exitSpeed,
});
function clampLevel(value) {
    return THREE.MathUtils.clamp(Number.isFinite(value) ? value : 0, 0, 1);
}
function binaryIndex(value) {
    return value ? 1 : 0;
}
const NATIVE_GLOW_SHADER_PATCHES = Object.freeze({
    "pre-tone-map-multiply": ((shader) => {
        shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `outgoingLight *= (1.0 + jamosXRNativeGlowLevel * jamosXRNativeGlowStrength);\n#include <opaque_fragment>`);
    }),
    "post-tone-map-additive": ((shader) => {
        shader.fragmentShader = shader.fragmentShader.replace("#include <tonemapping_fragment>", `#include <tonemapping_fragment>\nvec3 jamosXRNativeGlowSource = max(gl_FragColor.rgb, diffuseColor.rgb);\ngl_FragColor.rgb += jamosXRNativeGlowSource * jamosXRNativeGlowLevel * jamosXRNativeGlowStrength;`);
    }),
});
function patchNativeGlowMaterial(material, glowLevel, glowStrength, profile) {
    const previousCompile = material.onBeforeCompile;
    const previousCacheKey = material.customProgramCacheKey.bind(material);
    material.onBeforeCompile = (shader, renderer) => {
        previousCompile.call(material, shader, renderer);
        shader.uniforms.jamosXRNativeGlowLevel = glowLevel;
        shader.uniforms.jamosXRNativeGlowStrength = glowStrength;
        shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform float jamosXRNativeGlowLevel;\nuniform float jamosXRNativeGlowStrength;`);
        NATIVE_GLOW_SHADER_PATCHES[profile.radianceMode](shader);
    };
    material.customProgramCacheKey = () => `${previousCacheKey()}|jamos-xr-project-dock-native-glow-v2:${profile.radianceMode}`;
    material.userData.jamosXRProjectDockNativeGlow = true;
    material.userData.jamosXRProjectDockNativeGlowOwner = profile.ownershipKey;
    material.userData.jamosXRProjectDockNativeGlowRadianceMode = profile.radianceMode;
    material.needsUpdate = true;
}
export class XRNativeMeshGlowChannel {
    profile;
    requestFiniteFrameWork;
    meshStates = [];
    cloneStates = [];
    glowLevelUniform = { value: 0 };
    glowStrengthUniform;
    currentLevel = 0;
    targetLevel = 0;
    disposedState = "active";
    constructor(root, profile, requestFiniteFrameWork) {
        this.profile = profile;
        this.requestFiniteFrameWork = requestFiniteFrameWork;
        this.glowStrengthUniform = { value: Math.max(0, profile.strength) };
        this.install(root);
    }
    presentLevel(level, reason) {
        const next = clampLevel(level);
        const delta = Math.abs(next - this.targetLevel);
        this.targetLevel = next;
        this.requestFiniteFrameWorkByDelta[binaryIndex(delta > this.profile.settleEpsilon)](`${this.profile.ownershipKey}:${reason}`);
    }
    setLevelImmediate(level) {
        const next = clampLevel(level);
        this.currentLevel = next;
        this.targetLevel = next;
        this.glowLevelUniform.value = next;
    }
    hasActiveFrameWork() {
        return this.disposedState === "active"
            && Math.abs(this.currentLevel - this.targetLevel) > this.profile.settleEpsilon;
    }
    update(dt) {
        const active = this.hasActiveFrameWork();
        this.updateCommands[binaryIndex(active)](dt);
        return active;
    }
    dispose() {
        this.disposeCommands[this.disposedState]();
    }
    getReport() {
        return Object.freeze({
            ownershipKey: this.profile.ownershipKey,
            strength: this.profile.strength,
            radianceMode: this.profile.radianceMode,
            currentLevel: Number(this.currentLevel.toFixed(4)),
            targetLevel: Number(this.targetLevel.toFixed(4)),
            materialCount: this.cloneStates.length,
            disposedState: this.disposedState,
        });
    }
    requestFiniteFrameWorkByDelta = Object.freeze({
        0: (_reason) => undefined,
        1: (reason) => this.requestFiniteFrameWork(reason),
    });
    updateCommands = Object.freeze({
        0: (_dt) => undefined,
        1: (dt) => {
            const direction = this.targetLevel >= this.currentLevel ? "rising" : "falling";
            const safeDt = THREE.MathUtils.clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
            const alpha = 1 - Math.exp(-GLOW_DIRECTION_SPEED[direction](this.profile) * safeDt);
            const next = THREE.MathUtils.lerp(this.currentLevel, this.targetLevel, alpha);
            const remaining = Math.abs(next - this.targetLevel);
            this.currentLevel = remaining <= this.profile.settleEpsilon
                ? this.targetLevel
                : next;
            this.glowLevelUniform.value = this.currentLevel;
            this.requestFiniteFrameWorkByDelta[binaryIndex(this.hasActiveFrameWork())](`${this.profile.ownershipKey}:glow-transition`);
        },
    });
    disposeCommands = Object.freeze({
        active: () => {
            for (const state of this.meshStates)
                state.mesh.material = state.originalMaterial;
            for (const state of this.cloneStates)
                state.material.dispose();
            this.meshStates.length = 0;
            this.cloneStates.length = 0;
            this.currentLevel = 0;
            this.targetLevel = 0;
            this.glowLevelUniform.value = 0;
            this.disposedState = "disposed";
        },
        disposed: () => undefined,
    });
    install(root) {
        const cloneBySource = new Map();
        root.traverse((object) => {
            const mesh = object;
            const sourceMaterials = mesh.isMesh
                ? Array.isArray(mesh.material)
                    ? mesh.material
                    : [mesh.material]
                : [];
            const replacementMaterials = sourceMaterials.map((source) => {
                const cached = cloneBySource.get(source);
                const clone = cached ?? source.clone();
                const install = binaryIndex(cached == null);
                this.installCloneCommands[install](source, clone, cloneBySource);
                return clone;
            });
            this.installMeshCommands[binaryIndex(sourceMaterials.length > 0)](mesh, replacementMaterials);
        });
    }
    installCloneCommands = Object.freeze({
        0: (_source, _clone, _cloneBySource) => undefined,
        1: (source, clone, cloneBySource) => {
            patchNativeGlowMaterial(clone, this.glowLevelUniform, this.glowStrengthUniform, this.profile);
            cloneBySource.set(source, clone);
            this.cloneStates.push({ material: clone });
        },
    });
    installMeshCommands = Object.freeze({
        0: (_mesh, _replacementMaterials) => undefined,
        1: (mesh, replacementMaterials) => {
            const originalMaterial = mesh.material;
            this.meshStates.push({ mesh, originalMaterial });
            mesh.material = Array.isArray(originalMaterial)
                ? replacementMaterials
                : replacementMaterials[0];
            mesh.userData.jamosXRProjectDockNativeGlowOwner = this.profile.ownershipKey;
        },
    });
}
export default XRNativeMeshGlowChannel;
