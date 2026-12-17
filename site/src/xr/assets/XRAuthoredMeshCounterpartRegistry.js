import { sharedJamOSXRAssetRegistry } from './JamOSXRAssetRegistry.js';
import { JAM_OS_XR_ASSETS } from './JamOSXRAssetManifest.js';
const DEFAULT_COUNTERPARTS = {
    'xr-badge': 'xr-badge-optimized',
    'mp3-player': 'xr-top-layout-preassembled',
    'playlist': 'xr-top-layout-preassembled',
    'mini-playlist': 'xr-top-layout-preassembled',
    'settings-panel': 'xr-settings-scroll-ready-panel',
    'accessibility-panel': 'xr-accessibility-scroll-ready-panel',
    'accessibility-mode-button': 'xr-control-accessibility-mode-button',
    'operating-instructions-button': 'xr-control-operating-instructions-button',
    'operating-instructions-panel': 'xr-operating-instructions-panel',
    'switch-to-grid': 'xr-control-switch-to-grid',
    'switch-to-rail': 'xr-control-switch-to-rail',
    'immersive-rail-selector': 'xr-control-immersive-rail-selector',
    'spatial-rail-selector': 'xr-control-spatial-rail-selector',
    'back-button': 'xr-main-layout-preassembled',
    'maximize-minimize-button': 'xr-window-maximize-minimize-control',
    'fixed-title-phrases': 'xr-top-layout-preassembled',
    'grid-floor': 'xr-authored-grid-floor',
    'system-overview-flat-components': 'xr-system-overview-flat-components',
    'system-overview-3d-visualizations': 'xr-system-overview-3d-visualizations',
    'system-overview-digital-ripple-grid': 'xr-system-overview-digital-ripple-grid',
    'box-art-about-me': 'xr-box-art-about-me-digital-mountain',
    'box-art-project-section': 'xr-box-art-project-section',
    'experience-mode-panel': 'xr-experience-mode-selectable-panel',
    'agent-tts-deactivate-panel': 'xr-agent-tts-deactivate-panel',
};
export class XRAuthoredMeshCounterpartRegistry {
    records = new Map();
    constructor() {
        for (const [key, assetId] of Object.entries(DEFAULT_COUNTERPARTS)) {
            const entry = JAM_OS_XR_ASSETS[assetId];
            this.records.set(key, {
                key,
                assetId,
                owner: entry?.owner ?? 'missing-entry',
                semanticRole: entry?.semanticRole ?? key,
                authoredRoot: null,
                generatedFallbackOwner: entry?.fallback?.id,
                activeVisual: 'none',
                visible: false,
                dirty: true,
            });
        }
    }
    get(key) {
        return this.records.get(key) ?? null;
    }
    bindRoot(key, root, activeVisual = root ? 'authored' : 'none') {
        const record = this.records.get(key);
        if (!record)
            return;
        record.authoredRoot = root;
        record.activeVisual = activeVisual;
        record.visible = !!root?.visible;
        record.dirty = false;
        if (root)
            root.userData.jamosXRAuthoredCounterpartKey = key;
    }
    setVisible(key, visible, reason = 'visibility-changed') {
        const record = this.records.get(key);
        if (!record)
            return;
        record.visible = !!visible;
        record.dirty = false;
        if (record.authoredRoot) {
            record.authoredRoot.visible = !!visible;
            sharedJamOSXRAssetRegistry.setDormancy(record.authoredRoot, visible ? 'visible-idle' : 'loaded-hidden', reason);
        }
    }
    setFallbackActive(key, active) {
        const record = this.records.get(key);
        if (!record)
            return;
        record.activeVisual = active ? 'fallback' : record.authoredRoot ? 'authored' : 'none';
        record.dirty = true;
    }
    getReport() {
        const out = {};
        for (const [key, record] of this.records) {
            out[key] = {
                assetId: record.assetId,
                owner: record.owner,
                semanticRole: record.semanticRole,
                activeVisual: record.activeVisual,
                visible: record.authoredRoot?.visible ?? record.visible,
                dirty: record.dirty,
                generatedFallbackOwner: record.generatedFallbackOwner ?? null,
                rootName: record.authoredRoot?.name ?? null,
            };
        }
        return out;
    }
}
export const sharedXRAuthoredMeshCounterpartRegistry = new XRAuthoredMeshCounterpartRegistry();
