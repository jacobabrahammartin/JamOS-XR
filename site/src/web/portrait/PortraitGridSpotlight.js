// #region Visible portrait Grid gap, in CSS pixels
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export function resolvePortraitGridSpotlightBand({ frame, next, previous, viewport, offsetY = 0, scale = 1, pixelsPerUnit = 1 }) {
    const boundedScale = clamp(scale, .25, 3);
    const bottom = frame.y + frame.h;
    const gap = Math.max(0, next ? next.y - bottom
        : (previous ? frame.y - previous.y - previous.h : frame.h * .18));
    const top = Math.max(bottom, viewport.top);
    const end = Math.min(bottom + gap, viewport.top + viewport.height);
    const available = Math.max(0, end - top);
    const height = Math.min(available * .7, available * .7 * boundedScale);
    const centerY = clamp((top + end) * .5 - offsetY * pixelsPerUnit, top + height * .5, end - height * .5);
    return { x: frame.x + frame.w * .5, y: centerY,
        width: Math.min(viewport.width * .96, frame.w * 1.05 * boundedScale), height };
}
// #endregion
