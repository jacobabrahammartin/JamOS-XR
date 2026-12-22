function finite(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
}
function clamp(value, min, max) {
    if (min > max)
        return (min + max) * 0.5;
    return Math.max(min, Math.min(max, value));
}
function computeFolderOpenScale(input) {
    const widthDriven = finite(input.cardWidth, 1) * 0.22;
    return Math.max(0.001, widthDriven);
}
/**
 * Resolve the browser Projects open composition from the card's TOP edge down.
 *
 * The previous resolver built the stack bottom-up and treated JamOSFolder.position.y
 * as the folder's center. JamOSFolder is actually top-rooted when open: its two flaps
 * extend downward from local Y=0. That contract mismatch lowered the folder by half
 * its visual height and then made the dock/video inherit the same bad synthetic
 * baseline. A top-down solve gives video, dock, and folder one stable card-local
 * authority and guarantees the real folder bottom remains inside the frame.
 */
export function resolveProjectOverlayLayout(input) {
    switch (input.viewportKind) {
        case "mobile-portrait": return resolvePortraitProjectOverlay(input);
        case "mobile-landscape": return resolveHandheldLandscapeProjectOverlay(input);
    }
    const viewportKind = input.viewportKind;
    const frameTopY = finite(input.frameTopY, finite(input.cardHeight, 2) * 0.5);
    const frameBottomY = finite(input.frameBottomY, -finite(input.cardHeight, 2) * 0.5);
    const frameCenterY = finite(input.frameCenterY, (frameTopY + frameBottomY) * 0.5);
    const frameHeight = Math.max(0.001, frameTopY - frameBottomY);
    const isMobile = viewportKind === 'mobile';
    const isXRBrowserWeb = viewportKind === 'xr-browser-web';
    const isCompactWebSurface = isMobile || isXRBrowserWeb;
    const topClearance = isCompactWebSurface ? 0.02 : 0.025;
    const bottomClearance = isCompactWebSurface ? 0.025 : 0.02;
    const dockGap = isCompactWebSurface ? 0.025 : 0.03;
    const videoGap = isCompactWebSurface ? 0.03 : 0.04;
    const dockHeight = Math.max(0.001, finite(input.dockHeight, 0.08));
    const videoBaseHeight = Math.max(0.001, finite(input.videoBaseHeight, frameHeight * 0.3));
    const folderOpenScale = computeFolderOpenScale(input);
    const folderOpenVisualHeight = Math.max(0.001, finite(input.folderBaseHeight, 0.9)) *
        Math.max(0.1, finite(input.folderOpenVisualHeightMultiplier, 2.0)) *
        folderOpenScale;
    const folderOpenHalfHeight = folderOpenVisualHeight * 0.5;
    // Reserve the real two-flap folder, dock, and both gaps before choosing video size.
    const fixedOpenStackHeight = folderOpenVisualHeight + dockGap + dockHeight + videoGap;
    const availableVideoHeight = Math.max(0.001, frameHeight - topClearance - bottomClearance - fixedOpenStackHeight);
    const preferredVideoScale = isCompactWebSurface ? 0.30 : 0.34;
    const maxVideoScaleByHeight = availableVideoHeight / videoBaseHeight;
    const videoOpenScale = Math.max(0.05, Math.min(preferredVideoScale, maxVideoScaleByHeight));
    const videoOpenHeight = videoBaseHeight * videoOpenScale;
    const videoOpenHalfHeight = videoOpenHeight * 0.5;
    // Top-lock the media surface so opening never drags the whole composition downward.
    const videoTopYAtOpen = frameTopY - topClearance;
    const videoOpenCenterY = clamp(videoTopYAtOpen - videoOpenHalfHeight, frameBottomY + videoOpenHalfHeight, frameTopY - videoOpenHalfHeight);
    const videoBottomYAtOpen = videoOpenCenterY - videoOpenHalfHeight;
    // Continue downward: media -> dock -> real top-rooted folder.
    const dockTopYAtOpen = videoBottomYAtOpen - videoGap;
    const dockOpenCenterY = dockTopYAtOpen - dockHeight * 0.5;
    const dockBottomYAtOpen = dockOpenCenterY - dockHeight * 0.5;
    const folderTopYAtOpen = dockBottomYAtOpen - dockGap;
    const folderOpenRootY = folderTopYAtOpen;
    const folderOpenCenterY = folderTopYAtOpen - folderOpenHalfHeight;
    const folderBottomTargetY = folderTopYAtOpen - folderOpenVisualHeight;
    const stackHeightAtOpen = videoOpenHeight + videoGap + dockHeight + dockGap + folderOpenVisualHeight;
    return {
        folderClosedCenterY: frameBottomY + Math.max(0.02, dockHeight * 0.25),
        folderOpenCenterY,
        folderOpenRootY,
        folderOpenScale,
        dockClosedCenterY: frameBottomY + dockHeight,
        dockOpenCenterY,
        dockOpenScale: 1,
        videoClosedCenterY: frameCenterY,
        videoOpenCenterY,
        videoOpenScale,
        folderBottomTargetY,
        folderTopYAtOpen,
        dockTopYAtOpen,
        videoTopYAtOpen,
        debug: {
            frameTopY,
            frameBottomY,
            folderOpenVisualHeight,
            folderOpenHalfHeight,
            bottomClearance,
            topClearance,
            dockGap,
            videoGap,
            preferredVideoScale,
            availableVideoHeight,
            stackHeightAtOpen,
            stackBottomYAtOpen: folderBottomTargetY,
        },
    };
}


// #region Portrait top-down folder composition
function resolvePortraitProjectOverlay(input) {
    const top = finite(input.frameTopY, 1), bottom = finite(input.frameBottomY, -1);
    const width = Math.max(.01, finite(input.cardWidth, 3));
    const height = Math.max(.01, top - bottom);
    const gap = width * .015;
    const dockHeight = Math.max(.001, finite(input.dockHeight, .08));
    const folderHeight = Math.max(.01, finite(input.folderBaseHeight, .9))
        * Math.max(.1, finite(input.folderOpenVisualHeightMultiplier, 2));
    // Reserve the native-aspect video and the readable dock before fitting the folder.
    // The folder uses the entire inner width whenever the available height permits it.
    const usableHeight = Math.max(.001, height - dockHeight - gap * 4);
    const folderScale = Math.min(width * .98 / Math.max(.01, finite(input.folderBaseWidth, 5)),
        usableHeight * .62 / folderHeight);
    const nativeFolderHeight = folderHeight * folderScale;
    const videoH = Math.max(.001, finite(input.videoBaseHeight, 1));
    const videoW = Math.max(.001, finite(input.videoBaseWidth, 1));
    const nativeVideoHeight = Math.min(width * .94 / videoW * videoH,
        Math.max(.001, usableHeight - nativeFolderHeight));
    // Use spare vertical space first; reserve at least 80% of the original media height.
    const aspectBudget = Math.max(1, Math.min(1.8, (usableHeight - nativeVideoHeight * .80) / nativeFolderHeight));
    const folderAspectY = Math.floor((aspectBudget + 1e-8) * 20) / 20;
    const folderVisualHeight = nativeFolderHeight * folderAspectY;
    const available = Math.max(.001, height - folderVisualHeight - dockHeight - gap * 4);
    const videoScale = Math.min(width * .94 / videoW, available / videoH);
    const videoY = top - gap - videoH * videoScale / 2;
    const dockY = videoY - videoH * videoScale / 2 - gap - dockHeight / 2;
    const folderY = dockY - dockHeight / 2 - gap;
    return { videoOpenScale: videoScale, videoOpenCenterY: videoY,
        dockOpenCenterY: dockY, folderOpenRootY: folderY, folderOpenScale: folderScale, folderAspectY,
        folderBottomTargetY: folderY - folderVisualHeight,
        debug: {frameTopY: top, frameBottomY: bottom, folderOpenVisualHeight: folderVisualHeight} };
}
// #endregion


// Project dock has one folder control. Side icons expose their own existing
// labels; dock chrome and the document body are deliberately non-activating.
export function resolveProjectDockAction({iconIndex, sideIcon, folderSurface, folderControl, standaloneCenter}) {
    switch (Number.isInteger(iconIndex)) {
        case true: return sideIcon ? "label" : "folder-toggle";
        default: return folderSurface ? (folderControl === "folder:close" ? "folder-close" : "none")
            : standaloneCenter ? "folder-toggle" : "none";
    }
}
export function resolveNativeProjectDockDensity(viewportKind, runtimeMode) {
    return viewportKind === "mobile" && runtimeMode === "web" ? 2.5 : 1;
}
export function matchesProjectDockPress(start, hit) {
    switch (start.startedOnKind === "dock" || hit.kind === "dock") {
        case true: return start.startedOnKind === hit.kind && start.startedOnCardIndex === hit.cardIndex
            && start.startedDockAction === hit.action
            && (hit.action !== "label" || start.startedDockIconIndex === hit.iconIndex);
        default: return true;
    }
}

// #region Handheld landscape: use the visible inner frame, not its padded texture.
// Intersect the native inner rectangle with its projection onto the folder's
// nearest Z plane. This keeps a top-rooted document inside the visible frame
// even when the camera is displaced or a card is expanded.
export function resolveProjectFrontBounds({left, right, top, bottom, cameraX = 0,
    cameraY = 0, cameraZ = 5, frontZ = .25, margin = .04}) {
    const factor = Math.max(.05, Math.min(1, 1 - frontZ / Math.max(.1, cameraZ)));
    const projectX = x => cameraX + (x - cameraX) * factor;
    const projectY = y => cameraY + (y - cameraY) * factor;
    const l = Math.max(left, projectX(left)) + margin;
    const r = Math.min(right, projectX(right)) - margin;
    return {left: l, right: r, width: Math.max(.001, 2 * Math.min(-l, r)),
        top: Math.min(top, projectY(top)) - margin,
        bottom: Math.max(bottom, projectY(bottom)) + margin};
}
function resolveHandheldLandscapeProjectOverlay(input) {
    const top = finite(input.frameTopY, .8), bottom = finite(input.frameBottomY, -.8);
    const width = Math.max(.001, finite(input.innerWidth, input.cardWidth));
    const gap = Math.max(.018, Math.min(.04, width * .009));
    const height = Math.max(.001, top - bottom);
    const dockHeight = Math.max(.001, finite(input.dockHeight, .2));
    const usable = Math.max(.001, height - dockHeight - gap * 4);
    const folderH = Math.max(.001, finite(input.folderBaseHeight, .9) * finite(input.folderOpenVisualHeightMultiplier, 2));
    const videoH = Math.max(.001, finite(input.videoBaseHeight, 1));
    const videoW = Math.max(.001, finite(input.videoBaseWidth, 1));
    const preferredVideo = Math.min(.30, width / videoW, usable * .28 / videoH);
    const folderScale = Math.min(computeFolderOpenScale(input), width / Math.max(.001, finite(input.folderBaseWidth, 5)),
        (usable - preferredVideo * videoH) / folderH);
    const videoScale = Math.min(.30, width / videoW, (usable - folderScale * folderH) / videoH);
    const videoY = top - gap - videoH * videoScale / 2;
    const dockY = videoY - videoH * videoScale / 2 - gap - dockHeight / 2;
    const folderY = dockY - dockHeight / 2 - gap;
    return {videoOpenScale: videoScale, videoOpenCenterY: videoY,
        dockOpenCenterY: dockY, folderOpenRootY: folderY, folderOpenScale: folderScale,
        folderOpenCenterY: folderY - folderScale * folderH / 2,
        folderBottomTargetY: folderY - folderScale * folderH,
        debug: {frameTopY: top, frameBottomY: bottom, folderOpenVisualHeight: folderScale * folderH,
            dockHeight, gap, availableVideoHeight: usable - folderScale * folderH}};
}
// #endregion

export const resolveProjectTechIconOpacity = (surface, phase) =>
    surface === "mobile-landscape" && phase !== "closed" ? 0 : 1;
