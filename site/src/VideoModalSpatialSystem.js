// @ts-nocheck
import * as THREE from "three";
import { RoundedVideoMaterial } from "./RoundedVideoMaterial.js";
import { createButton, createTextPlane, disposeObjectTree } from "./XRSpatialUIPrimitives.js";
import { attachXRInteractionTarget, detachXRInteractionTarget } from "./XRInteractionTargets.js";
const TMP_VEC3 = new THREE.Vector3();
const TMP_VEC3_B = new THREE.Vector3();
const TMP_QUAT = new THREE.Quaternion();
export class VideoModalSpatialSystem {
    scene;
    camera;
    provider;
    onVideoStart;
    onOpenComplete;
    onCloseStart;
    onCloseComplete;
    isOpen = false;
    modalMesh;
    modalMat;
    backdropMesh;
    backdropMat;
    controlsRoot = new THREE.Group();
    controlsPlate;
    playButton;
    closeButton;
    timeText;
    seekTrack;
    seekFill;
    seekHit;
    raycaster = new THREE.Raycaster();
    activeVideoEl = null;
    activeCardIndex = -1;
    isAnimating = false;
    animDirection = "open";
    animStartTime = 0;
    animDuration = 0.72;
    hoverKind = "none";
    targetPosition = new THREE.Vector3();
    targetQuaternion = new THREE.Quaternion();
    targetScale = new THREE.Vector3(1, 1, 1);
    startPosition = new THREE.Vector3();
    startQuaternion = new THREE.Quaternion();
    startScale = new THREE.Vector3(1, 1, 1);
    closePosition = new THREE.Vector3();
    closeQuaternion = new THREE.Quaternion();
    closeScale = new THREE.Vector3(1, 1, 1);
    lastUiUpdate = 0;
    renderer = null;
    xrSession = null;
    xrControllers = { 0: null, 1: null };
    selectListener = null;
    endListener = null;
    inputSourcesListener = null;
    constructor(options) {
        this.scene = options.scene;
        this.camera = options.camera;
        this.provider = options.provider;
        this.onVideoStart = options.onVideoStart ?? (() => { });
        this.onOpenComplete = options.onOpenComplete ?? (() => { });
        this.onCloseStart = options.onCloseStart ?? (() => { });
        this.onCloseComplete = options.onCloseComplete ?? (() => { });
        const placeholderTexture = new THREE.Texture();
        placeholderTexture.needsUpdate = true;
        this.modalMat = new RoundedVideoMaterial(placeholderTexture, 0.12, 0);
        this.modalMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.modalMat);
        this.modalMesh.visible = false;
        this.modalMesh.renderOrder = 720;
        this.backdropMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, colorWrite: false, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide });
        this.backdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), this.backdropMat);
        this.backdropMesh.visible = false;
        this.backdropMesh.name = 'XRVideoModalBackdrop_ERADICATED_NO_RENDER_PASS69_38_24';
        this.backdropMesh.renderOrder = -9999;
        this.backdropMesh.userData.jamosXREradicatedHeadLockedOverlay = true;
        this.backdropMesh.userData.jamosXRNoRenderedPixels = true;
        this.backdropMesh.userData.jamosXRNoFallback = true;
        this.controlsPlate = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.16, 0.02), new THREE.MeshBasicMaterial({
            color: 0x0a4a78,
            transparent: true,
            opacity: 0.22,
            depthTest: true,
            depthWrite: false,
            toneMapped: false,
            fog: false,
        }));
        this.controlsRoot.add(this.controlsPlate);
        this.playButton = createButton({
            width: 0.16,
            height: 0.09,
            label: "PLAY",
            plateColor: 0x032545,
            emissiveColor: 0x85efff,
            glowColor: 0x34cbff,
            textStyle: { fontSizePx: 56 },
        });
        this.playButton.root.position.set(-0.47, 0, 0.02);
        this.controlsRoot.add(this.playButton.root);
        this.closeButton = createButton({
            width: 0.22,
            height: 0.09,
            label: "CLOSE",
            plateColor: 0x2a112b,
            emissiveColor: 0xff8eb8,
            glowColor: 0xff5f92,
            textStyle: { fontSizePx: 54 },
        });
        this.closeButton.root.position.set(0.48, 0, 0.02);
        this.controlsRoot.add(this.closeButton.root);
        this.timeText = createTextPlane("0:00 / 0:00", 0.24, 0.07, {
            fontSizePx: 44,
            fontWeight: "800",
            textColor: "#dff9ff",
            shadowColor: "rgba(60, 220, 255, 0.3)",
            shadowBlurPx: 14,
        });
        this.timeText.mesh.position.set(-0.13, 0.002, 0.021);
        this.controlsRoot.add(this.timeText.mesh);
        this.seekTrack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.035, 0.008), new THREE.MeshBasicMaterial({
            color: 0x0a426b,
            transparent: true,
            opacity: 0.16,
            depthTest: true,
            depthWrite: false,
            toneMapped: false,
            fog: false,
        }));
        this.seekTrack.position.set(0.12, 0, 0.016);
        this.seekFill = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.02, 0.004), new THREE.MeshBasicMaterial({ color: 0x7cedff, transparent: true, opacity: 0.88, depthWrite: false }));
        this.seekFill.position.set(-0.22, 0, 0.023);
        this.seekHit = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.06), new THREE.MeshBasicMaterial({ visible: false }));
        this.seekHit.position.set(0.12, 0, 0.02);
        this.seekHit.userData.kind = "seek";
        this.controlsRoot.add(this.seekTrack, this.seekFill, this.seekHit);
        this.controlsRoot.visible = false;
        this.controlsRoot.renderOrder = 725;
        this.scene.add(this.backdropMesh, this.modalMesh, this.controlsRoot);
        this.registerInteractionTargets();
    }
    getInteractiveRoots() {
        return this.isOpen && this.controlsRoot.visible ? [this.controlsRoot] : [];
    }
    registerInteractionTargets() {
        const common = {
            root: this.controlsRoot,
            acceptedModalities: ["controller"],
            acceptedInteractionTypes: ["ray-hover", "trigger-press"],
            layer: "XR_UI_TARGETS",
        };
        attachXRInteractionTarget(this.playButton.hit, {
            ...common,
            id: "video-modal-play-" + this.playButton.hit.uuid,
            kind: "video-modal-play",
            object: this.playButton.hit,
            hoverTarget: { id: "video-modal-play", type: "button" },
            activate: () => this.activateCurrentControl({ kind: "play" }),
            onHoverChange: (hovered) => this.playButton.setHover(hovered ? 1 : 0),
            onPressChange: (pressed) => this.playButton.setPressed(pressed ? 1 : 0),
        });
        attachXRInteractionTarget(this.closeButton.hit, {
            ...common,
            id: "video-modal-close-" + this.closeButton.hit.uuid,
            kind: "video-modal-close",
            object: this.closeButton.hit,
            hoverTarget: { id: "video-modal-close", type: "button" },
            activate: () => this.activateCurrentControl({ kind: "close" }),
            onHoverChange: (hovered) => this.closeButton.setHover(hovered ? 1 : 0),
            onPressChange: (pressed) => this.closeButton.setPressed(pressed ? 1 : 0),
        });
        attachXRInteractionTarget(this.seekHit, {
            ...common,
            id: "video-modal-seek-" + this.seekHit.uuid,
            kind: "video-modal-seek",
            object: this.seekHit,
            hoverTarget: { id: "video-modal-seek", type: "slider" },
            activate: (context) => this.activateCurrentControl({ kind: "seek", point: context?.worldPoint ?? undefined }),
            onHoverChange: (hovered) => { this.hoverKind = hovered ? "seek" : "none"; this.updateControlHoverVisuals(); },
        });
    }
    attachXR(renderer) {
        this.renderer = renderer;
        this.xrControllers[0] = renderer.xr.getController(0);
        this.xrControllers[1] = renderer.xr.getController(1);
        const session = renderer.xr.getSession();
        if (session && session !== this.xrSession) {
            this.unbindSession();
            this.bindSession(session);
        }
    }
    refreshXRBindings() {
        if (!this.renderer)
            return;
        this.xrControllers[0] = this.renderer.xr.getController(0);
        this.xrControllers[1] = this.renderer.xr.getController(1);
        const session = this.renderer.xr.getSession();
        if (session !== this.xrSession) {
            this.unbindSession();
            if (session)
                this.bindSession(session);
        }
    }
    detachXR() {
        this.unbindSession();
        this.xrControllers[0] = null;
        this.xrControllers[1] = null;
        this.renderer = null;
        this.hoverKind = "none";
    }
    acceptOwnershipForImmersive(reason = "pass65-immersive-entry") {
        try {
            this.presenterOwner = "xr";
            this.presenterReason = reason;
        }
        catch { }
    }
    releaseOwnershipToBrowser(reason = "pass65-immersive-exit") {
        try {
            this.presenterOwner = "browser";
            this.presenterReason = reason;
        }
        catch { }
        try {
            this.forceCloseImmediate(reason + ":release-to-browser");
        }
        catch { }
    }
    open(index) {
        if (this.isAnimating || this.isOpen)
            return;
        const data = this.provider.getVideoWorldTransform(index);
        if (!data)
            return;
        this.activeCardIndex = index;
        this.activeVideoEl = data.texture.image instanceof HTMLVideoElement ? data.texture.image : null;
        this.modalMat.setTexture(data.texture);
        this.modalMat.setRadius(data.borderRadius);
        this.provider.setVideoVisible(index, false);
        this.startPosition.copy(data.position);
        this.startQuaternion.copy(data.quaternion);
        this.startScale.set((data.width ?? 1) * data.scale.x, (data.height ?? 1) * data.scale.y, data.scale.z);
        this.modalMesh.position.copy(this.startPosition);
        this.modalMesh.quaternion.copy(this.startQuaternion);
        this.modalMesh.scale.copy(this.startScale);
        this.modalMesh.visible = true;
        this.computeSpawnTargets();
        this.backdropMesh.visible = false;
        this.backdropMat.opacity = 0;
        this.controlsRoot.visible = true;
        this.controlsRoot.position.copy(this.targetPosition).add(TMP_VEC3.set(0, -this.targetScale.y * 0.62, 0));
        this.controlsRoot.quaternion.copy(this.targetQuaternion);
        this.isAnimating = true;
        this.animDirection = "open";
        this.animStartTime = performance.now() / 1000;
        this.isOpen = true;
        this.syncPlaybackButton();
        this.onVideoStart(this.hasAudioTrack(this.activeVideoEl));
    }
    close() {
        if (!this.isOpen)
            return;
        if (this.isAnimating) {
            this.forceCloseImmediate("close-request-while-animating");
            return;
        }
        try {
            this.onCloseStart(this.activeCardIndex);
        }
        catch { }
        this.startPosition.copy(this.modalMesh.position);
        this.startQuaternion.copy(this.modalMesh.quaternion);
        this.startScale.copy(this.modalMesh.scale);
        const data = this.provider.getVideoWorldTransform(this.activeCardIndex);
        if (data) {
            this.closePosition.copy(data.position);
            this.closeQuaternion.copy(data.quaternion);
            this.closeScale.set((data.width ?? 1) * data.scale.x, (data.height ?? 1) * data.scale.y, data.scale.z);
        }
        else {
            this.closePosition.copy(this.startPosition);
            this.closeQuaternion.copy(this.startQuaternion);
            this.closeScale.copy(this.startScale);
        }
        this.isAnimating = true;
        this.animDirection = "close";
        this.animStartTime = performance.now() / 1000;
    }
    forceCloseImmediate(reason = "force-close-immediate") {
        void reason;
        const index = this.activeCardIndex;
        this.isAnimating = false;
        this.isOpen = false;
        this.animDirection = "close";
        this.hoverKind = "none";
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
        try {
            this.modalMesh.visible = false;
        }
        catch { }
        try {
            this.backdropMesh.visible = false;
        }
        catch { }
        try {
            this.controlsRoot.visible = false;
        }
        catch { }
        try {
            this.backdropMat.opacity = 0;
        }
        catch { }
        try {
            this.playButton.setHover(0);
            this.playButton.setPressed(0);
        }
        catch { }
        try {
            this.closeButton.setHover(0);
            this.closeButton.setPressed(0);
        }
        catch { }
        try {
            this.updateControlHoverVisuals();
        }
        catch { }
        if (index >= 0) {
            try {
                this.provider.setVideoVisible(index, true);
            }
            catch { }
            try {
                this.onCloseComplete(index);
            }
            catch { }
        }
    }
    update() {
        this.refreshXRBindings();
        if (!this.isOpen && !this.isAnimating)
            return;
        this.updateControllerHover();
        this.syncUI();
        const now = performance.now() / 1000;
        const t = THREE.MathUtils.clamp((now - this.animStartTime) / this.animDuration, 0, 1);
        const ease = 1 - Math.pow(1 - t, 4);
        if (this.isAnimating) {
            if (this.animDirection === "open") {
                this.computeSpawnTargets();
                this.modalMesh.position.lerpVectors(this.startPosition, this.targetPosition, ease);
                this.modalMesh.quaternion.slerpQuaternions(this.startQuaternion, this.targetQuaternion, ease);
                this.modalMesh.scale.lerpVectors(this.startScale, this.targetScale, ease);
                this.modalMat.setRadius(THREE.MathUtils.lerp(0.12, 0.02, ease));
                this.backdropMesh.position.copy(this.targetPosition);
                this.backdropMesh.quaternion.copy(this.targetQuaternion);
                this.backdropMesh.scale.set(this.targetScale.x * 2.4, this.targetScale.y * 1.9, 1);
                this.backdropMat.opacity = 0;
                this.backdropMesh.visible = false;
            }
            else {
                const data = this.provider.getVideoWorldTransform(this.activeCardIndex);
                if (data) {
                    this.closePosition.copy(data.position);
                    this.closeQuaternion.copy(data.quaternion);
                    this.closeScale.set((data.width ?? 1) * data.scale.x, (data.height ?? 1) * data.scale.y, data.scale.z);
                }
                this.modalMesh.position.lerpVectors(this.startPosition, this.closePosition, ease);
                this.modalMesh.quaternion.slerpQuaternions(this.startQuaternion, this.closeQuaternion, ease);
                this.modalMesh.scale.lerpVectors(this.startScale, this.closeScale, ease);
                this.modalMat.setRadius(THREE.MathUtils.lerp(0.02, 0.12, ease));
                this.backdropMat.opacity = 0;
                this.backdropMesh.visible = false;
            }
            this.controlsRoot.position.copy(this.modalMesh.position).add(TMP_VEC3.set(0, -this.modalMesh.scale.y * 0.62, 0));
            this.controlsRoot.quaternion.copy(this.modalMesh.quaternion);
            if (t >= 1) {
                this.isAnimating = false;
                if (this.animDirection === "close") {
                    const closedIndex = this.activeCardIndex;
                    this.isOpen = false;
                    this.modalMesh.visible = false;
                    this.backdropMesh.visible = false;
                    this.controlsRoot.visible = false;
                    this.backdropMat.opacity = 0;
                    this.provider.setVideoVisible(this.activeCardIndex, true);
                    this.activeVideoEl = null;
                    try {
                        this.onCloseComplete(closedIndex);
                    }
                    catch { }
                }
                else {
                    this.backdropMat.opacity = 0;
                    this.backdropMesh.visible = false;
                    try {
                        this.onOpenComplete(this.activeCardIndex);
                    }
                    catch { }
                }
            }
        }
        else if (this.isOpen) {
            this.controlsRoot.position.copy(this.modalMesh.position).add(TMP_VEC3.set(0, -this.modalMesh.scale.y * 0.62, 0));
            this.controlsRoot.quaternion.copy(this.modalMesh.quaternion);
            this.backdropMesh.visible = false;
            this.backdropMat.opacity = 0;
        }
        this.updateControlHoverVisuals();
        this.playButton.updateWorldHit();
        this.closeButton.updateWorldHit();
        this.seekHit.updateWorldMatrix(true, false);
    }
    dispose() {
        detachXRInteractionTarget(this.playButton.hit);
        detachXRInteractionTarget(this.closeButton.hit);
        detachXRInteractionTarget(this.seekHit);
        this.detachXR();
        this.playButton.dispose();
        this.closeButton.dispose();
        this.timeText.dispose();
        this.scene.remove(this.backdropMesh, this.modalMesh, this.controlsRoot);
        this.modalMat.dispose();
        this.backdropMat.dispose();
        disposeObjectTree(this.controlsRoot);
        this.modalMesh.geometry.dispose();
        this.backdropMesh.geometry.dispose();
    }
    recenterInFrontOf(_reference, _distance = 1.25) {
        // Pass 69.38.24: camera/head-relative video modal recentering is forbidden.
        // Video modal placement is derived only from the selected card/video surface
        // in computeSpawnTargets(); this method intentionally does nothing so no
        // transparent/head-following foreground plane can be recreated as fallback.
        try {
            this.__jamosVideoModalCameraRecenteringDisabled = true;
        }
        catch { }
    }
    hasAudioTrack(video) {
        if (!video)
            return false;
        const webkitAudioDecodedByteCount = Number(video.webkitAudioDecodedByteCount ?? 0);
        return !video.muted || webkitAudioDecodedByteCount > 0;
    }
    computeSpawnTargets() {
        // Pass 69.17: spatial video modal targets are derived from the selected
        // project/card video transform, not the headset camera. This keeps the modal
        // world/stage/card anchored and prevents camera-relative foreground panels.
        const cardForward = TMP_VEC3_B.set(0, 0, 1).applyQuaternion(this.startQuaternion).normalize();
        this.targetPosition.copy(this.startPosition).addScaledVector(cardForward, 0.045);
        this.targetPosition.y += 0.02;
        this.targetQuaternion.copy(this.startQuaternion);
        const aspect = this.activeVideoEl && this.activeVideoEl.videoWidth > 0 && this.activeVideoEl.videoHeight > 0
            ? this.activeVideoEl.videoWidth / this.activeVideoEl.videoHeight
            : 16 / 9;
        const baseHeight = 0.88;
        this.targetScale.set(baseHeight * aspect, baseHeight, 1);
    }
    updateControllerHover() {
        const controller = this.xrControllers[1] ?? this.xrControllers[0];
        if (!controller || !this.isOpen) {
            this.hoverKind = "none";
            return;
        }
        this.setRayFromController(controller);
        this.hoverKind = this.pickControl(this.raycaster).kind;
    }
    syncUI() {
        if (!this.activeVideoEl || !this.isOpen)
            return;
        const now = performance.now();
        if (now - this.lastUiUpdate < 120)
            return;
        this.lastUiUpdate = now;
        this.syncPlaybackButton();
        const cur = this.activeVideoEl.currentTime || 0;
        const dur = this.activeVideoEl.duration || 0;
        const format = (value) => {
            const mins = Math.floor(value / 60);
            const secs = Math.floor(value % 60).toString().padStart(2, "0");
            return `${mins}:${secs}`;
        };
        this.timeText.update(`${format(cur)} / ${format(dur)}`);
        const pct = dur > 0 ? THREE.MathUtils.clamp(cur / dur, 0, 1) : 0;
        this.seekFill.scale.x = Math.max(0.0001, pct);
        this.seekFill.position.x = this.seekTrack.position.x - 0.22 + 0.22 * pct;
    }
    syncPlaybackButton() {
        this.playButton.setText(this.activeVideoEl?.paused ? "PLAY" : "PAUSE");
    }
    updateControlHoverVisuals() {
        this.playButton.setHover(this.hoverKind === "play" ? 1 : 0);
        this.closeButton.setHover(this.hoverKind === "close" ? 1 : 0);
        const seekMat = this.seekTrack.material;
        const fillMat = this.seekFill.material;
        seekMat.opacity = this.hoverKind === "seek" ? 0.24 : 0.16;
        fillMat.opacity = this.hoverKind === "seek" ? 1.0 : 0.88;
    }
    pickControl(raycaster) {
        const controls = [this.playButton.hit, this.closeButton.hit, this.seekHit].filter((obj) => obj.visible !== false);
        const hits = raycaster.intersectObjects(controls, false);
        if (!hits.length)
            return { kind: "none" };
        const object = hits[0].object;
        if (object === this.playButton.hit)
            return { kind: "play", point: hits[0].point };
        if (object === this.closeButton.hit)
            return { kind: "close", point: hits[0].point };
        return { kind: "seek", point: hits[0].point };
    }
    activateCurrentControl(control) {
        if (control.kind === "none")
            return;
        if (control.kind === "close") {
            this.close();
            return;
        }
        if (control.kind === "play") {
            if (this.activeVideoEl) {
                if (this.activeVideoEl.paused)
                    void this.activeVideoEl.play();
                else
                    this.activeVideoEl.pause();
            }
            this.syncPlaybackButton();
            return;
        }
        if (control.kind === "seek" && this.activeVideoEl && control.point) {
            this.seekHit.worldToLocal(control.point);
            const normalized = THREE.MathUtils.clamp((control.point.x + 0.22) / 0.44, 0, 1);
            const duration = this.activeVideoEl.duration || 0;
            if (duration > 0)
                this.activeVideoEl.currentTime = duration * normalized;
            this.syncUI();
        }
    }
    setRayFromController(controller) {
        this.raycaster.far = 3;
        const maybeFn = this.raycaster.setFromXRController;
        if (typeof maybeFn === "function") {
            maybeFn.call(this.raycaster, controller);
            return;
        }
        controller.updateWorldMatrix(true, false);
        const origin = controller.getWorldPosition(TMP_VEC3);
        const direction = TMP_VEC3_B.set(0, 0, -1).applyQuaternion(controller.getWorldQuaternion(TMP_QUAT)).normalize();
        this.raycaster.set(origin, direction);
    }
    bindSession(session) {
        if (this.xrSession === session && (this.endListener || this.inputSourcesListener))
            return;
        if (this.xrSession && this.xrSession !== session)
            this.unbindSession();
        this.xrSession = session;
        this.selectListener = (event) => {
            const handedness = (event.inputSource?.handedness ?? "none");
            const slot = handedness === "left" ? 0 : 1;
            const controller = this.xrControllers[slot] ?? this.xrControllers[slot === 0 ? 1 : 0];
            if (!controller || !this.isOpen)
                return;
            this.setRayFromController(controller);
            this.activateCurrentControl(this.pickControl(this.raycaster));
        };
        this.endListener = () => this.detachXR();
        this.inputSourcesListener = () => this.refreshXRBindings();
        // Direct session.select fallback disabled; central XR input owns activation.
        session.addEventListener("end", this.endListener);
        session.addEventListener("inputsourceschange", this.inputSourcesListener);
    }
    unbindSession() {
        if (this.xrSession && this.selectListener)
            this.xrSession.removeEventListener("select", this.selectListener);
        if (this.xrSession && this.endListener)
            this.xrSession.removeEventListener("end", this.endListener);
        if (this.xrSession && this.inputSourcesListener)
            this.xrSession.removeEventListener("inputsourceschange", this.inputSourcesListener);
        this.selectListener = null;
        this.endListener = null;
        this.inputSourcesListener = null;
        this.xrSession = null;
    }
}
