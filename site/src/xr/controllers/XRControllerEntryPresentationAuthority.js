import * as THREE from 'three';
import { XR_CONTROLLER_LOCATOR_WIREFRAME_MATERIALIZE_DURATION_MS } from './XRControllerWireframeVFXAuthority.js';

const ENTRY_DURATION_MS = 1080;
const HOLOGRAM_RISE_END = 0.16;
const WIREFRAME_HANDOFF_AT = 0.24;
const BODY_RESTORE_AT = 0.60;
const VOXEL_FORM_END = 0.46;
const VOXEL_DISSOLVE_START = 0.50;
const VOXEL_DISSOLVE_END = 0.86;
const HOLOGRAM_FADE_START = 0.56;
const HOLOGRAM_FADE_END = 0.98;
const WIREFRAME_HANDOFF_DURATION_MS = 220;
const VOXEL_SIZE_METERS = 0.006;
const MAX_VOXELS_PER_CONTROLLER = 1400;
const MAX_VOXELS_PER_SOURCE_MESH = 320;
const CONTROLLER_ENTRY_COLOR = 0x52ecff;
const LOCATOR_BODY_DEMATERIALIZE_DURATION_MS = 360;
const LOCATOR_BODY_MATERIALIZE_DURATION_MS = 620;
const LOCATOR_WIRE_VOXEL_FORM_END = 0.58;
const LOCATOR_WIRE_VOXEL_DISSOLVE_START = 0.54;
const LOCATOR_WIRE_VOXEL_DISSOLVE_END = 0.96;
const EMPTY_VOXEL_CELLS = Object.freeze([]);

const XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE = Object.freeze({
    DORMANT: 'dormant',
    BODY_DEMATERIALIZING: 'body-dematerializing',
    LOCATABLE_HIDDEN: 'locatable-hidden',
    WIREFRAME_MATERIALIZING: 'wireframe-materializing',
    WIREFRAME_VISIBLE: 'wireframe-visible',
    BODY_MATERIALIZING: 'body-materializing',
});

const XR_CONTROLLER_BODY_PRESENTATION = Object.freeze({
    SOLID_ALLOWED: 'solid-allowed',
    LOCATOR_WIREFRAME_ONLY: 'locator-wireframe-only',
});

export const XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION = Object.freeze({
    UNRESOLVED: 'unresolved',
    HELD_OBSERVED: 'held-observed',
    RELEASED_OBSERVED: 'released-observed',
});

export const XR_CONTROLLER_ENTRY_RUNTIME_HANDOFF_EVENT = 'jamos:xr-controller-entry-runtime-handoff';

const XR_CONTROLLER_ENTRY_DISPOSITION_BY_PHYSICAL_STATE = Object.freeze({
    unknown: XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION.UNRESOLVED,
    'pickup-candidate': XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION.UNRESOLVED,
    'release-candidate': XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION.UNRESOLVED,
    held: XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION.HELD_OBSERVED,
    released: XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION.RELEASED_OBSERVED,
});

const XR_CONTROLLER_LOCATOR_PICKUP_MATERIALIZE_FROM_PHASES = new Set([
    'locatable',
    'search-revealed',
    'proximity-revealed',
    'found',
    'reacquiring',
]);

const XR_CONTROLLER_ENTRY_HANDOFF_PHASE = Object.freeze({
    AWAITING_PHYSICAL: 'entry-awaiting-physical-handoff',
    RUNTIME: 'runtime',
});

const XR_CONTROLLER_ENTRY_PHYSICAL_OBSERVATION_ACTION_BY_PHASE = Object.freeze({
    [XR_CONTROLLER_ENTRY_HANDOFF_PHASE.AWAITING_PHYSICAL]: 'commitRuntimeHandoff',
});

const XR_CONTROLLER_ENTRY_HANDOFF_ACTION_BY_DISPOSITION = Object.freeze({
    [XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION.UNRESOLVED]: 'deferRuntimeHandoff',
    [XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION.HELD_OBSERVED]: 'completeRuntimeHandoff',
    [XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION.RELEASED_OBSERVED]: 'completeRuntimeHandoff',
});

function currentTimeMs() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}

function clamp01(value) {
    return THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
}

function smoothstep01(value) {
    const t = clamp01(value);
    return t * t * (3 - 2 * t);
}

function range01(value, start, end) {
    if (end <= start)
        return value >= end ? 1 : 0;
    return clamp01((value - start) / (end - start));
}

function createSuppressionMaterial(controllerIndex) {
    const material = new THREE.MeshBasicMaterial({
        name: `JamOSXRControllerEntryBodySuppression_${controllerIndex}`,
        transparent: true,
        opacity: 0,
        depthTest: true,
        depthWrite: false,
        colorWrite: false,
    });
    material.toneMapped = false;
    material.userData = {
        ...(material.userData ?? {}),
        jamosXRControllerEntrySuppressionMaterial: true,
        jamosXRInputPresentation: true,
        jamosXRSpatialAtmosphereExempt: true,
    };
    return material;
}

function createHolographicMaterial(controllerIndex) {
    const material = new THREE.ShaderMaterial({
        name: `JamOSXRControllerEntryHologram_${controllerIndex}`,
        uniforms: {
            uColor: { value: new THREE.Color(CONTROLLER_ENTRY_COLOR) },
            uOpacity: { value: 0 },
            uEnergy: { value: 0 },
            uTimeSeconds: { value: 0 },
        },
        vertexShader: /* glsl */ `
            varying vec3 vViewNormal;
            varying vec3 vViewPosition;
            varying vec3 vLocalPosition;

            void main() {
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                vViewPosition = mvPosition.xyz;
                vViewNormal = normalize(normalMatrix * normal);
                vLocalPosition = position;
                gl_Position = projectionMatrix * mvPosition;
            }
        `,
        fragmentShader: /* glsl */ `
            uniform vec3 uColor;
            uniform float uOpacity;
            uniform float uEnergy;
            uniform float uTimeSeconds;

            varying vec3 vViewNormal;
            varying vec3 vViewPosition;
            varying vec3 vLocalPosition;

            void main() {
                vec3 viewDir = normalize(-vViewPosition);
                float fresnel = pow(1.0 - abs(dot(normalize(vViewNormal), viewDir)), 1.65);
                float scan = 0.5 + 0.5 * sin((vLocalPosition.y * 170.0) - (uTimeSeconds * 13.0));
                float denseCore = 0.58 + (0.42 * fresnel);
                float scanEnergy = mix(0.88, 1.16, scan);
                float alpha = clamp(uOpacity * denseCore * scanEnergy, 0.0, 1.0);
                vec3 emission = uColor * (1.15 + (uEnergy * 2.15) + (fresnel * 0.65));
                gl_FragColor = vec4(emission, alpha);
            }
        `,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
    });
    material.toneMapped = false;
    material.userData = {
        ...(material.userData ?? {}),
        jamosXRControllerEntryHologramMaterial: true,
        jamosXRInputPresentation: true,
        jamosXRSpatialAtmosphereExempt: true,
    };
    return material;
}

function createVoxelMaterial(controllerIndex) {
    const material = new THREE.ShaderMaterial({
        name: `JamOSXRControllerEntryVoxelMaterial_${controllerIndex}`,
        uniforms: {
            uColor: { value: new THREE.Color(CONTROLLER_ENTRY_COLOR) },
            uOpacity: { value: 0 },
            uMaterialize: { value: 0 },
            uDissolve: { value: 0 },
            uEnergy: { value: 0 },
        },
        vertexShader: /* glsl */ `
            uniform float uMaterialize;
            uniform float uDissolve;
            uniform float uEnergy;
            varying float vLife;
            varying float vSeed;

            float hash31(vec3 p) {
                p = fract(p * 0.1031);
                p += dot(p, p.yzx + 33.33);
                return fract((p.x + p.y) * p.z);
            }

            void main() {
                vec3 center = instanceMatrix[3].xyz;
                float seed = hash31(center * 97.0 + vec3(0.13, 0.47, 0.79));
                float appearStart = seed * 0.52;
                float appear = smoothstep(appearStart, min(1.0, appearStart + 0.30), uMaterialize);
                float dissolveStart = (1.0 - seed) * 0.48;
                float dissolve = smoothstep(dissolveStart, min(1.0, dissolveStart + 0.34), uDissolve);
                float life = clamp(appear * (1.0 - dissolve), 0.0, 1.0);

                float cubeScale = mix(0.08, 1.0 + (uEnergy * 0.18), life);
                vec4 instancePosition = instanceMatrix * vec4(position * cubeScale, 1.0);
                vec3 outward = normalize(center + vec3(0.0001, 0.0002, 0.0003));
                float scatter = ((1.0 - appear) * 0.012 + dissolve * 0.009) * (0.45 + seed * 0.75);
                instancePosition.xyz += outward * scatter;

                vLife = life;
                vSeed = seed;
                gl_Position = projectionMatrix * modelViewMatrix * instancePosition;
            }
        `,
        fragmentShader: /* glsl */ `
            uniform vec3 uColor;
            uniform float uOpacity;
            uniform float uEnergy;
            varying float vLife;
            varying float vSeed;

            void main() {
                float shimmer = 0.86 + (vSeed * 0.32);
                float alpha = clamp(uOpacity * vLife * shimmer, 0.0, 1.0);
                if (alpha <= 0.002)
                    discard;
                vec3 emission = uColor * (1.35 + (uEnergy * 2.4) + (vSeed * 0.4));
                gl_FragColor = vec4(emission, alpha);
            }
        `,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });
    material.toneMapped = false;
    material.userData = {
        ...(material.userData ?? {}),
        jamosXRControllerEntryVoxelMaterial: true,
        jamosXRInputPresentation: true,
        jamosXRSpatialAtmosphereExempt: true,
    };
    return material;
}

function isDescendantOf(object, root) {
    let cursor = object;
    while (cursor) {
        if (cursor === root)
            return true;
        cursor = cursor.parent ?? null;
    }
    return false;
}

function isControllerSourceMesh(object) {
    if (!object?.isMesh || !object.geometry?.getAttribute?.('position'))
        return false;
    if (object.isInstancedMesh === true || object.isSkinnedMesh === true)
        return false;
    if (object.userData?.jamosXRControllerWireOverlay === true)
        return false;
    if (object.userData?.jamosXRControllerEntryOverlay === true)
        return false;
    return true;
}

function createAlphaPresentationBundle(sourceMaterial, initialAlpha, controllerIndex) {
    const sources = Array.isArray(sourceMaterial) ? sourceMaterial : [sourceMaterial];
    const clones = [];
    const targets = [];
    for (const source of sources) {
        if (!source?.clone || !Number.isFinite(Number(source.opacity))) {
            for (const clone of clones)
                clone?.dispose?.();
            return null;
        }
        const clone = source.clone();
        const targetOpacity = THREE.MathUtils.clamp(Number(source.opacity), 0, 1);
        clone.transparent = true;
        clone.opacity = targetOpacity * clamp01(initialAlpha);
        clone.depthWrite = false;
        clone.userData = {
            ...(clone.userData ?? {}),
            jamosXRControllerAlphaMaterialization: true,
            jamosXRControllerIndex: controllerIndex,
            jamosXRInputPresentation: true,
            jamosXRSpatialAtmosphereExempt: true,
        };
        // transparent is a real program/render-state topology change for this
        // private transition material, so one compile invalidation is intentional.
        clone.needsUpdate = true;
        clones.push(clone);
        targets.push(targetOpacity);
    }
    return {
        material: Array.isArray(sourceMaterial) ? clones : clones[0],
        clones,
        targets,
    };
}

class ControllerEntryChannel {
    controllerIndex;
    wireframeAuthority;
    phase = 'dormant';
    entrySerial = 0;
    sourceState = 'disconnected';
    poseState = 'unavailable';
    locatorBodyPresentation = XR_CONTROLLER_BODY_PRESENTATION.SOLID_ALLOWED;
    modelRoot = null;
    gripGroup = null;
    startedAtMs = 0;
    sourceMeshes = new Set();
    preparedMeshes = new WeakSet();
    originalMaterials = new Map();
    hologramOverlays = new Set();
    voxelOverlays = new Set();
    hologramMaterial = null;
    voxelMaterial = null;
    suppressionMaterial = null;
    voxelGeometry = null;
    voxelCount = 0;
    locatorPresentationPhase = XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.DORMANT;
    locatorTransitionStartedAtMs = 0;
    alphaPresentationMaterials = new Map();
    voxelCellCache = new WeakMap();
    physicalDisposition = XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION.UNRESOLVED;
    runtimeHandoffSink = null;
    objectScratch = new THREE.Object3D();

    constructor(controllerIndex, wireframeAuthority, runtimeHandoffSink = null) {
        this.controllerIndex = controllerIndex;
        this.wireframeAuthority = wireframeAuthority;
        this.runtimeHandoffSink = runtimeHandoffSink;
    }

    arm(entrySerial, nowMs = currentTimeMs()) {
        this.cancelTransientPresentation('entry-rearm');
        this.entrySerial = entrySerial;
        this.physicalDisposition = XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION.UNRESOLVED;
        // A fresh immersive entry invalidates any pose inherited from a prior
        // session. Source presence may survive/rebind before the first current
        // grip pose, but presentation cannot begin until that pose is observed.
        this.poseState = this.sourceState === 'connected'
            ? 'awaiting-current-pose'
            : 'unavailable';
        this.phase = this.sourceState === 'connected' ? 'awaiting-pose' : 'awaiting-controller';
        this.wireframeAuthority?.prepareEntry?.(this.controllerIndex, nowMs);
        this.tryStart(nowMs);
    }

    installModel(modelRoot, gripGroup, nowMs = currentTimeMs(), observationRoot = modelRoot) {
        if (modelRoot)
            this.modelRoot = modelRoot;
        if (gripGroup)
            this.gripGroup = gripGroup;
        if (!this.modelRoot)
            return 0;

        const newlyObserved = this.observeModelMeshes(observationRoot ?? this.modelRoot);

        if (this.isTransitionActive()) {
            for (const mesh of newlyObserved)
                this.prepareSourceMesh(mesh);
        }
        else if (this.phase === 'awaiting-model' || this.phase === 'awaiting-pose') {
            this.tryStart(nowMs);
        }
        return newlyObserved.length;
    }


    observeModelMeshes(observationRoot = this.modelRoot) {
        const newlyObserved = [];
        if (!observationRoot)
            return newlyObserved;
        observationRoot.traverse((object) => {
            if (!isControllerSourceMesh(object) || this.sourceMeshes.has(object))
                return;
            this.sourceMeshes.add(object);
            this.ensureVoxelCellCache(object);
            newlyObserved.push(object);
        });
        return newlyObserved;
    }

    controllerConnected(nowMs = currentTimeMs()) {
        this.sourceState = 'connected';
        if (this.phase !== 'awaiting-controller'
            && this.phase !== 'awaiting-model'
            && this.phase !== 'awaiting-pose')
            return;
        if (this.poseState !== 'tracked')
            this.poseState = 'awaiting-current-pose';
        this.phase = this.poseState === 'tracked' ? 'awaiting-model' : 'awaiting-pose';
        this.wireframeAuthority?.prepareEntry?.(this.controllerIndex, nowMs);
        this.tryStart(nowMs);
    }

    controllerPoseTracked(nowMs = currentTimeMs()) {
        const previousPoseState = this.poseState;
        const changed = previousPoseState !== 'tracked';
        this.poseState = 'tracked';
        if (this.phase === 'awaiting-pose') {
            this.phase = 'awaiting-model';
            this.tryStart(nowMs);
        }
        else if (this.phase === XR_CONTROLLER_ENTRY_HANDOFF_PHASE.RUNTIME && previousPoseState === 'pose-lost') {
            // Current pose can restore the authored body only when locator
            // presentation is no longer intentionally wireframe-only.
            this.restoreControllerBodyIfPermitted();
        }
        return changed;
    }

    controllerPoseLost(nowMs = currentTimeMs()) {
        void nowMs;
        const previousPoseState = this.poseState;
        this.poseState = this.sourceState === 'connected'
            ? 'pose-lost'
            : 'unavailable';

        // Initial entry choreography is spatially disposable. If current grip
        // truth vanishes during the transaction, restore the real controller
        // body and discard temporary GPU resources rather than leaving them at a
        // stale/default transform. A controller that already completed entry
        // remains in runtime presentation state and simply becomes hidden by the
        // outer pose gate until tracking returns; it does not replay entry.
        if (this.phase === 'awaiting-model' || this.phase === 'awaiting-pose' || this.isTransitionActive()) {
            this.cancelTransientPresentation('controller-current-pose-lost');
            this.phase = this.sourceState === 'connected' ? 'awaiting-pose' : 'awaiting-controller';
        }
        else if (this.phase === XR_CONTROLLER_ENTRY_HANDOFF_PHASE.RUNTIME && this.sourceState === 'connected') {
            // PASS69.505 — pose loss and locator semantics remain separate. The
            // entry presenter only suppresses the authored solid body after current
            // grip truth is lost. XRControllerLocatorAuthority independently decides
            // whether the existing wireframe should be retained/revealed. Interaction
            // remains gated by current target-ray pose in XRInputRaycaster.
            this.suppressControllerBodyForPoseLoss();
        }
        return previousPoseState !== this.poseState;
    }

    controllerPhysicalStateObserved(physicalState, nowMs = currentTimeMs()) {
        this.physicalDisposition = XR_CONTROLLER_ENTRY_DISPOSITION_BY_PHYSICAL_STATE[String(physicalState ?? 'unknown')]
            ?? XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION.UNRESOLVED;
        const action = XR_CONTROLLER_ENTRY_PHYSICAL_OBSERVATION_ACTION_BY_PHASE[this.phase];
        return this[action]?.(nowMs) ?? false;
    }

    commitRuntimeHandoff(nowMs = currentTimeMs()) {
        const action = XR_CONTROLLER_ENTRY_HANDOFF_ACTION_BY_DISPOSITION[this.physicalDisposition];
        return this[action]?.(nowMs) ?? false;
    }

    deferRuntimeHandoff() {
        return false;
    }

    completeRuntimeHandoff(nowMs = currentTimeMs()) {
        this.phase = XR_CONTROLLER_ENTRY_HANDOFF_PHASE.RUNTIME;
        this.runtimeHandoffSink?.(Object.freeze({
            controllerIndex: this.controllerIndex,
            entrySerial: this.entrySerial,
            physicalDisposition: this.physicalDisposition,
            sourceState: this.sourceState,
            poseState: this.poseState,
            completedAtMs: Number(nowMs) || 0,
        }));
        return true;
    }

    controllerDisconnected() {
        this.sourceState = 'disconnected';
        this.poseState = 'unavailable';
        if (this.locatorBodyPresentation === XR_CONTROLLER_BODY_PRESENTATION.LOCATOR_WIREFRAME_ONLY) {
            // A released controller may legitimately lose its live WebXR source
            // after its location has already been proven. Preserve the locator's
            // wireframe-only body suppression and any in-flight locator voxel
            // materialization; never restore the authored solid body here.
            this.disposeAlphaPresentationMaterials();
            this.assignSuppressionToSourceMeshes('locator');
            this.phase = 'dormant';
            return;
        }
        if (this.phase === 'awaiting-model' || this.phase === 'awaiting-pose' || this.isTransitionActive()) {
            this.cancelTransientPresentation('controller-disconnected');
            this.phase = 'awaiting-controller';
            return;
        }
        this.cancelTransientPresentation('controller-disconnected');
        this.phase = 'dormant';
    }

    cancelSession(reason = 'session-ended') {
        this.sourceState = 'disconnected';
        this.poseState = 'unavailable';
        this.locatorBodyPresentation = XR_CONTROLLER_BODY_PRESENTATION.SOLID_ALLOWED;
        this.cancelTransientPresentation(reason);
        this.phase = 'dormant';
    }

    tryStart(nowMs = currentTimeMs()) {
        if (this.sourceState !== 'connected')
            return false;
        if (this.poseState !== 'tracked') {
            if (this.phase !== XR_CONTROLLER_ENTRY_HANDOFF_PHASE.RUNTIME && this.phase !== 'dormant')
                this.phase = 'awaiting-pose';
            return false;
        }
        if (this.phase !== 'awaiting-model')
            return false;
        if (!this.modelRoot || !this.gripGroup)
            return false;

        for (const mesh of [...this.sourceMeshes]) {
            if (!isDescendantOf(mesh, this.modelRoot))
                this.sourceMeshes.delete(mesh);
        }
        if (this.sourceMeshes.size === 0)
            return false;

        this.ensureTransientResources();
        for (const mesh of this.sourceMeshes)
            this.prepareSourceMesh(mesh);
        if (this.originalMaterials.size === 0)
            return false;

        this.startedAtMs = nowMs;
        this.phase = 'entry-materializing';
        return true;
    }

    ensureSuppressionMaterial() {
        if (!this.suppressionMaterial)
            this.suppressionMaterial = createSuppressionMaterial(this.controllerIndex);
        return this.suppressionMaterial;
    }

    ensureVoxelResources() {
        if (!this.voxelMaterial)
            this.voxelMaterial = createVoxelMaterial(this.controllerIndex);
        if (!this.voxelGeometry)
            this.voxelGeometry = new THREE.BoxGeometry(VOXEL_SIZE_METERS, VOXEL_SIZE_METERS, VOXEL_SIZE_METERS);
    }

    ensureTransientResources() {
        this.ensureSuppressionMaterial();
        if (!this.hologramMaterial)
            this.hologramMaterial = createHolographicMaterial(this.controllerIndex);
        this.ensureVoxelResources();
    }

    ensureOriginalMaterial(mesh) {
        if (!mesh)
            return null;
        if (!this.originalMaterials.has(mesh))
            this.originalMaterials.set(mesh, mesh.material);
        return this.originalMaterials.get(mesh) ?? null;
    }

    assignSuppressionToSourceMeshes(tag = 'locator') {
        const suppression = this.ensureSuppressionMaterial();
        for (const mesh of this.sourceMeshes) {
            if (!mesh)
                continue;
            this.ensureOriginalMaterial(mesh);
            mesh.material = suppression;
            mesh.userData = {
                ...(mesh.userData ?? {}),
                jamosXRControllerLocatorBodySuppressed: tag === 'locator',
                jamosXRControllerEntryBodySuppressed: tag !== 'locator',
            };
        }
    }

    disposeAlphaPresentationMaterials() {
        for (const bundle of this.alphaPresentationMaterials.values()) {
            for (const clone of bundle?.clones ?? [])
                clone?.dispose?.();
        }
        this.alphaPresentationMaterials.clear();
    }

    assignAlphaPresentation(alpha) {
        const normalizedAlpha = clamp01(alpha);
        this.disposeAlphaPresentationMaterials();
        let assigned = 0;
        for (const mesh of this.sourceMeshes) {
            const sourceMaterial = this.ensureOriginalMaterial(mesh);
            const bundle = createAlphaPresentationBundle(sourceMaterial, normalizedAlpha, this.controllerIndex);
            if (!bundle)
                continue;
            mesh.material = bundle.material;
            this.alphaPresentationMaterials.set(mesh, bundle);
            assigned += 1;
        }
        return assigned;
    }

    sampleAlphaPresentation(alpha) {
        const normalizedAlpha = clamp01(alpha);
        for (const bundle of this.alphaPresentationMaterials.values()) {
            for (let i = 0; i < bundle.clones.length; i++)
                bundle.clones[i].opacity = bundle.targets[i] * normalizedAlpha;
        }
    }

    disposeOverlayResources() {
        for (const overlay of this.hologramOverlays)
            overlay.parent?.remove(overlay);
        for (const overlay of this.voxelOverlays)
            overlay.parent?.remove(overlay);
        this.hologramOverlays.clear();
        this.voxelOverlays.clear();
        this.preparedMeshes = new WeakSet();
        this.voxelCount = 0;
        this.hologramMaterial?.dispose();
        this.voxelMaterial?.dispose();
        this.voxelGeometry?.dispose();
        this.hologramMaterial = null;
        this.voxelMaterial = null;
        this.voxelGeometry = null;
    }

    startLocatorBodyDematerialization(nowMs = currentTimeMs()) {
        this.disposeOverlayResources();
        this.locatorTransitionStartedAtMs = Number(nowMs) || 0;
        const assigned = this.assignAlphaPresentation(1);
        if (assigned <= 0) {
            this.assignSuppressionToSourceMeshes('locator');
            this.locatorPresentationPhase = XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.LOCATABLE_HIDDEN;
            return false;
        }
        this.locatorPresentationPhase = XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.BODY_DEMATERIALIZING;
        return true;
    }

    completeLocatorBodyDematerialization() {
        this.disposeAlphaPresentationMaterials();
        this.assignSuppressionToSourceMeshes('locator');
        this.locatorPresentationPhase = XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.LOCATABLE_HIDDEN;
    }

    startLocatorWireframeMaterialization(nowMs = currentTimeMs()) {
        // Locator wireframe materialization is a presentation-only voxel bridge.
        // The authored body stays on the zero-alpha/no-color-write suppression
        // material for the entire locator transaction.
        if (this.locatorPresentationPhase === XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.BODY_DEMATERIALIZING)
            this.completeLocatorBodyDematerialization();
        else
            this.assignSuppressionToSourceMeshes('locator');
        this.disposeOverlayResources();
        this.ensureVoxelResources();
        for (const mesh of this.sourceMeshes)
            this.createVoxelOverlay(mesh, Math.min(MAX_VOXELS_PER_SOURCE_MESH, MAX_VOXELS_PER_CONTROLLER - this.voxelCount));
        this.locatorTransitionStartedAtMs = Number(nowMs) || 0;
        this.locatorPresentationPhase = XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.WIREFRAME_MATERIALIZING;
        return this.voxelOverlays.size > 0;
    }

    stopLocatorWireframeMaterialization() {
        this.disposeOverlayResources();
        this.assignSuppressionToSourceMeshes('locator');
        this.locatorPresentationPhase = XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.LOCATABLE_HIDDEN;
    }

    startLocatorBodyMaterialization(nowMs = currentTimeMs()) {
        this.disposeOverlayResources();
        this.locatorBodyPresentation = XR_CONTROLLER_BODY_PRESENTATION.SOLID_ALLOWED;
        const assigned = this.assignAlphaPresentation(0);
        if (assigned <= 0) {
            this.restoreControllerBodyMaterials();
            this.locatorPresentationPhase = XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.DORMANT;
            this.wireframeAuthority?.completeLocatorPickupHandoff?.(this.controllerIndex, nowMs);
            return false;
        }
        this.locatorTransitionStartedAtMs = Number(nowMs) || 0;
        this.locatorPresentationPhase = XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.BODY_MATERIALIZING;
        return true;
    }

    updateLocatorPresentation(nowMs) {
        const phase = this.locatorPresentationPhase;
        if (phase === XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.BODY_DEMATERIALIZING) {
            const progress = clamp01((nowMs - this.locatorTransitionStartedAtMs) / LOCATOR_BODY_DEMATERIALIZE_DURATION_MS);
            this.sampleAlphaPresentation(1 - smoothstep01(progress));
            if (progress >= 1)
                this.completeLocatorBodyDematerialization();
            return true;
        }
        if (phase === XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.WIREFRAME_MATERIALIZING) {
            const progress = clamp01((nowMs - this.locatorTransitionStartedAtMs) / XR_CONTROLLER_LOCATOR_WIREFRAME_MATERIALIZE_DURATION_MS);
            const materialize = smoothstep01(range01(progress, 0.02, LOCATOR_WIRE_VOXEL_FORM_END));
            const dissolve = smoothstep01(range01(progress, LOCATOR_WIRE_VOXEL_DISSOLVE_START, LOCATOR_WIRE_VOXEL_DISSOLVE_END));
            const voxelOpacity = clamp01(Math.min(materialize * 1.08, 1) * (1 - dissolve));
            const energy = 0.30 + (Math.sin(Math.PI * progress) * 1.08);
            if (this.voxelMaterial) {
                this.voxelMaterial.uniforms.uOpacity.value = voxelOpacity;
                this.voxelMaterial.uniforms.uMaterialize.value = materialize;
                this.voxelMaterial.uniforms.uDissolve.value = dissolve;
                this.voxelMaterial.uniforms.uEnergy.value = energy;
            }
            if (progress >= 1) {
                this.disposeOverlayResources();
                this.assignSuppressionToSourceMeshes('locator');
                this.locatorPresentationPhase = XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.WIREFRAME_VISIBLE;
            }
            return true;
        }
        if (phase === XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.BODY_MATERIALIZING) {
            const progress = clamp01((nowMs - this.locatorTransitionStartedAtMs) / LOCATOR_BODY_MATERIALIZE_DURATION_MS);
            this.sampleAlphaPresentation(smoothstep01(progress));
            if (progress >= 1) {
                this.restoreControllerBodyMaterials();
                this.locatorPresentationPhase = XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.DORMANT;
                this.wireframeAuthority?.completeLocatorPickupHandoff?.(this.controllerIndex, nowMs);
            }
            return true;
        }
        return false;
    }

    ensureVoxelCellCache(mesh) {
        if (!mesh || this.voxelCellCache.has(mesh))
            return this.voxelCellCache.get(mesh) ?? EMPTY_VOXEL_CELLS;
        const positions = mesh.geometry?.getAttribute?.('position');
        if (!positions || positions.count <= 0) {
            this.voxelCellCache.set(mesh, EMPTY_VOXEL_CELLS);
            return EMPTY_VOXEL_CELLS;
        }

        const budget = MAX_VOXELS_PER_SOURCE_MESH;
        const stride = Math.max(1, Math.ceil(positions.count / Math.max(1, budget * 2)));
        const cells = new Map();
        const halfCell = VOXEL_SIZE_METERS * 0.5;
        for (let i = 0; i < positions.count && cells.size < budget; i += stride) {
            const x = positions.getX(i);
            const y = positions.getY(i);
            const z = positions.getZ(i);
            const qx = Math.round(x / VOXEL_SIZE_METERS) * VOXEL_SIZE_METERS;
            const qy = Math.round(y / VOXEL_SIZE_METERS) * VOXEL_SIZE_METERS;
            const qz = Math.round(z / VOXEL_SIZE_METERS) * VOXEL_SIZE_METERS;
            const key = `${Math.round(qx / halfCell)}|${Math.round(qy / halfCell)}|${Math.round(qz / halfCell)}`;
            if (!cells.has(key))
                cells.set(key, Object.freeze([qx, qy, qz]));
        }
        const cached = Object.freeze([...cells.values()]);
        this.voxelCellCache.set(mesh, cached);
        return cached;
    }

    prepareSourceMesh(mesh) {
        if (!mesh || this.preparedMeshes.has(mesh))
            return false;
        this.preparedMeshes.add(mesh);
        this.ensureTransientResources();

        this.originalMaterials.set(mesh, mesh.material);
        mesh.material = this.suppressionMaterial;
        mesh.userData = {
            ...(mesh.userData ?? {}),
            jamosXRControllerEntryBodySuppressed: true,
        };

        const hologram = new THREE.Mesh(mesh.geometry, this.hologramMaterial);
        hologram.name = `${mesh.name || 'ControllerPart'}__JamOSEntryHologram`;
        hologram.renderOrder = Math.min(120, Math.max(0, Number(mesh.renderOrder) || 0) + 2);
        hologram.frustumCulled = mesh.frustumCulled;
        hologram.userData = {
            ...(hologram.userData ?? {}),
            jamosXRControllerEntryOverlay: true,
            jamosXRControllerEntryHologram: true,
            jamosXRSpatialAtmosphereExempt: true,
            jamosXRInputPresentation: true,
            ignoreXRRaycast: true,
        };
        hologram.raycast = () => undefined;
        mesh.add(hologram);
        this.hologramOverlays.add(hologram);

        const remaining = MAX_VOXELS_PER_CONTROLLER - this.voxelCount;
        if (remaining > 0)
            this.createVoxelOverlay(mesh, Math.min(remaining, MAX_VOXELS_PER_SOURCE_MESH));
        return true;
    }

    createVoxelOverlay(mesh, budget) {
        const cachedCells = this.ensureVoxelCellCache(mesh);
        const cellCount = Math.min(Math.max(0, Number(budget) || 0), cachedCells.length);
        if (cellCount <= 0)
            return 0;

        const voxelMesh = new THREE.InstancedMesh(this.voxelGeometry, this.voxelMaterial, cellCount);
        voxelMesh.name = `${mesh.name || 'ControllerPart'}__JamOSEntryMeshMap`;
        voxelMesh.renderOrder = Math.min(124, Math.max(0, Number(mesh.renderOrder) || 0) + 3);
        voxelMesh.frustumCulled = mesh.frustumCulled;
        voxelMesh.userData = {
            ...(voxelMesh.userData ?? {}),
            jamosXRControllerEntryOverlay: true,
            jamosXRControllerEntryMeshMap: true,
            jamosXRSpatialAtmosphereExempt: true,
            jamosXRInputPresentation: true,
            ignoreXRRaycast: true,
        };
        voxelMesh.raycast = () => undefined;

        for (let index = 0; index < cellCount; index++) {
            const [x, y, z] = cachedCells[index];
            this.objectScratch.position.set(x, y, z);
            this.objectScratch.quaternion.identity();
            this.objectScratch.scale.setScalar(1);
            this.objectScratch.updateMatrix();
            voxelMesh.setMatrixAt(index, this.objectScratch.matrix);
        }
        voxelMesh.instanceMatrix.needsUpdate = true;
        mesh.add(voxelMesh);
        this.voxelOverlays.add(voxelMesh);
        this.voxelCount += cellCount;
        return cellCount;
    }

    update(nowMs = currentTimeMs()) {
        const locatorChanged = this.updateLocatorPresentation(nowMs);
        if (!this.isTransitionActive())
            return locatorChanged;

        const progress = clamp01((nowMs - this.startedAtMs) / ENTRY_DURATION_MS);
        const hologramRise = smoothstep01(range01(progress, 0, HOLOGRAM_RISE_END));
        const hologramFade = smoothstep01(range01(progress, HOLOGRAM_FADE_START, HOLOGRAM_FADE_END));
        const hologramOpacity = hologramRise * (1 - hologramFade);
        const materialize = smoothstep01(range01(progress, 0.02, VOXEL_FORM_END));
        const dissolve = smoothstep01(range01(progress, VOXEL_DISSOLVE_START, VOXEL_DISSOLVE_END));
        const voxelOpacity = clamp01(Math.min(materialize * 1.08, 1) * (1 - dissolve));
        const energy = Math.sin(Math.PI * clamp01(progress)) * 0.92 + 0.08;

        if (this.hologramMaterial) {
            this.hologramMaterial.uniforms.uOpacity.value = hologramOpacity;
            this.hologramMaterial.uniforms.uEnergy.value = energy;
            this.hologramMaterial.uniforms.uTimeSeconds.value = nowMs * 0.001;
        }
        if (this.voxelMaterial) {
            this.voxelMaterial.uniforms.uOpacity.value = voxelOpacity;
            this.voxelMaterial.uniforms.uMaterialize.value = materialize;
            this.voxelMaterial.uniforms.uDissolve.value = dissolve;
            this.voxelMaterial.uniforms.uEnergy.value = energy;
        }

        if (this.phase === 'entry-materializing' && progress >= WIREFRAME_HANDOFF_AT) {
            this.phase = 'entry-handoff';
            this.wireframeAuthority?.beginEntryHandoff?.(
                this.controllerIndex,
                WIREFRAME_HANDOFF_DURATION_MS,
                nowMs,
            );
        }

        if (progress >= BODY_RESTORE_AT && this.originalMaterials.size > 0)
            this.restoreControllerBodyForEntryHandoff();

        if (progress >= 1) {
            this.restoreControllerBodyForEntryHandoff();
            this.disposeTransientResources();
            this.phase = XR_CONTROLLER_ENTRY_HANDOFF_PHASE.AWAITING_PHYSICAL;
            this.commitRuntimeHandoff(nowMs);
        }
        return true;
    }

    setLocatorBodyPresentation(locatorState, nowMs = currentTimeMs(), detail = null) {
        const locatorPhase = String(detail?.locatorPhase ?? '');
        const previousLocatorPhase = String(detail?.previousLocatorPhase ?? '');
        const transitionEvent = String(detail?.event ?? '');
        const locatorOwnsBodySuppression = locatorPhase === 'locatable'
            || locatorPhase === 'search-revealed'
            || locatorPhase === 'proximity-revealed'
            || locatorPhase === 'found'
            || locatorPhase === 'reacquiring';
        const nextBodyPresentation = locatorOwnsBodySuppression
            ? XR_CONTROLLER_BODY_PRESENTATION.LOCATOR_WIREFRAME_ONLY
            : XR_CONTROLLER_BODY_PRESENTATION.SOLID_ALLOWED;
        this.locatorBodyPresentation = nextBodyPresentation;

        if (transitionEvent === 'release-committed') {
            this.startLocatorBodyDematerialization(nowMs);
            return true;
        }

        const firstLocatorReveal = locatorState !== 'off'
            && (locatorPhase === 'search-revealed' || locatorPhase === 'proximity-revealed')
            && previousLocatorPhase === 'locatable';
        if (firstLocatorReveal) {
            this.startLocatorWireframeMaterialization(nowMs);
            return true;
        }

        if (locatorPhase === 'locatable') {
            if (this.locatorPresentationPhase === XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.WIREFRAME_MATERIALIZING)
                this.stopLocatorWireframeMaterialization();
            else if (this.locatorPresentationPhase !== XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.BODY_DEMATERIALIZING) {
                this.assignSuppressionToSourceMeshes('locator');
                this.locatorPresentationPhase = XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.LOCATABLE_HIDDEN;
            }
            return true;
        }

        if (locatorPhase === 'found' || locatorPhase === 'reacquiring') {
            if (this.locatorPresentationPhase === XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.LOCATABLE_HIDDEN)
                this.locatorPresentationPhase = XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.WIREFRAME_VISIBLE;
            this.assignSuppressionToSourceMeshes('locator');
            return true;
        }

        const pickupCommit = transitionEvent === 'held-observed'
            && XR_CONTROLLER_LOCATOR_PICKUP_MATERIALIZE_FROM_PHASES.has(previousLocatorPhase);
        if (pickupCommit) {
            this.startLocatorBodyMaterialization(nowMs);
            return true;
        }

        if (nextBodyPresentation === XR_CONTROLLER_BODY_PRESENTATION.LOCATOR_WIREFRAME_ONLY) {
            this.assignSuppressionToSourceMeshes('locator');
            return true;
        }

        this.locatorPresentationPhase = XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.DORMANT;
        return this.restoreControllerBodyIfPermitted();
    }

    suppressControllerBodyForLocator() {
        this.assignSuppressionToSourceMeshes('locator');
    }

    restoreControllerBodyForEntryHandoff() {
        if (this.locatorBodyPresentation === XR_CONTROLLER_BODY_PRESENTATION.LOCATOR_WIREFRAME_ONLY
            || this.poseState !== 'tracked')
            return false;
        this.restoreControllerBodyMaterials();
        return true;
    }

    restoreControllerBodyIfPermitted() {
        if (this.locatorBodyPresentation === XR_CONTROLLER_BODY_PRESENTATION.LOCATOR_WIREFRAME_ONLY)
            return false;
        if (this.poseState !== 'tracked'
            || this.isTransitionActive()
            || this.locatorPresentationPhase === XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.BODY_MATERIALIZING)
            return false;
        this.restoreControllerBodyMaterials();
        return true;
    }

    suppressControllerBodyForPoseLoss() {
        if (this.locatorPresentationPhase === XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.BODY_MATERIALIZING) {
            this.disposeAlphaPresentationMaterials();
            this.locatorPresentationPhase = XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.DORMANT;
            this.wireframeAuthority?.completeLocatorPickupHandoff?.(this.controllerIndex, currentTimeMs());
        }
        this.assignSuppressionToSourceMeshes(
            this.locatorBodyPresentation === XR_CONTROLLER_BODY_PRESENTATION.LOCATOR_WIREFRAME_ONLY
                ? 'locator'
                : 'entry',
        );
    }

    restoreControllerBodyMaterials() {
        this.disposeAlphaPresentationMaterials();
        for (const [mesh, material] of this.originalMaterials) {
            if (!mesh)
                continue;
            mesh.material = material;
            if (mesh.userData) {
                delete mesh.userData.jamosXRControllerEntryBodySuppressed;
                delete mesh.userData.jamosXRControllerLocatorBodySuppressed;
            }
        }
        this.originalMaterials.clear();
    }

    cancelTransientPresentation(_reason) {
        this.restoreControllerBodyMaterials();
        this.disposeTransientResources();
        this.startedAtMs = 0;
        this.locatorTransitionStartedAtMs = 0;
        this.locatorPresentationPhase = XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.DORMANT;
    }

    disposeTransientResources() {
        this.disposeAlphaPresentationMaterials();
        this.disposeOverlayResources();
        if (this.originalMaterials.size === 0) {
            this.suppressionMaterial?.dispose();
            this.suppressionMaterial = null;
        }
    }

    isTransitionActive() {
        return this.phase === 'entry-materializing' || this.phase === 'entry-handoff';
    }

    hasActiveFrameWork() {
        return this.isTransitionActive()
            || this.locatorPresentationPhase === XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.BODY_DEMATERIALIZING
            || this.locatorPresentationPhase === XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.WIREFRAME_MATERIALIZING
            || this.locatorPresentationPhase === XR_CONTROLLER_LOCATOR_PRESENTATION_PHASE.BODY_MATERIALIZING;
    }

    getDiagnostics() {
        return Object.freeze({
            controllerIndex: this.controllerIndex,
            phase: this.phase,
            entryArmed: this.phase === 'awaiting-controller'
                || this.phase === 'awaiting-model'
                || this.phase === 'awaiting-pose'
                || this.isTransitionActive(),
            sourceState: this.sourceState,
            poseState: this.poseState,
            physicalDisposition: this.physicalDisposition,
            locatorBodyPresentation: this.locatorBodyPresentation,
            locatorPresentationPhase: this.locatorPresentationPhase,
            locatorAlphaMaterialCount: this.alphaPresentationMaterials.size,
            entrySerial: this.entrySerial,
            sourceMeshCount: this.sourceMeshes.size,
            hologramOverlayCount: this.hologramOverlays.size,
            voxelOverlayCount: this.voxelOverlays.size,
            voxelCount: this.voxelCount,
            wireframeHandoffCommitted: this.phase === 'entry-handoff' || this.phase === XR_CONTROLLER_ENTRY_HANDOFF_PHASE.AWAITING_PHYSICAL || this.phase === XR_CONTROLLER_ENTRY_HANDOFF_PHASE.RUNTIME,
            bodyRestoreCommitted: this.originalMaterials.size === 0 && (this.phase === 'entry-handoff' || this.phase === XR_CONTROLLER_ENTRY_HANDOFF_PHASE.AWAITING_PHYSICAL || this.phase === XR_CONTROLLER_ENTRY_HANDOFF_PHASE.RUNTIME),
        });
    }

    dispose() {
        this.sourceState = 'disconnected';
        this.poseState = 'unavailable';
        this.restoreControllerBodyMaterials();
        this.disposeTransientResources();
        this.sourceMeshes.clear();
        this.modelRoot = null;
        this.gripGroup = null;
        this.phase = 'disposed';
    }
}

export class XRControllerEntryPresentationAuthority {
    wireframeAuthority;
    eventTarget;
    entrySerial = 0;
    sessionPhase = 'unknown';
    channels;

    onSessionPhaseChange = (event) => {
        const phase = String(event?.detail?.phase ?? 'unknown');
        this.sessionPhase = phase;
        if (phase === 'entry') {
            this.armEntry('jamos:xr-session-phase-change:entry', currentTimeMs());
            return;
        }
        if (phase === 'exit' || phase === 'unknown')
            this.cancelEntry(`jamos:xr-session-phase-change:${phase}`);
    };

    constructor(wireframeAuthority, eventTarget = typeof window !== 'undefined' ? window : null) {
        this.wireframeAuthority = wireframeAuthority;
        this.eventTarget = eventTarget;
        const runtimeHandoffSink = (detail) => this.dispatchRuntimeHandoff(detail);
        this.channels = [
            new ControllerEntryChannel(0, wireframeAuthority, runtimeHandoffSink),
            new ControllerEntryChannel(1, wireframeAuthority, runtimeHandoffSink),
        ];
        this.eventTarget?.addEventListener('jamos:xr-session-phase-change', this.onSessionPhaseChange);
    }

    armEntry(_reason = 'immersive-entry', nowMs = currentTimeMs()) {
        this.entrySerial += 1;
        for (const channel of this.channels)
            channel.arm(this.entrySerial, nowMs);
        return this.entrySerial;
    }

    installModel(controllerIndex, modelRoot, gripGroup, nowMs = currentTimeMs(), observationRoot = modelRoot) {
        return this.channels[controllerIndex]?.installModel(modelRoot, gripGroup, nowMs, observationRoot) ?? 0;
    }

    controllerConnected(controllerIndex, nowMs = currentTimeMs()) {
        this.channels[controllerIndex]?.controllerConnected(nowMs);
    }

    controllerDisconnected(controllerIndex) {
        this.channels[controllerIndex]?.controllerDisconnected();
    }

    controllerPoseTracked(controllerIndex, nowMs = currentTimeMs()) {
        return this.channels[controllerIndex]?.controllerPoseTracked(nowMs) ?? false;
    }

    controllerPoseLost(controllerIndex, nowMs = currentTimeMs()) {
        return this.channels[controllerIndex]?.controllerPoseLost(nowMs) ?? false;
    }

    controllerPhysicalStateObserved(controllerIndex, physicalState, nowMs = currentTimeMs()) {
        return this.channels[controllerIndex]?.controllerPhysicalStateObserved(physicalState, nowMs) ?? false;
    }

    dispatchRuntimeHandoff(detail) {
        this.eventTarget?.dispatchEvent?.(new CustomEvent(XR_CONTROLLER_ENTRY_RUNTIME_HANDOFF_EVENT, { detail }));
    }

    setLocatorBodyPresentation(controllerIndex, locatorState, nowMs = currentTimeMs(), detail = null) {
        return this.channels[controllerIndex]?.setLocatorBodyPresentation(locatorState, nowMs, detail) ?? false;
    }

    cancelEntry(reason = 'entry-cancelled') {
        for (const channel of this.channels) {
            channel.cancelSession(reason);
            this.wireframeAuthority?.cancelEntry?.(channel.controllerIndex);
        }
    }

    update(nowMs = currentTimeMs()) {
        let changed = false;
        for (const channel of this.channels)
            changed = channel.update(nowMs) || changed;
        return changed;
    }

    hasActiveFrameWork() {
        return this.channels[0].hasActiveFrameWork() || this.channels[1].hasActiveFrameWork();
    }

    getDiagnostics() {
        return Object.freeze({
            authority: 'XRControllerEntryPresentationAuthority',
            sessionPhase: this.sessionPhase,
            entrySerial: this.entrySerial,
            channels: Object.freeze(this.channels.map((channel) => channel.getDiagnostics())),
        });
    }

    dispose() {
        this.eventTarget?.removeEventListener('jamos:xr-session-phase-change', this.onSessionPhaseChange);
        for (const channel of this.channels)
            channel.dispose();
    }
}
