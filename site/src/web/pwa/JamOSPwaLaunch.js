/* #region Installation capability and launch routing */
const displayMode = "(display-mode: standalone)";
export const resolveJamOSLaunch = (environment) =>
    environment.matchMedia(displayMode).matches || environment.navigator.standalone === true
        ? "installed" : "browser";

const launchMode = resolveJamOSLaunch(window);
export const isInstalledJamOSLaunch = () => launchMode === "installed";

let pendingPrompt = null;
window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    pendingPrompt = event;
    window.dispatchEvent(new Event("jamos:pwa-install-capability"));
});
window.addEventListener("appinstalled", () => {
    pendingPrompt = null;
    window.dispatchEvent(new Event("jamos:pwa-installed"));
});

const registerWorker = () => navigator.serviceWorker?.register(
    new URL("../../../sw.js", import.meta.url),
    { scope: new URL("../../../", import.meta.url).pathname }
).catch(error => console.warn("[JamOS PWA] service worker unavailable", error));
document.readyState === "complete"
    ? registerWorker()
    : window.addEventListener("load", registerWorker, { once: true });
/* #endregion */

/* #region BIOS installation selection */
const manualInstructions = () => /iPad|iPhone|iPod/i.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
    ? "In Safari, open Share, select Add to Home Screen, and open JamOS XR from its icon."
    : "Open your browser menu and look for Install app, Add to Home screen, or a similar option. Availability depends on the browser.";

export function mountJamOSInstallChoice({ onContinue, enabled, canOpen }) {
    const dialog = document.createElement("dialog");
    const supported = enabled && typeof dialog.showModal === "function";
    const lifetime = new AbortController();
    const options = { signal: lifetime.signal };
    let state = "idle";
    dialog.className = "jamos-pwa-choice";
    dialog.setAttribute("aria-labelledby", "jamos-pwa-heading");
    dialog.innerHTML = `
      <h2 id="jamos-pwa-heading">Choose your experience</h2>
      <p>Install JamOS XR for a dedicated app window and direct access to Hello and Welcome.</p>
      <div class="jamos-pwa-actions">
        <button type="button" data-pwa-install>Install JamOS XR</button>
        <button type="button" data-pwa-continue>Continue in Browser</button>
      </div>
      <p data-pwa-status role="status" aria-live="polite"></p>`;
    const install = dialog.querySelector("[data-pwa-install]");
    const proceed = dialog.querySelector("[data-pwa-continue]");
    const status = dialog.querySelector("[data-pwa-status]");
    const updateCapability = () => {
        state === "choosing" && (install.textContent = pendingPrompt ? "Install JamOS XR" : "Installation options");
    };
    const settle = event => {
        state = "complete";
        dialog.open && dialog.close();
        dialog.remove();
        lifetime.abort();
        onContinue(event);
    };
    const showInstalled = () => {
        dialog.open && state !== "complete" && (() => {
            state = "installed";
            install.disabled = true;
            status.textContent = "Installation confirmed. Open JamOS XR from your device’s app icon, or continue here.";
        })();
    };
    const showManual = () => {
        status.textContent = manualInstructions();
    };
    const requestInstallation = async () => {
        const prompt = pendingPrompt;
        pendingPrompt = null;
        state = "prompting";
        install.disabled = true;
        try {
            await prompt.prompt();
            const choice = await prompt.userChoice;
            state === "prompting" && (choice.outcome === "accepted"
                ? (() => {
                    state = "accepted";
                    status.textContent = "Installation accepted. Open JamOS XR from your app icon when it becomes available.";
                })()
                : (() => {
                    state = "choosing";
                    status.textContent = "Installation was dismissed. You can continue in your browser.";
                })());
        } catch {
            state === "prompting" && (state = "choosing");
            state === "choosing" && (status.textContent = manualInstructions());
        } finally {
            state === "choosing" && (install.disabled = false);
            updateCapability();
        }
    };
    install.addEventListener("click", () => pendingPrompt ? void requestInstallation() : showManual(), options);
    proceed.addEventListener("click", settle, options);
    dialog.addEventListener("cancel", event => { event.preventDefault(); settle(event); }, options);
    window.addEventListener("jamos:pwa-install-capability", updateCapability, options);
    window.addEventListener("jamos:pwa-installed", showInstalled, options);
    const open = event => {
        event.preventDefault();
        event.stopPropagation();
        state === "idle" && (() => {
            state = "choosing";
            document.body.append(dialog);
            updateCapability();
            try { dialog.showModal(); proceed.focus({ preventScroll: true }); }
            catch { settle(event); }
        })();
    };
    return Object.freeze({
        // The original wrapper listens to pointerdown AND click. Consume the
        // former and open on click so a release cannot activate the new dialog.
        intercept: event => supported && canOpen() && state !== "complete"
            ? (event.type === "click" ? (open(event), true) : true)
            : false,
        dispose: () => {
            state = "complete";
            lifetime.abort();
            dialog.open && dialog.close();
            dialog.remove();
        },
    });
}
/* #endregion */
