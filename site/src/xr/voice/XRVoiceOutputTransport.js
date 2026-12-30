// PASS69.5 — XR-owned speech output transport.
// This transport deliberately does not import or register with the JAM OS Web
// TTS transport. It owns one XR speech lease, one active utterance, and explicit
// cancellation semantics for immersive-session boundaries.

const NOOP = () => undefined;
const XR_UTTERANCE_AUTHORITY = 'xr-native-voice-output';

function resolveScope(scope) {
    return scope ?? (typeof globalThis !== 'undefined' ? globalThis : null);
}

export class XRVoiceOutputTransport {
    state = 'idle';
    owner = null;
    activeText = '';
    muted = false;
    active = null;
    requestSerial = 0;
    lastError = null;

    constructor(options = {}) {
        this.scope = resolveScope(options.scope);
        this.synth = options.synth ?? this.scope?.speechSynthesis ?? null;
        this.UtteranceCtor = options.UtteranceCtor
            ?? this.scope?.SpeechSynthesisUtterance
            ?? (typeof SpeechSynthesisUtterance !== 'undefined' ? SpeechSynthesisUtterance : null);
        this.authorize = options.authorize ?? (() => true);
        this.onStateChange = options.onStateChange ?? NOOP;
        this.authority = 'xr-native-voice-output';
    }

    speak(request = {}) {
        const text = String(request.text ?? '').trim();
        if (!text || !this.authorize(request)) {
            this.setState(this.muted ? 'muted' : 'idle');
            return Promise.resolve(false);
        }

        this.stop('superseded');
        this.owner = String(request.owner ?? 'xr');
        this.activeText = text;
        this.lastError = null;

        if (this.muted || !this.synth || !this.UtteranceCtor) {
            this.setState(this.muted ? 'muted' : 'idle');
            return Promise.resolve(false);
        }

        const serial = ++this.requestSerial;
        let utterance;
        try {
            utterance = new this.UtteranceCtor(text);
        }
        catch {
            this.setState('idle');
            return Promise.resolve(false);
        }

        // This marker is deliberately placed on the utterance rather than on
        // the global SpeechSynthesis object.  Quest Browser exposes one speech
        // engine for the page, so the marker lets unrelated web audio hooks
        // distinguish an immersive XR utterance without sharing their owner,
        // lifecycle, or transport state with this coordinator.
        try {
            Object.defineProperty(utterance, '__jamosSpeechAuthority', {
                configurable: true,
                enumerable: false,
                value: XR_UTTERANCE_AUTHORITY,
                writable: false,
            });
        }
        catch { }

        utterance.lang = String(request.lang ?? this.scope?.navigator?.language ?? 'en-US');
        utterance.rate = Number.isFinite(Number(request.rate)) ? Number(request.rate) : 1.02;
        utterance.pitch = Number.isFinite(Number(request.pitch)) ? Number(request.pitch) : 1.0;
        utterance.volume = Number.isFinite(Number(request.volume)) ? Number(request.volume) : 1.0;

        return new Promise((resolve) => {
            const record = { serial, utterance, resolve, settled: false };
            const settle = (completed) => {
                if (record.settled)
                    return;
                record.settled = true;
                if (this.active === record)
                    this.active = null;
                if (serial === this.requestSerial)
                    this.setState(this.muted ? 'muted' : 'idle');
                resolve(completed);
            };
            utterance.onend = () => settle(true);
            utterance.onstart = () => {
                if (this.active === record && serial === this.requestSerial)
                    this.setState('speaking');
            };
            utterance.onerror = (event) => {
                if (this.active === record)
                    this.lastError = String(event?.error ?? 'speech-error');
                settle(false);
            };
            this.active = record;
            this.setState('speaking');
            try {
                // cancel() does not clear the user-agent's paused flag.
                // A browser speech pause must not strand a new XR request.
                if (this.synth.paused)
                    this.synth.resume();
                this.synth.speak(utterance);
            }
            catch (error) {
                this.lastError = String(error?.message ?? 'speech-start-failed');
                settle(false);
            }
        });
    }

    pause() {
        if (!this.synth || this.state !== 'speaking')
            return false;
        try {
            this.synth.pause();
            this.setState('paused');
            return true;
        }
        catch {
            return false;
        }
    }

    resume() {
        if (!this.synth || this.state !== 'paused')
            return false;
        try {
            this.synth.resume();
            this.setState('speaking');
            return true;
        }
        catch {
            return false;
        }
    }

    stop(reason = 'stop') {
        ++this.requestSerial;
        const active = this.active;
        this.active = null;
        try {
            this.synth?.cancel?.();
        }
        catch {
            // Speech cancellation is best effort at the browser boundary.
        }
        active?.resolve?.(false);
        this.setState(this.muted ? 'muted' : 'idle');
        this.lastStopReason = String(reason);
        return !!active;
    }

    setMuted(muted) {
        if (this.muted === Boolean(muted))
            return;
        this.muted = Boolean(muted);
        if (this.muted)
            this.stop('muted');
        else
            this.setState('idle');
    }

    setState(state) {
        this.state = state;
        try {
            this.onStateChange(this.getSnapshot());
        }
        catch {
            // Visual presenters cannot break the audio authority.
        }
    }

    getSnapshot() {
        return Object.freeze({
            authority: this.authority,
            state: this.state,
            owner: this.owner,
            text: this.activeText,
            muted: this.muted,
            hasSpeechSynthesis: !!this.synth,
            hasUtteranceConstructor: !!this.UtteranceCtor,
            lastStopReason: this.lastStopReason ?? null,
            lastError: this.lastError,
        });
    }

    dispose() {
        this.stop('dispose');
        this.synth = null;
        this.UtteranceCtor = null;
        this.onStateChange = NOOP;
    }
}
