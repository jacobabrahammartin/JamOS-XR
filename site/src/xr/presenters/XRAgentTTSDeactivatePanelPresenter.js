// @ts-nocheck
import * as THREE from 'three';
import { XRAuthoredMeshGroupPresenter } from './XRAuthoredMeshGroupPresenter.js';
import { attachXRInteractionTarget, detachXRInteractionTarget } from '../../XRInteractionTargets.js';
import { dispatchJamOSExplicitExperienceMode } from '../../ExperienceModeEvents.js';
import { publishJamOSXRSemanticSoundEvent } from '../audio/JamOSXRSemanticSoundEvents.js';
import { enforceXRFrontStageDepthTestInvariant, getXRFrontStageDepthTestInvariantReport, markXRFrontStagePanelAuthority, } from '../surfaces/XRFrontStagePanelAuthority.js';
function normalizeName(value) { return String(value || '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' '); }
function findByNames(root, names) {
    const exact = new Set(names);
    let found = null;
    root.traverse((obj) => { if (!found && exact.has(obj.name))
        found = obj; });
    if (found)
        return found;
    const norm = new Set(names.map(normalizeName));
    root.traverse((obj) => { if (!found && norm.has(normalizeName(obj.name)))
        found = obj; });
    return found;
}
export class XRAgentTTSDeactivatePanelPresenter {
    root = new THREE.Group();
    authored;
    instance = null;
    hitTargets = [];
    visibleWanted = false;
    committedVisible = false;
    visibilityRevision = 0;
    lastResolveState = 'not-loaded';
    constructor(parent) {
        this.root.name = 'XRAgentTTSDeactivatePanelStageAnchor';
        this.root.visible = false;
        this.root.userData.jamosXRVisualOwner = 'XRAgentTTSDeactivatePanelPresenter';
        this.root.userData.jamosXRStageAnchored = true;
        this.root.userData.jamosXRHeadLocked = false;
        this.root.userData.jamosXRNoCameraParent = true;
        markXRFrontStagePanelAuthority(this.root, 'xr-agent-tts-deactivate-panel', 'agent-tts-front-stage-overlay-presenter');
        parent.add(this.root);
        this.authored = new XRAuthoredMeshGroupPresenter({
            assetId: 'xr-agent-tts-deactivate-panel',
            counterpartKey: 'agent-tts-deactivate-panel',
            rootName: 'XRAgentTTSDeactivatePanelRoot',
            parent: this.root,
            normalize: { maxWidth: 1.28, maxHeight: 0.22, maxDepth: 0.10, center: true },
            renderOrder: 128,
        });
    }
    async ensureLoaded() {
        const ok = await this.authored.ensureLoaded();
        if (!ok) {
            this.lastResolveState = 'asset-load-failed';
            return false;
        }
        this.instance = this.authored.getInstance?.() ?? null;
        if (!this.instance) {
            this.lastResolveState = 'no-instance';
            return false;
        }
        markXRFrontStagePanelAuthority(this.instance, 'xr-agent-tts-deactivate-panel', 'agent-tts-authored-instance');
        enforceXRFrontStageDepthTestInvariant(this.instance, 'xr-agent-tts-deactivate-panel', 'agent-tts-authored-instance-mounted');
        this.buildHitTargets();
        this.setVisible(this.visibleWanted, 'ensure-loaded');
        return true;
    }
    open(reference) {
        this.root.position.set(0, -0.49, 0.040);
        this.root.rotation.set(0, 0, 0);
        this.root.scale.setScalar(1);
        this.setVisible(true, 'open');
    }
    close() { this.setVisible(false, 'close'); }
    setVisible(visible, reason = 'visibility') {
        this.visibleWanted = !!visible;
        if (visible && !this.instance)
            void this.ensureLoaded();
        const canShow = !!visible && !!this.instance;
        this.root.visible = canShow;
        this.authored.setVisible(canShow, reason);
        this.root.userData.jamosXRAgentTTSPanelVisible = canShow;
        if (canShow !== this.committedVisible) {
            this.committedVisible = canShow;
            this.visibilityRevision += 1;
            publishJamOSXRSemanticSoundEvent(canShow ? 'panel-opened-committed' : 'panel-closed-committed', `agent-tts-deactivate:${reason}`, `xr-agent-tts-panel:${canShow ? 'opened' : 'closed'}:${this.visibilityRevision}`);
        }
    }
    getInteractiveRoots() { return this.root.visible ? this.hitTargets.slice() : []; }
    update(_dt) { }
    getReport() {
        return {
            assetId: 'xr-agent-tts-deactivate-panel',
            visible: this.root.visible,
            loaded: !!this.instance,
            resolveState: this.lastResolveState,
            worldOrStageAnchored: true,
            headLocked: false,
            noDomOverlayFallback: true,
            hitTargets: this.hitTargets.map((h) => h.name),
            frontStageDepthInvariant: getXRFrontStageDepthTestInvariantReport(this.instance),
        };
    }
    dispose() {
        for (const hit of this.hitTargets) {
            try {
                detachXRInteractionTarget(hit);
            }
            catch { }
            ;
            try {
                hit.geometry.dispose();
            }
            catch { }
            ;
            try {
                hit.material.dispose();
            }
            catch { }
            ;
        }
        this.hitTargets.length = 0;
        this.authored.dispose();
        this.root.parent?.remove(this.root);
    }
    buildHitTargets() {
        if (!this.instance || this.hitTargets.length)
            return;
        const rows = [
            { id: 'agent-tts-on', names: ['AgentTTSOn_Group'], activate: () => { } },
            { id: 'deactivate', names: ['Deactivate_Group'], activate: () => {
                    try {
                        window.dispatchEvent(new CustomEvent('jamos:agent-tts-deactivate', { detail: { source: 'XRAgentTTSDeactivatePanelPresenter', xrNativeMeshPanel: true } }));
                    }
                    catch { }
                    dispatchJamOSExplicitExperienceMode('off', { source: 'XRAgentTTSDeactivatePanelPresenter', reason: 'agent-tts-deactivate', xrNativeMeshPanel: true });
                    this.close();
                } },
        ];
        this.instance.updateWorldMatrix(true, true);
        for (const row of rows) {
            const src = findByNames(this.instance, row.names);
            if (!src)
                continue;
            const box = new THREE.Box3().setFromObject(src);
            if (box.isEmpty())
                continue;
            const center = this.root.worldToLocal(box.getCenter(new THREE.Vector3()));
            const size = box.getSize(new THREE.Vector3());
            const hit = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.05, size.x), Math.max(0.03, size.y)), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false }));
            hit.name = `XRAgentTTSDeactivateHit_${row.id}`;
            hit.position.copy(center);
            hit.position.z += 0.014;
            hit.userData.jamosXRInputOnlyHitTarget = true;
            hit.userData.jamosXRNoRenderedPixels = true;
            this.root.add(hit);
            this.hitTargets.push(hit);
            attachXRInteractionTarget(hit, {
                id: `xr-agent-tts-${row.id}`,
                kind: 'xr-agent-tts-control',
                object: hit,
                root: this.root,
                layer: 'XR_UI_TARGETS',
                acceptedModalities: ['controller'],
                acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
                activate: row.activate,
            });
        }
        this.lastResolveState = `resolved-${this.hitTargets.length}-hit-targets`;
    }
}
