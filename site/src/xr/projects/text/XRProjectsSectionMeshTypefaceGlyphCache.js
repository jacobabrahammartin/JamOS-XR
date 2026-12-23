import * as THREE from 'three';
import { createGLTFLoader } from '../../../gltf/createGLTFLoader.js';
const ROOT_URL = './assets/xr/typeface/projects-blackbox-ui-sans-600';
const METRICS_URL = `${ROOT_URL}/glyph_metrics.json`;
const PUNCTUATION_PATHS = Object.freeze({
    '&': 'AMPERSAND', "'": 'APOSTROPHE', '\\': 'BACKSLASH', ':': 'COLON', ',': 'COMMA',
    '.': 'DOT', '!': 'EXCLAMATION', '#': 'HASH', '-': 'HYPHEN', '{': 'LBRACE',
    '[': 'LBRACKET', '(': 'LPAREN', '+': 'PLUS', '?': 'QUESTION', '"': 'QUOTE',
    '}': 'RBRACE', ']': 'RBRACKET', ')': 'RPAREN', ';': 'SEMICOLON', '/': 'SLASH',
    '_': 'UNDERSCORE',
});
function normalizeCharacter(character) {
    return String(character ?? '').slice(0, 1);
}
export function normalizeXRProjectsMeshText(text) {
    return String(text ?? '')
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/[\u2013\u2014]/g, '-')
        .replace(/\u2026/g, '...')
        .replace(/\u2022/g, '-')
        .replace(/[^\x20-\x7E\n]/g, ' ');
}
/**
 * PASS69.163 shared immutable Projects mesh-typeface resource cache.
 *
 * The asset is a clean, case-sensitive Roboto Medium mesh collection. Both
 * Projects text systems share the immutable geometry prototypes and metrics,
 * while creating independent mesh instances and runtime state. The cache never
 * types, lays out, polls, or participates in a frame loop.
 */
export class XRProjectsSectionMeshTypefaceGlyphCache {
    loader = createGLTFLoader();
    prototypes = new Map();
    loading = new Map();
    failures = new Map();
    metricsByCharacter = new Map();
    metricsPromise = null;
    canonicalCapHeight = 0.026;
    extrusionDepth = 0.004;
    spaceAdvance = 0.0065;
    disposed = false;
    async prepareText(text) {
        if (this.disposed)
            throw new Error('[PASS69.163][ProjectsGlyphCache] prepareText called after dispose');
        await this.prepareMetrics();
        const characters = Array.from(new Set(normalizeXRProjectsMeshText(text).split('')))
            .filter((character) => character !== ' ' && character !== '\n' && character !== '\t');
        await Promise.all(characters.map((character) => this.loadPrototype(character)));
        const missing = characters.filter((character) => !this.prototypes.has(character));
        if (missing.length > 0) {
            throw new Error(`[PASS69.163][ProjectsGlyphCache] Missing exact case-sensitive mesh glyphs: ${missing.join(', ')}`);
        }
    }
    getPrototype(character) {
        return this.prototypes.get(normalizeCharacter(character)) ?? null;
    }
    getCanonicalCapHeight() {
        return this.canonicalCapHeight;
    }
    getExtrusionDepth() {
        return this.extrusionDepth;
    }
    createGlyphInstance(character, material) {
        const key = normalizeCharacter(character);
        const prototype = this.prototypes.get(key);
        if (!prototype) {
            throw new Error(`[PASS69.163][ProjectsGlyphCache] Exact glyph ${JSON.stringify(key)} was not prepared`);
        }
        const mesh = new THREE.Mesh(prototype.geometry, material);
        mesh.name = `XRProjectsMeshGlyph_${this.safeName(key)}`;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.frustumCulled = true;
        mesh.visible = false;
        mesh.userData.jamosXRProjectsMeshGlyph = true;
        mesh.userData.jamosXRProjectsMeshGlyphCharacter = key;
        mesh.userData.jamosXRProjectsMeshGlyphCaseSensitive = true;
        mesh.userData.jamosXRProjectsMeshGlyphCacheOwner = 'XRProjectsSectionMeshTypefaceGlyphCache';
        return { character: key, mesh, prototype };
    }
    /** Measure with one uniform presentation scale; never normalize per glyph. */
    measureCharacter(character, uniformScale) {
        if (character === ' ')
            return this.spaceAdvance * uniformScale;
        const prototype = this.getPrototype(character);
        if (!prototype) {
            throw new Error(`[PASS69.163][ProjectsGlyphCache] Cannot measure unprepared exact glyph ${JSON.stringify(character)}`);
        }
        return prototype.advance * uniformScale;
    }
    getReport() {
        return {
            rootUrl: ROOT_URL,
            metricsUrl: METRICS_URL,
            loadedGlyphs: this.prototypes.size,
            metricGlyphs: this.metricsByCharacter.size,
            failedGlyphs: Object.fromEntries(this.failures),
            loadingGlyphs: this.loading.size,
            canonicalCapHeight: this.canonicalCapHeight,
            extrusionDepth: this.extrusionDepth,
            spaceAdvance: this.spaceAdvance,
            caseSensitive: true,
            perGlyphHeightNormalization: false,
            disposed: this.disposed,
            owner: 'PASS69.163-shared-projects-watertight-case-sensitive-mesh-typeface-cache',
            frameLoopWork: 0,
        };
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        for (const prototype of this.prototypes.values()) {
            try {
                prototype.geometry.dispose();
            }
            catch { }
        }
        this.prototypes.clear();
        this.loading.clear();
        this.failures.clear();
        this.metricsByCharacter.clear();
        this.metricsPromise = null;
    }
    prepareMetrics() {
        if (this.metricsByCharacter.size > 0)
            return Promise.resolve();
        if (this.metricsPromise)
            return this.metricsPromise;
        this.metricsPromise = fetch(METRICS_URL, { cache: 'force-cache' })
            .then(async (response) => {
            if (!response.ok)
                throw new Error(`HTTP ${response.status}`);
            const manifest = await response.json();
            if (manifest.schema !== 'jamos-xr-projects-mesh-typeface-v2') {
                throw new Error(`Unexpected metrics schema ${String(manifest.schema)}`);
            }
            if (!(manifest.canonicalCapHeight > 0) || !(manifest.extrusionDepth > 0) || !(manifest.spaceAdvance > 0)) {
                throw new Error('Invalid canonical typeface measurements');
            }
            const seen = new Set();
            for (const metric of manifest.glyphs) {
                const key = normalizeCharacter(metric.char);
                if (!key || seen.has(key))
                    throw new Error(`Duplicate or empty metric entry ${JSON.stringify(key)}`);
                if (!metric.watertight || !metric.windingConsistent) {
                    throw new Error(`Topology contract failed for metric ${JSON.stringify(key)}`);
                }
                const expectedUrl = this.resolveUrl(key).replace(`${ROOT_URL}/`, '');
                if (metric.assetPath !== expectedUrl) {
                    throw new Error(`Case-sensitive path mismatch for ${JSON.stringify(key)}: ${metric.assetPath} !== ${expectedUrl}`);
                }
                seen.add(key);
                this.metricsByCharacter.set(key, metric);
            }
            this.canonicalCapHeight = manifest.canonicalCapHeight;
            this.extrusionDepth = manifest.extrusionDepth;
            this.spaceAdvance = manifest.spaceAdvance;
        })
            .catch((error) => {
            this.metricsPromise = null;
            throw new Error(`[PASS69.163][ProjectsGlyphCache] Metrics preparation failed: ${error instanceof Error ? error.message : String(error)}`);
        });
        return this.metricsPromise;
    }
    async loadPrototype(character) {
        const key = normalizeCharacter(character);
        const prepared = this.prototypes.get(key);
        if (prepared)
            return prepared;
        const existing = this.loading.get(key);
        if (existing)
            return existing;
        if (this.disposed)
            throw new Error('[PASS69.163][ProjectsGlyphCache] disposed');
        await this.prepareMetrics();
        const metric = this.metricsByCharacter.get(key);
        if (!metric)
            throw new Error(`[PASS69.163][ProjectsGlyphCache] No exact metric for ${JSON.stringify(key)}`);
        const url = this.resolveUrl(key);
        const promise = new Promise((resolve, reject) => {
            this.loader.load(url, (gltf) => {
                try {
                    const scene = gltf.scene || new THREE.Group();
                    scene.updateWorldMatrix(true, true);
                    const meshes = [];
                    scene.traverse((object) => { if (object.isMesh)
                        meshes.push(object); });
                    if (meshes.length !== 1)
                        throw new Error(`Expected exactly one mesh in ${url}, resolved ${meshes.length}`);
                    const mesh = meshes[0];
                    const geometry = mesh.geometry.clone();
                    geometry.applyMatrix4(mesh.matrixWorld);
                    geometry.computeBoundingBox();
                    if (!geometry.getAttribute('normal'))
                        geometry.computeVertexNormals();
                    const position = geometry.getAttribute('position');
                    if (!position)
                        throw new Error(`Glyph ${key} has no position attribute`);
                    const bounds = geometry.boundingBox?.clone() ?? new THREE.Box3().setFromBufferAttribute(position);
                    const size = bounds.getSize(new THREE.Vector3());
                    if (!(size.x > 0) || !(size.y > 0) || !(size.z > 0)) {
                        geometry.dispose();
                        throw new Error(`Glyph ${key} has invalid bounds ${size.toArray().join(',')}`);
                    }
                    const tolerance = Math.max(0.00005, metric.canonicalCapHeight * 0.02);
                    if (Math.abs(size.z - metric.depth) > tolerance) {
                        geometry.dispose();
                        throw new Error(`Glyph ${key} depth ${size.z} differs from validated metric ${metric.depth}`);
                    }
                    const prototype = {
                        character: key,
                        geometry,
                        bounds,
                        width: size.x,
                        height: size.y,
                        depth: size.z,
                        advance: metric.advance,
                        baselineY: metric.baselineY,
                    };
                    this.prototypes.set(key, prototype);
                    this.failures.delete(key);
                    resolve(prototype);
                }
                catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    this.failures.set(key, message);
                    reject(new Error(`[PASS69.163][ProjectsGlyphCache] Failed exact glyph ${JSON.stringify(key)} from ${url}: ${message}`));
                }
            }, undefined, (error) => {
                const message = error instanceof Error ? error.message : String(error ?? 'unknown GLB load error');
                this.failures.set(key, message);
                reject(new Error(`[PASS69.163][ProjectsGlyphCache] Failed exact glyph ${JSON.stringify(key)} from ${url}: ${message}`));
            });
        }).finally(() => this.loading.delete(key));
        this.loading.set(key, promise);
        return promise;
    }
    resolveUrl(character) {
        if (/^[A-Z]$/.test(character))
            return `${ROOT_URL}/individual_characters/uppercase/${character}.glb`;
        if (/^[a-z]$/.test(character))
            return `${ROOT_URL}/individual_characters/lowercase/${character}.glb`;
        if (/^[0-9]$/.test(character))
            return `${ROOT_URL}/individual_characters/digits/D_${character}.glb`;
        const punctuation = PUNCTUATION_PATHS[character];
        if (!punctuation)
            throw new Error(`[PASS69.163][ProjectsGlyphCache] Unsupported exact character ${JSON.stringify(character)}`);
        return `${ROOT_URL}/individual_characters/punctuation/${punctuation}.glb`;
    }
    safeName(character) {
        return /^[A-Za-z0-9]$/.test(character) ? character : (PUNCTUATION_PATHS[character] ?? 'UNSUPPORTED');
    }
}
