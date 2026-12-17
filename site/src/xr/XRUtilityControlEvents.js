export const JAMOS_XR_ACCESSIBILITY_TOGGLE_REQUESTED = 'jamos:xr:accessibility-toggle-requested';
export const JAMOS_XR_OPERATING_INSTRUCTIONS_TOGGLE_REQUESTED = 'jamos:xr:operating-instructions-toggle-requested';
export function isXRUtilityControlRequestDetail(value, expectedKind) {
    if (!value || typeof value !== 'object')
        return false;
    const detail = value;
    if (detail.kind !== 'accessibility' && detail.kind !== 'operating-instructions')
        return false;
    if (expectedKind && detail.kind !== expectedKind)
        return false;
    return typeof detail.source === 'string'
        && detail.source.length > 0
        && typeof detail.reason === 'string'
        && detail.reason.length > 0
        && Number.isInteger(detail.requestId)
        && Number(detail.requestId) > 0
        && Number.isFinite(detail.requestedAt);
}
let nextRequestId = 1;
let dispatchCount = 0;
let lastRequest = null;
function dispatchXRUtilityControlRequest(eventName, kind, source, reason) {
    const detail = Object.freeze({
        kind,
        source: String(source || 'unknown'),
        reason: String(reason || 'unspecified'),
        requestId: nextRequestId++,
        requestedAt: performance.now(),
    });
    dispatchCount += 1;
    lastRequest = detail;
    window.dispatchEvent(new CustomEvent(eventName, { detail }));
    return detail;
}
export function dispatchXRAccessibilityToggleRequest(source, reason = 'explicit-xr-accessibility-button-press') {
    return dispatchXRUtilityControlRequest(JAMOS_XR_ACCESSIBILITY_TOGGLE_REQUESTED, 'accessibility', source, reason);
}
export function dispatchXROperatingInstructionsToggleRequest(source, reason = 'explicit-xr-operating-instructions-button-press') {
    return dispatchXRUtilityControlRequest(JAMOS_XR_OPERATING_INSTRUCTIONS_TOGGLE_REQUESTED, 'operating-instructions', source, reason);
}
export function getXRUtilityControlEventDiagnostics() {
    return Object.freeze({
        dispatchCount,
        lastRequest,
    });
}
