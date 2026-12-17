import * as THREE from "three";
export const XR_INTERACTION_TARGET_KEY = "__jamosXRInteractionTarget";
export const XR_INTERACTION_LAYER = 7;
const XR_INTERACTION_PRIORITY_RAYCAST_SCALE = 1000;
const XR_INTERACTION_OCCLUSION_EPSILON_METERS = 0.0005;
function isObjectWithinRoots(object, roots) {
    if (!object)
        return false;
    if (!roots.length)
        return true;
    for (const root of roots) {
        if (object === root)
            return true;
        let cursor = object.parent;
        while (cursor) {
            if (cursor === root)
                return true;
            cursor = cursor.parent;
        }
    }
    return false;
}
function modalityAllowed(target, modality) {
    if (!modality || !target.acceptedModalities?.length)
        return true;
    return target.acceptedModalities.includes(modality);
}
function interactionAllowed(target, interactionType) {
    if (!interactionType || !target.acceptedInteractionTypes?.length)
        return true;
    return target.acceptedInteractionTypes.includes(interactionType);
}
export class XRInteractionTargetRegistry {
    targetsByObject = new WeakMap();
    objectById = new Map();
    targetsById = new Map();
    objectsByGroupId = new Map();
    revision = 0;
    cacheRevision = -1;
    cachedAllTargets = [];
    filteredTargetScratch = [];
    broadPhaseCandidateScratch = [];
    intersectionScratch = [];
    broadPhaseShadowIntersectionScratch = [];
    broadPhaseShadowHitScratch = [];
    broadPhaseSphereScratch = new THREE.Sphere();
    broadPhaseEnabled = true;
    broadPhaseDisabledReason = null;
    broadPhaseShadowValidationEnabled = true;
    broadPhaseShadowValidatedRevision = -1;
    broadPhaseRaycasts = 0;
    broadPhaseInputObjects = 0;
    broadPhaseCandidateObjects = 0;
    broadPhaseRejectedObjects = 0;
    broadPhaseBypassedObjects = 0;
    broadPhaseShadowSamples = 0;
    broadPhaseShadowMismatches = 0;
    broadPhaseLastShadowMismatch = null;
    laneCache = new Map();
    laneCacheHits = 0;
    laneCacheMisses = 0;
    debugPrimitiveProxyVisible = false;
    mutationDepth = 0;
    pendingCacheInvalidation = false;
    pendingInvalidationReasons = new Set();
    batchCommitCount = 0;
    directInvalidationCount = 0;
    deferredInvalidationCount = 0;
    lastBatchReason = 'never';
    groupIdForTarget(target) {
        return String(target?.groupId ?? target?.userData?.groupId ?? target?.layer ?? "default");
    }
    isRaycastEnabled(object) {
        if (!object)
            return false;
        const data = object.userData ?? {};
        if (data.ignoreXRRaycast === true)
            return false;
        if (data.jamosXRInputActive === false)
            return false;
        return object.visible !== false;
    }
    interactionOnlyRenderSeparationTransitions = 0;
    interactionOnlyRenderRestorationTransitions = 0;
    interactionOnlyRenderPolicyErrors = 0;
    interactionOnlyRenderLastSeparatedId = null;
    materialHasNoRenderSideEffects(material) {
        if (!material)
            return false;
        if (Array.isArray(material))
            return material.length > 0 && material.every((entry) => this.materialHasNoRenderSideEffects(entry));
        // PASS69.509 Zenith interaction-only render separation: a material is
        // certifiable only when the normal render pass cannot write color, depth,
        // or stencil state. Opacity alone is intentionally not sufficient.
        return material.colorWrite === false
            && material.depthWrite === false
            && material.stencilWrite !== true;
    }
    hasCustomRenderCallbacks(object) {
        if (!object)
            return false;
        const prototype = THREE.Object3D?.prototype ?? null;
        if (!prototype)
            return true;
        if (typeof object.onBeforeRender === 'function' && object.onBeforeRender !== prototype.onBeforeRender)
            return true;
        if (typeof object.onAfterRender === 'function' && object.onAfterRender !== prototype.onAfterRender)
            return true;
        return false;
    }
    isCertifiedInteractionOnlyRenderObject(object) {
        if (!object?.isMesh || this.hasCustomRenderCallbacks(object))
            return false;
        const data = object.userData ?? {};
        if (data.jamosXRNoRenderedPixels === false || data.jamosXRDevMenuPrimitiveVisible === true)
            return false;
        const explicitInputOnly = data.jamosXRInputOnlyHitTarget === true
            && data.jamosXRNoRenderedPixels === true;
        const explicitProxy = data.jamosXRHitProxy === true
            || data.jamosXRPrimitiveProxy === true
            || data.nonVisualInteractionProxy === true
            || data.jamosXRCardBodyHitPanel === true;
        if (!explicitInputOnly && !explicitProxy)
            return false;
        return this.materialHasNoRenderSideEffects(object.material);
    }
    applyInteractionLayer(object) {
        if (!object?.layers)
            return;
        const data = object.userData ?? (object.userData = {});
        try {
            if (this.isCertifiedInteractionOnlyRenderObject(object)) {
                if (data.jamosXRInteractionOnlyRenderSeparated !== true) {
                    // Preserve the exact pre-optimization layer contract so explicit
                    // developer visualization or a future material-state change can
                    // restore the object without assuming layer 0 ownership.
                    data.jamosXRInteractionOnlyPriorLayerMask = object.layers.mask;
                    data.jamosXRInteractionOnlyRenderSeparated = true;
                    data.jamosXRInteractionOnlyRenderSeparationAuthority = 'PASS69.509-certified-input-only-no-color-depth-stencil-writes';
                    this.interactionOnlyRenderSeparationTransitions += 1;
                    this.interactionOnlyRenderLastSeparatedId = String(data?.[XR_INTERACTION_TARGET_KEY]?.id ?? object.name ?? object.uuid ?? 'unnamed');
                }
                object.layers.set(XR_INTERACTION_LAYER);
                return;
            }
            if (data.jamosXRInteractionOnlyRenderSeparated === true) {
                const priorMask = Number.isInteger(data.jamosXRInteractionOnlyPriorLayerMask)
                    ? data.jamosXRInteractionOnlyPriorLayerMask
                    : 1;
                object.layers.mask = priorMask;
                data.jamosXRInteractionOnlyRenderSeparated = false;
                this.interactionOnlyRenderRestorationTransitions += 1;
            }
            object.layers.enable(XR_INTERACTION_LAYER);
        }
        catch {
            this.interactionOnlyRenderPolicyErrors += 1;
        }
    }
    invalidateRaycastCaches(reason = 'unspecified') {
        if (this.mutationDepth > 0) {
            this.pendingCacheInvalidation = true;
            this.pendingInvalidationReasons.add(reason);
            this.deferredInvalidationCount += 1;
            return;
        }
        this.commitRaycastCacheInvalidation(reason);
    }
    commitRaycastCacheInvalidation(reason) {
        this.revision++;
        this.cacheRevision = -1;
        this.laneCache.clear();
        this.directInvalidationCount += 1;
        this.lastBatchReason = reason;
    }
    beginBatchMutation(reason = 'interaction-target-batch') {
        this.mutationDepth += 1;
        if (this.mutationDepth === 1) {
            this.pendingCacheInvalidation = false;
            this.pendingInvalidationReasons.clear();
            this.lastBatchReason = reason;
        }
    }
    endBatchMutation(reason = 'interaction-target-batch') {
        if (this.mutationDepth <= 0)
            return;
        this.mutationDepth -= 1;
        if (this.mutationDepth > 0)
            return;
        this.batchCommitCount += 1;
        if (this.pendingCacheInvalidation) {
            const reasons = Array.from(this.pendingInvalidationReasons);
            this.pendingCacheInvalidation = false;
            this.pendingInvalidationReasons.clear();
            this.commitRaycastCacheInvalidation(`${reason}:${reasons.join('|') || 'mutated'}`);
        }
    }
    runBatchMutation(reason, mutation) {
        this.beginBatchMutation(reason);
        try {
            return mutation();
        }
        finally {
            this.endBatchMutation(reason);
        }
    }
    syncPrimitiveDebugMaterial(object) {
        if (!object)
            return;
        const data = object.userData ?? {};
        const mesh = object;
        if (!mesh.isMesh || (!data.jamosXRPrimitiveProxy && !data.jamosXRCardBodyHitPanel))
            return;
        if (!data.jamosXRInvisibleMaterial && mesh.material)
            data.jamosXRInvisibleMaterial = mesh.material;
        // Authored-texture primitive diagnostics have two supported forms:
        // - Existing bottom controls keep an invisible interaction mesh plus a
        //   developer-only PNG child because their transparent carriers are broad.
        // - PASS69.213 MP3 controls use the authored PNG plane itself as the sole
        //   interaction proxy. Prims swaps that one mesh's material; no generated
        //   wireframe/rounded proxy or duplicate primary PNG child exists.
        if (data.jamosXRPrimitiveProxyUsesAuthoredTexture) {
            const invisibleMaterial = data.jamosXRInvisibleMaterial;
            const externallyOwnedVisibility = data.jamosXRPrimitiveProxyVisibilityExternallyOwned === true;
            const textureReady = data.jamosXRPrimitiveProxyTextureReady !== false;
            const active = this.debugPrimitiveProxyVisible
                && textureReady
                && data.jamosXRInputActive !== false
                && data.ignoreXRRaycast !== true
                && (!externallyOwnedVisibility || object.visible !== false);
            const usesSelfAuthoredTexture = data.jamosXRPrimitiveProxyUsesSelfAuthoredTexture === true;
            if (usesSelfAuthoredTexture) {
                let visibleMaterial = data.jamosXRPrimitiveProxyVisibleMaterial;
                if (active && !visibleMaterial && typeof data.jamosXRPrimitiveProxyVisibleMaterialFactory === 'function') {
                    try {
                        visibleMaterial = data.jamosXRPrimitiveProxyVisibleMaterialFactory(object);
                        if (visibleMaterial)
                            data.jamosXRPrimitiveProxyVisibleMaterial = visibleMaterial;
                    }
                    catch (error) {
                        data.jamosXRPrimitiveProxyVisibleMaterialFactoryError = String(error?.message ?? error);
                    }
                }
                if (active && visibleMaterial)
                    mesh.material = visibleMaterial;
                else if (invisibleMaterial)
                    mesh.material = invisibleMaterial;
                data.jamosXRPrimitiveProxySelfVisualActive = active && !!visibleMaterial;
            }
            else if (invisibleMaterial) {
                mesh.material = invisibleMaterial;
            }
            if (Array.isArray(mesh.material))
                mesh.material.forEach((m) => { try {
                    m.needsUpdate = true;
                }
                catch { } });
            else
                try {
                    mesh.material.needsUpdate = true;
                }
                catch { }
            let debugVisual = data.jamosXRPrimitiveProxyDebugVisual;
            if (active && !debugVisual && typeof data.jamosXRPrimitiveProxyDebugVisualFactory === 'function') {
                try {
                    const created = data.jamosXRPrimitiveProxyDebugVisualFactory(object);
                    if (created) {
                        debugVisual = created;
                        data.jamosXRPrimitiveProxyDebugVisual = created;
                        if (created.parent !== object)
                            object.add(created);
                        created.userData.jamosXRPrimitiveProxyLazyCreated = true;
                    }
                }
                catch (error) {
                    data.jamosXRPrimitiveProxyDebugVisualFactoryError = String(error?.message ?? error);
                }
            }
            if (debugVisual) {
                debugVisual.visible = active;
                debugVisual.traverse((obj) => {
                    obj.visible = active;
                    obj.frustumCulled = false;
                    obj.userData.jamosXRInputActive = false;
                    obj.userData.ignoreXRRaycast = true;
                    const visualMesh = obj;
                    if (visualMesh.isMesh) {
                        const material = visualMesh.material;
                        if (Array.isArray(material))
                            material.forEach((m) => { try {
                                m.needsUpdate = true;
                            }
                            catch { } });
                        else
                            try {
                                material && (material.needsUpdate = true);
                            }
                            catch { }
                    }
                });
            }
            data.jamosXRDevMenuPrimitiveVisible = active;
            const debugVisibilityChanged = data.jamosXRPrimitiveProxyDebugVisibilityChanged;
            if (typeof debugVisibilityChanged === 'function') {
                try {
                    debugVisibilityChanged(this.debugPrimitiveProxyVisible, active, object);
                }
                catch (error) {
                    data.jamosXRPrimitiveProxyDebugVisibilityChangedError = String(error?.message ?? error);
                }
            }
            if (!externallyOwnedVisibility)
                object.visible = true;
            if (active && !externallyOwnedVisibility) {
                let cursor = object.parent;
                let safety = 0;
                while (cursor && safety++ < 8) {
                    cursor.visible = true;
                    if (cursor.name === 'XRStaticControlSurfacePresenterRoot')
                        break;
                    if (cursor.userData?.jamosXRVisualOwner === 'XRStaticControlSurfacePresenter')
                        break;
                    cursor = cursor.parent;
                }
                mesh.renderOrder = Math.max(mesh.renderOrder ?? 0, 20000);
                if (usesSelfAuthoredTexture) {
                    data.jamosXRMP3TexturedPrimitiveVisibilitySynced = true;
                    data.jamosXRMP3TexturedPrimitiveVisibilityAuthority = 'PASS69.213-Prims-material-swap-on-single-PNG-proxy';
                }
                else {
                    data.jamosXRBottomTexturedPrimitiveVisibilitySynced = true;
                    data.jamosXRBottomTexturedPrimitiveVisibilityAuthority = 'PASS69.102-XRDeveloperPanel-Prims-child-visual-only';
                }
            }
            return;
        }
        if (!data.jamosXRDebugMaterial) {
            data.jamosXRDebugMaterial = new THREE.MeshBasicMaterial({
                color: 0x00eaff,
                transparent: true,
                opacity: 0.18,
                depthWrite: false,
                depthTest: false,
                colorWrite: true,
                wireframe: true,
                toneMapped: false,
                side: THREE.DoubleSide,
            });
        }
        const debugMaterial = data.jamosXRDebugMaterial;
        const invisibleMaterial = data.jamosXRInvisibleMaterial;
        mesh.material = this.debugPrimitiveProxyVisible ? (debugMaterial ?? mesh.material) : (invisibleMaterial ?? mesh.material);
        if (Array.isArray(mesh.material))
            mesh.material.forEach((m) => { try {
                m.needsUpdate = true;
            }
            catch { } });
        else
            try {
                mesh.material.needsUpdate = true;
            }
            catch { }
        data.jamosXRDevMenuPrimitiveVisible = this.debugPrimitiveProxyVisible;
        object.visible = true;
    }
    register(object, target) {
        const hydrated = {
            ...target,
            object: target.object ?? object,
            root: target.root ?? object,
        };
        this.targetsByObject.set(object, hydrated);
        this.objectById.set(hydrated.id, object);
        this.targetsById.set(hydrated.id, hydrated);
        const groupId = this.groupIdForTarget(hydrated);
        if (!this.objectsByGroupId.has(groupId))
            this.objectsByGroupId.set(groupId, new Set());
        this.objectsByGroupId.get(groupId)?.add(object);
        object.userData[XR_INTERACTION_TARGET_KEY] = hydrated;
        object.userData.jamosXRInteractionGroupId = groupId;
        object.userData.jamosXRInputActive = object.userData.jamosXRInputActive !== false;
        object.userData.ignoreXRRaycast = object.userData.ignoreXRRaycast === true ? true : false;
        // Material/debug state is part of render-layer certification. Resolve it
        // first, then apply the interaction/render layer contract exactly once.
        this.syncPrimitiveDebugMaterial(object);
        this.applyInteractionLayer(object);
        const rayObjects = hydrated.getRaycastObjects?.();
        if (rayObjects && rayObjects.length > 0) {
            for (let i = 0; i < rayObjects.length; i++)
                this.applyInteractionLayer(rayObjects[i]);
        }
        this.invalidateRaycastCaches(`register:${hydrated.id}`);
        return hydrated;
    }
    unregister(object) {
        if (!object)
            return;
        const target = this.targetsByObject.get(object) ?? object.userData?.[XR_INTERACTION_TARGET_KEY];
        if (target?.id) {
            this.targetsById.delete(target.id);
            this.objectById.delete(target.id);
            const groupId = this.groupIdForTarget(target);
            const group = this.objectsByGroupId.get(groupId);
            group?.delete(object);
            if (group && group.size === 0)
                this.objectsByGroupId.delete(groupId);
        }
        this.targetsByObject.delete(object);
        if (object.userData)
            delete object.userData[XR_INTERACTION_TARGET_KEY];
        this.invalidateRaycastCaches(`unregister:${target?.id ?? object.name ?? 'unknown'}`);
    }
    getTargetForObject(object) {
        let cursor = object;
        while (cursor) {
            const direct = this.targetsByObject.get(cursor) ?? cursor.userData?.[XR_INTERACTION_TARGET_KEY];
            if (direct)
                return direct;
            cursor = cursor.parent;
        }
        return null;
    }
    getTargetById(id) {
        if (!id)
            return null;
        return this.targetsById.get(id) ?? null;
    }
    getRevision() {
        return this.revision;
    }
    noteTargetStateChanged(object, reason = 'target-state-changed') {
        // PASS69.115: visibility / jamosXRInputActive / dynamic getRaycastObjects() gates
        // are part of the cached raycast lane state. When presenters flip those gates
        // without unregistering/re-registering the target, the lane cache must wake
        // the controller raycaster exactly once on the next input sample.
        if (object?.userData) {
            object.userData.jamosXRInteractionTargetStateDirtyReason = reason;
            object.userData.jamosXRInteractionTargetStateDirtyAt = (() => { try {
                return performance.now();
            }
            catch {
                return Date.now();
            } })();
        }
        // PASS69.212: target visibility/input gates can change while Prims remains
        // enabled. Synchronize the developer-only authored child at the same
        // event boundary so a returning MP3 player does not require toggling the
        // developer switch off and on again.
        this.syncPrimitiveDebugMaterial(object ?? null);
        this.applyInteractionLayer(object ?? null);
        this.invalidateRaycastCaches(`state:${reason}`);
    }
    hydrateFromRoots(roots) {
        // PASS69.93: retained only for explicit migration/debug tools. Normal XR
        // frame raycast must not call this; section boundaries register/unregister
        // targets on mount/index/exit and the hot path consumes cached arrays.
        if (!roots?.length)
            return;
        for (const root of roots) {
            root.traverse((object) => {
                const target = object.userData?.[XR_INTERACTION_TARGET_KEY];
                if (target && !this.targetsByObject.get(object))
                    this.register(object, target);
            });
        }
    }
    unregisterGroup(groupId) {
        const key = String(groupId);
        this.runBatchMutation(`unregister-group:${key}`, () => {
            const objects = Array.from(this.objectsByGroupId.get(key) ?? []);
            for (const object of objects)
                this.unregister(object);
            this.objectsByGroupId.delete(key);
        });
    }
    replaceGroup(groupId, entries) {
        const key = String(groupId);
        return this.runBatchMutation(`replace-group:${key}`, () => {
            const prior = Array.from(this.objectsByGroupId.get(key) ?? []);
            for (const object of prior)
                this.unregister(object);
            this.objectsByGroupId.delete(key);
            return entries.map(({ object, target }) => this.register(object, { ...target, groupId: key }));
        });
    }
    setPrimitiveProxyDebugVisible(visible, groupId) {
        this.debugPrimitiveProxyVisible = !!visible;
        const groups = groupId ? [String(groupId)] : Array.from(this.objectsByGroupId.keys());
        for (const group of groups) {
            for (const object of this.objectsByGroupId.get(group) ?? []) {
                this.syncPrimitiveDebugMaterial(object);
                this.applyInteractionLayer(object);
            }
        }
    }
    rebuildRootlessCache() {
        if (this.cacheRevision === this.revision)
            return;
        this.cachedAllTargets.length = 0;
        for (const [, target] of this.targetsById) {
            const object = target.object ?? this.objectById.get(target.id) ?? null;
            if (!object || !this.isRaycastEnabled(object))
                continue;
            const targetObjects = target.getRaycastObjects?.();
            if (targetObjects && targetObjects.length > 0) {
                for (let i = 0; i < targetObjects.length; i++) {
                    const targetObject = targetObjects[i];
                    if (!this.isRaycastEnabled(targetObject))
                        continue;
                    this.applyInteractionLayer(targetObject);
                    this.cachedAllTargets.push(targetObject);
                }
            }
            else {
                this.applyInteractionLayer(object);
                this.cachedAllTargets.push(object);
            }
        }
        this.cacheRevision = this.revision;
    }
    getRaycastTargets() {
        this.rebuildRootlessCache();
        return this.cachedAllTargets;
    }
    getRaycastObjectsForLane(modality, interactionType) {
        if (!modality && !interactionType) {
            this.rebuildRootlessCache();
            return this.cachedAllTargets;
        }
        const laneKey = `${modality ?? 'any'}:${interactionType ?? 'any'}`;
        const cached = this.laneCache.get(laneKey);
        if (cached && cached.revision === this.revision) {
            this.laneCacheHits++;
            return cached.objects;
        }
        this.laneCacheMisses++;
        const objects = [];
        for (const [id, target] of this.targetsById) {
            void id;
            const object = target.object ?? this.objectById.get(target.id) ?? null;
            if (!object || !this.isRaycastEnabled(object))
                continue;
            if (!modalityAllowed(target, modality))
                continue;
            if (!interactionAllowed(target, interactionType))
                continue;
            const targetObjects = target.getRaycastObjects?.({ modality, interactionType });
            if (targetObjects && targetObjects.length > 0) {
                for (let i = 0; i < targetObjects.length; i++) {
                    const targetObject = targetObjects[i];
                    if (!this.isRaycastEnabled(targetObject))
                        continue;
                    this.applyInteractionLayer(targetObject);
                    objects.push(targetObject);
                }
            }
            else {
                this.applyInteractionLayer(object);
                objects.push(object);
            }
        }
        this.laneCache.set(laneKey, { revision: this.revision, objects });
        return objects;
    }
    // PASS69.125 (C-20): the exact object count of the current lane, for
    // raycast telemetry. Reads the cache only — never rebuilds a lane.
    getLaneObjectCountForDiagnostics(interactionType, modality) {
        const laneKey = `${modality ?? 'any'}:${interactionType ?? 'any'}`;
        const cached = this.laneCache.get(laneKey);
        if (cached && cached.revision === this.revision)
            return cached.objects.length;
        return this.cachedAllTargets?.length ?? 0;
    }
    getRaycastObjectsForRoots(roots, modality, interactionType) {
        const scopedRoots = roots ?? [];
        if (!scopedRoots.length)
            return this.getRaycastObjectsForLane(modality, interactionType);
        const result = this.filteredTargetScratch;
        result.length = 0;
        for (const [id, target] of this.targetsById) {
            void id;
            const object = target.object ?? this.objectById.get(target.id) ?? null;
            if (!object || !this.isRaycastEnabled(object))
                continue;
            if (!isObjectWithinRoots(object, scopedRoots))
                continue;
            if (!modalityAllowed(target, modality))
                continue;
            if (!interactionAllowed(target, interactionType))
                continue;
            const targetObjects = target.getRaycastObjects?.({ modality, interactionType });
            if (targetObjects && targetObjects.length > 0) {
                for (let i = 0; i < targetObjects.length; i++) {
                    const targetObject = targetObjects[i];
                    if (!this.isRaycastEnabled(targetObject))
                        continue;
                    if (!isObjectWithinRoots(targetObject, scopedRoots))
                        continue;
                    this.applyInteractionLayer(targetObject);
                    result.push(targetObject);
                }
            }
            else {
                this.applyInteractionLayer(object);
                result.push(object);
            }
        }
        return result;
    }
    setBroadPhaseEnabled(enabled) {
        this.broadPhaseEnabled = enabled !== false;
        this.broadPhaseDisabledReason = this.broadPhaseEnabled ? null : 'manual-disable';
    }
    setBroadPhaseShadowValidationEnabled(enabled) {
        this.broadPhaseShadowValidationEnabled = enabled === true;
        this.broadPhaseShadowValidatedRevision = -1;
    }
    isBroadPhaseEligibleObject(object) {
        if (!object?.isMesh)
            return false;
        if (object.isSkinnedMesh || object.isInstancedMesh)
            return false;
        if (object.raycast !== THREE.Mesh.prototype.raycast)
            return false;
        const sphere = object.geometry?.boundingSphere ?? null;
        if (!sphere)
            return false;
        if (!Number.isFinite(sphere.radius) || sphere.radius < 0)
            return false;
        return true;
    }
    getBroadPhaseCandidates(raycaster, objects, modality) {
        // PASS69.509 ZENITH: this broad phase is deliberately limited to the
        // immersive controller/hand lanes. It never owns target selection; it can
        // only reject stock Mesh objects whose existing geometry bounding sphere
        // provably does not intersect the same ray used by Three.js Mesh.raycast.
        // Any uncertainty (custom raycaster, skinning, instancing, missing bounds)
        // passes straight through to the exact resolver.
        if (!this.broadPhaseEnabled || (modality !== 'controller' && modality !== 'hand'))
            return objects;
        const result = this.broadPhaseCandidateScratch;
        result.length = 0;
        this.broadPhaseRaycasts += 1;
        this.broadPhaseInputObjects += objects.length;
        const ray = raycaster?.ray ?? null;
        const finiteRay = ray
            && Number.isFinite(ray.origin?.x)
            && Number.isFinite(ray.origin?.y)
            && Number.isFinite(ray.origin?.z)
            && Number.isFinite(ray.direction?.x)
            && Number.isFinite(ray.direction?.y)
            && Number.isFinite(ray.direction?.z);
        if (!finiteRay) {
            for (let i = 0; i < objects.length; i++)
                result.push(objects[i]);
            this.broadPhaseBypassedObjects += objects.length;
            this.broadPhaseCandidateObjects += result.length;
            return result;
        }
        for (let i = 0; i < objects.length; i++) {
            const object = objects[i];
            if (!this.isBroadPhaseEligibleObject(object)) {
                result.push(object);
                this.broadPhaseBypassedObjects += 1;
                continue;
            }
            this.broadPhaseSphereScratch.copy(object.geometry.boundingSphere).applyMatrix4(object.matrixWorld);
            const worldSphere = this.broadPhaseSphereScratch;
            const finiteWorldSphere = Number.isFinite(worldSphere.center.x)
                && Number.isFinite(worldSphere.center.y)
                && Number.isFinite(worldSphere.center.z)
                && Number.isFinite(worldSphere.radius)
                && worldSphere.radius >= 0;
            if (!finiteWorldSphere) {
                result.push(object);
                this.broadPhaseBypassedObjects += 1;
                continue;
            }
            if (ray.intersectsSphere(worldSphere)) {
                result.push(object);
            }
            else {
                this.broadPhaseRejectedObjects += 1;
            }
        }
        this.broadPhaseCandidateObjects += result.length;
        return result;
    }
    resolveRegisteredIntersections(intersections, out) {
        out.length = 0;
        let nearestOccluderDistance = Number.POSITIVE_INFINITY;
        for (let i = 0; i < intersections.length; i++) {
            const intersection = intersections[i];
            const target = this.getTargetForObject(intersection.object);
            if (!target?.blocksRaycastBehind)
                continue;
            if (intersection.distance < nearestOccluderDistance)
                nearestOccluderDistance = intersection.distance;
        }
        const occlusionLimit = Number.isFinite(nearestOccluderDistance)
            ? nearestOccluderDistance + XR_INTERACTION_OCCLUSION_EPSILON_METERS
            : Number.POSITIVE_INFINITY;
        let bestIntersection = null;
        let bestTarget = null;
        let bestScore = -Infinity;
        for (let i = 0; i < intersections.length; i++) {
            const intersection = intersections[i];
            if (intersection.distance > occlusionLimit)
                continue;
            const target = this.getTargetForObject(intersection.object);
            if (!target)
                continue;
            const score = ((target.priority ?? 0) * XR_INTERACTION_PRIORITY_RAYCAST_SCALE) - intersection.distance;
            if (!bestIntersection || score > bestScore || (score === bestScore && intersection.distance < bestIntersection.distance)) {
                bestIntersection = intersection;
                bestTarget = target;
                bestScore = score;
            }
        }
        if (bestIntersection && bestTarget) {
            out.push({ target: bestTarget, object: bestIntersection.object, point: bestIntersection.point, distance: bestIntersection.distance });
        }
        return out;
    }
    shouldRunBroadPhaseShadowSample(sourceCount, candidateCount) {
        if (!this.broadPhaseShadowValidationEnabled)
            return false;
        if (candidateCount >= sourceCount)
            return false;
        return this.broadPhaseShadowValidatedRevision !== this.revision;
    }
    compareBroadPhaseShadowResult(optimizedOut, shadowOut, modality, interactionType, sourceCount, candidateCount) {
        this.broadPhaseShadowSamples += 1;
        const optimized = optimizedOut[0] ?? null;
        const shadow = shadowOut[0] ?? null;
        const optimizedId = optimized?.target?.id ?? null;
        const shadowId = shadow?.target?.id ?? null;
        const distanceDelta = optimized && shadow
            ? Math.abs(Number(optimized.distance ?? 0) - Number(shadow.distance ?? 0))
            : 0;
        const sameObject = (optimized?.object ?? null) === (shadow?.object ?? null);
        const equivalent = optimizedId === shadowId && sameObject && distanceDelta <= 0.0005;
        this.broadPhaseShadowValidatedRevision = this.revision;
        if (equivalent)
            return true;
        this.broadPhaseShadowMismatches += 1;
        this.broadPhaseLastShadowMismatch = {
            modality: modality ?? null,
            interactionType: interactionType ?? null,
            optimizedTargetId: optimizedId,
            shadowTargetId: shadowId,
            optimizedDistance: optimized?.distance ?? null,
            shadowDistance: shadow?.distance ?? null,
            distanceDelta,
            sourceCount,
            candidateCount,
            revision: this.revision,
        };
        // Fail closed: the exact legacy/full-object result owns this sampled
        // interaction and the broad phase retires itself for the session.
        optimizedOut.length = 0;
        if (shadow)
            optimizedOut.push(shadow);
        this.broadPhaseEnabled = false;
        this.broadPhaseDisabledReason = 'shadow-mismatch';
        return false;
    }
    raycastRegisteredTargets(raycaster, roots, out, modality, interactionType) {
        out.length = 0;
        const objects = this.getRaycastObjectsForRoots(roots ?? [], modality, interactionType);
        const candidates = this.getBroadPhaseCandidates(raycaster, objects, modality);
        const runShadowSample = candidates !== objects
            && this.shouldRunBroadPhaseShadowSample(objects.length, candidates.length);
        const previousLayerMask = raycaster.layers.mask;
        raycaster.layers.set(XR_INTERACTION_LAYER);
        this.intersectionScratch.length = 0;
        const intersections = raycaster.intersectObjects(candidates, false, this.intersectionScratch);
        this.resolveRegisteredIntersections(intersections, out);
        if (runShadowSample) {
            this.broadPhaseShadowIntersectionScratch.length = 0;
            const shadowIntersections = raycaster.intersectObjects(objects, false, this.broadPhaseShadowIntersectionScratch);
            this.resolveRegisteredIntersections(shadowIntersections, this.broadPhaseShadowHitScratch);
            this.compareBroadPhaseShadowResult(out, this.broadPhaseShadowHitScratch, modality, interactionType, objects.length, candidates.length);
        }
        raycaster.layers.mask = previousLayerMask;
        return out;
    }
    getDiagnostics() {
        return {
            count: this.targetsById.size,
            groups: Array.from(this.objectsByGroupId.entries()).map(([groupId, objects]) => ({ groupId, count: objects.size })),
            primitiveProxyDebugVisible: this.debugPrimitiveProxyVisible,
            interactionLayer: XR_INTERACTION_LAYER,
            interactionOnlyRenderSeparation: {
                policy: 'certified-input-only-no-color-depth-stencil-writes',
                separationTransitions: this.interactionOnlyRenderSeparationTransitions,
                restorationTransitions: this.interactionOnlyRenderRestorationTransitions,
                policyErrors: this.interactionOnlyRenderPolicyErrors,
                lastSeparatedId: this.interactionOnlyRenderLastSeparatedId,
            },
            revision: this.revision,
            cacheRevision: this.cacheRevision,
            mutationDepth: this.mutationDepth,
            pendingCacheInvalidation: this.pendingCacheInvalidation,
            batchCommitCount: this.batchCommitCount,
            directInvalidationCount: this.directInvalidationCount,
            deferredInvalidationCount: this.deferredInvalidationCount,
            lastBatchReason: this.lastBatchReason,
            laneCacheSize: this.laneCache.size,
            laneCacheHits: this.laneCacheHits,
            laneCacheMisses: this.laneCacheMisses,
            laneCache: Array.from(this.laneCache.entries()).map(([lane, entry]) => ({ lane, revision: entry.revision, objects: entry.objects.length })),
            broadPhase: {
                enabled: this.broadPhaseEnabled,
                disabledReason: this.broadPhaseDisabledReason,
                eligibleModalities: ['controller', 'hand'],
                raycasts: this.broadPhaseRaycasts,
                inputObjects: this.broadPhaseInputObjects,
                candidateObjects: this.broadPhaseCandidateObjects,
                rejectedObjects: this.broadPhaseRejectedObjects,
                bypassedObjects: this.broadPhaseBypassedObjects,
                rejectionRatio: this.broadPhaseInputObjects > 0
                    ? this.broadPhaseRejectedObjects / this.broadPhaseInputObjects
                    : 0,
                shadowValidationEnabled: this.broadPhaseShadowValidationEnabled,
                shadowValidatedRevision: this.broadPhaseShadowValidatedRevision,
                shadowSamples: this.broadPhaseShadowSamples,
                shadowMismatches: this.broadPhaseShadowMismatches,
                lastShadowMismatch: this.broadPhaseLastShadowMismatch,
            },
            targets: Array.from(this.targetsById.values()).map((target) => ({
                id: target.id,
                kind: target.kind,
                layer: target.layer ?? "",
                groupId: this.groupIdForTarget(target),
                sectionId: String(target.userData?.sectionId ?? ''),
                blocksRaycastBehind: target.blocksRaycastBehind === true,
                modalities: target.acceptedModalities ?? [],
                interactionTypes: target.acceptedInteractionTypes ?? [],
            })),
        };
    }
}
export const defaultXRInteractionTargetRegistry = new XRInteractionTargetRegistry();
