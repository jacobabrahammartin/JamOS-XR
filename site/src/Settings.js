// 1. CONSTANTS & KEYS
export const GUI_SETTINGS_STORAGE_KEY = "jamxr.gui.v1";
export const LEGACY_GUI_SETTINGS_STORAGE_KEY = "jam.gui.v1";
// Backward-compatible export for modules that already import LS_KEY.
export const LS_KEY = GUI_SETTINGS_STORAGE_KEY;
/**
 * Strict GUI-storage authority.
 *
 * Rules:
 * - jamxr.gui.v1 is the only key ever read or written.
 * - jam.gui.v1 is deleted without being parsed, copied, or migrated.
 * - invalid jamxr.gui.v1 data is discarded so the app can seed clean defaults.
 */
function purgeLegacyGuiSettingsStorage() {
    try {
        localStorage.removeItem(LEGACY_GUI_SETTINGS_STORAGE_KEY);
    }
    catch (error) {
        console.warn("[Settings] Legacy GUI settings purge failed:", error);
    }
}
export function readGuiSettingsStorage() {
    purgeLegacyGuiSettingsStorage();
    try {
        const raw = localStorage.getItem(GUI_SETTINGS_STORAGE_KEY);
        if (raw === null)
            return null;
        return JSON.parse(raw);
    }
    catch (error) {
        try {
            localStorage.removeItem(GUI_SETTINGS_STORAGE_KEY);
        }
        catch { }
        console.warn("[Settings] GUI settings read failed; invalid canonical snapshot removed:", error);
        return null;
    }
}
export function writeGuiSettingsStorage(value) {
    purgeLegacyGuiSettingsStorage();
    try {
        localStorage.setItem(GUI_SETTINGS_STORAGE_KEY, JSON.stringify(value));
    }
    catch (error) {
        console.warn("[Settings] GUI settings write failed:", error);
    }
}
export function clearGuiSettingsStorage() {
    try {
        localStorage.removeItem(GUI_SETTINGS_STORAGE_KEY);
        localStorage.removeItem(LEGACY_GUI_SETTINGS_STORAGE_KEY);
    }
    catch (error) {
        console.warn("[Settings] GUI settings clear failed:", error);
    }
}
export const DEBUG_VISIBLE_KEY = "jamxr.debug.visible";
export const VISITED_KEY = "jamxr.visited.v1";
// 2. PARAMETERS & CONFIG OBJECTS
export const railPose = { x: 0.0, y: 0.0, z: 0.0 };
export const spotParams = {
    railScale: { w: 4.5, h: 1.6 },
    gridScale: { w: 2.2, h: 1.0 },
    railOpacity: 0.85,
    gridOpacity: 0.55,
    damping: 10,
    opacityDamping: 6,
};
export const railOpts = {
    cardWidth: 2.6,
    cardHeight: 1.65,
    spacing: 2.2,
    scale: 1.0,
    roundedCorners: true,
    cornerRadius: 0.44,
    cardColor: "#0b2136",
    frameColor: "#1e6aa8",
    textColor: "#e6f2ff",
    subTextColor: "#9ec8ff",
    glowColor: "#78c8ff",
    textGlow: 0.8,
    glowGain: 1.2,
    borderWidth: 0.03,
    cardGlow: 0.8,
    fillAlpha: 0.18,
    gridCols: 3,
    gridGapX: 2.6,
    gridGapY: 1.9,
    gridScale: 0.88,
    gridZStep: 0.0,
    gridOffsetY: 1.5,
    videoCornerRadius: 0.12,
    videoScale: 0.78,
    spotDim: 0.42,
    liquidMask: true,
};
export const stackParams = {
    depthStep: 1.2,
    depthPow: 1.4,
    yStep: 0.06,
    tiltDeg: 18,
    scaleDrop: 0.25,
    scalePow: 1.0,
    alphaFalloff: 0.35,
    occludeBack: true,
};
export const backdropParams = {
    enabled: true,
    opacity: 0.28,
    width: 36,
    height: 20,
    z: -24,
    y: 2.3,
    tint: 0xffffff,
};
export const sceneParams = {
    brightness: 0.57,
    fogDensity: 0.097,
    hoverFogDensity: 0.0,
    bgColor: "#07101b",
    fogColor: "#050b14",
};
export const audioParams = { enabled: true, volume: 0.7 };
export const badgeParams = { railWidth: 375, gridWidth: 90, offsetY: 110, offsetX: 0, enabled: true };
export const flyingBadgeXRAtlasParams = {
    enabled: true,
    manifestUrl: "",
    atlasUrl: "",
    defaultClip: "default",
    fps: 24,
    perClonePhaseOffsets: true,
    deterministicSeed: 62062,
    speedJitter: 0.08,
    phaseJitterFrames: 9999,
    opacityJitter: 0.08,
    brightness: 1.08,
    opacity: 1,
    alphaCutoff: 0.005,
    alphaFeather: 0.012,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    renderOrder: 981,
    textureFlipY: true,
    generateMipmaps: false,
    colorSpace: "srgb",
    warnOnMissingAssets: true,
    clips: {
        default: "default",
        idle: "idle",
        drift: "drift",
        shimmer: "shimmer",
        pulse: "pulse",
        burst: "burst",
        fade: "fade",
    },
};
// PASS69.282: runtime feature-availability policy. Ripple code remains present
// for future repair, but the deployed XR cursor keeps it dormant. Trail remains
// independently available and enabled.
export const XR_NATIVE_CURSOR_RIPPLE_AVAILABLE = false;
// ─── CURSOR PARAMS (Restored) ──────────────────────────────────────────────
export const cursorParams = {
    // Master Visibility: Toggles the DOM element (Arrow/Hand).
    // Trails/Ripples remain active regardless of this setting.
    visible: true,
    // Style Toggle: True = Retro Hand, False = Geometric Arrow
    skinEnabled: false,
    // Experimental cursor system toggles
    magnifierEnabled: false,
    magnifierReadingModeEnabled: false,
    mouseRippleEnabled: false,
    // XR-native cursor ownership toggles. These are intentionally separate from
    // the browser DOM cursor toggles so immersive AR/VR can own cursor, ray-end,
    // trail, and ripple presentation without reactivating browser canvas/DOM input.
    // Ownership stays on in immersive XR even when the visual cursor is hidden.
    xrNativeCursorEnabled: true,
    // The authored GLB is the default immersive XR cursor presentation. The
    // string mode is the sole visual-state authority; the legacy boolean remains
    // a persisted compatibility mirror only.
    xrNativeCursorVisualMode: 'authored-mesh',
    xrNativeCursorVisualEnabled: true,
    xrNativeCursorAuthoredAssetId: 'xr-native-mesh-cursor',
    // PASS69.274: temporary headset-tuning baseline — twice the prior 5.5 cm cursor span.
    xrNativeCursorWorldSize: 0.11,
    // Retro atlas skin is available but OFF until explicitly enabled from XR OS Settings.
    xrNativeRetroSkinEnabled: false,
    xrNativeRetroUserEnabled: false,
    // PASS69.282: trail remains independently enabled. Ripple is intentionally
    // disabled while its implementation is dormant; it cannot consume XR update
    // work or be re-enabled by a stale saved preference.
    xrNativeTrailEnabled: true,
    // PASS69.350: one-time canonical repair marker. Older snapshots that stored
    // the trail as disabled are migrated back to the intended default-on state.
    xrNativeTrailVisibilityRevision: 1,
    xrNativeRippleEnabled: false,
    xrBrowserCursorBridgeEnabled: true,
    // Image Paths (Relative to public root). The individual-frame sequence remains
    // PASS 69.29: legacy cursor image fallbacks are web-only and not XR sprite atlas runtime.
    assets: {
        arrow: "./images/cursor_arrow.png",
        handOpen: "./images/cursor_hand_open.png",
        handClosed: "./images/cursor_hand_closed.png",
        grabSequence: [
            "./images/cursor_hand_open.png",
            "./images/hand-02-closing.png",
            "./images/hand-03-closed.png",
            "./images/hand-04-fist.png",
            "./images/hand-05-ignite.png",
            "./images/hand-06-spread.png",
            "./images/cursor_hand_closed.png",
        ],
    },
    // PASS 69.29: XR sprite/atlas cursor skins are retired from runtime shipment.
    // Retro cursor visuals must use authored XR mesh counterparts, not sprite atlases.
    xrNativeRetroAtlas: {
        enabled: false,
        textureUrl: "",
        worldSize: 0.06,
        renderOrder: 1012,
        alphaTest: 0.01,
        opacity: 1,
        smoothing: true,
        mipmaps: false,
        anisotropy: 8,
        premultiplyAlpha: false,
        apexOffsetPx: { x: 0, y: -14 },
        defaultFrameSizePx: { width: 128, height: 128 },
        defaultFrameDurationMs: 33.333,
        fallbackClipFps: 30,
        layout: {
            columns: 8,
            rows: 2,
            frameWidthPx: 128,
            frameHeightPx: 128,
            textureWidthPx: 1024,
            textureHeightPx: 256,
            paddingPx: 0,
            spacingPx: 0,
            origin: "top-left",
        },
        clipMap: {
            arrow: "arrowIdle",
            hover: "hoverHandOpen",
            press: "pressPulse",
            grabForward: "grabForward",
            grabHold: "grabHold",
            release: "releaseBackward",
            disabled: "disabled",
        },
        clips: {
            arrowIdle: { frames: [0], fps: 30, loop: true, holdLast: true },
            hoverHandOpen: { frames: [1], fps: 30, loop: true, holdLast: true },
            pressPulse: { frames: [1, 2, 1], fps: 36, loop: false, holdLast: false, next: "hoverHandOpen", interruptible: true, restartOnEnter: true },
            grabForward: { frames: [1, 2, 3, 4, 5, 6], fps: 36, loop: false, holdLast: true, next: "grabHold", interruptible: true, restartOnEnter: true },
            grabHold: { frames: [6], fps: 30, loop: true, holdLast: true },
            releaseBackward: { frames: [6, 5, 4, 3, 2, 1], fps: 36, loop: false, holdLast: false, next: "hoverHandOpen", interruptible: false, restartOnEnter: true },
            disabled: { frames: [0], fps: 20, loop: true, holdLast: true },
        },
    },
    // Dimensions for the cursor images (in pixels)
    sizeArrow: 75,
    sizeHand: 100,
    sizeGrab: 100,
};
// 3. CLOUD SETTINGS
const MODEL_URLS = Array.from({ length: 7 }, (_, i) => new URL(`../voxelclouds/voxel-cloud-${i}.obj`, import.meta.url).href);
export const cloudParams = {
    enabled: false,
    driftAxis: "z",
    cloudCount: 8,
    cloudScale: 1.8,
    maxInstancesPerCloud: 9500,
    cubeSize: 0.12,
    grid: { x: 26, y: 16, z: 26 },
    noiseScale: 0.12,
    threshold: 0.5,
    fbmOctaves: 4,
    fbmGain: 0.56,
    fbmLacunarity: 1.9,
    areaSize: 120,
    xRange: [-18, 18],
    zRange: [-10, -4],
    yRange: [2.6, 3.6],
    nearZ: 1.6,
    speedRange: [0.4, 0.9],
    wobbleAmp: 0.16,
    wobbleSpeed: [0.18, 0.35],
    colorTop: 0xffffff,
    colorBottom: 0xdfe8fb,
    brighten: 1.2,
    glowBoost: 1.75,
    wireframe: true,
    additive: true,
    opacity: 0.95,
    seed: 1337,
    modelUrls: MODEL_URLS,
    modelChance: 1.0,
    modelScale: 1.0,
    modelRotateY: true,
    modelWireOverlay: true,
};
/* ── NEW: Dev UI State ────────────────────────────────────────────────────── */
export const devUIParams = {
    isVisible: false, // Master toggle
    activeTab: 'general', // For future tab system
    opacity: 0.95,
    width: 360,
    // Toggles for individual accordion sections
    sections: {
        general: true,
        visuals: false,
        skills: false,
        timeline: false,
        cursor: false
    }
};
// 5. SAVING LOGIC (Using a closure to throttle saves)
export function makeSaver(getCurrentState) {
    let raf = 0;
    return () => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
            const state = getCurrentState();
            try {
                writeGuiSettingsStorage(state);
            }
            catch (e) {
                console.warn("[Settings] save local failed:", e);
            }
        });
    };
}
