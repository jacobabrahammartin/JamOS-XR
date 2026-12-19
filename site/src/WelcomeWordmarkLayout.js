// #region --- Wordmark geometry fitting (UV bounds -> artwork pixels -> screen) ---
// Both prepared maps share the border map's registered coordinate system.
// Normalized bounds alone describe the aspect only for a square source image.
export function computeWelcomeWordmarkFitPlane(hostW, hostH, bounds, textureWidth, textureHeight, padX, padY, scale) {
    const availW = Math.max(1, hostW - Math.max(0, padX) * 2);
    const availH = Math.max(1, hostH - Math.max(0, padY) * 2);
    const uvW = Math.max(1e-6, bounds.width);
    const uvH = Math.max(1e-6, bounds.height);
    const contentAspect = (uvW * textureWidth) / (uvH * textureHeight);
    let contentW = availW;
    let contentH = contentW / contentAspect;
    if (contentH > availH) {
        contentH = availH;
        contentW = contentH * contentAspect;
    }
    // Retain the authored safe-area and scale behavior for all layouts.
    const fittedScale = Math.min(Math.max(0.01, scale), availW / contentW, availH / contentH);
    contentW *= fittedScale;
    contentH *= fittedScale;
    return {
        planeW: contentW / uvW,
        planeH: contentH / uvH,
        contentW,
        contentH,
    };
}
// #endregion
