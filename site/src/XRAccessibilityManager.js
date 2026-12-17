import * as THREE from 'three';
import { XR_SETTINGS } from './XRSettings.js';
import { createTextPlane } from './XRSpatialUIPrimitives.js';
const SLOT_NAMES = [
    'ui', 'primary', 'card', 'doc', 'folderWindow', 'folderItem', 'dockHover', 'dockFolder', 'dockOpen', 'playlistHover', 'timelineHover', 'subsectionIcon', 'settingsPanel', 'settingsItem', 'systemOverviewLabel', 'systemOverviewZ', 'systemOverviewDonut',
];
export class XRAccessibilityManager extends THREE.Group {
    settings;
    speak;
    stopSpeak;
    slots = new Map();
    enabled = XR_SETTINGS.accessibility.enabledByDefault;
    speechEnabled = XR_SETTINGS.accessibility.speechEnabledByDefault;
    hoverSpeechEnabled = XR_SETTINGS.accessibility.hoverSpeechEnabledByDefault;
    constructor(options = {}) {
        super();
        this.name = 'XRAccessibilityManager';
        this.settings = {
            ...XR_SETTINGS,
            ...(options.settings ?? {}),
            accessibility: { ...XR_SETTINGS.accessibility, ...(options.settings?.accessibility ?? {}), panelPlacement: { ...XR_SETTINGS.accessibility.panelPlacement, ...(options.settings?.accessibility?.panelPlacement ?? {}) } },
        };
        this.speak = options.speak;
        this.stopSpeak = options.stopSpeak;
        for (const slot of SLOT_NAMES) {
            const rt = this.createSlot(slot);
            this.slots.set(slot, rt);
            this.add(rt.root);
        }
    }
    setEnabled(enabled) {
        this.enabled = enabled;
        if (!enabled) {
            for (const slot of this.slots.values()) {
                slot.request = null;
                slot.targetVisibility = 0;
            }
            this.stopSpeak?.();
        }
    }
    setSpeechEnabled(enabled) {
        this.speechEnabled = enabled;
        if (!enabled)
            this.stopSpeak?.();
    }
    setHoverSpeechEnabled(enabled) {
        this.hoverSpeechEnabled = enabled;
    }
    present(request) {
        const slotName = request.slot ?? 'primary';
        const slot = this.slots.get(slotName);
        if (!slot)
            return;
        slot.request = request;
        slot.targetVisibility = this.enabled ? 1 : 0;
        this.trySpeak(slot, request);
    }
    clearSlot(slotName = 'primary') {
        const slot = this.slots.get(slotName);
        if (!slot)
            return;
        slot.request = null;
        slot.targetVisibility = 0;
    }
    clearAll() {
        for (const slot of SLOT_NAMES)
            this.clearSlot(slot);
    }
    update(dt) {
        const alpha = 1 - Math.exp(-12 * Math.max(0.0001, dt));
        for (const slot of this.slots.values()) {
            slot.visibility = THREE.MathUtils.lerp(slot.visibility, slot.targetVisibility, alpha);
            slot.root.visible = slot.visibility > 0.01 && !!slot.request && this.enabled;
            if (!slot.root.visible || !slot.request?.object)
                continue;
            const obj = slot.request.object;
            obj.updateWorldMatrix(true, false);
            obj.getWorldPosition(slot.root.position);
            obj.getWorldQuaternion(slot.root.quaternion);
            slot.root.position.z += 0.01;
            const width = slot.request.size?.width ?? 0.32;
            const height = slot.request.size?.height ?? 0.16;
            slot.frame.scale.set(width, height, 1);
            slot.label.mesh.position.set(0, height * 0.72, 0.001);
            slot.label.update(slot.request.text ?? '', { opacity: slot.visibility });
            slot.frame.material.opacity = 0.92 * slot.visibility;
        }
    }
    createSlot(slotName) {
        const root = new THREE.Group();
        root.name = `XRAccessibilitySlot_${slotName}`;
        const frame = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: this.settings.accessibility.highlightColor, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false }));
        const label = createTextPlane('', 0.34, 0.045, { fontSizePx: 46, background: 'rgba(0,0,0,0)', borderWidth: 0 });
        root.add(frame, label.mesh);
        root.visible = false;
        return { root, frame, label, request: null, visibility: 0, targetVisibility: 0, lastSpokenText: '', lastSpokenMs: 0 };
    }
    trySpeak(slot, request) {
        if (!this.enabled || !this.speechEnabled || !this.hoverSpeechEnabled || request.silent || !request.text)
            return;
        const now = Date.now();
        if (slot.lastSpokenText === request.text && now - slot.lastSpokenMs < this.settings.accessibility.repeatCooldownMs)
            return;
        slot.lastSpokenText = request.text;
        slot.lastSpokenMs = now;
        this.speak?.(request.text, { priority: request.priority, channel: 'accessibility' });
    }
}
