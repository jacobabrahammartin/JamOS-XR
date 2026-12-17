// @ts-nocheck
// PASS69.426 — browser adapter for deterministic Spatial Card Rail voice typing.
// Workflow decisions live in SpatialCardRailVoiceStateMachine; this adapter owns
// SpeechRecognition objects and converts callbacks to typed events/effects.

import { normalizeSpatialCardSearchText } from "./SpatialCardRailSearchResolver.js";
import {
    SPATIAL_CARD_RAIL_VOICE_EFFECT,
    SPATIAL_CARD_RAIL_VOICE_EVENT,
    SPATIAL_CARD_RAIL_VOICE_STATE,
    SPATIAL_CARD_RAIL_VOICE_STRATEGY_SPEC,
    SpatialCardRailVoiceStateMachine,
} from "./SpatialCardRailVoiceStateMachine.js";

// Kept as the public processing vocabulary used by keyboard diagnostics/UI.
export const SPATIAL_CARD_RAIL_VOICE_PROCESSING = Object.freeze({
    REMOTE_OR_UA: "remote-or-user-agent",
    LOCAL: "local",
});
export { SPATIAL_CARD_RAIL_VOICE_STATE } from "./SpatialCardRailVoiceStateMachine.js";

const DEFAULT_LANGUAGE = "en-US";
const DEFAULT_QUALITY_FLOOR = "command";
const DEFAULT_PHRASE_BOOST = 4.0;
const MAX_PHRASE_HINTS = 64;

function normalizeTranscript(value) {
    return String(value ?? "").replace(/\s+/g, " ").trim();
}

function resolveRecognitionCtor(scope) {
    return scope?.SpeechRecognition || scope?.webkitSpeechRecognition || null;
}

function resolvePhraseCtor(scope) {
    return scope?.SpeechRecognitionPhrase || null;
}

function detectPhraseApiSupport(RecognitionCtor, PhraseCtor) {
    if (!RecognitionCtor || !PhraseCtor)
        return false;
    try {
        const recognition = new RecognitionCtor();
        return "phrases" in recognition && !!recognition.phrases && typeof recognition.phrases.push === "function";
    }
    catch {
        return false;
    }
}

function detectProcessLocallyApiSupport(RecognitionCtor) {
    if (!RecognitionCtor)
        return false;
    try {
        return "processLocally" in new RecognitionCtor();
    }
    catch {
        return false;
    }
}

function resolveLanguage(scope, explicitLanguage) {
    const candidates = [
        explicitLanguage,
        scope?.document?.documentElement?.lang,
        scope?.navigator?.languages?.[0],
        scope?.navigator?.language,
        DEFAULT_LANGUAGE,
    ];
    for (const candidate of candidates) {
        const value = String(candidate ?? "").trim();
        if (value)
            return value;
    }
    return DEFAULT_LANGUAGE;
}

function collapseSpokenLetterRuns(value) {
    const tokens = normalizeTranscript(value).split(" ").filter(Boolean);
    if (tokens.length < 2)
        return tokens.join(" ");
    const out = [];
    for (let index = 0; index < tokens.length;) {
        if (/^[a-z]$/i.test(tokens[index])) {
            let end = index + 1;
            while (end < tokens.length && /^[a-z]$/i.test(tokens[end]))
                end += 1;
            if (end - index >= 2) {
                out.push(tokens.slice(index, end).join(""));
                index = end;
                continue;
            }
        }
        out.push(tokens[index]);
        index += 1;
    }
    return out.join(" ");
}

function buildGeneratedAliases(title) {
    const aliases = new Set();
    const canonical = normalizeTranscript(title);
    if (!canonical)
        return aliases;
    aliases.add(canonical);
    aliases.add(canonical.replace(/(?:\b[A-Za-z]\.){2,}/g, (match) => match.replace(/\./g, " ").replace(/\s+/g, " ").trim()));
    aliases.add(canonical.split(/\s+/g).map((word) => {
        const match = word.match(/^([A-Z][a-z]+)([A-Z]{2,})$/);
        return match ? `${match[1]} ${match[2]}` : word;
    }).join(" "));
    return aliases;
}

function normalizePhraseHints(values = []) {
    const seen = new Set();
    const hints = [];
    for (const value of values) {
        const title = normalizeTranscript(typeof value === "string" ? value : value?.title ?? value?.phrase);
        if (!title)
            continue;
        const key = normalizeSpatialCardSearchText(title);
        if (!key || seen.has(key))
            continue;
        seen.add(key);
        hints.push(title);
        if (hints.length >= MAX_PHRASE_HINTS)
            break;
    }
    return hints;
}

function processingModeForStrategy(strategyId) {
    return SPATIAL_CARD_RAIL_VOICE_STRATEGY_SPEC[strategyId]?.processLocally
        ? SPATIAL_CARD_RAIL_VOICE_PROCESSING.LOCAL
        : SPATIAL_CARD_RAIL_VOICE_PROCESSING.REMOTE_OR_UA;
}

export class SpatialCardRailVoiceInput {
    constructor(options = {}) {
        this.scope = options.scope ?? (typeof window !== "undefined" ? window : null);
        this.RecognitionCtor = resolveRecognitionCtor(this.scope);
        this.PhraseCtor = resolvePhraseCtor(this.scope);
        this.lang = resolveLanguage(this.scope, options.lang);
        this.qualityFloor = String(options.qualityFloor || DEFAULT_QUALITY_FLOOR);
        this.phraseBoost = Math.min(10, Math.max(0, Number(options.phraseBoost) || DEFAULT_PHRASE_BOOST));
        this.onStateChange = options.onStateChange ?? (() => {});
        this.onInterim = options.onInterim ?? (() => {});
        this.onFinal = options.onFinal ?? (() => {});
        this.onPreviewEvent = options.onPreviewEvent ?? (() => {});
        this.onError = options.onError ?? (() => {});
        this.onFeedback = options.onFeedback ?? (() => {});
        this.onBeforeStart = options.onBeforeStart ?? (() => null);
        this.onAfterEnd = options.onAfterEnd ?? (() => {});
        this.machine = new SpatialCardRailVoiceStateMachine({ available: !!this.RecognitionCtor });
        this.attemptSerial = 0;
        this.capabilityProbeSerial = 0;
        this.activeSession = null;
        this.disposed = false;
        this.phraseHints = [];
        this.canonicalByNormalized = new Map();
        this.canonicalByCompact = new Map();
        this.processLocallyApiSupported = detectProcessLocallyApiSupport(this.RecognitionCtor);
        this.onDeviceStatus = this.RecognitionCtor ? "unknown" : "unsupported";
        this.onDeviceProbeSupported = !!this.RecognitionCtor
            && this.processLocallyApiSupported
            && typeof this.RecognitionCtor.available === "function";
        this.onDeviceInstallSupported = !!this.RecognitionCtor && typeof this.RecognitionCtor.install === "function";
        this.onDeviceReady = false;
        this.phraseApiSupported = detectPhraseApiSupport(this.RecognitionCtor, this.PhraseCtor);
        this.lastProcessingMode = SPATIAL_CARD_RAIL_VOICE_PROCESSING.REMOTE_OR_UA;
        this.setPhraseHints(options.phraseHints ?? []);
        this.emitState("constructor");
        this.probeCapabilities();
    }

    get state() {
        return this.machine.getState().kind;
    }

    get errorCode() {
        return this.machine.getState().errorCode ?? null;
    }

    get available() {
        return !!this.RecognitionCtor && !this.disposed;
    }

    get active() {
        return Number.isInteger(this.machine.getState().sessionId);
    }

    get capabilitySnapshot() {
        const state = this.machine.getState();
        return Object.freeze({
            recognition: this.available,
            language: this.lang,
            phraseApiSupported: this.phraseApiSupported,
            phraseHintCount: this.phraseHints.length,
            phraseBoost: this.phraseBoost,
            processLocallyApiSupported: this.processLocallyApiSupported,
            onDeviceProbeSupported: this.onDeviceProbeSupported,
            onDeviceInstallSupported: this.onDeviceInstallSupported,
            onDeviceStatus: this.onDeviceStatus,
            onDeviceReady: this.onDeviceReady,
            qualityFloor: this.qualityFloor,
            processingMode: state.strategyId ? processingModeForStrategy(state.strategyId) : this.lastProcessingMode,
        });
    }

    emitState(reason, detail = {}) {
        const state = this.machine.getState();
        try {
            this.onStateChange({
                state: state.kind,
                available: this.available,
                errorCode: state.errorCode ?? null,
                reason,
                sessionId: state.sessionId ?? null,
                attemptId: state.attemptId ?? null,
                strategyId: state.strategyId ?? null,
                capabilities: this.capabilitySnapshot,
                ...detail,
            });
        }
        catch { }
    }

    dispatch(event, reason = event?.type ?? "event") {
        const before = this.machine.getState();
        const result = this.machine.dispatch(event);
        if (!result.accepted)
            return result;
        this.executeEffects(result.effects, event);
        const after = this.machine.getState();
        const stateIdentityChanged = before.kind !== after.kind
            || before.sessionId !== after.sessionId
            || before.attemptId !== after.attemptId
            || before.strategyId !== after.strategyId
            || before.errorCode !== after.errorCode;
        if (stateIdentityChanged || event.type === SPATIAL_CARD_RAIL_VOICE_EVENT.ATTEMPT_PREPARED)
            this.emitState(reason);
        return result;
    }

    executeEffects(effects, sourceEvent) {
        for (const current of effects) {
            switch (current.type) {
                case SPATIAL_CARD_RAIL_VOICE_EFFECT.BEGIN_SESSION:
                    this.beginSessionEffect(current);
                    break;
                case SPATIAL_CARD_RAIL_VOICE_EFFECT.START_ATTEMPT:
                    this.startAttemptEffect(current);
                    break;
                case SPATIAL_CARD_RAIL_VOICE_EFFECT.PUBLISH_INTERIM:
                    this.publishInterimEffect(current);
                    break;
                case SPATIAL_CARD_RAIL_VOICE_EFFECT.PUBLISH_FINAL:
                    this.publishFinalEffect(current);
                    break;
                case SPATIAL_CARD_RAIL_VOICE_EFFECT.STOP_RECOGNITION:
                    this.stopRecognitionEffect(current);
                    break;
                case SPATIAL_CARD_RAIL_VOICE_EFFECT.ABORT_RECOGNITION:
                    this.abortRecognitionEffect(current);
                    break;
                case SPATIAL_CARD_RAIL_VOICE_EFFECT.FINISH_SESSION:
                    this.finishSessionEffect(current);
                    break;
                case SPATIAL_CARD_RAIL_VOICE_EFFECT.REPORT_ERROR:
                    try { this.onError({ ...current, event: sourceEvent }); } catch { }
                    break;
                case SPATIAL_CARD_RAIL_VOICE_EFFECT.FEEDBACK:
                    this.emitFeedback(current.kind, current.sessionId);
                    break;
                case SPATIAL_CARD_RAIL_VOICE_EFFECT.PRESERVE_STARTING:
                    break;
                default:
                    break;
            }
        }
    }

    setLanguage(language) {
        const next = resolveLanguage(this.scope, language);
        if (!next || next === this.lang)
            return false;
        this.lang = next;
        this.onDeviceStatus = this.onDeviceProbeSupported ? "unknown" : "unsupported";
        this.onDeviceReady = false;
        this.emitState("language-changed");
        this.probeCapabilities();
        return true;
    }

    setPhraseHints(values = []) {
        this.phraseHints = normalizePhraseHints(values);
        this.canonicalByNormalized.clear();
        this.canonicalByCompact.clear();
        for (const title of this.phraseHints) {
            for (const alias of buildGeneratedAliases(title)) {
                const key = normalizeSpatialCardSearchText(collapseSpokenLetterRuns(alias));
                if (key && !this.canonicalByNormalized.has(key))
                    this.canonicalByNormalized.set(key, title);
                const compact = key.replace(/\s+/g, "");
                if (compact && !this.canonicalByCompact.has(compact))
                    this.canonicalByCompact.set(compact, title);
            }
        }
        if (!this.disposed)
            this.emitState("phrase-hints-updated");
        return this.phraseHints.length;
    }

    canonicalizeTranscript(value) {
        const collapsed = collapseSpokenLetterRuns(value);
        const key = normalizeSpatialCardSearchText(collapsed);
        const exact = this.canonicalByNormalized.get(key);
        if (exact)
            return exact;
        const compact = key.replace(/\s+/g, "");
        return this.canonicalByCompact.get(compact) ?? collapsed;
    }

    probeCapabilities() {
        if (!this.available || !this.onDeviceProbeSupported) {
            this.onDeviceStatus = this.available ? "unsupported" : "unavailable";
            this.onDeviceReady = false;
            this.emitState("capability-probe-unavailable");
            return Promise.resolve(this.onDeviceStatus);
        }
        const serial = ++this.capabilityProbeSerial;
        const options = { langs: [this.lang], processLocally: true, quality: this.qualityFloor };
        let probe;
        try {
            probe = this.RecognitionCtor.available(options);
        }
        catch (error) {
            this.onDeviceStatus = "probe-error";
            this.onDeviceReady = false;
            this.emitState("capability-probe-threw", { capabilityError: String(error?.name || "error") });
            return Promise.resolve(this.onDeviceStatus);
        }
        return Promise.resolve(probe)
            .then((status) => {
                if (this.disposed || serial !== this.capabilityProbeSerial)
                    return this.onDeviceStatus;
                const next = String(status || "unavailable");
                this.onDeviceStatus = next;
                this.onDeviceReady = next === "available" && this.processLocallyApiSupported;
                this.emitState("capability-probe-complete");
                return next;
            })
            .catch((error) => {
                if (this.disposed || serial !== this.capabilityProbeSerial)
                    return this.onDeviceStatus;
                this.onDeviceStatus = "probe-error";
                this.onDeviceReady = false;
                this.emitState("capability-probe-failed", { capabilityError: String(error?.name || "error") });
                return this.onDeviceStatus;
            });
    }

    start(meta = {}) {
        if (!this.available)
            return false;
        if (this.onDeviceProbeSupported && !this.onDeviceReady)
            this.probeCapabilities();
        const result = this.dispatch({
            type: SPATIAL_CARD_RAIL_VOICE_EVENT.MIC_ACTIVATE,
            preferLocal: this.onDeviceReady,
            usePhrases: this.phraseApiSupported && this.phraseHints.length > 0,
            sourceQueryRevision: Number(meta?.queryRevision) || 0,
            meta,
        }, "start-requested");
        return result.accepted;
    }

    beginSessionEffect(effect) {
        const session = {
            id: effect.sessionId,
            meta: effect.meta ?? {},
            audioToken: null,
            lastInterim: "",
            finalTranscript: "",
            activeAttempt: null,
            retryReasons: [],
        };
        this.activeSession = session;
        try { session.audioToken = this.onBeforeStart({ sessionId: session.id, meta: session.meta }) ?? null; } catch { }
        try {
            this.onPreviewEvent({
                type: "preview-begin",
                sessionId: session.id,
                attemptId: null,
                sourceQueryRevision: Number(session.meta?.queryRevision) || 0,
            });
        }
        catch { }
    }

    startAttemptEffect(effect) {
        const session = this.activeSession;
        if (!session || session.id !== effect.sessionId)
            return;
        const strategy = SPATIAL_CARD_RAIL_VOICE_STRATEGY_SPEC[effect.strategyId];
        if (!strategy) {
            this.dispatch({
                type: SPATIAL_CARD_RAIL_VOICE_EVENT.RECOGNITION_ERROR,
                sessionId: session.id,
                attemptId: this.machine.getState().attemptId,
                code: "strategy-unavailable",
            }, "strategy-unavailable");
            return;
        }
        if (effect.reason !== "initial-attempt")
            session.retryReasons.push(effect.reason);

        let recognition;
        try {
            recognition = new this.RecognitionCtor();
        }
        catch (error) {
            // No attempt exists yet; finish the session deterministically as an adapter failure.
            try { this.onError({ code: "constructor", error, sessionId: session.id, attemptId: null, recoverable: false }); } catch { }
            this.abort("constructor-failed");
            return;
        }

        const attempt = {
            id: ++this.attemptSerial,
            recognition,
            strategyId: effect.strategyId,
            strategy,
            phrasesApplied: 0,
        };
        this.detachAttempt(session.activeAttempt, { abort: true });
        session.activeAttempt = attempt;
        this.lastProcessingMode = processingModeForStrategy(effect.strategyId);
        const prepared = this.dispatch({
            type: SPATIAL_CARD_RAIL_VOICE_EVENT.ATTEMPT_PREPARED,
            sessionId: session.id,
            attemptId: attempt.id,
            strategyId: effect.strategyId,
        }, `recognition-attempt:${effect.reason}`);
        if (!prepared.accepted)
            return;

        recognition.lang = this.lang;
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;
        if ("processLocally" in recognition) {
            try { recognition.processLocally = strategy.processLocally === true; } catch { }
        }
        if (strategy.phrases)
            attempt.phrasesApplied = this.applyPhraseHints(recognition);

        recognition.onstart = () => {
            if (!this.isCurrentAttempt(session, attempt))
                return;
            this.dispatch({
                type: SPATIAL_CARD_RAIL_VOICE_EVENT.RECOGNITION_STARTED,
                sessionId: session.id,
                attemptId: attempt.id,
            }, "recognition-started");
        };

        recognition.onresult = (event) => {
            if (!this.isCurrentAttempt(session, attempt) || this.state !== SPATIAL_CARD_RAIL_VOICE_STATE.LISTENING)
                return;
            let interim = "";
            let finalDelta = "";
            const startIndex = Math.max(0, Number(event?.resultIndex) || 0);
            const results = event?.results ?? [];
            for (let index = startIndex; index < results.length; index += 1) {
                const result = results[index];
                const transcript = normalizeTranscript(result?.[0]?.transcript);
                if (!transcript)
                    continue;
                if (result.isFinal)
                    finalDelta = normalizeTranscript(`${finalDelta} ${transcript}`);
                else
                    interim = normalizeTranscript(`${interim} ${transcript}`);
            }
            if (finalDelta)
                session.finalTranscript = normalizeTranscript(`${session.finalTranscript} ${finalDelta}`);
            const preview = this.canonicalizeTranscript(normalizeTranscript(`${session.finalTranscript} ${interim}`));
            if (preview && preview !== session.lastInterim) {
                session.lastInterim = preview;
                this.dispatch({
                    type: SPATIAL_CARD_RAIL_VOICE_EVENT.INTERIM_RESULT,
                    sessionId: session.id,
                    attemptId: attempt.id,
                    transcript: preview,
                }, "interim-result");
            }
            if (session.finalTranscript) {
                const finalTranscript = this.canonicalizeTranscript(session.finalTranscript);
                session.finalTranscript = finalTranscript;
                this.dispatch({
                    type: SPATIAL_CARD_RAIL_VOICE_EVENT.FINAL_RESULT,
                    sessionId: session.id,
                    attemptId: attempt.id,
                    transcript: finalTranscript,
                }, "final-result");
            }
        };

        recognition.onnomatch = () => {
            if (!this.isCurrentAttempt(session, attempt))
                return;
            this.dispatch({
                type: SPATIAL_CARD_RAIL_VOICE_EVENT.RECOGNITION_NO_MATCH,
                sessionId: session.id,
                attemptId: attempt.id,
            }, "recognition-no-match");
        };

        recognition.onerror = (event) => {
            if (!this.isCurrentAttempt(session, attempt))
                return;
            this.dispatch({
                type: SPATIAL_CARD_RAIL_VOICE_EVENT.RECOGNITION_ERROR,
                sessionId: session.id,
                attemptId: attempt.id,
                code: String(event?.error || "recognition-error"),
                event,
            }, `recognition-error:${String(event?.error || "recognition-error")}`);
        };

        recognition.onend = () => {
            if (!this.isCurrentAttempt(session, attempt))
                return;
            this.dispatch({
                type: SPATIAL_CARD_RAIL_VOICE_EVENT.RECOGNITION_END,
                sessionId: session.id,
                attemptId: attempt.id,
            }, "recognition-end");
        };

        try {
            this.emitState(`recognition-attempt:${effect.reason}`, {
                attemptStrategy: effect.strategyId,
                processingMode: this.lastProcessingMode,
                phrasesApplied: attempt.phrasesApplied,
            });
            recognition.start();
        }
        catch (error) {
            this.dispatch({
                type: SPATIAL_CARD_RAIL_VOICE_EVENT.RECOGNITION_ERROR,
                sessionId: session.id,
                attemptId: attempt.id,
                code: "start-failed",
                error,
            }, "start-failed");
        }
    }

    publishInterimEffect(effect) {
        const session = this.activeSession;
        if (!session || session.id !== effect.sessionId)
            return;
        try {
            const detail = {
                sessionId: effect.sessionId,
                attemptId: effect.attemptId,
                final: false,
                processingMode: this.lastProcessingMode,
            };
            this.onInterim(effect.transcript, detail);
            this.onPreviewEvent({ type: "preview-interim", transcript: effect.transcript, ...detail });
        }
        catch { }
    }

    publishFinalEffect(effect) {
        const session = this.activeSession;
        if (!session || session.id !== effect.sessionId)
            return;
        session.finalTranscript = effect.transcript;
        try {
            const detail = {
                sessionId: effect.sessionId,
                attemptId: effect.attemptId,
                final: true,
                processingMode: this.lastProcessingMode,
            };
            this.onFinal(effect.transcript, detail);
            this.onPreviewEvent({ type: "preview-final", transcript: effect.transcript, ...detail });
        }
        catch { }
    }

    stopRecognitionEffect(effect) {
        const session = this.activeSession;
        const attempt = session?.activeAttempt;
        if (!session || session.id !== effect.sessionId || !attempt || attempt.id !== effect.attemptId)
            return;
        try { attempt.recognition.stop(); }
        catch { this.abort(`${effect.reason || "stop"}:stop-failed`); }
    }

    abortRecognitionEffect(effect) {
        const session = this.activeSession;
        const attempt = session?.activeAttempt;
        if (!session || session.id !== effect.sessionId || !attempt)
            return;
        if (effect.attemptId != null && attempt.id !== effect.attemptId)
            return;
        this.detachAttempt(attempt, { abort: true });
        if (session.activeAttempt === attempt)
            session.activeAttempt = null;
    }

    finishSessionEffect(effect) {
        const session = this.activeSession;
        if (!session || session.id !== effect.sessionId)
            return;
        const attempt = session.activeAttempt;
        this.detachAttempt(attempt, { abort: false });
        session.activeAttempt = null;
        this.activeSession = null;
        if (effect.outcome !== "final") {
            try {
                this.onPreviewEvent({
                    type: "preview-cancel",
                    sessionId: session.id,
                    attemptId: effect.attemptId ?? null,
                    outcome: effect.outcome,
                    reason: effect.reason,
                });
            }
            catch { }
        }
        try {
            this.onAfterEnd({
                sessionId: session.id,
                reason: effect.reason,
                outcome: effect.outcome,
                errorCode: effect.errorCode ?? null,
                meta: session.meta,
                audioToken: session.audioToken,
                finalTranscript: session.finalTranscript,
                lastInterim: session.lastInterim,
                retries: Object.freeze(session.retryReasons.slice()),
                processingMode: this.lastProcessingMode,
            });
        }
        catch { }
    }

    applyPhraseHints(recognition) {
        if (!this.PhraseCtor || !this.phraseHints.length || !("phrases" in recognition))
            return 0;
        let count = 0;
        try {
            const target = recognition.phrases;
            if (!target || typeof target.push !== "function")
                return 0;
            for (const title of this.phraseHints) {
                target.push(new this.PhraseCtor(title, this.phraseBoost));
                count += 1;
            }
        }
        catch {
            return 0;
        }
        return count;
    }

    emitFeedback(kind, sessionId) {
        const session = this.activeSession;
        try {
            this.onFeedback({
                kind,
                sessionId: Number(sessionId) || session?.id || null,
                meta: session?.meta ?? null,
                processingMode: this.lastProcessingMode,
            });
        }
        catch { }
    }

    stop(reason = "user-stop") {
        const state = this.machine.getState();
        if (!Number.isInteger(state.sessionId))
            return false;
        return this.dispatch({
            type: SPATIAL_CARD_RAIL_VOICE_EVENT.STOP_REQUESTED,
            sessionId: state.sessionId,
            attemptId: state.attemptId ?? null,
            reason,
        }, reason).accepted;
    }

    abort(reason = "abort") {
        const state = this.machine.getState();
        if (!Number.isInteger(state.sessionId))
            return false;
        return this.dispatch({
            type: SPATIAL_CARD_RAIL_VOICE_EVENT.ABORT_REQUESTED,
            sessionId: state.sessionId,
            attemptId: state.attemptId ?? null,
            reason,
        }, reason).accepted;
    }

    toggle(meta = {}) {
        if (!this.available)
            return false;
        return this.active ? this.stop("mic-toggle-stop") : this.start(meta);
    }

    handleXRVisibilityInterruption(reason = "xr-visibility-interrupted") {
        const state = this.machine.getState();
        if (!Number.isInteger(state.sessionId))
            return false;
        const result = this.dispatch({
            type: SPATIAL_CARD_RAIL_VOICE_EVENT.XR_INTERRUPTED,
            sessionId: state.sessionId,
            attemptId: state.attemptId ?? null,
            reason,
        }, reason);
        if (result.effects.some((entry) => entry.type === SPATIAL_CARD_RAIL_VOICE_EFFECT.PRESERVE_STARTING))
            return "preserved-starting-permission-transaction";
        return result.accepted;
    }

    isCurrentAttempt(session, attempt) {
        const state = this.machine.getState();
        return !!session
            && !!attempt
            && this.activeSession === session
            && session.id === state.sessionId
            && session.activeAttempt === attempt
            && attempt.id === state.attemptId;
    }

    detachAttempt(attempt, options = {}) {
        if (!attempt)
            return;
        try {
            attempt.recognition.onstart = null;
            attempt.recognition.onresult = null;
            attempt.recognition.onnomatch = null;
            attempt.recognition.onerror = null;
            attempt.recognition.onend = null;
            if (options.abort === true)
                attempt.recognition.abort();
        }
        catch { }
    }

    getDiagnostics() {
        const state = this.machine.getState();
        return {
            available: this.available,
            state: state.kind,
            errorCode: state.errorCode ?? null,
            activeSessionId: state.sessionId ?? null,
            activeAttemptId: state.attemptId ?? null,
            activeAttemptStrategy: state.strategyId ?? null,
            continuous: false,
            interimResults: true,
            lang: this.lang,
            capabilities: this.capabilitySnapshot,
            policy: "pass69.426-tagged-voice-transaction-legal-transition-table-bounded-fallback-no-idle-polling",
        };
    }

    dispose() {
        if (this.disposed)
            return;
        this.dispatch({ type: SPATIAL_CARD_RAIL_VOICE_EVENT.DISPOSE }, "dispose");
        this.disposed = true;
        this.capabilityProbeSerial += 1;
        this.RecognitionCtor = null;
        this.PhraseCtor = null;
        this.emitState("dispose");
    }
}
