import * as THREE from 'three';
import { applyCertifiedXRSemanticBatchIslands } from './JamOSXRSemanticBatchIslandCompiler.js';
export const XR_BAKED_UI_LUMINANCE_MODE_STORAGE_KEY = 'jamos.xr.unlitUILuminanceMode.v2';
export const XR_BAKED_UI_LUMINANCE_MODE_QUERY_KEY = 'xrUILuminance';
export const DEFAULT_XR_BAKED_UI_LUMINANCE_MODE = 'balanced-self-lit';
const XR_BAKED_UI_LUMINANCE_MODES = [
    'scene-authored-unlit',
    'audit-unlit',
    'preserve-authored-unlit',
    'soft-lift',
    'balanced-self-lit',
    'detail-self-lit',
    'accessibility-bright',
];
const MP3_ROOT_NAMES = new Set([
    'mp3 player parent',
    'mp3playeruploadedcontrols root',
    'mp3topcontrolbar root',
    'mp3topcontrols correctedcompactaudio root',
]);
const PLAYLIST_ROOT_NAMES = new Set([
    'playlist parent',
    'mp3playlistrowscomponentized root',
    'mp3playlisthandlelinechevron root',
]);
const managedRootLookup = new WeakMap();
const managedRoots = new Set();
const managedCompositionLookup = new Map();
const managedMaterialLookup = new WeakMap();
const modeListeners = new Set();
const sharedFamilyMaterialRecords = new Map();
const sharedInvisibleInteractionMaterial = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
    colorWrite: false,
    toneMapped: false,
    fog: false,
});
sharedInvisibleInteractionMaterial.name = 'JamOSXRSharedInvisibleInteractionMaterial';
sharedInvisibleInteractionMaterial.userData.jamosXRMaterialAuthority = 'central-unlit-ui';
sharedInvisibleInteractionMaterial.userData.jamosXRSharedInvisibleInteractionMaterial = true;
export function getSharedXRInvisibleInteractionMaterial() {
    return sharedInvisibleInteractionMaterial;
}
let activeMode = null;
function isBrowserRuntime() {
    return typeof window !== 'undefined';
}
function normalizeName(value) {
    return String(value ?? '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
}
function isXRBakedUILuminanceMode(value) {
    return XR_BAKED_UI_LUMINANCE_MODES.includes(value);
}
function readModeFromEnvironment() {
    const envValue = String(globalThis.__JAMOS_BUILD_ENV__?.VITE_JAMOS_XR_BAKED_UI_LUMINANCE_MODE ?? '').trim();
    return isXRBakedUILuminanceMode(envValue) ? envValue : null;
}
function readModeFromQuery() {
    if (!isBrowserRuntime())
        return null;
    try {
        const value = new URLSearchParams(window.location.search).get(XR_BAKED_UI_LUMINANCE_MODE_QUERY_KEY);
        return isXRBakedUILuminanceMode(value) ? value : null;
    }
    catch {
        return null;
    }
}
function readModeFromStorage() {
    if (!isBrowserRuntime())
        return null;
    try {
        const value = window.localStorage.getItem(XR_BAKED_UI_LUMINANCE_MODE_STORAGE_KEY);
        return isXRBakedUILuminanceMode(value) ? value : null;
    }
    catch {
        return null;
    }
}
function resolveInitialMode() {
    return readModeFromQuery()
        ?? readModeFromStorage()
        ?? readModeFromEnvironment()
        ?? DEFAULT_XR_BAKED_UI_LUMINANCE_MODE;
}
export function getXRBakedUILuminanceModeOptions() {
    return XR_BAKED_UI_LUMINANCE_MODES;
}
export function getXRBakedUILuminanceMode() {
    if (!activeMode)
        activeMode = resolveInitialMode();
    return activeMode;
}
export function setXRBakedUILuminanceMode(mode, options = {}) {
    if (!isXRBakedUILuminanceMode(mode))
        return getXRBakedUILuminanceMode();
    activeMode = mode;
    if (options.persist !== false && isBrowserRuntime()) {
        try {
            window.localStorage.setItem(XR_BAKED_UI_LUMINANCE_MODE_STORAGE_KEY, mode);
        }
        catch { }
    }
    if (options.reapply !== false)
        reapplyManagedXRBakedUIMeshes();
    for (const listener of modeListeners) {
        try {
            listener(mode);
        }
        catch { }
    }
    return mode;
}
export function addXRBakedUILuminanceModeListener(listener) {
    modeListeners.add(listener);
    return () => { modeListeners.delete(listener); };
}
function resolveEntryProfile(entry) {
    if (entry.kind === 'project-ui' || entry.kind === 'panel' || entry.kind === 'settings-ui' || entry.kind === 'layout') {
        return 'authored-panel';
    }
    if (entry.kind === 'badge' || entry.kind === 'button' || entry.kind === 'window-control') {
        return 'authored-detail';
    }
    return 'authored-ui';
}
/** Compatibility export retained for diagnostics. It no longer uses names to preserve PBR. */
export function resolveXRBakedUIMaterialProfile(entry, mesh, _material) {
    if (mesh.userData?.nonVisualInteractionProxy || mesh.userData?.jamosHitProxy)
        return 'hidden-interaction';
    return resolveEntryProfile(entry);
}
function configureTextureColorSpaces(material) {
    const source = material;
    const colorMap = source.map ?? source.emissiveMap ?? null;
    if (colorMap && colorMap.colorSpace !== THREE.SRGBColorSpace) {
        colorMap.colorSpace = THREE.SRGBColorSpace;
        colorMap.needsUpdate = true;
    }
    if (source.alphaMap && source.alphaMap.colorSpace !== THREE.NoColorSpace) {
        source.alphaMap.colorSpace = THREE.NoColorSpace;
        source.alphaMap.needsUpdate = true;
    }
}
function materialBaseColor(source) {
    const material = source;
    return material.color?.isColor ? material.color.clone() : new THREE.Color(0xffffff);
}
function materialOpacity(source) {
    return THREE.MathUtils.clamp(Number(source.opacity ?? 1), 0, 1);
}
function sourceHasVisibleTransparency(source) {
    const material = source;
    return Boolean(source.transparent || material.alphaMap || materialOpacity(source) < 0.999);
}
function profileMultiplier(mode, profile) {
    if (profile === 'hidden-interaction')
        return 1;
    switch (mode) {
        case 'scene-authored-unlit':
        case 'audit-unlit':
        case 'preserve-authored-unlit':
            return 1;
        case 'soft-lift':
            return profile === 'authored-neon' ? 1.05 : 1.04;
        case 'balanced-self-lit':
            return profile === 'authored-detail' || profile === 'authored-neon' ? 1.12 : 1.085;
        case 'detail-self-lit':
            return profile === 'authored-detail' || profile === 'authored-neon' ? 1.17 : 1.115;
        case 'accessibility-bright':
            return profile === 'authored-detail' || profile === 'authored-neon' ? 1.24 : 1.18;
    }
}
function updateManagedMaterial(record, mode, opacityMultiplier = 1) {
    const scalar = profileMultiplier(mode, record.profile);
    if (record.runtimeColorOverride)
        record.material.color.copy(record.runtimeColorOverride);
    else
        record.material.color.copy(record.baseColor).multiplyScalar(scalar);
    record.material.opacity = THREE.MathUtils.clamp(record.baseOpacity * opacityMultiplier, 0, 1);
    if (record.material.userData.jamosXROpacityAnimationEnabled) {
        record.material.depthWrite = opacityMultiplier >= 0.999 ? record.baseDepthWrite : false;
    }
    record.material.userData.jamosXRMaterialLuminanceMode = mode;
    record.material.userData.jamosXRMaterialLuminanceProfile = record.profile;
    record.material.userData.jamosXRCompositionId = record.compositionId;
    // Color and opacity are uniforms; changing them must not trigger recompilation.
}
function makeUnlitMaterial(source, mesh, profile, compositionId) {
    configureTextureColorSpaces(source);
    const sourceAny = source;
    const transparent = sourceHasVisibleTransparency(source);
    const baseColor = materialBaseColor(source);
    const baseOpacity = materialOpacity(source);
    const material = new THREE.MeshBasicMaterial({
        map: sourceAny.map ?? sourceAny.emissiveMap ?? null,
        alphaMap: sourceAny.alphaMap ?? null,
        color: baseColor.clone(),
        transparent,
        opacity: baseOpacity,
        alphaTest: Math.max(0, Number(sourceAny.alphaTest ?? 0)),
        side: sourceAny.side ?? THREE.FrontSide,
        depthTest: source.depthTest !== false,
        depthWrite: transparent ? false : source.depthWrite !== false,
        blending: sourceAny.blending ?? THREE.NormalBlending,
        fog: false,
        vertexColors: Boolean(mesh.geometry.getAttribute('color')),
        toneMapped: false,
    });
    material.name = `${source.name || 'Authored'}__JamOSXRUnlit`;
    material.colorWrite = sourceAny.colorWrite ?? true;
    material.polygonOffset = Boolean(sourceAny.polygonOffset);
    material.polygonOffsetFactor = Number(sourceAny.polygonOffsetFactor ?? 0);
    material.polygonOffsetUnits = Number(sourceAny.polygonOffsetUnits ?? 0);
    material.userData = {
        ...(material.userData ?? {}),
        ...(source.userData ?? {}),
        jamosXRMaterialAuthority: 'central-unlit-ui',
        jamosXRMaterialLuminanceProfile: profile,
        jamosXRCompositionId: compositionId,
        jamosXRSourceMaterialType: source.type,
    };
    const record = {
        material,
        baseColor,
        runtimeColorOverride: null,
        baseOpacity,
        baseDepthWrite: material.depthWrite,
        profile,
        compositionId,
    };
    managedMaterialLookup.set(material, record);
    updateManagedMaterial(record, getXRBakedUILuminanceMode());
    return record;
}
function sourceAttributeComponent(attribute, index, component) {
    if (!attribute)
        return 1;
    if (attribute.isInterleavedBufferAttribute) {
        return attribute.data.array[(index * attribute.data.stride) + attribute.offset + component];
    }
    return attribute.array[(index * attribute.itemSize) + component];
}
function sourceColorComponent(attribute, index, component) {
    if (!attribute)
        return 1;
    if (component === 0)
        return attribute.getX(index);
    if (component === 1)
        return attribute.getY(index);
    if (component === 2)
        return attribute.getZ(index);
    if (component === 3)
        return attribute.getW(index);
    return sourceAttributeComponent(attribute, index, component);
}
function writeBakedVertexRGBA(existingColor, sourceVertexIndex, descriptor, target, offset) {
    const authoredR = existingColor ? sourceColorComponent(existingColor, sourceVertexIndex, 0) : 1;
    const authoredG = existingColor ? sourceColorComponent(existingColor, sourceVertexIndex, 1) : 1;
    const authoredB = existingColor ? sourceColorComponent(existingColor, sourceVertexIndex, 2) : 1;
    const authoredA = existingColor && existingColor.itemSize >= 4
        ? sourceColorComponent(existingColor, sourceVertexIndex, 3)
        : 1;
    const alpha = THREE.MathUtils.clamp(authoredA * descriptor.opacity, 0, 1);
    const alphaColorScale = descriptor.flattenAlpha ? alpha : 1;
    target[offset] = Math.fround(authoredR * descriptor.baseColor.r * alphaColorScale);
    target[offset + 1] = Math.fround(authoredG * descriptor.baseColor.g * alphaColorScale);
    target[offset + 2] = Math.fround(authoredB * descriptor.baseColor.b * alphaColorScale);
    target[offset + 3] = descriptor.flattenAlpha ? 1 : Math.fround(alpha);
}
function bakedColorMatches(target, offsetA, scratch, offsetB = 0) {
    return target[offsetA] === scratch[offsetB]
        && target[offsetA + 1] === scratch[offsetB + 1]
        && target[offsetA + 2] === scratch[offsetB + 2]
        && target[offsetA + 3] === scratch[offsetB + 3];
}
function bakedColorKey(values, offset = 0) {
    return `${values[offset]}|${values[offset + 1]}|${values[offset + 2]}|${values[offset + 3]}`;
}
function createMaterialBakeDescriptors(sourceMaterials, alphaPolicy) {
    const flattenAlpha = alphaPolicy === 'bake-alpha-to-opaque';
    return sourceMaterials.map((source) => ({
        source,
        baseColor: materialBaseColor(source),
        opacity: materialOpacity(source),
        flattenAlpha,
        visibleTransparency: !flattenAlpha && sourceHasVisibleTransparency(source),
    }));
}
function createMaterialIndexByElement(groups, elementCount, materialCount) {
    const result = new Int32Array(elementCount);
    if (!groups || groups.length === 0 || materialCount <= 1)
        return result;
    // Preserve the previous first-matching-group semantics while avoiding an
    // O(elementCount * groupCount) material lookup in the color-bake hot path.
    const assigned = new Uint8Array(elementCount);
    for (const group of groups) {
        const start = Math.max(0, Math.trunc(Number(group.start ?? 0)));
        const end = Math.min(elementCount, start + Math.max(0, Math.trunc(Number(group.count ?? 0))));
        const materialIndex = Math.max(0, Math.min(materialCount - 1, Math.trunc(Number(group.materialIndex ?? 0))));
        for (let elementIndex = start; elementIndex < end; elementIndex++) {
            if (assigned[elementIndex])
                continue;
            assigned[elementIndex] = 1;
            result[elementIndex] = materialIndex;
        }
    }
    return result;
}
function cloneVertexAttributeBySourceMap(sourceAttribute, sourceVertexByRuntimeVertex) {
    if (!sourceAttribute || sourceAttribute.count === 0)
        return sourceAttribute?.clone?.() ?? sourceAttribute;
    const itemSize = sourceAttribute.itemSize;
    const SourceArray = sourceAttribute.isInterleavedBufferAttribute
        ? sourceAttribute.data.array.constructor
        : sourceAttribute.array.constructor;
    const values = new SourceArray(sourceVertexByRuntimeVertex.length * itemSize);
    for (let runtimeVertex = 0; runtimeVertex < sourceVertexByRuntimeVertex.length; runtimeVertex++) {
        const sourceVertex = sourceVertexByRuntimeVertex[runtimeVertex];
        const targetOffset = runtimeVertex * itemSize;
        for (let component = 0; component < itemSize; component++) {
            values[targetOffset + component] = sourceAttributeComponent(sourceAttribute, sourceVertex, component);
        }
    }
    const attribute = sourceAttribute.isInstancedBufferAttribute
        ? new THREE.InstancedBufferAttribute(values, itemSize, sourceAttribute.normalized, sourceAttribute.meshPerAttribute)
        : new THREE.BufferAttribute(values, itemSize, sourceAttribute.normalized);
    attribute.name = sourceAttribute.name ?? '';
    if (typeof attribute.setUsage === 'function' && sourceAttribute.usage != null)
        attribute.setUsage(sourceAttribute.usage);
    if ('gpuType' in sourceAttribute)
        attribute.gpuType = sourceAttribute.gpuType;
    return attribute;
}
function buildIndexedBoundarySplitGeometry(sourceGeometry, runtimeIndices, sourceVertexByRuntimeVertex) {
    const geometry = sourceGeometry.clone();
    const sourcePositionCount = sourceGeometry.getAttribute('position')?.count ?? 0;
    for (const [name, sourceAttribute] of Object.entries(sourceGeometry.attributes)) {
        if (name === 'color')
            continue;
        if (sourceAttribute.count !== sourcePositionCount) {
            geometry.setAttribute(name, sourceAttribute.clone());
            continue;
        }
        geometry.setAttribute(name, cloneVertexAttributeBySourceMap(sourceAttribute, sourceVertexByRuntimeVertex));
    }
    const nextMorphAttributes = {};
    for (const [name, morphList] of Object.entries(sourceGeometry.morphAttributes ?? {})) {
        nextMorphAttributes[name] = morphList.map((sourceAttribute) => sourceAttribute.count === sourcePositionCount
            ? cloneVertexAttributeBySourceMap(sourceAttribute, sourceVertexByRuntimeVertex)
            : sourceAttribute.clone());
    }
    geometry.morphAttributes = nextMorphAttributes;
    const IndexArray = sourceVertexByRuntimeVertex.length > 65535 ? Uint32Array : Uint16Array;
    geometry.setIndex(new THREE.BufferAttribute(new IndexArray(runtimeIndices), 1));
    return geometry;
}
function annotateCompiledGeometry(geometry, sourceGeometry, metrics) {
    geometry.userData = {
        ...(geometry.userData ?? {}),
        jamosXRCompositionColorBaked: true,
        jamosXRSourceGeometryUuid: sourceGeometry.uuid,
        jamosXRPresentationCompiler: {
            pass: '69.509',
            policy: metrics.policy,
            sourceIndexed: Boolean(sourceGeometry.index),
            sourceVertices: metrics.sourceVertices,
            runtimeVertices: metrics.runtimeVertices,
            sourceIndices: metrics.sourceIndices,
            runtimeIndices: metrics.runtimeIndices,
            runtimeVertexDelta: metrics.runtimeVertices - metrics.sourceVertices,
            boundarySplitVertices: metrics.boundarySplitVertices,
            preservedSourceIndexBuffer: metrics.preservedSourceIndexBuffer,
        },
    };
}
function bakeSourceMaterialColorsIntoGeometry(mesh, alphaPolicy = 'preserve-authored-alpha') {
    const sourceGeometry = mesh.geometry;
    const sourcePosition = sourceGeometry.getAttribute('position');
    const existingColor = sourceGeometry.getAttribute('color');
    const sourceMaterials = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).filter(Boolean);
    const descriptors = createMaterialBakeDescriptors(sourceMaterials, alphaPolicy);
    const fallbackDescriptor = descriptors[0] ?? {
        source: null,
        baseColor: new THREE.Color(0xffffff),
        opacity: 1,
        flattenAlpha: alphaPolicy === 'bake-alpha-to-opaque',
        visibleTransparency: false,
    };
    const sourceIndex = sourceGeometry.getIndex();
    const elementCount = sourceIndex?.count ?? sourcePosition.count;
    const groups = sourceGeometry.groups.length > 0
        ? sourceGeometry.groups
        : [{ start: 0, count: elementCount, materialIndex: 0 }];
    const materialIndexByElement = createMaterialIndexByElement(groups, elementCount, Math.max(1, descriptors.length));
    const scratch = new Float32Array(4);
    let transparent = false;

    // Non-indexed geometry already has one independent vertex per draw corner.
    // Preserve that authored topology and bake RGBA directly without changing
    // any other attribute or semantic hierarchy.
    if (!sourceIndex) {
        const geometry = sourceGeometry.clone();
        const values = new Float32Array(sourcePosition.count * 4);
        for (let vertexIndex = 0; vertexIndex < sourcePosition.count; vertexIndex++) {
            const descriptor = descriptors[materialIndexByElement[vertexIndex]] ?? fallbackDescriptor;
            writeBakedVertexRGBA(existingColor, vertexIndex, descriptor, values, vertexIndex * 4);
            transparent ||= descriptor.visibleTransparency || (!descriptor.flattenAlpha && values[(vertexIndex * 4) + 3] < 0.999);
        }
        geometry.setAttribute('color', new THREE.BufferAttribute(values, 4));
        geometry.clearGroups();
        annotateCompiledGeometry(geometry, sourceGeometry, {
            policy: 'nonindexed-rgba-bake-preserve-authored-topology',
            sourceVertices: sourcePosition.count,
            runtimeVertices: sourcePosition.count,
            sourceIndices: 0,
            runtimeIndices: 0,
            boundarySplitVertices: 0,
            preservedSourceIndexBuffer: false,
        });
        return { geometry, transparent, metrics: geometry.userData.jamosXRPresentationCompiler };
    }

    // PASS69.509 Zenith compiler: first prove whether each indexed source vertex
    // receives one baked RGBA value across every draw corner. The common case
    // (including single-material GLTF primitives) can then retain the source
    // index buffer and every other attribute byte-for-byte in the clone.
    const assigned = new Uint8Array(sourcePosition.count);
    const sourceVertexColors = new Float32Array(sourcePosition.count * 4);
    let requiresBoundarySplit = false;
    for (let elementIndex = 0; elementIndex < sourceIndex.count; elementIndex++) {
        const sourceVertex = sourceIndex.getX(elementIndex);
        const descriptor = descriptors[materialIndexByElement[elementIndex]] ?? fallbackDescriptor;
        writeBakedVertexRGBA(existingColor, sourceVertex, descriptor, scratch, 0);
        transparent ||= descriptor.visibleTransparency || (!descriptor.flattenAlpha && scratch[3] < 0.999);
        const colorOffset = sourceVertex * 4;
        if (!assigned[sourceVertex]) {
            assigned[sourceVertex] = 1;
            sourceVertexColors[colorOffset] = scratch[0];
            sourceVertexColors[colorOffset + 1] = scratch[1];
            sourceVertexColors[colorOffset + 2] = scratch[2];
            sourceVertexColors[colorOffset + 3] = scratch[3];
            continue;
        }
        if (!bakedColorMatches(sourceVertexColors, colorOffset, scratch)) {
            requiresBoundarySplit = true;
            break;
        }
    }
    if (!requiresBoundarySplit) {
        // Unreferenced vertices are non-rendering, but keep deterministic authored
        // color data on them as well so the cloned geometry remains complete if a
        // later drawRange/index edit exposes them.
        for (let sourceVertex = 0; sourceVertex < sourcePosition.count; sourceVertex++) {
            if (assigned[sourceVertex])
                continue;
            writeBakedVertexRGBA(existingColor, sourceVertex, fallbackDescriptor, sourceVertexColors, sourceVertex * 4);
        }
        const geometry = sourceGeometry.clone();
        geometry.setAttribute('color', new THREE.BufferAttribute(sourceVertexColors, 4));
        geometry.clearGroups();
        annotateCompiledGeometry(geometry, sourceGeometry, {
            policy: 'indexed-rgba-bake-preserve-source-index',
            sourceVertices: sourcePosition.count,
            runtimeVertices: sourcePosition.count,
            sourceIndices: sourceIndex.count,
            runtimeIndices: sourceIndex.count,
            boundarySplitVertices: 0,
            preservedSourceIndexBuffer: true,
        });
        return { geometry, transparent, metrics: geometry.userData.jamosXRPresentationCompiler };
    }

    // Only shared vertices that genuinely require multiple baked RGBA values are
    // split. All vertex-aligned attributes and morph targets follow the same exact
    // source-vertex mapping. This replaces the former all-or-nothing toNonIndexed()
    // expansion while preserving the existing single-material visual contract.
    const variantsBySourceVertex = new Array(sourcePosition.count);
    const sourceVertexByRuntimeVertex = [];
    const runtimeColorValues = [];
    const runtimeIndices = new Array(sourceIndex.count);
    transparent = false;
    for (let elementIndex = 0; elementIndex < sourceIndex.count; elementIndex++) {
        const sourceVertex = sourceIndex.getX(elementIndex);
        const descriptor = descriptors[materialIndexByElement[elementIndex]] ?? fallbackDescriptor;
        writeBakedVertexRGBA(existingColor, sourceVertex, descriptor, scratch, 0);
        transparent ||= descriptor.visibleTransparency || (!descriptor.flattenAlpha && scratch[3] < 0.999);
        let variants = variantsBySourceVertex[sourceVertex];
        if (!variants) {
            variants = new Map();
            variantsBySourceVertex[sourceVertex] = variants;
        }
        const key = bakedColorKey(scratch);
        let runtimeVertex = variants.get(key);
        if (runtimeVertex == null) {
            runtimeVertex = sourceVertexByRuntimeVertex.length;
            variants.set(key, runtimeVertex);
            sourceVertexByRuntimeVertex.push(sourceVertex);
            runtimeColorValues.push(scratch[0], scratch[1], scratch[2], scratch[3]);
        }
        runtimeIndices[elementIndex] = runtimeVertex;
    }
    const geometry = buildIndexedBoundarySplitGeometry(sourceGeometry, runtimeIndices, sourceVertexByRuntimeVertex);
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(runtimeColorValues), 4));
    geometry.clearGroups();
    const referencedSourceVertices = variantsBySourceVertex.reduce((count, variants) => count + (variants ? 1 : 0), 0);
    annotateCompiledGeometry(geometry, sourceGeometry, {
        policy: 'indexed-rgba-bake-minimal-material-boundary-split',
        sourceVertices: sourcePosition.count,
        runtimeVertices: sourceVertexByRuntimeVertex.length,
        sourceIndices: sourceIndex.count,
        runtimeIndices: sourceIndex.count,
        boundarySplitVertices: Math.max(0, sourceVertexByRuntimeVertex.length - referencedSourceVertices),
        preservedSourceIndexBuffer: false,
    });
    return { geometry, transparent, metrics: geometry.userData.jamosXRPresentationCompiler };
}
function getOrCreateSharedFamilyMaterial(familyId, profile, compositionId) {
    const existing = sharedFamilyMaterialRecords.get(familyId);
    if (existing) {
        existing.sharedReferenceCount = (existing.sharedReferenceCount ?? 0) + 1;
        return existing;
    }
    const material = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        transparent: false,
        opacity: 1,
        alphaTest: 0,
        side: THREE.FrontSide,
        depthTest: true,
        depthWrite: true,
        blending: THREE.NormalBlending,
        fog: false,
        toneMapped: false,
    });
    material.name = `${familyId}__JamOSXRSharedFamilyUnlit`;
    material.userData = {
        ...(material.userData ?? {}),
        jamosXRMaterialAuthority: 'central-unlit-ui',
        jamosXRMaterialLuminanceProfile: profile,
        jamosXRCompositionId: compositionId,
        jamosXRSharedFamilyId: familyId,
    };
    const record = {
        material,
        baseColor: new THREE.Color(0xffffff),
        runtimeColorOverride: null,
        baseOpacity: 1,
        baseDepthWrite: material.depthWrite,
        profile,
        compositionId,
        sharedFamilyId: familyId,
        sharedReferenceCount: 1,
    };
    managedMaterialLookup.set(material, record);
    sharedFamilyMaterialRecords.set(familyId, record);
    updateManagedMaterial(record, getXRBakedUILuminanceMode());
    return record;
}
function createSingleCompositionMaterial(composition) {
    let anyTransparent = false;
    let anyDoubleSided = false;
    let maxAlphaTest = 0;
    const colorMaps = new Set();
    const alphaMaps = new Set();
    const ownedGeometries = [];
    const compilerMetrics = [];
    for (const mesh of composition.meshes) {
        const sources = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).filter(Boolean);
        for (const source of sources) {
            configureTextureColorSpaces(source);
            const typed = source;
            const colorMap = typed.map ?? typed.emissiveMap ?? null;
            if (colorMap)
                colorMaps.add(colorMap);
            if (typed.alphaMap)
                alphaMaps.add(typed.alphaMap);
            anyDoubleSided ||= source.side === THREE.DoubleSide;
            maxAlphaTest = Math.max(maxAlphaTest, Number(typed.alphaTest ?? 0));
        }
        const baked = bakeSourceMaterialColorsIntoGeometry(mesh, composition.alphaPolicy ?? 'preserve-authored-alpha');
        mesh.geometry = baked.geometry;
        ownedGeometries.push(baked.geometry);
        compilerMetrics.push(baked.metrics);
        anyTransparent ||= baked.transparent;
    }
    // A single shared map is safe. Multiple source maps require an authored atlas
    // and are reported diagnostically rather than silently selecting one.
    const map = colorMaps.size === 1 ? Array.from(colorMaps)[0] : null;
    const alphaMap = alphaMaps.size === 1 ? Array.from(alphaMaps)[0] : null;
    if (colorMaps.size > 1 || alphaMaps.size > 1) {
        composition.root.userData.jamosXRSingleMaterialAtlasRequired = {
            colorMapCount: colorMaps.size,
            alphaMapCount: alphaMaps.size,
        };
    }
    const material = new THREE.MeshBasicMaterial({
        map,
        alphaMap,
        color: 0xffffff,
        vertexColors: true,
        transparent: anyTransparent || Boolean(alphaMap),
        opacity: 1,
        alphaTest: maxAlphaTest,
        side: anyDoubleSided ? THREE.DoubleSide : THREE.FrontSide,
        depthTest: true,
        depthWrite: !(anyTransparent || alphaMap),
        blending: THREE.NormalBlending,
        fog: false,
        toneMapped: false,
    });
    material.name = `${composition.id}__JamOSXRSingleUnlit`;
    material.userData = {
        ...(material.userData ?? {}),
        jamosXRMaterialAuthority: 'central-unlit-ui',
        jamosXRMaterialLuminanceProfile: composition.profile,
        jamosXRCompositionId: composition.id,
        jamosXRSingleCompositionMaterial: true,
    };
    const materialRecord = {
        material,
        baseColor: new THREE.Color(0xffffff),
        runtimeColorOverride: null,
        baseOpacity: 1,
        baseDepthWrite: material.depthWrite,
        profile: composition.profile,
        compositionId: composition.id,
    };
    managedMaterialLookup.set(material, materialRecord);
    updateManagedMaterial(materialRecord, getXRBakedUILuminanceMode());
    for (const mesh of composition.meshes) {
        mesh.material = material;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.userData.jamosXRCompositionId = composition.id;
        mesh.userData.jamosXRMaterialAuthority = 'central-unlit-ui';
    }
    return { materialRecord, ownedGeometries, compilerMetrics };
}
function materialSignature(source, mesh) {
    const sourceAny = source;
    const color = materialBaseColor(source);
    return [
        sourceAny.map?.uuid ?? sourceAny.emissiveMap?.uuid ?? 'no-map',
        sourceAny.alphaMap?.uuid ?? 'no-alpha-map',
        color.getHexString(),
        materialOpacity(source).toFixed(5),
        source.transparent ? 'blend' : 'opaque',
        String(sourceAny.alphaTest ?? 0),
        String(sourceAny.side ?? THREE.FrontSide),
        String(sourceAny.blending ?? THREE.NormalBlending),
        mesh.geometry.getAttribute('color') ? 'vertex-color' : 'no-vertex-color',
    ].join('|');
}
function convertMinimumUnlitComposition(composition) {
    const recordsBySignature = new Map();
    for (const mesh of composition.meshes) {
        const sources = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const next = sources.map((source) => {
            const signature = materialSignature(source, mesh);
            let record = recordsBySignature.get(signature);
            if (!record) {
                record = makeUnlitMaterial(source, mesh, composition.profile, composition.id);
                recordsBySignature.set(signature, record);
            }
            return record.material;
        });
        mesh.material = Array.isArray(mesh.material) ? next : next[0];
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.userData.jamosXRCompositionId = composition.id;
        mesh.userData.jamosXRMaterialAuthority = 'central-unlit-ui';
    }
    return Array.from(recordsBySignature.values());
}
function findNodeByNormalizedName(root, expected) {
    let found = null;
    root.traverse((obj) => {
        if (found)
            return;
        const normalized = normalizeName(obj.name);
        if (expected.has(normalized))
            found = obj;
    });
    return found;
}
function isNonVisualXRInteractionMesh(mesh) {
    const data = mesh.userData ?? {};
    return data.nonVisualInteractionProxy === true
        || data.jamosHitProxy === true
        || data.jamosXRPrimitiveProxy === true
        || data.jamosXRCardBodyHitPanel === true
        || data.jamosXRSectionGeneratedHitPlane === true
        || (data.immersiveCardRailXR === true && data.hitKind === 'card');
}
function collectMeshes(root) {
    const meshes = [];
    root.traverse((obj) => {
        const mesh = obj;
        if (mesh.isMesh && mesh.material && !isNonVisualXRInteractionMesh(mesh))
            meshes.push(mesh);
    });
    return meshes;
}
function collectMeshSet(root) {
    return new Set(root ? collectMeshes(root) : []);
}
function createCompositionContracts(root, entry) {
    if (entry.id === 'xr-badge-optimized') {
        return [{
                id: `${entry.id}:${root.uuid}:badge`,
                root,
                meshes: collectMeshes(root),
                profile: 'authored-detail',
                materialPolicy: 'single-unlit-material',
            }];
    }
    if (entry.id === 'xr-experience-mode-selectable-panel') {
        const highlightRoot = findNodeByNormalizedName(root, new Set(['invisible by default mode selection panel highlight']));
        const highlightMeshes = collectMeshSet(highlightRoot);
        const remaining = collectMeshes(root).filter((mesh) => !highlightMeshes.has(mesh));
        const contracts = [];
        if (remaining.length > 0) {
            contracts.push({
                id: `${entry.id}:${root.uuid}:panel`,
                root,
                meshes: remaining,
                profile: 'authored-panel',
                materialPolicy: 'minimum-unlit',
            });
        }
        if (highlightRoot && highlightMeshes.size > 0) {
            contracts.push({
                id: `${entry.id}:${root.uuid}:highlight`,
                root: highlightRoot,
                meshes: Array.from(highlightMeshes),
                profile: 'authored-neon',
                materialPolicy: 'single-unlit-material',
            });
        }
        return contracts;
    }
    if (entry.id === 'xr-system-overview-flat-components') {
        const flatStorageRoot = findNodeByNormalizedName(root, new Set(['flat storage icons']));
        const flatStorageMeshes = collectMeshSet(flatStorageRoot);
        const remaining = collectMeshes(root).filter((mesh) => !flatStorageMeshes.has(mesh));
        const contracts = [];
        if (remaining.length > 0) {
            contracts.push({
                id: `${entry.id}:${root.uuid}:panel`,
                root,
                meshes: remaining,
                profile: resolveEntryProfile(entry),
                materialPolicy: 'minimum-unlit',
            });
        }
        if (flatStorageRoot && flatStorageMeshes.size > 0) {
            contracts.push({
                id: `${entry.id}:${root.uuid}:flat-storage-icons`,
                root: flatStorageRoot,
                meshes: Array.from(flatStorageMeshes),
                profile: resolveEntryProfile(entry),
                materialPolicy: 'minimum-unlit',
                opacityAnimation: true,
            });
        }
        return contracts;
    }
    if (entry.id === 'xr-top-layout-preassembled' || entry.id === 'xr-mp3-player-system') {
        const playlistRoot = findNodeByNormalizedName(root, PLAYLIST_ROOT_NAMES);
        const mp3Root = findNodeByNormalizedName(root, MP3_ROOT_NAMES) ?? root;
        const playlistMeshes = collectMeshSet(playlistRoot);
        const mp3Meshes = collectMeshes(mp3Root).filter((mesh) => !playlistMeshes.has(mesh));
        const reservedMeshes = new Set([...playlistMeshes, ...mp3Meshes]);
        const contracts = [];
        if (mp3Meshes.length > 0) {
            contracts.push({
                id: `${entry.id}:${root.uuid}:mp3`,
                root: mp3Root,
                meshes: mp3Meshes,
                profile: 'authored-ui',
                materialPolicy: 'single-unlit-material',
                alphaPolicy: 'bake-alpha-to-opaque',
            });
        }
        if (playlistRoot && playlistMeshes.size > 0) {
            contracts.push({
                id: `${entry.id}:${root.uuid}:playlist`,
                root: playlistRoot,
                meshes: Array.from(playlistMeshes),
                profile: 'authored-ui',
                materialPolicy: 'single-unlit-material',
                alphaPolicy: 'bake-alpha-to-opaque',
            });
        }
        const remaining = collectMeshes(root).filter((mesh) => !reservedMeshes.has(mesh));
        if (remaining.length > 0) {
            contracts.push({
                id: `${entry.id}:${root.uuid}:front-stage`,
                root,
                meshes: remaining,
                profile: resolveEntryProfile(entry),
                materialPolicy: 'minimum-unlit',
            });
        }
        return contracts;
    }
    return [{
            id: `${entry.id}:${root.uuid}`,
            root,
            meshes: collectMeshes(root),
            profile: resolveEntryProfile(entry),
            materialPolicy: 'minimum-unlit',
        }];
}
function stripEmbeddedLights(root) {
    const lights = [];
    root.traverse((obj) => {
        if (obj.isLight)
            lights.push(obj);
    });
    for (const light of lights) {
        light.visible = false;
        light.parent?.remove(light);
    }
    return lights.length;
}
function findManagedAncestor(root) {
    let cursor = root;
    while (cursor) {
        const record = managedRootLookup.get(cursor);
        if (record)
            return record;
        cursor = cursor.parent;
    }
    return null;
}
export function registerAuthoredXRUIRoot(root, entry, _options = {}) {
    if (!root)
        return;
    const existing = findManagedAncestor(root);
    if (existing)
        return;
    const contracts = createCompositionContracts(root, entry).filter((contract) => contract.meshes.length > 0);
    const compositions = [];
    for (const contract of contracts) {
        let materials;
        let ownedGeometries = [];
        let compilerMetrics = [];
        if (contract.materialPolicy === 'single-unlit-material') {
            const single = createSingleCompositionMaterial(contract);
            materials = [single.materialRecord];
            ownedGeometries = single.ownedGeometries;
            compilerMetrics = single.compilerMetrics;
        }
        else {
            materials = convertMinimumUnlitComposition(contract);
        }
        if (contract.opacityAnimation) {
            for (const materialRecord of materials) {
                const material = materialRecord.material;
                const needsProgramUpdate = !material.transparent;
                material.transparent = true;
                material.depthWrite = materialRecord.baseDepthWrite;
                material.userData.jamosXROpacityAnimationEnabled = true;
                if (needsProgramUpdate)
                    material.needsUpdate = true;
            }
            contract.root.userData.jamosXROpacityAnimationEnabled = true;
        }
        const managedComposition = {
            ...contract,
            materials,
            ownedGeometries,
            compilerMetrics,
            alphaPolicy: contract.alphaPolicy ?? 'preserve-authored-alpha',
            opacityMultiplier: 1,
        };
        compositions.push(managedComposition);
        managedCompositionLookup.set(managedComposition.id, managedComposition);
        contract.root.userData.jamosXRCompositionId = contract.id;
        contract.root.userData.jamosXRMaterialAuthority = 'central-unlit-ui';
        contract.root.userData.jamosXRCompositionMaterialCount = materials.length;
    }
    const semanticBatchResults = applyCertifiedXRSemanticBatchIslands(root, entry, compositions);
    const record = {
        root,
        entry,
        compositions,
        strippedEmbeddedLights: stripEmbeddedLights(root),
        semanticBatchResults,
    };
    managedRootLookup.set(root, record);
    managedRoots.add(record);
    root.userData.jamosXRMaterialAuthority = 'central-unlit-ui';
    root.userData.jamosXRMaterialRegistrationMode = getXRBakedUILuminanceMode();
}
/**
 * Registers a prototype/root whose geometry may vary while every instance in
 * the declared family shares one persistent unlit material (for example the
 * XR mesh typeface). Source material color/alpha is baked into vertex RGBA.
 */
export function registerSharedUnlitXRUIFamilyRoot(root, entry, familyId, profile = 'authored-detail') {
    if (!root || findManagedAncestor(root))
        return;
    const meshes = collectMeshes(root);
    if (meshes.length === 0)
        return;
    const compositionId = `${entry.id}:${root.uuid}:shared-family:${familyId}`;
    const record = getOrCreateSharedFamilyMaterial(familyId, profile, compositionId);
    const ownedGeometries = [];
    const compilerMetrics = [];
    let requiresTransparency = false;
    for (const mesh of meshes) {
        const baked = bakeSourceMaterialColorsIntoGeometry(mesh);
        mesh.geometry = baked.geometry;
        ownedGeometries.push(baked.geometry);
        compilerMetrics.push(baked.metrics);
        requiresTransparency ||= baked.transparent;
        mesh.material = record.material;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.userData.jamosXRCompositionId = compositionId;
        mesh.userData.jamosXRMaterialAuthority = 'central-unlit-ui';
        mesh.userData.jamosXRSharedMaterialFamily = familyId;
    }
    if (requiresTransparency && !record.material.transparent) {
        record.material.transparent = true;
        record.material.depthWrite = false;
        record.material.needsUpdate = true;
    }
    const composition = {
        id: compositionId,
        root,
        meshes,
        profile,
        materialPolicy: 'single-unlit-material',
        materials: [record],
        ownedGeometries,
        compilerMetrics,
        alphaPolicy: 'preserve-authored-alpha',
        opacityMultiplier: 1,
    };
    managedCompositionLookup.set(composition.id, composition);
    const rootRecord = {
        root,
        entry,
        compositions: [composition],
        strippedEmbeddedLights: stripEmbeddedLights(root),
    };
    managedRootLookup.set(root, rootRecord);
    managedRoots.add(rootRecord);
    root.userData.jamosXRMaterialAuthority = 'central-unlit-ui';
    root.userData.jamosXRSharedMaterialFamily = familyId;
    root.userData.jamosXRCompositionMaterialCount = 1;
}
/** Compatibility entry point used by existing presenters. */
export function applyXRBakedUILuminanceToRoot(root, entry, options = {}) {
    registerAuthoredXRUIRoot(root, entry, options);
}
/** Compatibility entry point. New code should register semantic roots, not individual meshes. */
export function applyXRBakedUILuminanceToMesh(mesh, entry, options = {}) {
    registerAuthoredXRUIRoot(mesh, entry, options);
}
export function unregisterXRBakedUILuminanceRoot(root) {
    const record = managedRootLookup.get(root);
    if (!record)
        return;
    managedRootLookup.delete(root);
    managedRoots.delete(record);
    for (const composition of record.compositions) {
        managedCompositionLookup.delete(composition.id);
        const uniqueMaterials = new Set(composition.materials.map((item) => item.material));
        for (const material of uniqueMaterials) {
            const managed = managedMaterialLookup.get(material);
            if (managed?.sharedFamilyId) {
                managed.sharedReferenceCount = Math.max(0, (managed.sharedReferenceCount ?? 1) - 1);
                if (managed.sharedReferenceCount === 0) {
                    sharedFamilyMaterialRecords.delete(managed.sharedFamilyId);
                    managedMaterialLookup.delete(material);
                    material.dispose();
                }
            }
            else {
                managedMaterialLookup.delete(material);
                material.dispose();
            }
        }
        for (const geometry of composition.ownedGeometries)
            geometry.dispose();
    }
}
/**
 * Applies an exact runtime color to a centrally managed authored-unlit material.
 * The override persists through luminance-mode and opacity reapplication. Passing
 * null restores the authored base color under the currently active luminance mode.
 */
export function setXRBakedUIMaterialColorOverride(material, color) {
    if (!material)
        return false;
    const record = managedMaterialLookup.get(material);
    if (!record)
        return false;
    record.runtimeColorOverride = color == null
        ? null
        : color instanceof THREE.Color
            ? color.clone()
            : new THREE.Color(color);
    const composition = managedCompositionLookup.get(record.compositionId);
    updateManagedMaterial(record, getXRBakedUILuminanceMode(), composition?.opacityMultiplier ?? 1);
    record.material.userData.jamosXRRuntimeColorOverride = record.runtimeColorOverride
        ? `#${record.runtimeColorOverride.getHexString()}`
        : null;
    return true;
}
export function createXRBakedUIRootOpacityController(root) {
    if (!root)
        return null;
    const compositions = new Set();
    const directCompositionId = root.userData?.jamosXRCompositionId;
    if (directCompositionId) {
        const direct = managedCompositionLookup.get(directCompositionId);
        if (direct)
            compositions.add(direct);
    }
    if (compositions.size === 0) {
        root.traverse((obj) => {
            const mesh = obj;
            if (!mesh.isMesh || !mesh.material)
                return;
            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const material of materials) {
                const materialRecord = managedMaterialLookup.get(material);
                if (!materialRecord)
                    continue;
                const composition = managedCompositionLookup.get(materialRecord.compositionId);
                if (composition)
                    compositions.add(composition);
            }
        });
    }
    if (compositions.size === 0)
        return null;
    const targets = Array.from(compositions);
    return {
        root,
        compositionCount: targets.length,
        setOpacity(opacity) {
            const multiplier = THREE.MathUtils.clamp(Number(opacity) || 0, 0, 1);
            let changed = false;
            for (const composition of targets) {
                if (Math.abs(composition.opacityMultiplier - multiplier) <= 1e-6)
                    continue;
                composition.opacityMultiplier = multiplier;
                for (const material of composition.materials)
                    updateManagedMaterial(material, getXRBakedUILuminanceMode(), multiplier);
                changed = true;
            }
            return changed;
        },
    };
}
export function setXRBakedUIRootOpacity(root, opacity) {
    if (!root)
        return false;
    const multiplier = THREE.MathUtils.clamp(Number(opacity) || 0, 0, 1);
    const touched = new Set();
    root.traverse((obj) => {
        const mesh = obj;
        if (!mesh.isMesh || !mesh.material)
            return;
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of materials) {
            const materialRecord = managedMaterialLookup.get(material);
            if (!materialRecord)
                continue;
            const composition = managedCompositionLookup.get(materialRecord.compositionId);
            if (composition)
                touched.add(composition);
        }
    });
    for (const composition of touched) {
        composition.opacityMultiplier = multiplier;
        for (const material of composition.materials)
            updateManagedMaterial(material, getXRBakedUILuminanceMode(), multiplier);
    }
    return touched.size > 0;
}
export function reapplyManagedXRBakedUIMeshes() {
    const mode = getXRBakedUILuminanceMode();
    for (const rootRecord of managedRoots) {
        rootRecord.root.userData.jamosXRMaterialRegistrationMode = mode;
        for (const composition of rootRecord.compositions) {
            for (const material of composition.materials)
                updateManagedMaterial(material, mode, composition.opacityMultiplier);
        }
    }
}
export function getXRBakedUILuminanceDiagnostics() {
    const uniqueMaterials = new Set();
    let meshCount = 0;
    let visibleMeshCount = 0;
    let pbrViolations = 0;
    let envMapViolations = 0;
    let toneMappedViolations = 0;
    let shadowViolations = 0;
    let transparentMaterialCount = 0;
    let embeddedLightsStripped = 0;
    const compositions = [];
    for (const rootRecord of managedRoots) {
        embeddedLightsStripped += rootRecord.strippedEmbeddedLights;
        for (const composition of rootRecord.compositions) {
            const compositionMaterials = new Set();
            for (const mesh of composition.meshes) {
                meshCount += 1;
                if (mesh.visible)
                    visibleMeshCount += 1;
                if (mesh.castShadow || mesh.receiveShadow)
                    shadowViolations += 1;
                const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
                for (const material of materials) {
                    uniqueMaterials.add(material);
                    compositionMaterials.add(material);
                    const anyMaterial = material;
                    const typedMaterial = material;
                    if (!typedMaterial.isMeshBasicMaterial && !typedMaterial.isShaderMaterial)
                        pbrViolations += 1;
                    if (anyMaterial.envMap)
                        envMapViolations += 1;
                    if (material.toneMapped)
                        toneMappedViolations += 1;
                    if (material.transparent)
                        transparentMaterialCount += 1;
                }
            }
            const compilerMetrics = composition.compilerMetrics ?? [];
            const compiler = compilerMetrics.length > 0
                ? {
                    meshCount: compilerMetrics.length,
                    sourceVertices: compilerMetrics.reduce((sum, item) => sum + Number(item.sourceVertices ?? 0), 0),
                    runtimeVertices: compilerMetrics.reduce((sum, item) => sum + Number(item.runtimeVertices ?? 0), 0),
                    sourceIndices: compilerMetrics.reduce((sum, item) => sum + Number(item.sourceIndices ?? 0), 0),
                    runtimeIndices: compilerMetrics.reduce((sum, item) => sum + Number(item.runtimeIndices ?? 0), 0),
                    boundarySplitVertices: compilerMetrics.reduce((sum, item) => sum + Number(item.boundarySplitVertices ?? 0), 0),
                    preservedSourceIndexMeshCount: compilerMetrics.filter((item) => item.preservedSourceIndexBuffer === true).length,
                    policies: Array.from(new Set(compilerMetrics.map((item) => item.policy))),
                }
                : null;
            compositions.push({
                id: composition.id,
                assetId: rootRecord.entry.id,
                profile: composition.profile,
                materialPolicy: composition.materialPolicy,
                alphaPolicy: composition.alphaPolicy,
                meshCount: composition.meshes.length,
                uniqueMaterialCount: compositionMaterials.size,
                materialUuids: Array.from(compositionMaterials).map((material) => material.uuid),
                opacityMultiplier: composition.opacityMultiplier,
                compiler,
                semanticBatch: Array.isArray(composition.semanticBatchMetrics) && composition.semanticBatchMetrics.length > 0
                    ? composition.semanticBatchMetrics
                    : null,
            });
        }
    }
    const semanticBatchResults = Array.from(managedRoots)
        .flatMap((record) => Array.isArray(record.semanticBatchResults) ? record.semanticBatchResults : []);
    return {
        authority: 'central-unlit-ui',
        storageKey: XR_BAKED_UI_LUMINANCE_MODE_STORAGE_KEY,
        activeMode: getXRBakedUILuminanceMode(),
        registeredRootCount: managedRoots.size,
        compositionCount: compositions.length,
        meshCount,
        visibleMeshCount,
        uniqueMaterialCount: uniqueMaterials.size,
        transparentMaterialCount,
        pbrViolations,
        envMapViolations,
        toneMappedViolations,
        shadowViolations,
        embeddedLightsStripped,
        sharedMaterialFamilyCount: sharedFamilyMaterialRecords.size,
        sharedMaterialFamilies: Array.from(sharedFamilyMaterialRecords.keys()),
        semanticBatch: {
            islandCount: semanticBatchResults.length,
            appliedIslandCount: semanticBatchResults.filter((result) => result.applied === true).length,
            sourceMeshes: semanticBatchResults.reduce((sum, result) => sum + Number(result.sourceMeshes ?? 0), 0),
            runtimeBatches: semanticBatchResults.reduce((sum, result) => sum + Number(result.runtimeBatches ?? 0), 0),
            drawSubmissionsRemoved: semanticBatchResults.reduce((sum, result) => sum + Number(result.drawSubmissionsRemoved ?? 0), 0),
            sourceTriangles: semanticBatchResults.reduce((sum, result) => sum + Number(result.sourceTriangles ?? 0), 0),
            runtimeTriangles: semanticBatchResults.reduce((sum, result) => sum + Number(result.runtimeTriangles ?? 0), 0),
            triangleCountPreserved: semanticBatchResults.every((result) => result.applied !== true || result.triangleCountPreserved === true),
            results: semanticBatchResults,
        },
        compositions,
    };
}
function installWindowModeControl() {
    if (!isBrowserRuntime())
        return;
    try {
        window.__JAMOS_XR_BAKED_UI_LUMINANCE__ = {
            storageKey: XR_BAKED_UI_LUMINANCE_MODE_STORAGE_KEY,
            modes: XR_BAKED_UI_LUMINANCE_MODES,
            getMode: getXRBakedUILuminanceMode,
            setMode: (mode) => setXRBakedUILuminanceMode(mode, { persist: true, reapply: true }),
            getDiagnostics: getXRBakedUILuminanceDiagnostics,
        };
    }
    catch { }
}
installWindowModeControl();
