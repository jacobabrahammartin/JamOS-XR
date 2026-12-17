import { dispatchJamOSExplicitExperienceMode } from "./ExperienceModeEvents.js";
import { JAMOS_EXPERIENCE_CHOOSER_ENABLED } from "./JamOSExperienceChooserGate.js";
import { getXRPresentationMode, isXRPresentationMode, onXRPresentationModeChange } from "./XRModeHooks.js";
const LS_MODE = "jamos.sectionTutorial.mode";
const LS_REMEMBER = "jamos.sectionTutorial.rememberChoice";
export class WebEnvironmentalModePanel {
    options;
    bootComplete = false;
    mainSceneReady = false;
    route = "home";
    immersive = false;
    spawnTimer = null;
    root = null;
    rememberCheck = null;
    selectionCommitted = false;
    rememberedMode = null;
    unbindXRMode = null;
    onBootComplete = () => {
        this.bootComplete = true;
        this.reconcile("boot-complete");
    };
    onMainSceneReady = () => {
        this.mainSceneReady = true;
        this.reconcile("main-scene-ready");
    };
    onSectionEnter = (event) => {
        const detail = event.detail ?? {};
        this.route = this.normalizeRoute(detail.section ?? detail.id ?? this.options.getRoute());
        this.reconcile("section-enter");
    };
    onSectionExit = (event) => {
        const detail = event.detail ?? {};
        const next = this.normalizeRoute(detail.to ?? this.options.getRoute());
        if (next !== "home") {
            this.route = next;
            this.cancelSpawn();
            this.close("section-exit");
        }
    };
    constructor(options) {
        this.options = {
            delayMs: Math.max(0, options.delayMs ?? 3_000),
            defaultMode: options.defaultMode ?? "tutorial",
            rememberChoiceDefault: options.rememberChoiceDefault ?? false,
            getRoute: options.getRoute,
            isBootComplete: options.isBootComplete,
            isMainSceneReady: options.isMainSceneReady,
        };
        this.bootComplete = Boolean(this.options.isBootComplete());
        this.mainSceneReady = Boolean(this.options.isMainSceneReady());
        this.route = this.normalizeRoute(this.options.getRoute());
        this.immersive = isXRPresentationMode(getXRPresentationMode());
        this.rememberedMode = this.readRememberedMode();
        window.addEventListener("jamos:boot-sequence-complete", this.onBootComplete);
        window.addEventListener("jamos:main-scene-ready", this.onMainSceneReady);
        window.addEventListener("jamos:section-enter", this.onSectionEnter);
        window.addEventListener("jamos:section-exit", this.onSectionExit);
        this.unbindXRMode = onXRPresentationModeChange((xrActive) => {
            this.immersive = xrActive;
            if (xrActive) {
                this.cancelSpawn();
                this.close("immersive-enter");
            }
            else {
                this.route = this.normalizeRoute(this.options.getRoute());
                this.reconcile("immersive-exit");
            }
        });
        this.reconcile("constructor");
    }
    dispose() {
        this.cancelSpawn();
        this.close("dispose");
        window.removeEventListener("jamos:boot-sequence-complete", this.onBootComplete);
        window.removeEventListener("jamos:main-scene-ready", this.onMainSceneReady);
        window.removeEventListener("jamos:section-enter", this.onSectionEnter);
        window.removeEventListener("jamos:section-exit", this.onSectionExit);
        try {
            this.unbindXRMode?.();
        }
        catch { }
        this.unbindXRMode = null;
    }
    getDiagnostics() {
        return {
            enabled: JAMOS_EXPERIENCE_CHOOSER_ENABLED,
            bootComplete: this.bootComplete,
            mainSceneReady: this.mainSceneReady,
            route: this.route,
            immersive: this.immersive,
            scheduled: this.spawnTimer !== null,
            visible: Boolean(this.root?.isConnected),
            selectionCommitted: this.selectionCommitted,
            rememberedMode: this.rememberedMode,
            delayMs: this.options.delayMs,
        };
    }
    normalizeRoute(value) {
        const raw = String(value ?? "home")
            .replace(/^#\/?/, "")
            .replace(/^\//, "")
            .trim()
            .toLowerCase();
        const first = raw.split(/[/?#]/)[0];
        return first || "home";
    }
    readRememberedMode() {
        try {
            if (localStorage.getItem(LS_REMEMBER) !== "1")
                return null;
            const stored = localStorage.getItem(LS_MODE);
            return stored === "tutorial" || stored === "automated" || stored === "off"
                ? stored
                : null;
        }
        catch {
            return null;
        }
    }
    reconcile(reason) {
        if (!JAMOS_EXPERIENCE_CHOOSER_ENABLED || this.selectionCommitted) {
            this.cancelSpawn();
            this.close(reason + ":disabled-or-committed");
            return;
        }
        this.bootComplete = this.bootComplete || Boolean(this.options.isBootComplete());
        this.mainSceneReady = this.mainSceneReady || Boolean(this.options.isMainSceneReady());
        this.route = this.normalizeRoute(this.options.getRoute());
        if (!this.bootComplete || !this.mainSceneReady || this.immersive) {
            this.cancelSpawn();
            return;
        }
        if (this.rememberedMode) {
            this.selectionCommitted = true;
            dispatchJamOSExplicitExperienceMode(this.rememberedMode, {
                source: "WebEnvironmentalModePanel",
                reason: "remembered-web-environmental-mode",
            });
            return;
        }
        if (this.route !== "home" || this.root?.isConnected || this.spawnTimer !== null)
            return;
        this.spawnTimer = window.setTimeout(() => {
            this.spawnTimer = null;
            this.route = this.normalizeRoute(this.options.getRoute());
            if (!this.selectionCommitted &&
                JAMOS_EXPERIENCE_CHOOSER_ENABLED &&
                this.bootComplete &&
                this.mainSceneReady &&
                !this.immersive &&
                this.route === "home") {
                this.show();
            }
        }, this.options.delayMs);
    }
    cancelSpawn() {
        if (this.spawnTimer === null)
            return;
        window.clearTimeout(this.spawnTimer);
        this.spawnTimer = null;
    }
    show() {
        if (this.root?.isConnected || this.selectionCommitted || this.immersive || this.route !== "home")
            return;
        const root = document.createElement("div");
        root.className = "environment-window-overlay";
        root.dataset.jamosXrBrowserModal = "experience-mode";
        root.dataset.jamosExperiencePrompt = "true";
        root.dataset.jamosWebEnvironmentalModePanel = "true";
        root.setAttribute("role", "dialog");
        root.setAttribute("aria-modal", "true");
        root.setAttribute("aria-label", "Choose your environmental mode");
        root.style.position = "fixed";
        root.style.inset = "0";
        root.style.zIndex = "999999";
        root.style.display = "grid";
        root.style.placeItems = "center";
        root.style.padding = "20px";
        root.style.boxSizing = "border-box";
        root.style.pointerEvents = "auto";
        root.style.background = "rgba(0, 4, 10, 0.62)";
        root.style.opacity = "1";
        const panel = document.createElement("div");
        panel.className = "environment-mode-panel";
        panel.dataset.jamosXrModalCard = "true";
        panel.style.width = "min(560px, calc(100vw - 40px))";
        panel.style.maxHeight = "calc(100vh - 40px)";
        panel.style.overflowY = "auto";
        panel.style.boxSizing = "border-box";
        panel.style.borderRadius = "18px";
        panel.style.padding = "18px";
        panel.style.background = "rgba(12, 16, 22, 0.96)";
        panel.style.border = "1px solid rgba(255,255,255,0.14)";
        panel.style.boxShadow = "0 18px 54px rgba(0,0,0,0.66)";
        panel.style.color = "#fff";
        panel.style.fontFamily = "system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif";
        const eyebrow = document.createElement("div");
        eyebrow.textContent = "JAM OS ENVIRONMENT";
        eyebrow.style.fontSize = "11px";
        eyebrow.style.fontWeight = "750";
        eyebrow.style.letterSpacing = "0.14em";
        eyebrow.style.opacity = "0.62";
        eyebrow.style.marginBottom = "8px";
        panel.appendChild(eyebrow);
        const title = document.createElement("div");
        title.textContent = "Choose your environmental mode";
        title.style.fontSize = "18px";
        title.style.fontWeight = "700";
        title.style.marginBottom = "8px";
        panel.appendChild(title);
        const description = document.createElement("div");
        description.textContent = "Select how JAM OS should guide the web experience. You can change this later in Settings.";
        description.style.fontSize = "13px";
        description.style.lineHeight = "1.45";
        description.style.opacity = "0.82";
        description.style.marginBottom = "15px";
        panel.appendChild(description);
        const buttonGrid = document.createElement("div");
        buttonGrid.style.display = "grid";
        buttonGrid.style.gridTemplateColumns = "1fr";
        buttonGrid.style.gap = "10px";
        const createModeButton = (mode, label, detail) => {
            const button = document.createElement("button");
            button.type = "button";
            button.dataset.jamosXrModalButton = "true";
            button.dataset.jamosExperienceMode = mode;
            button.setAttribute("aria-selected", "false");
            button.style.display = "grid";
            button.style.gap = "4px";
            button.style.width = "100%";
            button.style.padding = "12px";
            button.style.textAlign = "left";
            button.style.cursor = "pointer";
            button.style.color = "#fff";
            button.style.borderRadius = "14px";
            button.style.border = mode === this.options.defaultMode
                ? "1px solid rgba(115,200,255,0.62)"
                : "1px solid rgba(255,255,255,0.16)";
            button.style.background = mode === this.options.defaultMode
                ? "rgba(115,200,255,0.13)"
                : "rgba(255,255,255,0.06)";
            const labelNode = document.createElement("span");
            labelNode.textContent = label;
            labelNode.style.fontSize = "14px";
            labelNode.style.fontWeight = "700";
            button.appendChild(labelNode);
            const detailNode = document.createElement("span");
            detailNode.textContent = detail;
            detailNode.style.fontSize = "13px";
            detailNode.style.lineHeight = "1.35";
            detailNode.style.opacity = "0.82";
            button.appendChild(detailNode);
            button.addEventListener("mouseenter", () => {
                button.style.background = "rgba(115,200,255,0.16)";
            });
            button.addEventListener("mouseleave", () => {
                button.style.background = mode === this.options.defaultMode
                    ? "rgba(115,200,255,0.13)"
                    : "rgba(255,255,255,0.06)";
            });
            button.addEventListener("click", () => this.select(mode));
            return button;
        };
        buttonGrid.appendChild(createModeButton("tutorial", "Tutorial", "Guided walkthroughs and contextual highlights. Recommended for a first visit."));
        buttonGrid.appendChild(createModeButton("automated", "Autonomous", "A hands-free guided tour driven by the JAM OS agent."));
        buttonGrid.appendChild(createModeButton("off", "Off", "No tutorial or autonomous guidance. Explore freely."));
        panel.appendChild(buttonGrid);
        const rememberRow = document.createElement("label");
        rememberRow.style.display = "flex";
        rememberRow.style.alignItems = "center";
        rememberRow.style.gap = "10px";
        rememberRow.style.marginTop = "14px";
        rememberRow.style.cursor = "pointer";
        rememberRow.style.userSelect = "none";
        const remember = document.createElement("input");
        remember.type = "checkbox";
        remember.checked = this.options.rememberChoiceDefault;
        remember.style.transform = "scale(1.1)";
        rememberRow.appendChild(remember);
        this.rememberCheck = remember;
        const rememberText = document.createElement("span");
        rememberText.textContent = "Remember my choice";
        rememberText.style.fontSize = "13px";
        rememberText.style.opacity = "0.9";
        rememberRow.appendChild(rememberText);
        panel.appendChild(rememberRow);
        root.appendChild(panel);
        document.body.appendChild(root);
        this.root = root;
        this.dispatchModalState(true, "show");
        requestAnimationFrame(() => {
            const preferred = this.root?.querySelector(`button[data-jamos-experience-mode="${this.options.defaultMode}"]`);
            try {
                preferred?.focus({ preventScroll: true });
            }
            catch { }
        });
    }
    select(mode) {
        if (this.selectionCommitted)
            return;
        this.selectionCommitted = true;
        this.cancelSpawn();
        const remember = Boolean(this.rememberCheck?.checked);
        try {
            if (remember) {
                localStorage.setItem(LS_REMEMBER, "1");
                localStorage.setItem(LS_MODE, mode);
            }
            else {
                localStorage.setItem(LS_REMEMBER, "0");
                localStorage.removeItem(LS_MODE);
            }
        }
        catch { }
        this.rememberedMode = remember ? mode : null;
        this.close("selection");
        dispatchJamOSExplicitExperienceMode(mode, {
            source: "WebEnvironmentalModePanel",
            reason: "web-environmental-mode-selection",
        });
    }
    close(reason) {
        const root = this.root;
        if (!root)
            return;
        this.root = null;
        this.rememberCheck = null;
        try {
            root.remove();
        }
        catch { }
        this.dispatchModalState(false, reason);
    }
    dispatchModalState(active, reason) {
        try {
            window.dispatchEvent(new CustomEvent("jamos:xr-browser-modal-change", {
                detail: {
                    active,
                    kind: "experience-mode",
                    source: "WebEnvironmentalModePanel",
                    reason,
                },
            }));
        }
        catch { }
    }
}
