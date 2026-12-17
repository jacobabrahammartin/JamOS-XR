const BACKGROUND_TRACK_ID = "tetris-gateway-background";
const BACKGROUND_TRACK_URL = new URL("../../runtime-assets/audio/tetris-gateway-background.mp3", import.meta.url).href;
const BLOCK_POSITIONED_SFX_URL = new URL("../../runtime-assets/audio/xettet-block-positioned.mp3", import.meta.url).href;
const BLOCK_POSITIONED_SFX_VOLUME = 0.56;
/**
 * Browser/XR-safe audio director.
 *
 * Long-form music stays on HTMLMediaElement so the 61-minute track streams and
 * never becomes a decoded-memory requirement. Short placement feedback uses a
 * Web Audio buffer/channel that is created and resumed from the trusted XR
 * launcher gesture. That avoids relying on a second HTMLMediaElement being
 * separately granted autoplay permission on Quest Browser.
 */
export class AudioDirector {
    constructor() {
        this.media = null;
        this.effectsContext = null;
        this.effectsGain = null;
        this.blockPositionedBuffer = null;
        this.blockPositionedLoad = null;
        this.blockPositionedSource = null;
        this.initialized = false;
        this.desiredPlayback = false;
        this.musicVolume = 0.32;
        this.effectsVolume = 1;
        this.activeTrackId = BACKGROUND_TRACK_ID;
        this.lastError = "NONE";
    }
    initializeFromUserGesture() {
        var _a, _b;
        if (!this.media) {
            const media = new Audio();
            media.src = BACKGROUND_TRACK_URL;
            media.loop = true;
            media.preload = "metadata";
            media.volume = this.musicVolume;
            media.setAttribute("playsinline", "");
            media.setAttribute("webkit-playsinline", "");
            media.addEventListener("error", () => {
                var _a, _b;
                const code = (_b = (_a = media.error) === null || _a === void 0 ? void 0 : _a.code) !== null && _b !== void 0 ? _b : "unknown";
                this.lastError = `MEDIA ${code}`;
            });
            this.media = media;
        }
        if (!this.effectsContext) {
            const WindowAudioContext = (_a = window.AudioContext) !== null && _a !== void 0 ? _a : window.webkitAudioContext;
            if (WindowAudioContext) {
                const context = new WindowAudioContext();
                const gain = context.createGain();
                gain.gain.value = this.effectsVolume * BLOCK_POSITIONED_SFX_VOLUME;
                gain.connect(context.destination);
                this.effectsContext = context;
                this.effectsGain = gain;
            }
        }
        // resume() is intentionally initiated synchronously from the trusted user
        // gesture. Loading/decoding the short effect continues asynchronously.
        if (((_b = this.effectsContext) === null || _b === void 0 ? void 0 : _b.state) === "suspended") {
            void this.effectsContext.resume().catch((error) => {
                this.lastError = `EFFECTS RESUME ${error instanceof Error ? error.name : String(error)}`;
            });
        }
        this.ensureBlockPositionedBuffer();
        this.initialized = true;
    }
    async start(selection) {
        this.initializeFromUserGesture();
        if (!this.media)
            return;
        this.activeTrackId = selection.trackId || BACKGROUND_TRACK_ID;
        if (selection.musicMode === "off") {
            this.desiredPlayback = false;
            this.media.pause();
            return;
        }
        this.desiredPlayback = true;
        this.media.loop = true;
        this.media.volume = this.musicVolume;
        try {
            await this.media.play();
            this.lastError = "NONE";
        }
        catch (error) {
            this.lastError = error instanceof Error ? error.name : String(error);
            throw error;
        }
    }
    pause() {
        var _a, _b;
        (_a = this.media) === null || _a === void 0 ? void 0 : _a.pause();
        this.stopBlockPositionedSfx();
        if (((_b = this.effectsContext) === null || _b === void 0 ? void 0 : _b.state) === "running")
            void this.effectsContext.suspend().catch(() => undefined);
    }
    resume() {
        var _a;
        if (((_a = this.effectsContext) === null || _a === void 0 ? void 0 : _a.state) === "suspended") {
            void this.effectsContext.resume().catch((error) => {
                this.lastError = `EFFECTS RESUME ${error instanceof Error ? error.name : String(error)}`;
            });
        }
        if (!this.media || !this.desiredPlayback)
            return;
        void this.media.play().then(() => {
            this.lastError = "NONE";
        }).catch((error) => {
            this.lastError = error instanceof Error ? error.name : String(error);
        });
    }
    stop() {
        var _a;
        this.desiredPlayback = false;
        if (this.media) {
            this.media.pause();
            try {
                this.media.currentTime = 0;
            }
            catch { /* metadata may not be available yet */ }
        }
        this.stopBlockPositionedSfx();
        if (((_a = this.effectsContext) === null || _a === void 0 ? void 0 : _a.state) === "running")
            void this.effectsContext.suspend().catch(() => undefined);
    }
    setMix(settings) {
        this.musicVolume = Math.max(0, Math.min(1, settings.musicVolume));
        this.effectsVolume = Math.max(0, Math.min(1, settings.effectsVolume));
        if (this.media)
            this.media.volume = this.musicVolume;
        if (this.effectsGain)
            this.effectsGain.gain.value = this.effectsVolume * BLOCK_POSITIONED_SFX_VOLUME;
    }
    handlePresentationEvents(events) {
        for (const event of events) {
            if (event.type !== "PIECE_LOCKED")
                continue;
            this.playBlockPositionedSfx();
        }
    }
    ensureBlockPositionedBuffer() {
        if (this.blockPositionedBuffer || this.blockPositionedLoad || !this.effectsContext)
            return;
        const context = this.effectsContext;
        this.blockPositionedLoad = fetch(BLOCK_POSITIONED_SFX_URL, { cache: "force-cache", credentials: "same-origin" })
            .then((response) => {
            if (!response.ok)
                throw new Error(`HTTP ${response.status}`);
            return response.arrayBuffer();
        })
            .then((bytes) => context.decodeAudioData(bytes))
            .then((buffer) => {
            this.blockPositionedBuffer = buffer;
            this.lastError = "NONE";
        })
            .catch((error) => {
            this.lastError = `BLOCK SFX LOAD ${error instanceof Error ? error.message : String(error)}`;
        })
            .finally(() => {
            this.blockPositionedLoad = null;
        });
    }
    playBlockPositionedSfx() {
        const context = this.effectsContext;
        const gain = this.effectsGain;
        const buffer = this.blockPositionedBuffer;
        if (!context || !gain || !buffer || this.effectsVolume <= 0) {
            this.ensureBlockPositionedBuffer();
            return;
        }
        // One bounded voice: retrigger the authored attack for each lock rather
        // than stacking the complete 2.43-second sample during fast/autoplay play.
        this.stopBlockPositionedSfx();
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(gain);
        source.onended = () => {
            if (this.blockPositionedSource === source)
                this.blockPositionedSource = null;
            source.disconnect();
        };
        this.blockPositionedSource = source;
        source.start(0);
    }
    stopBlockPositionedSfx() {
        const source = this.blockPositionedSource;
        this.blockPositionedSource = null;
        if (!source)
            return;
        try {
            source.stop(0);
        }
        catch { /* source may already have ended */ }
        try {
            source.disconnect();
        }
        catch { /* already disconnected */ }
    }
    getDiagnostics() {
        var _a, _b;
        return {
            initialized: this.initialized,
            playing: Boolean(this.media && !this.media.paused && !this.media.ended),
            volume: this.musicVolume,
            trackId: this.activeTrackId,
            effectsState: (_b = (_a = this.effectsContext) === null || _a === void 0 ? void 0 : _a.state) !== null && _b !== void 0 ? _b : "unavailable",
            placementSfxReady: this.blockPositionedBuffer !== null,
            error: this.lastError,
        };
    }
}
export const DEFAULT_BACKGROUND_TRACK_ID = BACKGROUND_TRACK_ID;

// PASS69.392 embedded lifecycle: close live audio resources when the temporary
// Gateway challenge is torn down. Browser/module caching may remain, but no
// active media or AudioContext is intentionally retained by JamOS.
AudioDirector.prototype.dispose = async function dispose() {
    try { this.stop(); } catch {}
    if (this.media) {
        try { this.media.removeAttribute("src"); this.media.load(); } catch {}
        this.media = null;
    }
    try { this.effectsGain?.disconnect?.(); } catch {}
    this.effectsGain = null;
    this.blockPositionedBuffer = null;
    this.blockPositionedLoad = null;
    this.blockPositionedSource = null;
    const context = this.effectsContext;
    this.effectsContext = null;
    if (context && context.state !== "closed") {
        try { await context.close(); } catch {}
    }
    this.initialized = false;
};
