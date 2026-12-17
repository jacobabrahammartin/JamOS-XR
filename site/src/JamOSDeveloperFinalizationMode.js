/*──────────────────────────────────────────────────────────────────────────────
  JamOSDeveloperFinalizationMode.ts — Pass 69.15 media finalization policy layer

  Purpose
  -------
  Quest XR must be testable without requiring imported music/videos, and missing
  media must never destabilize the immersive runtime. Developer Finalization Mode
  is a real POLICY LAYER (not a single condition) that suppresses heavy media
  loading/playback while preserving UI structure and semantic state.

  When enabled (default ON for this debugging/finalization phase):
    - Do not load/fetch/play real audio.
    - Do not load/fetch/play real video.
    - Do not create video textures from (possibly missing) video sources.
    - Do not retry missing media forever / spam console.
    - Preserve MP3/player UI structure.
    - Preserve playlist/card/media SEMANTIC state (track list, indices, titles).
    - Preserve placeholder state.
    - Do NOT affect PNG/box-art/UI textures or XR-specific texture assets.

  This module holds no THREE references and performs no rendering. Media code
  consults the singleton via the shouldSuppress* gates and reports suppressed
  loads via the record* methods, so the diagnostics prove what was suppressed.

  Diagnostics:
    window.__JAMOS_DEVELOPER_FINALIZATION_MODE_REPORT__()
    window.__JAMOS_SET_DEVELOPER_FINALIZATION_MODE__(enabled: boolean)
──────────────────────────────────────────────────────────────────────────────*/
export class JamOSDeveloperFinalizationMode {
    enabled = true;
    mediaRuntimePolicy = "proxy-video-audio";
    ctx = {};
    lastSuppressedAudioSrc = null;
    lastSuppressedVideoSrc = null;
    suppressedAudioLoads = 0;
    suppressedVideoLoads = 0;
    suppressedVideoTextures = 0;
    constructor(opts) {
        if (opts?.enabled === false)
            this.enabled = false;
        if (opts?.ctx)
            this.ctx = opts.ctx;
        this.syncGlobalFlags();
    }
    setContext(ctx) {
        this.ctx = { ...this.ctx, ...ctx };
    }
    setEnabled(enabled) {
        this.enabled = !!enabled;
        this.syncGlobalFlags();
        this.emitPolicyChange("enabled");
    }
    isEnabled() {
        return this.enabled;
    }
    setMediaRuntimePolicy(policy) {
        if (policy !== "real-media" &&
            policy !== "no-media" &&
            policy !== "proxy-video" &&
            policy !== "proxy-video-audio")
            return;
        this.mediaRuntimePolicy = policy;
        this.syncGlobalFlags();
        this.emitPolicyChange("media-policy");
    }
    getMediaRuntimePolicy() {
        return this.enabled ? this.mediaRuntimePolicy : "real-media";
    }
    emitPolicyChange(reason) {
        try {
            window.dispatchEvent(new CustomEvent("jamos:developer-finalization-policy-change", { detail: { reason, enabled: this.enabled, mediaRuntimePolicy: this.getMediaRuntimePolicy() } }));
        }
        catch { }
    }
    syncGlobalFlags() {
        try {
            const policy = this.getMediaRuntimePolicy();
            window.__JAMOS_FINALIZATION_MEDIA_POLICY__ = policy;
            window.__JAMOS_FINALIZATION_SUPPRESS_REAL_MEDIA__ =
                policy !== "real-media";
            window.__JAMOS_FINALIZATION_SUPPRESS_VIDEO__ =
                policy === "no-media";
            window.__JAMOS_FINALIZATION_USE_PROXY_VIDEO__ =
                policy === "proxy-video" || policy === "proxy-video-audio";
            window.__JAMOS_FINALIZATION_USE_PROXY_AUDIO__ =
                policy === "proxy-video-audio";
        }
        catch { }
    }
    /*── Policy gates (consulted by media code) ───────────────────────────────*/
    shouldSuppressAudio() {
        const policy = this.getMediaRuntimePolicy();
        return policy === "no-media" || policy === "proxy-video";
    }
    shouldSuppressBootAudio() {
        const policy = this.getMediaRuntimePolicy();
        return policy === "no-media" || policy === "proxy-video";
    }
    shouldSuppressVideo() {
        return this.getMediaRuntimePolicy() === "no-media";
    }
    shouldSuppressVideoTexture() {
        return this.getMediaRuntimePolicy() === "no-media";
    }
    shouldSuppressMediaNetworkFetch() {
        return this.getMediaRuntimePolicy() === "no-media";
    }
    shouldUseProxyVideo() {
        const p = this.getMediaRuntimePolicy();
        return p === "proxy-video" || p === "proxy-video-audio";
    }
    shouldUseProxyAudio() {
        return this.getMediaRuntimePolicy() === "proxy-video-audio";
    }
    shouldSuppressRealMedia() {
        return this.getMediaRuntimePolicy() !== "real-media";
    }
    /** Broad heavy-media gate used by XR runtime and the dormancy authority. True only when no runtime media should load. */
    shouldSuppressHeavyMediaLoading() {
        return this.getMediaRuntimePolicy() === "no-media";
    }
    /*── Suppression telemetry ────────────────────────────────────────────────*/
    recordSuppressedAudio(src) {
        if (src)
            this.lastSuppressedAudioSrc = String(src);
        this.suppressedAudioLoads += 1;
    }
    recordSuppressedVideo(src) {
        if (src)
            this.lastSuppressedVideoSrc = String(src);
        this.suppressedVideoLoads += 1;
    }
    recordSuppressedVideoTexture(src) {
        if (src)
            this.lastSuppressedVideoSrc = String(src);
        this.suppressedVideoTextures += 1;
    }
    /*── Reporting ─────────────────────────────────────────────────────────────*/
    getMediaPolicy() {
        return {
            mode: this.getMediaRuntimePolicy(),
            audioSuppressed: this.shouldSuppressAudio(),
            bootAudioSuppressed: this.shouldSuppressBootAudio(),
            videoSuppressed: this.shouldSuppressVideo(),
            videoTextureSuppressed: this.shouldSuppressVideoTexture(),
            mediaNetworkFetchSuppressed: this.shouldSuppressMediaNetworkFetch(),
            proxyVideoAllowed: this.shouldUseProxyVideo(),
            proxyAudioAllowed: this.shouldUseProxyAudio(),
            realMediaSuppressed: this.shouldSuppressRealMedia(),
        };
    }
    buildReport() {
        const playlistTrackCount = (() => {
            try {
                return Number(this.ctx.getPlaylistTrackCount?.() ?? 0) | 0;
            }
            catch {
                return 0;
            }
        })();
        const placeholderTrackCount = (() => {
            try {
                return Number(this.ctx.getPlaceholderTrackCount?.() ?? 0) | 0;
            }
            catch {
                return 0;
            }
        })();
        const policy = this.getMediaPolicy();
        return {
            enabled: this.enabled,
            mediaPolicy: policy,
            mediaRuntimePolicy: policy.mode,
            audioSuppressed: policy.audioSuppressed,
            bootAudioSuppressed: policy.bootAudioSuppressed,
            videoSuppressed: policy.videoSuppressed,
            videoTextureSuppressed: policy.videoTextureSuppressed,
            mediaNetworkFetchSuppressed: policy.mediaNetworkFetchSuppressed,
            playlistTrackCount,
            placeholderTrackCount,
            lastSuppressedAudioSrc: this.lastSuppressedAudioSrc,
            lastSuppressedVideoSrc: this.lastSuppressedVideoSrc,
            suppressedAudioLoads: this.suppressedAudioLoads,
            suppressedVideoLoads: this.suppressedVideoLoads,
            suppressedVideoTextures: this.suppressedVideoTextures,
        };
    }
    installDiagnostics() {
        try {
            const w = window;
            w.__JAMOS_DEVELOPER_FINALIZATION_MODE_REPORT__ = () => this.buildReport();
            w.__JAMOS_SET_DEVELOPER_FINALIZATION_MODE__ = (enabled) => {
                this.setEnabled(enabled);
                return this.enabled;
            };
            w.__JAMOS_SET_DEVELOPER_FINALIZATION_MEDIA_POLICY__ = (policy) => {
                this.setMediaRuntimePolicy(policy);
                return this.getMediaRuntimePolicy();
            };
        }
        catch {
            /* window unavailable — diagnostics are best-effort only */
        }
    }
}
/*──────────────────────────────────────────────────────────────────────────────
  Singleton accessor — media code consults this directly without depending on
  main.ts module init order.
──────────────────────────────────────────────────────────────────────────────*/
let __singleton = null;
export function getJamOSDeveloperFinalizationMode() {
    if (!__singleton)
        __singleton = new JamOSDeveloperFinalizationMode();
    return __singleton;
}
