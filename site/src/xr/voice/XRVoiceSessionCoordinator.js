// PASS69.5 — XR-only voice session coordinator.
// The coordinator is the single owner for immersive microphone recognition,
// TTS output, command routing, and accessibility voice announcements. Web
// tutorial, Web autonomous mode, Web accessibility, and Web TTS transports are
// intentionally absent from this dependency graph.

import { SpatialCardRailVoiceInput } from '../spatial-keyboard/SpatialCardRailVoiceInput.js';
import { XRVoiceCommandRouter } from './XRVoiceCommandRouter.js';
import { XRVoiceOutputTransport } from './XRVoiceOutputTransport.js';

const XR_MODE = Object.freeze({
    TUTORIAL: 'tutorial',
    AUTONOMOUS: 'automated',
    OFF: 'off',
});

const INTERRUPTION_STATES = new Set(['hidden', 'visible-blurred', 'hidden-blurred']);

function normalizeMode(value) {
    const mode = String(value ?? '').trim().toLowerCase();
    if (mode === XR_MODE.TUTORIAL)
        return XR_MODE.TUTORIAL;
    if (mode === XR_MODE.AUTONOMOUS || mode === 'autonomous')
        return XR_MODE.AUTONOMOUS;
    return XR_MODE.OFF;
}

function normalizeLanguage(value, scope) {
    const candidates = [
        value,
        scope?.document?.documentElement?.lang,
        scope?.navigator?.languages?.[0],
        scope?.navigator?.language,
        'en-US',
    ];
    return candidates.map((entry) => String(entry ?? '').trim()).find(Boolean) ?? 'en-US';
}

export class XRVoiceSessionCoordinator {
    session = null;
    sessionRevision = 0;
    sessionActive = false;
    sessionKind = null;
    environmentMode = XR_MODE.OFF;
    accessibilityActive = false;
    voiceAssistanceEnabled = false;
    lastCommand = null;
    lastTranscript = '';
    lastAccessibilityFocusKey = '';
    lastAccessibilityFocus = null;
    visibilityState = 'visible';

    constructor(options = {}) {
        this.scope = options.scope ?? (typeof window !== 'undefined' ? window : globalThis);
        this.lang = normalizeLanguage(options.lang, this.scope);
        this.onCommand = options.onCommand ?? (() => undefined);
        this.onStateChange = options.onStateChange ?? (() => undefined);
        this.onError = options.onError ?? (() => undefined);
        this.outputTransport = options.outputTransport ?? new XRVoiceOutputTransport({
            scope: this.scope,
            authorize: (request) => this.authorizeOutput(request),
            onStateChange: () => this.publishSnapshot('tts-state'),
        });
        this.router = new XRVoiceCommandRouter({
            onCommand: (intent) => {
                this.lastCommand = intent;
                this.publishSnapshot('command');
                try {
                    this.onCommand(intent);
                }
                catch (error) {
                    this.onError({ phase: 'command', error, intent });
                }
            },
        });
        this.input = new SpatialCardRailVoiceInput({
            scope: this.scope,
            lang: this.lang,
            qualityFloor: 'command',
            phraseBoost: 5,
            phraseHints: [
                'start tutorial',
                'continue',
                'next',
                'skip tutorial',
                'repeat that',
                'stop tutorial',
                'start autonomous',
                'next card',
                'previous card',
                'read this',
                'stop speaking',
                'accessibility on',
                'accessibility off',
                'voice assistance on',
                'voice assistance off',
            ],
            onStateChange: () => this.publishSnapshot('microphone-state'),
            onInterim: (transcript, detail) => {
                this.lastTranscript = String(transcript ?? '');
                try {
                    options.onInterim?.(this.lastTranscript, detail);
                }
                catch (error) {
                    this.onError({ phase: 'interim', error, transcript: this.lastTranscript });
                }
                this.publishSnapshot('microphone-interim');
            },
            onFinal: (transcript) => {
                this.lastTranscript = String(transcript ?? '').trim();
                this.publishSnapshot('microphone-final');
            },
            onError: (error) => {
                try {
                    this.onError({ phase: 'microphone', ...error });
                }
                catch { }
                this.publishSnapshot('microphone-error');
            },
            onFeedback: (feedback) => {
                try {
                    options.onFeedback?.(feedback);
                }
                catch { }
            },
            onBeforeStart: () => {
                try {
                    options.onBeforeRecognitionStart?.();
                }
                catch (error) {
                    this.onError({ phase: 'microphone-ownership', error });
                }
                this.outputTransport.stop('microphone-start');
                return Object.freeze({ sessionRevision: this.sessionRevision });
            },
            onAfterEnd: (detail) => {
                try {
                    options.onAfterRecognitionEnd?.(detail);
                }
                catch { }
                // Recognition publishes a final transcript before releasing its
                // microphone transaction. Dispatch only after release so a
                // spoken Next/Repeat cannot start TTS into an open microphone.
                if (this.sessionActive && detail.outcome === 'final'
                    && detail.meta?.sessionRevision === this.sessionRevision)
                    this.handleTranscript(detail.finalTranscript, detail);
                this.publishSnapshot('microphone-end');
            },
        });
        this.publishSnapshot('constructed');
    }

    beginSession({ session = null, kind = 'vr', environmentMode = XR_MODE.OFF } = {}) {
        if (this.sessionActive)
            this.endSession('session-replaced');
        this.session = session;
        this.sessionKind = String(kind ?? 'vr');
        this.sessionRevision += 1;
        this.sessionActive = true;
        this.visibilityState = 'visible';
        this.environmentMode = normalizeMode(environmentMode);
        this.accessibilityActive = false;
        this.voiceAssistanceEnabled = false;
        this.lastTranscript = '';
        this.lastCommand = null;
        this.lastAccessibilityFocusKey = '';
        this.lastAccessibilityFocus = null;
        this.publishSnapshot('session-began');
        return this.getSnapshot();
    }

    endSession(reason = 'session-ended') {
        if (!this.sessionActive)
            return false;
        try {
            this.input.abort('xr-session:' + reason);
        }
        catch { }
        this.outputTransport.stop('xr-session:' + reason);
        this.session = null;
        this.sessionKind = null;
        this.sessionActive = false;
        this.environmentMode = XR_MODE.OFF;
        this.accessibilityActive = false;
        this.voiceAssistanceEnabled = false;
        this.publishSnapshot('session-ended');
        return true;
    }

    handleVisibilityState(state) {
        const visibility = String(state ?? 'visible');
        if (!this.sessionActive)
            return false;
        this.visibilityState = visibility;
        if (INTERRUPTION_STATES.has(visibility)) {
            this.input.handleXRVisibilityInterruption('xr-visibility:' + visibility);
            this.outputTransport.stop('xr-visibility:' + visibility);
            this.publishSnapshot('visibility:' + visibility);
            return true;
        }
        return false;
    }

    setEnvironmentMode(mode, reason = 'environment-mode-change') {
        const next = normalizeMode(mode);
        if (next === this.environmentMode) {
            this.publishSnapshot(reason);
            return false;
        }
        this.environmentMode = next;
        if (this.outputTransport.owner && !this.authorizeOutput({ owner: this.outputTransport.owner }))
            this.outputTransport.stop('environment:' + reason);
        this.publishSnapshot(reason);
        return true;
    }

    setAccessibilityMode(active, reason = 'accessibility-mode-change') {
        this.accessibilityActive = Boolean(active);
        if (!this.accessibilityActive && this.outputTransport.owner === 'accessibility')
            this.outputTransport.stop('accessibility:' + reason);
        this.publishSnapshot(reason);
    }

    setVoiceAssistanceEnabled(enabled, reason = 'voice-assistance-change') {
        this.voiceAssistanceEnabled = Boolean(enabled);
        if (!this.voiceAssistanceEnabled && this.outputTransport.owner === 'accessibility')
            this.outputTransport.stop('voice-assistance:' + reason);
        this.publishSnapshot(reason);
    }

    setMuted(muted) {
        this.outputTransport.setMuted(muted);
        this.publishSnapshot('tts-muted-change');
    }

    toggleListening(meta = {}) {
        if (!this.sessionActive || !this.input.available)
            return false;
        return this.input.toggle({
            source: 'xr-native-voice',
            sessionRevision: this.sessionRevision,
            environmentMode: this.environmentMode,
            ...meta,
        });
    }

    abortListening(reason = 'voice-abort') {
        return this.input.abort(reason);
    }

    handleTranscript(transcript, detail = {}) {
        this.lastTranscript = String(transcript ?? '').trim();
        const intent = this.router.route(this.lastTranscript, {
            environmentMode: this.environmentMode,
            accessibilityActive: this.accessibilityActive && this.voiceAssistanceEnabled,
        });
        try {
            this.onStateChange(this.getSnapshot());
        }
        catch { }
        return intent;
    }

    announceAccessibilityFocus({ label = '', text = '', force = false } = {}) {
        if (!this.sessionActive || !this.accessibilityActive || !this.voiceAssistanceEnabled)
            return false;
        const title = String(label ?? '').trim();
        const body = String(text ?? '').trim();
        const key = title + '|' + body;
        this.lastAccessibilityFocus = Object.freeze({ label: title, text: body, key });
        if (!force && ['tutorial', 'agent', 'autonomous'].includes(this.outputTransport.owner)
            && ['speaking', 'paused'].includes(this.outputTransport.state))
            return false;
        if (!force && key === this.lastAccessibilityFocusKey)
            return false;
        this.lastAccessibilityFocusKey = key;
        const spoken = [title, body].filter(Boolean).join('. ');
        if (!spoken)
            return false;
        void this.speak('accessibility', spoken, { priority: 'focus' });
        return true;
    }

    speak(owner, text, options = {}) {
        if (!this.sessionActive || !this.authorizeOutput({ owner, ...options }))
            return Promise.resolve(false);
        return this.outputTransport.speak({
            owner,
            text,
            lang: options.lang ?? this.lang,
            rate: options.rate,
            pitch: options.pitch,
            volume: options.volume,
        });
    }

    authorizeOutput(request = {}) {
        if (!this.sessionActive || this.visibilityState !== 'visible' || this.outputTransport?.muted)
            return false;
        if (['starting', 'listening', 'finalizing'].includes(this.input?.state))
            return false;
        const owner = String(request.owner ?? '');
        if (owner === 'tutorial')
            return this.environmentMode === XR_MODE.TUTORIAL;
        if (owner === 'agent' || owner === 'autonomous')
            return this.environmentMode === XR_MODE.AUTONOMOUS;
        if (owner === 'accessibility')
            return this.accessibilityActive && this.voiceAssistanceEnabled;
        return owner === 'xr' || owner === 'system';
    }

    publishSnapshot(reason) {
        try {
            this.onStateChange(Object.freeze({
                ...this.getSnapshot(),
                reason,
            }));
        }
        catch (error) {
            this.onError({ phase: 'state', error, reason });
        }
    }

    getSnapshot() {
        return Object.freeze({
            authority: 'xr-native-voice-session-coordinator',
            sessionActive: this.sessionActive,
            sessionRevision: this.sessionRevision,
            sessionKind: this.sessionKind,
            visibilityState: this.visibilityState,
            environmentMode: this.environmentMode,
            accessibilityActive: this.accessibilityActive,
            voiceAssistanceEnabled: this.voiceAssistanceEnabled,
            microphone: this.input?.getDiagnostics?.() ?? null,
            output: this.outputTransport.getSnapshot(),
            lastTranscript: this.lastTranscript,
            lastCommand: this.lastCommand,
            lastAccessibilityFocus: this.lastAccessibilityFocus,
        });
    }

    dispose() {
        this.endSession('dispose');
        this.input.dispose();
        this.outputTransport.dispose();
        this.session = null;
        this.publishSnapshot('disposed');
    }
}
