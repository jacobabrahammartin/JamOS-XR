/**
 * AutonomousJamOSAgent.ts (v2)
 * The "Ghost Driver" for JamOS.
 *
 * Key behaviors:
 * - Hover-to-activate (configurable, default 20s) when agent is OFF.
 * - Secret Full Tour mode (badge triple-click) when on Home.
 * - Deterministic Projects reading:
 * Title → Typed Black Box (stream) → Dock Icon Labels (fake-hover) →
 * Open Folder → Typed Folder (stream) → Close Folder → Next Card
 * - Timeline:
 * Expand pill → Speak year once → Read each entry in that year (no repeated year prefix).
 * - Strict interaction lock while running (UI may gray-out in Main via setAgentInteractionLock).
 * * UI UPDATE: Cyber-Physical Control Dock (Bottom Center)
 */
const PASS66_AUTONOMOUS_OWNER = 'dom-autonomous-agent';
function pass66AutonomousPresenterPaused() { try {
    return window.__jamosPass51?.isDOMPresenterPaused?.(PASS66_AUTONOMOUS_OWNER) === true || window.__jamosBrowserAnimationGate?.isOwnerPaused?.(PASS66_AUTONOMOUS_OWNER) === true;
}
catch { } return false; }
import { AgentTTS } from "./AgentTTS.js";
import { JamOSLocator } from "../JamOSLocator.js";
// ============================================================================
// 2. THE AUTONOMOUS AGENT
// ============================================================================
export class AutonomousJamOSAgent {
    static instance = null;
    _isActive = false;
    _isFullTourMode = false;
    _isHovering = false;
    _hoverStartTime = 0;
    _hoverTarget = null;
    _badgeClickCount = 0;
    _badgeResetTimer = null;
    // "More card" chooser state (Projects subsection icons)
    _moreChooserActive = false;
    _moreChooserCardIndex = -1;
    _moreChooserReqSeq = 0;
    _uiFadeTimer = null;
    _onKeyDown = null;
    globalInputAbortController = null;
    controller;
    HOVER_TRIGGER_DURATION = 2000; // ms — hold hover this long to start automation
    TIMING = {
        TRANSITION: 1500,
        READ_SHORT: 4000,
        READ_LONG: 8000,
        FOLDER_DWELL: 5000,
        PILL_GAZE: 2500,
        SCROLL_PAN: 5000,
    };
    stopButton;
    muteButton;
    uiWrapper;
    uiPanel;
    activationTooltip;
    tts;
    uiCreated = false;
    _ttsMuted = false;
    _ttsBlockedReason = null;
    _visTokenSeq = 1;
    _visEndTimer = null;
    _disableMoreDirectoryHook = false;
    tourController = null;
    // Visual hijack: wrap controller.selectCard to broadcast agent progress.
    _wrappedSelectCard = false;
    _origSelectCard = null;
    domPresenterSuppressed = false;
    uiCommandAbortController = null;
    _xrStatusText = "AUTONOMOUS MODE IDLE";
    constructor(controller) {
        this.controller = controller;
        this.tts = new AgentTTS();
        // Lightweight tooltip exists even before full UI, because hover/update can run while inactive.
        this.activationTooltip = this.createActivationTooltip();
        if (!this.domPresenterSuppressed) {
            try {
                document.body.appendChild(this.activationTooltip);
            }
            catch { }
        }
        this.bindGlobalInputs();
        this.bindUICommandBridge();
        // If the browser blocks speechSynthesis (autoplay / no user gesture), keep the agent running silently
        // and surface a clear UI hint instead of aborting the tour.
        try {
            window.addEventListener("jamos-agent-tts-blocked", (ev) => {
                const d = ev.detail || {};
                const reason = String(d.reason ?? "");
                this._ttsBlockedReason = reason || "blocked";
                this._ttsMuted = true;
                try {
                    this.tts.setMuted(true);
                }
                catch { }
                try {
                    if (this.muteButton) {
                        this.muteButton.innerText = "AGENT TTS: BLOCKED";
                        this.muteButton.classList.remove("active");
                    }
                    this._xrStatusText = "AUTONOMOUS MODE ACTIVE (TTS BLOCKED)";
                    this.emitUIState();
                    if (this.stopButton) {
                        const base = this.isDesktopInputDevice()
                            ? "AUTONOMOUS MODE ACTIVE [SHIFT+N TO EXIT]"
                            : "AUTONOMOUS MODE ACTIVE";
                        this.stopButton.innerText = base + " (TTS BLOCKED)";
                    }
                }
                catch { }
            });
        }
        catch { }
    }
    static getInstance(controller) {
        if (!AutonomousJamOSAgent.instance) {
            if (!controller)
                throw new Error("AutonomousJamOSAgent needs controller on first init");
            AutonomousJamOSAgent.instance = new AutonomousJamOSAgent(controller);
        }
        return AutonomousJamOSAgent.instance;
    }
    static destroyInstance() {
        if (!AutonomousJamOSAgent.instance)
            return;
        try {
            AutonomousJamOSAgent.instance.dispose();
        }
        catch { }
        AutonomousJamOSAgent.instance = null;
    }
    // ------------------------------------------------------------------------
    // PUBLIC STATE
    // ------------------------------------------------------------------------
    isActive() { return this._isActive; }
    isFullTourMode() { return this._isFullTourMode; }
    getTTSTransportAdapter() {
        try {
            return this.tts.createTransportAdapter("agent");
        }
        catch {
            return null;
        }
    }
    getUISnapshot() {
        return {
            active: this._isActive,
            fullTour: this._isFullTourMode,
            muted: this._ttsMuted,
            blocked: !!this._ttsBlockedReason,
            domSuppressed: this.domPresenterSuppressed,
            statusText: String(this._xrStatusText || (this._isActive ? "AUTONOMOUS MODE ACTIVE" : "AUTONOMOUS MODE IDLE")),
            muteLabel: this._ttsBlockedReason ? "AGENT TTS: BLOCKED" : (this._ttsMuted ? "AGENT TTS: OFF" : "AGENT TTS: ON"),
        };
    }
    setDomPresenterSuppressed(suppressed) {
        const next = !!suppressed;
        if (this.domPresenterSuppressed === next) {
            this.emitUIState();
            return;
        }
        this.domPresenterSuppressed = next;
        if (next) {
            try {
                this.activationTooltip.style.display = "none";
            }
            catch { }
            try {
                this.uiPanel.style.pointerEvents = "none";
            }
            catch { }
            try {
                this.uiWrapper.style.pointerEvents = "none";
            }
            catch { }
            try {
                this.uiWrapper.style.opacity = "0";
            }
            catch { }
            try {
                this.uiWrapper.remove();
            }
            catch { }
            try {
                this.activationTooltip.remove();
            }
            catch { }
        }
        else {
            try {
                if (this.activationTooltip && !document.body.contains(this.activationTooltip))
                    document.body.appendChild(this.activationTooltip);
            }
            catch { }
            if (this._isActive) {
                try {
                    this.ensureUI();
                }
                catch { }
                try {
                    if (this.uiWrapper && !document.body.contains(this.uiWrapper))
                        document.body.appendChild(this.uiWrapper);
                }
                catch { }
                try {
                    this.uiWrapper.style.opacity = "1";
                }
                catch { }
                try {
                    this.uiWrapper.style.pointerEvents = "auto";
                }
                catch { }
                try {
                    this.uiPanel.style.pointerEvents = "auto";
                }
                catch { }
            }
        }
        this.emitUIState();
    }
    releaseBrowserPresenterForImmersive(reason = "pass65-immersive-entry") {
        this.setDomPresenterSuppressed(true);
        try {
            this.globalInputAbortController?.abort();
        }
        catch { }
        this.globalInputAbortController = null;
        try {
            this.uiCommandAbortController?.abort();
        }
        catch { }
        this.uiCommandAbortController = null;
        try {
            this.activationTooltip?.setAttribute("data-jamos-presenter-owner", "released-for-immersive");
        }
        catch { }
        try {
            window.dispatchEvent(new CustomEvent("jamos:autonomous-presenter-released", { detail: { reason, state: this.getUISnapshot() } }));
        }
        catch { }
        this.emitUIState();
    }
    resumeBrowserPresenterAfterImmersive(reason = "pass65-immersive-exit") {
        this.setDomPresenterSuppressed(false);
        try {
            this.bindGlobalInputs();
        }
        catch { }
        try {
            this.bindUICommandBridge();
        }
        catch { }
        try {
            this.activationTooltip?.setAttribute("data-jamos-presenter-owner", "browser");
        }
        catch { }
        try {
            window.dispatchEvent(new CustomEvent("jamos:autonomous-presenter-resumed", { detail: { reason, state: this.getUISnapshot() } }));
        }
        catch { }
        this.emitUIState();
    }
    emitUIState() {
        try {
            window.dispatchEvent(new CustomEvent("jamos:agent-ui-state", { detail: this.getUISnapshot() }));
        }
        catch { }
    }
    bindUICommandBridge() {
        if (typeof window === "undefined")
            return;
        this.uiCommandAbortController?.abort();
        this.uiCommandAbortController = new AbortController();
        const signal = this.uiCommandAbortController.signal;
        window.addEventListener("jamos:agent-ui-command", (ev) => {
            const action = String(ev?.detail?.action ?? "").trim();
            if (!action)
                return;
            if (action === "toggle-mute") {
                void this.toggleAgentTTS();
                return;
            }
            if (action === "stop") {
                this.stopAutonomousMode();
            }
        }, { signal });
    }
    announce(text) {
        const t = String(text ?? "").replace(/\s+/g, " ").trim();
        if (!t)
            return;
        if (!this._isActive)
            return;
        try {
            this.safeSpeak(t);
        }
        catch { }
    }
    // ------------------------------------------------------------------------
    // TTS safety wrappers
    // ------------------------------------------------------------------------
    emitTTSVisAgentStart(text) {
        const token = `agent_${this._visTokenSeq++}`;
        try {
            if (this._visEndTimer !== null) {
                window.clearTimeout(this._visEndTimer);
                this._visEndTimer = null;
            }
            window.dispatchEvent(new CustomEvent("jamos:tts-vis-agent", {
                detail: { action: "start", type: "start", text, token }
            }));
            try {
                window.dispatchEvent(new CustomEvent("jamos:tts-vis-agent", {
                    detail: { action: "boundary", type: "boundary", text, token, charIndex: 0 }
                }));
            }
            catch { }
        }
        catch { }
        return token;
    }
    emitTTSVisAgentEnd(token) {
        try {
            if (this._visEndTimer !== null)
                window.clearTimeout(this._visEndTimer);
            this._visEndTimer = window.setTimeout(() => {
                try {
                    window.dispatchEvent(new CustomEvent("jamos:tts-vis-agent", {
                        detail: { action: "end", type: "end", token }
                    }));
                }
                catch { }
                this._visEndTimer = null;
            }, 120);
        }
        catch {
            try {
                window.dispatchEvent(new CustomEvent("jamos:tts-vis-agent", {
                    detail: { action: "end", type: "end", token }
                }));
            }
            catch { }
        }
    }
    safeSpeak(text) {
        const t = String(text ?? "").replace(/\s+/g, " ").trim();
        if (!t)
            return;
        if (!this._isActive)
            return;
        const visToken = this.emitTTSVisAgentStart(t);
        // Best-effort: never let SpeechSynthesis failures interrupt the autonomous script.
        try {
            this.tts.speak(t);
        }
        catch (e) {
            console.warn("[AutonomousJamOS] TTS error (ignored):", e);
        }
        finally {
            this.emitTTSVisAgentEnd(visToken);
        }
    }
    async safeSpeakAsync(text, signal) {
        const t = String(text ?? "").replace(/\s+/g, " ").trim();
        if (!t)
            return;
        if (!this._isActive)
            return;
        if (signal?.aborted)
            return;
        const visToken = this.emitTTSVisAgentStart(t);
        // Best-effort: do not throw upward; keep the tour moving even if the browser TTS fails.
        try {
            await this.tts.speakAsync(t);
        }
        catch (e) {
            console.warn("[AutonomousJamOS] TTS error (ignored):", e);
        }
        finally {
            this.emitTTSVisAgentEnd(visToken);
        }
    }
    // ------------------------------------------------------------------------
    ensureUI() {
        if (this.domPresenterSuppressed) {
            this.uiCreated = false;
            return;
        }
        // If a previous run detached the UI (or hot-reload replaced the DOM),
        // rebuild it safely on the next activation.
        if (this.uiCreated) {
            const w = this.uiWrapper;
            if (w && document.body.contains(w))
                return;
            // Mark for rebuild (createUI will re-assign fields).
            this.uiCreated = false;
        }
        this.uiCreated = true;
        this.createUI();
    }
    createActivationTooltip() {
        const el = document.createElement("div");
        el.id = "jamos-auto-activation-tip";
        Object.assign(el.style, {
            position: "fixed",
            background: "rgba(0,0,0,0.9)",
            color: "#00ffff",
            border: "1px solid rgba(0,255,255,0.6)",
            padding: "6px 10px",
            fontSize: "11px",
            fontFamily: "monospace",
            pointerEvents: "none",
            display: "none",
            zIndex: "10006",
            borderRadius: "6px",
            transform: "translateZ(0)",
            willChange: "transform, opacity",
        });
        el.innerText = "INIT_AUTO_AGENT";
        return el;
    }
    // ------------------------------------------------------------------------
    // REGION: UI Creation (with Dynamic "Power Up" Glow & Inverted Hover)
    // ------------------------------------------------------------------------
    createUI() {
        const isDesktop = this.isDesktopInputDevice();
        // 1. Inject Styles for the "Power Up" / Invert Effect & Dock Layout
        const styleId = "jamos-auto-ui-styles";
        if (!document.getElementById(styleId)) {
            const style = document.createElement("style");
            style.id = styleId;
            style.textContent = `
        /* Base Button (Powered Down State) */
        .jamos-btn {
          flex: 1 1 0;
          padding: 8px 12px;
          border-radius: 8px;
          font-family: ui-monospace, monospace;
          font-size: 12px;
          letter-spacing: 1px;
          cursor: pointer;
          height: 36px;
          white-space: nowrap;
          
          /* The "Power Down" look */
          background: transparent;
          border: 1px solid rgba(80, 80, 80, 0.4);
          color: rgba(180, 180, 180, 0.5);
          box-shadow: none;
          text-shadow: none;
          
          /* Gradual Power Up/Down Transition */
          transition: 
            background 0.25s ease,
            color 0.25s ease,
            border-color 0.4s ease,
            box-shadow 0.4s ease,
            text-shadow 0.4s ease;
        }

        /* Active State (Powered Up - Idle) */
        /* Glows match the specific button's --glow-color var */
        .jamos-btn.active {
          border-color: var(--glow-color);
          color: var(--glow-color);
          box-shadow: 0 0 8px var(--glow-dim);
          text-shadow: 0 0 5px var(--glow-dim); /* Text glows when idle */
        }

        /* Hover State (Active + Invert) */
        .jamos-btn.active:hover {
          background: var(--glow-color); /* Fill with light */
          color: rgba(0, 10, 15, 0.95);  /* Text turns dark (UI Bg color) */
          box-shadow: 0 0 16px var(--glow-color); /* Outer glow intensifies */
          text-shadow: none; /* Text glow OFF for contrast */
          border-color: var(--glow-color);
        }
      `;
            document.head.appendChild(style);
        }
        const wrapper = document.createElement("div");
        wrapper.id = "jamos-auto-ui-wrapper";
        this.uiWrapper = wrapper;
        // UPDATED: Adjusted bottom to 50px as requested
        Object.assign(wrapper.style, {
            position: "fixed",
            left: "50%",
            bottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)",
            transform: "translateX(-50%)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            width: "min(520px, calc(100vw - 24px))",
            zIndex: "10005",
            pointerEvents: "none",
            height: "50px", // Fixed height ensures the status tab pops "out" of this container visually
        });
        try {
            wrapper.style.opacity = "0";
            wrapper.style.transition = "opacity 0.35s ease";
        }
        catch { }
        // --- Panel (Front Layer - Z-index 10) ---
        const panel = document.createElement("div");
        panel.id = "jamos-auto-control-panel";
        this.uiPanel = panel;
        Object.assign(panel.style, {
            position: "relative",
            zIndex: "10",
            display: "flex",
            gap: "10px",
            justifyContent: "space-between",
            alignItems: "center",
            width: "100%",
            height: "100%",
            padding: "0 12px",
            borderRadius: "12px",
            background: "rgba(0, 0, 0, 0.85)",
            border: "1px solid rgba(0, 255, 255, 0.3)", // Dim border for panel itself
            boxShadow: "0 4px 16px rgba(0, 0, 0, 0.5)",
            backdropFilter: "blur(12px)",
            pointerEvents: "auto",
        });
        // Button Generator
        const mkBtn = (id, text, colorHex) => {
            const b = document.createElement("button");
            b.id = id;
            b.type = "button";
            b.innerText = text;
            b.className = "jamos-btn"; // Use our new class
            // Set CSS Variables for this specific button's color
            // We calculate a dim version for the idle glow
            b.style.setProperty("--glow-color", colorHex);
            b.style.setProperty("--glow-dim", colorHex + "66"); // 40% opacity hex
            return b;
        };
        // MUTE BUTTON (Orange)
        this.muteButton = mkBtn("jamos-auto-tts-mute", "AGENT TTS: ON", "#ffa500" // Orange
        );
        // Determine initial state
        if (this._ttsBlockedReason) {
            this._ttsMuted = true;
            this.muteButton.innerText = "AGENT TTS: BLOCKED";
            this.muteButton.classList.remove("active"); // Power Down
        }
        else {
            // If not muted, Power Up
            if (!this._ttsMuted)
                this.muteButton.classList.add("active");
        }
        // STOP BUTTON (Cyan)
        const deactivateBtn = mkBtn("jamos-auto-stop", "DEACTIVATE", "#00ffff" // Cyan
        );
        // Deactivate is always "Ready/On" while the UI is visible
        deactivateBtn.classList.add("active");
        panel.appendChild(this.muteButton);
        panel.appendChild(deactivateBtn);
        // --- Status Tab (Back Layer - Z-index 1) ---
        const hintBase = {
            position: "absolute",
            top: "0",
            left: "2%",
            width: "96%",
            height: "30px",
            zIndex: "1", // Behind Panel
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "4px 12px",
            borderRadius: "8px 8px 0 0",
            background: "rgba(0, 20, 20, 0.9)",
            border: "1px solid rgba(0, 255, 255, 0.3)",
            borderBottom: "none",
            fontFamily: "ui-monospace, monospace",
            fontSize: "11px",
            letterSpacing: "1px",
            color: "rgba(0, 255, 255, 0.8)",
            pointerEvents: "none",
            // Start hidden "tucked behind" the panel
            transform: "translateY(8px)",
            opacity: "0",
            transition: "transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.4s ease",
        };
        this.stopButton = document.createElement("div");
        this.stopButton.id = "jamos-auto-status";
        this.stopButton.innerText = isDesktop
            ? "AUTONOMOUS MODE ACTIVE"
            : "AUTONOMOUS MODE ACTIVE";
        Object.assign(this.stopButton.style, hintBase);
        // Order matters for some DOM layering, but Z-Index controls visual stacking
        wrapper.appendChild(this.stopButton);
        wrapper.appendChild(panel);
        if (!this.domPresenterSuppressed) {
            document.body.appendChild(wrapper);
        }
        deactivateBtn.addEventListener("click", () => this.stopAutonomousMode());
        this.muteButton.addEventListener("click", () => this.toggleAgentTTS());
        this.emitUIState();
    }
    isDesktopInputDevice() {
        try {
            return !!(window.matchMedia && window.matchMedia("(pointer: fine) and (hover: hover)").matches);
        }
        catch {
            return true;
        }
    }
    bindGlobalInputs() {
        const isDesktop = this.isDesktopInputDevice();
        if (!isDesktop)
            return;
        // Prevent duplicate listeners in case of re-init / HMR.
        this.globalInputAbortController?.abort();
        this.globalInputAbortController = new AbortController();
        if (this._onKeyDown)
            this._onKeyDown = null;
        this._onKeyDown = (e) => {
            if (this._isActive && e.shiftKey && (e.key === "N" || e.key === "n")) {
                this.stopAutonomousMode();
            }
        };
        try {
            window.addEventListener("keydown", this._onKeyDown, { passive: true, signal: this.globalInputAbortController.signal });
        }
        catch {
            try {
                window.addEventListener("keydown", this._onKeyDown, { signal: this.globalInputAbortController.signal });
            }
            catch { }
        }
    }
    // ------------------------------------------------------------------------
    // Badge trigger
    // ------------------------------------------------------------------------
    registerBadgeClick(homeCardsReference) {
        if (this._badgeResetTimer)
            clearTimeout(this._badgeResetTimer);
        this._badgeClickCount++;
        this._badgeResetTimer = setTimeout(() => {
            this._badgeClickCount = 0;
        }, 800);
        if (this._badgeClickCount !== 3)
            return;
        this._badgeClickCount = 0;
        if (this._isActive) {
            if (this.controller.getCurrentSectionType() === "settings") {
                console.warn("[AutonomousJamOS] Badge Stop Blocked: Inside Settings Safe-Zone.");
                return;
            }
            this.stopAutonomousMode();
            return;
        }
        if (this.controller.getCurrentSectionType() === "home" && homeCardsReference) {
            this.startFullHomeTour(homeCardsReference);
        }
    }
    // ------------------------------------------------------------------------
    // Hover-to-activate
    // ------------------------------------------------------------------------
    registerHomeCardHover(card, isHovering, mouseX, mouseY) {
        // While agent is active, ALL card-hover input must do nothing.
        if (this._isActive)
            return;
        const tip = this.activationTooltip;
        if (!tip)
            return;
        if (this.domPresenterSuppressed) {
            if (!isHovering)
                this._hoverTarget = null;
            this._isHovering = !!isHovering && !!card;
            if (this._isHovering && card && this._hoverTarget !== card)
                this._hoverStartTime = performance.now();
            this._hoverTarget = isHovering ? card : null;
            try {
                tip.style.display = "none";
            }
            catch { }
            return;
        }
        if (isHovering && card) {
            if (this._hoverTarget !== card) {
                this._hoverTarget = card;
                this._hoverStartTime = performance.now();
                this._isHovering = true;
            }
            tip.style.left = `${mouseX + 20}px`;
            tip.style.top = `${mouseY + 20}px`;
        }
        else {
            this._hoverTarget = null;
            this._isHovering = false;
            tip.style.display = "none";
        }
    }
    update(time) {
        const tip = this.activationTooltip;
        if (!tip)
            return;
        if (this.domPresenterSuppressed) {
            try {
                tip.style.display = "none";
            }
            catch { }
        }
        if (!this._isActive && this._isHovering && this._hoverTarget) {
            const elapsed = time - this._hoverStartTime;
            if (elapsed > 1000) {
                tip.style.display = "block";
                const denom = Math.max(1, this.HOVER_TRIGGER_DURATION - 1000);
                const progress = Math.min((elapsed - 1000) / denom, 1);
                const bar = "|".repeat(Math.floor(progress * 20)).padEnd(20, ".");
                const remaining = Math.max(0, Math.ceil((this.HOVER_TRIGGER_DURATION - elapsed) / 1000));
                tip.innerText = `INIT_AUTO_AGENT (${remaining}s) [${bar}]`;
            }
            if (elapsed >= this.HOVER_TRIGGER_DURATION) {
                // prevent double fire + tooltip stuck
                tip.style.display = "none";
                this._isHovering = false;
                this.startSingleSectionMode(this._hoverTarget);
            }
        }
        this.emitUIState();
    }
    /** External entry point (used by mobile long-press in main.ts). */
    startSingleSection(targetCard) {
        // Fire-and-forget; internal sequencing handles its own teardown.
        void this.startSingleSectionMode(targetCard);
    }
    /** External entry point used by the environment-mode chooser. */
    startHomeTour(homeCards) {
        if (this._isActive)
            return;
        const cards = Array.isArray(homeCards)
            ? homeCards.filter((card) => !!card && Number.isFinite(card.index))
            : [];
        if (!cards.length) {
            console.warn("[AutonomousJamOS] Cannot start automated mode: no Home cards registered.");
            return;
        }
        void this.startFullHomeTour(cards);
    }
    // ------------------------------------------------------------------------
    // Mode entry
    // ------------------------------------------------------------------------
    dispatchFakeCardHover(index) {
        try {
            window.dispatchEvent(new CustomEvent("jamos:fake-card-hover", { detail: { index, source: "agent" } }));
        }
        catch { }
    }
    dispatchAutoMoreChooser(active, cardIndex) {
        try {
            window.dispatchEvent(new CustomEvent("jamos:auto-more-chooser", {
                detail: { active: !!active, cardIndex: Number.isFinite(Number(cardIndex)) ? Number(cardIndex) : -1, ts: Date.now() }
            }));
        }
        catch { }
    }
    dispatchAutoMoreHover(key, cardIndex) {
        try {
            window.dispatchEvent(new CustomEvent("jamos:auto-more-hover", {
                detail: { key: key == null ? null : String(key), cardIndex: Number.isFinite(Number(cardIndex)) ? Number(cardIndex) : -1, ts: Date.now() }
            }));
        }
        catch { }
    }
    async requestMoreMenuOptions(cardIndex, signal) {
        // Best-effort: ask main.ts (bridge) for the authoritative options list so preview-hover is deterministic.
        const requestId = `moreopts_${Date.now()}_${++this._moreChooserReqSeq}`;
        const idx = Number.isFinite(Number(cardIndex)) ? Number(cardIndex) : -1;
        const p = new Promise((resolve) => {
            const onResp = (ev) => {
                try {
                    const ce = ev;
                    const d = ce?.detail ?? {};
                    if (String(d.requestId ?? "") !== requestId)
                        return;
                    window.removeEventListener("jamos:auto-more-options-response", onResp);
                    const opts = Array.isArray(d.options) ? d.options : [];
                    resolve(opts.map((o) => ({ key: String(o.key), label: String(o.label ?? o.key) })));
                }
                catch {
                    window.removeEventListener("jamos:auto-more-options-response", onResp);
                    resolve([]);
                }
            };
            window.addEventListener("jamos:auto-more-options-response", onResp, { passive: true });
            try {
                window.dispatchEvent(new CustomEvent("jamos:auto-more-options-request", { detail: { requestId, cardIndex: idx } }));
            }
            catch {
                window.removeEventListener("jamos:auto-more-options-response", onResp);
                resolve([]);
            }
            // Safety timeout so we never hang.
            (async () => {
                await this.wait(350, signal);
                try {
                    window.removeEventListener("jamos:auto-more-options-response", onResp);
                }
                catch { }
                resolve([]);
            })();
        });
        const fromMain = await p;
        if (fromMain && fromMain.length)
            return fromMain;
        // Fallback: try controller hooks if present.
        try {
            const count = this.controller?.getMoreMenuOptionCount?.(idx) ?? 0;
            if (count > 0 && this.controller?.getMoreMenuOptionAt) {
                const out = [];
                for (let i = 0; i < count; i++) {
                    const opt = this.controller.getMoreMenuOptionAt(idx, i);
                    if (opt && opt.key)
                        out.push({ key: String(opt.key), label: String(opt.label ?? opt.key) });
                }
                return out;
            }
        }
        catch { }
        return [];
    }
    beginMoreChooser(cardIndex) {
        const idx = Number.isFinite(Number(cardIndex)) ? Number(cardIndex) : -1;
        // Idempotent: if already active on the same card, do nothing.
        if (this._moreChooserActive && this._moreChooserCardIndex === idx)
            return;
        // If active on a different card, end the previous chooser first.
        if (this._moreChooserActive)
            this.endMoreChooser();
        this._moreChooserActive = true;
        this._moreChooserCardIndex = idx;
        this.dispatchAutoMoreChooser(true, this._moreChooserCardIndex);
        this.dispatchAutoMoreHover(null, this._moreChooserCardIndex);
    }
    endMoreChooser() {
        if (!this._moreChooserActive)
            return;
        const idx = this._moreChooserCardIndex;
        this._moreChooserActive = false;
        this._moreChooserCardIndex = -1;
        this.dispatchAutoMoreHover(null, idx);
        this.dispatchAutoMoreChooser(false, idx);
    }
    // ------------------------------------------------------------------------
    // Timeline Highlighting (Native 3D Workaround)
    // ------------------------------------------------------------------------
    dispatchFakeTimelineHover(detail) {
        try {
            window.dispatchEvent(new CustomEvent("jamos:fake-timeline-hover", {
                detail: { ...(detail ?? {}), source: "agent" }
            }));
        }
        catch { }
    }
    // No 2D rect math here anymore. Timeline3D draws the native 3D imitation outline.
    highlightTimelineEntry(entryIndex) {
        const idx = Math.floor(entryIndex);
        if (!Number.isFinite(idx) || idx < 0)
            return;
        let rect = null;
        try {
            const cards = Array.from(document.querySelectorAll("#timeline-ui .tl-card"));
            const el = cards[idx] || null;
            if (el)
                rect = this._getPageRectForEl(el, 10);
        }
        catch { }
        this.dispatchFakeTimelineHover(rect ? { entryIndex: idx, rect } : { entryIndex: idx });
    }
    highlightTimelineYear(year) {
        const y = String(year ?? "").trim();
        if (!y)
            return;
        let rect = null;
        try {
            const pills = Array.from(document.querySelectorAll("#timeline-ui .tl-year-pill"));
            const el = pills.find((p) => ((p.textContent || "").trim() === y)) || null;
            if (el)
                rect = this._getPageRectForEl(el, 10);
        }
        catch { }
        this.dispatchFakeTimelineHover(rect ? { year: y, rect } : { year: y });
    }
    clearTimelineHover() {
        this.dispatchFakeTimelineHover({ clear: true });
    }
    _getPageRectForEl(el, pad = 8) {
        const r = el.getBoundingClientRect();
        return {
            x: r.left + window.scrollX - pad,
            y: r.top + window.scrollY - pad,
            w: r.width + pad * 2,
            h: r.height + pad * 2,
        };
    }
    dispatchAgentManualHover(detail) {
        try {
            window.dispatchEvent(new CustomEvent("a11y:manual-hover", {
                detail: {
                    action: detail.action,
                    id: detail.id,
                    slot: detail.slot,
                    rect: detail.rect,
                    text: "",
                    context: "agent",
                    shape: "rect",
                    priority: 0,
                    silent: true,
                }
            }));
        }
        catch { }
    }
    async focusRailCard(index, signal, preferredSettleMs = 140) {
        const maxIdx = Math.max(0, (this.controller.getCardCount?.() ?? 1) - 1);
        const clamped = Math.max(0, Math.min(maxIdx, Math.floor(index)));
        const focusFn = this.controller.focusRailCardForAgent;
        if (typeof focusFn === "function") {
            await focusFn(clamped, { autoZenith: true, preferredSettleMs });
            return;
        }
        this.controller.selectCard(clamped);
        await this.wait(preferredSettleMs, signal);
    }
    wrapControllerSelectCard() {
        if (this._wrappedSelectCard)
            return;
        const orig = this.controller.selectCard;
        this._origSelectCard = orig;
        this.controller.selectCard = (index) => {
            // Always invoke the underlying controller first.
            orig(index);
            // Only broadcast while the agent is active.
            if (this._isActive)
                this.dispatchFakeCardHover(index);
        };
        this._wrappedSelectCard = true;
    }
    initializeAgentState(isFullTour) {
        if (!this.domPresenterSuppressed)
            this.ensureUI();
        // Make the agent UI interactable/visible while active.
        // Ensure pointerEvents are restored to "auto" on the panel so buttons work.
        try {
            this.uiWrapper.style.opacity = "1";
            if (this.uiPanel)
                this.uiPanel.style.pointerEvents = "auto";
        }
        catch { }
        // Fresh abort controller each run.
        this.tourController?.abort();
        this.tourController = new AbortController();
        try {
            JamOSLocator.provide("autoAgentActive", true);
        }
        catch { }
        try {
            window.__AUTO_AGENT_ACTIVE__ = true;
        }
        catch { }
        try {
            this.controller.setAgentInteractionLock?.(true);
        }
        catch { }
        this._xrStatusText = isFullTour ? "FULL TOUR ACTIVE" : "AUTONOMOUS MODE ACTIVE";
        this.emitUIState();
        try {
            document.body.classList.remove("agent-active");
            document.body.classList.add("jamos-agent-running");
        }
        catch { }
        // ★ NOTIFY SHIELD AND OTHER SUBSYSTEMS
        try {
            window.dispatchEvent(new CustomEvent("jamos:agent-mode-change", { detail: { active: true } }));
        }
        catch { }
        this._isActive = true;
        this.wrapControllerSelectCard();
        this._isFullTourMode = isFullTour;
        // Reset Buttons visual state
        try {
            if (this.muteButton) {
                // Ensure accurate power state based on muted flag
                if (this._ttsMuted)
                    this.muteButton.classList.remove("active");
                else
                    this.muteButton.classList.add("active");
            }
        }
        catch { }
        // ─────────────────────────────────────────────────────────────
        // ★ ANIMATION: "The Peek Up"
        // ─────────────────────────────────────────────────────────────
        try {
            const isDesktop = this.isDesktopInputDevice();
            const hideMs = isDesktop ? 5000 : 6500;
            this.stopButton.innerText = "AUTONOMOUS MODE ACTIVE";
            // 1. Reset to hidden state just in case
            this.stopButton.style.transition = "none";
            this.stopButton.style.transform = "translateY(8px)";
            this.stopButton.style.opacity = "0";
            // 2. Trigger Slide UP
            requestAnimationFrame(() => {
                if (this.domPresenterSuppressed || pass66AutonomousPresenterPaused())
                    return;
                this.stopButton.style.transition = "transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.4s ease";
                this.stopButton.style.transform = "translateY(-100%)"; // Moves up above the panel
                this.stopButton.style.opacity = "1";
            });
            // 3. Auto-Hide after 5 seconds
            if (this._uiFadeTimer)
                clearTimeout(this._uiFadeTimer);
            this._uiFadeTimer = setTimeout(() => {
                if (this._isActive) {
                    this.stopButton.style.transform = "translateY(8px)"; // Slide back down behind panel
                    this.stopButton.style.opacity = "0";
                }
            }, hideMs);
        }
        catch { }
    }
    handleError(err) {
        if (err?.name !== "AbortError")
            console.error("[AutonomousJamOS] Critical Failure:", err);
        else
            console.log("[AutonomousJamOS] Tour Aborted by User.");
    }
    stopAutonomousMode() {
        // Ensure any temporary chooser state is cleaned up.
        try {
            this.endMoreChooser();
        }
        catch { }
        const hadRuntimeLock = this._isActive || !!window.__AUTO_AGENT_ACTIVE__ || document.body.classList.contains("jamos-agent-running") || document.body.classList.contains("agent-active");
        if (!hadRuntimeLock)
            return;
        console.log("[AutonomousJamOS] Disengaging.");
        if (this._origSelectCard) {
            try {
                this.controller.selectCard = this._origSelectCard;
            }
            catch { }
        }
        // 1. GLOBAL STATE CLEANUP (Critical for restoring input)
        try {
            JamOSLocator.provide("autoAgentActive", false);
        }
        catch { }
        try {
            window.__AUTO_AGENT_ACTIVE__ = false;
        }
        catch { }
        // Clear any agent-driven fake hover outlines (cards + timeline) immediately.
        try {
            window.dispatchEvent(new CustomEvent("jamos:fake-card-hover", { detail: { index: -1 } }));
        }
        catch { }
        try {
            window.dispatchEvent(new CustomEvent("jamos:fake-timeline-hover", { detail: { clear: true } }));
        }
        catch { }
        // Clear any settings panel/item highlights if we were in Settings.
        try {
            window.dispatchEvent(new CustomEvent("a11y:manual-hover", { detail: { action: "leave", slot: "settingsPanel", id: "", context: "agent" } }));
        }
        catch { }
        try {
            window.dispatchEvent(new CustomEvent("a11y:manual-hover", { detail: { action: "leave", slot: "settingsItem", id: "", context: "agent" } }));
        }
        catch { }
        try {
            this.controller.setAgentInteractionLock?.(false);
        }
        catch { }
        try {
            document.body.classList.remove("agent-active");
            document.body.classList.remove("jamos-agent-running");
        }
        catch { }
        try {
            this.controller.clearActiveDockAgentHover?.();
        }
        catch { }
        // ★ NOTIFY SHIELD TO POWER DOWN
        try {
            window.dispatchEvent(new CustomEvent("jamos:agent-mode-change", { detail: { active: false } }));
        }
        catch { }
        // 2. TTS CLEANUP
        try {
            this.tts.cancelAll();
        }
        catch { }
        try {
            this.tts.stop();
        }
        catch { }
        try {
            window.dispatchEvent(new CustomEvent("jamos:tts-vis-agent", { detail: { action: "stop", type: "stop" } }));
        }
        catch { }
        // 3. LOGIC CLEANUP
        if (this.tourController) {
            this.tourController.abort();
            this.tourController = null;
        }
        this._isActive = false;
        this._isFullTourMode = false;
        this._xrStatusText = "AUTONOMOUS MODE IDLE";
        this.emitUIState();
        // 4. UI ANIMATION & EVENT CLEANUP
        try {
            // Immediate UI Lock: Prevent further clicks on the agent UI itself
            // AND prevent it from blocking the Rail/Grid button underneath.
            if (this.uiPanel)
                this.uiPanel.style.pointerEvents = "none";
            if (this.uiWrapper)
                this.uiWrapper.style.pointerEvents = "none";
            // Clear any pending auto-hide timer
            if (this._uiFadeTimer) {
                clearTimeout(this._uiFadeTimer);
                this._uiFadeTimer = null;
            }
            // Clear badge triple-click reset timer (prevents delayed state changes after stop)
            if (this._badgeResetTimer) {
                clearTimeout(this._badgeResetTimer);
                this._badgeResetTimer = null;
            }
            // Remove global inputs (desktop only)
            if (this._onKeyDown) {
                try {
                    window.removeEventListener("keydown", this._onKeyDown);
                }
                catch { }
                this._onKeyDown = null;
            }
            // Pop the status tab UP immediately for "Disengaging" feedback
            if (this.stopButton) {
                this.stopButton.innerText = "DISENGAGING AUTOMATION...";
                this.stopButton.style.transition = "transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.2s ease";
                this.stopButton.style.transform = "translateY(-100%)";
                this.stopButton.style.opacity = "1";
            }
            // Fade out the whole wrapper after a brief read time
            this._uiFadeTimer = setTimeout(() => {
                try {
                    if (this.uiWrapper) {
                        this.uiWrapper.style.opacity = "0";
                        // Garbage collect visual state (optional, but good for cleanliness)
                        if (this.stopButton)
                            this.stopButton.innerText = "";
                    }
                }
                catch { }
            }, 1200);
        }
        catch { }
    }
    async toggleAgentTTS() {
        // If turning TTS ON after an autoplay/user-gesture block, prime within this click handler.
        const willUnmute = this._ttsMuted === true;
        if (willUnmute) {
            const isBlocked = this.tts.isBlocked?.() === true;
            if (isBlocked) {
                try {
                    const ok = await this.tts.primeFromUserGesture?.();
                    if (!ok) {
                        this._ttsMuted = true;
                        this._ttsBlockedReason = this.tts.getLastErrorReason?.() ?? "blocked";
                        try {
                            this.tts.setMuted(true);
                        }
                        catch { }
                        // Logic: Blocked = Powered Down (Gray)
                        if (this.muteButton) {
                            this.muteButton.innerText = "AGENT TTS: BLOCKED";
                            this.muteButton.classList.remove("active");
                        }
                        return;
                    }
                    this._ttsBlockedReason = null;
                }
                catch {
                    this._ttsMuted = true;
                    try {
                        this.tts.setMuted(true);
                    }
                    catch { }
                    if (this.muteButton) {
                        this.muteButton.innerText = "AGENT TTS: BLOCKED";
                        this.muteButton.classList.remove("active");
                    }
                    this.emitUIState();
                    return;
                }
            }
        }
        this._ttsMuted = !this._ttsMuted;
        this.tts.setMuted(this._ttsMuted);
        if (this.muteButton) {
            if (this._ttsMuted) {
                // OFF State: Power Down (Gray, dim)
                this.muteButton.innerText = "AGENT TTS: OFF";
                this.muteButton.classList.remove("active");
            }
            else {
                // ON State: Power Up (Orange Glow)
                this.muteButton.innerText = "AGENT TTS: ON";
                this.muteButton.classList.add("active");
            }
        }
    }
    // ------------------------------------------------------------------------
    // Main scripts
    // ------------------------------------------------------------------------
    async startSingleSectionMode(targetCard) {
        if (this._isActive)
            return;
        this.initializeAgentState(false);
        this.tts.setMode("single");
        const signal = this.tourController.signal;
        try {
            await this.executeSectionSequence(targetCard, signal);
        }
        catch (err) {
            this.handleError(err);
        }
        finally {
            this.stopAutonomousMode();
        }
    }
    async startFullHomeTour(homeCards) {
        if (this._isActive)
            return;
        console.log("[AutonomousJamOS] SECRET MODE: Full Tour Engaged");
        this.initializeAgentState(true);
        this.tts.setMode("full");
        const signal = this.tourController.signal;
        homeCards.forEach((c) => c.forceShowAutoPlayIcon(true));
        try {
            const sortedCards = [...homeCards].sort((a, b) => a.index - b.index);
            for (const card of sortedCards) {
                if (signal.aborted)
                    return;
                this.controller.selectCard(card.index);
                await this.wait(1500, signal);
                await this.executeSectionSequence(card, signal);
                await this.wait(1000, signal);
            }
        }
        catch (err) {
            this.handleError(err);
        }
        finally {
            homeCards.forEach((c) => c.forceShowAutoPlayIcon(false));
            this.stopAutonomousMode();
        }
    }
    async executeSectionSequence(card, signal) {
        console.log(`[AutonomousJamOS] Target: ${card.sectionTarget}`);
        this.tts.setMuted(this._ttsMuted);
        // ─────────────────────────────────────────────────────────────
        // ★ ANIMATION: Enter Section (Slide Up -> Type -> Delete -> Slide Down)
        // ─────────────────────────────────────────────────────────────
        const label = `ENTERING ${card.sectionTarget.toUpperCase()} SECTION...`;
        // We launch the visual animation concurrently with the TTS/Transition
        const animPromise = this.animateStatusMessage(label, signal);
        // Prevent "unused" and avoid unhandled rejection if aborted.
        try {
            animPromise.catch(() => { });
        }
        catch { }
        await this.safeSpeakAsync(`Entering ${card.sectionTarget}`);
        card.triggerEnterSection();
        // Wait for JamOS visual transition (and ensure text has had time to be read)
        await this.wait(2500, signal);
        switch (card.sectionTarget) {
            case "projects":
                await this.runProjectsScript(signal);
                break;
            case "about":
                await this.runAboutMeScript(signal);
                break;
            case "settings":
                await this.runSettingsScript(signal);
                break;
            default:
                await this.runGenericScript(signal);
                break;
        }
        if (!signal.aborted) {
            await this.safeSpeakAsync("Returning to Home");
            await this.controller.exitToHome();
            await this.wait(2000, signal);
        }
    }
    // ------------------------------------------------------------------------
    // ★ NEW: Status Message Typewriter Animation (Up -> Type -> Wait -> Delete -> Down)
    // ------------------------------------------------------------------------
    async animateStatusMessage(text, signal) {
        this._xrStatusText = String(text ?? "").trim() || this._xrStatusText;
        this.emitUIState();
        if (this.domPresenterSuppressed)
            return;
        if (!this.stopButton)
            return;
        // Clear any pending auto-hide from initialization
        if (this._uiFadeTimer) {
            clearTimeout(this._uiFadeTimer);
            this._uiFadeTimer = null;
        }
        const cursor = "_"; // Cyberpunk cursor
        // 1. Prepare for Entry (Slide UP)
        this.stopButton.style.transition = "transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.2s ease";
        this.stopButton.style.opacity = "1";
        this.stopButton.style.transform = "translateY(-100%)"; // Pop UP
        this.stopButton.innerText = "";
        // 2. Typewriter IN
        // Calculate speed to fit reasonably fast
        const typeSpeed = 25;
        for (let i = 0; i <= text.length; i++) {
            if (signal.aborted)
                return;
            this.stopButton.innerText = text.slice(0, i) + cursor;
            await this.wait(typeSpeed, signal);
        }
        // Clean text (remove cursor)
        this.stopButton.innerText = text;
        // 3. Dwell (Read Phase)
        await this.wait(1400, signal);
        // 4. Typewriter OUT (Reverse)
        const backSpeed = 15;
        for (let i = text.length; i >= 0; i--) {
            if (signal.aborted)
                return;
            this.stopButton.innerText = text.slice(0, i) + cursor;
            await this.wait(backSpeed, signal);
        }
        this.stopButton.innerText = "";
        // 5. Slide Down (Retract)
        if (!signal.aborted && this._isActive) {
            this.stopButton.style.transform = "translateY(8px)"; // Pop DOWN
            this.stopButton.style.opacity = "0";
        }
    }
    // ------------------------------------------------------------------------
    // PROJECTS (deterministic sequence)
    // ------------------------------------------------------------------------
    async runProjectsScript(signal) {
        this.controller.setNavigationMode("rail");
        await this.wait(700, signal);
        const count = this.controller.getCardCount();
        for (let i = 0; i < count; i++) {
            if (signal.aborted)
                return;
            await this.focusRailCard(i, signal, 140);
            // 1) Title (static)
            const title = this.controller.getActiveRailTitleText?.() ?? null;
            if (title)
                await this.safeSpeakAsync(String(title));
            if (signal.aborted)
                return;
            // 2) Black box cyan text (streamed while typing; no double-read)
            const bodyFinal = this.controller.getActiveRailBodyText?.() ?? null;
            const railTypingFn = this.controller.isActiveRailBodyTyping;
            const railTyping = typeof railTypingFn === "function" ? !!railTypingFn() : false;
            if (railTyping) {
                await this.streamTypingText(() => this.controller.getActiveRailBodyVisibleText?.() ?? this.controller.getActiveRailBodyText?.() ?? "", () => !!this.controller.isActiveRailBodyTyping?.(), signal);
                // Ensure the queued stream finishes before moving on.
                await this.tts.waitForIdle(signal);
            }
            else {
                // If typing isn't active (already finished or unavailable), read once normally.
                if (bodyFinal)
                    await this.safeSpeakAsync(String(bodyFinal));
                await this.tts.waitForIdle(signal);
            }
            if (signal.aborted)
                return;
            // ★ "More" directory card (bento chooser)
            if (!this._disableMoreDirectoryHook && this.isMoreProjectsDirectoryCard(title)) {
                await this.runMoreProjectsDirectoryFlow(i, signal);
                return;
            }
            // 3) Dock icon labels (fake-hover)
            //    REQUIRED ORDER:
            //    - Speak "Skills utilized"
            //    - Hover + speak ONLY LEFT icons (skills) until the LEFT pass is complete
            //    - Speak "Project affiliations"
            //    - Hover + speak ONLY RIGHT icons (affiliations) until the RIGHT pass is complete
            //
            // IMPORTANT:
            // - We DO NOT use waitForIdle() here (it can couple unrelated queues and create ordering bugs).
            // - We DO NOT rely on the folder label (it is intentionally suppressed); we resolve folder index explicitly.
            const iconCount = this.controller.getActiveDockIconCount?.() ?? 0;
            let folderIconIndex = null;
            if (iconCount > 0) {
                // 1) Prefer explicit folder index from controller (most reliable).
                try {
                    const explicit = this.controller.getActiveDockFolderIconIndex?.();
                    if (typeof explicit === "number" && Number.isFinite(explicit)) {
                        folderIconIndex = Math.max(0, Math.min(iconCount - 1, Math.floor(explicit)));
                    }
                }
                catch { }
                // 2) Fallback: choose the icon closest to X=0 (screen center) if exposed.
                // 1.5) Fallback: identify folder by label token if available (even if tooltip is suppressed).
                if (folderIconIndex == null) {
                    const labelFn = this.controller.getActiveDockIconLabel;
                    if (typeof labelFn === "function") {
                        for (let k = 0; k < iconCount; k++) {
                            try {
                                const raw = labelFn(k);
                                const label = raw ? String(raw).trim() : "";
                                if (label && /\bfolder\b/i.test(label)) {
                                    folderIconIndex = k;
                                    break;
                                }
                            }
                            catch { }
                        }
                    }
                }
                // 2) Fallback: choose the icon closest to X=0 (screen center) if exposed.
                if (folderIconIndex == null) {
                    const xFn = this.controller.getActiveDockIconXAt;
                    if (typeof xFn === "function") {
                        let best = -1;
                        let bestAbs = Infinity;
                        for (let k = 0; k < iconCount; k++) {
                            try {
                                const x = xFn(k);
                                if (typeof x !== "number" || !Number.isFinite(x))
                                    continue;
                                const ax = Math.abs(x);
                                if (ax < bestAbs) {
                                    bestAbs = ax;
                                    best = k;
                                }
                            }
                            catch { }
                        }
                        if (best >= 0)
                            folderIconIndex = best;
                    }
                }
                // 3) Final fallback: assume the folder is the center icon.
                if (folderIconIndex == null)
                    folderIconIndex = Math.floor(iconCount * 0.5);
            }
            if (iconCount > 0 && folderIconIndex != null) {
                // Silent initial hover on Folder (NO speech; NO label expected).
                try {
                    this.controller.setActiveDockAgentHoverIndex?.(folderIconIndex);
                }
                catch { }
                await this.wait(140, signal);
                // Build LEFT/RIGHT partitions by spatial X whenever possible.
                // This prevents ordering bugs if the dock's internal icon array is not laid out left→center→right.
                const leftIndices = [];
                const rightIndices = [];
                const xFn = this.controller.getActiveDockIconXAt;
                let folderX = 0;
                if (typeof xFn === "function") {
                    const fx = xFn(folderIconIndex);
                    if (typeof fx === "number" && Number.isFinite(fx))
                        folderX = fx;
                    // Partition by side (relative to folderX)
                    for (let k = 0; k < iconCount; k++) {
                        if (k === folderIconIndex)
                            continue;
                        const x = xFn(k);
                        if (typeof x !== "number" || !Number.isFinite(x))
                            continue;
                        if (x < folderX - 1e-6)
                            leftIndices.push(k);
                        else if (x > folderX + 1e-6)
                            rightIndices.push(k);
                        else {
                            // Degenerate: same X as folder. Keep deterministic fallback.
                            if (k < folderIconIndex)
                                leftIndices.push(k);
                            else
                                rightIndices.push(k);
                        }
                    }
                    // Order: closest-to-folder outward (so hover feels intentional)
                    // - LEFT: higher X first (e.g., -0.10, -0.20, -0.30...)
                    // - RIGHT: lower X first (e.g., +0.10, +0.20, +0.30...)
                    leftIndices.sort((a, b) => {
                        const ax = xFn(a);
                        const bx = xFn(b);
                        return (typeof bx === "number" ? bx : 0) - (typeof ax === "number" ? ax : 0);
                    });
                    rightIndices.sort((a, b) => {
                        const ax = xFn(a);
                        const bx = xFn(b);
                        return (typeof ax === "number" ? ax : 0) - (typeof bx === "number" ? bx : 0);
                    });
                }
                else {
                    // Fallback: assume icon indices are already laid out with folder in the middle.
                    for (let k = folderIconIndex - 1; k >= 0; k--)
                        leftIndices.push(k);
                    for (let k = folderIconIndex + 1; k < iconCount; k++)
                        rightIndices.push(k);
                }
                // LEFT PASS (Skills)
                await this.safeSpeakAsync("Skills utilized");
                await this.wait(120, signal);
                for (const k of leftIndices) {
                    if (signal.aborted)
                        return;
                    try {
                        this.controller.setActiveDockAgentHoverIndex?.(k);
                    }
                    catch { }
                    await this.wait(260, signal);
                    const raw = this.controller.getActiveDockIconLabel?.(k) ?? null;
                    const label = raw ? String(raw).trim() : "";
                    if (label && /\bfolder\b/i.test(label)) {
                        // Never speak the folder label in any form.
                    }
                    else {
                        const speech = this.formatDockLabelForSpeech(label);
                        if (speech)
                            await this.safeSpeakAsync(speech);
                    }
                    await this.wait(120, signal);
                }
                // Silent re-center on Folder between groups.
                try {
                    this.controller.setActiveDockAgentHoverIndex?.(folderIconIndex);
                }
                catch { }
                await this.wait(160, signal);
                // RIGHT PASS (Affiliations)
                await this.safeSpeakAsync("Project affiliations");
                await this.wait(120, signal);
                for (const k of rightIndices) {
                    if (signal.aborted)
                        return;
                    try {
                        this.controller.setActiveDockAgentHoverIndex?.(k);
                    }
                    catch { }
                    await this.wait(260, signal);
                    const raw = this.controller.getActiveDockIconLabel?.(k) ?? null;
                    const label = raw ? String(raw).trim() : "";
                    if (label && /\bfolder\b/i.test(label)) {
                        // Never speak the folder label in any form.
                    }
                    else {
                        const speech = this.formatDockLabelForSpeech(label);
                        if (speech)
                            await this.safeSpeakAsync(speech);
                    }
                    await this.wait(120, signal);
                }
                // Clear after overview; we will re-hover folder right before opening.
                try {
                    this.controller.clearActiveDockAgentHover?.();
                }
                catch { }
            }
            else {
                // Ensure no stale hover remains.
                try {
                    this.controller.clearActiveDockAgentHover?.();
                }
                catch { }
            }
            // 4) Folder sequence (Projects only)
            const hasFolder = this.controller.hasFolderAt?.(i) ?? true;
            if (hasFolder) {
                // Simulate dock interaction: hover the folder icon, then open.
                if (typeof folderIconIndex === "number" && folderIconIndex >= 0) {
                    try {
                        this.controller.setActiveDockAgentHoverIndex?.(folderIconIndex);
                    }
                    catch { }
                    await this.wait(180, signal);
                }
                let _openP = null;
                try {
                    _openP = this.controller.openCurrentFolder();
                }
                catch {
                    _openP = null;
                }
                await this.wait(60, signal);
                this.safeSpeak("Decrypting project folder manifest");
                try {
                    if (_openP)
                        await _openP;
                }
                catch { }
                await this.wait(250, signal);
                await this.tts.waitForIdle(signal);
                // Speak folder title first (static header), then stream the body as it types.
                const fTitle = this.controller.getActiveFolderTitleText?.() ?? null;
                if (fTitle)
                    await this.safeSpeakAsync(String(fTitle));
                const fBodyFinal = this.controller.getActiveFolderBodyText?.() ?? null;
                // 5) Folder body — TRUE SYNC (Mode A): reveal each word visually as it begins speaking.
                // This makes the folder typewriter *depend on* TTS progress, so it cannot drift.
                const fStream = this.controller.getActiveFolderTypingStreamText?.() ??
                    this.controller.getActiveFolderBodyText?.() ??
                    "";
                let _folderSyncEnabled = false;
                // Enable TTS-driven visual sync for the folder typewriter.
                try {
                    this.controller.setActiveFolderTypingSyncEnabled?.(true);
                    _folderSyncEnabled = true;
                }
                catch { }
                try {
                    this.controller.setActiveFolderTypingCharBudget?.(0);
                }
                catch { }
                try {
                    if (String(fStream ?? "").trim().length > 0) {
                        // Wait until the folder body actually begins its typing phase so speech + visuals start together.
                        try {
                            const typingFn = this.controller.isActiveFolderBodyTyping;
                            const t0 = Date.now();
                            while (!signal.aborted && typeof typingFn === "function" && !typingFn()) {
                                if (Date.now() - t0 > 2500)
                                    break;
                                await this.wait(30, signal);
                            }
                        }
                        catch { }
                        await this.tts.speakSyncedAsync(String(fStream), (revealTo) => {
                            try {
                                this.controller.setActiveFolderTypingCharBudget?.(revealTo);
                            }
                            catch { }
                        }, signal, 1.08 // small rate multiplier for folder read to keep pace
                        );
                    }
                    else {
                        // Fallback: if no stream is available, read the final once.
                        if (fBodyFinal)
                            await this.safeSpeakAsync(String(fBodyFinal));
                    }
                    // Ensure final frame is fully revealed.
                    try {
                        this.controller.setActiveFolderTypingCharBudget?.(String(fStream).length);
                    }
                    catch { }
                    await this.tts.waitForIdle(signal);
                }
                finally {
                    if (_folderSyncEnabled) {
                        try {
                            this.controller.setActiveFolderTypingSyncEnabled?.(false);
                        }
                        catch { }
                    }
                }
                // Small "settle" pause, then close folder and release hover.
                await this.wait(450, signal);
                await this.controller.closeCurrentFolder();
                await this.wait(450, signal);
                try {
                    this.controller.clearActiveDockAgentHover?.();
                }
                catch { }
            }
            if (i < count - 1) {
                await this.focusRailCard(i + 1, signal, this.TIMING.TRANSITION);
            }
        }
    }
    // ------------------------------------------------------------------------
    // ABOUT (timeline first, then rail cards)
    // ------------------------------------------------------------------------
    async runAboutMeScript(signal) {
        this.controller.setNavigationMode("timeline");
        await this.wait(650, signal);
        try {
            await this.controller.closeAllTimelinePills();
        }
        catch { }
        await this.wait(250, signal);
        const pillCount = this.controller.getTimelinePillCount();
        const pillOrder = Array.from({ length: pillCount }, (_, i) => {
            const y = this.controller.getTimelineYearForPillIndex?.(i) ?? "";
            const yi = parseInt(String(y).replace(/[^0-9]/g, ""), 10);
            return { i, y: String(y ?? "").trim(), yi: Number.isFinite(yi) ? yi : -Infinity };
        })
            .sort((a, b) => (b.yi - a.yi) || (b.i - a.i))
            .map(v => v.i);
        for (const pill of pillOrder) {
            if (signal.aborted)
                return;
            await this.controller.expandTimelinePill(pill);
            await this.wait(200, signal);
            const year = this.controller.getTimelineYearForPillIndex?.(pill) ??
                this.controller.getActiveTimelineYearLabel?.() ??
                "";
            const yearStr = String(year ?? "").trim();
            if (yearStr) {
                try {
                    this.controller.setTimelineActiveToYearStart?.(yearStr);
                }
                catch { }
                this.highlightTimelineYear(yearStr);
                await this.safeSpeakAsync(yearStr);
            }
            const indices = yearStr ? (this.controller.getTimelineEntryIndicesForYear?.(yearStr) ?? null) : null;
            if (yearStr && Array.isArray(indices) && indices.length > 0) {
                for (const idx of indices) {
                    if (signal.aborted)
                        return;
                    try {
                        this.controller.setTimelineActiveIndex?.(idx);
                    }
                    catch { }
                    this.highlightTimelineEntry(idx);
                    await this.wait(120, signal);
                    const speechRaw = this.controller.getActiveTimelineSpeechText?.() ?? "";
                    const speech = this.stripLeadingYear(speechRaw, yearStr);
                    if (speech)
                        await this.safeSpeakAsync(speech);
                    await this.wait(120, signal);
                }
            }
            else {
                // Fallback: advance a bit until year changes.
                const maxFallback = 40;
                for (let s = 0; s < maxFallback; s++) {
                    if (signal.aborted)
                        return;
                    const speechRaw = this.controller.getActiveTimelineSpeechText?.() ?? "";
                    const speech = this.stripLeadingYear(speechRaw, yearStr);
                    if (speech)
                        await this.safeSpeakAsync(speech);
                    await this.wait(160, signal);
                    const cur = this.controller.getTimelineActiveIndex?.() ?? 0;
                    try {
                        this.controller.setTimelineActiveIndex?.(cur + 1);
                    }
                    catch { }
                    this.highlightTimelineEntry(cur + 1);
                    await this.wait(90, signal);
                    const nextYear = String(this.controller.getActiveTimelineYearLabel?.() ?? "");
                    if (yearStr && nextYear && nextYear !== yearStr)
                        break;
                }
            }
        }
        await this.performSmoothScroll(this.TIMING.SCROLL_PAN, "timeline", signal);
        await this.wait(450, signal);
        await this.safeSpeakAsync("Timeline complete");
        this.clearTimelineHover();
        try {
            await this.controller.closeAllTimelinePills();
        }
        catch { }
        await this.wait(900, signal);
        // Then About-Me rail cards (static reads)
        this.controller.setNavigationMode("rail");
        await this.wait(900, signal);
        const cardCount = this.controller.getCardCount();
        for (let i = 0; i < cardCount; i++) {
            if (signal.aborted)
                return;
            await this.focusRailCard(i, signal, 120);
            const title = this.controller.getActiveRailTitleText?.() ?? null;
            if (title)
                await this.safeSpeakAsync(String(title));
            await this.streamTypingText(() => this.controller.getActiveRailBodyVisibleText?.() ?? this.controller.getActiveRailBodyText?.() ?? "", () => !!this.controller.isActiveRailBodyTyping?.(), signal);
            const body = this.controller.getActiveRailBodyText?.() ?? null;
            if (body)
                await this.safeSpeakAsync(String(body));
            if (i < cardCount - 1) {
                await this.focusRailCard(i + 1, signal, this.TIMING.TRANSITION);
            }
        }
    }
    // ------------------------------------------------------------------------
    // SETTINGS + GENERIC
    // ------------------------------------------------------------------------
    async runSettingsScript(signal) {
        this.controller.setNavigationMode("rail");
        await this.wait(900, signal);
        const count = this.controller.getCardCount();
        // We only spotlight the most important items (not every control).
        // Card 0 = OS, Card 1 = Accessibility (per main controller mapping).
        for (let i = 0; i < count; i++) {
            if (signal.aborted)
                return;
            await this.focusRailCard(i, signal, 520);
            await this.controller.openSettingsPanel();
            await this.wait(520, signal);
            const panel = document.querySelector(".settings-overlay .settings-panel");
            if (panel) {
                this.dispatchAgentManualHover({
                    action: "enter",
                    id: `agent_settings_panel_${i}`,
                    slot: "settingsPanel",
                    rect: this._getPageRectForEl(panel, 10),
                });
            }
            // Intro (brief)
            if (i === 0) {
                await this.safeSpeakAsync("System settings. I'll point out a few important options, then you can explore the rest later.");
            }
            else if (i === 1) {
                await this.safeSpeakAsync("Accessibility settings. We'll highlight the key options that change readability and navigation.");
            }
            if (signal.aborted)
                return;
            const findRowByLabel = (label) => {
                try {
                    const rows = Array.from(document.querySelectorAll(".settings-overlay .setting-row"));
                    const needle = label.trim().toLowerCase();
                    for (const r of rows) {
                        const t = (r.querySelector(".setting-label")?.textContent || "").trim().toLowerCase();
                        if (t === needle)
                            return r;
                    }
                    return null;
                }
                catch {
                    return null;
                }
            };
            const focusRow = async (row, id, speech) => {
                if (!row)
                    return;
                try {
                    row.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
                }
                catch { }
                await this.wait(420, signal);
                if (signal.aborted)
                    return;
                this.dispatchAgentManualHover({
                    action: "enter",
                    id,
                    slot: "settingsItem",
                    rect: this._getPageRectForEl(row, 10),
                });
                await this.safeSpeakAsync(speech);
                if (signal.aborted)
                    return;
                this.dispatchAgentManualHover({ action: "leave", id, slot: "settingsItem" });
                await this.wait(180, signal);
            };
            const focusButtonByText = async (text, id, speech) => {
                let el = null;
                try {
                    const buttons = Array.from(document.querySelectorAll(".settings-overlay button"));
                    const needle = text.trim().toLowerCase();
                    for (const b of buttons) {
                        const t = (b.textContent || "").trim().toLowerCase();
                        if (t === needle) {
                            el = b;
                            break;
                        }
                    }
                }
                catch { }
                if (!el)
                    return;
                try {
                    el.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
                }
                catch { }
                await this.wait(420, signal);
                if (signal.aborted)
                    return;
                this.dispatchAgentManualHover({
                    action: "enter",
                    id,
                    slot: "settingsItem",
                    rect: this._getPageRectForEl(el, 10),
                });
                await this.safeSpeakAsync(speech);
                if (signal.aborted)
                    return;
                this.dispatchAgentManualHover({ action: "leave", id, slot: "settingsItem" });
                await this.wait(180, signal);
            };
            // Spotlights
            if (i === 0) {
                // OS panel: keep it short and high-impact
                await focusRow(findRowByLabel("High Quality Graphics"), "agent_setting_hq", "High quality graphics. This toggles bloom and post processing. Turn it off for maximum performance.");
                await focusRow(findRowByLabel("Liquid Glass Mask"), "agent_setting_glass", "Liquid glass mask. This enables the frosted background behind the active card.");
                await focusRow(findRowByLabel("JamOS Cursor"), "agent_setting_cursor", "JamOS cursor. Enable the custom cursor for a more guided interface.");
            }
            else if (i === 1) {
                // Accessibility panel: emphasize readability and motion
                await focusRow(findRowByLabel("Accessibility Mode"), "agent_a11y_mode", "Accessibility mode increases contrast and reduces transparency. It also enables the cyber highlight system.");
                await focusRow(findRowByLabel("Reduced Motion"), "agent_a11y_motion", "Reduced motion disables moving backgrounds and bloom for a calmer experience.");
                await focusRow(findRowByLabel("Bigger Focus Outlines"), "agent_a11y_focus", "Bigger focus outlines makes keyboard navigation easier to see.");
                await focusRow(findRowByLabel("Hover Text-to-Speech"), "agent_a11y_tts", "Hover text to speech reads UI text when you hover. Great for guided exploration.");
                await focusButtonByText("Preset: Readability", "agent_a11y_preset_read", "Preset readability is a one click setup for maximum clarity.");
            }
            // End message
            if (i === Math.min(1, count - 1)) {
                await this.safeSpeakAsync("That covers the essentials. Feel free to come back and explore the full settings list anytime.");
            }
            // Clear panel highlight before close
            if (panel) {
                this.dispatchAgentManualHover({ action: "leave", id: `agent_settings_panel_${i}`, slot: "settingsPanel" });
            }
            await this.controller.closeSettingsPanel();
            await this.wait(520, signal);
            if (i < count - 1) {
                await this.focusRailCard(i + 1, signal, this.TIMING.TRANSITION);
            }
        }
    }
    async runGenericScript(signal) {
        this.controller.setNavigationMode("rail");
        await this.wait(700, signal);
        const count = this.controller.getCardCount();
        for (let i = 0; i < count; i++) {
            if (signal.aborted)
                return;
            await this.focusRailCard(i, signal, 140);
            const titleRaw = this.controller.getActiveRailTitleText?.() ?? null;
            const title = titleRaw ? String(titleRaw).trim() : "";
            if (title)
                await this.safeSpeakAsync(title);
            if (signal.aborted)
                return;
            const key = title.toLowerCase();
            const getFinal = () => this.controller.getActiveRailBodyText?.() ?? "";
            const getVisible = () => this.controller.getActiveRailBodyVisibleText?.() ?? this.controller.getActiveRailBodyText?.() ?? "";
            const typingFn = this.controller.isActiveRailBodyTyping;
            const isTyping = (typeof typingFn === "function") ? !!typingFn() : false;
            // CONTACT: never stream typewriter deltas (emails/phones/urls sound awful mid-token).
            // Wait for typing to complete, then speak structured contact fields in a friendly order.
            if (key.includes("contact")) {
                while (!signal.aborted && !!this.controller.isActiveRailBodyTyping?.()) {
                    await this.wait(90, signal);
                }
                const body = String(getFinal() ?? "").trim();
                const fields = this.extractContactFields(body);
                // Optional personalization for your Contact card.
                // If you ever change your display name, you can set:
                //   (window as any).__JAMOS_CONTACT_NAME__ = "Your Name";
                const contactName = (() => {
                    try {
                        const w = window;
                        const v = String(w?.__JAMOS_CONTACT_NAME__ ?? "").trim();
                        return v;
                    }
                    catch {
                        return "";
                    }
                })();
                if (fields.length) {
                    for (const f of fields) {
                        if (signal.aborted)
                            return;
                        // EMAIL: if this is your personal address, prepend your name so it sounds human.
                        if (f.label === "Email") {
                            const email = String(f.value ?? "").trim();
                            const isJacob = /\bjacobabrahammartin@gmail\.com\b/i.test(email);
                            const name = contactName || (isJacob ? "Jacob Abraham Martin" : "");
                            const prefix = name ? `Email for ${name}. ` : "Email. ";
                            await this.safeSpeakAsync(prefix + email);
                            continue;
                        }
                        // LINKEDIN: do NOT read the full URL; give a friendly instruction instead.
                        if (f.label === "LinkedIn") {
                            await this.safeSpeakAsync("LinkedIn. Click the profile link at your convenience.");
                            continue;
                        }
                        // GITHUB: do NOT read the full URL; give a friendly instruction instead.
                        if (f.label === "GitHub") {
                            await this.safeSpeakAsync("GitHub. Click the profile link at your convenience.");
                            continue;
                        }
                        await this.safeSpeakAsync(`${f.label}. ${f.value}`);
                    }
                }
                else {
                    if (body)
                        await this.safeSpeakAsync(body);
                }
                await this.tts.waitForIdle(signal);
            }
            // SKILLS: wait for typing to finish, then speak once (cleaner cadence than streaming).
            else if (key.includes("skill")) {
                while (!signal.aborted && !!this.controller.isActiveRailBodyTyping?.()) {
                    await this.wait(90, signal);
                }
                const body = String(getFinal() ?? "").trim();
                if (body)
                    await this.safeSpeakAsync(body);
                await this.tts.waitForIdle(signal);
            }
            // DEFAULT: stream while typing (whole-word safe), otherwise speak full body once.
            else {
                if (isTyping) {
                    await this.streamTypingTextBoundary(() => String(getVisible() ?? ""), () => !!this.controller.isActiveRailBodyTyping?.(), signal);
                    await this.tts.waitForIdle(signal);
                }
                else {
                    const body = String(getFinal() ?? "").trim();
                    if (body)
                        await this.safeSpeakAsync(body);
                    await this.tts.waitForIdle(signal);
                }
            }
            if (i < count - 1) {
                await this.focusRailCard(i + 1, signal, this.TIMING.TRANSITION);
            }
        }
    }
    // ------------------------------------------------------------------------
    // Typing stream helper
    // ------------------------------------------------------------------------
    // ------------------------------------------------------------------------
    // Typing stream (whole-word safe)
    // ------------------------------------------------------------------------
    async streamTypingTextBoundary(getVisible, isTyping, signal) {
        const safeBoundary = (s) => {
            const t = String(s ?? "");
            if (!t)
                return 0;
            // Speak only up to the last "boundary" so we never read partial words/tokens.
            // Boundaries: whitespace or common punctuation.
            let last = 0;
            const re = /[\s\.\,\!\?\;\:\)\]\}]+/g;
            let m;
            while ((m = re.exec(t)) != null)
                last = m.index + m[0].length;
            return Math.max(0, Math.min(t.length, last));
        };
        let lastSpoken = 0;
        // Prime (skip anything already visible on first tick)
        try {
            lastSpoken = safeBoundary(getVisible());
        }
        catch {
            lastSpoken = 0;
        }
        while (!signal.aborted && isTyping()) {
            const vis = String(getVisible() ?? "");
            const cut = safeBoundary(vis);
            if (cut > lastSpoken) {
                const delta = vis.slice(lastSpoken, cut).replace(/\s+/g, " ").trim();
                if (delta)
                    this.safeSpeak(delta);
                lastSpoken = cut;
            }
            await this.wait(90, signal);
        }
        // Final catch-up (typing ended; read whatever remains, including last word).
        const final = String(getVisible() ?? "");
        if (final.length > lastSpoken) {
            const delta = final.slice(lastSpoken).replace(/\s+/g, " ").trim();
            if (delta)
                this.safeSpeak(delta);
        }
    }
    // ------------------------------------------------------------------------
    // Contact card parsing (Email / Phone / LinkedIn / Portfolio)
    // ------------------------------------------------------------------------
    extractContactFields(body) {
        const t = String(body ?? "");
        if (!t)
            return [];
        const uniq = (arr) => {
            const seen = new Set();
            const out = [];
            for (const a of arr) {
                const v = String(a ?? "").trim();
                if (!v)
                    continue;
                const k = v.toLowerCase();
                if (seen.has(k))
                    continue;
                seen.add(k);
                out.push(v);
            }
            return out;
        };
        const emails = uniq(Array.from(t.matchAll(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi)).map(m => m[0]));
        const phones = uniq(Array.from(t.matchAll(/\b(?:\+?1[\s.-]?)?(?:\(\s*\d{3}\s*\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}\b/g)).map(m => m[0]));
        const linkedins = uniq(Array.from(t.matchAll(/\bhttps?:\/\/[^\s]*linkedin\.com\/[^\s)]+/gi)).map(m => m[0]));
        const githubs = uniq(Array.from(t.matchAll(/\b(?:https?:\/\/)?(?:www\.)?github\.com\/[^\s)]+/gi)).map(m => m[0]));
        const urlsAll = uniq(Array.from(t.matchAll(/\bhttps?:\/\/[^\s)]+/gi)).map(m => m[0]));
        const portfolioCandidates = urlsAll.filter(u => !/linkedin\.com/i.test(u) && !/github\.com/i.test(u));
        const out = [];
        if (emails.length)
            out.push({ label: "Email", value: emails[0] });
        if (phones.length)
            out.push({ label: "Phone", value: phones[0] });
        if (linkedins.length)
            out.push({ label: "LinkedIn", value: linkedins[0] });
        if (githubs.length)
            out.push({ label: "GitHub", value: githubs[0] });
        if (portfolioCandidates.length)
            out.push({ label: "Portfolio", value: portfolioCandidates[0] });
        return out;
    }
    async streamTypingText(getVisible, isTyping, signal) {
        let lastWordCount = 0;
        const normalize = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
        const wordsOf = (s) => normalize(s).split(" ").filter(Boolean);
        // Prime current visible to avoid repeating already-shown words.
        try {
            lastWordCount = wordsOf(getVisible()).length;
        }
        catch {
            lastWordCount = 0;
        }
        while (!signal.aborted && isTyping()) {
            const visible = wordsOf(getVisible());
            if (visible.length > lastWordCount) {
                const delta = visible.slice(lastWordCount).join(" ");
                if (delta)
                    this.safeSpeak(delta); // queue without awaiting (keeps pace with typing)
                lastWordCount = visible.length;
            }
            await this.wait(90, signal);
        }
        // Final catch-up in case typing ended between ticks.
        const finalWords = wordsOf(getVisible());
        if (finalWords.length > lastWordCount) {
            const delta = finalWords.slice(lastWordCount).join(" ");
            if (delta)
                this.safeSpeak(delta);
        }
    }
    // ------------------------------------------------------------------------
    // Dock label speech formatting
    // ------------------------------------------------------------------------
    formatDockLabelForSpeech(label) {
        const raw = String(label ?? "").trim();
        if (!raw)
            return "";
        const token = raw.replace(/\s+/g, "");
        if (/^[A-Z0-9]{2,7}$/.test(token)) {
            const letterMap = {
                A: "ay", B: "bee", C: "see", D: "dee", E: "ee", F: "eff", G: "gee", H: "aitch",
                I: "eye", J: "jay", K: "kay", L: "ell", M: "em", N: "en", O: "oh", P: "pee",
                Q: "cue", R: "are", S: "ess", T: "tee", U: "you", V: "vee", W: "double you",
                X: "ex", Y: "why", Z: "zee",
                "0": "zero", "1": "one", "2": "two", "3": "three", "4": "four",
                "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine",
            };
            const parts = [];
            for (const ch of token) {
                const p = letterMap[ch];
                parts.push(p ?? ch);
            }
            return parts.join(" ");
        }
        return raw;
    }
    // ------------------------------------------------------------------------
    // "More" Projects Directory helpers (bento icon chooser)
    // ------------------------------------------------------------------------
    isMoreProjectsDirectoryCard(title) {
        const t = String(title ?? "").trim().toLowerCase();
        if (!t)
            return false;
        if (t === "more")
            return true;
        if (t.includes("more") && t.includes("project"))
            return true;
        return false;
    }
    async waitForMoreMenuSelection(timeoutMs, signal) {
        return await new Promise((resolve) => {
            let done = false;
            const finish = (v) => {
                if (done)
                    return;
                done = true;
                try {
                    window.removeEventListener("jamos:more-menu-select", onPick);
                }
                catch { }
                try {
                    clearTimeout(to);
                }
                catch { }
                resolve(v ?? null);
            };
            const onPick = (ev) => {
                try {
                    const d = ev?.detail ?? {};
                    const key = String(d.key ?? "").trim();
                    if (!key)
                        return;
                    const label = String(d.label ?? key).trim();
                    finish({ key, label });
                }
                catch { }
            };
            const to = setTimeout(() => finish(null), Math.max(0, timeoutMs | 0));
            try {
                window.addEventListener("jamos:more-menu-select", onPick, { passive: true });
            }
            catch { }
            try {
                signal.addEventListener("abort", () => finish(null), { once: true });
            }
            catch { }
        });
    }
    async requestEnterProjectsSubdirectory(key, signal) {
        const beforeCount = this.controller.getCardCount?.() ?? 0;
        const beforeTitle = String(this.controller.getActiveRailTitleText?.() ?? "").trim();
        // Best-effort optional controller hook (if main.ts exposes it).
        try {
            const fn = this.controller.enterProjectsSubdirectory;
            if (typeof fn === "function")
                await Promise.resolve(fn.call(this.controller, key));
        }
        catch { }
        // Always emit the global event (CardRail can handle it directly).
        try {
            window.dispatchEvent(new CustomEvent("jamos:enter-projects-subdir", { detail: { key } }));
        }
        catch { }
        // Give the UI a moment to rebuild.
        await this.wait(350, signal);
        const afterCount = this.controller.getCardCount?.() ?? 0;
        const afterTitle = String(this.controller.getActiveRailTitleText?.() ?? "").trim();
        // Consider it "entered" if the card set changed OR the title changed away from "More".
        if (afterCount !== beforeCount)
            return true;
        if (afterTitle && afterTitle !== beforeTitle && !this.isMoreProjectsDirectoryCard(afterTitle))
            return true;
        return false;
    }
    async requestExitProjectsSubdirectory(signal) {
        try {
            const fn = this.controller.exitProjectsSubdirectory;
            if (typeof fn === "function")
                await Promise.resolve(fn.call(this.controller));
        }
        catch { }
        try {
            window.dispatchEvent(new CustomEvent("jamos:exit-projects-subdir", { detail: {} }));
        }
        catch { }
        await this.wait(350, signal);
    }
    async runMoreProjectsDirectoryFlow(currentIndex, signal) {
        // This flow is a hybrid:
        // - The agent guides the user, but the user makes a real selection (subsection icon).
        // - During this single step, interaction is temporarily unlocked *only* for the More card (mask + main gating).
        // - After a choice, we re-lock interaction and resume deterministic guided reading.
        // Focus the More card in visuals.
        try {
            this.dispatchFakeCardHover(currentIndex);
        }
        catch { }
        // Enter chooser state + unlock interactions for the selection step.
        this.beginMoreChooser(currentIndex);
        try {
            this.controller.setAgentInteractionLock?.(false);
        }
        catch { }
        while (!signal.aborted) {
            await this.tts.waitForIdle(signal);
            // Prompt contract (explicit and predictable).
            await this.safeSpeakAsync("Would you like to continue into a Projects subsection, or return to Home? " +
                "I'll temporarily enable interaction for this step. Click a subsection icon on the More card now. " +
                "If you do nothing, I'll return Home.");
            await this.tts.waitForIdle(signal);
            // Deterministic preview-hover while waiting (best-effort).
            const options = await this.requestMoreMenuOptions(currentIndex, signal);
            const pickPromise = this.waitForMoreMenuSelection(10_000, signal);
            let done = false;
            pickPromise.then(() => { done = true; }).catch(() => { done = true; });
            // Preview loop: pulse through icons to make it obvious what's selectable.
            if (options && options.length) {
                let k = 0;
                while (!done && !signal.aborted) {
                    const opt = options[k % options.length];
                    k++;
                    this.dispatchAutoMoreHover(opt.key, currentIndex);
                    await this.wait(600, signal);
                }
            }
            const pick = await pickPromise;
            if (signal.aborted)
                return;
            // Clear forced hover.
            this.dispatchAutoMoreHover(null, currentIndex);
            if (!pick) {
                await this.safeSpeakAsync("No subsection selected. Returning to Home.");
                await this.tts.waitForIdle(signal);
                this.endMoreChooser();
                try {
                    this.controller.setAgentInteractionLock?.(true);
                }
                catch { }
                await this.controller.exitToHome();
                return;
            }
            // Exit chooser + lock back in for autonomous read / navigation.
            this.endMoreChooser();
            try {
                this.controller.setAgentInteractionLock?.(true);
            }
            catch { }
            const label = String(pick.label ?? pick.key).trim();
            await this.safeSpeakAsync(`${label}. Subdirectory confirmed.`);
            await this.tts.waitForIdle(signal);
            const entered = await this.requestEnterProjectsSubdirectory(String(pick.key), signal);
            if (!entered) {
                await this.safeSpeakAsync("Subdirectory routing unavailable. Returning to Home.");
                await this.tts.waitForIdle(signal);
                await this.controller.exitToHome();
                return;
            }
            // Read the chosen subdirectory with the SAME Projects pipeline.
            this._disableMoreDirectoryHook = true;
            try {
                await this.runProjectsScript(signal);
            }
            finally {
                this._disableMoreDirectoryHook = false;
            }
            if (signal.aborted)
                return;
            await this.safeSpeakAsync(`${label} projects subdirectory analysis complete.`);
            await this.tts.waitForIdle(signal);
            // Exit back to the primary Projects list and land back on the "More" card.
            await this.requestExitProjectsSubdirectory(signal);
            if (signal.aborted)
                return;
            try {
                const count = this.controller.getCardCount?.() ?? 0;
                const idx = Math.max(0, Math.min(count - 1, currentIndex));
                await this.focusRailCard(idx, signal, 250);
            }
            catch { }
            // Re-enter chooser for the next user-directed subsection selection.
            this.beginMoreChooser(currentIndex);
            try {
                this.controller.setAgentInteractionLock?.(false);
            }
            catch { }
            await this.wait(250, signal);
        }
    }
    stripLeadingYear(text, year) {
        const t = String(text ?? "").trim();
        const y = String(year ?? "").trim();
        if (!t)
            return "";
        if (!y)
            return t;
        // "2025 — ..." or "2025: ..." or "2025 ..." => remove year prefix
        const re = new RegExp("^" + y.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(\\s*[—\\-:|]\\s*|\\s+)", "i");
        return t.replace(re, "").trim();
    }
    // ------------------------------------------------------------------------
    // Utilities
    // ------------------------------------------------------------------------
    wait(ms, signal) {
        return new Promise((resolve, reject) => {
            if (signal.aborted)
                return reject(new DOMException("Aborted", "AbortError"));
            const onAbort = () => {
                clearTimeout(timer);
                reject(new DOMException("Aborted", "AbortError"));
            };
            const timer = window.setTimeout(() => {
                signal.removeEventListener("abort", onAbort);
                resolve();
            }, ms);
            signal.addEventListener("abort", onAbort, { passive: true });
        });
    }
    async performSmoothScroll(duration, target, signal) {
        const start = performance.now();
        await new Promise((resolve, reject) => {
            const animate = () => {
                if (signal.aborted || this.domPresenterSuppressed || pass66AutonomousPresenterPaused())
                    return reject(new DOMException("Aborted", "AbortError"));
                const now = performance.now();
                const progress = Math.min((now - start) / duration, 1);
                if (target === "timeline")
                    this.controller.scrollTimeline(progress);
                else
                    this.controller.scrollSettingsPanel(progress);
                if (progress < 1 && !this.domPresenterSuppressed && !pass66AutonomousPresenterPaused())
                    requestAnimationFrame(animate);
                else
                    resolve();
            };
            if (!this.domPresenterSuppressed && !pass66AutonomousPresenterPaused())
                requestAnimationFrame(animate);
        });
    }
    // ------------------------------------------------------------------------
    // Teardown (optional but recommended if this agent can be re-initialized)
    // ------------------------------------------------------------------------
    dispose() {
        try {
            this.stopAutonomousMode();
        }
        catch { }
        if (this._badgeResetTimer) {
            try {
                clearTimeout(this._badgeResetTimer);
            }
            catch { }
            this._badgeResetTimer = null;
        }
        if (this._uiFadeTimer) {
            try {
                clearTimeout(this._uiFadeTimer);
            }
            catch { }
            this._uiFadeTimer = null;
        }
        this.globalInputAbortController?.abort();
        this.globalInputAbortController = null;
        this.uiCommandAbortController?.abort();
        this.uiCommandAbortController = null;
        this._onKeyDown = null;
        if (this._origSelectCard) {
            try {
                this.controller.selectCard = this._origSelectCard;
            }
            catch { }
        }
        this._wrappedSelectCard = false;
        this._origSelectCard = null;
        try {
            JamOSLocator.remove("autoAgentActive");
        }
        catch { }
        try {
            this.uiWrapper?.remove();
        }
        catch { }
        try {
            this.activationTooltip?.remove();
        }
        catch { }
        this.emitUIState();
    }
}
