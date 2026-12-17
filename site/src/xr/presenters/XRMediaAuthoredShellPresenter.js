import * as THREE from 'three';
import { XRAuthoredMeshGroupPresenter } from './XRAuthoredMeshGroupPresenter.js';
import { sharedJamOSXRAssetRegistry } from '../assets/JamOSXRAssetRegistry.js';
// XR AUTHORED MP3 / PLAYLIST RULE:
// The authored 3D MP3 player is the primary immersive XR visual shell.  The
// old generated MP3 panel/buttons/playlist are cold fallback only. Existing
// dynamic runtime text may be re-parented to DynamicTrackTextAnchor below.
export class XRMediaAuthoredShellPresenter {
    root = new THREE.Group();
    dynamicTrackTextAnchor = new THREE.Group();
    presenter;
    visible = false;
    constructor(opts) {
        this.root.name = 'XRMediaAuthoredShellPresenterRoot';
        this.root.userData.jamosXRSemanticRole = 'audio-player';
        this.root.userData.jamosXRVisualOwner = 'XRMediaAuthoredShellPresenter:retired-cold-fallback-only';
        this.root.userData.jamosXRPlaylistAuthority = 'none-owned-by-XRSpatialPlaylistUIRuntime';
        this.root.userData.jamosXRPlaylistVisualState = 'retired-no-authority';
        this.root.visible = false;
        opts.parent.add(this.root);
        this.dynamicTrackTextAnchor.name = 'XRAuthoredMP3DynamicTrackTextAnchor';
        this.dynamicTrackTextAnchor.position.set(0.18, 0.005, 0.052);
        this.root.add(this.dynamicTrackTextAnchor);
        this.presenter = new XRAuthoredMeshGroupPresenter({
            assetId: 'xr-mp3-player-system',
            counterpartKey: 'mp3-player',
            rootName: 'XRAuthoredMP3PlayerRoot',
            parent: this.root,
            // PASS 69.23: MP3 + playlist is an assembled layout root. Preserve the
            // authored local relationship instead of destructive child recentering.
            normalize: { maxWidth: 1.85, maxHeight: 0.72, maxDepth: 0.42, center: false },
            renderOrder: 92,
        });
    }
    async ensureLoaded() {
        const ok = await this.presenter.ensureLoaded();
        if (ok) {
            this.applyPlaylistVisualState('asset-loaded');
        }
        return ok;
    }
    setPose(position, quaternion, scale = 1) {
        this.root.position.set(position.x, position.y, position.z);
        if (quaternion)
            this.root.quaternion.copy(quaternion);
        this.root.scale.setScalar(Math.max(0.001, Number(scale) || 1));
    }
    setPlaylistExpanded(_expanded, reason = 'playlist-toggle-retired') {
        this.root.userData.jamosXRRetiredPlaylistRequestIgnored = reason;
        this.root.userData.jamosXRPlaylistVisualState = 'retired-no-authority';
    }
    setMode(mode) {
        this.root.userData.jamosXRRetiredPlaylistModeIgnored = mode;
    }
    update(_dt) {
        // Retired cold fallback. XRSpatialPlaylistUIRuntime is the sole playlist
        // state, animation, scrolling, masking, and interaction authority.
    }
    setVisible(visible, reason = 'visibility-changed') {
        this.visible = !!visible;
        this.root.visible = this.visible;
        this.presenter.setVisible(this.visible, reason);
        sharedJamOSXRAssetRegistry.setDormancy(this.root, this.visible ? 'visible-idle' : 'loaded-hidden', reason);
    }
    getReport() {
        return {
            visible: this.visible,
            loaded: this.presenter.getReady(),
            failed: this.presenter.getFailed(),
            playlistState: 'retired-no-authority',
            playlistT: 0,
            playlistAuthority: 'XRSpatialPlaylistUIRuntime',
            ownsPlaylistAnimation: false,
            fallbackMode: 'cold-fallback-only',
            generatedFallbackConstructed: false,
            dynamicTextAnchorWorldPosition: this.dynamicTrackTextAnchor.getWorldPosition(new THREE.Vector3()).toArray(),
            childMeshVisibilityAudit: this.getChildMeshVisibilityAudit(),
        };
    }
    getChildMeshVisibilityAudit() {
        const inst = this.presenter.getInstance();
        if (!inst)
            return [];
        const rows = [];
        inst.updateWorldMatrix(true, true);
        inst.traverse((obj) => {
            const mesh = obj;
            if (!mesh.isMesh)
                return;
            const geo = mesh.geometry;
            const pos = geo?.getAttribute?.('position');
            const mats = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
            const world = mesh.getWorldPosition(new THREE.Vector3());
            const scale = mesh.getWorldScale(new THREE.Vector3());
            rows.push({
                name: mesh.name || '(mesh)',
                visible: mesh.visible,
                parentVisible: mesh.parent?.visible ?? null,
                worldPosition: world.toArray().map((v) => Number(v.toFixed(4))),
                worldScale: scale.toArray().map((v) => Number(v.toFixed(4))),
                triangles: geo?.index ? Math.floor(geo.index.count / 3) : pos ? Math.floor(pos.count / 3) : 0,
                materialCount: mats.length,
                opacity: mats.map((m) => typeof m?.opacity === 'number' ? Number(m.opacity.toFixed(3)) : null),
                transparent: mats.map((m) => !!m?.transparent),
                depthWrite: mats.map((m) => m?.depthWrite ?? null),
                depthTest: mats.map((m) => m?.depthTest ?? null),
                renderOrder: mesh.renderOrder,
                frustumCulled: mesh.frustumCulled,
            });
        });
        return rows;
    }
    applyPlaylistVisualState(reason) {
        const inst = this.presenter.getInstance();
        if (!inst)
            return;
        inst.traverse((obj) => {
            const name = String(obj.name || '').toLowerCase();
            if (name.includes('playlistrows') || name.includes('playlistrow') || name.includes('expandedplaylist') || name.includes('playlistpanel')) {
                obj.visible = false;
                obj.userData.jamosXRPlaylistRowsActive = false;
                obj.userData.jamosXRPlaylistRetiredFallbackOwner = true;
            }
            if (name.includes('playlisthandle') || name.includes('chevron'))
                obj.visible = false;
            if (name.includes('compactaudiobutton') || name.includes('mp3topcontrol') || name.includes('correctedcompactaudio'))
                obj.visible = true;
        });
        this.root.userData.jamosXRPlaylistRowsHitTargetsActive = false;
        this.root.userData.jamosXRPlaylistStateReason = `${reason}:retired-fallback-hidden`;
    }
}
