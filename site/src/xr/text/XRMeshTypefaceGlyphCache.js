import * as THREE from 'three';
import { createGLTFLoader } from '../../gltf/createGLTFLoader.js';
import { registerSharedUnlitXRUIFamilyRoot } from '../assets/JamOSXRBakedUILuminanceAuthority.js';
// PASS 69.22 — XR MESH TEXT UPDATE RULE:
// Glyph prototypes load once and labels rebuild only when the string changes.
// This cache is for short, high-value XR labels, not long instruction bodies
// or per-frame changing diagnostics.
//
// PASS 69.38.5 — INDEXLESS XR MESH TYPEFACE LOADER:
// The mesh text runtime must not depend on fetching a JSON/index/manifest file
// before it can type labels.  Netlify or browser fallback can return HTML for a
// missing JSON path, which looks like an "index cannot be read" problem even
// when every GLB is valid.  Runtime glyph loading is now deterministic and
// indexless: character -> safe folder -> GLB.  The packaged JSON manifest may
// remain as an audit/inventory artifact, but it is not a runtime dependency.
//
// Mobile/Netlify safe namespace rule:
//   uppercase/A.glb
//   lowercase/a.glb
//   digits/0.glb
//   punctuation/DOT.glb
// No bare same-folder A.glb/a.glb lookup is ever generated.
const XR_MESH_TYPEFACE_PUNCTUATION_PATHS = Object.freeze({
    '&': 'AMPERSAND',
    "'": 'APOSTROPHE',
    '\\': 'BACKSLASH',
    ':': 'COLON',
    ',': 'COMMA',
    '.': 'DOT',
    '!': 'EXCLAMATION',
    '#': 'HASH',
    '-': 'HYPHEN',
    '{': 'LBRACE',
    '[': 'LBRACKET',
    '(': 'LPAREN',
    '+': 'PLUS',
    '?': 'QUESTION',
    '"': 'QUOTE',
    '}': 'RBRACE',
    ']': 'RBRACKET',
    ')': 'RPAREN',
    ';': 'SEMICOLON',
    '/': 'SLASH',
    '_': 'UNDERSCORE',
});
export class XRMeshTypefaceGlyphCache {
    loader = createGLTFLoader();
    glyphs = new Map();
    loading = new Map();
    rootUrl;
    constructor(rootUrl = './assets/xr/typeface/playlist-ui') {
        this.rootUrl = rootUrl.replace(/\/$/, '');
    }
    async loadGlyph(char) {
        const glyphKey = this.resolveGlyphKey(char);
        if (this.glyphs.has(glyphKey))
            return this.glyphs.get(glyphKey) ?? null;
        if (this.loading.has(glyphKey))
            return this.loading.get(glyphKey);
        const url = this.resolveGlyphUrl(char, glyphKey);
        const promise = new Promise((resolve) => {
            this.loader.load(url, (gltf) => {
                const root = gltf.scene || new THREE.Group();
                root.name = `XRMeshTypefaceGlyph_${glyphKey}`;
                root.traverse((obj) => {
                    obj.frustumCulled = true;
                    obj.userData = {
                        ...(obj.userData ?? {}),
                        jamosXRSemanticRole: 'mesh-typeface-glyph',
                        jamosXRVisualOwner: 'XRMeshTypefaceGlyphCache',
                        jamosXRMeshTypefaceGlyphKey: glyphKey,
                        jamosXRMeshTypefaceGlyphUrl: url,
                    };
                });
                const entry = {
                    id: `xr-mesh-typeface-glyph:${glyphKey}`,
                    src: url,
                    kind: 'typeface',
                    owner: 'XRMeshTypefaceGlyphCache',
                    semanticRole: 'mesh-typeface-glyph',
                    activation: 'lazy',
                    visibleWhen: 'owning XR mesh text line is visible',
                    dormantWhen: 'glyph prototype is cached or no text line uses it',
                    disposePolicy: 'cache-hidden',
                    updatePolicy: 'static',
                };
                registerSharedUnlitXRUIFamilyRoot(root, entry, `xr-mesh-typeface:${this.rootUrl}`, 'authored-detail');
                this.glyphs.set(glyphKey, root);
                resolve(root);
            }, undefined, () => {
                this.glyphs.set(glyphKey, null);
                resolve(null);
            });
        }).finally(() => this.loading.delete(glyphKey));
        this.loading.set(glyphKey, promise);
        return promise;
    }
    async createTextLine(text, opts = {}) {
        const group = new THREE.Group();
        group.name = opts.name ?? 'XRMeshTextLine';
        group.userData.jamosXRSemanticRole = 'mesh-text-line';
        group.userData.jamosXRVisualOwner = 'XRMeshTextLinePresenter';
        group.userData.jamosXRMeshTypefaceLoaderPolicy = 'indexless-deterministic-safe-paths';
        const tracking = Number(opts.tracking ?? 0.12);
        let x = 0;
        for (const ch of String(text ?? '')) {
            if (ch === ' ') {
                x += tracking * 2.2;
                continue;
            }
            const proto = await this.loadGlyph(ch);
            if (!proto) {
                x += tracking * 1.8;
                continue;
            }
            const clone = proto.clone(true);
            clone.position.x = x;
            group.add(clone);
            x += tracking * 1.85;
        }
        const box = new THREE.Box3().setFromObject(group);
        if (Number.isFinite(box.min.x)) {
            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);
            group.position.sub(center);
            if (opts.height && size.y > 0.0001)
                group.scale.setScalar(opts.height / size.y);
        }
        return group;
    }
    getReport() {
        return {
            loadedGlyphs: this.glyphs.size,
            loadingGlyphs: this.loading.size,
            rootUrl: this.rootUrl,
            namespacePolicy: 'indexless-deterministic-case-safe-subdirectories',
            runtimeIndexDependency: false,
            updatePolicy: 'dirty-only',
            safePathExamples: {
                uppercaseA: this.resolveGlyphUrl('A', 'A'),
                lowercaseA: this.resolveGlyphUrl('a', 'a'),
                digit0: this.resolveGlyphUrl('0', '0'),
                dot: this.resolveGlyphUrl('.', 'DOT'),
            },
        };
    }
    resolveGlyphUrl(char, glyphKey) {
        return this.resolveAssetUrl(this.resolveSafePath(char, glyphKey));
    }
    resolveAssetUrl(relativePath) {
        const path = String(relativePath || '').replace(/^\/+/, '');
        if (/^https?:\/\//i.test(relativePath))
            return relativePath;
        return `${this.rootUrl}/${path}`;
    }
    resolveSafePath(char, glyphKey) {
        const rawChar = String(char || '').slice(0, 1);
        if (/^[A-Z]$/.test(rawChar))
            return `individual_characters/uppercase/${rawChar}.glb`;
        if (/^[a-z]$/.test(rawChar))
            return `individual_characters/lowercase/${rawChar}.glb`;
        if (/^[0-9]$/.test(rawChar))
            return `individual_characters/digits/D_${rawChar}.glb`;
        return `individual_characters/punctuation/${glyphKey}.glb`;
    }
    resolveGlyphKey(ch) {
        const c = String(ch || '').slice(0, 1);
        if (/^[A-Za-z0-9]$/.test(c))
            return c;
        return XR_MESH_TYPEFACE_PUNCTUATION_PATHS[c] ?? 'QUESTION';
    }
}
export const sharedXRMeshTypefaceGlyphCache = new XRMeshTypefaceGlyphCache();
