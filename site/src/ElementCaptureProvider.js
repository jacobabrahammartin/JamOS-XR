// ═══════════════════════════════════════════════════════════════════════════════
//  ElementCaptureProvider.ts
//
//  Uses the Screen Capture API (getDisplayMedia + preferCurrentTab) combined
//  with the Region Capture / Element Capture APIs to capture pixel-perfect
//  rasterizations of ANY DOM element — including cross-origin iframes, embeds,
//  and browser-chrome surfaces that SVG foreignObject can never reach.
//
//  BROWSER SUPPORT (as of 2025):
//    - Chrome 104+: getDisplayMedia({ preferCurrentTab: true })
//    - Chrome 111+: CropTarget.fromElement() for region cropping
//    - Chrome 116+: RestrictionTarget.fromElement() for element restriction
//    - Firefox/Safari: Falls back to full-tab capture with manual cropping
//
//  USAGE:
//    const provider = new ElementCaptureProvider();
//    await provider.initialize();  // Requests screen capture permission ONCE
//
//    // Per-frame: sample a rect from the captured tab stream
//    const canvas = provider.captureRegion(x, y, width, height, dpr);
//
//    // Or: capture a specific element (uses CropTarget if available)
//    const canvas = await provider.captureElement(myElement, dpr);
//
//  PERMISSION MODEL:
//    getDisplayMedia always requires a user gesture. Initialize() should be
//    called from a click/keydown handler. After that, the stream stays alive
//    until dispose() is called. No further permission prompts are needed.
// ═══════════════════════════════════════════════════════════════════════════════
const DEFAULT_CAPTURE_CONFIG = {
    frameRate: 30,
    maxWidth: 1920,
    maxHeight: 1080,
    audio: false,
};
export class ElementCaptureProvider {
    config;
    stream = null;
    videoEl = null;
    sampleCanvas;
    sampleCtx;
    currentCropTarget = null;
    currentRestrictionTarget = null;
    initialized = false;
    disposed = false;
    permissionDenied = false;
    // Feature detection
    hasCropTarget;
    hasRestrictionTarget;
    hasPreferCurrentTab;
    constructor(overrides) {
        this.config = { ...DEFAULT_CAPTURE_CONFIG, ...(overrides || {}) };
        this.sampleCanvas = document.createElement('canvas');
        const ctx = this.sampleCanvas.getContext('2d', { willReadFrequently: true, alpha: true });
        if (!ctx)
            throw new Error('[ElementCapture] Failed to create sample canvas context.');
        this.sampleCtx = ctx;
        // Feature detection
        this.hasCropTarget = typeof window.CropTarget?.fromElement === 'function';
        this.hasRestrictionTarget = typeof window.RestrictionTarget?.fromElement === 'function';
        this.hasPreferCurrentTab = true; // Can't reliably detect; will fail at runtime if unsupported
    }
    // ─────────────────────────────────────────────────────────────────────────
    // Public API
    // ─────────────────────────────────────────────────────────────────────────
    /** Whether the capture stream is active and ready. */
    get isReady() {
        return this.initialized && !this.disposed && !!this.stream && !!this.videoEl;
    }
    /** Whether the browser denied capture permission. */
    get isDenied() {
        return this.permissionDenied;
    }
    /**
     * Request screen capture permission and start the video stream.
     * MUST be called from a user gesture handler (click, keydown, etc.).
     */
    async initialize() {
        if (this.initialized || this.disposed)
            return this.isReady;
        try {
            const constraints = {
                video: {
                    frameRate: { ideal: this.config.frameRate, max: this.config.frameRate },
                    width: { ideal: this.config.maxWidth, max: this.config.maxWidth },
                    height: { ideal: this.config.maxHeight, max: this.config.maxHeight },
                    // @ts-ignore — displaySurface is part of getDisplayMedia constraints
                    displaySurface: 'browser',
                },
                audio: this.config.audio,
                // @ts-ignore — preferCurrentTab is a Chrome extension
                preferCurrentTab: true,
            };
            this.stream = await navigator.mediaDevices.getDisplayMedia(constraints);
            // Create hidden video element to receive the stream
            this.videoEl = document.createElement('video');
            this.videoEl.srcObject = this.stream;
            this.videoEl.muted = true;
            this.videoEl.playsInline = true;
            this.videoEl.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;';
            document.body.appendChild(this.videoEl);
            await this.videoEl.play();
            // Listen for stream ending (user clicks "Stop sharing")
            this.stream.getVideoTracks()[0]?.addEventListener('ended', () => {
                this.handleStreamEnded();
            });
            this.initialized = true;
            this.permissionDenied = false;
            return true;
        }
        catch (err) {
            if (err?.name === 'NotAllowedError') {
                this.permissionDenied = true;
                console.warn('[ElementCapture] User denied screen capture permission.');
            }
            else {
                console.warn('[ElementCapture] Failed to initialize:', err?.message || err);
            }
            return false;
        }
    }
    /** Backward-compatible alias used by the magnifier pipeline. */
    async ensureStarted() {
        return await this.initialize();
    }
    captureRegion(a, b, c, d, e = 1) {
        if (typeof a === 'object') {
            const region = a;
            const destination = b;
            const dpr = typeof c === 'number' ? c : (window.devicePixelRatio || 1);
            const sampled = this.captureRegion(region.x, region.y, region.width, region.height, dpr);
            if (!sampled)
                return Promise.resolve(false);
            const outW = Math.max(1, Math.round(region.width * dpr));
            const outH = Math.max(1, Math.round(region.height * dpr));
            if (destination.width !== outW)
                destination.width = outW;
            if (destination.height !== outH)
                destination.height = outH;
            const dctx = destination.getContext('2d');
            if (!dctx)
                return Promise.resolve(false);
            dctx.clearRect(0, 0, outW, outH);
            dctx.drawImage(sampled, 0, 0, outW, outH);
            return Promise.resolve(true);
        }
        const cssX = a;
        const cssY = b;
        const cssW = c ?? 0;
        const cssH = d ?? 0;
        const dpr = e;
        if (!this.isReady || !this.videoEl)
            return null;
        const video = this.videoEl;
        if (video.readyState < video.HAVE_CURRENT_DATA)
            return null;
        const videoW = video.videoWidth;
        const videoH = video.videoHeight;
        if (videoW <= 0 || videoH <= 0)
            return null;
        const viewportW = window.innerWidth || 1;
        const viewportH = window.innerHeight || 1;
        const scaleX = videoW / viewportW;
        const scaleY = videoH / viewportH;
        const sx = Math.max(0, Math.round(cssX * scaleX));
        const sy = Math.max(0, Math.round(cssY * scaleY));
        const sw = Math.max(1, Math.round(cssW * scaleX));
        const sh = Math.max(1, Math.round(cssH * scaleY));
        const outW = Math.max(1, Math.ceil(cssW * dpr));
        const outH = Math.max(1, Math.ceil(cssH * dpr));
        if (this.sampleCanvas.width !== outW)
            this.sampleCanvas.width = outW;
        if (this.sampleCanvas.height !== outH)
            this.sampleCanvas.height = outH;
        try {
            this.sampleCtx.clearRect(0, 0, outW, outH);
            this.sampleCtx.drawImage(video, sx, sy, sw, sh, 0, 0, outW, outH);
            return this.sampleCanvas;
        }
        catch {
            return null;
        }
    }
    /**
     * Capture a specific DOM element using CropTarget (if available) or
     * bounding-rect sampling from the full tab stream.
     *
     * @param element  The element to capture
     * @param dpr      Device pixel ratio
     * @returns Canvas with the captured element pixels
     */
    async captureElement(element, dpr = 1) {
        if (!this.isReady)
            return null;
        // Try CropTarget API for pixel-perfect element capture
        if (this.hasCropTarget && window.CropTarget) {
            try {
                const target = await window.CropTarget.fromElement(element);
                const track = this.stream.getVideoTracks()[0];
                if (track && typeof track.cropTo === 'function') {
                    await track.cropTo(target);
                    this.currentCropTarget = target;
                    // Wait a frame for the crop to take effect
                    await new Promise(requestAnimationFrame);
                    // Now the video stream shows only the element; capture full frame
                    const video = this.videoEl;
                    const videoW = video.videoWidth;
                    const videoH = video.videoHeight;
                    if (videoW <= 0 || videoH <= 0)
                        return null;
                    const outW = Math.max(1, Math.ceil(videoW));
                    const outH = Math.max(1, Math.ceil(videoH));
                    if (this.sampleCanvas.width !== outW)
                        this.sampleCanvas.width = outW;
                    if (this.sampleCanvas.height !== outH)
                        this.sampleCanvas.height = outH;
                    this.sampleCtx.clearRect(0, 0, outW, outH);
                    this.sampleCtx.drawImage(video, 0, 0, outW, outH);
                    // Uncrop for next use
                    await track.cropTo(null);
                    this.currentCropTarget = null;
                    return this.sampleCanvas;
                }
            }
            catch {
                // CropTarget failed; fall through to bounding-rect sampling
            }
        }
        // Fallback: use bounding rect to sample from full tab stream
        const rect = element.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0)
            return null;
        return this.captureRegion(rect.left, rect.top, rect.width, rect.height, dpr);
    }
    /**
     * Use RestrictionTarget to hide everything except the target element
     * from the capture stream. Chrome 116+.
     */
    async restrictToElement(element) {
        if (!this.isReady || !this.hasRestrictionTarget || !window.RestrictionTarget)
            return false;
        try {
            const track = this.stream.getVideoTracks()[0];
            if (!track || typeof track.restrictTo !== 'function')
                return false;
            if (element) {
                const target = await window.RestrictionTarget.fromElement(element);
                await track.restrictTo(target);
                this.currentRestrictionTarget = target;
            }
            else {
                await track.restrictTo(null);
                this.currentRestrictionTarget = null;
            }
            return true;
        }
        catch {
            return false;
        }
    }
    /**
     * Dispose the capture stream and clean up resources.
     */
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        if (this.stream) {
            for (const track of this.stream.getTracks()) {
                track.stop();
            }
            this.stream = null;
        }
        if (this.videoEl) {
            this.videoEl.srcObject = null;
            this.videoEl.remove();
            this.videoEl = null;
        }
        this.initialized = false;
        this.currentCropTarget = null;
        this.currentRestrictionTarget = null;
    }
    getCaptureState() {
        return {
            hasStream: !!this.stream,
            cropTargetActive: !!this.currentCropTarget,
            restrictionTargetActive: !!this.currentRestrictionTarget,
        };
    }
    /** Backward-compatible alias used by the magnifier pipeline. */
    stop() {
        this.dispose();
    }
    // ─────────────────────────────────────────────────────────────────────────
    // Internal
    // ─────────────────────────────────────────────────────────────────────────
    handleStreamEnded() {
        console.info('[ElementCapture] Stream ended (user stopped sharing).');
        this.initialized = false;
        this.stream = null;
        if (this.videoEl) {
            this.videoEl.srcObject = null;
            this.videoEl.remove();
            this.videoEl = null;
        }
    }
}
