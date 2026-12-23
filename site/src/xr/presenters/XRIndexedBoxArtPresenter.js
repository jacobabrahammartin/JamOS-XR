import * as THREE from 'three';
import { sharedJamOSXRAssetRegistry } from '../assets/JamOSXRAssetRegistry.js';
import { sharedXRAuthoredMeshCounterpartRegistry } from '../assets/XRAuthoredMeshCounterpartRegistry.js';
const TMP_RIGHT = new THREE.Vector3();
const TMP_UP = new THREE.Vector3();
const TMP_NORMAL = new THREE.Vector3();
const TMP_CENTER = new THREE.Vector3();
const TMP_MAT = new THREE.Matrix4();
const TMP_BOUNDS = new THREE.Box3();
const XR_STAGE_CARD_RAIL_Z = -2.52;
const XR_STAGE_BOX_ART_HORIZON_Z = -18.0;
const XR_STAGE_BOX_ART_HOME_Y = 1.45;
const XR_STAGE_BOX_ART_PROJECT_Y = 1.65;
const XR_BOX_ART_REFERENCE_WIDTH = 17.6;
const XR_BOX_ART_REFERENCE_HEIGHT = 9.9;
// PASS69.103: user-directed scale correction. Keep the existing authored
// horizon/card-frame position, but render the active indexed 3D box art at
// one tenth of the former visual scale so it stops overwhelming the rail.
const XR_INDEXED_BOX_ART_VISUAL_SCALE_MULTIPLIER = 0.10;
// PASS69.195 — the endless BaseGridFloor renders 0.015 m above the shared
// floor plane. Keep every distant indexed box-art mesh at least 0.12 m above
// those visible lines. Bounds are evaluated only when the indexed selection is
// posed, never in the XR frame loop.
export const XR_INDEXED_BOX_ART_BASE_GRID_VISUAL_LIFT = 0.015;
export const XR_INDEXED_BOX_ART_FLOOR_CLEARANCE = 0.12;
const XR_BOX_ART_TEXTURE_LOADER = new THREE.TextureLoader();
export function resolveXRIndexedBoxArtFloorLift(boundsMinY, floorY = 0) {
    if (!Number.isFinite(boundsMinY))
        return 0;
    const safeFloorY = Number.isFinite(floorY) ? floorY : 0;
    const targetMinY = safeFloorY + XR_INDEXED_BOX_ART_BASE_GRID_VISUAL_LIFT + XR_INDEXED_BOX_ART_FLOOR_CLEARANCE;
    return Math.max(0, targetMinY - boundsMinY);
}
function getSharedXRFloorY() {
    try {
        const floorY = Number(globalThis.__JAMOS_XR_SHARED_FLOOR_Y__);
        return Number.isFinite(floorY) ? floorY : 0;
    }
    catch {
        return 0;
    }
}
function slugifyLabel(label) {
    return String(label || 'box-art').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'box-art';
}
function createSyntheticDistantFrame() {
    return {
        center: new THREE.Vector3(0, XR_STAGE_BOX_ART_HOME_Y, XR_STAGE_BOX_ART_HORIZON_Z),
        normal: new THREE.Vector3(0, 0, 1),
        width: XR_BOX_ART_REFERENCE_WIDTH,
        height: XR_BOX_ART_REFERENCE_HEIGHT,
        corners: [
            new THREE.Vector3(-XR_BOX_ART_REFERENCE_WIDTH / 2, XR_BOX_ART_REFERENCE_HEIGHT / 2, XR_STAGE_BOX_ART_HORIZON_Z),
            new THREE.Vector3(XR_BOX_ART_REFERENCE_WIDTH / 2, XR_BOX_ART_REFERENCE_HEIGHT / 2, XR_STAGE_BOX_ART_HORIZON_Z),
            new THREE.Vector3(XR_BOX_ART_REFERENCE_WIDTH / 2, -XR_BOX_ART_REFERENCE_HEIGHT / 2, XR_STAGE_BOX_ART_HORIZON_Z),
            new THREE.Vector3(-XR_BOX_ART_REFERENCE_WIDTH / 2, -XR_BOX_ART_REFERENCE_HEIGHT / 2, XR_STAGE_BOX_ART_HORIZON_Z),
        ],
    };
}
function safeVisibleChain(root) {
    let node = root;
    while (node) {
        if (node.visible === false)
            return false;
        node = node.parent;
    }
    return true;
}
// XR INDEXED BOX ART BACKDROP RULE:
// XR box art GLBs are indexed-card mesh backdrop/preview visuals. They show
// only when the current indexed/spotlit card has a matching authored GLB.
// Missing box art skips cleanly. No DOM, no route-global panel, and no input.
export class XRIndexedBoxArtPresenter {
    root = new THREE.Group();
    activeAssetId = null;
    activePngFallbackUrl = null;
    activeCounterpartKey = null;
    activeInstance = null;
    activeSourceKey = '';
    requestedSourceKey = '';
    loadingSourceKey = '';
    visible = false;
    lastSelection = null;
    lastMissingAssetId = null;
    selectionEpoch = 0;
    lastFloorClearanceLift = 0;
    lastFloorClearanceMinY = null;
    constructor(parent) {
        this.root.name = 'XRIndexedCardBoxArtPresenterRoot';
        this.root.visible = false;
        this.root.userData.jamosXRVisualOwner = 'XRIndexedBoxArtPresenter';
        this.root.userData.jamosXRSemanticRole = 'indexed-card-box-art';
        this.root.userData.jamosXRInputActive = false;
        parent.add(this.root);
    }
    async setSelection(selection, frame, reason = 'selection-changed') {
        const epoch = ++this.selectionEpoch;
        this.lastSelection = selection ? { ...selection } : null;
        if (!selection) {
            this.requestedSourceKey = '';
            this.hide(reason + ':no-selection', true);
            return;
        }
        const assetId = selection.assetId ?? null;
        const pngFallbackUrl = selection.pngFallbackUrl ?? null;
        if (!assetId && !pngFallbackUrl) {
            this.requestedSourceKey = '';
            this.hide(reason + ':no-glb-or-png-source', true);
            return;
        }
        const desiredKey = this.sourceKeyForSelection(selection);
        this.requestedSourceKey = desiredKey;
        // Never leave the previously indexed card's art visible while a different
        // card's authored source is resolving. The old source may remain cached,
        // but it loses visual ownership immediately.
        if (this.activeSourceKey !== desiredKey || !this.activeInstance) {
            this.hide(reason + ':awaiting-current-index-source');
            this.loadingSourceKey = desiredKey;
            const loaded = await this.loadSelectionSource(selection, reason);
            if (this.loadingSourceKey === desiredKey)
                this.loadingSourceKey = '';
            if (epoch !== this.selectionEpoch || this.requestedSourceKey !== desiredKey || !this.matchesLastSelection(selection)) {
                // A stale async completion is detached and cannot hide, replace, or
                // re-show the newer indexed card's committed art.
                this.disposeDetachedLoadedSource(loaded);
                return;
            }
            if (!loaded) {
                this.root.userData.jamosXRBoxArtSourceKind = assetId ? 'hidden-missing-authored-glb' : 'hidden-no-authored-glb';
                this.hide(reason + ':missing-after-load', true);
                return;
            }
            this.commitLoadedSource(loaded, selection, reason);
        }
        else {
            this.replaceActiveCounterpart(selection.counterpartKey ?? null, reason + ':same-source-counterpart');
        }
        if (epoch !== this.selectionEpoch || this.requestedSourceKey !== desiredKey || !this.matchesLastSelection(selection))
            return;
        const activeInstance = this.activeInstance;
        if (!activeInstance || this.activeSourceKey !== desiredKey) {
            this.root.userData.jamosXRBoxArtSourceKind = assetId ? 'hidden-missing-authored-glb' : 'hidden-no-authored-glb';
            this.hide(reason + ':no-current-index-instance', true);
            return;
        }
        const resolvedFrame = frame ?? createSyntheticDistantFrame();
        this.poseFromFrame(selection, resolvedFrame);
        this.root.visible = true;
        activeInstance.visible = true;
        this.visible = true;
        this.root.userData.jamosXRLastDirtyReason = reason;
        this.root.userData.jamosXRIndexedCardId = selection.cardId;
        this.root.userData.jamosXRIndexedCardIndex = selection.cardIndex;
        this.root.userData.jamosXRBoxArtPlacementKind = selection.placementKind;
        this.root.userData.jamosXRBoxArtTransactionalOwnerKey = desiredKey;
        this.root.userData.jamosXRBoxArtChildCount = this.root.children.length;
        if (selection.counterpartKey)
            sharedXRAuthoredMeshCounterpartRegistry.setVisible(selection.counterpartKey, true, reason);
        sharedJamOSXRAssetRegistry.setDormancy(this.root, 'visible-idle', reason);
    }
    hide(reason = 'hide', releaseSource = false) {
        this.root.visible = false;
        for (const child of this.root.children)
            child.visible = false;
        this.visible = false;
        if (this.activeCounterpartKey)
            sharedXRAuthoredMeshCounterpartRegistry.setVisible(this.activeCounterpartKey, false, reason);
        if (releaseSource)
            this.releaseCommittedSource(reason);
        sharedJamOSXRAssetRegistry.setDormancy(this.root, this.activeInstance ? 'loaded-hidden' : 'unloaded', reason);
    }
    isSelectionCurrent(selection) {
        if (!selection)
            return !this.root.visible && !this.activeInstance && !this.loadingSourceKey;
        const desiredKey = this.sourceKeyForSelection(selection);
        return (this.root.visible && this.activeSourceKey === desiredKey && this.matchesLastSelection(selection))
            || (this.loadingSourceKey === desiredKey && this.matchesLastSelection(selection));
    }
    getReport() {
        const meshes = [];
        this.activeInstance?.traverse((obj) => {
            const mesh = obj;
            if (!mesh.isMesh)
                return;
            const geo = mesh.geometry;
            const pos = geo?.getAttribute?.('position');
            meshes.push({
                name: mesh.name || '(mesh)',
                visible: mesh.visible,
                visibleChain: safeVisibleChain(mesh),
                triangles: geo?.index ? Math.floor(geo.index.count / 3) : pos ? Math.floor(pos.count / 3) : 0,
                renderOrder: mesh.renderOrder,
            });
        });
        return {
            visible: this.visible,
            activeAssetId: this.activeAssetId,
            activePngFallbackUrl: this.activePngFallbackUrl,
            activeSourceKey: this.activeSourceKey || null,
            requestedSourceKey: this.requestedSourceKey || null,
            loadingSourceKey: this.loadingSourceKey || null,
            sourceKind: this.root.userData.jamosXRBoxArtSourceKind ?? null,
            projectPosterFallbackAllowed: false,
            assetFolder: './assets/xr/3d box art/',
            lastSelection: this.lastSelection,
            lastMissingAssetId: this.lastMissingAssetId,
            inputActive: false,
            rootPosition: this.root.position.toArray(),
            rootScale: this.root.scale.toArray(),
            scaleMultiplier: XR_INDEXED_BOX_ART_VISUAL_SCALE_MULTIPLIER,
            baseGridVisualLift: XR_INDEXED_BOX_ART_BASE_GRID_VISUAL_LIFT,
            requiredFloorClearance: XR_INDEXED_BOX_ART_FLOOR_CLEARANCE,
            lastFloorClearanceLift: this.lastFloorClearanceLift,
            lastFloorClearanceMinY: this.lastFloorClearanceMinY,
            lastFloorClearanceFinalMinY: this.lastFloorClearanceMinY == null ? null : this.lastFloorClearanceMinY + this.lastFloorClearanceLift,
            boundsSource: this.root.userData.jamosXRBoxArtBoundsSource ?? null,
            selectionEpoch: this.selectionEpoch,
            indexOnly: true,
            rootVisible: this.root.visible,
            rootChildCount: this.root.children.length,
            orphanChildCount: Math.max(0, this.root.children.length - (this.activeInstance ? 1 : 0)),
            transactionalCommitPolicy: 'current-selection-epoch-only-single-child-fail-closed',
            meshCount: meshes.length,
            meshes: meshes.slice(0, 40),
        };
    }
    matchesLastSelection(selection) {
        const last = this.lastSelection;
        if (!last)
            return false;
        return String(last.cardId) === String(selection.cardId)
            && Number(last.cardIndex) === Number(selection.cardIndex)
            && String(last.assetId ?? '') === String(selection.assetId ?? '')
            && String(last.pngFallbackUrl ?? '') === String(selection.pngFallbackUrl ?? '')
            && String(last.placementKind ?? '') === String(selection.placementKind ?? '');
    }
    sourceKeyForSelection(selection) {
        const assetId = selection.assetId ?? null;
        const pngFallbackUrl = selection.pngFallbackUrl ?? null;
        return assetId ? `glb:${assetId}` : `png:${pngFallbackUrl ?? ''}`;
    }
    replaceActiveCounterpart(next, reason) {
        if (this.activeCounterpartKey && this.activeCounterpartKey !== next) {
            sharedXRAuthoredMeshCounterpartRegistry.setVisible(this.activeCounterpartKey, false, reason);
        }
        this.activeCounterpartKey = next;
    }
    releaseCommittedSource(reason) {
        if (this.activeCounterpartKey)
            sharedXRAuthoredMeshCounterpartRegistry.setVisible(this.activeCounterpartKey, false, reason);
        for (const child of [...this.root.children]) {
            child.visible = false;
            this.root.remove(child);
        }
        this.activeInstance = null;
        this.activeAssetId = null;
        this.activePngFallbackUrl = null;
        this.activeCounterpartKey = null;
        this.activeSourceKey = '';
        this.root.userData.jamosXRBoxArtChildCount = 0;
    }
    commitLoadedSource(loaded, selection, reason) {
        // Clear every presenter-owned child, not only activeInstance. This also
        // eradicates orphaned children left by older overlapping async loads.
        this.releaseCommittedSource(reason + ':replace-committed-source');
        this.root.add(loaded.instance);
        this.activeInstance = loaded.instance;
        this.activeAssetId = loaded.assetId;
        this.activePngFallbackUrl = loaded.pngFallbackUrl;
        this.activeSourceKey = loaded.sourceKey;
        this.activeCounterpartKey = selection.counterpartKey ?? null;
        this.lastMissingAssetId = null;
        this.root.userData.jamosXRBoxArtSourceKind = loaded.sourceKind;
        this.root.userData.jamosXRBoxArtChildCount = 1;
        if (selection.counterpartKey)
            sharedXRAuthoredMeshCounterpartRegistry.bindRoot(selection.counterpartKey, this.root, 'authored');
    }
    disposeDetachedLoadedSource(loaded) {
        if (!loaded || !loaded.disposable || loaded.instance.parent)
            return;
        loaded.instance.traverse((obj) => {
            const mesh = obj;
            if (!mesh.isMesh)
                return;
            try {
                mesh.geometry?.dispose?.();
            }
            catch { }
            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const material of materials) {
                const mat = material;
                try {
                    mat.map?.dispose?.();
                }
                catch { }
                try {
                    mat.dispose?.();
                }
                catch { }
            }
        });
    }
    async loadSelectionSource(selection, reason = 'load') {
        const assetId = selection.assetId ?? null;
        const pngFallbackUrl = selection.pngFallbackUrl ?? null;
        const sourceKey = this.sourceKeyForSelection(selection);
        if (assetId) {
            const prototype = await sharedJamOSXRAssetRegistry.ensure(assetId);
            if (prototype) {
                const instance = sharedJamOSXRAssetRegistry.createInstance(assetId, {
                    name: `XRIndexedBoxArt_${assetId}`,
                    renderOrder: 64,
                });
                if (instance) {
                    this.prepareInstanceForHorizon(instance);
                    return {
                        instance,
                        sourceKey,
                        assetId,
                        pngFallbackUrl: null,
                        sourceKind: 'authored-glb',
                        disposable: false,
                    };
                }
            }
            this.lastMissingAssetId = assetId;
            if (selection.counterpartKey)
                sharedXRAuthoredMeshCounterpartRegistry.setFallbackActive(selection.counterpartKey, false);
            this.root.userData.jamosXRBoxArtSourceKind = 'hidden-missing-authored-glb';
            this.root.userData.jamosXRBoxArtProjectPosterFallbackAllowed = false;
        }
        if (pngFallbackUrl) {
            const instance = await this.createPngBillboardInstance(pngFallbackUrl, selection.pngFallbackLabel ?? selection.label ?? selection.cardId, reason);
            if (instance) {
                this.prepareInstanceForHorizon(instance);
                return {
                    instance,
                    sourceKey: `png:${pngFallbackUrl}`,
                    assetId: null,
                    pngFallbackUrl,
                    sourceKind: 'png-billboard-fallback',
                    disposable: true,
                };
            }
        }
        return null;
    }
    prepareInstanceForHorizon(instance) {
        instance.visible = false;
        instance.userData.jamosXRVisualOwner = 'XRIndexedBoxArtPresenter';
        instance.userData.jamosXRSemanticRole = 'indexed-card-box-art';
        instance.userData.jamosXRInputActive = false;
        instance.traverse((obj) => {
            obj.userData.jamosXRInputActive = false;
            obj.userData.ignoreXRRaycast = true;
            const mesh = obj;
            if (mesh.isMesh) {
                mesh.renderOrder = Math.max(mesh.renderOrder ?? 0, 64);
                mesh.frustumCulled = true;
            }
        });
    }
    async createPngBillboardInstance(url, label = 'png-fallback', reason = 'png-fallback') {
        try {
            const texture = await new Promise((resolve, reject) => {
                XR_BOX_ART_TEXTURE_LOADER.load(url, resolve, undefined, reject);
            });
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.needsUpdate = true;
            const image = texture.image;
            const iw = Math.max(1, Number(image?.naturalWidth ?? image?.width ?? 16));
            const ih = Math.max(1, Number(image?.naturalHeight ?? image?.height ?? 9));
            const aspect = iw / ih;
            const geomW = XR_BOX_ART_REFERENCE_WIDTH;
            const geomH = Math.max(1, geomW / Math.max(0.001, aspect));
            const mat = new THREE.MeshBasicMaterial({
                map: texture,
                transparent: true,
                depthWrite: false,
                depthTest: true,
                toneMapped: false,
                side: THREE.DoubleSide,
            });
            // PASS69.509: this material is bound only to a single PlaneGeometry billboard.
            // Transparent DoubleSide two-pass rendering is redundant for a planar surface.
            mat.forceSinglePass = true;
            mat.userData.jamosXRTransparentSinglePassCertification = 'indexed-box-art-png-planar-billboard';
            const mesh = new THREE.Mesh(new THREE.PlaneGeometry(geomW, geomH), mat);
            mesh.name = `XRIndexedBoxArtPngBillboard_${slugifyLabel(label)}`;
            mesh.userData.jamosXRBoxArtPngFallback = true;
            mesh.userData.jamosXRBoxArtPngFallbackUrl = url;
            mesh.userData.jamosXRBoxArtFallbackReason = reason;
            const group = new THREE.Group();
            group.name = `XRIndexedBoxArtPngFallbackRoot_${slugifyLabel(label)}`;
            group.userData.jamosXRBoxArtSourceKind = 'png-billboard-fallback';
            group.userData.jamosXRBoxArtPngFallbackUrl = url;
            group.add(mesh);
            return group;
        }
        catch {
            return null;
        }
    }
    enforceDistantBackdropFloorClearance() {
        // Selection-dirty path only. PASS69.509 consumes a certified build-time local
        // AABB when the active authored GLB has one; uncertain/legacy assets retain
        // the exact previous setFromObject() path. Bounds never become semantic truth.
        let boundsSource = 'runtime-setFromObject';
        let boundsMinY = NaN;
        const certifiedLocalBounds = this.activeAssetId
            ? sharedJamOSXRAssetRegistry.getCertifiedLocalBounds(this.activeAssetId)
            : null;
        if (certifiedLocalBounds && this.activeInstance) {
            TMP_BOUNDS.min.fromArray(certifiedLocalBounds.min);
            TMP_BOUNDS.max.fromArray(certifiedLocalBounds.max);
            this.activeInstance.updateWorldMatrix(true, false);
            TMP_BOUNDS.applyMatrix4(this.activeInstance.matrixWorld);
            boundsMinY = Number(TMP_BOUNDS.min.y);
            boundsSource = certifiedLocalBounds.source;
        }
        else {
            this.root.updateWorldMatrix(true, true);
            TMP_BOUNDS.setFromObject(this.root);
            boundsMinY = Number(TMP_BOUNDS.min.y);
        }
        const lift = resolveXRIndexedBoxArtFloorLift(boundsMinY, getSharedXRFloorY());
        this.lastFloorClearanceMinY = Number.isFinite(boundsMinY) ? boundsMinY : null;
        this.lastFloorClearanceLift = lift;
        if (lift > 1e-5) {
            // XRIndexedBoxArtPresenter is an xrScene child, so local Y is world Y.
            this.root.position.y += lift;
            this.root.updateMatrixWorld(true);
        }
        this.root.userData.jamosXRBoxArtBaseGridVisualLift = XR_INDEXED_BOX_ART_BASE_GRID_VISUAL_LIFT;
        this.root.userData.jamosXRBoxArtFloorClearance = XR_INDEXED_BOX_ART_FLOOR_CLEARANCE;
        this.root.userData.jamosXRBoxArtFloorClearanceLift = lift;
        this.root.userData.jamosXRBoxArtBoundsSource = boundsSource;
        this.root.userData.jamosXRBoxArtBoundsMinYBeforeClearance = this.lastFloorClearanceMinY;
        this.root.userData.jamosXRBoxArtBoundsMinYAfterClearance = this.lastFloorClearanceMinY == null ? null : this.lastFloorClearanceMinY + lift;
        this.root.userData.jamosXRBoxArtAboveEndlessBaseGridFloor = true;
        this.root.userData.jamosXRBoxArtFloorClearanceAuthority = 'PASS69_195_bounds_clamped_above_shared_floor_and_base_grid_visual_lift';
    }
    poseFromFrame(selection, frame) {
        TMP_NORMAL.copy(frame.normal).normalize();
        const corners = frame.corners;
        if (corners && corners.length >= 3) {
            TMP_RIGHT.copy(corners[1]).sub(corners[0]).normalize();
            TMP_UP.copy(corners[0]).sub(corners[3] ?? corners[2]).normalize();
        }
        else {
            TMP_RIGHT.set(1, 0, 0);
            TMP_UP.set(0, 1, 0);
        }
        if (TMP_RIGHT.lengthSq() < 0.001)
            TMP_RIGHT.set(1, 0, 0);
        if (TMP_UP.lengthSq() < 0.001)
            TMP_UP.set(0, 1, 0);
        TMP_RIGHT.normalize();
        TMP_UP.normalize();
        TMP_CENTER.copy(frame.center);
        const width = Math.max(0.001, Number(frame.width) || 1);
        const height = Math.max(0.001, Number(frame.height) || 0.6);
        const isDistantBackdrop = selection.placementKind.endsWith('-distant-backdrop');
        if (isDistantBackdrop) {
            // CORRECTIVE PASS (user-directed): the 3D indexed box art must read as a
            // LARGE, DISTANT horizon backdrop beyond the endless BaseGridFloor — NOT
            // as a decal crowding the front-facing CardRail UI. The fixed horizon depth
            // remains independent of the card frame. PASS69.195 additionally clamps the
            // loaded mesh bounds above the shared floor/grid lines so the endless grid
            // cannot geometrically pass through the lower box-art meshes. Orientation
            // remains deterministic, facing the viewer with local +Z toward the user:
            // no lookAt(camera), no head/gaze tracking, no billboard, no per-frame
            // facing. Fully static, matching the mockup composition.
            const isProject = selection.placementKind.includes('project');
            const BACKDROP_Z = XR_STAGE_BOX_ART_HORIZON_Z;
            const homeX = 0.0, homeY = XR_STAGE_BOX_ART_HOME_Y;
            const projX = 0.0, projY = XR_STAGE_BOX_ART_PROJECT_Y;
            TMP_CENTER.set(isProject ? projX : homeX, isProject ? projY : homeY, BACKDROP_Z);
            TMP_RIGHT.set(1, 0, 0);
            TMP_UP.set(0, 1, 0);
            TMP_NORMAL.set(0, 0, 1); // faces the user; identity stage orientation
            const formerScale = Math.max(0.001, width / 17.6 * (isProject ? 6.8 : 7.6));
            this.root.scale.setScalar(Math.max(0.001, formerScale * XR_INDEXED_BOX_ART_VISUAL_SCALE_MULTIPLIER));
            this.root.userData.jamosXRBoxArtDistantBackdrop = true;
            this.root.userData.jamosXRBoxArtDistanceBehindCardRailPlane = Math.abs(BACKDROP_Z - XR_STAGE_CARD_RAIL_Z);
            this.root.userData.jamosXRBoxArtBlocksCardRail = false;
            this.root.userData.jamosXRBoxArtPlacementKind = selection.placementKind;
            this.root.userData.jamosXRBoxArtWorldZ = BACKDROP_Z;
            this.root.userData.jamosXRBoxArtAtGridFloorFarHorizon = true;
            this.root.userData.jamosXRPlacementAuthority = 'PASS69_103_indexed_spotlit_card_box_art_scaled_stage_horizon';
            this.root.userData.jamosXRIndexedBoxArtScaleMultiplier = XR_INDEXED_BOX_ART_VISUAL_SCALE_MULTIPLIER;
            this.root.userData.jamosXRIndexedBoxArtIndexOnly = true;
            this.root.userData.jamosXRBoxArtSourceKind = this.activeAssetId ? 'authored-glb' : 'hidden-missing-authored-glb';
            this.root.userData.jamosXRBoxArtProjectPosterFallbackAllowed = false;
            this.root.userData.jamosXRBoxArtChildOfCardRail = false;
            this.root.userData.jamosXRBoxArtChildOfFrontStage = false;
            this.root.userData.jamosXRUsesCameraFacing = false;
            this.root.userData.jamosXRUsesHeadTracking = false;
            this.root.userData.jamosXRIndexedBoxArtScaleMultiplier = XR_INDEXED_BOX_ART_VISUAL_SCALE_MULTIPLIER;
            this.root.userData.jamosXRIndexedBoxArtIndexOnly = true;
            TMP_MAT.makeBasis(TMP_RIGHT, TMP_UP, TMP_NORMAL);
            this.root.position.copy(TMP_CENTER);
            this.root.quaternion.setFromRotationMatrix(TMP_MAT);
            this.enforceDistantBackdropFloorClearance();
            return;
        }
        // Legacy (non-distant) placement kinds retain their card-frame-relative pose.
        if (selection.placementKind === 'home-centered') {
            TMP_CENTER.addScaledVector(TMP_NORMAL, -1.85).addScaledVector(TMP_UP, 0.16);
            this.root.scale.setScalar(Math.max(0.001, width / 17.6 * 4.10 * XR_INDEXED_BOX_ART_VISUAL_SCALE_MULTIPLIER));
        }
        else if (selection.placementKind === 'project-upper-corner') {
            TMP_CENTER
                .addScaledVector(TMP_RIGHT, width * 0.58)
                .addScaledVector(TMP_UP, height * 0.74)
                .addScaledVector(TMP_NORMAL, -2.15);
            this.root.scale.setScalar(Math.max(0.001, width / 17.8 * 3.70 * XR_INDEXED_BOX_ART_VISUAL_SCALE_MULTIPLIER));
        }
        else {
            TMP_CENTER.addScaledVector(TMP_NORMAL, -1.65).addScaledVector(TMP_UP, 0.14);
            this.root.scale.setScalar(Math.max(0.001, width / 17.6 * 3.25 * XR_INDEXED_BOX_ART_VISUAL_SCALE_MULTIPLIER));
        }
        this.root.userData.jamosXRBoxArtDistantBackdrop = true;
        this.root.userData.jamosXRBoxArtDistanceBehindCardRailPlane = selection.placementKind.includes('project') ? 2.15 : 1.85;
        this.root.userData.jamosXRBoxArtBlocksCardRail = false;
        this.root.userData.jamosXRUsesCameraFacing = false;
        this.root.userData.jamosXRUsesHeadTracking = false;
        TMP_MAT.makeBasis(TMP_RIGHT, TMP_UP, TMP_NORMAL);
        this.root.position.copy(TMP_CENTER);
        this.root.quaternion.setFromRotationMatrix(TMP_MAT);
    }
}
