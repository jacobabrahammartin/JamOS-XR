import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
const DEFAULT_TEXT_STYLE = {
    background: "rgba(0,0,0,0)",
    borderColor: "rgba(0,0,0,0)",
    borderWidth: 0,
    textColor: "#dff8ff",
    fontFamily: "Arial, Helvetica, sans-serif",
    fontSizePx: 56,
    fontWeight: "700",
    paddingPx: 40,
    lineHeightPx: 64,
    radiusPx: 26,
    align: "center",
    verticalAlign: "middle",
    shadowColor: "rgba(0, 220, 255, 0.3)",
    shadowBlurPx: 18,
    maxLines: 6,
    opacity: 1,
};
const TMP_VEC3_0 = new THREE.Vector3();
const TMP_VEC3_1 = new THREE.Vector3();
const TMP_QUAT_0 = new THREE.Quaternion();
function createCanvas(width, height) {
    const offscreenCtor = globalThis.OffscreenCanvas;
    const canvas = offscreenCtor ? new offscreenCtor(width, height) : Object.assign(document.createElement("canvas"), { width, height });
    const ctx = canvas.getContext("2d");
    if (!ctx)
        throw new Error("Failed to acquire 2D context for XRSpatialUIPrimitives canvas.");
    return { canvas, ctx: ctx };
}
function drawRoundedRectPath(ctx, x, y, w, h, r) {
    const radius = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}
function makeTextStyleKey(style) {
    return [
        style.background,
        style.borderColor,
        style.borderWidth,
        style.textColor,
        style.fontFamily,
        style.fontSizePx,
        style.fontWeight,
        style.paddingPx,
        style.lineHeightPx,
        style.radiusPx,
        style.align,
        style.verticalAlign,
        style.shadowColor,
        style.shadowBlurPx,
        style.maxLines,
        style.opacity,
    ].join("|");
}
function wrapLines(ctx, text, maxWidth, style) {
    const hardLines = String(text ?? "").split(/\n/g);
    const lines = [];
    for (const hardLine of hardLines) {
        const words = hardLine.split(/\s+/g).filter(Boolean);
        if (!words.length) {
            lines.push("");
            continue;
        }
        let current = words[0];
        for (let i = 1; i < words.length; i += 1) {
            const candidate = `${current} ${words[i]}`;
            if (ctx.measureText(candidate).width <= maxWidth) {
                current = candidate;
            }
            else {
                lines.push(current);
                current = words[i];
            }
        }
        lines.push(current);
    }
    if (lines.length > style.maxLines) {
        const trimmed = lines.slice(0, style.maxLines);
        const last = trimmed[trimmed.length - 1] ?? "";
        trimmed[trimmed.length - 1] = last.length > 1 ? `${last.replace(/[\s.]+$/g, "")}…` : "…";
        return trimmed;
    }
    return lines;
}
export function createTextPlane(text, worldWidth, worldHeight, style = {}) {
    const mergedStyle = { ...DEFAULT_TEXT_STYLE, ...style };
    const { canvas, ctx } = createCanvas(1024, 512);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        opacity: mergedStyle.opacity,
        side: THREE.DoubleSide,
    });
    const geometry = new THREE.PlaneGeometry(worldWidth, worldHeight, 1, 1);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    let hasDrawnText = false;
    let lastTextValue = "";
    let lastStyleKey = "";
    const redraw = (value, override) => {
        const nextValue = String(value ?? "");
        const s = { ...mergedStyle, ...(override ?? {}) };
        const styleKey = makeTextStyleKey(s);
        if (hasDrawnText && nextValue === lastTextValue && styleKey === lastStyleKey)
            return;
        hasDrawnText = true;
        lastTextValue = nextValue;
        lastStyleKey = styleKey;
        mergedStyle.background = s.background;
        mergedStyle.borderColor = s.borderColor;
        mergedStyle.borderWidth = s.borderWidth;
        mergedStyle.textColor = s.textColor;
        mergedStyle.fontFamily = s.fontFamily;
        mergedStyle.fontSizePx = s.fontSizePx;
        mergedStyle.fontWeight = s.fontWeight;
        mergedStyle.paddingPx = s.paddingPx;
        mergedStyle.lineHeightPx = s.lineHeightPx;
        mergedStyle.radiusPx = s.radiusPx;
        mergedStyle.align = s.align;
        mergedStyle.verticalAlign = s.verticalAlign;
        mergedStyle.shadowColor = s.shadowColor;
        mergedStyle.shadowBlurPx = s.shadowBlurPx;
        mergedStyle.maxLines = s.maxLines;
        mergedStyle.opacity = s.opacity;
        const width = canvas.width ?? canvas.width;
        const height = canvas.height ?? canvas.height;
        ctx.clearRect(0, 0, width, height);
        if (s.background !== "rgba(0,0,0,0)") {
            drawRoundedRectPath(ctx, 0, 0, width, height, s.radiusPx);
            ctx.fillStyle = s.background;
            ctx.fill();
        }
        if (s.borderWidth > 0 && s.borderColor !== "rgba(0,0,0,0)") {
            drawRoundedRectPath(ctx, s.borderWidth * 0.5, s.borderWidth * 0.5, width - s.borderWidth, height - s.borderWidth, Math.max(0, s.radiusPx - s.borderWidth * 0.5));
            ctx.lineWidth = s.borderWidth;
            ctx.strokeStyle = s.borderColor;
            ctx.stroke();
        }
        ctx.font = `${s.fontWeight} ${s.fontSizePx}px ${s.fontFamily}`;
        ctx.textAlign = s.align;
        ctx.textBaseline = s.verticalAlign === "middle" ? "middle" : "top";
        ctx.fillStyle = s.textColor;
        ctx.shadowColor = s.shadowColor;
        ctx.shadowBlur = s.shadowBlurPx;
        const maxTextWidth = Math.max(1, width - s.paddingPx * 2);
        const lines = wrapLines(ctx, nextValue, maxTextWidth, s);
        const totalHeight = lines.length * s.lineHeightPx;
        const startY = s.verticalAlign === "middle"
            ? (height * 0.5) - (totalHeight * 0.5) + (s.lineHeightPx * 0.5)
            : s.paddingPx;
        const x = s.align === "left" ? s.paddingPx : s.align === "right" ? width - s.paddingPx : width * 0.5;
        for (let i = 0; i < lines.length; i += 1) {
            const y = s.verticalAlign === "middle"
                ? startY + i * s.lineHeightPx
                : startY + i * s.lineHeightPx;
            ctx.fillText(lines[i], x, y);
        }
        material.opacity = s.opacity;
        texture.needsUpdate = true;
    };
    redraw(text);
    return {
        mesh,
        material,
        texture,
        update: redraw,
        setWorldSize: (width, height) => {
            mesh.geometry.dispose();
            mesh.geometry = new THREE.PlaneGeometry(width, height ?? width * 0.25, 1, 1);
        },
        dispose: () => {
            mesh.geometry.dispose();
            material.dispose();
            texture.dispose();
        },
    };
}
export function createRoundedRectShape(width, height, radius) {
    const hw = width * 0.5;
    const hh = height * 0.5;
    const r = Math.min(radius, hw, hh);
    const shape = new THREE.Shape();
    shape.moveTo(-hw + r, -hh);
    shape.lineTo(hw - r, -hh);
    shape.absarc(hw - r, -hh + r, r, -Math.PI * 0.5, 0, false);
    shape.lineTo(hw, hh - r);
    shape.absarc(hw - r, hh - r, r, 0, Math.PI * 0.5, false);
    shape.lineTo(-hw + r, hh);
    shape.absarc(-hw + r, hh - r, r, Math.PI * 0.5, Math.PI, false);
    shape.lineTo(-hw, -hh + r);
    shape.absarc(-hw + r, -hh + r, r, Math.PI, Math.PI * 1.5, false);
    shape.closePath();
    return shape;
}
export function createRingShape(outerWidth, outerHeight, outerRadius, innerWidth, innerHeight, innerRadius) {
    const outer = createRoundedRectShape(outerWidth, outerHeight, outerRadius);
    const hole = createRoundedRectShape(innerWidth, innerHeight, innerRadius);
    outer.holes.push(new THREE.Path(hole.getPoints(64).reverse()));
    return outer;
}
export function extrudeShape(shape, depth, curveSegments = 18) {
    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: false,
        curveSegments,
        steps: 1,
    });
    geometry.translate(0, 0, -depth * 0.5);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    geometry.computeVertexNormals();
    return geometry;
}
export function createGlassPanel(width, height, depth, radius, color, _emissive, opacity = 0.14) {
    const geometry = new RoundedBoxGeometry(width, height, depth, 8, radius);
    const material = new THREE.MeshBasicMaterial({
        color,
        transparent: opacity < 0.999,
        opacity,
        depthTest: true,
        depthWrite: opacity >= 0.999,
        side: THREE.FrontSide,
        toneMapped: false,
        fog: false,
    });
    material.userData.jamosXRMaterialAuthority = 'unlit-ui-primitive';
    return new THREE.Mesh(geometry, material);
}
export function createRingMesh(options) {
    const innerWidth = Math.max(0.001, options.outerWidth - options.thickness * 2);
    const innerHeight = Math.max(0.001, options.outerHeight - options.thickness * 2);
    const innerRadius = Math.max(0.001, options.outerRadius - options.thickness);
    const geometry = extrudeShape(createRingShape(options.outerWidth, options.outerHeight, options.outerRadius, innerWidth, innerHeight, innerRadius), options.depth, 18);
    const color = new THREE.Color(options.color);
    return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        color,
        transparent: (options.opacity ?? 0.96) < 0.999,
        opacity: options.opacity ?? 0.96,
        depthTest: true,
        depthWrite: (options.opacity ?? 0.96) >= 0.999,
        side: THREE.FrontSide,
        toneMapped: false,
        fog: false,
    }));
}
export function createGlowRing(options) {
    const innerWidth = Math.max(0.001, options.outerWidth - options.thickness * 2);
    const innerHeight = Math.max(0.001, options.outerHeight - options.thickness * 2);
    const innerRadius = Math.max(0.001, options.outerRadius - options.thickness);
    const geometry = extrudeShape(createRingShape(options.outerWidth, options.outerHeight, options.outerRadius, innerWidth, innerHeight, innerRadius), options.depth ?? 0.0015, 16);
    return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        color: options.color,
        transparent: true,
        opacity: options.opacity ?? 0.18,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
    }));
}
export function createButton(options) {
    const root = new THREE.Group();
    const width = options.width;
    const height = options.height;
    const depth = options.depth ?? 0.016;
    const radius = options.radius ?? Math.min(width, height) * 0.34;
    const plateColor = new THREE.Color(options.plateColor ?? 0x02213e);
    const emissiveColor = new THREE.Color(options.emissiveColor ?? 0x74dfff);
    const glowColor = new THREE.Color(options.glowColor ?? emissiveColor);
    const plate = createGlassPanel(width, height, depth, radius, plateColor, emissiveColor, options.plateOpacity ?? 0.22);
    const ring = createRingMesh({
        outerWidth: width + 0.01,
        outerHeight: height + 0.01,
        outerRadius: radius + 0.005,
        thickness: 0.01,
        depth: 0.005,
        color: emissiveColor,
        opacity: 0.94,
        emissiveIntensity: 1.7,
    });
    ring.position.z = depth * 0.15;
    const glow = createGlowRing({
        outerWidth: width + 0.028,
        outerHeight: height + 0.028,
        outerRadius: radius + 0.014,
        thickness: 0.024,
        color: glowColor,
        opacity: 0.16,
    });
    glow.position.z = -0.003;
    const label = createTextPlane(options.label, width * (options.labelScale ?? 0.82), height * 0.72, {
        fontSizePx: 64,
        textColor: "#effdff",
        shadowColor: "rgba(100, 220, 255, 0.35)",
        shadowBlurPx: 14,
        ...(options.textStyle ?? {}),
    });
    label.mesh.position.z = depth * 0.65;
    const hit = new THREE.Mesh(new THREE.BoxGeometry(width, height, options.hitDepth ?? Math.max(0.03, depth * 4)), new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData.kind = "button";
    root.add(glow, plate, ring, label.mesh, hit);
    const state = {
        hover: 0,
        pressed: 0,
        disabled: false,
    };
    let currentText = options.label;
    const updateVisual = () => {
        const plateMat = plate.material;
        const ringMat = ring.material;
        const glowMat = glow.material;
        const hover = state.disabled ? 0 : state.hover;
        const pressed = state.disabled ? 0 : state.pressed;
        const scale = 1 + hover * 0.03 - pressed * 0.02;
        root.scale.setScalar(scale);
        plate.position.z = pressed * -0.004;
        label.mesh.position.z = depth * 0.65 + hover * 0.002 - pressed * 0.003;
        plateMat.opacity = (options.plateOpacity ?? 0.22) + hover * 0.08 - pressed * 0.04;
        ringMat.opacity = 0.94 + hover * 0.04 - pressed * 0.02;
        ringMat.color.copy(emissiveColor).multiplyScalar(1 + hover * 0.12 + pressed * 0.04);
        glowMat.opacity = 0.16 + hover * 0.18 + pressed * 0.08;
        if (state.disabled) {
            plateMat.opacity *= 0.45;
            ringMat.opacity *= 0.3;
            glowMat.opacity *= 0.2;
        }
    };
    updateVisual();
    return {
        root,
        hit,
        plate,
        ring,
        glow,
        label,
        state,
        setText: (text) => {
            const next = String(text ?? "");
            if (next === currentText)
                return;
            currentText = next;
            label.update(next);
        },
        setHover: (weight) => {
            const next = THREE.MathUtils.clamp(weight, 0, 1);
            if (Math.abs(next - state.hover) < 1e-5)
                return;
            state.hover = next;
            updateVisual();
        },
        setPressed: (weight) => {
            const next = THREE.MathUtils.clamp(weight, 0, 1);
            if (Math.abs(next - state.pressed) < 1e-5)
                return;
            state.pressed = next;
            updateVisual();
        },
        setDisabled: (disabled) => {
            if (state.disabled === disabled)
                return;
            state.disabled = disabled;
            updateVisual();
        },
        updateWorldHit: () => {
            root.updateWorldMatrix(true, false);
            hit.position.copy(root.getWorldPosition(TMP_VEC3_0));
            hit.quaternion.copy(root.getWorldQuaternion(TMP_QUAT_0));
            hit.scale.copy(root.getWorldScale(TMP_VEC3_1));
        },
        dispose: () => {
            disposeObjectTree(root);
            label.dispose();
        },
    };
}
export function makeSimpleIcon(texture, size) {
    const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
    });
    return new THREE.Mesh(new THREE.PlaneGeometry(size, size, 1, 1), material);
}
export function setObjectRenderOrder(root, order) {
    root.traverse((obj) => {
        const anyObj = obj;
        if (!anyObj.isMesh && !anyObj.isLine && !anyObj.isLineSegments)
            return;
        anyObj.renderOrder = order;
    });
}
export function disposeObjectTree(root) {
    root.traverse((obj) => {
        const maybeMesh = obj;
        if (maybeMesh.geometry)
            maybeMesh.geometry.dispose();
        const material = maybeMesh.material ?? null;
        if (Array.isArray(material)) {
            for (const mat of material)
                disposeMaterial(mat);
        }
        else if (material) {
            disposeMaterial(material);
        }
    });
}
export function disposeMaterial(material) {
    const texKeys = [
        "map",
        "alphaMap",
        "emissiveMap",
        "normalMap",
        "roughnessMap",
        "metalnessMap",
        "transmissionMap",
    ];
    for (const key of texKeys) {
        const tex = material[key];
        if (tex)
            tex.dispose();
    }
    material.dispose();
}
export function createSpatialButton(options) {
    return createButton(options);
}
