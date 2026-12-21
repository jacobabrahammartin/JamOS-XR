/* #region Preview-only storage namespace
 * This is installed only in the generated preview distribution, before JamOS
 * evaluates any application modules. Production's Storage prototype and keys
 * are never modified by this adapter.
 */
(() => {
    "use strict";
    const prefix = "jamos-pwa-preview:";
    const namespace = storage => {
        const keys = () => Array.from({ length: storage.length }, (_, index) => storage.key(index))
            .filter(key => key?.startsWith(prefix))
            .map(key => key.slice(prefix.length));
        const access = {
            get length() { return keys().length; },
            key: index => keys()[Number(index)] ?? null,
            getItem: key => storage.getItem(prefix + String(key)),
            setItem: (key, value) => storage.setItem(prefix + String(key), String(value)),
            removeItem: key => storage.removeItem(prefix + String(key)),
            clear: () => keys().forEach(key => storage.removeItem(prefix + key)),
        };
        return new Proxy(access, {
            get: (target, key, receiver) => Reflect.has(target, key) || typeof key !== "string"
                ? Reflect.get(target, key, receiver)
                : target.getItem(key) ?? undefined,
            set: (target, key, value) => typeof key === "string" && !Reflect.has(target, key)
                ? (target.setItem(key, value), true)
                : false,
            deleteProperty: (target, key) => typeof key === "string" && !Reflect.has(target, key)
                ? (target.removeItem(key), true)
                : false,
            ownKeys: target => [...new Set([...Reflect.ownKeys(target), ...keys()])],
            getOwnPropertyDescriptor: (target, key) => Reflect.getOwnPropertyDescriptor(target, key)
                ?? (typeof key === "string" && target.getItem(key) !== null
                    ? { value: target.getItem(key), enumerable: true, configurable: true, writable: true }
                    : undefined),
        });
    };
    const local = namespace(window.localStorage);
    const session = namespace(window.sessionStorage);
    Object.defineProperties(window, {
        localStorage: { configurable: true, get: () => local },
        sessionStorage: { configurable: true, get: () => session },
    });
    Object.defineProperty(window, "__JAMOS_PREVIEW_STORAGE_READY__", { value: true });
})();
/* #endregion */
