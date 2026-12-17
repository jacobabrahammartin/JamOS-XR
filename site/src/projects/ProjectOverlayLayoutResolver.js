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
