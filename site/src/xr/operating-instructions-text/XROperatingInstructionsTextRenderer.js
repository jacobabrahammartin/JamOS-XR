import * as THREE from 'three';
import { createGLTFLoader } from '../../gltf/createGLTFLoader.js';
import { defaultXR3DGlowModeAuthority } from '../interaction/XR3DGlowModeAuthority.js';
const DEFAULT_ROOT_URL = './assets/xr/typeface/projects-blackbox-ui-sans-600';
const DEFAULT_SCHEMA = 'jamos-xr-projects-mesh-typeface-v2';
const PUNCTUATION_PATHS = Object.freeze({
    '&': 'AMPERSAND', "'": 'APOSTROPHE', '\\': 'BACKSLASH', ':': 'COLON', ',': 'COMMA',
    '.': 'DOT', '!': 'EXCLAMATION', '#': 'HASH', '-': 'HYPHEN', '{': 'LBRACE',
    '[': 'LBRACKET', '(': 'LPAREN', '+': 'PLUS', '?': 'QUESTION', '"': 'QUOTE',
    '}': 'RBRACE', ']': 'RBRACKET', ')': 'RPAREN', ';': 'SEMICOLON', '/': 'SLASH',
    '_': 'UNDERSCORE',
});
function normalizeMeshText(text) {
    return String(text ?? '')
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/[\u2013\u2014]/g, '-')
        .replace(/\u2026/g, '...')
        .replace(/\u2022/g, '-')
        .replace(/\t/g, '    ')
        .replace(/[^\x20-\x7E\n]/g, ' ');
}
function normalizeCharacter(character) {
    return String(character ?? '').slice(0, 1);
}
function nonNegative(value) {
    return Math.max(0, Number.isFinite(value) ? Number(value) : 0);
}
function boundsRelativeTo(root, space) {
    root.updateWorldMatrix(true, true);
    space.updateWorldMatrix(true, false);
    const inverse = new THREE.Matrix4().copy(space.matrixWorld).invert();
    const relative = new THREE.Matrix4();
    const out = new THREE.Box3();
    let found = false;
    root.traverse((node) => {
        const mesh = node;
        if (!mesh.isMesh || !mesh.geometry)
            return;
        if (!mesh.geometry.boundingBox)
            mesh.geometry.computeBoundingBox();
        const source = mesh.geometry.boundingBox;
        if (!source || source.isEmpty())
            return;
        relative.multiplyMatrices(inverse, mesh.matrixWorld);
        const transformed = source.clone().applyMatrix4(relative);
        if (!found) {
            out.copy(transformed);
            found = true;
        }
        else {
            out.union(transformed);
        }
    });
    return found && !out.isEmpty() ? out : null;
}
function collectText(document) {
    const chunks = [];
    for (const block of document.blocks) {
        if (block.kind === 'text')
            chunks.push(block.text);
        else if (block.kind === 'step' && block.enabled !== false) {
            if (block.heading)
                chunks.push(`${block.number == null ? '' : `${String(block.number)}. `}${block.heading}`);
            chunks.push(block.text);
        }
    }
    return normalizeMeshText(chunks.join('\n'));
}
function flattenDocument(blocks, defaultAlignment) {
    const items = [];
    const disabledStepIds = [];
    let pendingPauseMs = 0;
    const pushSpacer = (blockId, stepId, rows, pauseAfterMs = 0) => {
        const count = nonNegative(rows);
        if (count <= 0)
            return;
        items.push({ kind: 'spacer', blockId, stepId, rows: count, pauseAfterMs: Math.max(pauseAfterMs, pendingPauseMs) });
        pendingPauseMs = 0;
    };
    const pushText = (item, pauseAfterMs = 0) => {
        items.push({ ...item, pauseAfterMs: Math.max(nonNegative(pauseAfterMs), pendingPauseMs) });
        pendingPauseMs = 0;
    };
    for (const block of blocks) {
        if (block.kind === 'pause') {
            pendingPauseMs = Math.max(pendingPauseMs, nonNegative(block.durationMs));
            continue;
        }
        if (block.kind === 'spacer') {
            pushSpacer(block.id, block.stepId, block.rows, nonNegative(block.pauseAfterMs));
            continue;
        }
        if (block.kind === 'text') {
            pushSpacer(`${block.id}:before`, block.stepId, block.gapBeforeRows);
            pushText({
                kind: 'text',
                blockId: block.id,
                stepId: block.stepId,
                text: normalizeMeshText(block.text),
                style: block.style ?? 'body',
                alignment: block.alignment ?? defaultAlignment,
            }, block.pauseAfterMs);
            pushSpacer(`${block.id}:after`, block.stepId, block.gapAfterRows);
            continue;
        }
        if (block.enabled === false) {
            disabledStepIds.push(block.id);
            continue;
        }
        pushSpacer(`${block.id}:before`, undefined, block.gapBeforeRows);
        if (block.heading) {
            pushText({
                kind: 'text',
                blockId: `${block.id}:heading`,
                stepId: block.id,
                text: normalizeMeshText(`${block.number == null ? '' : `${String(block.number)}. `}${block.heading}`),
                style: block.headingStyle ?? 'step-heading',
                alignment: block.alignment ?? defaultAlignment,
            });
            pushSpacer(`${block.id}:heading-body`, block.id, block.gapBetweenHeadingAndBodyRows);
        }
        pushText({
            kind: 'text',
            blockId: `${block.id}:body`,
            stepId: block.id,
            text: normalizeMeshText(block.text),
            style: block.bodyStyle ?? 'body',
            alignment: block.alignment ?? defaultAlignment,
        }, block.pauseAfterMs);
        pushSpacer(`${block.id}:after`, block.id, block.gapAfterRows);
    }
    return { items, disabledStepIds };
}
/**
 * Metrics, wrapping, private glyph geometry, and row-mounted text presentation.
 * This class never moves the conveyor and never owns typing timers.
 */
export class XROperatingInstructionsTextRenderer {
    loader = createGLTFLoader();
    rootUrl;
    metricsUrl;
    expectedSchema;
    options;
    metrics = new Map();
    prototypes = new Map();
    loading = new Map();
    mountedRows = new Map();
    characterMeshes = new Map();
    characterRows = new Map();
    materials = new Map();
    glowMaterials = new Map();
    metricsPromise = null;
    prepared = null;
    canonicalCapHeight = 0.026;
    extrusionDepth = 0.004;
    spaceAdvance = 0.009107142857142855;
    disposed = false;
    revision = 0;
    glowModeEnabled = true;
    unsubscribeGlowMode = null;
    constructor(options = {}) {
        this.rootUrl = String(options.rootUrl ?? DEFAULT_ROOT_URL).replace(/\/$/, '');
        this.metricsUrl = `${this.rootUrl}/glyph_metrics.json`;
        this.expectedSchema = String(options.expectedMetricsSchema ?? DEFAULT_SCHEMA);
        this.options = {
            visibleRowCount: Math.max(2, Math.floor(options.visibleRowCount ?? 8)),
            horizontalInsetRatio: THREE.MathUtils.clamp(options.horizontalInsetRatio ?? 0.065, 0.02, 0.25),
            topLineInsetRatio: THREE.MathUtils.clamp(options.topLineInsetRatio ?? 0.11, 0.04, 0.3),
            bottomLineInsetRatio: THREE.MathUtils.clamp(options.bottomLineInsetRatio ?? 0.09, 0.04, 0.3),
            bodyCapHeightMeters: Math.max(0.008, options.bodyCapHeightMeters ?? 0.0155),
            secondaryCapHeightMeters: Math.max(0.008, options.secondaryCapHeightMeters ?? 0.0135),
            stepHeadingCapHeightMeters: Math.max(0.008, options.stepHeadingCapHeightMeters ?? 0.0165),
            sectionHeadingCapHeightMeters: Math.max(0.008, options.sectionHeadingCapHeightMeters ?? 0.0175),
            textAboveLineFactor: THREE.MathUtils.clamp(options.textAboveLineFactor ?? 0.22, 0.05, 0.8),
            glyphFrontClearanceMeters: Math.max(0.0005, options.glyphFrontClearanceMeters ?? 0.0015),
            glowEnabled: options.glowEnabled !== false,
            glowScale: THREE.MathUtils.clamp(options.glowScale ?? 1.022, 1.001, 1.08),
            glowOpacity: THREE.MathUtils.clamp(options.glowOpacity ?? 0.34, 0, 1),
            glowIntensity: Math.max(0, options.glowIntensity ?? 3.2),
            defaultAlignment: options.defaultAlignment ?? 'left',
        };
        this.glowModeEnabled = this.options.glowEnabled && defaultXR3DGlowModeAuthority.isScopeEnabled('global');
        if (this.options.glowEnabled) {
            this.unsubscribeGlowMode = defaultXR3DGlowModeAuthority.subscribe((snapshot) => {
                this.glowModeEnabled = snapshot.overallEnabled;
                for (const material of this.glowMaterials.values())
                    material.visible = this.glowModeEnabled;
            }, false);
        }
    }
    async prepare(document, binding) {
        this.assertActive('prepare');
        this.clearMountedRows();
        const localRevision = ++this.revision;
        const textPanelBounds = boundsRelativeTo(binding.textPanel, binding.textPanel);
        if (!textPanelBounds)
            throw new Error('[XROperatingInstructionsTextRenderer] text_panel has no measurable bounds');
        const size = textPanelBounds.getSize(new THREE.Vector3());
        const center = textPanelBounds.getCenter(new THREE.Vector3());
        if (!(size.x > 0) || !(size.y > 0))
            throw new Error('[XROperatingInstructionsTextRenderer] invalid text_panel bounds');
        binding.textPanel.updateWorldMatrix(true, false);
        const worldScale = binding.textPanel.getWorldScale(new THREE.Vector3());
        const inheritedWorldScaleY = Math.max(0.000001, Math.abs(worldScale.y));
        const horizontalInset = size.x * this.options.horizontalInsetRatio;
        const leftX = textPanelBounds.min.x + horizontalInset;
        const rightX = textPanelBounds.max.x - horizontalInset;
        const topLineY = textPanelBounds.max.y - size.y * this.options.topLineInsetRatio;
        const bottomLineY = textPanelBounds.min.y + size.y * this.options.bottomLineInsetRatio;
        const linePitch = (topLineY - bottomLineY) / Math.max(1, this.options.visibleRowCount - 1);
        const surfaceZ = textPanelBounds.max.z + 0.0008;
        const carrierFrame = Object.freeze({
            minX: textPanelBounds.min.x,
            maxX: textPanelBounds.max.x,
            minY: textPanelBounds.min.y,
            maxY: textPanelBounds.max.y,
            centerX: center.x,
            centerY: center.y,
            width: size.x,
            height: size.y,
            surfaceZ,
            topLineY,
            bottomLineY,
            linePitch,
            visibleRowCount: this.options.visibleRowCount,
            inheritedWorldScaleY,
        });
        const allText = collectText(document);
        await this.prepareText(allText);
        if (localRevision !== this.revision || this.disposed)
            throw new Error('[XROperatingInstructionsTextRenderer] stale prepare result');
        const { items, disabledStepIds } = flattenDocument(document.blocks, this.options.defaultAlignment);
        const rows = [];
        const firstStepRowById = new Map();
        let characterIndex = 0;
        const addRow = (item, sourceText, style, alignment, pauseAfterMs) => {
            const rowIndex = rows.length;
            const lineY = topLineY - rowIndex * linePitch;
            const capHeightMeters = this.capHeightForStyle(style);
            const localCapHeight = capHeightMeters / inheritedWorldScaleY;
            const glyphScale = localCapHeight / this.canonicalCapHeight;
            const textBaselineOffsetY = localCapHeight * this.options.textAboveLineFactor;
            const availableWidth = rightX - leftX;
            const textWidth = sourceText ? this.measureText(sourceText, glyphScale) : 0;
            const startX = alignment === 'center'
                ? leftX + Math.max(0, (availableWidth - textWidth) * 0.5)
                : alignment === 'right'
                    ? rightX - textWidth
                    : leftX;
            const glyphPlacements = [];
            const firstCharacterIndex = characterIndex;
            let cursorX = startX;
            let rowCharacterIndex = 0;
            for (const character of sourceText) {
                const advance = this.measureCharacter(character, glyphScale);
                if (character !== ' ') {
                    glyphPlacements.push(Object.freeze({
                        character,
                        characterIndex,
                        rowCharacterIndex,
                        x: cursorX,
                        scale: glyphScale,
                        advance,
                    }));
                    rowCharacterIndex += 1;
                    characterIndex += 1;
                }
                cursorX += advance;
            }
            const lastCharacterIndex = glyphPlacements.length > 0 ? characterIndex - 1 : firstCharacterIndex - 1;
            const row = Object.freeze({
                id: `${item.blockId}:row-${rowIndex}`,
                rowIndex,
                blockId: item.blockId,
                stepId: item.stepId,
                kind: sourceText ? 'text' : 'spacer',
                style,
                sourceText,
                lineY,
                textBaselineOffsetY,
                linePitch,
                leftX,
                centerX: (leftX + rightX) * 0.5,
                rightX,
                textCenterX: startX + textWidth * 0.5,
                textWidth,
                glyphPlacements: Object.freeze(glyphPlacements),
                firstCharacterIndex,
                lastCharacterIndex,
                pauseAfterMs,
            });
            rows.push(row);
            if (item.stepId && !firstStepRowById.has(item.stepId))
                firstStepRowById.set(item.stepId, rowIndex);
        };
        for (const item of items) {
            if (item.kind === 'spacer') {
                const wholeRows = Math.max(1, Math.ceil(item.rows));
                for (let index = 0; index < wholeRows; index += 1) {
                    addRow(item, '', 'body', this.options.defaultAlignment, index === wholeRows - 1 ? item.pauseAfterMs : 0);
                }
                continue;
            }
            const capHeightMeters = this.capHeightForStyle(item.style);
            const glyphScale = (capHeightMeters / inheritedWorldScaleY) / this.canonicalCapHeight;
            const wrapped = this.wrapText(item.text, glyphScale, rightX - leftX);
            for (let index = 0; index < wrapped.length; index += 1) {
                const line = wrapped[index];
                addRow(item, line, item.style, item.alignment, index === wrapped.length - 1 ? item.pauseAfterMs : 0);
            }
        }
        this.prepared = Object.freeze({
            documentId: String(document.id || 'xr-operating-instructions'),
            documentRevision: Math.max(0, Math.floor(document.revision ?? 0)),
            rows: Object.freeze(rows),
            carrierFrame,
            totalCharacterCount: characterIndex,
            firstStepRowById,
            disabledStepIds: Object.freeze(disabledStepIds),
        });
        return this.prepared;
    }
    mountRow(rowIndex, unit) {
        this.assertActive('mountRow');
        const prepared = this.prepared;
        if (!prepared)
            throw new Error('[XROperatingInstructionsTextRenderer] prepare() must complete before mountRow()');
        if (this.mountedRows.has(rowIndex))
            return;
        const row = prepared.rows[rowIndex];
        if (!row)
            return;
        const glyphs = [];
        for (const placement of row.glyphPlacements) {
            const prototype = this.prototypes.get(placement.character);
            if (!prototype)
                throw new Error(`[XROperatingInstructionsTextRenderer] glyph ${JSON.stringify(placement.character)} was not prepared`);
            const material = this.materialFor(row.style);
            const mesh = new THREE.Mesh(prototype.geometry, material);
            mesh.name = `XROperatingInstructionsConveyorGlyph_${placement.characterIndex}`;
            mesh.scale.setScalar(placement.scale);
            const halfDepth = prototype.depth * placement.scale * 0.5;
            const clearanceLocal = this.options.glyphFrontClearanceMeters / prepared.carrierFrame.inheritedWorldScaleY;
            mesh.position.set(placement.x, row.textBaselineOffsetY, halfDepth + clearanceLocal);
            mesh.visible = false;
            mesh.castShadow = false;
            mesh.receiveShadow = false;
            mesh.frustumCulled = false;
            mesh.renderOrder = 210;
            mesh.userData.jamosXROperatingInstructionsConveyorGlyph = true;
            mesh.userData.jamosXROperatingInstructionsCharacterIndex = placement.characterIndex;
            mesh.userData.jamosXROperatingInstructionsRowIndex = rowIndex;
            mesh.userData.jamosXRRuntimeOwnership = 'operating-instructions-row-conveyor-private';
            this.attachStaticGlow(mesh, prototype, row.style);
            unit.glyphMount.add(mesh);
            glyphs.push(mesh);
            this.characterMeshes.set(placement.characterIndex, mesh);
            this.characterRows.set(placement.characterIndex, rowIndex);
        }
        this.mountedRows.set(rowIndex, { unit, glyphs });
    }
    setCharacterVisible(characterIndex, visible) {
        const mesh = this.characterMeshes.get(characterIndex);
        if (mesh)
            mesh.visible = visible;
    }
    isCharacterVisible(characterIndex) {
        return this.characterMeshes.get(characterIndex)?.visible === true;
    }
    getCharacterRowIndex(characterIndex) {
        return this.characterRows.get(characterIndex) ?? null;
    }
    hideAllCharacters() {
        for (const mesh of this.characterMeshes.values())
            mesh.visible = false;
    }
    setAllMountedRowsVisible(visible) {
        for (const mounted of this.mountedRows.values())
            mounted.unit.root.visible = visible;
    }
    getPreparedDocument() {
        return this.prepared;
    }
    getTypedCharacterIndexes() {
        const indexes = [];
        for (const [index, mesh] of this.characterMeshes)
            if (mesh.visible)
                indexes.push(index);
        indexes.sort((a, b) => a - b);
        return indexes;
    }
    getCarrierVisibleTypedCharacterIndexes() {
        const indexes = [];
        for (const [index, mesh] of this.characterMeshes) {
            if (!mesh.visible)
                continue;
            const rowIndex = this.characterRows.get(index);
            if (rowIndex == null || this.mountedRows.get(rowIndex)?.unit.root.visible !== true)
                continue;
            indexes.push(index);
        }
        indexes.sort((a, b) => a - b);
        return indexes;
    }
    getReport() {
        return {
            owner: 'XROperatingInstructionsTextRenderer',
            architecture: 'private-glyph-cache-plus-metrics-layout-plus-row-mounted-glyph-presentation',
            documentId: this.prepared?.documentId ?? null,
            logicalRowCount: this.prepared?.rows.length ?? 0,
            mountedRowCount: this.mountedRows.size,
            characterMeshCount: this.characterMeshes.size,
            visibleCharacterCount: this.getTypedCharacterIndexes().length,
            carrierVisibleTypedCharacterCount: this.getCarrierVisibleTypedCharacterIndexes().length,
            prototypeCount: this.prototypes.size,
            metricsCount: this.metrics.size,
            canonicalCapHeight: this.canonicalCapHeight,
            extrusionDepth: this.extrusionDepth,
            glow: {
                configured: this.options.glowEnabled,
                effective: this.glowModeEnabled,
                scale: this.options.glowScale,
                opacity: this.options.glowOpacity,
                intensity: this.options.glowIntensity,
                materialCount: this.glowMaterials.size,
                policy: 'exact-glyph-geometry-single-static-additive-shell-no-frame-work',
            },
            disposed: this.disposed,
        };
    }
    clearMountedRows() {
        for (const mounted of this.mountedRows.values()) {
            mounted.unit.glyphMount.clear();
        }
        this.mountedRows.clear();
        this.characterMeshes.clear();
        this.characterRows.clear();
    }
    dispose() {
        if (this.disposed)
            return;
        this.clearMountedRows();
        for (const prototype of this.prototypes.values())
            prototype.geometry.dispose();
        for (const material of this.materials.values())
            material.dispose();
        for (const material of this.glowMaterials.values())
            material.dispose();
        this.unsubscribeGlowMode?.();
        this.unsubscribeGlowMode = null;
        this.prototypes.clear();
        this.materials.clear();
        this.glowMaterials.clear();
        this.metrics.clear();
        this.loading.clear();
        this.metricsPromise = null;
        this.prepared = null;
        this.disposed = true;
        this.revision += 1;
    }
    capHeightForStyle(style) {
        if (style === 'secondary')
            return this.options.secondaryCapHeightMeters;
        if (style === 'step-heading')
            return this.options.stepHeadingCapHeightMeters;
        if (style === 'section-heading')
            return this.options.sectionHeadingCapHeightMeters;
        return this.options.bodyCapHeightMeters;
    }
    materialFor(style) {
        const existing = this.materials.get(style);
        if (existing)
            return existing;
        const opacity = style === 'secondary' ? 0.88 : 1;
        const material = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: opacity < 1,
            opacity,
            depthTest: true,
            depthWrite: opacity >= 0.999,
            side: THREE.DoubleSide,
            toneMapped: false,
        });
        material.name = `XROperatingInstructionsConveyorTextMaterial_${style}`;
        material.userData.jamosXRRuntimeOwnership = 'operating-instructions-row-conveyor-private';
        this.materials.set(style, material);
        return material;
    }
    glowMaterialFor(style) {
        const existing = this.glowMaterials.get(style);
        if (existing)
            return existing;
        const styleOpacity = style === 'secondary'
            ? 0.72
            : style === 'step-heading'
                ? 1.08
                : style === 'section-heading'
                    ? 1.16
                    : 1;
        const material = new THREE.MeshBasicMaterial({
            color: new THREE.Color(0xffffff).multiplyScalar(this.options.glowIntensity),
            transparent: true,
            opacity: THREE.MathUtils.clamp(this.options.glowOpacity * styleOpacity, 0, 1),
            blending: THREE.AdditiveBlending,
            depthTest: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            toneMapped: false,
            fog: false,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
        });
        material.name = `XROperatingInstructionsConveyorTextGlowMaterial_${style}`;
        material.visible = this.glowModeEnabled;
        material.dithering = true;
        material.userData.jamosXROperatingInstructionsTextGlow = true;
        material.userData.jamosXROperatingInstructionsGlowPolicy = 'exact-glyph-geometry-single-static-additive-shell';
        material.userData.jamosXRRuntimeOwnership = 'operating-instructions-row-conveyor-private';
        this.glowMaterials.set(style, material);
        return material;
    }
    attachStaticGlow(coreMesh, prototype, style) {
        if (!this.options.glowEnabled || this.options.glowOpacity <= 0 || this.options.glowIntensity <= 0)
            return;
        const scale = this.options.glowScale;
        const halo = new THREE.Mesh(prototype.geometry, this.glowMaterialFor(style));
        halo.name = `${coreMesh.name}_StaticGlow`;
        halo.position.copy(prototype.center).multiplyScalar(1 - scale);
        halo.quaternion.identity();
        halo.scale.setScalar(scale);
        halo.updateMatrix();
        halo.matrixAutoUpdate = false;
        halo.castShadow = false;
        halo.receiveShadow = false;
        halo.frustumCulled = false;
        halo.renderOrder = coreMesh.renderOrder + 1;
        halo.layers.mask = coreMesh.layers.mask;
        halo.userData.jamosXROperatingInstructionsTextGlowHalo = true;
        halo.userData.jamosXROperatingInstructionsGlowScaleOrigin = 'geometry-center';
        halo.userData.jamosXRNoRenderedInteractionPixels = true;
        halo.userData.jamosXRHoverGlowExclude = true;
        halo.userData.ignoreXRRaycast = true;
        halo.userData.jamosXRInputIgnore = true;
        halo.userData.jamosXRRuntimeOwnership = 'operating-instructions-row-conveyor-private';
        halo.raycast = () => undefined;
        coreMesh.add(halo);
    }
    measureCharacter(character, scale) {
        if (character === ' ')
            return this.spaceAdvance * scale;
        const metric = this.metrics.get(character);
        if (!metric)
            throw new Error(`[XROperatingInstructionsTextRenderer] unsupported character ${JSON.stringify(character)}`);
        return metric.advance * scale;
    }
    measureText(text, scale) {
        let width = 0;
        for (const character of text)
            width += this.measureCharacter(character, scale);
        return width;
    }
    wrapText(text, scale, availableWidth) {
        const output = [];
        for (const explicitLine of text.split('\n')) {
            const trimmed = explicitLine.trim();
            if (!trimmed) {
                output.push('');
                continue;
            }
            let current = '';
            for (const word of trimmed.split(/\s+/)) {
                const candidate = current ? `${current} ${word}` : word;
                if (current && this.measureText(candidate, scale) > availableWidth) {
                    output.push(current);
                    current = word;
                    continue;
                }
                if (!current && this.measureText(word, scale) > availableWidth) {
                    let fragment = '';
                    for (const character of word) {
                        const next = `${fragment}${character}`;
                        if (fragment && this.measureText(next, scale) > availableWidth) {
                            output.push(fragment);
                            fragment = character;
                        }
                        else {
                            fragment = next;
                        }
                    }
                    current = fragment;
                    continue;
                }
                current = candidate;
            }
            output.push(current);
        }
        return output.length > 0 ? output : [''];
    }
    async prepareText(text) {
        await this.prepareMetrics();
        const unique = Array.from(new Set(normalizeMeshText(text).split('')))
            .filter((character) => character !== ' ' && character !== '\n');
        await Promise.all(unique.map((character) => this.loadPrototype(character)));
    }
    async prepareMetrics() {
        if (this.metrics.size > 0)
            return;
        if (this.metricsPromise)
            return this.metricsPromise;
        const localRevision = this.revision;
        this.metricsPromise = fetch(this.metricsUrl, { cache: 'force-cache' }).then(async (response) => {
            if (!response.ok)
                throw new Error(`HTTP ${response.status}`);
            const manifest = await response.json();
            if (this.disposed || localRevision !== this.revision)
                throw new Error('stale metrics response');
            if (manifest.schema !== this.expectedSchema)
                throw new Error(`unexpected schema ${String(manifest.schema)}`);
            if (!(manifest.canonicalCapHeight > 0) || !(manifest.extrusionDepth > 0) || !(manifest.spaceAdvance > 0)) {
                throw new Error('invalid canonical metrics');
            }
            const seen = new Set();
            for (const source of manifest.glyphs) {
                const character = normalizeCharacter(source.char);
                if (!character || seen.has(character))
                    throw new Error(`duplicate metric ${JSON.stringify(character)}`);
                if (!source.watertight || !source.windingConsistent)
                    throw new Error(`topology contract failed for ${JSON.stringify(character)}`);
                const expectedPath = this.resolveUrl(character).replace(`${this.rootUrl}/`, '');
                if (source.assetPath !== expectedPath)
                    throw new Error(`path mismatch for ${JSON.stringify(character)}`);
                this.metrics.set(character, {
                    character,
                    assetPath: source.assetPath,
                    width: source.width,
                    height: source.height,
                    depth: source.depth,
                    advance: source.advance,
                    baselineY: source.baselineY,
                });
                seen.add(character);
            }
            this.canonicalCapHeight = manifest.canonicalCapHeight;
            this.extrusionDepth = manifest.extrusionDepth;
            this.spaceAdvance = manifest.spaceAdvance;
        }).catch((error) => {
            this.metricsPromise = null;
            throw new Error(`[XROperatingInstructionsTextRenderer] metrics failed: ${error instanceof Error ? error.message : String(error)}`);
        });
        return this.metricsPromise;
    }
    async loadPrototype(character) {
        const key = normalizeCharacter(character);
        const ready = this.prototypes.get(key);
        if (ready)
            return ready;
        const loading = this.loading.get(key);
        if (loading)
            return loading;
        const metric = this.metrics.get(key);
        if (!metric)
            throw new Error(`[XROperatingInstructionsTextRenderer] no metric for ${JSON.stringify(key)}`);
        const url = this.resolveUrl(key);
        const localRevision = this.revision;
        const promise = new Promise((resolve, reject) => {
            this.loader.load(url, (gltf) => {
                const scene = gltf.scene || new THREE.Group();
                let geometry = null;
                try {
                    if (this.disposed || localRevision !== this.revision)
                        throw new Error('stale glyph response');
                    scene.updateWorldMatrix(true, true);
                    const meshes = [];
                    scene.traverse((object) => {
                        const mesh = object;
                        if (mesh.isMesh)
                            meshes.push(mesh);
                    });
                    if (meshes.length !== 1)
                        throw new Error(`expected one mesh, found ${meshes.length}`);
                    const source = meshes[0];
                    geometry = source.geometry.clone();
                    geometry.applyMatrix4(source.matrixWorld);
                    geometry.computeBoundingBox();
                    if (!geometry.getAttribute('normal'))
                        geometry.computeVertexNormals();
                    const bounds = geometry.boundingBox;
                    if (!bounds || bounds.isEmpty())
                        throw new Error('empty bounds');
                    const size = bounds.getSize(new THREE.Vector3());
                    const tolerance = Math.max(0.00005, this.canonicalCapHeight * 0.02);
                    if (Math.abs(size.z - metric.depth) > tolerance)
                        throw new Error('depth contract mismatch');
                    const prototype = {
                        character: key,
                        geometry,
                        depth: size.z,
                        advance: metric.advance,
                        center: bounds.getCenter(new THREE.Vector3()),
                    };
                    this.prototypes.set(key, prototype);
                    geometry = null;
                    resolve(prototype);
                }
                catch (error) {
                    geometry?.dispose();
                    reject(new Error(`[XROperatingInstructionsTextRenderer] glyph ${JSON.stringify(key)} failed: ${error instanceof Error ? error.message : String(error)}`));
                }
                finally {
                    this.disposeLoadedScene(scene);
                }
            }, undefined, (error) => reject(new Error(`[XROperatingInstructionsTextRenderer] glyph ${JSON.stringify(key)} load failed: ${String(error)}`)));
        }).finally(() => this.loading.delete(key));
        this.loading.set(key, promise);
        return promise;
    }
    disposeLoadedScene(scene) {
        const geometries = new Set();
        const materials = new Set();
        scene.traverse((object) => {
            const mesh = object;
            if (!mesh.isMesh)
                return;
            geometries.add(mesh.geometry);
            const assigned = mesh.material;
            if (Array.isArray(assigned))
                for (const material of assigned)
                    materials.add(material);
            else if (assigned)
                materials.add(assigned);
        });
        for (const geometry of geometries)
            geometry.dispose();
        for (const material of materials)
            material.dispose();
        scene.clear();
    }
    resolveUrl(character) {
        if (/^[A-Z]$/.test(character))
            return `${this.rootUrl}/individual_characters/uppercase/${character}.glb`;
        if (/^[a-z]$/.test(character))
            return `${this.rootUrl}/individual_characters/lowercase/${character}.glb`;
        if (/^[0-9]$/.test(character))
            return `${this.rootUrl}/individual_characters/digits/D_${character}.glb`;
        const punctuation = PUNCTUATION_PATHS[character];
        if (!punctuation)
            throw new Error(`[XROperatingInstructionsTextRenderer] unsupported character ${JSON.stringify(character)}`);
        return `${this.rootUrl}/individual_characters/punctuation/${punctuation}.glb`;
    }
    assertActive(operation) {
        if (this.disposed)
            throw new Error(`[XROperatingInstructionsTextRenderer] ${operation} called after dispose`);
    }
}
