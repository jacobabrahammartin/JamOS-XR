function isImmersiveMode(mode) {
    return mode === "xr-vr" || mode === "xr-ar";
}
function inputOwnerForMode(mode) {
    if (mode === "xr-vr" || mode === "xr-ar")
        return "immersive-xr";
    if (mode === "xr-browser-web")
        return "xr-browser-web";
    return "desktop-mobile-web";
}
export class ModeGate {
    mode = "web";
    listeners = new Set();
    constructor() {
        this.syncDom(this.makeDetail(this.mode, this.mode));
    }
    getMode() { return this.mode; }
    getInputOwner() { return inputOwnerForMode(this.mode); }
    getPresentationOwner() { return isImmersiveMode(this.mode) ? "immersive" : "web"; }
    isWeb() { return this.mode === "web"; }
    isXRBrowserWeb() { return this.mode === "xr-browser-web"; }
    isImmersiveXR() { return isImmersiveMode(this.mode); }
    isXR() { return this.isImmersiveXR(); }
    ownsBrowserPresentation() { return !this.isImmersiveXR(); }
    ownsImmersivePresentation() { return this.isImmersiveXR(); }
    setMode(next) {
        if (next === this.mode)
            return null;
        const detail = this.makeDetail(next, this.mode);
        this.mode = next;
        this.syncDom(detail);
        this.emit(detail);
        return detail;
    }
    /**
     * Re-apply the DOM classes/datasets for the already-selected mode.
     * WebXR session-end can leave browser DOM attributes stale even when the
     * logical mode value is already correct, so exit recovery needs an explicit
     * convergence operation that does not depend on another mode transition.
     */
    forceSyncDom() {
        const detail = this.makeDetail(this.mode, this.mode);
        this.syncDom(detail);
        return detail;
    }
    onChange(listener) {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }
    makeDetail(mode, prev) {
        const immersive = isImmersiveMode(mode);
        return {
            prev,
            mode,
            xrActive: immersive,
            xrBrowserWeb: mode === "xr-browser-web",
            immersive,
            presentationOwner: immersive ? "immersive" : "web",
            inputOwner: inputOwnerForMode(mode),
        };
    }
    syncDom(detail) {
        try {
            const html = document.documentElement;
            const body = document.body;
            html.dataset.jamosMode = detail.mode;
            html.dataset.jamosPresentationOwner = detail.presentationOwner;
            html.dataset.jamosInputOwner = detail.inputOwner;
            html.dataset.jamosBrowserShell = detail.immersive ? "suppressed" : "active";
            html.dataset.jamosImmersiveOwner = detail.immersive ? detail.mode : "none";
            body.dataset.jamosMode = detail.mode;
            body.dataset.jamosPresentationOwner = detail.presentationOwner;
            body.dataset.jamosInputOwner = detail.inputOwner;
            body.dataset.jamosBrowserShell = detail.immersive ? "suppressed" : "active";
            body.dataset.jamosImmersiveOwner = detail.immersive ? detail.mode : "none";
            body.classList.toggle("jamos-xr-active", detail.immersive);
            body.classList.toggle("jamos-xr-browser-web-active", detail.xrBrowserWeb);
            body.classList.toggle("jamos-immersive-owner-active", detail.immersive);
            body.classList.toggle("jamos-web-owner-active", !detail.immersive);
        }
        catch { }
    }
    emit(detail) {
        try {
            window.dispatchEvent(new CustomEvent("jamos:mode-change", { detail }));
        }
        catch { }
        for (const listener of this.listeners) {
            try {
                listener(detail);
            }
            catch (error) {
                console.error("[ModeGate] listener failed", error);
            }
        }
    }
}
