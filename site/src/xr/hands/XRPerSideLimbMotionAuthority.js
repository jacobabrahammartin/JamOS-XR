import * as THREE from "three";
import { readFrameStampedControllerGripPose } from "../input/XRInputPoseFrame.js";

function createRecord(handedness) {
    return {
        handedness,
        modality: "none",
        ownerEpoch: -1,
        valid: false,
        position: new THREE.Vector3(),
        quaternion: new THREE.Quaternion(),
        velocity: new THREE.Vector3(),
        previousPosition: new THREE.Vector3(),
        previousValid: false,
        speedMetersPerSecond: 0,
        lastSampleAtMs: 0,
        lastResetReason: "init",
    };
}

/**
 * PASS69.498 dormant semantic limb-motion foundation.
 *
 * This class deliberately recognizes no gestures. It normalizes the currently
 * authoritative left/right limb pose so later gesture code can consume the same
 * motion vocabulary whether a side is a tracked hand or a controller-held hand.
 * Owner-epoch changes reset velocity so a modality handoff cannot manufacture a
 * synthetic swipe impulse.
 */
export class XRPerSideLimbMotionAuthority {
    constructor() {
        this.left = createRecord("left");
        this.right = createRecord("right");
        this.records = [this.left, this.right];
        this.matrix = new THREE.Matrix4();
        this.scale = new THREE.Vector3();
        this.samplePosition = new THREE.Vector3();
        this.sampleQuaternion = new THREE.Quaternion();
        this.controllerPoseFrameHits = 0;
        this.controllerMatrixFallbacks = 0;
    }

    getRecord(handedness) {
        return handedness === "left" ? this.left : handedness === "right" ? this.right : null;
    }

    findHand(handStates, handedness) {
        for (let i = 0; i < (handStates?.length ?? 0); i++) {
            if (handStates[i]?.handedness === handedness)
                return handStates[i];
        }
        return null;
    }

    findController(controllerStates, handedness) {
        for (let i = 0; i < (controllerStates?.length ?? 0); i++) {
            const controller = controllerStates[i];
            if (controller?.handedness === handedness && controller?.sourcePresent === true)
                return controller;
        }
        return null;
    }

    update(handStates, controllerStates, sourceRegistry, dt = 1 / 72, nowMs = performance.now(), poseFrameId = -1) {
        const safeDt = Math.max(1 / 240, Math.min(0.1, Number(dt) || 1 / 72));
        for (const record of this.records) {
            const lane = sourceRegistry?.getLane?.(record.handedness) ?? null;
            const ownerEpoch = Number(lane?.ownerEpoch ?? 0);
            const ownerChanged = ownerEpoch !== record.ownerEpoch;
            record.ownerEpoch = ownerEpoch;

            let valid = false;
            let modality = "none";
            if (lane?.ownerKind === "hand") {
                const hand = this.findHand(handStates, record.handedness);
                const wrist = hand?.joints?.get?.("wrist");
                if (wrist?.valid) {
                    this.samplePosition.copy(wrist.position);
                    this.sampleQuaternion.copy(wrist.quaternion);
                    valid = true;
                    modality = "hand";
                }
            }
            else if (lane?.ownerKind === "controller") {
                const controller = this.findController(controllerStates, record.handedness);
                if (controller?.__jamosPoseFrameReuseCertified === true
                    && readFrameStampedControllerGripPose(
                        controller,
                        poseFrameId,
                        this.samplePosition,
                        this.sampleQuaternion,
                    )) {
                    this.controllerPoseFrameHits += 1;
                    valid = true;
                    modality = "controller";
                }
                else {
                    const grip = controller?.gripGroup;
                    if (grip?.isObject3D) {
                        this.controllerMatrixFallbacks += 1;
                        grip.updateWorldMatrix(true, false);
                        grip.matrixWorld.decompose(this.samplePosition, this.sampleQuaternion, this.scale);
                        valid = true;
                        modality = "controller";
                    }
                }
            }

            if (!valid) {
                record.valid = false;
                record.modality = modality;
                record.velocity.set(0, 0, 0);
                record.speedMetersPerSecond = 0;
                record.previousValid = false;
                record.lastResetReason = "authoritative-pose-unavailable";
                continue;
            }

            if (ownerChanged || !record.previousValid || record.modality !== modality) {
                record.position.copy(this.samplePosition);
                record.quaternion.copy(this.sampleQuaternion);
                record.previousPosition.copy(this.samplePosition);
                record.velocity.set(0, 0, 0);
                record.speedMetersPerSecond = 0;
                record.previousValid = true;
                record.valid = true;
                record.modality = modality;
                record.lastSampleAtMs = nowMs;
                record.lastResetReason = ownerChanged ? "owner-epoch-change" : "pose-source-acquired";
                continue;
            }

            record.position.copy(this.samplePosition);
            record.quaternion.copy(this.sampleQuaternion);
            record.velocity.copy(this.samplePosition).sub(record.previousPosition).multiplyScalar(1 / safeDt);
            record.speedMetersPerSecond = record.velocity.length();
            record.previousPosition.copy(this.samplePosition);
            record.valid = true;
            record.modality = modality;
            record.lastSampleAtMs = nowMs;
        }
    }

    getSample(handedness) {
        return this.getRecord(handedness);
    }

    getDiagnostics() {
        return this.records.map((record) => ({
            handedness: record.handedness,
            modality: record.modality,
            ownerEpoch: record.ownerEpoch,
            valid: record.valid,
            speedMetersPerSecond: record.speedMetersPerSecond,
            velocity: [record.velocity.x, record.velocity.y, record.velocity.z],
            lastSampleAtMs: record.lastSampleAtMs,
            lastResetReason: record.lastResetReason,
        }));
    }

    getOptimizationDiagnostics() {
        return {
            controllerPoseFrameHits: this.controllerPoseFrameHits,
            controllerMatrixFallbacks: this.controllerMatrixFallbacks,
        };
    }

    reset() {
        this.controllerPoseFrameHits = 0;
        this.controllerMatrixFallbacks = 0;
        for (const record of this.records) {
            record.modality = "none";
            record.ownerEpoch = -1;
            record.valid = false;
            record.position.set(0, 0, 0);
            record.quaternion.identity();
            record.velocity.set(0, 0, 0);
            record.previousPosition.set(0, 0, 0);
            record.previousValid = false;
            record.speedMetersPerSecond = 0;
            record.lastSampleAtMs = 0;
            record.lastResetReason = "reset";
        }
    }
}
