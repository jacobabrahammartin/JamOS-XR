let currentJamOSBrowserSurface = null;
function nowMs() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}
function getNavigatorXR() {
    try {
        return navigator.xr;
    }
    catch {
        return undefined;
    }
}
function readUserAgent() {
    try {
        return String(navigator.userAgent || "");
    }
    catch {
        return "";
    }
}
function readMaxTouchPoints() {
    try {
        return Number(navigator.maxTouchPoints || 0);
    }
    catch {
        return 0;
    }
}
function readPointerCoarse() {
    try {
        return !!window.matchMedia?.("(pointer: coarse)")?.matches;
    }
    catch {
        return false;
    }
}
function readViewport() {
    try {
        return {
            width: Math.max(0, Math.floor(window.innerWidth || 0)),
            height: Math.max(0, Math.floor(window.innerHeight || 0)),
        };
    }
    catch {
        return { width: 0, height: 0 };
    }
}
function buildEvidence(source) {
    const userAgent = readUserAgent();
    const { width, height } = readViewport();
    const minDim = Math.min(width || 0, height || 0);
    const maxDim = Math.max(width || 0, height || 0);
    const hasOculusBrowserToken = /\bOculusBrowser\b/i.test(userAgent);
    const hasQuest2Token = /\bQuest\s?2\b/i.test(userAgent);
    const hasQuest3SToken = /\bQuest\s?3S\b/i.test(userAgent);
    const hasQuest3Token = /\bQuest\s?3\b/i.test(userAgent) || hasQuest3SToken;
    const hasQuestProToken = /\bQuest\s?Pro\b/i.test(userAgent);
    const hasQuestToken = /\bQuest(?:\s?2|\s?3|\s?3S|\s?Pro)?\b/i.test(userAgent);
    const hasPicoBrowserToken = /\bPicoBrowser\b|\bPICO\b/i.test(userAgent);
    const hasViveBrowserToken = /\bViveBrowser\b|\bVIVE\b/i.test(userAgent);
    const hasFirefoxRealityToken = /\bFirefox Reality\b/i.test(userAgent);
    const hasMobileVRToken = /\bMobile\s+VR\b/i.test(userAgent);
    const hasVRToken = /\bVR\b/i.test(userAgent) || hasMobileVRToken;
    const uaLooksAndroid = /\bAndroid\b/i.test(userAgent);
    const uaLooksIOS = /\biPhone\b|\biPad\b|\biPod\b/i.test(userAgent);
    const uaLooksMobile = /\bMobile\b|\bAndroid\b|\biPhone\b|\biPad\b|\biPod\b/i.test(userAgent);
    return {
        userAgent,
        hasNavigatorXR: !!getNavigatorXR(),
        hasOculusBrowserToken,
        hasQuestToken,
        hasQuest2Token,
        hasQuest3Token,
        hasQuest3SToken,
        hasQuestProToken,
        hasPicoBrowserToken,
        hasViveBrowserToken,
        hasFirefoxRealityToken,
        hasVRToken,
        hasMobileVRToken,
        uaLooksAndroid,
        uaLooksIOS,
        uaLooksMobile,
        viewportWidth: width,
        viewportHeight: height,
        viewportLooksPhoneLike: minDim > 0 && minDim < 700 && maxDim > 0 && maxDim < 1000,
        viewportLooksQuestPanelLike: width >= 500 && width <= 2000 && height >= 495 && height <= 1070,
        pointerCoarse: readPointerCoarse(),
        maxTouchPoints: readMaxTouchPoints(),
        source,
    };
}
function browserFamilyFromUA(userAgent) {
    if (/\bOculusBrowser\b/i.test(userAgent))
        return "meta-quest-browser";
    if (/\bFirefox\//i.test(userAgent))
        return "firefox";
    if (/\bSafari\//i.test(userAgent) && !/\bChrome\//i.test(userAgent) && !/\bChromium\//i.test(userAgent))
        return "safari";
    if (/\bChrome\//i.test(userAgent) || /\bChromium\//i.test(userAgent) || /\bEdg\//i.test(userAgent))
        return "chromium";
    return "unknown";
}
function pendingCapability() {
    return { state: "pending", immersiveVR: null, immersiveAR: null, checkedAt: null };
}
function xrBrowserPolicy(options) {
    return {
        welcomeLayout: "xr-browser",
        ownershipMode: "xr-browser-web",
        restoreTarget: "xr-browser-web",
        showXRButtonsBehindWelcome: true,
        allowImmersiveEntryBeforeWelcomeComplete: false,
        allowImmersiveEntryAfterWelcomeComplete: true,
        useHandheldMobileLayout: false,
        useDesktopLayout: false,
        useXRBrowserLayout: true,
        useQuestPanelSafeScale: !!options.quest,
        useMobileGestureModel: false,
        useXRBrowserControllerModel: true,
        allowMobileLandscapePrompt: false,
        allowXRBrowserWelcomeSafeArea: true,
    };
}
function webPolicy(kind) {
    const mobile = kind === "handheld-mobile";
    return {
        welcomeLayout: mobile ? "handheld-mobile" : "desktop",
        ownershipMode: "web",
        restoreTarget: "web",
        showXRButtonsBehindWelcome: false,
        allowImmersiveEntryBeforeWelcomeComplete: false,
        allowImmersiveEntryAfterWelcomeComplete: false,
        useHandheldMobileLayout: mobile,
        useDesktopLayout: !mobile,
        useXRBrowserLayout: false,
        useQuestPanelSafeScale: false,
        useMobileGestureModel: mobile,
        useXRBrowserControllerModel: false,
        allowMobileLandscapePrompt: mobile,
        allowXRBrowserWelcomeSafeArea: false,
    };
}
function buildMetaQuestBrowserSurface(evidence, now) {
    return {
        kind: "meta-quest-browser",
        runtimeSurface: "xr-browser-web",
        deviceClass: "hmd",
        deviceFamily: "meta-quest",
        browserFamily: "meta-quest-browser",
        browserMode: evidence.hasMobileVRToken ? "quest-mobile-mode" : "quest-desktop-mode",
        confidence: "probable-prewelcome",
        immersiveCapability: pendingCapability(),
        evidence,
        policy: xrBrowserPolicy({ quest: true }),
        createdAt: now,
        updatedAt: now,
        revision: 1,
    };
}
function buildHandheldMobileBrowserSurface(evidence, now) {
    const tablet = /\biPad\b/i.test(evidence.userAgent) || (evidence.maxTouchPoints > 1 && Math.min(evidence.viewportWidth, evidence.viewportHeight) >= 700);
    return {
        kind: "handheld-mobile-browser",
        runtimeSurface: "web",
        deviceClass: "handheld-mobile",
        deviceFamily: tablet ? "tablet" : "phone",
        browserFamily: browserFamilyFromUA(evidence.userAgent),
        browserMode: "standard-mobile-mode",
        confidence: "fallback",
        immersiveCapability: { state: "unavailable", immersiveVR: false, immersiveAR: false, checkedAt: null },
        evidence,
        policy: webPolicy("handheld-mobile"),
        createdAt: now,
        updatedAt: now,
        revision: 1,
    };
}
function buildDesktopBrowserSurface(evidence, now) {
    return {
        kind: "desktop-browser",
        runtimeSurface: "web",
        deviceClass: "desktop",
        deviceFamily: "desktop",
        browserFamily: browserFamilyFromUA(evidence.userAgent),
        browserMode: "standard-desktop-mode",
        confidence: "fallback",
        immersiveCapability: { state: "unavailable", immersiveVR: false, immersiveAR: false, checkedAt: null },
        evidence,
        policy: webPolicy("desktop"),
        createdAt: now,
        updatedAt: now,
        revision: 1,
    };
}
function isHandheldMobileFallbackEvidence(evidence) {
    // Mobile classification must not be blocked by navigator.xr. Modern Android
    // phones and tablets can expose WebXR APIs; that is not XR-browser-web.
    // Only Meta Quest Browser is allowed to become xr-browser-web above.
    if (evidence.hasOculusBrowserToken)
        return false;
    if (evidence.uaLooksIOS)
        return true;
    if (evidence.uaLooksAndroid && (evidence.uaLooksMobile || evidence.pointerCoarse || evidence.maxTouchPoints > 0))
        return true;
    if (evidence.pointerCoarse && evidence.maxTouchPoints > 0 && evidence.viewportLooksPhoneLike)
        return true;
    return false;
}
export function resolveJamOSBrowserSurfacePreWelcome() {
    const now = nowMs();
    const evidence = buildEvidence("sync-prewelcome");
    // Pass 69.38.35 — hard Quest-only xr-browser-web boundary.
    // XR-browser-web means Meta Quest Browser on the HMD. Nothing else is allowed
    // to claim this surface: not Android phones, not tablets, not iOS, not generic
    // navigator.xr support, not viewport size, not coarse pointer, and not pinch/
    // multitouch. This deliberately removes the broad generic-HMD fallback that
    // let mobile and Quest swap input models.
    // OculusBrowser is the concrete Meta Quest HMD Browser token. Do not require
    // an additional Quest model token because Meta/Quest Browser UA strings can
    // vary by firmware/channel; requiring both was blocking real Quest Browser.
    if (evidence.hasOculusBrowserToken) {
        return buildMetaQuestBrowserSurface(evidence, now);
    }
    if (isHandheldMobileFallbackEvidence(evidence)) {
        return buildHandheldMobileBrowserSurface(evidence, now);
    }
    return buildDesktopBrowserSurface(evidence, now);
}
export function mergeBrowserSurfaceUpdate(previous, next, _reason = "merge") {
    const mergedEvidence = {
        ...previous.evidence,
        viewportWidth: next.evidence.viewportWidth,
        viewportHeight: next.evidence.viewportHeight,
        viewportLooksPhoneLike: next.evidence.viewportLooksPhoneLike,
        viewportLooksQuestPanelLike: next.evidence.viewportLooksQuestPanelLike,
        supportsImmersiveVR: next.evidence.supportsImmersiveVR ?? previous.evidence.supportsImmersiveVR,
        supportsImmersiveAR: next.evidence.supportsImmersiveAR ?? previous.evidence.supportsImmersiveAR,
        source: next.evidence.source,
    };
    if (previous.kind === "meta-quest-browser" && next.kind !== "meta-quest-browser") {
        return {
            ...previous,
            evidence: mergedEvidence,
            updatedAt: nowMs(),
            revision: previous.revision + 1,
        };
    }
    if (previous.runtimeSurface === "xr-browser-web" && next.runtimeSurface === "web") {
        // Preserve Quest Browser across transient viewport/resize updates only when
        // the current evidence still proves Meta Quest Browser. Otherwise release
        // stale xr-browser-web state immediately so mobile can never stay stuck in
        // the XR controller/cursor model.
        if (mergedEvidence.hasOculusBrowserToken) {
            return {
                ...previous,
                evidence: mergedEvidence,
                updatedAt: nowMs(),
                revision: previous.revision + 1,
            };
        }
    }
    if (previous.kind === next.kind && previous.runtimeSurface === next.runtimeSurface) {
        return {
            ...next,
            createdAt: previous.createdAt,
            revision: previous.revision + 1,
        };
    }
    return next;
}
export function setJamOSBrowserSurface(surface, reason = "set") {
    const next = currentJamOSBrowserSurface
        ? mergeBrowserSurfaceUpdate(currentJamOSBrowserSurface, surface, reason)
        : surface;
    currentJamOSBrowserSurface = next;
    try {
        applyJamOSBrowserSurfaceDatasetSafely(next);
    }
    catch { }
    return next;
}
export function getJamOSBrowserSurface() {
    if (!currentJamOSBrowserSurface) {
        currentJamOSBrowserSurface = resolveJamOSBrowserSurfacePreWelcome();
        try {
            applyJamOSBrowserSurfaceDatasetSafely(currentJamOSBrowserSurface);
        }
        catch { }
    }
    return currentJamOSBrowserSurface;
}
export function getJamOSBrowserSurfacePolicy() {
    return getJamOSBrowserSurface().policy;
}
export function getJamOSRuntimeSurface() {
    return getJamOSBrowserSurface().runtimeSurface;
}
export function getJamOSBrowserSurfaceMode() {
    const surface = getJamOSBrowserSurface();
    if (surface.runtimeSurface === "xr-browser-web" && surface.kind === "meta-quest-browser" && surface.deviceClass === "hmd")
        return "xr-browser-web";
    if (surface.deviceClass === "handheld-mobile" || surface.policy.useHandheldMobileLayout || surface.policy.useMobileGestureModel)
        return "mobile-web";
    return "desktop-web";
}
export function shouldUseHandheldMobileLayout() {
    return getJamOSBrowserSurface().policy.useHandheldMobileLayout;
}
export function shouldUseXRBrowserLayout() {
    return getJamOSBrowserSurface().policy.useXRBrowserLayout;
}
export function shouldShowXRButtonsBehindWelcome() {
    return getJamOSBrowserSurface().policy.showXRButtonsBehindWelcome;
}
export function getXRRestoreTargetFromBrowserSurface() {
    return getJamOSBrowserSurface().policy.restoreTarget;
}
function datasetValue(value) {
    return String(value);
}
export function applyJamOSBrowserSurfaceDatasetToElement(target, surface) {
    target.dataset.jamosSurfaceKind = surface.kind;
    target.dataset.jamosRuntimeSurface = surface.runtimeSurface;
    target.dataset.jamosDeviceClass = surface.deviceClass;
    target.dataset.jamosDeviceFamily = surface.deviceFamily;
    target.dataset.jamosBrowserFamily = surface.browserFamily;
    target.dataset.jamosBrowserMode = surface.browserMode;
    target.dataset.jamosSurfaceConfidence = surface.confidence;
    target.dataset.jamosWelcomeLayout = surface.policy.welcomeLayout;
    target.dataset.jamosOwnershipMode = surface.policy.ownershipMode;
    target.dataset.jamosRestoreTarget = surface.policy.restoreTarget;
    target.dataset.jamosUseHandheldMobileLayout = datasetValue(surface.policy.useHandheldMobileLayout);
    target.dataset.jamosUseXRBrowserLayout = datasetValue(surface.policy.useXRBrowserLayout);
    target.dataset.jamosUseQuestPanelSafeScale = datasetValue(surface.policy.useQuestPanelSafeScale);
}
export function applyJamOSBrowserSurfaceDataset(surface) {
    applyJamOSBrowserSurfaceDatasetToElement(document.documentElement, surface);
    if (document.body)
        applyJamOSBrowserSurfaceDatasetToElement(document.body, surface);
}
export function applyJamOSBrowserSurfaceDatasetSafely(surface) {
    try {
        applyJamOSBrowserSurfaceDatasetToElement(document.documentElement, surface);
    }
    catch { }
    try {
        if (document.body) {
            applyJamOSBrowserSurfaceDatasetToElement(document.body, surface);
            return;
        }
        document.addEventListener("DOMContentLoaded", () => {
            try {
                if (document.body)
                    applyJamOSBrowserSurfaceDatasetToElement(document.body, surface);
            }
            catch { }
        }, { once: true });
    }
    catch { }
}
async function safeIsSessionSupported(mode) {
    try {
        if (!window.isSecureContext)
            return false;
        const xr = getNavigatorXR();
        if (!xr || typeof xr.isSessionSupported !== "function")
            return false;
        return await xr.isSessionSupported(mode);
    }
    catch {
        return false;
    }
}
export async function confirmJamOSXRCapabilities(surface = getJamOSBrowserSurface()) {
    const now = nowMs();
    const evidence = { ...buildEvidence("async-webxr-confirmation") };
    if (!getNavigatorXR()) {
        return setJamOSBrowserSurface({
            ...surface,
            immersiveCapability: {
                state: "unavailable",
                immersiveVR: false,
                immersiveAR: false,
                checkedAt: now,
            },
            evidence: { ...surface.evidence, ...evidence, supportsImmersiveVR: false, supportsImmersiveAR: false },
            updatedAt: now,
            revision: surface.revision + 1,
        }, "confirm-unavailable");
    }
    try {
        const [immersiveVR, immersiveAR] = await Promise.all([
            safeIsSessionSupported("immersive-vr"),
            safeIsSessionSupported("immersive-ar"),
        ]);
        const supported = immersiveVR || immersiveAR;
        const next = {
            ...surface,
            confidence: supported ? "confirmed" : surface.confidence,
            immersiveCapability: {
                state: supported ? "supported" : "unsupported",
                immersiveVR,
                immersiveAR,
                checkedAt: now,
            },
            evidence: {
                ...surface.evidence,
                ...evidence,
                supportsImmersiveVR: immersiveVR,
                supportsImmersiveAR: immersiveAR,
            },
            updatedAt: now,
            revision: surface.revision + 1,
        };
        return setJamOSBrowserSurface(next, "confirm-webxr-capabilities");
    }
    catch (error) {
        const next = {
            ...surface,
            immersiveCapability: {
                state: "error",
                immersiveVR: false,
                immersiveAR: false,
                checkedAt: now,
                errorName: error instanceof DOMException ? error.name : error instanceof Error ? error.name : "UnknownError",
                errorMessage: error instanceof Error ? error.message : String(error),
            },
            evidence: { ...surface.evidence, ...evidence, supportsImmersiveVR: false, supportsImmersiveAR: false },
            updatedAt: now,
            revision: surface.revision + 1,
        };
        return setJamOSBrowserSurface(next, "confirm-webxr-capabilities-error");
    }
}
function datasetSnapshot(el) {
    if (!el)
        return null;
    return {
        jamosSurfaceKind: el.dataset.jamosSurfaceKind,
        jamosRuntimeSurface: el.dataset.jamosRuntimeSurface,
        jamosSurfaceMode: el.dataset.jamosSurfaceMode,
        jamosDeviceClass: el.dataset.jamosDeviceClass,
        jamosDeviceFamily: el.dataset.jamosDeviceFamily,
        jamosBrowserFamily: el.dataset.jamosBrowserFamily,
        jamosBrowserMode: el.dataset.jamosBrowserMode,
        jamosSurfaceConfidence: el.dataset.jamosSurfaceConfidence,
        jamosWelcomeLayout: el.dataset.jamosWelcomeLayout,
        jamosOwnershipMode: el.dataset.jamosOwnershipMode,
        jamosRestoreTarget: el.dataset.jamosRestoreTarget,
        jamosUseHandheldMobileLayout: el.dataset.jamosUseHandheldMobileLayout,
        jamosUseXRBrowserLayout: el.dataset.jamosUseXRBrowserLayout,
        jamosUseQuestPanelSafeScale: el.dataset.jamosUseQuestPanelSafeScale,
    };
}
export function buildSurfaceWarnings(surface) {
    const warnings = [];
    if (surface.kind === "meta-quest-browser" && surface.policy.useHandheldMobileLayout) {
        warnings.push("Invalid policy: Meta Quest Browser cannot use handheld mobile layout.");
    }
    if (surface.kind === "meta-quest-browser" && surface.policy.restoreTarget !== "xr-browser-web") {
        warnings.push("Invalid policy: Meta Quest Browser restore target must be xr-browser-web.");
    }
    if (surface.kind === "meta-quest-browser" && surface.evidence.uaLooksAndroid) {
        warnings.push("Android-like UA evidence ignored because Meta Quest Browser identity has priority.");
    }
    if (surface.runtimeSurface === "xr-browser-web" && surface.deviceClass !== "hmd") {
        warnings.push("Invalid policy: xr-browser-web may only be assigned to an HMD browser surface.");
    }
    if (surface.kind === "handheld-mobile-browser" && surface.policy.useXRBrowserControllerModel) {
        warnings.push("Invalid policy: handheld mobile cannot use the XR browser controller model.");
    }
    if (surface.runtimeSurface === "xr-browser-web" && surface.policy.welcomeLayout !== "xr-browser") {
        warnings.push("Invalid policy: xr-browser-web runtime surface must use xr-browser Welcome layout.");
    }
    return warnings;
}
export function buildJamOSBrowserSurfaceReport() {
    const surface = getJamOSBrowserSurface();
    return {
        surface,
        datasets: {
            html: datasetSnapshot(document.documentElement) ?? {},
            body: datasetSnapshot(document.body),
        },
        derived: {
            shouldUseHandheldMobileLayout: surface.policy.useHandheldMobileLayout,
            shouldUseXRBrowserLayout: surface.policy.useXRBrowserLayout,
            shouldShowXRButtonsBehindWelcome: surface.policy.showXRButtonsBehindWelcome,
            restoreTarget: surface.policy.restoreTarget,
            activeSurfaceMode: getJamOSBrowserSurfaceMode(),
        },
        warnings: buildSurfaceWarnings(surface),
    };
}
export function installJamOSBrowserSurfaceReport() {
    try {
        window.__JAMOS_BROWSER_SURFACE_REPORT__ = () => buildJamOSBrowserSurfaceReport();
    }
    catch { }
}
export function refreshJamOSBrowserSurfaceForViewport(reason = "viewport") {
    const next = resolveJamOSBrowserSurfacePreWelcome();
    return setJamOSBrowserSurface(next, reason);
}
