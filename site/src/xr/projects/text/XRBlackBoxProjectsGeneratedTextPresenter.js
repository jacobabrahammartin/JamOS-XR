import * as THREE from 'three';
import { notifyXRHoverGlowContentChanged } from '../../interaction/XRHoverGlowStateMachine.js';
import { normalizeXRProjectsMeshText, } from './XRProjectsSectionMeshTypefaceGlyphCache.js';
const MAX_LINES = 4;
const LINE_HEIGHT_FACTOR = 1.34;
const START_CAP_HEIGHT_RATIO = 0.145;
const MIN_CAP_HEIGHT_RATIO = 0.068;
const MARGIN_X_RATIO = 0.055;
const MARGIN_Y_RATIO = 0.11;
const LETTER_SPACING_RATIO = 0.065;
function visibleGlyphCount(text) {
    return Array.from(text).filter((character) => character !== ' ' && character !== '\n' && character !== '\t').length;
}
function includeTransformedBounds(target, geometryBounds, matrix) {
    for (const x of [geometryBounds.min.x, geometryBounds.max.x]) {
        for (const y of [geometryBounds.min.y, geometryBounds.max.y]) {
            for (const z of [geometryBounds.min.z, geometryBounds.max.z]) {
                target.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(matrix));
            }
        }
    }
}
/** Resolve exact visible geometry bounds in the supplied object's own local frame. */
function effectiveWorldScaleAlongLocalY(root) {
    root.updateWorldMatrix(true, false);
    const origin = new THREE.Vector3(0, 0, 0).applyMatrix4(root.matrixWorld);
    const localY = new THREE.Vector3(0, 1, 0).applyMatrix4(root.matrixWorld);
    return Math.max(1e-6, localY.sub(origin).length());
}
function resolveMaximumRenderOrder(root) {
    let maximum = root.renderOrder;
    root.traverse((object) => {
        maximum = Math.max(maximum, object.renderOrder);
    });
    return maximum;
}
function resolveSurfaceFront(surface, bounds, referenceRoot) {
    surface.updateWorldMatrix(true, true);
    referenceRoot.updateWorldMatrix(true, true);
    const toReference = referenceRoot.matrixWorld.clone().invert().multiply(surface.matrixWorld);
    const center = bounds.getCenter(new THREE.Vector3());
    const atMin = new THREE.Vector3(center.x, center.y, bounds.min.z).applyMatrix4(toReference);
    const atMax = new THREE.Vector3(center.x, center.y, bounds.max.z).applyMatrix4(toReference);
    const outwardSign = atMax.z >= atMin.z ? 1 : -1;
    return {
        localZ: outwardSign > 0 ? bounds.max.z : bounds.min.z,
        outwardSign,
        referenceMinZ: atMin.z,
        referenceMaxZ: atMax.z,
    };
}
function resolveLocalGeometryBounds(root) {
    root.updateWorldMatrix(true, true);
    const inverseRoot = root.matrixWorld.clone().invert();
    const result = new THREE.Box3();
    let meshCount = 0;
    root.traverse((object) => {
        const mesh = object;
        if (!mesh.isMesh || !mesh.geometry)
            return;
        mesh.geometry.computeBoundingBox();
        if (!mesh.geometry.boundingBox)
            return;
        const relative = inverseRoot.clone().multiply(mesh.matrixWorld);
        includeTransformedBounds(result, mesh.geometry.boundingBox, relative);
        meshCount += 1;
    });
    if (meshCount === 0 || result.isEmpty()) {
        throw new Error(`[PASS69.163][BlackBoxText] Authored black-box surface ${root.name || root.uuid} has no measurable mesh bounds`);
    }
    return result;
}
function enableAuthoredBlackBoxDepthOcclusion(root) {
    const configured = new Set();
    root.traverse((object) => {
        const mesh = object;
        if (!mesh.isMesh)
            return;
        const material = mesh.material;
        const materials = Array.isArray(material) ? material : material ? [material] : [];
        for (const entry of materials) {
            if (configured.has(entry))
                continue;
            configured.add(entry);
            entry.depthTest = true;
            entry.depthWrite = true;
            entry.depthFunc = THREE.LessEqualDepth;
            entry.userData.jamosXRProjectsBlackBoxDepthOcclusionAuthority =
                'PASS69.326-authored-blackbox-depth-read-write-behind-project-video';
            entry.needsUpdate = true;
        }
    });
    root.userData.jamosXRProjectsBlackBoxDepthOcclusion = {
        authority: 'PASS69.326-authored-blackbox-depth-read-write-behind-project-video',
        configuredMaterialCount: configured.size,
    };
    return configured.size;
}
export class XRBlackBoxProjectsGeneratedTextPresenter {
    glyphCache;
    textMaterial = new THREE.MeshBasicMaterial({
        color: 0x5ed1ff,
        transparent: true,
        opacity: 1,
        depthTest: true,
        depthWrite: true,
        toneMapped: false,
        side: THREE.FrontSide,
    });
    invisibleMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.001,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
    });
    surfaceRoot = null;
    textRoot = null;
    binding = null;
    bindingGeneration = 0;
    preparedRevision = 0;
    lastPreparedGlyphCount = 0;
    lastPreparedLineCount = 0;
    lastPreparedCapHeight = 0;
    lastPreparedWorldCapHeight = 0;
    surfaceWidth = 0;
    surfaceHeight = 0;
    surfaceDepth = 0;
    localSurfaceCenter = new THREE.Vector3();
    frontPlaneLocalZ = 0;
    frontOutwardSign = 1;
    textClearanceLocal = 0;
    lastPreparedGlyphRearExtent = 0;
    lastPreparedGlyphFrontExtent = 0;
    lastPreparedNearestGlyphLocalZ = 0;
    blackBoxSurfaceRenderOrder = 0;
    textRenderOrder = 982;
    blackBoxDepthMaterialCount = 0;
    constructor(glyphCache) {
        this.glyphCache = glyphCache;
        this.invisibleMaterial.colorWrite = false;
    }
    bindSurface(binding) {
        const bindingKey = `${binding.blackBoxSurface.uuid}:${binding.compositionRevision}`;
        if (this.surfaceRoot?.userData.jamosXRProjectsTextBindingKey === bindingKey) {
            this.binding = binding;
            return;
        }
        this.unbind();
        this.binding = binding;
        this.bindingGeneration += 1;
        binding.blackBoxSurface.userData.jamosXRHoverGlowExcludeSubtreeExceptText = true;
        binding.blackBoxSurface.userData.jamosXRHoverGlowExclusionReason = 'projects-black-box-preview-body-text-remains-eligible';
        this.blackBoxDepthMaterialCount = enableAuthoredBlackBoxDepthOcclusion(binding.blackBoxSurface);
        const bounds = resolveLocalGeometryBounds(binding.blackBoxSurface);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        if (!(size.x > 0) || !(size.y > 0) || !(size.z > 0)) {
            throw new Error(`[PASS69.163][BlackBoxText] Invalid authored bounds ${size.toArray().join(',')}`);
        }
        this.surfaceWidth = size.x;
        this.surfaceHeight = size.y;
        this.surfaceDepth = size.z;
        this.localSurfaceCenter.copy(center);
        this.blackBoxSurfaceRenderOrder = resolveMaximumRenderOrder(binding.blackBoxSurface);
        this.textRenderOrder = Math.max(982, this.blackBoxSurfaceRenderOrder + 1);
        const front = resolveSurfaceFront(binding.blackBoxSurface, bounds, binding.cardRoot);
        const frontBias = Math.max(0.08, size.z * 0.045, size.x * 0.0005);
        const frontFaceZ = front.localZ + front.outwardSign * frontBias;
        const textSeparation = Math.max(0.04, frontBias * 0.5);
        const root = new THREE.Group();
        root.name = 'XRBlackBoxProjectsTextSurfaceRoot';
        root.position.set(center.x, center.y, 0);
        root.userData.jamosXRProjectsTextBindingKey = bindingKey;
        root.userData.jamosXRProjectsTextSurface = 'authored-blackbox-exact-local-front-face';
        root.userData.jamosXRProjectsTextFrameLoopWork = 0;
        root.userData.jamosXRProjectsTextSurfaceBounds = {
            width: size.x,
            height: size.y,
            depth: size.z,
            sourceMin: bounds.min.toArray(),
            sourceMax: bounds.max.toArray(),
            frontZ: front.localZ,
            frontBias,
            frontFaceZ,
            textSeparation,
            outwardSign: front.outwardSign,
            referenceMinZ: front.referenceMinZ,
            referenceMaxZ: front.referenceMaxZ,
        };
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(size.x, size.y), this.invisibleMaterial);
        plane.name = 'XRBlackBoxProjectsInvisiblePlane';
        plane.position.z = frontFaceZ;
        if (front.outwardSign < 0)
            plane.rotation.y = Math.PI;
        plane.visible = true;
        plane.renderOrder = 980;
        plane.userData.ignoreXRRaycast = true;
        plane.userData.jamosXRInputActive = false;
        plane.userData.jamosXRProjectsInvisibleTextSurface = true;
        plane.userData.jamosXRProjectsInvisiblePlaneMatchesAuthoredBlackBox = true;
        plane.userData.jamosXRProjectsInvisiblePlaneLocalZ = frontFaceZ;
        plane.userData.jamosXRProjectsInvisiblePlaneZAuthority = 'plane-owned-authored-front-face-z';
        root.add(plane);
        const textRoot = new THREE.Group();
        textRoot.name = 'XRBlackBoxProjectsTextMeshGroup';
        textRoot.userData.jamosXRHoverGlowRole = 'text';
        textRoot.position.z = frontFaceZ;
        if (front.outwardSign < 0)
            textRoot.rotation.y = Math.PI;
        textRoot.userData.jamosXRProjectsTextLocalZ = textRoot.position.z;
        textRoot.userData.jamosXRProjectsTextZAuthority = 'post-fit-scaled-glyph-depth-aware-front-clearance';
        textRoot.renderOrder = this.textRenderOrder;
        textRoot.userData.jamosXRProjectsTransparentQueueAuthority = 'PASS69.174-blackbox-surface-then-cyan-glyphs';
        textRoot.userData.jamosXRProjectsTextDepthOcclusionAuthority = 'PASS69.326-cyan-glyph-depth-read-write-behind-project-video';
        textRoot.userData.jamosXRProjectsBlackBoxSurfaceRenderOrder = this.blackBoxSurfaceRenderOrder;
        textRoot.userData.jamosXRProjectsTextRenderOrder = this.textRenderOrder;
        root.add(textRoot);
        binding.blackBoxSurface.add(root);
        this.surfaceRoot = root;
        this.textRoot = textRoot;
        this.frontPlaneLocalZ = frontFaceZ;
        this.frontOutwardSign = front.outwardSign;
        this.textClearanceLocal = textSeparation;
    }
    async preparePresentation(input) {
        const binding = this.binding;
        const textRoot = this.textRoot;
        const generation = this.bindingGeneration;
        if (!binding || !textRoot)
            throw new Error('[PASS69.163][BlackBoxText] Surface is not bound');
        const normalized = normalizeXRProjectsMeshText(input.text);
        await this.glyphCache.prepareText(normalized);
        if (generation !== this.bindingGeneration
            || binding !== this.binding
            || textRoot !== this.textRoot
            || binding.projectId !== input.projectId) {
            throw new Error('[PASS69.163][BlackBoxText] Stale preparation rejected after surface rebind');
        }
        this.clearPreparedMeshes(textRoot);
        const phraseRoot = new THREE.Group();
        phraseRoot.name = `XRBlackBoxProjectsPresentation_${input.projectId}_${input.contentRevision}`;
        phraseRoot.visible = false;
        phraseRoot.renderOrder = this.textRenderOrder;
        phraseRoot.userData.jamosXRProjectsTextPresentation = 'blackbox';
        phraseRoot.userData.jamosXRProjectsTextProjectId = input.projectId;
        phraseRoot.userData.jamosXRProjectsTextContentRevision = input.contentRevision;
        phraseRoot.userData.jamosXRProjectsTextCaseSensitiveUniformScale = true;
        phraseRoot.userData.jamosXRHoverGlowRole = 'text';
        textRoot.add(phraseRoot);
        const layout = this.layoutText(normalized, phraseRoot);
        const depth = this.resolvePreparedGlyphDepth(phraseRoot);
        this.lastPreparedGlyphRearExtent = depth.rearExtent;
        this.lastPreparedGlyphFrontExtent = depth.frontExtent;
        textRoot.position.z = this.frontPlaneLocalZ
            + this.frontOutwardSign * (depth.rearExtent + this.textClearanceLocal);
        textRoot.userData.jamosXRProjectsTextLocalZ = textRoot.position.z;
        textRoot.userData.jamosXRProjectsScaledGlyphRearExtent = depth.rearExtent;
        textRoot.userData.jamosXRProjectsScaledGlyphFrontExtent = depth.frontExtent;
        textRoot.userData.jamosXRProjectsTextClearanceLocal = this.textClearanceLocal;
        textRoot.userData.jamosXRProjectsNearestGlyphLocalZ = this.frontPlaneLocalZ
            + this.frontOutwardSign * this.textClearanceLocal;
        this.lastPreparedNearestGlyphLocalZ = Number(textRoot.userData.jamosXRProjectsNearestGlyphLocalZ);
        const expectedCount = visibleGlyphCount(normalized);
        if (layout.meshes.length !== expectedCount) {
            textRoot.remove(phraseRoot);
            throw new Error(`[PASS69.163][BlackBoxText] Prepared ${layout.meshes.length}/${expectedCount} required glyph meshes`);
        }
        this.preparedRevision = input.contentRevision;
        this.lastPreparedGlyphCount = layout.meshes.length;
        this.lastPreparedLineCount = layout.lineCount;
        this.lastPreparedCapHeight = layout.capHeight;
        this.lastPreparedWorldCapHeight = layout.capHeight * effectiveWorldScaleAlongLocalY(textRoot);
        phraseRoot.userData.jamosXRProjectsPreparedLocalCapHeight = layout.capHeight;
        phraseRoot.userData.jamosXRProjectsPreparedWorldCapHeight = this.lastPreparedWorldCapHeight;
        phraseRoot.userData.jamosXRProjectsGlyphScaleReferenceAuthority = 'PASS69.168-blackbox-final-fitted-world-cap-height';
        notifyXRHoverGlowContentChanged(phraseRoot, 'projects-blackbox-text-prepared');
        return {
            section: `projects:blackbox:${input.projectId}:${input.contentRevision}`,
            phraseRoot,
            orderedCharacterMeshes: layout.meshes,
        };
    }
    getPreparedWorldCapHeight(projectId) {
        if (this.binding?.projectId !== projectId || !(this.lastPreparedWorldCapHeight > 0))
            return null;
        return this.lastPreparedWorldCapHeight;
    }
    clearImmediate() {
        if (this.textRoot)
            this.clearPreparedMeshes(this.textRoot);
    }
    unbind() {
        this.bindingGeneration += 1;
        if (this.textRoot)
            this.clearPreparedMeshes(this.textRoot);
        this.surfaceRoot?.parent?.remove(this.surfaceRoot);
        const plane = this.surfaceRoot?.getObjectByName('XRBlackBoxProjectsInvisiblePlane');
        try {
            plane?.geometry.dispose();
        }
        catch { }
        this.surfaceRoot = null;
        this.textRoot = null;
        this.binding = null;
        this.surfaceWidth = 0;
        this.surfaceHeight = 0;
        this.surfaceDepth = 0;
        this.lastPreparedWorldCapHeight = 0;
        this.frontPlaneLocalZ = 0;
        this.frontOutwardSign = 1;
        this.textClearanceLocal = 0;
        this.lastPreparedGlyphRearExtent = 0;
        this.lastPreparedGlyphFrontExtent = 0;
        this.lastPreparedNearestGlyphLocalZ = 0;
        this.blackBoxSurfaceRenderOrder = 0;
        this.textRenderOrder = 982;
        this.blackBoxDepthMaterialCount = 0;
        this.localSurfaceCenter.set(0, 0, 0);
    }
    dispose() {
        this.unbind();
        this.textMaterial.dispose();
        this.invisibleMaterial.dispose();
    }
    getReport() {
        return {
            bound: !!this.binding,
            projectId: this.binding?.projectId ?? null,
            cardIndex: this.binding?.cardIndex ?? null,
            compositionRevision: this.binding?.compositionRevision ?? null,
            preparedRevision: this.preparedRevision,
            preparedGlyphCount: this.lastPreparedGlyphCount,
            preparedLineCount: this.lastPreparedLineCount,
            preparedCapHeight: this.lastPreparedCapHeight,
            preparedWorldCapHeight: this.lastPreparedWorldCapHeight,
            preparedGlyphRearExtent: this.lastPreparedGlyphRearExtent,
            preparedGlyphFrontExtent: this.lastPreparedGlyphFrontExtent,
            preparedNearestGlyphLocalZ: this.lastPreparedNearestGlyphLocalZ,
            frontPlaneLocalZ: this.frontPlaneLocalZ,
            frontOutwardSign: this.frontOutwardSign,
            textClearanceLocal: this.textClearanceLocal,
            blackBoxSurfaceRenderOrder: this.blackBoxSurfaceRenderOrder,
            textRenderOrder: this.textRenderOrder,
            textMaterialTransparent: this.textMaterial.transparent,
            textMaterialOpacity: this.textMaterial.opacity,
            textMaterialSide: this.textMaterial.side,
            textMaterialDepthTest: this.textMaterial.depthTest,
            textMaterialDepthWrite: this.textMaterial.depthWrite,
            blackBoxDepthMaterialCount: this.blackBoxDepthMaterialCount,
            depthOcclusionAuthority: 'PASS69.326-blackbox-and-cyan-text-depth-read-write-behind-rounded-video-depth-writer',
            transparentQueueAuthority: 'PASS69.174-blackbox-surface-then-cyan-glyphs',
            surfaceWidth: this.surfaceWidth,
            surfaceHeight: this.surfaceHeight,
            surfaceDepth: this.surfaceDepth,
            surfaceCenter: this.localSurfaceCenter.toArray(),
            surfaceParent: this.surfaceRoot?.parent?.name ?? null,
            placement: 'PASS69.172-explicit-plane-plus-post-fit-scaled-glyph-depth-clearance',
            glyphCache: this.glyphCache.getReport(),
        };
    }
    resolvePreparedGlyphDepth(root) {
        const bounds = resolveLocalGeometryBounds(root);
        return {
            rearExtent: Math.max(0, -bounds.min.z),
            frontExtent: Math.max(0, bounds.max.z),
        };
    }
    layoutText(text, root) {
        const fit = this.fitText(text);
        const ordered = [];
        const marginX = this.surfaceWidth * MARGIN_X_RATIO;
        const marginY = this.surfaceHeight * MARGIN_Y_RATIO;
        let baselineY = this.surfaceHeight * 0.5 - marginY - fit.capHeight;
        for (const line of fit.lines) {
            let x = -this.surfaceWidth * 0.5 + marginX;
            for (const character of line) {
                if (character === ' ') {
                    x += this.glyphCache.measureCharacter(' ', fit.fontScale);
                    continue;
                }
                const instance = this.glyphCache.createGlyphInstance(character, this.textMaterial);
                instance.mesh.scale.setScalar(fit.fontScale);
                instance.mesh.position.set(x - instance.prototype.bounds.min.x * fit.fontScale, baselineY - instance.prototype.baselineY * fit.fontScale, 0);
                instance.mesh.renderOrder = this.textRenderOrder;
                root.add(instance.mesh);
                ordered.push(instance.mesh);
                x += instance.prototype.advance * fit.fontScale + fit.letterSpacing;
            }
            baselineY -= fit.lineHeight;
        }
        return { meshes: ordered, lineCount: fit.lines.length, capHeight: fit.capHeight };
    }
    fitText(text) {
        const availableHeight = this.surfaceHeight * (1 - MARGIN_Y_RATIO * 2);
        const start = this.surfaceHeight * START_CAP_HEIGHT_RATIO;
        const minimum = this.surfaceHeight * MIN_CAP_HEIGHT_RATIO;
        const step = Math.max(this.surfaceHeight * 0.004, 0.01);
        for (let capHeight = start; capHeight >= minimum - 1e-6; capHeight -= step) {
            const fontScale = capHeight / this.glyphCache.getCanonicalCapHeight();
            const letterSpacing = capHeight * LETTER_SPACING_RATIO;
            const lines = this.wrapText(text, fontScale, letterSpacing);
            const lineHeight = capHeight * LINE_HEIGHT_FACTOR;
            if (lines.length <= MAX_LINES && lines.length * lineHeight <= availableHeight) {
                return { lines, capHeight, fontScale, lineHeight, letterSpacing };
            }
        }
        const fontScale = minimum / this.glyphCache.getCanonicalCapHeight();
        const lines = this.wrapText(text, fontScale, minimum * LETTER_SPACING_RATIO);
        throw new Error(`[PASS69.163][BlackBoxText] Copy does not fit exact authored black-box surface without truncation (${lines.length} lines > ${MAX_LINES})`);
    }
    wrapText(text, fontScale, letterSpacing) {
        const maxWidth = this.surfaceWidth * (1 - MARGIN_X_RATIO * 2);
        const lines = [];
        for (const paragraph of text.split('\n')) {
            if (!paragraph.trim()) {
                lines.push('');
                continue;
            }
            let line = '';
            for (const word of paragraph.trim().split(/\s+/)) {
                const candidate = line ? `${line} ${word}` : word;
                if (line && this.measure(candidate, fontScale, letterSpacing) > maxWidth) {
                    lines.push(line);
                    line = word;
                }
                else {
                    line = candidate;
                }
            }
            if (line)
                lines.push(line);
        }
        return lines;
    }
    measure(text, fontScale, letterSpacing) {
        let width = 0;
        for (const character of text) {
            width += this.glyphCache.measureCharacter(character, fontScale);
            if (character !== ' ')
                width += letterSpacing;
        }
        return width;
    }
    clearPreparedMeshes(textRoot) {
        for (const child of [...textRoot.children]) {
            child.traverse((object) => { object.visible = false; });
            textRoot.remove(child);
        }
    }
}
