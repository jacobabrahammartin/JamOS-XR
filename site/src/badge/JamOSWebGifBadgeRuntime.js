function nowMs() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}
export class JamOSWebGifBadgeRuntime {
    animatedGifUrl;
    staticFirstFrameUrl;
    clearSrcWhenSuspended;
    element = null;
    mounted = false;
    suspended = true;
    currentMode = 'web';
    lastReason = 'constructed';
    lastMutationAt = 0;
    resumeToken = 0;
    constructor(options) {
        const animatedGifUrl = String(options.animatedGifUrl || '').trim();
        if (!animatedGifUrl) {
            throw new Error('[JamOSWebGifBadgeRuntime] animatedGifUrl is required');
        }
        this.animatedGifUrl = animatedGifUrl;
        this.staticFirstFrameUrl = options.staticFirstFrameUrl ? String(options.staticFirstFrameUrl) : null;
        this.clearSrcWhenSuspended = options.clearSrcWhenSuspended !== false;
    }
    mount(img, reason = 'mount') {
        this.element = img;
        this.mounted = true;
        this.lastReason = reason;
        this.lastMutationAt = nowMs();
        img.decoding = 'async';
        img.loading = 'eager';
        img.alt = img.alt || 'Jam OS animated badge';
        img.dataset.jamosBadgeRuntime = 'native-dom-gif';
        img.dataset.jamosBadgeAnimatedGifUrl = this.animatedGifUrl;
        img.style.setProperty('pointer-events', 'none', 'important');
        this.sync(reason);
    }
    setMode(mode, reason = 'set-mode') {
        this.currentMode = mode;
        this.sync(`${reason}:${mode}`);
    }
    resumeForBrowserSurface(reason = 'resume-browser-surface') {
        const img = this.element;
        this.suspended = false;
        this.lastReason = reason;
        this.lastMutationAt = nowMs();
        if (!img)
            return;
        this.resumeToken += 1;
        const token = this.resumeToken;
        img.dataset.jamosBadgeRuntimeState = 'resuming';
        img.style.display = '';
        img.style.visibility = '';
        img.style.opacity = img.style.opacity || '1';
        // Force a clean browser-native GIF restart without manually decoding frames.
        try {
            img.removeAttribute('src');
        }
        catch { }
        try {
            requestAnimationFrame(() => {
                if (token !== this.resumeToken || this.suspended || this.element !== img)
                    return;
                img.src = this.animatedGifUrl;
                img.dataset.jamosBadgeSource = this.animatedGifUrl;
                img.dataset.jamosBadgeRuntimeState = 'native-gif-playing';
                this.lastMutationAt = nowMs();
            });
        }
        catch {
            img.src = this.animatedGifUrl;
            img.dataset.jamosBadgeSource = this.animatedGifUrl;
            img.dataset.jamosBadgeRuntimeState = 'native-gif-playing';
        }
    }
    suspendForImmersive(reason = 'suspend-immersive') {
        const img = this.element;
        this.suspended = true;
        this.resumeToken += 1;
        this.lastReason = reason;
        this.lastMutationAt = nowMs();
        if (!img)
            return;
        img.dataset.jamosBadgeRuntimeState = 'suspended-for-immersive';
        if (this.clearSrcWhenSuspended) {
            try {
                img.removeAttribute('src');
            }
            catch { }
            try {
                img.src = '';
            }
            catch { }
        }
        else if (this.staticFirstFrameUrl) {
            try {
                img.src = this.staticFirstFrameUrl;
            }
            catch { }
            img.dataset.jamosBadgeSource = this.staticFirstFrameUrl;
        }
        img.style.display = 'none';
    }
    sync(reason = 'sync') {
        if (this.currentMode === 'xr-vr' || this.currentMode === 'xr-ar') {
            this.suspendForImmersive(reason);
        }
        else {
            this.resumeForBrowserSurface(reason);
        }
    }
    getReport() {
        const img = this.element;
        const src = img?.getAttribute('src') || '';
        return {
            mounted: this.mounted,
            suspended: this.suspended,
            currentMode: this.currentMode,
            hasElement: !!img,
            hasAnimatedSrc: !!src && src === this.animatedGifUrl,
            display: img?.style?.display ?? null,
            visibility: img?.style?.visibility ?? null,
            lastReason: this.lastReason,
            lastMutationAt: this.lastMutationAt,
        };
    }
}
