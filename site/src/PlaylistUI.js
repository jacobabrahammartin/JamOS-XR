import { applyXRDomVisibility, isXRPresentationMode, onXRPresentationModeChange } from "./XRModeHooks.js";
const PASS66_PLAYLIST_OWNER = 'dom-playlist-ui';
function pass66PlaylistPaused() { try {
    return window.__jamosPass51?.isDOMPresenterPaused?.(PASS66_PLAYLIST_OWNER) === true || window.__jamosBrowserAnimationGate?.isOwnerPaused?.(PASS66_PLAYLIST_OWNER) === true;
}
catch { } return false; }
export class PlaylistUI {
    root;
    listContainer;
    handle;
    isExpanded = false;
    tracks = [];
    // --- CONFIGURATION ---
    visibleSlots = 5;
    rowHeight = 40;
    scrollTimer = null;
    // ---------------------
    anchorEl = null;
    anchorOffsetPx = 10;
    anchorRaf = 0;
    anchorRafBudgetMs = 2500;
    xrModeActive = isXRPresentationMode();
    pass66DomPresenterPaused = false;
    unbindXRMode = null;
    handleMediaPlayerLayout = () => {
        window.dispatchEvent(new Event("a11y:refresh-ui"));
        this.refreshAnchor();
    };
    handleWindowReanchor = () => {
        this.refreshAnchor();
    };
    onTrackSelect = null;
    lastRowActivationIndex = -1;
    lastRowActivationAt = 0;
    constructor() {
        this.unbindXRMode = onXRPresentationModeChange((active) => this.handleXRModeChanged(active));
        this.root = document.createElement("div");
        this.root.id = "playlist-ui-root";
        this.handle = document.createElement("div");
        this.handle.className = "pl-handle";
        this.handle.innerHTML = `
      <div class="pl-handle-inner">
        <div class="pl-grip"></div>
        <svg class="pl-chevron" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6.7 9.3a1 1 0 0 1 1.4 0L12 13.2l3.9-3.9a1 1 0 1 1 1.4 1.4l-4.6 4.6a1 1 0 0 1-1.4 0L6.7 10.7a1 1 0 0 1 0-1.4z"></path>
        </svg>
      </div>`;
        // A11y: Handle (pill) is a focusable button-like control.
        this.handle.tabIndex = 0;
        this.handle.setAttribute("role", "button");
        this.handle.setAttribute("aria-expanded", "false");
        this.handle.setAttribute("aria-label", "Expand playlist");
        this.handle.setAttribute("data-tts", "true");
        this.handle.setAttribute("data-a11y-shape", "pill");
        this.handle.onclick = () => this.toggle();
        this.handle.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                this.toggle();
            }
        });
        this.listContainer = document.createElement("div");
        this.listContainer.className = "pl-list-container";
        this.listContainer.setAttribute("role", "listbox");
        this.listContainer.setAttribute("aria-label", "Playlist tracks");
        this.root.appendChild(this.listContainer);
        this.root.appendChild(this.handle);
        document.body.appendChild(this.root);
        this.injectStyles();
        // Prevent list scrolling from bubbling into the 3D scroll while expanded.
        this.listContainer.addEventListener("wheel", (e) => {
            if (this.isExpanded)
                e.stopPropagation();
        }, { passive: true });
        this.listContainer.addEventListener("touchmove", (e) => {
            if (this.isExpanded)
                e.stopPropagation();
        }, { passive: true });
        // Scrollbar “power up” glow + keep a11y highlight glued when scrolling via keyboard.
        this.listContainer.addEventListener("scroll", () => {
            this.listContainer.classList.add("is-scrolling");
            window.dispatchEvent(new Event("a11y:refresh-ui"));
            if (this.scrollTimer)
                clearTimeout(this.scrollTimer);
            this.scrollTimer = setTimeout(() => {
                this.listContainer.classList.remove("is-scrolling");
            }, 150);
        }, { passive: true });
        // Default anchor under the MP3 player (main.ts can override with attachTo()).
        this.attachTo("#media-player-root", 10);
        // Also re-anchor whenever the MP3 player swaps layouts (mini <-> expanded).
        window.addEventListener("media-player-layout", this.handleMediaPlayerLayout, { passive: true });
    }
    releaseBrowserPresenterForImmersive(reason = 'immersive-entry') {
        this.pass66DomPresenterPaused = true;
        if (this.anchorRaf) {
            try {
                cancelAnimationFrame(this.anchorRaf);
            }
            catch { }
            this.anchorRaf = 0;
        }
        if (this.scrollTimer !== null) {
            try {
                clearTimeout(this.scrollTimer);
            }
            catch { }
            this.scrollTimer = null;
        }
        this.isExpanded = false;
        try {
            this.root.classList.remove('expanded');
            this.listContainer.style.height = '0px';
            this.root.setAttribute('data-jamos-pass66-paused', 'true');
        }
        catch { }
        try {
            console.debug('[DOMPresenterPause] PlaylistUI released browser presenter', { reason });
        }
        catch { }
    }
    resumeBrowserPresenterAfterImmersive(reason = 'immersive-exit') {
        this.pass66DomPresenterPaused = false;
        try {
            this.root.removeAttribute('data-jamos-pass66-paused');
        }
        catch { }
        if (!this.xrModeActive && !pass66PlaylistPaused())
            this.refreshAnchor();
        try {
            console.debug('[DOMPresenterPause] PlaylistUI resumed browser presenter', { reason });
        }
        catch { }
    }
    attachTo(anchorSelector, offsetPx = 10) {
        if (this.pass66DomPresenterPaused || pass66PlaylistPaused())
            return;
        this.anchorOffsetPx = Math.max(0, offsetPx | 0);
        this.anchorEl = document.querySelector(anchorSelector);
        if (!this.anchorEl) {
            this.setTop(70);
            return;
        }
        this.refreshAnchor();
        // During entrance transitions, the MP3 player can move for a few hundred ms.
        // Keep the playlist "glued" to it for a short budget, then stop.
        const start = performance.now();
        const tick = () => {
            // Pass 53: skip the glue refresh while DOM presenter computation is
            // paused (xr-vr / xr-ar). The XR-native playlist UI owns immersive
            // visibility; this DOM playlist UI's glue-to-MP3 loop is unnecessary
            // and risks dragging stale CSS positions into the next session.
            try {
                const probe = window.__jamosPass51?.isDOMPresenterPaused;
                if (this.pass66DomPresenterPaused || pass66PlaylistPaused() || (typeof probe === 'function' && probe('dom-playlist-ui'))) {
                    this.anchorRaf = 0;
                    return;
                }
            }
            catch { }
            this.refreshAnchor();
            if (performance.now() - start < this.anchorRafBudgetMs) {
                this.anchorRaf = requestAnimationFrame(tick);
            }
            else {
                this.anchorRaf = 0;
            }
        };
        if (!this.anchorRaf)
            this.anchorRaf = requestAnimationFrame(tick);
        window.removeEventListener("resize", this.handleWindowReanchor);
        window.removeEventListener("scroll", this.handleWindowReanchor);
        window.addEventListener("resize", this.handleWindowReanchor, { passive: true });
        window.addEventListener("scroll", this.handleWindowReanchor, { passive: true });
    }
    refreshAnchor() {
        if (this.pass66DomPresenterPaused || pass66PlaylistPaused())
            return;
        if (!this.anchorEl)
            return;
        const r = this.anchorEl.getBoundingClientRect();
        const top = Math.max(0, Math.round(r.bottom + this.anchorOffsetPx));
        this.setTop(top);
    }
    setTop(px) {
        const v = Number.isFinite(px) ? Math.max(0, Math.round(px)) : 0;
        this.root.style.top = `${v}px`;
        this.root.style.setProperty("--jamos-playlist-anchor", `${v}px`);
    }
    setPlaylist(tracks) {
        this.tracks = Array.isArray(tracks) ? tracks : [];
        this.renderList();
    }
    setActiveIndex(index) {
        const rows = this.listContainer.querySelectorAll(".pl-row");
        rows.forEach((row, i) => {
            const t = this.tracks[i]?.title ?? "Track";
            if (i === index) {
                row.classList.add("active");
                row.setAttribute("aria-selected", "true");
                row.setAttribute("aria-label", `Currently playing track: ${t}`);
            }
            else {
                row.classList.remove("active");
                row.setAttribute("aria-selected", "false");
                row.setAttribute("aria-label", `Play track: ${t}`);
            }
        });
    }
    toggle() {
        const currentMode = (() => { try {
            return window.__jamOsModeGate?.getMode?.() ?? document.documentElement.dataset.jamosMode ?? 'web';
        }
        catch {
            return 'web';
        } })();
        // WEB PLAYLIST EXPANSION RULE:
        // The DOM playlist may expand in web and xr-browser-web. It is blocked only
        // during confirmed immersive xr-vr/xr-ar because the XR-native mesh playlist
        // owns that surface.
        if (this.xrModeActive && (currentMode === 'xr-vr' || currentMode === 'xr-ar'))
            return;
        if (this.pass66DomPresenterPaused && !(currentMode === 'web' || currentMode === 'xr-browser-web'))
            return;
        this.isExpanded = !this.isExpanded;
        // A11y: Update ARIA label and expanded state.
        this.handle.setAttribute("aria-expanded", String(this.isExpanded));
        this.handle.setAttribute("aria-label", this.isExpanded ? "Collapse playlist" : "Expand playlist");
        // Keep highlight in sync while the CSS transition runs.
        const startAnim = performance.now();
        const animateHighlight = () => {
            window.dispatchEvent(new Event("a11y:refresh-ui"));
            if (performance.now() - startAnim < 500)
                requestAnimationFrame(animateHighlight);
        };
        requestAnimationFrame(animateHighlight);
        if (this.isExpanded) {
            this.root.classList.add("expanded");
            const visibleCount = Math.min(this.tracks.length, this.visibleSlots);
            const targetHeight = visibleCount * this.rowHeight;
            this.listContainer.style.height = "0px";
            void this.listContainer.offsetHeight;
            this.listContainer.style.height = `${targetHeight}px`;
            // Auto-focus the active track when opening.
            setTimeout(() => {
                const activeRow = this.listContainer.querySelector(".pl-row.active")
                    || this.listContainer.querySelector(".pl-row");
                if (activeRow)
                    activeRow.focus();
            }, 170);
        }
        else {
            this.root.classList.remove("expanded");
            this.listContainer.style.height = "0px";
            // Return focus to the handle when closing.
            this.handle.focus();
        }
    }
    activateTrack(index, ev) {
        const now = performance.now();
        if (this.lastRowActivationIndex === index && now - this.lastRowActivationAt < 180) {
            ev?.preventDefault?.();
            ev?.stopPropagation?.();
            return;
        }
        this.lastRowActivationIndex = index;
        this.lastRowActivationAt = now;
        ev?.preventDefault?.();
        ev?.stopPropagation?.();
        const track = this.tracks[index];
        if (track)
            this.onTrackSelect?.(index, track);
    }
    renderList() {
        this.listContainer.innerHTML = "";
        this.tracks.forEach((track, i) => {
            const row = document.createElement("div");
            row.className = "pl-row";
            row.textContent = `${i + 1}. ${track.title}`;
            // A11y: Each row is individually focusable and voiced.
            row.tabIndex = 0;
            row.setAttribute("role", "option");
            row.setAttribute("aria-selected", "false");
            row.setAttribute("aria-label", `Play track: ${track.title}`);
            row.setAttribute("data-tts", "true");
            row.setAttribute("data-a11y-shape", "rect");
            row.addEventListener("pointerup", (e) => this.activateTrack(i, e));
            row.addEventListener("touchend", (e) => this.activateTrack(i, e));
            row.onclick = (e) => this.activateTrack(i, e);
            row.addEventListener("keydown", (e) => {
                if (e.key === "Enter" || e.key === " ") {
                    this.activateTrack(i, e);
                }
            });
            // When hovering rows, keep highlight tracking accurate.
            row.addEventListener("mouseenter", () => window.dispatchEvent(new Event("a11y:refresh-ui")), { passive: true });
            this.listContainer.appendChild(row);
        });
    }
    handleXRModeChanged(active) {
        this.xrModeActive = active;
        if (active) {
            this.isExpanded = false;
            try {
                this.listContainer.style.height = "0px";
            }
            catch { }
            try {
                this.root.classList.remove("expanded");
            }
            catch { }
        }
        applyXRDomVisibility(this.root, active, "flex");
    }
    dispose() {
        if (this.anchorRaf) {
            cancelAnimationFrame(this.anchorRaf);
            this.anchorRaf = 0;
        }
        if (this.scrollTimer !== null) {
            window.clearTimeout(this.scrollTimer);
            this.scrollTimer = null;
        }
        window.removeEventListener("media-player-layout", this.handleMediaPlayerLayout);
        window.removeEventListener("resize", this.handleWindowReanchor);
        window.removeEventListener("scroll", this.handleWindowReanchor);
        this.unbindXRMode?.();
        this.unbindXRMode = null;
        this.root.remove();
    }
    injectStyles() {
        if (document.getElementById("playlist-ui-styles"))
            return;
        const css = `
#playlist-ui-root{
  position: fixed;
  top: 70px;
  left: 50%;
  transform: translateX(-50%);
  width: 320px;
  z-index: 10030;
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: none;
  overflow: visible;
}

.pl-handle{
  pointer-events: auto;
  width: 170px;
  height: 18px;
  background: rgba(6, 16, 26, 0.70);
  border: 1px solid rgba(120, 200, 255, 0.34);
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.28s cubic-bezier(0.22, 1, 0.36, 1);
  box-shadow:
    0 10px 28px rgba(0,0,0,0.38),
    0 0 22px rgba(120, 200, 255, 0.20);
  margin-top: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.pl-handle-inner{
  width: calc(100% - 18px);
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
}

.pl-chevron{
  width: 14px;
  height: 14px;
  fill: rgba(120, 200, 255, 0.85);
  filter: drop-shadow(0 0 8px rgba(120, 200, 255, 0.35));
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.pl-grip{
  width: 44px;
  height: 2px;
  border-radius: 999px;
  background: rgba(120, 200, 255, 0.22);
  box-shadow: 0 0 10px rgba(120, 200, 255, 0.10);
}

.pl-handle:hover{
  width: 160px;
  border-color: rgba(120, 200, 255, 0.36);
  box-shadow:
    0 10px 30px rgba(0,0,0,0.38),
    0 0 18px rgba(120, 200, 255, 0.14);
}

#playlist-ui-root.expanded .pl-handle{
  width: 320px;
  height: 10px;
  background: rgba(6, 16, 26, 0.55);
  border: 1px solid rgba(120, 200, 255, 0.22);
  margin-top: 0;
  border-radius: 0 0 14px 14px;
  box-shadow:
    0 14px 38px rgba(0,0,0,0.44),
    0 0 26px rgba(120, 200, 255, 0.18);
}

#playlist-ui-root.expanded .pl-chevron{
  transform: rotate(180deg);
}

#playlist-ui-root.expanded .pl-list-container{
  pointer-events: auto;
  background: rgba(6, 16, 26, 0.72);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid rgba(120, 200, 255, 0.18);
  border-bottom: none;
  border-radius: 12px 12px 0 0;
}

.pl-list-container{
  pointer-events: auto;
  width: 100%;
  height: 0px;
  overflow-y: auto;
  overscroll-behavior: contain;
  overflow-x: hidden;
  transition: height 0.4s cubic-bezier(0.22, 1, 0.36, 1);

  scroll-snap-type: y mandatory;
  scroll-behavior: smooth;

  background: transparent;
  border: none;
  border-radius: 0;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;

  scrollbar-width: thin;
  scrollbar-color: rgba(120, 200, 255, 0.2) transparent;
}

.pl-list-container::-webkit-scrollbar { width: 4px; }
.pl-list-container::-webkit-scrollbar-track {
  background: transparent;
  margin-block: 4px;
}

.pl-list-container::-webkit-scrollbar-thumb{
  background: rgba(120, 200, 255, 0.2);
  border-radius: 4px;
  box-shadow: 0 0 0px transparent;
  transition:
    background-color 0.8s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.8s cubic-bezier(0.22, 1, 0.36, 1);
}

.pl-list-container.is-scrolling::-webkit-scrollbar-thumb{
  background: #00ffff;
  box-shadow: 0 0 10px #00ffff, 0 0 5px rgba(120, 200, 255, 0.8);
  transition:
    background-color 0.1s ease-out,
    box-shadow 0.1s ease-out;
}

.pl-row{
  height: ${this.rowHeight}px;
  padding: 0 16px;
  display: flex;
  align-items: center;
  box-sizing: border-box;
  scroll-snap-align: start;

  font-family: ui-monospace, monospace;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1px;
  cursor: pointer;
  border-bottom: 1px solid rgba(120, 200, 255, 0.10);
  transition: all 0.35s cubic-bezier(0.22, 1, 0.36, 1);
  color: rgba(200, 238, 255, 0.92);
  text-shadow: 0 0 5px rgba(0,0,0,0.5);
}

.pl-row:hover, .pl-row:focus{
  background: rgba(120, 200, 255, 0.10);
  color: rgba(255,255,255,0.98);
  padding-left: 20px;
  outline: none;
}

.pl-row.active{
  background: rgba(0, 255, 255, 0.15);
  color: #ffffff;
  text-shadow:
    0 0 5px rgba(0, 255, 255, 0.8),
    0 0 10px rgba(0, 255, 255, 0.6),
    0 0 20px rgba(0, 255, 255, 0.4);

  font-weight: 900;

  box-shadow:
    inset 4px 0 0 #00ffff,
    0 0 15px rgba(0, 255, 255, 0.2);

  padding-left: 18px;
}

@media (max-width: 420px){
  #playlist-ui-root{ width: 92vw; }
}
`;
        const s = document.createElement("style");
        s.id = "playlist-ui-styles";
        s.textContent = css;
        document.head.appendChild(s);
    }
}
