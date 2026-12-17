// @ts-nocheck
import * as THREE from "../three.js";
export class WorldButton extends THREE.Group {
    constructor(label, subtitle = "", width = 0.42, height = 0.14) {
        super();
        this.hovered = false;
        this.pressed = false;
        this.enabled = true;
        this.presentationOpacity = 1;
        this.presentationScale = 1;
        this.presentationEmphasis = 1;
        this.targetScale = new THREE.Vector3(1, 1, 1);
        this.label = label;
        this.subtitle = subtitle;
        this.name = `WorldButton_${label.replace(/\s+/g, "_")}`;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 0.025, height + 0.025, 0.025), new THREE.MeshBasicMaterial({ color: 0x5b25ff, transparent: true, opacity: 0.8, depthTest: true }));
        this.frameMaterial = frame.material;
        frame.position.z = 0;
        this.add(frame);
        this.canvas = document.createElement("canvas");
        this.canvas.width = 768;
        this.canvas.height = 256;
        const context = this.canvas.getContext("2d");
        if (!context)
            throw new Error("2D canvas is unavailable");
        this.context = context;
        this.texture = new THREE.CanvasTexture(this.canvas);
        this.texture.colorSpace = THREE.SRGBColorSpace;
        this.faceMaterial = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false, depthTest: true });
        const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), this.faceMaterial);
        face.position.z = 0.014;
        this.add(face);
        this.hitTarget = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.05, height + 0.05), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, depthTest: true, side: THREE.DoubleSide }));
        this.hitTarget.position.z = 0.028;
        this.add(this.hitTarget);
        this.redraw();
    }
    setText(label, subtitle = this.subtitle) {
        if (label === this.label && subtitle === this.subtitle)
            return;
        this.label = label;
        this.subtitle = subtitle;
        this.redraw();
    }
    setHover(value) {
        this.hovered = value;
    }
    setPressed(value) {
        this.pressed = value;
    }
    setEnabled(value) {
        this.enabled = value;
        this.hitTarget.visible = value && this.presentationOpacity >= 0.25;
        this.redraw();
    }
    setPresentation(opacity, scale, emphasis) {
        this.presentationOpacity = THREE.MathUtils.clamp(opacity, 0, 1);
        this.presentationScale = Math.max(0.01, scale);
        this.presentationEmphasis = THREE.MathUtils.clamp(emphasis, 0, 1);
        this.visible = this.presentationOpacity > 0.004;
        this.hitTarget.visible = this.enabled && this.presentationOpacity >= 0.25;
    }
    update(elapsedSeconds) {
        const interactionScale = this.pressed ? 0.94 : this.hovered ? 1.06 : 1;
        const target = interactionScale * this.presentationScale;
        this.targetScale.setScalar(target);
        this.scale.lerp(this.targetScale, 0.25);
        const hue = (elapsedSeconds * 0.06 + (this.hovered ? 0.1 : 0)) % 1;
        const lightness = this.enabled ? (0.44 + this.presentationEmphasis * 0.12 + (this.hovered ? 0.08 : 0)) : 0.16;
        this.frameMaterial.color.setHSL(hue, 0.9, lightness);
        this.frameMaterial.opacity = (this.enabled ? 0.82 : 0.3) * this.presentationOpacity;
        this.faceMaterial.opacity = this.presentationOpacity;
    }
    dispose() {
        var _a;
        this.texture.dispose();
        this.traverse((object) => {
            if (!(object instanceof THREE.Mesh))
                return;
            object.geometry.dispose();
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            for (const material of materials)
                material.dispose();
        });
        (_a = this.parent) === null || _a === void 0 ? void 0 : _a.remove(this);
    }
    redraw() {
        const ctx = this.context;
        const width = this.canvas.width;
        const height = this.canvas.height;
        ctx.clearRect(0, 0, width, height);
        const gradient = ctx.createLinearGradient(0, 0, width, height);
        gradient.addColorStop(0, this.enabled ? "rgba(22,8,55,.97)" : "rgba(20,20,24,.78)");
        gradient.addColorStop(1, this.enabled ? "rgba(0,27,42,.94)" : "rgba(10,10,12,.78)");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = this.enabled ? "#ffffff" : "rgba(255,255,255,.35)";
        ctx.shadowColor = this.enabled ? "#38eaff" : "transparent";
        ctx.shadowBlur = this.enabled ? 18 : 0;
        ctx.font = "900 70px system-ui, sans-serif";
        ctx.fillText(this.label, width / 2, this.subtitle ? 98 : 128);
        if (this.subtitle) {
            ctx.shadowBlur = 6;
            ctx.fillStyle = this.enabled ? "#9ffaff" : "rgba(255,255,255,.25)";
            ctx.font = "700 30px ui-monospace, monospace";
            ctx.fillText(this.subtitle, width / 2, 178);
        }
        this.texture.needsUpdate = true;
    }
}
