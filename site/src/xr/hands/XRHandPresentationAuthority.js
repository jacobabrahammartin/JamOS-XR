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

function createRecord(handedness) {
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
    };
}

export class XRHandPresentationAuthority {
    constructor({ materializationEffect, dematerializationEffect }) {
        this.materializationEffect = materializationEffect;
        this.dematerializationEffect = dematerializationEffect;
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
    }

    getRecord(handedness) {
        return this.records.get(handedness) ?? null;
    }

    reset(nowMs = 0) {
        for (const side of ["left", "right"])
            this.records.set(side, createRecord(side));
        const time = Number(nowMs) || 0;
        for (const record of this.records.values()) {
            record.lastCommandAtMs = time;
            record.lastCause = "reset";
        }
    }

    settleRecord(record, nowMs) {
        const stablePhase = STABLE_PHASE_BY_TRANSITION.get(record?.phase);
        const completionCode = Number(stablePhase !== undefined && (Number(nowMs) || 0) >= (record?.transitionEndsAtMs ?? Number.POSITIVE_INFINITY));
        const completion = completionCode === 1 ? stablePhase : null;
        completion && (record.phase = completion);
        completion && (record.transitionFromMaterialization = completion === XR_HAND_PRESENTATION_PHASE.MATERIALIZED ? 1 : 0);
        return record;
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
        const manualCommand = MANUAL_COMMAND_CAUSES.has(cause);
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
        return transition?.phase ?? record.phase;
    }

    dematerializeHand(handedness, cause, nowMs) {
        const record = this.settleRecord(this.getRecord(handedness), nowMs);
        if (!record)
            return XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED;
        const manualCommand = MANUAL_COMMAND_CAUSES.has(cause);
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
        return visibilityPolicy === XR_HAND_VISIBILITY_POLICY.MANUAL_MATERIALIZED
            ? this.materializeHand(handedness, cause, nowMs)
            : this.dematerializeHand(handedness, cause, nowMs);
    }

    setManualVisibility(handedness, visible, nowMs = performance.now()) {
        const visibilityPolicy = visible === true
            ? XR_HAND_VISIBILITY_POLICY.MANUAL_MATERIALIZED
            : XR_HAND_VISIBILITY_POLICY.MANUAL_DEMATERIALIZED;
        return this.setManualPolicy(handedness, visibilityPolicy, nowMs, "manual-visibility");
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

        if (controllerOwned) {
            // PASS69.502 — presentation policy and spatial pose truth are separate.
            // A held/connected controller may arm the existing hand materialization
            // transaction immediately so the hand asset and voxel transition advance
            // alongside controller entry. XRHolographicHandRenderer remains the sole
            // spatial visibility gate and will not expose the root until a current
            // real WebXR hand pose exists, so this cannot create an origin/floor hand.
            record.automaticHistory = AUTOMATIC_HISTORY.WARM;
            record.automaticObservation = Number(handState?.validJoints ?? 0) > 0
                ? "dynamic-controller-grasp"
                : "dynamic-controller-materialization-armed";
            this.materializeHand(handedness, "automatic-controller-grasp", nowMs);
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
        const sourceActiveCode = Number(handOwned && handState?.sourcePresent === true);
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
        if (observation === "materialize-ready")
            this.materializeHand(handedness, "automatic-visual-ready", nowMs);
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
            };
        });
    }
}
