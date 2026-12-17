import { confirmJamOSXRCapabilities, getJamOSBrowserSurface, } from "./JamOSBrowserSurfaceAuthority.js";
export function isRuntimeBrowserWebOwned(info) {
    if (!info)
        return true;
    return info.recommendedOwnershipMode === "web" || info.recommendedOwnershipMode === "xr-browser-web";
}
export function shouldUseXRBrowserWebOwnership(info) {
    if (!info)
        return false;
    return info.environmentClass === "xr-browser-web" || info.environmentClass === "hmd-browser-web";
}
export async function detectRuntimeEnvironment() {
    const preflightSurface = getJamOSBrowserSurface();
    const confirmedSurface = await confirmJamOSXRCapabilities(preflightSurface);
    const surface = confirmedSurface ?? preflightSurface;
    const isMobile = surface.policy.useHandheldMobileLayout;
    const isDesktop = surface.deviceClass === "desktop";
    const isSecureContext = !!window.isSecureContext;
    const hasWebXR = !!(navigator.xr) || surface.evidence.hasNavigatorXR;
    const vrSupported = surface.immersiveCapability.immersiveVR === true;
    const arSupported = surface.immersiveCapability.immersiveAR === true;
    const likelyHeadset = surface.deviceClass === "hmd" || surface.deviceFamily === "meta-quest" || surface.deviceFamily === "generic-xr-hmd";
    const supportsImmersiveXR = hasWebXR && (vrSupported || arSupported || surface.runtimeSurface === "xr-browser-web");
    const isHMDBrowser = surface.runtimeSurface === "xr-browser-web" && likelyHeadset;
    // XR-browser-web is the flat browser-surface mode on the HMD. Keep this true
    // for Meta Quest Browser as well as any future confirmed HMD browser variant;
    // isHMDBrowser remains the narrower hardware/browser identity flag.
    const isXRBrowserWeb = surface.runtimeSurface === "xr-browser-web";
    let kind = isMobile ? "mobile-web" : "desktop-web";
    if (surface.kind === "meta-quest-browser" || isHMDBrowser) {
        kind = "xr-hmd-web";
    }
    else if (surface.runtimeSurface === "xr-browser-web") {
        kind = isMobile ? "xr-capable-mobile-web" : "xr-capable-desktop-web";
    }
    const environmentClass = isHMDBrowser
        ? "hmd-browser-web"
        : surface.runtimeSurface === "xr-browser-web"
            ? "xr-browser-web"
            : isMobile
                ? "mobile-web"
                : "desktop-web";
    const recommendedOwnershipMode = surface.policy.ownershipMode;
    const navAny = navigator;
    return {
        kind,
        environmentClass,
        recommendedOwnershipMode,
        isMobile,
        isDesktop,
        isXRBrowserWeb,
        isHMDBrowser,
        isSecureContext,
        hasWebXR,
        supportsImmersiveXR,
        vrSupported,
        arSupported,
        likelyHeadset,
        ua: surface.evidence.userAgent || String(navigator.userAgent || ""),
        platformHint: String(navAny.userAgentData?.platform || navigator.platform || ""),
    };
}
export function shouldShowXRBootButtons(info) {
    if (!info)
        return false;
    return info.isHMDBrowser && info.supportsImmersiveXR;
}
