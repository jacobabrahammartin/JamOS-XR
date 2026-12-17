import * as THREE from "three";
function resolveOptions(options = {}) {
    return {
        text: options.text ?? "",
        width: options.width ?? 0.5,
        height: options.height ?? 0.18,
        fontSize: options.fontSize ?? 28,
        paddingPx: options.paddingPx ?? 24,
        align: options.align ?? "center",
        color: options.color ?? "#eafcff",
        background: options.background ?? "transparent",
        resolutionScale: options.resolutionScale ?? 1.5,
        lineHeightMultiplier: options.lineHeightMultiplier ?? 1.15,
    };
}
function pixelSize(options) {
    return {
        width: Math.max(64, Math.ceil(options.width * 900 * options.resolutionScale)),
        height: Math.max(32, Math.ceil(options.height * 900 * options.resolutionScale)),
    };
}
function drawTextToCanvas(canvas, options) {
    const { width: pxW, height: pxH } = pixelSize(options);
    if (canvas.width !== pxW)
        canvas.width = pxW;
    if (canvas.height !== pxH)
        canvas.height = pxH;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, pxW, pxH);
    if (options.background && options.background !== "transparent") {
        ctx.fillStyle = options.background;
        ctx.fillRect(0, 0, pxW, pxH);
    }
    ctx.fillStyle = options.color;
    ctx.textAlign = options.align;
    ctx.textBaseline = "top";
    ctx.font = `700 ${Math.max(8, options.fontSize * options.resolutionScale)}px Inter, system-ui, sans-serif`;
    ctx.shadowColor = "rgba(91, 220, 255, 0.42)";
    ctx.shadowBlur = Math.max(2, options.fontSize * options.resolutionScale * 0.055);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    const pad = options.paddingPx * options.resolutionScale;
    const lineHeight = Math.max(10, options.fontSize * options.lineHeightMultiplier * options.resolutionScale);
    const maxWidth = Math.max(8, pxW - pad * 2);
    const x = options.align === "center" ? pxW * 0.5 : options.align === "right" ? pxW - pad : pad;
    let y = pad;
    const paragraphs = String(options.text ?? "").split(/\n/);
    for (const paragraph of paragraphs) {
        const words = paragraph.split(/\s+/).filter(Boolean);
        if (!words.length) {
            y += lineHeight;
            continue;
        }
        let line = "";
        for (const word of words) {
            const test = line ? `${line} ${word}` : word;
            if (ctx.measureText(test).width > maxWidth && line) {
                ctx.fillText(line, x, y, maxWidth);
                y += lineHeight;
                line = word;
            }
            else {
                line = test;
            }
            if (y > pxH - lineHeight)
                break;
        }
        if (y <= pxH - lineHeight) {
            ctx.fillText(line, x, y, maxWidth);
            y += lineHeight;
        }
        if (y > pxH - lineHeight)
            break;
    }
}
function makeTextMaterial(texture) {
    const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 1,
        alphaTest: 0.015,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
        toneMapped: false,
    });
    material.needsUpdate = true;
    return material;
}
export class XRText {
    mesh;
    options;
    canvas;
    texture;
    lastGeometryWidth = 0;
    lastGeometryHeight = 0;
    lastSignature = "";
    constructor(options = {}) {
        this.options = resolveOptions(options);
        this.canvas = document.createElement("canvas");
        drawTextToCanvas(this.canvas, this.options);
        this.texture = new THREE.CanvasTexture(this.canvas);
        this.texture.colorSpace = THREE.SRGBColorSpace;
        this.texture.generateMipmaps = false;
        this.texture.minFilter = THREE.LinearFilter;
        this.texture.magFilter = THREE.LinearFilter;
        this.texture.needsUpdate = true;
        this.lastGeometryWidth = this.options.width;
        this.lastGeometryHeight = this.options.height;
        this.lastSignature = this.makeSignature(this.options);
        this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.options.width, this.options.height), makeTextMaterial(this.texture));
        this.mesh.name = "XRText";
        this.mesh.renderOrder = 20000;
        this.mesh.frustumCulled = false;
    }
    makeSignature(options) {
        return [
            options.text,
            options.width,
            options.height,
            options.fontSize,
            options.paddingPx,
            options.align,
            options.color,
            options.background,
            options.resolutionScale,
            options.lineHeightMultiplier,
        ].join("\u001f");
    }
    setOptions(options) {
        const next = { ...this.options, ...options };
        const signature = this.makeSignature(next);
        if (signature === this.lastSignature)
            return;
        const geometryChanged = next.width !== this.lastGeometryWidth || next.height !== this.lastGeometryHeight;
        this.options = next;
        if (geometryChanged) {
            this.mesh.geometry.dispose();
            this.mesh.geometry = new THREE.PlaneGeometry(this.options.width, this.options.height);
            this.lastGeometryWidth = this.options.width;
            this.lastGeometryHeight = this.options.height;
        }
        drawTextToCanvas(this.canvas, this.options);
        this.texture.needsUpdate = true;
        this.lastSignature = signature;
        this.mesh.material.map = this.texture;
        this.mesh.material.opacity = 1;
        this.mesh.material.transparent = true;
        this.mesh.material.alphaTest = 0.015;
        this.mesh.material.depthWrite = false;
        this.mesh.material.depthTest = false;
        this.mesh.material.toneMapped = false;
        this.mesh.material.needsUpdate = true;
        this.mesh.renderOrder = 20000;
        this.mesh.frustumCulled = false;
    }
    dispose() {
        this.mesh.geometry.dispose();
        this.texture.dispose();
        this.mesh.material.dispose();
    }
}
