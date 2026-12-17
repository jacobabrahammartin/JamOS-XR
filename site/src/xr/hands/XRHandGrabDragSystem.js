import * as THREE from "three";

const HAND_GRAB_INTERACTION_TYPE = "grab";
const EMPTY_ROOTS = Object.freeze([]);

function isWithinRoots(object, roots = EMPTY_ROOTS) {
    if (!object)
        return false;
    if (!roots.length)
        return true;
    for (const root of roots) {
        if (object === root)
            return true;
        let cursor = object.parent;
        while (cursor) {
            if (cursor === root)
                return true;
            cursor = cursor.parent;
        }
    }
    return false;
}

function createRecord(handedness) {
    return {
        handedness,
        sourceId: `hand:${handedness}`,
        phase: "idle",
        targetId: null,
        target: null,
        object: null,
        lastPoseValid: false,
        lastPosition: new THREE.Vector3(),
        lastQuaternion: new THREE.Quaternion(),
    };
}

export class XRHandGrabDragSystem {
    left = createRecord("left");
    right = createRecord("right");
    records = [this.left, this.right];
    candidateRevision = -1;
    candidates = [];
    box = new THREE.Box3();
    expandedBox = new THREE.Box3();
    point = new THREE.Vector3();
    wristQuaternion = new THREE.Quaternion();

    getRecord(handedness) {
        return handedness === "left" ? this.left : handedness === "right" ? this.right : null;
    }

    getActiveTargetIds() {
        return this.records.filter((record) => record.phase === "grabbed" && record.targetId).map((record) => record.targetId);
    }

    refreshCandidates(registry) {
        const revision = Number(registry?.getRevision?.() ?? -1);
        if (revision === this.candidateRevision)
            return;
        this.candidateRevision = revision;
        this.candidates.length = 0;
        const targets = registry?.targetsById?.values?.();
        if (!targets)
            return;
        for (const target of targets) {
            if (!target?.handGrab || !target.object)
                continue;
            const modalities = Array.isArray(target.acceptedModalities) ? target.acceptedModalities : [];
            const types = Array.isArray(target.acceptedInteractionTypes) ? target.acceptedInteractionTypes : [];
            if (!modalities.includes("hand") || !types.includes(HAND_GRAB_INTERACTION_TYPE))
                continue;
            this.candidates.push(target);
        }
    }

    readPose(handState) {
        const position = handState?.filteredPinchPoint?.isVector3
            ? handState.filteredPinchPoint
            : handState?.pinchPoint?.isVector3
                ? handState.pinchPoint
                : handState?.wristPosition?.isVector3
                    ? handState.wristPosition
                    : null;
        const quaternion = handState?.wristQuaternion?.isQuaternion
            ? handState.wristQuaternion
            : handState?.palmQuaternion?.isQuaternion
                ? handState.palmQuaternion
                : null;
        if (!position || !quaternion)
            return null;
        this.point.copy(position);
        this.wristQuaternion.copy(quaternion).normalize();
        return {
            gripWorldX: this.point.x,
            gripWorldY: this.point.y,
            gripWorldZ: this.point.z,
            gripQuaternionX: this.wristQuaternion.x,
            gripQuaternionY: this.wristQuaternion.y,
            gripQuaternionZ: this.wristQuaternion.z,
            gripQuaternionW: this.wristQuaternion.w,
            worldPosition: this.point.clone(),
        };
    }

    targetEnabled(target, handState) {
        try {
            if (typeof target?.isEnabled === "function" && target.isEnabled({
                modality: "hand",
                interactionType: HAND_GRAB_INTERACTION_TYPE,
                handedness: handState?.handedness ?? "none",
                sourceKind: "hand",
                sourceId: `hand:${handState?.handedness ?? "none"}`,
            }) === false)
                return false;
        }
        catch {
            return false;
        }
        return true;
    }

    findCandidate(handState, roots, registry) {
        this.refreshCandidates(registry);
        const pose = this.readPose(handState);
        if (!pose)
            return null;
        let best = null;
        let bestScore = Number.NEGATIVE_INFINITY;
        for (const target of this.candidates) {
            const object = target.object;
            if (!object || !isWithinRoots(object, roots) || object.userData?.jamosXRInputActive === false || object.userData?.ignoreXRRaycast === true)
                continue;
            if (!this.targetEnabled(target, handState))
                continue;
            try {
                object.updateWorldMatrix?.(true, true);
                this.box.setFromObject(object);
            }
            catch {
                continue;
            }
            if (this.box.isEmpty())
                continue;
            const proximity = Math.max(0.02, Number(target.handGrab?.proximityMeters) || 0.05);
            this.expandedBox.copy(this.box).expandByScalar(proximity);
            if (!this.expandedBox.containsPoint(this.point))
                continue;
            const distanceSq = this.box.distanceToPoint(this.point) ** 2;
            const priority = Number(target.handGrab?.priority) || Number(target.priority) || 0;
            const score = priority * 1000 - distanceSq;
            if (score > bestScore) {
                bestScore = score;
                best = target;
            }
        }
        return best ? { target: best, pose } : null;
    }

    makeEvent(action, record, pose, now, reason = "") {
        return {
            action,
            sourceKind: "hand",
            handedness: record.handedness,
            interactionType: HAND_GRAB_INTERACTION_TYPE,
            targetId: record.targetId,
            target: record.target,
            targetObject: record.object,
            sourceId: record.sourceId,
            timestamp: now,
            ...(pose ?? {}),
            ...(reason ? { raw: { reason } } : {}),
        };
    }

    update(handState, roots, registry, _arbiter, queue, now = performance.now()) {
        const record = this.getRecord(handState?.handedness);
        if (!record)
            return null;

        if (record.phase === "grabbed") {
            if (!handState?.hasPriority || handState?.pinch !== true) {
                const pose = this.readPose(handState);
                queue?.push?.(this.makeEvent("grab-end", record, pose, now, "hand-pinch-release"));
                this.clearRecord(record);
                return null;
            }
            if (!this.targetEnabled(record.target, handState)) {
                queue?.push?.(this.makeEvent("cancel", record, this.readPose(handState), now, "hand-grab-target-disabled"));
                this.clearRecord(record);
                return null;
            }
            const pose = this.readPose(handState);
            if (!pose)
                return record.target;
            const moved = !record.lastPoseValid
                || record.lastPosition.distanceToSquared(this.point) > 0.00000025
                || 1 - Math.abs(record.lastQuaternion.dot(this.wristQuaternion)) > 0.000001;
            if (moved && typeof record.target?.onGrabMove === "function") {
                queue?.push?.(this.makeEvent("grab-move", record, pose, now));
                record.lastPosition.copy(this.point);
                record.lastQuaternion.copy(this.wristQuaternion);
                record.lastPoseValid = true;
            }
            return record.target;
        }

        if (!handState?.hasPriority || handState?.pinchJustStarted !== true)
            return null;
        const candidate = this.findCandidate(handState, roots ?? EMPTY_ROOTS, registry);
        if (!candidate)
            return null;
        record.phase = "grabbed";
        record.target = candidate.target;
        record.targetId = candidate.target.id;
        record.object = candidate.target.object;
        record.lastPosition.copy(this.point);
        record.lastQuaternion.copy(this.wristQuaternion);
        record.lastPoseValid = true;
        queue?.push?.(this.makeEvent("grab-start", record, candidate.pose, now));
        return record.target;
    }

    cancelHand(handedness, queue, now = performance.now(), reason = "hand-grab-source-lost") {
        const record = this.getRecord(handedness);
        if (!record || record.phase !== "grabbed")
            return false;
        queue?.push?.(this.makeEvent("cancel", record, null, now, reason));
        this.clearRecord(record);
        return true;
    }

    cancelAll(queue, now = performance.now(), reason = "hand-grab-cancel-all") {
        for (const record of this.records)
            this.cancelHand(record.handedness, queue, now, reason);
    }

    clearRecord(record) {
        record.phase = "idle";
        record.targetId = null;
        record.target = null;
        record.object = null;
        record.lastPoseValid = false;
    }
}
