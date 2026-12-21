// #region Handheld viewport profile; never use aspect alone as device authority
const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));

export function isPortraitWebViewport(snapshot) {
    return snapshot?.policy === "handheld-landscape" && snapshot.allowPortrait === true
        && snapshot.ready && snapshot.orientation === "portrait";
}

// #region Boot composition (CSS-pixel units)
export function resolvePortraitWelcome(viewport) {
    const { width, height } = viewport;
    const helloWidth = Math.round(width * .94);
    return {
        layout: {
            titleTopPx: Math.round(Math.min(height * .25, 180)),
            rootTopPercent: 56,
            rootWidthCss: Math.round(width * .96) + "px",
            rootGapPx: 5, helloWidthCss: helloWidth + "px",
            helloHeightPx: Math.round(helloWidth / 3.72 + 18),
            jamosWidthCss: Math.round(width * .60) + "px",
            jamosHeightPx: Math.round(Math.min(height * .10, 80)),
            jamosOffsetYPx: Math.round(height * .13),
            controlsMaxWidthPx: Math.round(width * .84),
            controlsOffsetYPx: Math.round(height * .02),
            stageWidthCss: Math.round(width * .94) + "px",
            stageHeightPx: Math.round(height * .22),
            stageOffsetYPx: 0, jamosScale: 1,
        },
        ripple: {
            visibleWidth: Math.round(width * .96), visibleHeight: Math.round(height * .80),
            poolWidthPx: Math.round(width * .76), overscanScale: 1, visualScale: 1, yOffsetPx: 0,
        },
    };
}
// #endregion

// #region Screen-space bands and existing world-space CardRail poses
export const PORTRAIT_FRAME_Y = 1.12;

// One projection unit represents one local world unit at the focused card's Z.
export function resolvePortraitCardProfile({ width, height, top, bottom, pixelsPerUnit,
    frameWidth, frameHeight, authoredScale, gridScale, mode, cameraY, cameraDistance }) {
    const usable = Math.max(1, bottom - top);
    const base = mode === "grid" ? authoredScale * gridScale : Math.max(.45, authoredScale);
    const fitWidth = width * .90;
    const fitHeight = usable * (mode === "grid" ? .48 : .62);
    const factor = Math.min(1, fitWidth / (frameWidth * pixelsPerUnit * base),
        fitHeight / (frameHeight * PORTRAIT_FRAME_Y * pixelsPerUnit * base));
    const cardHeight = frameHeight * PORTRAIT_FRAME_Y * base * factor * pixelsPerUnit;
    const centerPx = mode === "grid" ? top + cardHeight / 2 : bottom - cardHeight / 2;
    const frameBottom = centerPx + cardHeight / 2;
    const rootY = cameraY + (height * .5 - centerPx) / pixelsPerUnit;
    return Object.freeze({
        factor, frameY: PORTRAIT_FRAME_Y, pixelsPerUnit, cameraDistance, cameraY,
        centerPx, centerY: rootY, viewportHeight: height, top, bottom,
        frameBottom, frameTop: centerPx - cardHeight / 2,
        gridStride: (cardHeight + Math.max(12, width * .035)) / pixelsPerUnit,
    });
}

// Depth, scale drop and distance are still authored by CardRail. Only the
// direction and projected center are changed; the next cards recede upward.
export function resolvePortraitRailY(profile, offset, depth, spacing) {
    const distance = Math.abs(offset);
    const reach = Math.max(0, profile.centerPx - profile.top - 12);
    const progress = 1 - Math.exp(-distance * Math.max(.15, spacing) / 5.5);
    const center = profile.centerPx - Math.sign(offset) * reach * progress;
    const pxPerUnit = profile.pixelsPerUnit * profile.cameraDistance /
        Math.max(.01, profile.cameraDistance - depth);
    return profile.cameraY + (profile.viewportHeight * .5 - center) / pxPerUnit - profile.centerY;
}

export function resolvePortraitVisibility(offset, count, route) {
    // Home's authored deck is small, and every distant card must be present.
    // Larger sections retain the original bounded resource window.
    return route === "home" ? Math.abs(offset) < count : Math.abs(offset) < 4;
}

export function remapGridFocus(index, count, columns) {
    const focus = clamp(Math.round(index), 0, Math.max(0, count - 1));
    return { index: focus, row: Math.floor(focus / Math.max(1, columns)) };
}
// #endregion
