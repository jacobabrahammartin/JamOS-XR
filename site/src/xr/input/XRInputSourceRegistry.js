const SIDE_LEFT = "left";
const SIDE_RIGHT = "right";
const KIND_HAND = "hand";
const KIND_CONTROLLER = "controller";
const PHASE_EMPTY = "empty";
const PHASE_HAND = "hand-active";
const PHASE_CONTROLLER = "controller-active";
const CONTROLLER_PHYSICAL_STATE = Object.freeze({
    UNKNOWN: "unknown",
    RELEASED: "released",
    PICKUP_CANDIDATE: "pickup-candidate",
    HELD: "held",
    RELEASE_CANDIDATE: "release-candidate",
});

// PASS69.508 — same-side interaction ownership follows the already-proven
// physical controller relationship. Motion/pinch observations remain activity
// evidence only; they no longer create a second competing handoff policy.
const OWNER_TARGET_BY_CONTROLLER_PHYSICAL_STATE = Object.freeze({
    [CONTROLLER_PHYSICAL_STATE.UNKNOWN]: null,
    [CONTROLLER_PHYSICAL_STATE.RELEASED]: KIND_HAND,
    [CONTROLLER_PHYSICAL_STATE.PICKUP_CANDIDATE]: KIND_CONTROLLER,
    [CONTROLLER_PHYSICAL_STATE.HELD]: KIND_CONTROLLER,
    [CONTROLLER_PHYSICAL_STATE.RELEASE_CANDIDATE]: KIND_CONTROLLER,
});

function normalizedSide(value) {
    return value === SIDE_LEFT || value === SIDE_RIGHT ? value : null;
}

function normalizeControllerPhysicalState(value) {
    switch (value) {
        case CONTROLLER_PHYSICAL_STATE.RELEASED:
        case CONTROLLER_PHYSICAL_STATE.PICKUP_CANDIDATE:
        case CONTROLLER_PHYSICAL_STATE.HELD:
        case CONTROLLER_PHYSICAL_STATE.RELEASE_CANDIDATE:
            return value;
        default:
            return CONTROLLER_PHYSICAL_STATE.UNKNOWN;
    }
}


function sourceKey(kind, handedness) {
    return `${kind}:${handedness}`;
}

function phaseForOwner(kind) {
    return kind === KIND_HAND
        ? PHASE_HAND
        : kind === KIND_CONTROLLER
            ? PHASE_CONTROLLER
            : PHASE_EMPTY;
}

function createLane(handedness) {
    return {
        handedness,
        phase: PHASE_EMPTY,
        ownerKind: null,
        ownerEpoch: 0,
        handSource: null,
        controllerSource: null,
        handPresent: false,
        controllerPresent: false,
        controllerPhysicalState: CONTROLLER_PHYSICAL_STATE.UNKNOWN,
        controllerPhysicalStateAtMs: 0,
        lastHandIntentAtMs: 0,
        lastControllerIntentAtMs: 0,
        lastControllerTranslationMeters: 0,
        lastControllerAngularRadians: 0,
        lastControllerStickMagnitude: 0,
        transitionCount: 0,
        transitionAtMs: 0,
        lastReason: "init",
    };
}

/**
 * PASS69.498 — persistent per-side limb ownership registry.
 *
 * Left and right remain fully independent. Presence is observation only: a
 * same-side controller can remain connected while the hand owns interaction,
 * and a tracked hand can remain present while the controller owns interaction.
 * Ownership changes only on source loss or the existing physical controller/hand
 * relationship. A held/acquiring controller owns that side; a released controller
 * yields immediately to an already-present optical hand. Motion/pinch observations
 * are activity telemetry only and cannot create a competing ownership policy.
 */
export class XRInputSourceRegistry {
    constructor() {
        this.left = createLane(SIDE_LEFT);
        this.right = createLane(SIDE_RIGHT);
        this.activity = new Map();
        this.revision = 0;
        this.lastUpdatedAtMs = 0;
        // PASS69.500 — one reusable observation buffer for session-level
        // physical-source reconciliation. Controllers remain sourced from the
        // existing inputSources transport; trackedSources contributes only
        // additional articulated-hand presence until JAM owns an equivalent
        // tracked-controller bridge.
        this.sessionSourceScratch = [];
        this.sessionSourceSeen = new Set();
    }

    getLane(handedness) {
        return handedness === SIDE_LEFT ? this.left : handedness === SIDE_RIGHT ? this.right : null;
    }

    getRevision() {
        return this.revision;
    }

    getOwnerEpoch(handedness) {
        return Number(this.getLane(handedness)?.ownerEpoch ?? 0);
    }

    updateFromSession(session, nowMs = performance.now()) {
        const sources = this.sessionSourceScratch;
        const seen = this.sessionSourceSeen;
        sources.length = 0;
        seen.clear();

        const inputSources = session?.inputSources;
        if (inputSources) {
            for (const source of inputSources) {
                if (!source || seen.has(source))
                    continue;
                seen.add(source);
                sources.push(source);
            }
        }

        const trackedSources = session?.trackedSources;
        if (trackedSources) {
            if (typeof trackedSources[Symbol.iterator] === "function") {
                for (const source of trackedSources) {
                    if (!source?.hand || seen.has(source))
                        continue;
                    seen.add(source);
                    sources.push(source);
                }
            }
            else {
                const length = Number(trackedSources.length) || 0;
                for (let i = 0; i < length; i++) {
                    const source = trackedSources[i];
                    if (!source?.hand || seen.has(source))
                        continue;
                    seen.add(source);
                    sources.push(source);
                }
            }
        }

        this.updateFromSources(sources, nowMs);
    }

    updateFromSources(sources, nowMs = performance.now()) {
        let leftHand = null;
        let rightHand = null;
        let leftController = null;
        let rightController = null;

        for (const source of sources ?? []) {
            const side = normalizedSide(source?.handedness);
            if (!side)
                continue;
            if (source?.hand) {
                if (side === SIDE_LEFT)
                    leftHand ??= source;
                else
                    rightHand ??= source;
            }
            else {
                if (side === SIDE_LEFT)
                    leftController ??= source;
                else
                    rightController ??= source;
            }
        }

        this.commitPresence(this.left, leftHand, leftController, nowMs);
        this.commitPresence(this.right, rightHand, rightController, nowMs);
        this.lastUpdatedAtMs = nowMs;
    }

    commitPresence(lane, handSource, controllerSource, nowMs) {
        const previousHandSource = lane.handSource;
        const previousControllerSource = lane.controllerSource;
        const previousHandPresent = lane.handPresent;
        const previousControllerPresent = lane.controllerPresent;

        lane.handSource = handSource ?? null;
        lane.controllerSource = controllerSource ?? null;
        lane.handPresent = !!handSource;
        lane.controllerPresent = !!controllerSource;

        const handSourceChanged = previousHandSource !== lane.handSource;
        const controllerSourceChanged = previousControllerSource !== lane.controllerSource;
        const presenceChanged = previousHandPresent !== lane.handPresent
            || previousControllerPresent !== lane.controllerPresent;

        // Source loss is authoritative and deterministic. If the current owner
        // disappears, immediately fall through to the other physically present
        // source without involving opposite-side state.
        if (lane.ownerKind === KIND_CONTROLLER && !lane.controllerPresent) {
            this.commitOwnership(lane, lane.handPresent ? KIND_HAND : null, "controller-source-lost", nowMs);
        }
        else if (lane.ownerKind === KIND_HAND && !lane.handPresent) {
            this.commitOwnership(lane, lane.controllerPresent ? KIND_CONTROLLER : null, "hand-source-lost", nowMs);
        }
        else if (!lane.ownerKind) {
            // Cold-start compatibility: if both sources are exposed before the
            // physical relationship is classified, begin controller-owned. The
            // relationship-aware handoff below will release the side only after
            // the existing grasp classifier reaches a released state.
            const initialOwner = lane.controllerPresent
                ? KIND_CONTROLLER
                : lane.handPresent
                    ? KIND_HAND
                    : null;
            this.commitOwnership(lane, initialOwner, "initial-source-resolution", nowMs);
        }
        else {
            // A rebound WebXR object for the active owner must invalidate stale
            // pressed/pinch state even though semantic owner kind did not change.
            const activeSourceRebound = (lane.ownerKind === KIND_CONTROLLER && controllerSourceChanged && lane.controllerPresent)
                || (lane.ownerKind === KIND_HAND && handSourceChanged && lane.handPresent);
            if (activeSourceRebound)
                this.bumpOwnerEpoch(lane, "active-source-object-rebind", nowMs);
        }

        if (!lane.controllerPresent) {
            lane.controllerPhysicalState = CONTROLLER_PHYSICAL_STATE.UNKNOWN;
            lane.controllerPhysicalStateAtMs = nowMs;
            lane.lastControllerTranslationMeters = 0;
            lane.lastControllerAngularRadians = 0;
            lane.lastControllerStickMagnitude = 0;
        }

        if (presenceChanged || handSourceChanged || controllerSourceChanged) {
            this.revision += 1;
            lane.transitionAtMs = nowMs;
            lane.lastReason = lane.lastReason === "init" ? "source-presence-change" : lane.lastReason;
        }
    }

    bumpOwnerEpoch(lane, reason, nowMs) {
        lane.ownerEpoch += 1;
        lane.transitionCount += 1;
        lane.transitionAtMs = nowMs;
        lane.lastReason = reason;
        this.revision += 1;
    }

    commitOwnership(lane, nextOwnerKind, reason, nowMs) {
        const normalizedOwner = nextOwnerKind === KIND_HAND || nextOwnerKind === KIND_CONTROLLER
            ? nextOwnerKind
            : null;
        if (lane.ownerKind === normalizedOwner) {
            lane.phase = phaseForOwner(normalizedOwner);
            return false;
        }
        lane.ownerKind = normalizedOwner;
        lane.phase = phaseForOwner(normalizedOwner);
        lane.ownerEpoch += 1;
        lane.transitionCount += 1;
        lane.transitionAtMs = nowMs;
        lane.lastReason = reason;
        if (normalizedOwner !== KIND_CONTROLLER) {
        }
        this.revision += 1;
        return true;
    }

    requestOwnership(handedness, nextOwnerKind, reason = "intent-handoff", nowMs = performance.now()) {
        const lane = this.getLane(handedness);
        if (!lane)
            return false;
        if (nextOwnerKind === KIND_HAND && !lane.handPresent)
            return false;
        if (nextOwnerKind === KIND_CONTROLLER && !lane.controllerPresent)
            return false;
        return this.commitOwnership(lane, nextOwnerKind, reason, nowMs);
    }

    observeControllerState(handedness, observation = {}, nowMs = performance.now()) {
        const lane = this.getLane(handedness);
        if (!lane || !lane.controllerPresent)
            return false;

        const translationMeters = Math.max(0, Number(observation.translationMeters) || 0);
        const angularRadians = Math.max(0, Number(observation.angularRadians) || 0);
        const stickMagnitude = Math.max(0, Number(observation.stickMagnitude) || 0);
        const buttonsActive = observation.buttonsActive === true;
        lane.lastControllerTranslationMeters = translationMeters;
        lane.lastControllerAngularRadians = angularRadians;
        lane.lastControllerStickMagnitude = stickMagnitude;

        const controllerActivity = buttonsActive
            || stickMagnitude > 0
            || translationMeters > 0
            || angularRadians > 0;
        if (controllerActivity) {
            lane.lastControllerIntentAtMs = nowMs;
            this.noteActivity(handedness, KIND_CONTROLLER, nowMs);
        }
        return false;
    }

    observeControllerPhysicalState(handedness, physicalState = CONTROLLER_PHYSICAL_STATE.UNKNOWN, nowMs = performance.now()) {
        const lane = this.getLane(handedness);
        if (!lane)
            return false;
        const normalized = normalizeControllerPhysicalState(physicalState);
        const changed = lane.controllerPhysicalState !== normalized;
        if (changed) {
            lane.controllerPhysicalState = normalized;
            lane.controllerPhysicalStateAtMs = nowMs;
        }

        const targetOwner = OWNER_TARGET_BY_CONTROLLER_PHYSICAL_STATE[normalized] ?? null;
        const targetPresent = targetOwner === KIND_HAND
            ? lane.handPresent
            : targetOwner === KIND_CONTROLLER
                ? lane.controllerPresent
                : false;
        if (targetOwner && targetPresent && lane.ownerKind !== targetOwner)
            return this.commitOwnership(lane, targetOwner, `physical-${normalized}-${targetOwner}-owner`, nowMs);
        if (changed)
            this.revision += 1;
        return false;
    }

    observeHandState(handedness, observation = {}, nowMs = performance.now()) {
        const lane = this.getLane(handedness);
        if (!lane || !lane.handPresent)
            return false;
        const distanceRayIntentEligible = observation.distanceRayIntentEligible === true;
        const distanceRayIntent = distanceRayIntentEligible
            && (observation.pinchJustStarted === true || observation.runtimeSelectStarted === true);
        const meaningfulIntent = observation.meaningfulMovement === true
            || distanceRayIntent
            || observation.directTouchIntent === true
            || observation.grabIntent === true;
        if (!meaningfulIntent)
            return false;
        lane.lastHandIntentAtMs = nowMs;
        this.noteActivity(handedness, KIND_HAND, nowMs);
        return false;
    }

    isHandActive(handedness) {
        return this.getLane(handedness)?.ownerKind === KIND_HAND;
    }

    isControllerActive(handedness) {
        return this.getLane(handedness)?.ownerKind === KIND_CONTROLLER;
    }

    getActiveSource(handedness) {
        const lane = this.getLane(handedness);
        if (!lane)
            return null;
        return lane.ownerKind === KIND_CONTROLLER
            ? lane.controllerSource
            : lane.ownerKind === KIND_HAND
                ? lane.handSource
                : null;
    }

    getActiveSourceId(handedness) {
        const lane = this.getLane(handedness);
        return lane?.ownerKind ? sourceKey(lane.ownerKind, lane.handedness) : null;
    }

    noteActivity(handedness, kind, nowMs = performance.now()) {
        const side = normalizedSide(handedness);
        if (!side || (kind !== KIND_CONTROLLER && kind !== KIND_HAND))
            return;
        const key = sourceKey(kind, side);
        const existing = this.activity.get(key);
        if (existing) {
            existing.lastActiveAt = nowMs;
            return;
        }
        this.activity.set(key, { kind, handedness: side, lastActiveAt: nowMs });
    }

    getDiagnostics() {
        // Preserve the existing diagnostics API shape for downstream developer UI.
        return Array.from(this.activity.values());
    }

    getLaneDiagnostics() {
        const summarize = (lane) => ({
            handedness: lane.handedness,
            phase: lane.phase,
            ownerKind: lane.ownerKind,
            ownerEpoch: lane.ownerEpoch,
            handPresent: lane.handPresent,
            controllerPresent: lane.controllerPresent,
            controllerPhysicalState: lane.controllerPhysicalState,
            controllerPhysicalStateAtMs: lane.controllerPhysicalStateAtMs,
            lastHandIntentAtMs: lane.lastHandIntentAtMs,
            lastControllerIntentAtMs: lane.lastControllerIntentAtMs,
            lastControllerTranslationMeters: lane.lastControllerTranslationMeters,
            lastControllerAngularRadians: lane.lastControllerAngularRadians,
            lastControllerStickMagnitude: lane.lastControllerStickMagnitude,
            transitionCount: lane.transitionCount,
            transitionAtMs: lane.transitionAtMs,
            lastReason: lane.lastReason,
        });
        return {
            revision: this.revision,
            lastUpdatedAtMs: this.lastUpdatedAtMs,
            lanes: [summarize(this.left), summarize(this.right)],
        };
    }

    reset() {
        this.left = createLane(SIDE_LEFT);
        this.right = createLane(SIDE_RIGHT);
        this.activity.clear();
        this.revision += 1;
        this.lastUpdatedAtMs = 0;
    }
}
