export const ENABLE_EXPERIMENTAL_MAGNIFIER = globalThis.__JAMOS_BUILD_ENV__?.VITE_ENABLE_EXPERIMENTAL_MAGNIFIER === 'true';
export function isStandardWebModeForCursorDomEffects(state) {
    // Pass 69.5 final closure:
    // `xr-browser-web` is a browser-shell mode, not immersive AR/VR.
    // It must keep the DOM cursor/CardRail shell alive for desktop/mobile-style
    // pointer and headset-browser controller input.  Only true immersive modes
    // (`xr-vr` / `xr-ar`) should block DOM cursor effects.
    if (state.mode === 'xr-browser-web')
        return true;
    return state.mode === 'web' && !state.xrActive;
}
export function shouldAllowStandardWebCursorDomEffectsForMode(state) {
    return isStandardWebModeForCursorDomEffects(state);
}
export function shouldAllowExperimentalMagnifierRuntimeForMode(state) {
    return (ENABLE_EXPERIMENTAL_MAGNIFIER &&
        shouldAllowStandardWebCursorDomEffectsForMode(state) &&
        state.experimentalUnlocked &&
        state.cursorVisible &&
        state.magnifierEnabled);
}
export function shouldAllowMagnifierReadingModeForMode(state) {
    return shouldAllowExperimentalMagnifierRuntimeForMode(state) && !!state.readingModeEnabled;
}
