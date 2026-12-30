import * as THREE from "three";
import { createGLTFLoader } from "../../gltf/createGLTFLoader.js";
import { XR_HAND_JOINTS, XR_HAND_VISUAL_RIG_STATE } from "./XRHandJointSampler.js";
import { XR_HAND_PRESENTATION_PHASE, XR_HAND_PRESENTATION_POSE } from "./XRHandPresentationAuthority.js";
import { createXRHolographicHandMaterial } from "./XRHolographicHandMaterial.js";
import { XRControllerHandGraspSolver } from "./XRControllerHandGraspSolver.js";
import {
    XRHandVoxelMaterializationPresenter,
    XR_HAND_VOXEL_CERTIFICATION_MODE,
    XR_HAND_VOXEL_DENSITY_PRESETS,
} from "./XRHandVoxelCertificationPresenter.js";

const HAND_ASSETS = Object.freeze({
    left: "/assets/xr/hands/holographic/left.glb",
    right: "/assets/xr/hands/holographic/right.glb",
});
const JOINT_SET = new Set(XR_HAND_JOINTS);
const ONE = new THREE.Vector3(1, 1, 1);
const FAR_TIP = new THREE.Vector3(999, 999, 999);
const HAND_TRANSPARENT_RENDER_ORDER = 120;
const XR_HAND_VISUAL_RIG_DISPOSITION = Object.freeze({
    PRESENT: "present",
    WITHHOLD: "withhold",
});
const XR_HAND_VISUAL_RIG_DISPOSITION_BY_STATE = Object.freeze({
    [XR_HAND_VISUAL_RIG_STATE.UNRESOLVED]: XR_HAND_VISUAL_RIG_DISPOSITION.WITHHOLD,
    [XR_HAND_VISUAL_RIG_STATE.COMPLETE_CURRENT]: XR_HAND_VISUAL_RIG_DISPOSITION.PRESENT,
    [XR_HAND_VISUAL_RIG_STATE.INCOMPLETE_CURRENT]: XR_HAND_VISUAL_RIG_DISPOSITION.WITHHOLD,
    [XR_HAND_VISUAL_RIG_STATE.LOST]: XR_HAND_VISUAL_RIG_DISPOSITION.WITHHOLD,
});
const XR_HAND_VISUAL_RIG_UPDATE_METHOD = Object.freeze({
    [XR_HAND_VISUAL_RIG_STATE.UNRESOLVED]: "withholdVisualRig",
    [XR_HAND_VISUAL_RIG_STATE.COMPLETE_CURRENT]: "commitCompleteVisualRig",
    [XR_HAND_VISUAL_RIG_STATE.INCOMPLETE_CURRENT]: "withholdVisualRig",
    [XR_HAND_VISUAL_RIG_STATE.LOST]: "withholdVisualRig",
});
const XR_HAND_VISUAL_RIG_POSE_SOURCE = Object.freeze({
    [XR_HAND_VISUAL_RIG_STATE.UNRESOLVED]: "withheld-visual-rig-unresolved",
    [XR_HAND_VISUAL_RIG_STATE.INCOMPLETE_CURRENT]: "withheld-visual-rig-incomplete-current",
    [XR_HAND_VISUAL_RIG_STATE.LOST]: "withheld-visual-rig-lost",
});
const XR_HAND_LEGACY_SPATIAL_PHASE_BY_VISUAL_RIG_STATE = Object.freeze({
    [XR_HAND_VISUAL_RIG_STATE.UNRESOLVED]: "awaiting-current-pose",
    [XR_HAND_VISUAL_RIG_STATE.COMPLETE_CURRENT]: "tracked",
    [XR_HAND_VISUAL_RIG_STATE.INCOMPLETE_CURRENT]: "degraded",
    [XR_HAND_VISUAL_RIG_STATE.LOST]: "pose-lost",
});

function disposeMaterial(material) {
    if (Array.isArray(material)) {
        for (const item of material)
            item?.dispose?.();
        return;
    }
    material?.dispose?.();
}

function createMatrixMap() {
    const out = new Map();
    for (const name of XR_HAND_JOINTS)
        out.set(name, new THREE.Matrix4());
    return out;
}

// PASS69.501 — persistent hand renderer with natural controller grasp/release.
// Presentation never owns interaction. Usable live same-side XRHand joints always
// remain the articulation source whether the controller is approached, held, used,
// or released. The grasp solver supplies only bounded relationship correction;
// controller-input articulation is used strictly when live joints are unavailable.
export class XRHolographicHandRenderer {
    suppressedHandedness = new Set();

    constructor({ scene, presentationAuthority }) {
        this.scene = scene;
        this.presentationAuthority = presentationAuthority;
        this.entries = new Map();
        this.loadRevision = 0;
        this.started = false;
        this.disposed = false;
        this.poseMatrix = new THREE.Matrix4();
        this.parentInverse = new THREE.Matrix4();
        this.poseScale = new THREE.Vector3(1, 1, 1);
        this.controllerGrasp = new XRControllerHandGraspSolver();
        this.voxelCertificationMode = XR_HAND_VOXEL_CERTIFICATION_MODE.OFF;
        this.voxelCertificationPreset = "dense";
        this.voxelMaterializationEnabled = true;
    }

    start() {
        if (this.started || this.disposed)
            return;
        this.started = true;
        const revision = ++this.loadRevision;
        void this.loadSide("left", HAND_ASSETS.left, revision);
        void this.loadSide("right", HAND_ASSETS.right, revision);
    }

    beginSession() {
        // PASS69.500 — model/material lifetime is independent from XR-session
        // spatial truth. Keep loaded holographic assets, but discard every pose
        // relationship that belonged to the previous session.
        this.controllerGrasp.reset?.();
        for (const entry of this.entries.values()) {
            entry.root.visible = false;
            entry.lastPoseEpoch = -1;
            entry.lastPoseSource = "none";
            entry.visualRigState = XR_HAND_VISUAL_RIG_STATE.UNRESOLVED;
            entry.visualRigSourceEpoch = 0;
            entry.visualPoseEpoch = 0;
            entry.committedVisualRigSourceEpoch = -1;
            entry.committedVisualPoseEpoch = -1;
            entry.visualAuthorization.state = XR_HAND_VISUAL_RIG_STATE.UNRESOLVED;
            entry.visualAuthorization.sourceEpoch = 0;
            entry.visualAuthorization.poseEpoch = 0;
            entry.visualAuthorization.disposition = XR_HAND_VISUAL_RIG_DISPOSITION.WITHHOLD;
        }
    }

    async loadSide(side, url, revision) {
        try {
            const gltf = await createGLTFLoader().loadAsync(url);
            if (this.disposed || revision !== this.loadRevision) {
                this.disposeLoadedScene(gltf?.scene);
                return;
            }
            const entry = this.prepareEntry(side, gltf?.scene);
            if (!entry) {
                this.disposeLoadedScene(gltf?.scene);
                throw new Error(`invalid ${side} holographic hand GLB`);
            }
            this.entries.set(side, entry);
            this.scene?.add?.(entry.root);
            entry.voxelPresenter.setPreset?.(this.voxelCertificationPreset, "renderer-current-preset");
            entry.voxelPresenter.setMode?.(this.voxelCertificationMode, "renderer-current-mode");
            entry.voxelPresenter.setTransitionEnabled?.(this.voxelMaterializationEnabled);
            // Prewarm once after GLB load so a visibility gesture never pays the
            // lattice-build cost at the exact moment its transition begins.
            if (this.voxelMaterializationEnabled)
                entry.voxelPresenter.prepareProductionMap?.("hand-load-production-prewarm");
        }
        catch (error) {
            try { console.error(`[JamOS XR] holographic ${side} hand failed to load`, error); } catch { }
        }
    }

    prepareEntry(side, root) {
        if (!root?.isObject3D)
            return null;
        root.name = `JamOSXRHolographicHand_${side}`;
        root.visible = false;

        const boneByJointName = new Map();
        let skinnedMesh = null;
        let jointParent = null;
        root.traverse((object) => {
            object.raycast = () => {};
            object.userData.jamosXRHolographicHandPresentation = true;
            if (object.isBone && JOINT_SET.has(object.name)) {
                boneByJointName.set(object.name, object);
                jointParent ??= object.parent ?? null;
            }
            if (object.isSkinnedMesh && !skinnedMesh)
                skinnedMesh = object;
        });
        if (!skinnedMesh || boneByJointName.size !== XR_HAND_JOINTS.length)
            return null;
        for (const bone of boneByJointName.values()) {
            if (bone.parent !== jointParent)
                return null;
        }

        skinnedMesh.frustumCulled = false;
        skinnedMesh.castShadow = false;
        skinnedMesh.receiveShadow = false;
        skinnedMesh.renderOrder = Math.max(HAND_TRANSPARENT_RENDER_ORDER, Number(skinnedMesh.renderOrder) || 0);
        const originalMaterial = skinnedMesh.material;
        const material = createXRHolographicHandMaterial();
        skinnedMesh.material = material;
        disposeMaterial(originalMaterial);

        skinnedMesh.geometry?.computeBoundingBox?.();
        const bounds = skinnedMesh.geometry?.boundingBox ?? null;
        const wrist = boneByJointName.get("wrist");
        const wristBindY = Number(wrist?.position?.y);
        const fingerBindY = Number(bounds?.min?.y);
        if (Number.isFinite(wristBindY))
            material.uniforms.uWristBindY.value = wristBindY;
        if (Number.isFinite(fingerBindY))
            material.uniforms.uFingerBindY.value = fingerBindY;

        root.updateMatrixWorld(true);
        for (const bone of boneByJointName.values())
            bone.updateMatrix();
        const bindRelativeByJoint = createMatrixMap();
        const wristLocalInverse = new THREE.Matrix4().copy(wrist.matrix).invert();
        for (const name of XR_HAND_JOINTS) {
            const bone = boneByJointName.get(name);
            bindRelativeByJoint.get(name).multiplyMatrices(wristLocalInverse, bone.matrix);
        }

        const voxelPresenter = new XRHandVoxelMaterializationPresenter({ side, skinnedMesh });
        const entry = {
            side,
            root,
            skinnedMesh,
            material,
            boneByJointName,
            jointParent,
            bindRelativeByJoint,
            voxelPresenter,
            lastPoseEpoch: -1,
            lastPoseSource: "none",
            visualRigState: XR_HAND_VISUAL_RIG_STATE.UNRESOLVED,
            visualRigSourceEpoch: 0,
            visualPoseEpoch: 0,
            committedVisualRigSourceEpoch: -1,
            committedVisualPoseEpoch: -1,
            relationshipDt: 1 / 72,
            visualAuthorization: {
                state: XR_HAND_VISUAL_RIG_STATE.UNRESOLVED,
                sourceEpoch: 0,
                poseEpoch: 0,
                disposition: XR_HAND_VISUAL_RIG_DISPOSITION.WITHHOLD,
            },
            presentationSample: {
                handedness: side,
                phase: "dematerialized",
                owner: "automatic",
                poseMode: XR_HAND_PRESENTATION_POSE.TRACKED_FREE,
                poseEpoch: 0,
                materialization: 0,
                visibility: "hidden",
            },
        };
        this.controllerGrasp.prepareEntry?.(entry);
        return entry;
    }

    setSourceSuppressed(handedness, suppressed) {
        if (handedness !== "left" && handedness !== "right")
            return;
        suppressed ? this.suppressedHandedness.add(handedness) : this.suppressedHandedness.delete(handedness);
    }

    setVoxelCertificationMode(mode = XR_HAND_VOXEL_CERTIFICATION_MODE.OFF) {
        const normalized = mode === XR_HAND_VOXEL_CERTIFICATION_MODE.OVERLAY
            ? mode
            : mode === XR_HAND_VOXEL_CERTIFICATION_MODE.VOXEL_ONLY
                ? mode
                : XR_HAND_VOXEL_CERTIFICATION_MODE.OFF;
        this.voxelCertificationMode = normalized;
        for (const entry of this.entries.values())
            entry.voxelPresenter?.setMode?.(normalized, "runtime-certification-mode");
        return normalized;
    }

    setVoxelCertificationPreset(preset = "dense") {
        if (!(preset in XR_HAND_VOXEL_DENSITY_PRESETS))
            return false;
        this.voxelCertificationPreset = preset;
        for (const entry of this.entries.values())
            entry.voxelPresenter?.setPreset?.(preset, "runtime-certification-preset");
        return true;
    }

    setVoxelCertificationPitchMeters(pitchMeters) {
        this.voxelCertificationPreset = "custom";
        for (const entry of this.entries.values())
            entry.voxelPresenter?.setPitchMeters?.(pitchMeters, "runtime-certification-custom-pitch");
        return true;
    }

    setVoxelMaterializationEnabled(enabled = true) {
        this.voxelMaterializationEnabled = enabled === true;
        for (const entry of this.entries.values())
            entry.voxelPresenter?.setTransitionEnabled?.(this.voxelMaterializationEnabled);
        return this.voxelMaterializationEnabled;
    }

    findControllerState(controllerStates, handedness) {
        for (let i = 0; i < (controllerStates?.length ?? 0); i++) {
            const controller = controllerStates[i];
            if (controller?.handedness === handedness && controller?.sourcePresent === true)
                return controller;
        }
        return null;
    }

    findHandState(handStates, handedness) {
        for (let i = 0; i < (handStates?.length ?? 0); i++) {
            const hand = handStates[i];
            if (hand?.handedness === handedness)
                return hand;
        }
        return null;
    }

    observeControllerRelationships(handStates, controllerStates = [], nowMs = performance.now()) {
        if (this.disposed || !this.started)
            return;
        for (const entry of this.entries.values()) {
            const state = this.findHandState(handStates, entry.side);
            const controller = this.findControllerState(controllerStates, entry.side);
            this.controllerGrasp.observeControllerSourceIdentity?.(entry.side, controller, nowMs);
            if (state?.sourcePresent !== true || Number(state?.validJoints ?? 0) <= 0)
                continue;
            const relationshipDt = this.controllerGrasp.observeTrackedRelationship?.(entry.side, state, controller, nowMs);
            if (Number.isFinite(relationshipDt))
                entry.relationshipDt = relationshipDt;
        }
    }

    update(handStates, controllerStates = [], nowMs = performance.now()) {
        if (this.disposed || !this.started)
            return;
        const timeSeconds = (Number(nowMs) || 0) / 1000;
        const currentSides = new Set();
        for (let i = 0; i < handStates.length; i++) {
            const state = handStates[i];
            const entry = this.entries.get(state?.handedness);
            if (!entry)
                continue;
            currentSides.add(entry.side);
            const controller = this.findControllerState(controllerStates, state?.handedness);
            this.updateEntry(entry, state, controller, timeSeconds, nowMs);
        }

        // A sampler state is the only authority allowed to keep a holographic
        // hand visible.  When a source disappears, the sampler still returns its
        // canonical left/right records, but a renderer caller may provide a
        // filtered cohort.  Explicitly withhold every absent side so a previous
        // complete pose can never remain as a detached static hand.
        for (const entry of this.entries.values()) {
            if (currentSides.has(entry.side))
                continue;
            this.withholdMissingHand(entry, nowMs);
        }
    }

    withholdMissingHand(entry, nowMs = performance.now()) {
        if (!entry)
            return;
        entry.root.visible = false;
        entry.lastPoseEpoch = Number(entry.presentationSample?.poseEpoch ?? -1);
        entry.lastPoseSource = "withheld-missing-current-hand";
        entry.visualRigState = XR_HAND_VISUAL_RIG_STATE.LOST;
        entry.visualRigSourceEpoch = 0;
        entry.visualPoseEpoch = 0;
        entry.committedVisualRigSourceEpoch = -1;
        entry.committedVisualPoseEpoch = -1;
        entry.visualAuthorization.state = XR_HAND_VISUAL_RIG_STATE.LOST;
        entry.visualAuthorization.sourceEpoch = 0;
        entry.visualAuthorization.poseEpoch = 0;
        entry.visualAuthorization.disposition = XR_HAND_VISUAL_RIG_DISPOSITION.WITHHOLD;
        entry.voxelPresenter?.update?.(
            entry.presentationSample,
            false,
            entry.visualAuthorization,
        );
        void nowMs;
    }

    updateEntry(entry, state, controller, timeSeconds, nowMs) {
        const sample = this.presentationAuthority?.writeRenderSample?.(
            state?.handedness,
            nowMs,
            entry.presentationSample,
        ) ?? entry.presentationSample;

        const visualRigState = state?.visualRigState ?? XR_HAND_VISUAL_RIG_STATE.UNRESOLVED;
        const visualRigDisposition = XR_HAND_VISUAL_RIG_DISPOSITION_BY_STATE[visualRigState]
            ?? XR_HAND_VISUAL_RIG_DISPOSITION.WITHHOLD;
        entry.visualRigState = visualRigState;
        entry.visualRigSourceEpoch = Number(state?.visualRigSourceEpoch ?? 0);
        entry.visualPoseEpoch = Number(state?.visualPoseEpoch ?? 0);
        entry.visualAuthorization.state = visualRigState;
        entry.visualAuthorization.sourceEpoch = entry.visualRigSourceEpoch;
        entry.visualAuthorization.poseEpoch = entry.visualPoseEpoch;

        const visualPresentationDormant = sample.phase === XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED
            && sample.visibility === "hidden";
        const updateMethod = XR_HAND_VISUAL_RIG_UPDATE_METHOD[visualRigState] ?? "withholdVisualRig";
        const poseSource = visualPresentationDormant
            ? "visual-rig-dormant-dematerialized"
            : this[updateMethod](entry, state, controller, entry.relationshipDt);
        entry.lastPoseEpoch = Number(sample.poseEpoch ?? 0);
        entry.lastPoseSource = poseSource;

        const committedCurrentVisualRig = !visualPresentationDormant
            && visualRigDisposition === XR_HAND_VISUAL_RIG_DISPOSITION.PRESENT
            && entry.committedVisualRigSourceEpoch === entry.visualRigSourceEpoch
            && entry.committedVisualPoseEpoch === entry.visualPoseEpoch
            && entry.visualPoseEpoch > 0;
        entry.visualAuthorization.disposition = committedCurrentVisualRig
            ? XR_HAND_VISUAL_RIG_DISPOSITION.PRESENT
            : XR_HAND_VISUAL_RIG_DISPOSITION.WITHHOLD;

        const sourceSuppressed = this.suppressedHandedness.has(state?.handedness);
        entry.root.visible = !sourceSuppressed
            && sample.visibility === "visible"
            && entry.visualAuthorization.disposition === XR_HAND_VISUAL_RIG_DISPOSITION.PRESENT;

        const uniforms = entry.material.uniforms;
        uniforms.uMaterialization.value = sample.materialization;
        if (entry.root.visible)
            uniforms.uTime.value = timeSeconds;

        const index = state?.joints?.get?.("index-finger-tip");
        const thumb = state?.joints?.get?.("thumb-tip");
        const graspState = this.controllerGrasp.getState?.(entry.side);
        const heldPresentationActive = graspState?.heldPresentation?.active === true;
        const renderedIndexTip = entry.boneByJointName.get("index-finger-tip");
        const renderedThumbTip = entry.boneByJointName.get("thumb-tip");
        if (entry.root.visible && heldPresentationActive && renderedIndexTip?.isBone)
            renderedIndexTip.getWorldPosition(uniforms.uIndexTipWorld.value);
        else
            uniforms.uIndexTipWorld.value.copy(index?.valid ? index.position : FAR_TIP);
        if (entry.root.visible && heldPresentationActive && renderedThumbTip?.isBone)
            renderedThumbTip.getWorldPosition(uniforms.uThumbTipWorld.value);
        else
            uniforms.uThumbTipWorld.value.copy(thumb?.valid ? thumb.position : FAR_TIP);

        // PASS69.513 — base hand and voxel transition consume the exact same
        // visual-rig authorization record. Incomplete/current-joint interaction
        // evidence never grants a whole-hand skeleton or voxel bone-texture sync.
        entry.voxelPresenter?.update?.(sample, entry.root.visible, entry.visualAuthorization);
    }

    commitCompleteVisualRig(entry, state, controller, relationshipDt) {
        const committed = this.controllerGrasp.commitTrackedVisualPose?.(
            entry,
            state,
            controller,
            relationshipDt,
        ) === true;
        if (committed) {
            entry.committedVisualRigSourceEpoch = Number(state?.visualRigSourceEpoch ?? -1);
            entry.committedVisualPoseEpoch = Number(state?.visualPoseEpoch ?? -1);
            const graspPhase = this.controllerGrasp.getState?.(entry.side)?.phase ?? "free";
            return graspPhase === "free"
                ? "tracked-complete-live-free"
                : `tracked-complete-live-${graspPhase}`;
        }
        const rawCommitCount = this.applyCompleteJointPose(entry, state);
        if (rawCommitCount === XR_HAND_JOINTS.length) {
            entry.committedVisualRigSourceEpoch = Number(state?.visualRigSourceEpoch ?? -1);
            entry.committedVisualPoseEpoch = Number(state?.visualPoseEpoch ?? -1);
            return "tracked-complete-raw-fallback";
        }
        return "withheld-complete-commit-rejected";
    }

    withholdVisualRig(entry, state) {
        void entry;
        return XR_HAND_VISUAL_RIG_POSE_SOURCE[state?.visualRigState]
            ?? "withheld-visual-rig-unresolved";
    }

    applyCompleteJointPose(entry, state) {
        const parent = entry.jointParent;
        if (!parent?.isObject3D
            || state?.visualRigState !== XR_HAND_VISUAL_RIG_STATE.COMPLETE_CURRENT
            || Number(state?.validJoints ?? 0) !== XR_HAND_JOINTS.length)
            return 0;

        // Validate the entire visual cohort before the first bone write. This is
        // the atomicity boundary that prevents current XR transforms from being
        // mixed with bind/stale transforms in one rendered SkinnedMesh.
        for (const name of XR_HAND_JOINTS) {
            if (!state.joints.get(name)?.valid || !entry.boneByJointName.get(name))
                return 0;
        }

        parent.updateWorldMatrix(true, false);
        this.parentInverse.copy(parent.matrixWorld).invert();
        for (let i = 0; i < XR_HAND_JOINTS.length; i++) {
            const name = XR_HAND_JOINTS[i];
            const joint = state.joints.get(name);
            const bone = entry.boneByJointName.get(name);
            this.poseMatrix.compose(joint.position, joint.quaternion, ONE);
            this.poseMatrix.premultiply(this.parentInverse);
            this.poseMatrix.decompose(bone.position, bone.quaternion, this.poseScale);
            bone.scale.set(1, 1, 1);
            bone.updateMatrix();
        }
        entry.root.updateMatrixWorld(true);
        return XR_HAND_JOINTS.length;
    }

    getDiagnostics(nowMs = performance.now()) {
        const presentation = new Map(
            (this.presentationAuthority?.getDiagnostics?.(nowMs) ?? []).map((record) => [record.handedness, record]),
        );
        const graspDiagnostics = new Map(
            (this.controllerGrasp.getDiagnostics?.() ?? []).map((record) => [record.side, record]),
        );
        const out = [];
        for (const side of ["left", "right"]) {
            const entry = this.entries.get(side);
            const state = presentation.get(side);
            out.push({
                side,
                loaded: !!entry,
                visible: entry?.root?.visible === true,
                materialization: Number(state?.materialization ?? 0),
                presentationPhase: state?.phase ?? "dematerialized",
                presentationOwner: state?.owner ?? "automatic",
                poseMode: state?.poseMode ?? XR_HAND_PRESENTATION_POSE.TRACKED_FREE,
                poseEpoch: Number(state?.poseEpoch ?? 0),
                poseSource: entry?.lastPoseSource ?? "unavailable",
                visualRigState: entry?.visualRigState ?? XR_HAND_VISUAL_RIG_STATE.UNRESOLVED,
                visualRigSourceEpoch: Number(entry?.visualRigSourceEpoch ?? 0),
                visualPoseEpoch: Number(entry?.visualPoseEpoch ?? 0),
                committedVisualRigSourceEpoch: Number(entry?.committedVisualRigSourceEpoch ?? -1),
                committedVisualPoseEpoch: Number(entry?.committedVisualPoseEpoch ?? -1),
                spatialPhase: XR_HAND_LEGACY_SPATIAL_PHASE_BY_VISUAL_RIG_STATE[entry?.visualRigState]
                    ?? "awaiting-current-pose",
                dynamicGrasp: graspDiagnostics.get(side) ?? null,
                voxelMaterializationEnabled: this.voxelMaterializationEnabled,
                voxelMaterialization: entry?.voxelPresenter?.getDiagnostics?.() ?? null,
                // Compatibility diagnostic alias retained for PASS69.500 tools.
                voxelCertification: entry?.voxelPresenter?.getDiagnostics?.() ?? null,
                mappedJoints: Number(entry?.boneByJointName?.size ?? 0),
                sourceSuppressed: this.suppressedHandedness.has(side),
            });
        }
        return out;
    }

    disposeLoadedScene(root) {
        if (!root?.isObject3D)
            return;
        root.traverse((object) => {
            object.geometry?.dispose?.();
            disposeMaterial(object.material);
        });
    }

    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        ++this.loadRevision;
        for (const entry of this.entries.values()) {
            entry.voxelPresenter?.dispose?.();
            entry.root.removeFromParent?.();
            entry.skinnedMesh?.geometry?.dispose?.();
            entry.material?.dispose?.();
        }
        this.controllerGrasp.reset?.();
        this.entries.clear();
    }
}
