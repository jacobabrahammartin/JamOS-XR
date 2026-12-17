/*──────────────────────────────────────────────────────────────────────────────
  router.ts
  Simple Hash-based Router for Jam OS (hash-based, with subroutes)
  - Route listeners fire ONLY when the top-level route changes.
  - Path listeners fire whenever the hash path changes (including subroutes).
  - Supports: #/projects/<subdir>
──────────────────────────────────────────────────────────────────────────────*/
export function isHome(r) {
    return r === "home";
}
const ROUTES = ["home", "about", "projects", "skills", "contact", "settings"];
function cleanHashPath(raw) {
    return String(raw ?? "")
        .replace(/^#\/?/, "")
        .replace(/^\//, "")
        .trim();
}
function parsePath(path) {
    const cleaned = cleanHashPath(path);
    const parts = cleaned.split("/").filter(Boolean);
    const head = String(parts[0] ?? "").toLowerCase();
    const route = (ROUTES.includes(head) ? head : "home");
    const outPath = (route === "home") ? "home" : (parts.length ? parts.join("/") : route);
    const params = {};
    if (route === "projects" && parts.length >= 2) {
        // Normalize subdir keys to lower-case so they match registry keys.
        params.subdir = String(parts[1] ?? "").toLowerCase();
    }
    return { route, path: outPath, params };
}
export class Router {
    route = "home";
    // Full hash path without leading #/, e.g. "projects/unity"
    path = "home";
    // Parsed params (e.g. { subdir: "unity" })
    params = {};
    listeners = [];
    pathListeners = [];
    _lastRoute = "home";
    _lastPath = "home";
    constructor(defaultRoute = "home") {
        // Initialize from current hash (or force default).
        if (!window.location.hash) {
            window.location.hash = `#/${defaultRoute}`;
        }
        this.handleHash(true);
        window.addEventListener("hashchange", () => this.handleHash(false));
    }
    onChange(fn) {
        this.listeners.push(fn);
    }
    onPathChange(fn) {
        this.pathListeners.push(fn);
    }
    go(r) {
        // Always navigate to the route root (#/projects), even if we're currently in a subpath (#/projects/ux).
        window.location.hash = `#/${r}`;
    }
    goPath(path) {
        const p = cleanHashPath(path);
        if (!p)
            return;
        window.location.hash = `#/${p}`;
    }
    handleHash(isInit) {
        const raw = window.location.hash;
        const parsed = parsePath(raw);
        const prevRoute = this.route;
        const prevPath = this.path;
        this.route = parsed.route;
        this.path = parsed.path;
        this.params = parsed.params;
        const routeChanged = this.route !== this._lastRoute;
        const pathChanged = this.path !== this._lastPath;
        // Update last-known after parsing (so listeners see the current state).
        this._lastRoute = this.route;
        this._lastPath = this.path;
        // Route listeners ONLY when top-level route changes OR initial boot.
        if (isInit || routeChanged) {
            for (const fn of this.listeners)
                fn(this.route);
        }
        // Path listeners whenever the path changes OR initial boot.
        if (isInit || pathChanged) {
            for (const fn of this.pathListeners)
                fn(this.path, this.route, this.params);
        }
        // If nothing changed, do nothing (prevents rebuild loops).
        void prevRoute;
        void prevPath;
    }
}
