// ────────────────────────────────────────────────────────────────────────────
// Shared GLTFLoader factory  (Pass 69.38.45 — GLB transport optimization)
//
// PURPOSE
//   Every GLTFLoader in the app now comes from this one factory so that a single
//   shared, worker-backed DRACOLoader is reused everywhere. This is what lets the
//   project ship Draco-compressed .glb files (≈52% smaller, see tools/compress_glb.mjs)
//   while keeping the *exact* same scene graph, material names, node names and
//   visual output.
//
// SAFETY / BACKWARD COMPATIBILITY
//   GLTFLoader only ever calls the DRACOLoader for primitives flagged with the
//   KHR_draco_mesh_compression extension. Plain, uncompressed .glb files are
//   loaded byte-for-byte as before and never touch the decoder. So attaching the
//   decoder here is a no-op until the assets are actually compressed — it cannot
//   change the appearance, timing, or behavior of an uncompressed build.
//
//   Draco decoding runs in a small Web Worker pool, OFF the render thread, so
//   decompressing the large authored panels does not introduce a frame hitch in
//   desktop, mobile, XR-browser, AR or VR.
//
//   The decoder binaries are served from the same Three.js release already used
//   by the import map. Keeping this URL external avoids a missing /draco/ directory
//   on the GitHub Pages preview while preserving the shared worker pool.
// ────────────────────────────────────────────────────────────────────────────
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { getJamOSAssetFallbackUrls, resolveJamOSAssetUrl } from '../AssetUrlResolver.js';
// Three.js 0.160.1 is already the runtime import-map dependency.
const DRACO_DECODER_PATH = 'https://cdn.jsdelivr.net/npm/three@0.160.1/examples/jsm/libs/draco/';
let sharedDracoLoader = null;
/**
 * One DRACOLoader (one worker pool) shared across the whole app. Created lazily
 * so nothing is allocated on machines/sessions that never load a compressed GLB.
 */
export function getSharedDracoLoader() {
    if (sharedDracoLoader)
        return sharedDracoLoader;
    const loader = new DRACOLoader();
    loader.setDecoderPath(DRACO_DECODER_PATH);
    // Prefer the WASM decoder (fastest, smallest hitch — important on Quest).
    loader.setDecoderConfig({ type: 'wasm' });
    sharedDracoLoader = loader;
    return loader;
}
/**
 * Drop-in replacement for `new GLTFLoader()`. Returns a GLTFLoader wired to the
 * shared Draco decoder. Use this everywhere instead of constructing GLTFLoader
 * directly so the worker pool is shared and Draco-compressed assets just work.
 */
export function createGLTFLoader() {
    const loader = new GLTFLoader();
    loader.setDRACOLoader(getSharedDracoLoader());

    // Install the URL boundary once per loader instance. Every XR presenter
    // already uses this factory, so first-load fallback is enforced centrally
    // without making individual presenters know how Pages preview storage works.
    const nativeLoad = loader.load.bind(loader);
    loader.load = (source, onLoad, onProgress, onError) => {
        const primaryUrl = resolveJamOSAssetUrl(source);
        const attemptedUrls = [primaryUrl];
        nativeLoad(primaryUrl, onLoad, onProgress, (error) => {
            void getJamOSAssetFallbackUrls(primaryUrl).then((fallbackUrls) => {
                const fallbackUrl = fallbackUrls[0];
                if (!fallbackUrl) {
                    onError?.(error, attemptedUrls.slice());
                    return;
                }
                attemptedUrls.push(fallbackUrl);
                nativeLoad(fallbackUrl, onLoad, onProgress, (fallbackError) => {
                    onError?.(fallbackError, attemptedUrls.slice());
                });
            }).catch(() => onError?.(error, attemptedUrls.slice()));
        });
        return loader;
    };
    return loader;
}
/**
 * Optional: warm the decoder worker + WASM ahead of the first compressed load
 * (e.g. just before entering an XR section that streams authored panels) so the
 * first decode doesn't pay worker-spawn + wasm-compile latency. Safe to call
 * multiple times; safe to never call.
 */
export function preloadDracoDecoder() {
    try {
        getSharedDracoLoader().preload();
    }
    catch { /* non-fatal */ }
}
/**
 * Release the shared decoder's worker pool. Optional — only useful if you ever
 * want to fully tear the loader stack down.
 */
export function disposeSharedDracoLoader() {
    try {
        sharedDracoLoader?.dispose();
    }
    catch { /* non-fatal */ }
    sharedDracoLoader = null;
}
