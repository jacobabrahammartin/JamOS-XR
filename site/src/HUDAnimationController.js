import { applyXRDomVisibility, isXRPresentationMode, onXRPresentationModeChange } from "./XRModeHooks.js";
export class HUDAnimationController {
    layoutToggleBtn = null;
    backBtn = null;
    mp3Player = null;
    playlistUI = null;
    a11yBtn = null;
    opsBtn = null;
    xrModeActive = isXRPresentationMode();
    unbindXRMode = null;
    constructor() {
        this.unbindXRMode = onXRPresentationModeChange((active) => this.handleXRModeChanged(active));
        this.injectStyles();
        this.bindElements();
    }
    /**
     * Binds elements securely. We use a slight delay or explicit call
     * in case some elements are generated dynamically after boot.
     */
    bindElements() {
        this.layoutToggleBtn = document.getElementById("layout-toggle");
        // Back button uses a specific class in your build (.back-btn-pill)
        this.backBtn = document.querySelector(".back-btn-pill");
        this.mp3Player = document.getElementById("jamos-media-player");
        // Grabbing the Playlist Root Container
        this.playlistUI =
            document.querySelector(".pl-list-container") ||
                document.getElementById("playlist-ui");
        this.a11yBtn = document.getElementById("a11y-btn");
        this.opsBtn = document.getElementById("ops-btn");
        this.initializeBaseAnimations();
    }
    // Inject the animation CSS dynamically so it doesn't clutter your main CSS
    injectStyles() {
        if (document.getElementById("hud-anim-styles"))
            return;
        const style = document.createElement("style");
        style.id = "hud-anim-styles";
        style.textContent = `
      /* Base Transition Settings for smooth sliding */
      .hud-slide-anim {
        transition: transform 0.4s cubic-bezier(0.25, 1, 0.5, 1) !important;
        will-change: transform;
      }

      /* Slide Down Off Screen (Bottom elements like Grid/Back Button) */
      .hud-slide-down-off {
        transform: translateY(150px) !important;
        pointer-events: none !important;
      }

      /* Slide Up Off Screen (Top elements like MP3/Playlist) */
      .hud-slide-up-off {
        transform: translateY(-150px) !important;
        pointer-events: none !important;
      }

      /* PS2 Blur Fade Animation */
      .ps2-blur-anim {
        transition: opacity 0.6s ease, filter 0.6s ease, transform 0.6s ease !important;
        will-change: opacity, filter, transform;
      }

      /* PS2 Fade Out State */
      .ps2-fade-out {
        opacity: 0 !important;
        /* Classic PS2 boot blur and neon blue drop shadow dispersion */
        filter: blur(12px) drop-shadow(0 0 10px rgba(0, 100, 255, 0.8)) !important;
        transform: scale(1.1) !important;
        pointer-events: none !important;
      }
    `;
        document.head.appendChild(style);
    }
    initializeBaseAnimations() {
        // Attach base slide animation classes
        const slidingElements = [
            this.layoutToggleBtn,
            this.backBtn,
            this.mp3Player,
            this.playlistUI,
        ];
        slidingElements.forEach((el) => {
            if (el)
                el.classList.add("hud-slide-anim");
        });
        // Attach PS2 blur base classes to the floating pill buttons
        const blurElements = [this.a11yBtn, this.opsBtn];
        blurElements.forEach((el) => {
            if (el)
                el.classList.add("ps2-blur-anim");
        });
    }
    // ==========================================
    // API METHODS FOR ANIMATION CONTROL
    // ==========================================
    /**
     * Bottom Navigation (Grid & Back)
     * Slides down to hide, remove class to return to original position.
     */
    handleXRModeChanged(active) {
        this.xrModeActive = active;
        const targets = [this.layoutToggleBtn, this.backBtn, this.mp3Player, this.playlistUI, this.a11yBtn, this.opsBtn];
        targets.forEach((el) => applyXRDomVisibility(el, active));
    }
    hideBottomNav() {
        if (this.xrModeActive)
            return;
        if (this.layoutToggleBtn)
            this.layoutToggleBtn.classList.add("hud-slide-down-off");
        if (this.backBtn)
            this.backBtn.classList.add("hud-slide-down-off");
    }
    showBottomNav() {
        if (this.xrModeActive)
            return;
        if (this.layoutToggleBtn)
            this.layoutToggleBtn.classList.remove("hud-slide-down-off");
        if (this.backBtn)
            this.backBtn.classList.remove("hud-slide-down-off");
    }
    /**
     * Top UI (MP3 & Playlist)
     * Slides up off-screen, maintaining their stacked orientation.
     */
    hideMediaUI() {
        if (this.xrModeActive)
            return;
        if (this.mp3Player)
            this.mp3Player.classList.add("hud-slide-up-off");
        if (this.playlistUI)
            this.playlistUI.classList.add("hud-slide-up-off");
    }
    showMediaUI() {
        if (this.xrModeActive)
            return;
        if (this.mp3Player)
            this.mp3Player.classList.remove("hud-slide-up-off");
        if (this.playlistUI)
            this.playlistUI.classList.remove("hud-slide-up-off");
    }
    restackMediaUI() {
        if (this.xrModeActive)
            return;
        this.bindElements();
        try {
            window.dispatchEvent(new Event("media-player-layout"));
        }
        catch { }
        try {
            window.dispatchEvent(new CustomEvent("a11y:refresh-ui"));
        }
        catch { }
    }
    /**
     * Side Buttons (Accessibility & Instructions)
     * PS2 Logo style fade out/in (blur, glow, and slight scale)
     */
    fadeOutExtraButtons() {
        if (this.xrModeActive)
            return;
        if (this.a11yBtn)
            this.a11yBtn.classList.add("ps2-fade-out");
        if (this.opsBtn)
            this.opsBtn.classList.add("ps2-fade-out");
    }
    fadeInExtraButtons() {
        if (this.xrModeActive)
            return;
        if (this.a11yBtn)
            this.a11yBtn.classList.remove("ps2-fade-out");
        if (this.opsBtn)
            this.opsBtn.classList.remove("ps2-fade-out");
    }
    /**
     * Utility to hide EVERYTHING at once
     */
    hideAllHUD() {
        this.hideBottomNav();
        this.hideMediaUI();
        this.fadeOutExtraButtons();
    }
    /**
     * Utility to show EVERYTHING at once
     */
    showAllHUD() {
        this.showBottomNav();
        this.showMediaUI();
        this.fadeInExtraButtons();
    }
    dispose() {
        this.unbindXRMode?.();
        this.unbindXRMode = null;
    }
}
