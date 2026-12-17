import * as THREE from "three";

const POSITION_EPSILON_SQ = 1e-10;
const QUATERNION_DOT_MIN = 0.999999;

function copyControllerGripPose(controller, outPosition, outQuaternion) {
    if (controller?.sourcePresent !== true
        || controller?.gripPosePhase !== "tracked"
        || controller?.gripPosePosition?.isVector3 !== true
        || controller?.gripPoseQuaternion?.isQuaternion !== true)
        return false;
    outPosition.copy(controller.gripPosePosition);
    outQuaternion.copy(controller.gripPoseQuaternion).normalize();
    return true;
}

/**
 * PASS69.509 — read-only frame-stamped pose reuse helper.
 *
 * This module never determines source ownership or pose validity. The caller
 * must supply a controller record whose authoritative XRInputRaycaster sample
 * is already marked TRACKED for the current pose frame. The helper only avoids
 * recomputing the same grip world transform through Object3D traversal.
 */
export function readFrameStampedControllerGripPose(
    controller,
    poseFrameId,
    outPosition,
    outQuaternion,
) {
    const expectedFrameId = Number(poseFrameId);
    if (!Number.isFinite(expectedFrameId)
        || expectedFrameId < 0
        || Number(controller?.gripPoseFrameId) !== expectedFrameId)
        return false;
    return copyControllerGripPose(controller, outPosition, outQuaternion);
}

/**
 * One-shot/fail-closed equivalence certification. This is intentionally not a
 * recurring shadow path. A controller record is certified once for each
 * tracked pose epoch; disagreement disables frame-pose reuse on that record
 * until the next pose epoch establishes fresh truth.
 */
export function certifyControllerGripPoseFrame(controller, poseFrameId, scratch = {}) {
    const expectedFrameId = Number(poseFrameId);
    if (!Number.isFinite(expectedFrameId)
        || expectedFrameId < 0
        || Number(controller?.gripPoseFrameId) !== expectedFrameId
        || controller?.gripPosePhase !== "tracked")
        return false;

    const epoch = Number(controller?.spatialPoseEpoch ?? 0);
    if (controller.__jamosPoseFrameCertificationEpoch === epoch)
        return controller.__jamosPoseFrameReuseCertified === true;

    const grip = controller?.gripGroup;
    if (!grip?.isObject3D) {
        controller.__jamosPoseFrameCertificationEpoch = epoch;
        controller.__jamosPoseFrameReuseCertified = false;
        controller.__jamosPoseFrameReuseReason = "grip-object-unavailable";
        return false;
    }

    const position = scratch.position?.isVector3 ? scratch.position : new THREE.Vector3();
    const quaternion = scratch.quaternion?.isQuaternion ? scratch.quaternion : new THREE.Quaternion();
    const scale = scratch.scale?.isVector3 ? scratch.scale : new THREE.Vector3();

    try {
        grip.updateWorldMatrix(true, false);
        grip.matrixWorld.decompose(position, quaternion, scale);
        quaternion.normalize();
        const positionMatches = position.distanceToSquared(controller.gripPosePosition) <= POSITION_EPSILON_SQ;
        const quaternionMatches = Math.abs(quaternion.dot(controller.gripPoseQuaternion)) >= QUATERNION_DOT_MIN;
        const certified = positionMatches && quaternionMatches;
        controller.__jamosPoseFrameCertificationEpoch = epoch;
        controller.__jamosPoseFrameReuseCertified = certified;
        controller.__jamosPoseFrameReuseReason = certified
            ? "frame-pose-equivalent-to-grip-world"
            : "frame-pose-shadow-mismatch";
        return certified;
    }
    catch {
        controller.__jamosPoseFrameCertificationEpoch = epoch;
        controller.__jamosPoseFrameReuseCertified = false;
        controller.__jamosPoseFrameReuseReason = "frame-pose-shadow-error";
        return false;
    }
}

export function getControllerPoseFrameDiagnostics(controller) {
    return {
        id: controller?.id ?? null,
        handedness: controller?.handedness ?? "none",
        gripPoseFrameId: Number(controller?.gripPoseFrameId ?? -1),
        targetRayPoseFrameId: Number(controller?.targetRayPoseFrameId ?? -1),
        spatialPoseEpoch: Number(controller?.spatialPoseEpoch ?? 0),
        certified: controller?.__jamosPoseFrameReuseCertified === true,
        certificationEpoch: Number(controller?.__jamosPoseFrameCertificationEpoch ?? -1),
        reason: controller?.__jamosPoseFrameReuseReason ?? "uncertified",
    };
}
