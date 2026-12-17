import { Vector3 } from "three";
import { XRInputArbiter } from "./XRInputArbiter.js";
import { defaultXRHoverGlowStateMachine } from "./xr/interaction/XRHoverGlowStateMachine.js";
function resolveSourceKind(pointerKind) {
    if (pointerKind === "hand")
        return "hand";
    if (pointerKind === "head" || pointerKind === "gaze")
        return "unknown";
    if (pointerKind === "screen")
        return "screen";
    if (pointerKind === "unknown")
        return "unknown";
    return "controller";
}
function resolveHandedness(pointerId) {
    if (!pointerId)
        return "none";
    const key = pointerId.toLowerCase();
    if (key.includes("left"))
        return "left";
    if (key.includes("right"))
        return "right";
    return "none";
}
function resolveHitHandedness(hit) {
    return hit?.handedness ?? resolveHandedness(hit?.pointerId);
}
function sourceKey(sourceId, sourceKind, handedness, controllerIndex) {
    const explicit = String(sourceId ?? "").trim();
    return explicit || `${sourceKind}:${handedness}:${controllerIndex ?? "none"}`;
}
export class XRSemanticBridge {
    core;
    hoveredTarget = null;
    hoveredTargetsBySource = new Map();
    pressedTargetsBySource = new Map();
    nextSourceKeysScratch = new Set();
    arbiter;
    constructor(core, arbiter) {
        this.core = core;
        this.arbiter = arbiter ?? new XRInputArbiter();
    }
    applySemanticHits(hits) {
        const timestamp = performance.now();
        const nextSourceKeys = this.nextSourceKeysScratch;
        nextSourceKeys.clear();
        for (const hit of hits ?? []) {
            if (!hit?.target)
                continue;
            const sourceKind = resolveSourceKind(hit.pointerKind);
            const handedness = resolveHitHandedness(hit);
            const key = sourceKey(hit.pointerId, sourceKind, handedness, hit.controllerIndex);
            nextSourceKeys.add(key);
            const previousHover = this.hoveredTargetsBySource.get(key) ?? null;
            if (!previousHover || previousHover.targetId !== hit.target.id) {
                if (previousHover)
                    this.submitAndDispatch(this.hoverEndEvent(previousHover, timestamp));
                this.submitAndDispatch({
                    action: "hover-start",
                    sourceKind,
                    handedness,
                    interactionType: "ray-hover",
                    controllerIndex: hit.controllerIndex ?? null,
                    sourceId: hit.pointerId,
                    targetId: hit.target.id,
                    target: hit.target,
                    timestamp,
                    raw: hit,
                });
            }
            else {
                this.submitAndDispatch({
                    action: "hover-move",
                    sourceKind,
                    handedness,
                    interactionType: "ray-hover",
                    controllerIndex: hit.controllerIndex ?? null,
                    sourceId: hit.pointerId,
                    targetId: hit.target.id,
                    target: hit.target,
                    timestamp,
                    raw: hit,
                });
            }
            const pressed = this.pressedTargetsBySource.get(key) ?? null;
            if (hit.isPressed && !pressed) {
                this.submitAndDispatch({
                    action: "press-start",
                    sourceKind,
                    handedness,
                    interactionType: hit.pointerKind === "hand" ? "pinch" : "trigger",
                    targetId: hit.target.id,
                    target: hit.target,
                    controllerIndex: hit.controllerIndex ?? null,
                    sourceId: hit.pointerId,
                    worldPosition: hit.point ? new Vector3(hit.point.x, hit.point.y, hit.point.z) : null,
                    timestamp,
                    raw: hit,
                });
            }
            else if (hit.isPressed && pressed?.target?.onPressMove) {
                // Preserve the original pressed target as the capture authority even if
                // the live ray is now over a neighboring proxy. This enables precise
                // slider dragging without creating another input loop or raycaster.
                this.submitAndDispatch({
                    action: "press-move",
                    sourceKind: pressed.sourceKind,
                    handedness: pressed.handedness,
                    interactionType: pressed.interactionType,
                    targetId: pressed.targetId ?? undefined,
                    target: pressed.target,
                    controllerIndex: pressed.controllerIndex ?? null,
                    sourceId: pressed.sourceId,
                    worldPosition: hit.point ? new Vector3(hit.point.x, hit.point.y, hit.point.z) : null,
                    timestamp,
                    raw: hit,
                });
            }
            else if (!hit.isPressed && pressed) {
                this.submitAndDispatch(this.pressEndEvent(pressed, timestamp, hit));
            }
            if (hit.justPressed) {
                this.submitAndDispatch({
                    action: "activate",
                    sourceKind,
                    handedness,
                    interactionType: hit.pointerKind === "hand" ? "pinch" : "trigger",
                    targetId: hit.target.id,
                    target: hit.target,
                    controllerIndex: hit.controllerIndex ?? null,
                    sourceId: hit.pointerId,
                    worldPosition: hit.point ? new Vector3(hit.point.x, hit.point.y, hit.point.z) : null,
                    timestamp,
                    raw: hit,
                });
            }
        }
        for (const [key, record] of this.hoveredTargetsBySource) {
            if (!nextSourceKeys.has(key))
                this.submitAndDispatch(this.hoverEndEvent(record, timestamp));
        }
        for (const [key, record] of this.pressedTargetsBySource) {
            if (!nextSourceKeys.has(key))
                this.submitAndDispatch(this.pressEndEvent(record, timestamp, record.raw));
        }
        const primary = hits?.[0] ?? null;
        const primaryKey = primary
            ? sourceKey(primary.pointerId, resolveSourceKind(primary.pointerKind), resolveHitHandedness(primary), primary.controllerIndex)
            : null;
        const primaryHover = primaryKey ? this.hoveredTargetsBySource.get(primaryKey) ?? null : null;
        this.hoveredTarget = primaryHover?.target ?? null;
        try {
            this.core.setHoveredTarget?.(this.hoveredTarget?.hoverTarget ?? null);
        }
        catch { }
    }
    applySemanticEvents(events) {
        if (!events?.length)
            return;
        for (const event of events)
            this.submitAndDispatch(event);
    }
    getArbiter() {
        return this.arbiter;
    }
    dispose() {
        for (const record of this.hoveredTargetsBySource.values()) {
            try {
                record.target.onHoverChange?.(false, this.hoverContextFromRecord(record));
            }
            catch { }
            defaultXRHoverGlowStateMachine.dispatch({ type: "hover-leave", targetId: record.targetId, sourceKey: sourceKey(record.sourceId, record.sourceKind, record.handedness, record.controllerIndex) });
        }
        for (const record of this.pressedTargetsBySource.values()) {
            try {
                record.target?.onPressChange?.(false);
            }
            catch { }
        }
        this.hoveredTargetsBySource.clear();
        this.pressedTargetsBySource.clear();
        defaultXRHoverGlowStateMachine.clear("semantic-bridge-dispose");
        this.hoveredTarget = null;
        try {
            this.core.setHoveredTarget?.(null);
        }
        catch { }
        this.arbiter.reset();
    }
    hoverEndEvent(record, timestamp) {
        return {
            action: "hover-end",
            sourceKind: record.sourceKind,
            handedness: record.handedness,
            interactionType: record.interactionType,
            controllerIndex: record.controllerIndex ?? null,
            sourceId: record.sourceId,
            targetId: record.targetId,
            target: record.target,
            timestamp,
            raw: record.raw,
        };
    }
    pressEndEvent(record, timestamp, raw) {
        return {
            action: "press-end",
            sourceKind: record.sourceKind,
            handedness: record.handedness,
            interactionType: record.interactionType,
            targetId: record.targetId ?? undefined,
            target: record.target,
            controllerIndex: record.controllerIndex ?? null,
            sourceId: record.sourceId,
            timestamp,
            raw: raw ?? record.raw,
        };
    }
    submitAndDispatch(event) {
        const target = event.target ?? null;
        const intent = {
            sourceKind: event.sourceKind,
            handedness: event.handedness,
            action: event.action,
            targetId: event.targetId,
            targetKind: target?.kind,
            targetObject: event.targetObject ?? target?.object ?? undefined,
            point: event.worldPosition ?? undefined,
            normal: event.worldNormal ?? undefined,
            interactionType: event.interactionType,
            sourceId: event.sourceId,
            frameId: event.frameId,
            timestamp: event.timestamp,
            raw: event.raw ?? event,
        };
        const alreadyCapturedMove = event.action === "press-move" || event.action === "grab-move" || event.action === "drag-move" || event.action === "poke-move";
        const decision = alreadyCapturedMove ? { allowed: true } : this.arbiter.submit(intent);
        if (!decision.allowed)
            return;
        this.dispatchEvent(event, target);
    }
    makeHoverContext(event) {
        return {
            sourceId: event.sourceId,
            controllerIndex: event.controllerIndex ?? null,
            handedness: event.handedness,
            sourceKind: event.sourceKind,
            interactionType: event.interactionType,
        };
    }
    makeGrabContext(event) {
        return {
            sourceId: event.sourceId,
            controllerIndex: event.controllerIndex ?? null,
            handedness: event.handedness,
            sourceKind: event.sourceKind,
            interactionType: event.interactionType,
            gripWorldX: event.gripWorldX,
            gripWorldY: event.gripWorldY,
            gripWorldZ: event.gripWorldZ,
            gripQuaternionX: event.gripQuaternionX,
            gripQuaternionY: event.gripQuaternionY,
            gripQuaternionZ: event.gripQuaternionZ,
            gripQuaternionW: event.gripQuaternionW,
            worldPoint: event.worldPosition ?? null,
            semanticId: event.targetId ?? null,
        };
    }
    hoverContextFromRecord(record) {
        return {
            sourceId: record.sourceId,
            controllerIndex: record.controllerIndex ?? null,
            handedness: record.handedness,
            sourceKind: record.sourceKind,
            interactionType: record.interactionType,
        };
    }
    eventSourceKey(event) {
        return sourceKey(event.sourceId, event.sourceKind, event.handedness, event.controllerIndex);
    }
    dispatchEvent(event, target) {
        const key = this.eventSourceKey(event);
        if (event.action === "hover-start" && target) {
            const previous = this.hoveredTargetsBySource.get(key) ?? null;
            if (previous && previous.targetId !== target.id) {
                try {
                    previous.target.onHoverChange?.(false, this.hoverContextFromRecord(previous));
                }
                catch { }
                defaultXRHoverGlowStateMachine.dispatch({ type: "hover-leave", targetId: previous.targetId, sourceKey: key });
            }
            const record = {
                targetId: target.id,
                target: target,
                sourceKind: event.sourceKind,
                handedness: event.handedness,
                sourceId: event.sourceId,
                controllerIndex: event.controllerIndex ?? null,
                interactionType: event.interactionType,
                raw: event.raw,
            };
            this.hoveredTargetsBySource.set(key, record);
            try {
                target.onHoverChange?.(true, this.makeHoverContext(event));
            }
            catch { }
            defaultXRHoverGlowStateMachine.dispatch({ type: "hover-enter", target, sourceKey: key });
            return;
        }
        if (event.action === "hover-end") {
            const record = this.hoveredTargetsBySource.get(key) ?? null;
            if (record && (!event.targetId || event.targetId === record.targetId)) {
                try {
                    record.target.onHoverChange?.(false, this.makeHoverContext(event));
                }
                catch { }
                defaultXRHoverGlowStateMachine.dispatch({ type: "hover-leave", targetId: record.targetId, sourceKey: key });
                this.hoveredTargetsBySource.delete(key);
            }
            return;
        }
        if (event.action === "press-start" && target) {
            const record = {
                targetId: event.targetId ?? target.id,
                target: target,
                sourceKind: event.sourceKind,
                handedness: event.handedness,
                sourceId: event.sourceId,
                controllerIndex: event.controllerIndex ?? null,
                interactionType: event.interactionType,
                raw: event.raw,
            };
            this.pressedTargetsBySource.set(key, record);
            try {
                target.onPressChange?.(true);
            }
            catch { }
            return;
        }
        if (event.action === "press-end") {
            const record = this.pressedTargetsBySource.get(key) ?? null;
            const releaseTarget = record?.target ?? target;
            if (!event.targetId || !record?.targetId || event.targetId === record.targetId)
                this.pressedTargetsBySource.delete(key);
            try {
                releaseTarget?.onPressChange?.(false);
            }
            catch { }
            return;
        }
        if (event.action === "press-move") {
            const record = this.pressedTargetsBySource.get(key) ?? null;
            const moveTarget = record?.target ?? target;
            if (!moveTarget)
                return;
            const context = {
                sourceId: event.sourceId,
                controllerIndex: event.controllerIndex ?? null,
                handedness: event.handedness,
                worldPoint: event.worldPosition ?? null,
                semanticId: moveTarget.id,
                sourceKind: event.sourceKind,
                interactionType: event.interactionType,
            };
            try {
                moveTarget.onPressMove?.(context);
            }
            catch { }
            return;
        }
        if (event.action === "grab-start") {
            const context = this.makeGrabContext(event);
            try {
                target?.onGrabChange?.(true, context);
            }
            catch { }
            try {
                target?.onGrabStart?.(context);
            }
            catch { }
            return;
        }
        if (event.action === "grab-move") {
            const context = this.makeGrabContext(event);
            try {
                target?.onGrabMove?.(context);
            }
            catch { }
            return;
        }
        if (event.action === "grab-end") {
            const context = this.makeGrabContext(event);
            try {
                target?.onGrabEnd?.(context);
            }
            catch { }
            try {
                target?.onGrabChange?.(false, context);
            }
            catch { }
            return;
        }
        if (event.action === "cancel" && event.interactionType === "grab") {
            const context = this.makeGrabContext(event);
            try {
                target?.onGrabCancel?.(context);
            }
            catch { }
            try {
                target?.onGrabChange?.(false, context);
            }
            catch { }
            return;
        }
        if (event.action === "poke-start") {
            try {
                target?.onPressChange?.(true);
            }
            catch { }
            return;
        }
        if (event.action === "poke-end" || event.action === "cancel") {
            this.pressedTargetsBySource.delete(key);
            try {
                target?.onPressChange?.(false);
            }
            catch { }
            if (event.action === "cancel")
                return;
        }
        if (event.action === "activate" && target) {
            const context = {
                sourceId: event.sourceId,
                controllerIndex: event.controllerIndex ?? null,
                handedness: event.handedness,
                worldPoint: event.worldPosition ?? null,
                semanticId: target.id,
                sourceKind: event.sourceKind,
                interactionType: event.interactionType,
            };
            try {
                target.activate?.(context);
            }
            catch { }
            try {
                this.core.activateTarget?.(target.hoverTarget ?? null);
            }
            catch { }
        }
    }
}
