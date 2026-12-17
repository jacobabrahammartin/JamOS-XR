import { applyXRDomVisibility, isXRPresentationMode, onXRPresentationModeChange } from "./XRModeHooks.js";
// Pass 69.38 Section F — centralized experience-chooser gate (single source of truth).
import { JAMOS_EXPERIENCE_CHOOSER_ENABLED, JAMOS_FORCED_EXPERIENCE_MODE } from "./JamOSExperienceChooserGate.js";
import { dispatchJamOSExplicitExperienceMode } from "./ExperienceModeEvents.js";
const PASS66_SECTION_TUTORIAL_OWNER = 'dom-section-tutorial';
function pass66SectionTutorialPaused() { try {
    return window.__jamosPass51?.isDOMPresenterPaused?.(PASS66_SECTION_TUTORIAL_OWNER) === true || window.__jamosBrowserAnimationGate?.isOwnerPaused?.(PASS66_SECTION_TUTORIAL_OWNER) === true;
}
catch { } return false; }
const LS_MODE = "jamos.sectionTutorial.mode";
const LS_REMEMBER = "jamos.sectionTutorial.rememberChoice";
// Legacy sessionStorage keys from the earlier implementation.
// These are intentionally cleared on boot now so a browser refresh counts as a fresh session
// unless the user explicitly checked "Remember my choice".
const SS_MODE = "jamos.sectionTutorial.sessionMode";
const SS_PROMPT_SHOWN = "jamos.sectionTutorial.promptShownSession";
const SS_AGENT_HINT_PENDING = "jamos.sectionTutorial.agentHintPendingSession";
const SS_AGENT_HINT_DONE = "jamos.sectionTutorial.agentHintDoneSession";
// Pass 69.38 Section F: experience-chooser gate flags now come from the shared
// JamOSExperienceChooserGate module (imported above). The chooser stays forced
// Off for this pass; reverse it in that one module.
function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
function safeGetRectFromSelector(sel) {
    try {
        const el = document.querySelector(sel);
        if (!el)
            return null;
        const r = el.getBoundingClientRect();
        if (!isFinite(r.left) || r.width <= 0 || r.height <= 0)
            return null;
        return r;
    }
    catch {
        return null;
    }
}
function parseRouteFromHash() {
    try {
        const raw = (window.location.hash || "").replace(/^#\/?/, "").trim();
        return (raw || "home").toLowerCase();
    }
    catch {
        return "home";
    }
}
function clearLegacySessionScopeStorage() {
    try {
        sessionStorage.removeItem(SS_MODE);
        sessionStorage.removeItem(SS_PROMPT_SHOWN);
        sessionStorage.removeItem(SS_AGENT_HINT_PENDING);
        sessionStorage.removeItem(SS_AGENT_HINT_DONE);
    }
    catch { }
}
export class SectionTutorialManager {
    tts;
    opts;
    ctx = null;
    bootComplete = false;
    mainReady = false;
    a11yEnabled = false;
    agentActive = false;
    runtimeEnabled = true;
    mode = null;
    rememberChoice = false;
    // Session-scoped gating \(prevents re-prompting every section when not remembered\)
    promptShownThisSession = false;
    homeSessionEntered = false;
    agentHomeHintPending = false;
    agentHomeHintDone = false;
    lastBroadcastMode = null;
    seen = new Set();
    running = null;
    stepIndex = -1;
    // UI root
    root;
    // "Hole" dim panels (top, left, right, bottom)
    dimTop;
    dimLeft;
    dimRight;
    dimBottom;
    highlight;
    tooltip;
    tooltipText;
    btnNext;
    btnEnd;
    modePrompt = null;
    modeRememberCheck = null;
    awaitingEvent = null;
    autoTimer = null;
    raf = null;
    ghostRaf = null;
    xrModeActive = isXRPresentationMode();
    pass66DomPresenterPaused = false;
    unbindXRMode = null;
    isStepCanceled = false; // Helps abort animations if they click "Next" early
    lastRoute = "home";
    settingsTutorialFinished = false;
    // Current highlight getter while running (kept for the RAF loop)
    currentRectGetter = null;
    constructor(tts, opts = {}) {
        this.unbindXRMode = onXRPresentationModeChange((active) => this.handleXRModeChanged(active));
        this.tts = tts;
        this.opts = {
            enabled: opts.enabled ?? true,
            defaultMode: opts.defaultMode ?? "tutorial",
            rememberChoiceDefault: opts.rememberChoiceDefault ?? false,
            runInA11y: opts.runInA11y ?? true,
            runWithAgent: opts.runWithAgent ?? false,
            zIndex: opts.zIndex ?? 999999,
            dimBackground: opts.dimBackground ?? true,
            promptOnBoot: opts.promptOnBoot ?? false,
        };
        this.runtimeEnabled = this.opts.enabled;
        // Root overlay (hidden by default so it cannot affect the welcome screen)
        this.root = document.createElement("div");
        this.root.className = "jamos-tutorial-root";
        this.root.style.position = "fixed";
        this.root.style.inset = "0";
        this.root.style.zIndex = String(this.opts.zIndex);
        this.root.style.pointerEvents = "none";
        this.root.style.display = "none";
        this.root.style.opacity = "0";
        this.root.style.transition = "opacity 180ms ease";
        // Inject one-time tutorial styles (highlight pulse / reduced motion friendly).
        try {
            const STYLE_ID = "jamos-tutorial-style";
            if (!document.getElementById(STYLE_ID)) {
                const st = document.createElement("style");
                st.id = STYLE_ID;
                st.textContent = `
      .jamos-tutorial-highlight.pulse {
        animation: jamosTutorPulse 1.25s ease-in-out infinite;
      }
      @keyframes jamosTutorPulse {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.03); }
      }
      @media (prefers-reduced-motion: reduce) {
        .jamos-tutorial-highlight.pulse { animation: none !important; }
      }
    `;
                document.head.appendChild(st);
            }
        }
        catch { }
        const mkDimPanel = () => {
            const d = document.createElement("div");
            d.className = "jamos-tutorial-dim-panel";
            d.style.position = "absolute";
            d.style.left = "0";
            d.style.top = "0";
            d.style.width = "0";
            d.style.height = "0";
            d.style.background = "rgba(0,0,0,0.45)";
            d.style.backdropFilter = "none"; // no blur: keeps cards/orb crisp during ghost drive
            d.style.opacity = "0";
            d.style.transition = "opacity 220ms ease";
            d.style.pointerEvents = "none";
            this.root.appendChild(d);
            return d;
        };
        this.dimTop = mkDimPanel();
        this.dimLeft = mkDimPanel();
        this.dimRight = mkDimPanel();
        this.dimBottom = mkDimPanel();
        this.highlight = document.createElement("div");
        this.highlight.className = "jamos-tutorial-highlight pulse";
        this.highlight.style.position = "absolute";
        this.highlight.style.borderRadius = "16px";
        this.highlight.style.border = "2px solid rgba(0, 205, 255, 0.95)";
        this.highlight.style.background = "rgba(0, 160, 255, 0.08)";
        this.highlight.style.boxShadow = "0 0 0 1px rgba(0, 220, 255, 0.25) inset, 0 0 24px rgba(0, 205, 255, 0.75), 0 0 60px rgba(0, 120, 255, 0.35)";
        this.highlight.style.filter = "drop-shadow(0 0 14px rgba(0, 205, 255, 0.55))";
        this.highlight.style.transition = "opacity 120ms ease";
        this.highlight.style.opacity = "0";
        this.highlight.style.pointerEvents = "none";
        this.root.appendChild(this.highlight);
        this.tooltip = document.createElement("div");
        this.tooltip.className = "jamos-tutorial-tooltip";
        this.tooltip.style.position = "absolute";
        this.tooltip.style.maxWidth = "420px";
        this.tooltip.style.padding = "12px 12px";
        this.tooltip.style.borderRadius = "14px";
        this.tooltip.style.background = "rgba(12, 16, 22, 0.92)";
        this.tooltip.style.border = "1px solid rgba(255, 255, 255, 0.12)";
        this.tooltip.style.boxShadow = "0 10px 30px rgba(0,0,0,0.45)";
        this.tooltip.style.color = "#fff";
        this.tooltip.style.fontFamily = "system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
        this.tooltip.style.fontSize = "14px";
        this.tooltip.style.lineHeight = "1.35";
        this.tooltip.style.opacity = "0";
        this.tooltip.style.pointerEvents = "none";
        this.tooltip.style.display = "flex";
        this.tooltip.style.flexDirection = "column";
        this.tooltip.style.gap = "10px";
        this.tooltipText = document.createElement("div");
        this.tooltipText.className = "jamos-tutorial-tooltip-text";
        this.tooltip.appendChild(this.tooltipText);
        const btnRow = document.createElement("div");
        btnRow.style.display = "flex";
        btnRow.style.gap = "10px";
        btnRow.style.justifyContent = "flex-end";
        this.btnEnd = document.createElement("button");
        this.btnEnd.textContent = "End";
        this.btnEnd.style.pointerEvents = "auto";
        this.btnEnd.style.cursor = "pointer";
        this.btnEnd.style.border = "1px solid rgba(255,255,255,0.18)";
        this.btnEnd.style.background = "rgba(255,255,255,0.06)";
        this.btnEnd.style.color = "#fff";
        this.btnEnd.style.borderRadius = "10px";
        this.btnEnd.style.padding = "8px 10px";
        this.btnEnd.style.fontSize = "13px";
        this.btnEnd.onclick = () => this.stopSequence(true);
        btnRow.appendChild(this.btnEnd);
        this.btnNext = document.createElement("button");
        this.btnNext.textContent = "Next";
        this.btnNext.style.pointerEvents = "auto";
        this.btnNext.style.cursor = "pointer";
        this.btnNext.style.border = "1px solid rgba(115,200,255,0.55)";
        this.btnNext.style.background = "rgba(115,200,255,0.16)";
        this.btnNext.style.color = "#fff";
        this.btnNext.style.borderRadius = "10px";
        this.btnNext.style.padding = "8px 12px";
        this.btnNext.style.fontSize = "13px";
        this.btnNext.onclick = () => this.nextStep();
        btnRow.appendChild(this.btnNext);
        this.tooltip.appendChild(btnRow);
        this.root.appendChild(this.tooltip);
        document.body.appendChild(this.root);
        // Load persisted preference only when the user explicitly asked to remember it.
        // A browser refresh should count as a fresh session, so we do NOT restore transient
        // prompt / mode / hint state from sessionStorage anymore.
        clearLegacySessionScopeStorage();
        this.rememberChoice = this.opts.promptOnBoot && localStorage.getItem(LS_REMEMBER) === "1";
        const stored = this.opts.promptOnBoot
            ? (localStorage.getItem(LS_MODE) ?? null)
            : null;
        // Pass 69.38.3 — forced-off means forced-off, even when an older session
        // remembered Tutorial or Automated.  The previous ordering allowed a stored
        // mode to win before the forced-off branch in maybeShowModePrompt(), which
        // could resurrect a hidden tutorial/autonomous input owner on Home.
        if (!JAMOS_EXPERIENCE_CHOOSER_ENABLED) {
            this.mode = JAMOS_FORCED_EXPERIENCE_MODE;
            this.promptShownThisSession = true;
            this.agentHomeHintPending = false;
            this.agentHomeHintDone = false;
            this.root.dataset.jamosExperienceChooserForcedOff = "true";
            this.root.dataset.jamosExperienceChooserForcedReason = "constructor";
            this.root.style.pointerEvents = "none";
            this.root.style.display = "none";
            this.root.style.opacity = "0";
        }
        else if (this.rememberChoice && (stored === "tutorial" || stored === "automated" || stored === "off")) {
            this.mode = stored;
            if (stored === "automated")
                this.agentHomeHintPending = true;
        }
        else {
            this.mode = null;
            this.promptShownThisSession = false;
            this.agentHomeHintPending = false;
            this.agentHomeHintDone = false;
        }
        // Boot gating
        window.addEventListener("jamos:boot-sequence-complete", () => {
            this.bootComplete = true;
            this.maybeShowModePrompt();
        });
        window.addEventListener("jamos:main-scene-ready", () => {
            this.mainReady = true;
            this.maybeShowModePrompt();
        });
        // Section lifecycle
        window.addEventListener("jamos:section-enter", (e) => {
            const section = e?.detail?.section;
            if (!section)
                return;
            const s = String(section).toLowerCase();
            this.lastRoute = s;
            if (s === "home")
                this.homeSessionEntered = true;
            if (!JAMOS_EXPERIENCE_CHOOSER_ENABLED) {
                this.forceExperienceChooserOffState("section-enter:forced-off");
                return;
            }
            // Prompt is allowed only on Home, and only once per session.
            this.maybeShowModePrompt();
            this.onSectionEnter(s);
        });
        window.addEventListener("jamos:section-exit", (e) => {
            const d = e?.detail;
            const from = String(d?.from ?? "");
            const to = String(d?.to ?? "");
            // ★ FIX: ALWAYS stop a running tutorial sequence when the user navigates away.
            // This guarantees the interaction lock is released even if the user
            // clicks a Home card mid-ghost-drive, triggering a route change.
            if (this.running) {
                this.stopSequence(true);
            }
            if (this.mode === "tutorial" && this.settingsTutorialFinished && from === "settings" && to === "home") {
                this.speak("Returning to home. You are now back at the home section where you can explore everything you have learned at your own pace.");
                this.settingsTutorialFinished = false;
            }
        });
        // Projects subdir (CardRail already dispatches these)
        window.addEventListener("jamos:projects-subdir-entered", (e) => {
            const sub = e?.detail?.subdir;
            this.onProjectsSubdirEnter(String(sub ?? ""));
        });
        // Folder events (CardRail dispatches these)
        window.addEventListener("jamos:folder-open", (e) => {
            const idx = e?.detail?.index;
            this.onFolderOpen(Number(idx ?? 0));
        });
        // A11y state bridge from main.ts
        window.addEventListener("jamxr:a11y", (e) => {
            const enabled = Boolean(e?.detail?.modeEnabled);
            this.a11yEnabled = enabled;
            // If tutorials are not allowed in a11y, shut them down immediately (tutorial mode only).
            if (this.mode === "tutorial" && this.a11yEnabled && !this.opts.runInA11y)
                this.stopSequence(true);
        });
        // Agent activity (optional; if your agent emits this, we honor it)
        window.addEventListener("jamos:agent-active-change", (e) => {
            const enabled = Boolean(e?.detail?.active);
            this.agentActive = enabled;
            if (this.mode === "tutorial" && this.agentActive && !this.opts.runWithAgent)
                this.stopSequence(true);
        });
    }
    activateFromExplicitTutorialSelection(reason = "explicit-tutorial-selection") {
        this.runtimeEnabled = true;
        this.mode = "tutorial";
        this.promptShownThisSession = true;
        this.agentHomeHintPending = false;
        this.agentHomeHintDone = false;
        this.closeModePrompt();
        this.hideHighlightAndTooltip();
        this.clearDim();
        try {
            this.root.dataset.jamosTutorialExplicitlySelected = "true";
        }
        catch { }
        try {
            this.root.dataset.jamosTutorialExplicitReason = reason;
        }
        catch { }
        try {
            this.root.style.pointerEvents = "none";
        }
        catch { }
        try {
            this.root.style.display = "none";
        }
        catch { }
        try {
            this.root.style.opacity = "0";
        }
        catch { }
        this.tryRunCurrentSectionOnceReady();
    }
    hydrateLifecycleStateFromShell(state, reason = "shell-lifecycle-hydration") {
        this.bootComplete = this.bootComplete || Boolean(state.bootComplete);
        this.mainReady = this.mainReady || Boolean(state.mainReady);
        if (state.route) {
            const normalizedRoute = String(state.route).toLowerCase();
            this.lastRoute = normalizedRoute;
            if (normalizedRoute === "home")
                this.homeSessionEntered = true;
        }
        try {
            this.root.dataset.jamosLifecycleHydrationReason = reason;
        }
        catch { }
        this.maybeShowModePrompt();
    }
    set3DContext(ctx) {
        this.ctx = ctx;
        // Main scene can be considered "ready" once context exists.
        this.mainReady = true;
        this.maybeShowModePrompt();
    }
    setEnabled(enabled) {
        if (!JAMOS_EXPERIENCE_CHOOSER_ENABLED) {
            this.runtimeEnabled = false;
            this.forceExperienceChooserOffState("setEnabled:forced-off");
            try {
                window.dispatchEvent(new CustomEvent("jamos:tutorials-runtime-enabled-change", { detail: { enabled: false } }));
            }
            catch { }
            return;
        }
        const next = !!enabled && this.opts.enabled;
        if (this.runtimeEnabled === next)
            return;
        this.runtimeEnabled = next;
        if (!next) {
            this.stopSequence(true);
            this.closeModePrompt();
            this.hideAllUi();
            try {
                window.dispatchEvent(new CustomEvent("jamos:tutorials-runtime-enabled-change", { detail: { enabled: false } }));
            }
            catch { }
            return;
        }
        try {
            window.dispatchEvent(new CustomEvent("jamos:tutorials-runtime-enabled-change", { detail: { enabled: true } }));
        }
        catch { }
        this.maybeShowModePrompt();
    }
    isEnabled() {
        return this.runtimeEnabled;
    }
    isRunning() {
        return !!this.running && this.runtimeEnabled && !this.pass66DomPresenterPaused && !this.xrModeActive;
    }
    releaseBrowserPresenterForImmersive(reason = "pass65-immersive-entry") {
        this.pass66DomPresenterPaused = true;
        this.stopSequence(true);
        this.closeModePrompt();
        this.hideAllUi();
        this.clearAutoTimer();
        this.clearAwaitingEvent();
        this.stopRafLoop();
        if (this.ghostRaf !== null) {
            cancelAnimationFrame(this.ghostRaf);
            this.ghostRaf = null;
        }
        try {
            applyXRDomVisibility(this.root, true);
        }
        catch { }
        try {
            this.root.setAttribute("data-jamos-presenter-owner", "released-for-immersive");
        }
        catch { }
        try {
            window.dispatchEvent(new CustomEvent("jamos:tutorial-presenter-released", { detail: { reason } }));
        }
        catch { }
    }
    resumeBrowserPresenterAfterImmersive(reason = "pass65-immersive-exit") {
        this.pass66DomPresenterPaused = false;
        try {
            applyXRDomVisibility(this.root, false);
        }
        catch { }
        try {
            this.root.setAttribute("data-jamos-presenter-owner", "browser");
        }
        catch { }
        try {
            window.dispatchEvent(new CustomEvent("jamos:tutorial-presenter-resumed", { detail: { reason } }));
        }
        catch { }
        this.maybeShowModePrompt();
    }
    shouldAllowBrowserShellInput() {
        return !this.xrModeActive && !isXRPresentationMode();
    }
    // -------------------------------------------------------------------------
    // Mode selection prompt + event emission
    // -------------------------------------------------------------------------
    forceExperienceChooserOffState(reason = "forced-off") {
        this.mode = JAMOS_FORCED_EXPERIENCE_MODE;
        this.promptShownThisSession = true;
        this.agentHomeHintPending = false;
        this.agentHomeHintDone = false;
        this.running = null;
        this.stepIndex = -1;
        this.closeModePrompt();
        this.stopSequence(true);
        this.hideAllUi();
        try {
            this.clearAutoTimer();
        }
        catch { }
        try {
            this.clearAwaitingEvent();
        }
        catch { }
        try {
            this.stopRafLoop();
        }
        catch { }
        try {
            this.root.dataset.jamosExperienceChooserForcedOff = "true";
        }
        catch { }
        try {
            this.root.dataset.jamosExperienceChooserForcedReason = reason;
        }
        catch { }
        try {
            this.root.style.pointerEvents = "none";
        }
        catch { }
        try {
            this.root.style.display = "none";
        }
        catch { }
        try {
            this.root.style.opacity = "0";
        }
        catch { }
        try {
            window.dispatchEvent(new CustomEvent("jamos:xr-browser-modal-change", { detail: { active: false, kind: "experience-mode", reason } }));
        }
        catch { }
        this.broadcastMode(JAMOS_FORCED_EXPERIENCE_MODE);
    }
    maybeShowModePrompt() {
        if (!this.opts.promptOnBoot)
            return;
        if (!JAMOS_EXPERIENCE_CHOOSER_ENABLED) {
            this.forceExperienceChooserOffState("maybeShowModePrompt:forced-off");
            return;
        }
        if (this.pass66DomPresenterPaused || pass66SectionTutorialPaused())
            return;
        if (!this.runtimeEnabled) {
            this.hideAllUi();
            return;
        }
        if (this.xrModeActive)
            return;
        if (!this.bootComplete || !this.mainReady)
            return;
        // If tutorial system is disabled entirely, force mode off once boot completes.
        if (!this.runtimeEnabled) {
            if (this.mode !== "off")
                this.mode = "off";
            this.broadcastMode("off");
            this.hideAllUi();
            return;
        }
        // If we already have a mode (remembered or session), broadcast it once.
        if (this.mode === "tutorial" || this.mode === "automated" || this.mode === "off") {
            this.broadcastMode(this.mode);
            // Do NOT start sequences here; section-enter will trigger them. This avoids re-entrancy loops.
            if (this.mode !== "tutorial")
                this.hideAllUi();
            return;
        }
        // Only show the mode prompt on Home, and only once per session.
        const routeNow = (this.ctx?.getRoute?.() ?? this.lastRoute ?? parseRouteFromHash()) || "home";
        if (String(routeNow).toLowerCase() !== "home")
            return;
        if (!this.homeSessionEntered)
            return;
        if (this.promptShownThisSession)
            return;
        if (this.modePrompt)
            return;
        if (!JAMOS_EXPERIENCE_CHOOSER_ENABLED) {
            this.forceExperienceChooserOffState("maybeShowModePrompt:disabled-late");
            return;
        }
        this.showModePrompt();
    }
    showModePrompt() {
        if (!JAMOS_EXPERIENCE_CHOOSER_ENABLED) {
            this.forceExperienceChooserOffState("showModePrompt:forced-off");
            return;
        }
        if (!this.runtimeEnabled)
            return;
        if (this.xrModeActive)
            return;
        this.stopSequence(false);
        this.promptShownThisSession = true;
        this.showRoot();
        // Dim full screen while prompting.
        this.setDimFullScreen();
        const wrap = document.createElement("div");
        wrap.dataset.jamosXrBrowserModal = "experience-mode";
        wrap.dataset.jamosExperiencePrompt = "true";
        wrap.setAttribute("role", "dialog");
        wrap.setAttribute("aria-modal", "true");
        wrap.setAttribute("aria-label", "Choose your experience mode");
        wrap.tabIndex = -1;
        wrap.style.position = "absolute";
        wrap.style.inset = "0";
        wrap.style.display = "grid";
        wrap.style.placeItems = "center";
        wrap.style.pointerEvents = "auto";
        const card = document.createElement("div");
        card.dataset.jamosXrModalCard = "true";
        card.style.width = "min(560px, calc(100vw - 40px))";
        card.style.borderRadius = "18px";
        card.style.padding = "18px";
        card.style.background = "rgba(12, 16, 22, 0.94)";
        card.style.border = "1px solid rgba(255,255,255,0.14)";
        card.style.boxShadow = "0 14px 42px rgba(0,0,0,0.6)";
        card.style.color = "#fff";
        card.style.fontFamily = "system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
        const title = document.createElement("div");
        title.textContent = "Choose your experience mode";
        title.style.fontSize = "16px";
        title.style.fontWeight = "650";
        title.style.marginBottom = "10px";
        card.appendChild(title);
        const sub = document.createElement("div");
        sub.textContent = "You can change this later in Settings. If you’re just exploring, Tutorial is a good start.";
        sub.style.opacity = "0.85";
        sub.style.fontSize = "13px";
        sub.style.marginBottom = "14px";
        card.appendChild(sub);
        const btnWrap = document.createElement("div");
        btnWrap.style.display = "grid";
        btnWrap.style.gridTemplateColumns = "1fr";
        btnWrap.style.gap = "10px";
        const mkModeBtn = (mode, label, desc) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.dataset.jamosXrModalButton = "true";
            btn.dataset.jamosExperienceMode = mode;
            btn.setAttribute("aria-selected", "false");
            btn.style.textAlign = "left";
            btn.style.cursor = "pointer";
            btn.style.padding = "12px 12px";
            btn.style.borderRadius = "14px";
            btn.style.border = "1px solid rgba(255,255,255,0.16)";
            btn.style.background = "rgba(255,255,255,0.06)";
            btn.style.color = "#fff";
            btn.style.display = "grid";
            btn.style.gap = "4px";
            const isDefault = (this.opts.defaultMode === mode);
            if (isDefault) {
                btn.style.border = "1px solid rgba(115,200,255,0.55)";
                btn.style.background = "rgba(115,200,255,0.12)";
            }
            const l = document.createElement("div");
            l.textContent = label;
            l.style.fontWeight = "650";
            l.style.fontSize = "14px";
            btn.appendChild(l);
            const d = document.createElement("div");
            d.textContent = desc;
            d.style.opacity = "0.85";
            d.style.fontSize = "13px";
            btn.appendChild(d);
            btn.onclick = () => this.selectMode(mode);
            return btn;
        };
        btnWrap.appendChild(mkModeBtn("tutorial", "Tutorial", "Guided walkthrough with highlights. Best first time."));
        btnWrap.appendChild(mkModeBtn("automated", "Automated Agent", "Autonomous guided tour (hands-free). Accessibility mode still supported."));
        btnWrap.appendChild(mkModeBtn("off", "Off", "No tutorial or automated guidance. Explore freely."));
        card.appendChild(btnWrap);
        const row = document.createElement("label");
        row.style.display = "flex";
        row.style.alignItems = "center";
        row.style.gap = "10px";
        row.style.marginTop = "14px";
        row.style.userSelect = "none";
        row.style.cursor = "pointer";
        const chk = document.createElement("input");
        chk.type = "checkbox";
        chk.checked = this.opts.rememberChoiceDefault;
        chk.style.transform = "scale(1.1)";
        row.appendChild(chk);
        this.modeRememberCheck = chk;
        const txt = document.createElement("div");
        txt.textContent = "Remember my choice";
        txt.style.fontSize = "13px";
        txt.style.opacity = "0.9";
        row.appendChild(txt);
        card.appendChild(row);
        wrap.appendChild(card);
        this.root.appendChild(wrap);
        this.modePrompt = wrap;
        // Ensure tooltip/highlight are hidden while prompting.
        this.hideHighlightAndTooltip();
        this.dispatchXRBrowserModalChange(true);
        requestAnimationFrame(() => {
            try {
                const defaultButton = wrap.querySelector(`button[data-jamos-experience-mode="${this.opts.defaultMode}"]`) ?? wrap.querySelector("button[data-jamos-xr-modal-button='true']");
                defaultButton?.focus?.({ preventScroll: true });
            }
            catch { }
        });
    }
    dispatchXRBrowserModalChange(active) {
        try {
            window.dispatchEvent(new CustomEvent("jamos:xr-browser-modal-change", {
                detail: {
                    active,
                    kind: "experience-mode",
                },
            }));
        }
        catch { }
    }
    closeModePrompt() {
        const hadPrompt = !!this.modePrompt;
        if (this.modePrompt) {
            try {
                this.modePrompt.remove();
            }
            catch { }
            this.modePrompt = null;
        }
        this.modeRememberCheck = null;
        this.clearDim();
        this.hideHighlightAndTooltip();
        this.root.style.pointerEvents = "none";
        if (hadPrompt)
            this.dispatchXRBrowserModalChange(false);
    }
    selectMode(mode) {
        if (!JAMOS_EXPERIENCE_CHOOSER_ENABLED) {
            this.forceExperienceChooserOffState("selectMode:forced-off");
            return;
        }
        // Save preference if requested
        const remember = Boolean(this.modeRememberCheck?.checked);
        this.rememberChoice = remember;
        if (remember) {
            try {
                localStorage.setItem(LS_REMEMBER, "1");
            }
            catch { }
            try {
                localStorage.setItem(LS_MODE, mode);
            }
            catch { }
        }
        else {
            try {
                localStorage.setItem(LS_REMEMBER, "0");
            }
            catch { }
            try {
                localStorage.removeItem(LS_MODE);
            }
            catch { }
        }
        this.mode = mode;
        if (mode === "automated") {
            this.agentHomeHintPending = true;
            this.agentHomeHintDone = false;
        }
        else {
            this.agentHomeHintPending = false;
            this.agentHomeHintDone = false;
        }
        // Remove prompt UI and release XR-browser-web modal ownership before
        // broadcasting the selected environment mode.  This ordering is important:
        // automated mode starts the autonomous runtime, which intentionally locks
        // CardRail while it drives.  If the modal-close recovery fires after that
        // lock, it can immediately unlock/relock the rail and leave cursor/hover
        // state stale across mobile, desktop, and xr-browser-web.
        this.closeModePrompt();
        this.broadcastMode(mode);
        // Act on mode
        if (mode === "tutorial") {
            // Remove full-screen dim until we highlight something. If no step is
            // immediately visible, keep the root click-through instead of leaving a
            // z-index 999999 shell on screen.
            this.hideHighlightAndTooltip();
            this.clearDim();
            this.root.style.pointerEvents = "none";
            this.tryRunCurrentSectionOnceReady();
        }
        else {
            // In automated/off we keep UI hidden.
            this.stopSequence(true);
            this.hideAllUi();
        }
    }
    broadcastMode(mode) {
        if (!JAMOS_EXPERIENCE_CHOOSER_ENABLED && mode !== JAMOS_FORCED_EXPERIENCE_MODE) {
            mode = JAMOS_FORCED_EXPERIENCE_MODE;
        }
        if (this.lastBroadcastMode === mode)
            return;
        this.lastBroadcastMode = mode;
        // Pass 69.38.11: emit one of three explicit events. No broad runtime
        // experience-mode-change event is allowed to own tutorial/autonomous/off.
        dispatchJamOSExplicitExperienceMode(mode, { source: 'SectionTutorialManager', reason: 'broadcast-mode' });
        // ★ FIX: Do NOT dispatch "jamos:mode-change" here.  That event name is used by
        // XRModeHooks for XR presentation mode changes (web/xr-vr/xr-ar).  Dispatching it
        // with mode="tutorial" triggers applyXRDomVisibility on the tutorial root, which
        // removes pointer-events:none and display:none, creating a z-index:999999 full-screen
        // invisible overlay that catches ALL input.
        // The explicit three-event contract above is the correct channel.
        // Optional: for any other UI that wants to know whether tutorials are enabled.
        try {
            window.dispatchEvent(new CustomEvent("jamos:tutorials-enabled-change", { detail: { enabled: mode === "tutorial" } }));
        }
        catch { }
    }
    // -------------------------------------------------------------------------
    // Tutorial triggers
    // -------------------------------------------------------------------------
    canRunTutorials() {
        if (!this.runtimeEnabled)
            return false;
        if (!this.bootComplete || !this.mainReady)
            return false;
        if (this.mode !== "tutorial")
            return false;
        if (this.modePrompt)
            return false;
        if (this.a11yEnabled && !this.opts.runInA11y)
            return false;
        if (this.agentActive && !this.opts.runWithAgent)
            return false;
        return true;
    }
    canRunAgentHints() {
        if (!this.runtimeEnabled)
            return false;
        if (!this.bootComplete || !this.mainReady)
            return false;
        if (this.mode !== "automated")
            return false;
        if (this.modePrompt)
            return false;
        // Hints are non-blocking and can run even if the agent is active.
        return true;
    }
    tryRunCurrentSectionOnceReady() {
        if (!this.canRunTutorials())
            return;
        const route = (this.ctx?.getRoute?.() ?? parseRouteFromHash()) || "home";
        this.onSectionEnter(String(route));
    }
    onSectionEnter(sectionRaw) {
        if (this.xrModeActive)
            return;
        const section = String(sectionRaw || "").toLowerCase();
        this.lastRoute = section;
        // Agent mode: show a one-time "how to control cards" hint when returning to Home.
        if (this.canRunAgentHints() && section === "home") {
            const key = "agentHint:home";
            if (!this.seen.has(key) && !this.running && this.agentHomeHintPending && !this.agentHomeHintDone) {
                this.seen.add(key);
                this.startSequence(this.getAgentHomeHintSequence());
                return;
            }
        }
        // Tutorial mode sequences.
        if (!this.canRunTutorials())
            return;
        const key = `section:${section}`;
        if (this.seen.has(key))
            return;
        // ★ FIX: If a sequence from a previous section is still running
        // (e.g. user navigated mid-ghost-drive), stop it and release the lock
        // before starting anything new.
        if (this.running) {
            this.stopSequence(false);
        }
        const seq = this.getSequenceForSection(section);
        if (!seq)
            return;
        this.seen.add(key);
        this.startSequence(seq);
    }
    onProjectsSubdirEnter(subdir) {
        if (this.xrModeActive)
            return;
        if (!this.canRunTutorials())
            return;
        const clean = (subdir || "").trim();
        if (!clean)
            return;
        const key = `subdir:${clean.toLowerCase()}`;
        if (this.seen.has(key))
            return;
        if (this.running)
            return;
        this.seen.add(key);
        this.startSequence(this.getProjectsSubdirSequence(clean));
    }
    onFolderOpen(index) {
        if (this.xrModeActive)
            return;
        if (!this.canRunTutorials())
            return;
        const key = `folder:${index}`;
        if (this.seen.has(key))
            return;
        if (this.running)
            return;
        this.seen.add(key);
        this.startSequence(this.getFolderScreenSequence(index));
    }
    // -------------------------------------------------------------------------
    // Sequences
    // -------------------------------------------------------------------------
    getSequenceForSection(section) {
        switch (section) {
            case "home":
                return this.getHomeSequence();
            case "projects":
                return this.getProjectsSequence();
            case "about":
                return this.getAboutSequence();
            case "skills":
                return this.getSkillsSequence();
            case "contact":
                return this.getContactSequence();
            case "settings":
                return this.getSettingsSequence();
            default:
                return null;
        }
    }
    getHomeSequence() {
        return {
            id: "home",
            steps: [
                {
                    id: "home.cards",
                    text: "Welcome! I'm going to temporarily take control of the cursor to show you around. You can drag cards to navigate...",
                    rect: () => this.rectFocusedLane() ?? this.rectFocusedCard(),
                    onStartAsync: async (ctx, driver) => {
                        ctx.setInteractionLock?.(true); // Lock User Input
                        const vw = window.innerWidth;
                        const vh = window.innerHeight;
                        // Move cursor into view, grab, swipe right
                        await driver.wait(1000);
                        await driver.moveCursor(vw, vh / 2, vw / 2 + 150, vh / 2, 800);
                        ctx.setCursorGrab?.(true);
                        await driver.moveCursor(vw / 2 + 150, vh / 2, vw / 2 - 150, vh / 2, 500);
                        ctx.setCursorGrab?.(false);
                        ctx.swipeRail?.(1); // Tell the app to actually move the cards
                    },
                    autoAdvanceMs: 6500,
                },
                {
                    id: "home.grid",
                    text: "You can also switch to Grid Mode to see everything at once using the layout button at the bottom.",
                    selector: "#layout-toggle",
                    onStartAsync: async (ctx, driver) => {
                        const layoutBtn = document.getElementById("layout-toggle");
                        if (!layoutBtn)
                            return;
                        const r = layoutBtn.getBoundingClientRect();
                        const btnX = r.left + r.width / 2;
                        const btnY = r.top + r.height / 2;
                        // Move to layout button and click
                        const vw = window.innerWidth;
                        const vh = window.innerHeight;
                        await driver.wait(500);
                        await driver.moveCursor(vw / 2 - 150, vh / 2, btnX, btnY, 800);
                        ctx.simulateClick?.(btnX, btnY);
                        ctx.setLayout?.("grid");
                    },
                    autoAdvanceMs: 5000,
                },
                {
                    id: "home.grid_scroll",
                    text: "In Grid Mode, you can drag up and down to scroll through rows.",
                    rect: () => {
                        const vw = window.innerWidth || 1;
                        const vh = window.innerHeight || 1;
                        const w = Math.round(vw * 0.62);
                        const h = Math.round(vh * 0.48);
                        return new DOMRect(Math.round((vw - w) / 2), Math.round((vh - h) / 2), w, h);
                    },
                    onStartAsync: async (ctx, driver) => {
                        const vw = window.innerWidth;
                        const vh = window.innerHeight;
                        const layoutBtn = document.getElementById("layout-toggle");
                        const btnY = layoutBtn ? layoutBtn.getBoundingClientRect().top : vh;
                        // Move to middle, drag up to scroll down
                        await driver.wait(500);
                        await driver.moveCursor(vw / 2, btnY, vw / 2, vh / 2 + 100, 800);
                        ctx.setCursorGrab?.(true);
                        await driver.moveCursor(vw / 2, vh / 2 + 100, vw / 2, vh / 2 - 100, 600);
                        ctx.setCursorGrab?.(false);
                        ctx.scrollGrid?.(1);
                    },
                    autoAdvanceMs: 4500,
                },
                {
                    id: "home.return",
                    text: "Let's return to rail mode. Now you have control!",
                    onStartAsync: async (ctx, driver) => {
                        const vw = window.innerWidth;
                        const vh = window.innerHeight;
                        const layoutBtn = document.getElementById("layout-toggle");
                        const btnX = layoutBtn ? layoutBtn.getBoundingClientRect().left + layoutBtn.getBoundingClientRect().width / 2 : vw / 2;
                        const btnY = layoutBtn ? layoutBtn.getBoundingClientRect().top + layoutBtn.getBoundingClientRect().height / 2 : vh - 50;
                        await driver.wait(500);
                        await driver.moveCursor(vw / 2, vh / 2 - 100, btnX, btnY, 800);
                        ctx.simulateClick?.(btnX, btnY);
                        ctx.setLayout?.("rail");
                        // Unlock!
                        await driver.wait(500);
                        ctx.setInteractionLock?.(false);
                    },
                    autoAdvanceMs: 4000,
                }
            ],
        };
    }
    getAgentHomeHintSequence() {
        return {
            id: "agentHomeHint",
            steps: [
                {
                    id: "agent.home.controls",
                    text: "Agent Mode is active. Hover over the focused card, then use your scroll wheel or the arrow keys (← →) to move to the next card. In Grid Mode, use ↑ ↓ to scroll rows.",
                    rect: () => this.rectFocusedLane(),
                    completeOnEvent: "jamos:agent-hint-interacted",
                    completeWhen: () => true,
                    onStartAsync: async (_ctx, driver) => {
                        // Never lock input for this hint.
                        _ctx.setInteractionLock?.(false);
                        let done = false;
                        const fire = () => {
                            if (done)
                                return;
                            done = true;
                            try {
                                window.dispatchEvent(new CustomEvent("jamos:agent-hint-interacted", { detail: { ok: true } }));
                            }
                            catch { }
                        };
                        const onWheel = () => {
                            if (!this.shouldAllowBrowserShellInput())
                                return;
                            fire();
                        };
                        const onKey = (ev) => {
                            if (!this.shouldAllowBrowserShellInput())
                                return;
                            const k = ev.key;
                            if (k === "ArrowLeft" || k === "ArrowRight" || k === "ArrowUp" || k === "ArrowDown")
                                fire();
                        };
                        // Capture so we see it even if your app also consumes the event.
                        window.addEventListener("wheel", onWheel, { capture: true, passive: true });
                        window.addEventListener("keydown", onKey, { capture: true });
                        // Give them time to try it; auto-advance will also move on.
                        await driver.wait(9500);
                        try {
                            window.removeEventListener("wheel", onWheel, { capture: true });
                        }
                        catch { }
                        try {
                            window.removeEventListener("keydown", onKey, { capture: true });
                        }
                        catch { }
                    },
                    autoAdvanceMs: 10000,
                },
                {
                    id: "agent.home.done",
                    text: "Perfect. Just hover a card, then scroll or use the arrow keys to navigate. You’re in control.",
                    rect: () => this.rectFocusedLane(),
                    onStartAsync: async () => {
                        this.agentHomeHintDone = true;
                        this.agentHomeHintPending = false;
                    },
                    autoAdvanceMs: 6500,
                },
            ],
        };
    }
    getProjectsSequence() {
        return {
            id: "projects",
            steps: [
                {
                    id: "projects.cards",
                    text: "This is the Projects section. Scroll through projects. Some items may be proxy placeholders until their full details are added.",
                    rect: () => this.rectFocusedCard(),
                    autoAdvanceMs: 6500,
                },
                {
                    id: "projects.folder",
                    text: "Use the folder icon on the dock to open the folder screen for the focused project. That is where docs, videos, and folders live.",
                    rect: () => this.rectDockFolderIcon(),
                    completeOnEvent: "jamos:folder-open",
                    completeWhen: () => true,
                    autoAdvanceMs: 9000,
                },
                {
                    id: "projects.more",
                    text: "At the end of the Projects rail there is a More card. It is a special card that shows a small menu of logos and extra links.",
                    rect: () => this.rectFocusedCard(),
                    autoAdvanceMs: 6500,
                },
            ],
        };
    }
    getProjectsSubdirSequence(subdir) {
        return {
            id: "projectsSubdir",
            steps: [
                {
                    id: "subdir.proxy",
                    text: `You entered the ${subdir} subsection. Subsections can show proxy cards while content is being filled in. Proxy cards use the shared proxy video.`,
                    rect: () => this.rectFocusedCard(),
                    autoAdvanceMs: 7500,
                },
                {
                    id: "subdir.dock",
                    text: "Subsection cards can still have docs and folders. Use the dock actions the same way you do in the main Projects section.",
                    rect: () => this.rectDock(),
                    autoAdvanceMs: 6500,
                },
            ],
        };
    }
    getFolderScreenSequence(index) {
        return {
            id: "folderScreen",
            steps: [
                {
                    id: "folder.open",
                    text: "This is the folder screen. It can contain docs, videos, and nested folders. Select items to open them.",
                    rect: () => this.rectFolderScreen(index) ?? this.rectFocusedCard(),
                    autoAdvanceMs: 8000,
                },
                {
                    id: "folder.close",
                    text: "Use the same folder icon on the dock to close the folder screen and return to the cards.",
                    rect: () => this.rectDockFolderIcon(index),
                    completeOnEvent: "jamos:folder-close",
                    completeWhen: () => true,
                    autoAdvanceMs: 10000,
                },
            ],
        };
    }
    getAboutSequence() {
        return {
            id: "about",
            steps: [
                {
                    id: "about.intro",
                    text: "This is the About section. Here you can explore the timeline and key milestones. Scroll through cards the same way as other sections.",
                    rect: () => this.rectFocusedCard(),
                    autoAdvanceMs: 6500,
                },
                {
                    id: "about.timeline",
                    text: "The timeline is interactive. Select a year marker or an entry node to focus it. Try clicking any node to continue.",
                    rect: () => this.rectCanvas() ?? this.rectFocusedCard(),
                    completeOnEvent: "jamos:timeline-node-select",
                    completeWhen: () => true,
                    autoAdvanceMs: 12000,
                },
            ],
        };
    }
    getSkillsSequence() {
        return {
            id: "skills",
            steps: [
                {
                    id: "skills.intro",
                    text: "This is the Skills section. Browse cards to see different skill areas and supporting media. Use the dock for quick actions when available.",
                    rect: () => this.rectFocusedCard(),
                    autoAdvanceMs: 7500,
                },
            ],
        };
    }
    getContactSequence() {
        return {
            id: "contact",
            steps: [
                {
                    id: "contact.intro",
                    text: "This is the Contact section. Use the cards here to find links and ways to reach out. You can always return home from the dock or navigation.",
                    rect: () => this.rectFocusedCard(),
                    autoAdvanceMs: 7500,
                },
            ],
        };
    }
    getSettingsSequence() {
        return {
            id: "settings",
            steps: [
                {
                    id: "settings.intro",
                    text: "This is the Settings section. Here you can adjust system behavior and accessibility options. Open a panel to continue.",
                    rect: () => this.rectFocusedCard(),
                    autoAdvanceMs: 6500,
                },
                {
                    id: "settings.os",
                    text: "Open the System Config panel. This is where core system behavior can be adjusted. When it opens, the tutorial will continue.",
                    selector: ".settings-panel",
                    completeOnEvent: "jamos:settings-panel-open",
                    completeWhen: (d) => String(d?.type ?? "") === "os",
                    autoAdvanceMs: 14000,
                },
                {
                    id: "settings.a11y",
                    text: "Now open the Accessibility panel. This is where you can enable accessibility mode and other assistive options.",
                    selector: ".settings-panel",
                    completeOnEvent: "jamos:settings-panel-open",
                    completeWhen: (d) => String(d?.type ?? "") === "accessibility",
                    autoAdvanceMs: 14000,
                },
                {
                    id: "settings.done",
                    text: "That is the basics of Settings. When you are ready, return to the Home section and explore at your own pace.",
                    rect: () => this.rectDock(),
                    autoAdvanceMs: 9000,
                },
            ],
        };
    }
    // -------------------------------------------------------------------------
    // Rect helpers (DOM + 3D)
    // -------------------------------------------------------------------------
    rectCanvas() {
        try {
            const canvas = document.querySelector("canvas");
            if (!canvas)
                return null;
            const r = canvas.getBoundingClientRect();
            if (!isFinite(r.left) || r.width <= 0 || r.height <= 0)
                return null;
            return r;
        }
        catch {
            return null;
        }
    }
    rectFocusedCard() {
        const ctx = this.ctx;
        if (!ctx)
            return null;
        const rail = ctx.getRail();
        if (!rail)
            return null;
        const { w, h } = ctx.getViewport();
        const cam = ctx.getCamera();
        const idx = ctx.getFocusedIndex();
        try {
            return rail.getCardRect?.(idx, cam, w, h) ?? null;
        }
        catch {
            return null;
        }
    }
    rectFocusedLane() {
        const r = this.rectFocusedCard();
        if (!r)
            return null;
        const vw = window.innerWidth || 1;
        const vh = window.innerHeight || 1;
        // Wide lane so card motion + orb stay inside the clear (non-dim) region during swipes.
        const extraY = Math.max(140, r.height * 0.75);
        const top = clamp(r.top - extraY, 0, vh);
        const bottom = clamp(r.bottom + extraY, 0, vh);
        return new DOMRect(0, Math.round(top), Math.round(vw), Math.round(bottom - top));
    }
    rectDock(indexOverride) {
        const ctx = this.ctx;
        if (!ctx)
            return null;
        const rail = ctx.getRail();
        if (!rail)
            return null;
        const { w, h } = ctx.getViewport();
        const cam = ctx.getCamera();
        const idx = isFinite(indexOverride) ? Number(indexOverride) : ctx.getFocusedIndex();
        try {
            return rail.getDockRect?.(idx, cam, w, h) ?? null;
        }
        catch {
            return null;
        }
    }
    rectDockFolderIcon(indexOverride) {
        const ctx = this.ctx;
        if (!ctx)
            return null;
        const rail = ctx.getRail();
        if (!rail)
            return null;
        const { w, h } = ctx.getViewport();
        const cam = ctx.getCamera();
        const idx = isFinite(indexOverride) ? Number(indexOverride) : ctx.getFocusedIndex();
        try {
            return rail.getDockFolderIconRect?.(idx, cam, w, h) ?? rail.getDockRect?.(idx, cam, w, h) ?? null;
        }
        catch {
            return null;
        }
    }
    rectFolderScreen(index) {
        // If you have a dedicated DOM folder panel, highlight it; otherwise fall back to the focused card.
        const bySelector = safeGetRectFromSelector(".folder-screen") ??
            safeGetRectFromSelector(".folder-overlay") ??
            safeGetRectFromSelector(".folder-panel");
        if (bySelector)
            return bySelector;
        // Try any card rail helper if present.
        const ctx = this.ctx;
        if (!ctx)
            return null;
        const rail = ctx.getRail();
        if (!rail)
            return null;
        const { w, h } = ctx.getViewport();
        const cam = ctx.getCamera();
        try {
            return rail.getFolderScreenRect?.(index, cam, w, h) ?? null;
        }
        catch {
            return null;
        }
    }
    // -------------------------------------------------------------------------
    // Sequence engine + UI
    // -------------------------------------------------------------------------
    startSequence(seq) {
        if (!JAMOS_EXPERIENCE_CHOOSER_ENABLED) {
            this.forceExperienceChooserOffState("startSequence:forced-off");
            return;
        }
        if (!this.runtimeEnabled)
            return;
        if (!this.shouldAllowBrowserShellInput()) {
            this.stopSequence(true);
            return;
        }
        this.stopSequence(false);
        this.running = seq;
        this.stepIndex = -1;
        this.showRoot();
        this.startRafLoop();
        this.nextStep();
    }
    stopSequence(hideUi) {
        this.clearAutoTimer();
        this.clearAwaitingEvent();
        this.stopRafLoop();
        this.isStepCanceled = true;
        if (this.ghostRaf !== null)
            cancelAnimationFrame(this.ghostRaf);
        // ALWAYS unlock UI so the user gets their mouse back
        if (this.ctx && this.ctx.setInteractionLock) {
            this.ctx.setInteractionLock(false);
        }
        this.running = null;
        this.stepIndex = -1;
        this.currentRectGetter = null;
        try {
            this.tts.stop?.();
        }
        catch { }
        try {
            this.tts.cancel?.();
        }
        catch { }
        this.hideHighlightAndTooltip();
        if (hideUi && !this.modePrompt)
            this.hideAllUi();
    }
    nextStep() {
        if (!JAMOS_EXPERIENCE_CHOOSER_ENABLED) {
            this.forceExperienceChooserOffState("nextStep:forced-off");
            return;
        }
        if (!this.runtimeEnabled) {
            this.stopSequence(true);
            return;
        }
        if (!this.running)
            return;
        if (!this.shouldAllowBrowserShellInput()) {
            this.stopSequence(true);
            return;
        }
        this.clearAutoTimer();
        this.clearAwaitingEvent();
        this.isStepCanceled = true; // Kill previous step's animations
        if (this.ghostRaf !== null)
            cancelAnimationFrame(this.ghostRaf);
        this.stepIndex++;
        if (this.stepIndex >= this.running.steps.length) {
            if (this.running.id === "settings")
                this.settingsTutorialFinished = true;
            this.stopSequence(true);
            return;
        }
        const step = this.running.steps[this.stepIndex];
        this.isStepCanceled = false;
        this.tooltipText.textContent = step.text;
        this.tooltip.style.opacity = "1";
        this.speak(step.text);
        // -- GHOST DRIVER ENGINE --
        if (step.onStartAsync && this.ctx) {
            const driver = {
                wait: (ms) => new Promise(res => setTimeout(res, ms)),
                moveCursor: (sx, sy, ex, ey, ms) => new Promise(res => {
                    const start = performance.now();
                    const tick = () => {
                        if (this.isStepCanceled)
                            return res();
                        const t = Math.min(1, (performance.now() - start) / ms);
                        // Smooth EaseInOutQuad
                        const easeT = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
                        if (this.ctx?.moveCursorTo)
                            this.ctx.moveCursorTo(sx + (ex - sx) * easeT, sy + (ey - sy) * easeT);
                        if (t < 1)
                            this.ghostRaf = requestAnimationFrame(tick);
                        else
                            res();
                    };
                    this.ghostRaf = requestAnimationFrame(tick);
                })
            };
            // Run the choreography
            step.onStartAsync(this.ctx, driver).catch(e => console.warn(e));
        }
        this.currentRectGetter = null;
        if (step.rect)
            this.currentRectGetter = step.rect;
        else if (step.selector)
            this.currentRectGetter = () => safeGetRectFromSelector(step.selector);
        if (step.completeOnEvent)
            this.awaitEvent(step.completeOnEvent, step.completeWhen);
        if (step.autoAdvanceMs && step.autoAdvanceMs > 0) {
            this.autoTimer = window.setTimeout(() => this.nextStep(), step.autoAdvanceMs);
        }
        this.renderOnce();
    }
    awaitEvent(name, pred) {
        this.clearAwaitingEvent();
        const fn = (ev) => {
            const e = ev;
            const ok = pred ? Boolean(pred(e.detail)) : true;
            if (!ok)
                return;
            this.nextStep();
        };
        window.addEventListener(name, fn);
        this.awaitingEvent = { name, fn };
    }
    clearAwaitingEvent() {
        if (!this.awaitingEvent)
            return;
        try {
            window.removeEventListener(this.awaitingEvent.name, this.awaitingEvent.fn);
        }
        catch { }
        this.awaitingEvent = null;
    }
    clearAutoTimer() {
        if (this.autoTimer == null)
            return;
        clearTimeout(this.autoTimer);
        this.autoTimer = null;
    }
    startRafLoop() {
        if (this.pass66DomPresenterPaused || pass66SectionTutorialPaused())
            return;
        if (this.raf != null)
            return;
        const tick = () => {
            if (this.pass66DomPresenterPaused || pass66SectionTutorialPaused()) {
                this.raf = null;
                return;
            }
            this.raf = requestAnimationFrame(tick);
            this.renderOnce();
        };
        this.raf = requestAnimationFrame(tick);
    }
    stopRafLoop() {
        if (this.raf == null)
            return;
        cancelAnimationFrame(this.raf);
        this.raf = null;
    }
    renderOnce() {
        // If mode prompt is visible, we just keep full dim and center it; no highlight.
        if (this.modePrompt) {
            this.setDimFullScreen();
            return;
        }
        if (!this.running || !this.currentRectGetter) {
            this.hideHighlightAndTooltip();
            this.clearDim();
            return;
        }
        const rect = this.currentRectGetter();
        if (!rect) {
            this.hideHighlightAndTooltip();
            this.setDimFullScreen(); // still guide the user, even if target isn't found
            // Tooltip centered
            this.tooltip.style.left = "50%";
            this.tooltip.style.top = "55%";
            this.tooltip.style.transform = "translate(-50%, -50%)";
            this.tooltip.style.opacity = "1";
            return;
        }
        // Apply hole dim (target stays clear)
        this.setDimHole(rect);
        // Highlight box
        const pad = 10;
        const left = Math.round(rect.left - pad);
        const top = Math.round(rect.top - pad);
        const w = Math.round(rect.width + pad * 2);
        const h = Math.round(rect.height + pad * 2);
        // Slightly smarter rounding so buttons look like pills and cards look like rounded rectangles.
        const pill = h <= 64 && (w / Math.max(1, h)) >= 2.1;
        const rr = pill ? Math.round(h / 2 + 10) : Math.round(clamp(h * 0.28, 14, 28));
        this.highlight.style.borderRadius = `${rr}px`;
        this.highlight.style.left = `${left}px`;
        this.highlight.style.top = `${top}px`;
        this.highlight.style.width = `${w}px`;
        this.highlight.style.height = `${h}px`;
        this.highlight.style.opacity = "1";
        // Tooltip placement
        const vw = window.innerWidth || 1;
        const vh = window.innerHeight || 1;
        const tipW = 420;
        const margin = 14;
        let tx = rect.left + rect.width + 18;
        let ty = rect.top;
        // Flip left if out of bounds
        if (tx + tipW + margin > vw)
            tx = rect.left - tipW - 18;
        // Clamp
        tx = clamp(tx, margin, Math.max(margin, vw - tipW - margin));
        ty = clamp(ty, margin, Math.max(margin, vh - 140));
        this.tooltip.style.left = `${Math.round(tx)}px`;
        this.tooltip.style.top = `${Math.round(ty)}px`;
        this.tooltip.style.transform = "none";
        this.tooltip.style.pointerEvents = "auto";
        this.tooltip.style.opacity = "1";
    }
    hideHighlightAndTooltip() {
        this.highlight.style.opacity = "0";
        this.tooltip.style.opacity = "0";
        this.tooltip.style.pointerEvents = "none";
        this.tooltip.style.transform = "translate(-99999px, -99999px)";
    }
    // -------------------------------------------------------------------------
    // Dim helpers (hole strategy)
    // -------------------------------------------------------------------------
    setDimOpacity(alpha) {
        this.dimTop.style.opacity = alpha;
        this.dimLeft.style.opacity = alpha;
        this.dimRight.style.opacity = alpha;
        this.dimBottom.style.opacity = alpha;
    }
    clearDim() {
        this.dimTop.style.width = "0";
        this.dimTop.style.height = "0";
        this.dimLeft.style.width = "0";
        this.dimLeft.style.height = "0";
        this.dimRight.style.width = "0";
        this.dimRight.style.height = "0";
        this.dimBottom.style.width = "0";
        this.dimBottom.style.height = "0";
        this.setDimOpacity("0");
    }
    setDimFullScreen() {
        if (!this.opts.dimBackground) {
            this.clearDim();
            return;
        }
        const vw = window.innerWidth || 1;
        const vh = window.innerHeight || 1;
        // Use the top panel as the full-screen dim; others stay empty.
        this.dimTop.style.left = "0px";
        this.dimTop.style.top = "0px";
        this.dimTop.style.width = `${vw}px`;
        this.dimTop.style.height = `${vh}px`;
        this.dimLeft.style.width = "0";
        this.dimLeft.style.height = "0";
        this.dimRight.style.width = "0";
        this.dimRight.style.height = "0";
        this.dimBottom.style.width = "0";
        this.dimBottom.style.height = "0";
        this.setDimOpacity("1");
    }
    setDimHole(target) {
        if (!this.opts.dimBackground) {
            this.clearDim();
            return;
        }
        const vw = window.innerWidth || 1;
        const vh = window.innerHeight || 1;
        const pad = 8;
        const left = clamp(target.left - pad, 0, vw);
        const top = clamp(target.top - pad, 0, vh);
        const right = clamp(target.right + pad, 0, vw);
        const bottom = clamp(target.bottom + pad, 0, vh);
        // top
        this.dimTop.style.left = "0px";
        this.dimTop.style.top = "0px";
        this.dimTop.style.width = `${vw}px`;
        this.dimTop.style.height = `${Math.max(0, top)}px`;
        // bottom
        this.dimBottom.style.left = "0px";
        this.dimBottom.style.top = `${Math.max(0, bottom)}px`;
        this.dimBottom.style.width = `${vw}px`;
        this.dimBottom.style.height = `${Math.max(0, vh - bottom)}px`;
        // left
        this.dimLeft.style.left = "0px";
        this.dimLeft.style.top = `${Math.max(0, top)}px`;
        this.dimLeft.style.width = `${Math.max(0, left)}px`;
        this.dimLeft.style.height = `${Math.max(0, bottom - top)}px`;
        // right
        this.dimRight.style.left = `${Math.max(0, right)}px`;
        this.dimRight.style.top = `${Math.max(0, top)}px`;
        this.dimRight.style.width = `${Math.max(0, vw - right)}px`;
        this.dimRight.style.height = `${Math.max(0, bottom - top)}px`;
        this.setDimOpacity("1");
    }
    // -------------------------------------------------------------------------
    // Root visibility helpers
    // -------------------------------------------------------------------------
    showRoot() {
        if (this.root.style.display !== "block") {
            this.root.style.display = "block";
            // allow transition to take effect
            requestAnimationFrame(() => (this.root.style.opacity = "1"));
        }
        else {
            this.root.style.opacity = "1";
        }
    }
    handleXRModeChanged(active) {
        const wasXR = this.xrModeActive;
        this.xrModeActive = active;
        if (active) {
            this.stopSequence(true);
            this.closeModePrompt();
            this.hideAllUi();
        }
        // ★ FIX: Only call applyXRDomVisibility when actually transitioning
        // between XR and non-XR states.  Without this guard, a non-XR
        // "jamos:mode-change" event (from tutorial/agent mode) would strip
        // pointer-events:none and display:none from the root, creating an
        // invisible full-screen input blocker at z-index:999999.
        if (active || wasXR) {
            applyXRDomVisibility(this.root, active);
        }
        if (!active && !JAMOS_EXPERIENCE_CHOOSER_ENABLED) {
            this.forceExperienceChooserOffState("xr-mode-changed:forced-off");
        }
    }
    hideAllUi() {
        this.clearDim();
        this.hideHighlightAndTooltip();
        if (this.modePrompt)
            return; // keep visible while prompting
        this.root.style.opacity = "0";
        window.setTimeout(() => {
            if (this.modePrompt)
                return;
            this.root.style.display = "none";
        }, 200);
    }
    dispose() {
        this.unbindXRMode?.();
        this.unbindXRMode = null;
        this.stopSequence(true);
        this.clearAutoTimer();
        this.clearAwaitingEvent();
        this.stopRafLoop();
        if (this.ghostRaf !== null) {
            cancelAnimationFrame(this.ghostRaf);
            this.ghostRaf = null;
        }
        this.closeModePrompt();
        try {
            this.root.remove();
        }
        catch { }
    }
    // -------------------------------------------------------------------------
    // TTS
    // -------------------------------------------------------------------------
    speak(text) {
        if (!text)
            return;
        try {
            this.tts.speak?.(text);
            return;
        }
        catch { }
        try {
            this.tts.say?.(text);
            return;
        }
        catch { }
        try {
            this.tts.play?.(text);
            return;
        }
        catch { }
    }
}
