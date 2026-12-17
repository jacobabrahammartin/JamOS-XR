import * as THREE from 'three';
import { XR_SETTINGS } from './XRSettings.js';
export class SpatialCardRailFocusGuide extends THREE.Group {
    settings;
    ring;
    glow;
    aura;
    rail = null;
    boundIndex = -1;
    pulseTime = 0;
    visibility = 0;
    targetVisibility = 0;
    constructor(options = {}) {
        super();
        this.name = 'SpatialCardRailFocusGuide';
        this.settings = {
            ...XR_SETTINGS,
            ...(options.settings ?? {}),
            focusGuide: { ...XR_SETTINGS.focusGuide, ...(options.settings?.focusGuide ?? {}) },
        };
        const ringShape = new THREE.Shape();
        ringShape.absarc(0, 0, 0.34, 0, Math.PI * 2, false);
        const hole = new THREE.Path();
        hole.absarc(0, 0, 0.296, 0, Math.PI * 2, true);
        ringShape.holes.push(hole);
        const ringGeo = new THREE.ShapeGeometry(ringShape, 64);
        this.ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
            color: 0x9bf5ff,
            transparent: true,
            opacity: this.settings.focusGuide.ringOpacity,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        }));
        this.glow = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.54), new THREE.MeshBasicMaterial({
            color: 0x39cfff,
            transparent: true,
            opacity: this.settings.focusGuide.glowOpacity,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        }));
        this.aura = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.36), new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.07,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        }));
        this.add(this.glow, this.ring, this.aura);
        this.visible = false;
    }
    attachRail(rail) {
        this.rail = rail;
    }
    setBoundCardIndex(index) {
        this.boundIndex = index;
    }
    update(dt) {
        this.pulseTime += dt;
        const index = this.resolveCardIndex();
        const card = index >= 0 ? this.rail?.getCardGroup?.(index) ?? null : null;
        this.targetVisibility = card ? 1 : 0;
        const alpha = 1 - Math.exp(-12 * Math.max(0.0001, dt));
        this.visibility = THREE.MathUtils.lerp(this.visibility, this.targetVisibility, alpha);
        this.visible = this.visibility > 0.01;
        if (!card || !this.visible)
            return;
        card.updateWorldMatrix(true, false);
        card.getWorldPosition(this.position);
        card.getWorldQuaternion(this.quaternion);
        this.position.z += this.settings.focusGuide.depthOffset;
        const pulse = 1 + Math.sin(this.pulseTime * this.settings.focusGuide.pulseSpeed) * 0.02;
        const hoverScale = this.settings.focusGuide.hoverScale * pulse;
        this.scale.setScalar(hoverScale);
        this.ring.material.opacity = this.settings.focusGuide.ringOpacity * this.visibility;
        this.glow.material.opacity = this.settings.focusGuide.glowOpacity * this.visibility;
        this.aura.material.opacity = 0.06 * this.visibility + (pulse - 1) * 0.6;
    }
    resolveCardIndex() {
        if (this.boundIndex >= 0)
            return this.boundIndex;
        if (!this.rail)
            return -1;
        const zenith = this.rail.getZenithExpandedIndex?.() ?? -1;
        if (zenith >= 0)
            return zenith;
        const foreground = this.rail.getForegroundOverlayCardIndex?.() ?? -1;
        if (foreground >= 0)
            return foreground;
        return this.rail.getSpotlightIndex?.() ?? -1;
    }
}
