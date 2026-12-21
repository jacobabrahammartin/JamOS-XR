// #region --- Immutable, CPU-only preparation (shared before BIOS handoff) ---
import * as THREE from "three";

const BASE = new URL("../textures/welcome-v111/", import.meta.url);
const prepared = new Map();
const paths = (kind, tier) => ["border", "fill"].map(part =>
    new URL(kind === "hello-portrait" ? `hello-${part}-portrait-${tier}.png` : `${kind}-${part}-${tier}.png`, BASE).href);

async function decode(url) {
    const response = await fetch(url, { cache: "force-cache" });
    if (!response.ok) throw new Error(`Welcome map HTTP ${response.status}: ${url}`);
    const blob = await response.blob();
    let bitmap;
    try {
        if (typeof createImageBitmap === "function")
            bitmap = await createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
    } catch { /* older mobile decoders use the image-element path */ }
    if (!bitmap) {
        const objectUrl = URL.createObjectURL(blob);
        try {
            bitmap = await new Promise((resolve, reject) => {
                const image = new Image();
                image.onload = () => resolve(image);
                image.onerror = () => reject(new Error(`Cannot decode ${url}`));
                image.src = objectUrl;
            });
        } finally { URL.revokeObjectURL(objectUrl); }
    }
    try {
        const w = bitmap.naturalWidth || bitmap.width;
        const h = bitmap.naturalHeight || bitmap.height;
        if (w < 2 || h < 2 || w > 4096 || h > 1024) throw new Error(`Invalid welcome map dimensions: ${w}x${h}`);
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error("Welcome map decode canvas unavailable");
        ctx.drawImage(bitmap, 0, 0);
        const data = ctx.getImageData(0, 0, w, h).data;
        let minX = w, minY = h, maxX = -1, maxY = -1, covered = 0, opaqueIndex = -1;
        for (let i = 0; i < data.length; i += 4) {
            // Opaque RGB transport: no alpha premultiplication can corrupt progress.
            if (data[i + 2] !== 255 || data[i + 3] !== 255)
                throw new Error("Invalid packed welcome map marker");
            const alpha = data[i + 1];
            data[i + 1] = 0;
            data[i + 3] = alpha;
            if (alpha > 5) {
                const pixel = i / 4, x = pixel % w, y = Math.floor(pixel / w);
                minX = Math.min(minX, x); minY = Math.min(minY, y);
                maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
                covered++;
                if (alpha > 240 && opaqueIndex < 0) opaqueIndex = pixel;
            }
        }
        canvas.width = canvas.height = 1;
        if (data[3] !== 0 || covered < 1 || covered > w * h * .85 || opaqueIndex < 0)
            throw new Error("Invalid welcome map alpha coverage");
        const bounds = { minX: minX/w, minY: minY/h, maxX: (maxX+1)/w, maxY: (maxY+1)/h };
        return { data: new Uint8Array(data.buffer), w, h, opaqueIndex, contentBounds: {
            ...bounds, width: bounds.maxX - bounds.minX, height: bounds.maxY - bounds.minY,
            centerX: (bounds.minX + bounds.maxX)/2, centerY: (bounds.minY + bounds.maxY)/2
        } };
    } finally { bitmap.close?.(); }
}

export function prepareWelcomeWordmark(kind, tier) {
    const key = `${kind}:${tier}`;
    if (!prepared.has(key)) {
        const promise = Promise.all(paths(kind, tier).map(decode));
        prepared.set(key, promise);
        promise.catch(() => { if (prepared.get(key) === promise) prepared.delete(key); });
    }
    return prepared.get(key);
}

export function releaseWelcomeWordmarkPreparation() {
    prepared.clear();
}
// #endregion

// #region --- GPU upload and real sampler validation ---
function uploadMap(renderer, map) {
    const { data, w, h, opaqueIndex, contentBounds } = map;
    if (Math.max(w, h) > renderer.capabilities.maxTextureSize)
        throw new Error(`Welcome map exceeds GPU MAX_TEXTURE_SIZE: ${w}x${h}`);
    const gl = renderer.getContext();
    if (gl.isContextLost()) throw new Error("Welcome GPU context lost");
    const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    tex.generateMipmaps = false;
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.colorSpace = THREE.NoColorSpace;
    tex.needsUpdate = true;
    // Test both a transparent texel and a real glyph texel through the GPU,
    // rather than treating a completed fetch as proof of a usable sampler.
    const target = new THREE.WebGLRenderTarget(2, 1, { depthBuffer: false, stencilBuffer: false });
    const material = new THREE.ShaderMaterial({
        uniforms: { uMap: { value: tex }, uBlank: { value: new THREE.Vector2(.5/w,.5/h) },
            uInk: { value: new THREE.Vector2((opaqueIndex%w+.5)/w,(Math.floor(opaqueIndex/w)+.5)/h) } },
        vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader: "uniform sampler2D uMap; uniform vec2 uBlank,uInk; void main(){gl_FragColor=texture2D(uMap,gl_FragCoord.x<1.?uBlank:uInk);}",
        depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending
    });
    const geometry = new THREE.PlaneGeometry(2,2);
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(geometry, material));
    const previous = renderer.getRenderTarget();
    try {
        renderer.setRenderTarget(target);
        renderer.render(scene, new THREE.Camera());
        const pixels = new Uint8Array(8);
        renderer.readRenderTargetPixels(target, 0, 0, 2, 1, pixels);
        if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR ||
            pixels[2] < 250 || pixels[3] > 3 || pixels[6] < 250 || pixels[7] < 220)
            throw new Error("Welcome GPU sampler failed transparent/ink verification");
        return { tex, w, h, texel: new THREE.Vector2(1/w,1/h), contentBounds };
    } catch (error) {
        tex.dispose();
        throw error;
    } finally {
        renderer.setRenderTarget(previous);
        target.dispose(); material.dispose(); geometry.dispose();
    }
}
export async function loadPreparedWelcomeWordmark(renderer, kind, requestedTier) {
    const limit = renderer.capabilities.maxTextureSize;
    const tier = kind === "hello-portrait" && limit < 1536 ? "fallback"
        : requestedTier === "desktop" && limit < 4096 ? "mobile" : requestedTier;
    const maps = await prepareWelcomeWordmark(kind, tier);
    const uploaded = [];
    try {
        maps.forEach(map => uploaded.push(uploadMap(renderer, map)));
        return uploaded;
    } catch (error) {
        uploaded.forEach(map => map.tex.dispose());
        if (tier === "desktop") return loadPreparedWelcomeWordmark(renderer, kind, "mobile");
        if (kind === "hello-portrait" && tier === "mobile") return loadPreparedWelcomeWordmark(renderer, kind, "fallback");
        throw error;
    }
}
// #endregion
