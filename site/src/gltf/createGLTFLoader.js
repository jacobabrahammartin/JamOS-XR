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
//   The decoder binaries live at /draco/ (root-absolute, matching the project's
//   existing /assets and /xr_ui GLB URL convention). They are only fetched the
//   first time a Draco primitive is encountered.
// ────────────────────────────────────────────────────────────────────────────
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
// Root-absolute path so it resolves the same way the runtime resolves its other
// GLB assets (e.g. "/assets/xr/..."), independent of the current hash route.
const DRACO_DECODER_PATH = '/draco/';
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
