function ok(result) {
    return result !== false;
}
function lower(value) {
    return String(value ?? "").trim().toLowerCase();
}
export class JamOSTTSTransportController {
    // #region State
    owners = new Map();
    synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
    options;
    activeOwnerId = null;
    presenterOwner = "browser";
    state = "idle";
    lastPauseReason = null;
    pausedByVisibility = false;
    wasSpeakingBeforeHidden = false;
    attached = false;
    abortController = null;
    // #endregion
    constructor(opts) {
        this.options = {
            autoBindVisibility: opts?.autoBindVisibility === true,
            synthFallback: opts?.synthFallback !== false,
            autoDispatchVisualEvents: opts?.autoDispatchVisualEvents === true,
            orb: opts?.orb ?? null,
            debug: !!opts?.debug,
        };
    }
    // #region Lifecycle
    attach() {
        if (this.attached)
            return;
        this.attached = true;
        this.abortController?.abort();
        this.abortController = new AbortController();
        const signal = this.abortController.signal;
        if (this.options.autoBindVisibility) {
            document.addEventListener("visibilitychange", this.handleVisibilityChange, { signal });
            window.addEventListener("pagehide", this.handlePageHide, { signal });
            window.addEventListener("pageshow", this.handlePageShow, { signal });
        }
        window.addEventListener("jamos:tts-transport", this.handleTransportCommand, { signal });
        window.addEventListener("jamos:tts-owner-active", this.handleOwnerActive, { signal });
        window.addEventListener("jamos:tts-owner-clear", this.handleOwnerClear, { signal });
        this.emitState("attach");
    }
    dispose() {
        this.abortController?.abort();
        this.abortController = null;
        this.attached = false;
    }
    // #endregion
    // #region Owner registry
    registerOwner(owner) {
        const id = String(owner?.id ?? "").trim();
        if (!id)
            throw new Error("JamOSTTSTransportController.registerOwner requires a non-empty owner id.");
        this.owners.set(id, owner);
        this.debug("registerOwner", { id, channel: owner.channel ?? null });
        return () => this.unregisterOwner(id);
    }
    unregisterOwner(id) {
        const key = String(id ?? "").trim();
        if (!key)
            return;
        this.owners.delete(key);
        if (this.activeOwnerId === key)
            this.activeOwnerId = null;
        this.debug("unregisterOwner", { id: key });
        this.emitState("unregister-owner");
    }
    setActiveOwner(id) {
        const next = String(id ?? "").trim();
        this.activeOwnerId = next || null;
        this.debug("setActiveOwner", { activeOwnerId: this.activeOwnerId });
        this.emitState("active-owner");
    }
    clearActiveOwner() {
        this.activeOwnerId = null;
        this.debug("clearActiveOwner");
        this.emitState("active-owner-clear");
    }
    getActiveOwnerId() {
        return this.activeOwnerId;
    }
    setPresenterOwner(owner) {
        this.presenterOwner = owner;
        this.debug("setPresenterOwner", { presenterOwner: owner });
        this.emitState("presenter-owner");
    }
    getPresenterOwner() {
        return this.presenterOwner;
    }
    getSnapshot() {
        return {
            state: this.state,
            activeOwnerId: this.activeOwnerId,
            presenterOwner: this.presenterOwner,
            lastPauseReason: this.lastPauseReason,
            pausedByVisibility: this.pausedByVisibility,
            documentHidden: typeof document !== "undefined" ? !!document.hidden : false,
        };
    }
    // #endregion
    // #region Public transport
    pause(detail) {
        const command = {
            action: "pause",
            reason: detail?.reason ?? "user",
            ownerId: detail?.ownerId ?? null,
            source: detail?.source ?? "api",
            meta: detail?.meta,
        };
        const owner = this.resolveOwner(command.ownerId);
        const wasSpeaking = this.isAnySpeechActive(owner);
        if (!wasSpeaking) {
            this.debug("pause skipped", { reason: command.reason, ownerId: owner?.id ?? null });
            return false;
        }
        let didPause = false;
        if (owner?.pauseForTransport) {
            try {
                didPause = ok(owner.pauseForTransport(command));
            }
            catch (err) {
                this.debug("owner pauseForTransport failed", { id: owner.id, err });
            }
        }
        if (!didPause && this.options.synthFallback && this.synth) {
            try {
                if (this.synth.speaking && !this.synth.paused) {
                    this.synth.pause();
                    didPause = true;
                }
            }
            catch (err) {
                this.debug("speechSynthesis.pause failed", { err });
            }
        }
        if (!didPause)
            return false;
        this.activeOwnerId = owner?.id ?? this.activeOwnerId;
        this.lastPauseReason = command.reason ?? null;
        this.pausedByVisibility = command.reason === "visibility";
        this.state = this.pausedByVisibility ? "pausedByVisibility" : "pausedByUser";
        this.dispatchVisualTransport("pause", owner);
        this.options.orb?.pause?.();
        this.emitState(command.source ?? "pause");
        this.debug("paused", { ownerId: this.activeOwnerId, reason: this.lastPauseReason });
        return true;
    }
    resume(detail) {
        const command = {
            action: "resume",
            reason: detail?.reason ?? (this.pausedByVisibility ? "visibility" : "user"),
            ownerId: detail?.ownerId ?? this.activeOwnerId,
            source: detail?.source ?? "api",
            meta: detail?.meta,
        };
        if (command.reason === "visibility" && !this.pausedByVisibility) {
            this.debug("resume skipped", { reason: command.reason, pausedByVisibility: this.pausedByVisibility });
            return false;
        }
        const owner = this.resolveOwner(command.ownerId);
        let didResume = false;
        if (owner?.resumeForTransport && (!owner.canResumeFromTransportPause || owner.canResumeFromTransportPause())) {
            try {
                didResume = ok(owner.resumeForTransport(command));
            }
            catch (err) {
                this.debug("owner resumeForTransport failed", { id: owner.id, err });
            }
        }
        if (!didResume && this.options.synthFallback && this.synth) {
            try {
                if (this.synth.paused) {
                    this.synth.resume();
                    didResume = true;
                }
            }
            catch (err) {
                this.debug("speechSynthesis.resume failed", { err });
            }
        }
        if (!didResume) {
            this.emitNeedsResume(command, owner);
            return false;
        }
        this.activeOwnerId = owner?.id ?? this.activeOwnerId;
        this.pausedByVisibility = false;
        this.lastPauseReason = null;
        this.state = "speaking";
        this.dispatchVisualTransport("resume", owner);
        this.options.orb?.resume?.();
        this.emitState(command.source ?? "resume");
        this.debug("resumed", { ownerId: this.activeOwnerId, reason: command.reason });
        return true;
    }
    stop(detail) {
        const command = {
            action: "stop",
            reason: detail?.reason ?? "system",
            ownerId: detail?.ownerId ?? this.activeOwnerId,
            source: detail?.source ?? "api",
            meta: detail?.meta,
        };
        const owner = this.resolveOwner(command.ownerId);
        let didStop = false;
        if (owner?.stopForTransport) {
            try {
                didStop = ok(owner.stopForTransport(command));
            }
            catch (err) {
                this.debug("owner stopForTransport failed", { id: owner.id, err });
            }
        }
        if (!didStop && this.options.synthFallback && this.synth) {
            try {
                if (this.synth.speaking || this.synth.pending || this.synth.paused) {
                    this.synth.cancel();
                    didStop = true;
                }
            }
            catch (err) {
                this.debug("speechSynthesis.cancel failed", { err });
            }
        }
        if (!didStop)
            return false;
        this.pausedByVisibility = false;
        this.wasSpeakingBeforeHidden = false;
        this.lastPauseReason = null;
        this.state = "stopped";
        if (!owner || owner.id === this.activeOwnerId)
            this.activeOwnerId = null;
        this.dispatchVisualTransport("stop", owner);
        this.options.orb?.stop?.();
        this.emitState(command.source ?? "stop");
        this.debug("stopped", { ownerId: owner?.id ?? this.activeOwnerId, reason: command.reason });
        return true;
    }
    // #endregion
    // #region Auto visibility
    handleVisibilityChange = () => {
        if (document.hidden) {
            const owner = this.resolveOwner(this.activeOwnerId);
            this.wasSpeakingBeforeHidden = this.isAnySpeechActive(owner);
            if (!this.wasSpeakingBeforeHidden)
                return;
            this.pause({ reason: "visibility", ownerId: owner?.id ?? this.activeOwnerId, source: "visibilitychange" });
            return;
        }
        if (this.pausedByVisibility && this.wasSpeakingBeforeHidden) {
            this.resume({ reason: "visibility", ownerId: this.activeOwnerId, source: "visibilitychange" });
        }
        this.wasSpeakingBeforeHidden = false;
    };
    handlePageHide = () => {
        const owner = this.resolveOwner(this.activeOwnerId);
        this.wasSpeakingBeforeHidden = this.isAnySpeechActive(owner);
        if (!this.wasSpeakingBeforeHidden)
            return;
        this.pause({ reason: "visibility", ownerId: owner?.id ?? this.activeOwnerId, source: "pagehide" });
    };
    handlePageShow = () => {
        if (this.pausedByVisibility && this.wasSpeakingBeforeHidden) {
            this.resume({ reason: "visibility", ownerId: this.activeOwnerId, source: "pageshow" });
        }
        this.wasSpeakingBeforeHidden = false;
    };
    // #endregion
    // #region Event bridge
    handleTransportCommand = (event) => {
        const detail = (event.detail ?? {});
        const action = lower(detail.action);
        if (action === "pause") {
            this.pause(detail);
            return;
        }
        if (action === "resume") {
            this.resume(detail);
            return;
        }
        if (action === "stop") {
            this.stop(detail);
        }
    };
    handleOwnerActive = (event) => {
        const detail = (event.detail ?? {});
        this.setActiveOwner(detail.ownerId ?? null);
    };
    handleOwnerClear = (event) => {
        const detail = (event.detail ?? {});
        const ownerId = String(detail.ownerId ?? "").trim();
        if (ownerId && this.activeOwnerId && ownerId !== this.activeOwnerId)
            return;
        this.clearActiveOwner();
        if (!this.pausedByVisibility && this.state !== "stopped")
            this.state = "idle";
        this.emitState("owner-clear");
    };
    // #endregion
    // #region Internals
    resolveOwner(ownerId) {
        const direct = String(ownerId ?? "").trim();
        if (direct && this.owners.has(direct))
            return this.owners.get(direct);
        const active = String(this.activeOwnerId ?? "").trim();
        if (active && this.owners.has(active))
            return this.owners.get(active);
        for (const owner of this.owners.values()) {
            try {
                if (owner.isSpeaking?.())
                    return owner;
            }
            catch { }
        }
        return null;
    }
    isAnySpeechActive(owner) {
        if (owner) {
            try {
                if (owner.isSpeaking?.())
                    return true;
                if (owner.isPaused?.())
                    return true;
            }
            catch { }
        }
        if (!this.synth)
            return false;
        try {
            return !!(this.synth.speaking || this.synth.pending || this.synth.paused);
        }
        catch {
            return false;
        }
    }
    dispatchVisualTransport(action, owner) {
        if (!this.options.autoDispatchVisualEvents || typeof window === "undefined")
            return;
        const channel = owner?.channel ?? this.inferChannelFromOwnerId(owner?.id ?? this.activeOwnerId);
        if (channel === "agent") {
            try {
                window.dispatchEvent(new CustomEvent("jamos:tts-vis-agent", { detail: { source: "agent", action } }));
            }
            catch { }
            return;
        }
        try {
            window.dispatchEvent(new CustomEvent("jamos:tts-vis", { detail: { source: "a11y", action } }));
        }
        catch { }
    }
    inferChannelFromOwnerId(ownerId) {
        const id = lower(ownerId);
        if (id.includes("agent") || id.includes("auto") || id.includes("autonomous") || id.includes("tutorial"))
            return "agent";
        return "a11y";
    }
    emitState(source) {
        if (typeof window === "undefined")
            return;
        try {
            window.dispatchEvent(new CustomEvent("jamos:tts-transport-state", {
                detail: {
                    ...this.getSnapshot(),
                    source,
                },
            }));
        }
        catch { }
    }
    emitNeedsResume(detail, owner) {
        this.debug("resume requires owner restart", { ownerId: owner?.id ?? detail.ownerId ?? null, reason: detail.reason ?? null });
        if (typeof window === "undefined")
            return;
        try {
            window.dispatchEvent(new CustomEvent("jamos:tts-transport-needs-resume", {
                detail: {
                    ownerId: owner?.id ?? detail.ownerId ?? null,
                    reason: detail.reason ?? null,
                    state: this.getSnapshot(),
                },
            }));
        }
        catch { }
    }
    debug(message, extra) {
        if (!this.options.debug)
            return;
        try {
            console.log("[JamOSTTSTransportController]", message, extra ?? {});
        }
        catch { }
    }
}
