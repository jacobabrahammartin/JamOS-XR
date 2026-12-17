import * as THREE from 'three';
import { createTextPlane } from './XRSpatialUIPrimitives.js';
import { applyXRReadableMaterialTuning, resolveXRDeviceComfortProfile, } from './XRDeviceComfortProfile.js';
import { XRAgentTTSDeactivatePanelPresenter } from './xr/presenters/XRAgentTTSDeactivatePanelPresenter.js';
// PASS69.155: generic panel storage no longer owns XR Settings or XR
// Accessibility. Those authored scroll-ready GLBs are loaded and interacted
// with only by XRSettingsAccessibilityAuthoredPresenter at XROverlayPanelSlot.
// This runtime remains solely for the unrelated Agent TTS deactivate panel.
export class XRPanelsStorageRuntime extends THREE.Group {
    sceneRef;
    getRailAnchor;
    title;
    agentTTSDeactivatePanel;
    modalInputShield;
    visibleWanted = false;
    overlayKind = 'none';
    presentationMode = 'vr';
    comfortProfile = resolveXRDeviceComfortProfile('vr');
    route = 'home';
    mountedFrontStageAnchor = null;
    frontStageMountRevision = 0;
    constructor(options) {
        super();
        this.name = 'XRPanelsStorageRuntime';
        this.sceneRef = options.scene;
        this.getRailAnchor = options.getRailAnchor;
        this.userData.jamosXRSettingsAccessibilityOwnedByStorage = false;
        this.userData.jamosXRGeneratedSettingsControlsRemoved = true;
        this.title = createTextPlane('JAM OS', 1.18, 0.1, {
            fontSizePx: 72,
            fontWeight: '900',
            textColor: '#ecfcff',
            align: 'left',
            verticalAlign: 'middle',
            shadowColor: 'rgba(90,220,255,0.4)',
            shadowBlurPx: 16,
            maxLines: 1,
        });
        this.title.mesh.position.set(-0.56, 0.72, 0.05);
        this.agentTTSDeactivatePanel = new XRAgentTTSDeactivatePanelPresenter(this);
        this.modalInputShield = new THREE.Group();
        this.modalInputShield.name = 'XRModalInputShield_REMOVED_PASS69_38_16';
        this.modalInputShield.visible = false;
        this.modalInputShield.userData.jamosXRModalInputShieldRemoved = true;
        this.modalInputShield.userData.jamosXRInputActive = false;
        this.modalInputShield.userData.jamosXRNoRenderedPixels = true;
        this.modalInputShield.userData.jamosXRNoFallback = true;
        this.add(this.title.mesh);
        this.applyComfortTuning();
        this.sceneRef.add(this);
        this.visible = false;
    }
    attachXR(_renderer) { }
    detachXR() {
        this.setVisible(false);
    }
    acceptOwnershipForImmersive(mode, reason = 'immersive-entry') {
        const presentation = mode === 'xr-ar' || mode === 'ar' ? 'ar' : 'vr';
        this.setPresentationMode(presentation);
        this.setVisible(true);
        this.userData.presenterOwner = 'xr';
        this.userData.presenterReason = reason;
    }
    releaseOwnershipToBrowser(reason = 'immersive-exit') {
        this.setOverlayKind('none');
        this.setVisible(false);
        this.userData.presenterOwner = 'browser';
        this.userData.presenterReason = reason;
    }
    getInteractiveRoots() {
        if (!this.visibleWanted || !this.visible || this.overlayKind !== 'agent-tts-deactivate')
            return [];
        const items = this.agentTTSDeactivatePanel.getInteractiveRoots?.();
        return Array.isArray(items) ? items.filter(Boolean) : [];
    }
    setPresentationMode(mode) {
        if (this.presentationMode === mode)
            return;
        this.presentationMode = mode;
        this.comfortProfile = resolveXRDeviceComfortProfile(mode);
        this.applyComfortTuning();
    }
    applyComfortTuning() {
        applyXRReadableMaterialTuning(this, this.comfortProfile);
    }
    setVisible(value) {
        this.visibleWanted = value;
        if (!value) {
            this.overlayKind = 'none';
            this.agentTTSDeactivatePanel.close();
            this.modalInputShield.visible = false;
            this.modalInputShield.userData.jamosXRInputActive = false;
            this.visible = false;
        }
    }
    setRoute(route) {
        this.route = String(route || 'home');
        if (this.overlayKind === 'none')
            this.title.update(this.route.toUpperCase());
    }
    setOverlayKind(kind) {
        const next = kind === 'agent-tts-deactivate' ? 'agent-tts-deactivate' : 'none';
        if (next === this.overlayKind)
            return;
        this.overlayKind = next;
        const ref = this.getRailAnchor?.() ?? null;
        if (next === 'agent-tts-deactivate') {
            const mounted = this.mountToResolvedFrontStageAnchor(ref, 'set-overlay-kind:agent-tts-deactivate');
            if (!mounted) {
                this.visible = false;
                this.userData.jamosXRPanelMountFailure = 'missing-front-stage-anchor';
            }
            this.agentTTSDeactivatePanel.open(ref ?? undefined);
        }
        else {
            this.agentTTSDeactivatePanel.close();
        }
        this.modalInputShield.visible = false;
        this.modalInputShield.userData.jamosXRInputActive = false;
        this.userData.jamosXROverlayModalActive = next !== 'none';
        this.userData.jamosXROverlayPanelKind = next;
        this.title.update(next === 'agent-tts-deactivate' ? 'AGENT TTS' : this.route.toUpperCase());
    }
    update(dt) {
        if (!this.visibleWanted || this.overlayKind !== 'agent-tts-deactivate') {
            this.visible = false;
            return;
        }
        const ref = this.getRailAnchor?.() ?? null;
        if (!this.mountToResolvedFrontStageAnchor(ref, 'update:agent-tts-deactivate')) {
            this.visible = false;
            return;
        }
        this.visible = true;
        this.agentTTSDeactivatePanel.update(dt);
    }
    dispose() {
        this.detachXR();
        this.title.dispose();
        this.agentTTSDeactivatePanel.dispose();
        this.parent?.remove(this);
    }
    getReport() {
        return {
            overlayKind: this.overlayKind,
            visibleWanted: this.visibleWanted,
            visible: this.visible,
            modalInputShieldEradicated: true,
            settingsPanelOwnedByStorage: false,
            accessibilityPanelOwnedByStorage: false,
            generatedSettingsTextActive: false,
            generatedSettingsTogglesActive: false,
            legacyGeneratedSettingsAssetsActive: false,
            systemOverviewOwnedByStorage: false,
            environmentalModePanelOwnedByStorage: false,
            environmentalModePanelStorageBypassed: true,
            agentTTSDeactivatePanel: this.agentTTSDeactivatePanel.getReport(),
            mountedFrontStageAnchor: this.mountedFrontStageAnchor?.name ?? null,
            parentName: this.parent?.name ?? null,
            frontStageMountRevision: this.frontStageMountRevision,
        };
    }
    mountToResolvedFrontStageAnchor(anchor, reason) {
        if (!anchor || !/Anchor$/.test(String(anchor.name || ''))) {
            this.userData.jamosXRPanelPosePolicy = 'front-stage-anchor-required-no-world-origin-fallback';
            this.userData.jamosXRPanelPoseSpace = 'unmounted-hidden';
            this.userData.jamosXRPanelMountReason = reason;
            return false;
        }
        const parentChanged = this.parent !== anchor;
        if (parentChanged) {
            this.parent?.remove(this);
            anchor.add(this);
            this.mountedFrontStageAnchor = anchor;
            this.frontStageMountRevision += 1;
        }
        const scale = THREE.MathUtils.clamp(this.comfortProfile.panels.scale, 0.92, 1.08);
        this.position.set(0, 0, 0);
        this.quaternion.identity();
        this.scale.setScalar(scale);
        this.userData.jamosXRPanelPosePolicy = 'direct-child-of-semantic-front-stage-anchor';
        this.userData.jamosXRPanelPoseSpace = 'named-front-stage-anchor-local-origin';
        this.userData.jamosXRPanelMountReason = reason;
        this.userData.jamosXRPanelMountFailure = null;
        return true;
    }
}
