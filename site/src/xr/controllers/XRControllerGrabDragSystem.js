// @ts-nocheck
import * as THREE from "three";
import { readFrameStampedControllerGripPose } from "../input/XRInputPoseFrame.js";

function isDeveloperPanelTarget(target) {
    const id = String(target?.id ?? target?.object?.name ?? "").toLowerCase();
    const kind = String(target?.kind ?? target?.targetKind ?? target?.interactionType ?? "").toLowerCase();
    return id.includes("developer-panel") || id.includes("error-console") || kind.includes("developer-panel");
}

export class XRControllerGrabDragSystem {
    active = new Map();
    gripPosition = new THREE.Vector3();
    gripQuaternion = new THREE.Quaternion();
    poseFrameHits = 0;
    matrixFallbacks = 0;

    readGripPose(sample) {
        if (sample?.poseFrameReuseCertified === true
            && readFrameStampedControllerGripPose(
                sample,
                sample?.poseFrameId,
                this.gripPosition,
                this.gripQuaternion,
            )) {
            this.poseFrameHits += 1;
            return {
                gripWorldX: this.gripPosition.x,
                gripWorldY: this.gripPosition.y,
                gripWorldZ: this.gripPosition.z,
                gripQuaternionX: this.gripQuaternion.x,
                gripQuaternionY: this.gripQuaternion.y,
                gripQuaternionZ: this.gripQuaternion.z,
                gripQuaternionW: this.gripQuaternion.w,
            };
        }
        const grip = sample?.gripObject ?? null;
        if (!grip)
            return null;
        try {
            this.matrixFallbacks += 1;
            grip.updateWorldMatrix?.(true, false);
            grip.getWorldPosition(this.gripPosition);
            grip.getWorldQuaternion(this.gripQuaternion);
            return {
                gripWorldX: this.gripPosition.x,
                gripWorldY: this.gripPosition.y,
                gripWorldZ: this.gripPosition.z,
                gripQuaternionX: this.gripQuaternion.x,
                gripQuaternionY: this.gripQuaternion.y,
                gripQuaternionZ: this.gripQuaternion.z,
                gripQuaternionW: this.gripQuaternion.w,
            };
        }
        catch {
            return null;
        }
    }

    makeEvent(action, sample, record, pose, timestamp) {
        return {
            action,
            sourceKind: "controller",
            handedness: sample?.handedness ?? "none",
            interactionType: "grab",
            targetId: record?.id ?? null,
            target: record?.target ?? null,
            targetObject: record?.target?.object ?? null,
            controllerIndex: sample?.controllerIndex ?? null,
            sourceId: sample?.sourceId,
            timestamp,
            ...(pose ?? {}),
        };
    }

    update(sample, _arbiter, queue) {
        const target = sample?.target ?? null;
        if (isDeveloperPanelTarget(target))
            return;
        const id = target?.id ?? null;
        const sourceId = sample?.sourceId ?? `${sample?.handedness ?? "none"}:${sample?.controllerIndex ?? "unknown"}`;
        const timestamp = sample?.timestamp ?? performance.now();
        let record = this.active.get(sourceId) ?? null;
        const willStart = sample?.squeezeJustPressed && target && id && !record;
        const willMove = sample?.squeezePressed && record
            && typeof record?.target?.onGrabMove === "function";
        const willEnd = !sample?.squeezePressed && record;
        if (!willStart && !willMove && !willEnd)
            return;

        const pose = this.readGripPose(sample);
        let startedThisSample = false;

        if (willStart) {
            record = { id, target };
            this.active.set(sourceId, record);
            startedThisSample = true;
            queue?.push?.(this.makeEvent("grab-start", sample, record, pose, timestamp));
        }

        // PASS69.460: active controller grabs now publish semantic grab-move with
        // the owning grip pose. The active record, not the current ray hover,
        // remains authoritative after capture so the user may move away from the
        // handle while adjusting. No move event exists while no grab is active.
        if (willMove && !startedThisSample) {
            queue?.push?.(this.makeEvent("grab-move", sample, record, pose, timestamp));
        }

        if (willEnd) {
            this.active.delete(sourceId);
            queue?.push?.(this.makeEvent("grab-end", sample, record, pose, timestamp));
        }
    }

    cancelSource(sourceId, queue, handedness = "none", reason = "source-lost") {
        const record = this.active.get(sourceId);
        if (!record)
            return false;
        this.active.delete(sourceId);
        queue?.push?.({
            action: "cancel",
            sourceKind: "controller",
            handedness,
            interactionType: "grab",
            targetId: record.id,
            target: record.target,
            targetObject: record.target?.object ?? null,
            sourceId,
            timestamp: performance.now(),
            reason,
        });
        return true;
    }

    getDiagnostics() {
        return {
            poseFrameHits: this.poseFrameHits,
            matrixFallbacks: this.matrixFallbacks,
        };
    }

    getActiveTargetIds() {
        return Array.from(this.active.values()).map((entry) => entry.id);
    }

    cancelAll(queue) {
        for (const [sourceId, entry] of this.active) {
            queue?.push?.({
                action: "cancel",
                sourceKind: "controller",
                handedness: "none",
                interactionType: "grab",
                targetId: entry.id,
                target: entry.target,
                targetObject: entry.target?.object ?? null,
                sourceId,
                timestamp: performance.now(),
            });
        }
        this.active.clear();
        this.poseFrameHits = 0;
        this.matrixFallbacks = 0;
    }
}
