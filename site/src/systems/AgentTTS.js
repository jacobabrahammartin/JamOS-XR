/**
* AgentTTS.ts (v2)
* Headless TTS channel used ONLY by the AutonomousJamOSAgent.
*
* Goals:
* - Deterministic, queued speech (no overlapping utterances).
* - "Mute" means SILENT narration but the queue still advances and resolves (keeps sequence timing).
* - Music ducking ONLY when not muted.
* - Plays nice with other speechSynthesis users by yielding if another utterance is active.
*
* JamOS TTS upgrades:
* - Only spell true acronyms (XR/VR/AR/OS/APX/etc) as fast letters.
* - Do NOT spell normal words even if a whole paragraph is ALL CAPS.
* - Only dotted acronym special-case: J.A.M. -> "Jam".
* - Folder-only tokens: Project_Link / [LINK: View Full Breakdown] -> friendly phrase.
*/
export class AgentTTS {
    muted = false;
    speaking = false;
    mode = "single";
    activeUtterance = null;
    queue = [];
    pumping = false;
    // Stream coalescing (prevents micro-chunk "blurting" during typewriter delta speech)
    lastStreamEnqueueAt = 0;
    STREAM_COALESCE_MS = 140;
    STREAM_COALESCE_MAX_CHARS = 220;
    opts;
    // Selected voice (best-effort). If null, browser default voice is used.
    selectedVoice = null;
    // Internal markers used to apply faster speech rate to acronym-only segments.
    ACRONYM_MARK_L = "__ACRO_L__";
    ACRONYM_MARK_R = "__ACRO_R__";
    // If the browser blocks speech (common when starting from hover without a user gesture),
    // we fall back to silent timing (no speechSynthesis calls) so the agent keeps running.
    ttsBlocked = false;
    lastErrorReason = null;
    // Silent-mode timer (used when muted or blocked)
    silentTimer = null;
    silentTimerText = "";
    silentTimerOnComplete = null;
    silentTimerDueAt = 0;
    silentTimerRemainingMs = 0;
    ownerId;
    transportPaused = false;
    constructor(opts) {
        this.opts = {
            rate: opts?.rate ?? 1.02,
            pitch: opts?.pitch ?? 1.0,
            volume: opts?.volume ?? 1.0,
            lang: opts?.lang ?? "en-US",
            voiceHint: opts?.voiceHint ?? "",
            preferNaturalVoices: opts?.preferNaturalVoices ?? true,
            duckMultSingle: opts?.duckMultSingle ?? 0.28,
            duckMultFull: opts?.duckMultFull ?? 0.22,
            holdMinSingleMs: opts?.holdMinSingleMs ?? 1200,
            holdMinFullMs: opts?.holdMinFullMs ?? 3500,
            holdPerCharSingleMs: opts?.holdPerCharSingleMs ?? 28,
            holdPerCharFullMs: opts?.holdPerCharFullMs ?? 40,
            holdMaxMs: opts?.holdMaxMs ?? 9000,
            maxChunkChars: opts?.maxChunkChars ?? 240,
            // Higher = tighter "fast letters" so acronyms feel like a single word.
            acronymRateMul: opts?.acronymRateMul ?? 2.25,
            ownerId: String(opts?.ownerId ?? "agent").trim() || "agent",
        };
        this.ownerId = this.opts.ownerId;
        // Warm & select voice list (Chrome populates async).
        try {
            const synth = (typeof window !== "undefined") ? window.speechSynthesis : null;
            synth?.getVoices?.();
            // Best-effort: select a nicer voice (without breaking other TTS users).
            this.refreshVoice();
            // Preserve any existing handler.
            if (synth) {
                const prev = synth.onvoiceschanged;
                synth.onvoiceschanged = (ev) => {
                    try {
                        this.refreshVoice();
                    }
                    catch { }
                    try {
                        if (typeof prev === "function")
                            prev.call(synth, ev);
                    }
                    catch { }
                };
            }
            // Some browsers populate voices slightly later.
            setTimeout(() => { try {
                this.refreshVoice();
            }
            catch { } }, 250);
        }
        catch {
            // ignore
        }
    }
    setMode(m) { this.mode = m; }
    getMode() { return this.mode; }
    isMuted() { return this.muted; }
    isBlocked() { return this.ttsBlocked; }
    getLastErrorReason() { return this.lastErrorReason; }
    getOwnerId() { return this.ownerId; }
    isPaused() { return this.transportPaused; }
    createTransportAdapter(channel = "agent") {
        return {
            id: this.ownerId,
            channel,
            isSpeaking: () => this.isSpeaking(),
            isPaused: () => this.isPaused(),
            canResumeFromTransportPause: () => this.transportPaused,
            pauseForTransport: (_detail) => { this.pause(); return true; },
            resumeForTransport: (_detail) => { this.resume(); return true; },
            stopForTransport: (_detail) => { this.stop(); return true; },
        };
    }
    /**
     * Mute is "silent narration" (no speechSynthesis calls) but the queue advances.
     * This keeps deterministic sequencing even if autoplay policies block speech output.
     */
    setMuted(v) {
        this.muted = !!v;
        try {
            window.__AUTO_AGENT_TTS_MUTED__ = this.muted;
        }
        catch { }
    }
    toggleMuted() { this.setMuted(!this.muted); }
    isSpeaking() { return this.speaking; }
    speak(text) {
        this.enqueue(String(text ?? ""), undefined, undefined);
    }
    /**
     * NOTE: This promise intentionally does NOT reject on SpeechSynthesisErrorEvent.
     * The agent should keep moving even if speech is blocked/canceled/interrupted.
     */
    speakAsync(text) {
        return new Promise((resolve, reject) => {
            this.enqueue(String(text ?? ""), resolve, reject);
        });
    }
    /**
     * TRUE SYNC (single utterance with word-boundary callbacks).
     * - Speaks the provided raw text WITHOUT preprocessing/chunking so char indices match.
     * - Calls onProgress with a character budget (Mode A: reveals the full word as it begins speaking).
     */
    speakSyncedAsync(rawText, onProgress, signal, rateMul = 1.0) {
        if (signal?.aborted) {
            return Promise.reject(new DOMException("Aborted", "AbortError"));
        }
        const text = String(rawText ?? "");
        if (!text)
            return Promise.resolve();
        // Hard stop any queued speech to keep deterministic sync.
        this.cancelAll();
        const synth = (typeof window !== "undefined") ? window.speechSynthesis : null;
        // Helpers
        const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
        const computeWordEnd = (t, start) => {
            const n = t.length;
            let i = Math.max(0, Math.min(n, start));
            // If boundary lands on whitespace, skip forward to the next word.
            while (i < n && /\s/.test(t[i]))
                i++;
            let j = i;
            while (j < n && !/\s/.test(t[j]))
                j++;
            return j;
        };
        const silentHold = () => {
            // Sync mode should feel snappy if speech is muted/blocked.
            // Reduce the usual holds so it doesn't feel like "dead air".
            const base = this.estimateHoldMs(text);
            return clamp(Math.round(base * 0.65), 450, this.opts.holdMaxMs);
        };
        // SILENT MODE (muted, blocked, or missing synth): reveal immediately, advance via timer.
        if (this.muted || this.ttsBlocked || !synth) {
            this.speaking = true;
            this.activeUtterance = null;
            this.emitOwnerActive();
            this.emitOrbVis("start", text);
            try {
                onProgress?.(text.length);
            }
            catch { }
            const hold = silentHold();
            this.clearSilentTimer();
            return new Promise((resolve, reject) => {
                const onAbort = () => {
                    this.clearSilentTimer();
                    this.speaking = false;
                    return reject(new DOMException("Aborted", "AbortError"));
                };
                if (signal)
                    signal.addEventListener("abort", onAbort, { once: true });
                this.startSilentTimer(hold, text, () => {
                    this.speaking = false;
                    this.emitOrbVis("end", text);
                    this.maybeEmitOwnerClear();
                    resolve();
                });
            });
        }
        // If someone else is speaking (accessibility narration, etc), yield a moment.
        try {
            if ((synth.speaking || synth.pending) && this.activeUtterance == null) {
                // Let the current narration finish; then retry once.
                return new Promise((resolve, reject) => {
                    const hold = 120;
                    const t = window.setTimeout(() => {
                        window.clearTimeout(t);
                        this.speakSyncedAsync(text, onProgress, signal, rateMul).then(resolve).catch(reject);
                    }, hold);
                });
            }
        }
        catch {
            // ignore
        }
        this.requestMusicDuck(text);
        return new Promise((resolve, reject) => {
            let lastBudget = 0;
            const onAbort = () => {
                try {
                    synth.cancel();
                }
                catch { }
                this.activeUtterance = null;
                this.speaking = false;
                return reject(new DOMException("Aborted", "AbortError"));
            };
            if (signal)
                signal.addEventListener("abort", onAbort, { once: true });
            try {
                const utter = new SpeechSynthesisUtterance(text);
                this.activeUtterance = utter;
                utter.rate = clamp(this.opts.rate * clamp(rateMul, 0.5, 1.8), 0.1, 10);
                utter.pitch = this.opts.pitch;
                utter.volume = this.opts.volume;
                utter.lang = this.opts.lang;
                if (this.selectedVoice)
                    utter.voice = this.selectedVoice;
                utter.onstart = () => { this.speaking = true; this.emitOwnerActive(); this.emitOrbVis("start", text); };
                const clear = () => {
                    if (this.activeUtterance === utter)
                        this.activeUtterance = null;
                    this.speaking = false;
                };
                utter.onboundary = (ev) => {
                    // Chrome/Edge: SpeechSynthesisEvent has charIndex/charLength.
                    const ci = Number(ev?.charIndex ?? 0);
                    const cl = Number(ev?.charLength ?? 0);
                    // Mode A: reveal the full word as it begins speaking.
                    const wordEnd = (cl > 0)
                        ? Math.max(0, Math.min(text.length, ci + cl))
                        : computeWordEnd(text, ci);
                    const budget = Math.max(0, Math.min(text.length, wordEnd));
                    if (budget > lastBudget) {
                        lastBudget = budget;
                        this.emitOrbVis("boundary", text, ci);
                        try {
                            onProgress?.(budget);
                        }
                        catch { }
                    }
                };
                utter.onend = () => {
                    clear();
                    this.emitOrbVis("end", text);
                    try {
                        onProgress?.(text.length);
                    }
                    catch { }
                    this.maybeEmitOwnerClear();
                    resolve();
                };
                utter.onerror = (e) => {
                    const reason = this.classifySpeechError(e);
                    // Soft-fail: if blocked or any synth error happens, switch to silent mode timing
                    // so scripts remain deterministic.
                    if (reason === "not-allowed" || reason === "service-not-allowed" || reason === "security") {
                        this.setBlocked(reason);
                    }
                    else {
                        this.lastErrorReason = reason;
                    }
                    clear();
                    this.emitOrbVis("end", text);
                    // Reveal immediately and resolve after a short deterministic hold.
                    try {
                        onProgress?.(text.length);
                    }
                    catch { }
                    const hold = silentHold();
                    this.clearSilentTimer();
                    this.speaking = true;
                    this.startSilentTimer(hold, text, () => {
                        this.speaking = false;
                        this.maybeEmitOwnerClear();
                        resolve();
                    });
                };
                synth.speak(utter);
            }
            catch (e) {
                const reason = this.classifySpeechError(e);
                this.lastErrorReason = reason;
                this.activeUtterance = null;
                this.speaking = false;
                this.emitOrbVis("end", text);
                // Reveal immediately and resolve after deterministic hold.
                try {
                    onProgress?.(text.length);
                }
                catch { }
                const hold = silentHold();
                this.clearSilentTimer();
                this.speaking = true;
                this.startSilentTimer(hold, text, () => {
                    this.speaking = false;
                    this.maybeEmitOwnerClear();
                    resolve();
                });
            }
        });
    }
    /**
     * Attempt to (re)enable speech output during a user gesture (e.g., button click).
     * Returns true if we successfully speak a tiny priming utterance.
     */
    async primeFromUserGesture() {
        const synth = (typeof window !== "undefined") ? window.speechSynthesis : null;
        if (!synth)
            return false;
        return await new Promise((resolve) => {
            try {
                const utter = new SpeechSynthesisUtterance("Agent ready");
                utter.rate = this.opts.rate;
                utter.pitch = this.opts.pitch;
                // A whisper helps unlock audio on some platforms.
                utter.volume = Math.min(0.08, Math.max(0.01, this.opts.volume * 0.08));
                utter.lang = this.opts.lang;
                if (this.selectedVoice)
                    utter.voice = this.selectedVoice;
                utter.onend = () => {
                    this.ttsBlocked = false;
                    this.lastErrorReason = null;
                    try {
                        window.__AUTO_AGENT_TTS_BLOCKED__ = false;
                    }
                    catch { }
                    resolve(true);
                };
                utter.onerror = () => {
                    this.ttsBlocked = true;
                    this.lastErrorReason = "not-allowed";
                    try {
                        window.__AUTO_AGENT_TTS_BLOCKED__ = true;
                    }
                    catch { }
                    resolve(false);
                };
                // Clear any pending utterances (including our own silent timers).
                try {
                    synth.cancel();
                }
                catch { }
                this.clearSilentTimer();
                synth.speak(utter);
            }
            catch {
                resolve(false);
            }
        });
    }
    cancelAll() {
        this.transportPaused = false;
        this.emitOrbVis("stop");
        this.queue.length = 0;
        this.pumping = false;
        this.speaking = false;
        this.activeUtterance = null;
        this.clearSilentTimer();
        try {
            window.speechSynthesis?.cancel();
        }
        catch { }
        this.maybeEmitOwnerClear();
    }
    stop() {
        this.transportPaused = false;
        this.emitOrbVis("stop");
        // Stop current utterance only; keep queue for deterministic scripts if desired.
        // (Agent uses cancelAll() for hard stops.)
        this.clearSilentTimer();
        try {
            window.speechSynthesis?.cancel();
        }
        catch { }
        this.activeUtterance = null;
        this.speaking = false;
        this.maybeEmitOwnerClear();
    }
    // ------------------------------------------------------------------------
    // jamOS Mutex: Pause/Resume hooks for AccessibilityManager DOM interruptions
    // ------------------------------------------------------------------------
    pause() {
        if (this.transportPaused)
            return;
        let didPause = false;
        if (this.silentTimer != null && this.silentTimerOnComplete) {
            const now = performance.now();
            const remaining = this.silentTimerDueAt > 0 ? (this.silentTimerDueAt - now) : this.silentTimerRemainingMs;
            this.silentTimerRemainingMs = Math.max(1, Math.round(remaining));
            this.clearSilentTimer(false);
            didPause = true;
        }
        try {
            const synth = window.speechSynthesis;
            if (synth?.speaking && !synth.paused) {
                synth.pause();
                didPause = true;
            }
        }
        catch { }
        if (!didPause && !this.speaking && !this.activeUtterance)
            return;
        this.transportPaused = true;
        this.emitOwnerActive();
        this.emitOrbVis("pause", this.silentTimerText || undefined);
        // Do not mutate queue; just pause active output.
    }
    resume() {
        if (!this.transportPaused)
            return;
        const shouldResumeSilent = this.silentTimer == null && !!this.silentTimerOnComplete && this.silentTimerRemainingMs > 0;
        this.transportPaused = false;
        if (shouldResumeSilent) {
            const hold = Math.max(1, Math.round(this.silentTimerRemainingMs));
            const text = this.silentTimerText || "";
            const onComplete = this.silentTimerOnComplete;
            if (onComplete) {
                this.startSilentTimer(hold, text, onComplete);
                this.emitOwnerActive();
                this.emitOrbVis("resume", text);
                return;
            }
        }
        try {
            window.speechSynthesis?.resume();
        }
        catch { }
        if (this.speaking || this.activeUtterance || this.queue.length > 0)
            this.emitOwnerActive();
        this.emitOrbVis("resume");
    }
    /** Resolves once the queue drains AND we are not speaking (including silent-mode timing). */
    waitForIdle(signal) {
        if (!this.queue.length && !this.speaking && !this.transportPaused)
            return Promise.resolve();
        return new Promise((resolve, reject) => {
            const tick = () => {
                if (signal?.aborted)
                    return reject(new DOMException("Aborted", "AbortError"));
                if (!this.queue.length && !this.speaking && !this.transportPaused)
                    return resolve();
                setTimeout(tick, 50);
            };
            tick();
        });
    }
    // --------------------------------------------------------------------------
    // Voice selection (best-effort)
    // --------------------------------------------------------------------------
    setVoiceHint(hint) {
        this.opts.voiceHint = String(hint ?? "").trim();
        this.refreshVoice();
    }
    refreshVoice() {
        const synth = (typeof window !== "undefined") ? window.speechSynthesis : null;
        if (!synth?.getVoices) {
            this.selectedVoice = null;
            return;
        }
        const voices = synth.getVoices() ?? [];
        if (!voices.length) {
            this.selectedVoice = null;
            return;
        }
        const wantLang = String(this.opts.lang ?? "").toLowerCase();
        const hint = String(this.opts.voiceHint ?? "").trim().toLowerCase();
        const preferNatural = !!this.opts.preferNaturalVoices;
        const scoreVoice = (v) => {
            const name = String(v?.name ?? "").toLowerCase();
            const uri = String(v?.voiceURI ?? "").toLowerCase();
            const lang = String(v?.lang ?? "").toLowerCase();
            let score = 0;
            // Language match (strong signal)
            if (wantLang && lang === wantLang)
                score += 400;
            else if (wantLang && lang.startsWith(wantLang.split("-")[0]))
                score += 220;
            // Hint match
            if (hint && (name.includes(hint) || uri.includes(hint)))
                score += 260;
            // Prefer "natural/neural/premium" voices if asked
            if (preferNatural && (name.includes("natural") || name.includes("neural") || name.includes("premium")))
                score += 120;
            // Vendor heuristics (soft)
            if (name.includes("google"))
                score += 40;
            if (name.includes("microsoft"))
                score += 40;
            if (name.includes("apple"))
                score += 30;
            // Avoid compact/low quality variants when possible
            if (name.includes("compact"))
                score -= 30;
            // Some browsers mark default voice
            if (v.default)
                score += 10;
            return score;
        };
        let best = null;
        let bestScore = -1e9;
        for (const v of voices) {
            const sc = scoreVoice(v);
            if (sc > bestScore) {
                bestScore = sc;
                best = v;
            }
        }
        this.selectedVoice = best;
    }
    // --------------------------------------------------------------------------
    // JamOS pronunciation helpers
    // --------------------------------------------------------------------------
    // Words that may appear ALL-CAPS in UI but should be spoken as normal words.
    ALLCAPS_KEEP_AS_WORD = new Set([
        "CATEGORY",
        "CATEGORIES",
        "TITLE",
        "TITLES",
        "ABOUT",
        "ME",
        "PROJECT",
        "PROJECTS",
        "SKILL",
        "SKILLS",
        "CONTACT",
        "SETTINGS",
        "EXPERIENCE",
        "EDUCATION",
        "TIMELINE",
        "HOME",
        "WORK",
        "HELP",
        "MENU",
        "JAM",
        "JAMOS",
        "LINK",
        "VIEW",
        "FULL",
        "BREAKDOWN",
        "DATA",
        "MANIFEST",
    ]);
    // Known acronyms that should be spoken as fast letters (no long pauses).
    ACRONYM_ALLOW = new Set([
        "XR",
        "VR",
        "AR",
        "MR",
        "OS",
        "APX",
        "UI",
        "UX",
        "IT",
        "PC",
        "GPU",
        "CPU",
        "API",
        "SDK",
        "TTS",
        "LLM",
        "FPS",
        "VFX",
        "SFX",
        "QA",
        "AI",
        "ML",
        "NLP",
        "GPT",
        "CSS",
        "HTML",
        "JS",
        "TS",
        "JSON",
        "SQL",
        "JSX",
        "TSX",
        "AWS",
        "GCP",
        "CUDA",
        "HTTP",
        "HTTPS",
        "URL",
        "PDF",
    ]);
    // Common short words that should never be spelled, even if ALL CAPS.
    ALLCAPS_STOPWORDS = new Set([
        "A",
        "AN",
        "THE",
        "AND",
        "OR",
        "OF",
        "TO",
        "IN",
        "ON",
        "AT",
        "AS",
        "IS",
        "ARE",
        "BE",
        "BY",
        "FOR",
        "WITH",
        "THIS",
        "THAT",
        "FROM",
        "INTO",
        "OVER",
        "UNDER",
        "WILL",
        "NOT",
    ]);
    toTitleCase(upperWord) {
        const w = String(upperWord ?? "");
        if (!w)
            return "";
        return w.charAt(0) + w.slice(1).toLowerCase();
    }
    escapeForRegExp(s) {
        return String(s ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
    isCapsHeavy(text) {
        const t = String(text ?? "");
        let letters = 0;
        let lowers = 0;
        for (let i = 0; i < t.length; i++) {
            const c = t.charCodeAt(i);
            const isUpper = c >= 65 && c <= 90;
            const isLower = c >= 97 && c <= 122;
            if (isUpper || isLower) {
                letters++;
                if (isLower)
                    lowers++;
            }
        }
        if (letters <= 0)
            return false;
        return (lowers / letters) < 0.05;
    }
    shouldSpellAcronym(allCapsToken, capsHeavy) {
        const w = String(allCapsToken ?? "").trim().toUpperCase();
        if (!w)
            return false;
        if (this.ACRONYM_ALLOW.has(w))
            return true;
        // XRIT / VRIF / AR?? variants (3-5 total letters)
        if (/^(XR|VR|AR)[A-Z]{1,3}$/.test(w))
            return true;
        // If the whole block is ALL CAPS, do NOT try to guess acronyms.
        // Only allowlist + XR*/VR*/AR* patterns above get spelled.
        if (capsHeavy)
            return false;
        const n = w.length;
        if (n === 2) {
            if (this.ALLCAPS_STOPWORDS.has(w))
                return false;
            return true;
        }
        if (n === 3) {
            if (this.ALLCAPS_STOPWORDS.has(w))
                return false;
            // Only spell if it looks "acronymy" (contains X/V) or is known allowlist.
            return /[XV]/.test(w);
        }
        if (n === 4) {
            if (this.ALLCAPS_STOPWORDS.has(w))
                return false;
            return /^(XR|VR|AR)/.test(w) || /[XV]/.test(w);
        }
        // Longer tokens: only spelled if in allowlist.
        return false;
    }
    /**
     * Preprocess text for clearer pronunciation in JamOS.
     *
     * Rules:
     * - ONLY "J.A.M." / "j.a.m." => "Jam".
     * - Folder-only tokens:
     *    - "Project_Link" / "Project lLink" / "Project link" => friendly phrase
     *    - "[LINK: View Full Breakdown]" (and variants) => same phrase
     * - Acronyms:
     *    - XR/VR/AR/OS/APX/etc spoken as fast letters
     *    - Do NOT spell normal words even if ALL CAPS.
     */
    formatEmailForSpeech(addr) {
        const a = String(addr ?? "").trim();
        if (!a)
            return "";
        const m = a.match(/^([^@\s]+)@([^@\s]+)$/);
        if (!m)
            return a;
        const user = m[1]
            .replace(/[._-]+/g, " ")
            .replace(/\s+/g, " ")
            .trim();
        const domain = m[2]
            .replace(/^www\./i, "")
            .replace(/\.+/g, " dot ")
            .replace(/[-_]+/g, " ")
            .replace(/\s+/g, " ")
            .trim();
        return `${user} at ${domain}`.replace(/\s+/g, " ").trim();
    }
    formatPhoneForSpeech(raw) {
        const r = String(raw ?? "");
        const digits0 = r.replace(/\D+/g, "");
        if (!digits0)
            return r;
        // Strip leading country code if present.
        let digits = digits0;
        if (digits.length === 11 && digits.startsWith("1"))
            digits = digits.slice(1);
        const speakDigits = (d) => d.split("").join(" ");
        if (digits.length === 10) {
            const a = speakDigits(digits.slice(0, 3));
            const b = speakDigits(digits.slice(3, 6));
            const c = speakDigits(digits.slice(6));
            return `${a}. ${b}. ${c}`;
        }
        if (digits.length === 7) {
            const a = speakDigits(digits.slice(0, 3));
            const b = speakDigits(digits.slice(3));
            return `${a}. ${b}`;
        }
        return speakDigits(digits);
    }
    formatUrlForSpeech(rawUrl) {
        const raw = String(rawUrl ?? "").trim();
        if (!raw)
            return "";
        let u = null;
        try {
            u = new URL(raw);
        }
        catch {
            try {
                u = new URL("https://" + raw);
            }
            catch {
                u = null;
            }
        }
        if (!u)
            return "link";
        const hostRaw = String(u.hostname ?? "").replace(/^www\./i, "");
        const hostParts = hostRaw.split(".").filter(Boolean).map(p => p.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim());
        const prettyHostParts = hostParts.map((p) => {
            const low = p.toLowerCase();
            if (low === "linkedin")
                return "LinkedIn";
            if (low === "github")
                return "GitHub";
            if (low === "netlify")
                return "Netlify";
            return p;
        });
        const hostSpeech = prettyHostParts.join(" dot ");
        const segs = String(u.pathname ?? "")
            .split("/")
            .filter(Boolean)
            .slice(0, 2)
            .map(s => s.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim())
            .filter(Boolean);
        const pathSpeech = segs.length ? (" slash " + segs.join(" slash ")) : "";
        return (hostSpeech + pathSpeech).replace(/\s+/g, " ").trim();
    }
    preprocessForSpeech(raw) {
        let s = String(raw ?? "");
        if (!s)
            return "";
        const linkPhrase = "project link for more information and documentation";
        // Strip common markdown artifacts (UI cards sometimes include them).
        s = s.replace(/`{1,3}([^`]+)`{1,3}/g, "$1");
        s = s.replace(/\*\*([^*]+)\*\*/g, "$1");
        s = s.replace(/__([^_]+)__/g, "$1");
        // Convert contact tokens (mailto/tel), email, phone, and URLs into speech-friendly forms.
        s = s.replace(/\bmailto:\s*/gi, "");
        s = s.replace(/\btel:\s*/gi, "");
        // Email addresses: name@example.com -> "name at example dot com"
        s = s.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, (m) => this.formatEmailForSpeech(m));
        // Phone numbers (US-ish): keep as spoken digits
        s = s.replace(/\b(?:\+?1[\s.-]?)?(?:\(\s*\d{3}\s*\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}\b/g, (m) => this.formatPhoneForSpeech(m));
        // URLs: https://example.com/path -> "example dot com slash path"
        s = s.replace(/\bhttps?:\/\/[^\s)]+/gi, (m) => this.formatUrlForSpeech(m));
        s = s.replace(/\bwww\.[^\s)]+/gi, (m) => this.formatUrlForSpeech("https://" + m));
        // Preserve pauses from multiline UI text / bullets.
        s = s.replace(/\r?\n+/g, ". ");
        s = s.replace(/\s*\|\s*/g, ". ");
        s = s.replace(/\s*[•·]\s*/g, ". ");
        s = s.replace(/\s+(?:-|–|—)\s+/g, ". ");
        // Brand / system name normalization
        s = s.replace(/\bjam\s*os\b/gi, "Jam OS");
        s = s.replace(/\bjamos\b(?!\s*dot\b)/gi, "Jam OS");
        // Language tokens
        s = s.replace(/\bC\s*#\b/gi, "C sharp");
        s = s.replace(/\bC#\b/gi, "C sharp");
        s = s.replace(/\bC\s*\+\+\b/g, "C plus plus");
        s = s.replace(/\bC\+\+\b/g, "C plus plus");
        s = s.replace(/\bC[_\s-]*sharp\b/gi, "C sharp");
        // Common tech suffixes (three.js, node.tsx, styles.css, data.json)
        s = s.replace(/\b([A-Za-z0-9]+)\.(js|ts|jsx|tsx|css|html|json|sql)\b/gi, (_m, base, ext) => {
            return `${base} ${String(ext).toUpperCase()}`;
        });
        // Project_Link (and common variants, including Project_lLink typo)
        s = s.replace(/\bproject[_\s-]*l+ink\b/gi, linkPhrase);
        // Folder UI label variants like: [LINK: View Full Breakdown]
        s = s.replace(/\[\s*link\s*:\s*view\s*full\s*breakdown\s*\]|\blink\s*:\s*view\s*full\s*breakdown\b/gi, linkPhrase);
        // ONLY special dotted acronym: J.A.M.
        s = s.replace(/\bJ\.A\.M\.?\b/gi, "Jam");
        // Make common UI separators more speech-friendly (titles/categories often use these).
        // Examples: TECHNICAL_EXCELLENCE -> TECHNICAL EXCELLENCE, UI/UX -> UI UX, "A & B" -> "A and B"
        s = s.replace(/([A-Za-z])_+([A-Za-z])/g, "$1 $2");
        s = s.replace(/([A-Za-z])\/([A-Za-z])/g, "$1 $2");
        s = s.replace(/\s+\/\s+/g, " ");
        s = s.replace(/\s*&\s*/g, " and ");
        const capsHeavy = this.isCapsHeavy(s);
        // Mark only true acronyms for fast-letter speech.
        s = s.replace(/\b([A-Za-z]{2,})\b/g, (full, w) => {
            const word = String(w ?? "");
            if (!word)
                return full;
            const upper = word.toUpperCase();
            const isAllCaps = word === upper && /^[A-Z]+$/.test(word);
            if (!isAllCaps)
                return full;
            if (this.ALLCAPS_KEEP_AS_WORD.has(upper))
                return this.toTitleCase(upper);
            if (this.ALLCAPS_STOPWORDS.has(upper))
                return this.toTitleCase(upper);
            if (this.shouldSpellAcronym(upper, capsHeavy)) {
                return `${this.ACRONYM_MARK_L}${upper}${this.ACRONYM_MARK_R}`;
            }
            return this.toTitleCase(upper);
        });
        return s;
    }
    /**
     * Splits a preprocessed string into segments so acronyms can be spoken faster
     * without speeding up the rest of the sentence.
     */
    explodeAcronymSegments(text) {
        const t = String(text ?? "");
        if (!t)
            return [];
        const re = new RegExp(`${this.escapeForRegExp(this.ACRONYM_MARK_L)}([A-Z]{2,8})${this.escapeForRegExp(this.ACRONYM_MARK_R)}`, "g");
        const out = [];
        let last = 0;
        let m;
        while ((m = re.exec(t)) != null) {
            const start = m.index;
            const end = start + m[0].length;
            const before = t.slice(last, start);
            if (before)
                out.push({ text: before, rateMul: 1 });
            const acro = m[1];
            out.push({ text: acro.split("").join("-"), rateMul: this.opts.acronymRateMul });
            last = end;
        }
        const after = t.slice(last);
        if (after)
            out.push({ text: after, rateMul: 1 });
        return out;
    }
    // --------------------------------------------------------------------------
    enqueue(text, resolve, reject) {
        let t = String(text ?? "");
        t = this.preprocessForSpeech(t);
        t = t.replace(/\s+/g, " ").trim();
        if (!t) {
            resolve?.();
            return;
        }
        const segs = this.explodeAcronymSegments(t);
        const items = [];
        const pushChunks = (segText, rateMul) => {
            const clean = String(segText ?? "").replace(/\s+/g, " ").trim();
            if (!clean)
                return;
            const chunks = this.splitIntoChunks(clean, this.opts.maxChunkChars);
            for (const c of chunks)
                items.push({ text: c, rateMul });
        };
        if (segs.length) {
            for (const seg of segs)
                pushChunks(seg.text, seg.rateMul ?? 1);
        }
        else {
            pushChunks(t, 1);
        }
        if (!items.length) {
            resolve?.();
            return;
        }
        // Coalesce rapid-fire sync delta utterances into natural phrase chunks.
        // This dramatically improves cadence at paragraph endings (prevents end-of-line speed-up/slur).
        if (!resolve && !reject && items.length === 1) {
            const now = (typeof performance !== "undefined" && typeof performance.now === "function")
                ? performance.now()
                : Date.now();
            const it0 = items[0];
            const isStreamish = (String(it0.text).length <= 90);
            const last = this.queue.length > 0 ? this.queue[this.queue.length - 1] : null;
            const canMerge = isStreamish &&
                !!last &&
                !last.resolve &&
                !last.reject &&
                last.rateMul === it0.rateMul &&
                (now - this.lastStreamEnqueueAt) <= this.STREAM_COALESCE_MS &&
                (String(last.text).length + 1 + String(it0.text).length) <= this.STREAM_COALESCE_MAX_CHARS;
            if (canMerge) {
                last.text = (String(last.text) + " " + String(it0.text)).replace(/\s+/g, " ").trim();
                this.lastStreamEnqueueAt = now;
                this.pump();
                return;
            }
            this.lastStreamEnqueueAt = isStreamish ? now : 0;
        }
        else if (!resolve && !reject) {
            this.lastStreamEnqueueAt = 0;
        }
        // Only the last chunk resolves/rejects to keep deterministic sequencing.
        items[items.length - 1].resolve = resolve;
        items[items.length - 1].reject = reject;
        for (const it of items)
            this.queue.push(it);
        this.pump();
    }
    splitIntoChunks(text, maxChars) {
        const t = String(text ?? "").replace(/\s+/g, " ").trim();
        if (!t)
            return [];
        if (t.length <= maxChars)
            return [t];
        // Prefer sentence-ish splits first.
        const sentences = t.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map(s => s.trim()).filter(Boolean) ?? [t];
        const chunks = [];
        let cur = "";
        const pushCur = () => {
            const c = cur.trim();
            if (c)
                chunks.push(c);
            cur = "";
        };
        const pushLong = (seg) => {
            const s = seg.trim();
            if (!s)
                return;
            if (s.length <= maxChars) {
                chunks.push(s);
                return;
            }
            let start = 0;
            while (start < s.length) {
                let end = Math.min(start + maxChars, s.length);
                if (end < s.length) {
                    const lastSpace = s.lastIndexOf(" ", end);
                    if (lastSpace > start + 40)
                        end = lastSpace;
                }
                chunks.push(s.slice(start, end).trim());
                start = end;
                while (s[start] === " ")
                    start++;
            }
        };
        for (const s of sentences) {
            if (!s)
                continue;
            const next = cur ? (cur + " " + s).trim() : s;
            if (next.length <= maxChars) {
                cur = next;
            }
            else {
                pushCur();
                pushLong(s);
            }
        }
        pushCur();
        return chunks.filter(Boolean);
    }
    requestMusicDuck(text) {
        if (this.muted)
            return; // critical: no ducking when muted
        const mm = window.musicManager;
        if (!mm?.agentDuck)
            return;
        const chars = Math.max(0, text.length);
        const holdMin = this.mode === "full" ? this.opts.holdMinFullMs : this.opts.holdMinSingleMs;
        const holdPerChar = this.mode === "full" ? this.opts.holdPerCharFullMs : this.opts.holdPerCharSingleMs;
        const mult = this.mode === "full" ? this.opts.duckMultFull : this.opts.duckMultSingle;
        const hold = Math.min(this.opts.holdMaxMs, Math.round(holdMin + chars * holdPerChar));
        try {
            mm.agentDuck(hold, mult);
        }
        catch { }
    }
    estimateHoldMs(text) {
        const chars = Math.max(0, String(text ?? "").length);
        const holdMin = this.mode === "full" ? this.opts.holdMinFullMs : this.opts.holdMinSingleMs;
        const holdPerChar = this.mode === "full" ? this.opts.holdPerCharFullMs : this.opts.holdPerCharSingleMs;
        return Math.min(this.opts.holdMaxMs, Math.round(holdMin + chars * holdPerChar));
    }
    startSilentTimer(holdMs, text, onComplete) {
        this.clearSilentTimer();
        this.silentTimerText = String(text ?? "");
        this.silentTimerOnComplete = onComplete;
        this.silentTimerRemainingMs = Math.max(1, Math.round(holdMs));
        this.silentTimerDueAt = performance.now() + this.silentTimerRemainingMs;
        this.silentTimer = window.setTimeout(() => {
            this.silentTimer = null;
            this.silentTimerDueAt = 0;
            this.silentTimerRemainingMs = 0;
            const done = this.silentTimerOnComplete;
            this.silentTimerOnComplete = null;
            try {
                done?.();
            }
            catch { }
            if (!this.transportPaused)
                this.maybeEmitOwnerClear();
        }, this.silentTimerRemainingMs);
    }
    clearSilentTimer(resetState = true) {
        if (this.silentTimer != null) {
            try {
                clearTimeout(this.silentTimer);
            }
            catch { }
            this.silentTimer = null;
        }
        if (resetState) {
            this.silentTimerDueAt = 0;
            this.silentTimerRemainingMs = 0;
            this.silentTimerText = "";
            this.silentTimerOnComplete = null;
        }
    }
    emitOwnerActive() {
        try {
            window.dispatchEvent(new CustomEvent("jamos:tts-owner-active", { detail: { ownerId: this.ownerId } }));
        }
        catch { }
    }
    maybeEmitOwnerClear() {
        if (this.transportPaused)
            return;
        if (this.speaking)
            return;
        if (this.activeUtterance)
            return;
        if (this.silentTimer != null || this.silentTimerOnComplete)
            return;
        if (this.queue.length > 0 || this.pumping)
            return;
        try {
            window.dispatchEvent(new CustomEvent("jamos:tts-owner-clear", { detail: { ownerId: this.ownerId } }));
        }
        catch { }
    }
    classifySpeechError(e) {
        const raw = String(e?.error ?? e?.name ?? "unknown").toLowerCase();
        if (raw.includes("not-allowed"))
            return "not-allowed";
        if (raw.includes("service-not-allowed"))
            return "service-not-allowed";
        if (raw.includes("security"))
            return "security";
        if (raw.includes("canceled"))
            return "canceled";
        if (raw.includes("interrupted"))
            return "interrupted";
        if (raw.includes("audio-busy"))
            return "audio-busy";
        if (raw.includes("voice-unavailable"))
            return "voice-unavailable";
        if (raw.includes("language-unavailable"))
            return "language-unavailable";
        if (raw.includes("synthesis-failed"))
            return "synthesis-failed";
        if (raw.includes("text-too-long"))
            return "text-too-long";
        if (raw.includes("invalid-argument"))
            return "invalid-argument";
        return "unknown";
    }
    setBlocked(reason) {
        this.ttsBlocked = true;
        this.lastErrorReason = reason;
        try {
            window.__AUTO_AGENT_TTS_BLOCKED__ = true;
        }
        catch { }
        // Let the Agent update UI text immediately.
        try {
            window.dispatchEvent(new CustomEvent("jamos-agent-tts-blocked", { detail: { reason } }));
        }
        catch { }
    }
    emitOrbVis(action, text, charIndex) {
        try {
            const detail = { source: "agent", channel: "agent", action };
            if (typeof text === "string")
                detail.text = text;
            if (Number.isFinite(charIndex))
                detail.charIndex = Number(charIndex);
            // Legacy dedicated events
            if (action === "start" || action === "resume")
                window.dispatchEvent(new CustomEvent("jamos:tts-vis-agent-start", { detail }));
            else if (action === "boundary")
                window.dispatchEvent(new CustomEvent("jamos:tts-vis-agent-boundary", { detail }));
            else
                window.dispatchEvent(new CustomEvent("jamos:tts-vis-agent-end", { detail }));
            // Unified event used by some merged builds
            window.dispatchEvent(new CustomEvent("jamos:tts-vis-agent", { detail }));
        }
        catch { }
    }
    pump() {
        if (this.pumping)
            return;
        this.pumping = true;
        const step = () => {
            if (this.queue.length === 0) {
                this.pumping = false;
                return;
            }
            const item = this.queue.shift();
            const synth = (typeof window !== "undefined") ? window.speechSynthesis : null;
            // SILENT MODE:
            // - If muted OR speech is blocked OR synth missing, advance via a deterministic timer.
            if (this.muted || this.ttsBlocked || !synth) {
                this.speaking = true;
                this.activeUtterance = null;
                this.emitOwnerActive();
                this.emitOrbVis("start", item.text);
                const hold = this.estimateHoldMs(item.text);
                this.clearSilentTimer();
                this.startSilentTimer(hold, item.text, () => {
                    this.speaking = false;
                    this.emitOrbVis("end", item.text);
                    try {
                        item.resolve?.();
                    }
                    catch { }
                    this.maybeEmitOwnerClear();
                    queueMicrotask(step);
                });
                return;
            }
            // If someone else is speaking (accessibility narration, etc), yield.
            try {
                if ((synth.speaking || synth.pending) && this.activeUtterance == null) {
                    this.queue.unshift(item);
                    setTimeout(step, 60);
                    return;
                }
            }
            catch {
                // ignore
            }
            this.requestMusicDuck(item.text);
            try {
                const utter = new SpeechSynthesisUtterance(item.text);
                this.activeUtterance = utter;
                const mul = item.rateMul ?? 1;
                utter.rate = Math.min(10, Math.max(0.1, this.opts.rate * mul));
                utter.pitch = this.opts.pitch;
                utter.volume = this.opts.volume;
                utter.lang = this.opts.lang;
                if (this.selectedVoice)
                    utter.voice = this.selectedVoice;
                utter.onstart = () => { this.speaking = true; this.emitOwnerActive(); this.emitOrbVis("start", item.text); };
                const clear = () => {
                    if (this.activeUtterance === utter)
                        this.activeUtterance = null;
                    this.speaking = false;
                };
                utter.onboundary = (ev) => {
                    const ci = Number(ev?.charIndex ?? 0);
                    this.emitOrbVis("boundary", item.text, ci);
                };
                utter.onend = () => {
                    clear();
                    this.emitOrbVis("end", item.text);
                    try {
                        item.resolve?.();
                    }
                    catch { }
                    this.maybeEmitOwnerClear();
                    queueMicrotask(step);
                };
                utter.onerror = (e) => {
                    const reason = this.classifySpeechError(e);
                    // "not-allowed" is the big one for hover-to-start. We fail soft and keep the agent running.
                    if (reason === "not-allowed" || reason === "service-not-allowed" || reason === "security") {
                        this.setBlocked(reason);
                    }
                    else {
                        this.lastErrorReason = reason;
                    }
                    clear();
                    this.emitOrbVis("end", item.text);
                    // Soft-fail: resolve anyway so scripts continue.
                    try {
                        item.resolve?.();
                    }
                    catch { }
                    this.maybeEmitOwnerClear();
                    queueMicrotask(step);
                };
                synth.speak(utter);
            }
            catch (e) {
                const reason = this.classifySpeechError(e);
                this.lastErrorReason = reason;
                // Soft-fail: resolve anyway.
                this.activeUtterance = null;
                this.speaking = false;
                this.emitOrbVis("end", item.text);
                try {
                    item.resolve?.();
                }
                catch { }
                this.maybeEmitOwnerClear();
                queueMicrotask(step);
            }
        };
        queueMicrotask(step);
    }
}
