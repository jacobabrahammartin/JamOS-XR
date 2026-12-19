// @ts-check
// PASS69.456 — reverse Web Search Card Rail pose resolver.
// Positive Z is treated as toward the viewer in CSS perspective. The center
// therefore bulges toward the viewer while outer cards recede: the deliberate
// opposite of the supplied XR Spatial Card Rail mockup direction.

export function resolveWebSearchCardRailPose(index, count, options = {}) {
    const maxVisible = Math.max(1, Number(options.maxVisible) || 7);
    const safeCount = Math.max(1, Math.min(maxVisible, Number(count) || 1));
    const center = (safeCount - 1) * 0.5;
    const delta = index - center;
    const maxDelta = Math.max(1, center);
    const normalized = Math.min(1, Math.abs(delta) / maxDelta);
    const towardViewerPx = (1 - Math.pow(normalized, 1.55)) * (Number(options.depthPx) || 88);
    const dropPx = Math.pow(normalized, 1.35) * (Number(options.dropPx) || 20);
    const yawDeg = delta * (Number(options.yawStepDeg) || -4.2);
    const rollDeg = delta * (Number(options.rollStepDeg) || 0.55);
    const scale = 1.0 - normalized * (Number(options.outerScaleDrop) || 0.075);
    return Object.freeze({
        delta,
        normalized,
        z: towardViewerPx,
        y: dropPx,
        yawDeg,
        rollDeg,
        scale,
    });
}

export function resolveCenteredWindow(entries, focusIndex, maxVisible = 7) {
    const source = Array.isArray(entries) ? entries : [];
    const limit = Math.max(1, Math.round(maxVisible));
    if (source.length <= limit)
        return source.slice();
    const focus = Math.max(0, Math.min(source.length - 1, Math.round(Number(focusIndex) || 0)));
    const half = Math.floor(limit / 2);
    let start = Math.max(0, focus - half);
    start = Math.min(start, source.length - limit);
    return source.slice(start, start + limit);
}

// #region Pass 09 — concave depth field (CSS positive Z faces viewer)
/**
 * Resolve poses from untransformed horizontal layout centers. Grid rows reuse
 * identical column centers. A shared rear inset bounds the nearest corner
 * behind the viewport plane even after yaw; the middle recedes further.
 */
export function resolveSearchDepthArch(centers, viewportWidth, compact = false, maxCardWidth = 0) {
    if (!centers.length) return [];
    const first = Math.min(...centers);
    const last = Math.max(...centers);
    const halfSpan = (last - first) * 0.5;
    const center = (first + last) * 0.5;
    const depth = Math.min(compact ? 32 : 64, Math.max(0, viewportWidth) * 0.065);
    const maxYaw = compact ? 10 : 16;
    const rearInset = halfSpan > 0 ? Math.max(0, maxCardWidth) * .5 * Math.sin(maxYaw * Math.PI / 180) : 0;
    return centers.map(x => {
        const u = halfSpan > 0 ? Math.max(-1, Math.min(1, (x - center) / halfSpan)) : 0;
        return Object.freeze({
            z: halfSpan > 0 ? -(rearInset + depth * (1 - u * u)) || 0 : 0,
            yawDeg: -maxYaw * u || 0,
        });
    });
}
// #endregion
