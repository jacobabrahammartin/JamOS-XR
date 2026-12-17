import * as THREE from 'three';

const BATCH_MODE = 'certified-static-opaque-leaf-material-islands';
const _relativeMatrix = new THREE.Matrix4();
const _inverseIslandWorld = new THREE.Matrix4();
const _position = new THREE.Vector3();

function findExactNamedNode(root, name) {
    if (!root || !name)
        return null;
    let found = null;
    root.traverse((object) => {
        if (!found && object.name === name)
            found = object;
    });
    return found;
}

function collectSubtreeNodes(root, target = new Set()) {
    if (!root)
        return target;
    root.traverse((object) => target.add(object));
    return target;
}

function hasMorphTargets(geometry) {
    const morph = geometry?.morphAttributes ?? {};
    return Object.values(morph).some((entries) => Array.isArray(entries) && entries.length > 0);
}

function hasExplicitInteractionIdentity(mesh) {
    const data = mesh?.userData ?? {};
    return data.nonVisualInteractionProxy === true
        || data.jamosHitProxy === true
        || data.jamosXRPrimitiveProxy === true
        || data.jamosXRCardBodyHitPanel === true
        || data.jamosXRSectionGeneratedHitPlane === true
        || data.jamosXRInputOnlyHitTarget === true
        || data.jamosXRInteractionTarget === true
        || data.jamosXRSemanticAction != null;
}

function defaultDrawRangeCoversGeometry(geometry) {
    const drawRange = geometry?.drawRange;
    if (!drawRange)
        return true;
    if (Number(drawRange.start ?? 0) !== 0)
        return false;
    const count = Number(drawRange.count);
    return !Number.isFinite(count) || count === Infinity;
}

function relativeDeterminant(mesh, islandRoot) {
    islandRoot.updateWorldMatrix(true, false);
    mesh.updateWorldMatrix(true, false);
    _inverseIslandWorld.copy(islandRoot.matrixWorld).invert();
    _relativeMatrix.multiplyMatrices(_inverseIslandWorld, mesh.matrixWorld);
    return _relativeMatrix.determinant();
}

function isCertifiedOpaqueLeafMesh(mesh, islandRoot) {
    if (!mesh?.isMesh || mesh.isSkinnedMesh || mesh.isInstancedMesh)
        return false;
    if (mesh.children.length !== 0 || mesh.visible === false || hasExplicitInteractionIdentity(mesh))
        return false;
    if (!mesh.geometry?.isBufferGeometry || !mesh.geometry.getAttribute('position'))
        return false;
    if (hasMorphTargets(mesh.geometry) || !defaultDrawRangeCoversGeometry(mesh.geometry))
        return false;
    if (Array.isArray(mesh.material) || !mesh.material?.isMeshBasicMaterial)
        return false;
    const material = mesh.material;
    if (material.userData?.jamosXRMaterialAuthority !== 'central-unlit-ui')
        return false;
    // First certification cohort is intentionally narrower than the generic
    // compiler could support: opaque, non-textured, normal-blended vertex-color
    // MeshBasicMaterial only. This avoids transparent sorting and texture/UV
    // semantics entirely while still collapsing the repeated authored solids.
    if (material.transparent === true || Number(material.opacity ?? 1) < 0.999)
        return false;
    if (material.map || material.alphaMap || material.lightMap || material.aoMap)
        return false;
    if (material.blending !== THREE.NormalBlending || material.depthWrite === false)
        return false;
    if (material.vertexColors !== true || !mesh.geometry.getAttribute('color'))
        return false;
    const determinant = relativeDeterminant(mesh, islandRoot);
    if (!Number.isFinite(determinant) || determinant <= 0)
        return false;
    return true;
}

function sourceTriangleCount(mesh) {
    const geometry = mesh.geometry;
    const count = geometry.index?.count ?? geometry.getAttribute('position')?.count ?? 0;
    return Math.floor(count / 3);
}

function compatibleColorLayout(meshes) {
    let layout = null;
    for (const mesh of meshes) {
        const color = mesh.geometry.getAttribute('color');
        if (!color || color.isInterleavedBufferAttribute || (color.itemSize !== 3 && color.itemSize !== 4))
            return null;
        const candidate = {
            itemSize: color.itemSize,
            normalized: color.normalized === true,
            ArrayType: color.array?.constructor ?? null,
        };
        if (!candidate.ArrayType)
            return null;
        if (!layout)
            layout = candidate;
        else if (layout.itemSize !== candidate.itemSize
            || layout.normalized !== candidate.normalized
            || layout.ArrayType !== candidate.ArrayType)
            return null;
    }
    return layout;
}

function createMergedIslandGeometry(meshes, islandRoot) {
    const colorLayout = compatibleColorLayout(meshes);
    if (!colorLayout)
        return null;
    const colorItemSize = colorLayout.itemSize;
    let vertexCount = 0;
    let indexCount = 0;
    let triangleCount = 0;
    for (const mesh of meshes) {
        const position = mesh.geometry.getAttribute('position');
        if (!position)
            return null;
        vertexCount += position.count;
        indexCount += mesh.geometry.index?.count ?? position.count;
        triangleCount += sourceTriangleCount(mesh);
    }
    if (vertexCount <= 0 || indexCount <= 0)
        return null;
    const positions = new Float32Array(vertexCount * 3);
    const colors = new colorLayout.ArrayType(vertexCount * colorItemSize);
    const IndexArray = vertexCount > 65535 ? Uint32Array : Uint16Array;
    const indices = new IndexArray(indexCount);
    islandRoot.updateWorldMatrix(true, false);
    _inverseIslandWorld.copy(islandRoot.matrixWorld).invert();
    let vertexOffset = 0;
    let indexOffset = 0;
    for (const mesh of meshes) {
        mesh.updateWorldMatrix(true, false);
        _relativeMatrix.multiplyMatrices(_inverseIslandWorld, mesh.matrixWorld);
        const position = mesh.geometry.getAttribute('position');
        const color = mesh.geometry.getAttribute('color');
        for (let i = 0; i < position.count; i += 1) {
            _position.set(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(_relativeMatrix);
            const p = (vertexOffset + i) * 3;
            positions[p] = _position.x;
            positions[p + 1] = _position.y;
            positions[p + 2] = _position.z;
            const c = (vertexOffset + i) * colorItemSize;
            const sourceColorOffset = i * colorItemSize;
            for (let component = 0; component < colorItemSize; component += 1)
                colors[c + component] = color.array[sourceColorOffset + component];
        }
        const sourceIndex = mesh.geometry.index;
        if (sourceIndex) {
            for (let i = 0; i < sourceIndex.count; i += 1)
                indices[indexOffset + i] = vertexOffset + sourceIndex.getX(i);
            indexOffset += sourceIndex.count;
        }
        else {
            for (let i = 0; i < position.count; i += 1)
                indices[indexOffset + i] = vertexOffset + i;
            indexOffset += position.count;
        }
        vertexOffset += position.count;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, colorItemSize, colorLayout.normalized));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    geometry.userData = {
        ...(geometry.userData ?? {}),
        jamosXRSemanticBatchIsland: true,
        jamosXRSourceMeshCount: meshes.length,
        jamosXRSourceTriangleCount: triangleCount,
        jamosXRRuntimeTriangleCount: Math.floor(indices.length / 3),
        jamosXRRetainedAttributes: ['position', 'color'],
        jamosXRStrippedAttributesReason: 'final-certified-opaque-nontextured-MeshBasicMaterial-contract',
    };
    return geometry;
}

function resolveCompositionForMeshes(compositions, meshes) {
    if (!Array.isArray(compositions) || meshes.length === 0)
        return null;
    for (const composition of compositions) {
        const members = new Set(composition.meshes ?? []);
        if (meshes.every((mesh) => members.has(mesh)))
            return composition;
    }
    return null;
}

function batchIsland(root, entry, certification, compositions) {
    const islandRoot = findExactNamedNode(root, certification.rootName);
    if (!islandRoot)
        return { applied: false, reason: 'certified-island-root-missing', id: certification.id };
    const excluded = new Set();
    for (const name of certification.excludeRootNames ?? []) {
        const excludeRoot = findExactNamedNode(islandRoot, name);
        if (!excludeRoot)
            return { applied: false, reason: `certified-exclude-root-missing:${name}`, id: certification.id };
        collectSubtreeNodes(excludeRoot, excluded);
    }
    const candidates = [];
    islandRoot.traverse((object) => {
        if (excluded.has(object))
            return;
        const mesh = object;
        if (isCertifiedOpaqueLeafMesh(mesh, islandRoot))
            candidates.push(mesh);
    });
    const buckets = new Map();
    for (const mesh of candidates) {
        const key = [
            mesh.material.uuid,
            mesh.renderOrder,
            mesh.layers.mask,
            mesh.frustumCulled ? 1 : 0,
        ].join('|');
        let bucket = buckets.get(key);
        if (!bucket) {
            bucket = [];
            buckets.set(key, bucket);
        }
        bucket.push(mesh);
    }
    const eligibleBuckets = Array.from(buckets.values())
        .filter((bucket) => bucket.length >= Math.max(2, Number(certification.minimumSourceMeshesPerBatch ?? 2)));
    const sourceMeshes = eligibleBuckets.reduce((sum, bucket) => sum + bucket.length, 0);
    if (Number.isFinite(certification.expectedBatchSourceMeshes)
        && sourceMeshes !== Number(certification.expectedBatchSourceMeshes)) {
        return {
            applied: false,
            reason: `certification-source-mesh-count-mismatch:${sourceMeshes}`,
            id: certification.id,
            expectedBatchSourceMeshes: Number(certification.expectedBatchSourceMeshes),
        };
    }
    if (Number.isFinite(certification.expectedBatchCount)
        && eligibleBuckets.length !== Number(certification.expectedBatchCount)) {
        return {
            applied: false,
            reason: `certification-batch-count-mismatch:${eligibleBuckets.length}`,
            id: certification.id,
            expectedBatchCount: Number(certification.expectedBatchCount),
        };
    }
    const sourceTriangles = eligibleBuckets.reduce((sum, bucket) => sum + bucket.reduce((bucketSum, mesh) => bucketSum + sourceTriangleCount(mesh), 0), 0);
    if (Number.isFinite(certification.expectedSourceTriangles)
        && sourceTriangles !== Number(certification.expectedSourceTriangles)) {
        return {
            applied: false,
            reason: `certification-triangle-count-mismatch:${sourceTriangles}`,
            id: certification.id,
            expectedSourceTriangles: Number(certification.expectedSourceTriangles),
        };
    }
    // Build the whole replacement transaction before mutating source visibility.
    // A failed certification therefore leaves the authored hierarchy completely
    // untouched instead of partially batching one material bucket.
    const plans = [];
    for (let batchIndex = 0; batchIndex < eligibleBuckets.length; batchIndex += 1) {
        const bucket = eligibleBuckets[batchIndex];
        const composition = resolveCompositionForMeshes(compositions, bucket);
        if (!composition) {
            for (const plan of plans)
                plan.geometry.dispose();
            return { applied: false, reason: 'certified-bucket-crosses-composition-boundary', id: certification.id };
        }
        const geometry = createMergedIslandGeometry(bucket, islandRoot);
        if (!geometry) {
            for (const plan of plans)
                plan.geometry.dispose();
            return { applied: false, reason: 'certified-geometry-merge-failed', id: certification.id };
        }
        const expectedTriangles = bucket.reduce((sum, mesh) => sum + sourceTriangleCount(mesh), 0);
        if (Number(geometry.userData.jamosXRRuntimeTriangleCount) !== expectedTriangles) {
            geometry.dispose();
            for (const plan of plans)
                plan.geometry.dispose();
            return { applied: false, reason: 'triangle-count-not-preserved', id: certification.id };
        }
        plans.push({ batchIndex, bucket, composition, geometry, expectedTriangles });
    }
    const created = [];
    for (const plan of plans) {
        const source = plan.bucket[0];
        const batchMesh = new THREE.Mesh(plan.geometry, source.material);
        batchMesh.name = `JamOSXRSemanticBatch_${entry.id}_${certification.id}_${plan.batchIndex}`;
        batchMesh.renderOrder = source.renderOrder;
        batchMesh.frustumCulled = source.frustumCulled;
        batchMesh.layers.mask = source.layers.mask;
        batchMesh.castShadow = false;
        batchMesh.receiveShadow = false;
        batchMesh.updateMatrix();
        batchMesh.matrixAutoUpdate = false;
        batchMesh.userData = {
            ...(batchMesh.userData ?? {}),
            jamosXRSemanticBatchIsland: true,
            jamosXRSemanticBatchIslandId: certification.id,
            jamosXRAssetId: entry.id,
            jamosXRMaterialAuthority: 'central-unlit-ui',
            jamosXRCompositionId: plan.composition.id,
            jamosXRNoInteractionTarget: true,
            jamosXRSourceMeshCount: plan.bucket.length,
            jamosXRStaticTransformCertified: true,
            jamosXRStaticTransformAuthority: 'semantic-batch-island-root-local-geometry',
        };
        islandRoot.add(batchMesh);
        plan.composition.ownedGeometries.push(plan.geometry);
        for (const mesh of plan.bucket) {
            mesh.visible = false;
            mesh.userData = {
                ...(mesh.userData ?? {}),
                jamosXRSemanticBatchSource: true,
                jamosXRSemanticBatchIslandId: certification.id,
                jamosXRSemanticBatchReplacement: batchMesh.name,
                jamosXRSemanticBatchSourceRetainedForIdentity: true,
            };
        }
        created.push({ batchMesh, sourceMeshes: plan.bucket.length, triangles: plan.expectedTriangles, composition: plan.composition });
    }
    const runtimeTriangles = created.reduce((sum, item) => sum + item.triangles, 0);
    const result = {
        id: certification.id,
        applied: created.length > 0,
        reason: created.length > 0 ? 'certified-batch-applied' : 'no-eligible-batches',
        sourceMeshes,
        runtimeBatches: created.length,
        drawSubmissionsRemoved: Math.max(0, sourceMeshes - created.length),
        sourceTriangles,
        runtimeTriangles,
        triangleCountPreserved: runtimeTriangles === sourceTriangles,
        excludedRoots: [...(certification.excludeRootNames ?? [])],
        retainedAttributes: ['position', 'color'],
        sourceNodesRetained: true,
        transparentMeshesBatched: 0,
    };
    const touchedCompositions = new Set(created.map((item) => item.composition));
    for (const composition of touchedCompositions) {
        composition.semanticBatchMetrics = [
            ...(composition.semanticBatchMetrics ?? []),
            result,
        ];
    }
    return result;
}

export function applyCertifiedXRSemanticBatchIslands(root, entry, compositions = []) {
    const policy = entry?.runtimeOptimization?.semanticBatchIslands ?? null;
    if (!root || policy?.mode !== BATCH_MODE || !Array.isArray(policy.islands) || policy.islands.length === 0)
        return [];
    const results = policy.islands.map((certification) => batchIsland(root, entry, certification, compositions));
    root.userData = {
        ...(root.userData ?? {}),
        jamosXRSemanticBatchMode: BATCH_MODE,
        jamosXRSemanticBatchResults: results,
        jamosXRSemanticBatchDrawSubmissionsRemoved: results.reduce((sum, result) => sum + Number(result.drawSubmissionsRemoved ?? 0), 0),
        jamosXRSemanticBatchTriangleCountPreserved: results.every((result) => result.applied !== true || result.triangleCountPreserved === true),
    };
    return results;
}
