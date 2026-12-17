import * as THREE from "three";
/**
 * XR-native, texture-backed replacement for the old RTT billboard.
 *
 * This class intentionally does not allocate a WebGLRenderTarget, does not own an
 * offscreen scene/camera, and does not perform a second render pass. It is a
 * passive horizon/background carrier for already-loaded box-art/backdrop
 * textures supplied by semantic/runtime box-art state, not by the web backdrop material.
 */
export class XRBoxArtHorizonBackdrop {
    plane;
    material;
    baseHeight;
    activeTexture = null;
    activeOpacity = 0;
    constructor(opts = {}) {
        this.baseHeight = Math.max(1.25, Number.isFinite(opts.height) ? Number(opts.height) : 4.5);
        const distance = Math.max(4, Number.isFinite(opts.distance) ? Number(opts.distance) : 12);
        this.material = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0,
            // This is a true rear/background layer. Keep depth writes off so it does not occlude
            // foreground XR visuals, but keep depth testing on so it cannot late-composite over
            // SkillsBackdropSystem / SectionVisualsSystem and dim them.
            depthWrite: false,
            depthTest: true,
            toneMapped: false,
            side: THREE.DoubleSide,
        });
        this.plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.material);
        this.plane.name = "XRBoxArtHorizonBackdropPlane";
        this.plane.position.set(0, 1.8, -distance);
        this.plane.scale.set(7.5, this.baseHeight, 1);
        // Render before section/skills visuals. XRBillboardLayer preserves this value.
        this.plane.renderOrder = Number.isFinite(opts.renderOrder) ? Number(opts.renderOrder) : -900;
        this.plane.frustumCulled = false;
        this.plane.visible = false;
        this.plane.raycast = () => null;
    }
    setWorldPlacement(y, zDistance) {
        this.plane.position.y = Number.isFinite(y) ? y : 1.8;
        this.plane.position.z = -Math.abs(Number.isFinite(zDistance) ? zDistance : 12);
    }
    setPlaneAspect(aspect, height = this.baseHeight) {
        const safeAspect = Math.max(0.25, Number.isFinite(aspect) ? aspect : 1);
        const safeHeight = Math.max(1.25, Number.isFinite(height) ? height : this.baseHeight);
        this.plane.scale.set(safeAspect * safeHeight, safeHeight, 1);
    }
    setDisplayTexture(texture, opacity = 1) {
        const nextTexture = texture ?? null;
        const nextOpacity = THREE.MathUtils.clamp(Number.isFinite(opacity) ? opacity : 1, 0, 1);
        if (this.activeTexture !== nextTexture) {
            this.activeTexture = nextTexture;
            this.material.map = nextTexture;
            this.material.needsUpdate = true;
        }
        if (Math.abs(this.activeOpacity - nextOpacity) > 1e-4) {
            this.activeOpacity = nextOpacity;
            this.material.opacity = nextOpacity;
        }
    }
    update(_dt) {
        // Direct texture carrier only. No RTT scene/camera/render-target update.
    }
    dispose() {
        this.plane.geometry.dispose();
        this.material.dispose();
    }
}
