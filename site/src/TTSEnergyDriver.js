function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
function lerp(a, b, t) { return a + (b - a) * t; }
export class TTSEnergyDriver {
    bandCount;
    bands;
    _targets;
    _seeds;
    _time = 0;
    _a11yActive = false;
    _agentActive = false;
    _env = 0;
    _transient = 0;
    _lastBoundaryAt = 0;
    _lastCharIndex = 0;
    _activeText = "";
    abortController = null;
    constructor(bandCount = 48) {
        this.bandCount = Math.max(8, Math.min(128, bandCount | 0));
        this.bands = new Float32Array(this.bandCount);
        this._targets = new Float32Array(this.bandCount);
        this._seeds = new Float32Array(this.bandCount);
        for (let i = 0; i < this.bandCount; i++)
            this._seeds[i] = Math.random();
        this.bindEvents();
    }
    dispose() {
        this.abortController?.abort();
        this.abortController = null;
    }
    isActive() { return this._a11yActive || this._agentActive; }
    getActiveText() { return this._activeText; }
    update(dt) {
        const d = Math.max(0, Math.min(0.05, dt || 0));
        this._time += d;
        const activeNow = this.isActive();
        const breath = 0.5 + 0.5 * Math.sin(this._time * 2.05);
        const envTarget = activeNow ? lerp(0.03, 0.11, breath) : 0.0;
        const kEnv = envTarget > this._env ? 10.0 : 4.0;
        this._env += (envTarget - this._env) * (1 - Math.exp(-kEnv * d));
        this._transient *= Math.exp(-11.5 * d);
        for (let i = 0; i < this.bandCount; i++) {
            const t = i / Math.max(1, this.bandCount - 1);
            const low = 1.0 - t;
            const mid = 1.0 - Math.min(1.0, Math.abs(t - 0.45) / 0.35);
            const hi = t;
            const s1 = 0.5 + 0.5 * Math.sin(this._time * (1.2 + t * 0.8) + this._seeds[i] * 6.283);
            const s2 = 0.5 + 0.5 * Math.sin(this._time * (5.4 + t * 6.8) + this._seeds[i] * 12.77);
            const s3 = 0.5 + 0.5 * Math.sin(this._time * (11.0 + t * 15.0) + this._seeds[i] * 21.51);
            const body = this._env * (0.58 * low + 0.42 * mid + 0.17);
            const formant = mid * (s1 * s1) * 0.11;
            const shimmer = hi * Math.pow(s3, 2.0) * 0.08;
            const rimTransient = this._transient * (0.18 + 0.55 * hi) * (0.60 + 0.40 * s2);
            let v = body + formant + shimmer + rimTransient;
            if (!activeNow)
                v = 0;
            // Soft-knee compression: prevents sustained additive white fill while preserving dynamics.
            v = v / (0.65 + v);
            this._targets[i] = clamp01(v);
        }
        for (let i = 0; i < this.bandCount; i++) {
            const v = this._targets[i];
            const prev = this.bands[i];
            const k = v > prev ? 0.72 : 0.14;
            this.bands[i] = prev + (v - prev) * (1 - Math.exp(-k * d * 60));
        }
    }
    bindEvents() {
        this.abortController?.abort();
        this.abortController = new AbortController();
        window.addEventListener("jamos:tts-vis-start", this._onStart, { passive: true, signal: this.abortController.signal });
        window.addEventListener("jamos:tts-vis-boundary", this._onBoundary, { passive: true, signal: this.abortController.signal });
        window.addEventListener("jamos:tts-vis-end", this._onEnd, { passive: true, signal: this.abortController.signal });
        window.addEventListener("jamos:tts-vis-agent-start", this._onAgentStart, { passive: true, signal: this.abortController.signal });
        window.addEventListener("jamos:tts-vis-agent-end", this._onAgentEnd, { passive: true, signal: this.abortController.signal });
        window.addEventListener("jamos:tts-vis", this._onUnifiedA11y, { passive: true, signal: this.abortController.signal });
        window.addEventListener("jamos:tts-vis-agent", this._onUnifiedAgent, { passive: true, signal: this.abortController.signal });
    }
    _onStart = (ev) => {
        this._a11yActive = true;
        this._activeText = String(ev?.detail?.text ?? "");
        this._lastBoundaryAt = this._time;
        this._lastCharIndex = 0;
        this._env = Math.max(this._env, 0.12);
        this._transient = Math.max(this._transient, 0.10);
    };
    _onBoundary = (ev) => {
        const d = ev?.detail ?? {};
        const idx = Number.isFinite(d.charIndex) ? d.charIndex : 0;
        const dt = Math.max(0.001, this._time - this._lastBoundaryAt);
        this._lastBoundaryAt = this._time;
        const deltaChars = Math.max(0, idx - this._lastCharIndex);
        this._lastCharIndex = idx;
        const cps = clamp01((deltaChars / dt) / 18.0);
        this._env = clamp01(this._env + lerp(0.04, 0.16, cps));
        this._transient = clamp01(this._transient + lerp(0.06, 0.32, cps));
    };
    _onEnd = () => { this._a11yActive = false; this._activeText = ""; };
    _onAgentStart = (ev) => {
        this._agentActive = true;
        const t = String(ev?.detail?.text ?? "");
        this._env = Math.max(this._env, t ? 0.16 : 0.12);
        this._transient = Math.max(this._transient, 0.14);
    };
    _onAgentEnd = () => { this._agentActive = false; };
    _onUnifiedA11y = (e) => {
        const d = (e?.detail ?? {});
        const src = String(d.source ?? d.channel ?? "a11y").toLowerCase();
        if (src && src !== "a11y")
            return;
        const action = String(d.action ?? d.type ?? d.phase ?? "").toLowerCase();
        if (["start", "speak", "resume"].includes(action)) {
            this._onStart(e);
            return;
        }
        if (["boundary", "word", "mark"].includes(action)) {
            this._onBoundary(e);
            return;
        }
        if (["end", "stop", "cancel", "pause"].includes(action)) {
            this._onEnd();
            return;
        }
    };
    _onUnifiedAgent = (e) => {
        const d = (e?.detail ?? {});
        const src = String(d.source ?? d.channel ?? "agent").toLowerCase();
        if (src && src !== "agent")
            return;
        const action = String(d.action ?? d.type ?? d.phase ?? "").toLowerCase();
        if (["start", "speak", "resume"].includes(action)) {
            this._onAgentStart(e);
            return;
        }
        if (["boundary", "word", "mark"].includes(action)) {
            this._transient = Math.max(this._transient, 0.18);
            this._env = Math.max(this._env, 0.14);
            return;
        }
        if (["end", "stop", "cancel", "pause"].includes(action)) {
            this._onAgentEnd();
            return;
        }
    };
}
