import * as THREE from "three";
import { JamOSGlassVideoMaterial } from "./web/video/JamOSGlassVideoMaterial.js?v=video-glass-15";
import { JamOSVideoGlassController } from "./web/video/JamOSVideoGlassController.js?v=video-glass-15";
import { applyXRDomVisibility, isXRPresentationMode, onXRPresentationModeChange } from "./XRModeHooks.js";
const PASS66_VIDEO_MODAL_OWNER = 'dom-video-modal-system';
function pass66VideoModalPaused() { try {
    return window.__jamosPass51?.isDOMPresenterPaused?.(PASS66_VIDEO_MODAL_OWNER) === true || window.__jamosBrowserAnimationGate?.isOwnerPaused?.(PASS66_VIDEO_MODAL_OWNER) === true;
}
catch { } return false; }
function easeOutQuart(x) {
    return 1 - Math.pow(1 - x, 4);
}
export class VideoModalSystem {
    scene;
    camera;
    rail;
    // Callback for Main.ts to handle audio/UI logic (e.g. fading background audio)
    onVideoStart = () => { };
    // 3D meshes/materials
    modalRenderGroup = null;
    backdropMesh = null;
    backdropMat = null;
    modalMesh = null;
    modalMat = null;
    initialized = false;
    // State
    isOpen = false;
    isAnimating = false;
    activeCardIndex = -1;
    // Animation vars
    animStartTime = 0;
    animDuration = 0.8; // cinematic
    animDirection = "open";
    // Target Transforms
    startTransform = {
        pos: new THREE.Vector3(),
        rot: new THREE.Quaternion(),
        scale: new THREE.Vector3(),
    };
    endTransform = {
        pos: new THREE.Vector3(),
        rot: new THREE.Quaternion(),
        scale: new THREE.Vector3(),
    };
    // Backdrop animation
    backdropOpacity = 0;
    backdropOpacityTarget = 0.92;
    // Modal placement
    modalDistance = 2.0;
    overscan = 1.03; // ensures no edge leaks
    videoInset = 0.96; // slight inset so controls never collide visually
    // HTML Controls State
    dockContainer = null;
    playBtn = null;
    seekSlider = null;
    timeDisplay = null;
    closeBtn = null;
    glassController = null;
    activeVideoEl = null;
    modalLayerStyleEl = null;
    lastUiUpdate = 0;
    xrModeActive = isXRPresentationMode();
    pass66DomPresenterPaused = false;
    pass66FocusRaf = null;
    unbindXRMode = null;
    xrFrozenTargets = null;
    // ESC-to-close
    escHandler = null;
    constructor(scene, camera, rail) {
        this.unbindXRMode = onXRPresentationModeChange((active) => this.handleXRModeChanged(active));
        this.scene = scene;
        this.camera = camera;
        this.rail = rail;
    }
    init() {
        if (this.initialized)
            return;
        // A transparent render group sorts before individual mesh renderOrder.
        // Keep both modal surfaces in one foreground band above nested folder groups.
        this.modalRenderGroup = new THREE.Group();
        this.modalRenderGroup.name = "JamOSVideoModalForeground";
        this.modalRenderGroup.renderOrder = 999998;
        this.scene.add(this.modalRenderGroup);
        // --- 3D Backdrop (covers everything behind video so you never see UI “leaking” around edges) ---
        this.backdropMat = new THREE.MeshBasicMaterial({
            color: 0x000000,
            transparent: true,
            opacity: 0,
            depthTest: false,
            depthWrite: false,
        });
        this.backdropMat.toneMapped = false;
        this.backdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.backdropMat);
        this.backdropMesh.visible = false;
        this.backdropMesh.renderOrder = 999998;
        this.backdropMesh.frustumCulled = false;
        this.modalRenderGroup.add(this.backdropMesh);
        // --- Video Mesh ---
        const placeholder = new THREE.Texture(); // prevents black flash before real video texture attaches
        const surfaceClass = document.documentElement.dataset.jamosDeviceClass;
        const glassProfile = surfaceClass === "handheld-mobile" || window.matchMedia("(pointer: coarse)").matches
            ? "compact" : "optical";
        this.modalMat = new JamOSGlassVideoMaterial(placeholder, 0.12, 0.0, glassProfile);
        this.modalMat.depthTest = false;
        this.modalMat.depthWrite = false;
        this.modalMat.transparent = true;
        this.modalMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.modalMat);
        this.modalMesh.visible = false;
        this.modalMesh.renderOrder = 999999;
        this.modalMesh.frustumCulled = false;
        this.modalRenderGroup.add(this.modalMesh);
        this.ensureModalLayerStyles();
        this.buildControls();
        this.initialized = true;
    }
    // Robust check for audio tracks across browsers
    handleXRModeChanged(active) {
        this.xrModeActive = active;
        if (!active)
            this.xrFrozenTargets = null;
        applyXRDomVisibility(this.dockContainer, active);
        this.setDockInteractionActive(!active && this.isOpen && !this.isAnimating);
    }
    releaseOwnershipForImmersive(reason = "pass65-immersive-entry") {
        this.pass66DomPresenterPaused = true;
        this.xrModeActive = true;
        if (this.pass66FocusRaf !== null) {
            try {
                cancelAnimationFrame(this.pass66FocusRaf);
            }
            catch { }
            this.pass66FocusRaf = null;
        }
        if (this.escHandler) {
            try {
                window.removeEventListener("keydown", this.escHandler);
            }
            catch { }
            this.escHandler = null;
        }
        try {
            applyXRDomVisibility(this.dockContainer, true);
            this.setDockInteractionActive(false);
        }
        catch { }
        try {
            this.dockContainer?.setAttribute("data-jamos-presenter-owner", "released-for-immersive");
        }
        catch { }
        try {
            window.dispatchEvent(new CustomEvent("jamos:video-modal-browser-presenter-released", { detail: { reason, isOpen: this.isOpen, activeCardIndex: this.activeCardIndex } }));
        }
        catch { }
    }
    resumeBrowserPresenterAfterImmersive(reason = "pass65-immersive-exit") {
        this.pass66DomPresenterPaused = false;
        this.xrModeActive = false;
        this.xrFrozenTargets = null;
        try {
            applyXRDomVisibility(this.dockContainer, false);
            this.setDockInteractionActive(this.isOpen && !this.isAnimating);
        }
        catch { }
        try {
            this.dockContainer?.setAttribute("data-jamos-presenter-owner", "browser");
        }
        catch { }
        try {
            window.dispatchEvent(new CustomEvent("jamos:video-modal-browser-presenter-resumed", { detail: { reason, isOpen: this.isOpen, activeCardIndex: this.activeCardIndex } }));
        }
        catch { }
    }
    hasAudioTrack(video) {
        const v = video;
        if (v.mozHasAudio !== undefined)
            return !!v.mozHasAudio;
        if (v.captureStream) {
            try {
                return v.captureStream().getAudioTracks().length > 0;
            }
            catch (_e) {
                return false;
            }
        }
        if (v.webkitAudioDecodedByteCount !== undefined)
            return v.webkitAudioDecodedByteCount > 0;
        return false;
    }
    ensureModalLayerStyles() {
        if (this.modalLayerStyleEl?.isConnected)
            return;
        const existing = document.getElementById("jam-video-modal-layer-style");
        if (existing) {
            this.modalLayerStyleEl = existing;
            return;
        }
        const style = document.createElement("style");
        style.id = "jam-video-modal-layer-style";
        style.textContent = `
      body.modal-active :is(#jamos-search-card-rail-open, #playlist-ui-root,
        #media-player-root, #a11y-btn, #ops-btn, #main-hud) {
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
      body.modal-active :is(#jamos-search-card-rail-open, #playlist-ui-root,
        #media-player-root, #a11y-btn, #ops-btn, #main-hud) * {
        visibility: hidden !important;
        pointer-events: none !important;
      }
      body.modal-active .jamos-desktop-zenith-expand-btn,
      body.modal-active .jamos-mobile-zenith-expand-btn {
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
        transform: translate3d(-9999px,-9999px,0) scale(0.96) !important;
      }

      body.modal-active #jam-video-dock {
        z-index: 10070 !important;
        pointer-events: auto !important;
      }
    `;
        document.head.appendChild(style);
        this.modalLayerStyleEl = style;
    }
    setDockInteractionActive(active) {
        if (!this.dockContainer)
            return;
        const enabled = !!active && !this.xrModeActive && !this.pass66DomPresenterPaused && !pass66VideoModalPaused();
        try {
            this.dockContainer.style.display = enabled ? "flex" : "none";
        }
        catch { }
        try {
            this.dockContainer.style.pointerEvents = enabled ? "auto" : "none";
        }
        catch { }
        try {
            this.dockContainer.setAttribute("aria-hidden", enabled ? "false" : "true");
        }
        catch { }
        this.glassController?.setPresentation(enabled ? "visible" : "hidden");
        const controls = this.dockContainer.querySelector(".video-controls-bar");
        try {
            if (controls)
                controls.style.pointerEvents = enabled ? "auto" : "none";
        }
        catch { }
    }
    hardenClosedOwnershipState(reason) {
        this.setDockInteractionActive(false);
        try {
            document.body.classList.remove("modal-active");
        }
        catch { }
        try {
            window.__JAMOS_VIDEO_MODAL_OPEN__ = false;
        }
        catch { }
        try {
            window.__JAMOS_VIDEO_MODAL_LAST_CLOSED_STATE__ = {
                reason,
                activeCardIndex: this.activeCardIndex,
                at: Date.now(),
            };
        }
        catch { }
    }
    // #region Video dock — one DOM owner and one modal material
    buildControls() {
        const existing = document.getElementById("jam-video-dock");
        this.dockContainer = existing ?? document.createElement("div");
        this.dockContainer.id = "jam-video-dock";
        this.dockContainer.className = "video-dock-container";
        this.dockContainer.style.display = "none";
        this.dockContainer.style.pointerEvents = "none";
        this.dockContainer.setAttribute("aria-hidden", "true");
        this.dockContainer.innerHTML = `
      <div class="video-controls-bar" role="group" aria-label="Video controls">
        <button type="button" class="vc-btn" id="vc-play" data-tts="true" data-a11y-shape="pill" aria-label="Play or pause">⏸</button>
        <span class="vc-time" id="vc-time" data-tts="true" aria-label="Video time">0:00 / 0:00</span>
        <input type="range" class="vc-slider" id="vc-seek" data-tts="true" aria-label="Seek video"
               min="0" max="100" value="0" step="0.1">
        <button type="button" class="vc-btn" id="vc-glass" data-tts="true" data-a11y-shape="pill"
          aria-label="JamOS Glass" aria-pressed="false" title="JamOS Glass">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 21 7v10l-9 5-9-5V7Z M3 7l9 5 9-5 M12 12v10"/></svg>
        </button>
        <button type="button" class="vc-btn vc-close" id="vc-close" data-tts="true" data-a11y-shape="pill" aria-label="Close video">✕ <span class="vc-close-label">CLOSE</span></button>
      </div>`;
        existing ?? document.body.appendChild(this.dockContainer);
        this.playBtn = this.dockContainer.querySelector("#vc-play");
        this.seekSlider = this.dockContainer.querySelector("#vc-seek");
        this.timeDisplay = this.dockContainer.querySelector("#vc-time");
        this.closeBtn = this.dockContainer.querySelector("#vc-close");
        this.closeBtn.onclick = () => this.close();
        this.dockContainer.onpointerdown = event => event.stopPropagation();
        this.dockContainer.onclick = event => event.stopPropagation();
        this.glassController?.dispose();
        this.glassController = new JamOSVideoGlassController(this.dockContainer, this.modalMat,
            document.getElementById("app") ?? document.documentElement);
    }
    // #endregion
    bindVideo(video) {
        this.activeVideoEl = video;
        // Modal playback should respect audio. Some browsers block unmuted autoplay; we don't force play here.
        video.muted = false;
        if (this.playBtn) {
            const updateIcon = () => {
                this.playBtn.textContent = video.paused ? "▶" : "⏸";
            };
            updateIcon();
            this.playBtn.onclick = (e) => {
                e.stopPropagation();
                if (video.paused)
                    void video.play();
                else
                    video.pause();
                updateIcon();
            };
            video.onpause = () => {
                updateIcon();
                try {
                    window.dispatchEvent(new CustomEvent("jamos:video-modal-paused", { detail: { index: this.activeCardIndex } }));
                }
                catch { }
            };
            video.onplay = updateIcon;
            video.onended = () => {
                try {
                    window.dispatchEvent(new CustomEvent("jamos:video-modal-ended", { detail: { index: this.activeCardIndex } }));
                }
                catch { }
            };
        }
        if (this.seekSlider) {
            this.seekSlider.oninput = (e) => {
                e.stopPropagation();
                const val = parseFloat(e.target.value);
                const dur = Number.isFinite(video.duration) ? video.duration : 0;
                if (dur <= 0)
                    return;
                video.currentTime = (val / 100) * dur;
                this.seekSlider.style.setProperty("--vc-progress", `${val}%`);
            };
            this.seekSlider.onpointerdown = (e) => e.stopPropagation();
            this.seekSlider.onclick = (e) => e.stopPropagation();
        }
    }
    updateUI() {
        if (!this.activeVideoEl || !this.timeDisplay || !this.seekSlider)
            return;
        const cur = Math.max(0, this.activeVideoEl.currentTime || 0);
        const dur = Number.isFinite(this.activeVideoEl.duration) ? Math.max(0, this.activeVideoEl.duration) : 0;
        const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
        this.seekSlider.value = pct.toFixed(2);
        this.seekSlider.style.setProperty("--vc-progress", `${pct.toFixed(2)}%`);
        const fmt = (t) => {
            const m = Math.floor(t / 60);
            const s = Math.floor(t % 60).toString().padStart(2, "0");
            return `${m}:${s}`;
        };
        this.timeDisplay.textContent = `${fmt(cur)} / ${fmt(dur)}`;
    }
    getCameraForward() {
        return new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    }
    getViewportSizeAtDistance(distance) {
        const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
        const h = 2 * Math.tan(fovRad * 0.5) * distance;
        const w = h * this.camera.aspect;
        return { w, h };
    }
    getBestVideoAspect(videoEl) {
        if (videoEl && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
            return videoEl.videoWidth / videoEl.videoHeight;
        }
        return 16 / 9;
    }
    computeFullscreenTargets(distance, videoAspect) {
        const fwd = this.getCameraForward();
        const pos = this.camera.position.clone().add(fwd.multiplyScalar(distance));
        const rot = this.camera.quaternion.clone();
        const { w, h } = this.getViewportSizeAtDistance(distance);
        // Backdrop always covers full viewport (plus overscan)
        const bgW = w * this.overscan;
        const bgH = h * this.overscan;
        // Video fits inside viewport to preserve aspect (backdrop hides everything else)
        const viewAspect = w / h;
        let videoW = w * this.videoInset;
        let videoH = h * this.videoInset;
        if (viewAspect > videoAspect) {
            // viewport is wider → height bound
            videoH = h * this.videoInset;
            videoW = videoH * videoAspect;
        }
        else {
            // viewport is taller → width bound
            videoW = w * this.videoInset;
            videoH = videoW / videoAspect;
        }
        // #region Keep the DOM controls inside the projected video
        const style = this.dockContainer?.style;
        if (style && w > 0 && h > 0) {
            const width = (100 * videoW / w).toFixed(4) + "%";
            const height = (100 * videoH / h).toFixed(4) + "%";
            this.glassController?.setProjection(Number.parseFloat(width) / 100, Number.parseFloat(height) / 100);
            if (style.getPropertyValue("--video-width") !== width)
                style.setProperty("--video-width", width);
            if (style.getPropertyValue("--video-height") !== height)
                style.setProperty("--video-height", height);
        }
        // #endregion
        return {
            pos,
            rot,
            bgScale: new THREE.Vector3(bgW, bgH, 1),
            videoScale: new THREE.Vector3(videoW, videoH, 1),
        };
    }
    open(index) {
        if (!this.rail.isProjectVideoControlsEligible(index)) {
            this.forceCloseImmediate("ineligible-display-only-video-open-request");
            return false;
        }
        if (!this.initialized)
            this.init();
        if (this.isAnimating || this.isOpen || !this.modalMesh || !this.modalMat || !this.backdropMesh || !this.backdropMat)
            return false;
        // 1) Get Transform from CardRail (current visual state on the card)
        const data = this.rail.getVideoWorldTransform(index);
        if (!data) {
            this.hardenClosedOwnershipState("missing-eligible-video-transform");
            return false;
        }
        try {
            document.body.classList.add("modal-active");
            try {
                window.__JAMOS_VIDEO_MODAL_OPEN__ = true;
            }
            catch { }
            // Notify systems (AccessibilityManager uses this to suppress 3D highlights and focus the modal controls)
            window.dispatchEvent(new CustomEvent("jamos:video-modal-open", { detail: { index } }));
            try {
                window.dispatchEvent(new CustomEvent("jamos:video-modal-change", { detail: { open: true, index } }));
            }
            catch { }
            this.activeCardIndex = index;
            // 2) Setup Texture / Video binding
            let boundVideoEl = null;
            if (data.texture && data.texture.image instanceof HTMLVideoElement) {
                boundVideoEl = data.texture.image;
                this.bindVideo(boundVideoEl);
                // The dock is presented at the existing Zenith open completion.
                const hasAudio = this.hasAudioTrack(boundVideoEl);
                this.onVideoStart(hasAudio);
                if (boundVideoEl.readyState >= HTMLMediaElement.HAVE_METADATA) {
                    this.modalMat.setTexture(data.texture);
                }
                else {
                    const onMeta = () => {
                        if (this.modalMat)
                            this.modalMat.setTexture(data.texture);
                        boundVideoEl?.removeEventListener("loadedmetadata", onMeta);
                    };
                    boundVideoEl.addEventListener("loadedmetadata", onMeta);
                }
            }
            else {
                this.modalMat.setTexture(data.texture);
                this.onVideoStart(false);
                // The dock is presented at the existing Zenith open completion.
            }
            // 3) Start Transform (from card)
            const geomW = data.width || 1.0;
            const geomH = data.height || 1.0;
            const startScaleX = data.scale.x * geomW;
            const startScaleY = data.scale.y * geomH;
            this.startTransform.pos.copy(data.position);
            this.startTransform.rot.copy(data.quaternion);
            this.startTransform.scale.set(startScaleX, startScaleY, data.scale.z);
            this.modalMesh.position.copy(this.startTransform.pos);
            this.modalMesh.quaternion.copy(this.startTransform.rot);
            this.modalMesh.scale.copy(this.startTransform.scale);
            // Start radius = card radius
            this.modalMat.setRadius(data.borderRadius);
            // 4) Hide original on the rail so we don't have duplicates
            this.rail.setVideoVisible(index, false);
            // 5) Fullscreen targets (backdrop + video)
            const aspect = this.getBestVideoAspect(boundVideoEl);
            const targets = this.computeFullscreenTargets(this.modalDistance, aspect);
            this.xrFrozenTargets = this.xrModeActive
                ? {
                    pos: targets.pos.clone(),
                    rot: targets.rot.clone(),
                    bgScale: targets.bgScale.clone(),
                    videoScale: targets.videoScale.clone(),
                }
                : null;
            this.endTransform.pos.copy(targets.pos);
            this.endTransform.rot.copy(targets.rot);
            this.endTransform.scale.copy(targets.videoScale);
            // Backdrop starts hidden and fades in
            this.backdropOpacity = 0;
            this.backdropMat.opacity = 0;
            this.backdropMesh.position.copy(targets.pos);
            this.backdropMesh.quaternion.copy(targets.rot);
            this.backdropMesh.scale.copy(targets.bgScale);
            this.backdropMesh.visible = true;
            this.modalMesh.visible = true;
            this.isAnimating = true;
            this.animDirection = "open";
            this.animStartTime = performance.now() / 1000;
            this.isOpen = true;
            // ESC-to-close (also keeps experience usable when other UI is hidden)
            if (!this.escHandler) {
                this.escHandler = (e) => {
                    if (e.key === "Escape")
                        this.close();
                };
                if (!this.pass66DomPresenterPaused && !pass66VideoModalPaused())
                    window.addEventListener("keydown", this.escHandler);
            }
            // The first focus is transferred at open completion, when the
            // projected dock is visible and its controls can receive focus.
            return true;
        }
        catch (error) {
            this.forceCloseImmediate("video-modal-open-transaction-failed");
            try {
                console.warn("[VideoModalSystem] open transaction failed", error);
            }
            catch { }
            return false;
        }
    }
    close() {
        if (!this.isOpen || !this.modalMesh)
            return;
        if (this.isAnimating) {
            this.forceCloseImmediate("close-request-while-animating");
            return;
        }
        // Capture current modal state as close-start
        this.startTransform.pos.copy(this.modalMesh.position);
        this.startTransform.rot.copy(this.modalMesh.quaternion);
        this.startTransform.scale.copy(this.modalMesh.scale);
        this.isAnimating = true;
        this.animDirection = "close";
        this.animStartTime = performance.now() / 1000;
        this.xrFrozenTargets = null;
        this.setDockInteractionActive(false);
        if (this.activeVideoEl)
            this.activeVideoEl.muted = true;
        this.activeVideoEl = null;
        // Remove ESC handler immediately so Escape can be used elsewhere
        if (this.escHandler) {
            window.removeEventListener("keydown", this.escHandler);
            this.escHandler = null;
        }
        if (this.pass66FocusRaf !== null) {
            try {
                cancelAnimationFrame(this.pass66FocusRaf);
            }
            catch { }
            this.pass66FocusRaf = null;
        }
        // Notify systems
        window.dispatchEvent(new CustomEvent("jamos:video-modal-close", { detail: { index: this.activeCardIndex } }));
        try {
            window.dispatchEvent(new CustomEvent("jamos:video-modal-change", { detail: { open: false, index: this.activeCardIndex } }));
        }
        catch { }
    }
    forceCloseImmediate(reason = "force-close-immediate") {
        const wasOpen = this.isOpen || this.isAnimating;
        const hadStaleDomOwnership = (() => {
            try {
                return document.body.classList.contains("modal-active")
                    || window.__JAMOS_VIDEO_MODAL_OPEN__ === true
                    || (!!this.dockContainer && this.dockContainer.style.display !== "none");
            }
            catch {
                return false;
            }
        })();
        const index = this.activeCardIndex;
        this.isAnimating = false;
        this.isOpen = false;
        this.animDirection = "close";
        this.xrFrozenTargets = null;
        this.backdropOpacity = 0;
        if (this.pass66FocusRaf !== null) {
            try {
                cancelAnimationFrame(this.pass66FocusRaf);
            }
            catch { }
            this.pass66FocusRaf = null;
        }
        if (this.escHandler) {
            try {
                window.removeEventListener("keydown", this.escHandler);
            }
            catch { }
            this.escHandler = null;
        }
        if (this.activeVideoEl) {
            try {
                this.activeVideoEl.pause();
            }
            catch { }
            try {
                this.activeVideoEl.muted = true;
            }
            catch { }
        }
        this.activeVideoEl = null;
        this.setDockInteractionActive(false);
        if (this.modalMesh) {
            try {
                this.modalMesh.visible = false;
            }
            catch { }
        }
        if (this.backdropMesh) {
            try {
                this.backdropMesh.visible = false;
            }
            catch { }
        }
        if (this.backdropMat) {
            try {
                this.backdropMat.opacity = 0;
            }
            catch { }
        }
        if (index >= 0) {
            try {
                this.rail.setVideoVisible(index, true);
            }
            catch { }
        }
        this.hardenClosedOwnershipState(reason);
        if (wasOpen || hadStaleDomOwnership) {
            try {
                window.dispatchEvent(new CustomEvent("jamos:video-modal-close", { detail: { index, reason, immediate: true } }));
            }
            catch { }
            try {
                window.dispatchEvent(new CustomEvent("jamos:video-modal-change", { detail: { open: false, index, reason, immediate: true } }));
            }
            catch { }
            try {
                window.dispatchEvent(new CustomEvent("jamos:video-modal-close-complete", { detail: { index, reason, immediate: true } }));
            }
            catch { }
        }
        this.activeCardIndex = -1;
    }
    prepareForRailRebuild(nextRoute, reason = "rail-rebuild") {
        const route = String(nextRoute || "home").replace(/^\/+/, "") || "home";
        // A rail rebuild invalidates the card-owned texture/element even when the
        // destination remains Projects, so any active modal must close before the
        // CardRail releases those resources.
        if (this.isOpen || this.isAnimating || route !== "projects") {
            this.forceCloseImmediate(`${reason}:${route}`);
        }
        else {
            this.hardenClosedOwnershipState(`${reason}:${route}:already-closed`);
            this.activeCardIndex = -1;
        }
    }
    update() {
        if (!this.initialized || !this.modalMesh || !this.modalMat || !this.backdropMesh || !this.backdropMat)
            return;
        if (this.xrModeActive) {
            this.setDockInteractionActive(false);
        }
        const now = performance.now();
        // UI updates while open
        if (this.isOpen && this.activeVideoEl) {
            if (now - this.lastUiUpdate > 200) {
                this.updateUI();
                this.lastUiUpdate = now;
            }
        }
        const hasAnim = this.isAnimating;
        const nowS = now / 1000;
        // Keep fullscreen placement locked to camera when open (even if camera animates slightly)
        if (this.isOpen && !hasAnim) {
            const aspect = this.getBestVideoAspect(this.activeVideoEl);
            const targets = this.xrModeActive && this.xrFrozenTargets
                ? this.xrFrozenTargets
                : this.computeFullscreenTargets(this.modalDistance, aspect);
            this.modalMesh.position.copy(targets.pos);
            this.modalMesh.quaternion.copy(targets.rot);
            this.modalMesh.scale.copy(targets.videoScale);
            this.backdropMesh.position.copy(targets.pos);
            this.backdropMesh.quaternion.copy(targets.rot);
            this.backdropMesh.scale.copy(targets.bgScale);
            this.backdropMat.opacity = this.backdropOpacityTarget;
            this.glassController?.update(now);
            return;
        }
        if (!hasAnim)
            return;
        const rawT = (nowS - this.animStartTime) / this.animDuration;
        const t = Math.min(1, Math.max(0, rawT));
        const ease = easeOutQuart(t);
        if (this.animDirection === "open") {
            // Animate to fullscreen. In immersive XR, freeze the maximize target so the
            // video expands in place instead of head-tracking the camera while open.
            const aspect = this.getBestVideoAspect(this.activeVideoEl);
            const targets = this.xrModeActive && this.xrFrozenTargets
                ? this.xrFrozenTargets
                : this.computeFullscreenTargets(this.modalDistance, aspect);
            // Backdrop
            this.backdropMesh.visible = true;
            this.backdropMesh.position.copy(targets.pos);
            this.backdropMesh.quaternion.copy(targets.rot);
            this.backdropMesh.scale.copy(targets.bgScale);
            this.backdropOpacity = THREE.MathUtils.lerp(0, this.backdropOpacityTarget, ease);
            this.backdropMat.opacity = this.backdropOpacity;
            // Video
            this.modalMesh.position.lerpVectors(this.startTransform.pos, targets.pos, ease);
            this.modalMesh.quaternion.slerpQuaternions(this.startTransform.rot, targets.rot, ease);
            this.modalMesh.scale.lerpVectors(this.startTransform.scale, targets.videoScale, ease);
            const currentRadius = THREE.MathUtils.lerp(0.12, 0.02, ease);
            this.modalMat.setRadius(currentRadius);
        }
        else {
            // Animate back to card (dynamic tracking because card can move while folder animates)
            const cardData = this.rail.getVideoWorldTransform(this.activeCardIndex);
            if (cardData) {
                this.endTransform.pos.copy(cardData.position);
                this.endTransform.rot.copy(cardData.quaternion);
                const geomW = cardData.width || 1.0;
                const geomH = cardData.height || 1.0;
                const endScaleX = cardData.scale.x * geomW;
                const endScaleY = cardData.scale.y * geomH;
                this.endTransform.scale.set(endScaleX, endScaleY, cardData.scale.z);
            }
            this.modalMesh.position.lerpVectors(this.startTransform.pos, this.endTransform.pos, ease);
            this.modalMesh.quaternion.slerpQuaternions(this.startTransform.rot, this.endTransform.rot, ease);
            this.modalMesh.scale.lerpVectors(this.startTransform.scale, this.endTransform.scale, ease);
            const currentRadius = THREE.MathUtils.lerp(0.02, 0.12, ease);
            this.modalMat.setRadius(currentRadius);
            // Backdrop fades out
            this.backdropOpacity = THREE.MathUtils.lerp(this.backdropOpacityTarget, 0, ease);
            this.backdropMat.opacity = this.backdropOpacity;
        }
        if (t >= 1.0) {
            this.isAnimating = false;
            if (this.animDirection === "close") {
                this.isOpen = false;
                this.modalMesh.visible = false;
                // Re-enable the rail video in its current state
                this.rail.setVideoVisible(this.activeCardIndex, true);
                // Hide backdrop
                this.backdropMat.opacity = 0;
                this.backdropMesh.visible = false;
                this.hardenClosedOwnershipState("close-animation-complete");
                try {
                    window.dispatchEvent(new CustomEvent("jamos:video-modal-close-complete", { detail: { index: this.activeCardIndex } }));
                }
                catch { }
                this.activeCardIndex = -1;
            }
            else {
                // Fully open — now the dock is inside the settled projected video.
                this.backdropMat.opacity = this.backdropOpacityTarget;
                this.setDockInteractionActive(true);
                this.glassController?.update(now);
                this.pass66DomPresenterPaused || pass66VideoModalPaused() || this.xrModeActive ||
                    (this.playBtn ?? this.closeBtn)?.focus?.({ preventScroll: true });
            }
        }
    }
    dispose() {
        this.unbindXRMode?.();
        this.unbindXRMode = null;
        if (this.escHandler) {
            window.removeEventListener("keydown", this.escHandler);
            this.escHandler = null;
        }
        this.activeVideoEl = null;
        this.glassController?.dispose();
        this.glassController = null;
        if (this.dockContainer) {
            try {
                this.dockContainer.remove();
            }
            catch { }
            this.dockContainer = null;
        }
        this.playBtn = null;
        this.seekSlider = null;
        this.timeDisplay = null;
        this.closeBtn = null;
        if (this.modalLayerStyleEl?.isConnected) {
            try {
                this.modalLayerStyleEl.remove();
            }
            catch { }
        }
        this.modalLayerStyleEl = null;
        if (this.backdropMesh) {
            this.backdropMesh.removeFromParent();
            this.backdropMesh.geometry.dispose();
            this.backdropMat?.dispose();
            this.backdropMesh = null;
            this.backdropMat = null;
        }
        if (this.modalMesh) {
            this.modalMesh.removeFromParent();
            this.modalMesh.geometry.dispose();
            this.modalMat?.dispose();
            this.modalMesh = null;
            this.modalMat = null;
        }
        this.modalRenderGroup?.removeFromParent();
        this.modalRenderGroup = null;
        this.initialized = false;
        this.isAnimating = false;
        this.isOpen = false;
        this.activeCardIndex = -1;
        this.hardenClosedOwnershipState("dispose");
    }
    checkIntersection(raycaster) {
        if (!this.isOpen || !this.modalMesh)
            return null;
        return raycaster.intersectObject(this.modalMesh);
    }
}

