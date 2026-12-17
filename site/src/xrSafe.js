const _seen = new Set();
export function xrSafe(fn, fallback, tag) {
    try {
        return fn();
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err ?? "unknown");
        const key = tag ? `${tag}:${message}` : message;
        if (!_seen.has(key)) {
            _seen.add(key);
            console.warn(`[XR:${tag ?? "?"}]`, err);
        }
        return fallback;
    }
}
