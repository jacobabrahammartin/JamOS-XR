function applyBackdropFilter(style, value) {
    style.backdropFilter = value;
    style.setProperty("-webkit-backdrop-filter", value);
}
const CORE_DEFAULTS = {
    enabled: true,
    behaviorMode: "advanced",
    buttonSizePx: 44,
    expandDurationMs: 800,
    minimizeDurationMs: 800,
    animationCurve: "cubic-bezier(0.19, 1, 0.22, 1)",
    expandedInsetLeftPx: 16,
    expandedInsetRightPx: 16,
    expandedInsetTopPx: 16,
    expandedInsetBottomPx: 16,
    expandedBorderRadiusPx: 22,
    maxExpandedWidthPx: 1180,
    maxExpandedHeightPx: 860,
    backdropOpacity: 0.18,
    blurPx: 14,
    shellBackground: "linear-gradient(180deg, rgba(12,18,24,0.94), rgba(8,12,18,0.92))",
    shellBorder: "1px solid rgba(125, 242, 255, 0.16)",
    shellShadow: "0 30px 60px rgba(0,0,0,0.42), 0 0 0 1px rgba(255,255,255,0.04) inset",
    contentColor: "#eafcff",
    overlayZIndex: 10060,
};
export class ZenithExpanderCore {
    rail;
    camera;
    rendererDom;
    opts;
    canExpandCardCb;
    renderContentCb;
    isInteractionBlockedCb;
    onExpandStartCb;
    onExpandEndCb;
    onMinimizeStartCb;
    onMinimizeEndCb;
    isDestroyed = false;
    isEnabled = true;
    overlayMode = "idle";
    expandedIndex = null;
    lastKnownCardRect = null;
    lastExpandedViewportRect = null;
    advancedAnimTimer = null;
    portalEl = null;
    backdropEl = null;
    shellEl = null;
    headerEl = null;
    titleEl = null;
    overlayHeaderBtn = null;
    glassInnerEl = null;
    contentScrollerEl = null;
    // Req 9: Frosted glass is now a 3D mesh in CardRail (zenithGlass), not a DOM overlay
    // No advancedGlassEl needed
    constructor(options) {
        this.rail = options.rail;
        this.camera = options.camera ?? null;
        this.rendererDom = options.rendererDom;
        this.opts = { ...CORE_DEFAULTS, ...options };
        this.canExpandCardCb = options.canExpandCard;
        this.renderContentCb = options.renderContent;
        this.isInteractionBlockedCb = options.isInteractionBlocked;
        this.onExpandStartCb = options.onExpandStart;
        this.onExpandEndCb = options.onExpandEnd;
        this.onMinimizeStartCb = options.onMinimizeStart;
        this.onMinimizeEndCb = options.onMinimizeEnd;
        this.isEnabled = !!this.opts.enabled;
        this.buildOverlayDom();
        this.buildAdvancedGlassOverlay();
        window.addEventListener("resize", this.onViewportResizeEvent, { passive: true });
    }
    destroy() {
        if (this.isDestroyed)
            return;
        this.isDestroyed = true;
        if (this.advancedAnimTimer != null) {
            window.clearTimeout(this.advancedAnimTimer);
            this.advancedAnimTimer = null;
        }
        window.removeEventListener("resize", this.onViewportResizeEvent);
        this.backdropEl?.removeEventListener("click", this.onBackdropClick);
        this.overlayHeaderBtn?.removeEventListener("click", this.onHeaderMinimizeClick);
        this.portalEl?.remove();
        this.portalEl = null;
        this.backdropEl = null;
        this.shellEl = null;
        this.headerEl = null;
        this.titleEl = null;
        this.overlayHeaderBtn = null;
        this.glassInnerEl = null;
        this.contentScrollerEl = null;
    }
    setRail(nextRail) {
        if (!nextRail)
            return;
        this.rail = nextRail;
    }
    setCamera(camera) {
        this.camera = camera;
    }
    setEnabled(enabled) {
        this.isEnabled = !!enabled;
        if (!this.isEnabled && this.isExpandedLike()) {
            if (this.isAdvancedMode()) {
                try {
                    this.rail?.setZenithExpanded?.(this.expandedIndex ?? this.getFocusedCardIndex(), false, this.camera ?? undefined, null, { blurPx: this.opts.blurPx });
                }
                catch { }
                document.body.classList.remove("zenith-active");
                document.body.classList.remove("zenith-rail-active");
                this.hideAdvancedGlass();
            }
            this.forceCloseOverlay();
            this.releaseRailInputLock();
        }
    }
    isExpanded() {
        return this.isExpandedLike();
    }
    getExpandedCardIndex() {
        return this.expandedIndex;
    }
    triggerMaximize(originViewport) {
        if (!this.canUseController())
            return;
        if (this.isExpandedLike())
            return;
        const cardIndex = this.getFocusedCardIndex();
        if (!this.canExpandCard(cardIndex))
            return;
        const rect = this.readCardRect(cardIndex);
        if (!rect)
            return;
        this.lastKnownCardRect = rect;
        if (this.isAdvancedMode()) {
            this.expandLiveCard(cardIndex);
        }
        else {
            this.expandFromCardRect(cardIndex, rect, originViewport);
        }
    }
    minimize(originViewport) {
        if (!this.isExpandedLike())
            return;
        if (this.isAdvancedMode())
            this.minimizeLiveCard();
        else
            this.minimizeToLiveCard(originViewport);
    }
    canUseController() {
        return this.isEnabled && !this.isDestroyed;
    }
    isExpandedLike() {
        return this.overlayMode === "animating-expand" || this.overlayMode === "expanded" || this.overlayMode === "animating-minimize";
    }
    isAdvancedMode() {
        return this.opts.behaviorMode === "advanced";
    }
    buildOverlayDom() {
        this.portalEl = document.createElement("div");
        this.portalEl.className = "jamos-zenith-expander-portal";
        Object.assign(this.portalEl.style, {
            position: "fixed",
            inset: "0",
            zIndex: String(this.opts.overlayZIndex),
            pointerEvents: "none",
        });
        this.backdropEl = document.createElement("div");
        this.backdropEl.className = "jamos-zenith-expander-backdrop";
        Object.assign(this.backdropEl.style, {
            position: "absolute",
            inset: "0",
            background: `rgba(0,0,0,${this.opts.backdropOpacity})`,
            opacity: "0",
            transition: `opacity ${this.opts.expandDurationMs}ms ${this.opts.animationCurve}`,
            backdropFilter: `blur(${this.opts.blurPx}px)`,
            WebkitBackdropFilter: `blur(${this.opts.blurPx}px)`,
            pointerEvents: "none",
        });
        this.backdropEl.addEventListener("click", this.onBackdropClick);
        this.shellEl = document.createElement("div");
        this.shellEl.className = "jamos-zenith-expander-shell";
        Object.assign(this.shellEl.style, {
            position: "absolute",
            left: "0px",
            top: "0px",
            width: "0px",
            height: "0px",
            borderRadius: `${this.opts.expandedBorderRadiusPx}px`,
            overflow: "hidden",
            background: this.opts.shellBackground,
            border: this.opts.shellBorder,
            boxShadow: this.opts.shellShadow,
            transformOrigin: "top left",
            transform: "translate3d(0,0,0) scale(1)",
            transition: `transform ${this.opts.expandDurationMs}ms ${this.opts.animationCurve}, ` +
                `border-radius ${this.opts.expandDurationMs}ms ${this.opts.animationCurve}`,
            pointerEvents: "none",
            willChange: "transform, border-radius, opacity",
            contain: "layout paint style",
            isolation: "isolate",
            backfaceVisibility: "hidden",
            transformStyle: "preserve-3d",
        });
        this.glassInnerEl = document.createElement("div");
        this.glassInnerEl.className = "jamos-zenith-expander-glass";
        Object.assign(this.glassInnerEl.style, {
            position: "absolute",
            inset: "8px",
            borderRadius: `calc(${this.opts.expandedBorderRadiusPx}px - 8px)`,
            background: "linear-gradient(180deg, rgba(255,255,255,0.09), rgba(255,255,255,0.04))",
            backdropFilter: "blur(0px) saturate(115%)",
            WebkitBackdropFilter: "blur(0px) saturate(115%)",
            opacity: "0",
            transition: `opacity ${this.opts.expandDurationMs}ms ${this.opts.animationCurve}, ` +
                `backdrop-filter ${this.opts.expandDurationMs}ms ${this.opts.animationCurve}, ` +
                `-webkit-backdrop-filter ${this.opts.expandDurationMs}ms ${this.opts.animationCurve}`,
            pointerEvents: "none",
            zIndex: "0",
        });
        this.headerEl = document.createElement("div");
        this.headerEl.className = "jamos-zenith-expander-header";
        Object.assign(this.headerEl.style, {
            position: "sticky",
            top: "0",
            zIndex: "2",
            display: "grid",
            gridTemplateColumns: "1fr auto",
            alignItems: "center",
            gap: "12px",
            padding: "max(10px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) 10px max(12px, env(safe-area-inset-left))",
            background: "linear-gradient(180deg, rgba(8,12,18,0.88), rgba(8,12,18,0.52), rgba(8,12,18,0.00))",
            pointerEvents: "none",
        });
        this.titleEl = document.createElement("div");
        Object.assign(this.titleEl.style, {
            minWidth: "0",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            color: "rgba(224,250,255,0.92)",
            fontSize: "0.92rem",
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            fontWeight: "600",
            pointerEvents: "none",
        });
        this.overlayHeaderBtn = document.createElement("button");
        this.overlayHeaderBtn.type = "button";
        this.overlayHeaderBtn.setAttribute("aria-label", "Minimize card");
        this.overlayHeaderBtn.innerHTML = this.getMinimizeIconSvg();
        Object.assign(this.overlayHeaderBtn.style, {
            width: `${this.opts.buttonSizePx}px`,
            height: `${this.opts.buttonSizePx}px`,
            borderRadius: "999px",
            border: "1px solid rgba(120, 240, 255, 0.35)",
            background: "rgba(10, 24, 34, 0.44)",
            color: "#d7fbff",
            backdropFilter: `blur(${Math.max(6, this.opts.blurPx)}px)`,
            WebkitBackdropFilter: `blur(${Math.max(6, this.opts.blurPx)}px)`,
            boxShadow: "0 10px 24px rgba(0,0,0,0.28)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "0",
            margin: "0",
            cursor: "pointer",
            pointerEvents: "auto",
            touchAction: "manipulation",
        });
        this.overlayHeaderBtn.addEventListener("click", this.onHeaderMinimizeClick, { passive: false });
        this.headerEl.appendChild(this.titleEl);
        this.headerEl.appendChild(this.overlayHeaderBtn);
        this.contentScrollerEl = document.createElement("div");
        this.contentScrollerEl.className = "jamos-zenith-expander-content";
        Object.assign(this.contentScrollerEl.style, {
            position: "absolute",
            inset: "0",
            overflowX: "hidden",
            overflowY: "auto",
            overscrollBehavior: "contain",
            WebkitOverflowScrolling: "touch",
            padding: "max(14px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right)) max(18px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left))",
            opacity: "0",
            transition: "opacity 240ms ease",
            color: this.opts.contentColor,
            pointerEvents: "auto",
            touchAction: "pan-y",
            zIndex: "1",
        });
        this.shellEl.appendChild(this.glassInnerEl);
        this.shellEl.appendChild(this.contentScrollerEl);
        this.shellEl.appendChild(this.headerEl);
        this.portalEl.appendChild(this.backdropEl);
        this.portalEl.appendChild(this.shellEl);
        // Advanced/live-card mode should never let a DOM shell steal interaction from
        // the real maximized 3D card. Keep the fallback overlay inert even if some
        // external path mounts it during an advanced session.
        if (this.isAdvancedMode()) {
            this.portalEl.style.pointerEvents = "none";
            this.backdropEl.style.pointerEvents = "none";
            this.shellEl.style.pointerEvents = "none";
            this.headerEl.style.pointerEvents = "none";
            this.contentScrollerEl.style.pointerEvents = "none";
        }
    }
    ensureOverlayMounted() {
        if (!this.portalEl || !this.backdropEl || !this.shellEl)
            return;
        if (!this.portalEl.isConnected)
            document.body.appendChild(this.portalEl);
        this.portalEl.style.pointerEvents = "auto";
        this.backdropEl.style.pointerEvents = "auto";
        this.shellEl.style.pointerEvents = "auto";
    }
    forceCloseOverlay() {
        this.portalEl?.remove();
        if (this.portalEl)
            this.portalEl.style.pointerEvents = "none";
        if (this.backdropEl)
            this.backdropEl.style.opacity = "0";
        if (this.shellEl) {
            this.shellEl.style.pointerEvents = "none";
            this.shellEl.style.transform = "translate3d(0,0,0) scale(1)";
        }
        if (this.contentScrollerEl) {
            this.contentScrollerEl.style.opacity = "0";
            this.contentScrollerEl.innerHTML = "";
        }
        if (this.glassInnerEl) {
            this.glassInnerEl.style.opacity = "0";
            applyBackdropFilter(this.glassInnerEl.style, "blur(0px) saturate(115%)");
        }
        this.hideAdvancedGlass();
        this.expandedIndex = null;
        this.lastKnownCardRect = null;
        this.lastExpandedViewportRect = null;
        this.overlayMode = "idle";
        try {
            this.rail?.clearZenithCustomScaleMul?.();
        }
        catch { }
        try {
            this.rail?.setZenithResizeActive?.(false);
        }
        catch { }
        if (this.advancedAnimTimer != null) {
            window.clearTimeout(this.advancedAnimTimer);
            this.advancedAnimTimer = null;
        }
    }
    getFocusedCardIndex() {
        const railAny = this.rail;
        if (typeof railAny.getFocusedIndex === "function") {
            const idx = railAny.getFocusedIndex();
            return Number.isFinite(idx) ? Math.max(0, idx | 0) : 0;
        }
        return Math.max(0, Math.round(railAny?.index ?? 0));
    }
    getRailItem(index) {
        const railAny = this.rail;
        try {
            if (typeof railAny.getItem === "function")
                return railAny.getItem(index) ?? null;
        }
        catch { }
        return null;
    }
    canExpandCard(index) {
        if (index < 0)
            return false;
        if (this.isInteractionBlocked())
            return false;
        if (this.canExpandCardCb)
            return !!this.canExpandCardCb(index, this.rail);
        const item = this.getRailItem(index);
        if (!item)
            return false;
        const label = String(item.label ?? "").trim();
        const sub = String(item.sub ?? "").trim();
        const desc = String(item.desc ?? "").trim();
        return !!(label || sub || desc);
    }
    isInteractionBlocked() {
        if (this.isInteractionBlockedCb?.())
            return true;
        if (window.__JAMOS_VIDEO_MODAL_OPEN__ === true)
            return true;
        return false;
    }
    readCardRect(index) {
        const railAny = this.rail;
        const normalizeRect = (r) => {
            if (!r)
                return null;
            const src = (r && typeof r === "object" && "rect" in r && r.rect) ? r.rect : r;
            const width = Math.max(1, Number(src.w ?? src.width ?? 0));
            const height = Math.max(1, Number(src.h ?? src.height ?? 0));
            const x = Number(src.x ?? 0);
            const y = Number(src.y ?? 0);
            if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height))
                return null;
            return { x, y, width, height };
        };
        try {
            if (typeof railAny.getCardFramePageRect === "function") {
                const frameRect = normalizeRect(railAny.getCardFramePageRect(index, this.camera ?? undefined));
                if (frameRect)
                    return frameRect;
            }
        }
        catch { }
        try {
            if (typeof railAny.getCardDescPageRect === "function") {
                const descRect = normalizeRect(railAny.getCardDescPageRect(index, this.camera ?? undefined));
                if (descRect)
                    return descRect;
            }
        }
        catch { }
        return null;
    }
    getViewportSafeBounds() {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        let left = Math.max(8, this.opts.expandedInsetLeftPx);
        let right = Math.max(left + 40, vw - Math.max(8, this.opts.expandedInsetRightPx));
        let top = Math.max(8, this.opts.expandedInsetTopPx);
        const bottom = Math.max(top + 40, vh - Math.max(8, this.opts.expandedInsetBottomPx));
        const pushTopBy = (el, pad = 8) => {
            if (!(el instanceof HTMLElement))
                return;
            const cs = window.getComputedStyle(el);
            if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity || "1") < 0.05)
                return;
            const r = el.getBoundingClientRect();
            if (r.width <= 1 || r.height <= 1)
                return;
            if (r.bottom <= 0 || r.top >= vh)
                return;
            top = Math.max(top, Math.round(r.bottom + pad));
            left = Math.max(left, Math.round(Math.min(r.left, left)));
            right = Math.min(right, Math.round(Math.max(r.right, right)));
        };
        pushTopBy(document.getElementById("media-player-root"), 10);
        pushTopBy(document.getElementById("a11y-btn"), 8);
        pushTopBy(document.getElementById("ops-btn"), 8);
        const titleEl = document.querySelector(".title");
        pushTopBy(titleEl, 8);
        return { left: Math.max(8, left), top: Math.max(8, top), right: Math.min(vw - 8, right), bottom: Math.min(vh - 8, bottom) };
    }
    computeExpandedRect() {
        const bounds = this.getViewportSafeBounds();
        const availableWidth = Math.max(1, bounds.right - bounds.left);
        const availableHeight = Math.max(1, bounds.bottom - bounds.top);
        const width = Math.min(this.opts.maxExpandedWidthPx, availableWidth);
        const height = Math.min(this.opts.maxExpandedHeightPx, availableHeight);
        return {
            x: Math.round(bounds.left + Math.max(0, (availableWidth - width) * 0.5)),
            y: Math.round(bounds.top),
            width: Math.round(width),
            height: Math.round(height),
        };
    }
    computeTransformFromRects(source, target) {
        const scaleX = source.width / target.width;
        const scaleY = source.height / target.height;
        const translateX = source.x - target.x;
        const translateY = source.y - target.y;
        return `translate3d(${translateX}px, ${translateY}px, 0) scale(${scaleX}, ${scaleY})`;
    }
    computeLocalOrigin(rect, viewportPoint) {
        const x = Math.max(0, Math.min(rect.width, viewportPoint.x - rect.x));
        const y = Math.max(0, Math.min(rect.height, viewportPoint.y - rect.y));
        return { x, y };
    }
    pointInsideRect(x, y, rect, pad = 0) {
        return x >= rect.x - pad && x <= rect.x + rect.width + pad && y >= rect.y - pad && y <= rect.y + rect.height + pad;
    }
    fillOverlayContent(cardIndex) {
        if (!this.contentScrollerEl)
            return;
        this.contentScrollerEl.innerHTML = "";
        const custom = this.renderContentCb?.(cardIndex, this.rail);
        const mount = this.normalizeContent(custom, cardIndex);
        if (mount) {
            this.contentScrollerEl.appendChild(mount);
            return;
        }
        const item = this.getRailItem(cardIndex);
        const fallback = this.buildDefaultContentNode({
            title: String(item?.label ?? "").trim(),
            subtitle: String(item?.sub ?? "").trim(),
            body: String(item?.desc ?? "").trim(),
        });
        this.contentScrollerEl.appendChild(fallback);
    }
    normalizeContent(input, cardIndex) {
        if (input == null)
            return null;
        if (typeof input === "string")
            return this.buildDefaultContentNode({ body: input });
        if (input instanceof HTMLElement || input instanceof DocumentFragment)
            return input;
        if (typeof input === "object") {
            const data = input;
            return this.buildDefaultContentNode({
                title: data.title ?? String(this.getRailItem(cardIndex)?.label ?? "").trim(),
                subtitle: data.subtitle ?? String(this.getRailItem(cardIndex)?.sub ?? "").trim(),
                body: data.body ?? String(this.getRailItem(cardIndex)?.desc ?? "").trim(),
                footer: data.footer ?? "",
            });
        }
        return null;
    }
    buildDefaultContentNode(data) {
        const root = document.createElement("div");
        Object.assign(root.style, {
            minHeight: "100%",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            paddingTop: `${this.opts.buttonSizePx + 18}px`,
        });
        const title = String(data.title ?? "").trim();
        const subtitle = String(data.subtitle ?? "").trim();
        const body = String(data.body ?? "").trim();
        const footer = String(data.footer ?? "").trim();
        if (title) {
            const h = document.createElement("h1");
            h.textContent = title;
            Object.assign(h.style, {
                margin: "0",
                fontSize: "clamp(1.5rem, 3.2vw, 2.4rem)",
                lineHeight: "1.08",
                fontWeight: "700",
                letterSpacing: "-0.02em",
                color: "#f2fdff",
            });
            root.appendChild(h);
        }
        if (subtitle) {
            const s = document.createElement("p");
            s.textContent = subtitle;
            Object.assign(s.style, {
                margin: "0",
                fontSize: "clamp(0.96rem, 1.25vw, 1.06rem)",
                lineHeight: "1.5",
                color: "rgba(210, 248, 255, 0.82)",
            });
            root.appendChild(s);
        }
        if (body) {
            const b = document.createElement("div");
            b.textContent = body;
            Object.assign(b.style, {
                marginTop: "8px",
                whiteSpace: "pre-wrap",
                fontSize: "clamp(1rem, 1.1vw, 1.08rem)",
                lineHeight: "1.68",
                color: "rgba(236, 252, 255, 0.94)",
                maxWidth: "88ch",
            });
            root.appendChild(b);
        }
        if (footer) {
            const f = document.createElement("div");
            f.textContent = footer;
            Object.assign(f.style, {
                marginTop: "12px",
                fontSize: "0.92rem",
                lineHeight: "1.5",
                color: "rgba(162, 232, 246, 0.78)",
            });
            root.appendChild(f);
        }
        return root;
    }
    setOverlayTitle(cardIndex) {
        if (!this.titleEl)
            return;
        const item = this.getRailItem(cardIndex);
        const title = String(item?.label ?? item?.title ?? `Card ${cardIndex + 1}`).trim();
        this.titleEl.textContent = title || `Card ${cardIndex + 1}`;
    }
    expandFromCardRect(cardIndex, sourceRect, originViewport) {
        if (!this.portalEl || !this.backdropEl || !this.shellEl || !this.contentScrollerEl || !this.glassInnerEl)
            return;
        this.ensureOverlayMounted();
        this.expandedIndex = cardIndex;
        this.overlayMode = "animating-expand";
        this.applyRailInputLock(true);
        this.setOverlayTitle(cardIndex);
        this.fillOverlayContent(cardIndex);
        const targetRect = this.computeExpandedRect();
        this.lastExpandedViewportRect = targetRect;
        const fallbackOrigin = { x: sourceRect.x + sourceRect.width * 0.5, y: sourceRect.y + sourceRect.height * 0.5 };
        const localOrigin = this.computeLocalOrigin(targetRect, originViewport ?? fallbackOrigin);
        const startTransform = this.computeTransformFromRects(sourceRect, targetRect);
        Object.assign(this.shellEl.style, {
            left: `${targetRect.x}px`,
            top: `${targetRect.y}px`,
            width: `${targetRect.width}px`,
            height: `${targetRect.height}px`,
            borderRadius: `${Math.max(12, Math.round(Math.min(sourceRect.width, sourceRect.height) * 0.1))}px`,
            transformOrigin: `${localOrigin.x}px ${localOrigin.y}px`,
            transform: startTransform,
            transition: `transform ${this.opts.expandDurationMs}ms ${this.opts.animationCurve}, ` +
                `border-radius ${this.opts.expandDurationMs}ms ${this.opts.animationCurve}`,
        });
        this.contentScrollerEl.scrollTop = 0;
        this.contentScrollerEl.style.opacity = "0";
        this.backdropEl.style.opacity = "0";
        this.glassInnerEl.style.opacity = "0";
        applyBackdropFilter(this.glassInnerEl.style, "blur(0px) saturate(115%)");
        this.onExpandStartCb?.(cardIndex);
        this.dispatchExpandEvent(true, cardIndex);
        window.requestAnimationFrame(() => {
            if (!this.shellEl || !this.backdropEl || !this.contentScrollerEl || !this.glassInnerEl)
                return;
            this.backdropEl.style.opacity = "1";
            this.shellEl.style.borderRadius = `${this.opts.expandedBorderRadiusPx}px`;
            this.shellEl.style.transform = "translate3d(0,0,0) scale(1)";
            this.glassInnerEl.style.opacity = "1";
            applyBackdropFilter(this.glassInnerEl.style, `blur(${Math.max(10, this.opts.blurPx)}px) saturate(135%)`);
            window.setTimeout(() => {
                if (this.contentScrollerEl)
                    this.contentScrollerEl.style.opacity = "1";
            }, 120);
        });
        window.setTimeout(() => {
            if (this.overlayMode !== "animating-expand")
                return;
            this.overlayMode = "expanded";
            this.onExpandEndCb?.(cardIndex);
        }, this.opts.expandDurationMs + 24);
    }
    minimizeToLiveCard(originViewport) {
        if (!this.portalEl || !this.backdropEl || !this.shellEl || this.expandedIndex === null || !this.glassInnerEl)
            return;
        const index = this.expandedIndex;
        this.overlayMode = "animating-minimize";
        this.onMinimizeStartCb?.(index);
        this.dispatchExpandEvent(false, index);
        this.applyRailInputLock(true);
        const currentExpandedRect = this.lastExpandedViewportRect ?? this.computeExpandedRect();
        const freshRect = this.readCardRect(index) ?? this.lastKnownCardRect ?? currentExpandedRect;
        const fallbackOrigin = { x: currentExpandedRect.x + currentExpandedRect.width * 0.5, y: currentExpandedRect.y + currentExpandedRect.height * 0.5 };
        const localOrigin = this.computeLocalOrigin(currentExpandedRect, originViewport ?? fallbackOrigin);
        const backTransform = this.computeTransformFromRects(freshRect, currentExpandedRect);
        if (this.contentScrollerEl)
            this.contentScrollerEl.style.opacity = "0";
        this.backdropEl.style.opacity = "0";
        this.glassInnerEl.style.opacity = "0";
        applyBackdropFilter(this.glassInnerEl.style, "blur(0px) saturate(115%)");
        this.shellEl.style.transformOrigin = `${localOrigin.x}px ${localOrigin.y}px`;
        this.shellEl.style.borderRadius = `${Math.max(12, Math.round(Math.min(freshRect.width, freshRect.height) * 0.1))}px`;
        this.shellEl.style.transform = backTransform;
        window.setTimeout(() => {
            this.portalEl?.remove();
            if (this.portalEl)
                this.portalEl.style.pointerEvents = "none";
            this.expandedIndex = null;
            this.lastExpandedViewportRect = null;
            this.overlayMode = "idle";
            this.releaseRailInputLock();
            this.onMinimizeEndCb?.(index);
        }, this.opts.minimizeDurationMs + 24);
    }
    expandLiveCard(cardIndex) {
        const fitRect = this.computeExpandedRect();
        this.expandedIndex = cardIndex;
        this.lastExpandedViewportRect = fitRect;
        this.overlayMode = "animating-expand";
        this.applyRailInputLock(true);
        document.body.classList.add("zenith-active");
        // Rail mode: blur-fade timeline, badge, about section. Grid mode: don't.
        if (this.getCurrentLayoutMode() === "rail") {
            document.body.classList.add("zenith-rail-active");
        }
        else {
            document.body.classList.remove("zenith-rail-active");
        }
        this.onExpandStartCb?.(cardIndex);
        this.dispatchExpandEvent(true, cardIndex);
        try {
            this.rail?.setZenithExpanded?.(cardIndex, true, this.camera ?? undefined, fitRect, { blurPx: this.opts.blurPx });
        }
        catch { }
        // Show frosted glass overlay tracking the card
        this.showAdvancedGlass(cardIndex);
        if (this.advancedAnimTimer != null)
            window.clearTimeout(this.advancedAnimTimer);
        this.advancedAnimTimer = window.setTimeout(() => {
            this.advancedAnimTimer = null;
            if (this.expandedIndex === cardIndex) {
                this.overlayMode = "expanded";
                this.onExpandEndCb?.(cardIndex);
            }
        }, this.opts.expandDurationMs + 32);
    }
    minimizeLiveCard() {
        if (this.expandedIndex == null)
            return;
        const index = this.expandedIndex;
        this.overlayMode = "animating-minimize";
        this.onMinimizeStartCb?.(index);
        this.dispatchExpandEvent(false, index);
        document.body.classList.remove("zenith-active");
        document.body.classList.remove("zenith-rail-active");
        this.hideAdvancedGlass();
        try {
            this.rail?.setZenithExpanded?.(index, false, this.camera ?? undefined, null, { blurPx: this.opts.blurPx });
        }
        catch { }
        if (this.advancedAnimTimer != null)
            window.clearTimeout(this.advancedAnimTimer);
        this.advancedAnimTimer = window.setTimeout(() => {
            this.advancedAnimTimer = null;
            // Clear all stale state on collapse
            this.expandedIndex = null;
            this.lastExpandedViewportRect = null;
            this.lastKnownCardRect = null;
            this.overlayMode = "idle";
            this.releaseRailInputLock();
            // Clear custom scale and resize state
            try {
                this.rail?.clearZenithCustomScaleMul?.();
            }
            catch { }
            try {
                this.rail?.setZenithResizeActive?.(false);
            }
            catch { }
            this.onMinimizeEndCb?.(index);
        }, this.opts.minimizeDurationMs + 32);
    }
    applyRailInputLock(locked) {
        const keepRailInteractive = locked && this.isAdvancedMode() && this.getCurrentLayoutMode() === "rail";
        try {
            this.rail?.setInputLocked?.(keepRailInteractive ? false : locked);
        }
        catch { }
    }
    releaseRailInputLock() {
        this.applyRailInputLock(false);
    }
    handleViewportResize() {
        if (this.isAdvancedMode()) {
            if (this.isExpandedLike() && this.expandedIndex !== null) {
                const fit = this.computeExpandedRect();
                this.lastExpandedViewportRect = fit;
                try {
                    this.rail?.setZenithExpanded?.(this.expandedIndex, true, this.camera ?? undefined, fit, { blurPx: this.opts.blurPx });
                }
                catch { }
                this.updateAdvancedGlassPosition();
            }
            return;
        }
        if (this.isExpandedLike() && this.shellEl) {
            const rect = this.computeExpandedRect();
            this.lastExpandedViewportRect = rect;
            Object.assign(this.shellEl.style, {
                left: `${rect.x}px`,
                top: `${rect.y}px`,
                width: `${rect.width}px`,
                height: `${rect.height}px`,
            });
            if (this.expandedIndex !== null) {
                const liveCardRect = this.readCardRect(this.expandedIndex);
                if (liveCardRect)
                    this.lastKnownCardRect = liveCardRect;
            }
        }
    }
    syncButtonDescendantPointerEvents(button) {
        if (!button)
            return;
        try {
            button.querySelectorAll("svg, svg *, path, span, i").forEach((node) => {
                node.style.pointerEvents = "none";
            });
        }
        catch { }
    }
    dispatchExpandEvent(open, index) {
        const layoutMode = this.getCurrentLayoutMode();
        try {
            window.dispatchEvent(new CustomEvent("jamos:mobile-card-expand-change", { detail: { open, index, layoutMode, ts: Date.now() } }));
        }
        catch { }
        try {
            if (open)
                window.dispatchEvent(new CustomEvent("jamos-card-expanded", { detail: { index, layoutMode } }));
            else
                window.dispatchEvent(new CustomEvent("jamos-card-collapsed", { detail: { index, layoutMode } }));
        }
        catch { }
    }
    getExpandIconSvg() {
        return `
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" style="display:block;pointer-events:none;user-select:none">
        <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"
          fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none"/>
      </svg>
    `;
    }
    getMinimizeIconSvg() {
        return `
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" style="display:block;pointer-events:none;user-select:none">
        <path d="M10 4H4v6M14 20h6v-6M4 10l7-7M20 14l-7 7"
          fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none"/>
      </svg>
    `;
    }
    // ─── Advanced glass overlay ─────────────────────────────────────────
    // Glass panel is now a 3D mesh inside CardRail (zenithGlass), layered
    // correctly relative to video/text/dock in the WebGL scene.
    // These methods are kept as no-ops for API compatibility with Desktop/Mobile expanders.
    buildAdvancedGlassOverlay() {
        // No DOM element needed — glass lives in the 3D scene via CardRail.zenithGlass
    }
    showAdvancedGlass(_cardIndex) {
        // Driven by zenithT in CardRail.#layoutCard — no DOM needed
    }
    hideAdvancedGlass() {
        // Driven by zenithT in CardRail.#layoutCard — no DOM needed
    }
    positionAdvancedGlass(_rect) {
        // No DOM element to position — 3D mesh follows card group transform
    }
    updateAdvancedGlassPosition() {
        // No DOM element to update — 3D mesh follows card group transform
    }
    /** Get the current layout mode from the rail (rail vs grid) */
    getCurrentLayoutMode() {
        try {
            return this.rail?.layout === "grid" ? "grid" : "rail";
        }
        catch {
            return "rail";
        }
    }
    onViewportResizeEvent = () => {
        if (this.isDestroyed)
            return;
        this.handleViewportResize();
    };
    onBackdropClick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (this.isExpandedLike())
            this.minimize();
    };
    onHeaderMinimizeClick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (this.isExpandedLike())
            this.minimize();
    };
}
