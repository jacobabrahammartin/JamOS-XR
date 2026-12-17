import * as THREE from "three";
import { XR_HAND_VISUAL_RIG_STATE } from "./XRHandJointSampler.js";
import { createXRHandVoxelMaterial, XR_HAND_VOXEL_VISUALS } from "./XRHandVoxelMaterial.js";

export const XR_HAND_VOXEL_CERTIFICATION_MODE = Object.freeze({
    OFF: "off",
    OVERLAY: "overlay",
    VOXEL_ONLY: "voxel-only",
});

export const XR_HAND_VOXEL_DENSITY_PRESETS = Object.freeze({
    ultraDense: 0.00275,
    dense: 0.00325,
    balanced: 0.00350,
    performance: 0.00400,
});

const DEFAULT_PRESET = "dense";
const TRANSITION_PHASES = new Set(["materializing", "dematerializing"]);
const XR_HAND_VOXEL_VISUAL_RIG_AUTHORIZATION = Object.freeze({
    AUTHORIZED: "authorized",
    WITHHELD: "withheld",
});

// PASS69.501 — production transition is independently switchable from the
// developer certification view. OFF certification does not disable production
// materialization; it only hides the static inspection modes.
export const XR_HAND_VOXEL_TRANSITION_POLICY = Object.freeze({
    enabledByDefault: true,
});
const DEPTH_LAYERS = 2;
const INWARD_LAYER_STEP_RATIO = 0.72;
const TRIANGLE_SAMPLE_RATIO = 0.72;
const MAX_CERTIFICATION_CELLS_PER_HAND = 12000;

function finitePitch(value) {
    return THREE.MathUtils.clamp(Number(value) || XR_HAND_VOXEL_DENSITY_PRESETS[DEFAULT_PRESET], 0.0025, 0.0045);
}

function hashCell(ix, iy, iz) {
    let h = Math.imul(ix | 0, 73856093) ^ Math.imul(iy | 0, 19349663) ^ Math.imul(iz | 0, 83492791);
    h ^= h >>> 13;
    return ((h >>> 0) % 1000) / 999;
}

function normalizeMode(mode) {
    if (mode === XR_HAND_VOXEL_CERTIFICATION_MODE.OVERLAY)
        return mode;
    if (mode === XR_HAND_VOXEL_CERTIFICATION_MODE.VOXEL_ONLY)
        return mode;
    return XR_HAND_VOXEL_CERTIFICATION_MODE.OFF;
}

function cloneBaseBoxGeometry() {
    // Eight shared cube corners are sufficient because the voxel shader is
    // intentionally unlit and does not sample normals/UVs. This keeps every
    // visible unit a true cube while reducing PASS69.500's BoxGeometry vertex
    // work from 24 vertices to 8 vertices per instance on Quest.
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([
        -0.5, -0.5, -0.5,
         0.5, -0.5, -0.5,
         0.5,  0.5, -0.5,
        -0.5,  0.5, -0.5,
        -0.5, -0.5,  0.5,
         0.5, -0.5,  0.5,
         0.5,  0.5,  0.5,
        -0.5,  0.5,  0.5,
    ], 3));
    geometry.setIndex([
        0, 2, 1, 0, 3, 2,
        4, 5, 6, 4, 6, 7,
        0, 1, 5, 0, 5, 4,
        3, 7, 6, 3, 6, 2,
        1, 2, 6, 1, 6, 5,
        0, 4, 7, 0, 7, 3,
    ]);
    return geometry;
}

export class XRHandVoxelMaterializationPresenter {
    constructor({ side, skinnedMesh }) {
        this.side = side;
        this.skinnedMesh = skinnedMesh;
        this.mode = XR_HAND_VOXEL_CERTIFICATION_MODE.OFF;
        this.transitionEnabled = XR_HAND_VOXEL_TRANSITION_POLICY.enabledByDefault;
        this.preset = DEFAULT_PRESET;
        this.pitchMeters = XR_HAND_VOXEL_DENSITY_PRESETS[DEFAULT_PRESET];
        this.voxelMesh = null;
        this.voxelMaterial = null;
        this.voxelGeometry = null;
        this.cellCount = 0;
        this.surfaceCellCount = 0;
        this.depthCellCount = 0;
        this.buildCount = 0;
        this.lastBuildMs = 0;
        this.lastBuildReason = "not-built";
        this.sourceCertified = false;
        this.disposed = false;
        this.lastTransitionPhase = "dematerialized";
        this.lastMaterialization = 0;
        this.lastVisualRigState = XR_HAND_VISUAL_RIG_STATE.UNRESOLVED;
        this.lastVisualRigSourceEpoch = 0;
        this.lastVisualPoseEpoch = 0;
        this.lastVisualRigAuthorization = XR_HAND_VOXEL_VISUAL_RIG_AUTHORIZATION.WITHHELD;
        this.transitionFrameCount = 0;
        this.sourceOpacity = Number(skinnedMesh?.material?.uniforms?.uOpacity?.value ?? 0.56);
        this.a = new THREE.Vector3();
        this.b = new THREE.Vector3();
        this.c = new THREE.Vector3();
        this.ab = new THREE.Vector3();
        this.ac = new THREE.Vector3();
        this.normal = new THREE.Vector3();
        this.na = new THREE.Vector3();
        this.nb = new THREE.Vector3();
        this.nc = new THREE.Vector3();
        this.sample = new THREE.Vector3();
        this.depthSample = new THREE.Vector3();
        this.skinBonesScratch = new Int32Array(12);
        this.skinWeightsScratch = new Float32Array(12);
        this.skinSelectedScratch = new Uint8Array(12);
        this.skinIndicesOut = new Float32Array(4);
        this.skinWeightsOut = new Float32Array(4);
    }

    resolveSkinInfluences(skinIndex, skinWeight, ia, ib, ic, wa, wb, wc) {
        const bones = this.skinBonesScratch;
        const weights = this.skinWeightsScratch;
        const selected = this.skinSelectedScratch;
        const outIndices = this.skinIndicesOut;
        const outWeights = this.skinWeightsOut;
        selected.fill(0);
        outIndices.fill(0);
        outWeights.fill(0);
        let count = 0;

        const addInfluences = (vertexIndex, barycentricWeight) => {
            if (barycentricWeight <= 0)
                return;
            const vertexBones = [
                Number(skinIndex.getX(vertexIndex)) || 0,
                Number(skinIndex.getY(vertexIndex)) || 0,
                Number(skinIndex.getZ(vertexIndex)) || 0,
                Number(skinIndex.getW(vertexIndex)) || 0,
            ];
            const vertexWeights = [
                Number(skinWeight.getX(vertexIndex)) || 0,
                Number(skinWeight.getY(vertexIndex)) || 0,
                Number(skinWeight.getZ(vertexIndex)) || 0,
                Number(skinWeight.getW(vertexIndex)) || 0,
            ];
            for (let component = 0; component < 4; component++) {
                const weighted = vertexWeights[component] * barycentricWeight;
                if (weighted <= 1e-7)
                    continue;
                const bone = Math.max(0, Math.floor(vertexBones[component]));
                let slot = -1;
                for (let i = 0; i < count; i++) {
                    if (bones[i] === bone) {
                        slot = i;
                        break;
                    }
                }
                if (slot < 0 && count < bones.length) {
                    slot = count++;
                    bones[slot] = bone;
                    weights[slot] = 0;
                }
                if (slot >= 0)
                    weights[slot] += weighted;
            }
        };

        addInfluences(ia, wa);
        addInfluences(ib, wb);
        addInfluences(ic, wc);

        let total = 0;
        for (let output = 0; output < 4; output++) {
            let best = -1;
            let bestWeight = -1;
            for (let i = 0; i < count; i++) {
                if (selected[i] || weights[i] <= bestWeight)
                    continue;
                best = i;
                bestWeight = weights[i];
            }
            if (best < 0)
                break;
            selected[best] = 1;
            outIndices[output] = bones[best];
            outWeights[output] = Math.max(0, bestWeight);
            total += outWeights[output];
        }
        if (total <= 1e-7) {
            outIndices[0] = Number(skinIndex.getX(ia)) || 0;
            outWeights[0] = 1;
            total = 1;
        }
        const invTotal = 1 / total;
        for (let i = 0; i < 4; i++)
            outWeights[i] *= invTotal;
        return { indices: outIndices, weights: outWeights };
    }

    setMode(mode, reason = "certification-mode") {
        const next = normalizeMode(mode);
        if (this.mode === next)
            return this.mode;
        this.mode = next;
        if (next !== XR_HAND_VOXEL_CERTIFICATION_MODE.OFF)
            this.ensureBuilt(reason);
        return this.mode;
    }

    setTransitionEnabled(enabled) {
        this.transitionEnabled = enabled === true;
        if (this.transitionEnabled)
            this.ensureBuilt("production-transition-enabled");
        else if (this.mode === XR_HAND_VOXEL_CERTIFICATION_MODE.OFF)
            this.setVoxelVisible(false);
        return this.transitionEnabled;
    }

    prepareProductionMap(reason = "production-prewarm") {
        return this.ensureBuilt(reason);
    }

    setPreset(preset, reason = "density-preset") {
        if (!(preset in XR_HAND_VOXEL_DENSITY_PRESETS))
            return false;
        const pitch = XR_HAND_VOXEL_DENSITY_PRESETS[preset];
        if (this.preset === preset && Math.abs(this.pitchMeters - pitch) < 1e-9)
            return true;
        this.preset = preset;
        this.pitchMeters = pitch;
        this.rebuild(reason);
        return true;
    }

    setPitchMeters(pitchMeters, reason = "density-pitch") {
        const pitch = finitePitch(pitchMeters);
        if (Math.abs(this.pitchMeters - pitch) < 1e-9)
            return true;
        this.preset = "custom";
        this.pitchMeters = pitch;
        this.rebuild(reason);
        return true;
    }

    ensureBuilt(reason = "lazy-certification-build") {
        if (this.voxelMesh || this.disposed)
            return !!this.voxelMesh;
        return this.build(reason);
    }

    rebuild(reason = "rebuild") {
        this.disposeVoxelMesh();
        if (this.transitionEnabled || this.mode !== XR_HAND_VOXEL_CERTIFICATION_MODE.OFF)
            return this.build(reason);
        return true;
    }

    build(reason = "build") {
        const mesh = this.skinnedMesh;
        const geometry = mesh?.geometry;
        const position = geometry?.getAttribute?.("position");
        const skinIndex = geometry?.getAttribute?.("skinIndex");
        const skinWeight = geometry?.getAttribute?.("skinWeight");
        const vertexNormal = geometry?.getAttribute?.("normal");
        if (!mesh?.isSkinnedMesh || !position || !skinIndex || !skinWeight || !mesh.skeleton) {
            this.lastBuildReason = "source-missing-skinned-attributes";
            this.sourceCertified = false;
            return false;
        }

        const startedAt = performance.now();
        const pitch = finitePitch(this.pitchMeters);
        const index = geometry.index;
        const triangleCount = index ? Math.floor(index.count / 3) : Math.floor(position.count / 3);
        const occupied = new Map();
        let surfaceCells = 0;
        let depthCells = 0;

        const addCell = (point, skinSample, depthLayer) => {
            const ix = Math.round(point.x / pitch);
            const iy = Math.round(point.y / pitch);
            const iz = Math.round(point.z / pitch);
            const key = `${ix},${iy},${iz}`;
            if (occupied.has(key) || occupied.size >= MAX_CERTIFICATION_CELLS_PER_HAND)
                return;
            occupied.set(key, {
                ix, iy, iz, depthLayer,
                i0: skinSample.indices[0], i1: skinSample.indices[1], i2: skinSample.indices[2], i3: skinSample.indices[3],
                w0: skinSample.weights[0], w1: skinSample.weights[1], w2: skinSample.weights[2], w3: skinSample.weights[3],
            });
            depthLayer === 0 ? surfaceCells++ : depthCells++;
        };

        for (let tri = 0; tri < triangleCount; tri++) {
            const ia = index ? Number(index.getX(tri * 3)) : tri * 3;
            const ib = index ? Number(index.getX(tri * 3 + 1)) : tri * 3 + 1;
            const ic = index ? Number(index.getX(tri * 3 + 2)) : tri * 3 + 2;
            this.a.fromBufferAttribute(position, ia);
            this.b.fromBufferAttribute(position, ib);
            this.c.fromBufferAttribute(position, ic);
            this.ab.copy(this.b).sub(this.a);
            this.ac.copy(this.c).sub(this.a);
            this.normal.copy(this.ab).cross(this.ac);
            const normalLengthSq = this.normal.lengthSq();
            if (normalLengthSq <= 1e-14)
                continue;
            this.normal.multiplyScalar(1 / Math.sqrt(normalLengthSq));
            if (vertexNormal) {
                this.na.fromBufferAttribute(vertexNormal, ia);
                this.nb.fromBufferAttribute(vertexNormal, ib);
                this.nc.fromBufferAttribute(vertexNormal, ic);
            }
            const maxEdge = Math.max(
                this.a.distanceTo(this.b),
                this.b.distanceTo(this.c),
                this.c.distanceTo(this.a),
            );
            const steps = Math.max(1, Math.ceil(maxEdge / (pitch * TRIANGLE_SAMPLE_RATIO)));
            for (let i = 0; i <= steps; i++) {
                for (let j = 0; j <= steps - i; j++) {
                    const u = i / steps;
                    const v = j / steps;
                    const w = 1 - u - v;
                    this.sample.set(0, 0, 0)
                        .addScaledVector(this.a, w)
                        .addScaledVector(this.b, u)
                        .addScaledVector(this.c, v);
                    if (vertexNormal) {
                        this.normal.set(0, 0, 0)
                            .addScaledVector(this.na, w)
                            .addScaledVector(this.nb, u)
                            .addScaledVector(this.nc, v);
                        if (this.normal.lengthSq() > 1e-12)
                            this.normal.normalize();
                    }
                    const skinSample = this.resolveSkinInfluences(skinIndex, skinWeight, ia, ib, ic, w, u, v);
                    for (let depth = 0; depth < DEPTH_LAYERS; depth++) {
                        this.depthSample.copy(this.sample).addScaledVector(this.normal, -pitch * INWARD_LAYER_STEP_RATIO * depth);
                        addCell(this.depthSample, skinSample, depth);
                    }
                }
            }
        }

        if (occupied.size <= 0) {
            this.lastBuildReason = "no-occupied-cells";
            this.sourceCertified = false;
            return false;
        }

        const centers = new Float32Array(occupied.size * 3);
        const boneIndices = new Float32Array(occupied.size * 4);
        const boneWeights = new Float32Array(occupied.size * 4);
        const energies = new Float32Array(occupied.size);
        const revealCoordinates = new Float32Array(occupied.size);
        const wristBindY = Number(mesh.material?.uniforms?.uWristBindY?.value ?? 0.056);
        const fingerBindY = Number(mesh.material?.uniforms?.uFingerBindY?.value ?? -0.134);
        const revealSpan = Math.max(0.001, wristBindY - fingerBindY);
        let cursor = 0;
        for (const cell of occupied.values()) {
            centers[cursor * 3] = cell.ix * pitch;
            centers[cursor * 3 + 1] = cell.iy * pitch;
            centers[cursor * 3 + 2] = cell.iz * pitch;
            boneIndices[cursor * 4] = cell.i0;
            boneIndices[cursor * 4 + 1] = cell.i1;
            boneIndices[cursor * 4 + 2] = cell.i2;
            boneIndices[cursor * 4 + 3] = cell.i3;
            boneWeights[cursor * 4] = cell.w0;
            boneWeights[cursor * 4 + 1] = cell.w1;
            boneWeights[cursor * 4 + 2] = cell.w2;
            boneWeights[cursor * 4 + 3] = cell.w3;
            energies[cursor] = hashCell(cell.ix, cell.iy, cell.iz);
            const cellY = cell.iy * pitch;
            revealCoordinates[cursor] = THREE.MathUtils.clamp((wristBindY - cellY) / revealSpan, 0, 1);
            cursor++;
        }

        const voxelGeometry = cloneBaseBoxGeometry();
        voxelGeometry.setAttribute("aVoxelCenter", new THREE.InstancedBufferAttribute(centers, 3));
        voxelGeometry.setAttribute("aBoneIndices", new THREE.InstancedBufferAttribute(boneIndices, 4));
        voxelGeometry.setAttribute("aBoneWeights", new THREE.InstancedBufferAttribute(boneWeights, 4));
        voxelGeometry.setAttribute("aVoxelEnergy", new THREE.InstancedBufferAttribute(energies, 1));
        voxelGeometry.setAttribute("aRevealCoordinate", new THREE.InstancedBufferAttribute(revealCoordinates, 1));
        voxelGeometry.instanceCount = occupied.size;
        voxelGeometry.boundingSphere = null;
        voxelGeometry.boundingBox = null;

        mesh.skeleton.computeBoneTexture?.();
        const voxelMaterial = createXRHandVoxelMaterial({ voxelSizeMeters: pitch });
        voxelMaterial.uniforms.uBoneTexture.value = mesh.skeleton.boneTexture ?? null;
        voxelMaterial.uniforms.uBoneTextureSize.value = Number(mesh.skeleton.boneTexture?.image?.width ?? mesh.skeleton.boneTextureSize ?? 4);
        voxelMaterial.uniforms.uBindMatrix.value.copy(mesh.bindMatrix);
        voxelMaterial.uniforms.uBindMatrixInverse.value.copy(mesh.bindMatrixInverse);
        voxelMaterial.uniforms.uVoxelSize.value = pitch * XR_HAND_VOXEL_VISUALS.cellFillRatio;

        const voxelMesh = new THREE.Mesh(voxelGeometry, voxelMaterial);
        voxelMesh.name = `JamOSXRHandVoxelMaterialization_${this.side}`;
        voxelMesh.frustumCulled = false;
        voxelMesh.renderOrder = 130;
        voxelMesh.raycast = () => undefined;
        voxelMesh.userData = {
            ...(voxelMesh.userData ?? {}),
            jamosXRHandVoxelCertification: true,
            jamosXRHandVoxelMaterialization: true,
            jamosXRHolographicHandPresentation: true,
            jamosXRInputPresentation: true,
            jamosXRSpatialAtmosphereExempt: true,
            ignoreXRRaycast: true,
        };
        voxelMesh.matrixAutoUpdate = false;
        voxelMesh.matrix.copy(mesh.matrix);
        mesh.parent?.add?.(voxelMesh);

        this.voxelMesh = voxelMesh;
        this.voxelMaterial = voxelMaterial;
        this.voxelGeometry = voxelGeometry;
        this.cellCount = occupied.size;
        this.surfaceCellCount = surfaceCells;
        this.depthCellCount = depthCells;
        this.buildCount += 1;
        this.lastBuildMs = performance.now() - startedAt;
        this.lastBuildReason = reason;
        this.sourceCertified = occupied.size < MAX_CERTIFICATION_CELLS_PER_HAND;
        this.setVoxelVisible(false);
        return true;
    }

    update(presentationSample, presentationVisible = true, visualRigAuthorization = null) {
        if (this.disposed)
            return;

        const visualRigState = visualRigAuthorization?.state ?? XR_HAND_VISUAL_RIG_STATE.UNRESOLVED;
        const sourceEpoch = Math.max(0, Number(visualRigAuthorization?.sourceEpoch ?? 0));
        const poseEpoch = Math.max(0, Number(visualRigAuthorization?.poseEpoch ?? 0));
        const authorization = visualRigState === XR_HAND_VISUAL_RIG_STATE.COMPLETE_CURRENT
            && visualRigAuthorization?.disposition === "present"
            && sourceEpoch > 0
            && poseEpoch > 0
            ? XR_HAND_VOXEL_VISUAL_RIG_AUTHORIZATION.AUTHORIZED
            : XR_HAND_VOXEL_VISUAL_RIG_AUTHORIZATION.WITHHELD;
        this.lastVisualRigState = visualRigState;
        this.lastVisualRigSourceEpoch = sourceEpoch;
        this.lastVisualPoseEpoch = poseEpoch;
        this.lastVisualRigAuthorization = authorization;

        if (authorization !== XR_HAND_VOXEL_VISUAL_RIG_AUTHORIZATION.AUTHORIZED) {
            this.setVoxelVisible(false);
            this.syncSourceOpacity(false);
            return;
        }

        const phase = String(presentationSample?.phase ?? "dematerialized");
        const materialization = THREE.MathUtils.clamp(Number(presentationSample?.materialization) || 0, 0, 1);
        const certificationActive = this.mode !== XR_HAND_VOXEL_CERTIFICATION_MODE.OFF;
        const transitionActive = this.transitionEnabled && TRANSITION_PHASES.has(phase);
        const active = certificationActive || transitionActive;

        this.lastTransitionPhase = phase;
        this.lastMaterialization = materialization;

        if (!active) {
            this.setVoxelVisible(false);
            this.syncSourceOpacity(false);
            return;
        }

        if (!this.voxelMesh && !this.ensureBuilt(transitionActive ? "production-transition-lazy-fallback" : "certification-lazy-build")) {
            this.syncSourceOpacity(false);
            return;
        }

        if (this.voxelMesh && this.skinnedMesh) {
            this.voxelMesh.matrix.copy(this.skinnedMesh.matrix);
            this.voxelMesh.matrixWorldNeedsUpdate = true;
        }

        if (this.skinnedMesh?.skeleton && this.voxelMaterial) {
            // Only transition/certification frames pay this synchronization cost.
            // Stable materialized/dematerialized hands return above and sleep.
            this.skinnedMesh.skeleton.update?.();
            const texture = this.skinnedMesh.skeleton.boneTexture;
            if (texture) {
                this.voxelMaterial.uniforms.uBoneTexture.value = texture;
                this.voxelMaterial.uniforms.uBoneTextureSize.value = Number(texture.image?.width ?? 4);
            }
        }

        const uniforms = this.voxelMaterial?.uniforms;
        if (uniforms) {
            uniforms.uMaterialization.value = certificationActive ? 1 : materialization;
            uniforms.uTransitionActive.value = transitionActive && !certificationActive ? 1 : 0;
            uniforms.uTransitionKind.value = certificationActive
                ? 0
                : phase === "materializing"
                    ? 1
                    : phase === "dematerializing"
                        ? -1
                        : 0;
        }

        this.setVoxelVisible(presentationVisible === true);
        this.syncSourceOpacity(certificationActive);
    }

    setVoxelVisible(visible) {
        if (this.voxelMesh)
            this.voxelMesh.visible = visible === true;
    }

    syncSourceOpacity(certificationActive) {
        const opacityUniform = this.skinnedMesh?.material?.uniforms?.uOpacity;
        if (!opacityUniform)
            return;
        opacityUniform.value = certificationActive && this.mode === XR_HAND_VOXEL_CERTIFICATION_MODE.VOXEL_ONLY
            ? 0
            : this.sourceOpacity;
    }

    getDiagnostics() {
        return {
            side: this.side,
            mode: this.mode,
            transitionEnabled: this.transitionEnabled,
            transitionPhase: this.lastTransitionPhase,
            materialization: this.lastMaterialization,
            visualRigState: this.lastVisualRigState,
            visualRigSourceEpoch: this.lastVisualRigSourceEpoch,
            visualPoseEpoch: this.lastVisualPoseEpoch,
            visualRigAuthorization: this.lastVisualRigAuthorization,
            transitionFrameCount: this.transitionFrameCount,
            preset: this.preset,
            pitchMeters: this.pitchMeters,
            depthLayers: DEPTH_LAYERS,
            cellCount: this.cellCount,
            surfaceCellCount: this.surfaceCellCount,
            depthCellCount: this.depthCellCount,
            sourceCertified: this.sourceCertified,
            buildCount: this.buildCount,
            lastBuildMs: this.lastBuildMs,
            lastBuildReason: this.lastBuildReason,
            shader: "dense-unlit-no-scan-lines-production-transition",
        };
    }

    disposeVoxelMesh() {
        if (this.voxelMesh)
            this.voxelMesh.parent?.remove?.(this.voxelMesh);
        this.voxelGeometry?.dispose?.();
        this.voxelMaterial?.dispose?.();
        this.voxelMesh = null;
        this.voxelGeometry = null;
        this.voxelMaterial = null;
        this.cellCount = 0;
        this.surfaceCellCount = 0;
        this.depthCellCount = 0;
        const opacityUniform = this.skinnedMesh?.material?.uniforms?.uOpacity;
        if (opacityUniform)
            opacityUniform.value = this.sourceOpacity;
    }

    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.disposeVoxelMesh();
    }
}

// Compatibility export: PASS69.500 developer tooling used the old class name.
// It now resolves to the same production presenter; there is still only one
// voxel map and one presentation authority per hand.
export const XRHandVoxelCertificationPresenter = XRHandVoxelMaterializationPresenter;
