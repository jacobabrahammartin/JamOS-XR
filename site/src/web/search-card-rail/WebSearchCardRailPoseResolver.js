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
