/*──────────────────────────────────────────────────────────────────────────────
  DoubleBufferedSnapshotLayer.ts

  Robust double-buffered snapshot backing for async DOM capture pipelines.

  WHY THIS EXISTS
  Async foreignObject/ImageBitmap/Image decode pipelines can clear or resize a
  canvas before the next frame is ready. If the compositor reads that same
  canvas during the gap, the magnifier briefly sees blank or partial content.

  This layer keeps two backing canvases:
    • front — last known-good snapshot; compositor always reads from this
    • back  — scratch buffer for the next async render

  A successful render performs an O(1) pointer swap so the compositor never
  observes the back buffer mid-render.

  WHAT THIS VERSION IMPROVES
    • Request lifecycle helpers for stale async protection
    • Failure accounting and error retention
    • Optional DPR-aware back-buffer preparation
    • Canvas dimension clamping to avoid runaway memory use
    • Back/front retained resize helpers
    • Pending cancellation support
    • Explicit trim/dispose paths for memory hygiene
    • Stronger context-state normalization after resize/reset

  Compatibility:
  - The original API surface is preserved.
  - Existing call sites using front/back/frontCtx/backCtx/rect/state/lastUpdated/
    requestId/swap()/clear()/prepareBack() continue to work.
──────────────────────────────────────────────────────────────────────────────*/
const DEFAULT_MIN_DIMENSION = 1;
const DEFAULT_MAX_DIMENSION = 8192;
const DEFAULT_MAX_PIXEL_COUNT = 33_554_432;
const DEFAULT_DEFAULT_DPR = 1;
const DEFAULT_TRIM_TO_SIZE = 1;
function now() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
}
function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}
function sanitizeFiniteDimension(value, fallback) {
    return isFinite(value) ? value : fallback;
}
function ensureCanvas2D(canvas, options, label) {
    const ctx = canvas.getContext('2d', {
        alpha: options.alpha ?? true,
        desynchronized: options.desynchronized ?? false,
        willReadFrequently: false,
    });
    if (!ctx)
        throw new Error(`DoubleBufferedSnapshotLayer: Canvas2D unavailable (${label})`);
    normalizeContextState(ctx, options.imageSmoothingEnabled ?? true);
    return ctx;
}
function normalizeContextState(ctx, imageSmoothingEnabled) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.filter = 'none';
    ctx.imageSmoothingEnabled = imageSmoothingEnabled;
}
function clearCanvas(canvas, ctx, imageSmoothingEnabled) {
    normalizeContextState(ctx, imageSmoothingEnabled);
    if (canvas.width > 0 && canvas.height > 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height);
}
function createBufferInfo() {
    return { logicalWidth: 0, logicalHeight: 0, pixelWidth: 0, pixelHeight: 0, dpr: 1 };
}
function copyBufferInfo(from, to) {
    to.logicalWidth = from.logicalWidth;
    to.logicalHeight = from.logicalHeight;
    to.pixelWidth = from.pixelWidth;
    to.pixelHeight = from.pixelHeight;
    to.dpr = from.dpr;
}
function hasDrawableContent(info, rect) {
    return !!rect && info.pixelWidth > 0 && info.pixelHeight > 0;
}
function resolvePreparedSize(width, height, dpr, options) {
    const minDimension = Math.max(1, Math.floor(sanitizeFiniteDimension(options.minDimension ?? DEFAULT_MIN_DIMENSION, DEFAULT_MIN_DIMENSION)));
    const maxDimension = Math.max(minDimension, Math.floor(sanitizeFiniteDimension(options.maxDimension ?? DEFAULT_MAX_DIMENSION, DEFAULT_MAX_DIMENSION)));
    const maxPixelCount = Math.max(1, Math.floor(sanitizeFiniteDimension(options.maxPixelCount ?? DEFAULT_MAX_PIXEL_COUNT, DEFAULT_MAX_PIXEL_COUNT)));
    const logicalWidth = Math.max(0, Math.round(sanitizeFiniteDimension(width, 0)));
    const logicalHeight = Math.max(0, Math.round(sanitizeFiniteDimension(height, 0)));
    const safeDpr = clamp(sanitizeFiniteDimension(dpr, options.defaultDpr ?? DEFAULT_DEFAULT_DPR), 0.25, 4);
    if (logicalWidth <= 0 || logicalHeight <= 0) {
        return {
            logicalWidth: 0,
            logicalHeight: 0,
            pixelWidth: minDimension,
            pixelHeight: minDimension,
            dpr: safeDpr,
        };
    }
    let pixelWidth = Math.max(minDimension, Math.round(logicalWidth * safeDpr));
    let pixelHeight = Math.max(minDimension, Math.round(logicalHeight * safeDpr));
    if (pixelWidth > maxDimension || pixelHeight > maxDimension) {
        const scale = Math.min(maxDimension / pixelWidth, maxDimension / pixelHeight);
        pixelWidth = Math.max(minDimension, Math.floor(pixelWidth * scale));
        pixelHeight = Math.max(minDimension, Math.floor(pixelHeight * scale));
    }
    const pixelCount = pixelWidth * pixelHeight;
    if (pixelCount > maxPixelCount) {
        const scale = Math.sqrt(maxPixelCount / pixelCount);
        pixelWidth = Math.max(minDimension, Math.floor(pixelWidth * scale));
        pixelHeight = Math.max(minDimension, Math.floor(pixelHeight * scale));
    }
    return {
        logicalWidth,
        logicalHeight,
        pixelWidth: Math.max(minDimension, pixelWidth),
        pixelHeight: Math.max(minDimension, pixelHeight),
        dpr: safeDpr,
    };
}
function resizeCanvasRetained(sourceCanvas, sourceCtx, targetInfo, imageSmoothingEnabled, preserve) {
    const sourceWidth = sourceCanvas.width;
    const sourceHeight = sourceCanvas.height;
    const shouldCopy = preserve && sourceWidth > 0 && sourceHeight > 0;
    let snapshot = null;
    if (shouldCopy) {
        snapshot = document.createElement('canvas');
        snapshot.width = sourceWidth;
        snapshot.height = sourceHeight;
        const snapshotCtx = snapshot.getContext('2d', { willReadFrequently: false });
        if (snapshotCtx)
            snapshotCtx.drawImage(sourceCanvas, 0, 0);
    }
    if (sourceCanvas.width !== targetInfo.pixelWidth)
        sourceCanvas.width = targetInfo.pixelWidth;
    if (sourceCanvas.height !== targetInfo.pixelHeight)
        sourceCanvas.height = targetInfo.pixelHeight;
    normalizeContextState(sourceCtx, imageSmoothingEnabled);
    sourceCtx.clearRect(0, 0, sourceCanvas.width, sourceCanvas.height);
    if (snapshot) {
        sourceCtx.drawImage(snapshot, 0, 0, sourceCanvas.width, sourceCanvas.height);
    }
}
export function createDoubleBufferedLayer(options = {}) {
    const imageSmoothingEnabled = options.imageSmoothingEnabled ?? true;
    const trimToSize = Math.max(1, Math.floor(options.trimToSize ?? DEFAULT_TRIM_TO_SIZE));
    const canvasA = document.createElement('canvas');
    const ctxA = ensureCanvas2D(canvasA, options, 'A');
    const canvasB = document.createElement('canvas');
    const ctxB = ensureCanvas2D(canvasB, options, 'B');
    let frontCanvas = canvasA;
    let frontCtx = ctxA;
    let backCanvas = canvasB;
    let backCtx = ctxB;
    const frontInfo = createBufferInfo();
    const backInfo = createBufferInfo();
    const stats = {
        swapCount: 0,
        successCount: 0,
        failureCount: 0,
        cancelCount: 0,
        trimCount: 0,
    };
    let disposed = false;
    const layer = {
        get front() { return frontCanvas; },
        get frontCtx() { return frontCtx; },
        get back() { return backCanvas; },
        get backCtx() { return backCtx; },
        get hasFrontContent() { return hasDrawableContent(frontInfo, layer.rect); },
        get frontInfo() { return frontInfo; },
        get backInfo() { return backInfo; },
        get stats() { return stats; },
        rect: null,
        state: 'idle',
        lastUpdated: 0,
        requestId: 0,
        pendingSince: 0,
        lastFailureAt: 0,
        lastError: null,
        beginRequest() {
            if (disposed)
                return layer.requestId;
            layer.requestId += 1;
            layer.state = 'pending';
            layer.pendingSince = now();
            layer.lastError = null;
            return layer.requestId;
        },
        isCurrentRequest(expectedRequestId) {
            return !disposed && expectedRequestId === layer.requestId;
        },
        swap(newRect, expectedRequestId) {
            if (disposed)
                return false;
            if (typeof expectedRequestId === 'number' && expectedRequestId !== layer.requestId)
                return false;
            const tmpCanvas = frontCanvas;
            const tmpCtx = frontCtx;
            frontCanvas = backCanvas;
            frontCtx = backCtx;
            backCanvas = tmpCanvas;
            backCtx = tmpCtx;
            const tmpInfo = { ...frontInfo };
            copyBufferInfo(backInfo, frontInfo);
            copyBufferInfo(tmpInfo, backInfo);
            layer.rect = newRect;
            layer.state = 'ready';
            layer.pendingSince = 0;
            layer.lastUpdated = now();
            layer.lastError = null;
            stats.swapCount += 1;
            stats.successCount += 1;
            return true;
        },
        complete(expectedRequestId, newRect) {
            return layer.swap(newRect, expectedRequestId);
        },
        fail(expectedRequestId, error) {
            if (disposed)
                return false;
            if (typeof expectedRequestId === 'number' && expectedRequestId !== layer.requestId)
                return false;
            layer.pendingSince = 0;
            layer.lastFailureAt = now();
            layer.lastUpdated = layer.lastFailureAt;
            layer.lastError = error ?? new Error('DoubleBufferedSnapshotLayer: snapshot request failed');
            layer.state = 'failed';
            stats.failureCount += 1;
            return true;
        },
        cancelPending(resetState = true) {
            if (disposed)
                return;
            if (layer.state === 'pending') {
                layer.requestId += 1;
                stats.cancelCount += 1;
            }
            layer.pendingSince = 0;
            if (resetState)
                layer.state = layer.hasFrontContent ? 'ready' : 'idle';
            layer.lastUpdated = now();
        },
        clear() {
            if (disposed)
                return;
            clearCanvas(frontCanvas, frontCtx, imageSmoothingEnabled);
            clearCanvas(backCanvas, backCtx, imageSmoothingEnabled);
            frontInfo.logicalWidth = 0;
            frontInfo.logicalHeight = 0;
            frontInfo.pixelWidth = frontCanvas.width;
            frontInfo.pixelHeight = frontCanvas.height;
            frontInfo.dpr = 1;
            backInfo.logicalWidth = 0;
            backInfo.logicalHeight = 0;
            backInfo.pixelWidth = backCanvas.width;
            backInfo.pixelHeight = backCanvas.height;
            backInfo.dpr = 1;
            layer.rect = null;
            layer.state = 'idle';
            layer.pendingSince = 0;
            layer.lastError = null;
            layer.lastUpdated = now();
        },
        clearBack() {
            if (disposed)
                return;
            clearCanvas(backCanvas, backCtx, imageSmoothingEnabled);
            backInfo.logicalWidth = 0;
            backInfo.logicalHeight = 0;
            backInfo.pixelWidth = backCanvas.width;
            backInfo.pixelHeight = backCanvas.height;
            backInfo.dpr = 1;
        },
        prepareBack(width, height, prepareOptions = {}) {
            const resolved = resolvePreparedSize(width, height, prepareOptions.dpr ?? options.defaultDpr ?? DEFAULT_DEFAULT_DPR, options);
            if (disposed)
                return resolved;
            const shouldResize = backCanvas.width !== resolved.pixelWidth || backCanvas.height !== resolved.pixelHeight;
            if (shouldResize) {
                backCanvas.width = resolved.pixelWidth;
                backCanvas.height = resolved.pixelHeight;
            }
            normalizeContextState(backCtx, imageSmoothingEnabled);
            if (prepareOptions.clear ?? true)
                backCtx.clearRect(0, 0, backCanvas.width, backCanvas.height);
            copyBufferInfo(resolved, backInfo);
            return resolved;
        },
        resize(width, height, resizeOptions = {}) {
            if (disposed)
                return;
            const resolved = resolvePreparedSize(width, height, resizeOptions.dpr ?? options.defaultDpr ?? DEFAULT_DEFAULT_DPR, options);
            resizeCanvasRetained(frontCanvas, frontCtx, resolved, imageSmoothingEnabled, resizeOptions.preserveFront ?? true);
            copyBufferInfo(resolved, frontInfo);
            resizeCanvasRetained(backCanvas, backCtx, resolved, imageSmoothingEnabled, resizeOptions.preserveBack ?? false);
            copyBufferInfo(resolved, backInfo);
            if (resizeOptions.clearBack ?? true)
                backCtx.clearRect(0, 0, backCanvas.width, backCanvas.height);
            layer.lastUpdated = now();
            if (!layer.rect)
                layer.state = 'idle';
        },
        trim(keepFront = true) {
            if (disposed)
                return;
            const trimInfo = {
                logicalWidth: 0,
                logicalHeight: 0,
                pixelWidth: trimToSize,
                pixelHeight: trimToSize,
                dpr: 1,
            };
            if (!keepFront) {
                frontCanvas.width = trimToSize;
                frontCanvas.height = trimToSize;
                normalizeContextState(frontCtx, imageSmoothingEnabled);
                frontCtx.clearRect(0, 0, trimToSize, trimToSize);
                copyBufferInfo(trimInfo, frontInfo);
                layer.rect = null;
            }
            backCanvas.width = trimToSize;
            backCanvas.height = trimToSize;
            normalizeContextState(backCtx, imageSmoothingEnabled);
            backCtx.clearRect(0, 0, trimToSize, trimToSize);
            copyBufferInfo(trimInfo, backInfo);
            layer.pendingSince = 0;
            layer.state = layer.hasFrontContent ? 'ready' : 'idle';
            layer.lastUpdated = now();
            stats.trimCount += 1;
        },
        dispose() {
            if (disposed)
                return;
            disposed = true;
            frontCanvas.width = 1;
            frontCanvas.height = 1;
            backCanvas.width = 1;
            backCanvas.height = 1;
            normalizeContextState(frontCtx, imageSmoothingEnabled);
            normalizeContextState(backCtx, imageSmoothingEnabled);
            frontCtx.clearRect(0, 0, 1, 1);
            backCtx.clearRect(0, 0, 1, 1);
            frontInfo.logicalWidth = 0;
            frontInfo.logicalHeight = 0;
            frontInfo.pixelWidth = 1;
            frontInfo.pixelHeight = 1;
            frontInfo.dpr = 1;
            backInfo.logicalWidth = 0;
            backInfo.logicalHeight = 0;
            backInfo.pixelWidth = 1;
            backInfo.pixelHeight = 1;
            backInfo.dpr = 1;
            layer.rect = null;
            layer.pendingSince = 0;
            layer.lastError = null;
            layer.state = 'disposed';
            layer.lastUpdated = now();
        },
    };
    return layer;
}
