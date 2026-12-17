/**
 * PASS69.458 — Immersive Card Rail Accessibility Frost visual recipe.
 *
 * This module deliberately owns presentation values only. It does not own XR
 * mode, Accessibility state, rail ownership, scheduling, geometry, materials,
 * interaction, or lifecycle. XRImmersiveCardRailAquaGlassAuthority remains the
 * single semantic authority and consumes this profile as one visual target.
 *
 * The target is the JamOS web-glass / mid-2000s Aqua-Aero readability character:
 * dense smoked blue-gray glass, strong clean diffusion, restrained saturation,
 * a soft static inner haze, fine deterministic grain, and a narrow glossy sheen.
 * No scene capture, backdrop texture, time uniform, or animated ambient blur is
 * involved.
 */
export const XR_IMMERSIVE_ACCESSIBILITY_FROST_PROFILE = Object.freeze({
    aquaMix: 1.0,
    diffusion: 0.96,
    milkOpacity: 0.82,
    brightness: 0.58,
    saturation: 0.28,
    sheen: 0.09,
    noise: 0.016,
    frostHaze: 0.38,
    ghostDiffusion: 0.18,
    edgeDarkening: 0.10,
    tintHex: 0x4b626e,
});

export const XR_IMMERSIVE_ACCESSIBILITY_FROST_POLICY = Object.freeze({
    name: 'accessibility-frost',
    visualReference: 'JamOS-web-glass-plus-mid-2000s-Aqua-Aero-smoked-frost',
    backgroundCapture: false,
    sceneBackdropBlur: false,
    animatedAmbientBlur: false,
    targetGeometry: 'existing-Immersive-GlassBody-only',
});
