import * as THREE from 'three';
import { createGLTFLoader } from '../../gltf/createGLTFLoader.js';
import { loadGLTFWithJamOSAssetFallback, resolveJamOSAssetUrl } from '../../AssetUrlResolver.js';
import { JAM_OS_XR_ASSETS, JAM_OS_XR_SEMANTIC_CONTRACTS, } from './JamOSXRAssetManifest.js';
import { getJamOSXRBuildTimeBoundsAtlasEntry } from './JamOSXRAssetBoundsAtlas.js';
import { releaseXRFrontStageDepthTestInvariant } from '../surfaces/XRFrontStagePanelAuthority.js';
import { getXRBakedUILuminanceDiagnostics, getXRBakedUILuminanceMode, registerAuthoredXRUIRoot, unregisterXRBakedUILuminanceRoot, } from './JamOSXRBakedUILuminanceAuthority.js';
const warnOnceKeys = new Set();
function warnOnce(key, ...args) {
    if (warnOnceKeys.has(key))
        return;
    warnOnceKeys.add(key);
    try {
        console.warn(...args);
    }
    catch { }
}
function resolveXRCullingPolicy(entry, obj) {
    if (entry.cullingPolicy)
        return entry.cullingPolicy;
    if (entry.kind === 'hit-target-proxy')
        return 'always-visible';
    if (entry.kind === 'button' && /control|cursor|reticle|hit|proxy/i.test(`${entry.id} ${obj?.name ?? ''}`))
        return 'always-visible';
    if (entry.kind === 'layout' && /static-controls|top-layout|bottom|control/i.test(entry.id))
        return 'manual-boundary';
    return 'normal';
}
function shouldDisableFrustumCullingForObject(entry, obj) {
    return resolveXRCullingPolicy(entry, obj) === 'always-visible';
}
function countGeometry(root) {
    const materialSet = new Set();
    const transparentSet = new Set();
    let meshes = 0;
    let triangles = 0;
    root.traverse((obj) => {
        const mesh = obj;
        if (!mesh.isMesh)
            return;
        meshes += 1;
        const geo = mesh.geometry;
        const pos = geo?.getAttribute?.('position');
        triangles += geo?.index ? Math.floor(geo.index.count / 3) : pos ? Math.floor(pos.count / 3) : 0;
        const mats = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
        for (const mat of mats) {
            if (!mat)
                continue;
            materialSet.add(mat);
            if (mat.transparent || Number(mat.opacity ?? 1) < 1)
                transparentSet.add(mat);
        }
    });
    return { meshes, triangles, materials: materialSet.size, transparentMaterials: transparentSet.size };
}
function boundsFor(root) {
    const box = new THREE.Box3().setFromObject(root);
    if (!Number.isFinite(box.min.x) || !Number.isFinite(box.max.x))
        return null;
    const size = new THREE.Vector3();
    box.getSize(size);
    return {
        min: [box.min.x, box.min.y, box.min.z],
        max: [box.max.x, box.max.y, box.max.z],
        size: [size.x, size.y, size.z],
    };
}
function resolvePrecomputedMetrics(entry) {
    const explicit = entry?.runtimeOptimization?.precomputedMetrics ?? null;
    if (explicit)
        return { metrics: explicit, source: 'manifest-precomputed-metrics' };
    const atlasPolicy = entry?.runtimeOptimization?.boundsAtlasCertification ?? null;
    if (atlasPolicy?.mode !== 'build-time-local-aabb-if-present')
        return { metrics: null, source: null };
    const atlasEntry = getJamOSXRBuildTimeBoundsAtlasEntry(entry.id, entry.src);
    if (!atlasEntry?.bounds)
        return { metrics: null, source: null };
    return {
        metrics: {
            bounds: {
                min: [...atlasEntry.bounds.min],
                max: [...atlasEntry.bounds.max],
                size: [...atlasEntry.bounds.size],
                center: [...atlasEntry.bounds.center],
            },
        },
        source: 'build-time-bounds-atlas',
    };
}
function resolveResidencyPolicy(entry) {
    const requested = entry?.runtimeOptimization?.residencyPolicy?.mode ?? 'mounted-hidden';
    return requested === 'park-loaded-hidden' && entry?.disposePolicy === 'cache-hidden'
        ? 'park-loaded-hidden'
        : 'mounted-hidden';
}
function resolveStaticTransformCertification(entry) {
    return entry?.runtimeOptimization?.staticTransformCertification ?? null;
}
function certifyStaticTransformSubtree(entry, root) {
    const policy = resolveStaticTransformCertification(entry);
    if (!root || policy?.mode !== 'freeze-authored-instance-subtree')
        return { certified: false, frozenNodes: 0, skippedNodes: 0 };
    let frozenNodes = 0;
    let skippedNodes = 0;
    root.traverse((obj) => {
        // PASS69.509: certification is opt-in per authored asset. Never freeze
        // skin/bone transform authorities or a node explicitly marked dynamic.
        if (obj.isBone || obj.isSkinnedMesh || obj.userData?.jamosXRTransformAuthority) {
            skippedNodes += 1;
            return;
        }
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
        obj.userData = {
            ...(obj.userData ?? {}),
            jamosXRStaticTransformCertified: true,
            jamosXRStaticTransformCertificationMode: policy.mode,
        };
        frozenNodes += 1;
    });
    return { certified: true, frozenNodes, skippedNodes };
}
export class JamOSXRAssetRegistry {
    loader = createGLTFLoader();
    records = new Map();
    runtimeResources = new Map();
    constructor(entries = JAM_OS_XR_ASSETS) {
        for (const entry of Object.values(entries))
            this.records.set(entry.id, this.makeRecord(entry));
    }
    getEntry(id) {
        return this.records.get(id)?.entry ?? null;
    }
    getPrecomputedMetrics(id) {
        const entry = this.records.get(id)?.entry ?? null;
        return entry ? resolvePrecomputedMetrics(entry).metrics : null;
    }
    getCertifiedLocalBounds(id) {
        const record = this.records.get(id);
        if (!record?.bounds || record.boundsSource !== 'build-time-bounds-atlas')
            return null;
        return {
            min: [...record.bounds.min],
            max: [...record.bounds.max],
            size: [...record.bounds.size],
            center: [...record.bounds.center],
            source: record.boundsSource,
        };
    }
    ensure(id) {
        const record = this.records.get(id);
        if (!record) {
            warnOnce(`missing-entry:${id}`, `[Pass69.136][XRAssetRegistry] missing asset entry: ${id}`);
            return Promise.resolve(null);
        }
        if (record.loaded && record.prototypeRoot)
            return Promise.resolve(record.prototypeRoot);
        if (record.failed)
            return Promise.resolve(null);
        if (record.promise)
            return record.promise;
        if (!record.entry.src || record.entry.src.endsWith('.json')) {
            record.loaded = true;
            record.failed = false;
            record.promise = Promise.resolve(null);
            return record.promise.finally(() => { record.promise = null; });
        }
        const resolvedSrc = resolveJamOSAssetUrl(record.entry.src);
        record.resolvedSrc = resolvedSrc;
        record.loadAttempts += 1;
        record.lastLoadStartedAt = Date.now();
        record.promise = new Promise((resolve) => {
            loadGLTFWithJamOSAssetFallback(this.loader, record.entry.src, (gltf) => {
                const root = gltf.scene || new THREE.Group();
                root.name = `JamOSXRAuthoredPrototype_${record.entry.id}`;
                this.normalizePrototype(record.entry, root);
                record.prototypeRoot = root;
                record.loaded = true;
                record.failed = false;
                record.error = null;
                record.lastLoadError = null;
                record.lastLoadCompletedAt = Date.now();
                const resolvedPrecomputed = resolvePrecomputedMetrics(record.entry);
                const precomputed = resolvedPrecomputed.metrics;
                if (precomputed?.bounds) {
                    record.bounds = {
                        min: [...precomputed.bounds.min],
                        max: [...precomputed.bounds.max],
                        size: [...precomputed.bounds.size],
                        center: [...(precomputed.bounds.center ?? [
                            (precomputed.bounds.min[0] + precomputed.bounds.max[0]) * 0.5,
                            (precomputed.bounds.min[1] + precomputed.bounds.max[1]) * 0.5,
                            (precomputed.bounds.min[2] + precomputed.bounds.max[2]) * 0.5,
                        ])],
                    };
                    record.boundsSource = resolvedPrecomputed.source;
                }
                else {
                    record.bounds = boundsFor(root);
                    record.boundsSource = 'runtime-setFromObject';
                }
                if (precomputed?.geometry) {
                    record.meshes = Number(precomputed.geometry.meshes) || 0;
                    record.triangles = Number(precomputed.geometry.triangles) || 0;
                    record.materials = Number(precomputed.geometry.materials) || 0;
                    record.transparentMaterials = Number(precomputed.geometry.transparentMaterials) || 0;
                }
                else {
                    Object.assign(record, countGeometry(root));
                }
                resolve(root);
            }, undefined, (error, attemptedUrls) => {
                record.loaded = false;
                record.failed = true;
                record.error = error instanceof Error ? error.message : String(error ?? 'load failed');
                record.lastLoadCompletedAt = Date.now();
                record.lastLoadError = {
                    message: record.error,
                    authoredSrc: record.entry.src,
                    resolvedSrc,
                    attemptedUrls: attemptedUrls ?? [resolvedSrc],
                };
                warnOnce(`load-failed:${record.entry.id}`, `[Pass69.136][XRAssetRegistry] failed to load authored XR asset ${record.entry.id}: ${resolvedSrc}`, error);
                resolve(null);
            });
        }).finally(() => { record.promise = null; });
        return record.promise;
    }
    retryFailed(id) {
        const record = this.records.get(id);
        if (!record) {
            warnOnce(`missing-entry:${id}`, `[Pass69.366][XRAssetRegistry] missing asset entry for retry: ${id}`);
            return Promise.resolve(null);
        }
        if (record.loaded && record.prototypeRoot)
            return Promise.resolve(record.prototypeRoot);
        if (record.promise)
            return record.promise;
        if (!record.failed)
            return this.ensure(id);
        record.failed = false;
        record.error = null;
        return this.ensure(id);
    }
    createInstance(id, opts = {}) {
        const record = this.records.get(id);
        if (!record?.prototypeRoot || !record.loaded || record.failed)
            return null;
        const group = new THREE.Group();
        group.name = opts.name ?? `JamOSXRAuthoredInstance_${id}`;
        group.userData = {
            ...(group.userData ?? {}),
            jamosXRAssetId: id,
            jamosXRAssetKind: record.entry.kind,
            jamosXRVisualOwner: record.entry.owner,
            jamosXRLogicOwner: this.resolveLogicOwner(record.entry.id),
            jamosXRSemanticRole: record.entry.semanticRole,
            jamosXRGeneratedFallback: false,
            jamosXRDormancyState: 'loaded-hidden',
            jamosXRAuthoredMeshCounterpart: true,
        };
        const clone = record.prototypeRoot.clone(true);
        clone.name = `${group.name}_Model`;
        clone.traverse((obj) => {
            obj.frustumCulled = !shouldDisableFrustumCullingForObject(record.entry, obj);
            obj.userData = {
                ...(obj.userData ?? {}),
                jamosXRAssetId: id,
                jamosXRAssetKind: record.entry.kind,
                jamosXRVisualOwner: record.entry.owner,
                jamosXRLogicOwner: this.resolveLogicOwner(record.entry.id),
                jamosXRSemanticRole: record.entry.semanticRole,
                jamosXRGeneratedFallback: false,
                jamosXRAuthoredMeshCounterpart: true,
            };
            const mesh = obj;
            if (!mesh.isMesh)
                return;
            mesh.renderOrder = opts.renderOrder ?? mesh.renderOrder;
            mesh.castShadow = false;
            mesh.receiveShadow = false;
        });
        group.add(clone);
        const staticTransformCertification = certifyStaticTransformSubtree(record.entry, clone);
        group.userData.jamosXRStaticTransformCertified = staticTransformCertification.certified;
        group.userData.jamosXRStaticTransformFrozenNodes = staticTransformCertification.frozenNodes;
        group.userData.jamosXRStaticTransformSkippedNodes = staticTransformCertification.skippedNodes;
        // Registration occurs before the instance can become visible, preventing a
        // one-frame PBR flash and avoiding PBR program compilation in active XR UI.
        // Assets that explicitly request preserve-authored retain their authored
        // KHR_materials_unlit/emissive material contract instead of being rewritten.
        if (record.entry.materialPolicy !== 'preserve-authored')
            registerAuthoredXRUIRoot(clone, record.entry);
        else
            clone.userData.jamosXRPreservedAuthoredMaterialPolicy = true;
        group.userData.jamosXRSemanticBatchResults = clone.userData.jamosXRSemanticBatchResults ?? null;
        group.userData.jamosXRSemanticBatchDrawSubmissionsRemoved = Number(clone.userData.jamosXRSemanticBatchDrawSubmissionsRemoved) || 0;
        group.userData.jamosXRSemanticBatchTriangleCountPreserved = clone.userData.jamosXRSemanticBatchTriangleCountPreserved !== false;
        group.visible = false;
        group.userData.jamosXRResidencyState = 'mounted';
        this.registerRuntimeResource(group, id, 'loaded-hidden');
        return group;
    }
    releaseInstance(root) {
        if (!root)
            return;
        releaseXRFrontStageDepthTestInvariant(root);
        root.traverse((obj) => unregisterXRBakedUILuminanceRoot(obj));
        const resource = this.runtimeResources.get(root.uuid);
        if (resource?.parked) {
            resource.parked = false;
            resource.parkingParent = null;
            resource.parkingSiblingIndex = -1;
        }
        this.runtimeResources.delete(root.uuid);
    }
    registerRuntimeResource(root, assetId, state) {
        const entry = this.getEntry(assetId);
        if (!entry)
            return;
        this.runtimeResources.set(root.uuid, {
            id: root.name || root.uuid,
            owner: entry.owner,
            logicOwner: this.resolveLogicOwner(assetId),
            visualOwner: entry.owner,
            semanticRole: entry.semanticRole,
            assetId,
            root,
            activeSurfaces: ['xr-vr', 'xr-ar'],
            visible: root.visible,
            inputActive: false,
            updatePolicy: entry.updatePolicy,
            dormancyState: state,
            generatedFallbackId: entry.fallback?.id,
            authoredCounterpartId: assetId,
            residencyPolicy: resolveResidencyPolicy(entry),
            parked: false,
            parkingParent: null,
            parkingSiblingIndex: -1,
            parkingCount: 0,
            wakeCount: 0,
            staticTransformCertified: !!root.userData.jamosXRStaticTransformCertified,
            staticTransformFrozenNodes: Number(root.userData.jamosXRStaticTransformFrozenNodes) || 0,
            staticTransformSkippedNodes: Number(root.userData.jamosXRStaticTransformSkippedNodes) || 0,
            semanticBatchResults: root.userData.jamosXRSemanticBatchResults ?? null,
            semanticBatchDrawSubmissionsRemoved: Number(root.userData.jamosXRSemanticBatchDrawSubmissionsRemoved) || 0,
            semanticBatchTriangleCountPreserved: root.userData.jamosXRSemanticBatchTriangleCountPreserved !== false,
        });
    }
    setDormancy(root, state, reason = 'manual') {
        if (!root)
            return;
        const resource = this.runtimeResources.get(root.uuid);
        if (resource?.parked && state !== 'loaded-hidden' && state !== 'disposed' && state !== 'unloaded')
            this.restoreParkedResource(resource, reason);
        root.userData.jamosXRDormancyState = state;
        root.userData.jamosXRLastDirtyReason = reason;
        if (resource) {
            resource.dormancyState = state;
            resource.visible = root.visible;
            resource.inputActive = !!root.userData.jamosXRInputActive;
            resource.lastDirtyReason = reason;
            if (state === 'loaded-hidden' && resource.residencyPolicy === 'park-loaded-hidden')
                this.parkLoadedHiddenResource(resource, reason);
        }
    }
    parkLoadedHiddenResource(resource, reason = 'loaded-hidden') {
        const root = resource?.root;
        if (!root || resource.parked || !root.parent)
            return false;
        const parent = root.parent;
        const siblingIndex = parent.children.indexOf(root);
        resource.parkingParent = parent;
        resource.parkingSiblingIndex = siblingIndex;
        resource.parked = true;
        resource.parkingCount += 1;
        root.userData.jamosXRResidencyState = 'parked-loaded';
        root.userData.jamosXRResidencyReason = reason;
        root.userData.jamosXRResidencyOriginalParent = parent.name || parent.uuid;
        root.userData.jamosXRResidencyOriginalSiblingIndex = siblingIndex;
        parent.remove(root);
        return true;
    }
    restoreParkedResource(resource, reason = 'wake') {
        const root = resource?.root;
        const parent = resource?.parkingParent;
        if (!root || !resource.parked || !parent)
            return false;
        if (root.parent && root.parent !== parent)
            root.parent.remove(root);
        if (root.parent !== parent)
            parent.add(root);
        const currentIndex = parent.children.indexOf(root);
        const requestedIndex = Math.max(0, Math.min(resource.parkingSiblingIndex, parent.children.length - 1));
        if (currentIndex >= 0 && currentIndex !== requestedIndex) {
            parent.children.splice(currentIndex, 1);
            parent.children.splice(requestedIndex, 0, root);
        }
        resource.parked = false;
        resource.wakeCount += 1;
        resource.parkingParent = null;
        resource.parkingSiblingIndex = -1;
        root.userData.jamosXRResidencyState = 'mounted';
        root.userData.jamosXRResidencyReason = reason;
        return true;
    }
    markVisible(root, visible, reason = 'visibility-changed') {
        if (!root)
            return;
        root.visible = !!visible;
        this.setDormancy(root, visible ? 'visible-idle' : 'loaded-hidden', reason);
    }
    getReport() {
        const assets = {};
        for (const [id, record] of this.records) {
            assets[id] = {
                src: record.entry.src,
                resolvedSrc: record.resolvedSrc,
                kind: record.entry.kind,
                owner: record.entry.owner,
                semanticRole: record.entry.semanticRole,
                activation: record.entry.activation,
                updatePolicy: record.entry.updatePolicy,
                fallback: record.entry.fallback ?? null,
                loaded: record.loaded,
                failed: record.failed,
                error: record.error,
                lastLoadError: record.lastLoadError,
                loadAttempts: record.loadAttempts,
                lastLoadStartedAt: record.lastLoadStartedAt,
                lastLoadCompletedAt: record.lastLoadCompletedAt,
                bounds: record.bounds,
                boundsSource: record.boundsSource,
                meshes: record.meshes,
                triangles: record.triangles,
                sourceMaterials: record.materials,
                sourceTransparentMaterials: record.transparentMaterials,
                materialLuminanceMode: getXRBakedUILuminanceMode(),
                materialAuthority: 'central-unlit-composition',
                expectedRoots: record.entry.expectedRoots ?? [],
                runtimeOptimization: record.entry.runtimeOptimization ?? null,
            };
        }
        const resources = Array.from(this.runtimeResources.values()).map((resource) => ({
            id: resource.id,
            owner: resource.owner,
            logicOwner: resource.logicOwner,
            visualOwner: resource.visualOwner,
            semanticRole: resource.semanticRole,
            assetId: resource.assetId,
            visible: resource.root?.visible ?? resource.visible,
            inputActive: !!resource.root?.userData?.jamosXRInputActive,
            updatePolicy: resource.updatePolicy,
            dormancyState: resource.root?.userData?.jamosXRDormancyState ?? resource.dormancyState,
            generatedFallbackId: resource.generatedFallbackId,
            lastDirtyReason: resource.root?.userData?.jamosXRLastDirtyReason ?? resource.lastDirtyReason ?? null,
            residencyPolicy: resource.residencyPolicy,
            residencyState: resource.parked ? 'parked-loaded' : 'mounted',
            parked: resource.parked,
            parkingCount: resource.parkingCount,
            wakeCount: resource.wakeCount,
            staticTransformCertified: resource.staticTransformCertified,
            staticTransformFrozenNodes: resource.staticTransformFrozenNodes,
            staticTransformSkippedNodes: resource.staticTransformSkippedNodes,
            semanticBatchDrawSubmissionsRemoved: resource.semanticBatchDrawSubmissionsRemoved,
            semanticBatchTriangleCountPreserved: resource.semanticBatchTriangleCountPreserved,
            semanticBatchResults: resource.semanticBatchResults,
        }));
        return {
            assets,
            resources,
            semanticContracts: JAM_OS_XR_SEMANTIC_CONTRACTS,
            unlitMaterialAuthority: getXRBakedUILuminanceDiagnostics(),
        };
    }
    makeRecord(entry) {
        return {
            entry,
            prototypeRoot: null,
            promise: null,
            loaded: false,
            failed: false,
            error: null,
            resolvedSrc: null,
            lastLoadError: null,
            loadAttempts: 0,
            lastLoadStartedAt: 0,
            lastLoadCompletedAt: 0,
            bounds: null,
            boundsSource: null,
            meshes: 0,
            triangles: 0,
            materials: 0,
            transparentMaterials: 0,
        };
    }
    normalizePrototype(entry, root) {
        root.userData = {
            ...(root.userData ?? {}),
            jamosXRAssetId: entry.id,
            jamosXRAssetKind: entry.kind,
            jamosXRVisualOwner: entry.owner,
            jamosXRLogicOwner: this.resolveLogicOwner(entry.id),
            jamosXRSemanticRole: entry.semanticRole,
            jamosXRGeneratedFallback: false,
            jamosXRAuthoredMeshPrototype: true,
            jamosXRDormancyState: 'loaded-hidden',
        };
        root.traverse((obj) => {
            obj.frustumCulled = !shouldDisableFrustumCullingForObject(entry, obj);
            obj.userData = {
                ...(obj.userData ?? {}),
                jamosXRAssetId: entry.id,
                jamosXRAssetKind: entry.kind,
                jamosXRVisualOwner: entry.owner,
                jamosXRLogicOwner: this.resolveLogicOwner(entry.id),
                jamosXRSemanticRole: entry.semanticRole,
                jamosXRGeneratedFallback: false,
                jamosXRAuthoredMeshPrototype: true,
            };
            const mesh = obj;
            if (!mesh.isMesh)
                return;
            mesh.castShadow = false;
            mesh.receiveShadow = false;
        });
    }
    resolveLogicOwner(assetId) {
        const contract = JAM_OS_XR_SEMANTIC_CONTRACTS.find((item) => item.resourceId === assetId);
        return contract?.logicOwner ?? this.records.get(assetId)?.entry.owner ?? 'unknown';
    }
}
export const sharedJamOSXRAssetRegistry = new JamOSXRAssetRegistry();
