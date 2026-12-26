import { ZenithExpanderCore } from "./ZenithExpanderCore.js";
import { applyXRDomVisibility, isXRPresentationMode, onXRPresentationModeChange } from "./XRModeHooks.js";
const JAMOS_SUPPRESS_SYSTEM_OVERVIEW_UNTIL_KEY = "__jamosSuppressSystemOverviewUntil";
function armSystemOverviewRouteSuppression(ms = 420) {
    try {
        const now = (typeof performance !== "undefined" && typeof performance.now === "function") ? performance.now() : Date.now();
        window[JAMOS_SUPPRESS_SYSTEM_OVERVIEW_UNTIL_KEY] = now + Math.max(0, ms | 0);
    }
    catch { }
}
const DESKTOP_DEFAULTS = {
    enabled: true,
    behaviorMode: "advanced",
    buttonSizePx: 56,
    expandDurationMs: 560,
    minimizeDurationMs: 480,
    animationCurve: "cubic-bezier(0.18, 0.88, 0.24, 1)",
    expandedInsetLeftPx: 24,
    expandedInsetRightPx: 24,
    expandedInsetTopPx: 22,
    expandedInsetBottomPx: 22,
    expandedBorderRadiusPx: 24,
    maxExpandedWidthPx: 1180,
    maxExpandedHeightPx: 860,
    backdropOpacity: 0.18,
    blurPx: 14,
    overlayZIndex: 10060,
    desktopMinWidthPx: 901,
    hotspotWidthRatio: 0.50,
    hotspotHeightRatio: 0.55,
    hotspotMinWidthPx: 160,
    hotspotMaxWidthPx: 400,
    hotspotMinHeightPx: 120,
    hotspotMaxHeightPx: 300,
    revealDelayMs: 0,
    hideDelayMs: 200,
    ps2FadeInMs: 180,
    ps2FadeOutMs: 260,
    buttonInsetPx: 10,
    buttonOffsetXPx: 0,
    buttonOffsetYPx: 0,
    enableEscToClose: true,
    enableBackdropClickToClose: false,
};
export class DesktopZenithExpander extends ZenithExpanderCore {
    desktopOpts;
    expandBtn = null;
    rafId = 0;
    activeCardIndex = 0;
    lastButtonActivateAt = 0;
    pointerX = -10000;
    pointerY = -10000;
    pointerInsideRenderer = false;
    hotspotHovering = false;
    buttonHovering = false;
    revealTimer = 0;
    hideTimer = 0;
    autoHideTimer = 0;
    xrModeActive = isXRPresentationMode();
    unbindXRMode = null;
    // Rail-only resize drag state
    resizeDragging = false;
    resizePointerId = null;
    resizeStartX = 0;
    resizeStartY = 0;
    resizeStartScaleMul = 1.0;
    resizeMoved = false;
    clickSuppressUntil = 0; // Suppress click events after pointerup handling
    constructor(options) {
        super({
            shellBackground: "linear-gradient(180deg, rgba(10,16,24,0.74), rgba(8,11,18,0.68))",
            shellBorder: "1px solid rgba(130, 238, 255, 0.18)",
            shellShadow: "0 30px 90px rgba(0,0,0,0.42), 0 0 0 1px rgba(255,255,255,0.05) inset, 0 0 24px rgba(44,201,255,0.08)",
            contentColor: "#eafcff",
            ...options,
        });
        this.desktopOpts = { ...DESKTOP_DEFAULTS, ...options };
        this.unbindXRMode = onXRPresentationModeChange((active) => this.handleXRModeChanged(active));
        this.buildDesktopDom();
        this.bindDesktopEvents();
        this.startUpdateLoop();
    }
    destroy() {
        this.unbindXRMode?.();
        this.unbindXRMode = null;
        cancelAnimationFrame(this.rafId);
        window.clearTimeout(this.revealTimer);
        window.clearTimeout(this.hideTimer);
        window.clearTimeout(this.autoHideTimer);
        this.rendererDom.removeEventListener("pointermove", this.onRendererPointerMove);
        this.rendererDom.removeEventListener("pointerleave", this.onRendererPointerLeave);
        this.rendererDom.removeEventListener("pointerdown", this.onRendererPointerDown, true);
        window.removeEventListener("pointermove", this.onWindowResizePointerMove);
        window.removeEventListener("pointerup", this.onWindowResizePointerUp);
        window.removeEventListener("pointercancel", this.onWindowResizePointerUp);
        window.removeEventListener("keydown", this.onWindowKeyDown);
        window.removeEventListener("blur", this.onWindowBlur);
        this.expandBtn?.removeEventListener("mouseenter", this.onButtonMouseEnter);
        this.expandBtn?.removeEventListener("mouseleave", this.onButtonMouseLeave);
        this.expandBtn?.removeEventListener("pointerdown", this.onButtonPointerDown);
        this.expandBtn?.removeEventListener("click", this.onExpandButtonClick);
        this.expandBtn?.remove();
        this.expandBtn = null;
        this.endResizeDrag();
        super.destroy();
    }
    updateNow() {
        if (this.xrModeActive)
            return;
        this.tick();
    }
    handleXRModeChanged(active) {
        this.xrModeActive = active;
        try {
            super.setEnabled(!active);
        }
        catch { }
        if (active) {
            this.forceImmediateCollapse();
            this.hideExpandButtonNow();
            applyXRDomVisibility(this.expandBtn, true);
        }
        else {
            applyXRDomVisibility(this.expandBtn, false);
        }
    }
    canUseController() {
        const aboutDevice = this.rail?.getAboutZenithDevice?.();
        return super.canUseController() && (aboutDevice == null
            ? window.innerWidth >= this.desktopOpts.desktopMinWidthPx : aboutDevice === "desktop");
    }
    computeExpandedRect() {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const peek = this.opts.getPeekMaximizeBounds?.();
        const left = this.desktopOpts.expandedInsetLeftPx;
        const right = this.desktopOpts.expandedInsetRightPx;
        const top = Math.max(this.desktopOpts.expandedInsetTopPx, peek?.top ?? 0);
        const bottom = Math.max(this.desktopOpts.expandedInsetBottomPx, vh - (peek?.bottom ?? vh));
        const availableWidth = Math.max(1, vw - left - right);
        const availableHeight = Math.max(1, vh - top - bottom);
        const width = Math.min(this.desktopOpts.maxExpandedWidthPx, availableWidth);
        const height = Math.min(this.desktopOpts.maxExpandedHeightPx, availableHeight);
        return {
            x: Math.round((vw - width) * 0.5),
            y: Math.round(peek ? top + Math.max(0, (availableHeight - height) * 0.5) : (vh - height) * 0.5),
            width: Math.round(width),
            height: Math.round(height),
            ...(peek ? { constraint: 'peek' } : {}),
        };
    }
    handleViewportResize() {
        if (this.rail?.getAboutZenithDevice?.() === "mobile") return;
        super.handleViewportResize();
        if (!this.canUseController())
            this.hideExpandButtonNow();
        if (this.isExpandedLike()) {
            try {
                this.rail?.setZenithExpanded?.(this.getExpandedCardIndex() ?? this.getFocusedCardIndex(), true, this.camera ?? undefined, this.computeDesktopZenithFitRect(), { blurPx: this.desktopOpts.blurPx });
            }
            catch { }
            this.updateAdvancedGlassPosition();
        }
    }
    isExpanded() {
        return this.isExpandedLike();
    }
    isExpandedLike() {
        try {
            return !!this.rail?.isZenithExpanded?.();
        }
        catch {
            return false;
        }
    }
    getExpandedCardIndex() {
        try {
            const idx = this.rail?.getZenithExpandedIndex?.();
            return (typeof idx === "number" && Number.isFinite(idx) && idx >= 0) ? (idx | 0) : null;
        }
        catch {
            return null;
        }
    }
    forceImmediateCollapse() {
        this.minimize();
        this.hideExpandButtonNow();
    }
    triggerMaximize(_originViewport) {
        if (!this.canUseController())
            return;
        if (this.isInteractionBlocked())
            return;
        const cardIndex = this.getFocusedCardIndex();
        if (!this.canExpandCard(cardIndex))
            return;
        this.opts.onPeekExpandStart?.(cardIndex);
        try {
            this.rail?.setZenithExpanded?.(cardIndex, true, this.camera ?? undefined, this.computeDesktopZenithFitRect(), { blurPx: this.desktopOpts.blurPx });
        }
        catch { }
        document.body.classList.add("zenith-active");
        if (this.getCurrentLayoutMode() === "rail") {
            document.body.classList.add("zenith-rail-active");
        }
        else {
            document.body.classList.remove("zenith-rail-active");
        }
        this.activeCardIndex = cardIndex;
        this.expandedIndex = cardIndex; // CRITICAL: enables glass panel tracking every frame
        this.showAdvancedGlass(cardIndex);
        this.syncButtonVisual(true);
        this.showExpandButtonImmediate();
    }
    minimize(_originViewport) {
        this.endResizeDrag();
        const idx = this.getExpandedCardIndex() ?? this.activeCardIndex;
        this.hideAdvancedGlass();
        this.expandedIndex = null;
        document.body.classList.remove("zenith-active");
        document.body.classList.remove("zenith-rail-active");
        try {
            this.rail?.setZenithExpanded?.(idx, false, this.camera ?? undefined, null, { blurPx: this.desktopOpts.blurPx });
        }
        catch { }
        // Clear custom scale after minimize — will be reset by delayed timer in core
        try {
            this.rail?.clearZenithCustomScaleMul?.();
        }
        catch { }
        this.syncButtonVisual(false);
    }
    computeDesktopZenithFitRect() {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const peek = this.opts.getPeekMaximizeBounds?.();
        // Rail mode gets a MUCH larger fit target; grid stays moderate
        const isRail = this.getCurrentLayoutMode() === "rail";
        const width = isRail
            ? Math.max(500, Math.min(2200, Math.round(vw * 0.94)))
            : Math.max(420, Math.min(1800, Math.round(vw * 0.88)));
        const height = isRail
            ? Math.max(340, Math.min(1300, Math.round(vh * 0.88)))
            : Math.max(280, Math.min(1100, Math.round(vh * 0.78)));
        const availableHeight = Math.max(1, (peek?.bottom ?? vh) - (peek?.top ?? 0));
        const fittedHeight = Math.min(height, availableHeight);
        return {
            x: Math.round((vw - width) * 0.5),
            y: Math.round(peek ? peek.top + (availableHeight - fittedHeight) * 0.5 : (vh - height) * 0.5),
            width,
            height: fittedHeight,
            ...(peek ? { constraint: 'peek' } : {}),
        };
    }
    syncButtonVisual(expanded) {
        if (!this.expandBtn)
            return;
        this.expandBtn.setAttribute("aria-label", expanded ? "Minimize card" : "Expand card");
        this.expandBtn.innerHTML = expanded ? this.getMinimizeIconSvg() : this.getExpandIconSvg();
        this.syncButtonDescendantPointerEvents(this.expandBtn);
    }
    buildDesktopDom() {
        this.expandBtn = document.createElement("button");
        this.expandBtn.type = "button";
        this.expandBtn.setAttribute("aria-label", "Expand card");
        this.expandBtn.className = "jamos-desktop-zenith-expand-btn";
        this.expandBtn.setAttribute("data-jamos-ui", "1");
        this.expandBtn.innerHTML = this.getExpandIconSvg();
        this.syncButtonDescendantPointerEvents(this.expandBtn);
        Object.assign(this.expandBtn.style, {
            position: "fixed",
            left: "0px",
            top: "0px",
            width: `${this.desktopOpts.buttonSizePx}px`,
            height: `${this.desktopOpts.buttonSizePx}px`,
            borderRadius: "14px",
            border: "1px solid rgba(130,238,255,0.28)",
            background: "linear-gradient(180deg, rgba(18,34,48,0.16), rgba(10,20,32,0.10))",
            backdropFilter: `blur(${Math.max(8, this.desktopOpts.blurPx)}px) saturate(130%)`,
            WebkitBackdropFilter: `blur(${Math.max(8, this.desktopOpts.blurPx)}px) saturate(130%)`,
            boxShadow: "0 8px 28px rgba(0,0,0,0.22), 0 0 20px rgba(44,201,255,0.08), 0 0 0 1px rgba(255,255,255,0.04) inset",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "0",
            margin: "0",
            cursor: "pointer",
            color: "rgba(214,250,255,0.96)",
            zIndex: "10095",
            opacity: "0",
            filter: "blur(4px)",
            transform: "translate3d(-9999px,-9999px,0) scale(0.985)",
            transition: `opacity ${this.desktopOpts.ps2FadeOutMs}ms ease, ` +
                `filter ${this.desktopOpts.ps2FadeOutMs}ms ease, ` +
                `transform ${this.desktopOpts.ps2FadeOutMs}ms cubic-bezier(0.16, 1, 0.3, 1), ` +
                `box-shadow ${this.desktopOpts.ps2FadeInMs}ms ease, background ${this.desktopOpts.ps2FadeInMs}ms ease`,
            pointerEvents: "none",
            userSelect: "none",
            touchAction: "manipulation",
            WebkitTapHighlightColor: "transparent",
            overflow: "hidden",
            isolation: "isolate",
        });
        this.expandBtn.addEventListener("mouseenter", this.onButtonMouseEnter);
        this.expandBtn.addEventListener("mouseleave", this.onButtonMouseLeave);
        this.expandBtn.addEventListener("pointerdown", this.onButtonPointerDown, { passive: false });
        this.expandBtn.addEventListener("click", this.onExpandButtonClick, { passive: false });
        document.body.appendChild(this.expandBtn);
    }
    bindDesktopEvents() {
        this.rendererDom.addEventListener("pointermove", this.onRendererPointerMove, { passive: true });
        this.rendererDom.addEventListener("pointerleave", this.onRendererPointerLeave, { passive: true });
        this.rendererDom.addEventListener("pointerdown", this.onRendererPointerDown, true);
        // Window-level listeners for resize drag continuity (pointer can leave button)
        window.addEventListener("pointermove", this.onWindowResizePointerMove, { passive: true });
        window.addEventListener("pointerup", this.onWindowResizePointerUp, { passive: true });
        window.addEventListener("pointercancel", this.onWindowResizePointerUp, { passive: true });
        if (this.desktopOpts.enableEscToClose) {
            window.addEventListener("keydown", this.onWindowKeyDown);
        }
        window.addEventListener("blur", this.onWindowBlur);
    }
    startUpdateLoop() {
        const frame = () => {
            if (this.isDestroyed)
                return;
            this.tick();
            this.rafId = window.requestAnimationFrame(frame);
        };
        frame();
    }
    tick() {
        if (!this.canUseController()) {
            this.hideExpandButtonNow();
            return;
        }
        const expanded = this.isExpandedLike();
        const isRailMode = this.getCurrentLayoutMode() === "rail";
        // In rail mode while expanded, track the active zenith index (spotlight handoff)
        if (expanded && isRailMode) {
            const railActiveIdx = this.getExpandedCardIndex();
            if (railActiveIdx !== null && railActiveIdx !== this.expandedIndex) {
                // Spotlight changed — update our tracking to the new card
                this.expandedIndex = railActiveIdx;
                this.activeCardIndex = railActiveIdx;
            }
        }
        const focusedIndex = expanded
            ? (this.getExpandedCardIndex() ?? this.getFocusedCardIndex())
            : this.getFocusedCardIndex();
        this.activeCardIndex = focusedIndex;
        const rect = this.readCardRect(focusedIndex) ?? this.readCardRect(this.getFocusedCardIndex());
        this.lastKnownCardRect = rect;
        if (!rect || !this.canExpandCard(focusedIndex) || this.isInteractionBlocked()) {
            this.hideExpandButtonSoon();
            return;
        }
        this.positionExpandButton(rect);
        if (expanded) {
            this.syncButtonVisual(true);
            this.showExpandButtonImmediate();
            // Resize affordance: when hovering the button while expanded in rail mode
            if (this.expandBtn && this.buttonHovering && isRailMode && !this.resizeDragging) {
                this.expandBtn.style.cursor = "nwse-resize";
                this.expandBtn.style.boxShadow = "0 10px 32px rgba(0,0,0,0.26), 0 0 30px rgba(44,201,255,0.22), 0 0 0 1px rgba(255,255,255,0.08) inset";
            }
            else if (this.expandBtn && !this.resizeDragging) {
                this.expandBtn.style.cursor = "pointer";
            }
            return;
        }
        this.syncButtonVisual(false);
        const hotspot = this.computeHotspotRect(rect);
        const hoveringHotspot = this.pointerInsideRenderer && this.pointInsideRect(this.pointerX, this.pointerY, hotspot, 0);
        this.hotspotHovering = hoveringHotspot;
        if (hoveringHotspot || this.buttonHovering) {
            this.showExpandButtonSoon();
        }
        else {
            this.hideExpandButtonSoon();
        }
    }
    computeHotspotRect(rect) {
        // Entire right half of the card is the hover detection zone for rapid response.
        // This ensures any hover near the top-right corner reliably summons the button.
        const width = Math.max(this.desktopOpts.hotspotMinWidthPx, Math.round(rect.width * this.desktopOpts.hotspotWidthRatio));
        const height = Math.max(this.desktopOpts.hotspotMinHeightPx, Math.round(rect.height * this.desktopOpts.hotspotHeightRatio));
        // Anchor to top-right corner with padding extending above and right of the card
        return {
            x: rect.x + rect.width - width - 2,
            y: rect.y - 12,
            width: width + 16,
            height: height + 16,
        };
    }
    positionExpandButton(rect) {
        if (!this.expandBtn)
            return;
        const size = this.desktopOpts.buttonSizePx;
        const left = Math.round(rect.x + rect.width - size - Math.max(6, this.desktopOpts.buttonInsetPx) + this.desktopOpts.buttonOffsetXPx);
        const top = Math.round(rect.y + Math.max(6, this.desktopOpts.buttonInsetPx) + this.desktopOpts.buttonOffsetYPx);
        this.expandBtn.style.left = `${left}px`;
        this.expandBtn.style.top = `${top}px`;
    }
    showExpandButtonSoon() {
        if (!this.expandBtn)
            return;
        window.clearTimeout(this.hideTimer);
        if (this.expandBtn.style.pointerEvents === "auto" && this.expandBtn.style.opacity === "1")
            return;
        window.clearTimeout(this.revealTimer);
        this.revealTimer = window.setTimeout(() => {
            if (!this.expandBtn)
                return;
            this.showExpandButtonImmediate();
        }, this.desktopOpts.revealDelayMs);
    }
    showExpandButtonImmediate() {
        if (!this.expandBtn)
            return;
        window.clearTimeout(this.hideTimer);
        window.clearTimeout(this.revealTimer);
        window.clearTimeout(this.autoHideTimer);
        this.expandBtn.style.pointerEvents = "auto";
        this.expandBtn.style.opacity = "1";
        this.expandBtn.style.filter = "blur(0px)";
        this.expandBtn.style.transform = "translate3d(0,0,0) scale(1)";
        this.expandBtn.style.boxShadow = "0 8px 28px rgba(0,0,0,0.22), 0 0 24px rgba(44,201,255,0.14), 0 0 0 1px rgba(255,255,255,0.06) inset";
        this.expandBtn.style.background = "linear-gradient(180deg, rgba(18,34,48,0.28), rgba(10,20,32,0.18))";
        // Auto-hide after 5 seconds if not expanded and not hovering
        if (!this.isExpandedLike()) {
            this.autoHideTimer = window.setTimeout(() => {
                if (!this.buttonHovering && !this.hotspotHovering && !this.isExpandedLike()) {
                    this.hideExpandButtonNow();
                }
            }, 5000);
        }
    }
    hideExpandButtonSoon() {
        if (!this.expandBtn)
            return;
        if (this.buttonHovering)
            return;
        window.clearTimeout(this.revealTimer);
        window.clearTimeout(this.hideTimer);
        this.hideTimer = window.setTimeout(() => {
            this.hideExpandButtonNow();
        }, this.desktopOpts.hideDelayMs);
    }
    hideExpandButtonNow() {
        if (!this.expandBtn)
            return;
        window.clearTimeout(this.revealTimer);
        window.clearTimeout(this.autoHideTimer);
        this.expandBtn.style.opacity = "0";
        this.expandBtn.style.filter = "blur(4px)";
        this.expandBtn.style.pointerEvents = "none";
        this.expandBtn.style.transform = "translate3d(-9999px,-9999px,0) scale(0.985)";
        this.expandBtn.style.boxShadow = "0 8px 28px rgba(0,0,0,0.22), 0 0 20px rgba(44,201,255,0.08), 0 0 0 1px rgba(255,255,255,0.04) inset";
        this.expandBtn.style.background = "linear-gradient(180deg, rgba(18,34,48,0.16), rgba(10,20,32,0.10))";
    }
    onRendererPointerMove = (e) => {
        this.pointerInsideRenderer = true;
        this.pointerX = e.clientX;
        this.pointerY = e.clientY;
    };
    onRendererPointerLeave = () => {
        this.pointerInsideRenderer = false;
        this.hotspotHovering = false;
        this.hideExpandButtonSoon();
    };
    onRendererPointerDown = () => {
        if (!this.buttonHovering)
            this.hideExpandButtonSoon();
    };
    onButtonMouseEnter = () => {
        this.buttonHovering = true;
        this.showExpandButtonSoon();
    };
    onButtonMouseLeave = () => {
        this.buttonHovering = false;
        if (!this.hotspotHovering)
            this.hideExpandButtonSoon();
    };
    // ── Resize drag helpers ─────────────────────────────────────────────
    startResizeDrag(e) {
        this.resizeDragging = true;
        this.resizePointerId = e.pointerId;
        this.resizeStartX = e.clientX;
        this.resizeStartY = e.clientY;
        this.resizeMoved = false;
        // Get current custom scale as starting point
        try {
            const currentMul = this.rail?.getZenithCustomScaleMul?.() ?? 1.0;
            this.resizeStartScaleMul = Math.max(1.0, currentMul);
        }
        catch {
            this.resizeStartScaleMul = 1.0;
        }
        try {
            this.rail?.setZenithResizeActive?.(true);
        }
        catch { }
        if (this.expandBtn) {
            this.expandBtn.style.cursor = "nwse-resize";
            try {
                this.expandBtn.setPointerCapture(e.pointerId);
            }
            catch { }
        }
    }
    updateResizeDrag(e) {
        if (!this.resizeDragging || this.resizePointerId !== e.pointerId)
            return;
        const dx = e.clientX - this.resizeStartX;
        const dy = this.resizeStartY - e.clientY; // upward = larger
        const totalMove = Math.abs(dx) + Math.abs(dy);
        if (totalMove > 6)
            this.resizeMoved = true;
        // Diagonal drag sensitivity: combine X and Y movement
        const drag = (dx + dy) * 0.003;
        const targetMul = Math.max(1.0, this.resizeStartScaleMul + drag);
        try {
            this.rail?.setZenithCustomScaleMul?.(targetMul);
        }
        catch { }
    }
    endResizeDrag() {
        if (!this.resizeDragging)
            return;
        this.resizeDragging = false;
        if (this.expandBtn) {
            try {
                this.expandBtn.releasePointerCapture(this.resizePointerId ?? 0);
            }
            catch { }
            this.expandBtn.style.cursor = "pointer";
        }
        this.resizePointerId = null;
        try {
            this.rail?.setZenithResizeActive?.(false);
        }
        catch { }
    }
    activateFromButton(e) {
        e.preventDefault();
        e.stopPropagation();
        armSystemOverviewRouteSuppression();
        // Don't activate if click is suppressed (from resize pointerup)
        if (performance.now() < this.clickSuppressUntil)
            return;
        // If resize drag just happened, don't treat as click
        if (this.resizeMoved) {
            this.resizeMoved = false;
            return;
        }
        const now = (typeof performance !== "undefined" && typeof performance.now === "function") ? performance.now() : Date.now();
        if ((now - this.lastButtonActivateAt) < 220)
            return;
        this.lastButtonActivateAt = now;
        if (this.isExpandedLike()) {
            this.minimize();
            return;
        }
        this.triggerMaximize();
    }
    onButtonPointerDown = (e) => {
        e.preventDefault();
        e.stopPropagation();
        armSystemOverviewRouteSuppression();
        this.buttonHovering = true;
        // If expanded in rail mode, start resize drag tracking
        if (this.isExpandedLike() && this.getCurrentLayoutMode() === "rail") {
            this.startResizeDrag(e);
            return;
        }
        // Otherwise, normal activate
        this.activateFromButton(e);
    };
    onExpandButtonClick = (e) => {
        // Suppress click events that fire after pointerup already handled the action
        if (performance.now() < this.clickSuppressUntil) {
            e.preventDefault();
            e.stopPropagation();
            return;
        }
        // If resize drag happened, suppress the click
        if (this.resizeMoved) {
            e.preventDefault();
            e.stopPropagation();
            this.resizeMoved = false;
            return;
        }
        this.activateFromButton(e);
    };
    onWindowResizePointerMove = (e) => {
        if (!this.resizeDragging)
            return;
        this.updateResizeDrag(e);
    };
    onWindowResizePointerUp = (e) => {
        if (!this.resizeDragging)
            return;
        if (this.resizePointerId !== null && this.resizePointerId !== e.pointerId)
            return;
        const wasMoved = this.resizeMoved;
        this.endResizeDrag();
        // If no significant drag, treat as minimize click
        if (!wasMoved) {
            // Suppress the upcoming click event so it doesn't re-maximize
            this.clickSuppressUntil = performance.now() + 300;
            armSystemOverviewRouteSuppression();
            if (this.isExpandedLike()) {
                this.minimize();
            }
        }
        else {
            // Lock the current custom scale as the new constraint after drag
            try {
                this.rail?.lockZenithCustomScale?.();
            }
            catch { }
            this.clickSuppressUntil = performance.now() + 300;
        }
    };
    onWindowKeyDown = (e) => {
        if (!this.desktopOpts.enableEscToClose)
            return;
        if (e.key !== "Escape")
            return;
        if (!this.isExpandedLike())
            return;
        e.preventDefault();
        e.stopPropagation();
        this.minimize();
    };
    onWindowBlur = () => {
        this.pointerInsideRenderer = false;
        this.hotspotHovering = false;
        this.buttonHovering = false;
        this.endResizeDrag();
        this.hideExpandButtonSoon();
    };
}

