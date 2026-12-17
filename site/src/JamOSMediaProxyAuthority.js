/*──────────────────────────────────────────────────────────────────────────────
  JamOSMediaProxyAuthority.ts — Pass 69.18 lightweight media proxy layer

  Purpose
  -------
  During XR stabilization, Jam OS should exercise the real media UI/SemanticBrain
  state without loading the full production video/music payload. This authority
  resolves lightweight proxy runtime sources without mutating real card/project
  metadata, playlist definitions, or the production media pipeline.

  Proxy set:
    - entry video: plays once for explicit/open media contexts
    - loop video: lightweight looping preview/minimized/spotlight video
    - audio track: one safe loopable music track for the player/playlist
    - boot/system tone: one safe one-shot startup/system tone

  Diagnostics:
    window.__JAMOS_MEDIA_PROXY_AUTHORITY_REPORT__()
──────────────────────────────────────────────────────────────────────────────*/
const DEFAULT_ENTRY_VIDEO = "/media_proxy/jamos_proxy_entry.mp4";
const DEFAULT_LOOP_VIDEO = "/media_proxy/jamos_proxy_loop.mp4";
const DEFAULT_AUDIO = "/media_proxy/software_development_bounce.m4a";
const DEFAULT_BOOT_TONE = "/media_proxy/jam_os_dev_boot_tone.mp3";
function cleanPolicy(input) {
    const raw = String(input ?? "").trim();
    if (raw === "real-media" || raw === "no-media" || raw === "proxy-video" || raw === "proxy-video-audio")
        return raw;
    return "proxy-video-audio";
}
function toSemanticId(value, fallback) {
    const raw = String(value ?? "").trim();
    return raw || fallback;
}
export class JamOSMediaProxyAuthority {
    ctx = {};
    entryVideoSrc = DEFAULT_ENTRY_VIDEO;
    loopVideoSrc = DEFAULT_LOOP_VIDEO;
    audioProxySrc = DEFAULT_AUDIO;
    bootToneProxySrc = DEFAULT_BOOT_TONE;
    entryPlayed = new Map();
    currentSemanticMediaId = null;
    currentRuntimeVideoSrc = null;
    currentRuntimeAudioSrc = null;
    currentRuntimeSystemSoundSrc = null;
    runtimeVideoSourceKind = "none";
    runtimeAudioSourceKind = "none";
    runtimeSystemSoundSourceKind = "none";
    bootTonePlayedThisSession = false;
    loopActive = false;
    lastSwitchReason = null;
    lastSuppressionReason = null;
    lastResolvedRealVideoSrc = null;
    lastResolvedRealAudioSrc = null;
    webVideoUsingProxy = false;
    xrVideoUsingProxy = false;
    videoTextureUsingProxy = false;
    audioUsingProxy = false;
    videoProxyResolutions = 0;
    audioProxyResolutions = 0;
    systemSoundProxyResolutions = 0;
    setContext(ctx) {
        this.ctx = { ...this.ctx, ...ctx };
    }
    getPolicy() {
        try {
            return cleanPolicy(this.ctx.getPolicy?.());
        }
        catch {
            return "proxy-video-audio";
        }
    }
    isEnabled() {
        const p = this.getPolicy();
        return p === "proxy-video" || p === "proxy-video-audio";
    }
    allowsProxyVideo() {
        const p = this.getPolicy();
        return p === "proxy-video" || p === "proxy-video-audio";
    }
    hasRealPlaylistTracks() {
        try {
            return !!this.ctx.hasRealPlaylistTracks?.();
        }
        catch {
            return false;
        }
    }
    allowsProxyAudio() {
        if (this.hasRealPlaylistTracks())
            return false;
        return this.getPolicy() === "proxy-video-audio";
    }
    suppressesRealMedia() {
        return this.getPolicy() !== "real-media";
    }
    getProxyAudioTrack() {
        if (!this.allowsProxyAudio())
            return null;
        return { title: "Software Development Bounce", src: this.audioProxySrc };
    }
    getProxyBootToneSource() {
        return this.allowsProxyAudio() ? this.bootToneProxySrc : null;
    }
    resolveSystemSoundSource(opts) {
        const context = opts.context ?? "unknown";
        const realSrc = opts.realSrc ? String(opts.realSrc) : null;
        const policy = this.getPolicy();
        const semanticMediaId = `system-sound:${context}`;
        if (policy === "no-media" || policy === "proxy-video") {
            this.lastSuppressionReason = `system sound suppressed by ${policy} policy (${context})`;
            this.currentRuntimeSystemSoundSrc = null;
            this.runtimeSystemSoundSourceKind = "none";
            return { src: null, sourceKind: "none", semanticMediaId, realSrc, shouldLoop: false, title: "", reason: this.lastSuppressionReason };
        }
        if (realSrc) {
            this.currentRuntimeSystemSoundSrc = realSrc;
            this.runtimeSystemSoundSourceKind = "real";
            this.lastSwitchReason = `real system sound resolved before proxy for ${context}`;
            return { src: realSrc, sourceKind: "real", semanticMediaId, realSrc, shouldLoop: false, title: "", reason: this.lastSwitchReason };
        }
        if (policy === "proxy-video-audio") {
            this.systemSoundProxyResolutions += 1;
            this.currentRuntimeSystemSoundSrc = this.bootToneProxySrc;
            this.runtimeSystemSoundSourceKind = "proxy-boot";
            this.bootTonePlayedThisSession = true;
            this.lastSwitchReason = `proxy-boot resolved for ${context}`;
            return { src: this.bootToneProxySrc, sourceKind: "proxy-boot", semanticMediaId, realSrc, shouldLoop: false, title: "Jam OS Dev Boot Tone", reason: this.lastSwitchReason };
        }
        this.currentRuntimeSystemSoundSrc = realSrc;
        this.runtimeSystemSoundSourceKind = realSrc ? "real" : "none";
        return { src: realSrc, sourceKind: this.runtimeSystemSoundSourceKind, semanticMediaId, realSrc, shouldLoop: false, title: "", reason: `real system sound policy (${context})` };
    }
    resetEntryState(semanticMediaId, reason = "manual-reset") {
        if (semanticMediaId)
            this.entryPlayed.delete(String(semanticMediaId));
        else
            this.entryPlayed.clear();
        this.loopActive = false;
        this.lastSwitchReason = reason;
    }
    markEntryComplete(semanticMediaId, reason = "entry-ended") {
        const id = toSemanticId(semanticMediaId, "default-video");
        this.entryPlayed.set(id, true);
        this.loopActive = true;
        this.lastSwitchReason = reason;
    }
    resolveVideoSource(opts) {
        const context = opts.context ?? "unknown";
        const semanticMediaId = toSemanticId(opts.semanticMediaId ?? opts.realSrc, `video:${context}`);
        const realSrc = opts.realSrc ? String(opts.realSrc) : null;
        this.currentSemanticMediaId = semanticMediaId;
        this.lastResolvedRealVideoSrc = realSrc;
        const policy = this.getPolicy();
        if (policy === "no-media") {
            this.lastSuppressionReason = `video suppressed by no-media policy (${context})`;
            this.currentRuntimeVideoSrc = null;
            this.runtimeVideoSourceKind = "none";
            return { src: null, sourceKind: "none", semanticMediaId, realSrc, shouldLoop: false, reason: this.lastSuppressionReason };
        }
        if (realSrc) {
            this.currentRuntimeVideoSrc = realSrc;
            this.runtimeVideoSourceKind = "real";
            return { src: realSrc, sourceKind: "real", semanticMediaId, realSrc, shouldLoop: true, reason: `real video src preferred before proxy (${context})` };
        }
        if (!this.allowsProxyVideo()) {
            this.currentRuntimeVideoSrc = realSrc;
            this.runtimeVideoSourceKind = realSrc ? "real" : "none";
            return { src: realSrc, sourceKind: this.runtimeVideoSourceKind, semanticMediaId, realSrc, shouldLoop: true, reason: `real media policy (${context})` };
        }
        const entryAlreadyPlayed = this.entryPlayed.get(semanticMediaId) === true;
        const entryContext = context === "entry" || context === "modal" || opts.preferEntry === true;
        const useEntry = entryContext && !entryAlreadyPlayed;
        const src = useEntry ? this.entryVideoSrc : this.loopVideoSrc;
        const sourceKind = useEntry ? "proxy-entry" : "proxy-loop";
        const shouldLoop = !useEntry;
        this.videoProxyResolutions += 1;
        this.currentRuntimeVideoSrc = src;
        this.runtimeVideoSourceKind = sourceKind;
        this.loopActive = sourceKind === "proxy-loop";
        this.lastSwitchReason = `${sourceKind} resolved for ${context}`;
        if (opts.surface === "web")
            this.webVideoUsingProxy = true;
        if (opts.surface === "xr")
            this.xrVideoUsingProxy = true;
        if (context === "cardrail" || context === "spatial-card" || context === "preview" || context === "spotlight")
            this.videoTextureUsingProxy = true;
        return { src, sourceKind, semanticMediaId, realSrc, shouldLoop, reason: this.lastSwitchReason };
    }
    resolveAudioSource(opts) {
        const context = opts.context ?? "unknown";
        const semanticMediaId = toSemanticId(opts.semanticMediaId ?? opts.realSrc, `audio:${context}`);
        const realSrc = opts.realSrc ? String(opts.realSrc) : null;
        this.currentSemanticMediaId = semanticMediaId;
        this.lastResolvedRealAudioSrc = realSrc;
        const policy = this.getPolicy();
        if (policy === "no-media" || policy === "proxy-video") {
            this.lastSuppressionReason = `audio suppressed by ${policy} policy (${context})`;
            this.currentRuntimeAudioSrc = null;
            this.runtimeAudioSourceKind = "none";
            return { src: null, sourceKind: "none", semanticMediaId, realSrc, shouldLoop: false, title: String(opts.title ?? ""), reason: this.lastSuppressionReason };
        }
        if (realSrc) {
            this.currentRuntimeAudioSrc = realSrc;
            this.runtimeAudioSourceKind = "real";
            return { src: realSrc, sourceKind: "real", semanticMediaId, realSrc, shouldLoop: true, title: String(opts.title ?? ""), reason: `real audio src preferred before proxy (${context})` };
        }
        if (policy === "proxy-video-audio") {
            this.audioProxyResolutions += 1;
            this.audioUsingProxy = true;
            this.currentRuntimeAudioSrc = this.audioProxySrc;
            this.runtimeAudioSourceKind = "proxy-audio";
            this.lastSwitchReason = `proxy-audio resolved for ${context}`;
            return { src: this.audioProxySrc, sourceKind: "proxy-audio", semanticMediaId, realSrc, shouldLoop: true, title: "Software Development Bounce", reason: this.lastSwitchReason };
        }
        this.currentRuntimeAudioSrc = realSrc;
        this.runtimeAudioSourceKind = realSrc ? "real" : "none";
        return { src: realSrc, sourceKind: this.runtimeAudioSourceKind, semanticMediaId, realSrc, shouldLoop: true, title: String(opts.title ?? ""), reason: `real media policy (${context})` };
    }
    installDiagnostics() {
        try {
            window.__JAMOS_MEDIA_PROXY_AUTHORITY_REPORT__ = () => this.buildReport();
            window.__JAMOS_MEDIA_PROXY_AUTHORITY__ = this;
        }
        catch { }
    }
    buildReport() {
        const entryPlayedState = {};
        try {
            this.entryPlayed.forEach((v, k) => { entryPlayedState[k] = !!v; });
        }
        catch { }
        return {
            enabled: this.isEnabled(),
            policy: this.getPolicy(),
            entryVideoSrc: this.entryVideoSrc,
            loopVideoSrc: this.loopVideoSrc,
            audioProxySrc: this.audioProxySrc,
            bootToneProxySrc: this.bootToneProxySrc,
            currentSemanticMediaId: this.currentSemanticMediaId ?? (() => { try {
                return this.ctx.getCurrentSemanticMediaId?.() ?? null;
            }
            catch {
                return null;
            } })(),
            currentRuntimeVideoSrc: this.currentRuntimeVideoSrc,
            currentRuntimeAudioSrc: this.currentRuntimeAudioSrc,
            currentRuntimeSystemSoundSrc: this.currentRuntimeSystemSoundSrc,
            runtimeVideoSourceKind: this.runtimeVideoSourceKind,
            runtimeAudioSourceKind: this.runtimeAudioSourceKind,
            runtimeSystemSoundSourceKind: this.runtimeSystemSoundSourceKind,
            bootTonePlayedThisSession: this.bootTonePlayedThisSession,
            entryPlayedState,
            loopActive: this.loopActive,
            proxyAudioLoopEnabled: this.allowsProxyAudio(),
            realMediaSuppressed: this.suppressesRealMedia(),
            developerFinalizationModeEnabled: !!(() => { try {
                return this.ctx.isDeveloperFinalizationEnabled?.() ?? false;
            }
            catch {
                return false;
            } })(),
            hasRealPlaylistTracks: this.hasRealPlaylistTracks(),
            audioProxySuppressedByRealTracks: this.hasRealPlaylistTracks(),
            webVideoUsingProxy: this.webVideoUsingProxy,
            xrVideoUsingProxy: this.xrVideoUsingProxy,
            videoTextureUsingProxy: this.videoTextureUsingProxy,
            audioUsingProxy: this.audioUsingProxy,
            lastSwitchReason: this.lastSwitchReason,
            lastSuppressionReason: this.lastSuppressionReason,
            lastResolvedRealVideoSrc: this.lastResolvedRealVideoSrc,
            lastResolvedRealAudioSrc: this.lastResolvedRealAudioSrc,
            videoProxyResolutions: this.videoProxyResolutions,
            audioProxyResolutions: this.audioProxyResolutions,
            systemSoundProxyResolutions: this.systemSoundProxyResolutions,
        };
    }
}
let __singleton = null;
export function getJamOSMediaProxyAuthority() {
    if (!__singleton)
        __singleton = new JamOSMediaProxyAuthority();
    return __singleton;
}
