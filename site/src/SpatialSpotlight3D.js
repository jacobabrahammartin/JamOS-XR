// @ts-nocheck
import * as THREE from "three";
function makeRadialTexture(size = 512, innerAlpha = 0.92, outerAlpha = 0) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const g = canvas.getContext("2d");
    if (!g) {
        const texture = new THREE.CanvasTexture(canvas);
        texture.needsUpdate = true;
        return texture;
    }
    const cx = size * 0.5;
    const cy = size * 0.5;
    const r = size * 0.5;
    const gradient = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    gradient.addColorStop(0.0, `rgba(255,255,255,${innerAlpha})`);
    gradient.addColorStop(0.34, "rgba(255,255,255,0.38)");
    gradient.addColorStop(1.0, `rgba(255,255,255,${outerAlpha})`);
    g.clearRect(0, 0, size, size);
    g.fillStyle = gradient;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    return texture;
}
function makeRingTexture(size = 512) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const g = canvas.getContext("2d");
    if (!g) {
        const texture = new THREE.CanvasTexture(canvas);
        texture.needsUpdate = true;
        return texture;
    }
    const cx = size * 0.5;
    const cy = size * 0.5;
    const outer = size * 0.46;
    const inner = size * 0.28;
    g.clearRect(0, 0, size, size);
    g.beginPath();
    g.arc(cx, cy, outer, 0, Math.PI * 2);
    g.arc(cx, cy, inner, 0, Math.PI * 2, true);
    g.closePath();
    const ringGradient = g.createRadialGradient(cx, cy, inner, cx, cy, outer);
    ringGradient.addColorStop(0.0, "rgba(255,255,255,0.00)");
    ringGradient.addColorStop(0.35, "rgba(255,255,255,0.32)");
    ringGradient.addColorStop(0.55, "rgba(255,255,255,0.95)");
    ringGradient.addColorStop(0.88, "rgba(255,255,255,0.12)");
    ringGradient.addColorStop(1.0, "rgba(255,255,255,0.00)");
    g.fillStyle = ringGradient;
    g.fill("evenodd");
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    return texture;
}
export class SpatialSpotlight3D {
    root = new THREE.Group();
    floorAnchor = new THREE.Vector3();
    targetPosition = new THREE.Vector3();
    targetScale = new THREE.Vector2(0.42, 0.26);
    currentScale = new THREE.Vector2(0.42, 0.26);
    tempPoint = new THREE.Vector3();
    haloTexture = makeRadialTexture(512, 0.92, 0.0);
    coreTexture = makeRadialTexture(512, 0.98, 0.0);
    ringTexture = makeRingTexture(512);
    haloMat;
    ringMat;
    coreMat;
    halo;
    ring;
    core;
    liftY;
    damping;
    railPositionMotion;
    gridPositionMotion;
    scaleDamping;
    opacityDamping;
    visibleTarget = false;
    opacityTarget = 0;
    currentOpacity = 0;
    pulseTime = 0;
    currentMode = "rail";
    currentIndex = -1;
    constructor(options = {}) {
        this.liftY = Number.isFinite(options.liftY) ? Number(options.liftY) : 0.005;
        this.damping = Number.isFinite(options.damping) ? Number(options.damping) : 14;
        this.railPositionMotion = options.railPositionMotion === "direct" ? "direct" : "damped";
        this.gridPositionMotion = options.gridPositionMotion === "direct" ? "direct" : "damped";
        this.scaleDamping = Number.isFinite(options.scaleDamping) ? Number(options.scaleDamping) : 12;
        this.opacityDamping = Number.isFinite(options.opacityDamping) ? Number(options.opacityDamping) : 10;
        this.haloMat = new THREE.MeshBasicMaterial({
            map: this.haloTexture,
            color: options.haloColor ?? 0x7efcff,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            depthTest: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
        });
        this.ringMat = new THREE.MeshBasicMaterial({
            map: this.ringTexture,
            color: options.ringColor ?? 0xbff6ff,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            depthTest: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
        });
        this.coreMat = new THREE.MeshBasicMaterial({
            map: this.coreTexture,
            color: options.coreColor ?? 0xffffff,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            depthTest: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
        });
        const geometry = new THREE.PlaneGeometry(1, 1);
        this.halo = new THREE.Mesh(geometry.clone(), this.haloMat);
        this.ring = new THREE.Mesh(geometry.clone(), this.ringMat);
        this.core = new THREE.Mesh(geometry.clone(), this.coreMat);
        for (const mesh of [this.halo, this.ring, this.core]) {
            mesh.rotation.x = -Math.PI * 0.5;
            mesh.renderOrder = 10020;
            mesh.frustumCulled = false;
        }
        this.halo.position.y = 0;
        this.ring.position.y = 0.002;
        this.core.position.y = 0.004;
        this.root.name = "SpatialSpotlight3D";
        this.root.visible = false;
        this.root.add(this.halo, this.ring, this.core);
    }
    setVisible(visible) {
        this.visibleTarget = !!visible;
        if (!this.visibleTarget)
            this.opacityTarget = 0;
    }
    setTarget(target) {
        const point = target.floorPoint;
        this.floorAnchor.set(Number(point?.x ?? 0), Number(point?.y ?? 0), Number(point?.z ?? 0));
        this.targetPosition.copy(this.floorAnchor).setY(this.floorAnchor.y + this.liftY);
        this.currentMode = target.mode ?? this.currentMode;
        if (this.getPositionMotion() === "direct")
            this.root.position.copy(this.targetPosition);
        this.currentIndex = Number.isFinite(target.index) ? Math.round(Number(target.index)) : this.currentIndex;
        this.targetScale.set(THREE.MathUtils.clamp(Number(target.width ?? this.targetScale.x), 0.18, 2.2), THREE.MathUtils.clamp(Number(target.height ?? this.targetScale.y), 0.12, 1.6));
        this.opacityTarget = THREE.MathUtils.clamp(Number(target.opacity ?? 1), 0, 1);
        this.visibleTarget = target.visible ?? true;
    }
    getFloorAnchor(out = new THREE.Vector3()) {
        return out.copy(this.floorAnchor);
    }
    getVisualPosition(out = new THREE.Vector3()) {
        return out.copy(this.root.position);
    }
    getIndex() {
        return this.currentIndex;
    }
    getMode() {
        return this.currentMode;
    }
    getPositionMotion(mode = this.currentMode) {
        return mode === "rail" ? this.railPositionMotion : this.gridPositionMotion;
    }
    hasVisibleTarget() {
        return this.visibleTarget && this.opacityTarget > 0.001;
    }
    isAtTarget(positionEpsilon = 0.004, scaleEpsilon = 0.004, opacityEpsilon = 0.01) {
        const targetOpacity = this.visibleTarget ? this.opacityTarget : 0;
        return this.root.position.distanceTo(this.targetPosition) <= positionEpsilon
            && this.currentScale.distanceTo(this.targetScale) <= scaleEpsilon
            && Math.abs(this.currentOpacity - targetOpacity) <= opacityEpsilon;
    }
    syncFollowerPosition(object, yOffset = 0) {
        if (!object)
            return;
        object.position.set(this.floorAnchor.x, this.floorAnchor.y + yOffset, this.floorAnchor.z);
    }
    update(dt) {
        const frameDt = THREE.MathUtils.clamp(dt, 1 / 240, 0.1);
        if (this.getPositionMotion() === "direct") {
            // PASS69.339: rail mode owns a canonical fixed floor anchor. Direct
            // position motion means index commits and presenter wake-ups cannot
            // consume residual XYZ damping error or subtly walk the spotlight.
            this.root.position.copy(this.targetPosition);
        }
        else {
            this.root.position.x = THREE.MathUtils.damp(this.root.position.x, this.targetPosition.x, this.damping, frameDt);
            this.root.position.y = THREE.MathUtils.damp(this.root.position.y, this.targetPosition.y, this.damping, frameDt);
            this.root.position.z = THREE.MathUtils.damp(this.root.position.z, this.targetPosition.z, this.damping, frameDt);
        }
        this.currentScale.x = THREE.MathUtils.damp(this.currentScale.x, this.targetScale.x, this.scaleDamping, frameDt);
        this.currentScale.y = THREE.MathUtils.damp(this.currentScale.y, this.targetScale.y, this.scaleDamping, frameDt);
        this.currentOpacity = THREE.MathUtils.damp(this.currentOpacity, this.visibleTarget ? this.opacityTarget : 0, this.opacityDamping, frameDt);
        this.pulseTime += frameDt;
        const modePulse = this.currentMode === "grid" ? 0.06 : 0.03;
        const pulse = 1 + (Math.sin(this.pulseTime * (this.currentMode === "grid" ? 6.8 : 3.8)) * modePulse);
        this.halo.scale.set(this.currentScale.x * 1.15 * pulse, this.currentScale.y * 1.28 * pulse, 1);
        this.ring.scale.set(this.currentScale.x * 0.94 * pulse, this.currentScale.y * 1.04 * pulse, 1);
        this.core.scale.set(this.currentScale.x * 0.52 * pulse, this.currentScale.y * 0.56 * pulse, 1);
        this.haloMat.opacity = this.currentOpacity * 0.48;
        this.ringMat.opacity = this.currentOpacity * 0.82;
        this.coreMat.opacity = this.currentOpacity * 0.26;
        this.root.visible = this.currentOpacity > 0.002 || this.visibleTarget;
    }
    dispose() {
        this.root.remove(this.halo, this.ring, this.core);
        this.halo.geometry.dispose();
        this.ring.geometry.dispose();
        this.core.geometry.dispose();
        this.haloMat.dispose();
        this.ringMat.dispose();
        this.coreMat.dispose();
        this.haloTexture.dispose();
        this.ringTexture.dispose();
        this.coreTexture.dispose();
    }
}
