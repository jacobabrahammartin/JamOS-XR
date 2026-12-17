import * as THREE from "three";
import { applyXRDomVisibility, isXRPresentationMode, onXRPresentationModeChange } from "./XRModeHooks.js";
export class CardRailFocusOverlay {
    host;
    root = null;
    canvas = null;
    renderer = null;
    scene = new THREE.Scene();
    layerRoot = new THREE.Group();
    perspectiveCamera = null;
    orthographicCamera = null;
    activeCamera = null;
    mounted = false;
    visible = false;
    activeGroup = null;
    activeCardIndex = -1;
    sourceParent = null;
    width = 0;
    height = 0;
    pixelRatio = 1;
    zIndex;
    xrModeActive = isXRPresentationMode();
    unbindXRMode = null;
    constructor(options = {}) {
        this.host = options.host ?? this.resolveDefaultHost();
        this.zIndex = Number(options.zIndex ?? 13);
        this.unbindXRMode = onXRPresentationModeChange((active) => this.handleXRModeChanged(active));
        this.scene.autoUpdate = true;
        this.scene.add(this.layerRoot);
        this.ensureMounted();
    }
    getActiveCardIndex() {
        return this.activeCardIndex;
    }
    ensureMounted() {
        if (this.mounted)
            return;
        if (!this.host || typeof document === "undefined")
            return;
        const root = document.createElement("div");
        const canvas = document.createElement("canvas");
        root.className = "cardrail-focus-overlay-root";
        canvas.className = "cardrail-focus-overlay-canvas";
        root.setAttribute("aria-hidden", "true");
        root.tabIndex = -1;
        canvas.setAttribute("aria-hidden", "true");
        Object.assign(root.style, {
            position: "fixed",
            inset: "0",
            pointerEvents: "none",
            overflow: "hidden",
            zIndex: String(this.zIndex),
            opacity: "0",
            transition: "opacity 150ms ease",
            display: "none",
            visibility: "hidden",
            userSelect: "none",
            touchAction: "none",
        });
        Object.assign(canvas.style, {
            position: "absolute",
            inset: "0",
            width: "100%",
            height: "100%",
            pointerEvents: "none",
            display: "block",
            userSelect: "none",
            touchAction: "none",
        });
        root.appendChild(canvas);
        this.host.appendChild(root);
        const renderer = new THREE.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: true,
            powerPreference: "high-performance",
            premultipliedAlpha: true,
        });
        renderer.setClearColor(0x000000, 0);
        renderer.autoClear = true;
        renderer.sortObjects = true;
        if (renderer.outputColorSpace !== undefined && THREE.SRGBColorSpace !== undefined) {
            renderer.outputColorSpace = THREE.SRGBColorSpace;
        }
        else if (renderer.outputEncoding !== undefined && THREE.sRGBEncoding !== undefined) {
            renderer.outputEncoding = THREE.sRGBEncoding;
        }
        renderer.domElement.style.pointerEvents = "none";
        renderer.domElement.style.touchAction = "none";
        this.root = root;
        this.canvas = canvas;
        this.renderer = renderer;
        this.mounted = true;
    }
    syncViewportSize(width, height, dpr = 1) {
        this.ensureMounted();
        if (!this.renderer || !this.canvas)
            return;
        const nextWidth = Math.max(1, Math.round(Number(width || 0)));
        const nextHeight = Math.max(1, Math.round(Number(height || 0)));
        const nextDpr = THREE.MathUtils.clamp(Number(dpr || 1), 1, 2);
        if (this.width === nextWidth && this.height === nextHeight && Math.abs(this.pixelRatio - nextDpr) < 0.001) {
            return;
        }
        this.width = nextWidth;
        this.height = nextHeight;
        this.pixelRatio = nextDpr;
        this.renderer.setPixelRatio(this.pixelRatio);
        this.renderer.setSize(this.width, this.height, false);
    }
    syncCameraFrom(camera) {
        if (!camera) {
            this.activeCamera = null;
            return;
        }
        if (camera.isPerspectiveCamera) {
            if (!this.perspectiveCamera)
                this.perspectiveCamera = new THREE.PerspectiveCamera();
            const src = camera;
            const dst = this.perspectiveCamera;
            dst.fov = src.fov;
            dst.aspect = src.aspect;
            dst.near = src.near;
            dst.far = src.far;
            dst.zoom = src.zoom;
            dst.focus = src.focus;
            dst.filmGauge = src.filmGauge;
            dst.filmOffset = src.filmOffset;
            dst.position.copy(src.position);
            dst.quaternion.copy(src.quaternion);
            dst.scale.copy(src.scale);
            dst.matrix.copy(src.matrix);
            dst.matrixWorld.copy(src.matrixWorld);
            dst.matrixAutoUpdate = src.matrixAutoUpdate;
            dst.projectionMatrix.copy(src.projectionMatrix);
            dst.projectionMatrixInverse.copy(src.projectionMatrixInverse);
            dst.matrixWorldInverse.copy(src.matrixWorldInverse);
            dst.updateProjectionMatrix();
            this.activeCamera = dst;
            return;
        }
        if (camera.isOrthographicCamera) {
            if (!this.orthographicCamera)
                this.orthographicCamera = new THREE.OrthographicCamera();
            const src = camera;
            const dst = this.orthographicCamera;
            dst.left = src.left;
            dst.right = src.right;
            dst.top = src.top;
            dst.bottom = src.bottom;
            dst.near = src.near;
            dst.far = src.far;
            dst.zoom = src.zoom;
            dst.position.copy(src.position);
            dst.quaternion.copy(src.quaternion);
            dst.scale.copy(src.scale);
            dst.matrix.copy(src.matrix);
            dst.matrixWorld.copy(src.matrixWorld);
            dst.matrixAutoUpdate = src.matrixAutoUpdate;
            dst.projectionMatrix.copy(src.projectionMatrix);
            dst.projectionMatrixInverse.copy(src.projectionMatrixInverse);
            dst.matrixWorldInverse.copy(src.matrixWorldInverse);
            dst.updateProjectionMatrix();
            this.activeCamera = dst;
            return;
        }
        this.activeCamera = camera;
    }
    syncSourceParent(parent) {
        if (!parent)
            return;
        this.sourceParent = parent;
        try {
            parent.updateWorldMatrix?.(true, false);
        }
        catch { }
        const worldMatrix = parent.matrixWorld;
        worldMatrix.decompose(this.layerRoot.position, this.layerRoot.quaternion, this.layerRoot.scale);
        this.layerRoot.updateMatrix();
        this.layerRoot.updateMatrixWorld(true);
    }
    attachCardGroup(cardIndex, group, sourceParent) {
        this.ensureMounted();
        if (!this.mounted)
            return;
        this.syncSourceParent(sourceParent);
        if (this.activeGroup === group && this.activeCardIndex === cardIndex) {
            this.show();
            return;
        }
        this.restoreCardGroup();
        const localPos = group.position.clone();
        const localQuat = group.quaternion.clone();
        const localScale = group.scale.clone();
        this.sourceParent = sourceParent;
        this.activeGroup = group;
        this.activeCardIndex = cardIndex;
        this.layerRoot.add(group);
        group.position.copy(localPos);
        group.quaternion.copy(localQuat);
        group.scale.copy(localScale);
        group.updateMatrix();
        group.updateMatrixWorld(true);
        this.show();
    }
    restoreCardGroup() {
        if (!this.activeGroup || !this.sourceParent) {
            this.activeGroup = null;
            this.activeCardIndex = -1;
            return;
        }
        const group = this.activeGroup;
        const parent = this.sourceParent;
        const localPos = group.position.clone();
        const localQuat = group.quaternion.clone();
        const localScale = group.scale.clone();
        parent.add(group);
        group.position.copy(localPos);
        group.quaternion.copy(localQuat);
        group.scale.copy(localScale);
        group.updateMatrix();
        group.updateMatrixWorld(true);
        this.activeGroup = null;
        this.activeCardIndex = -1;
        this.hide(true);
    }
    show() {
        if (this.xrModeActive || !this.root)
            return;
        this.visible = true;
        this.root.style.display = "block";
        this.root.style.visibility = "visible";
        this.root.style.opacity = "1";
    }
    hide(immediate = false) {
        if (!this.root)
            return;
        this.visible = false;
        if (immediate) {
            this.root.style.transition = "none";
            this.root.style.opacity = "0";
            this.root.style.visibility = "hidden";
            this.root.style.display = "none";
            void this.root.offsetHeight;
            this.root.style.transition = "opacity 150ms ease";
            return;
        }
        this.root.style.opacity = "0";
        try {
            window.setTimeout(() => {
                if (!this.visible && this.root) {
                    this.root.style.visibility = "hidden";
                    this.root.style.display = "none";
                }
            }, 160);
        }
        catch { }
    }
    render() {
        if (this.xrModeActive || !this.visible || !this.renderer || !this.activeCamera || !this.activeGroup)
            return;
        this.renderer.clear();
        this.renderer.render(this.scene, this.activeCamera);
    }
    dispose() {
        this.unbindXRMode?.();
        this.unbindXRMode = null;
        this.restoreCardGroup();
        try {
            this.renderer?.dispose();
        }
        catch { }
        this.root?.remove();
        this.root = null;
        this.canvas = null;
        this.renderer = null;
        this.activeCamera = null;
        this.mounted = false;
        this.visible = false;
    }
    handleXRModeChanged(active) {
        this.xrModeActive = active;
        if (active)
            this.hide(true);
        applyXRDomVisibility(this.root, active);
    }
    resolveDefaultHost() {
        try {
            return document.body;
        }
        catch {
            return null;
        }
    }
}
