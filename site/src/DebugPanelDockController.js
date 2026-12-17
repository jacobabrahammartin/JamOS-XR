import { isXRPresentationMode, onXRPresentationModeChange } from "./XRModeHooks.js";
function pass66DebugPanelsPaused() { try {
    return window.__jamosPass51?.isDOMPresenterPaused?.('dom-debug-panels') === true || window.__jamosBrowserAnimationGate?.isOwnerPaused?.('dom-debug-panels') === true;
}
catch { } return false; }
export class DebugPanelDockController {
    panels = new Map();
    active = false;
    currentState = "DEFAULT";
    lastDockedState = "DEFAULT";
    animationFrameId = null;
    resizeTimeout = null;
    isSystemAnimating = false;
    registrationCounter = 0;
    observerSuppressionTailMs = 56;
    resizeThresholdPx = 12;
    stripTopInsetPx = 8;
    stripBottomPaddingPx = 8;
    fallbackPanelWidthPx = 320;
    fallbackPanelHeightPx = 420;
    stackColumnGapPx = 16;
    stackTopInsetPx = 8;
    stackBottomPaddingPx = 12;
    stackScrollLerp = 0.18;
    stackScrollIdleEpsilonPx = 0.35;
    lastViewport = this.getViewportInfo();
    lastBucket = this.getLayoutProfile(this.lastViewport).bucket;
    lastStackMetrics = { maxScrollLeft: 0, maxScrollRight: 0 };
    stackScroll = {
        currentLeft: 0,
        targetLeft: 0,
        currentRight: 0,
        targetRight: 0,
        rafId: null,
    };
    onResizeBound = () => this.onResize();
    onKeyDownBound = (e) => this.onKeyDown(e);
    onWheelBound = (e) => this.onWheel(e);
    xrModeActive = isXRPresentationMode();
    pass66DomPresenterPaused = false;
    unbindXRMode = null;
    constructor(active = false) {
        this.unbindXRMode = onXRPresentationModeChange((active) => this.handleXRModeChanged(active));
        this.active = !!active;
        window.addEventListener("resize", this.onResizeBound, { passive: true });
        window.addEventListener("keydown", this.onKeyDownBound);
        window.addEventListener("wheel", this.onWheelBound, { passive: false, capture: true });
    }
    hasPanel(id) {
        return this.panels.has(id);
    }
    setActive(active) {
        this.active = !!active && !this.xrModeActive;
        if (!this.active) {
            this.stopStackScrollAnimation();
        }
    }
    isActive() {
        return this.active;
    }
    getState() {
        return this.currentState;
    }
    registerPanel(reg) {
        if (this.panels.has(reg.id))
            return;
        const runtime = {
            reg,
            observer: null,
            suppressObserverUntil: performance.now() + this.observerSuppressionTailMs,
            lastObservedLeft: 0,
            lastObservedTop: 0,
            originalTransition: null,
            order: this.registrationCounter++,
        };
        this.panels.set(reg.id, runtime);
        const element = reg.getElement();
        if (!element)
            return;
        this.cacheObservedPosition(runtime);
        runtime.observer = this.createObserver(runtime);
        runtime.observer.observe(element, {
            attributes: true,
            attributeFilter: ["style"],
        });
    }
    unregisterPanel(id) {
        const runtime = this.panels.get(id);
        if (!runtime)
            return;
        runtime.observer?.disconnect();
        this.panels.delete(id);
    }
    relayoutNow(durationMs = 0) {
        if (!this.active)
            return;
        if (this.currentState === "CUSTOM") {
            this.clampCustomPanelsIntoViewport();
            return;
        }
        this.animateToDockedState(this.lastDockedState, durationMs);
    }
    toggleDockedLayout(durationMs = 450) {
        if (!this.active || this.isSystemAnimating)
            return;
        const next = this.currentState === "STACKED_COLUMNS" ? "DEFAULT" : "STACKED_COLUMNS";
        this.currentState = next;
        this.lastDockedState = next;
        this.animateToDockedState(next, durationMs);
    }
    restoreDockedLayout(durationMs = 450) {
        if (!this.active || this.isSystemAnimating)
            return;
        this.currentState = this.lastDockedState;
        this.animateToDockedState(this.lastDockedState, durationMs);
    }
    handleXRModeChanged(active) {
        this.xrModeActive = active;
        this.setActive(active ? false : this.active);
    }
    releaseBrowserPresenterForImmersive(reason = 'immersive-entry') { this.pass66DomPresenterPaused = true; try {
        if (this.animationFrameId !== null)
            cancelAnimationFrame(this.animationFrameId);
    }
    catch { } ; this.animationFrameId = null; try {
        if (this.stackScroll.rafId !== null)
            cancelAnimationFrame(this.stackScroll.rafId);
    }
    catch { } ; this.stackScroll.rafId = null; try {
        console.debug('[DOMPresenterPause] DebugPanelDockController canceled RAF', { reason });
    }
    catch { } }
    resumeBrowserPresenterAfterImmersive(reason = 'immersive-exit') { this.pass66DomPresenterPaused = false; try {
        console.debug('[DOMPresenterPause] DebugPanelDockController resumed browser presenter', { reason });
    }
    catch { } }
    dispose() {
        this.unbindXRMode?.();
        this.unbindXRMode = null;
        if (this.animationFrameId !== null) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
        if (this.resizeTimeout !== null) {
            window.clearTimeout(this.resizeTimeout);
            this.resizeTimeout = null;
        }
        this.stopStackScrollAnimation();
        window.removeEventListener("resize", this.onResizeBound);
        window.removeEventListener("keydown", this.onKeyDownBound);
        window.removeEventListener("wheel", this.onWheelBound, true);
        this.panels.forEach((runtime) => {
            runtime.observer?.disconnect();
            this.setDragLocked(runtime, false);
            this.restoreTransition(runtime);
        });
        this.panels.clear();
        this.active = false;
        this.isSystemAnimating = false;
    }
    onKeyDown(e) {
        if (!this.active)
            return;
        if (this.isTypingTarget(e))
            return;
        if (e.altKey && e.key.toLowerCase() === "l") {
            e.preventDefault();
            this.toggleDockedLayout();
            return;
        }
        if (e.altKey && e.key.toLowerCase() === "r") {
            e.preventDefault();
            this.restoreDockedLayout();
        }
    }
    onResize() {
        const profile = this.getLayoutProfile(this.getViewportInfo());
        if (this.resizeTimeout !== null) {
            window.clearTimeout(this.resizeTimeout);
        }
        this.resizeTimeout = window.setTimeout(() => {
            const viewport = this.getViewportInfo();
            const bucket = this.getLayoutProfile(viewport).bucket;
            const widthDelta = Math.abs(viewport.width - this.lastViewport.width);
            const heightDelta = Math.abs(viewport.height - this.lastViewport.height);
            const bucketChanged = bucket !== this.lastBucket;
            const meaningfulResize = widthDelta >= this.resizeThresholdPx || heightDelta >= this.resizeThresholdPx;
            this.lastViewport = viewport;
            this.lastBucket = bucket;
            if (!bucketChanged && !meaningfulResize)
                return;
            if (!this.active)
                return;
            if (this.currentState === "CUSTOM") {
                this.clampCustomPanelsIntoViewport();
            }
            else {
                this.animateToDockedState(this.lastDockedState, 0);
            }
        }, profile.resizeDebounceMs);
    }
    onWheel(e) {
        if (!this.active)
            return;
        if (this.currentState !== "STACKED_COLUMNS")
            return;
        if (this.isSystemAnimating)
            return;
        const runtime = this.findRuntimeFromEventTarget(e.target);
        if (!runtime)
            return;
        const side = this.resolveStackedSide(runtime);
        const maxScroll = side === "left" ? this.lastStackMetrics.maxScrollLeft : this.lastStackMetrics.maxScrollRight;
        if (maxScroll <= 0.5)
            return;
        e.preventDefault();
        const delta = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * 16 : e.deltaY;
        if (side === "left") {
            this.stackScroll.targetLeft = this.clamp(this.stackScroll.targetLeft + delta, 0, maxScroll);
        }
        else {
            this.stackScroll.targetRight = this.clamp(this.stackScroll.targetRight + delta, 0, maxScroll);
        }
        this.startStackScrollAnimation();
    }
    createObserver(runtime) {
        return new MutationObserver(() => {
            if (!this.active || this.isSystemAnimating)
                return;
            if (performance.now() <= runtime.suppressObserverUntil)
                return;
            const element = runtime.reg.getElement();
            if (!element)
                return;
            const left = this.readLeftPx(element);
            const top = this.readTopPx(element);
            const moved = Math.abs(left - runtime.lastObservedLeft) > 0.5 || Math.abs(top - runtime.lastObservedTop) > 0.5;
            runtime.lastObservedLeft = left;
            runtime.lastObservedTop = top;
            if (!moved)
                return;
            this.currentState = "CUSTOM";
        });
    }
    animateToDockedState(state, durationMs) {
        if (this.animationFrameId !== null) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
        if (state !== "STACKED_COLUMNS") {
            this.stopStackScrollAnimation();
        }
        this.clampStackTargetsToMetrics();
        const placements = state === "DEFAULT"
            ? this.computeDefaultStripPlacements()
            : this.computeStackedPlacements(this.stackScroll.currentLeft, this.stackScroll.currentRight);
        const animations = [];
        placements.forEach((placement) => {
            const element = placement.runtime.reg.getElement();
            if (!element)
                return;
            this.prepareRuntimeForSystemMove(placement.runtime);
            animations.push({
                runtime: placement.runtime,
                startX: this.readLeftPx(element),
                startY: this.readTopPx(element),
                targetX: placement.x,
                targetY: placement.y,
            });
        });
        if (!animations.length) {
            this.currentState = state;
            this.lastDockedState = state;
            this.isSystemAnimating = false;
            return;
        }
        this.currentState = state;
        this.lastDockedState = state;
        this.isSystemAnimating = true;
        if (durationMs <= 0) {
            animations.forEach((anim) => {
                anim.runtime.reg.setPosition(anim.targetX, anim.targetY);
                this.cacheObservedPosition(anim.runtime);
            });
            this.finishSystemAnimation();
            return;
        }
        const startTime = performance.now();
        const animate = (now) => {
            if (this.pass66DomPresenterPaused || pass66DebugPanelsPaused()) {
                this.animationFrameId = null;
                return;
            }
            const progress = Math.min((now - startTime) / durationMs, 1);
            const ease = 1 - Math.pow(1 - progress, 4);
            animations.forEach((anim) => {
                const x = anim.startX + (anim.targetX - anim.startX) * ease;
                const y = anim.startY + (anim.targetY - anim.startY) * ease;
                anim.runtime.reg.setPosition(x, y);
            });
            if (progress < 1) {
                this.animationFrameId = requestAnimationFrame(animate);
            }
            else {
                animations.forEach((anim) => this.cacheObservedPosition(anim.runtime));
                this.finishSystemAnimation();
            }
        };
        this.animationFrameId = requestAnimationFrame(animate);
    }
    finishSystemAnimation() {
        this.animationFrameId = null;
        this.isSystemAnimating = false;
        const until = performance.now() + this.observerSuppressionTailMs;
        this.panels.forEach((runtime) => {
            runtime.suppressObserverUntil = until;
            this.setDragLocked(runtime, false);
            this.restoreTransition(runtime);
            this.cacheObservedPosition(runtime);
        });
        if (this.currentState === "STACKED_COLUMNS") {
            this.startStackScrollAnimation();
        }
    }
    clampCustomPanelsIntoViewport() {
        const viewport = this.getViewportInfo();
        const padding = 8;
        this.panels.forEach((runtime) => {
            const element = runtime.reg.getElement();
            if (!element)
                return;
            runtime.suppressObserverUntil = performance.now() + this.observerSuppressionTailMs;
            const rect = element.getBoundingClientRect();
            const clampedX = this.clamp(this.readLeftPx(element), padding, Math.max(padding, viewport.width - rect.width - padding));
            const clampedY = this.clamp(this.readTopPx(element), padding, Math.max(padding, viewport.height - rect.height - padding));
            runtime.reg.setPosition(clampedX, clampedY);
            this.cacheObservedPosition(runtime);
        });
    }
    computeDefaultStripPlacements() {
        const viewport = this.getViewportInfo();
        const profile = this.getLayoutProfile(viewport);
        this.lastViewport = viewport;
        this.lastBucket = profile.bucket;
        const runtimes = Array.from(this.panels.values())
            .filter((runtime) => !!runtime.reg.getElement())
            .sort((a, b) => a.order - b.order);
        if (!runtimes.length)
            return [];
        const measurements = runtimes.map((runtime) => {
            const element = runtime.reg.getElement();
            return {
                runtime,
                width: this.measureElementWidth(element),
                height: this.measureElementHeight(element),
            };
        });
        const availableWidth = Math.max(0, viewport.width - profile.marginX * 2);
        const totalWidth = measurements.reduce((sum, m) => sum + m.width, 0);
        const idealTotal = totalWidth + profile.gutterX * Math.max(0, measurements.length - 1);
        let effectiveGap = profile.gutterX;
        if (measurements.length > 1 && idealTotal > availableWidth) {
            effectiveGap = (availableWidth - totalWidth) / (measurements.length - 1);
        }
        effectiveGap = Math.max(effectiveGap, -Math.min(...measurements.map((m) => m.width - 48)));
        const contentHeight = Math.max(...measurements.map((m) => m.height));
        const maxTop = Math.max(profile.marginY, viewport.height - contentHeight - this.stripBottomPaddingPx);
        const baseTop = this.clamp(profile.marginY + this.stripTopInsetPx, profile.marginY, maxTop);
        const placements = [];
        let cursorX = profile.marginX;
        measurements.forEach((m, index) => {
            const maxX = Math.max(profile.marginX, viewport.width - m.width - profile.marginX);
            const x = this.clamp(cursorX, profile.marginX, maxX);
            placements.push({
                runtime: m.runtime,
                x,
                y: baseTop,
            });
            cursorX += m.width + (index < measurements.length - 1 ? effectiveGap : 0);
        });
        return placements;
    }
    computeStackedPlacements(leftScroll, rightScroll) {
        const viewport = this.getViewportInfo();
        const profile = this.getLayoutProfile(viewport);
        this.lastViewport = viewport;
        this.lastBucket = profile.bucket;
        const measurements = this.collectStackMeasurements(viewport);
        if (!measurements.length) {
            this.lastStackMetrics = { maxScrollLeft: 0, maxScrollRight: 0 };
            return [];
        }
        const left = measurements.filter((m) => m.side === "left").sort((a, b) => a.order - b.order);
        const right = measurements.filter((m) => m.side === "right").sort((a, b) => a.order - b.order);
        const rightWidth = right.length ? Math.max(...right.map((m) => m.width)) : 0;
        const leftContentHeight = left.length
            ? left.reduce((sum, m) => sum + m.height, 0) + profile.gutterY * Math.max(0, left.length - 1)
            : 0;
        const rightContentHeight = right.length
            ? right.reduce((sum, m) => sum + m.height, 0) + profile.gutterY * Math.max(0, right.length - 1)
            : 0;
        const availableHeight = Math.max(0, viewport.height - (profile.marginY + this.stackTopInsetPx) - (profile.marginY + this.stackBottomPaddingPx));
        const maxScrollLeft = Math.max(0, leftContentHeight - availableHeight);
        const maxScrollRight = Math.max(0, rightContentHeight - availableHeight);
        this.lastStackMetrics = { maxScrollLeft, maxScrollRight };
        const clampedLeftScroll = this.clamp(leftScroll, 0, maxScrollLeft);
        const clampedRightScroll = this.clamp(rightScroll, 0, maxScrollRight);
        this.stackScroll.currentLeft = clampedLeftScroll;
        this.stackScroll.currentRight = clampedRightScroll;
        this.stackScroll.targetLeft = this.clamp(this.stackScroll.targetLeft, 0, maxScrollLeft);
        this.stackScroll.targetRight = this.clamp(this.stackScroll.targetRight, 0, maxScrollRight);
        const baseTop = profile.marginY + this.stackTopInsetPx;
        const placements = [];
        let leftY = baseTop - clampedLeftScroll;
        let rightY = baseTop - clampedRightScroll;
        const leftX = profile.marginX;
        const rightX = Math.max(profile.marginX, viewport.width - profile.marginX - rightWidth);
        left.forEach((m) => {
            placements.push({ runtime: m.runtime, x: leftX, y: leftY });
            leftY += m.height + profile.gutterY;
        });
        right.forEach((m) => {
            placements.push({ runtime: m.runtime, x: rightX, y: rightY });
            rightY += m.height + profile.gutterY;
        });
        return placements;
    }
    collectStackMeasurements(viewport) {
        const profile = this.getLayoutProfile(viewport);
        const runtimes = Array.from(this.panels.values()).filter((runtime) => !!runtime.reg.getElement());
        if (!runtimes.length)
            return [];
        const result = [];
        runtimes.forEach((runtime) => {
            const element = runtime.reg.getElement();
            if (!element)
                return;
            result.push({
                runtime,
                width: this.measureElementWidth(element),
                height: this.measureElementHeight(element),
                side: this.resolveStackedSide(runtime, profile),
                order: this.resolveStackedOrder(runtime),
            });
        });
        const leftWidth = result.filter((m) => m.side === "left").reduce((max, m) => Math.max(max, m.width), 0);
        const rightWidth = result.filter((m) => m.side === "right").reduce((max, m) => Math.max(max, m.width), 0);
        const centerGap = viewport.width - profile.marginX * 2 - leftWidth - rightWidth;
        if (centerGap < this.stackColumnGapPx && leftWidth > 0 && rightWidth > 0) {
            const balancedGap = (viewport.width - profile.marginX * 2 - this.stackColumnGapPx) / 2;
            const leftCap = Math.max(240, balancedGap);
            const rightCap = Math.max(240, balancedGap);
            result.forEach((m) => {
                if (m.side === "left")
                    m.width = Math.min(m.width, leftCap);
                if (m.side === "right")
                    m.width = Math.min(m.width, rightCap);
            });
        }
        return result;
    }
    startStackScrollAnimation() {
        if (!this.active)
            return;
        if (this.currentState !== "STACKED_COLUMNS")
            return;
        if (this.stackScroll.rafId !== null)
            return;
        const tick = () => {
            if (this.pass66DomPresenterPaused || pass66DebugPanelsPaused()) {
                this.stackScroll.rafId = null;
                return;
            }
            this.stackScroll.rafId = null;
            if (!this.active || this.currentState !== "STACKED_COLUMNS" || this.isSystemAnimating) {
                return;
            }
            const nextLeft = this.approach(this.stackScroll.currentLeft, this.stackScroll.targetLeft, this.stackScrollLerp);
            const nextRight = this.approach(this.stackScroll.currentRight, this.stackScroll.targetRight, this.stackScrollLerp);
            const changedLeft = Math.abs(nextLeft - this.stackScroll.currentLeft) > this.stackScrollIdleEpsilonPx;
            const changedRight = Math.abs(nextRight - this.stackScroll.currentRight) > this.stackScrollIdleEpsilonPx;
            this.stackScroll.currentLeft = changedLeft ? nextLeft : this.stackScroll.targetLeft;
            this.stackScroll.currentRight = changedRight ? nextRight : this.stackScroll.targetRight;
            this.applyStackedScrollPositions();
            const stillMoving = Math.abs(this.stackScroll.targetLeft - this.stackScroll.currentLeft) > this.stackScrollIdleEpsilonPx ||
                Math.abs(this.stackScroll.targetRight - this.stackScroll.currentRight) > this.stackScrollIdleEpsilonPx;
            if (stillMoving) {
                this.stackScroll.rafId = requestAnimationFrame(tick);
            }
        };
        this.stackScroll.rafId = requestAnimationFrame(tick);
    }
    stopStackScrollAnimation() {
        if (this.stackScroll.rafId !== null) {
            cancelAnimationFrame(this.stackScroll.rafId);
            this.stackScroll.rafId = null;
        }
    }
    applyStackedScrollPositions() {
        const placements = this.computeStackedPlacements(this.stackScroll.currentLeft, this.stackScroll.currentRight);
        const until = performance.now() + this.observerSuppressionTailMs;
        placements.forEach((placement) => {
            placement.runtime.suppressObserverUntil = until;
            placement.runtime.reg.setPosition(placement.x, placement.y);
            this.cacheObservedPosition(placement.runtime);
        });
    }
    prepareRuntimeForSystemMove(runtime) {
        runtime.suppressObserverUntil = performance.now() + this.observerSuppressionTailMs;
        const element = runtime.reg.getElement();
        if (!element)
            return;
        if (runtime.originalTransition === null) {
            runtime.originalTransition = element.style.transition || "";
        }
        element.style.transition = "none";
        this.setDragLocked(runtime, true);
    }
    restoreTransition(runtime) {
        const element = runtime.reg.getElement();
        if (!element)
            return;
        if (runtime.originalTransition === null)
            return;
        element.style.transition = runtime.originalTransition;
    }
    setDragLocked(runtime, locked) {
        const handle = runtime.reg.getDragHandle?.() ?? null;
        if (!handle)
            return;
        handle.style.pointerEvents = locked ? "none" : "auto";
    }
    resolveStackedSide(runtime, profile) {
        if (runtime.reg.stackedColumn)
            return runtime.reg.stackedColumn;
        switch (runtime.reg.id) {
            case "gui-host":
            case "cursor-debug":
                return "left";
            case "skills-debug":
            case "section-visuals-debug":
            case "timeline-debug":
                return "right";
            default: {
                const currentProfile = profile ?? this.getLayoutProfile(this.getViewportInfo());
                return runtime.reg.devCell.col < currentProfile.cols / 2 ? "left" : "right";
            }
        }
    }
    resolveStackedOrder(runtime) {
        if (Number.isFinite(runtime.reg.stackedOrder)) {
            return runtime.reg.stackedOrder;
        }
        switch (runtime.reg.id) {
            case "gui-host":
                return 0;
            case "cursor-debug":
                return 1;
            case "skills-debug":
                return 100;
            case "section-visuals-debug":
                return 101;
            case "timeline-debug":
                return 102;
            default:
                return runtime.reg.devCell.row * 100 + runtime.order;
        }
    }
    findRuntimeFromEventTarget(target) {
        const node = target instanceof Node ? target : null;
        if (!node)
            return null;
        for (const runtime of this.panels.values()) {
            const element = runtime.reg.getElement();
            if (element && (element === node || element.contains(node))) {
                return runtime;
            }
        }
        return null;
    }
    clampStackTargetsToMetrics() {
        this.stackScroll.currentLeft = this.clamp(this.stackScroll.currentLeft, 0, this.lastStackMetrics.maxScrollLeft);
        this.stackScroll.targetLeft = this.clamp(this.stackScroll.targetLeft, 0, this.lastStackMetrics.maxScrollLeft);
        this.stackScroll.currentRight = this.clamp(this.stackScroll.currentRight, 0, this.lastStackMetrics.maxScrollRight);
        this.stackScroll.targetRight = this.clamp(this.stackScroll.targetRight, 0, this.lastStackMetrics.maxScrollRight);
    }
    getViewportInfo() {
        const width = Math.max(320, window.innerWidth);
        const height = Math.max(320, window.innerHeight);
        return { width, height, aspect: width / height };
    }
    getLayoutProfile(viewport) {
        const { width, height, aspect } = viewport;
        if (width >= 2400 || aspect >= 2.1) {
            return { bucket: "ULTRAWIDE", cols: 16, rows: 8, marginX: 24, marginY: 12, gutterX: 16, gutterY: 14, resizeDebounceMs: 120 };
        }
        if (width >= 1800) {
            return { bucket: "DESKTOP_WIDE", cols: 14, rows: 8, marginX: 20, marginY: 10, gutterX: 14, gutterY: 12, resizeDebounceMs: 125 };
        }
        if (width >= 1366) {
            return { bucket: "DESKTOP_STANDARD", cols: 12, rows: 8, marginX: 16, marginY: 8, gutterX: 12, gutterY: 10, resizeDebounceMs: 130 };
        }
        if (width >= 1100) {
            return { bucket: "LAPTOP", cols: 10, rows: 8, marginX: 14, marginY: 8, gutterX: 10, gutterY: 10, resizeDebounceMs: 140 };
        }
        if (width >= 900 && width >= height) {
            return { bucket: "TABLET_LANDSCAPE", cols: 8, rows: 8, marginX: 12, marginY: 8, gutterX: 8, gutterY: 8, resizeDebounceMs: 150 };
        }
        if (width >= 700) {
            return { bucket: "TABLET_PORTRAIT", cols: 6, rows: 10, marginX: 10, marginY: 8, gutterX: 8, gutterY: 8, resizeDebounceMs: 160 };
        }
        return { bucket: "NARROW", cols: 4, rows: 12, marginX: 8, marginY: 8, gutterX: 6, gutterY: 6, resizeDebounceMs: 170 };
    }
    cacheObservedPosition(runtime) {
        const element = runtime.reg.getElement();
        if (!element)
            return;
        runtime.lastObservedLeft = this.readLeftPx(element);
        runtime.lastObservedTop = this.readTopPx(element);
    }
    readLeftPx(element) {
        const parsed = parseFloat(element.style.left);
        if (Number.isFinite(parsed))
            return parsed;
        return element.getBoundingClientRect().left;
    }
    readTopPx(element) {
        const parsed = parseFloat(element.style.top);
        if (Number.isFinite(parsed))
            return parsed;
        return element.getBoundingClientRect().top;
    }
    measureElementWidth(element) {
        const rectWidth = element.getBoundingClientRect().width;
        if (rectWidth > 0)
            return rectWidth;
        const computedWidth = parseFloat(getComputedStyle(element).width || "0");
        if (Number.isFinite(computedWidth) && computedWidth > 0)
            return computedWidth;
        const inlineWidth = parseFloat(element.style.width || "0");
        if (Number.isFinite(inlineWidth) && inlineWidth > 0)
            return inlineWidth;
        return this.fallbackPanelWidthPx;
    }
    measureElementHeight(element) {
        const rectHeight = element.getBoundingClientRect().height;
        if (rectHeight > 0)
            return rectHeight;
        const computedHeight = parseFloat(getComputedStyle(element).height || "0");
        if (Number.isFinite(computedHeight) && computedHeight > 0)
            return computedHeight;
        const inlineHeight = parseFloat(element.style.height || "0");
        if (Number.isFinite(inlineHeight) && inlineHeight > 0)
            return inlineHeight;
        return this.fallbackPanelHeightPx;
    }
    approach(current, target, lerp) {
        return current + (target - current) * lerp;
    }
    clamp(value, min, max) {
        return Math.min(max, Math.max(min, value));
    }
    isTypingTarget(ev) {
        const t = ev.target;
        if (!t)
            return false;
        const tag = t.tagName?.toLowerCase();
        return tag === "input" || tag === "textarea" || tag === "select" || !!t.isContentEditable;
    }
}
