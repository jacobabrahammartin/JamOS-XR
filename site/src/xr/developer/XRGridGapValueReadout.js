export function normalizeXRGridGapValue(value, fallback = 0) {
    return Number.isFinite(value) ? value : fallback;
}
export function formatXRGridGapValue(value, fallback = 0) {
    return normalizeXRGridGapValue(value, fallback).toFixed(2);
}
export function formatXRGridGapReadout(gapX, gapY) {
    return `X ${formatXRGridGapValue(gapX)} • Y ${formatXRGridGapValue(gapY)}`;
}
export function formatXRGridGapButtonLabel(axis, direction, value) {
    return `${axis}${direction < 0 ? '-' : '+'} ${formatXRGridGapValue(value)}`;
}
