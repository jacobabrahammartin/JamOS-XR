import * as THREE from "three";
export const XR_PROJECTS_FOLDER_ASSET_ROOT_NAME = "XR_PROJECTS_FOLDER_ASSET_ROOT";
export const XR_PROJECTS_FOLDER_RIG_ROOT_NAME = "XR_FOLDER_ROOT_X_AXIS_CONSTRAINT";
export const XR_PROJECTS_FOLDER_MASTER_HINGE_NAME = "MASTER_HINGE_X_FOLD_DIRECTION";
export const XR_PROJECTS_FOLDER_MOVING_ASSEMBLY_NAME = "XR_FOLDER_MOVING_ASSEMBLY";
export const XR_PROJECTS_FOLDER_MOVING_FRONT_BODY_NAME = "MOVING_FRONT_COVER_PLUS_HINGE_GAP__AGGRESSIVE_OPTIMIZED 1";
export const XR_PROJECTS_FOLDER_STATIC_BACK_NAME = "XR_FOLDER_STATIC_BACK";
const XR_PROJECTS_FOLDER_COLLAPSED_SCALE_FACTOR = 0.0001;
const XR_PROJECTS_FOLDER_COLLAPSED_DEPTH_OFFSET = -0.018;
/** PASS69.190 — a slightly deeper card-local open endpoint clears the elevated dock glass edge. */
export const XR_PROJECTS_FOLDER_OPEN_CLEARANCE_Y_OFFSET = -0.030;
/** PASS69.189 — minimally reduce only the fully open folder size. */
export const XR_PROJECTS_FOLDER_OPEN_SCALE_FACTOR = 0.98;
const XR_PROJECTS_FOLDER_OPEN_SECONDS = 1.05;
const XR_PROJECTS_FOLDER_CLOSE_SECONDS = 0.72;
const XR_PROJECTS_FOLDER_OPEN_EULER = new THREE.Euler(Math.PI, 0, Math.PI, "XYZ");
function clamp01(value) {
    return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}
function easeInOutCubic(t) {
    const v = clamp01(t);
    return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
}
function captureLocalPose(object) {
    return {
        position: object.position.clone(),
        quaternion: object.quaternion.clone(),
        scale: object.scale.clone(),
    };
}
function isDescendantOf(object, ancestor) {
    if (!object || !ancestor)
        return false;
    let cursor = object;
    while (cursor) {
        if (cursor === ancestor)
            return true;
        cursor = cursor.parent;
    }
    return false;
}
function convertReferenceLocalDeltaToParentLocal(referenceRoot, targetParent, delta) {
    referenceRoot.updateWorldMatrix(true, false);
    targetParent.updateWorldMatrix(true, false);
    const originWorld = referenceRoot.localToWorld(new THREE.Vector3());
    const deltaWorld = referenceRoot.localToWorld(delta.clone());
    return targetParent.worldToLocal(deltaWorld).sub(targetParent.worldToLocal(originWorld));
}
function moveProgress(current, target, durationSeconds, deltaSeconds) {
    const duration = Math.max(0.001, durationSeconds);
    const step = Math.max(0, Number(deltaSeconds) || 0) / duration;
    if (current < target)
        return Math.min(target, current + step);
    if (current > target)
        return Math.max(target, current - step);
    return target;
}
/**
 * PASS69.143 — sole owner of the authored XR Projects folder.
 *
 * The imported GLB is already closed. The presenter captures its full root pose
 * and closed master-hinge quaternion once, places the closed folder at tiny scale
 * behind the exact dock icon, and interpolates directly to the authored full pose
 * plus the explicit X=180°, Y=0°, Z=180° hinge endpoint.
 */
export class XRProjectFolderPresenter {
    elevatorAuthority;
    folderRoot = null;
    masterHinge = null;
    boundKey = "";
    authoredFolderRoot = null;
    fullRootPose = {
        position: new THREE.Vector3(),
        quaternion: new THREE.Quaternion(),
        scale: new THREE.Vector3(1, 1, 1),
    };
    openRootPose = {
        position: new THREE.Vector3(),
        quaternion: new THREE.Quaternion(),
        scale: new THREE.Vector3(1, 1, 1),
    };
    collapsedRootPose = {
        position: new THREE.Vector3(),
        quaternion: new THREE.Quaternion(),
        scale: new THREE.Vector3(1, 1, 1),
    };
    closedHingeQuaternion = new THREE.Quaternion();
    openHingeQuaternion = new THREE.Quaternion().setFromEuler(XR_PROJECTS_FOLDER_OPEN_EULER);
    endpoint = "closed";
    progress = 0;
    lifecycleRevision = 0;
    lastReportedRest = "closed";
    lifecycleListeners = new Set();
    constructor(elevatorAuthority) {
        this.elevatorAuthority = elevatorAuthority;
    }
    get requestedEndpoint() {
        return this.endpoint;
    }
    subscribeLifecycle(listener) {
        this.lifecycleListeners.add(listener);
        return () => this.lifecycleListeners.delete(listener);
    }
    bindToSpotlitCard(binding) {
        const folderParent = binding.folderRoot.parent;
        if (!folderParent || !isDescendantOf(binding.masterHinge, binding.folderRoot))
            return false;
        const key = [
            binding.folderRoot.uuid,
            binding.masterHinge.uuid,
            binding.folderIconTrigger.uuid,
            binding.cardLocalRoot.uuid,
        ].join(":");
        if (this.boundKey === key && this.folderRoot === binding.folderRoot)
            return true;
        this.folderRoot = binding.folderRoot;
        this.masterHinge = binding.masterHinge;
        this.boundKey = key;
        // Capture the imported authored endpoints exactly once per pooled GLB root,
        // before this presenter ever compresses or animates that root.
        if (this.authoredFolderRoot !== binding.folderRoot) {
            const importedRootPose = captureLocalPose(binding.folderRoot);
            this.fullRootPose.position.copy(importedRootPose.position);
            this.fullRootPose.quaternion.copy(importedRootPose.quaternion);
            this.fullRootPose.scale.copy(importedRootPose.scale);
            this.closedHingeQuaternion.copy(binding.masterHinge.quaternion);
            this.authoredFolderRoot = binding.folderRoot;
            binding.folderRoot.traverse((object) => {
                object.userData.jamosXRInputActive = false;
                object.userData.ignoreXRRaycast = true;
                object.userData.jamosXRProjectsFolderPresentationOnly = true;
            });
        }
        binding.folderIconTrigger.updateWorldMatrix(true, false);
        folderParent.updateWorldMatrix(true, false);
        this.collapsedRootPose.position.copy(folderParent.worldToLocal(binding.folderIconTrigger.getWorldPosition(new THREE.Vector3())));
        this.collapsedRootPose.position.add(convertReferenceLocalDeltaToParentLocal(binding.cardLocalRoot, folderParent, new THREE.Vector3(0, 0, XR_PROJECTS_FOLDER_COLLAPSED_DEPTH_OFFSET)));
        this.collapsedRootPose.quaternion.copy(this.fullRootPose.quaternion);
        this.collapsedRootPose.scale.copy(this.fullRootPose.scale).multiplyScalar(XR_PROJECTS_FOLDER_COLLAPSED_SCALE_FACTOR);
        // Preserve the authored position/orientation and the existing clearance, while
        // applying only a minimal final-size reduction at the fully open endpoint.
        this.openRootPose.position.copy(this.fullRootPose.position).add(convertReferenceLocalDeltaToParentLocal(binding.cardLocalRoot, folderParent, new THREE.Vector3(0, XR_PROJECTS_FOLDER_OPEN_CLEARANCE_Y_OFFSET, 0)));
        this.openRootPose.quaternion.copy(this.fullRootPose.quaternion);
        this.openRootPose.scale.copy(this.fullRootPose.scale).multiplyScalar(XR_PROJECTS_FOLDER_OPEN_SCALE_FACTOR);
        binding.folderRoot.userData.jamosXRProjectsFolderOpenClearance = {
            authority: "PASS69.327-hidden-collapsed-folder-unchanged-open-endpoint",
            offsetY: XR_PROJECTS_FOLDER_OPEN_CLEARANCE_Y_OFFSET,
            scaleFactor: XR_PROJECTS_FOLDER_OPEN_SCALE_FACTOR,
            authoredPositionAndOrientationPreserved: true,
            dockMotionChanged: false,
            folderTimingChanged: false,
        };
        this.endpoint = "closed";
        this.progress = 0;
        this.lastReportedRest = "closed";
        this.applyProgress(0);
        this.elevatorAuthority.resetToRestImmediately();
        return true;
    }
    getTextPreparationPose() {
        if (!this.folderRoot || !this.masterHinge || this.authoredFolderRoot !== this.folderRoot)
            return null;
        return {
            folderRootPosition: this.openRootPose.position.clone(),
            folderRootQuaternion: this.openRootPose.quaternion.clone(),
            folderRootScale: this.openRootPose.scale.clone(),
            openHingeQuaternion: this.openHingeQuaternion.clone(),
        };
    }
    open() {
        if (!this.folderRoot || !this.masterHinge || this.endpoint === "open")
            return false;
        this.endpoint = "open";
        this.lastReportedRest = null;
        const revision = ++this.lifecycleRevision;
        this.emitLifecycle({ type: "open-requested", revision });
        this.elevatorAuthority.raiseDockAndMedia();
        return true;
    }
    close() {
        if (!this.folderRoot || !this.masterHinge || this.endpoint === "closed")
            return false;
        this.endpoint = "closed";
        this.lastReportedRest = null;
        const revision = ++this.lifecycleRevision;
        this.emitLifecycle({ type: "close-requested", revision });
        this.elevatorAuthority.restoreDockAndMedia();
        return true;
    }
    update(deltaSeconds) {
        if (!this.folderRoot || !this.masterHinge || !this.hasActiveAnimation())
            return false;
        const target = this.endpoint === "open" ? 1 : 0;
        const duration = target > this.progress ? XR_PROJECTS_FOLDER_OPEN_SECONDS : XR_PROJECTS_FOLDER_CLOSE_SECONDS;
        const next = clamp01(moveProgress(this.progress, target, duration, deltaSeconds));
        if (Math.abs(next - this.progress) <= 0.000001)
            return false;
        this.progress = Math.abs(next - target) <= 0.000001 ? target : next;
        this.applyProgress(this.progress);
        if (this.progress >= 1 && this.endpoint === "open" && this.lastReportedRest !== "open") {
            this.lastReportedRest = "open";
            this.emitLifecycle({ type: "opened-at-rest", revision: this.lifecycleRevision });
        }
        else if (this.progress <= 0 && this.endpoint === "closed" && this.lastReportedRest !== "closed") {
            this.lastReportedRest = "closed";
            this.emitLifecycle({ type: "closed-at-rest", revision: this.lifecycleRevision });
        }
        return true;
    }
    hasActiveAnimation() {
        const target = this.endpoint === "open" ? 1 : 0;
        return Math.abs(this.progress - target) > 0.000001;
    }
    isClosedAtRest() {
        return this.endpoint === "closed" && this.progress <= 0.000001;
    }
    unbind() {
        if (this.folderRoot && this.masterHinge) {
            this.endpoint = "closed";
            this.progress = 0;
            this.applyProgress(0);
        }
        this.elevatorAuthority.resetToRestImmediately();
        this.folderRoot = null;
        this.masterHinge = null;
        this.boundKey = "";
    }
    dispose() {
        this.unbind();
        this.lifecycleListeners.clear();
    }
    emitLifecycle(event) {
        for (const listener of [...this.lifecycleListeners]) {
            try {
                listener(event);
            }
            catch { }
        }
    }
    applyProgress(rawProgress) {
        if (!this.folderRoot || !this.masterHinge)
            return;
        const eased = easeInOutCubic(rawProgress);
        this.folderRoot.position.lerpVectors(this.collapsedRootPose.position, this.openRootPose.position, eased);
        this.folderRoot.quaternion.copy(this.openRootPose.quaternion);
        this.folderRoot.scale.lerpVectors(this.collapsedRootPose.scale, this.openRootPose.scale, eased);
        this.masterHinge.quaternion.slerpQuaternions(this.closedHingeQuaternion, this.openHingeQuaternion, eased).normalize();
    }
}
export default XRProjectFolderPresenter;
