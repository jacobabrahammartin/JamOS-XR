/*──────────────────────────────────────────────────────────────────────────────
  JamOSWebBadgeSvgFramePlayer.ts — Pass 69.25 web-owned SVG frame badge player

  Replaces the legacy Jam OS web GIF/atlas badge runtime with a folder/manifest
  based SVG frame player. This class is DOM/web/xr-browser-web only. It is
  visual-only, never interactive, and must not be shared with the immersive XR
  GLB badge runtime.
──────────────────────────────────────────────────────────────────────────────*/
export class JamOSWebBadgeSvgFramePlayer {
    img;
    manifestUrl;
    firstFrameUrl;
    wrapper = null;
    frameImg = null;
    manifest = null;
    frameUrls = [];
    frameDurMs = 1000 / 24;
    raf = 0;
    lastNow = 0;
    elapsedMs = 0;
    currentFrame = 0;
    ready = false;
    playing = false;
    dormant = false;
    constructor(img, opts) {
        this.img = img;
        this.manifestUrl = opts?.manifestUrl ?? './assets/web/badge/jamos_svg_badge_frames_manifest.json';
        this.firstFrameUrl = opts?.firstFrameUrl ?? './assets/web/badge/svg_frames/jamos_frame_001.svg';
        this.installWrapper();
        this.applyVisualOnlyBoundary('constructor');
        void this.load().catch(() => this.showStaticFallback('load-failed'));
    }
    restartFromFrame0(reason = 'restart') {
        // Idempotence: repeated surface syncs must not reset the animation back to
        // frame 001. Only initial boot/ready and real immersive-exit transitions
        // restart from zero; ordinary non-immersive mode syncs keep advancing.
        const r = String(reason ?? 'restart');
        if (this.ready && this.playing && !this.dormant && !/initial|ready|immersiveExit|manual/i.test(r)) {
            this.syncOverlayNow();
            this.setImgSuppressed(true);
            return;
        }
        this.dormant = false;
        this.elapsedMs = 0;
        this.currentFrame = 0;
        this.lastNow = performance.now();
        this.playing = true;
        if (!this.ready) {
            this.showStaticFallback('restart-before-ready');
            return;
        }
        this.drawFrame(0);
        this.syncOverlayNow();
        this.startLoop();
        this.setImgSuppressed(true);
    }
    freezeFirstFrame(reason = 'freeze') {
        const r = String(reason ?? 'freeze');
        if (this.dormant && !this.playing && !/manual|immersive/i.test(r)) {
            this.syncOverlayNow();
            return;
        }
        this.playing = false;
        this.dormant = true;
        this.stopLoop();
        this.elapsedMs = 0;
        this.currentFrame = 0;
        if (!this.ready) {
            this.showStaticFallback('freeze-before-ready');
            return;
        }
        this.drawFrame(0);
        this.syncOverlayNow();
        this.setImgSuppressed(false);
    }
    pause(reason = 'pause') {
        void reason;
        this.playing = false;
        this.stopLoop();
    }
    syncOverlayNow() {
        const wrapper = this.wrapper;
        const frame = this.frameImg;
        if (!wrapper || !frame)
            return;
        this.applyVisualOnlyBoundary('sync');
        const rect = this.img.getBoundingClientRect();
        const visible = this.img.style.display !== 'none' && rect.width > 1 && rect.height > 1 && !this.dormant;
        wrapper.style.display = visible ? 'block' : 'none';
        if (!visible)
            return;
        if (this.playing && !this.dormant)
            this.setImgSuppressed(true);
        wrapper.style.position = 'fixed';
        wrapper.style.left = `${rect.left}px`;
        wrapper.style.top = `${rect.top}px`;
        wrapper.style.width = `${rect.width}px`;
        wrapper.style.height = `${rect.height}px`;
        wrapper.style.zIndex = String(Math.max(10001, Number(this.img.style.zIndex || 0) + 1));
        wrapper.style.opacity = this.img.style.opacity || '1';
        wrapper.style.filter = this.img.style.filter || 'none';
        wrapper.style.transform = 'none';
        wrapper.style.transformOrigin = this.img.style.transformOrigin || 'center center';
        frame.style.width = '100%';
        frame.style.height = '100%';
        frame.style.objectFit = 'contain';
    }
    isPlaying() { return this.playing; }
    isReady() { return this.ready; }
    getReport() {
        return {
            kind: 'svg-frame-folder',
            manifestUrl: this.manifestUrl,
            frameCount: this.frameUrls.length,
            manifestKind: this.manifest?.kind ?? null,
            manifestFrameCount: this.manifest?.frameCount ?? null,
            ready: this.ready,
            playing: this.playing,
            dormant: this.dormant,
            currentFrame: this.currentFrame,
            visualOnly: true,
            wrapperExists: !!this.wrapper,
            wrapperPointerEvents: this.wrapper ? getComputedStyle(this.wrapper).pointerEvents : null,
            framePointerEvents: this.frameImg ? getComputedStyle(this.frameImg).pointerEvents : null,
            oldAtlasRetired: true,
        };
    }
    installWrapper() {
        if (this.wrapper && this.frameImg)
            return;
        const wrapper = document.createElement('span');
        wrapper.id = 'jamos-web-badge-svg-frame-wrapper';
        wrapper.className = 'jamos-web-badge-frame-wrapper';
        wrapper.setAttribute('aria-hidden', 'true');
        wrapper.dataset.jamosBadgeSvgFrameOwner = 'web-only';
        wrapper.dataset.jamosBadgeVisualOnly = 'true';
        wrapper.dataset.jamosBadgeRuntime = 'svg-frame-folder';
        wrapper.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;display:none;pointer-events:none;z-index:10001;overflow:visible;';
        const frame = document.createElement('img');
        frame.id = 'jamos-web-badge-svg-frame';
        frame.className = 'jamos-web-badge-frame';
        frame.alt = '';
        frame.decoding = 'async';
        frame.loading = 'eager';
        frame.setAttribute('aria-hidden', 'true');
        frame.dataset.jamosBadgeVisualOnly = 'true';
        frame.style.cssText = 'display:block;width:100%;height:100%;object-fit:contain;pointer-events:none;user-select:none;-webkit-user-drag:none;';
        wrapper.appendChild(frame);
        this.img.insertAdjacentElement('afterend', wrapper);
        this.wrapper = wrapper;
        this.frameImg = frame;
    }
    async load() {
        const response = await fetch(this.manifestUrl, { cache: 'force-cache' });
        if (!response.ok)
            throw new Error(`Badge SVG frame manifest failed: ${response.status}`);
        const manifest = await response.json();
        const frames = Array.isArray(manifest.frames) ? manifest.frames.slice() : [];
        frames.sort((a, b) => (Number(a.index) || 0) - (Number(b.index) || 0));
        this.frameUrls = frames.map((f) => resolveRelative(f.src, this.manifestUrl));
        if (!this.frameUrls.length)
            throw new Error('Badge SVG frame manifest contained no frames');
        this.manifest = manifest;
        const fps = Math.max(1, Number(manifest.fps ?? 24));
        this.frameDurMs = 1000 / fps;
        await this.preloadFrames(this.frameUrls);
        this.ready = true;
        this.drawFrame(0);
        this.restartFromFrame0('ready');
    }
    preloadFrames(urls) {
        return Promise.all(urls.map((src) => new Promise((resolve) => {
            const img = new Image();
            img.decoding = 'async';
            img.onload = () => resolve();
            img.onerror = () => resolve();
            img.src = src;
        }))).then(() => undefined);
    }
    showStaticFallback(reason) {
        void reason;
        this.applyVisualOnlyBoundary('fallback');
        if (this.frameImg)
            this.frameImg.src = this.firstFrameUrl;
        if (this.wrapper)
            this.wrapper.style.display = 'block';
        this.setImgSuppressed(true);
    }
    startLoop() {
        if (this.raf)
            return;
        this.lastNow = performance.now();
        const tick = (now) => {
            this.raf = 0;
            if (!this.playing || this.dormant)
                return;
            const dtMs = Math.min(100, Math.max(0, now - (this.lastNow || now)));
            this.lastNow = now;
            this.elapsedMs += dtMs;
            this.advance();
            this.syncOverlayNow();
            this.raf = requestAnimationFrame(tick);
        };
        this.raf = requestAnimationFrame(tick);
    }
    stopLoop() {
        if (!this.raf)
            return;
        cancelAnimationFrame(this.raf);
        this.raf = 0;
    }
    advance() {
        if (!this.ready || !this.frameUrls.length)
            return;
        const index = Math.floor(this.elapsedMs / this.frameDurMs) % this.frameUrls.length;
        if (index !== this.currentFrame) {
            this.currentFrame = index;
            this.drawFrame(index);
        }
    }
    drawFrame(index) {
        const frame = this.frameImg;
        if (!frame || !this.frameUrls.length)
            return;
        const safeIndex = Math.max(0, Math.min(index, this.frameUrls.length - 1));
        const src = this.frameUrls[safeIndex];
        if (frame.getAttribute('src') !== src)
            frame.src = src;
    }
    setImgSuppressed(suppressed) {
        if (suppressed) {
            if (!this.img.dataset.jamosBadgeSvgPrevOpacity)
                this.img.dataset.jamosBadgeSvgPrevOpacity = this.img.style.opacity || '';
            this.img.style.opacity = '0';
        }
        else {
            const prev = this.img.dataset.jamosBadgeSvgPrevOpacity;
            if (prev !== undefined) {
                this.img.style.opacity = prev;
                delete this.img.dataset.jamosBadgeSvgPrevOpacity;
            }
        }
        this.img.dataset.jamosBadgeSvgActive = suppressed ? 'true' : 'false';
        this.img.dataset.jamosBadgeRuntime = 'svg-frame-folder';
    }
    applyVisualOnlyBoundary(reason) {
        void reason;
        this.img.dataset.jamosBadgeVisualOnly = 'true';
        this.img.dataset.jamosBadgeRuntime = 'svg-frame-folder';
        this.img.style.setProperty('pointer-events', 'none', 'important');
        this.img.style.cursor = 'default';
        this.wrapper?.style.setProperty('pointer-events', 'none', 'important');
        this.frameImg?.style.setProperty('pointer-events', 'none', 'important');
    }
}
function resolveRelative(url, base) {
    try {
        return new URL(url, new URL(base, window.location.href)).toString();
    }
    catch {
        return url;
    }
}
