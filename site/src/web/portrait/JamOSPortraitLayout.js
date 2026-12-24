// #region Handheld viewport profile; never use aspect alone as device authority
const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
import { getPortraitLayoutTuning } from './PortraitLayoutTuning.js?v=grid-gap-1';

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
            // Keep the JamOS/input/start cluster above the ripple's visual plane.
            // The ripple owns the lower stage; these controls must never sit on it.
            jamosOffsetYPx: 0,
            controlsMaxWidthPx: Math.round(width * .84),
            controlsOffsetYPx: 0,
            foregroundOffsetYPx: -Math.round(height * .14),
            stageWidthCss: Math.round(width * .94) + "px",
            stageHeightPx: Math.round(height * .22),
            stageOffsetYPx: 0, startButtonOffsetYPx: 0, jamosScale: 1,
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
// Centered trial is active; change to "lower" to restore the original Rail composition.
// Center uses the screen midpoint, clamped below the header/timeline and above HUD.
export const PORTRAIT_RAIL_COMPOSITION = Object.freeze({ focusAnchor: "center" });
// Handheld Rail owns a deeper perspective stack than the shared landscape Rail.
// Keeping this value here prevents portrait spacing from changing any other mode.
export const PORTRAIT_RAIL_DEPTH_SCALE = 2.60;
export const PORTRAIT_RAIL_Y_SPACING_SCALE = 1.22;
// #endregion

// One projection unit represents one local world unit at the focused card's Z.
export function resolvePortraitCardProfile({ width, height, top, bottom, pixelsPerUnit,
    frameWidth, frameHeight, authoredScale, gridScale, mode, cameraY, cameraDistance, visibleCount = 4, railFocusAnchor = PORTRAIT_RAIL_COMPOSITION.focusAnchor }) {
    const usable = Math.max(1, bottom - top);
    const base = mode === "grid" ? authoredScale * gridScale : Math.max(.45, authoredScale);
    const fitWidth = width * .90;
    // Give the rounded media surface its own proportional space, rather than
    // squeezing a landscape content stack into a nearly unchanged frame.
    const frameY = Math.max(PORTRAIT_FRAME_Y, frameWidth / frameHeight * .76);
    const fitHeight = usable * (mode === "grid" ? .48 : .62);
    const factor = Math.min(1, fitWidth / (frameWidth * pixelsPerUnit * base),
        fitHeight / (frameHeight * frameY * pixelsPerUnit * base));
    const cardHeight = frameHeight * frameY * base * factor * pixelsPerUnit;
    const reveal = Math.max(0, visibleCount - 1) * Math.min(11, width * .03);
    const anchors = {
        lower: bottom - cardHeight / 2,
        center: clamp(height * .5, top + cardHeight / 2 + reveal, bottom - cardHeight / 2),
    };
    const centerPx = mode === "grid" ? top + cardHeight / 2
        : anchors[railFocusAnchor] ?? anchors.lower;
    const frameBottom = centerPx + cardHeight / 2;
    const rootY = cameraY + (height * .5 - centerPx) / pixelsPerUnit;
    return Object.freeze({
        factor, frameY, pixelsPerUnit, cameraDistance, cameraY,
        centerPx, centerY: rootY, viewportWidth: width, viewportHeight: height, top, bottom,
        frameBottom, frameTop: centerPx - cardHeight / 2, cardHeight, visibleCount,
        gridStride: (cardHeight + Math.max(12, width * .035)) / pixelsPerUnit,
    });
}

// Depth, scale drop and distance are still authored by CardRail. Only the
// direction and projected center are changed; the next cards recede upward.
export function resolvePortraitRailY(profile, offset, depth, spacing, relativeScale = 1) {
    const distance = Math.abs(offset);
    const sign = Math.sign(offset);
    const pxPerUnit = profile.pixelsPerUnit * profile.cameraDistance /
        Math.max(.01, profile.cameraDistance - depth);
    const halfHeight = profile.cardHeight * .5 * relativeScale * pxPerUnit / profile.pixelsPerUnit;
    // Solve the *exposed edge* instead of the center. Center spacing alone can
    // conceal an entire distant card behind the larger foreground silhouette.
    const reach = Math.max(0, sign >= 0 ? profile.frameTop - profile.top : profile.bottom - profile.frameBottom);
    const slots = Math.max(1, profile.visibleCount - 1);
    const rate = Math.max(.15, spacing) / (5.5 * slots);
    const progress = (1 - Math.exp(-Math.min(distance, slots) * rate)) / (1 - Math.exp(-slots * rate));
    const edge = sign >= 0 ? profile.frameTop - reach * progress : profile.frameBottom + reach * progress;
    const center = edge + (sign >= 0 ? halfHeight : -halfHeight);
    return profile.cameraY + (profile.viewportHeight * .5 - center) / pxPerUnit - profile.centerY;
}

export function resolvePortraitRailDepth(depth) {
    return depth * getPortraitLayoutTuning().railZ;
}

export function resolvePortraitRailSpacing(spacing) {
    return spacing * getPortraitLayoutTuning().railY;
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
export const PORTRAIT_CARD_TITLE_SCALE = 1.45;
export function resolvePortraitInterior({ width, top, bottom, labelHeight = .18, labelInkWidth = 0, titleSideReserve = 0,
    subtitleHeight = 0, iconCount = 0, iconSize = .26, mediaWidth = 1,
    mediaHeight = .5625, descriptionHeight = 0, descriptionWidth = 0, contentWidth = 0, dockHeight = 0, folderProgress = 0 }) {
    const gap = Math.max(.025, width * .009);
    const innerWidth = width * .94;
    const height = Math.max(.01, top - bottom);
    const iconsH = iconCount > 0 ? iconSize : 0;
    // Optional content only reserves a band when it exists. Constrain chrome
    // proportionally before allocating the remaining native-aspect media area.
    const readableDockHeight = dockHeight > 0 ? Math.max(dockHeight, width * .070) : 0;
    // Reserve the actual title ink, not the transparent margin of its texture.
    const titleScale = Math.min(PORTRAIT_CARD_TITLE_SCALE, Math.max(.001, innerWidth - titleSideReserve * 2) / Math.max(.001, labelInkWidth),
        height * .16 / Math.max(.001, labelHeight * .50));
    const titleH = labelHeight * .50 * titleScale;
    // The shared dock-width column owns width; wrapping owns height. Never
    // shrink both axes to squeeze text into a percentage-height band.
    const descriptionTargetWidth = contentWidth || innerWidth;
    const descriptionScale = descriptionTargetWidth / Math.max(.001, descriptionWidth || descriptionTargetWidth);
    const descH = descriptionHeight * descriptionScale;
    const chrome = subtitleHeight * .55 + iconsH + readableDockHeight;
    const chromeScale = Math.min(1, height * .17 / Math.max(.001, chrome));
    const subH = subtitleHeight * .55 * chromeScale;
    const badgesH = iconsH * chromeScale;
    const dockH = readableDockHeight * chromeScale;
    const optionalGap = value => value > 0 ? gap : 0;
    const titleY = top - gap - titleH / 2;
    const subtitleY = titleY - titleH / 2 - optionalGap(subH) - subH / 2;
    const iconsY = subtitleY - subH / 2 - optionalGap(badgesH) - badgesH / 2;
    const mediaTop = iconsY - badgesH / 2 - gap;
    const descriptionY = bottom + gap + descH / 2;
    const descriptionTop = descriptionY + descH / 2;
    const dockY = descriptionTop + optionalGap(dockH) + dockH / 2;
    const mediaBottom = dockY + dockH / 2 + gap;
    const mediaScale = Math.max(.001, Math.min(innerWidth / Math.max(.001, mediaWidth),
        Math.max(.001, mediaTop - mediaBottom) / Math.max(.001, mediaHeight)));
    const mediaY = dockH > 0 ? mediaTop - mediaHeight * mediaScale / 2 : (mediaTop + mediaBottom) / 2;
    return { innerWidth, titleY, subtitleY, iconsY, descriptionY, descriptionTop, dockY,
        mediaTop, mediaBottom, mediaScale, mediaY, gap, chromeScale, titleScale, descriptionScale, descriptionHeight: descH, bottom, dockHeight: dockH,
        dockScale: dockHeight > 0 ? dockH / dockHeight : 1, folderProgress };
}
// #endregion

// Preserve the visible silhouette anchors while stretching only the middle of
// the existing card texture. UV edges/corners retain their authored world size.
export function resolvePortraitFrameBands(outerPad, cornerBand, frameY) {
    const pad = clamp(outerPad, 0, .45);
    const corner = Math.min(.499, pad + Math.max(.001, cornerBand));
    const middle = pad + Math.min(.499 - pad, (corner - pad) / Math.max(1, frameY));
    return { source: [0, pad, corner, 1 - corner, 1 - pad, 1],
        target: [0, pad, middle, 1 - middle, 1 - pad, 1] };
}
