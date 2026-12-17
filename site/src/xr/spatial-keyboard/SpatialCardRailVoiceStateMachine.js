// @ts-nocheck
// PASS69.426 — pure tagged transaction machine for Spatial Card Rail voice input.
// No SpeechRecognition objects, no DOM, no Three.js, no route/search authority.

export const SPATIAL_CARD_RAIL_VOICE_STATE = Object.freeze({
    UNAVAILABLE: "unavailable",
    IDLE: "idle",
    STARTING: "starting",
    LISTENING: "listening",
    FINALIZING: "finalizing",
    ERROR: "error",
});

export const SPATIAL_CARD_RAIL_VOICE_EVENT = Object.freeze({
    MIC_ACTIVATE: "mic-activate",
    ATTEMPT_PREPARED: "attempt-prepared",
    RECOGNITION_STARTED: "recognition-started",
    INTERIM_RESULT: "interim-result",
    FINAL_RESULT: "final-result",
    RECOGNITION_END: "recognition-end",
    RECOGNITION_NO_MATCH: "recognition-no-match",
    RECOGNITION_ERROR: "recognition-error",
    STOP_REQUESTED: "stop-requested",
    ABORT_REQUESTED: "abort-requested",
    XR_INTERRUPTED: "xr-interrupted",
    DISPOSE: "dispose",
});

export const SPATIAL_CARD_RAIL_VOICE_EFFECT = Object.freeze({
    BEGIN_SESSION: "begin-session",
    START_ATTEMPT: "start-attempt",
    PUBLISH_INTERIM: "publish-interim",
    PUBLISH_FINAL: "publish-final",
    STOP_RECOGNITION: "stop-recognition",
    ABORT_RECOGNITION: "abort-recognition",
    FINISH_SESSION: "finish-session",
    REPORT_ERROR: "report-error",
    FEEDBACK: "feedback",
    PRESERVE_STARTING: "preserve-starting",
});

export const SPATIAL_CARD_RAIL_VOICE_STRATEGY = Object.freeze({
    LOCAL_PHRASES: "local-phrases",
    LOCAL_PLAIN: "local-plain",
    REMOTE_PHRASES: "remote-phrases",
    REMOTE_PLAIN: "remote-plain",
});

export const SPATIAL_CARD_RAIL_VOICE_STRATEGY_SPEC = Object.freeze({
    [SPATIAL_CARD_RAIL_VOICE_STRATEGY.LOCAL_PHRASES]: Object.freeze({ processLocally: true, phrases: true }),
    [SPATIAL_CARD_RAIL_VOICE_STRATEGY.LOCAL_PLAIN]: Object.freeze({ processLocally: true, phrases: false }),
    [SPATIAL_CARD_RAIL_VOICE_STRATEGY.REMOTE_PHRASES]: Object.freeze({ processLocally: false, phrases: true }),
    [SPATIAL_CARD_RAIL_VOICE_STRATEGY.REMOTE_PLAIN]: Object.freeze({ processLocally: false, phrases: false }),
});

const INITIAL_STRATEGY = Object.freeze({
    "local:phrases": SPATIAL_CARD_RAIL_VOICE_STRATEGY.LOCAL_PHRASES,
    "local:plain": SPATIAL_CARD_RAIL_VOICE_STRATEGY.LOCAL_PLAIN,
    "remote:phrases": SPATIAL_CARD_RAIL_VOICE_STRATEGY.REMOTE_PHRASES,
    "remote:plain": SPATIAL_CARD_RAIL_VOICE_STRATEGY.REMOTE_PLAIN,
});

export const SPATIAL_CARD_RAIL_VOICE_FALLBACK = Object.freeze({
    [SPATIAL_CARD_RAIL_VOICE_STRATEGY.LOCAL_PHRASES]: Object.freeze({
        "phrases-not-supported": SPATIAL_CARD_RAIL_VOICE_STRATEGY.LOCAL_PLAIN,
        "service-not-allowed": SPATIAL_CARD_RAIL_VOICE_STRATEGY.REMOTE_PHRASES,
        "language-not-supported": SPATIAL_CARD_RAIL_VOICE_STRATEGY.REMOTE_PHRASES,
        "start-failed": SPATIAL_CARD_RAIL_VOICE_STRATEGY.REMOTE_PHRASES,
        network: SPATIAL_CARD_RAIL_VOICE_STRATEGY.REMOTE_PHRASES,
    }),
    [SPATIAL_CARD_RAIL_VOICE_STRATEGY.LOCAL_PLAIN]: Object.freeze({
        "service-not-allowed": SPATIAL_CARD_RAIL_VOICE_STRATEGY.REMOTE_PLAIN,
        "language-not-supported": SPATIAL_CARD_RAIL_VOICE_STRATEGY.REMOTE_PLAIN,
        "start-failed": SPATIAL_CARD_RAIL_VOICE_STRATEGY.REMOTE_PLAIN,
        network: SPATIAL_CARD_RAIL_VOICE_STRATEGY.REMOTE_PLAIN,
    }),
    [SPATIAL_CARD_RAIL_VOICE_STRATEGY.REMOTE_PHRASES]: Object.freeze({
        "phrases-not-supported": SPATIAL_CARD_RAIL_VOICE_STRATEGY.REMOTE_PLAIN,
    }),
    [SPATIAL_CARD_RAIL_VOICE_STRATEGY.REMOTE_PLAIN]: Object.freeze({}),
});

function frozenState(kind, detail = {}) {
    return Object.freeze({ ...detail, kind });
}

function effect(type, detail = {}) {
    return Object.freeze({ type, ...detail });
}

function accepted(nextState, event, effects = []) {
    return Object.freeze({ accepted: true, eventType: event.type, nextState, effects: Object.freeze(effects.slice()), reason: null });
}

function rejected(state, event, reason) {
    return Object.freeze({ accepted: false, eventType: event?.type ?? null, nextState: state, effects: Object.freeze([]), reason });
}

export function resolveInitialSpatialCardRailVoiceStrategy({ preferLocal, usePhrases }) {
    const locality = preferLocal === true ? "local" : "remote";
    const phraseMode = usePhrases === true ? "phrases" : "plain";
    return INITIAL_STRATEGY[`${locality}:${phraseMode}`];
}

export function resolveSpatialCardRailVoiceFallback(strategyId, errorCode) {
    return SPATIAL_CARD_RAIL_VOICE_FALLBACK[strategyId]?.[String(errorCode || "")] ?? null;
}

export function validateSpatialCardRailVoiceFallbackAcyclic() {
    const nodes = Object.values(SPATIAL_CARD_RAIL_VOICE_STRATEGY);
    const visiting = new Set();
    const visited = new Set();
    const visit = (node) => {
        if (visited.has(node))
            return true;
        if (visiting.has(node))
            return false;
        visiting.add(node);
        const nextNodes = new Set(Object.values(SPATIAL_CARD_RAIL_VOICE_FALLBACK[node] ?? {}));
        for (const next of nextNodes) {
            if (!visit(next))
                return false;
        }
        visiting.delete(node);
        visited.add(node);
        return true;
    };
    return nodes.every(visit);
}

function identityMatches(state, event, requireAttempt = true) {
    if (!Number.isInteger(state.sessionId) || Number(event.sessionId) !== state.sessionId)
        return false;
    if (!requireAttempt)
        return true;
    return Number.isInteger(state.attemptId) && Number(event.attemptId) === state.attemptId;
}

function beginSession(machine, event) {
    const sessionId = machine.nextSessionId();
    const strategyId = resolveInitialSpatialCardRailVoiceStrategy({
        preferLocal: event.preferLocal === true,
        usePhrases: event.usePhrases === true,
    });
    const nextState = frozenState(SPATIAL_CARD_RAIL_VOICE_STATE.STARTING, {
        sessionId,
        attemptId: null,
        strategyId,
        sourceQueryRevision: Number(event.sourceQueryRevision) || 0,
    });
    return accepted(nextState, event, [
        effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.BEGIN_SESSION, { sessionId, meta: event.meta ?? null }),
        effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.START_ATTEMPT, { sessionId, strategyId, reason: "initial-attempt" }),
    ]);
}

function prepareAttempt(machine, event) {
    const state = machine.state;
    if (!identityMatches(state, event, false) || String(event.strategyId || "") !== state.strategyId)
        return rejected(state, event, "stale-attempt-prepared");
    const nextState = frozenState(SPATIAL_CARD_RAIL_VOICE_STATE.STARTING, {
        ...state,
        attemptId: Number(event.attemptId),
    });
    return accepted(nextState, event, []);
}

function recognitionStarted(machine, event) {
    const state = machine.state;
    if (!identityMatches(state, event, true))
        return rejected(state, event, "stale-recognition-started");
    const nextState = frozenState(SPATIAL_CARD_RAIL_VOICE_STATE.LISTENING, { ...state });
    return accepted(nextState, event, [effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.FEEDBACK, { kind: "listening", sessionId: state.sessionId })]);
}

function publishInterim(machine, event) {
    const state = machine.state;
    if (!identityMatches(state, event, true))
        return rejected(state, event, "stale-interim");
    return accepted(state, event, [effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.PUBLISH_INTERIM, {
        sessionId: state.sessionId,
        attemptId: state.attemptId,
        transcript: String(event.transcript ?? ""),
    })]);
}

function publishFinal(machine, event) {
    const state = machine.state;
    if (!identityMatches(state, event, true))
        return rejected(state, event, "stale-final");
    const transcript = String(event.transcript ?? "");
    const nextState = frozenState(SPATIAL_CARD_RAIL_VOICE_STATE.FINALIZING, { ...state, finalTranscript: transcript });
    return accepted(nextState, event, [
        effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.PUBLISH_FINAL, {
            sessionId: state.sessionId,
            attemptId: state.attemptId,
            transcript,
        }),
        effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.FEEDBACK, { kind: "final", sessionId: state.sessionId }),
    ]);
}

function stopListening(machine, event) {
    const state = machine.state;
    if (!identityMatches(state, event, false))
        return rejected(state, event, "stale-stop");
    const nextState = frozenState(SPATIAL_CARD_RAIL_VOICE_STATE.FINALIZING, { ...state });
    return accepted(nextState, event, [effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.STOP_RECOGNITION, {
        sessionId: state.sessionId,
        attemptId: state.attemptId,
        reason: event.reason ?? "stop-requested",
    })]);
}

function finishFromEnd(machine, event) {
    const state = machine.state;
    if (!identityMatches(state, event, true))
        return rejected(state, event, "stale-recognition-end");
    const hadFinal = state.kind === SPATIAL_CARD_RAIL_VOICE_STATE.FINALIZING && !!state.finalTranscript;
    const outcome = hadFinal ? "final" : "cancel";
    const nextState = frozenState(SPATIAL_CARD_RAIL_VOICE_STATE.IDLE);
    return accepted(nextState, event, [
        ...(hadFinal ? [] : [effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.FEEDBACK, { kind: "cancel", sessionId: state.sessionId })]),
        effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.FINISH_SESSION, {
            sessionId: state.sessionId,
            attemptId: state.attemptId,
            outcome,
            reason: hadFinal ? "recognition-ended-final" : "recognition-ended-no-final",
        }),
    ]);
}

function finishNoMatch(machine, event) {
    const state = machine.state;
    if (!identityMatches(state, event, true))
        return rejected(state, event, "stale-no-match");
    const nextState = frozenState(SPATIAL_CARD_RAIL_VOICE_STATE.IDLE);
    return accepted(nextState, event, [
        effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.FEEDBACK, { kind: "cancel", sessionId: state.sessionId }),
        effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.FINISH_SESSION, {
            sessionId: state.sessionId,
            attemptId: state.attemptId,
            outcome: "cancel",
            reason: "recognition-no-match",
        }),
    ]);
}

function resolveRecognitionError(machine, event) {
    const state = machine.state;
    if (!identityMatches(state, event, true))
        return rejected(state, event, "stale-recognition-error");
    const code = String(event.code || "recognition-error");
    if (code === "aborted") {
        const nextState = frozenState(SPATIAL_CARD_RAIL_VOICE_STATE.IDLE);
        return accepted(nextState, event, [effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.FINISH_SESSION, {
            sessionId: state.sessionId,
            attemptId: state.attemptId,
            outcome: "cancel",
            reason: "aborted",
        })]);
    }
    if (code === "no-speech") {
        const nextState = frozenState(SPATIAL_CARD_RAIL_VOICE_STATE.IDLE);
        return accepted(nextState, event, [
            effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.REPORT_ERROR, { code, recoverable: true, sessionId: state.sessionId, attemptId: state.attemptId }),
            effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.FEEDBACK, { kind: "cancel", sessionId: state.sessionId }),
            effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.FINISH_SESSION, {
                sessionId: state.sessionId,
                attemptId: state.attemptId,
                outcome: "cancel",
                reason: "no-speech",
            }),
        ]);
    }
    const fallbackStrategyId = resolveSpatialCardRailVoiceFallback(state.strategyId, code);
    if (fallbackStrategyId) {
        const nextState = frozenState(SPATIAL_CARD_RAIL_VOICE_STATE.STARTING, {
            sessionId: state.sessionId,
            attemptId: null,
            strategyId: fallbackStrategyId,
            sourceQueryRevision: state.sourceQueryRevision,
        });
        return accepted(nextState, event, [
            effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.ABORT_RECOGNITION, { sessionId: state.sessionId, attemptId: state.attemptId, reason: `fallback:${code}` }),
            effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.START_ATTEMPT, { sessionId: state.sessionId, strategyId: fallbackStrategyId, reason: `fallback:${code}` }),
        ]);
    }
    const nextState = frozenState(SPATIAL_CARD_RAIL_VOICE_STATE.ERROR, { errorCode: code });
    return accepted(nextState, event, [
        effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.REPORT_ERROR, { code, recoverable: false, sessionId: state.sessionId, attemptId: state.attemptId }),
        effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.FEEDBACK, { kind: "error", sessionId: state.sessionId }),
        effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.FINISH_SESSION, {
            sessionId: state.sessionId,
            attemptId: state.attemptId,
            outcome: "error",
            reason: `error:${code}`,
            errorCode: code,
        }),
    ]);
}

function abortActive(machine, event) {
    const state = machine.state;
    const sessionId = state.sessionId;
    if (!Number.isInteger(sessionId))
        return rejected(state, event, "no-active-session");
    if (Number.isInteger(event.sessionId) && Number(event.sessionId) !== sessionId)
        return rejected(state, event, "stale-abort");
    const nextState = frozenState(SPATIAL_CARD_RAIL_VOICE_STATE.IDLE);
    return accepted(nextState, event, [
        effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.ABORT_RECOGNITION, { sessionId, attemptId: state.attemptId ?? null, reason: event.reason ?? "abort" }),
        effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.FINISH_SESSION, {
            sessionId,
            attemptId: state.attemptId ?? null,
            outcome: "cancel",
            reason: event.reason ?? "abort",
        }),
    ]);
}

function preserveStarting(machine, event) {
    const state = machine.state;
    if (!identityMatches(state, event, false))
        return rejected(state, event, "stale-xr-interruption");
    return accepted(state, event, [effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.PRESERVE_STARTING, {
        sessionId: state.sessionId,
        reason: event.reason ?? "xr-visibility-interrupted",
    })]);
}

function disposeMachine(machine, event) {
    const state = machine.state;
    const effects = Number.isInteger(state.sessionId)
        ? [
            effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.ABORT_RECOGNITION, { sessionId: state.sessionId, attemptId: state.attemptId ?? null, reason: "dispose" }),
            effect(SPATIAL_CARD_RAIL_VOICE_EFFECT.FINISH_SESSION, { sessionId: state.sessionId, attemptId: state.attemptId ?? null, outcome: "cancel", reason: "dispose" }),
        ]
        : [];
    return accepted(frozenState(SPATIAL_CARD_RAIL_VOICE_STATE.UNAVAILABLE), event, effects);
}

const ABORT_EVENTS = Object.freeze({
    [SPATIAL_CARD_RAIL_VOICE_EVENT.ABORT_REQUESTED]: abortActive,
});

export const SPATIAL_CARD_RAIL_VOICE_TRANSITIONS = Object.freeze({
    [SPATIAL_CARD_RAIL_VOICE_STATE.UNAVAILABLE]: Object.freeze({
        [SPATIAL_CARD_RAIL_VOICE_EVENT.DISPOSE]: disposeMachine,
    }),
    [SPATIAL_CARD_RAIL_VOICE_STATE.IDLE]: Object.freeze({
        [SPATIAL_CARD_RAIL_VOICE_EVENT.MIC_ACTIVATE]: beginSession,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.DISPOSE]: disposeMachine,
    }),
    [SPATIAL_CARD_RAIL_VOICE_STATE.STARTING]: Object.freeze({
        [SPATIAL_CARD_RAIL_VOICE_EVENT.ATTEMPT_PREPARED]: prepareAttempt,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.RECOGNITION_STARTED]: recognitionStarted,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.RECOGNITION_END]: finishFromEnd,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.RECOGNITION_NO_MATCH]: finishNoMatch,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.RECOGNITION_ERROR]: resolveRecognitionError,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.STOP_REQUESTED]: abortActive,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.XR_INTERRUPTED]: preserveStarting,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.DISPOSE]: disposeMachine,
        ...ABORT_EVENTS,
    }),
    [SPATIAL_CARD_RAIL_VOICE_STATE.LISTENING]: Object.freeze({
        [SPATIAL_CARD_RAIL_VOICE_EVENT.INTERIM_RESULT]: publishInterim,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.FINAL_RESULT]: publishFinal,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.RECOGNITION_END]: finishFromEnd,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.RECOGNITION_NO_MATCH]: finishNoMatch,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.RECOGNITION_ERROR]: resolveRecognitionError,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.STOP_REQUESTED]: stopListening,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.XR_INTERRUPTED]: abortActive,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.DISPOSE]: disposeMachine,
        ...ABORT_EVENTS,
    }),
    [SPATIAL_CARD_RAIL_VOICE_STATE.FINALIZING]: Object.freeze({
        [SPATIAL_CARD_RAIL_VOICE_EVENT.RECOGNITION_END]: finishFromEnd,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.RECOGNITION_ERROR]: resolveRecognitionError,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.STOP_REQUESTED]: stopListening,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.XR_INTERRUPTED]: abortActive,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.DISPOSE]: disposeMachine,
        ...ABORT_EVENTS,
    }),
    [SPATIAL_CARD_RAIL_VOICE_STATE.ERROR]: Object.freeze({
        [SPATIAL_CARD_RAIL_VOICE_EVENT.MIC_ACTIVATE]: beginSession,
        [SPATIAL_CARD_RAIL_VOICE_EVENT.DISPOSE]: disposeMachine,
    }),
});

export class SpatialCardRailVoiceStateMachine {
    constructor({ available = true } = {}) {
        this.sessionSerial = 0;
        this.state = frozenState(available ? SPATIAL_CARD_RAIL_VOICE_STATE.IDLE : SPATIAL_CARD_RAIL_VOICE_STATE.UNAVAILABLE);
    }

    nextSessionId() {
        this.sessionSerial += 1;
        return this.sessionSerial;
    }

    dispatch(event = {}) {
        const type = String(event.type || "");
        const reducer = SPATIAL_CARD_RAIL_VOICE_TRANSITIONS[this.state.kind]?.[type];
        if (typeof reducer !== "function")
            return rejected(this.state, event, "illegal-transition");
        const result = reducer(this, Object.freeze({ ...event, type }));
        if (result.accepted)
            this.state = result.nextState;
        return result;
    }

    getState() {
        return this.state;
    }
}
