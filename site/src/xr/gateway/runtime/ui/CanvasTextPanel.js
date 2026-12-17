// @ts-nocheck
import * as THREE from "../three.js";
export class CanvasTextPanel extends THREE.Group {
    constructor(widthMeters, heightMeters, pixelWidth = 1280, pixelHeight = 720) {
        super();
        this.canvas = document.createElement("canvas");
        this.canvas.width = pixelWidth;
        this.canvas.height = pixelHeight;
        const context = this.canvas.getContext("2d");
        if (!context)
            throw new Error("2D canvas is unavailable");
        this.context = context;
        this.texture = new THREE.CanvasTexture(this.canvas);
        this.texture.colorSpace = THREE.SRGBColorSpace;
        const material = new THREE.MeshBasicMaterial({
            map: this.texture,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        this.add(new THREE.Mesh(new THREE.PlaneGeometry(widthMeters, heightMeters), material));
    }
    draw(lines, accent = "#56f4ff") {
        const { width, height } = this.canvas;
        const ctx = this.context;
        ctx.clearRect(0, 0, width, height);
        const gradient = ctx.createLinearGradient(0, 0, width, height);
        gradient.addColorStop(0, "rgba(8,3,24,0.95)");
        gradient.addColorStop(1, "rgba(0,12,20,0.90)");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 5;
        ctx.strokeRect(5, 5, width - 10, height - 10);
        const lineHeight = Math.max(38, Math.floor((height - 55) / Math.max(lines.length, 1)));
        const fontSize = Math.min(34, Math.max(22, lineHeight - 10));
        ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.textBaseline = "top";
        lines.forEach((line, index) => {
            ctx.fillStyle = index === 0 ? accent : "rgba(255,255,255,0.84)";
            ctx.fillText(line, 34, 24 + index * lineHeight);
        });
        this.texture.needsUpdate = true;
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
}
