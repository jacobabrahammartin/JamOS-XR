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

// #region Developer-only composition trials. No settings UI or persisted state.
// Change "lower" to "center" to test a higher Portrait Rail focal card.
// Center uses the screen midpoint, clamped below the header/timeline and above HUD.
export const PORTRAIT_RAIL_COMPOSITION = Object.freeze({ focusAnchor: "lower" });
// #endregion

// One projection unit represents one local world unit at the focused card's Z.
export function resolvePortraitCardProfile({ width, height, top, bottom, pixelsPerUnit,
    frameWidth, frameHeight, authoredScale, gridScale, mode, cameraY, cameraDistance, railFocusAnchor = PORTRAIT_RAIL_COMPOSITION.focusAnchor }) {
    const usable = Math.max(1, bottom - top);
    const base = mode === "grid" ? authoredScale * gridScale : Math.max(.45, authoredScale);
    const fitWidth = width * .90;
    const fitHeight = usable * (mode === "grid" ? .48 : .62);
    const factor = Math.min(1, fitWidth / (frameWidth * pixelsPerUnit * base),
        fitHeight / (frameHeight * PORTRAIT_FRAME_Y * pixelsPerUnit * base));
    const cardHeight = frameHeight * PORTRAIT_FRAME_Y * base * factor * pixelsPerUnit;
    const anchors = {
        lower: bottom - cardHeight / 2,
        center: clamp(height * .5, top + cardHeight / 2, bottom - cardHeight / 2),
    };
    const centerPx = mode === "grid" ? top + cardHeight / 2
        : anchors[railFocusAnchor] ?? anchors.lower;
    const frameBottom = centerPx + cardHeight / 2;
    const rootY = cameraY + (height * .5 - centerPx) / pixelsPerUnit;
    return Object.freeze({
        factor, frameY: PORTRAIT_FRAME_Y, pixelsPerUnit, cameraDistance, cameraY,
        centerPx, centerY: rootY, viewportWidth: width, viewportHeight: height, top, bottom,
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

// #region Portrait Zenith and interior constraints, consumed by existing CardRail
export function resolvePortraitZenithFrame(profile, frameWidth, frameHeight) {
    const top = Math.max(142, profile.top * .80);
    const bottom = Math.max(top + 1, profile.bottom);
    const width = profile.viewportWidth;
    const height = profile.viewportHeight;
    const left = Math.max(12, width * .035);
    const right = width - left;
    const frameY = clamp((bottom - top) / (right - left) * frameWidth / frameHeight, 1.12, 3.2);
    return { left, right, top, bottom, width, height, cx: width / 2,
        cy: (top + bottom) / 2, fraction: .96, frameY };
}

/** Card-local layout; media keeps its own aspect and folders remain top-rooted. */
export function resolvePortraitInterior({ width, top, bottom, labelHeight = .18,
    subtitleHeight = 0, iconCount = 0, iconSize = .26, mediaWidth = 1,
    mediaHeight = .5625, descriptionHeight = .3, folderProgress = 0 }) {
    const gap = Math.max(.035, width * .018);
    const innerWidth = width * .92;
    const titleY = top - gap - labelHeight / 2;
    const subtitleY = titleY - labelHeight / 2 - gap - subtitleHeight / 2;
    const iconsY = subtitleY - subtitleHeight / 2 - gap - (iconCount > 0 ? iconSize / 2 : 0);
    const mediaTop = iconsY - (iconCount > 0 ? iconSize / 2 : 0) - gap;
    const descriptionY = bottom + gap + descriptionHeight / 2;
    const dockY = descriptionY + descriptionHeight / 2 + gap + .04;
    const mediaBottom = dockY + .04 + gap;
    const mediaScale = Math.max(.01, Math.min(innerWidth / Math.max(.001, mediaWidth),
        Math.max(.01, mediaTop - mediaBottom) / Math.max(.001, mediaHeight)));
    const mediaY = (mediaTop + mediaBottom) / 2;
    return { innerWidth, titleY, subtitleY, iconsY, descriptionY, dockY,
        mediaTop, mediaBottom, mediaScale, mediaY, gap, folderProgress };
}
// #endregion
