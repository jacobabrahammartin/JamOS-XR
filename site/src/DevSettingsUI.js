import { applyXRDomVisibility, isXRPresentationMode, onXRPresentationModeChange } from "./XRModeHooks.js";
const PASS66_DEV_SETTINGS_OWNER = 'dom-dev-settings-ui';
function pass66DevSettingsPaused() { try {
    return window.__jamosPass51?.isDOMPresenterPaused?.(PASS66_DEV_SETTINGS_OWNER) === true || window.__jamosBrowserAnimationGate?.isOwnerPaused?.(PASS66_DEV_SETTINGS_OWNER) === true || window.__jamosPass51?.isDOMPresenterPaused?.('dom-debug-panels') === true;
}
catch { } return false; }
/*──────────────────────────────────────────────────────────────────────────────
  DevSettingsUI.ts
  Unified "Command Center" for all debug panels.
  Creates a single, draggable, futuristic container with accordion sections.
──────────────────────────────────────────────────────────────────────────────*/
import { devUIParams } from "./Settings.js";
export class DevSettingsUI {
    root;
    content;
    sections = new Map();
    xrModeActive = isXRPresentationMode();
    unbindXRMode = null;
    fpsRaf = 0;
    pass66DomPresenterPaused = false;
    constructor() {
        this.unbindXRMode = onXRPresentationModeChange((active) => this.handleXRModeChanged(active));
        this.root = document.createElement("div");
        this.root.id = "jam-dev-hub";
        this.root.className = "dev-hub-container";
        // Header (Draggable)
        const header = document.createElement("div");
        header.className = "dev-hub-header";
        header.innerHTML = `
      <div class="dev-hub-title">JAM OS // KERNEL</div>
      <div class="dev-hub-controls">
        <span class="dev-fps" id="hub-fps">60 FPS</span>
        <button id="hub-min-btn">_</button>
      </div>
    `;
        this.root.appendChild(header);
        // Scrollable Content
        this.content = document.createElement("div");
        this.content.className = "dev-hub-content";
        this.root.appendChild(this.content);
        // Add to DOM
        document.body.appendChild(this.root);
        // Initial State
        this.root.style.display = devUIParams.isVisible ? "flex" : "none";
        this.setupDrag(header);
        this.setupMinimize();
        this.startFpsLoop();
    }
    /**
     * Creates an accordion section and returns the container
     * where a specific debug menu should be mounted.
     */
    createSection(id, title) {
        const wrapper = document.createElement("div");
        wrapper.className = "dev-section";
        const head = document.createElement("div");
        head.className = "dev-section-head";
        head.innerHTML = `
      <span>${title}</span>
      <span class="indicator">▼</span>
    `;
        const body = document.createElement("div");
        body.className = "dev-section-body";
        body.id = `dev-sect-${id}`;
        // Restore open/closed state
        const isOpen = devUIParams.sections[id];
        body.style.display = isOpen ? "block" : "none";
        if (!isOpen)
            head.classList.add("collapsed");
        // Toggle Logic
        head.onclick = () => {
            const nowOpen = body.style.display === "none";
            body.style.display = nowOpen ? "block" : "none";
            head.classList.toggle("collapsed", !nowOpen);
            devUIParams.sections[id] = nowOpen;
            // Note: We don't auto-save here to avoid spamming LS, 
            // but main.ts loop saves periodically if needed.
        };
        wrapper.appendChild(head);
        wrapper.appendChild(body);
        this.content.appendChild(wrapper);
        this.sections.set(id, body);
        return body;
    }
    getSection(id) {
        return this.sections.get(id);
    }
    handleXRModeChanged(active) {
        this.xrModeActive = active;
        applyXRDomVisibility(this.root, active, devUIParams.isVisible ? "flex" : "none");
    }
    toggleVisibility() {
        if (this.xrModeActive || this.pass66DomPresenterPaused || pass66DevSettingsPaused())
            return false;
        const isHidden = this.root.style.display === "none";
        this.root.style.display = isHidden ? "flex" : "none";
        devUIParams.isVisible = isHidden;
        return isHidden;
    }
    releaseBrowserPresenterForImmersive(reason = 'immersive-entry') { this.pass66DomPresenterPaused = true; if (this.fpsRaf) {
        try {
            cancelAnimationFrame(this.fpsRaf);
        }
        catch { }
        this.fpsRaf = 0;
    } try {
        applyXRDomVisibility(this.root, true, 'none');
    }
    catch { } ; try {
        this.root.setAttribute('data-jamos-pass66-paused', 'true');
    }
    catch { } ; try {
        console.debug('[DOMPresenterPause] DevSettingsUI canceled RAF', { reason });
    }
    catch { } }
    resumeBrowserPresenterAfterImmersive(reason = 'immersive-exit') { this.pass66DomPresenterPaused = false; try {
        this.root.removeAttribute('data-jamos-pass66-paused');
    }
    catch { } ; try {
        applyXRDomVisibility(this.root, false, devUIParams.isVisible ? 'flex' : 'none');
    }
    catch { } ; if (!this.fpsRaf && !pass66DevSettingsPaused())
        this.startFpsLoop(); try {
        console.debug('[DOMPresenterPause] DevSettingsUI resumed browser presenter', { reason });
    }
    catch { } }
    dispose() {
        this.unbindXRMode?.();
        this.unbindXRMode = null;
        if (this.fpsRaf) {
            cancelAnimationFrame(this.fpsRaf);
            this.fpsRaf = 0;
        }
        try {
            this.root.remove();
        }
        catch { }
        this.sections.clear();
    }
    setupDrag(header) {
        let isDragging = false;
        let startX = 0, startY = 0;
        header.onpointerdown = (e) => {
            // Don't drag if clicking buttons
            if (e.target.tagName === "BUTTON")
                return;
            isDragging = true;
            const rect = this.root.getBoundingClientRect();
            // Offset from top-right corner usually, or current pos
            startX = e.clientX - rect.left;
            startY = e.clientY - rect.top;
            this.root.setPointerCapture(e.pointerId);
        };
        header.onpointermove = (e) => {
            if (!isDragging)
                return;
            // Simple absolute positioning
            this.root.style.right = 'auto'; // Disable default right align
            this.root.style.left = `${e.clientX - startX}px`;
            this.root.style.top = `${e.clientY - startY}px`;
        };
        header.onpointerup = (e) => {
            isDragging = false;
            this.root.releasePointerCapture(e.pointerId);
        };
    }
    setupMinimize() {
        const btn = this.root.querySelector("#hub-min-btn");
        btn.onclick = () => {
            const isMin = this.content.style.display === "none";
            this.content.style.display = isMin ? "flex" : "none";
            btn.innerText = isMin ? "_" : "□";
        };
    }
    startFpsLoop() {
        const fpsEl = this.root.querySelector("#hub-fps");
        let last = performance.now();
        let frames = 0;
        const loop = () => {
            if (this.xrModeActive || this.pass66DomPresenterPaused || pass66DevSettingsPaused()) {
                this.fpsRaf = 0;
                return;
            }
            const now = performance.now();
            frames++;
            if (now - last >= 1000) {
                if (fpsEl)
                    fpsEl.innerText = `${frames} FPS`;
                frames = 0;
                last = now;
            }
            this.fpsRaf = requestAnimationFrame(loop);
        };
        this.fpsRaf = requestAnimationFrame(loop);
    }
}
