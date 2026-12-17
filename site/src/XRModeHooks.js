function readDatasetMode() {
    try {
        const raw = document?.documentElement?.dataset?.jamosMode;
        return raw ? String(raw) : null;
    }
    catch {
        return null;
    }
}
function readGlobalMode() {
    try {
        const gate = window?.__jamOsModeGate ??
            window?.jamOsModeGate ??
            window?.__JAMOS_MODE_GATE__;
        if (gate && typeof gate.getMode === "function") {
            const mode = gate.getMode();
            if (mode)
                return String(mode);
        }
    }
    catch { }
    return null;
}
export function getXRPresentationMode() {
    return readGlobalMode() ?? readDatasetMode() ?? "web";
}
export function isXRPresentationMode(mode = getXRPresentationMode()) {
    return mode === "xr-vr" || mode === "xr-ar";
}
export function isXRBrowserWebPresentationMode(mode = getXRPresentationMode()) {
    return mode === "xr-browser-web";
}
export function applyXRDomVisibility(el, xrActive, visibleDisplay = "") {
    if (!el)
        return;
    try {
        const anyEl = el;
        if (xrActive) {
            if (el.dataset.jamosPreXrDisplay == null) {
                el.dataset.jamosPreXrDisplay = el.style.display || visibleDisplay || "";
            }
            if (el.dataset.jamosPreXrPointerEvents == null) {
                el.dataset.jamosPreXrPointerEvents = el.style.pointerEvents || "";
            }
            el.style.display = "none";
            el.style.pointerEvents = "none";
            el.setAttribute("aria-hidden", "true");
            if ("inert" in anyEl)
                anyEl.inert = true;
            return;
        }
        const restoreDisplay = el.dataset.jamosPreXrDisplay ?? visibleDisplay ?? "";
        el.style.display = restoreDisplay;
        if (restoreDisplay === "")
            el.style.removeProperty("display");
        const restorePointerEvents = el.dataset.jamosPreXrPointerEvents ?? "";
        if (restorePointerEvents)
            el.style.pointerEvents = restorePointerEvents;
        else
            el.style.removeProperty("pointer-events");
        delete el.dataset.jamosPreXrDisplay;
        delete el.dataset.jamosPreXrPointerEvents;
        el.removeAttribute("aria-hidden");
        if ("inert" in anyEl)
            anyEl.inert = false;
    }
    catch { }
}
export function onXRPresentationModeChange(handler) {
    if (typeof window === "undefined")
        return () => { };
    const wrapped = (event) => {
        const detail = (event.detail ?? {});
        const mode = String(detail.mode ?? getXRPresentationMode());
        handler(Boolean(detail.xrActive ?? isXRPresentationMode(mode)), mode, detail);
    };
    try {
        const mode = getXRPresentationMode();
        handler(isXRPresentationMode(mode), mode, {
            mode,
            xrActive: isXRPresentationMode(mode),
        });
    }
    catch { }
    window.addEventListener("jamos:mode-change", wrapped, { passive: true });
    return () => {
        try {
            window.removeEventListener("jamos:mode-change", wrapped);
        }
        catch { }
    };
}
