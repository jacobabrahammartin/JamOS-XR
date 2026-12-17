/*──────────────────────────────────────────────────────────────────────────────
  AccessibilityManager.ts
  Handles Accessibility Mode, High Contrast, Reduced Motion, TTS, and Instructions.
  Designed for "Jam OS" Portfolio System.

  FIXES INCLUDED:
  - 3D/projected highlight outlines no longer "lag" behind moving cards:
    UI slot keeps smooth transitions; all 3D slots snap instantly.
  - Turning OFF Accessibility Mode now hard-disables ALL highlights (including agent-driven ones).
  - Agent highlight follow (optional): while agent is active, projected rects refresh at ~30fps so
    grid/rail animations cannot desync the overlay.
  - Safe blur helper compatibility is handled in main.ts (see blurIfPointer / blurfPointer).
──────────────────────────────────────────────────────────────────────────────*/
import { JamOSLocator } from "./JamOSLocator.js";
import { isXRPresentationMode } from "./XRModeHooks.js";
export class AccessibilityManager {
    // #region State
    hooks;
    enabled = false;
    speechEnabled = true;
    root = null;
    abortController = null;
    // DOM hover/focus tracking
    currentDomTarget = null;
    hoverDomTarget = null;
    focusDomTarget = null;
    lastDomReadKey = "";
    lastDomReadTs = 0;
    // UI highlight follow
    uiFollowRaf = null;
    uiFollowLastMs = 0;
    // Fullscreen video modal gating
    isVideoModalOpen = false;
    isSettingsPanelOpen = false;
    // Folder priority
    folderOpen = false;
    // Card session sequencing
    _cardSessionActiveToken = 0;
    // Agent mutex + visuals
    isAgentActive = false;
    domInterruptTimer = null;
    domInterruptPendingTarget = null;
    resumeAgentOnUiSpeechEnd = false;
    lastAgentHoverIndex = -1;
    lastAgentTimelineHoverIndex = -1;
    // Agent follow loop (keeps projected rects aligned during rail/grid animations)
    agentFollowRaf = null;
    agentFollowLastMs = 0;
    // Multi-slot highlight overlays
    highlightEls = {};
    highlightEl = null; // legacy alias (primary slot)
    slotLastId = {};
    slotManualActive = {};
    slotSpeechToken = {};
    slotCornerRadiusPx = {};
    slotFadeToken = {};
    slotPendingLeave = {};
    slotRenderMode = {};
    slotManualSig = {};
    speechTokenSeq = 1;
    // Speech priority stack
    activeSpeech = null;
    speechStack = [];
    pendingSpeech = {};
    modalOverlay = null;
    styleEl = null;
    domPresenterSuppressed = false;
    baselineDefaults = { enabled: false, speechEnabled: true };
    expandedDefaults = {
        largeText: false,
        extraContrast: false,
        reduceTransparency: false,
        thickFocusRing: false,
        disableBlur: false,
        hoverSpeech: false,
        disableBackgroundVisuals: false,
    };
    expanded = { ...this.expandedDefaults };
    options = { restoreExpandedOnInit: true, restoreSpeechOnInit: true };
    synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
    ttsOwnerId = "accessibility";
    transportPaused = false;
    transportResumeState = null;
    static KEY_ENABLED = "jam_os_a11y_enabled";
    static KEY_INTRO = "jam_os_intro_seen";
    static KEY_SPEECH = "jam_os_a11y_tts_enabled";
    static KEY_EXPANDED = "jam_os_a11y_expanded_settings_v1";
    static KEY_PRESET_CUSTOM = "jam_os_a11y_preset_custom_v1";
    // bound listeners
    boundInteraction;
    boundFocus;
    boundFocusOut;
    boundRefreshUi;
    boundKeydown;
    boundHover;
    boundMouseOut;
    boundA11ySpeak;
    boundManualHover;
    boundFolderOpen;
    boundFolderClose;
    boundAgentModeChange;
    boundFakeCardHover;
    boundFakeTimelineHover;
    boundVideoModalChange;
    boundSettingsPanelOpen;
    boundCardSession;
    boundCardSessionCancel;
    // #endregion
    constructor(hooks, options = {}) {
        this.hooks = hooks;
        this.options = { ...this.options, ...options };
        this.boundInteraction = this.handleInteraction.bind(this);
        this.boundFocus = this.handleFocus.bind(this);
        this.boundFocusOut = this.handleFocusOut.bind(this);
        this.boundRefreshUi = this.handleRefreshUi.bind(this);
        this.boundKeydown = this.handleKeydown.bind(this);
        this.boundHover = this.handleHover.bind(this);
        this.boundMouseOut = this.handleMouseOut.bind(this);
        this.boundA11ySpeak = this.handleA11ySpeak.bind(this);
        this.boundManualHover = this.handleManualHover.bind(this);
        this.boundFolderOpen = this.handleFolderOpen.bind(this);
        this.boundFolderClose = this.handleFolderClose.bind(this);
        this.boundAgentModeChange = this.handleAgentModeChange.bind(this);
        this.boundFakeCardHover = this.handleFakeCardHover.bind(this);
        this.boundFakeTimelineHover = this.handleFakeTimelineHover.bind(this);
        this.boundVideoModalChange = this.handleVideoModalChange.bind(this);
        this.boundSettingsPanelOpen = this.handleSettingsPanelOpen.bind(this);
        this.boundCardSession = this.handleCardSession.bind(this);
        this.boundCardSessionCancel = this.handleCardSessionCancel.bind(this);
        // Slot-level visual policy defaults. Keep the broader card/focus architecture unchanged,
        // but allow compact targets to opt out of external overlay geometry and use native restyles.
        this.slotRenderMode.subsectionIcon = "native-only";
    }
    clearExpandedSettingsFromDom() {
        try {
            const html = document.documentElement;
            html.classList.remove("a11y-large-text", "a11y-extra-contrast", "a11y-reduce-transparency", "a11y-no-blur", "accessibility-mode");
            html.style.removeProperty("--a11y-highlight-border");
            document.body.classList.remove("a11y-active");
        }
        catch { }
        try {
            window.__A11Y_HOVER_SPEECH__ = false;
        }
        catch { }
    }
    destroyDomPresentationArtifacts() {
        this.hideHighlight();
        this.stopUiFollow();
        for (const key of Object.keys(this.highlightEls)) {
            try {
                this.highlightEls[key]?.remove();
            }
            catch { }
            delete this.highlightEls[key];
        }
        this.highlightEl = null;
        try {
            this.modalOverlay?.remove();
        }
        catch { }
        this.modalOverlay = null;
        this.clearExpandedSettingsFromDom();
    }
    ensureDomPresentationArtifacts() {
        if (this.domPresenterSuppressed)
            return;
        if (!this.styleEl)
            this.injectStyles();
        if (!Object.keys(this.highlightEls).length || !this.highlightEl)
            this.createHighlightOverlay();
        if (!this.modalOverlay)
            this.createModal();
    }
    // #region Public API
    init() {
        this.injectStyles();
        if (!this.domPresenterSuppressed) {
            this.createHighlightOverlay();
            this.createModal();
        }
        if (this.options.restoreSpeechOnInit)
            this.restoreSpeechEnabled();
        if (this.options.restoreExpandedOnInit) {
            this.restoreExpandedSettings();
            // Sync visuals on load
            try {
                this.hooks.setBackgroundVisuals(!this.expanded.disableBackgroundVisuals);
            }
            catch { }
        }
        this.applyExpandedSettingsToDom();
        const savedState = (() => { try {
            return localStorage.getItem(AccessibilityManager.KEY_ENABLED);
        }
        catch {
            return null;
        } })();
        if (savedState === "true")
            this.setAccessibilityEnabled(true);
    }
    attach(root) {
        this.abortController?.abort();
        this.abortController = new AbortController();
        const opts = { signal: this.abortController.signal };
        this.root = root;
        this.root.addEventListener("click", this.boundInteraction, opts);
        this.root.addEventListener("focusin", this.boundFocus, opts);
        this.root.addEventListener("focusout", this.boundFocusOut, opts);
        this.root.addEventListener("mouseover", this.boundHover, opts);
        this.root.addEventListener("mouseout", this.boundMouseOut, opts);
        window.addEventListener("keydown", this.boundKeydown, opts);
        window.addEventListener("a11y:speak", this.boundA11ySpeak, opts);
        window.addEventListener("a11y:refresh-ui", this.boundRefreshUi, opts);
        window.addEventListener("a11y:manual-hover", this.boundManualHover, opts);
        window.addEventListener("jamos:video-modal-change", this.boundVideoModalChange, opts);
        window.addEventListener("jamos:settings-panel-open", this.boundSettingsPanelOpen, opts);
        window.addEventListener("jamos:folder-open", this.boundFolderOpen, opts);
        window.addEventListener("jamos:folder-close", this.boundFolderClose, opts);
        window.addEventListener("jamos:agent-mode-change", this.boundAgentModeChange, opts);
        window.addEventListener("jamos:fake-card-hover", this.boundFakeCardHover, opts);
        window.addEventListener("jamos:fake-timeline-hover", this.boundFakeTimelineHover, opts);
        window.addEventListener("jamos:a11y-card-session", this.boundCardSession, opts);
        window.addEventListener("jamos:a11y-card-session-cancel", this.boundCardSessionCancel, opts);
    }
    dispose() {
        this.abortController?.abort();
        this.abortController = null;
        this.stopUiFollow();
        this.stopAgentFollow();
        if (this.domInterruptTimer !== null) {
            try {
                clearTimeout(this.domInterruptTimer);
            }
            catch { }
            this.domInterruptTimer = null;
        }
        this.domInterruptPendingTarget = null;
        this.resumeAgentOnUiSpeechEnd = false;
        this.stopSpeech(true);
        this.hideHighlight();
        try {
            const html = document.documentElement;
            html.classList.remove("a11y-large-text", "a11y-extra-contrast", "a11y-reduce-transparency", "a11y-no-blur", "accessibility-mode");
            html.style.removeProperty("--a11y-highlight-border");
            document.body.classList.remove("a11y-active");
        }
        catch { }
        if (this.styleEl)
            this.styleEl.remove();
        for (const k of Object.keys(this.highlightEls)) {
            try {
                this.highlightEls[k]?.remove();
            }
            catch { }
        }
        if (this.modalOverlay)
            this.modalOverlay.remove();
    }
    setAccessibilityEnabled(on) {
        this.enabled = !!on;
        window.__A11Y_ENABLED__ = this.enabled;
        try {
            localStorage.setItem(AccessibilityManager.KEY_ENABLED, String(this.enabled));
        }
        catch { }
        if (this.enabled) {
            if (!this.domPresenterSuppressed) {
                try {
                    document.documentElement.classList.add("accessibility-mode");
                }
                catch { }
                try {
                    document.body.classList.add("a11y-active");
                }
                catch { }
            }
            else {
                this.clearExpandedSettingsFromDom();
            }
            // Ensure visuals hook respects persisted expanded settings
            try {
                this.hooks.setBackgroundVisuals(!this.expanded.disableBackgroundVisuals);
            }
            catch { }
            if (this.speechEnabled)
                this.speakText("Accessibility Mode Enabled.", undefined, undefined, "rect", "ui", { context: "system" });
        }
        else {
            // HARD OFF: clear everything, and ignore agent-driven highlights while off.
            this.clearExpandedSettingsFromDom();
            // Ensure any previously highlighted DOM element is fully cleared (prevents the A11y button from staying outlined).
            try {
                const prevHover = this.hoverDomTarget;
                const prevFocus = this.focusDomTarget;
                const prevCurrent = this.currentDomTarget;
                if (prevHover?.classList)
                    prevHover.classList.remove("a11y-dom-highlight");
                if (prevFocus?.classList)
                    prevFocus.classList.remove("a11y-dom-highlight");
                if (prevCurrent?.classList)
                    prevCurrent.classList.remove("a11y-dom-highlight");
                // Safety: clear any stragglers if state got out of sync
                document.querySelectorAll?.(".a11y-dom-highlight")?.forEach?.((el) => {
                    try {
                        el.classList?.remove?.("a11y-dom-highlight");
                    }
                    catch { }
                });
            }
            catch { }
            this.transportPaused = false;
            this.transportResumeState = null;
            this.stopSpeech(true);
            this.speechStack.length = 0;
            this.stopUiFollow();
            this.stopAgentFollow();
            this.hoverDomTarget = null;
            this.focusDomTarget = null;
            this.currentDomTarget = null;
            this.folderOpen = false;
            this._cardSessionActiveToken = 0;
            this.lastAgentHoverIndex = -1;
            this.lastAgentTimelineHoverIndex = -1;
            this.hideHighlight();
        }
        // Drive system hooks
        try {
            this.hooks.setGridMode(this.enabled);
        }
        catch { }
        try {
            this.hooks.setReducedMotion(this.enabled);
        }
        catch { }
        // Let UI sync itself if it wants (main.ts can listen)
        try {
            window.dispatchEvent(new CustomEvent("jamos:a11y-enabled-change", { detail: { enabled: this.enabled } }));
        }
        catch { }
    }
    getBaselineSettings() {
        return { enabled: this.enabled, speechEnabled: this.speechEnabled };
    }
    getExpandedSettings() {
        return { ...this.expanded };
    }
    // Legacy convenience accessor (keeps the old single-slot highlight alias alive).
    // Some older systems referenced a single 'highlightEl' instead of per-slot elements.
    getPrimaryHighlightEl() {
        return this.highlightEl ?? this.highlightEls.primary ?? null;
    }
    getSnapshot() {
        return { baseline: this.getBaselineSettings(), expanded: this.getExpandedSettings() };
    }
    getTTSTransportOwnerId() {
        return this.ttsOwnerId;
    }
    createTransportAdapter() {
        return {
            id: this.ttsOwnerId,
            channel: "a11y",
            isSpeaking: () => this.isTransportSpeaking(),
            isPaused: () => this.transportPaused,
            canResumeFromTransportPause: () => !!this.transportResumeState,
            pauseForTransport: (detail) => this.pauseForTransport(detail),
            resumeForTransport: (detail) => this.resumeForTransport(detail),
            stopForTransport: (detail) => this.stopForTransport(detail),
        };
    }
    setSpeechEnabled(on, persist = true) {
        this.speechEnabled = !!on;
        window.__A11Y_SPEECH_ENABLED__ = this.speechEnabled;
        if (!this.speechEnabled) {
            this.transportPaused = false;
            this.transportResumeState = null;
            this.stopSpeech(true);
            this.hideHighlight();
        }
        if (persist) {
            try {
                localStorage.setItem(AccessibilityManager.KEY_SPEECH, String(this.speechEnabled));
            }
            catch { }
        }
    }
    setExpandedSetting(key, on, persist = true) {
        if (this.expanded[key] === on)
            return;
        this.expanded = { ...this.expanded, [key]: on };
        this.applyExpandedSettingsToDom();
        if (key === "disableBackgroundVisuals") {
            try {
                this.hooks.setBackgroundVisuals(!on);
            }
            catch { }
        }
        if (persist)
            this.persistExpandedSettings();
    }
    setExpandedSettings(partial, persist = true) {
        this.expanded = { ...this.expanded, ...partial };
        this.applyExpandedSettingsToDom();
        if (partial.disableBackgroundVisuals !== undefined) {
            try {
                this.hooks.setBackgroundVisuals(!partial.disableBackgroundVisuals);
            }
            catch { }
        }
        if (persist)
            this.persistExpandedSettings();
    }
    resetToBaselineDefaults() {
        this.setSpeechEnabled(this.baselineDefaults.speechEnabled, true);
        this.expanded = { ...this.expandedDefaults };
        this.applyExpandedSettingsToDom();
        try {
            this.hooks.setBackgroundVisuals(true);
        }
        catch { }
        this.persistExpandedSettings();
        this.setAccessibilityEnabled(this.baselineDefaults.enabled);
    }
    saveCustomPreset(name = "Custom Preset") {
        const preset = { version: 1, name, createdAtMs: Date.now(), snapshot: this.getSnapshot() };
        try {
            localStorage.setItem(AccessibilityManager.KEY_PRESET_CUSTOM, JSON.stringify(preset));
            return true;
        }
        catch {
            return false;
        }
    }
    hasCustomPreset() {
        try {
            return !!localStorage.getItem(AccessibilityManager.KEY_PRESET_CUSTOM);
        }
        catch {
            return false;
        }
    }
    loadCustomPreset() {
        const preset = this.readCustomPreset();
        if (!preset)
            return false;
        this.setSpeechEnabled(!!preset.snapshot.baseline.speechEnabled, true);
        this.expanded = { ...this.expandedDefaults, ...preset.snapshot.expanded };
        this.applyExpandedSettingsToDom();
        try {
            this.hooks.setBackgroundVisuals(!this.expanded.disableBackgroundVisuals);
        }
        catch { }
        this.persistExpandedSettings();
        this.setAccessibilityEnabled(!!preset.snapshot.baseline.enabled);
        return true;
    }
    clearCustomPreset() {
        try {
            localStorage.removeItem(AccessibilityManager.KEY_PRESET_CUSTOM);
        }
        catch { }
    }
    showInstructions(force = false) {
        if (this.domPresenterSuppressed)
            return;
        if (!this.modalOverlay)
            return;
        const seen = (() => { try {
            return localStorage.getItem(AccessibilityManager.KEY_INTRO) === "true";
        }
        catch {
            return false;
        } })();
        if (!force && seen)
            return;
        this.modalOverlay.style.display = "flex";
        this.modalOverlay.setAttribute("aria-hidden", "false");
        const closeBtn = this.modalOverlay.querySelector("button");
        try {
            closeBtn?.focus();
        }
        catch { }
        if (this.enabled && this.speechEnabled)
            this.speakText("Operating Instructions opened.", undefined, undefined, "rect", "ui", { context: "system" });
    }
    setDomPresenterSuppressed(suppressed) {
        const next = !!suppressed;
        if (this.domPresenterSuppressed === next) {
            if (!next)
                this.applyExpandedSettingsToDom();
            return;
        }
        this.domPresenterSuppressed = next;
        if (next) {
            this.destroyDomPresentationArtifacts();
        }
        else {
            this.ensureDomPresentationArtifacts();
            if (this.enabled) {
                try {
                    document.documentElement.classList.add("accessibility-mode");
                }
                catch { }
                try {
                    document.body.classList.add("a11y-active");
                }
                catch { }
            }
            this.applyExpandedSettingsToDom();
        }
        try {
            window.dispatchEvent(new CustomEvent("jamos:a11y-dom-presenter-suppressed", { detail: { suppressed: next } }));
        }
        catch { }
    }
    releaseBrowserPresenterForImmersive(reason = "pass66-immersive-entry") { this.setDomPresenterSuppressed(true); try {
        this.stopUiFollow();
    }
    catch { } ; try {
        this.stopAgentFollow();
    }
    catch { } ; try {
        console.debug('[DOMPresenterPause] AccessibilityManager released DOM presenter', { reason });
    }
    catch { } }
    resumeBrowserPresenterAfterImmersive(reason = "pass66-immersive-exit") { this.setDomPresenterSuppressed(false); try {
        console.debug('[DOMPresenterPause] AccessibilityManager resumed DOM presenter', { reason });
    }
    catch { } }
    isDomPresenterSuppressed() {
        return this.domPresenterSuppressed;
    }
    clearManualHighlight(_slot = "primary") {
        // Called from main.ts while dragging / transitions
        this.currentDomTarget = null;
        this.speechStack.length = 0;
        this.hideHighlight();
        this.stopSpeech(true);
    }
    setSlotHighlightRenderMode(slot, mode) {
        this.slotRenderMode[slot] = mode;
        if (mode === "native-only")
            this.hideHighlightVisual(slot);
    }
    getSlotHighlightRenderMode(slot) {
        return this.resolveRenderMode(slot);
    }
    // #endregion
    // #region Persistence / DOM application
    persistExpandedSettings() {
        try {
            localStorage.setItem(AccessibilityManager.KEY_EXPANDED, JSON.stringify(this.expanded));
        }
        catch { }
    }
    restoreExpandedSettings() {
        try {
            const raw = localStorage.getItem(AccessibilityManager.KEY_EXPANDED);
            if (!raw)
                return;
            const parsed = JSON.parse(raw);
            this.expanded = { ...this.expandedDefaults, ...parsed };
        }
        catch {
            this.expanded = { ...this.expandedDefaults };
        }
    }
    restoreSpeechEnabled() {
        try {
            const raw = localStorage.getItem(AccessibilityManager.KEY_SPEECH);
            if (raw === null)
                return;
            this.speechEnabled = raw === "true";
        }
        catch {
            this.speechEnabled = this.baselineDefaults.speechEnabled;
        }
    }
    readCustomPreset() {
        try {
            const raw = localStorage.getItem(AccessibilityManager.KEY_PRESET_CUSTOM);
            if (!raw)
                return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.snapshot)
                return null;
            return parsed;
        }
        catch {
            return null;
        }
    }
    applyExpandedSettingsToDom() {
        if (this.domPresenterSuppressed) {
            this.clearExpandedSettingsFromDom();
            return;
        }
        try {
            const html = document.documentElement;
            html.classList.toggle("a11y-large-text", !!this.expanded.largeText);
            html.classList.toggle("a11y-extra-contrast", !!this.expanded.extraContrast);
            html.classList.toggle("a11y-reduce-transparency", !!this.expanded.reduceTransparency);
            html.classList.toggle("a11y-no-blur", !!this.expanded.disableBlur);
            html.style.setProperty("--a11y-highlight-border", this.expanded.thickFocusRing ? "4px" : "2px");
            window.__A11Y_HOVER_SPEECH__ = !!this.expanded.hoverSpeech;
        }
        catch { }
    }
    // #endregion
    // #region DOM Interaction + UI Highlight
    handleInteraction(e) {
        if (this.isAgentActive || !!JamOSLocator.get("autoAgentActive", false))
            return;
        if (!this.enabled || !this.speechEnabled)
            return;
        const target = e.target instanceof HTMLElement ? e.target : null;
        if (!target)
            return;
        this.tryReadElement(target);
    }
    handleFocus(e) {
        if (!this.enabled)
            return;
        const el = e.target instanceof HTMLElement ? e.target : null;
        if (!el)
            return;
        const speakTarget = el.closest("[data-tts]");
        if (!speakTarget)
            return;
        const ttsAttr = speakTarget.getAttribute("data-tts");
        if (!ttsAttr || ttsAttr === "false")
            return;
        if (this.focusDomTarget !== speakTarget) {
            this.focusDomTarget = speakTarget;
            this.updateActiveDomTarget();
        }
        this.tryReadElement(speakTarget);
    }
    handleFocusOut(e) {
        if (!this.enabled)
            return;
        if (!this.focusDomTarget)
            return;
        const fromEl = e.target instanceof HTMLElement ? e.target : null;
        const toEl = e.relatedTarget instanceof HTMLElement ? e.relatedTarget : null;
        if (fromEl && this.focusDomTarget.contains(fromEl) && (!toEl || !this.focusDomTarget.contains(toEl))) {
            queueMicrotask(() => {
                if (!this.enabled)
                    return;
                const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
                const nextSpeak = active ? active.closest("[data-tts]") : null;
                const nextAttr = nextSpeak?.getAttribute("data-tts");
                if (nextSpeak && nextAttr && nextAttr !== "false")
                    return;
                this.focusDomTarget = null;
                this.updateActiveDomTarget();
            });
        }
    }
    handleRefreshUi(_e) {
        this.refreshUiHighlight();
    }
    handleHover(e) {
        if (!this.enabled)
            return;
        const el = e.target instanceof HTMLElement ? e.target : null;
        if (!el)
            return;
        const speakTarget = el.closest("[data-tts]");
        if (!speakTarget)
            return;
        const ttsAttr = speakTarget.getAttribute("data-tts");
        if (!ttsAttr || ttsAttr === "false")
            return;
        if (this.hoverDomTarget !== speakTarget) {
            this.hoverDomTarget = speakTarget;
            this.updateActiveDomTarget();
        }
        // Agent mutex: debounce UI interruptions while agent is driving
        if (this.isAgentActive) {
            this.domInterruptPendingTarget = speakTarget;
            if (this.domInterruptTimer !== null) {
                clearTimeout(this.domInterruptTimer);
                this.domInterruptTimer = null;
            }
            this.domInterruptTimer = window.setTimeout(() => {
                this.domInterruptTimer = null;
                if (!this.enabled || !this.isAgentActive)
                    return;
                if (!this.domInterruptPendingTarget || this.hoverDomTarget !== this.domInterruptPendingTarget)
                    return;
                let text = this.domInterruptPendingTarget.getAttribute("aria-label")?.trim() || "";
                if (!text && ttsAttr !== "true")
                    text = (ttsAttr || "").trim();
                if (!text)
                    text = this.domInterruptPendingTarget.innerText?.trim() || "";
                if (!text)
                    return;
                try {
                    window.dispatchEvent(new CustomEvent("jamos:agent-pause-request", { detail: { reason: "dom-hover" } }));
                }
                catch { }
                this.resumeAgentOnUiSpeechEnd = true;
                const key = this.domInterruptPendingTarget.getAttribute("data-tts-key") ||
                    this.domInterruptPendingTarget.getAttribute("aria-label") ||
                    this.domInterruptPendingTarget.innerText;
                const shape = this.getDomShape(this.domInterruptPendingTarget);
                this.speakText(text, this.domInterruptPendingTarget, undefined, shape, "ui", { id: String(key ?? "dom"), context: "dom-interrupt" });
            }, 150);
            return;
        }
        // Non-agent hover read throttling
        const now = performance.now();
        if (now - this.lastDomReadTs < 150)
            return;
        this.lastDomReadTs = now;
        this.tryReadElement(speakTarget);
    }
    handleMouseOut(e) {
        if (!this.enabled)
            return;
        if (!this.hoverDomTarget)
            return;
        const fromEl = e.target instanceof HTMLElement ? e.target : null;
        const toEl = e.relatedTarget instanceof HTMLElement ? e.relatedTarget : null;
        if (fromEl && this.hoverDomTarget.contains(fromEl) && (!toEl || !this.hoverDomTarget.contains(toEl))) {
            this.hoverDomTarget = null;
            this.domInterruptPendingTarget = null;
            if (this.domInterruptTimer !== null) {
                clearTimeout(this.domInterruptTimer);
                this.domInterruptTimer = null;
            }
            this.updateActiveDomTarget();
        }
    }
    updateActiveDomTarget() {
        const next = this.hoverDomTarget ?? this.focusDomTarget;
        if (next === this.currentDomTarget) {
            if (next)
                this.startUiFollow();
            return;
        }
        const prev = this.currentDomTarget;
        this.currentDomTarget = next;
        try {
            if (prev && prev !== this.currentDomTarget)
                prev.classList.remove("a11y-dom-highlight");
            if (this.currentDomTarget)
                this.currentDomTarget.classList.add("a11y-dom-highlight");
        }
        catch { }
        if (this.currentDomTarget) {
            this.startUiFollow();
            this.refreshUiHighlight();
        }
        else {
            this.stopUiFollow();
            this.hideHighlight("ui");
        }
    }
    getDomShape(target) {
        const raw = (target.getAttribute("data-a11y-shape") || "").trim().toLowerCase();
        if (raw === "circle" || raw === "pill" || raw === "rect")
            return raw;
        return "rect";
    }
    refreshUiHighlight() {
        if (!this.enabled)
            return;
        const t = this.currentDomTarget;
        if (!t || !t.isConnected)
            return;
        this.updateHighlight(t, this.getDomShape(t), "ui");
    }
    startUiFollow() {
        if (this.uiFollowRaf !== null)
            return;
        this.uiFollowLastMs = 0;
        const tick = (ts) => {
            if (this.uiFollowRaf === null)
                return;
            if (!this.enabled) {
                this.stopUiFollow();
                return;
            }
            // Pass 53: stop the DOM accessibility highlight follow-loop while
            // DOM presenter computation is paused. The XR-native accessibility
            // overlay owns immersive presentation; this DOM rAF tick should not
            // run.
            try {
                const probe = window.__jamosPass51?.isDOMPresenterPaused;
                if (typeof probe === 'function' && probe('dom-accessibility-overlay')) {
                    this.stopUiFollow();
                    return;
                }
            }
            catch { }
            const t = this.currentDomTarget;
            if (!t || !t.isConnected) {
                this.hideHighlight("ui");
                this.stopUiFollow();
                return;
            }
            if (this.uiFollowLastMs === 0 || ts - this.uiFollowLastMs >= 33) {
                this.uiFollowLastMs = ts;
                this.refreshUiHighlight();
            }
            this.uiFollowRaf = requestAnimationFrame(tick);
        };
        this.uiFollowRaf = requestAnimationFrame(tick);
    }
    stopUiFollow() {
        if (this.uiFollowRaf === null)
            return;
        cancelAnimationFrame(this.uiFollowRaf);
        this.uiFollowRaf = null;
    }
    tryReadElement(el, force = false) {
        if (!this.enabled)
            return;
        if (!el)
            return;
        const speakTarget = el.closest("[data-tts]");
        if (!speakTarget)
            return;
        const ttsAttr = speakTarget.getAttribute("data-tts");
        if (!ttsAttr || ttsAttr === "false")
            return;
        // Always keep the UI highlight correct, even if speech is disabled.
        this.updateHighlight(speakTarget, this.getDomShape(speakTarget), "ui");
        this.startUiFollow();
        if (!this.speechEnabled)
            return;
        let text = speakTarget.getAttribute("aria-label")?.trim() || "";
        if (!text && ttsAttr !== "true")
            text = ttsAttr.trim();
        if (!text)
            text = speakTarget.innerText?.trim() || "";
        if (!text)
            return;
        const now = performance.now();
        const key = speakTarget.getAttribute("data-tts-key") ||
            speakTarget.getAttribute("aria-label") ||
            speakTarget.innerText;
        if (!force && key === this.lastDomReadKey && now - this.lastDomReadTs < 650)
            return;
        this.lastDomReadKey = String(key ?? "");
        this.lastDomReadTs = now;
        const shape = this.getDomShape(speakTarget);
        this.speakText(text, speakTarget, undefined, shape, "ui", { id: String(key ?? "dom"), context: "dom" });
    }
    // #endregion
    // #region Video Modal gating
    handleVideoModalChange(e) {
        const ce = e;
        const open = !!ce?.detail?.open;
        this.isVideoModalOpen = open;
        if (open) {
            // Stop any in-flight 3D speech and clear 3D overlays immediately.
            this.stopSpeech(true);
            this.speechStack.length = 0;
            this._cardSessionActiveToken = 0;
            this.lastAgentHoverIndex = -1;
            this.lastAgentTimelineHoverIndex = -1;
            const clearSlots = [
                "card", "primary", "doc",
                "folderWindow", "folderItem",
                "dockHover", "dockFolder", "dockOpen",
                "playlistHover", "subsectionIcon", "timelineHover",
            ];
            for (const s of clearSlots) {
                try {
                    this.hideHighlight(s);
                }
                catch { }
            }
        }
    }
    handleSettingsPanelOpen(e) {
        const ce = e;
        const open = !!ce?.detail?.open;
        const panelType = String(ce?.detail?.type ?? "").trim();
        this.isSettingsPanelOpen = open;
        const clearSlots = (slots, fade) => {
            for (const s of slots) {
                try {
                    if (fade)
                        this.fadeOutHighlight(s);
                    else
                        this.hideHighlight(s);
                }
                catch { }
                this.slotLastId[s] = null;
                this.slotManualActive[s] = false;
                this.slotPendingLeave[s] = false;
                delete this.pendingSpeech[s];
            }
        };
        if (!open) {
            if (panelType === "system-overview") {
                const systemOverviewSlots = ["systemOverviewLabel", "systemOverviewZ", "systemOverviewDonut"];
                if (this.activeSpeech &&
                    (this.activeSpeech.slot === "systemOverviewLabel" ||
                        this.activeSpeech.slot === "systemOverviewZ" ||
                        this.activeSpeech.slot === "systemOverviewDonut")) {
                    this.stopSpeech(true);
                    this.activeSpeech = null;
                }
                this.speechStack = this.speechStack.filter((item) => item.slot !== "systemOverviewLabel" &&
                    item.slot !== "systemOverviewZ" &&
                    item.slot !== "systemOverviewDonut");
                clearSlots(systemOverviewSlots, false);
            }
            return;
        }
        // When a Settings panel opens above the rail, gracefully fade the underlying
        // card-owned a11y frames so the overlay does not inherit a stale projected highlight.
        this.stopSpeech(true);
        this.speechStack.length = 0;
        this._cardSessionActiveToken = 0;
        this.lastAgentHoverIndex = -1;
        this.lastAgentTimelineHoverIndex = -1;
        const fadeSlots = ["card", "primary", "doc"];
        const hideSlots = [
            "folderWindow", "folderItem",
            "dockHover", "dockFolder", "dockOpen",
            "playlistHover", "subsectionIcon", "timelineHover",
        ];
        clearSlots(fadeSlots, true);
        clearSlots(hideSlots, false);
    }
    // #endregion
    // #region Folder open/close hooks
    handleFolderOpen(_e) {
        this.folderOpen = true;
        this.currentDomTarget = null;
        this.fadeOutHighlight("doc");
        this.hideHighlight("primary");
        this.slotLastId["doc"] = null;
        this.slotManualActive["doc"] = false;
        this.slotPendingLeave["doc"] = false;
        delete this.pendingSpeech["doc"];
        this.slotLastId["primary"] = null;
        this.slotManualActive["primary"] = false;
        this.slotPendingLeave["primary"] = false;
        delete this.pendingSpeech["primary"];
        const allowed = new Set(["dockHover", "dockFolder", "folderWindow", "folderItem"]);
        if (this.activeSpeech && !allowed.has(this.activeSpeech.slot)) {
            this.stopSpeech(true);
            this.activeSpeech = null;
        }
        for (const k of Object.keys(this.pendingSpeech)) {
            if (!allowed.has(k))
                delete this.pendingSpeech[k];
        }
        this.speechStack.length = 0;
    }
    handleFolderClose(_e) {
        this.folderOpen = false;
        this.hideHighlight("folderWindow");
        this.hideHighlight("folderItem");
        const isFolderSlot = (s) => s === "folderWindow" || s === "folderItem";
        if (this.activeSpeech && isFolderSlot(this.activeSpeech.slot)) {
            this.stopSpeech(true);
            this.activeSpeech = null;
        }
        delete this.pendingSpeech["folderWindow"];
        delete this.pendingSpeech["folderItem"];
        this.speechStack.length = 0;
    }
    // #endregion
    // #region Manual hover (3D/projected targets)
    handleManualHover(e) {
        if (!this.enabled)
            return;
        // Full-screen video modal: prevent 3D projected overlays from drawing over the player.
        if (this.isVideoModalOpen || this.isSettingsPanelOpen) {
            const ce0 = e;
            const d0 = ce0?.detail ?? {};
            const slot0 = String(d0.slot ?? "");
            const ctx0 = String(d0.context ?? "");
            const is3DSlot = slot0 === "card" || slot0 === "primary" || slot0 === "doc" ||
                slot0 === "folderWindow" || slot0 === "folderItem" ||
                slot0 === "dockHover" || slot0 === "dockFolder" || slot0 === "dockOpen" ||
                slot0 === "subsectionIcon" || slot0 === "timelineHover";
            if (is3DSlot && ctx0 !== "player")
                return;
        }
        const ce = e;
        const d = (ce.detail ?? {});
        const action = (d.action ?? "move");
        const idRaw = String(d.id ?? "");
        const context = String(d.context ?? "ui");
        const slot = String(d.slot ?? "primary");
        const silent = !!d.silent;
        // When agent is driving, ignore non-agent projections to avoid tug-of-war.
        const autoAgentActive = this.isAgentActive || !!JamOSLocator.get("autoAgentActive", false);
        if (autoAgentActive && context !== "agent")
            return;
        const shapeAttr = String(d.shape ?? "rect").toLowerCase();
        const shape = (shapeAttr === "circle" ? "circle" : shapeAttr === "pill" ? "pill" : "rect");
        const requestedRenderMode = ((d.renderMode === "native-only" || d.renderMode === "mixed" || d.renderMode === "overlay") ? d.renderMode : undefined);
        const renderMode = this.resolveRenderMode(slot, requestedRenderMode);
        const cornerRadiusPx = Number.isFinite(d.cornerRadiusPx) ? Math.max(0, Number(d.cornerRadiusPx)) : null;
        // Folder-open suppression: card title + cyan box are owned by folder while open
        if (this.folderOpen && (slot === "doc" || slot === "primary") && context !== "folder" && context !== "dock") {
            if (action !== "leave") {
                if (slot === "doc")
                    this.fadeOutHighlight("doc");
                else
                    this.hideHighlight("primary");
                return;
            }
        }
        const prevIdForSlot = this.slotLastId[slot] ?? null;
        const wasActiveForSlot = !!this.slotManualActive[slot];
        const rect = d.rect ?? null;
        const text = (typeof d.text === "string" ? d.text : "").trim();
        const allowSpeech = (context !== "agent") && !!this.speechEnabled;
        const suppressSpeech = !allowSpeech ||
            !text ||
            (this.folderOpen &&
                context !== "folder" &&
                context !== "dock" &&
                slot !== "dockHover" &&
                slot !== "dockFolder" &&
                slot !== "folderWindow" &&
                slot !== "folderItem");
        if (action === "leave") {
            const lastId = this.slotLastId[slot] ?? null;
            if (!lastId)
                return;
            if (!idRaw || idRaw === lastId) {
                this.slotLastId[slot] = null;
                this.slotManualActive[slot] = false;
                this.slotManualSig[slot] = null;
                const forceImmediateVisualLeave = slot === "subsectionIcon" || renderMode === "native-only";
                const isSpeakingThisSlot = !!this.synth && this.synth.speaking && !!this.activeSpeech && this.activeSpeech.slot === slot;
                if (forceImmediateVisualLeave) {
                    this.slotPendingLeave[slot] = false;
                    this.hideHighlight(slot);
                }
                else if (isSpeakingThisSlot) {
                    this.slotPendingLeave[slot] = true;
                }
                else {
                    this.slotPendingLeave[slot] = false;
                    this.hideHighlight(slot);
                }
            }
            return;
        }
        if (!rect)
            return;
        if (cornerRadiusPx !== null)
            this.slotCornerRadiusPx[slot] = cornerRadiusPx;
        const resolvedId = idRaw || (this.slotLastId[slot] ?? null) || "manual";
        const sig = this.manualHoverSignature(resolvedId, rect, shape, renderMode);
        const prevSig = this.slotManualSig[slot] ?? null;
        const isDuplicateMove = action !== "enter" && prevSig === sig;
        this.slotLastId[slot] = resolvedId;
        this.slotManualActive[slot] = true;
        this.slotPendingLeave[slot] = false;
        this.slotManualSig[slot] = sig;
        this.slotRenderMode[slot] = renderMode;
        if (this.shouldDrawOverlay(slot, renderMode)) {
            const el = this.getHighlightEl(slot);
            if (el)
                el.style.display = "block";
            if (!isDuplicateMove)
                this.updateHighlightManual(rect, shape, slot);
        }
        else {
            this.hideHighlightVisual(slot);
        }
        const treatAsEnter = action === "enter" || !wasActiveForSlot || prevIdForSlot !== resolvedId || !prevSig;
        if (treatAsEnter && !isDuplicateMove && !suppressSpeech && !silent) {
            const priority = Number.isFinite(d.priority) ? Number(d.priority) : this.getPriorityForSlot(slot, context);
            this.speakText(text, undefined, rect, shape, slot, { id: resolvedId, priority, context });
        }
    }
    // #endregion
    // #region Card session sequencing (title -> cyan)
    async handleCardSession(e) {
        if (!this.enabled)
            return;
        const autoAgentActive = this.isAgentActive || !!JamOSLocator.get("autoAgentActive", false);
        if (autoAgentActive)
            return;
        if (this.isSettingsPanelOpen)
            return;
        if (!this.speechEnabled)
            return;
        const ce = e;
        const d = (ce?.detail ?? {});
        const token = Number(d.token ?? 0);
        if (!Number.isFinite(token) || token <= 0)
            return;
        const titleText = String(d.titleText ?? "").trim();
        const bodyText = String(d.bodyText ?? "").trim();
        const titleRect = d.titleRect;
        const bodyRect = d.bodyRect;
        this._cardSessionActiveToken = token;
        this.stopSpeech(true);
        if (titleText && titleRect) {
            this.applyHighlightRect(titleRect, "rect", "primary");
            const ok = await this.speakRawAsync(token, titleText, "primary");
            this.fadeOutHighlight("primary");
            if (!ok)
                return;
        }
        else {
            this.hideHighlight("primary");
        }
        if (this._cardSessionActiveToken !== token)
            return;
        if (bodyText && bodyRect) {
            this.applyHighlightRect(bodyRect, "rect", "doc");
            const ok = await this.speakRawAsync(token, bodyText, "doc");
            this.fadeOutHighlight("doc");
            if (!ok)
                return;
        }
        else {
            this.fadeOutHighlight("doc");
        }
    }
    handleCardSessionCancel(e) {
        const ce = e;
        const token = Number(ce?.detail?.token ?? 0);
        if (!Number.isFinite(token) || token <= 0)
            return;
        if (this._cardSessionActiveToken !== token)
            return;
        this._cardSessionActiveToken = 0;
        this.stopSpeech(true);
        this.fadeOutHighlight("primary");
        this.fadeOutHighlight("doc");
    }
    speakRawAsync(token, text, slot) {
        return new Promise((resolve) => {
            if (!this.synth) {
                resolve(false);
                return;
            }
            if (!this.speechEnabled) {
                resolve(false);
                return;
            }
            if (this._cardSessionActiveToken !== token) {
                resolve(false);
                return;
            }
            const trimmed = String(text ?? "").trim();
            if (!trimmed) {
                resolve(false);
                return;
            }
            const localTok = this.speechTokenSeq++;
            this.slotSpeechToken[slot] = localTok;
            const visToken = `a11y_card_${token}_${slot}_${localTok}`;
            let done = false;
            const finish = (ok) => { if (done)
                return; done = true; resolve(ok); };
            const utter = new SpeechSynthesisUtterance(trimmed);
            utter.rate = 1.0;
            try {
                window.dispatchEvent(new CustomEvent("jamos:tts-vis", {
                    detail: { source: "a11y", slot, action: "start", text: trimmed, token: visToken }
                }));
            }
            catch { }
            const cleanup = () => {
                if (this.slotSpeechToken[slot] !== localTok) {
                    finish(false);
                    return;
                }
                if (this._cardSessionActiveToken !== token) {
                    finish(false);
                    return;
                }
                finish(true);
            };
            utter.onboundary = (ev) => {
                if (this.slotSpeechToken[slot] !== localTok)
                    return;
                const ci = Number.isFinite(ev?.charIndex) ? Number(ev.charIndex) : undefined;
                const cl = Number.isFinite(ev?.charLength) ? Number(ev.charLength) : undefined;
                try {
                    window.dispatchEvent(new CustomEvent("jamos:tts-vis", {
                        detail: { source: "a11y", slot, action: "boundary", token: visToken, charIndex: ci, charLength: cl }
                    }));
                }
                catch { }
            };
            utter.onend = () => { try {
                window.dispatchEvent(new CustomEvent("jamos:tts-vis", { detail: { source: "a11y", slot, action: "end", token: visToken } }));
            }
            catch { } ; cleanup(); };
            utter.onerror = () => { try {
                window.dispatchEvent(new CustomEvent("jamos:tts-vis", { detail: { source: "a11y", slot, action: "end", token: visToken } }));
            }
            catch { } ; cleanup(); };
            try {
                this.synth.speak(utter);
            }
            catch {
                finish(false);
            }
        });
    }
    // #endregion
    // #region Agent mutex + fake hover projection
    handleAgentModeChange(e) {
        const ce = e;
        const active = !!ce?.detail?.active;
        this.isAgentActive = active;
        try {
            if (active)
                document.body.classList.add("agent-active");
            else
                document.body.classList.remove("agent-active");
        }
        catch { }
        if (!this.enabled) {
            // If A11Y is off, we do not display any projected highlights.
            this.stopAgentFollow();
            this.hideHighlight();
            return;
        }
        if (active) {
            this.stopSpeech(true);
            this.speechStack.length = 0;
            this.currentDomTarget = null;
            this.hoverDomTarget = null;
            this.focusDomTarget = null;
            this.lastDomReadKey = "";
            this.lastDomReadTs = 0;
            this.lastAgentHoverIndex = -1;
            this.lastAgentTimelineHoverIndex = -1;
            this.hideHighlight();
            this.startAgentFollow();
        }
        else {
            this.stopAgentFollow();
            this.lastAgentHoverIndex = -1;
            this.lastAgentTimelineHoverIndex = -1;
            this.hideHighlight("card");
            this.hideHighlight("primary");
            this.hideHighlight("doc");
            this.hideHighlight("timelineHover");
        }
    }
    handleFakeCardHover(e) {
        if (!this.enabled)
            return;
        const ce = e;
        const idxRaw = ce?.detail?.index;
        const idx = Number.isFinite(idxRaw) ? Math.floor(idxRaw) : -1;
        if (idx < 0) {
            this.lastAgentHoverIndex = -1;
            // explicitly leave the overlays
            try {
                window.dispatchEvent(new CustomEvent("a11y:manual-hover", { detail: { action: "leave", slot: "card", id: "" } }));
            }
            catch { }
            try {
                window.dispatchEvent(new CustomEvent("a11y:manual-hover", { detail: { action: "leave", slot: "primary", id: "" } }));
            }
            catch { }
            try {
                window.dispatchEvent(new CustomEvent("a11y:manual-hover", { detail: { action: "leave", slot: "doc", id: "" } }));
            }
            catch { }
            return;
        }
        const action = (this.lastAgentHoverIndex === idx) ? "move" : "enter";
        this.lastAgentHoverIndex = idx;
        // Kick the follow loop so even if card animates, overlays stay glued.
        if (this.isAgentActive)
            this.startAgentFollow();
        // Fire a first update immediately via follow tick logic
        this.agentApplyCardRects(idx, action);
    }
    handleFakeTimelineHover(e) {
        // Agent timeline hover is a DOM overlay concern: we resolve the real DOM element's rect and
        // route through the same a11y:manual-hover pipeline that manual hover uses.
        const ce = e;
        const d = ce?.detail ?? {};
        const clear = !!d.clear;
        if (clear) {
            this.lastAgentTimelineHoverIndex = -1;
            try {
                this.hideHighlight("timelineHover");
            }
            catch { }
            try {
                window.dispatchEvent(new CustomEvent("a11y:manual-hover", { detail: { action: "leave", slot: "timelineHover", id: "", context: "agent" } }));
            }
            catch { }
            return;
        }
        const idxRawAny = (d.entryIndex ?? d.index);
        const idx = Number.isFinite(idxRawAny) ? Math.floor(idxRawAny) : -1;
        const year = (typeof d.year === "string" || typeof d.year === "number") ? String(d.year).trim() : "";
        // Track current timeline focus index for agent bookkeeping.
        // We normalize year-pills into a stable negative index so we can dedupe enter/move.
        const prevKey = this.lastAgentTimelineHoverIndex;
        const yearNum = year ? parseInt(year, 10) : NaN;
        const key = year ? (Number.isFinite(yearNum) ? (-10000 - yearNum) : -999999) : idx;
        const action = (prevKey == key) ? "move" : "enter";
        this.lastAgentTimelineHoverIndex = key;
        // Timeline guidance should never coexist with rail-card outlines.
        if (this.lastAgentHoverIndex >= 0) {
            this.lastAgentHoverIndex = -1;
            try {
                this.hideHighlight("card");
            }
            catch { }
            try {
                this.hideHighlight("primary");
            }
            catch { }
            try {
                this.hideHighlight("doc");
            }
            catch { }
            this.stopAgentFollow();
        }
        // Resolve rect in page space (x/y/w/h) for our highlight system.
        const normalizeRect = (r) => {
            if (!r)
                return null;
            // Already in expected form
            const x0 = (typeof r.x === "number") ? r.x : (typeof r.left === "number") ? r.left : NaN;
            const y0 = (typeof r.y === "number") ? r.y : (typeof r.top === "number") ? r.top : NaN;
            const w0 = (typeof r.w === "number") ? r.w : (typeof r.width === "number") ? r.width : NaN;
            const h0 = (typeof r.h === "number") ? r.h : (typeof r.height === "number") ? r.height : NaN;
            if (!Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(w0) || !Number.isFinite(h0))
                return null;
            return { x: x0, y: y0, w: w0, h: h0 };
        };
        let rect = null;
        let shape = "rect";
        // 1) Prefer an explicit rect if the sender provided one (normalize DOMRect/etc.)
        rect = normalizeRect(d.rect);
        // 2) Otherwise, resolve from the actual TimelineOverlay DOM
        if (!rect) {
            try {
                const root = document.getElementById("timeline-ui");
                if (root) {
                    if (year) {
                        const pills = Array.from(root.querySelectorAll(".tl-year-pill"));
                        const pill = pills.find((p) => String(p.textContent ?? "").trim() === year);
                        if (pill) {
                            const r = pill.getBoundingClientRect();
                            rect = { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height };
                            shape = "pill";
                        }
                    }
                    else if (idx >= 0) {
                        const cards = Array.from(root.querySelectorAll(".tl-card"));
                        const card = (idx >= 0 && idx < cards.length) ? cards[idx] : null;
                        if (card) {
                            const r = card.getBoundingClientRect();
                            rect = { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height };
                            shape = "rect";
                        }
                    }
                }
            }
            catch { }
        }
        if (!rect) {
            // Nothing to draw; make sure stale state is cleared.
            try {
                this.hideHighlight("timelineHover");
            }
            catch { }
            return;
        }
        // Clear any stale projected timeline slot from older behavior/builds.
        try {
            this.hideHighlight("timelineHover");
        }
        catch { }
        try {
            window.dispatchEvent(new CustomEvent("a11y:manual-hover", {
                detail: {
                    action,
                    id: year ? `timeline:year:${year}` : `timeline:entry:${idx}`,
                    slot: "timelineHover",
                    context: "agent",
                    rect,
                    text: "",
                    shape,
                    priority: 215,
                    silent: true
                }
            }));
        }
        catch { }
    }
    startAgentFollow() {
        if (this.agentFollowRaf !== null)
            return;
        this.agentFollowLastMs = 0;
        const tick = (ts) => {
            if (this.agentFollowRaf === null)
                return;
            if (!this.enabled || !this.isAgentActive) {
                this.stopAgentFollow();
                return;
            }
            if (this.lastAgentHoverIndex < 0) {
                this.stopAgentFollow();
                return;
            }
            // Pass 53: pause guard.
            try {
                const probe = window.__jamosPass51?.isDOMPresenterPaused;
                if (typeof probe === 'function' && probe('dom-accessibility-overlay')) {
                    this.stopAgentFollow();
                    return;
                }
            }
            catch { }
            if (this.agentFollowLastMs === 0 || ts - this.agentFollowLastMs >= 33) {
                this.agentFollowLastMs = ts;
                this.agentApplyCardRects(this.lastAgentHoverIndex, "move");
            }
            this.agentFollowRaf = requestAnimationFrame(tick);
        };
        this.agentFollowRaf = requestAnimationFrame(tick);
    }
    stopAgentFollow() {
        if (this.agentFollowRaf === null)
            return;
        cancelAnimationFrame(this.agentFollowRaf);
        this.agentFollowRaf = null;
    }
    agentApplyCardRects(idx, action) {
        const rail = JamOSLocator.get("rail", true) || JamOSLocator.get("cardRail", true) || window.__JAMOS_RAIL__ || window.__JAMOS_CARDRAIL__ || null;
        const cam = JamOSLocator.get("camera", true) || window.__JAMOS_CAMERA__ || null;
        if (!rail || !cam)
            return;
        const frame = (typeof rail.getCardFramePageRect === "function") ? rail.getCardFramePageRect(idx, cam) : null;
        const cardRect = frame?.rect ?? ((typeof rail.getCardPageRect === "function") ? rail.getCardPageRect(idx, cam) : null);
        if (!cardRect)
            return;
        // 1) Card frame
        try {
            window.dispatchEvent(new CustomEvent("a11y:manual-hover", {
                detail: {
                    action,
                    id: `agent_card_${idx}`,
                    slot: "card",
                    rect: cardRect,
                    text: "",
                    context: "agent",
                    shape: "rect",
                    cornerRadiusPx: frame?.cornerRadiusPx ?? undefined,
                    priority: 0,
                    silent: true,
                }
            }));
        }
        catch { }
        // 2) Title rect
        try {
            const r = (typeof rail.getCardTitlePageRect === "function") ? rail.getCardTitlePageRect(idx, cam) : null;
            if (r) {
                window.dispatchEvent(new CustomEvent("a11y:manual-hover", {
                    detail: {
                        action,
                        id: `agent_title_${idx}`,
                        slot: "primary",
                        rect: r,
                        text: "",
                        context: "agent",
                        shape: "rect",
                        priority: 0,
                        silent: true,
                    }
                }));
            }
            else {
                window.dispatchEvent(new CustomEvent("a11y:manual-hover", { detail: { action: "leave", id: "", slot: "primary", context: "agent" } }));
            }
        }
        catch { }
        // 3) Cyan / description rect
        try {
            const r = (typeof rail.getCardDescPageRect === "function") ? rail.getCardDescPageRect(idx, cam) : null;
            if (r) {
                window.dispatchEvent(new CustomEvent("a11y:manual-hover", {
                    detail: {
                        action,
                        id: `agent_desc_${idx}`,
                        slot: "doc",
                        rect: r,
                        text: "",
                        context: "agent",
                        shape: "rect",
                        priority: 0,
                        silent: true,
                    }
                }));
            }
            else {
                window.dispatchEvent(new CustomEvent("a11y:manual-hover", { detail: { action: "leave", id: "", slot: "doc", context: "agent" } }));
            }
        }
        catch { }
    }
    // #endregion
    // #region Keyboard
    handleKeydown(e) {
        if (isXRPresentationMode())
            return;
        if (e.key === "Escape") {
            if (this.synth && this.synth.speaking)
                this.stopSpeech(true);
            this.closeInstructions();
            return;
        }
        if (e.key === "?" || (e.shiftKey && e.key === "/")) {
            this.showInstructions(true);
            return;
        }
        if (e.key.toLowerCase() === "r") {
            if (!this.enabled || !this.speechEnabled)
                return;
            const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            if (active)
                this.tryReadElement(active, true);
        }
    }
    // #endregion
    // #region External speak hook
    handleA11ySpeak(e) {
        if (!this.enabled)
            return;
        if (!this.synth)
            return;
        const ce = e;
        const detail = ce.detail ?? {};
        const text = typeof detail === "string" ? detail : (detail.text ?? "");
        if (!text || !text.trim())
            return;
        const highlightEl = detail.highlightEl;
        const rect = detail.rect;
        const shapeAttr = String(detail.shape ?? detail.highlightShape ?? "rect").toLowerCase();
        const shape = (shapeAttr === "circle" ? "circle" : shapeAttr === "pill" ? "pill" : "rect");
        const slot = String(detail.slot ?? "primary");
        this.speakText(text, highlightEl, rect, shape, slot, { context: "external" });
    }
    // #endregion
    // #region Speech engine
    getPriorityForSlot(slot, _context) {
        switch (slot) {
            case "dockFolder": return 320;
            case "dockHover": return 300;
            case "doc": return 280;
            case "ui": return 260;
            case "folderItem": return 240;
            case "folderWindow": return 220;
            case "timelineHover": return 215;
            case "subsectionIcon": return 210;
            case "primary": return 200;
            case "playlistHover": return 190;
            case "dockOpen": return 0;
            case "card": return 0;
            default: return 0;
        }
    }
    isSlotActiveForSpeech(slot) {
        if (slot === "ui")
            return !!this.currentDomTarget;
        return !!this.slotManualActive[slot];
    }
    isTransportSpeaking() {
        if (this.transportPaused)
            return false;
        if (this.activeSpeech)
            return true;
        try {
            return !!(this.synth && (this.synth.speaking || this.synth.pending));
        }
        catch {
            return false;
        }
    }
    emitTTSOwnerActive() {
        try {
            window.dispatchEvent(new CustomEvent("jamos:tts-owner-active", { detail: { ownerId: this.ttsOwnerId } }));
        }
        catch { }
    }
    maybeEmitTTSOwnerClear() {
        if (this.transportPaused)
            return;
        if (this.activeSpeech)
            return;
        if (Object.keys(this.pendingSpeech).length > 0)
            return;
        if (this.speechStack.length > 0)
            return;
        try {
            if (this.synth && (this.synth.speaking || this.synth.pending || this.synth.paused))
                return;
        }
        catch { }
        try {
            window.dispatchEvent(new CustomEvent("jamos:tts-owner-clear", { detail: { ownerId: this.ttsOwnerId } }));
        }
        catch { }
    }
    shouldDriveOrbForSlot(slot) {
        return slot !== "ui";
    }
    pauseForTransport(_detail) {
        if (!this.synth)
            return false;
        if (!this.enabled || !this.speechEnabled)
            return false;
        if (this.transportPaused)
            return true;
        const active = this.activeSpeech;
        const synthActive = !!(this.synth.speaking || this.synth.pending || this.synth.paused);
        if (!active && !synthActive)
            return false;
        this.transportPaused = true;
        if (active) {
            const nextIndex = Math.min(Math.max(active.boundaryIndex ?? 0, 0), active.text.length);
            this.transportResumeState = {
                text: active.text,
                nextIndex,
                highlightTarget: active.highlightTarget,
                manualRect: active.manualRect,
                shape: active.shape,
                slot: active.slot,
                meta: { id: active.id, priority: active.priority, context: active.context },
            };
            if (this.shouldDriveOrbForSlot(active.slot)) {
                try {
                    window.dispatchEvent(new CustomEvent("jamos:tts-vis", {
                        detail: { source: "a11y", slot: active.slot, action: "pause" }
                    }));
                }
                catch { }
            }
        }
        else {
            this.transportResumeState = null;
        }
        this.stopSpeech(true);
        return true;
    }
    resumeForTransport(_detail) {
        if (!this.transportPaused)
            return false;
        const state = this.transportResumeState;
        this.transportPaused = false;
        this.transportResumeState = null;
        if (!state) {
            this.resumeOrDrain();
            this.maybeEmitTTSOwnerClear();
            return false;
        }
        const remaining = String(state.text ?? "").slice(Math.max(0, state.nextIndex)).trim();
        if (!remaining) {
            this.resumeOrDrain();
            this.maybeEmitTTSOwnerClear();
            return true;
        }
        this.speakText(remaining, state.highlightTarget, state.manualRect, state.shape, state.slot, state.meta);
        return true;
    }
    stopForTransport(_detail) {
        if (!this.synth)
            return false;
        this.transportPaused = false;
        this.transportResumeState = null;
        this.stopSpeech(true);
        this.maybeEmitTTSOwnerClear();
        return true;
    }
    drainPendingSpeech() {
        if (!this.synth)
            return;
        if (!this.speechEnabled)
            return;
        if (this.transportPaused)
            return;
        if (this.synth.speaking)
            return;
        let bestSlot = null;
        let bestPriority = -Infinity;
        for (const k of Object.keys(this.pendingSpeech)) {
            const p = this.pendingSpeech[k];
            if (!p)
                continue;
            if (!this.isSlotActiveForSpeech(p.slot))
                continue;
            const ctx = p.meta?.context;
            if (this.folderOpen &&
                ctx !== "folder" &&
                ctx !== "dock" &&
                p.slot !== "dockHover" &&
                p.slot !== "dockFolder" &&
                p.slot !== "folderWindow" &&
                p.slot !== "folderItem")
                continue;
            const pr = Number.isFinite(p.meta?.priority) ? Number(p.meta.priority) : this.getPriorityForSlot(p.slot, ctx);
            if (pr > bestPriority) {
                bestPriority = pr;
                bestSlot = k;
            }
        }
        if (!bestSlot)
            return;
        const payload = this.pendingSpeech[bestSlot];
        delete this.pendingSpeech[bestSlot];
        this.speakText(payload.text, payload.highlightTarget, payload.manualRect, payload.shape, payload.slot, payload.meta);
    }
    resumeInterruptedSpeech() {
        if (!this.synth)
            return false;
        if (!this.speechEnabled)
            return false;
        if (this.transportPaused)
            return false;
        if (this.synth.speaking)
            return false;
        while (this.speechStack.length > 0) {
            const state = this.speechStack[this.speechStack.length - 1];
            if (!this.isSlotActiveForSpeech(state.slot)) {
                this.speechStack.pop();
                continue;
            }
            const ctx = state.meta?.context;
            if (this.folderOpen &&
                ctx !== "folder" &&
                ctx !== "dock" &&
                state.slot !== "dockHover" &&
                state.slot !== "dockFolder" &&
                state.slot !== "folderWindow" &&
                state.slot !== "folderItem") {
                this.speechStack.pop();
                continue;
            }
            const remaining = (state.text ?? "").slice(Math.max(0, state.nextIndex)).trim();
            this.speechStack.pop();
            if (!remaining)
                continue;
            this.speakText(remaining, state.highlightTarget, state.manualRect, state.shape, state.slot, state.meta);
            return true;
        }
        return false;
    }
    resumeOrDrain() {
        if (this.transportPaused)
            return;
        if (this.resumeInterruptedSpeech())
            return;
        this.drainPendingSpeech();
        this.maybeEmitTTSOwnerClear();
    }
    speakText(text, highlightTarget, manualRect, shape = "rect", slot = "primary", meta) {
        if (!this.synth)
            return;
        if (!this.speechEnabled)
            return;
        if (!this.enabled)
            return;
        if (this.transportPaused)
            return;
        const trimmed = (text ?? "").trim();
        if (!trimmed)
            return;
        const context = meta?.context;
        // Folder-open suppression
        if (this.folderOpen &&
            context !== "folder" &&
            context !== "dock" &&
            slot !== "dockHover" &&
            slot !== "dockFolder" &&
            slot !== "folderWindow" &&
            slot !== "folderItem")
            return;
        const priority = Number.isFinite(meta?.priority) ? Number(meta.priority) : this.getPriorityForSlot(slot, context);
        if (this.synth.speaking && this.activeSpeech) {
            const active = this.activeSpeech;
            if (priority <= active.priority) {
                this.pendingSpeech[slot] = { text: trimmed, highlightTarget, manualRect, shape, slot, meta: { ...(meta ?? {}), priority } };
                return;
            }
            if (this.isSlotActiveForSpeech(active.slot)) {
                const nextIndex = Math.min(Math.max(active.boundaryIndex ?? 0, 0), active.text.length);
                if (nextIndex < active.text.length - 1) {
                    const top = this.speechStack[this.speechStack.length - 1];
                    if (top && top.slot === active.slot && top.text === active.text) {
                        top.nextIndex = Math.max(top.nextIndex, nextIndex);
                    }
                    else {
                        this.speechStack.push({
                            slot: active.slot,
                            priority: active.priority,
                            text: active.text,
                            nextIndex,
                            shape: active.shape,
                            highlightTarget: active.highlightTarget,
                            manualRect: active.manualRect,
                            meta: { id: active.id, priority: active.priority, context: active.context },
                        });
                    }
                }
            }
            this.stopSpeech(true);
        }
        else if (this.synth.speaking && !this.activeSpeech) {
            this.stopSpeech(true);
        }
        // Highlight in-sync with speech
        if (manualRect)
            this.updateHighlightManual(manualRect, shape, slot);
        else if (highlightTarget)
            this.updateHighlight(highlightTarget, shape, slot);
        const utter = new SpeechSynthesisUtterance(trimmed);
        utter.rate = 1.0;
        const shouldDriveOrb = this.shouldDriveOrbForSlot(slot);
        const visToken = `a11y_${slot}_${String(meta?.id ?? "")}_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
        if (shouldDriveOrb) {
            try {
                window.dispatchEvent(new CustomEvent("jamos:tts-vis", {
                    detail: { source: "a11y", slot, action: "start", text: trimmed, token: visToken }
                }));
            }
            catch { }
        }
        const token = this.speechTokenSeq++;
        this.slotSpeechToken[slot] = token;
        this.emitTTSOwnerActive();
        this.activeSpeech = {
            slot,
            priority,
            text: trimmed,
            id: meta?.id,
            context,
            shape,
            highlightTarget,
            manualRect,
            boundaryIndex: 0,
        };
        utter.onboundary = (ev) => {
            if (this.slotSpeechToken[slot] !== token)
                return;
            const idx = Number.isFinite(ev?.charIndex) ? Number(ev.charIndex) : 0;
            if (this.activeSpeech && this.activeSpeech.slot === slot) {
                this.activeSpeech.boundaryIndex = Math.max(this.activeSpeech.boundaryIndex, idx);
            }
            if (shouldDriveOrb) {
                const cl = Number.isFinite(ev?.charLength) ? Number(ev.charLength) : undefined;
                try {
                    window.dispatchEvent(new CustomEvent("jamos:tts-vis", {
                        detail: { source: "a11y", slot, action: "boundary", token: visToken, charIndex: idx, charLength: cl }
                    }));
                }
                catch { }
            }
        };
        const cleanup = () => {
            if (this.slotSpeechToken[slot] !== token)
                return;
            if (shouldDriveOrb) {
                try {
                    window.dispatchEvent(new CustomEvent("jamos:tts-vis", {
                        detail: { source: "a11y", slot, action: "end", token: visToken }
                    }));
                }
                catch { }
            }
            if (this.activeSpeech && this.activeSpeech.slot === slot && this.activeSpeech.text === trimmed)
                this.activeSpeech = null;
            if (this.transportPaused)
                return;
            if (this.slotPendingLeave[slot]) {
                this.slotPendingLeave[slot] = false;
                if (!this.isSlotActiveForSpeech(slot))
                    this.hideHighlight(slot);
            }
            else {
                const domOwns = (slot === "ui") && !!this.currentDomTarget;
                const manualOwns = !!this.slotManualActive[slot];
                if (!domOwns && !manualOwns)
                    this.hideHighlight(slot);
            }
            if (this.resumeAgentOnUiSpeechEnd && slot === "ui" && context === "dom-interrupt") {
                this.resumeAgentOnUiSpeechEnd = false;
                try {
                    window.dispatchEvent(new CustomEvent("jamos:agent-resume-request", { detail: { reason: "dom-hover" } }));
                }
                catch { }
            }
            this.resumeOrDrain();
        };
        utter.onend = cleanup;
        utter.onerror = cleanup;
        try {
            this.synth.speak(utter);
        }
        catch { }
    }
    stopSpeech(hard = false) {
        if (!this.synth)
            return;
        for (const k of Object.keys(this.highlightEls)) {
            this.slotSpeechToken[k] = this.speechTokenSeq++;
        }
        if (hard)
            this.activeSpeech = null;
        if (this.synth.speaking || this.synth.pending || this.synth.paused) {
            try {
                this.synth.cancel();
            }
            catch { }
        }
    }
    // #endregion
    // #region Highlight overlays
    resolveRenderMode(slot, requested) {
        return requested ?? this.slotRenderMode[slot] ?? "overlay";
    }
    shouldDrawOverlay(slot, requested) {
        if (this.domPresenterSuppressed)
            return false;
        return this.resolveRenderMode(slot, requested) !== "native-only";
    }
    rectSignature(rect) {
        if (!rect)
            return "";
        const r = (n) => Math.round(Number(n || 0) * 10) / 10;
        return `${r(rect.x)}|${r(rect.y)}|${r(rect.w)}|${r(rect.h)}`;
    }
    manualHoverSignature(id, rect, shape, mode) {
        return `${id}::${shape}::${mode}::${this.rectSignature(rect)}`;
    }
    hideHighlightVisual(slot) {
        const el = this.getHighlightEl(slot);
        if (!el)
            return;
        el.style.display = "none";
        el.style.opacity = "1";
        el.style.filter = "blur(0px)";
    }
    getHighlightEl(slot = "primary") {
        return this.highlightEls[slot] || null;
    }
    applyHighlightRect(rect, shape = "rect", slot = "primary") {
        const el = this.getHighlightEl(slot);
        if (!el)
            return;
        let x = rect.x, y = rect.y, w = rect.w, h = rect.h;
        if (shape === "circle") {
            const size = Math.max(w, h);
            const cx = x + w * 0.5;
            const cy = y + h * 0.5;
            w = size;
            h = size;
            x = cx - size * 0.5;
            y = cy - size * 0.5;
        }
        // System Overview: underline-style highlight for Z values
        if (slot === "systemOverviewZ") {
            const underlineH = Math.max(4, Math.min(7, h));
            y = y + h - underlineH;
            h = underlineH;
        }
        const wasHidden = (el.style.display === "none" || el.style.display === "");
        el.style.display = "block";
        if (wasHidden) {
            el.style.opacity = "0";
            el.style.filter = "blur(10px)";
            requestAnimationFrame(() => {
                el.style.opacity = "1";
                el.style.filter = "blur(0px)";
            });
        }
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        el.style.width = `${w}px`;
        el.style.height = `${h}px`;
        if (shape === "circle")
            el.style.borderRadius = "50%";
        else if (shape === "pill")
            el.style.borderRadius = "9999px";
        else {
            if (slot === "card") {
                const r = this.slotCornerRadiusPx[slot];
                if (Number.isFinite(r) && r > 0)
                    el.style.borderRadius = `${Math.round(r)}px`;
                else
                    el.style.borderRadius = "10px";
            }
            else {
                el.style.borderRadius = "10px";
            }
        }
    }
    createHighlightOverlay() {
        if (this.domPresenterSuppressed)
            return;
        const slots = [
            "ui",
            "primary",
            "card",
            "doc",
            "folderWindow",
            "folderItem",
            "dockHover",
            "dockOpen",
            "dockFolder",
            "playlistHover",
            "subsectionIcon",
            "timelineHover",
            "settingsPanel",
            "settingsItem",
            "systemOverviewDonut",
            "systemOverviewLabel",
            "systemOverviewZ",
        ];
        const baseZ = 2147483600;
        const zOrder = {
            ui: baseZ + 90,
            primary: baseZ + 85,
            subsectionIcon: baseZ + 84,
            timelineHover: baseZ + 83,
            settingsPanel: baseZ + 84,
            settingsItem: baseZ + 84,
            systemOverviewDonut: baseZ + 83,
            systemOverviewLabel: baseZ + 83,
            systemOverviewZ: baseZ + 83,
            folderItem: baseZ + 82,
            folderWindow: baseZ + 80,
            doc: baseZ + 76,
            card: baseZ + 70,
            dockFolder: baseZ + 60,
            dockOpen: baseZ + 58,
            dockHover: baseZ + 56,
            playlistHover: baseZ + 40,
        };
        for (const s of slots) {
            const el = document.createElement("div");
            el.className = `a11y-highlight a11y-highlight--${s}`;
            el.style.display = "none";
            el.style.zIndex = String(zOrder[s] ?? (baseZ + 10));
            // PERF + CLAMP FIX:
            // UI slot can be smoothed; all projected slots must snap to their targets.
            el.style.willChange = "left, top, width, height, opacity, filter";
            if (s !== "ui") {
                el.style.transition = "border-radius 0.12s, opacity 0.18s, filter 0.18s";
            }
            document.body.appendChild(el);
            this.highlightEls[s] = el;
            this.slotLastId[s] = null;
            this.slotManualActive[s] = false;
            this.slotSpeechToken[s] = 0;
            this.slotPendingLeave[s] = false;
            this.slotManualSig[s] = null;
        }
        this.highlightEl = this.highlightEls.primary ?? null;
    }
    updateHighlight(target, shape = "rect", slot = "primary") {
        if (this.domPresenterSuppressed)
            return;
        const el = this.getHighlightEl(slot);
        if (!el)
            return;
        const rect = target.getBoundingClientRect();
        const pad = 6;
        const x = rect.left + window.scrollX - pad;
        const y = rect.top + window.scrollY - pad;
        const w = rect.width + pad * 2;
        const h = rect.height + pad * 2;
        this.applyHighlightRect({ x, y, w, h }, shape, slot);
    }
    updateHighlightManual(rect, shape = "rect", slot = "primary") {
        if (this.domPresenterSuppressed)
            return;
        const el = this.getHighlightEl(slot);
        if (!el)
            return;
        this.applyHighlightRect({ x: rect.x, y: rect.y, w: rect.w, h: rect.h }, shape, slot);
    }
    fadeOutHighlight(slot, durationMs = 180) {
        const el = this.getHighlightEl(slot);
        if (!el)
            return;
        if (el.style.display === "none")
            return;
        const tok = (this.slotFadeToken[slot] ?? 0) + 1;
        this.slotFadeToken[slot] = tok;
        el.style.opacity = "0";
        el.style.filter = "blur(10px)";
        window.setTimeout(() => {
            if ((this.slotFadeToken[slot] ?? 0) !== tok)
                return;
            el.style.display = "none";
            el.style.opacity = "1";
            el.style.filter = "blur(0px)";
        }, Math.max(0, durationMs));
    }
    hideHighlight(slot) {
        if (slot) {
            const el = this.getHighlightEl(slot);
            if (el) {
                el.style.display = "none";
                el.style.opacity = "1";
                el.style.filter = "blur(0px)";
            }
            this.slotFadeToken[slot] = (this.slotFadeToken[slot] ?? 0) + 1;
            this.slotLastId[slot] = null;
            this.slotManualActive[slot] = false;
            this.slotPendingLeave[slot] = false;
            this.slotManualSig[slot] = null;
            delete this.pendingSpeech[slot];
            return;
        }
        for (const k of Object.keys(this.highlightEls)) {
            const el = this.getHighlightEl(k);
            if (el) {
                el.style.display = "none";
                el.style.opacity = "1";
                el.style.filter = "blur(0px)";
            }
            this.slotFadeToken[k] = (this.slotFadeToken[k] ?? 0) + 1;
            this.slotLastId[k] = null;
            this.slotManualActive[k] = false;
            this.slotPendingLeave[k] = false;
            this.slotManualSig[k] = null;
            delete this.pendingSpeech[k];
        }
    }
    // #endregion
    // #region Modal
    closeInstructions() {
        if (!this.modalOverlay)
            return;
        this.modalOverlay.style.display = "none";
        this.modalOverlay.setAttribute("aria-hidden", "true");
        try {
            localStorage.setItem(AccessibilityManager.KEY_INTRO, "true");
        }
        catch { }
    }
    createModal() {
        if (this.domPresenterSuppressed)
            return;
        const overlay = document.createElement("div");
        overlay.className = "a11y-modal-overlay";
        overlay.style.display = "none";
        overlay.setAttribute("role", "dialog");
        overlay.setAttribute("aria-hidden", "true");
        overlay.setAttribute("aria-label", "Operating Instructions");
        const modal = document.createElement("div");
        modal.className = "a11y-modal-content";
        const close = document.createElement("button");
        close.className = "a11y-close-btn";
        close.innerText = "Close";
        close.addEventListener("click", () => this.closeInstructions(), { signal: this.abortController?.signal });
        const title = document.createElement("h2");
        title.innerText = "Operating Instructions";
        const content = document.createElement("div");
        content.innerHTML = `
      <p><strong>Navigation:</strong> Use Mouse, Touch, or Keyboard.</p>
      <ul>
        <li><strong>Arrows / WASD:</strong> Navigate 3D Grid</li>
        <li><strong>Enter / Click:</strong> Activate Card</li>
        <li><strong>Esc:</strong> Close Modal / Cancel Speech</li>
        <li><strong>?:</strong> Toggle Help</li>
        <li><strong>R:</strong> Read focused item (TTS)</li>
      </ul>
      <p style="margin-top:20px; font-size: 0.9em; opacity: 0.8;">
        <strong>Accessibility Mode:</strong> Enhances contrast, reduces motion, and enables text-to-speech for interactive elements.
      </p>
    `;
        modal.appendChild(close);
        modal.appendChild(title);
        modal.appendChild(content);
        overlay.appendChild(modal);
        overlay.addEventListener("click", (ev) => { if (ev.target === overlay)
            this.closeInstructions(); }, { signal: this.abortController?.signal });
        this.modalOverlay = overlay;
        document.body.appendChild(this.modalOverlay);
    }
    // #endregion
    // #region Styles
    injectStyles() {
        const css = `
      :root { --a11y-highlight-border: 2px; --a11y-accent: #ffaa00; --a11y-moremenu-glow: rgba(95, 227, 255, 0.85); }
      html.accessibility-mode { --a11y-moremenu-glow: rgba(255, 170, 0, 0.92); }
      html.a11y-large-text { font-size: 112.5%; }
      html.a11y-extra-contrast, html.accessibility-mode.a11y-extra-contrast { filter: contrast(1.35) saturate(1.15); }
      html.a11y-reduce-transparency .a11y-modal-content { background: rgba(18, 26, 36, 0.98); border-color: rgba(191, 240, 255, 0.35); }
      html.a11y-reduce-transparency .a11y-modal-overlay { background: rgba(0, 0, 0, 0.78); }
      html.a11y-no-blur .a11y-modal-overlay { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }

      html.accessibility-mode { filter: contrast(1.1) saturate(1.1); scroll-behavior: auto !important; }
      html.accessibility-mode *, html.accessibility-mode *::before, html.accessibility-mode *::after {
        transition-duration: 0.001s !important;
        animation-duration: 0.001s !important;
      }

      /* More-menu / subsection icon hover glow: switch cyan → a11y orange */
      img[src*="_menu_icons"],
      [data-moremenu-icon="true"],
      .more-menu-icon img {
        transition: filter 0.12s ease, box-shadow 0.12s ease;
      }

      html.accessibility-mode img[src*="_menu_icons"]:hover,
      html.accessibility-mode img[src*="_menu_icons"]:focus,
      html.accessibility-mode img[src*="_menu_icons"]:focus-visible,
      html.accessibility-mode [data-moremenu-icon="true"]:hover,
      html.accessibility-mode [data-moremenu-icon="true"]:focus,
      html.accessibility-mode [data-moremenu-icon="true"]:focus-visible,
      html.accessibility-mode .more-menu-icon:hover img,
      html.accessibility-mode .more-menu-icon:focus-within img {
        filter:
          drop-shadow(0 0 10px var(--a11y-moremenu-glow))
          drop-shadow(0 0 22px rgba(255, 170, 0, 0.55));
      }

      /* If your icon glow is implemented as a sibling/child "glow" element, this catches common patterns. */
      html.accessibility-mode .icon-glow,
      html.accessibility-mode .iconGlow,
      html.accessibility-mode .glow,
      html.accessibility-mode .more-menu-glow {
        background: radial-gradient(circle at center, rgba(255, 170, 0, 0.55) 0%, transparent 70%);
        box-shadow: 0 0 16px rgba(255, 170, 0, 0.55);
      }


      .a11y-highlight {
        position: absolute;
        border: var(--a11y-highlight-border, 2px) solid #ffaa00;
        border-radius: 5px;
        box-shadow: 0 0 0 2px rgba(0,0,0,0.8), 0 0 20px rgba(255, 170, 0, 0.6), inset 0 0 10px rgba(255, 170, 0, 0.2);
        pointer-events: none;
        z-index: 2147483647;
        box-sizing: border-box;
        background: transparent;
        opacity: 1;
        filter: blur(0px);

        /* DEFAULT: snap (no top/left/width/height easing) for 3D/projected slots */
        transition: border-radius 0.12s, opacity 0.18s, filter 0.18s;
      }

      /* UI slot keeps smoothing so DOM hover feels nice */
      .a11y-highlight--ui {
        transition: top 0.1s, left 0.1s, width 0.1s, height 0.1s, border-radius 0.12s, opacity 0.18s, filter 0.18s;
      }

      .a11y-highlight--card { box-shadow: 0 0 0 6px rgba(0,0,0,0.85); }
      .a11y-highlight--dockFolder { box-shadow: 0 0 0 20px rgba(0,0,0,0.85), 0 0 14px rgba(255, 170, 0, 0.55); }
      .a11y-highlight--dockOpen { box-shadow: 0 0 0 2px rgba(0,0,0,0.85), 0 0 18px rgba(255, 170, 0, 0.45), inset 0 0 10px rgba(255, 170, 0, 0.12); }

      .a11y-modal-overlay {
        position: fixed; inset: 0;
        background: rgba(0, 0, 0, 0.65);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        display: flex; justify-content: center; align-items: center;
        z-index: 200000;
      }

      .a11y-modal-content {
        background: rgba(18, 26, 36, 0.9);
        color: #e6f2ff;
        border: 1px solid rgba(120, 200, 255, 0.3);
        border-radius: 20px;
        padding: 40px;
        width: 90%;
        max-width: 520px;
        position: relative;
        box-shadow: 0 10px 40px rgba(0,0,0,0.6);
        font-family: system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif;
      }

      .a11y-modal-content h2 { margin-top: 0; font-size: 1.4em; color: #bff0ff; letter-spacing: 0.5px; }
      .a11y-modal-content ul { padding-left: 18px; }
      .a11y-modal-content li { margin-bottom: 8px; }

      .a11y-close-btn {
        position: absolute;
        top: 18px; right: 18px;
        padding: 10px 14px;
        border-radius: 10px;
        border: 1px solid rgba(191, 240, 255, 0.2);
        background: rgba(191, 240, 255, 0.08);
        color: #bff0ff;
        cursor: pointer;
        font-weight: 600;
        font-size: 0.95em;
        transition: background 0.2s;
      }

      .a11y-close-btn:hover, .a11y-close-btn:focus {
        background: rgba(191, 240, 255, 0.15);
        outline: none;
        border-color: rgba(191, 240, 255, 0.3);
      }
    `;
        this.styleEl = document.createElement("style");
        this.styleEl.textContent = css;
        document.head.appendChild(this.styleEl);
    }
}
