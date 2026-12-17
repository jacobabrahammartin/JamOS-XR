// EventBridge.ts
// Lightweight, low-risk adapters to keep legacy/aux systems (like SectionTutorialManager)
// compatible with the current JamOS event surface.
//
// Goals:
// - Provide stable, semantic events even if upstream systems rename theirs.
// - Keep main.ts clean: install once, then forget.
// - Avoid taking ownership of any heavy app logic.
function dispatch(name, detail) {
    window.dispatchEvent(new CustomEvent(name, { detail }));
}
function getHashRoute() {
    const raw = (window.location.hash || "").trim();
    // Accept: "#", "#/", "#/about", "#about"
    const h = raw.replace(/^#\/?/, "");
    return (h || "home").toLowerCase();
}
function normalizeSectionId(route) {
    // Keep this mapping conservative and explicit — it’s a contract surface.
    // If your app adds new routes, add them here.
    switch (route) {
        case "home": return "home";
        case "about": return "about";
        case "work": return "work";
        case "projects": return "projects";
        case "settings": return "settings";
        case "contact": return "contact";
        case "timeline": return "timeline";
        default: return route || "home";
    }
}
let _installed = false;
let _lastSectionId = null;
let _bootEmitted = false;
function broadcastSectionChange(nextSectionId) {
    if (_lastSectionId && _lastSectionId !== nextSectionId) {
        dispatch("jamos:section-exit", { id: _lastSectionId });
    }
    _lastSectionId = nextSectionId;
    dispatch("jamos:section-enter", { id: nextSectionId });
}
function installHashSectionBroadcaster() {
    const fire = () => {
        const route = getHashRoute();
        const sectionId = normalizeSectionId(route);
        broadcastSectionChange(sectionId);
    };
    // Initial
    fire();
    // On hash changes
    window.addEventListener("hashchange", fire, { passive: true });
}
function installA11yBridge() {
    // Current AccessibilityManager emits: "jamos:a11y-enabled-change" { enabled: boolean }
    // Some systems listen to "jamxr:a11y" { modeEnabled: boolean }
    window.addEventListener("jamos:a11y-enabled-change", (e) => {
        const enabled = !!e?.detail?.enabled;
        dispatch("jamxr:a11y", { modeEnabled: enabled });
    });
}
function installAgentModeBridge() {
    // AutonomousJamOSAgent emits: "jamos:agent-mode-change"
    // SectionTutorialManager listens to: "jamos:mode-change"
    window.addEventListener("jamos:agent-mode-change", (e) => {
        dispatch("jamos:mode-change", e?.detail ?? {});
    });
}
function installProjectsSubdirBridge() {
    // Agent emits enter/exit. Tutorial system expects "projects-subdir-entered".
    window.addEventListener("jamos:enter-projects-subdir", (e) => {
        dispatch("jamos:projects-subdir-entered", e?.detail ?? {});
    });
    // Optional symmetry for future consumers
    window.addEventListener("jamos:exit-projects-subdir", (e) => {
        dispatch("jamos:projects-subdir-exited", e?.detail ?? {});
    });
}
function installSettingsPanelObserver() {
    // main.ts builds settings overlay as: <div class="settings-overlay">
    // SectionTutorialManager may listen for a semantic open event.
    let wasOpen = false;
    const isOpenNow = () => {
        return !!document.querySelector(".settings-overlay");
    };
    const tick = () => {
        const open = isOpenNow();
        if (open !== wasOpen) {
            wasOpen = open;
            if (open)
                dispatch("jamos:settings-panel-open", { open: true });
            else
                dispatch("jamos:settings-panel-open", { open: false });
        }
    };
    // Cheap initial check
    tick();
    // Observe DOM changes rather than polling forever
    const root = document.body;
    const obs = new MutationObserver(() => tick());
    obs.observe(root, { childList: true, subtree: true });
}
function emitBootReadyEventsOnce() {
    if (_bootEmitted)
        return;
    _bootEmitted = true;
    // Consumers use these as safe "you can start now" markers.
    // Fire them on next task to ensure any listeners installed after import still catch them.
    setTimeout(() => {
        dispatch("jamos:main-scene-ready");
        dispatch("jamos:boot-sequence-complete");
    }, 0);
}
export function installJamOSEventBridge(options) {
    if (_installed)
        return;
    _installed = true;
    // Always-on: these are pure adapters and have no side effects on app state.
    installA11yBridge();
    installProjectsSubdirBridge();
    if (options?.bridgeAgentModeToLegacyModeChange) {
        installAgentModeBridge();
    }
    if (options?.enableHashSectionBroadcaster) {
        installHashSectionBroadcaster();
    }
    if (options?.observeSettingsPanel) {
        installSettingsPanelObserver();
    }
    if (options?.emitBootReadyEvents) {
        emitBootReadyEventsOnce();
    }
}
