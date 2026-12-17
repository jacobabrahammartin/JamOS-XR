import * as THREE from "three";
import { MaskCard } from "./MaskCard.js";
import { createGlowRing, createRingMesh, disposeObjectTree } from "./XRSpatialUIPrimitives.js";
const DEFAULT_OPTIONS = {
    hitDepth: 0.05,
    glowColor: 0x3ed9ff,
    frameColor: 0x8cefff,
    frameThickness: 0.016,
    frameGap: 0.01,
    glowThickness: 0.03,
    renderOrder: 540,
    interactive: true,
};
export class MaskCardSpatial extends THREE.Group {
    card;
    frame;
    glow;
    hit;
    options;
    hover = 0;
    pressed = 0;
    focused = 0;
    disabled = false;
    constructor(options = {}) {
        super();
        this.name = "MaskCardSpatial";
        const width = options.width ?? 0.44;
        const height = options.height ?? 0.275;
        const radius = options.radius ?? 0.055;
        this.options = {
            width,
            height,
            radius,
            color: options.color ?? "#07192d",
            opacity: options.opacity ?? 0.14,
            roughness: options.roughness ?? 0.18,
            metalness: options.metalness ?? 0.02,
            borderWidth: options.borderWidth ?? 0.014,
            borderColor: options.borderColor ?? "#9deeff",
            hitDepth: options.hitDepth ?? DEFAULT_OPTIONS.hitDepth,
            glowColor: options.glowColor ?? DEFAULT_OPTIONS.glowColor,
            frameColor: options.frameColor ?? DEFAULT_OPTIONS.frameColor,
            frameThickness: options.frameThickness ?? DEFAULT_OPTIONS.frameThickness,
            frameGap: options.frameGap ?? DEFAULT_OPTIONS.frameGap,
            glowThickness: options.glowThickness ?? DEFAULT_OPTIONS.glowThickness,
            renderOrder: options.renderOrder ?? DEFAULT_OPTIONS.renderOrder,
            interactive: options.interactive ?? DEFAULT_OPTIONS.interactive,
        };
        this.card = new MaskCard(this.options);
        this.frame = createRingMesh({
            outerWidth: width + this.options.frameGap * 2 + this.options.frameThickness * 2,
            outerHeight: height + this.options.frameGap * 2 + this.options.frameThickness * 2,
            outerRadius: radius + this.options.frameGap + this.options.frameThickness,
            thickness: this.options.frameThickness,
            depth: 0.008,
            color: this.options.frameColor,
            opacity: 0.96,
            emissiveIntensity: 1.6,
        });
        this.frame.position.z = 0.01;
        this.glow = createGlowRing({
            outerWidth: width + this.options.frameGap * 2 + this.options.glowThickness,
            outerHeight: height + this.options.frameGap * 2 + this.options.glowThickness,
            outerRadius: radius + this.options.frameGap + this.options.glowThickness * 0.5,
            thickness: this.options.glowThickness,
            color: this.options.glowColor,
            opacity: 0.18,
            depth: 0.0015,
        });
        this.glow.position.z = -0.005;
        this.hit = new THREE.Mesh(new THREE.BoxGeometry(width, height, this.options.hitDepth), new THREE.MeshBasicMaterial({ visible: false }));
        this.hit.userData.kind = "card";
        this.hit.visible = this.options.interactive;
        this.add(this.glow, this.card, this.frame, this.hit);
        this.applyRenderOrder(this.options.renderOrder);
        this.applyVisualState();
    }
    setHover(weight) {
        this.hover = THREE.MathUtils.clamp(weight, 0, 1);
        this.applyVisualState();
    }
    setPressed(weight) {
        this.pressed = THREE.MathUtils.clamp(weight, 0, 1);
        this.applyVisualState();
    }
    setFocused(weight) {
        this.focused = THREE.MathUtils.clamp(weight, 0, 1);
        this.applyVisualState();
    }
    setDisabled(disabled) {
        this.disabled = disabled;
        this.applyVisualState();
    }
    update(dt) {
        this.card.update(dt);
        this.updateWorldHit();
    }
    updateWorldHit() {
        this.updateWorldMatrix(true, false);
        this.hit.position.copy(this.getWorldPosition(new THREE.Vector3()));
        this.hit.quaternion.copy(this.getWorldQuaternion(new THREE.Quaternion()));
        this.hit.scale.copy(this.getWorldScale(new THREE.Vector3()));
    }
    intersect(raycaster) {
        if (!this.options.interactive || !this.hit.visible)
            return { kind: "none", object: null };
        const hit = raycaster.intersectObject(this.hit, false)[0];
        return hit ? { kind: "card", object: hit.object } : { kind: "none", object: null };
    }
    dispose() {
        disposeObjectTree(this);
    }
    applyRenderOrder(order) {
        this.traverse((obj) => {
            const maybeMesh = obj;
            if (!maybeMesh.material)
                return;
            maybeMesh.renderOrder = order;
            const materials = Array.isArray(maybeMesh.material) ? maybeMesh.material : [maybeMesh.material];
            for (const material of materials) {
                const maybeDepth = material;
                maybeDepth.depthWrite = false;
                maybeDepth.depthTest = true;
            }
        });
    }
    applyVisualState() {
        const hover = this.disabled ? 0 : this.hover;
        const pressed = this.disabled ? 0 : this.pressed;
        const focused = this.disabled ? 0 : this.focused;
        const frameMaterial = this.frame.material;
        const glowMaterial = this.glow.material;
        const cardMaterial = this.card.material;
        const scale = 1 + hover * 0.03 + focused * 0.05 - pressed * 0.018;
        this.scale.setScalar(scale);
        this.position.z = pressed * -0.004;
        frameMaterial.emissiveIntensity = 1.6 + hover * 0.9 + focused * 1.2 + pressed * 0.2;
        glowMaterial.opacity = 0.18 + hover * 0.16 + focused * 0.2 + pressed * 0.05;
        cardMaterial.opacity = this.options.opacity + hover * 0.05 + focused * 0.04 - pressed * 0.04;
        cardMaterial.transmission = 1.0;
        cardMaterial.roughness = THREE.MathUtils.lerp(this.options.roughness, Math.max(0.04, this.options.roughness - 0.08), hover * 0.5 + focused * 0.5);
        if (this.disabled) {
            frameMaterial.emissiveIntensity *= 0.3;
            glowMaterial.opacity *= 0.2;
            cardMaterial.opacity *= 0.45;
        }
    }
}
