// #region --- Welcome header vertical placement (CSS-pixel coordinates) ---
// The visual wordmark is shifted inside its unchanged layout slot.
// Title placement and texture fitting are separate from animation timing.
export function resolveWelcomeHeaderPlacement({
    viewportTop, slotCenterY, slotWidth, slotHeight, artworkAspect,
    padX, padY, preferredTitleTop, gapPx, safeInsetPx,
}) {
    const availableWidth = Math.max(1, slotWidth - 2 * Math.max(0, padX));
    const availableHeight = Math.max(1, slotHeight - 2 * Math.max(0, padY));
    const wordmarkHeight = Math.min(availableHeight, availableWidth / Math.max(1e-6, artworkAspect));
    const gap = Math.max(0, gapPx);
    // Preserve the settled title position unless the full wordmark needs
    // slightly more top headroom. Never crop or shrink the artwork.
    const titleTop = Math.max(preferredTitleTop, viewportTop + Math.max(0, safeInsetPx) + wordmarkHeight + gap);
    const wordmarkBottom = titleTop - gap;
    const wordmarkTop = wordmarkBottom - wordmarkHeight;
    const wordmarkCenterY = (wordmarkTop + wordmarkBottom) / 2;
    return Object.freeze({
        titleTop, wordmarkHeight, wordmarkTop, wordmarkBottom,
        wordmarkOffsetY: wordmarkCenterY - slotCenterY,
    });
}
// #endregion
