// @ts-nocheck
/**
 * Single in-memory authority for XR developer mode.
 *
 * Policy:
 * - XR developer mode starts OFF for every fresh Jam OS runtime.
 * - No localStorage/sessionStorage/settings.json value may override it.
 * - Developer panel, error panel, diagnostics, and their XR-only anchor markers
 *   all derive from this one boolean.
 * - Secret Developer XR Access and the authored controls may turn the same
 *   runtime authority ON/OFF without persisting a competing state.
 */
export const XR_DEVELOPER_MODE_CHANGED_EVENT = 'jamos:xr-developer-mode-changed';
let enabled = false;
let revision = 0;
const listeners = new Set();
function snapshot(source) {
    return Object.freeze({
        enabled,
        developerPanelEnabled: enabled,
        errorPanelEnabled: enabled,
        diagnosticsEnabled: enabled,
        userModeEnabled: !enabled,
        source,
        revision,
    });
}
function publish(source, force = false) {
    const next = snapshot(source);
    // Compatibility mirrors only. They are never read as authorities.
    try {
        globalThis.__JAMOS_XR_DEVELOPER_MODE_ENABLED__ = next.enabled;
        globalThis.__JAMOS_XR_ERROR_PANEL_ENABLED__ = next.enabled;
        globalThis.__JAMOS_XR_USER_MODE_ENABLED__ = next.userModeEnabled;
    }
    catch { }
    for (const listener of listeners) {
        try {
            listener(next);
        }
        catch { }
    }
    try {
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
            window.dispatchEvent(new CustomEvent(XR_DEVELOPER_MODE_CHANGED_EVENT, { detail: next }));
        }
    }
    catch { }
    return next;
}
export function getXRDeveloperModeSnapshot(source = 'read') {
    return snapshot(source);
}
export function isXRDeveloperModeEnabled() {
    return enabled;
}
export function setXRDeveloperModeEnabled(nextEnabled, source = 'runtime-toggle') {
    const next = !!nextEnabled;
    if (enabled !== next) {
        enabled = next;
        revision += 1;
    }
    return publish(source);
}
/**
 * Future production/user-mode boundary. User mode is simply the inverse of the
 * same runtime authority; it does not create or persist a second state.
 */
export function setXRUserModeEnabled(userModeEnabled, source = 'user-mode') {
    return setXRDeveloperModeEnabled(!userModeEnabled, source);
}
export function resetXRDeveloperModeDefaultOn(source = 'jam-os-runtime-start') {
    enabled = true;
    revision += 1;
    return publish(source, true);
}
export function resetXRDeveloperModeDefaultOff(source = 'jam-os-runtime-start') {
    enabled = false;
    revision += 1;
    return publish(source, true);
}
export function addXRDeveloperModeListener(listener, emitCurrent = true) {
    listeners.add(listener);
    if (emitCurrent) {
        try {
            listener(snapshot('listener-attached'));
        }
        catch { }
    }
    return () => listeners.delete(listener);
}
// Explicit debugging/future integration boundary. These functions point back
// into this module; callers cannot create a competing state variable.
try {
    globalThis.__JAMOS_GET_XR_DEVELOPER_MODE_ENABLED__ = isXRDeveloperModeEnabled;
    globalThis.__JAMOS_SET_XR_DEVELOPER_MODE_ENABLED__ = setXRDeveloperModeEnabled;
    globalThis.__JAMOS_SET_XR_USER_MODE_ENABLED__ = setXRUserModeEnabled;
}
catch { }
// Importing this module establishes the requested default immediately.
publish('module-default-off', true);
