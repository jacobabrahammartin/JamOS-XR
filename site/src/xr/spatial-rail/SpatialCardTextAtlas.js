import * as THREE from 'three';

// PASS69.439 — one-draw Spatial card typography atlas.
// PASS69.438 authored three independent text planes. This module preserves their
// exact world-space regions and font values but packs all three into one canvas,
// one segmented BufferGeometry, one material, and therefore one draw submission.

const ATLAS_WIDTH = 1024;
const REGION_HEIGHT = 512;
const ATLAS_HEIGHT = REGION_HEIGHT * 3;
const HORIZONTAL_SEGMENTS = 12;

const REGIONS = Object.freeze([
    Object.freeze({
        key: 'title',
        atlasIndex: 0,
        width: 0.34,
        height: 0.075,
        y: 0.082,
        fontSizePx: 144,
        lineHeightPx: 148,
        maxLines: 3,
        fontWeight: '800',
        textColor: '#dcfbff',
        shadowColor: 'rgba(56,211,255,0.35)',
        shadowBlurPx: 18,
    }),
    Object.freeze({
        key: 'sub',
        atlasIndex: 1,
        width: 0.34,
        height: 0.045,
        y: 0.015,
        fontSizePx: 104,
        lineHeightPx: 110,
        maxLines: 3,
        fontWeight: '700',
        textColor: '#8feaff',
        shadowColor: 'rgba(0,0,0,0)',
        shadowBlurPx: 0,
    }),
    Object.freeze({
        key: 'description',
        atlasIndex: 2,
        width: 0.34,
        height: 0.115,
        y: -0.071,
        fontSizePx: 84,
        lineHeightPx: 92,
        maxLines: 5,
        fontWeight: '600',
        textColor: '#7fdcff',
        shadowColor: 'rgba(0,0,0,0)',
        shadowBlurPx: 0,
    }),
]);

function createCanvas(width, height) {
    const Offscreen = globalThis.OffscreenCanvas;
    const canvas = Offscreen
        ? new Offscreen(width, height)
        : Object.assign(document.createElement('canvas'), { width, height });
    const ctx = canvas.getContext('2d');
    if (!ctx)
        throw new Error('SpatialCardTextAtlas: failed to acquire 2D canvas context.');
    return { canvas, ctx };
}

function wrapLines(ctx, text, maxWidth, maxLines) {
    const hardLines = String(text ?? '').split(/\n/g);
    const lines = [];
    for (const hardLine of hardLines) {
        const words = hardLine.split(/\s+/g).filter(Boolean);
        if (!words.length) {
            lines.push('');
            continue;
        }
        let current = words[0];
        for (let i = 1; i < words.length; i += 1) {
            const candidate = `${current} ${words[i]}`;
            if (ctx.measureText(candidate).width <= maxWidth)
                current = candidate;
            else {
                lines.push(current);
                current = words[i];
            }
        }
        lines.push(current);
    }
    if (lines.length <= maxLines)
        return lines;
    const trimmed = lines.slice(0, maxLines);
    const last = trimmed[trimmed.length - 1] ?? '';
    trimmed[trimmed.length - 1] = last.length > 1
        ? `${last.replace(/[\s.]+$/g, '')}…`
        : '…';
    return trimmed;
}

function drawRegion(ctx, region, text) {
    const top = region.atlasIndex * REGION_HEIGHT;
    ctx.clearRect(0, top, ATLAS_WIDTH, REGION_HEIGHT);
    const value = String(text ?? '').trim();
    if (!value)
        return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, ATLAS_WIDTH, REGION_HEIGHT);
    ctx.clip();
    ctx.font = `${region.fontWeight} ${region.fontSizePx}px Inter, Avenir Next, Segoe UI, Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = region.textColor;
    ctx.shadowColor = region.shadowColor;
    ctx.shadowBlur = region.shadowBlurPx;
    const padding = 40;
    const lines = wrapLines(ctx, value, ATLAS_WIDTH - padding * 2, region.maxLines);
    const totalHeight = lines.length * region.lineHeightPx;
    const startY = top + REGION_HEIGHT * 0.5 - totalHeight * 0.5 + region.lineHeightPx * 0.5;
    for (let i = 0; i < lines.length; i += 1)
        ctx.fillText(lines[i], ATLAS_WIDTH * 0.5, startY + i * region.lineHeightPx);
    ctx.restore();
}

function appendAtlasFace(positions, uvs, indices, region, backFace = false) {
    const halfW = region.width * 0.5;
    const halfH = region.height * 0.5;
    const yBottom = region.y - halfH;
    const yTop = region.y + halfH;
    const atlasTop = region.atlasIndex * REGION_HEIGHT;
    const atlasBottom = atlasTop + REGION_HEIGHT;
    // Match THREE.PlaneGeometry + CanvasTexture's working orientation contract:
    // top vertices sample high V, bottom vertices sample low V, and CanvasTexture
    // performs its normal upload flip. PASS69.439 disabled flipY while retaining
    // these UVs, which double-inverted the atlas vertically.
    const vTop = 1 - atlasTop / ATLAS_HEIGHT;
    const vBottom = 1 - atlasBottom / ATLAS_HEIGHT;
    const vertexBase = positions.length / 3;
    for (let i = 0; i <= HORIZONTAL_SEGMENTS; i += 1) {
        const t = i / HORIZONTAL_SEGMENTS;
        const x = THREE.MathUtils.lerp(-halfW, halfW, t);
        // A curved card can expose the reverse side of an outer atlas segment at
        // large developer scales. Give that reverse-facing copy mirrored U values
        // so the glyphs stay readable instead of becoming horizontally mirrored.
        const u = backFace ? 1 - t : t;
        positions.push(x, yBottom, 0, x, yTop, 0);
        uvs.push(u, vBottom, u, vTop);
    }
    for (let i = 0; i < HORIZONTAL_SEGMENTS; i += 1) {
        const a = vertexBase + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        if (backFace)
            indices.push(a, b, c, c, b, d);
        else
            indices.push(a, c, b, c, d, b);
    }
}

function createAtlasGeometry() {
    const positions = [];
    const uvs = [];
    const indices = [];
    for (const region of REGIONS) {
        appendAtlasFace(positions, uvs, indices, region, false);
        appendAtlasFace(positions, uvs, indices, region, true);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    geometry.userData.jamosSpatialTextAtlasGeometry = true;
    geometry.userData.jamosSpatialTextAtlasOrientationContract = 'upright-front-readable-reverse';
    return geometry;
}

export function createSpatialCardTextAtlasMesh({ title = '', sub = '', description = '' } = {}) {
    const { canvas, ctx } = createCanvas(ATLAS_WIDTH, ATLAS_HEIGHT);
    drawRegion(ctx, REGIONS[0], title || 'ITEM');
    drawRegion(ctx, REGIONS[1], sub);
    drawRegion(ctx, REGIONS[2], description);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    // Preserve the same CanvasTexture orientation used by the pre-atlas working
    // text planes. The atlas UVs already use PlaneGeometry's top-high-V layout.
    texture.flipY = true;
    texture.needsUpdate = true;
    const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        // The geometry carries explicit front and readable reverse-facing faces.
        // FrontSide avoids the implicit mirrored back-face sampling of DoubleSide.
        side: THREE.FrontSide,
        toneMapped: false,
    });
    const geometry = createAtlasGeometry();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'SpatialCardTextAtlas';
    mesh.position.z = 0.008;
    mesh.frustumCulled = false;
    mesh.userData.jamosSpatialCardTextAtlas = true;
    mesh.userData.jamosSpatialCardTextAtlasOrientation = 'upright-non-mirrored';
    return mesh;
}

export const SPATIAL_CARD_TEXT_ATLAS_REGIONS = REGIONS;
