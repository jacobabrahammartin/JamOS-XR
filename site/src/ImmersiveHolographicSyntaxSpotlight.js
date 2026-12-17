// @ts-nocheck
import * as THREE from "three";
const DEFAULT_CODE_ROWS = [
    "type RailPresenter = 'immersive' | 'spatial';",
    "SpatialSpotlight3D owns default AR/VR focus;",
    "MiniSpotlight tracks focused SpatialCardRailXR card;",
    "DOM presenters suspended in xr-vr / xr-ar;",
    "semanticRoute.dispatch('#/xr/settings');",
    "pointer.hover.ms >= 5000 -> syntax.show();",
    "cooldown.guard prevents instant self-toggle;",
    "dispose(); // no DOM overlay ownership",
];
const TMP_CENTER = new THREE.Vector3();
const TMP_BOUNDS = new THREE.Box3();
const TMP_SIZE = new THREE.Vector3();
function safeFinite(value, fallback) {
    const n = typeof value === "number" ? value : Number(value);
    return Number.isFinite(n) ? n : fallback;
}
function clamp01(value) {
    return value <= 0 ? 0 : value >= 1 ? 1 : value;
}
function damp(current, target, sharpness, dt) {
    return current + (target - current) * (1 - Math.exp(-Math.max(0.001, sharpness) * Math.max(0, dt)));
}
function makeCanvas(width, height) {
    const offscreenCtor = globalThis.OffscreenCanvas;
    if (typeof offscreenCtor === "function")
        return new offscreenCtor(width, height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
}
function makeCodeTexture(text, width = 1024, height = 96) {
    const canvas = makeCanvas(width, height);
    const ctx = canvas.getContext("2d");
    if (ctx) {
        ctx.clearRect(0, 0, width, height);
        const gradient = ctx.createLinearGradient(0, 0, width, 0);
        gradient.addColorStop(0, "rgba(20,240,255,0)");
        gradient.addColorStop(0.12, "rgba(20,240,255,0.18)");
        gradient.addColorStop(0.52, "rgba(160,255,255,0.82)");
        gradient.addColorStop(0.88, "rgba(20,240,255,0.18)");
        gradient.addColorStop(1, "rgba(20,240,255,0)");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
        ctx.font = "700 36px 'SFMono-Regular', 'Cascadia Code', 'Menlo', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowColor = "rgba(80,240,255,0.92)";
        ctx.shadowBlur = 18;
        ctx.fillStyle = "rgba(235,253,255,0.96)";
        ctx.fillText(text, width * 0.5, height * 0.5, width * 0.92);
    }
    const texture = new THREE.CanvasTexture(canvas);
    try {
        texture.colorSpace = THREE.SRGBColorSpace;
    }
    catch { }
    texture.needsUpdate = true;
    return texture;
}
function disposeMaterial(material) {
    if (!material)
        return;
    if (Array.isArray(material)) {
        for (const m of material)
            disposeMaterial(m);
        return;
    }
    const anyMat = material;
    try {
        anyMat.map?.dispose?.();
    }
    catch { }
    try {
        material.dispose();
    }
    catch { }
}
function disposeTree(root) {
    root.traverse((obj) => {
        try {
            obj.geometry?.dispose?.();
        }
        catch { }
        try {
            disposeMaterial(obj.material);
        }
        catch { }
    });
}
function makeRingMaterial(color, opacity = 0.62) {
    return new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
    });
}
export class ImmersiveHolographicSyntaxSpotlight extends THREE.Group {
    root = this;
    fieldRoot = new THREE.Group();
    codeRoot = new THREE.Group();
    hoverTarget = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 12), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, depthTest: false }));
    activationThresholdSeconds;
    deactivationThresholdSeconds;
    cooldownSeconds;
    hoverRadius;
    ringRadius;
    height;
    renderOrderBase;
    state = "off";
    enabled = false;
    activationSource = null;
    deactivationSource = null;
    activationElapsed = 0;
    deactivationElapsed = 0;
    cooldownRemaining = 0;
    elapsed = 0;
    opacity = 0;
    targetOpacity = 0;
    disposed = false;
    targetWorldCenter = new THREE.Vector3(0, 0.45, -1.2);
    currentWorldCenter = new THREE.Vector3(0, 0.45, -1.2);
    constructor(options = {}) {
        super();
        this.name = "ImmersiveHolographicSyntaxSpotlight";
        this.activationThresholdSeconds = safeFinite(options.activationThresholdSeconds, 5);
        this.deactivationThresholdSeconds = safeFinite(options.deactivationThresholdSeconds, 5);
        this.cooldownSeconds = safeFinite(options.cooldownSeconds, 1.25);
        this.hoverRadius = safeFinite(options.hoverRadius, 0.46);
        this.ringRadius = safeFinite(options.ringRadius, 0.52);
        this.height = safeFinite(options.height, 0.42);
        this.renderOrderBase = Math.floor(safeFinite(options.renderOrderBase, 11850));
        this.visible = false;
        this.matrixAutoUpdate = true;
        this.fieldRoot.name = "ImmersiveHolographicSyntaxSpotlight:fieldRoot";
        this.codeRoot.name = "ImmersiveHolographicSyntaxSpotlight:codeRoot";
        this.hoverTarget.name = "ImmersiveHolographicSyntaxSpotlight:hoverTarget";
        this.hoverTarget.visible = true;
        this.hoverTarget.renderOrder = this.renderOrderBase + 40;
        this.hoverTarget.userData.kind = "immersive-syntax-spotlight-hover";
        this.add(this.fieldRoot, this.codeRoot, this.hoverTarget);
        this.buildField();
        this.buildCodeRows();
        this.applyOpacity(0);
    }
    setEnabled(enabled, reason = "direct") {
        if (enabled)
            this.show(reason);
        else
            this.hide(reason);
    }
    isEnabled() { return this.enabled; }
    getState() { return this.state; }
    show(reason = "show") {
        if (this.disposed)
            return;
        this.cancelActivation("show");
        this.cancelDeactivation("show");
        this.enabled = true;
        this.visible = true;
        this.targetOpacity = 1;
        this.cooldownRemaining = this.cooldownSeconds;
        this.state = "cooldown";
        try {
            console.info("[Pass55][SyntaxSpotlight][Activated]", { reason, state: this.state });
        }
        catch { }
        try {
            console.info("[Pass55][SyntaxSpotlight][Cooldown]", { reason, seconds: this.cooldownSeconds });
        }
        catch { }
    }
    hide(reason = "hide") {
        if (this.disposed)
            return;
        this.cancelActivation("hide");
        this.cancelDeactivation("hide");
        if (this.enabled || this.state !== "off") {
            try {
                console.info("[Pass55][SyntaxSpotlight][Deactivated]", { reason });
            }
            catch { }
        }
        this.enabled = false;
        this.targetOpacity = 0;
        this.cooldownRemaining = 0;
        this.state = "off";
    }
    toggle(reason = "toggle") { this.setEnabled(!this.enabled, reason); }
    beginActivationFrom(source) {
        if (this.enabled || this.disposed)
            return;
        const normalized = String(source || "unknown");
        if (this.activationSource === normalized)
            return;
        this.activationSource = normalized;
        this.activationElapsed = 0;
        this.state = normalized === "mini-spotlight" ? "arming-from-mini-spotlight" : "arming-from-default-spotlight";
        try {
            console.info("[Pass55][SyntaxSpotlight][ArmActivation]", { source: normalized, thresholdSeconds: this.activationThresholdSeconds });
        }
        catch { }
    }
    cancelActivation(source = "unknown") {
        if (!this.activationSource)
            return;
        const previous = this.activationSource;
        this.activationSource = null;
        this.activationElapsed = 0;
        if (!this.enabled)
            this.state = "off";
        try {
            console.info("[Pass55][SyntaxSpotlight][CancelActivation]", { source, previous });
        }
        catch { }
    }
    beginDeactivationFrom(source) {
        if (!this.enabled || this.disposed || this.cooldownRemaining > 0)
            return;
        const normalized = String(source || "unknown");
        if (this.deactivationSource === normalized)
            return;
        this.deactivationSource = normalized;
        this.deactivationElapsed = 0;
        this.state = "arming-deactivate";
        try {
            console.info("[Pass55][SyntaxSpotlight][ArmDeactivation]", { source: normalized, thresholdSeconds: this.deactivationThresholdSeconds });
        }
        catch { }
    }
    cancelDeactivation(source = "unknown") {
        if (!this.deactivationSource)
            return;
        const previous = this.deactivationSource;
        this.deactivationSource = null;
        this.deactivationElapsed = 0;
        if (this.enabled)
            this.state = this.cooldownRemaining > 0 ? "cooldown" : "active";
        try {
            console.info("[Pass55][SyntaxSpotlight][CancelDeactivation]", { source, previous });
        }
        catch { }
    }
    setWorldCenter(center, reason = "target") {
        if (!center)
            return;
        this.targetWorldCenter.set(Number(center.x) || 0, Number(center.y) || 0, Number(center.z) || 0);
        this.userData.lastTargetReason = reason;
    }
    getWorldCenter(out = new THREE.Vector3()) {
        this.updateWorldMatrix(true, false);
        return this.getWorldPosition(out);
    }
    getWorldBounds(out = new THREE.Box3()) {
        this.updateWorldMatrix(true, true);
        return out.setFromObject(this);
    }
    getHoverTarget() { return this.hoverTarget; }
    getHoverRadius() { return this.hoverRadius; }
    update(dt, cameraOrViewer) {
        if (this.disposed)
            return;
        const safeDt = Math.min(0.1, Math.max(0, safeFinite(dt, 0)));
        this.elapsed += safeDt;
        if (this.activationSource && !this.enabled) {
            this.activationElapsed += safeDt;
            if (this.activationElapsed >= this.activationThresholdSeconds) {
                const source = this.activationSource;
                this.cancelActivation("threshold-met");
                this.show(`hover:${source}`);
            }
        }
        if (this.cooldownRemaining > 0) {
            this.cooldownRemaining = Math.max(0, this.cooldownRemaining - safeDt);
            if (this.cooldownRemaining <= 0 && this.enabled)
                this.state = "active";
        }
        if (this.deactivationSource && this.enabled && this.cooldownRemaining <= 0) {
            this.deactivationElapsed += safeDt;
            if (this.deactivationElapsed >= this.deactivationThresholdSeconds) {
                const source = this.deactivationSource;
                this.cancelDeactivation("threshold-met");
                this.hide(`hover:${source}`);
            }
        }
        this.opacity = damp(this.opacity, this.targetOpacity, 8.5, safeDt);
        if (this.opacity <= 0.003 && !this.enabled) {
            this.visible = false;
        }
        else {
            this.visible = true;
        }
        this.currentWorldCenter.lerp(this.targetWorldCenter, 1 - Math.exp(-10 * safeDt));
        this.position.copy(this.currentWorldCenter);
        this.updateCameraFacing(cameraOrViewer);
        this.animateVisuals(safeDt);
        this.applyOpacity(this.opacity);
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        disposeTree(this);
        this.parent?.remove(this);
    }
    buildField() {
        const ringGeom = new THREE.RingGeometry(this.ringRadius * 0.72, this.ringRadius, 128, 2);
        const coreGeom = new THREE.CircleGeometry(this.ringRadius * 0.54, 96);
        const verticalGeom = new THREE.TorusGeometry(this.ringRadius * 0.78, 0.008, 12, 128);
        const floorRing = new THREE.Mesh(ringGeom, makeRingMaterial(0x7efcff, 0.52));
        floorRing.name = "ImmersiveHolographicSyntaxSpotlight:floorRing";
        floorRing.rotation.x = -Math.PI * 0.5;
        floorRing.renderOrder = this.renderOrderBase;
        const floorCore = new THREE.Mesh(coreGeom, makeRingMaterial(0x1be8ff, 0.28));
        floorCore.name = "ImmersiveHolographicSyntaxSpotlight:floorCore";
        floorCore.rotation.x = -Math.PI * 0.5;
        floorCore.position.y = 0.003;
        floorCore.renderOrder = this.renderOrderBase + 1;
        const halo = new THREE.Mesh(verticalGeom, makeRingMaterial(0xbffcff, 0.46));
        halo.name = "ImmersiveHolographicSyntaxSpotlight:verticalHalo";
        halo.position.y = this.height * 0.42;
        halo.renderOrder = this.renderOrderBase + 4;
        const halo2 = halo.clone();
        halo2.name = "ImmersiveHolographicSyntaxSpotlight:verticalHaloCross";
        halo2.rotation.y = Math.PI * 0.5;
        halo2.material = makeRingMaterial(0x8f7cff, 0.28);
        halo2.renderOrder = this.renderOrderBase + 5;
        this.fieldRoot.add(floorRing, floorCore, halo, halo2);
    }
    buildCodeRows() {
        const rowCount = DEFAULT_CODE_ROWS.length;
        for (let i = 0; i < rowCount; i += 1) {
            const texture = makeCodeTexture(DEFAULT_CODE_ROWS[i]);
            const material = new THREE.MeshBasicMaterial({
                map: texture,
                transparent: true,
                opacity: 0,
                side: THREE.DoubleSide,
                depthWrite: false,
                depthTest: true,
                blending: THREE.AdditiveBlending,
                toneMapped: false,
            });
            const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.064), material);
            mesh.name = `ImmersiveHolographicSyntaxSpotlight:codeRow:${i}`;
            const t = rowCount <= 1 ? 0 : i / (rowCount - 1);
            mesh.position.y = 0.12 + t * this.height;
            mesh.position.z = (i % 2 === 0 ? 1 : -1) * (0.06 + t * 0.04);
            mesh.renderOrder = this.renderOrderBase + 12 + i;
            mesh.userData.phase = t * Math.PI * 2;
            this.codeRoot.add(mesh);
        }
    }
    updateCameraFacing(cameraOrViewer) {
        if (!cameraOrViewer)
            return;
        try {
            cameraOrViewer.updateWorldMatrix(true, false);
            cameraOrViewer.getWorldPosition(TMP_CENTER);
            const dx = TMP_CENTER.x - this.position.x;
            const dz = TMP_CENTER.z - this.position.z;
            if (Math.abs(dx) + Math.abs(dz) > 0.0001) {
                this.rotation.y = Math.atan2(dx, dz);
            }
        }
        catch { }
    }
    animateVisuals(dt) {
        this.fieldRoot.rotation.y += dt * (0.18 + this.opacity * 0.12);
        let index = 0;
        for (const child of this.codeRoot.children) {
            const phase = Number(child.userData.phase ?? 0);
            child.position.x = Math.sin(this.elapsed * 0.7 + phase) * 0.045;
            child.position.y += Math.sin(this.elapsed * 1.4 + phase) * 0.00012;
            child.rotation.y = Math.sin(this.elapsed * 0.42 + phase) * 0.12;
            child.visible = this.opacity > 0.01;
            index += 1;
        }
        this.hoverTarget.scale.setScalar(this.hoverRadius * 2);
    }
    applyOpacity(value) {
        const opacity = clamp01(value);
        this.traverse((obj) => {
            const material = obj.material;
            if (!material)
                return;
            const mats = Array.isArray(material) ? material : [material];
            for (const mat of mats) {
                if (!mat || mat === this.hoverTarget.material)
                    continue;
                const base = obj.name.includes(":codeRow:") ? 0.86 : obj.name.includes("floorCore") ? 0.32 : 0.62;
                mat.opacity = opacity * base;
                mat.needsUpdate = true;
            }
        });
        this.scale.setScalar(0.86 + opacity * 0.14);
    }
}
export default ImmersiveHolographicSyntaxSpotlight;
