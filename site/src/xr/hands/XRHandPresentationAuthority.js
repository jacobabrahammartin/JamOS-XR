export const XR_HAND_PRESENTATION_PHASE = Object.freeze({
    DEMATERIALIZED: "dematerialized",
    MATERIALIZING: "materializing",
    MATERIALIZED: "materialized",
    DEMATERIALIZING: "dematerializing",
});

export const XR_HAND_PRESENTATION_OWNER = Object.freeze({
    AUTOMATIC: "automatic",
    MANUAL: "manual",
});

export const XR_HAND_PRESENTATION_EVENT = Object.freeze({
    STATE_CHANGED: "jamos:xr-hand-presentation-state",
    STATE_REQUEST: "jamos:xr-hand-presentation-state-request",
    COMMAND_REQUEST: "jamos:xr-hand-presentation-command",
    COMMAND_RESULT: "jamos:xr-hand-presentation-command-result",
});

export const XR_HAND_PRESENTATION_COMMAND = Object.freeze({
    MATERIALIZE: "materialize",
    DEMATERIALIZE: "dematerialize",
    TOGGLE: "toggle",
});

export const XR_HAND_ENTRY_MATERIALIZATION_PHASE = Object.freeze({
    ARMED: "armed",
    COMMITTED: "committed",
});

export const XR_HAND_ENTRY_MATERIALIZATION_POLICY = Object.freeze({
    SCENE_ENTRY: "scene-entry",
    HANDOFF_CONTINUITY: "handoff-continuity",
});

// PASS69.512 — visibility intent is explicit and per hand. Animation phase says
// where the visual transaction currently is; visibilityPolicy says where that
// hand is semantically going. The two domains must never be inferred from alpha.
export const XR_HAND_VISIBILITY_POLICY = Object.freeze({
    AUTOMATIC: "automatic",
    MANUAL_MATERIALIZED: "manual-materialized",
    MANUAL_DEMATERIALIZED: "manual-dematerialized",
});

// PASS69.500: visibility/materialization and pose source remain independent.
// Controller ownership now requests a dynamic grasp relationship rather than a
// frozen controller-grip hand pose. CONTROLLER_GRIP is retained as a compatibility
// alias so older diagnostics/callers resolve to the new dynamic-grasp state.
export const XR_HAND_PRESENTATION_POSE = Object.freeze({
    TRACKED_FREE: "tracked-free",
    DYNAMIC_GRASP: "dynamic-grasp",
    CONTROLLER_GRIP: "dynamic-grasp",
});

const AUTOMATIC_HISTORY = Object.freeze({
    COLD: "cold",
    WARM: "warm",
});

const ACTIVE_VISUAL_PHASES = new Set(["acquiring", "tracked", "degraded"]);
const STABLE_PHASE_BY_TRANSITION = new Map([
    [XR_HAND_PRESENTATION_PHASE.MATERIALIZING, XR_HAND_PRESENTATION_PHASE.MATERIALIZED],
    [XR_HAND_PRESENTATION_PHASE.DEMATERIALIZING, XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED],
]);
const MATERIALIZE_ACCEPTED_PHASES = new Set([
    XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED,
    XR_HAND_PRESENTATION_PHASE.DEMATERIALIZING,
]);
const DEMATERIALIZE_ACCEPTED_PHASES = new Set([
    XR_HAND_PRESENTATION_PHASE.MATERIALIZED,
    XR_HAND_PRESENTATION_PHASE.MATERIALIZING,
]);
const MANUAL_COMMAND_CAUSES = new Set([
    "manual-sprawl",
    "manual-fist-sprawl",
    "manual-visibility",
    "manual-policy-reconcile",
]);
const MANUAL_VISIBILITY_POLICIES = new Set([
    XR_HAND_VISIBILITY_POLICY.MANUAL_MATERIALIZED,
    XR_HAND_VISIBILITY_POLICY.MANUAL_DEMATERIALIZED,
]);
const MANUAL_TOGGLE_POLICY_BY_POLICY = new Map([
    [XR_HAND_VISIBILITY_POLICY.MANUAL_MATERIALIZED, XR_HAND_VISIBILITY_POLICY.MANUAL_DEMATERIALIZED],
    [XR_HAND_VISIBILITY_POLICY.MANUAL_DEMATERIALIZED, XR_HAND_VISIBILITY_POLICY.MANUAL_MATERIALIZED],
]);
const FIRST_MANUAL_TOGGLE_POLICY_BY_PHASE = new Map([
    [XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED, XR_HAND_VISIBILITY_POLICY.MANUAL_MATERIALIZED],
    [XR_HAND_PRESENTATION_PHASE.DEMATERIALIZING, XR_HAND_VISIBILITY_POLICY.MANUAL_MATERIALIZED],
    [XR_HAND_PRESENTATION_PHASE.MATERIALIZED, XR_HAND_VISIBILITY_POLICY.MANUAL_DEMATERIALIZED],
    [XR_HAND_PRESENTATION_PHASE.MATERIALIZING, XR_HAND_VISIBILITY_POLICY.MANUAL_DEMATERIALIZED],
]);
const TARGET_PHASE_BY_VISIBILITY_POLICY = new Map([
    [XR_HAND_VISIBILITY_POLICY.MANUAL_MATERIALIZED, XR_HAND_PRESENTATION_PHASE.MATERIALIZED],
    [XR_HAND_VISIBILITY_POLICY.MANUAL_DEMATERIALIZED, XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED],
]);

function createRecord(handedness, entryMaterializationPolicy = XR_HAND_ENTRY_MATERIALIZATION_POLICY.SCENE_ENTRY) {
    return {
        handedness,
        phase: XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED,
        owner: XR_HAND_PRESENTATION_OWNER.AUTOMATIC,
        visibilityPolicy: XR_HAND_VISIBILITY_POLICY.AUTOMATIC,
        poseMode: XR_HAND_PRESENTATION_POSE.TRACKED_FREE,
        automaticHistory: AUTOMATIC_HISTORY.COLD,
        automaticObservation: "init",
        transitionStartedAtMs: 0,
        transitionEndsAtMs: 0,
        transitionFromMaterialization: 0,
        sourceEpoch: 0,
        poseEpoch: 0,
        commandCount: 0,
        lastCause: "init",
        lastCommandAtMs: 0,
        entryMaterializationPhase: XR_HAND_ENTRY_MATERIALIZATION_PHASE.ARMED,
        entryMaterializationPolicy,
        presentationRevision: 0,
        lastPublishedSignature: "",
    };
}

export class XRHandPresentationAuthority {
    constructor({ materializationEffect, dematerializationEffect, eventTarget = globalThis } = {}) {
        this.materializationEffect = materializationEffect;
        this.dematerializationEffect = dematerializationEffect;
        this.eventTarget = eventTarget;
        this.entryMaterializationPolicy = XR_HAND_ENTRY_MATERIALIZATION_POLICY.SCENE_ENTRY;
        this.records = new Map([
            ["left", createRecord("left")],
            ["right", createRecord("right")],
        ]);
        this.sampleResolvers = new Map([
            [XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED, () => 0],
            [XR_HAND_PRESENTATION_PHASE.MATERIALIZED, () => 1],
            [XR_HAND_PRESENTATION_PHASE.MATERIALIZING, (record, nowMs) => this.materializationEffect.sample(record.transitionFromMaterialization, record.transitionStartedAtMs, nowMs)],
            [XR_HAND_PRESENTATION_PHASE.DEMATERIALIZING, (record, nowMs) => this.dematerializationEffect.sample(record.transitionFromMaterialization, record.transitionStartedAtMs, nowMs)],
        ]);
        this.presentationCommandListener = (event) => this.consumeExternalCommand(event?.detail);
        this.presentationStateRequestListener = (event) => this.publishRequestedState(event?.detail);
        this.eventTarget?.addEventListener?.(XR_HAND_PRESENTATION_EVENT.COMMAND_REQUEST, this.presentationCommandListener);
        this.eventTarget?.addEventListener?.(XR_HAND_PRESENTATION_EVENT.STATE_REQUEST, this.presentationStateRequestListener);
    }

    getRecord(handedness) {
        return this.records.get(handedness) ?? null;
    }

    setEntryMaterializationPolicy(policy = XR_HAND_ENTRY_MATERIALIZATION_POLICY.SCENE_ENTRY) {
        const normalized = policy === XR_HAND_ENTRY_MATERIALIZATION_POLICY.HANDOFF_CONTINUITY
            ? policy
            : XR_HAND_ENTRY_MATERIALIZATION_POLICY.SCENE_ENTRY;
        this.entryMaterializationPolicy = normalized;
        for (const record of this.records.values())
            record.entryMaterializationPolicy = normalized;
        return normalized;
    }

    reset(nowMs = 0) {
        for (const side of ["left", "right"])
            this.records.set(side, createRecord(side, this.entryMaterializationPolicy));
        const time = Number(nowMs) || 0;
        for (const record of this.records.values()) {
            record.lastCommandAtMs = time;
            record.lastCause = "reset";
            this.publishState(record, time, "reset");
        }
    }

    settleRecord(record, nowMs) {
        const stablePhase = STABLE_PHASE_BY_TRANSITION.get(record?.phase);
        const completionCode = Number(stablePhase !== undefined && (Number(nowMs) || 0) >= (record?.transitionEndsAtMs ?? Number.POSITIVE_INFINITY));
        const completion = completionCode === 1 ? stablePhase : null;
        if (completion) {
            record.phase = completion;
            record.transitionFromMaterialization = completion === XR_HAND_PRESENTATION_PHASE.MATERIALIZED ? 1 : 0;
            this.publishState(record, Number(nowMs) || 0, "transition-complete");
        }
        return record;
    }

    publishState(record, nowMs, eventKind = "state-changed", requestId = null) {
        if (!record)
            return null;
        const materialization = this.sampleMaterialization(record, nowMs);
        const signature = [record.phase, record.visibilityPolicy, record.owner, Math.round(materialization * 1000), eventKind].join(":");
        if (eventKind === "state-changed" && signature === record.lastPublishedSignature)
            return null;
        record.lastPublishedSignature = signature;
        record.presentationRevision = (record.presentationRevision ?? 0) + 1;
        const detail = Object.freeze({
            type: XR_HAND_PRESENTATION_EVENT.STATE_CHANGED,
            eventKind,
            handedness: record.handedness,
            phase: record.phase,
            presentationState: record.phase,
            visibilityPolicy: record.visibilityPolicy,
            owner: record.owner,
            materialization,
            settled: record.phase === XR_HAND_PRESENTATION_PHASE.MATERIALIZED
                || record.phase === XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED,
            cause: record.lastCause,
            atMs: Number(nowMs) || 0,
            revision: record.presentationRevision,
            requestId,
        });
        try {
            const EventCtor = this.eventTarget?.CustomEvent ?? globalThis.CustomEvent;
            if (typeof EventCtor === "function")
                this.eventTarget?.dispatchEvent?.(new EventCtor(XR_HAND_PRESENTATION_EVENT.STATE_CHANGED, { detail }));
        }
        catch { }
        return detail;
    }

    publishRequestedState(detail = {}) {
        const requestedHandedness = detail?.handedness ?? detail?.side ?? "both";
        const sides = requestedHandedness === "both" ? ["left", "right"] : [requestedHandedness];
        for (const handedness of sides) {
            const record = this.getRecord(handedness);
            if (record)
                this.publishState(record, performance.now(), "snapshot", detail?.requestId ?? null);
        }
    }

    normalizeCommandHandedness(handedness) {
        const requested = handedness ?? "both";
        return requested === "both"
            ? ["left", "right"]
            : requested === "left" || requested === "right"
                ? [requested]
                : [];
    }

    requestVisibility(command, handedness = "both", nowMs = performance.now(), cause = "external-command", requestId = null) {
        if (!new Set(Object.values(XR_HAND_PRESENTATION_COMMAND)).has(command))
            return [];
        const sides = this.normalizeCommandHandedness(handedness);
        const commandMap = new Map([
            [XR_HAND_PRESENTATION_COMMAND.MATERIALIZE, true],
            [XR_HAND_PRESENTATION_COMMAND.DEMATERIALIZE, false],
        ]);
        const visible = commandMap.get(command);
        const results = sides.map((side) => {
            const record = this.getRecord(side);
            if (!record)
                return Object.freeze({ handedness: side, accepted: false, phase: XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED });
            const nextVisible = command === XR_HAND_PRESENTATION_COMMAND.TOGGLE
                ? !this.isSettledMaterialized(side, nowMs)
                : visible;
            const phase = this.setManualVisibility(side, nextVisible, nowMs, cause);
            return Object.freeze({ handedness: side, accepted: phase !== "none", phase });
        });
        this.publishCommandResult(command, results, nowMs, requestId, cause);
        return results;
    }

    isSettledMaterialized(handedness, nowMs = performance.now()) {
        const record = this.settleRecord(this.getRecord(handedness), nowMs);
        return record?.phase === XR_HAND_PRESENTATION_PHASE.MATERIALIZED;
    }

    adoptMaterializedState(handedness, cause = "handoff-continuity", nowMs = performance.now()) {
        const record = this.settleRecord(this.getRecord(handedness), nowMs);
        if (!record)
            return XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED;
        record.phase = XR_HAND_PRESENTATION_PHASE.MATERIALIZED;
        record.owner = XR_HAND_PRESENTATION_OWNER.AUTOMATIC;
        record.transitionStartedAtMs = Number(nowMs) || 0;
        record.transitionEndsAtMs = Number(nowMs) || 0;
        record.transitionFromMaterialization = 1;
        record.commandCount = (record.commandCount ?? 0) + 1;
        record.lastCause = cause;
        record.lastCommandAtMs = Number(nowMs) || 0;
        this.publishState(record, nowMs, "handoff-continuity");
        return record.phase;
    }

    publishCommandResult(command, results, nowMs, requestId, cause) {
        const detail = Object.freeze({
            type: XR_HAND_PRESENTATION_EVENT.COMMAND_RESULT,
            command,
            results: Object.freeze(results),
            accepted: results.some((result) => result.accepted),
            cause,
            atMs: Number(nowMs) || 0,
            requestId,
        });
        try {
            const EventCtor = this.eventTarget?.CustomEvent ?? globalThis.CustomEvent;
            if (typeof EventCtor === "function")
                this.eventTarget?.dispatchEvent?.(new EventCtor(XR_HAND_PRESENTATION_EVENT.COMMAND_RESULT, { detail }));
        }
        catch { }
        return detail;
    }

    consumeExternalCommand(detail = {}) {
        const command = detail?.command ?? detail?.action;
        const legalCommands = new Set(Object.values(XR_HAND_PRESENTATION_COMMAND));
        if (!legalCommands.has(command))
            return Object.freeze({ accepted: false, reason: "unknown-command" });
        return this.requestVisibility(
            command,
            detail?.handedness ?? detail?.side ?? "both",
            Number.isFinite(Number(detail?.atMs)) ? Number(detail.atMs) : performance.now(),
            String(detail?.cause ?? detail?.source ?? "external-command"),
            detail?.requestId ?? null,
        );
    }

    sampleMaterialization(record, nowMs) {
        const phase = record?.phase ?? XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED;
        return this.sampleResolvers.get(phase)?.(record, nowMs) ?? 0;
    }

    setPoseMode(handedness, poseMode, cause = "pose-mode", nowMs = performance.now()) {
        const record = this.settleRecord(this.getRecord(handedness), nowMs);
        if (!record)
            return false;
        const normalized = poseMode === XR_HAND_PRESENTATION_POSE.DYNAMIC_GRASP
            || poseMode === XR_HAND_PRESENTATION_POSE.CONTROLLER_GRIP
            ? XR_HAND_PRESENTATION_POSE.DYNAMIC_GRASP
            : XR_HAND_PRESENTATION_POSE.TRACKED_FREE;
        if (record.poseMode === normalized)
            return false;
        record.poseMode = normalized;
        record.poseEpoch += 1;
        record.lastCause = cause;
        record.lastCommandAtMs = Number(nowMs) || 0;
        return true;
    }

    materializeHand(handedness, cause, nowMs) {
        const record = this.settleRecord(this.getRecord(handedness), nowMs);
        if (!record)
            return XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED;
        const manualCommand = MANUAL_COMMAND_CAUSES.has(cause)
            || record.owner === XR_HAND_PRESENTATION_OWNER.MANUAL;
        if (!manualCommand && MANUAL_VISIBILITY_POLICIES.has(record.visibilityPolicy))
            return record.phase;
        const fromPhase = record.phase;
        const accepted = MATERIALIZE_ACCEPTED_PHASES.has(fromPhase);
        const current = this.sampleMaterialization(record, nowMs);
        const duration = this.materializationEffect.getDurationMs();
        const transition = accepted ? {
            phase: XR_HAND_PRESENTATION_PHASE.MATERIALIZING,
            owner: manualCommand ? XR_HAND_PRESENTATION_OWNER.MANUAL : XR_HAND_PRESENTATION_OWNER.AUTOMATIC,
            transitionStartedAtMs: Number(nowMs) || 0,
            transitionEndsAtMs: (Number(nowMs) || 0) + duration * (1 - current),
            transitionFromMaterialization: current,
            commandCount: (record.commandCount ?? 0) + 1,
            lastCause: cause,
            lastCommandAtMs: Number(nowMs) || 0,
        } : null;
        transition && Object.assign(record, transition);
        transition && this.publishState(record, nowMs, "transition-started");
        return transition?.phase ?? record.phase;
    }

    dematerializeHand(handedness, cause, nowMs) {
        const record = this.settleRecord(this.getRecord(handedness), nowMs);
        if (!record)
            return XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED;
        const manualCommand = MANUAL_COMMAND_CAUSES.has(cause)
            || record.owner === XR_HAND_PRESENTATION_OWNER.MANUAL;
        if (!manualCommand && MANUAL_VISIBILITY_POLICIES.has(record.visibilityPolicy))
            return record.phase;
        const fromPhase = record.phase;
        const accepted = DEMATERIALIZE_ACCEPTED_PHASES.has(fromPhase);
        const current = this.sampleMaterialization(record, nowMs);
        const duration = this.dematerializationEffect.getDurationMs();
        const transition = accepted ? {
            phase: XR_HAND_PRESENTATION_PHASE.DEMATERIALIZING,
            owner: manualCommand ? XR_HAND_PRESENTATION_OWNER.MANUAL : XR_HAND_PRESENTATION_OWNER.AUTOMATIC,
            transitionStartedAtMs: Number(nowMs) || 0,
            transitionEndsAtMs: (Number(nowMs) || 0) + duration * current,
            transitionFromMaterialization: current,
            commandCount: (record.commandCount ?? 0) + 1,
            lastCause: cause,
            lastCommandAtMs: Number(nowMs) || 0,
        } : null;
        transition && Object.assign(record, transition);
        transition && this.publishState(record, nowMs, "transition-started");
        return transition?.phase ?? record.phase;
    }

    setManualPolicy(handedness, visibilityPolicy, nowMs = performance.now(), cause = "manual-visibility") {
        const record = this.settleRecord(this.getRecord(handedness), nowMs);
        if (!record || !MANUAL_VISIBILITY_POLICIES.has(visibilityPolicy))
            return "none";
        record.visibilityPolicy = visibilityPolicy;
        record.owner = XR_HAND_PRESENTATION_OWNER.MANUAL;
        record.lastCause = cause;
        record.lastCommandAtMs = Number(nowMs) || 0;
        const phase = visibilityPolicy === XR_HAND_VISIBILITY_POLICY.MANUAL_MATERIALIZED
            ? this.materializeHand(handedness, cause, nowMs)
            : this.dematerializeHand(handedness, cause, nowMs);
        this.publishState(record, nowMs, "policy-changed");
        return phase;
    }

    setManualVisibility(handedness, visible, nowMs = performance.now(), cause = "manual-visibility") {
        const visibilityPolicy = visible === true
            ? XR_HAND_VISIBILITY_POLICY.MANUAL_MATERIALIZED
            : XR_HAND_VISIBILITY_POLICY.MANUAL_DEMATERIALIZED;
        return this.setManualPolicy(handedness, visibilityPolicy, nowMs, cause);
    }

    toggleManualVisibility(handedness, nowMs = performance.now(), cause = "manual-visibility") {
        const record = this.settleRecord(this.getRecord(handedness), nowMs);
        if (!record)
            return "none";
        const nextPolicy = MANUAL_TOGGLE_POLICY_BY_POLICY.get(record.visibilityPolicy)
            ?? FIRST_MANUAL_TOGGLE_POLICY_BY_PHASE.get(record.phase)
            ?? XR_HAND_VISIBILITY_POLICY.MANUAL_MATERIALIZED;
        return this.setManualPolicy(handedness, nextPolicy, nowMs, cause);
    }

    reconcileVisibilityPolicy(handedness, nowMs = performance.now()) {
        const record = this.settleRecord(this.getRecord(handedness), nowMs);
        if (!record || record.visibilityPolicy === XR_HAND_VISIBILITY_POLICY.AUTOMATIC)
            return record?.phase ?? XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED;
        return record.visibilityPolicy === XR_HAND_VISIBILITY_POLICY.MANUAL_MATERIALIZED
            ? this.materializeHand(handedness, "manual-policy-reconcile", nowMs)
            : this.dematerializeHand(handedness, "manual-policy-reconcile", nowMs);
    }

    isVisibilityPolicySettled(handedness, nowMs = performance.now()) {
        const record = this.settleRecord(this.getRecord(handedness), nowMs);
        if (!record)
            return false;
        if (record.visibilityPolicy === XR_HAND_VISIBILITY_POLICY.AUTOMATIC)
            return true;
        return record.phase === TARGET_PHASE_BY_VISIBILITY_POLICY.get(record.visibilityPolicy);
    }

    setBothManualVisibility(visible, nowMs = performance.now()) {
        return {
            left: this.setManualVisibility("left", visible, nowMs),
            right: this.setManualVisibility("right", visible, nowMs),
        };
    }

    consumeSprawlCommit(event, nowMs) {
        if (event?.type !== "manual-fist-sprawl-commit" && event?.type !== "manual-sprawl-commit")
            return "none";
        this.toggleManualVisibility(event?.handedness, nowMs, "manual-fist-sprawl");
        return "toggle";
    }

    observeModality(handState, sourceLane, nowMs) {
        const handedness = handState?.handedness;
        const record = this.settleRecord(this.getRecord(handedness), nowMs);
        if (!record)
            return "unavailable";

        const controllerOwned = sourceLane?.ownerKind === "controller" && sourceLane?.controllerPresent === true;
        const handOwned = sourceLane?.ownerKind === "hand" && sourceLane?.handPresent === true;
        const nextPose = controllerOwned
            ? XR_HAND_PRESENTATION_POSE.DYNAMIC_GRASP
            : XR_HAND_PRESENTATION_POSE.TRACKED_FREE;
        this.setPoseMode(handedness, nextPose, controllerOwned ? "controller-owner-dynamic-grasp" : "free-hand-owner-pose", nowMs);

        if (MANUAL_VISIBILITY_POLICIES.has(record.visibilityPolicy)) {
            record.automaticObservation = controllerOwned ? "manual-dynamic-grasp" : handOwned ? "manual-tracked-free" : "manual-no-source";
            return record.automaticObservation;
        }

        // PASS69.502 — free-hand presentation follows current optical evidence,
        // matching the Hand Lab presenter boundary. fullVisualRigValid remains a
        // sampler diagnostic; it no longer decides whether the hand may begin its
        // visual materialization. Stronger wrist/fingertip/metacarpal evidence is
        // owned separately by XRControllerHandGraspSolver for held classification.
        const currentPoseCode = Number(
            handState?.sourcePresent === true
            && Number(handState?.validJoints ?? 0) > 0
        );
        currentPoseCode === 1 && (record.automaticHistory = AUTOMATIC_HISTORY.WARM);
        // Presentation follows confirmed optical hand presence even while the
        // same-side interaction lane belongs to a controller. Interaction
        // ownership remains elsewhere; it must not suppress the hand's visual
        // entry transition.
        const sourceActiveCode = Number(handState?.sourcePresent === true);
        const lifecycleCode = Number(ACTIVE_VISUAL_PHASES.has(handState?.phase));
        const warmCode = Number(record.automaticHistory === AUTOMATIC_HISTORY.WARM);
        // PASS69.503 — once an immersive-session hand has entered its
        // materialized presentation lifecycle, transient optical source loss is
        // a spatial-pose withholding event, not a dematerialization command.
        // XRHolographicHandRenderer hides the root whenever current pose truth is
        // absent and reveals it immediately when current optical joints return.
        const observation = sourceActiveCode === 0
            ? "pose-withheld"
            : currentPoseCode === 1
                ? "materialize-ready"
                : warmCode === 1 && lifecycleCode === 1
                    ? "materialize-retain"
                    : "await";
        const changed = record.automaticObservation !== observation;
        record.automaticObservation = observation;
        if (observation === "materialize-ready") {
            record.automaticHistory = AUTOMATIC_HISTORY.WARM;
            if (record.entryMaterializationPhase === XR_HAND_ENTRY_MATERIALIZATION_PHASE.ARMED) {
                record.entryMaterializationPhase = XR_HAND_ENTRY_MATERIALIZATION_PHASE.COMMITTED;
                const entryCommand = record.entryMaterializationPolicy === XR_HAND_ENTRY_MATERIALIZATION_POLICY.HANDOFF_CONTINUITY
                    ? () => this.adoptMaterializedState(handedness, "automatic-handoff-continuity", nowMs)
                    : () => this.materializeHand(handedness, "automatic-scene-entry", nowMs);
                entryCommand();
            }
        }
        else if (observation === "materialize-retain")
            this.materializeHand(handedness, "automatic-visual-retain", nowMs);
        // pose-withheld deliberately keeps the existing materialization phase.
        // Session reset or explicit manual visibility owns dematerialization.
        void changed;
        return observation;
    }

    // Backward-compatible wrapper retained for older diagnostics/callers.
    observeAutomatic(handState, sourcePhase, nowMs) {
        const handOwned = sourcePhase === "active" && handState?.sourcePresent === true;
        return this.observeModality(handState, {
            ownerKind: handOwned ? "hand" : null,
            handPresent: handState?.sourcePresent === true,
            controllerPresent: false,
        }, nowMs);
    }

    sourceReady(handedness, nowMs) {
        const record = this.settleRecord(this.getRecord(handedness), nowMs);
        record && Object.assign(record, {
            sourceEpoch: (record.sourceEpoch ?? 0) + 1,
            automaticObservation: "source-ready",
            lastCause: "source-ready",
            lastCommandAtMs: Number(nowMs) || 0,
        });
        return record?.phase ?? XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED;
    }

    sourceRebound(handedness, nowMs) {
        const record = this.settleRecord(this.getRecord(handedness), nowMs);
        record && Object.assign(record, {
            sourceEpoch: (record.sourceEpoch ?? 0) + 1,
            lastCause: "source-object-rebind",
            lastCommandAtMs: Number(nowMs) || 0,
        });
        return record?.phase ?? XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED;
    }

    sourceReleased(handedness, nowMs) {
        const record = this.settleRecord(this.getRecord(handedness), nowMs);
        record && Object.assign(record, {
            automaticObservation: "pose-withheld",
            lastCause: "source-pose-withheld",
            lastCommandAtMs: Number(nowMs) || 0,
        });
        // PASS69.503 — source loss does not erase an already-materialized hand.
        // Spatial visibility remains current-pose-gated in the renderer.
        return record?.phase ?? XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED;
    }

    writeRenderSample(handedness, nowMs, out) {
        const record = this.settleRecord(this.getRecord(handedness), nowMs);
        const materialization = this.sampleMaterialization(record, nowMs);
        out.handedness = handedness;
        out.phase = record?.phase ?? XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED;
        out.owner = record?.owner ?? XR_HAND_PRESENTATION_OWNER.AUTOMATIC;
        out.visibilityPolicy = record?.visibilityPolicy ?? XR_HAND_VISIBILITY_POLICY.AUTOMATIC;
        out.poseMode = record?.poseMode ?? XR_HAND_PRESENTATION_POSE.TRACKED_FREE;
        out.poseEpoch = Number(record?.poseEpoch ?? 0);
        out.materialization = materialization;
        out.visibility = materialization > 0.002 ? "visible" : "hidden";
        return out;
    }

    getDiagnostics(nowMs = 0) {
        return ["left", "right"].map((handedness) => {
            const record = this.settleRecord(this.getRecord(handedness), nowMs);
            return {
                handedness,
                phase: record?.phase,
                owner: record?.owner,
                visibilityPolicy: record?.visibilityPolicy,
                poseMode: record?.poseMode,
                poseEpoch: record?.poseEpoch ?? 0,
                automaticHistory: record?.automaticHistory,
                automaticObservation: record?.automaticObservation,
                materialization: this.sampleMaterialization(record, nowMs),
                sourceEpoch: record?.sourceEpoch ?? 0,
                commandCount: record?.commandCount ?? 0,
                lastCause: record?.lastCause,
                lastCommandAtMs: record?.lastCommandAtMs ?? 0,
                entryMaterializationPhase: record?.entryMaterializationPhase ?? XR_HAND_ENTRY_MATERIALIZATION_PHASE.ARMED,
                entryMaterializationPolicy: record?.entryMaterializationPolicy ?? XR_HAND_ENTRY_MATERIALIZATION_POLICY.SCENE_ENTRY,
                presentationRevision: record?.presentationRevision ?? 0,
            };
        });
    }

    dispose() {
        this.eventTarget?.removeEventListener?.(XR_HAND_PRESENTATION_EVENT.COMMAND_REQUEST, this.presentationCommandListener);
        this.eventTarget?.removeEventListener?.(XR_HAND_PRESENTATION_EVENT.STATE_REQUEST, this.presentationStateRequestListener);
    }
}
