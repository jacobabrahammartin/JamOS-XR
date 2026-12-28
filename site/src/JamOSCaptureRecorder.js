/*──────────────────────────────────────────────────────────────────────────────
  JamOSCaptureRecorder.js

  Private, event-driven production screen capture for JamOS Web/PWA.

  Design contract
  - No public UI, overlay, trail, toast, sound, or settings surface.
  - No idle animation loop and no per-frame recorder polling.
  - Clockwise viewport-perimeter trace starts capture.
  - Counterclockwise viewport-perimeter trace finalizes capture.
  - MP4 is a hard export contract; WebM is never renamed to MP4.
  - The feature gate is intentionally local to this module so the entire
    listener/recorder surface can be disabled without changing JamOS runtime
    ownership.
──────────────────────────────────────────────────────────────────────────────*/

//#region Private production configuration

const JAMOS_CAPTURE_FEATURE_ENABLED = true;
const JAMOS_CAPTURE_PRESET = "1080p"; // Change privately to "4k" for UHD capture.
const JAMOS_CAPTURE_FRAME_RATE = 60;
const JAMOS_CAPTURE_AUDIO_ENABLED = false;
const JAMOS_CAPTURE_STRICT_SOURCE_DIMENSIONS = false;
const JAMOS_CAPTURE_SURFACE = "monitor";
const JAMOS_CAPTURE_GUIDE_ENABLED = true;

export const JAMOS_CAPTURE_PRESETS = Object.freeze({
    "1080p": Object.freeze({
        id: "1080p",
        longEdge: 1920,
        label: "1080p",
        videoBitsPerSecond: 18_000_000,
    }),
    "4k": Object.freeze({
        id: "4k",
        longEdge: 3840,
        label: "4K",
        videoBitsPerSecond: 60_000_000,
    }),
});

export const JAMOS_CAPTURE_STATES = Object.freeze({
    DISABLED: "disabled",
    DORMANT: "dormant",
    STARTING: "starting",
    RECORDING: "recording",
    FINALIZING: "finalizing",
    FAILED: "failed",
});

export const JAMOS_CAPTURE_GESTURE_DIRECTIONS = Object.freeze({
    CLOCKWISE: "clockwise",
    COUNTERCLOCKWISE: "counterclockwise",
});

const PERIMETER_SIDES = Object.freeze({
    TOP: 0,
    RIGHT: 1,
    BOTTOM: 2,
    LEFT: 3,
});

const MAX_TRACE_POINTS = 512;
const MIN_TRACE_POINT_DISTANCE_PX = 3;
// Deliberate traces may be imperfect at corners, especially on touchscreens.
const MIN_SIDE_COVERAGE = 0.36;
const MIN_PERIMETER_LENGTH_RATIO = 0.48;
// A portrait touch trace can cover several thousand CSS pixels. Keep the
// recognizer bounded, but give a deliberate mobile trace enough time to close.
const MAX_GESTURE_DURATION_MS = 30_000;
const MAX_SIDE_TRANSITIONS = 8;

const CAPTURE_GUIDE_COLORS = Object.freeze({
    dormant: "rgba(81, 231, 255, 0.98)",
    starting: "rgba(255, 207, 92, 0.98)",
    recording: "rgba(190, 118, 255, 0.98)",
    finalizing: "rgba(255, 72, 82, 0.98)",
    flash: "rgba(255, 35, 48, 1)",
});

const CAPTURE_GUIDE_FLASH_DURATION_MS = 560;
const CAPTURE_GUIDE_MIN_HIT_SIZE_PX = 44;

const CAPTURE_GESTURE_ACTIONS = Object.freeze({
    [JAMOS_CAPTURE_STATES.DORMANT]: Object.freeze({
        [JAMOS_CAPTURE_GESTURE_DIRECTIONS.CLOCKWISE]: "start",
    }),
    [JAMOS_CAPTURE_STATES.RECORDING]: Object.freeze({
        [JAMOS_CAPTURE_GESTURE_DIRECTIONS.COUNTERCLOCKWISE]: "stop",
    }),
});

const MP4_MIME_CANDIDATES = Object.freeze([
    // STRATA's proven browser order: baseline H.264 first, then the generic
    // MP4 declaration for browsers that do not expose codec details.
    "video/mp4;codecs=avc1.42001f,mp4a.40.2",
    "video/mp4;codecs=avc1.42001f",
    "video/mp4",
    "video/mp4;codecs=avc1.640034,mp4a.40.2",
    "video/mp4;codecs=avc1.640028,mp4a.40.2",
    "video/mp4;codecs=avc1.4d002a,mp4a.40.2",
    "video/mp4;codecs=avc1.640034",
    "video/mp4;codecs=avc1.640028",
]);

const AVC_CODEC_CANDIDATES = Object.freeze([
    "avc1.640034",
    "avc1.640028",
    "avc1.4d002a",
]);

//#endregion

//#region Numeric and viewport contracts

function finitePositive(value, fallback = 1) {
    return Number.isFinite(value) && value > 0 ? value : fallback;
}

function clamp(value, minimum, maximum) {
    return Math.min(maximum, Math.max(minimum, value));
}

function roundToEven(value) {
    const rounded = Math.max(2, Math.round(value));
    return rounded % 2 === 0 ? rounded : rounded - 1;
}

function resolvePreset(preset) {
    return JAMOS_CAPTURE_PRESETS[preset] ?? JAMOS_CAPTURE_PRESETS["1080p"];
}

export function resolveCaptureDimensions(viewportWidth, viewportHeight, preset = JAMOS_CAPTURE_PRESET) {
    const width = finitePositive(viewportWidth);
    const height = finitePositive(viewportHeight);
    const resolvedPreset = resolvePreset(preset);
    const scale = resolvedPreset.longEdge / Math.max(width, height);
    const targetWidth = roundToEven(width * scale);
    const targetHeight = roundToEven(height * scale);

    return Object.freeze({
        width: targetWidth,
        height: targetHeight,
        aspectRatio: targetWidth / targetHeight,
        preset: resolvedPreset.id,
        label: resolvedPreset.label,
        frameRate: JAMOS_CAPTURE_FRAME_RATE,
        videoBitsPerSecond: resolvedPreset.videoBitsPerSecond,
    });
}

export function readViewportSize(viewport = globalThis.window) {
    const documentElement = viewport?.document?.documentElement;
    const width = finitePositive(
        Number(viewport?.innerWidth) || Number(documentElement?.clientWidth),
        1,
    );
    const height = finitePositive(
        Number(viewport?.innerHeight) || Number(documentElement?.clientHeight),
        1,
    );

    return Object.freeze({ width, height });
}

export function createPerimeterRect(viewportWidth, viewportHeight) {
    const width = finitePositive(viewportWidth);
    const height = finitePositive(viewportHeight);
    const shortestEdge = Math.min(width, height);
    // The gesture is drawn on the physical viewport edge. The band extends
    // inward so a finger or mouse can remain slightly inside the browser
    // boundary without requiring an invisible inset rectangle.
    const band = clamp(Math.round(shortestEdge * 0.04), 24, 64);
    const traceBand = Math.max(56, band * 2);

    return Object.freeze({
        left: 0,
        top: 0,
        right: Math.max(2, width - 1),
        bottom: Math.max(2, height - 1),
        band,
        traceBand,
        width,
        height,
    });
}

//#region Temporary perimeter guide

class JamOSPerimeterGuide {
    constructor(options = {}) {
        this.viewportProvider = options.viewportProvider ?? (() => readViewportSize());
        this.documentRef = options.documentRef ?? globalThis.document;
        this.attachedTarget = null;
        this.element = null;
        this.edgeElements = [];
        this.listenerOptions = Object.freeze({ passive: true });
        this.edgeListenerOptions = Object.freeze({ passive: false });
        this.state = JAMOS_CAPTURE_STATES.DORMANT;
        this.captureVisibility = "visible";
        this.flashAnimation = null;
        this.flashTimer = null;
        this.segments = [];
        this.progressIndex = null;
    }

    attach(target = globalThis.window) {
        if (this.element || !target || !this.documentRef?.createElement)
            return this;
        // Keep the guide outside <body>. When RestrictionTarget is available,
        // the recorder can restrict the capture stream to body and exclude this
        // interaction surface without changing the authored page layout.
        const parent = this.documentRef.documentElement ?? this.documentRef.body;
        if (!parent)
            return this;

        const element = this.documentRef.createElement("div");
        element.setAttribute("aria-hidden", "true");
        element.setAttribute("popover", "manual");
        element.dataset.jamosCaptureGuide = "perimeter";
        Object.assign(element.style, {
            position: "fixed",
            margin: "0",
            padding: "0",
            width: "auto",
            height: "auto",
            display: "block",
            boxSizing: "border-box",
            border: "0",
            color: CAPTURE_GUIDE_COLORS.dormant,
            borderRadius: "0",
            background: "transparent",
            pointerEvents: "none",
            overflow: "visible",
            userSelect: "none",
            touchAction: "none",
            zIndex: "2147483647",
            filter: "drop-shadow(0 0 8px " + CAPTURE_GUIDE_COLORS.dormant + ")",
        });

        const edgeDefinitions = [
            ["top", {
                top: "calc(var(--jamos-capture-guide-hit-size) * -0.5)",
                left: "0",
                width: "100%",
                height: "var(--jamos-capture-guide-hit-size)",
            }],
            ["right", {
                top: "0",
                right: "calc(var(--jamos-capture-guide-hit-size) * -0.5)",
                width: "var(--jamos-capture-guide-hit-size)",
                height: "100%",
            }],
            ["bottom", {
                bottom: "calc(var(--jamos-capture-guide-hit-size) * -0.5)",
                left: "0",
                width: "100%",
                height: "var(--jamos-capture-guide-hit-size)",
            }],
            ["left", {
                top: "0",
                left: "calc(var(--jamos-capture-guide-hit-size) * -0.5)",
                width: "var(--jamos-capture-guide-hit-size)",
                height: "100%",
            }],
        ];

        this.edgeElements = edgeDefinitions.map(([side, styles]) => {
            const edge = this.documentRef.createElement("div");
            edge.setAttribute("aria-hidden", "true");
            edge.dataset.jamosCaptureGuideEdge = side;
            Object.assign(edge.style, {
                position: "absolute",
                boxSizing: "border-box",
                background: "transparent",
                border: "0",
                pointerEvents: "auto",
                touchAction: "none",
                userSelect: "none",
                ...styles,
            });
            edge.addEventListener("pointerdown", this.handleEdgePointerDown, this.edgeListenerOptions);
            edge.addEventListener("pointermove", this.handleEdgePointerMove, this.edgeListenerOptions);
            edge.addEventListener("pointerup", this.handleEdgePointerUp, this.edgeListenerOptions);
            edge.addEventListener("pointercancel", this.handleEdgePointerUp, this.edgeListenerOptions);
            element.appendChild(edge);
            return edge;
        });

        const svg = this.documentRef.createElementNS("http://www.w3.org/2000/svg", "svg");
        Object.assign(svg.style, { position: "absolute", inset: "0", width: "100%", height: "100%", overflow: "visible", pointerEvents: "none" });
        element.appendChild(svg);
        this.svg = svg;
        parent.appendChild(element);
        this.element = element;
        try { element.showPopover?.(); } catch { }
        this.attachedTarget = target;
        this.update();
        this.setState(JAMOS_CAPTURE_STATES.DORMANT);
        target.addEventListener("resize", this.handleViewportChange, this.listenerOptions);
        target.addEventListener("orientationchange", this.handleViewportChange, this.listenerOptions);
        return this;
    }

    detach() {
        const target = this.attachedTarget;
        if (target) {
            target.removeEventListener("resize", this.handleViewportChange, this.listenerOptions);
            target.removeEventListener("orientationchange", this.handleViewportChange, this.listenerOptions);
        }
        this.flashAnimation?.cancel?.();
        this.flashAnimation = null;
        if (this.flashTimer !== null)
            globalThis.clearTimeout?.(this.flashTimer);
        this.flashTimer = null;
        this.edgeElements.forEach((edge) => {
            edge.removeEventListener("pointerdown", this.handleEdgePointerDown, this.edgeListenerOptions);
            edge.removeEventListener("pointermove", this.handleEdgePointerMove, this.edgeListenerOptions);
            edge.removeEventListener("pointerup", this.handleEdgePointerUp, this.edgeListenerOptions);
            edge.removeEventListener("pointercancel", this.handleEdgePointerUp, this.edgeListenerOptions);
        });
        this.edgeElements.length = 0;
        this.element?.remove();
        this.element = null;
        this.attachedTarget = null;
    }

    handleViewportChange = () => {
        this.update();
    };

    handleEdgePointerDown = (event) => {
        event.preventDefault?.();
        event.stopPropagation?.();
        try {
            event.currentTarget?.setPointerCapture?.(event.pointerId);
        }
        catch { }
    };

    handleEdgePointerMove = (event) => {
        event.preventDefault?.();
        event.stopPropagation?.();
    };

    handleEdgePointerUp = (event) => {
        event.preventDefault?.();
        event.stopPropagation?.();
    };

    update() {
        if (!this.element)
            return;
        const viewport = this.viewportProvider();
        const rect = createPerimeterRect(viewport.width, viewport.height);
        const inset = Math.max(12, Math.round(rect.band / 2));
        const hitSize = Math.max(CAPTURE_GUIDE_MIN_HIT_SIZE_PX, Math.round(rect.band * 1.5));
        this.element.style.inset = String(inset) + "px";
        this.element.style.setProperty("--jamos-capture-guide-hit-size", String(Math.max(hitSize, rect.traceBand * 2)) + "px");
        const width = viewport.width - inset * 2;
        const height = viewport.height - inset * 2;
        const length = 2 * (width + height);
        const count = Math.ceil(length / 20);
        const point = (distance) => {
            const d = ((distance % length) + length) % length;
            return d < width ? [d, 0] : d < width + height ? [width, d - width]
                : d < width * 2 + height ? [width * 2 + height - d, height] : [0, length - d];
        };
        this.svg?.replaceChildren();
        this.segments = Array.from({ length: count }, (_, index) => {
            const line = this.documentRef.createElementNS("http://www.w3.org/2000/svg", "line");
            const a = point(index * length / count);
            const b = point((index + 0.62) * length / count);
            [["x1", a[0]], ["y1", a[1]], ["x2", b[0]], ["y2", b[1]], ["stroke", "currentColor"], ["stroke-width", 5]].forEach(([key, value]) => line.setAttribute(key, String(value)));
            this.svg?.appendChild(line);
            return line;
        });
        this.progressIndex = null;
    }

    clearProgress() {
        this.segments.forEach((segment) => segment.setAttribute("stroke", "currentColor"));
        this.progressIndex = null;
    }

    tracePoint(x, y) {
        const viewport = this.viewportProvider();
        const rect = createPerimeterRect(viewport.width, viewport.height);
        const inset = Math.max(12, Math.round(rect.band / 2));
        const width = viewport.width - inset * 2;
        const height = viewport.height - inset * 2;
        const px = clamp(x - inset, 0, width);
        const py = clamp(y - inset, 0, height);
        const side = [py, width - px, height - py, px].indexOf(Math.min(py, width - px, height - py, px));
        const distance = [px, width + py, width * 2 + height - px, width * 2 + height * 2 - py][side];
        const count = this.segments.length;
        const index = Math.min(count - 1, Math.floor(distance / (2 * (width + height)) * count));
        const previous = this.progressIndex ?? index;
        const raw = index - previous;
        const delta = raw > count / 2 ? raw - count : raw < -count / 2 ? raw + count : raw;
        Array.from({ length: Math.abs(delta) + 1 }, (_, offset) => (previous + Math.sign(delta) * offset + count) % count)
            .forEach((position) => this.segments[position]?.setAttribute("stroke", "white"));
        this.progressIndex = index;
    }

    applyVisibility() {
        if (!this.element)
            return;
        const hidden = this.captureVisibility === "hidden"
            || this.state === JAMOS_CAPTURE_STATES.DISABLED;
        this.element.style.visibility = this.state === JAMOS_CAPTURE_STATES.DISABLED ? "hidden" : "visible";
        this.element.style.opacity = hidden ? "0" : "1";
    }

    setCaptureExcluded(excluded) {
        this.captureVisibility = excluded ? "hidden" : "visible";
        this.applyVisibility();
    }

    setState(nextState) {
        const state = String(nextState ?? JAMOS_CAPTURE_STATES.DORMANT);
        this.state = state;
        if (state !== "flash") {
            this.flashAnimation?.cancel?.();
            this.flashAnimation?.cancel?.();
            this.flashAnimation = null;
            if (this.flashTimer !== null)
                globalThis.clearTimeout?.(this.flashTimer);
            this.flashTimer = null;
        }
        const color = CAPTURE_GUIDE_COLORS[state] ?? CAPTURE_GUIDE_COLORS.dormant;
        if (this.element) {
            this.element.dataset.jamosCaptureState = state;
            this.element.style.color = color;
            this.element.style.filter = "drop-shadow(0 0 8px " + color + ")";
        }
        this.applyVisibility();
    }

    flashRed() {
        if (!this.element)
            return;
        this.setCaptureExcluded(false);
        this.setState("flash");
        const idle = CAPTURE_GUIDE_COLORS.dormant;
        const red = CAPTURE_GUIDE_COLORS.flash;
        const idleFilter = "drop-shadow(0 0 8px " + idle + ")";
        const redFilter = "drop-shadow(0 0 14px " + red + ")";
        const finish = () => {
            this.flashAnimation?.cancel?.();
            this.flashAnimation = null;
            if (this.flashTimer !== null)
                globalThis.clearTimeout?.(this.flashTimer);
            this.flashTimer = null;
            this.setState(JAMOS_CAPTURE_STATES.DORMANT);
        };
        this.flashAnimation = this.element.animate?.([
            { color: red, filter: redFilter, offset: 0 },
            { color: idle, filter: idleFilter, offset: 0.17 },
            { color: red, filter: redFilter, offset: 0.34 },
            { color: idle, filter: idleFilter, offset: 0.51 },
            { color: red, filter: redFilter, offset: 0.68 },
            { color: idle, filter: idleFilter, offset: 0.85 },
            { color: red, filter: redFilter, offset: 1 },
        ], {
            duration: CAPTURE_GUIDE_FLASH_DURATION_MS,
            easing: "steps(1, end)",
            fill: "forwards",
        }) ?? null;
        this.flashAnimation?.addEventListener?.("finish", finish, { once: true });
        this.flashTimer = globalThis.setTimeout?.(finish, CAPTURE_GUIDE_FLASH_DURATION_MS + 80) ?? null;
    }
}
//#endregion

function perimeterLength(rect) {
    return 2 * ((rect.right - rect.left) + (rect.bottom - rect.top));
}

function pointDistance(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
}

function sideLength(rect, side) {
    return side === PERIMETER_SIDES.TOP || side === PERIMETER_SIDES.BOTTOM
        ? rect.right - rect.left
        : rect.bottom - rect.top;
}

export function classifyPerimeterSide(x, y, rect, tolerance = rect.band) {
    const distances = perimeterSideDistances(x, y, rect);
    const nearestDistance = Math.min(...distances);
    if (nearestDistance > tolerance)
        return -1;
    return distances.indexOf(nearestDistance);
}

function perimeterSideDistances(x, y, rect) {
    return [
        Math.abs(y - rect.top),
        Math.abs(x - rect.right),
        Math.abs(y - rect.bottom),
        Math.abs(x - rect.left),
    ];
}

function collectNearbyPerimeterSides(x, y, rect, tolerance = rect.band) {
    const distances = perimeterSideDistances(x, y, rect);
    return [0, 1, 2, 3].filter((side) => distances[side] <= tolerance);
}

//#endregion

//#region Perimeter gesture state machine

function isInteractiveTarget(target) {
    if (!target || typeof target.closest !== "function")
        return false;
    return !!target.closest(
        "button,a,input,textarea,select,summary,[contenteditable='true']," +
        "[data-jamos-capture-block]",
    );
}

function isPrimaryPointer(event) {
    return event?.isPrimary !== false
        && (event?.pointerType !== "mouse" || event?.button === 0 || event?.button === undefined);
}

function isAdjacentSide(from, to, direction) {
    const delta = direction === JAMOS_CAPTURE_GESTURE_DIRECTIONS.CLOCKWISE
        ? 1
        : 3;
    return to === (from + delta) % 4;
}

function sequenceDirection(sequence) {
    if (sequence.length !== 4 || new Set(sequence).size !== 4)
        return null;
    const clockwise = sequence.every((side, index) => (
        index === 0 || isAdjacentSide(sequence[index - 1], side, JAMOS_CAPTURE_GESTURE_DIRECTIONS.CLOCKWISE)
    ));
    if (clockwise)
        return JAMOS_CAPTURE_GESTURE_DIRECTIONS.CLOCKWISE;
    const counterclockwise = sequence.every((side, index) => (
        index === 0 || isAdjacentSide(sequence[index - 1], side, JAMOS_CAPTURE_GESTURE_DIRECTIONS.COUNTERCLOCKWISE)
    ));
    return counterclockwise
        ? JAMOS_CAPTURE_GESTURE_DIRECTIONS.COUNTERCLOCKWISE
        : null;
}

export class JamOSPerimeterGestureRecognizer {
    constructor(options = {}) {
        this.onComplete = options.onComplete ?? (() => {});
        this.onAbort = options.onAbort ?? (() => {});
        this.onPoint = options.onPoint ?? (() => {});
        this.viewportProvider = options.viewportProvider ?? (() => readViewportSize());
        this.isBlockedTarget = options.isBlockedTarget ?? isInteractiveTarget;
        this.maxPoints = options.maxPoints ?? MAX_TRACE_POINTS;
        this.state = "dormant";
        this.pointerId = null;
        this.pointerType = "";
        this.pointerTarget = null;
        this.startedAt = 0;
        this.rect = null;
        this.pointsX = new Float32Array(this.maxPoints);
        this.pointsY = new Float32Array(this.maxPoints);
        this.pointCount = 0;
        this.lastX = 0;
        this.lastY = 0;
        this.lastSide = -1;
        this.sideSequence = [];
        this.sideMin = [Infinity, Infinity, Infinity, Infinity];
        this.sideMax = [-Infinity, -Infinity, -Infinity, -Infinity];
        this.traceLength = 0;
        this.attachedTarget = null;
        this.listenerOptions = Object.freeze({ capture: true, passive: false });
        this.tracingMoveListenerOptions = Object.freeze({ capture: true, passive: false });
    }

    attach(target = globalThis.window) {
        if (!target || this.attachedTarget)
            return this;
        this.attachedTarget = target;
        target.addEventListener("pointerdown", this.handlePointerDown, this.listenerOptions);
        target.addEventListener("pointermove", this.handlePointerMove, this.listenerOptions);
        target.addEventListener("pointerup", this.handlePointerUp, this.listenerOptions);
        target.addEventListener("pointercancel", this.handlePointerCancel, this.listenerOptions);
        target.addEventListener("gotpointercapture", this.handlePointerCapture, this.listenerOptions);
        target.addEventListener("resize", this.handleViewportChange, { passive: true });
        target.addEventListener("orientationchange", this.handleViewportChange, { passive: true });
        return this;
    }

    detach() {
        const target = this.attachedTarget;
        if (!target)
            return;
        target.removeEventListener("pointerdown", this.handlePointerDown, this.listenerOptions);
        target.removeEventListener("pointermove", this.handlePointerMove, this.listenerOptions);
        target.removeEventListener("pointermove", this.handlePointerMove, this.tracingMoveListenerOptions);
        target.removeEventListener("pointerup", this.handlePointerUp, this.listenerOptions);
        target.removeEventListener("pointercancel", this.handlePointerCancel, this.listenerOptions);
        target.removeEventListener("gotpointercapture", this.handlePointerCapture, this.listenerOptions);
        target.removeEventListener("resize", this.handleViewportChange);
        target.removeEventListener("orientationchange", this.handleViewportChange);
        this.attachedTarget = null;
        this.reset("detached");
    }

    reset(reason = "reset") {
        const wasTracing = this.state === "tracing";
        if (wasTracing)
            this.setTracingMoveListener(false);
        try {
            this.pointerTarget?.releasePointerCapture?.(this.pointerId);
        }
        catch { }
        this.state = "dormant";
        this.pointerId = null;
        this.pointerType = "";
        this.pointerTarget = null;
        this.startedAt = 0;
        this.rect = null;
        this.pointCount = 0;
        this.lastSide = -1;
        this.sideSequence.length = 0;
        this.sideMin[0] = Infinity;
        this.sideMin[1] = Infinity;
        this.sideMin[2] = Infinity;
        this.sideMin[3] = Infinity;
        this.sideMax[0] = -Infinity;
        this.sideMax[1] = -Infinity;
        this.sideMax[2] = -Infinity;
        this.sideMax[3] = -Infinity;
        this.traceLength = 0;
        if (wasTracing)
            this.onAbort(reason);
    }

    handlePointerDown = (event) => {
        if (this.state !== "dormant" || !isPrimaryPointer(event))
            return;
        if (this.isBlockedTarget(event?.target))
            return;
        const viewport = this.viewportProvider();
        const rect = createPerimeterRect(viewport.width, viewport.height);
        const x = Number(event?.clientX);
        const y = Number(event?.clientY);
        if (!Number.isFinite(x) || !Number.isFinite(y) || classifyPerimeterSide(x, y, rect, event.pointerType === "mouse" ? Math.max(32, rect.band) : rect.traceBand) < 0)
            return;

        this.state = "tracing";
        this.pointerId = event.pointerId ?? 0;
        this.pointerType = event.pointerType ?? "";
        this.startedAt = Number(event.timeStamp) || performance.now();
        this.rect = rect;
        this.pointerTarget = event.target ?? null;
        event.preventDefault?.();
        try {
            this.pointerTarget?.setPointerCapture?.(this.pointerId);
        }
        catch { }
        this.setTracingMoveListener(true);
        this.recordPoint(x, y);
    };

    handlePointerMove = (event) => {
        if (this.state !== "tracing" || event?.pointerId !== this.pointerId)
            return;
        const now = Number(event.timeStamp) || performance.now();
        if (now - this.startedAt > MAX_GESTURE_DURATION_MS) {
            this.reset("timeout");
            return;
        }
        const x = Number(event?.clientX);
        const y = Number(event?.clientY);
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
            this.reset("invalid-point");
            return;
        }
        if (this.pointerType === "touch")
            event.preventDefault?.();
        this.recordPoint(x, y);
    };

    handlePointerUp = (event) => {
        if (this.state !== "tracing" || event?.pointerId !== this.pointerId)
            return;
        event.preventDefault?.();
        this.recordPoint(Number(event?.clientX), Number(event?.clientY));
        const result = this.validateTrace(Number(event?.timeStamp) || performance.now());
        this.reset("completed");
        if (result)
            this.onComplete(result);
    };

    handlePointerCancel = (event) => {
        if (this.state === "tracing" && event?.pointerId === this.pointerId)
            this.reset("pointer-cancel");
    };

    handlePointerCapture = (event) => {
        if (this.state === "tracing"
            && event?.pointerId === this.pointerId
            && event?.target !== this.pointerTarget)
            this.reset("competing-pointer-capture");
    };

    handleViewportChange = () => {
        if (this.state === "tracing")
            this.reset("viewport-change");
    };

    recordPoint(x, y) {
        if (!Number.isFinite(x) || !Number.isFinite(y) || !this.rect)
            return;
        const tolerance = this.pointCount > 0
            ? (this.rect.traceBand ?? this.rect.band)
            : this.rect.traceBand;
        const side = classifyPerimeterSide(x, y, this.rect, tolerance);
        if (side < 0) {
            this.reset("left-perimeter");
            return;
        }
        if (this.pointCount > 0) {
            const distance = pointDistance(this.lastX, this.lastY, x, y);
            if (distance < MIN_TRACE_POINT_DISTANCE_PX)
                return;
            this.traceLength += distance;
        }
        if (this.pointCount >= this.maxPoints) {
            this.pointsX.copyWithin(1, 2);
            this.pointsY.copyWithin(1, 2);
            this.pointCount = this.maxPoints - 1;
        }

        this.pointsX[this.pointCount] = x;
        this.pointsY[this.pointCount] = y;
        this.pointCount += 1;
        this.lastX = x;
        this.lastY = y;
        this.onPoint(x, y);

        if (side !== this.lastSide) {
            if (this.sideSequence.length > 0 && this.sideSequence[this.sideSequence.length - 1] === side)
                return;
            this.sideSequence.push(side);
            if (this.sideSequence.length > MAX_SIDE_TRANSITIONS) {
                this.reset("side-jitter");
                return;
            }
            this.lastSide = side;
        }

        for (const nearbySide of collectNearbyPerimeterSides(x, y, this.rect, this.rect.traceBand ?? this.rect.band)) {
            const coordinate = nearbySide === PERIMETER_SIDES.TOP
                || nearbySide === PERIMETER_SIDES.BOTTOM
                ? x
                : y;
            this.sideMin[nearbySide] = Math.min(this.sideMin[nearbySide], coordinate);
            this.sideMax[nearbySide] = Math.max(this.sideMax[nearbySide], coordinate);
        }
    }

    setTracingMoveListener(tracing) {
        const target = this.attachedTarget;
        if (!target)
            return;
        target.removeEventListener("pointermove", this.handlePointerMove, this.listenerOptions);
        target.removeEventListener("pointermove", this.handlePointerMove, this.tracingMoveListenerOptions);
        target.addEventListener(
            "pointermove",
            this.handlePointerMove,
            tracing ? this.tracingMoveListenerOptions : this.listenerOptions,
        );
    }

    validateTrace(endedAt) {
        if (!this.rect || this.pointCount < 8 || this.sideSequence.length < 4)
            return null;
        const firstX = this.pointsX[0];
        const firstY = this.pointsY[0];
        const endDistance = pointDistance(firstX, firstY, this.lastX, this.lastY);
        if (endDistance > this.rect.band * 2.75)
            return null;
        if (this.traceLength < perimeterLength(this.rect) * MIN_PERIMETER_LENGTH_RATIO)
            return null;

        const stable = this.sideSequence.reduce((result, side) => {
            const previous = result.at(-2);
            return previous === side ? result.slice(0, -1) : [...result, side];
        }, []);
        this.sideSequence = stable;
        const sequence = this.sideSequence.slice(0, 4);
        if (this.sideSequence.length > 4 && this.sideSequence[4] === sequence[0])
            this.sideSequence.length = 4;
        if (this.sideSequence.length !== 4)
            return null;
        const direction = sequenceDirection(sequence);
        if (!direction)
            return null;

        const coverageValid = [0, 1, 2, 3].every((side) => {
            const covered = this.sideMax[side] - this.sideMin[side];
            return covered / sideLength(this.rect, side) >= MIN_SIDE_COVERAGE;
        });
        if (!coverageValid)
            return null;

        return Object.freeze({
            direction,
            durationMs: Math.max(0, endedAt - this.startedAt),
            traceLength: this.traceLength,
            viewport: Object.freeze({
                width: this.rect.width,
                height: this.rect.height,
            }),
        });
    }
}

//#endregion

//#region MP4 capability and browser capture helpers

export function chooseMp4MimeType(mediaRecorderConstructor = globalThis.MediaRecorder) {
    if (!mediaRecorderConstructor || typeof mediaRecorderConstructor.isTypeSupported !== "function")
        return "";
    return MP4_MIME_CANDIDATES.find((mimeType) => {
        try {
            return mediaRecorderConstructor.isTypeSupported(mimeType);
        }
        catch {
            return false;
        }
    }) ?? "";
}

function readTrackDimensions(track, fallback) {
    const settings = track?.getSettings?.() ?? {};
    return Object.freeze({
        width: Number(settings.width) || fallback.width,
        height: Number(settings.height) || fallback.height,
        frameRate: Number(settings.frameRate) || fallback.frameRate,
    });
}

function hasRequestedDimensions(actual, requested) {
    return actual.width >= requested.width && actual.height >= requested.height;
}

function createDisplayMediaConstraints(target) {
    return {
        video: {
            // Prefer the complete monitor. The browser must still show its
            // native picker; a web app cannot silently choose an OS surface.
            displaySurface: JAMOS_CAPTURE_SURFACE,
            frameRate: { ideal: target.frameRate, max: target.frameRate },
            width: { ideal: target.width },
            height: { ideal: target.height },
        },
        audio: JAMOS_CAPTURE_AUDIO_ENABLED,
        monitorTypeSurfaces: "include",
        preferCurrentTab: false,
        selfBrowserSurface: "exclude",
        surfaceSwitching: "exclude",
    };
}

async function requestDisplayMedia(target) {
    const mediaDevices = globalThis.navigator?.mediaDevices;
    if (typeof mediaDevices?.getDisplayMedia !== "function")
        throw new Error("Screen Capture API unavailable");

    const preferred = createDisplayMediaConstraints(target);
    try {
        return await mediaDevices.getDisplayMedia(preferred);
    }
    catch (error) {
        // Some browsers implement monitor capture but reject one of the
        // optional surface-hint constraints before opening the native picker.
        // Retry only for constraint-shape failures; permission cancellation and
        // user denial remain terminal and are never silently retried.
        const retryable = error?.name === "TypeError"
            || error?.name === "OverconstrainedError";
        if (!retryable)
            throw error;

        return mediaDevices.getDisplayMedia({
            video: {
                frameRate: { ideal: target.frameRate },
                width: { ideal: target.width },
                height: { ideal: target.height },
            },
            audio: JAMOS_CAPTURE_AUDIO_ENABLED,
        });
    }
}

function buildCaptureFilename(target, mode = "tab") {
    const now = new Date();
    const pad = (value) => String(value).padStart(2, "0");
    const stamp = [
        now.getFullYear(),
        pad(now.getMonth() + 1),
        pad(now.getDate()),
        "-",
        pad(now.getHours()),
        pad(now.getMinutes()),
        pad(now.getSeconds()),
    ].join("");
    return "JamOS-Capture-" + stamp + "-" + target.label + "-" + mode + ".mp4";
}

function downloadBlob(blob, filename, documentRef = globalThis.document) {
    if (!blob || !documentRef?.createElement)
        throw new Error("JamOS capture download surface unavailable");
    const url = URL.createObjectURL(blob);
    const anchor = documentRef.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.hidden = true;
    documentRef.body?.appendChild(anchor);
    anchor.click();
    anchor.remove();
    globalThis.setTimeout?.(() => URL.revokeObjectURL(url), 30_000);
}

//#endregion

//#region JamOS recorder authority

export class JamOSCaptureRecorder {
    constructor(options = {}) {
        this.preset = options.preset ?? JAMOS_CAPTURE_PRESET;
        this.frameRate = options.frameRate ?? JAMOS_CAPTURE_FRAME_RATE;
        this.state = options.enabled === false
            ? JAMOS_CAPTURE_STATES.DISABLED
            : JAMOS_CAPTURE_STATES.DORMANT;
        this.gesture = new JamOSPerimeterGestureRecognizer({
            viewportProvider: options.viewportProvider,
            isBlockedTarget: options.isBlockedTarget,
            onComplete: (gesture) => this.handleGesture(gesture),
            onPoint: (x, y) => this.guide?.tracePoint(x, y),
            onAbort: (reason) => { this.lastGestureResult = reason; this.guide?.clearProgress(); },
        });
        this.guide = JAMOS_CAPTURE_GUIDE_ENABLED
            ? new JamOSPerimeterGuide({ viewportProvider: options.viewportProvider })
            : null;
        this.stream = null;
        this.videoTrack = null;
        this.mediaRecorder = null;
        this.mediaChunks = [];
        this.mediaStopPromise = null;
        this.captureTarget = null;
        this.captureSettings = null;
        this.captureMethod = "";
        this.stopRequested = false;
        this.nativeError = null;
        this.webCodecs = null;
        this.captureRestrictionTarget = null;
        this.captureRestrictionState = "inactive";
        this.lastError = "";
    }

    getDiagnostics() {
        return Object.freeze({
            state: this.state,
            error: this.lastError,
            screenCaptureAvailable: typeof globalThis.navigator?.mediaDevices?.getDisplayMedia === "function",
            lastGestureResult: this.lastGestureResult,
            preset: this.preset,
            captureMethod: this.captureMethod,
            captureRestrictionState: this.captureRestrictionState,
            gestureState: this.gesture.state,
            pointerType: this.gesture.pointerType,
            sideSequence: this.gesture.sideSequence.slice(),
            traceLength: this.gesture.traceLength,
            guideState: this.guide?.state ?? "unavailable",
            guideVisible: this.guide?.captureVisibility !== "hidden",
        });
    }

    install() {
        if (this.state !== JAMOS_CAPTURE_STATES.DORMANT)
            return this;
        this.gesture.attach();
        this.guide?.attach();
        this.guide?.setState(JAMOS_CAPTURE_STATES.DORMANT);
        return this;
    }

    dispose() {
        this.gesture.detach();
        this.guide?.setCaptureExcluded(false);
        this.guide?.setState(JAMOS_CAPTURE_STATES.DISABLED);
        this.guide?.detach();
        void this.stop("dispose");
        this.state = JAMOS_CAPTURE_STATES.DISABLED;
    }

    handleGesture(gesture) {
        const action = CAPTURE_GESTURE_ACTIONS[this.state]?.[gesture?.direction] ?? "";

        // Only the explicit state-table transitions below are actionable.
        // Counterclockwise is absent from DORMANT and STARTING by design.
        if (action === "start") {
            void this.start("clockwise-perimeter");
            return;
        }

        if (action === "stop") {
            void this.stop("inverse-perimeter");
        }
    }

    async start(reason = "manual") {
        if (this.state !== JAMOS_CAPTURE_STATES.DORMANT)
            return false;

        this.state = JAMOS_CAPTURE_STATES.STARTING;
        this.guide?.setCaptureExcluded(false);
        this.guide?.setState(JAMOS_CAPTURE_STATES.STARTING);
        if (!globalThis.navigator?.mediaDevices?.getDisplayMedia)
            return this.fail(new Error("Screen Capture API unavailable"));
        this.stopRequested = false;
        const viewport = readViewportSize();
        const target = resolveCaptureDimensions(viewport.width, viewport.height, this.preset);
        this.captureTarget = target;

        try {
            // This call intentionally occurs directly inside the gesture-triggered
            // start path so the browser can associate permission with user intent.
            const stream = await requestDisplayMedia(target);
            this.stream = stream;
            this.videoTrack = stream.getVideoTracks?.()[0] ?? null;
            if (!this.videoTrack)
                throw new Error("Screen capture returned no video track");

            // Keep the full monitor capture. RestrictionTarget would reduce the
            // recording to the JamOS page and would violate the OS-workflow scope.
            // The guide is hidden before the recorder backend starts instead.
            this.captureRestrictionState = "monitor";
            this.guide?.setCaptureExcluded(true);
            this.captureSettings = readTrackDimensions(this.videoTrack, target);
            if (JAMOS_CAPTURE_STRICT_SOURCE_DIMENSIONS
                && !hasRequestedDimensions(this.captureSettings, target)) {
                throw new Error(
                    "Capture source cannot provide the requested " +
                    target.label +
                    " dimensions",
                );
            }

            this.videoTrack.addEventListener("ended", this.handleTrackEnded, { once: true });
            const nativeStarted = this.startNativeRecorder(target);
            if (!nativeStarted)
                await this.startWebCodecsRecorder(target);
            this.state = JAMOS_CAPTURE_STATES.RECORDING;
            this.guide?.setState(JAMOS_CAPTURE_STATES.RECORDING);
            if (this.stopRequested)
                await this.stop("inverse-during-start");
            return true;
        }
        catch (error) {
            return this.fail(error);
        }
    }

    async stop(reason = "manual") {
        if (this.state === JAMOS_CAPTURE_STATES.STARTING) {
            this.stopRequested = true;
            return false;
        }
        if (this.state !== JAMOS_CAPTURE_STATES.RECORDING)
            return false;
        this.state = JAMOS_CAPTURE_STATES.FINALIZING;
        this.guide?.setState(JAMOS_CAPTURE_STATES.FINALIZING);
        try {
            if (this.captureMethod === "media-recorder")
                await this.stopNativeRecorder();
            else if (this.captureMethod === "webcodecs")
                await this.stopWebCodecsRecorder();
            else
                throw new Error("No capture backend is active");
            this.cleanupStream();
            this.state = JAMOS_CAPTURE_STATES.DORMANT;
            this.guide?.setCaptureExcluded(false);
            this.guide?.flashRed();
            return true;
        }
        catch (error) {
            return this.fail(error);
        }
    }

    async restrictCaptureToBody() {
        const track = this.videoTrack;
        const restrictionTarget = globalThis.RestrictionTarget;
        const body = globalThis.document?.body;
        if (!track || typeof track.restrictTo !== "function"
            || typeof restrictionTarget?.fromElement !== "function"
            || !body)
            return "unavailable";
        try {
            const target = await restrictionTarget.fromElement(body);
            await track.restrictTo(target);
            this.captureRestrictionTarget = target;
            return "active";
        }
        catch {
            this.captureRestrictionTarget = null;
            return "unavailable";
        }
    }

    handleTrackEnded = () => {
        if (this.state === JAMOS_CAPTURE_STATES.RECORDING)
            void this.stop("capture-track-ended");
        else if (this.state === JAMOS_CAPTURE_STATES.STARTING)
            this.stopRequested = true;
    };

    startNativeRecorder(target) {
        const constructor = globalThis.MediaRecorder;
        const mimeType = chooseMp4MimeType(constructor);
        if (!constructor || !mimeType || !this.stream)
            return false;
        try {
            const recorder = new constructor(this.stream, {
                mimeType,
                videoBitsPerSecond: target.videoBitsPerSecond,
            });
            this.mediaRecorder = recorder;
            this.mediaChunks.length = 0;
            this.captureMethod = "media-recorder";
            recorder.addEventListener("dataavailable", (event) => {
                if (event.data?.size > 0)
                    this.mediaChunks.push(event.data);
            });
            recorder.addEventListener("error", (event) => {
                this.nativeError = event.error ?? new Error("MediaRecorder error");
            });
            recorder.start(1_000);
            return true;
        }
        catch (error) {
            this.mediaRecorder = null;
            this.mediaChunks.length = 0;
            this.captureMethod = "";
            this.nativeError = error;
            return false;
        }
    }

    stopNativeRecorder() {
        const recorder = this.mediaRecorder;
        if (!recorder)
            throw new Error("Native recorder missing");
        if (recorder.state === "inactive") {
            if (this.nativeError)
                throw this.nativeError;
            return this.downloadNativeBlob();
        }
        this.mediaStopPromise = new Promise((resolve, reject) => {
            recorder.addEventListener("stop", () => {
                if (this.nativeError)
                    reject(this.nativeError);
                else
                    resolve();
            }, { once: true });
            recorder.addEventListener("error", (event) => {
                reject(event.error ?? new Error("MediaRecorder stop failed"));
            }, { once: true });
        });
        recorder.stop();
        return this.mediaStopPromise.then(() => this.downloadNativeBlob());
    }

    downloadNativeBlob() {
        const type = this.mediaRecorder?.mimeType || "video/mp4";
        const blob = new Blob(this.mediaChunks, { type });
        if (blob.size <= 0)
            throw new Error("MediaRecorder produced an empty MP4");
        downloadBlob(blob, buildCaptureFilename(this.captureTarget));
        return blob;
    }

    appendWebCodecsChunk(chunk) {
        const state = this.webCodecs;
        if (!state)
            return;
        try {
            if (!state.trackId && !chunk.description)
                throw new Error("H.264 decoder configuration missing");
            if (!state.trackId) {
                state.trackId = state.mp4File.addTrack({
                    timescale: state.timescale,
                    width: state.width,
                    height: state.height,
                    codec: state.codec,
                    isAvc: true,
                    brands: ["isom", "iso2", "avc1"],
                    avcDecoderConfigRecord: chunk.description,
                });
            }
            const timestamp = Number.isFinite(chunk.timestamp)
                ? chunk.timestamp
                : state.frameIndex * state.frameDuration;
            const duration = Number.isFinite(chunk.duration)
                ? chunk.duration
                : state.frameDuration;
            state.mp4File.addSample(state.trackId, new Uint8Array(chunk.buffer), {
                dts: timestamp,
                cts: timestamp,
                duration,
                is_sync: chunk.isSync === true,
            });
            state.frameIndex += 1;
        }
        catch (error) {
            state.error = error instanceof Error ? error : new Error(String(error));
        }
    }

    handleWebCodecsWorkerMessage = (event) => {
        const state = this.webCodecs;
        const message = event.data ?? {};
        if (!state?.worker)
            return;
        if (message.type === "ready") {
            state.codec = message.codec;
            state.resolveReady();
            return;
        }
        if (message.type === "chunk") {
            this.appendWebCodecsChunk(message);
            return;
        }
        if (message.type === "done") {
            state.resolveDone();
            return;
        }
        if (message.type === "error") {
            const error = new Error(message.message || "Capture worker failed");
            state.error = error;
            state.rejectReady(error);
            state.rejectDone(error);
        }
    };

    handleWebCodecsWorkerError = (event) => {
        const state = this.webCodecs;
        if (!state?.worker)
            return;
        const error = new Error(event?.message || "Capture worker failed");
        state.error = error;
        state.rejectReady(error);
        state.rejectDone(error);
    };

    async startWorkerWebCodecsRecorder(target, width, height, mp4File) {
        if (typeof globalThis.Worker !== "function")
            throw new Error("Dedicated Worker capture is unavailable");
        if (typeof this.videoTrack?.clone !== "function")
            throw new Error("Display track cannot be transferred to capture worker");

        const track = this.videoTrack.clone();
        const worker = new Worker(
            new URL("./JamOSCaptureWebCodecsWorker.js?v=worker-1", import.meta.url),
            { type: "module" },
        );
        let resolveReady;
        let rejectReady;
        let resolveDone;
        let rejectDone;
        const readyPromise = new Promise((resolve, reject) => {
            resolveReady = resolve;
            rejectReady = reject;
        });
        const donePromise = new Promise((resolve, reject) => {
            resolveDone = resolve;
            rejectDone = reject;
        });

        this.captureMethod = "webcodecs";
        this.webCodecs = {
            mode: "worker",
            worker,
            mp4File,
            trackId: null,
            frameIndex: 0,
            frameDuration: Math.round(1_000_000 / target.frameRate),
            timescale: 1_000_000,
            width,
            height,
            codec: "",
            error: null,
            readyPromise,
            donePromise,
            resolveReady,
            rejectReady,
            resolveDone,
            rejectDone,
        };
        worker.addEventListener("message", this.handleWebCodecsWorkerMessage);
        worker.addEventListener("error", this.handleWebCodecsWorkerError);

        try {
            worker.postMessage({
                type: "start",
                track,
                width,
                height,
                frameRate: target.frameRate,
                bitrate: target.videoBitsPerSecond,
            }, [track]);
            await readyPromise;
        }
        catch (error) {
            worker.removeEventListener("message", this.handleWebCodecsWorkerMessage);
            worker.removeEventListener("error", this.handleWebCodecsWorkerError);
            worker.terminate();
            throw error;
        }
    }

    async startWebCodecsRecorder(target) {
        if (!this.videoTrack)
            throw new Error("WebCodecs capture track missing");

        const module = await import("mp4box");
        const mp4Namespace = module?.default ?? module;
        const createFile = mp4Namespace?.createFile;
        if (typeof createFile !== "function")
            throw new Error("MP4 muxer unavailable");

        const settings = this.captureSettings ?? target;
        const width = settings.width;
        const height = settings.height;
        const mp4File = createFile();
        const timescale = 1_000_000;
        const frameDuration = Math.round(timescale / target.frameRate);

        const canRunOnPageThread = typeof globalThis.VideoEncoder === "function"
            && typeof globalThis.MediaStreamTrackProcessor === "function";
        if (!canRunOnPageThread) {
            await this.startWorkerWebCodecsRecorder(target, width, height, mp4File);
            return;
        }

        const codec = await this.selectVideoCodec(width, height, target.frameRate);
        if (!codec)
            throw new Error("No supported H.264 WebCodecs profile");

        const processor = new MediaStreamTrackProcessor({ track: this.videoTrack });
        const reader = processor.readable.getReader();
        const encoder = new VideoEncoder({
            output: (chunk, metadata) => {
                const data = new ArrayBuffer(chunk.byteLength);
                chunk.copyTo(data);
                this.appendWebCodecsChunk({
                    buffer: data,
                    timestamp: chunk.timestamp,
                    duration: chunk.duration,
                    isSync: chunk.type === "key",
                    description: metadata?.decoderConfig?.description,
                });
            },
            error: (error) => {
                this.webCodecs.error = error;
            },
        });
        encoder.configure({
            codec,
            width,
            height,
            bitrate: target.videoBitsPerSecond,
            framerate: target.frameRate,
            hardwareAcceleration: "prefer-hardware",
            avc: { format: "avc" },
        });

        this.captureMethod = "webcodecs";
        this.webCodecs = {
            mode: "main",
            reader,
            encoder,
            mp4File,
            trackId: null,
            frameIndex: 0,
            frameDuration,
            timescale,
            width,
            height,
            codec,
            error: null,
            readPromise: null,
        };
        this.webCodecs.readPromise = this.consumeWebCodecsFrames();
    }

    async selectVideoCodec(width, height, frameRate) {
        for (const codec of AVC_CODEC_CANDIDATES) {
            try {
                const support = await VideoEncoder.isConfigSupported({
                    codec,
                    width,
                    height,
                    bitrate: resolvePreset(this.preset).videoBitsPerSecond,
                    framerate: frameRate,
                    avc: { format: "avc" },
                });
                if (support?.supported)
                    return codec;
            }
            catch {
                // Try the next explicit H.264 profile.
            }
        }
        return "";
    }

    async consumeWebCodecsFrames() {
        const state = this.webCodecs;
        try {
            while (state && !state.error) {
                const result = await state.reader.read();
                if (result.done)
                    break;
                const frame = result.value;
                try {
                    state.encoder.encode(frame, {
                        keyFrame: state.frameIndex === 0
                            || state.frameIndex % Math.max(1, JAMOS_CAPTURE_FRAME_RATE * 2) === 0,
                    });
                }
                finally {
                    frame.close();
                }
            }
        }
        catch (error) {
            if (this.state !== JAMOS_CAPTURE_STATES.FINALIZING)
                state.error = error;
        }
    }

    async stopWebCodecsRecorder() {
        const state = this.webCodecs;
        if (!state)
            throw new Error("WebCodecs recorder missing");
        if (state.mode === "worker") {
            try {
                await state.donePromise;
            }
            finally {
                state.worker.removeEventListener("message", this.handleWebCodecsWorkerMessage);
                state.worker.removeEventListener("error", this.handleWebCodecsWorkerError);
                state.worker.terminate();
            }
        }
        else {
            await state.reader.cancel();
            await state.readPromise;
            await state.encoder.flush();
            state.encoder.close();
        }
        if (state.error)
            throw state.error;
        if (!state.trackId || state.frameIndex <= 0)
            throw new Error("WebCodecs produced no encoded frames");
        state.mp4File.flush();
        state.mp4File.save(buildCaptureFilename(this.captureTarget, "webcodecs"));
    }

    cleanupStream() {
        if (this.webCodecs?.worker) {
            this.webCodecs.worker.removeEventListener("message", this.handleWebCodecsWorkerMessage);
            this.webCodecs.worker.removeEventListener("error", this.handleWebCodecsWorkerError);
            this.webCodecs.worker.terminate();
        }
        if (this.videoTrack?.restrictTo && this.captureRestrictionState === "active") {
            try {
                void this.videoTrack.restrictTo(null);
            }
            catch { }
        }
        if (this.videoTrack)
            this.videoTrack.removeEventListener("ended", this.handleTrackEnded);
        for (const track of this.stream?.getTracks?.() ?? [])
            track.stop();
        this.stream = null;
        this.videoTrack = null;
        this.mediaRecorder = null;
        this.mediaChunks.length = 0;
        this.mediaStopPromise = null;
        this.captureTarget = null;
        this.captureSettings = null;
        this.captureMethod = "";
        this.nativeError = null;
        this.webCodecs = null;
        this.captureRestrictionTarget = null;
        this.captureRestrictionState = "inactive";
    }

    fail(error) {
        const normalized = error instanceof Error ? error : new Error(String(error));
        this.lastError = normalized.message;
        console.warn("[JamOSCapture] Capture unavailable or failed:", normalized.message);
        this.cleanupStream();
        this.state = this.state === JAMOS_CAPTURE_STATES.DISABLED
            ? JAMOS_CAPTURE_STATES.DISABLED
            : JAMOS_CAPTURE_STATES.DORMANT;
        this.stopRequested = false;
        this.guide?.setCaptureExcluded(false);
        this.state === JAMOS_CAPTURE_STATES.DISABLED
            ? this.guide?.setState(JAMOS_CAPTURE_STATES.DISABLED)
            : this.guide?.flashRed();
        return false;
    }
}

//#endregion

//#region Bootstrap

export function installJamOSCaptureRecorder() {
    if (!JAMOS_CAPTURE_FEATURE_ENABLED || typeof window === "undefined")
        return null;
    const recorder = new JamOSCaptureRecorder();
    recorder.install();
    try {
        window.__JAMOS_CAPTURE_RECORDER__ = recorder;
        window.__JAMOS_CAPTURE_REPORT__ = () => recorder.getDiagnostics();
    }
    catch { }
    return recorder;
}

if (typeof window !== "undefined")
    installJamOSCaptureRecorder();

//#endregion
