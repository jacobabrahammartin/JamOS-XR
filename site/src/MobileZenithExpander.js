import { ZenithExpanderCore } from "./ZenithExpanderCore.js";
import { applyXRDomVisibility, isXRPresentationMode, onXRPresentationModeChange } from "./XRModeHooks.js";
const JAMOS_SUPPRESS_SYSTEM_OVERVIEW_UNTIL_KEY = "__jamosSuppressSystemOverviewUntil";
const JAMOS_SUPPRESS_SETTINGS_PANEL_UNTIL_KEY = "__jamosSuppressSettingsPanelUntil";
function readHashPath() {
    try {
        return String(window.location.hash ?? "")
            .replace(/^#\/?/, "")
            .replace(/^\//, "")
            .trim()
            .toLowerCase();
    }
    catch {
        return "";
    }
}
function armZenithRouteSuppression(ms = 420) {
    try {
        const now = (typeof performance !== "undefined" && typeof performance.now === "function") ? performance.now() : Date.now();
        const until = now + Math.max(0, ms | 0);
        const hashPath = readHashPath();
        if (hashPath === "settings" || hashPath.startsWith("settings/")) {
            window[JAMOS_SUPPRESS_SYSTEM_OVERVIEW_UNTIL_KEY] = until;
            window[JAMOS_SUPPRESS_SETTINGS_PANEL_UNTIL_KEY] = until;
            try {
                window.dispatchEvent(new CustomEvent("jamos:settings-panel-open-suppress", { detail: { until } }));
            }
            catch { }
            return;
        }
        if (hashPath.startsWith("settings/system-overview")) {
            window[JAMOS_SUPPRESS_SYSTEM_OVERVIEW_UNTIL_KEY] = until;
        }
    }
    catch { }
}
const MOBILE_DEFAULTS = {
    enabled: true,
    behaviorMode: "advanced",
    buttonSizePx: 44,
    expandDurationMs: 520,
    minimizeDurationMs: 460,
    animationCurve: "cubic-bezier(0.22, 1, 0.36, 1)",
    expandedInsetLeftPx: 10,
    expandedInsetRightPx: 10,
    expandedInsetTopPx: 16,
    expandedInsetBottomPx: 2,
    expandedBorderRadiusPx: 22,
    maxExpandedWidthPx: Number.MAX_SAFE_INTEGER,
    maxExpandedHeightPx: Number.MAX_SAFE_INTEGER,
    backdropOpacity: 0.24,
    blurPx: 10,
    overlayZIndex: 10060,
    mobileBreakpoint: 900,
    coarsePointerOnly: true,
    enableExpandButton: true,
    enablePinchGesture: true,
    buttonInsetPx: 8,
    buttonOffsetXPx: 0,
    buttonOffsetYPx: 0,
    pinchStartMaxDelayMs: 170,
    pinchExpandThreshold: 1.12,
    pinchMinimizeThreshold: 0.88,
    tapMoveTolerancePx: 10,
    dragStartThresholdPx: 14,
    pinchZonePaddingPx: 0,
    pointerSuppressMs: 280,
    pinchRubberBandMaxScale: 1.08,
    pinchPreviewOpacity: 0.82,
    pinchPreviewBorderPx: 2,
    hideButtonWhenBlocked: true,
    mobileExpandedWidthFrac: 1.0,
    mobileExpandedHeightFrac: 1.0,
    mobileCustomMaxScaleMul: 1.68,
    mobileRailMaximizeLiftPx: 0,
};
export class MobileZenithExpander extends ZenithExpanderCore {
    mobileOpts;
    gestureMode = "idle";
    singleTouchStartX = 0;
    singleTouchStartY = 0;
    singleTouchStartTime = 0;
    pinchTouchIdA = null;
    pinchTouchIdB = null;
    pinchStartDistance = 0;
    pinchCurrentScale = 1;
    pinchCandidateCardIndex = -1;
    pinchCentroid = { x: 0, y: 0 };
    pointerSuppressUntil = 0;
    gestureSuppressed = false;
    rafId = 0;
    expandBtn = null;
    expandBtnIconEl = null;
    pinchShieldEl = null;
    previewGhostEl = null;
    xrModeActive = isXRPresentationMode();
    unbindXRMode = null;
    constructor(options) {
        super({
            shellBackground: "linear-gradient(180deg, rgba(12,18,24,0.96), rgba(8,12,18,0.95))",
            shellBorder: "1px solid rgba(125, 242, 255, 0.16)",
            shellShadow: "0 30px 60px rgba(0,0,0,0.42), 0 0 0 1px rgba(255,255,255,0.04) inset",
            contentColor: "#eafcff",
            ...options,
        });
        this.mobileOpts = { ...MOBILE_DEFAULTS, ...options };
        this.unbindXRMode = onXRPresentationModeChange((active) => this.handleXRModeChanged(active));
        try {
            this.portalEl?.setAttribute("data-jamos-ui", "1");
        }
        catch { }
        this.buildMobileDom();
        this.bindMobileEvents();
        this.startUpdateLoop();
    }
    getExpandedCardIndex() {
        try {
            const idx = this.rail?.getZenithExpandedIndex?.();
            if (typeof idx === "number" && Number.isFinite(idx) && idx >= 0)
                return idx | 0;
        }
        catch { }
        return this.expandedIndex ?? null;
    }
    destroy() {
        this.unbindXRMode?.();
        this.unbindXRMode = null;
        cancelAnimationFrame(this.rafId);
        this.rendererDom.removeEventListener("touchstart", this.onTouchStart, true);
        this.rendererDom.removeEventListener("touchmove", this.onTouchMove, true);
        this.rendererDom.removeEventListener("touchend", this.onTouchEnd, true);
        this.rendererDom.removeEventListener("touchcancel", this.onTouchCancel, true);
        this.portalEl?.removeEventListener("touchstart", this.onTouchStart, true);
        this.portalEl?.removeEventListener("touchmove", this.onTouchMove, true);
        this.portalEl?.removeEventListener("touchend", this.onTouchEnd, true);
        this.portalEl?.removeEventListener("touchcancel", this.onTouchCancel, true);
        window.removeEventListener("pointerdown", this.onWindowPointerBlockCapture, true);
        window.removeEventListener("pointerup", this.onWindowPointerBlockCapture, true);
        window.removeEventListener("click", this.onWindowPointerBlockCapture, true);
        window.removeEventListener("dblclick", this.onWindowPointerBlockCapture, true);
        window.removeEventListener("contextmenu", this.onWindowPointerBlockCapture, true);
        this.expandBtn?.removeEventListener("pointerdown", this.onExpandButtonPointerDown);
        this.expandBtn?.removeEventListener("touchstart", this.onExpandButtonTouchStart);
        this.expandBtn?.removeEventListener("click", this.onExpandButtonClick);
        this.expandBtn?.remove();
        this.expandBtn = null;
        this.expandBtnIconEl = null;
        this.pinchShieldEl?.remove();
        this.pinchShieldEl = null;
        this.previewGhostEl?.remove();
        this.previewGhostEl = null;
        try {
            this.rail?.setZenithConstrainedResizeMaxMul?.(1.24);
        }
        catch { }
        super.destroy();
    }
    setEnabled(enabled) {
        super.setEnabled(enabled);
        if (!enabled) {
            this.hideExpandButton();
            this.deactivateShield();
            this.clearExpandPreview(false);
            this.clearMinimizeRubberBand(false);
            this.resetGestureState();
            try {
                this.rail?.setZenithConstrainedResizeMaxMul?.(1.24);
            }
            catch { }
        }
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
            this.hideExpandButton();
            this.deactivateShield();
            this.clearExpandPreview(false);
            this.clearMinimizeRubberBand(false);
            this.resetGestureState();
        }
        applyXRDomVisibility(this.expandBtn, active);
        applyXRDomVisibility(this.previewGhostEl, active);
        applyXRDomVisibility(this.pinchShieldEl, active);
    }
    canUseController() {
        if (!super.canUseController())
            return false;
        const aboutDevice = this.rail?.getAboutZenithDevice?.();
        const widthOkay = aboutDevice === null || aboutDevice === undefined
            ? window.innerWidth <= this.mobileOpts.mobileBreakpoint : aboutDevice === "mobile";
        if (!widthOkay)
            return false;
        if (aboutDevice === "mobile" || !this.mobileOpts.coarsePointerOnly)
            return true;
        try {
            return window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
        }
        catch {
            return navigator.maxTouchPoints > 0;
        }
    }
    computeExpandedRect() {
        const portrait = this.rail?.getPortraitProfile?.();
        switch (portrait == null) {
            case false: {
                const top = Math.max(142, portrait.top * .80), bottom = portrait.bottom;
                const side = Math.max(12, portrait.viewportWidth * .035);
                return {x: side, y: top, width: portrait.viewportWidth - side * 2,
                    height: Math.max(1, bottom - top)};
            }
        }
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const peek = this.opts.getPeekMaximizeBounds?.();
        const left = Math.max(this.mobileOpts.expandedInsetLeftPx, Math.round(vw * 0.02));
        const right = Math.max(this.mobileOpts.expandedInsetRightPx, Math.round(vw * 0.02));
        const top = Math.max(this.mobileOpts.expandedInsetTopPx, Math.round(vh * 0.032), peek?.top ?? 0);
        const bottom = Math.max(2, Math.min(this.mobileOpts.expandedInsetBottomPx, Math.round(vh * 0.018)), vh - (peek?.bottom ?? vh));
        const availableWidth = Math.max(1, vw - left - right);
        const availableHeight = Math.max(1, vh - top - bottom);
        const maxWidth = Math.min(this.mobileOpts.maxExpandedWidthPx, Math.round(vw * this.mobileOpts.mobileExpandedWidthFrac), availableWidth);
        const maxHeight = Math.min(this.mobileOpts.maxExpandedHeightPx, Math.round(vh * this.mobileOpts.mobileExpandedHeightFrac), availableHeight);
        const width = Math.max(1, maxWidth);
        const height = Math.max(1, maxHeight);
        const maximizeLiftPx = Math.max(0, Number.isFinite(this.mobileOpts.mobileRailMaximizeLiftPx)
            ? this.mobileOpts.mobileRailMaximizeLiftPx
            : 0);
        return {
            x: Math.round((vw - width) * 0.5),
            y: Math.round(vh - bottom - height - maximizeLiftPx),
            width: Math.round(width),
            height: Math.round(height),
            ...(peek ? { constraint: 'peek' } : {}),
        };
    }
    handleViewportResize() {
        if (this.rail?.getAboutZenithDevice?.() === "desktop") return;
        super.handleViewportResize();
        if (this.gestureMode === "pinch-candidate") {
            if (this.isExpandedLike()) {
                this.clearMinimizeRubberBand(false);
            }
            else {
                this.clearExpandPreview(false);
            }
        }
    }
    syncMobileZenithScalePolicy() {
        const railAny = this.rail;
        if (!railAny || railAny.getAboutZenithDevice?.() === "desktop")
            return;
        try {
            if (this.canUseController()) {
                railAny.setZenithConstrainedResizeMaxMul?.((railAny.getAboutZenithDevice?.() === "mobile" ? railAny.getAboutZenithResizeCap() : this.computeDynamicMobileCustomScaleMul()));
            }
            else {
                railAny.setZenithConstrainedResizeMaxMul?.(1.24);
            }
        }
        catch { }
    }
    computeDynamicMobileCustomScaleMul() {
        const hardCap = Math.max(1.0, this.mobileOpts.mobileCustomMaxScaleMul);
        const rect = this.getCurrentExpandedSafeRect();
        if (!rect)
            return hardCap;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const safeLeft = Math.max(8, Math.min(this.mobileOpts.expandedInsetLeftPx, Math.round(vw * 0.022)));
        const safeRight = Math.max(8, Math.min(this.mobileOpts.expandedInsetRightPx, Math.round(vw * 0.022)));
        const safeTop = Math.max(this.mobileOpts.expandedInsetTopPx, Math.round(vh * 0.03));
        const safeBottom = Math.max(2, Math.min(this.mobileOpts.expandedInsetBottomPx, Math.round(vh * 0.012)));
        const cx = rect.x + rect.width * 0.5;
        const cy = rect.y + rect.height * 0.5;
        const halfW = Math.max(1, rect.width * 0.5);
        const halfH = Math.max(1, rect.height * 0.5);
        const roomLeft = Math.max(1, cx - safeLeft);
        const roomRight = Math.max(1, (vw - safeRight) - cx);
        const roomTop = Math.max(1, cy - safeTop);
        const roomBottom = Math.max(1, (vh - safeBottom) - cy);
        const widthCap = Math.min(roomLeft / halfW, roomRight / halfW);
        const heightCap = Math.min(roomTop / halfH, roomBottom / halfH);
        const safeCap = Math.max(1.0, Math.min(widthCap, heightCap) * 0.992);
        return Math.min(hardCap, safeCap);
    }
    getCurrentExpandedSafeRect() {
        if (this.isExpandedLike()) {
            const expandedIndex = this.getExpandedCardIndex();
            const live = expandedIndex !== null ? this.readCardRect(expandedIndex) : null;
            if (live)
                return live;
            if (this.lastExpandedViewportRect)
                return this.lastExpandedViewportRect;
            return this.computeExpandedRect();
        }
        if (this.lastKnownCardRect)
            return this.lastKnownCardRect;
        return null;
    }
    buildMobileDom() {
        if (this.mobileOpts.enableExpandButton) {
            this.expandBtn = document.createElement("button");
            this.expandBtn.type = "button";
            this.expandBtn.setAttribute("aria-label", "Expand card");
            this.expandBtn.setAttribute("data-jamos-ui", "1");
            this.expandBtn.className = "jamos-mobile-zenith-expand-btn";
            this.expandBtnIconEl = document.createElement("span");
            this.expandBtnIconEl.className = "jamos-mobile-zenith-expand-btn-icon";
            this.expandBtnIconEl.setAttribute("aria-hidden", "true");
            this.expandBtnIconEl.innerHTML = this.getExpandIconSvg();
            this.expandBtn.appendChild(this.expandBtnIconEl);
            Object.assign(this.expandBtn.style, {
                position: "fixed",
                left: "0px",
                top: "0px",
                width: `${this.mobileOpts.buttonSizePx}px`,
                height: `${this.mobileOpts.buttonSizePx}px`,
                borderRadius: "999px",
                border: "1px solid rgba(120, 240, 255, 0.42)",
                background: "rgba(8, 20, 30, 0.48)",
                backdropFilter: `blur(${Math.max(6, this.mobileOpts.blurPx)}px)`,
                WebkitBackdropFilter: `blur(${Math.max(6, this.mobileOpts.blurPx)}px)`,
                boxShadow: "0 12px 28px rgba(0,0,0,0.28), 0 0 0 1px rgba(255,255,255,0.06) inset",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "0",
                margin: "0",
                cursor: "pointer",
                color: "#d7fbff",
                zIndex: "10095",
                opacity: "0",
                transform: "translate3d(-9999px,-9999px,0) scale(0.96)",
                transition: "opacity 240ms ease, filter 240ms ease, transform 180ms ease",
                pointerEvents: "none",
                touchAction: "manipulation",
            });
            this.expandBtn.addEventListener("pointerdown", this.onExpandButtonPointerDown, { passive: false });
            this.expandBtn.addEventListener("touchstart", this.onExpandButtonTouchStart, { passive: false });
            this.expandBtn.addEventListener("click", this.onExpandButtonClick, { passive: false });
            document.body.appendChild(this.expandBtn);
        }
        this.pinchShieldEl = document.createElement("div");
        Object.assign(this.pinchShieldEl.style, {
            position: "fixed",
            left: "0px",
            top: "0px",
            width: "0px",
            height: "0px",
            zIndex: "10040",
            opacity: "0",
            pointerEvents: "none",
            touchAction: "none",
            background: "transparent",
            userSelect: "none",
            WebkitUserSelect: "none",
        });
        document.body.appendChild(this.pinchShieldEl);
        this.previewGhostEl = document.createElement("div");
        Object.assign(this.previewGhostEl.style, {
            position: "fixed",
            left: "0px",
            top: "0px",
            width: "0px",
            height: "0px",
            zIndex: "10055",
            opacity: "0",
            pointerEvents: "none",
            borderRadius: "16px",
            background: "rgba(44, 201, 255, 0.18)",
            border: `${this.mobileOpts.pinchPreviewBorderPx}px solid rgba(44, 201, 255, 0.88)`,
            boxShadow: "0 10px 32px rgba(44, 201, 255, 0.16)",
            transform: "translate3d(0,0,0) scale(1)",
            transformOrigin: "50% 50%",
            willChange: "transform, opacity",
            transition: "opacity 140ms ease, transform 80ms linear",
            contain: "layout paint style",
            isolation: "isolate",
            backfaceVisibility: "hidden",
        });
        document.body.appendChild(this.previewGhostEl);
    }
    bindMobileEvents() {
        this.rendererDom.addEventListener("touchstart", this.onTouchStart, { capture: true, passive: false });
        this.rendererDom.addEventListener("touchmove", this.onTouchMove, { capture: true, passive: false });
        this.rendererDom.addEventListener("touchend", this.onTouchEnd, { capture: true, passive: false });
        this.rendererDom.addEventListener("touchcancel", this.onTouchCancel, { capture: true, passive: false });
        this.portalEl?.addEventListener("touchstart", this.onTouchStart, { capture: true, passive: false });
        this.portalEl?.addEventListener("touchmove", this.onTouchMove, { capture: true, passive: false });
        this.portalEl?.addEventListener("touchend", this.onTouchEnd, { capture: true, passive: false });
        this.portalEl?.addEventListener("touchcancel", this.onTouchCancel, { capture: true, passive: false });
        window.addEventListener("pointerdown", this.onWindowPointerBlockCapture, true);
        window.addEventListener("pointerup", this.onWindowPointerBlockCapture, true);
        window.addEventListener("click", this.onWindowPointerBlockCapture, true);
        window.addEventListener("dblclick", this.onWindowPointerBlockCapture, true);
        window.addEventListener("contextmenu", this.onWindowPointerBlockCapture, true);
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
        this.syncMobileZenithScalePolicy();
        if (!this.canUseController()) {
            this.hideExpandButton();
            this.deactivateShield();
            return;
        }
        const focusedIndex = this.getFocusedCardIndex();
        if (!this.isExpandedLike()) {
            const rect = this.readCardRect(focusedIndex);
            this.lastKnownCardRect = rect;
            const pinching = this.gestureMode === "pinch-candidate" || this.gestureMode === "pinch-active-expand";
            if (rect &&
                this.mobileOpts.enableExpandButton &&
                !pinching &&
                (!this.mobileOpts.hideButtonWhenBlocked || !this.isInteractionBlocked())) {
                this.positionExpandButton(rect, focusedIndex);
                this.syncMobileButtonVisual(false);
            }
            else {
                this.hideExpandButton();
            }
            if (this.pinchShieldEl && this.isShieldActive() && rect)
                this.positionShieldToRect(rect);
        }
        else {
            const expandedIndex = this.getExpandedCardIndex();
            if (expandedIndex === null) {
                this.hideExpandButton();
                this.updateAdvancedGlassPosition();
                return;
            }
            // Expanded: keep the minimize button locked to the top-right of the live spotlit / expanded card
            const liveRect = this.getMobileButtonAnchorRect(expandedIndex);
            if (liveRect) {
                this.lastKnownCardRect = liveRect;
                if (this.mobileOpts.enableExpandButton) {
                    this.positionExpandButtonAtRect(liveRect);
                    this.syncMobileButtonVisual(true);
                }
            }
            // Track glass overlay position
            this.updateAdvancedGlassPosition();
        }
    }
    positionExpandButton(rect, focusedIndex) {
        if (!this.expandBtn)
            return;
        if (!this.canExpandCard(focusedIndex)) {
            this.hideExpandButton();
            return;
        }
        this.positionExpandButtonAtRect(rect);
    }
    getMobileButtonAnchorRect(expandedIndex) {
        const focusedIndex = this.getFocusedCardIndex();
        const focusedRect = focusedIndex >= 0 ? this.readCardRect(focusedIndex) : null;
        if (focusedRect && focusedIndex === expandedIndex)
            return focusedRect;
        const expandedRect = this.readCardRect(expandedIndex);
        if (expandedRect)
            return expandedRect;
        if (focusedRect)
            return focusedRect;
        return this.lastKnownCardRect ?? this.lastExpandedViewportRect ?? this.computeExpandedRect();
    }
    positionExpandButtonAtRect(rect) {
        if (!this.expandBtn)
            return;
        const size = this.mobileOpts.buttonSizePx;
        const left = Math.round(rect.x + rect.width - size - this.mobileOpts.buttonInsetPx + this.mobileOpts.buttonOffsetXPx);
        const top = Math.round(rect.y + this.mobileOpts.buttonInsetPx + this.mobileOpts.buttonOffsetYPx);
        this.expandBtn.style.left = `${left}px`;
        this.expandBtn.style.top = `${top}px`;
        this.expandBtn.style.opacity = "1";
        this.expandBtn.style.pointerEvents = "auto";
        this.expandBtn.style.transform = "translate3d(0,0,0) scale(1)";
    }
    syncMobileButtonVisual(expanded) {
        if (!this.expandBtn)
            return;
        this.expandBtn.setAttribute("aria-label", expanded ? "Minimize card" : "Expand card");
        if (this.expandBtnIconEl) {
            this.expandBtnIconEl.innerHTML = expanded ? this.getMinimizeIconSvg() : this.getExpandIconSvg();
        }
        this.syncButtonDescendantPointerEvents(this.expandBtn);
    }
    hideExpandButton() {
        if (!this.expandBtn)
            return;
        this.expandBtn.style.opacity = "0";
        this.expandBtn.style.pointerEvents = "none";
        this.expandBtn.style.transform = "translate3d(-9999px,-9999px,0) scale(0.96)";
    }
    beginSingleTouch(t) {
        this.gestureMode = "single-pending";
        this.singleTouchStartX = t.clientX;
        this.singleTouchStartY = t.clientY;
        this.singleTouchStartTime = performance.now();
        this.gestureSuppressed = false;
    }
    tryStartPinchCandidate(e) {
        if (!this.mobileOpts.enablePinchGesture)
            return false;
        if (this.isInteractionBlocked())
            return false;
        if (e.touches.length !== 2)
            return false;
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const now = performance.now();
        const timeSinceSingleStart = now - this.singleTouchStartTime;
        const singleMovement = Math.hypot(t1.clientX - this.singleTouchStartX, t1.clientY - this.singleTouchStartY);
        if (this.gestureMode === "single-dragging")
            return false;
        if (this.gestureMode !== "single-pending" && this.gestureMode !== "idle")
            return false;
        if (timeSinceSingleStart > this.mobileOpts.pinchStartMaxDelayMs)
            return false;
        if (singleMovement > this.mobileOpts.tapMoveTolerancePx)
            return false;
        const targetIndex = this.isExpandedLike() ? (this.getExpandedCardIndex() ?? -1) : this.getFocusedCardIndex();
        if (targetIndex < 0)
            return false;
        const rect = this.isExpandedLike() ? this.computeExpandedRect() : this.readCardRect(targetIndex);
        if (!rect)
            return false;
        const pad = this.mobileOpts.pinchZonePaddingPx;
        const in1 = this.pointInsideRect(t1.clientX, t1.clientY, rect, pad);
        const in2 = this.pointInsideRect(t2.clientX, t2.clientY, rect, pad);
        if (!in1 || !in2)
            return false;
        this.updatePinchCentroid(t1, t2);
        this.gestureMode = "pinch-candidate";
        this.pinchTouchIdA = t1.identifier;
        this.pinchTouchIdB = t2.identifier;
        this.pinchStartDistance = Math.max(1, this.distance(t1, t2));
        this.pinchCurrentScale = 1;
        this.pinchCandidateCardIndex = targetIndex;
        this.gestureSuppressed = true;
        this.pointerSuppressFor(this.mobileOpts.pointerSuppressMs);
        e.preventDefault();
        e.stopPropagation();
        return true;
    }
    updatePinch(e) {
        if (e.touches.length < 2)
            return;
        if (this.gestureMode !== "pinch-candidate" &&
            this.gestureMode !== "pinch-active-expand" &&
            this.gestureMode !== "pinch-active-minimize") {
            return;
        }
        const t1 = this.getTouchById(e.touches, this.pinchTouchIdA) ?? e.touches[0];
        const t2 = this.getTouchById(e.touches, this.pinchTouchIdB) ?? e.touches[1];
        if (!t1 || !t2)
            return;
        const dist = Math.max(1, this.distance(t1, t2));
        this.pinchCurrentScale = dist / Math.max(1, this.pinchStartDistance);
        this.updatePinchCentroid(t1, t2);
        e.preventDefault();
        e.stopPropagation();
        const maxRubber = this.mobileOpts.pinchRubberBandMaxScale;
        const minRubber = 1 / Math.max(1.001, maxRubber);
        if (!this.isExpandedLike()) {
            const rect = this.readCardRect(this.pinchCandidateCardIndex);
            if (!rect) {
                this.resetGestureState();
                return;
            }
            if (this.gestureMode === "pinch-candidate") {
                const delta = Math.max(0, dist - this.pinchStartDistance);
                const rawScale = 1 + delta / 420;
                const previewScale = Math.min(rawScale, maxRubber);
                this.showExpandPreview(rect, previewScale);
            }
            if (this.gestureMode === "pinch-candidate" && this.pinchCurrentScale >= this.mobileOpts.pinchExpandThreshold) {
                this.activateShield(rect);
                this.clearExpandPreview(false);
                this.gestureMode = "pinch-active-expand";
                this.pointerSuppressFor(this.mobileOpts.pointerSuppressMs);
                // Use mode-aware expansion: advanced mode uses in-scene transform, basic uses DOM overlay
                if (this.isAdvancedMode()) {
                    this.expandLiveCard(this.pinchCandidateCardIndex);
                    this.showAdvancedGlass(this.pinchCandidateCardIndex);
                }
                else {
                    this.expandFromCardRect(this.pinchCandidateCardIndex, rect, this.pinchCentroid);
                }
            }
            return;
        }
        this.lastExpandedViewportRect = this.computeExpandedRect();
        if (this.gestureMode === "pinch-candidate") {
            const previewScale = Math.max(this.pinchCurrentScale, minRubber);
            this.applyMinimizeRubberBand(previewScale);
        }
        if (this.gestureMode === "pinch-candidate" && this.pinchCurrentScale <= this.mobileOpts.pinchMinimizeThreshold) {
            const expandedRect = this.lastExpandedViewportRect;
            this.activateShield(expandedRect);
            this.clearMinimizeRubberBand(false);
            this.gestureMode = "pinch-active-minimize";
            this.pointerSuppressFor(this.mobileOpts.pointerSuppressMs);
            this.hideAdvancedGlass();
            // Use mode-aware minimization
            if (this.isAdvancedMode()) {
                this.minimizeLiveCard();
            }
            else {
                this.minimizeToLiveCard(this.pinchCentroid);
            }
        }
    }
    finishTouchSequence(e) {
        const wasPinchRelated = this.gestureMode === "pinch-candidate" ||
            this.gestureMode === "pinch-active-expand" ||
            this.gestureMode === "pinch-active-minimize";
        if (wasPinchRelated) {
            e.preventDefault();
            e.stopPropagation();
            this.pointerSuppressFor(this.mobileOpts.pointerSuppressMs);
        }
        if (this.gestureMode === "pinch-candidate") {
            if (this.isExpandedLike())
                this.clearMinimizeRubberBand(true);
            else
                this.clearExpandPreview(true);
        }
        else if (this.gestureMode === "pinch-active-expand") {
            this.clearExpandPreview(false);
        }
        else if (this.gestureMode === "pinch-active-minimize") {
            this.clearMinimizeRubberBand(false);
        }
        if (e.touches.length === 0) {
            this.deactivateShield();
            this.gestureSuppressed = false;
            if (!this.isExpandedLike())
                this.gestureMode = "idle";
            this.pinchTouchIdA = null;
            this.pinchTouchIdB = null;
            this.pinchStartDistance = 0;
            this.pinchCurrentScale = 1;
            this.pinchCandidateCardIndex = -1;
            this.pinchCentroid.x = 0;
            this.pinchCentroid.y = 0;
        }
        else if (e.touches.length === 1 && !this.isExpandedLike()) {
            this.beginSingleTouch(e.touches[0]);
        }
    }
    distance(t1, t2) {
        return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
    }
    getTouchById(list, id) {
        if (id === null)
            return null;
        for (let i = 0; i < list.length; i++) {
            if (list[i].identifier === id)
                return list[i];
        }
        return null;
    }
    updatePinchCentroid(t1, t2) {
        this.pinchCentroid.x = (t1.clientX + t2.clientX) * 0.5;
        this.pinchCentroid.y = (t1.clientY + t2.clientY) * 0.5;
    }
    showExpandPreview(rect, scale) {
        if (!this.previewGhostEl)
            return;
        const origin = this.computeLocalOrigin(rect, this.pinchCentroid);
        Object.assign(this.previewGhostEl.style, {
            left: `${Math.round(rect.x)}px`,
            top: `${Math.round(rect.y)}px`,
            width: `${Math.round(rect.width)}px`,
            height: `${Math.round(rect.height)}px`,
            opacity: `${this.mobileOpts.pinchPreviewOpacity}`,
            borderRadius: `${Math.max(12, Math.round(Math.min(rect.width, rect.height) * 0.1))}px`,
            transformOrigin: `${origin.x}px ${origin.y}px`,
            transform: `translate3d(0,0,0) scale(${scale})`,
        });
    }
    clearExpandPreview(animated = true) {
        if (!this.previewGhostEl)
            return;
        this.previewGhostEl.style.transition = animated ? "opacity 140ms ease, transform 140ms ease" : "opacity 0ms linear, transform 0ms linear";
        this.previewGhostEl.style.opacity = "0";
        this.previewGhostEl.style.transform = "translate3d(0,0,0) scale(1)";
        if (animated) {
            window.setTimeout(() => {
                if (!this.previewGhostEl)
                    return;
                this.previewGhostEl.style.transition = "opacity 140ms ease, transform 80ms linear";
            }, 150);
        }
        else {
            this.previewGhostEl.style.transition = "opacity 140ms ease, transform 80ms linear";
        }
    }
    applyMinimizeRubberBand(scale) {
        if (!this.shellEl)
            return;
        const rect = this.lastExpandedViewportRect ?? this.computeExpandedRect();
        const origin = this.computeLocalOrigin(rect, this.pinchCentroid);
        this.shellEl.style.transition = "transform 80ms linear, border-radius 80ms linear";
        this.shellEl.style.transformOrigin = `${origin.x}px ${origin.y}px`;
        this.shellEl.style.transform = `translate3d(0,0,0) scale(${scale})`;
    }
    clearMinimizeRubberBand(animated = true) {
        if (!this.shellEl)
            return;
        this.shellEl.style.transition = animated ? "transform 140ms ease, border-radius 140ms ease" : "transform 0ms linear, border-radius 0ms linear";
        this.shellEl.style.transform = "translate3d(0,0,0) scale(1)";
        if (animated) {
            window.setTimeout(() => {
                if (!this.shellEl || !this.isExpandedLike())
                    return;
                this.shellEl.style.transition =
                    `transform ${this.mobileOpts.expandDurationMs}ms ${this.mobileOpts.animationCurve}, ` +
                        `border-radius ${this.mobileOpts.expandDurationMs}ms ${this.mobileOpts.animationCurve}`;
            }, 150);
        }
        else if (this.isExpandedLike()) {
            this.shellEl.style.transition =
                `transform ${this.mobileOpts.expandDurationMs}ms ${this.mobileOpts.animationCurve}, ` +
                    `border-radius ${this.mobileOpts.expandDurationMs}ms ${this.mobileOpts.animationCurve}`;
        }
    }
    activateShield(rect) {
        if (!this.pinchShieldEl)
            return;
        this.positionShieldToRect(rect);
        this.pinchShieldEl.style.opacity = "1";
        this.pinchShieldEl.style.pointerEvents = "auto";
    }
    deactivateShield() {
        if (!this.pinchShieldEl)
            return;
        this.pinchShieldEl.style.opacity = "0";
        this.pinchShieldEl.style.pointerEvents = "none";
    }
    isShieldActive() {
        return !!this.pinchShieldEl && this.pinchShieldEl.style.pointerEvents === "auto";
    }
    positionShieldToRect(rect) {
        if (!this.pinchShieldEl)
            return;
        const pad = this.mobileOpts.pinchZonePaddingPx;
        Object.assign(this.pinchShieldEl.style, {
            left: `${Math.round(rect.x - pad)}px`,
            top: `${Math.round(rect.y - pad)}px`,
            width: `${Math.round(rect.width + pad * 2)}px`,
            height: `${Math.round(rect.height + pad * 2)}px`,
        });
    }
    pointerSuppressFor(ms) {
        this.pointerSuppressUntil = Math.max(this.pointerSuppressUntil, performance.now() + Math.max(0, ms));
    }
    isSceneSurfaceTarget(target) {
        const el = target;
        if (!el)
            return false;
        if (el === this.rendererDom)
            return true;
        try {
            if (el.closest?.("#zenith-foreground-overlay-host") != null)
                return true;
        }
        catch { }
        return el instanceof Element && el.closest("canvas") === this.rendererDom;
    }
    isTopLayerFixedUiTarget(target) {
        const el = target;
        if (!el)
            return false;
        try {
            if (el.closest?.('[data-jamos-settings-panel="1"], #system-overview-screen, #system-overview-backdrop, #zenith-foreground-overlay-host') != null)
                return true;
        }
        catch { }
        let cur = el;
        let depth = 0;
        while (cur && depth < 8) {
            try {
                const cs = window.getComputedStyle(cur);
                const zi = Number.parseInt(cs.zIndex || "", 10);
                if (cs.position === "fixed" && Number.isFinite(zi) && zi >= 10000)
                    return true;
            }
            catch { }
            cur = cur.parentElement;
            depth += 1;
        }
        return false;
    }
    shouldSuppressPointerLikeEvent(target) {
        const node = target;
        if (this.gestureSuppressed)
            return true;
        if (performance.now() < this.pointerSuppressUntil) {
            if (node && this.portalEl?.contains(node))
                return false;
            if (node && this.expandBtn?.contains(node))
                return false;
            if (this.isTopLayerFixedUiTarget(node))
                return false;
            return true;
        }
        if (this.isExpandedLike()) {
            if (!node)
                return true;
            if (this.portalEl?.contains(node))
                return false;
            if (this.expandBtn?.contains(node))
                return false;
            if (this.isTopLayerFixedUiTarget(node))
                return false;
            if (this.isAdvancedMode()) {
                if (this.isSceneSurfaceTarget(node))
                    return false;
            }
            return true;
        }
        return false;
    }
    resetGestureState() {
        if (!this.isExpandedLike())
            this.gestureMode = "idle";
        this.singleTouchStartX = 0;
        this.singleTouchStartY = 0;
        this.singleTouchStartTime = 0;
        this.pinchTouchIdA = null;
        this.pinchTouchIdB = null;
        this.pinchStartDistance = 0;
        this.pinchCurrentScale = 1;
        this.pinchCandidateCardIndex = -1;
        this.pinchCentroid.x = 0;
        this.pinchCentroid.y = 0;
        this.gestureSuppressed = false;
        this.deactivateShield();
        this.clearExpandPreview(false);
        this.clearMinimizeRubberBand(false);
    }
    onExpandButtonPointerDown = (e) => {
        e.preventDefault();
        e.stopPropagation();
        armZenithRouteSuppression();
        this.pointerSuppressFor(this.mobileOpts.pointerSuppressMs);
    };
    onExpandButtonTouchStart = (e) => {
        e.stopPropagation();
        armZenithRouteSuppression();
        this.pointerSuppressFor(this.mobileOpts.pointerSuppressMs);
    };
    onExpandButtonClick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        armZenithRouteSuppression();
        this.pointerSuppressFor(this.mobileOpts.pointerSuppressMs);
        if (this.isExpandedLike()) {
            // Minimize
            if (this.isAdvancedMode()) {
                this.minimizeLiveCard();
            }
            else {
                this.minimizeToLiveCard();
            }
            this.hideAdvancedGlass();
        }
        else {
            // Maximize
            this.triggerMaximize();
        }
    };
    onWindowPointerBlockCapture = (e) => {
        if (!this.canUseController())
            return;
        if (!this.shouldSuppressPointerLikeEvent(e.target))
            return;
        const node = e.target;
        if (this.portalEl?.contains(node))
            return;
        if (this.expandBtn?.contains(node))
            return;
        e.stopPropagation();
        try {
            e.preventDefault?.();
        }
        catch { }
    };
    onTouchStart = (e) => {
        if (!this.canUseController())
            return;
        if (this.isInteractionBlocked())
            return;
        if (this.isExpandedLike()) {
            if (e.touches.length === 2) {
                this.gestureMode = "single-pending";
                this.singleTouchStartTime = performance.now();
                this.singleTouchStartX = e.touches[0].clientX;
                this.singleTouchStartY = e.touches[0].clientY;
                this.tryStartPinchCandidate(e);
            }
            return;
        }
        if (e.touches.length === 1) {
            this.beginSingleTouch(e.touches[0]);
            return;
        }
        if (e.touches.length === 2) {
            if (this.gestureMode === "idle") {
                this.singleTouchStartTime = performance.now();
                this.singleTouchStartX = e.touches[0].clientX;
                this.singleTouchStartY = e.touches[0].clientY;
            }
            this.tryStartPinchCandidate(e);
        }
    };
    onTouchMove = (e) => {
        if (!this.canUseController())
            return;
        if (this.gestureMode === "single-pending" && e.touches.length === 1) {
            const t = e.touches[0];
            const move = Math.hypot(t.clientX - this.singleTouchStartX, t.clientY - this.singleTouchStartY);
            if (move > this.mobileOpts.dragStartThresholdPx)
                this.gestureMode = "single-dragging";
            return;
        }
        if (e.touches.length >= 2)
            this.updatePinch(e);
    };
    onTouchEnd = (e) => {
        if (!this.canUseController())
            return;
        this.finishTouchSequence(e);
    };
    onTouchCancel = (e) => {
        if (!this.canUseController())
            return;
        this.finishTouchSequence(e);
    };
}

