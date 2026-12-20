// #region About browser layout — pure viewport geometry, no presentation side effects
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const finite = (v, fallback) => Number.isFinite(v) ? v : fallback;

export function usesAboutWebLayout({ route, immersive, xrBrowser }) {
    return route === 'about' && !immersive && !xrBrowser;
}

/** Allocate the existing timeline, identity and active card between the real header and HUD. */
export function resolveAboutLayout({
    width, height, headerBottom, hudTop, mobile, fullscreen, mode,
    badgeWidth, searchHeight = 40, badgeAlphaTop = 0.4, badgeAlphaBottom = 0.576,
}) {
    if (!(width > 0 && height > 0)) return null;
    const landscape = width > height;
    const compact = landscape && height <= 480;
    const gap = compact ? 4 : 8;
    const bottom = clamp(finite(hudTop, height - 60) - gap, 1, height);
    const top = clamp(finite(headerBottom, 65) + gap, 0, Math.max(0, bottom - 34));
    const available = bottom - top;
    const sideSearch = landscape;
    const logoWidth = clamp(finite(badgeWidth, 132), 48, Math.max(48, width * 0.38));
    const logoHeight = logoWidth * (badgeAlphaBottom - badgeAlphaTop);
    const search = Math.max(24, finite(searchHeight, 40));
    const identityHeight = sideSearch ? Math.max(search, logoHeight) : logoHeight + gap + search;
    // Reserve actual identity and navigation sizes first. The timeline receives
    // a bounded share of the remaining space; all other pixels belong to cards.
    const distributable = Math.max(0, available - identityHeight - 2 * gap);
    const timelineHeight = Math.min(compact ? 114 : 220, Math.max(0, distributable * (compact ? 0.49 : 0.40)));
    const timelineTop = top;
    const timelineBottom = timelineTop + timelineHeight;
    const identityTop = timelineBottom + gap;
    const badgeVisibleTop = sideSearch ? identityTop + (identityHeight - logoHeight) / 2 : identityTop;
    const identityBottom = identityTop + identityHeight;
    const cardTop = identityBottom + gap;
    const maxFactor = compact ? (fullscreen ? 0.78 : 0.70) : mobile ? 0.80 : 0.78;
    const maxCardWidth = width * (mode === 'grid' && landscape ? 0.94 : landscape ? 0.65 : 0.90);
    return Object.freeze({
        width, height, compact, sideSearch, gap, timelineTop, timelineHeight, timelineBottom,
        identityTop, identityBottom, badgeWidth: logoWidth,
        badgeTop: badgeVisibleTop - logoWidth * badgeAlphaTop,
        badgeVisibleTop, badgeVisibleBottom: badgeVisibleTop + logoHeight,
        cardTop, cardBottom: bottom, cardHeight: Math.max(0, bottom - cardTop),
        maxFactor, maxCardWidth, feasible: cardTop < bottom,
    });
}

/** All station cards share one physical scale, including type/gaps, before clipping. */
export function fitAboutTimelineScale({ height, workExtent, educationExtent, hoverScale = 1.1, maxScale = 0.78 }) {
    const guard = 7; // scrollbar, node/hover stroke and subpixel reserve
    const work = Math.max(1, finite(workExtent, 0));
    const education = Math.max(1, finite(educationExtent, 0));
    const hover = Math.max(1, hoverScale);
    const scale = clamp(Math.max(0, height - guard) / ((work + education) * hover), 0.12, maxScale);
    // Balance asymmetric work/education extents without flattening the alternating spine.
    const spineShift = (work - education) * scale * hover * 0.5;
    return Object.freeze({ scale, spineShift });
}

/** Projected card bounds are supplied by the existing Three.js camera.
 * Anchor the bottom first, then solve the largest fitting scale. Bounded iterations
 * and no per-frame work; no new camera, temporary geometry or animation clock.
 */
export function fitAboutProjectedCard({ bands, rootY, project }) {
    if (!bands?.feasible || !Number.isFinite(rootY)) return null;
    const atScale = (factor) => {
        let y = rootY;
        let rect = project(factor, y);
        for (let iteration = 0; iteration < 8; iteration += 1) {
            if (!rect || !Number.isFinite(rect.bottom)) return null;
            const error = bands.cardBottom - rect.bottom;
            if (Math.abs(error) <= 0.05) break;
            const slope = (project(factor, y + 0.05)?.bottom - rect.bottom) / 0.05;
            if (!Number.isFinite(slope) || slope >= -0.001) return null;
            y += clamp(error / slope, -10, 10);
            rect = project(factor, y);
        }
        if (!rect || ![rect.top, rect.bottom, rect.width].every(Number.isFinite)) return null;
        return { ...rect, rootY: y, factor, targetBottom: bands.cardBottom, frameTop: rect.top, frameBottom: rect.bottom };
    };
    const fits = (rect) => rect && rect.top >= bands.cardTop - 0.2 &&
        rect.width <= bands.maxCardWidth + 0.2 && Math.abs(rect.bottom - bands.cardBottom) <= 0.5;
    let lo = 0.12;
    let hi = bands.maxFactor;
    let best = atScale(lo);
    if (!fits(best)) return null;
    const maximum = atScale(hi);
    if (fits(maximum)) return maximum;
    for (let iteration = 0; iteration < 12; iteration += 1) {
        const mid = (lo + hi) * 0.5;
        const candidate = atScale(mid);
        if (fits(candidate)) { best = candidate; lo = mid; }
        else hi = mid;
    }
    return best;
}
// #endregion
