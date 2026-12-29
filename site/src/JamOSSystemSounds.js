/*──────────────────────────────────────────────────────────────────────────────
  JamOSSystemSounds.ts • ZENITH EDITION (SYSTEM_SOUNDS POOL)
  - Uses pooled HTMLAudioElement playback only.
  - Uses real files from /public/system_sounds only.
  - No procedural fallback, no WebAudio dependency.
  - Keeps the stable convenience API already used by the project.
──────────────────────────────────────────────────────────────────────────────*/
const clamp01 = (v) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
const clampSigned = (v) => Math.max(-1, Math.min(1, Number.isFinite(v) ? v : 0));
export class JamOSSystemSounds {
    static _instance;
    _isLoaded = false;
    _isUnlocked = false;
    _debug = true;
    isMuted = false;
    useMasterScaling = true;
    _systemMasterVolume = 0.55;
    _mix = {
        hover: 0.35,
        scroll_rail: 0.55,
        scroll_grid: 0.45,
        confirm: 0.65,
        back: 0.55,
        folder_open: 0.62,
        folder_close: 0.55,
        dock_elevate: 0.58,
        typewriter: 0.25,
        dock_pop: 0.5,
        card_maximize: 0.62,
        card_minimize: 0.58,
        window_open: 0.62,
        window_close: 0.55,
    };
    _poolSizes = {
        hover: 5,
        scroll_rail: 4,
        scroll_grid: 4,
        confirm: 5,
        back: 4,
        folder_open: 4,
        folder_close: 4,
        dock_elevate: 4,
        typewriter: 6,
        dock_pop: 4,
        card_maximize: 4,
        card_minimize: 4,
        window_open: 4,
        window_close: 4,
        __swipe_left: 4,
        __swipe_right: 4,
    };
    /*
      These candidate lists intentionally stay in /system_sounds.
      Two names in the screenshot were truncated, so the defaults include a few
      safe filename variants. Once you confirm the exact names in your folder,
      you can tighten these lists with configureSources().
    */
    _sources = {
        hover: [
            "/system_sounds/click.mp3",
        ],
        scroll_rail: [
            "/system_sounds/swipe_right.mp3",
            "/system_sounds/swipe_left.mp3",
        ],
        scroll_grid: [
            "/system_sounds/section_selected.mp3",
            "/system_sounds/section_selected_01.mp3",
            "/system_sounds/section-selected.mp3",
            "/system_sounds/click.mp3",
        ],
        confirm: [
            "/system_sounds/section_selected.mp3",
            "/system_sounds/section_selected_01.mp3",
            "/system_sounds/click.mp3",
        ],
        back: [
            "/system_sounds/firstdrop.mp3",
            "/system_sounds/click.mp3",
        ],
        folder_open: [
            "/system_sounds/DigitaldropEchoe.mp3",
            "/system_sounds/DigitaldropEcho.mp3",
            "/system_sounds/digitaldropEcho.mp3",
            "/system_sounds/digital_drop_echo.mp3",
            "/system_sounds/firstdrop.mp3",
        ],
        folder_close: [
            "/system_sounds/firstdrop.mp3",
            "/system_sounds/DigitaldropEchoe.mp3",
            "/system_sounds/DigitaldropEcho.mp3",
            "/system_sounds/digitaldropEcho.mp3",
        ],
        dock_elevate: [
            "/system_sounds/firstdrop.mp3",
            "/system_sounds/section_selected.mp3",
            "/system_sounds/click.mp3",
        ],
        typewriter: [
            "/system_sounds/click.mp3",
        ],
        dock_pop: [
            "/system_sounds/firstdrop.mp3",
            "/system_sounds/click.mp3",
        ],
        card_maximize: [
            "/system_sounds/card_maximize.mp3",
            "/system_sounds/maximize.mp3",
            "/system_sounds/window_maximize.mp3",
            "/system_sounds/section_selected.mp3",
            "/system_sounds/click.mp3",
        ],
        card_minimize: [
            "/system_sounds/card_minimize.mp3",
            "/system_sounds/minimize.mp3",
            "/system_sounds/window_minimize.mp3",
            "/system_sounds/firstdrop.mp3",
            "/system_sounds/click.mp3",
        ],
        window_open: [
            "/system_sounds/window_open.mp3",
            "/system_sounds/window_maximize.mp3",
            "/system_sounds/DigitaldropEchoe.mp3",
            "/system_sounds/DigitaldropEcho.mp3",
            "/system_sounds/digitaldropEcho.mp3",
            "/system_sounds/section_selected.mp3",
            "/system_sounds/click.mp3",
        ],
        window_close: [
            "/system_sounds/window_close.mp3",
            "/system_sounds/window_minimize.mp3",
            "/system_sounds/firstdrop.mp3",
            "/system_sounds/DigitaldropEchoe.mp3",
            "/system_sounds/DigitaldropEcho.mp3",
            "/system_sounds/digitaldropEcho.mp3",
            "/system_sounds/click.mp3",
        ],
        __swipe_left: [
            "/system_sounds/swipe_left.mp3",
        ],
        __swipe_right: [
            "/system_sounds/swipe_right.mp3",
        ],
    };
    _resolvedUrls = new Map();
    _pools = new Map();
    _cursors = new Map();
    _runtimeMode = "web";
    _allowInWeb = true;
    _allowInXRBrowserWeb = true;
    _allowInImmersiveXR = false;
    _runtimeSuspended = true;
    _unlockListenersInstalled = false;
    _unlockHandler = () => {
        void this.unlock();
    };
    constructor() { }
    setRuntimeMode(mode) {
        this._runtimeMode = mode;
        this.syncRuntimeIsolation();
    }
    configureRuntimePolicy(opts) {
        if (typeof opts.allowInWeb === "boolean")
            this._allowInWeb = opts.allowInWeb;
        if (typeof opts.allowInXRBrowserWeb === "boolean")
            this._allowInXRBrowserWeb = opts.allowInXRBrowserWeb;
        if (typeof opts.allowInImmersiveXR === "boolean")
            this._allowInImmersiveXR = opts.allowInImmersiveXR;
        this.syncRuntimeIsolation();
    }
    isRuntimeAllowed() {
        return this.computeRuntimeAllowed();
    }
    suspendRuntime() {
        this._runtimeSuspended = true;
        this.uninstallUnlockListeners();
        this.stopAll();
    }
    resumeRuntime() {
        this._runtimeSuspended = false;
        this.syncRuntimeIsolation();
    }
    static get i() {
        if (!this._instance)
            this._instance = new JamOSSystemSounds();
        return this._instance;
    }
    setDebug(v) {
        this._debug = !!v;
    }
    setEnabled(v) {
        this.isMuted = !v;
    }
    setVolume(v) {
        this.setSystemMasterVolume(v);
    }
    configureSources(partial) {
        for (const [key, urls] of Object.entries(partial)) {
            if (!urls || !urls.length)
                continue;
            this._sources[key] = urls.filter(Boolean);
        }
        this._isLoaded = false;
    }
    getResolvedUrl(key) {
        if (key === "scroll_rail") {
            return this._resolvedUrls.get("__swipe_right")
                ?? this._resolvedUrls.get("__swipe_left")
                ?? this._resolvedUrls.get("scroll_rail")
                ?? null;
        }
        return this._resolvedUrls.get(key) ?? null;
    }
    async load() {
        if (!this.computeRuntimeAllowed())
            return [];
        const results = [];
        for (const key of this.getAllInternalKeys()) {
            const url = await this.resolveFirstPlayableUrl(this._sources[key] ?? []);
            this._resolvedUrls.set(key, url);
            if (!url) {
                const result = { ok: false, key, url: null, error: new Error("No playable source found") };
                results.push(result);
                this.logWarn(`[JamOS SFX] No playable file resolved for '${key}'.`, result.error);
                continue;
            }
            this._pools.set(key, this.createPool(key, url));
            this._cursors.set(key, 0);
            results.push({ ok: true, key, url });
        }
        this._isLoaded = true;
        this.logInfo("✨ JamOS SFX ready", results);
        return results;
    }
    async reload() {
        this.dispose();
        this._isLoaded = false;
        return this.load();
    }
    dispose() {
        this.uninstallUnlockListeners();
        for (const [, pool] of this._pools) {
            for (const a of pool) {
                try {
                    a.pause();
                    a.removeAttribute("src");
                    a.load();
                }
                catch { }
            }
        }
        this._pools.clear();
        this._cursors.clear();
        this._resolvedUrls.clear();
        this._isUnlocked = false;
    }
    async unlock() {
        if (!this.computeRuntimeAllowed())
            return;
        if (!this._isLoaded) {
            await this.load();
        }
        if (this._isUnlocked)
            return;
        const unlockJobs = [];
        for (const [, pool] of this._pools) {
            for (const a of pool) {
                unlockJobs.push(this.unlockElement(a));
            }
        }
        await Promise.allSettled(unlockJobs);
        this._isUnlocked = true;
    }
    play(key, pitchVariance = 0.0, pan = 0, pitchOffset = 0) {
        if (this.isMuted || !this.computeRuntimeAllowed())
            return;
        if (!this._isLoaded) {
            void this.load().then(() => {
                if (!this.isMuted && this.computeRuntimeAllowed())
                    this.play(key, pitchVariance, pan, pitchOffset);
            });
            return;
        }
        const internalKey = this.resolvePlaybackKey(key, pan);
        const pool = this._pools.get(internalKey);
        if (!pool || pool.length === 0) {
            this.logWarn(`[JamOS SFX] Missing pool for '${internalKey}'.`);
            return;
        }
        const idx = this._cursors.get(internalKey) ?? 0;
        const a = pool[idx % pool.length];
        this._cursors.set(internalKey, (idx + 1) % pool.length);
        const rate = this.computePlaybackRate(pitchVariance, pitchOffset);
        const volume = this.resolveFinalVolume(key);
        try {
            a.pause();
            a.currentTime = 0;
            a.playbackRate = rate;
            a.volume = volume;
            const promise = a.play();
            if (promise && typeof promise.catch === "function") {
                promise.catch((err) => {
                    this.logWarn(`[JamOS SFX] Playback failed for '${internalKey}'.`, err);
                });
            }
        }
        catch (err) {
            this.logWarn(`[JamOS SFX] Playback threw for '${internalKey}'.`, err);
        }
    }
    playHover(xPosNormalized = 0) {
        const pan = clampSigned(xPosNormalized) * 0.5;
        this.play("hover", 0.03, pan, 0);
    }
    playRailScroll(direction) {
        this.play("scroll_rail", 0.02, direction < 0 ? -1 : 1, 0);
    }
    playGridScroll(verticalDir) {
        this.play("scroll_grid", 0.01, 0, verticalDir > 0 ? 0.2 : -0.2);
    }
    playDockElevate() {
        this.play("dock_elevate");
    }
    playTypewriter() {
        this.play("typewriter", 0.015);
    }
    playFolderOpen() {
        this.play("folder_open", 0.015);
    }
    playFolderClose() {
        this.play("folder_close", 0.015);
    }
    playConfirm() {
        this.play("confirm");
    }
    playBack() {
        this.play("back");
    }
    playDockPop() {
        this.play("dock_pop", 0.02);
    }
    playCardMaximize() {
        this.play("card_maximize", 0.012);
    }
    playCardMinimize() {
        this.play("card_minimize", 0.01);
    }
    playWindowOpen() {
        this.play("window_open", 0.012);
    }
    playWindowClose() {
        this.play("window_close", 0.01);
    }
    setSystemMasterVolume(v) {
        this._systemMasterVolume = clamp01(v);
        this.applyVolumesToPools();
    }
    setMixVolume(key, v) {
        this._mix[key] = clamp01(v);
        this.applyVolumesToPoolKey(key);
        if (key === "scroll_rail") {
            this.applyVolumesToInternalKey("__swipe_left", this.resolveFinalVolume("scroll_rail"));
            this.applyVolumesToInternalKey("__swipe_right", this.resolveFinalVolume("scroll_rail"));
        }
    }
    setScalingMode(useMaster) {
        this.useMasterScaling = !!useMaster;
        this.applyVolumesToPools();
    }
    toggleMute() {
        this.isMuted = !this.isMuted;
    }
    computeRuntimeAllowed() {
        if (this._runtimeSuspended)
            return false;
        switch (this._runtimeMode) {
            case "xr-vr":
            case "xr-ar":
                return this._allowInImmersiveXR;
            case "xr-browser-web":
                return this._allowInXRBrowserWeb;
            case "web":
            default:
                return this._allowInWeb;
        }
    }
    syncRuntimeIsolation() {
        if (!this.computeRuntimeAllowed()) {
            this.uninstallUnlockListeners();
            this.stopAll();
            return;
        }
        this.installUnlockListeners();
    }
    installUnlockListeners() {
        if (this._unlockListenersInstalled)
            return;
        window.addEventListener("pointerdown", this._unlockHandler, { passive: true });
        window.addEventListener("touchstart", this._unlockHandler, { passive: true });
        window.addEventListener("keydown", this._unlockHandler, { passive: true });
        this._unlockListenersInstalled = true;
    }
    uninstallUnlockListeners() {
        if (!this._unlockListenersInstalled)
            return;
        window.removeEventListener("pointerdown", this._unlockHandler);
        window.removeEventListener("touchstart", this._unlockHandler);
        window.removeEventListener("keydown", this._unlockHandler);
        this._unlockListenersInstalled = false;
    }
    stopAll() {
        for (const [, pool] of this._pools) {
            for (const a of pool) {
                try {
                    a.pause();
                    a.currentTime = 0;
                }
                catch { }
            }
        }
    }
    getAllInternalKeys() {
        return [
            "hover",
            "scroll_rail",
            "scroll_grid",
            "confirm",
            "back",
            "folder_open",
            "folder_close",
            "dock_elevate",
            "typewriter",
            "dock_pop",
            "card_maximize",
            "card_minimize",
            "window_open",
            "window_close",
            "__swipe_left",
            "__swipe_right",
        ];
    }
    resolvePlaybackKey(key, pan) {
        if (key === "scroll_rail") {
            return pan < 0 ? "__swipe_left" : "__swipe_right";
        }
        return key;
    }
    resolveFinalVolume(key) {
        const base = clamp01(this._mix[key] ?? 1);
        return clamp01(this.useMasterScaling ? base * this._systemMasterVolume : base);
    }
    computePlaybackRate(pitchVariance, pitchOffset) {
        const semitoneFactor = Math.pow(2, (Number(pitchOffset) || 0) / 12);
        const variance = Math.max(0, Number(pitchVariance) || 0);
        const drift = variance > 0 ? (Math.random() * 2 - 1) * Math.min(variance, 0.25) : 0;
        return Math.max(0.75, Math.min(1.25, semitoneFactor * (1 + drift)));
    }
    applyVolumesToPools() {
        for (const key of this.getAllInternalKeys()) {
            if (key === "__swipe_left" || key === "__swipe_right") {
                this.applyVolumesToInternalKey(key, this.resolveFinalVolume("scroll_rail"));
            }
            else {
                this.applyVolumesToInternalKey(key, this.resolveFinalVolume(key));
            }
        }
    }
    applyVolumesToPoolKey(key) {
        if (key === "scroll_rail") {
            this.applyVolumesToInternalKey("__swipe_left", this.resolveFinalVolume(key));
            this.applyVolumesToInternalKey("__swipe_right", this.resolveFinalVolume(key));
            const genericPool = this._pools.get("scroll_rail");
            if (genericPool) {
                for (const a of genericPool)
                    a.volume = this.resolveFinalVolume(key);
            }
            return;
        }
        this.applyVolumesToInternalKey(key, this.resolveFinalVolume(key));
    }
    applyVolumesToInternalKey(key, volume) {
        const pool = this._pools.get(key);
        if (!pool?.length)
            return;
        for (const a of pool)
            a.volume = volume;
    }
    createPool(key, url) {
        const poolSize = Math.max(1, this._poolSizes[key] | 0);
        const volume = key === "__swipe_left" || key === "__swipe_right"
            ? this.resolveFinalVolume("scroll_rail")
            : this.resolveFinalVolume(key);
        const pool = [];
        for (let i = 0; i < poolSize; i++) {
            const a = new Audio();
            a.preload = "auto";
            a.src = url;
            a.volume = volume;
            a.playsInline = true;
            pool.push(a);
        }
        return pool;
    }
    async resolveFirstPlayableUrl(candidates) {
        for (const candidate of candidates) {
            const url = candidate.startsWith("/system_sounds/")
                ? new URL(".." + candidate, import.meta.url).href
                : candidate;
            try {
                const ok = await this.probeUrl(url);
                if (ok)
                    return url;
            }
            catch (err) {
                this.logWarn(`[JamOS SFX] Probe failed for '${url}'.`, err);
            }
        }
        return null;
    }
    probeUrl(url) {
        return new Promise((resolve) => {
            const a = new Audio();
            let done = false;
            const cleanup = () => {
                done = true;
                clearTimeout(timeoutId);
                a.removeEventListener("loadedmetadata", onReady);
                a.removeEventListener("canplaythrough", onReady);
                a.removeEventListener("error", onError);
            };
            const finish = (ok) => {
                if (done)
                    return;
                cleanup();
                resolve(ok);
            };
            const onReady = () => finish(true);
            const onError = () => finish(false);
            const timeoutId = window.setTimeout(() => {
                finish(a.readyState >= 1);
            }, 2500);
            a.preload = "metadata";
            a.src = url;
            a.addEventListener("loadedmetadata", onReady, { once: true });
            a.addEventListener("canplaythrough", onReady, { once: true });
            a.addEventListener("error", onError, { once: true });
            try {
                a.load();
            }
            catch {
                finish(false);
            }
        });
    }
    async unlockElement(a) {
        const originalVolume = a.volume;
        const originalMuted = a.muted;
        const originalTime = a.currentTime;
        try {
            a.muted = true;
            a.volume = 0;
            a.currentTime = 0;
            const p = a.play();
            if (p && typeof p.then === "function") {
                await p;
            }
            a.pause();
            a.currentTime = 0;
        }
        catch {
            // Some browsers will still reject this for individual elements; that is okay.
        }
        finally {
            a.muted = originalMuted;
            a.volume = originalVolume;
            try {
                a.currentTime = originalTime;
            }
            catch {
                a.currentTime = 0;
            }
        }
    }
    logInfo(message, payload) {
        if (!this._debug)
            return;
        if (typeof payload === "undefined") {
            console.log(message);
            return;
        }
        console.log(message, payload);
    }
    logWarn(message, payload) {
        if (!this._debug)
            return;
        if (typeof payload === "undefined") {
            console.warn(message);
            return;
        }
        console.warn(message, payload);
    }
}
