import * as THREE from 'three';
import { sharedXRMeshTypefaceGlyphCache } from './XRMeshTypefaceGlyphCache.js';

const DEFAULT_TRACKING = 0.018;
const DEFAULT_SPACE_WIDTH_RATIO = 0.52;
const MINIMUM_BOUNDS_SIZE = 0.000001;

function finitePositive(value, fallback) {
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric > MINIMUM_BOUNDS_SIZE ? numeric : fallback;
}

function measureObject(root) {
    root.updateWorldMatrix(true, true);
    const bounds = new THREE.Box3().setFromObject(root);
    const size = bounds.getSize(new THREE.Vector3());
    return { bounds, size };
}

function createGlyphRecord(character, prototype) {
    const glyph = prototype.clone(true);
    glyph.name = `XRDynamicSettingsGlyph_${character}`;
    glyph.userData = {
        ...(glyph.userData ?? {}),
        jamosXRVisualOwner: 'XRDynamicSettingsLabelAuthority',
        jamosXRSemanticRole: 'dynamic-settings-glyph',
        jamosXRMeshTypefaceGlyphCharacter: character,
    };
    const measurement = measureObject(glyph);
    return { character, glyph, ...measurement };
}

/**
 * Layout authority for labels introduced after the authored settings GLBs.
 *
 * Existing authored labels do not use this class. Each new glyph is measured
 * before its x position is assigned, then the completed line is fitted once as
 * a unit. That makes the line deterministic without changing the global mesh
 * typeface cache or any existing settings label.
 */
export class XRDynamicSettingsLabelAuthority {
    constructor(glyphCache = sharedXRMeshTypefaceGlyphCache) {
        this.glyphCache = glyphCache;
    }

    async createTextLine(text, options = {}) {
        const value = String(text ?? '');
        const characters = Array.from(value);
        const resolved = await Promise.all(characters.map(async (character) => ({
            character,
            prototype: character === ' ' ? null : await this.glyphCache.loadGlyph(character),
        })));
        const group = new THREE.Group();
        group.name = options.name ?? 'XRDynamicSettingsMeshTextLine';
        group.userData = {
            jamosXRSemanticRole: 'dynamic-settings-mesh-text-line',
            jamosXRVisualOwner: 'XRDynamicSettingsLabelAuthority',
            jamosXRLayoutPolicy: 'measured-glyph-bounds-with-single-unit-fit',
            jamosXRText: value,
        };
        const available = resolved.filter((entry) => entry.character === ' ' || entry.prototype);
        const measuredGlyphs = available
            .filter((entry) => entry.prototype)
            .map((entry) => createGlyphRecord(entry.character, entry.prototype));
        const meanGlyphWidth = measuredGlyphs.length > 0
            ? measuredGlyphs.reduce((sum, entry) => sum + entry.size.x, 0) / measuredGlyphs.length
            : 0;
        const requestedTracking = Number(options.tracking ?? DEFAULT_TRACKING);
        const tracking = Number.isFinite(requestedTracking) ? Math.max(0, requestedTracking) : DEFAULT_TRACKING;
        const spaceWidth = Math.max(MINIMUM_BOUNDS_SIZE, meanGlyphWidth * DEFAULT_SPACE_WIDTH_RATIO + tracking);
        const glyphRecordsByCharacter = measuredGlyphs[Symbol.iterator]();
        let cursor = 0;
        for (const entry of available) {
            switch (entry.character === ' ') {
                case true:
                    cursor += spaceWidth;
                    break;
                default: {
                    const record = glyphRecordsByCharacter.next().value;
                    record.glyph.position.x += cursor - record.bounds.min.x;
                    cursor += record.size.x + tracking;
                    group.add(record.glyph);
                    break;
                }
            }
        }
        const rawMeasurement = measureObject(group);
        switch (rawMeasurement.size.x > MINIMUM_BOUNDS_SIZE && rawMeasurement.size.y > MINIMUM_BOUNDS_SIZE) {
            case true: {
                const requestedHeight = finitePositive(options.height, rawMeasurement.size.y);
                const widthLimit = finitePositive(options.maxWidth, Number.POSITIVE_INFINITY);
                const heightScale = requestedHeight / rawMeasurement.size.y;
                const widthScale = Number.isFinite(widthLimit) ? widthLimit / rawMeasurement.size.x : Number.POSITIVE_INFINITY;
                const fitScale = Math.min(heightScale, widthScale);
                group.scale.setScalar(finitePositive(fitScale, 1));
                const fittedMeasurement = measureObject(group);
                group.position.sub(fittedMeasurement.bounds.getCenter(new THREE.Vector3()));
                group.userData.jamosXRLayoutMetrics = {
                    glyphCount: measuredGlyphs.length,
                    sourceWidth: rawMeasurement.size.x,
                    sourceHeight: rawMeasurement.size.y,
                    fittedWidth: fittedMeasurement.size.x,
                    fittedHeight: fittedMeasurement.size.y,
                    tracking,
                    spaceWidth,
                    maxWidth: Number.isFinite(widthLimit) ? widthLimit : null,
                };
                break;
            }
            default:
                group.userData.jamosXRLayoutMetrics = {
                    glyphCount: 0,
                    sourceWidth: 0,
                    sourceHeight: 0,
                    fittedWidth: 0,
                    fittedHeight: 0,
                    tracking,
                    spaceWidth,
                    maxWidth: null,
                };
                break;
        }
        return group;
    }
}

export const sharedXRDynamicSettingsLabelAuthority = new XRDynamicSettingsLabelAuthority();
