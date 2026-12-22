import { resolveSystemOverviewLayout } from "./web/system-overview/SystemOverviewLayout.js?v=overview-11.1";
import { getDOMPresenterEventOwner, getDOMPresenterPauseResumeDetail, isOfficialDOMPresenterPauseResumeEvent, reportBlockedDOMPresenterPauseResumeEvent } from './DOMPresenterEventGuard.js';
import { isXRPresentationMode, onXRPresentationModeChange } from "./XRModeHooks.js";
const PASS66_SYSTEM_OVERVIEW_OWNER = 'dom-system-overview-overlay';
function pass66SystemOverviewPaused() { try {
    return window.__jamosPass51?.isDOMPresenterPaused?.(PASS66_SYSTEM_OVERVIEW_OWNER) === true || window.__jamosBrowserAnimationGate?.isOwnerPaused?.(PASS66_SYSTEM_OVERVIEW_OWNER) === true;
}
catch { } return false; }
import * as THREE from "three";
import { DomStackStorage } from "./DomStackStorage.js?v=overview-12";
import { CardStackStorage } from "./CardStackStorage.js?v=overview-12";
import { MainCodeStorageDonut } from "./MainCodeStorageDonut.js?v=overview-12";
import { SystemPerformanceMonitor } from "./SystemPerformanceMonitor.js";
const JAMOS_SUPPRESS_SYSTEM_OVERVIEW_UNTIL_KEY = "__jamosSuppressSystemOverviewUntil";
function isSystemOverviewRouteSuppressed() {
    try {
        const now = (typeof performance !== "undefined" && typeof performance.now === "function") ? performance.now() : Date.now();
        return Number(window[JAMOS_SUPPRESS_SYSTEM_OVERVIEW_UNTIL_KEY] ?? 0) > now;
    }
    catch {
        return false;
    }
}
// Option A (default): 3 separate canvases (one per column).
// Option B (future): single unified canvas for the whole System Overview screen.
export const SYSTEM_OVERVIEW_USE_SINGLE_CANVAS = true;
// B MODE overlap tuning (unified canvas compositing).
// These control how much the left/right panes overlap the center pane *in layout* (CSS),
// and how much extra viewport "overscan" we allow so 3D content can render past the
// invisible pane edges (still clipped to the System Overview body).
export const SYSTEM_OVERVIEW_BMODE_OVERLAP_PX = 180; // how far side panes slide over the center
export const SYSTEM_OVERVIEW_BMODE_GAP_PX = 0; // visual gap between columns (set 0 for seamless)
export const SYSTEM_OVERVIEW_BMODE_OVERSCAN_X_PX = 110; // extra render space into the overlap region
export const SYSTEM_OVERVIEW_BMODE_OVERSCAN_Y_PX = 24; // extra render space vertically (softens edge clipping)
// Window-style entry/exit animation tuning (Apple-ish “zoom from center”)
export const SYSTEM_OVERVIEW_WINDOW_ENTER_MS = 640;
export const SYSTEM_OVERVIEW_WINDOW_EXIT_MS = 300;
export const SYSTEM_OVERVIEW_BACKDROP_ENTER_MS = 300;
export const SYSTEM_OVERVIEW_BACKDROP_EXIT_MS = 220;
// “PS2-ish” quick blur pulse on the JAM OS GIF badge when entering/exiting System Overview.
export const SYSTEM_OVERVIEW_LOGO_BLUR_MS = 280;
// Temporary badge position tuning while System Overview is open.
// Desktop only: lift the GIF badge so it sits between the Main Code Storage pill and the header perf pill.
export const SYSTEM_OVERVIEW_BADGE_LIFT_PX_DESKTOP = -18;
export const SYSTEM_OVERVIEW_BADGE_LIFT_PX_MOBILE = 0;
// Staged entry timings.
// We intentionally delay heavier setup work so the shell animation gets first dibs on the frame budget.
export const SYSTEM_OVERVIEW_VISUAL_MOUNT_DELAY_MS = 180;
export const SYSTEM_OVERVIEW_PERF_MONITOR_DELAY_MS = 240;
export const SYSTEM_OVERVIEW_VISUAL_REVEAL_MS = 360;
// CardStack label overlap into the center gap (A/B).
// Negative moves the left-anchored label rail LEFT (into the center gutter).
// If labels are colliding with the donut, move this toward 0 or positive.
export const CARD_STACK_LABELSTACK_OFFSETX_A = -68;
export const CARD_STACK_LABELSTACK_OFFSETX_B = -102;
export const CARD_STACK_LABELSTACK_OFFSETX_MOBILE_A = -60;
export const CARD_STACK_LABELSTACK_OFFSETX_MOBILE_B = -88;
// Card Stack screen-space framing.
// Positive X moves the stack right. Positive Y moves the stack upward.
export const CARD_STACK_FRAMENDCX_DESKTOP = 0.10;
export const CARD_STACK_FRAMENDCX_MOBILE = 0.18;
export const CARD_STACK_FRAMENDCY_DESKTOP = 0.18;
export const CARD_STACK_FRAMENDCY_MOBILE = 0.25;
// Card Stack label rail spacing.
export const CARD_STACK_LABEL_TOP_MARGIN_DESKTOP = 48;
export const CARD_STACK_LABEL_BOTTOM_MARGIN_DESKTOP = 18;
export const CARD_STACK_LABEL_TOP_MARGIN_MOBILE = 70;
export const CARD_STACK_LABEL_BOTTOM_MARGIN_MOBILE = 8;
export const CARD_STACK_LABEL_RAIL_PADDING_DESKTOP = 6;
export const CARD_STACK_LABEL_RAIL_PADDING_MOBILE = 0;
// Donut sizing knobs (tune these):
// Goal: make the donut hug the center canvas edges without fighting the camera fit.
export const DONUT_EDGE_HUG = true;
export const DONUT_EDGE_PAD_PX = 10; // smaller = bigger donut on screen
export const DONUT_EDGE_HUG_AXIS = "min";
// Donut geometry proportions (world-units). These affect thickness/shape, not screen-size when edge-hug is on.
export const DONUT_OUTER_RADIUS = 1.10;
export const DONUT_INNER_RADIUS = 0.56;
export const DONUT_THICKNESS = 0.20;
// Donut camera fit
export const DONUT_FIT_INCLUDE_FLOOR = false; // keep floor from shrinking the donut
// Floor size multipliers (relative to DONUT_OUTER_RADIUS)
export const DONUT_RIPPLE_RADIUS_MUL = 1.35;
export const DONUT_GLASS_DISC_MUL = 1.22;
// Ripple (floor warp) tuning
export const DONUT_RIPPLE_ENABLED = true;
export const DONUT_RIPPLE_INTENSITY = 1.15;
export const DONUT_RIPPLE_SPEED = 1.35;
export const DONUT_RIPPLE_FREQ_A = 14.5;
export const DONUT_RIPPLE_FREQ_B = 8.6;
export const DONUT_RIPPLE_BLUR = 0.62; // 0..1 (higher = softer glass)
export const DONUT_RIPPLE_HOLE = 0.30; // keep center clear
export const DONUT_RIPPLE_COLOR = "#6bd7ff";
export const DONUT_RIPPLE_AMP = 0.10; // world-units (vertex displacement strength)
// System Overview pane labels (shown at the top of each panel).
export const SYSTEM_OVERVIEW_LEFT_PANE_LABEL = "DOM Storage";
export const SYSTEM_OVERVIEW_CENTER_PANE_LABEL = "Main Code Storage";
export const SYSTEM_OVERVIEW_RIGHT_PANE_LABEL = "Card Stack Storage";
function rectFromEl(el) {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
}
export class SystemOverviewOverlayController {
    cfg;
    backdrop;
    root;
    header;
    body;
    left;
    center;
    right;
    leftMount;
    centerMount;
    rightMount;
    leftPaneLabel;
    centerPaneLabel;
    rightPaneLabel;
    domStack = null;
    donut = null;
    cardStack = null;
    perfMonitor = null;
    active = false;
    // “Visible” includes enter/exit animations. We keep this true during the close animation
    // so dependent systems (like the GIF badge dock) don’t jump mid-transition.
    showing = false;
    animEnterTimeout = null;
    animExitTimeout = null;
    deferredVisualsTimeout = null;
    deferredPerfTimeout = null;
    animatingOut = false;
    activationEpoch = 0;
    visualsReady = false;
    badgePulseAnim = null;
    lastMode = null;
    destroyed = false;
    pass66DomPresenterPaused = false;
    pass66DomPresenterPauseBound = (e) => { if (!isOfficialDOMPresenterPauseResumeEvent(e)) {
        reportBlockedDOMPresenterPauseResumeEvent('pause', e);
        return;
    } const d = getDOMPresenterPauseResumeDetail(e); if (getDOMPresenterEventOwner(e) === PASS66_SYSTEM_OVERVIEW_OWNER)
        this.setPass66DOMPresenterPaused(true, String(d.reason ?? 'pause-event')); };
    pass66DomPresenterResumeBound = (e) => { if (!isOfficialDOMPresenterPauseResumeEvent(e)) {
        reportBlockedDOMPresenterPauseResumeEvent('resume', e);
        return;
    } const d = getDOMPresenterPauseResumeDetail(e); if (getDOMPresenterEventOwner(e) === PASS66_SYSTEM_OVERVIEW_OWNER)
        this.setPass66DOMPresenterPaused(false, String(d.reason ?? 'resume-event')); };
    hoveredLabelId = null;
    hoveredZId = null;
    hoveredDonut = false;
    targetsCache = [];
    targetsDirty = true;
    pointerMoveRaf = null;
    lastPointerClientX = 0;
    lastPointerClientY = 0;
    wasRailVisible = null;
    railLockedByUs = false;
    // Runtime layout mode (A/B). Default falls back to build-time flag if no saved value.
    useBMode = false;
    MODE_LS_KEY = "jamos:systemOverview:layoutMode";
    // Secret (dev-only) reveal for the B-mode toggle button.
    // Default ship behavior: A mode is the only visible option until the user hovers "Overview" for >2s.
    modeBtnEl = null;
    overviewWordEl = null;
    overviewWrapEl = null;
    overviewHoverTimeout = null;
    bModeUnlockedSession = false;
    BMODE_UNLOCK_SESSION_KEY = "jamos:systemOverview:bModeUnlocked";
    BMODE_HOVER_REVEAL_MS = 2000;
    // Option B: single shared WebGL canvas for the whole body (viewports overlap via DOM layout).
    unifiedHost = null;
    unifiedRenderer = null;
    unifiedRaf = null;
    unifiedW = 0;
    unifiedH = 0;
    mobileLandscape = false;
    viewportResizeRaf = null;
    overviewLayoutKey = "";
    overviewResizeObserver = null;
    xrModeActive = isXRPresentationMode();
    unbindXRMode = null;
    constructor(cfg) {
        this.unbindXRMode = onXRPresentationModeChange((active) => this.handleXRModeChanged(active));
        this.cfg = cfg;
        this.ensureStyles();
        this.backdrop = document.createElement("div");
        this.backdrop.id = "system-overview-backdrop";
        this.backdrop.style.display = "none";
        this.backdrop.addEventListener("pointerdown", this.onBackdropDown, { passive: true });
        this.root = document.createElement("div");
        this.root.id = "system-overview-screen";
        this.root.setAttribute("aria-hidden", "true");
        this.root.style.display = "none";
        this.header = document.createElement("div");
        this.header.className = "so-header";
        this.header.innerHTML = `
      <div class="so-title"><span class="so-title-system">System</span> <span class="so-title-overview-wrap"><span class="so-title-overview">Overview</span></span></div>
      <button class="so-close" type="button" aria-label="Close System Overview" data-jamos-ui="1" data-tts="Close System Overview" data-a11y-shape="circle">
        <span class="so-close-glyph" aria-hidden="true">×</span>
      </button>
    `;
        const closeBtn = this.header.querySelector(".so-close");
        closeBtn?.addEventListener("click", this.exitToSettings);
        // Secret B-mode switch: hidden by default. Reveal only after hovering "Overview" for >2s.
        this.overviewWordEl = this.header.querySelector(".so-title-overview");
        this.overviewWrapEl = this.header.querySelector(".so-title-overview-wrap");
        if (this.overviewWrapEl) {
            try {
                this.overviewWrapEl.style.position = "relative";
                this.overviewWrapEl.style.display = "inline-block";
            }
            catch { }
        }
        this.bModeUnlockedSession = this.readBModeUnlockFromSession();
        if (this.bModeUnlockedSession)
            this.revealModeSwitch(false);
        this.overviewWordEl?.addEventListener("pointerenter", this.onOverviewHoverEnter, { passive: true });
        this.overviewWordEl?.addEventListener("pointerleave", this.onOverviewHoverLeave, { passive: true });
        this.body = document.createElement("div");
        this.body.className = "so-body";
        this.left = document.createElement("div");
        this.left.className = "so-col so-left";
        this.center = document.createElement("div");
        this.center.className = "so-col so-center";
        this.right = document.createElement("div");
        this.right.className = "so-col so-right";
        // Dedicated mount nodes ensure the renderers fill the entire column and never inherit accidental sizing.
        this.leftMount = document.createElement("div");
        this.leftMount.className = "so-mount";
        this.centerMount = document.createElement("div");
        this.centerMount.className = "so-mount";
        this.rightMount = document.createElement("div");
        this.rightMount.className = "so-mount";
        this.left.appendChild(this.leftMount);
        this.center.appendChild(this.centerMount);
        this.right.appendChild(this.rightMount);
        // Pane labels (visual-only). These sit above the canvases to clarify what each panel represents.
        this.leftPaneLabel = document.createElement("div");
        this.leftPaneLabel.className = "so-pane-label so-pane-label-left";
        this.leftPaneLabel.textContent = SYSTEM_OVERVIEW_LEFT_PANE_LABEL;
        this.leftPaneLabel.setAttribute("data-tts", `${SYSTEM_OVERVIEW_LEFT_PANE_LABEL} panel`);
        this.leftPaneLabel.setAttribute("data-a11y-shape", "pill");
        this.centerPaneLabel = document.createElement("div");
        this.centerPaneLabel.className = "so-pane-label so-pane-label-center";
        this.centerPaneLabel.textContent = SYSTEM_OVERVIEW_CENTER_PANE_LABEL;
        this.centerPaneLabel.setAttribute("data-tts", `${SYSTEM_OVERVIEW_CENTER_PANE_LABEL} panel`);
        this.centerPaneLabel.setAttribute("data-a11y-shape", "pill");
        this.rightPaneLabel = document.createElement("div");
        this.rightPaneLabel.className = "so-pane-label so-pane-label-right";
        this.rightPaneLabel.textContent = SYSTEM_OVERVIEW_RIGHT_PANE_LABEL;
        this.rightPaneLabel.setAttribute("data-tts", `${SYSTEM_OVERVIEW_RIGHT_PANE_LABEL} panel`);
        this.rightPaneLabel.setAttribute("data-a11y-shape", "pill");
        this.left.appendChild(this.leftPaneLabel);
        this.center.appendChild(this.centerPaneLabel);
        this.right.appendChild(this.rightPaneLabel);
        this.body.appendChild(this.left);
        this.body.appendChild(this.center);
        this.body.appendChild(this.right);
        this.root.appendChild(this.header);
        this.root.appendChild(this.body);
        // Delegated hover handling for pills; Z-items are pointer-events:none in the visuals,
        // so we handle them via pointermove + rect hit-testing.
        this.root.addEventListener("pointerover", this.onPointerOver, { passive: true });
        this.root.addEventListener("pointerout", this.onPointerOut, { passive: true });
        this.root.addEventListener("pointermove", this.onPointerMove, { passive: true });
        this.root.addEventListener("pointerleave", this.onRootLeave, { passive: true });
        // Donut ring focus highlight for UI hover.
        this.center.addEventListener("pointerover", this.onDonutOver, { passive: true });
        this.center.addEventListener("pointerout", this.onDonutOut, { passive: true });
        (this.cfg.uiRoot ?? document.body).appendChild(this.backdrop);
        (this.cfg.uiRoot ?? document.body).appendChild(this.root);
        window.addEventListener("resize", this.onViewportResize, { passive: true });
        try {
            window.addEventListener('jamos:dom-presenter-pause', this.pass66DomPresenterPauseBound);
        }
        catch { }
        try {
            window.addEventListener('jamos:dom-presenter-resume', this.pass66DomPresenterResumeBound);
        }
        catch { }
        window.visualViewport?.addEventListener("resize", this.onViewportResize, { passive: true });
        this.applyResponsiveLayout(true);
        this.overviewResizeObserver = new ResizeObserver(this.onViewportResize);
        this.overviewResizeObserver.observe(this.root);
        this.overviewResizeObserver.observe(this.body);
        this.syncBadgePlacementState();
    }
    releaseBrowserPresenterForImmersive(reason = 'immersive-entry') { this.setPass66DOMPresenterPaused(true, reason); }
    resumeBrowserPresenterAfterImmersive(reason = 'immersive-exit') { this.setPass66DOMPresenterPaused(false, reason); }
    setPass66DOMPresenterPaused(paused, reason = '') {
        if (this.pass66DomPresenterPaused === paused)
            return;
        this.pass66DomPresenterPaused = paused;
        if (paused) {
            try {
                if (this.pointerMoveRaf !== null)
                    cancelAnimationFrame(this.pointerMoveRaf);
            }
            catch { }
            this.pointerMoveRaf = null;
            try {
                if (this.viewportResizeRaf !== null)
                    cancelAnimationFrame(this.viewportResizeRaf);
            }
            catch { }
            this.viewportResizeRaf = null;
            try {
                if (this.unifiedRaf !== null)
                    cancelAnimationFrame(this.unifiedRaf);
            }
            catch { }
            this.unifiedRaf = null;
            try {
                this.perfMonitor?.releaseBrowserPresenterForImmersive?.(reason);
            }
            catch { }
            try {
                this.domStack?.releaseBrowserPresenterForImmersive?.(reason);
            }
            catch { }
            try {
                this.donut?.releaseBrowserPresenterForImmersive?.(reason);
            }
            catch { }
            try {
                this.cardStack?.releaseBrowserPresenterForImmersive?.(reason);
            }
            catch { }
            try {
                this.root.setAttribute('data-jamos-pass66-paused', 'true');
                this.backdrop.setAttribute('data-jamos-pass66-paused', 'true');
            }
            catch { }
            try {
                console.debug('[DOMPresenterPause] SystemOverviewOverlayController canceled RAF', { reason });
            }
            catch { }
        }
        else if (!pass66SystemOverviewPaused()) {
            try {
                this.root.removeAttribute('data-jamos-pass66-paused');
                this.backdrop.removeAttribute('data-jamos-pass66-paused');
            }
            catch { }
            try {
                this.perfMonitor?.resumeBrowserPresenterAfterImmersive?.(reason);
            }
            catch { }
            try {
                this.domStack?.resumeBrowserPresenterAfterImmersive?.(reason);
            }
            catch { }
            try {
                this.donut?.resumeBrowserPresenterAfterImmersive?.(reason);
            }
            catch { }
            try {
                this.cardStack?.resumeBrowserPresenterAfterImmersive?.(reason);
            }
            catch { }
            if (this.isActive() && this.useBMode && this.unifiedRaf === null)
                this.unifiedTick();
        }
    }
    destroy() {
        if (this.destroyed)
            return;
        this.unbindXRMode?.();
        this.unbindXRMode = null;
        this.destroyed = true;
        try {
            window.removeEventListener('jamos:dom-presenter-pause', this.pass66DomPresenterPauseBound);
        }
        catch { }
        try {
            window.removeEventListener('jamos:dom-presenter-resume', this.pass66DomPresenterResumeBound);
        }
        catch { }
        // Hard stop: cancel any pending animations/timers, then tear down immediately.
        try {
            this.clearAnimTimers();
        }
        catch { }
        try {
            this.finishDeactivate(true);
        }
        catch { }
        try {
            this.perfMonitor?.destroy();
        }
        catch { }
        this.perfMonitor = null;
        const EL = (fn) => fn;
        try {
            this.backdrop.removeEventListener("pointerdown", EL(this.onBackdropDown));
        }
        catch { }
        try {
            this.root.removeEventListener("pointerover", EL(this.onPointerOver));
        }
        catch { }
        try {
            this.root.removeEventListener("pointerout", EL(this.onPointerOut));
        }
        catch { }
        try {
            this.root.removeEventListener("pointermove", EL(this.onPointerMove));
        }
        catch { }
        try {
            this.root.removeEventListener("pointerleave", EL(this.onRootLeave));
        }
        catch { }
        try {
            this.center.removeEventListener("pointerover", EL(this.onDonutOver));
        }
        catch { }
        try {
            this.center.removeEventListener("pointerout", EL(this.onDonutOut));
        }
        catch { }
        try {
            if (this.pointerMoveRaf !== null)
                cancelAnimationFrame(this.pointerMoveRaf);
        }
        catch { }
        this.pointerMoveRaf = null;
        try {
            this.overviewResizeObserver?.disconnect();
            window.removeEventListener("resize", this.onViewportResize);
        }
        catch { }
        try {
            window.visualViewport?.removeEventListener("resize", this.onViewportResize);
        }
        catch { }
        try {
            if (this.viewportResizeRaf !== null)
                cancelAnimationFrame(this.viewportResizeRaf);
        }
        catch { }
        this.viewportResizeRaf = null;
        this.showing = false;
        this.syncBadgePlacementState();
        try {
            this.backdrop.remove();
        }
        catch { }
        try {
            this.root.remove();
        }
        catch { }
    }
    isLandscapeMobile() {
        const vv = window.visualViewport;
        const w = Math.round(vv?.width ?? window.innerWidth);
        const h = Math.round(vv?.height ?? window.innerHeight);
        const coarse = window.matchMedia?.("(pointer: coarse)").matches ??
            ("ontouchstart" in window);
        const uaMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(navigator.userAgent || "");
        const touchPoints = Math.max(0, navigator.maxTouchPoints || 0);
        const landscape = w > h;
        const shortSide = Math.min(w, h);
        const longSide = Math.max(w, h);
        // Important: DevTools can flip `(pointer: coarse)` when the touch toggle changes.
        // We also key off mobile UA / touch-capable devices so the mobile System Overview
        // layout stays stable in landscape even when touch emulation is disabled.
        return landscape && shortSide <= 720 && longSide <= 1400 && (uaMobile || touchPoints > 0 || coarse);
    }
    onViewportResize = () => {
        if (this.pass66DomPresenterPaused || pass66SystemOverviewPaused())
            return;
        if (this.viewportResizeRaf !== null)
            return;
        this.viewportResizeRaf = window.requestAnimationFrame(() => {
            this.viewportResizeRaf = null;
            this.applyResponsiveLayout();
        });
    };
    syncBadgePlacementState() {
        const body = document.body;
        if (!body)
            return;
        const active = this.showing && !this.destroyed;
        body.classList.toggle("so-system-overview-open", active);
        body.classList.toggle("so-system-overview-mobile", active && this.mobileLandscape);
        body.classList.toggle("so-system-overview-desktop", active && !this.mobileLandscape);
    }
    applyResponsiveLayout(force = false) {
        const handheld = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "") || navigator.maxTouchPoints > 0;
        const layout = resolveSystemOverviewLayout({width: this.root.clientWidth || window.innerWidth,
            height: this.root.clientHeight || window.innerHeight, bodyHeight: this.body.clientHeight || undefined,
            paneWidth: this.left.clientWidth || undefined, surface: this.cfg.layoutSurface ?? (handheld ? "handheld" : "desktop")});
        switch (force || layout.key + ":" + this.body.clientHeight !== this.overviewLayoutKey) {
            case false: return;
        }
        this.overviewLayoutKey = layout.key + ":" + this.body.clientHeight;
        this.root.dataset.soProfile = layout.profile;
        Object.entries({"--so-label-width": layout.labelWidth, "--so-font": layout.font,
            "--so-number": layout.number, "--so-donut-font": layout.donutFont,
            "--so-donut-small-width": layout.donutSmallWidth, "--so-donut-width": layout.donutWidth, "--so-card-row": layout.row, "--so-card-width": layout.cardWidth, "--so-card-font": layout.cardFont, "--so-donut-value": layout.donutValue}).forEach(([key, value]) => this.root.style.setProperty(key, value + "px"));
        this.overviewLayout = layout;
        const mobile = layout.profile === "landscape";
        this.mobileLandscape = mobile;
        this.root.classList.toggle("so-mobile", mobile);
        this.syncBadgePlacementState();
        const dom = this.domStack;
        if (dom?.cfg) {
            dom.cfg.overviewFitBounds=layout.profile === "portrait" ? "layers" : "stack";
            dom.lines.forEach(line=>{line.frustumCulled=false;});
            dom.applyOverviewSpacing(layout.domGap);
            dom.cfg.overviewSlots=layout.domSlots;
            dom.cfg.overviewElbowFraction=layout.domElbow;
            dom.cfg.overviewLabelWidth=layout.labelWidth;
            dom.cfg.overviewViewWidth=layout.domViewWidth;
            dom.cfg.overviewViewHeight=layout.domViewHeight;
            dom.cfg.overviewFrameNdcX=layout.domFrameX;
            dom.cfg.fitPadding = layout.domPadding;
            dom.cfg.overviewRailFraction = layout.domRail;
            dom.cfg.fitBiasX = 0;
            dom.cfg.fitBiasY = 0;
            try {
                dom.resize?.();
            }
            catch { }
        }
        const donut = this.donut;
        if (donut?.cfg) {
            donut.cfg.edgePadPx = layout.donutEdge;
            donut.cfg.stackScale = layout.donutScale;
            donut.cfg.overviewViewHeight=layout.donutViewHeight;
            donut.cfg.fitBiasY = mobile ? -0.035 : 0.00;
            try {
                donut.resize?.();
                donut.applyOverviewLabelLayout(layout.donutSlots);
            }
            catch { }
        }
        const card = this.cardStack;
        if (card?.cfg) {
            card.cfg.overviewFitBounds=layout.profile === "portrait" ? "layers" : "stack";
            card.applyOverviewPresentation(layout);
            card.cfg.overviewElbowFraction=layout.cardElbow;
            card.applyOverviewSpacing(layout.cardGap);
            card.lines.forEach(line=>{line.frustumCulled=false;});
            card.cfg.overviewLabelWidth=layout.cardWidth;
            card.cfg.overviewZRight=1;
            card.cfg.overviewViewWidth=layout.cardViewWidth;
            card.cfg.overviewViewHeight=layout.cardViewHeight;
            card.cfg.fitPadding = layout.cardPadding;
            card.cfg.overviewRailFraction = layout.cardRail;
            card.cfg.labelRailAnchorToFrameEdge = false;
            card.cfg.fitBiasY = mobile ? -0.035 : 0.00;
            card.cfg.frameNdcX = layout.cardFrameX;
            card.cfg.frameNdcY = 0;
            card.cfg.labelRailTopMarginPx = layout.top;
            card.cfg.labelRailBottomMarginPx = layout.bottom;
            card.cfg.labelRailPaddingPx = 0;
            card.cfg.labelRailClampToViewport = true;
            card.cfg.labelRailUniformBlend = 1.0;
            card.cfg.connectorStrokeWidthPx = mobile ? 1.35 : 2;
            card.cfg.connectorDotRadiusPx = mobile ? 2.5 : 4;
            card.cfg.labelStackOffsetX = mobile
                ? (this.useBMode ? CARD_STACK_LABELSTACK_OFFSETX_MOBILE_B : CARD_STACK_LABELSTACK_OFFSETX_MOBILE_A)
                : (this.useBMode ? CARD_STACK_LABELSTACK_OFFSETX_B : CARD_STACK_LABELSTACK_OFFSETX_A);
            try {
                card.resize?.();
            }
            catch { }
        }
        this.targetsDirty = true;
    }
    isActive() {
        return this.showing && !this.destroyed;
    }
    update() {
        if (this.destroyed)
            return;
        if (this.xrModeActive) {
            this.destroy();
            return;
        }
        const route = this.cfg.getRoute();
        const hashPath = String(window.location.hash ?? "")
            .replace(/^#\/?/, "")
            .replace(/^\//, "")
            .trim();
        const shouldBeActive = route === "settings" && hashPath.startsWith("settings/system-overview");
        if (!shouldBeActive) {
            if (this.active)
                this.deactivate();
            return;
        }
        if (isSystemOverviewRouteSuppressed()) {
            if (this.active)
                this.deactivate();
            try {
                const current = String(window.location.hash ?? "").replace(/^#/, "");
                if (/^\/?settings\/system-overview(?:\/|$)/.test(current))
                    window.location.hash = "#/settings";
            }
            catch { }
            return;
        }
        if (!this.active)
            this.activate();
        else {
            // Dev/HMR support: if you flip the build-time flag and there is no saved preference, reflect it live.
            // Note: B-mode changes are ignored until the secret toggle has been revealed this session.
            this.bModeUnlockedSession = this.readBModeUnlockFromSession();
            const saved = this.bModeUnlockedSession ? this.readLayoutModeFromStorage() : null;
            const desired = this.bModeUnlockedSession
                ? ((saved !== null) ? saved : SYSTEM_OVERVIEW_USE_SINGLE_CANVAS)
                : false;
            if (this.lastMode !== null && this.lastMode !== desired) {
                this.lastMode = desired;
                this.setLayoutMode(desired, false);
            }
        }
    }
    getHoverTargets() {
        if (!this.isActive())
            return [];
        if (this.targetsDirty)
            this.refreshTargets();
        return this.targetsCache.slice();
    }
    setDonutHover(index) {
        const api = this.donut;
        try {
            api?.setForcedHover?.(index);
        }
        catch { }
    }
    /* ────────────────────────────────────────────────────────────────────── */
    /* Internals                                                              */
    /* ────────────────────────────────────────────────────────────────────── */
    onModeToggle = (_e) => {
        // Toggle A/B layout at runtime. Only available after the secret reveal.
        if (!this.bModeUnlockedSession)
            return;
        this.setLayoutMode(!this.useBMode, true);
    };
    readLayoutModeFromStorage() {
        try {
            const v = String(localStorage.getItem(this.MODE_LS_KEY) ?? "").toUpperCase().trim();
            if (v === "A")
                return false;
            if (v === "B")
                return true;
            return null;
        }
        catch {
            return null;
        }
    }
    writeLayoutModeToStorage(isB) {
        try {
            localStorage.setItem(this.MODE_LS_KEY, isB ? "B" : "A");
        }
        catch { }
    }
    readBModeUnlockFromSession() {
        try {
            return sessionStorage.getItem(this.BMODE_UNLOCK_SESSION_KEY) === "1";
        }
        catch {
            return false;
        }
    }
    writeBModeUnlockToSession(v) {
        try {
            if (v)
                sessionStorage.setItem(this.BMODE_UNLOCK_SESSION_KEY, "1");
            else
                sessionStorage.removeItem(this.BMODE_UNLOCK_SESSION_KEY);
        }
        catch { }
    }
    clearOverviewRevealTimer() {
        if (this.overviewHoverTimeout === null)
            return;
        try {
            window.clearTimeout(this.overviewHoverTimeout);
        }
        catch { }
        this.overviewHoverTimeout = null;
    }
    onOverviewHoverEnter = (_e) => {
        if (this.bModeUnlockedSession)
            return;
        this.clearOverviewRevealTimer();
        this.overviewHoverTimeout = window.setTimeout(() => {
            this.overviewHoverTimeout = null;
            this.revealModeSwitch(true);
        }, this.BMODE_HOVER_REVEAL_MS);
    };
    onOverviewHoverLeave = (_e) => {
        this.clearOverviewRevealTimer();
    };
    ensureModeButton() {
        if (this.modeBtnEl && this.modeBtnEl.isConnected)
            return this.modeBtnEl;
        if (!this.overviewWrapEl)
            return null;
        const btn = document.createElement("button");
        btn.className = "so-mode";
        btn.type = "button";
        btn.setAttribute("aria-label", "Toggle layout mode");
        btn.setAttribute("data-tts", "Toggle layout mode");
        btn.setAttribute("data-a11y-shape", "pill");
        // Place it beside the word "Overview" without affecting layout.
        try {
            btn.style.position = "absolute";
            btn.style.left = "calc(100% + 10px)";
            btn.style.top = "50%";
            btn.style.transform = "translateY(-50%) translateX(-6px) translateZ(0)";
            btn.style.opacity = "0";
            btn.style.pointerEvents = "none";
            btn.style.willChange = "opacity, transform";
            btn.style.transition = "opacity 260ms ease, transform 260ms ease";
        }
        catch { }
        btn.addEventListener("click", this.onModeToggle);
        this.overviewWrapEl.appendChild(btn);
        this.modeBtnEl = btn;
        // Ensure label text reflects current mode.
        this.applyModeToDOM();
        return btn;
    }
    revealModeSwitch(animate) {
        // If we're not unlocked yet, unlock for this session.
        if (!this.bModeUnlockedSession) {
            this.bModeUnlockedSession = true;
            this.writeBModeUnlockToSession(true);
        }
        const btn = this.ensureModeButton();
        if (!btn)
            return;
        if (!animate) {
            try {
                btn.style.opacity = "1";
                btn.style.transform = "translateY(-50%) translateX(0px) translateZ(0)";
                btn.style.pointerEvents = "auto";
            }
            catch { }
            return;
        }
        // Fade/slide in.
        try {
            btn.style.opacity = "0";
            btn.style.transform = "translateY(-50%) translateX(-6px) translateZ(0)";
            btn.style.pointerEvents = "none";
        }
        catch { }
        requestAnimationFrame(() => {
            try {
                btn.style.opacity = "1";
                btn.style.transform = "translateY(-50%) translateX(0px) translateZ(0)";
            }
            catch { }
        });
        window.setTimeout(() => {
            try {
                btn.style.pointerEvents = "auto";
            }
            catch { }
        }, 280);
    }
    applyModeToDOM() {
        this.root.classList.toggle("so-bmode", this.useBMode);
        try {
            const m = this.root.querySelector(".so-mode");
            if (m)
                m.textContent = this.useBMode ? "B MODE" : "A MODE";
        }
        catch { }
    }
    setLayoutMode(isB, persist) {
        if (this.useBMode === isB)
            return;
        this.useBMode = isB;
        if (persist)
            this.writeLayoutModeToStorage(isB);
        if (!this.isActive()) {
            this.applyModeToDOM();
            return;
        }
        this.applyModeToDOM();
        // Avoid paying the B-mode compositor cost until visuals actually exist.
        if (!this.visualsReady) {
            this.targetsDirty = true;
            return;
        }
        // Switch rendering strategy for B mode.
        if (this.useBMode)
            this.enableUnifiedCanvas();
        else
            this.disableUnifiedCanvas();
        // Update per-mode label overlap without recreating visuals.
        // (CardStackStorage stores this in cfg; mutating is safe because tick() reads it every frame.)
        try {
            const cs = this.cardStack;
            if (cs && cs.cfg)
                cs.cfg.labelStackOffsetX = this.mobileLandscape
                    ? (isB ? CARD_STACK_LABELSTACK_OFFSETX_MOBILE_B : CARD_STACK_LABELSTACK_OFFSETX_MOBILE_A)
                    : (isB ? CARD_STACK_LABELSTACK_OFFSETX_B : CARD_STACK_LABELSTACK_OFFSETX_A);
        }
        catch { }
        this.applyResponsiveLayout(true);
        // Refresh hover targets (DOM layers may reorder in B mode overlap).
        this.targetsDirty = true;
        try {
            this.refreshTargets();
        }
        catch { }
    }
    enableUnifiedCanvas() {
        // Only relevant while active.
        if (!this.isActive())
            return;
        // Create the shared host + renderer once.
        if (!this.unifiedHost) {
            const host = document.createElement("div");
            host.className = "so-unified-webgl";
            host.style.position = "absolute";
            host.style.inset = "0";
            host.style.pointerEvents = "none";
            host.style.zIndex = "0";
            // Put it behind the columns (columns remain transparent in B mode).
            // It lives inside .so-body so viewport rects are computed in that space.
            try {
                this.body.prepend(host);
            }
            catch {
                this.body.appendChild(host);
            }
            const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            r.setPixelRatio(Math.min(2, (window.devicePixelRatio || 1)));
            r.setClearColor(0x000000, 0);
            r.autoClear = false;
            host.appendChild(r.domElement);
            r.domElement.style.width = "100%";
            r.domElement.style.height = "100%";
            r.domElement.style.display = "block";
            this.unifiedHost = host;
            this.unifiedRenderer = r;
            this.unifiedW = 0;
            this.unifiedH = 0;
        }
        // Tell visuals to stop drawing their own WebGL canvases (CSS2D stays).
        try {
            this.domStack?.setExternalWebGLRender?.(true);
        }
        catch { }
        try {
            this.donut?.setExternalWebGLRender?.(true);
        }
        catch { }
        try {
            this.cardStack?.setExternalWebGLRender?.(true);
        }
        catch { }
        // Start controller-driven composite render loop.
        if (this.unifiedRaf === null)
            this.unifiedTick();
    }
    disableUnifiedCanvas() {
        // Restore per-visual WebGL canvases.
        try {
            this.domStack?.setExternalWebGLRender?.(false);
        }
        catch { }
        try {
            this.donut?.setExternalWebGLRender?.(false);
        }
        catch { }
        try {
            this.cardStack?.setExternalWebGLRender?.(false);
        }
        catch { }
        if (this.unifiedRaf !== null) {
            try {
                cancelAnimationFrame(this.unifiedRaf);
            }
            catch { }
            this.unifiedRaf = null;
        }
        if (this.unifiedRenderer) {
            try {
                this.unifiedRenderer.dispose();
            }
            catch { }
        }
        this.unifiedRenderer = null;
        if (this.unifiedHost) {
            try {
                this.unifiedHost.remove();
            }
            catch { }
        }
        this.unifiedHost = null;
        this.unifiedW = 0;
        this.unifiedH = 0;
    }
    getViewportFor(el, bodyRect) {
        const r = el.getBoundingClientRect();
        const x = Math.round(r.left - bodyRect.left);
        const y = Math.round(bodyRect.bottom - r.bottom); // bottom-left origin for WebGL viewport
        const w = Math.max(1, Math.round(r.width));
        const h = Math.max(1, Math.round(r.height));
        return { x, y, w, h };
    }
    unifiedTick = () => {
        if (this.pass66DomPresenterPaused || pass66SystemOverviewPaused()) {
            this.unifiedRaf = null;
            return;
        }
        this.unifiedRaf = requestAnimationFrame(this.unifiedTick);
        if (!this.isActive() || !this.useBMode)
            return;
        const renderer = this.unifiedRenderer;
        if (!renderer)
            return;
        const bodyRect = this.body.getBoundingClientRect();
        const cssW = Math.max(1, Math.round(bodyRect.width));
        const cssH = Math.max(1, Math.round(bodyRect.height));
        if (cssW !== this.unifiedW || cssH !== this.unifiedH) {
            this.unifiedW = cssW;
            this.unifiedH = cssH;
            try {
                renderer.setSize(cssW, cssH, false);
            }
            catch { }
        }
        // Clear whole shared canvas once (transparent).
        try {
            renderer.setScissorTest(false);
            renderer.clear(true, true, true);
            renderer.setScissorTest(true);
        }
        catch { }
        // Viewports derived from DOM layout. In B mode, columns overlap via negative margins,
        // so these rects overlap naturally. Draw order defines which one "wins" in overlaps.
        const vpCenterRaw = this.getViewportFor(this.center, bodyRect);
        const vpLeftRaw = this.getViewportFor(this.left, bodyRect);
        const vpRightRaw = this.getViewportFor(this.right, bodyRect);
        // In B mode we intentionally allow viewports to overlap. Additionally, we add a small
        // overscan region so 3D content can draw past the pane edges (still clamped to the body).
        const clampVp = (vp) => {
            const x0 = THREE.MathUtils.clamp(vp.x, 0, Math.max(0, cssW - 1));
            const y0 = THREE.MathUtils.clamp(vp.y, 0, Math.max(0, cssH - 1));
            const x1 = THREE.MathUtils.clamp(vp.x + vp.w, x0 + 1, cssW);
            const y1 = THREE.MathUtils.clamp(vp.y + vp.h, y0 + 1, cssH);
            return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
        };
        const expandVp = (vp, padL, padR, padB, padT) => clampVp({ x: vp.x - padL, y: vp.y - padB, w: vp.w + padL + padR, h: vp.h + padB + padT });
        const padX = this.overviewLayout?.overscan ?? SYSTEM_OVERVIEW_BMODE_OVERSCAN_X_PX;
        const padY = this.overviewLayout?.overscan ?? SYSTEM_OVERVIEW_BMODE_OVERSCAN_Y_PX;
        // Center stays tight; side panes get overscan toward the center so they can overlap cleanly.
        const vpCenter = clampVp(vpCenterRaw);
        const vpLeft = expandVp(vpLeftRaw, 0, padX, padY, padY);
        const vpRight = expandVp(vpRightRaw, padX, 0, padY, padY);
        // Render order: center first, then side stacks on top (matches mock).
        const draw = (v, vp) => {
            const scene = v?.getScene?.();
            const camera = v?.getCamera?.();
            if (!scene || !camera)
                return;
            // Ensure camera matches the actual viewport we’re rendering into (important when overscanning).
            try {
                if (typeof camera.aspect === "number" && typeof camera.updateProjectionMatrix === "function") {
                    camera.aspect = vp.w / Math.max(1, vp.h);
                    camera.updateProjectionMatrix();
                }
            }
            catch { }
            try {
                renderer.setViewport(vp.x, vp.y, vp.w, vp.h);
                renderer.setScissor(vp.x, vp.y, vp.w, vp.h);
                renderer.clearDepth();
                renderer.render(scene, camera);
            }
            catch { }
        };
        draw(this.donut, vpCenter);
        draw(this.domStack, vpLeft);
        draw(this.cardStack, vpRight);
    };
    clearDeferredSetupTimers() {
        try {
            if (this.deferredVisualsTimeout !== null)
                window.clearTimeout(this.deferredVisualsTimeout);
        }
        catch { }
        this.deferredVisualsTimeout = null;
        try {
            if (this.deferredPerfTimeout !== null)
                window.clearTimeout(this.deferredPerfTimeout);
        }
        catch { }
        this.deferredPerfTimeout = null;
    }
    beginDeferredEntryWork(epoch) {
        this.clearDeferredSetupTimers();
        this.deferredPerfTimeout = window.setTimeout(() => {
            this.deferredPerfTimeout = null;
            if (this.destroyed || !this.active || this.animatingOut)
                return;
            if (this.activationEpoch !== epoch)
                return;
            this.ensurePerformanceMonitor();
        }, SYSTEM_OVERVIEW_PERF_MONITOR_DELAY_MS);
        this.deferredVisualsTimeout = window.setTimeout(() => {
            this.deferredVisualsTimeout = null;
            if (this.destroyed || !this.active || this.animatingOut)
                return;
            if (this.activationEpoch !== epoch)
                return;
            this.instantiateVisuals();
            if (this.useBMode)
                this.enableUnifiedCanvas();
            else
                this.disableUnifiedCanvas();
            this.visualsReady = true;
            this.targetsDirty = true;
            try {
                this.refreshTargets();
            }
            catch { }
            requestAnimationFrame(() => {
                if (this.destroyed || !this.active || this.animatingOut)
                    return;
                if (this.activationEpoch !== epoch)
                    return;
                try {
                    this.root.classList.add("so-visuals-ready");
                }
                catch { }
            });
        }, SYSTEM_OVERVIEW_VISUAL_MOUNT_DELAY_MS);
    }
    ensurePerformanceMonitor() {
        // Mount + start the header performance widget (top-center pill).
        // Safe to call repeatedly; it will reuse the existing instance.
        try {
            const headerEl = this.header;
            if (!headerEl)
                return;
            if (!this.perfMonitor)
                this.perfMonitor = new SystemPerformanceMonitor({ title: "System Performance" });
            const closeBtn = this.header.querySelector(".so-close") ?? null;
            this.perfMonitor.mount(headerEl, closeBtn);
            this.perfMonitor.start();
            const perfEl = this.header.querySelector(".so-perf");
            if (perfEl) {
                perfEl.setAttribute("data-tts", "System Performance");
                perfEl.setAttribute("data-a11y-shape", "pill");
            }
            this.targetsDirty = true;
            try {
                this.refreshTargets();
            }
            catch { }
        }
        catch { }
    }
    activate() {
        if (this.xrModeActive)
            return;
        this.active = true;
        this.showing = true;
        this.animatingOut = false;
        this.activationEpoch++;
        this.visualsReady = false;
        // Make visible immediately, then run the staged “window zoom” entry animation.
        this.backdrop.style.display = "block";
        this.root.style.display = "grid";
        this.root.setAttribute("aria-hidden", "false");
        this.root.style.pointerEvents = "auto";
        this.syncBadgePlacementState();
        try {
            window.dispatchEvent(new CustomEvent("jamos:settings-panel-open", { detail: { open: true, type: "system-overview" } }));
        }
        catch { }
        this.clearAnimTimers();
        this.clearDeferredSetupTimers();
        try {
            this.backdrop.classList.remove("so-exit", "so-enter");
            this.root.classList.remove("so-exit", "so-enter", "so-visuals-ready");
            // Keep .so-open on during entry; the keyframe animation will override it while running.
            this.backdrop.classList.add("so-open");
            this.root.classList.add("so-open");
        }
        catch { }
        // Force layout so the animation reliably triggers even on rapid re-open.
        try {
            void this.root.offsetWidth;
        }
        catch { }
        // Kick the enter keyframes.
        try {
            this.backdrop.classList.add("so-enter");
            this.root.classList.add("so-enter");
        }
        catch { }
        // PS2-ish blur pulse on the center JAM OS GIF badge.
        this.pulseBadgeBlur(true);
        // After the keyframe finishes, drop the .so-enter class and remain in .so-open.
        this.animEnterTimeout = window.setTimeout(() => {
            this.animEnterTimeout = null;
            try {
                this.backdrop.classList.remove("so-enter");
                this.root.classList.remove("so-enter");
                this.backdrop.classList.add("so-open");
                this.root.classList.add("so-open");
            }
            catch { }
        }, SYSTEM_OVERVIEW_WINDOW_ENTER_MS);
        // Apply runtime mode (A/B).
        // Ship default: A mode always, unless the B-mode toggle has been revealed (this session).
        this.bModeUnlockedSession = this.readBModeUnlockFromSession();
        if (this.bModeUnlockedSession)
            this.revealModeSwitch(false);
        const saved = this.bModeUnlockedSession ? this.readLayoutModeFromStorage() : null;
        this.useBMode = this.bModeUnlockedSession
            ? ((saved !== null) ? saved : SYSTEM_OVERVIEW_USE_SINGLE_CANVAS)
            : false;
        this.applyModeToDOM();
        this.lastMode = this.useBMode;
        // lock/hide the rail while we're in the entered view
        const rail = this.cfg.getRail();
        if (rail) {
            try {
                this.wasRailVisible = rail.object3d?.visible ?? null;
                rail.object3d.visible = false;
            }
            catch { }
            try {
                rail.setInputLocked(true);
                this.railLockedByUs = true;
            }
            catch { }
        }
        // Defer heavier setup until the shell animation is underway.
        this.beginDeferredEntryWork(this.activationEpoch);
    }
    handleXRModeChanged(active) {
        this.xrModeActive = active;
        if (active) {
            this.destroy();
            return;
        }
    }
    deactivate() {
        // If we’re already closing, don’t stack exit timers.
        if (this.animatingOut)
            return;
        // Cancel any pending secret reveal timer.
        this.clearOverviewRevealTimer();
        this.clearDeferredSetupTimers();
        this.active = false;
        this.showing = true; // stays true until the exit animation finishes
        this.animatingOut = true;
        // Prevent interaction during the close animation.
        try {
            this.root.style.pointerEvents = "none";
        }
        catch { }
        // PS2-ish blur pulse on the center JAM OS GIF badge.
        this.pulseBadgeBlur(false);
        // Kick exit keyframes.
        try {
            this.backdrop.classList.remove("so-enter");
            this.root.classList.remove("so-enter", "so-visuals-ready");
            this.backdrop.classList.add("so-exit");
            this.root.classList.add("so-exit");
        }
        catch { }
        // Wait for the animation to finish before tearing down visuals (so the canvases
        // don’t “pop off” mid-zoom).
        this.clearAnimTimers(false); // keep enter timer cleared, but we’re setting our own exit timer
        this.animExitTimeout = window.setTimeout(() => {
            this.animExitTimeout = null;
            this.finishDeactivate(false);
        }, SYSTEM_OVERVIEW_WINDOW_EXIT_MS);
    }
    clearAnimTimers(clearExit = true) {
        try {
            if (this.animEnterTimeout !== null)
                window.clearTimeout(this.animEnterTimeout);
        }
        catch { }
        this.animEnterTimeout = null;
        if (clearExit) {
            try {
                if (this.animExitTimeout !== null)
                    window.clearTimeout(this.animExitTimeout);
            }
            catch { }
            this.animExitTimeout = null;
        }
        this.clearDeferredSetupTimers();
    }
    finishDeactivate(immediate) {
        // If we became active again while a timer was pending, do nothing.
        if (!immediate && this.active) {
            this.animatingOut = false;
            return;
        }
        // Clear hover state immediately so A11Y/agent hover doesn’t get “stuck”.
        try {
            this.clearHover("systemOverviewLabel", this.hoveredLabelId);
        }
        catch { }
        try {
            this.clearHover("systemOverviewLabel", "so:perf:pill");
        }
        catch { }
        try {
            this.clearHover("systemOverviewZ", this.hoveredZId);
        }
        catch { }
        try {
            this.clearHover("systemOverviewDonut", "so:donut:ring");
        }
        catch { }
        this.hoveredLabelId = null;
        this.hoveredZId = null;
        this.hoveredDonut = false;
        this.targetsCache = [];
        this.targetsDirty = true;
        // Stop shared canvas compositor (if active) before tearing down visuals.
        try {
            this.disableUnifiedCanvas();
        }
        catch { }
        // Fully destroy the performance monitor so its DOM + RAF cannot leave behind a stale target.
        try {
            this.perfMonitor?.stop();
        }
        catch { }
        try {
            this.perfMonitor?.destroy();
        }
        catch { }
        this.perfMonitor = null;
        // Now destroy visuals so the close animation keeps rendering until it completes.
        try {
            this.destroyVisuals();
        }
        catch { }
        // unlock/show rail
        const rail = this.cfg.getRail();
        if (rail) {
            try {
                if (this.wasRailVisible !== null)
                    rail.object3d.visible = this.wasRailVisible;
                else
                    rail.object3d.visible = true;
            }
            catch { }
            try {
                if (this.railLockedByUs)
                    rail.setInputLocked(false);
            }
            catch { }
        }
        this.wasRailVisible = null;
        this.railLockedByUs = false;
        // Reset animation classes.
        try {
            this.backdrop.classList.remove("so-enter", "so-exit", "so-open");
            this.root.classList.remove("so-enter", "so-exit", "so-open", "so-visuals-ready");
            this.root.classList.remove("so-bmode");
        }
        catch { }
        // Hide.
        try {
            this.backdrop.style.display = "none";
        }
        catch { }
        try {
            this.root.style.display = "none";
        }
        catch { }
        try {
            this.root.setAttribute("aria-hidden", "true");
        }
        catch { }
        try {
            this.root.style.pointerEvents = "auto";
        }
        catch { }
        this.showing = false;
        this.animatingOut = false;
        try {
            window.dispatchEvent(new CustomEvent("jamos:settings-panel-open", { detail: { open: false, type: "system-overview" } }));
        }
        catch { }
        this.visualsReady = false;
        this.lastMode = null;
        this.syncBadgePlacementState();
    }
    pulseBadgeBlur(entering) {
        const el = document.getElementById("badge-gif");
        if (!el)
            return;
        try {
            this.badgePulseAnim?.cancel();
        }
        catch { }
        this.badgePulseAnim = null;
        const dur = SYSTEM_OVERVIEW_LOGO_BLUR_MS;
        // Keep it lightweight: only animate opacity + filter so we don’t fight inline transforms set by main.ts.
        const keyframes = entering
            ? [
                { opacity: 0.55, filter: "blur(14px) brightness(1.4) contrast(1.1) saturate(1.25)" },
                { opacity: 1.0, filter: "blur(0px)  brightness(1)   contrast(1)   saturate(1)" },
            ]
            : [
                { opacity: 1.0, filter: "blur(0px)  brightness(1)   contrast(1)   saturate(1)" },
                { opacity: 0.75, filter: "blur(12px) brightness(1.5) contrast(1.1) saturate(1.25)" },
                { opacity: 1.0, filter: "blur(0px)  brightness(1)   contrast(1)   saturate(1)" },
            ];
        try {
            const anim = el.animate(keyframes, {
                duration: dur,
                easing: entering ? "cubic-bezier(0.22, 1, 0.36, 1)" : "cubic-bezier(0.4, 0, 0.2, 1)",
                fill: "none",
            });
            this.badgePulseAnim = anim;
        }
        catch {
            // Fallback: do a minimal blur flash without WAAPI.
            try {
                el.style.filter = "blur(10px) brightness(1.4) contrast(1.1) saturate(1.25)";
                window.setTimeout(() => { try {
                    el.style.filter = "";
                }
                catch { } }, Math.max(120, Math.round(dur * 0.65)));
            }
            catch { }
        }
    }
    instantiateVisuals() {
        if (this.domStack || this.donut || this.cardStack)
            return;
        this.leftMount.innerHTML = "";
        this.centerMount.innerHTML = "";
        this.rightMount.innerHTML = "";
        // If the feature flag is ON, we collapse to a single panel layout (still three canvases for now).
        // True “single renderer / single scene” requires refactoring the visuals to share a WebGLRenderer.
        // Visuals always mount into the dedicated mount nodes. Option B's "single-canvas" behavior
        // is handled by the shared compositor (enableUnifiedCanvas), not by DOM-wrapping columns.
        const leftHost = this.leftMount;
        const centerHost = this.centerMount;
        const rightHost = this.rightMount;
        const mobile = this.isLandscapeMobile();
        // Ensure all columns remain present. B-mode overlap is CSS-driven.
        this.left.style.display = "";
        this.right.style.display = "";
        const domCfg = {
            container: leftHost,
            mirrored: false,
            labelSide: "right",
            showZGuides: true,
            labelTextEnabled: true,
            // keep everything inside the panel at any aspect ratio
            fitToView: true,
            fitPadding: mobile ? 1.38 : 1.10,
            fitBiasX: mobile ? 0.04 : 0.22,
            fitBiasY: mobile ? -0.03 : 0.00,
        };
        this.domStack = new DomStackStorage(domCfg);
        const donutCfg = {
            container: centerHost,
            enableHover: true,
            fitToView: true,
            // Edge-hug fit (dynamic padding)
            edgeHug: DONUT_EDGE_HUG,
            edgePadPx: mobile ? 28 : DONUT_EDGE_PAD_PX,
            edgeHugAxis: DONUT_EDGE_HUG_AXIS,
            fitIncludeFloor: DONUT_FIT_INCLUDE_FLOOR,
            rippleRadiusMul: DONUT_RIPPLE_RADIUS_MUL,
            glassDiscMul: DONUT_GLASS_DISC_MUL,
            // Geometry proportions
            outerRadius: DONUT_OUTER_RADIUS,
            innerRadius: DONUT_INNER_RADIUS,
            thickness: DONUT_THICKNESS,
            rippleEnabled: DONUT_RIPPLE_ENABLED,
            rippleIntensity: DONUT_RIPPLE_INTENSITY,
            rippleSpeed: DONUT_RIPPLE_SPEED,
            rippleFreqA: DONUT_RIPPLE_FREQ_A,
            rippleFreqB: DONUT_RIPPLE_FREQ_B,
            rippleBlur: DONUT_RIPPLE_BLUR,
            rippleHole: DONUT_RIPPLE_HOLE,
            rippleColor: DONUT_RIPPLE_COLOR,
            rippleAmp: DONUT_RIPPLE_AMP,
            fitBiasY: mobile ? -0.035 : 0.00,
            sliceGapDeg: 3.0,
            sliceRadialOffset: 0.045,
            useBoxyTorus: true,
            torusLikeMinDeg: 18,
            labelsEnabled: true,
            centerLabel: "JAMOS",
            slices: [
                // NOTE: display values are your copy; weights are tuned for the mock's visual proportions.
                { label: "TypeScript", value: 70, valueText: "70%", color: "#2f79ff", weight: 50 },
                { label: "Three.js", value: 38, valueText: "38%", subText: "(of bundle)", color: "#ffd22a", weight: 30 },
                { label: "Shaders", value: 10, valueText: "10%", color: "#ff8a2a", weight: 8 },
                { label: "HTML", value: 8, valueText: "8%", color: "#ff2a6a", weight: 6 },
                { label: "CSS", value: 6, valueText: "6%", color: "#2effd8", weight: 3 },
                { label: "JSON", value: 6, valueText: "6%", color: "#b82aff", weight: 3 },
            ],
        };
        this.donut = new MainCodeStorageDonut(donutCfg);
        const cardCfg = {
            container: rightHost,
            mirrored: true,
            labelSide: "left",
            zSide: "right",
            labelTextEnabled: true,
            // A mode: use SVG connectors so the node lines can bleed past the rounded frame edge into the center gap.
            // B mode: keep WebGL connectors (the unified canvas is already seamless).
            connectorMode: this.useBMode ? "webgl" : "svg",
            connectorStrokeWidthPx: mobile ? 1.2 : 2,
            connectorDotRadiusPx: mobile ? 2.25 : 4,
            // Option B: let labels/lines overlap pane seams (unified-screen illusion).
            allowOverflow: true,
            labelPointerEvents: "auto",
            overlayZIndex: 6,
            pillMaxWidth: "none",
            // Keep the mock label rail behavior.
            labelRailMode: "screenRail",
            // Leave X default unless you want more bleed:
            // labelRailNdcX: -0.92,
            labelRailUniformBlend: 1.0,
            labelRailClampToViewport: true,
            labelRailTopMarginPx: mobile ? CARD_STACK_LABEL_TOP_MARGIN_MOBILE : CARD_STACK_LABEL_TOP_MARGIN_DESKTOP,
            labelRailBottomMarginPx: mobile ? CARD_STACK_LABEL_BOTTOM_MARGIN_MOBILE : CARD_STACK_LABEL_BOTTOM_MARGIN_DESKTOP,
            labelRailPaddingPx: mobile ? CARD_STACK_LABEL_RAIL_PADDING_MOBILE : CARD_STACK_LABEL_RAIL_PADDING_DESKTOP,
            // Anchor the rail to the projected stack frame edge so it tracks framing changes.
            labelRailAnchorToFrameEdge: true,
            labelRailAnchorEdge: "left",
            // Pull labels into the center gutter so they overlap the seam like the DOM stack.
            labelStackOffsetX: mobile
                ? (this.useBMode ? CARD_STACK_LABELSTACK_OFFSETX_MOBILE_B : CARD_STACK_LABELSTACK_OFFSETX_MOBILE_A)
                : (this.useBMode ? CARD_STACK_LABELSTACK_OFFSETX_B : CARD_STACK_LABELSTACK_OFFSETX_A),
            // Correct pivot: rotate around exploded stack center like the mock.
            centerPivot: true,
            // Framing: pull camera back (your screenshot was too close).
            fitToView: true,
            fitIncludeUiPads: false,
            fitPadding: mobile ? 1.78 : 1.36,
            fitBiasX: 0.00,
            fitBiasY: mobile ? -0.035 : 0.00,
            frameNdcX: mobile ? CARD_STACK_FRAMENDCX_MOBILE : CARD_STACK_FRAMENDCX_DESKTOP,
            frameNdcY: mobile ? CARD_STACK_FRAMENDCY_MOBILE : CARD_STACK_FRAMENDCY_DESKTOP,
            cameraFov: 34,
        };
        this.cardStack = new CardStackStorage(cardCfg);
        this.applyResponsiveLayout(true);
        try {
            this.domStack?.enter?.();
        }
        catch { }
        try {
            this.donut?.enter?.();
        }
        catch { }
        try {
            this.cardStack?.enter?.();
        }
        catch { }
    }
    destroyVisuals() {
        const safeDestroy = (v) => {
            const o = v;
            try {
                o?.exit?.();
            }
            catch { }
            try {
                o?.destroy?.();
            }
            catch { }
        };
        safeDestroy(this.domStack);
        safeDestroy(this.donut);
        safeDestroy(this.cardStack);
        this.domStack = null;
        this.donut = null;
        this.cardStack = null;
        try {
            this.leftMount.innerHTML = "";
        }
        catch { }
        try {
            this.centerMount.innerHTML = "";
        }
        catch { }
        try {
            this.rightMount.innerHTML = "";
        }
        catch { }
    }
    ensureStyles() {
        const id = "system-overview-enter-view-styles";
        if (document.getElementById(id))
            return;
        const el = document.createElement("style");
        el.id = id;
        el.textContent = `
#system-overview-backdrop{
  position: fixed;
  inset: 0;
  z-index: 8998;
  background: radial-gradient(1200px 700px at 50% 30%, rgba(0,180,255,0.16), rgba(0,0,0,0.78));
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  opacity: 0;
  will-change: opacity;
}

/* Backdrop “fade in/out” */
#system-overview-backdrop.so-open{ opacity: 1; }
#system-overview-backdrop.so-enter{ animation: soBackdropIn ${SYSTEM_OVERVIEW_BACKDROP_ENTER_MS}ms ease-out forwards; }
#system-overview-backdrop.so-exit{  animation: soBackdropOut ${SYSTEM_OVERVIEW_BACKDROP_EXIT_MS}ms ease-in forwards; }

@keyframes soBackdropIn{
  from{ opacity: 0; }
  to  { opacity: 1; }
}
@keyframes soBackdropOut{
  from{ opacity: 1; }
  to  { opacity: 0; }
}

:root{
  --soBadgeLiftDesktopPx: ${SYSTEM_OVERVIEW_BADGE_LIFT_PX_DESKTOP}px;
  --soBadgeLiftMobilePx: ${SYSTEM_OVERVIEW_BADGE_LIFT_PX_MOBILE}px;
}
body.so-system-overview-open.so-system-overview-desktop #badge-gif{
  translate: 0 var(--soBadgeLiftDesktopPx);
  transition: translate 240ms cubic-bezier(0.22, 1, 0.36, 1);
}
body.so-system-overview-open.so-system-overview-mobile #badge-gif{
  translate: 0 var(--soBadgeLiftMobilePx);
  transition: translate 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

#system-overview-screen{
  position: fixed;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%) scale(0.92);
  width: min(1520px, 94vw);
  height: min(820px, 74vh);
  z-index: 8999;
  display: grid;
  grid-template-rows: auto 1fr;
  border-radius: 28px;
  border: 2px solid rgba(140,220,255,0.18);
  background: rgba(0, 10, 22, 0.40);
  box-shadow: 0 20px 90px rgba(0,0,0,0.58);
  overflow: hidden;
  contain: layout paint style;

  /* Apple-ish “window zoom” baseline */
  opacity: 0;
  filter: blur(14px);
  will-change: transform, opacity, filter;
}

/* Stable “open” state (after enter animation completes) */
#system-overview-screen.so-open{
  opacity: 1;
  transform: translate(-50%, -50%) scale(1);
  filter: blur(0px);
}

/* Entry / Exit */
#system-overview-screen.so-enter{
  animation: soWindowIn ${SYSTEM_OVERVIEW_WINDOW_ENTER_MS}ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
#system-overview-screen.so-exit{
  animation: soWindowOut ${SYSTEM_OVERVIEW_WINDOW_EXIT_MS}ms cubic-bezier(0.4, 0, 0.2, 1) forwards;
}

@keyframes soWindowIn{
  0%   { opacity: 0; transform: translate(-50%, -50%) scale(0.92);  filter: blur(16px); }
  62%  { opacity: 1; transform: translate(-50%, -50%) scale(1.018); filter: blur(0px);  }
  100% { opacity: 1; transform: translate(-50%, -50%) scale(1);     filter: blur(0px);  }
}
@keyframes soWindowOut{
  0%   { opacity: 1; transform: translate(-50%, -50%) scale(1);     filter: blur(0px);  }
  100% { opacity: 0; transform: translate(-50%, -50%) scale(0.92);  filter: blur(14px); }
}

/* Subtle “content pop” inside the window */
#system-overview-screen .so-header,
#system-overview-screen .so-body{
  opacity: 0;
  transform: translateY(12px);
  will-change: transform, opacity;
}
#system-overview-screen.so-open .so-header{
  opacity: 1;
  transform: translateY(0);
  transition: opacity 260ms ease 70ms, transform 460ms cubic-bezier(0.22, 1, 0.36, 1) 70ms;
}
#system-overview-screen.so-open .so-body{
  opacity: 1;
  transform: translateY(0);
  transition: opacity 260ms ease 130ms, transform 520ms cubic-bezier(0.22, 1, 0.36, 1) 130ms;
}


#system-overview-screen .so-header{
  position: relative;
  display:flex;
  align-items:center;
  justify-content:space-between;
  padding: 16px 18px;
  border-bottom: 1px solid rgba(255,255,255,0.10);
  background: linear-gradient(to bottom, rgba(10,22,40,0.72), rgba(10,22,40,0.28));
}

/* System Performance widget placement override (so it can coexist with the centered GIF badge) */
#system-overview-screen .so-header{ --soPerfTop: 36%; }
#system-overview-screen .so-perf{ top: var(--soPerfTop); }

#system-overview-screen .so-title{
  font: 900 clamp(18px, 1.8vw, 26px)/1.1 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
  letter-spacing: 0.2px;
  color: rgba(255,255,255,0.92);
  text-shadow: 0 0 22px rgba(60,180,255,0.35);
}
#system-overview-screen .so-close{
  appearance:none;
  width: 40px;
  height: 40px;
  min-width: 40px;
  min-height: 40px;
  display:inline-flex;
  align-items:center;
  justify-content:center;
  padding: 0;
  flex: 0 0 auto;
  position: relative;
  z-index: 3;
  border-radius: 999px;
  border: 2px solid rgba(255,255,255,0.14);
  background: rgba(0,0,0,0.22);
  color: rgba(255,255,255,0.92);
  cursor: pointer;
  box-shadow: 0 0 24px rgba(0,0,0,0.40);
}
#system-overview-screen .so-close:hover{ filter: brightness(1.06); }
#system-overview-screen .so-close:active{ transform: translateY(1px); }
#system-overview-screen .so-close-glyph{
  display:block;
  font: 900 24px/1 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
  transform: translateY(-1px);
}

#system-overview-screen .so-body{
  width: 100%;
  height: 100%;
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1.35fr 1fr;
  gap: 22px;
  padding: 18px 18px 20px;
  box-sizing: border-box;
}

#system-overview-screen .so-col{
  position: relative;
  min-width: 0;
  min-height: 0;
  border-radius: 22px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(0, 0, 0, 0.10);
  overflow: visible;
  opacity: 0;
  transform: translateY(18px) scale(0.988);
  will-change: transform, opacity;
}
#system-overview-screen.so-open .so-left{
  opacity: 1;
  transform: translateY(0) scale(1);
  transition: opacity 220ms ease 150ms, transform 520ms cubic-bezier(0.22, 1, 0.36, 1) 150ms;
}
#system-overview-screen.so-open .so-center{
  opacity: 1;
  transform: translateY(0) scale(1);
  transition: opacity 240ms ease 210ms, transform 560ms cubic-bezier(0.22, 1, 0.36, 1) 210ms;
}
#system-overview-screen.so-open .so-right{
  opacity: 1;
  transform: translateY(0) scale(1);
  transition: opacity 220ms ease 270ms, transform 520ms cubic-bezier(0.22, 1, 0.36, 1) 270ms;
}

#system-overview-screen .so-center{
  /* Keep the donut clipped to the rounded panel in A mode. */
  overflow: hidden;
  z-index: 1;
}
#system-overview-screen .so-left{ z-index: 3; }
#system-overview-screen .so-right{ z-index: 3; }

#system-overview-screen .so-pane-label{
  position: absolute;
  left: 50%;
  top: 12px;
  z-index: 5;
  pointer-events: none;
  padding: 6px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255,255,255,0.12);
  background: rgba(0,0,0,0.22);
  color: rgba(255,255,255,0.86);
  font: 900 12px/1 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
  letter-spacing: 0.35px;
  text-transform: uppercase;
  text-shadow: 0 0 18px rgba(60,180,255,0.30);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  opacity: 0;
  transform: translate(-50%, 8px) scale(0.98);
  filter: blur(6px);
  will-change: transform, opacity, filter;
}
#system-overview-screen.so-open .so-pane-label{
  opacity: 1;
  transform: translate(-50%, 0) scale(1);
  filter: blur(0px);
  transition: opacity 220ms ease 230ms, transform 460ms cubic-bezier(0.22, 1, 0.36, 1) 230ms, filter 260ms ease 230ms;
}

#system-overview-screen .so-mode{
  appearance:none;
  cursor:pointer;
  display:inline-flex;
  align-items:center;
  justify-content:center;
  margin-left: 10px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255,255,255,0.14);
  background: rgba(0,0,0,0.20);
  color: rgba(255,255,255,0.82);
  font: 800 12px/1 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
  letter-spacing: 0.3px;
}

#system-overview-screen .so-body.single{
  grid-template-columns: 1fr;
  gap: 0;
  padding: 18px 18px 20px;
}
#system-overview-screen .so-body.single .so-left,
#system-overview-screen .so-body.single .so-right{
  display:none;
}
#system-overview-screen .so-body.single .so-center{
  grid-column: 1 / -1;
}

#system-overview-screen .so-mount{
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0.001;
  transform: scale(0.986);
  transform-origin: 50% 50%;
  filter: blur(12px) saturate(1.05);
  will-change: transform, opacity, filter;
}
#system-overview-screen.so-visuals-ready .so-mount{
  opacity: 1;
  transform: scale(1);
  filter: blur(0px) saturate(1);
  transition: opacity 360ms ease, transform 520ms cubic-bezier(0.22, 1, 0.36, 1), filter 360ms ease;
}

#system-overview-screen .so-unified-webgl{
  position:absolute;
  inset:0;
  z-index:0;
  pointer-events:none;
  opacity: 0.001;
  transform: scale(0.988);
  filter: blur(10px);
  will-change: transform, opacity, filter;
}
#system-overview-screen.so-visuals-ready .so-unified-webgl{
  opacity: 1;
  transform: scale(1);
  filter: blur(0px);
  transition: opacity 360ms ease, transform 520ms cubic-bezier(0.22, 1, 0.36, 1), filter 360ms ease;
}
#system-overview-screen .so-unified-webgl canvas{
  display:block;
  width:100% !important;
  height:100% !important;
}

/* Make sure mounted canvases actually fill their cell */
#system-overview-screen canvas{
  display:block;
  width: 100% !important;
  height: 100% !important;
}

/* B MODE (single canvas): remove per-column “cards” and allow overlap so it reads like one unified scene */
#system-overview-screen.so-bmode{
  /* keep the rounded frame, but remove paint containment so overlaps composite cleanly */
  contain: none;
}

#system-overview-screen.so-bmode .so-body{
  grid-template-columns: 1.25fr 1.5fr 1.25fr;
  gap: ${SYSTEM_OVERVIEW_BMODE_GAP_PX}px;
  padding: 14px 14px 16px;
  overflow: visible;
  --soOverlapPx: ${SYSTEM_OVERVIEW_BMODE_OVERLAP_PX}px;
}
#system-overview-screen.so-bmode .so-col{
  border: none;
  background: transparent;
  box-shadow: none;
  overflow: visible;
  border-radius: 0;
}
#system-overview-screen.so-bmode .so-center{ z-index: 1; }
#system-overview-screen.so-bmode .so-left{ z-index: 3; margin-right: calc(var(--soOverlapPx) * -1); }

#system-overview-screen.so-mobile{
  width: min(calc(100vw - 2px), 1280px);
  height: min(calc(100svh - 2px), calc(100vh - 2px));
  border-radius: 16px;
}
#system-overview-screen.so-mobile .so-title-system{
  display: none;
}
#system-overview-screen.so-mobile .so-header{
  --soPerfTop: 50%;
  min-height: 40px;
  padding: 4px 8px;
}
#system-overview-screen.so-mobile .so-title{
  font: 900 clamp(11px, 2.0vw, 14px)/1.0 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
}
#system-overview-screen.so-mobile .so-close{
  width: 28px;
  height: 28px;
  min-width: 28px;
  min-height: 28px;
  border-width: 1.5px;
}
#system-overview-screen.so-mobile .so-close-glyph{
  font-size: 18px;
}
#system-overview-screen.so-mobile .so-perf{
  top: var(--soPerfTop);
  zoom: 0.78;
  scale: 0.78;
  transform-origin: center center;
  max-width: min(40vw, 280px);
}
#system-overview-screen.so-mobile .so-perf,
#system-overview-screen.so-mobile .so-perf *{
  line-height: 1;
}
#system-overview-screen.so-mobile .so-body{
  grid-template-columns: 0.92fr 1.10fr 0.92fr;
  gap: 5px;
  padding: 8px 7px 8px;
}
#system-overview-screen.so-mobile .so-col{
  border-radius: 14px;
}
#system-overview-screen.so-mobile .so-pane-label{
  left: 50%;
  top: 5px;
  padding: 4px 6px;
  font: 900 8px/1 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
  letter-spacing: 0.14px;
}
#system-overview-screen.so-mobile.so-bmode .so-body{
  grid-template-columns: 1.00fr 1.08fr 1.00fr;
  gap: 0;
  padding: 6px 5px 7px;
  --soOverlapPx: 62px;
}

`;
        document.head.appendChild(el);
    }
    pickSmallestTarget(targets, clientX, clientY) {
        let best = null;
        let bestArea = Number.POSITIVE_INFINITY;
        for (const t of targets) {
            const r = t.el.getBoundingClientRect();
            if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom)
                continue;
            const area = Math.max(1, r.width * r.height);
            if (!best || area < bestArea) {
                best = t;
                bestArea = area;
            }
        }
        return best;
    }
    getDonutFocusRect() {
        const donutAny = this.donut;
        const canvasEl = donutAny?.renderer?.domElement;
        const canvasRect = (canvasEl && typeof canvasEl.getBoundingClientRect === "function")
            ? rectFromEl(canvasEl)
            : rectFromEl(this.centerMount);
        const centerEl = this.root.querySelector(".jamos-donut-center-slot, .jamos-donut-center-underlay, .jamos-donut-center");
        let cx = canvasRect.x + canvasRect.w * 0.5;
        let cy = canvasRect.y + canvasRect.h * 0.5;
        if (centerEl) {
            const cr = centerEl.getBoundingClientRect();
            cx = cr.left + cr.width * 0.5;
            cy = cr.top + cr.height * 0.5;
        }
        const edgePadPx = Math.max(0, Number(donutAny?.cfg?.edgePadPx) || DONUT_EDGE_PAD_PX);
        const fitBiasX = Number(donutAny?.cfg?.fitBiasX) || 0;
        const fitBiasY = Number(donutAny?.cfg?.fitBiasY) || 0;
        const baseSize = Math.max(0, Math.min(canvasRect.w, canvasRect.h) - edgePadPx * 2);
        const size = Math.max(0, baseSize * 1.015);
        cx += fitBiasX * canvasRect.w * 0.5;
        cy -= fitBiasY * canvasRect.h * 0.5;
        return { x: cx - size * 0.5, y: cy - size * 0.5, w: size, h: size };
    }
    formatPercentSpeech(value) {
        if (typeof value === "number" && Number.isFinite(value)) {
            return `${value} percent`;
        }
        const raw = String(value ?? "").trim();
        if (!raw)
            return "";
        const pct = raw.match(/^(-?\d+(?:\.\d+)?)\s*%$/);
        if (pct)
            return `${pct[1]} percent`;
        const num = raw.match(/^(-?\d+(?:\.\d+)?)$/);
        if (num)
            return `${num[1]} percent`;
        return raw;
    }
    formatLayerValueSpeech(layerLabel, valueText, valueKind = "z index") {
        const label = String(layerLabel ?? "").replace(/\s+/g, " ").trim();
        const value = String(valueText ?? "").replace(/\s+/g, " ").trim();
        if (label && value)
            return `${label}, ${valueKind} ${value}`;
        return label || value;
    }
    getLiveCardLabelSpeech(pill) {
        if (!pill)
            return "";
        const n = String(pill.dataset.layerNumber ?? pill.querySelector(".n")?.textContent ?? "")
            .replace(/\s+/g, " ")
            .trim();
        const fullLabel = String(pill.dataset.layerLabel ?? "")
            .replace(/\s+/g, " ")
            .trim();
        const typedLabel = String(pill.querySelector(".t")?.textContent ?? "")
            .replace(/\s+/g, " ")
            .trim();
        const label = fullLabel || typedLabel;
        if (n && label)
            return `${n}. ${label}`;
        return label || n;
    }
    getSystemOverviewLabelText(target) {
        if (target.kind === "donutSlice") {
            const label = String(target.label ?? "").trim();
            const value = this.formatPercentSpeech(target.value);
            if (label && value)
                return `${label} ${value}`;
            return label || value;
        }
        if (target.kind === "perfPill") {
            return String(target.el.textContent ?? target.label ?? "System Performance").replace(/\s+/g, " ").trim() || "System Performance";
        }
        if (target.kind === "cardLabel") {
            return this.getLiveCardLabelSpeech(target.el);
        }
        return String(target.el.textContent ?? target.label ?? "").replace(/\s+/g, " ").trim();
    }
    refreshTargets() {
        if (!this.isActive()) {
            this.targetsCache = [];
            this.targetsDirty = true;
            return;
        }
        const out = [];
        const domPills = Array.from(this.root.querySelectorAll(".domstack-pill"));
        const domZ = Array.from(this.root.querySelectorAll(".domstack-z-item"));
        const cardPills = Array.from(this.root.querySelectorAll(".cardstack-pill"));
        const cardZ = Array.from(this.root.querySelectorAll(".cardstack-z"));
        const donutLabelEls = Array.from(this.root.querySelectorAll(".jamos-donut-slice-label"));
        const perfPillEl = this.header.querySelector(".so-perf");
        domPills.forEach((el, i) => {
            const id = `so:dom:label:${i}`;
            el.dataset.soId = id;
            el.dataset.soKind = "domLabel";
            el.dataset.soIdx = String(i);
            out.push({ kind: "domLabel", id, el, label: (el.textContent ?? "").trim() });
        });
        domZ.forEach((el, i) => {
            const id = `so:dom:z:${i}`;
            el.dataset.soId = id;
            el.dataset.soKind = "domZ";
            el.dataset.soIdx = String(i);
            const pillLabel = (domPills[i]?.textContent ?? "").trim();
            const valueText = (el.textContent ?? "").trim();
            out.push({
                kind: "domZ",
                id,
                el,
                valueText,
                label: this.formatLayerValueSpeech(pillLabel, valueText, "z index"),
            });
        });
        cardPills.forEach((el, i) => {
            const id = `so:card:label:${i}`;
            el.dataset.soId = id;
            el.dataset.soKind = "cardLabel";
            el.dataset.soIdx = String(i);
            out.push({
                kind: "cardLabel",
                id,
                el,
                label: this.getLiveCardLabelSpeech(el),
            });
        });
        cardZ.forEach((el, i) => {
            const id = `so:card:z:${i}`;
            el.dataset.soId = id;
            el.dataset.soKind = "cardZ";
            el.dataset.soIdx = String(i);
            const pillSpeech = this.getLiveCardLabelSpeech(cardPills[i] ?? null);
            const valueText = String(el.dataset.valueText ?? el.textContent ?? "").replace(/\s+/g, " ").trim();
            out.push({
                kind: "cardZ",
                id,
                el,
                valueText,
                label: this.formatLayerValueSpeech(pillSpeech, valueText, "layer depth"),
            });
        });
        if (perfPillEl) {
            const id = "so:perf:pill";
            perfPillEl.dataset.soId = id;
            perfPillEl.dataset.soKind = "perfPill";
            const perfLabel = String(perfPillEl.textContent ?? "System Performance").replace(/\s+/g, " ").trim() || "System Performance";
            out.push({ kind: "perfPill", id, el: perfPillEl, label: perfLabel });
        }
        // Donut focus target (circle highlight)
        const donutEl = this.center;
        out.push({ kind: "donut", id: "so:donut:ring", el: donutEl });
        // Donut slice targets for deterministic agent speech + UI hit-testing.
        try {
            const api = this.donut;
            const slices = api?.getSlices?.() ?? [];
            if (donutLabelEls.length > 0) {
                donutLabelEls.forEach((el, i) => {
                    const s = slices[i];
                    const id = `so:donut:slice:${i}`;
                    el.dataset.soId = id;
                    el.dataset.soKind = "donutSlice";
                    el.dataset.soIdx = String(i);
                    const k = el.querySelector(".k")?.textContent ?? "";
                    const v = el.querySelector(".v")?.textContent ?? "";
                    out.push({
                        kind: "donutSlice",
                        id,
                        idx: i,
                        label: String(s?.label ?? k ?? el.textContent ?? `Slice ${i}`).trim(),
                        value: (typeof s?.value === "number")
                            ? s.value
                            : String(s?.value ?? v ?? "").trim(),
                        el,
                    });
                });
            }
            else {
                for (let i = 0; i < slices.length; i++) {
                    const s = slices[i];
                    const id = `so:donut:slice:${i}`;
                    out.push({
                        kind: "donutSlice",
                        id,
                        idx: i,
                        label: String(s?.label ?? `Slice ${i}`).trim(),
                        value: (typeof s?.value === "number") ? s.value : String(s?.value ?? "").trim(),
                        el: donutEl,
                    });
                }
            }
        }
        catch { }
        this.targetsCache = out;
        this.targetsDirty = false;
    }
    dispatchHover(slot, action, id, r, shape, text = "", context = "ui", priority = 210, silent = false) {
        try {
            window.dispatchEvent(new CustomEvent("a11y:manual-hover", {
                detail: { action, slot, id, rect: r, shape, text, context, priority, silent },
            }));
        }
        catch { }
    }
    clearHover(slot, id) {
        if (!id)
            return;
        try {
            window.dispatchEvent(new CustomEvent("a11y:manual-hover", { detail: { action: "leave", slot, id, context: "ui" } }));
        }
        catch { }
    }
    onPointerOver = (e) => {
        if (!this.isActive())
            return;
        const t = e.target;
        if (!t)
            return;
        const pill = t.closest(".domstack-pill, .cardstack-pill");
        if (!pill)
            return;
        const kind = (pill.dataset.soKind ?? "");
        if (kind !== "domLabel" && kind !== "cardLabel")
            return;
        const id = pill.dataset.soId ?? "";
        if (!id)
            return;
        if (this.hoveredLabelId && this.hoveredLabelId !== id) {
            this.clearHover("systemOverviewLabel", this.hoveredLabelId);
            this.hoveredLabelId = null;
        }
        this.hoveredLabelId = id;
        const r = rectFromEl(pill);
        const label = kind === "cardLabel"
            ? this.getLiveCardLabelSpeech(pill)
            : String(pill.textContent ?? "").replace(/\s+/g, " ").trim();
        this.dispatchHover("systemOverviewLabel", "enter", id, r, "pill", label, "ui", 212, false);
    };
    onPointerOut = (e) => {
        if (!this.isActive())
            return;
        const t = e.target;
        if (!t)
            return;
        const pill = t.closest(".domstack-pill, .cardstack-pill");
        if (!pill)
            return;
        const id = pill.dataset.soId ?? "";
        if (this.hoveredLabelId === id) {
            this.clearHover("systemOverviewLabel", this.hoveredLabelId);
            this.hoveredLabelId = null;
        }
    };
    onDonutOver = (_e) => {
        if (!this.isActive())
            return;
        if (this.hoveredDonut)
            return;
        this.hoveredDonut = true;
        const r = this.getDonutFocusRect();
        this.dispatchHover("systemOverviewDonut", "enter", "so:donut:ring", r, "circle", "Main Code Storage", "ui", 211, false);
    };
    onDonutOut = (_e) => {
        if (!this.isActive())
            return;
        if (!this.hoveredDonut)
            return;
        this.hoveredDonut = false;
        this.clearHover("systemOverviewDonut", "so:donut:ring");
    };
    onRootLeave = (_e) => {
        if (this.hoveredLabelId) {
            this.clearHover("systemOverviewLabel", this.hoveredLabelId);
            this.hoveredLabelId = null;
        }
        if (this.hoveredZId) {
            this.clearHover("systemOverviewZ", this.hoveredZId);
            this.hoveredZId = null;
        }
        if (this.hoveredDonut) {
            this.hoveredDonut = false;
            this.clearHover("systemOverviewDonut", "so:donut:ring");
        }
    };
    onPointerMove = (e) => {
        if (this.pass66DomPresenterPaused || pass66SystemOverviewPaused())
            return;
        if (!this.isActive())
            return;
        this.lastPointerClientX = e.clientX;
        this.lastPointerClientY = e.clientY;
        if (this.pointerMoveRaf !== null)
            return;
        this.pointerMoveRaf = requestAnimationFrame(() => {
            if (this.pass66DomPresenterPaused || pass66SystemOverviewPaused()) {
                this.pointerMoveRaf = null;
                return;
            }
            this.pointerMoveRaf = null;
            this.applyLabelHoverFromPointer(this.lastPointerClientX, this.lastPointerClientY);
            this.applyZHoverFromPointer(this.lastPointerClientX, this.lastPointerClientY);
        });
    };
    applyLabelHoverFromPointer(clientX, clientY) {
        if (!this.isActive())
            return;
        if (this.targetsDirty)
            this.refreshTargets();
        const labelTargets = this.targetsCache.filter((t) => t.kind === "domLabel" || t.kind === "cardLabel" || t.kind === "donutSlice" || t.kind === "perfPill");
        const best = this.pickSmallestTarget(labelTargets, clientX, clientY);
        if (!best) {
            if (this.hoveredLabelId) {
                this.clearHover("systemOverviewLabel", this.hoveredLabelId);
                this.hoveredLabelId = null;
            }
            return;
        }
        const rr = rectFromEl(best.el);
        const label = this.getSystemOverviewLabelText(best);
        const shape = (best.kind === "donutSlice") ? "rect" : "pill";
        const priority = (best.kind === "donutSlice") ? 214 : (best.kind === "perfPill" ? 215 : 212);
        if (this.hoveredLabelId !== best.id) {
            if (this.hoveredLabelId)
                this.clearHover("systemOverviewLabel", this.hoveredLabelId);
            this.hoveredLabelId = best.id;
            this.dispatchHover("systemOverviewLabel", "enter", best.id, rr, shape, label, "ui", priority, false);
            return;
        }
        this.dispatchHover("systemOverviewLabel", "move", best.id, rr, shape, label, "ui", priority, true);
    }
    applyZHoverFromPointer(clientX, clientY) {
        if (!this.isActive())
            return;
        if (this.targetsDirty)
            this.refreshTargets();
        const zTargets = this.targetsCache.filter((t) => t.kind === "domZ" || t.kind === "cardZ");
        const best = this.pickSmallestTarget(zTargets, clientX, clientY);
        if (!best) {
            if (this.hoveredZId) {
                this.clearHover("systemOverviewZ", this.hoveredZId);
                this.hoveredZId = null;
            }
            return;
        }
        if (this.hoveredZId !== best.id) {
            if (this.hoveredZId)
                this.clearHover("systemOverviewZ", this.hoveredZId);
            this.hoveredZId = best.id;
            const rr = rectFromEl(best.el);
            const label = String(best.label ?? best.el.textContent ?? "").trim();
            this.dispatchHover("systemOverviewZ", "enter", best.id, rr, "pill", label, "ui", 213, false);
            return;
        }
        // Move update
        if (this.hoveredZId) {
            const rr = rectFromEl(best.el);
            const label = String(best.label ?? best.el.textContent ?? "").trim();
            this.dispatchHover("systemOverviewZ", "move", best.id, rr, "pill", label, "ui", 213, true);
        }
    }
    onBackdropDown = (_e) => {
        // click outside = exit
        this.exitToSettings();
    };
    exitToSettings = () => {
        if (this.destroyed)
            return;
        try {
            this.clearOverviewRevealTimer();
        }
        catch { }
        const now = (typeof performance !== "undefined" && typeof performance.now === "function")
            ? performance.now()
            : Date.now();
        const suppressUntil = now + Math.max(420, SYSTEM_OVERVIEW_WINDOW_EXIT_MS + 120);
        try {
            window[JAMOS_SUPPRESS_SYSTEM_OVERVIEW_UNTIL_KEY] = suppressUntil;
        }
        catch { }
        try {
            const current = String(window.location.hash ?? "");
            if (current !== "#/settings") {
                window.location.hash = "#/settings";
            }
            else {
                window.dispatchEvent(new HashChangeEvent("hashchange"));
            }
        }
        catch {
            try {
                history.replaceState(null, "", "#/settings");
                window.dispatchEvent(new HashChangeEvent("hashchange"));
            }
            catch { }
        }
        if (this.active) {
            try {
                this.deactivate();
            }
            catch { }
        }
        window.setTimeout(() => {
            try {
                const hashPath = String(window.location.hash ?? "")
                    .replace(/^#\/?/, "")
                    .replace(/^\//, "")
                    .trim();
                if (hashPath.startsWith("settings/system-overview")) {
                    try {
                        history.replaceState(null, "", "#/settings");
                    }
                    catch { }
                    try {
                        window.dispatchEvent(new HashChangeEvent("hashchange"));
                    }
                    catch { }
                }
            }
            catch { }
        }, 32);
    };
}
