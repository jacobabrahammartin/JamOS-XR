const PRESENTATION = Object.freeze({
    DEFERRED: 'deferred',
    BROWSER: 'browser',
    IMMERSIVE: 'immersive',
});

const presentationForMode = mode => mode === 'xr-vr' || mode === 'xr-ar'
    ? PRESENTATION.IMMERSIVE : PRESENTATION.BROWSER;

export class JamOSWebGifBadgeRuntime {
    element = null;
    presentation = PRESENTATION.DEFERRED;
    currentMode = 'web';
    lastReason = 'constructed';
    lastMutationAt = 0;

    constructor({ animatedGifUrl, staticFirstFrameUrl = null, clearSrcWhenSuspended = true }) {
        this.animatedGifUrl = String(animatedGifUrl || '').trim();
        switch (this.animatedGifUrl) {
            case '':
                throw new Error('[JamOSWebGifBadgeRuntime] animatedGifUrl is required');
        }
        this.staticFirstFrameUrl = staticFirstFrameUrl;
        this.clearSrcWhenSuspended = clearSrcWhenSuspended;
    }

    mount(img, reason = 'mount') {
        this.element = img;
        this.record(reason);
        img.dataset.jamosBadgeRuntime = 'native-dom-gif';
        img.dataset.jamosBadgeAnimatedGifUrl = this.animatedGifUrl;
        img.dataset.jamosBadgeRuntimeState = PRESENTATION.DEFERRED;
        img.style.setProperty('pointer-events', 'none', 'important');
        img.addEventListener('load', this.onLoad);
        img.addEventListener('error', this.onError);
    }

    activate(reason = 'os-entry') {
        this.presentation === PRESENTATION.DEFERRED && this.applyPresentation(presentationForMode(this.currentMode), reason);
    }

    setMode(mode, reason = 'set-mode') {
        this.currentMode = mode;
        const next = presentationForMode(mode);
        this.presentation !== PRESENTATION.DEFERRED && next !== this.presentation
            && this.applyPresentation(next, `${reason}:${mode}`);
    }

    applyPresentation(presentation, reason) {
        this.presentation = presentation;
        this.record(reason);
        switch (presentation) {
            case PRESENTATION.BROWSER:
                this.element.style.display = '';
                this.element.style.visibility = '';
                return this.loadSource(this.animatedGifUrl);
            case PRESENTATION.IMMERSIVE:
                this.element.style.display = 'none';
                this.element.dataset.jamosBadgeImage = 'waiting';
                this.element.dataset.jamosBadgeRuntimeState = 'suspended-for-immersive';
                return this.clearSrcWhenSuspended || !this.staticFirstFrameUrl
                    ? this.element.removeAttribute('src')
                    : this.element.setAttribute('src', this.staticFirstFrameUrl);
        }
    }

    loadSource(url) {
        const img = this.element;
        img.dataset.jamosBadgeImage = 'waiting';
        img.dataset.jamosBadgeSource = url;
        img.dataset.jamosBadgeRuntimeState = 'loading';
        img.setAttribute('src', url);
    }

    onLoad = () => {
        const img = this.element;
        this.presentation === PRESENTATION.BROWSER && img.complete && img.naturalWidth > 0
            && this.setImageState('ready', img.getAttribute('src') === this.animatedGifUrl ? 'native-gif-playing' : 'static-fallback');
    };

    onError = () => {
        const img = this.element;
        const active = this.presentation === PRESENTATION.BROWSER && img.complete && img.naturalWidth === 0;
        const fallback = img.getAttribute('src') === this.animatedGifUrl && this.staticFirstFrameUrl
            && this.staticFirstFrameUrl !== this.animatedGifUrl;
        return active && (fallback ? this.loadSource(this.staticFirstFrameUrl) : this.setImageState('failed', 'image-unavailable'));
    };

    setImageState(state, runtimeState) {
        this.element.dataset.jamosBadgeImage = state;
        this.element.dataset.jamosBadgeRuntimeState = runtimeState;
    }

    record(reason) {
        this.lastReason = reason;
        this.lastMutationAt = performance.now();
    }

    getReport() {
        const img = this.element;
        return {
            mounted: img !== null,
            suspended: this.presentation !== PRESENTATION.BROWSER,
            currentMode: this.currentMode,
            hasElement: img !== null,
            hasAnimatedSrc: img?.getAttribute('src') === this.animatedGifUrl,
            display: img?.style.display ?? null,
            visibility: img?.style.visibility ?? null,
            lastReason: this.lastReason,
            lastMutationAt: this.lastMutationAt,
            presentation: this.presentation,
            image: img?.dataset.jamosBadgeImage ?? null,
        };
    }
}
