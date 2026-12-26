// @ts-check
// #region JamOS keyboard preferences: a single, versioned persistence authority

export const JAMOS_KEYBOARD_PREFERENCES_KEY = 'jamxr.keyboard.v1';

const APPEARANCES = new Set(['original', 'subtle', 'water', 'glass']);
const TRAILS = new Set(['none', 'subtle', 'water', 'glass']);
const clamp01 = value => Math.max(0, Math.min(1, Number.isFinite(Number(value)) ? Number(value) : 0));

export const DEFAULT_KEYBOARD_PREFERENCES = Object.freeze({
    version: 1,
    appearance: 'original',
    swipeEnabled: false,
    hybridEnabled: true,
    automaticSpacing: true,
    contextualRecognition: true,
    visibleSuggestions: false,
    nextWordPrediction: false,
    automaticCorrection: false,
    contactRipplesEnabled: true,
    trailMaterial: 'water',
    escShortcutsEnabled: true,
    spacebarScrubEnabled: true,
    backspaceGestureEnabled: true,
    volume: .75,
    refraction: .70,
    blur: .45,
    elasticity: .65,
    rippleAmplitude: .55,
    rippleSpeed: .60,
    waveDamping: .65,
    viscosity: .55,
});

/**
 * Preserve only supported values; ignore obsolete/unknown saved keys.
 * Saved preferences take precedence over defaults, including false/zero.
 * @param {unknown} raw
 */
export function normalizeKeyboardPreferences(raw) {
    const value = raw && typeof raw === 'object' && !Array.isArray(raw) ? /** @type {Record<string, unknown>} */ (raw) : {};
    const next = { ...DEFAULT_KEYBOARD_PREFERENCES };
    next.appearance = APPEARANCES.has(value.appearance) ? /** @type {string} */ (value.appearance) : next.appearance;
    next.trailMaterial = TRAILS.has(value.trailMaterial) ? /** @type {string} */ (value.trailMaterial) : next.trailMaterial;
    for (const name of ['swipeEnabled','hybridEnabled','automaticSpacing','contextualRecognition','visibleSuggestions',
        'nextWordPrediction','automaticCorrection','contactRipplesEnabled','escShortcutsEnabled',
        'spacebarScrubEnabled','backspaceGestureEnabled']) {
        if (typeof value[name] === 'boolean') next[name] = value[name];
    }
    for (const name of ['volume','refraction','blur','elasticity','rippleAmplitude','rippleSpeed','waveDamping','viscosity']) {
        if (value[name] !== undefined && Number.isFinite(Number(value[name]))) next[name] = clamp01(value[name]);
    }
    next.version = 1;
    return Object.freeze(next);
}

export class JamOSKeyboardPreferenceStore {
    /** @type {Set<(snapshot: ReturnType<typeof normalizeKeyboardPreferences>) => void>} */
    #listeners = new Set();
    #snapshot = this.#read();

    #read() {
        try {
            const raw = globalThis.localStorage?.getItem(JAMOS_KEYBOARD_PREFERENCES_KEY);
            return normalizeKeyboardPreferences(raw ? JSON.parse(raw) : null);
        } catch {
            return normalizeKeyboardPreferences(null);
        }
    }

    getSnapshot() { return this.#snapshot; }

    subscribe(listener) {
        this.#listeners.add(listener);
        listener(this.#snapshot);
        return () => this.#listeners.delete(listener);
    }

    /** @param {Record<string, unknown>} changes */
    update(changes) {
        const next = normalizeKeyboardPreferences({ ...this.#snapshot, ...changes });
        if (JSON.stringify(next) === JSON.stringify(this.#snapshot)) return next;
        this.#snapshot = next;
        try { globalThis.localStorage?.setItem(JAMOS_KEYBOARD_PREFERENCES_KEY, JSON.stringify(next)); }
        catch (error) { console.warn('[JamOS Keyboard] Preference persistence unavailable', error); }
        this.#listeners.forEach(listener => listener(next));
        return next;
    }

    reset() { return this.update({ ...DEFAULT_KEYBOARD_PREFERENCES }); }
}

export const jamosKeyboardPreferences = new JamOSKeyboardPreferenceStore();

// #endregion
