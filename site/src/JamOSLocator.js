export class JamOSLocator {
    static services = new Map();
    static provide(key, service) {
        this.services.set(key, service);
    }
    // FALSY-SAFE:
    // Map can legitimately store falsy values (false, 0, ""). The old implementation
    // treated falsy as "missing" and spammed warnings (and returned null).
    // `silent=true` suppresses warnings for optional lookups.
    static get(key, silent = false) {
        const has = this.services.has(key);
        const service = this.services.get(key);
        if (!has && !silent) {
            console.warn(`[JamOSLocator] Warning: Service '${key}' requested but not found.`);
        }
        return has ? service : null;
    }
    static has(key) {
        return this.services.has(key);
    }
    static remove(key) {
        this.services.delete(key);
    }
    static clear() {
        this.services.clear();
    }
}
