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
const JAMOS_CAPTURE_STRICT_SOURCE_DIMENSIONS = true;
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
const MIN_SIDE_COVERAGE = 0.58;
const MIN_PERIMETER_LENGTH_RATIO = 0.62;
// A portrait touch trace can cover several thousand CSS pixels. Keep the
// recognizer bounded, but give a deliberate mobile trace enough time to close.
const MAX_GESTURE_DURATION_MS = 12_000;
const MAX_SIDE_TRANSITIONS = 8;

const MP4_MIME_CANDIDATES = Object.freeze([
    "video/mp4;codecs=avc1.640034,mp4a.40.2",
    "video/mp4;codecs=avc1.640028,mp4a.40.2",
    "video/mp4;codecs=avc1.4d002a,mp4a.40.2",
    "video/mp4;codecs=avc1.640034",
    "video/mp4;codecs=avc1.640028",
    "video/mp4",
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

    return Object.freeze({
        left: 0,
        top: 0,
        right: Math.max(2, width - 1),
        bottom: Math.max(2, height - 1),
        band,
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
        this.listenerOptions = Object.freeze({ passive: true });
    }

    attach(target = globalThis.window) {
        if (this.element || !target || !this.documentRef?.createElement)
            return this;
        const parent = this.documentRef.body ?? this.documentRef.documentElement;
        if (!parent)
            return this;

        const element = this.documentRef.createElement("div");
        element.setAttribute("aria-hidden", "true");
        element.dataset.jamosCaptureGuide = "perimeter";
        Object.assign(element.style, {
            position: "fixed",
            display: "block",
            boxSizing: "border-box",
            border: "2px dashed rgba(81, 231, 255, 0.95)",
            borderRadius: "0",
            background: "transparent",
            pointerEvents: "none",
            userSelect: "none",
            touchAction: "none",
            zIndex: "2147483647",
            filter: "drop-shadow(0 0 5px rgba(81, 231, 255, 0.7))",
        });

        parent.appendChild(element);
        this.element = element;
        this.attachedTarget = target;
        this.update();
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
        this.element?.remove();
        this.element = null;
        this.attachedTarget = null;
    }

    handleViewportChange = () => {
        this.update();
    };

    update() {
        if (!this.element)
            return;
        const viewport = this.viewportProvider();
        const rect = createPerimeterRect(viewport.width, viewport.height);
        const inset = Math.max(12, Math.round(rect.band / 2));
        this.element.style.inset = `${inset}px`;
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

export function classifyPerimeterSide(x, y, rect) {
    const distances = perimeterSideDistances(x, y, rect);
    const nearestDistance = Math.min(...distances);
    if (nearestDistance > rect.band)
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

function collectNearbyPerimeterSides(x, y, rect) {
    const distances = perimeterSideDistances(x, y, rect);
    return [0, 1, 2, 3].filter((side) => distances[side] <= rect.band);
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
        this.listenerOptions = Object.freeze({ capture: true, passive: true });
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
        if (!Number.isFinite(x) || !Number.isFinite(y) || classifyPerimeterSide(x, y, rect) < 0)
            return;

        this.state = "tracing";
        this.pointerId = event.pointerId ?? 0;
        this.pointerType = event.pointerType ?? "";
        this.startedAt = Number(event.timeStamp) || performance.now();
        this.rect = rect;
        this.pointerTarget = event.target ?? null;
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
        if (this.pointerType === "touch" && this.sideSequence.length >= 2)
            event.preventDefault?.();
        this.recordPoint(x, y);
    };

    handlePointerUp = (event) => {
        if (this.state !== "tracing" || event?.pointerId !== this.pointerId)
            return;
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
        const side = classifyPerimeterSide(x, y, this.rect);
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
            this.reset("trace-capacity");
            return;
        }

        this.pointsX[this.pointCount] = x;
        this.pointsY[this.pointCount] = y;
        this.pointCount += 1;
        this.lastX = x;
        this.lastY = y;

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

        for (const nearbySide of collectNearbyPerimeterSides(x, y, this.rect)) {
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
            displaySurface: "browser",
            frameRate: { ideal: target.frameRate, max: target.frameRate },
            width: { ideal: target.width, max: target.width },
            height: { ideal: target.height, max: target.height },
        },
        audio: JAMOS_CAPTURE_AUDIO_ENABLED,
        preferCurrentTab: true,
        selfBrowserSurface: "include",
        surfaceSwitching: "exclude",
    };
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
    }

    install() {
        if (this.state !== JAMOS_CAPTURE_STATES.DORMANT)
            return this;
        this.gesture.attach();
        this.guide?.attach();
        return this;
    }

    dispose() {
        this.gesture.detach();
        this.guide?.detach();
        void this.stop("dispose");
        this.state = JAMOS_CAPTURE_STATES.DISABLED;
    }

    handleGesture(gesture) {
        const recording = this.state === JAMOS_CAPTURE_STATES.RECORDING
            || this.state === JAMOS_CAPTURE_STATES.STARTING
            || this.state === JAMOS_CAPTURE_STATES.FINALIZING;
        const expectedDirection = recording
            ? JAMOS_CAPTURE_GESTURE_DIRECTIONS.COUNTERCLOCKWISE
            : JAMOS_CAPTURE_GESTURE_DIRECTIONS.CLOCKWISE;
        if (gesture.direction !== expectedDirection)
            return;
        if (recording)
            void this.stop("inverse-perimeter");
        else
            void this.start("clockwise-perimeter");
    }

    async start(reason = "manual") {
        if (this.state !== JAMOS_CAPTURE_STATES.DORMANT)
            return false;
        if (!globalThis.navigator?.mediaDevices?.getDisplayMedia)
            return this.fail(new Error("Screen Capture API unavailable"));

        this.state = JAMOS_CAPTURE_STATES.STARTING;
        this.stopRequested = false;
        const viewport = readViewportSize();
        const target = resolveCaptureDimensions(viewport.width, viewport.height, this.preset);
        this.captureTarget = target;

        try {
            // This call intentionally occurs directly inside the gesture-triggered
            // start path so the browser can associate permission with user intent.
            const stream = await navigator.mediaDevices.getDisplayMedia(
                createDisplayMediaConstraints(target),
            );
            this.stream = stream;
            this.videoTrack = stream.getVideoTracks?.()[0] ?? null;
            if (!this.videoTrack)
                throw new Error("Screen capture returned no video track");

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
        try {
            if (this.captureMethod === "media-recorder")
                await this.stopNativeRecorder();
            else if (this.captureMethod === "webcodecs")
                await this.stopWebCodecsRecorder();
            else
                throw new Error("No capture backend is active");
            this.cleanupStream();
            this.state = JAMOS_CAPTURE_STATES.DORMANT;
            return true;
        }
        catch (error) {
            return this.fail(error);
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

    async startWebCodecsRecorder(target) {
        if (!globalThis.VideoEncoder || !globalThis.MediaStreamTrackProcessor)
            throw new Error("No browser MP4 encoder is available");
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
        const codec = await this.selectVideoCodec(width, height, target.frameRate);
        if (!codec)
            throw new Error("No supported H.264 WebCodecs profile");

        const processor = new MediaStreamTrackProcessor({ track: this.videoTrack });
        const reader = processor.readable.getReader();
        const mp4File = createFile();
        const timescale = 1_000_000;
        const frameDuration = Math.round(timescale / target.frameRate);
        const encoder = new VideoEncoder({
            output: (chunk, metadata) => {
                const data = new ArrayBuffer(chunk.byteLength);
                chunk.copyTo(data);
                const description = metadata?.decoderConfig?.description;
                if (!this.webCodecs.trackId && !description)
                    throw new Error("H.264 decoder configuration missing");
                if (!this.webCodecs.trackId) {
                    this.webCodecs.trackId = mp4File.addTrack({
                        timescale,
                        width,
                        height,
                        codec,
                        brands: ["isom", "iso2", "avc1"],
                        avcDecoderConfigRecord: description,
                    });
                }
                const timestamp = Number.isFinite(chunk.timestamp)
                    ? chunk.timestamp
                    : this.webCodecs.frameIndex * frameDuration;
                const duration = Number.isFinite(chunk.duration)
                    ? chunk.duration
                    : frameDuration;
                mp4File.addSample(this.webCodecs.trackId, new Uint8Array(data), {
                    dts: timestamp,
                    cts: timestamp,
                    duration,
                    is_sync: chunk.type === "key",
                });
                this.webCodecs.frameIndex += 1;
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
            avc: { format: "annexb" },
        });

        this.captureMethod = "webcodecs";
        this.webCodecs = {
            reader,
            encoder,
            mp4File,
            trackId: null,
            frameIndex: 0,
            frameDuration,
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
                    avc: { format: "annexb" },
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
        await state.reader.cancel();
        await state.readPromise;
        await state.encoder.flush();
        state.encoder.close();
        if (state.error)
            throw state.error;
        if (!state.trackId || state.frameIndex <= 0)
            throw new Error("WebCodecs produced no encoded frames");
        state.mp4File.flush();
        state.mp4File.save(buildCaptureFilename(this.captureTarget, "webcodecs"));
    }

    cleanupStream() {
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
    }

    fail(error) {
        const normalized = error instanceof Error ? error : new Error(String(error));
        console.warn("[JamOSCapture] Capture unavailable or failed:", normalized.message);
        this.cleanupStream();
        this.state = this.state === JAMOS_CAPTURE_STATES.DISABLED
            ? JAMOS_CAPTURE_STATES.DISABLED
            : JAMOS_CAPTURE_STATES.DORMANT;
        this.stopRequested = false;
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
    return recorder;
}

if (typeof window !== "undefined")
    installJamOSCaptureRecorder();

//#endregion
