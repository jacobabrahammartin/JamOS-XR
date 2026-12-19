// #region Voice recognition state and browser diagnostics
export const VOICE_STATE = Object.freeze({
    IDLE: 'idle',
    REQUESTING: 'requesting',
    LISTENING: 'listening',
    PROCESSING: 'processing',
    COMPLETE: 'complete',
    ERROR: 'error',
    UNSUPPORTED: 'unsupported',
});

const ACTIVE_STATES = new Set([VOICE_STATE.REQUESTING, VOICE_STATE.LISTENING, VOICE_STATE.PROCESSING]);
const TIMEOUT = Object.freeze({ START: 45000, LISTEN: 30000, FINISH: 8000 });
const ERROR_TEXT = Object.freeze({
    'not-allowed': 'Microphone access was blocked. Check browser and phone permissions.',
    'service-not-allowed': 'This browser blocked its speech service. Try Chrome or keyboard dictation.',
    'audio-capture': 'No microphone audio was available. Check your microphone or other apps.',
    'network': 'The browser speech service could not connect. Check your connection.',
    'no-speech': 'No speech was detected. Tap the microphone to try again.',
    'aborted': 'Voice recognition was interrupted. Tap the microphone to retry.',
    'language-not-supported': 'The speech service does not support this language.',
    'start-timeout': 'Voice recognition did not start. Check permission or try Chrome.',
    'listen-timeout': 'No completed speech was received. Tap to try again.',
    'finish-timeout': 'The speech service did not finish. Try again or use keyboard dictation.',
    'insecure-context': 'Voice search requires a secure HTTPS page.',
    'unsupported': 'This browser has no speech recognition service. Use keyboard dictation.',
    'start-failed': 'The browser could not start voice recognition. Try Chrome or keyboard dictation.',
    'no-result': 'No speech text was returned. Tap to retry or use keyboard dictation.',
});

function browserRecognition() {
    return globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
}

function classifyStartError(error) {
    const codes = { NotAllowedError: 'not-allowed', SecurityError: 'not-allowed', NotSupportedError: 'unsupported', NotFoundError: 'audio-capture' };
    return codes[error?.name] || 'start-failed';
}
// #endregion

// #region Finite, event-driven voice session
// Each user gesture creates its own browser recognition instance. Retiring that
// instance invalidates every late callback (including an error followed by end).
// No microphone stream is opened separately, no recording is saved, and no
// timer or frame loop runs while voice search is idle.
export class JamOSVoiceSearchSession {
    constructor(options = {}) {
        this.getRecognition = options.getRecognition ?? browserRecognition;
        this.isSecure = options.isSecure ?? (() => globalThis.isSecureContext !== false);
        this.getLanguage = options.getLanguage ?? (() => globalThis.navigator?.language || 'en-US');
        this.onState = options.onState ?? (() => undefined);
        this.onTranscript = options.onTranscript ?? (() => undefined);
        this.schedule = options.schedule ?? ((fn, ms) => globalThis.setTimeout(fn, ms));
        this.unschedule = options.unschedule ?? (id => globalThis.clearTimeout(id));
        this.session = null;
        this.state = VOICE_STATE.IDLE;
        this.error = '';
    }

    setState(state, message = '', error = '') {
        this.state = state;
        this.error = error;
        this.onState(Object.freeze({ state, message, error, active: ACTIVE_STATES.has(state), fallback: state === VOICE_STATE.ERROR || state === VOICE_STATE.UNSUPPORTED }));
    }

    toggle() {
        const actions = {
            [VOICE_STATE.REQUESTING]: () => this.cancel(),
            [VOICE_STATE.LISTENING]: () => this.stop(),
            [VOICE_STATE.PROCESSING]: () => this.cancel(),
        };
        (actions[this.state] ?? (() => this.start()))();
    }

    start() {
        if (this.session)
            return;
        if (!this.isSecure()) {
            this.fail(null, 'insecure-context');
            return;
        }
        const Recognition = this.getRecognition();
        if (typeof Recognition !== 'function') {
            this.fail(null, 'unsupported');
            return;
        }
        let recognition;
        try {
            recognition = new Recognition();
            recognition.continuous = false;
            recognition.interimResults = true;
            recognition.maxAlternatives = 1;
            recognition.lang = this.getLanguage();
        } catch (error) {
            this.fail(null, classifyStartError(error));
            return;
        }

        const session = { recognition, timer: null, draft: '', accepted: '' };
        this.session = session;
        const current = handler => event => {
            if (this.session === session)
                handler(event);
        };
        recognition.onstart = current(() => this.listen(session));
        recognition.onaudiostart = current(() => this.listen(session));
        recognition.onspeechstart = current(() => this.listen(session));
        recognition.onspeechend = current(() => this.processing(session));
        recognition.onaudioend = current(() => this.processing(session));
        recognition.onresult = current(event => this.receive(session, event));
        recognition.onnomatch = current(() => this.fail(session, 'no-result'));
        recognition.onerror = current(event => this.fail(session, event?.error || 'start-failed'));
        recognition.onend = current(() => this.finish(session));

        this.setState(VOICE_STATE.REQUESTING, 'Starting voice search… Allow microphone access if prompted.');
        this.arm(session, TIMEOUT.START, 'start-timeout');
        // Keep start() in the original trusted click stack. Recognition itself
        // requests microphone permission; an extra getUserMedia call would
        // introduce competing audio capture and can lose transient activation.
        try {
            recognition.start();
        } catch (error) {
            this.fail(session, classifyStartError(error));
        }
    }

    listen(session) {
        if (this.state === VOICE_STATE.PROCESSING || session.accepted)
            return;
        this.setState(VOICE_STATE.LISTENING, 'Listening… Speak a JamOS search term.');
        this.arm(session, TIMEOUT.LISTEN, 'listen-timeout');
    }

    processing(session) {
        this.setState(VOICE_STATE.PROCESSING, 'Processing speech…');
        this.arm(session, TIMEOUT.FINISH, 'finish-timeout');
    }

    receive(session, event) {
        const results = Array.from(event?.results ?? []);
        const transcript = result => String(result?.[0]?.transcript ?? '').trim();
        session.draft = results.map(transcript).filter(Boolean).join(' ');
        const finalText = results.filter(result => result?.isFinal).map(transcript).filter(Boolean).join(' ');
        if (finalText && finalText !== session.accepted) {
            session.accepted = finalText;
            this.onTranscript(finalText);
        }
        if (this.session !== session)
            return;
        if (finalText) {
            this.processing(session);
            this.setState(VOICE_STATE.PROCESSING, 'Speech recognized. Updating search…');
            return;
        }
        if (session.draft && this.state !== VOICE_STATE.PROCESSING) {
            this.setState(VOICE_STATE.LISTENING, 'Hearing: ' + session.draft.slice(0, 160));
            this.arm(session, TIMEOUT.LISTEN, 'listen-timeout');
        }
    }

    stop() {
        const session = this.session;
        if (!session)
            return;
        this.processing(session);
        try {
            session.recognition.stop();
        } catch (error) {
            this.fail(session, classifyStartError(error));
        }
    }

    arm(session, delay, code) {
        this.clearTimer(session);
        session.timer = this.schedule(() => {
            if (this.session !== session)
                return;
            if (session.accepted) {
                this.retire(session, true);
                this.setState(VOICE_STATE.COMPLETE, 'Voice search updated.');
                return;
            }
            this.fail(session, code);
        }, delay);
    }

    clearTimer(session) {
        if (session.timer !== null)
            this.unschedule(session.timer);
        session.timer = null;
    }

    finish(session) {
        this.retire(session, false);
        if (!session.accepted) {
            this.fail(null, 'no-result');
            return;
        }
        this.setState(VOICE_STATE.COMPLETE, 'Voice search updated.');
    }

    fail(session, code) {
        if (session && this.session !== session)
            return;
        if (session)
            this.retire(session, true);
        const state = code === 'unsupported' || code === 'insecure-context' ? VOICE_STATE.UNSUPPORTED : VOICE_STATE.ERROR;
        this.setState(state, ERROR_TEXT[code] || 'Voice recognition failed. Try again or use keyboard dictation.', code);
    }

    retire(session, abort) {
        this.session = null;
        this.clearTimer(session);
        const recognition = session.recognition;
        recognition.onstart = recognition.onaudiostart = recognition.onspeechstart = recognition.onspeechend =
            recognition.onaudioend = recognition.onresult = recognition.onnomatch = recognition.onerror = recognition.onend = null;
        if (abort) {
            try { recognition.abort(); } catch { /* already stopped */ }
        }
    }

    cancel() {
        if (this.session)
            this.retire(this.session, true);
        if (this.state !== VOICE_STATE.IDLE)
            this.setState(VOICE_STATE.IDLE);
    }
}
// #endregion
