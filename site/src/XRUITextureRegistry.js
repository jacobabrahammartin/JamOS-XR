import * as THREE from 'three';
export const XR_UI_TEXTURE_BASE = './xr_ui';
export const XR_UI_TEXTURES = {
    layout: {
        cardShellTopSlot: 'retired://layout/card-shell-top-slot',
        switchToRail: 'retired://layout/switch-to-rail',
        switchToGrid: 'retired://layout/switch-to-grid',
        // Pass 54: presenter-swap selector icons rendered at the bottom of the
        // XR-native shell. The immersive icon is the flat/standard rail glyph
        // (left button → activates ImmersiveCardRailXR, the AR/VR default).
        // The spatial icon is the curved/wrap-around rail glyph (right button →
        // activates SpatialCardRailXR, the alternate). These are XR-native
        // texture buttons; no DOM/CSS overlay is involved.
        immersiveRailSelector: 'retired://layout/immersive-rail-selector',
        spatialRailSelector: 'retired://layout/spatial-rail-selector',
    },
    utility: {
        audio: 'retired://utility/audio',
        backText: 'retired://utility/back-text',
        backArrow: 'retired://utility/back-arrow',
        operatingInstructions: 'retired://utility/operating-instructions',
        accessibilityMode: 'retired://utility/accessibility-mode',
        accessibilityModeActive: 'retired://utility/accessibility-mode-active',
    },
    media: {
        triangleDown: 'retired://media/triangle-down',
        playStylized: 'retired://media/play-stylized',
        playSimple: 'retired://media/play-simple',
        pauseSquare: 'retired://media/pause-square',
        playSquare: 'retired://media/play-square',
        previousSquare: 'retired://media/previous-square',
    },
    playlist: {
        shellLongBottomRound: 'retired://playlist/shell-long-bottom-round',
        shellTopPartial: 'retired://playlist/shell-top-partial',
        panelFrameFull: 'retired://playlist/panel-frame-full',
        toggleExpandDown: 'retired://playlist/toggle-expand-down',
        toggleExpandUp: 'retired://playlist/toggle-expand-up',
        barLongBlank: 'retired://playlist/bar-long-blank',
        segmentedRows: 'retired://playlist/segmented-rows',
        rowSelectionStrip: 'retired://playlist/row-selection-strip',
        scrollbarThumb: 'retired://playlist/scrollbar-thumb',
        scrollbarTrack: 'retired://playlist/scrollbar-track',
    },
    system: {
        overviewShell: 'retired://system/overview-shell',
        overviewHeaderStrip: 'retired://system/overview-header-strip',
        overviewContentPane: 'retired://system/overview-content-pane',
        overviewCloseButton: 'retired://system/overview-close-button',
        performanceCapsuleSingle: 'retired://system/performance-capsule-single',
        performanceCapsuleCluster: 'retired://system/performance-capsule-cluster',
    },
    badges: {
        jamOsGifBadge: 'retired://badge/old-gif-first-frame',
        // Pass 69.28: old badge atlas retired. Keep no runtime atlas URL here.
        jamOsAtlasManifest: '',
    },
};
const loader = new THREE.TextureLoader();
const cache = new Map();
export function isRetiredXRMeshReplacedTexturePath(url) {
    const u = String(url ?? '');
    if (u.startsWith('retired://'))
        return true;
    return !!(false);
}
export function configureXRUITextureFidelity(texture, anisotropy = 8) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.max(anisotropy, texture.anisotropy || 0);
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.needsUpdate = true;
    return texture;
}
export function loadXRUITexture(url) {
    // PASS 69.29: mesh-replaced immersive XR controls must not request legacy
    // PNG/SVG/canvas/sprite texture assets. Return null before TextureLoader can
    // fetch them; replacement presenters use authored meshes + invisible hit proxies.
    if (isRetiredXRMeshReplacedTexturePath(url))
        return null;
    if (cache.has(url))
        return cache.get(url);
    try {
        const texture = loader.load(url, (loaded) => {
            configureXRUITextureFidelity(loaded, 8);
        });
        configureXRUITextureFidelity(texture, 8);
        cache.set(url, texture);
        return texture;
    }
    catch {
        return null;
    }
}
export function makeXRUITextureMaterial(url, options = {}) {
    const map = loadXRUITexture(url);
    return new THREE.MeshBasicMaterial({
        map: map ?? undefined,
        color: 0xffffff,
        transparent: options.transparent ?? true,
        opacity: options.opacity ?? 1,
        depthTest: options.depthTest ?? true,
        depthWrite: options.depthWrite ?? false,
        side: options.side ?? THREE.DoubleSide,
        toneMapped: options.toneMapped ?? false,
    });
}
export function setXRUITexture(material, url) {
    const mat = Array.isArray(material) ? material[0] : material;
    if (!(mat instanceof THREE.MeshBasicMaterial))
        return;
    const next = loadXRUITexture(url);
    if (!next || mat.map === next)
        return;
    mat.map = next;
    mat.needsUpdate = true;
}
export function disposeXRUITextureCache() {
    for (const texture of cache.values()) {
        try {
            texture.dispose();
        }
        catch { }
    }
    cache.clear();
}
function flattenTexturePaths(value, out = []) {
    if (typeof value === 'string')
        out.push(value);
    else if (value && typeof value === 'object') {
        for (const child of Object.values(value))
            flattenTexturePaths(child, out);
    }
    return out;
}
export function listXRUITexturePaths() {
    return Array.from(new Set(flattenTexturePaths(XR_UI_TEXTURES))).filter((path) => !isRetiredXRMeshReplacedTexturePath(path)).sort();
}
export async function validateXRUITexturePaths(options = {}) {
    const fetcher = options.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : undefined);
    const paths = listXRUITexturePaths().filter((path) => !isRetiredXRMeshReplacedTexturePath(path));
    const result = { ok: [], missing: [], skipped: !fetcher };
    if (!fetcher) {
        options.onResult?.(result);
        return result;
    }
    await Promise.all(paths.map(async (path) => {
        try {
            const response = await fetcher(path, { method: 'HEAD', cache: 'force-cache' });
            if (response.ok)
                result.ok.push(path);
            else {
                result.missing.push(path);
                options.onMissing?.(path);
            }
        }
        catch {
            try {
                const response = await fetcher(path, { method: 'GET', cache: 'force-cache' });
                if (response.ok)
                    result.ok.push(path);
                else {
                    result.missing.push(path);
                    options.onMissing?.(path);
                }
            }
            catch {
                result.missing.push(path);
                options.onMissing?.(path);
            }
        }
    }));
    result.ok.sort();
    result.missing.sort();
    options.onResult?.(result);
    try {
        window.dispatchEvent(new CustomEvent('jamos:xr-ui-texture-validation', { detail: result }));
    }
    catch { }
    return result;
}
