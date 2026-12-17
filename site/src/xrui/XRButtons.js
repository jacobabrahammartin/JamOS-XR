// @ts-nocheck
import * as THREE from "three";
import { XRText } from "./XRText.js";
import { attachXRInteractionTarget, detachXRInteractionTarget } from "../XRInteractionTargets.js";
export class XRButton {
    id;
    root = new THREE.Group();
    hit;
    mesh;
    labelText;
    visible = true;
    enabled = true;
    onActivate;
    pulseTimeout = null;
    visualColor = new THREE.Color(0x1f4ed8);
    pulseColor = new THREE.Color(0x49c7ff);
    visualOpacity = 0.92;
    labelColor = '#ffffff';
    constructor(id, label, width = 0.22, height = 0.09, _icon, metadata, onActivate) {
        this.id = id;
        this.onActivate = onActivate;
        this.root.name = id;
        this.root.userData = { ...(this.root.userData ?? {}), ...(metadata ?? {}), xrButtonId: id };
        this.mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.018), new THREE.MeshBasicMaterial({
            color: 0x1f4ed8,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
            depthTest: false,
            toneMapped: false,
        }));
        this.mesh.name = `${id}:visual`;
        this.mesh.renderOrder = 10020;
        this.mesh.frustumCulled = false;
        this.hit = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.08, height * 1.28), new THREE.MeshBasicMaterial({
            transparent: true,
            opacity: 0,
            depthWrite: false,
            depthTest: false,
            toneMapped: false,
            colorWrite: false,
        }));
        this.hit.name = `${id}:hit`;
        this.hit.renderOrder = 10000;
        this.hit.frustumCulled = false;
        this.hit.position.z = 0.012;
        this.hit.userData = { ...(this.hit.userData ?? {}), ...(metadata ?? {}), xrButtonId: id, kind: "xr-button" };
        const resolvedFontSize = height <= 0.06 ? 18 : height <= 0.075 ? 22 : 26;
        const resolvedPadding = height <= 0.06 ? 3 : 5;
        this.labelText = new XRText({
            text: label,
            width: width * 0.98,
            height: height * 0.84,
            fontSize: resolvedFontSize,
            paddingPx: resolvedPadding,
            align: "center",
            color: this.labelColor,
            resolutionScale: 3.2,
            lineHeightMultiplier: 1.0,
        });
        this.labelText.mesh.name = `${id}:label`;
        this.labelText.mesh.position.z = 0.035;
        this.labelText.mesh.renderOrder = 30010;
        this.labelText.mesh.frustumCulled = false;
        this.root.add(this.mesh, this.hit, this.labelText.mesh);
        attachXRInteractionTarget(this.hit, {
            id,
            kind: "xr-developer-button",
            object: this.hit,
            root: this.root,
            layer: "XR_DEVELOPER_PANEL",
            acceptedModalities: ["controller", "screen", "unknown"],
            acceptedInteractionTypes: ["ray-hover", "trigger-press", "screen"],
            hoverTarget: { id, type: "xr-developer-button", source: "XRButton" },
            activate: () => this.activate(),
            onHoverChange: (hovered) => this.setHover(hovered),
            onPressChange: (pressed) => this.setPressed(pressed),
            getRaycastObjects: () => (this.visible && this.enabled ? [this.hit] : []),
            userData: { xrButtonId: id, label, owner: "XRButton" },
        });
    }
    activate() {
        if (!this.enabled)
            return;
        this.pulseActivateVisual();
        this.onActivate?.();
    }
    pulseActivateVisual() {
        this.mesh.material.color.copy(this.pulseColor);
        this.mesh.material.opacity = 1;
        this.mesh.scale.setScalar(1.08);
        if (this.pulseTimeout)
            clearTimeout(this.pulseTimeout);
        this.pulseTimeout = setTimeout(() => {
            this.pulseTimeout = null;
            if (!this.enabled)
                return;
            this.applyVisualStyle();
            this.mesh.scale.setScalar(1);
            this.mesh.material.needsUpdate = true;
        }, 120);
    }
    setVisible(visible) {
        this.visible = !!visible;
        this.root.visible = this.visible;
    }
    isVisible() {
        return this.visible;
    }
    setLabel(label) {
        this.labelText.setOptions({ text: label });
    }
    setVisualStyle(style) {
        if (style.color != null)
            this.visualColor.set(style.color);
        if (style.pulseColor != null)
            this.pulseColor.set(style.pulseColor);
        if (typeof style.opacity === 'number' && Number.isFinite(style.opacity)) {
            this.visualOpacity = THREE.MathUtils.clamp(style.opacity, 0, 1);
        }
        if (typeof style.labelColor === 'string' && style.labelColor.trim()) {
            this.labelColor = style.labelColor;
            this.labelText.setOptions({ color: this.labelColor });
        }
        if (!this.pulseTimeout)
            this.applyVisualStyle();
    }
    applyVisualStyle() {
        this.mesh.material.color.copy(this.visualColor);
        this.mesh.material.opacity = this.enabled ? this.visualOpacity : Math.min(this.visualOpacity, 0.38);
        this.mesh.material.transparent = true;
        this.mesh.material.depthWrite = false;
        this.mesh.material.depthTest = false;
        this.mesh.material.toneMapped = false;
        this.mesh.material.needsUpdate = true;
    }
    setEnabled(enabled) {
        this.enabled = !!enabled;
        this.applyVisualStyle();
    }
    setHover(hover) {
        const value = typeof hover === "boolean" ? (hover ? 1 : 0) : Number(hover || 0);
        this.mesh.scale.setScalar(1 + Math.max(0, Math.min(1, value)) * 0.05);
    }
    setPressed(pressed) {
        const value = typeof pressed === "boolean" ? (pressed ? 1 : 0) : Number(pressed || 0);
        this.mesh.position.z = value > 0 ? -0.004 : 0;
    }
    dispose() {
        if (this.pulseTimeout) {
            clearTimeout(this.pulseTimeout);
            this.pulseTimeout = null;
        }
        detachXRInteractionTarget(this.hit);
        this.labelText.dispose();
        this.mesh.geometry.dispose();
        this.mesh.material.dispose();
        this.hit.geometry.dispose();
        this.hit.material.dispose();
    }
}
