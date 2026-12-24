// #region Home card presentation contract
export const HOME_CARD_IDS = Object.freeze(['about', 'projects', 'skills', 'contact', 'settings']);
export const HOME_CARD_LABELS = Object.freeze({ about: 'About Me', projects: 'Projects', skills: 'Skills', contact: 'Contact', settings: 'Settings' });
const PRESENTATIONS = new Map(['original', 'enhanced'].map(value => [value, value]));
const MOTIONS = new Map(['animated', 'focus-driven', 'static'].map(value => [value, value]));
const PALETTES = new Map(['cyan', 'spectrum'].map(value => [value, value]));
const ORIGINAL_HOME_CARDS = Object.freeze(Object.fromEntries(HOME_CARD_IDS.map(id => [id, 'original'])));
const DEFAULT_HOME_CARDS = Object.freeze({ ...ORIGINAL_HOME_CARDS, projects: 'enhanced' });
export const defaultHomeCardPreferences = () => Object.freeze({
    version: 1,
    cards: DEFAULT_HOME_CARDS,
    motion: 'focus-driven',
    portraitPalette: 'cyan',
});
export function normalizeHomeCardPreferences(input) {
    const source = input?.version === 1 ? input : defaultHomeCardPreferences();
    return Object.freeze({
        version: 1,
        cards: Object.freeze(Object.fromEntries(HOME_CARD_IDS.map(id => [id, PRESENTATIONS.get(source?.cards?.[id]) ?? DEFAULT_HOME_CARDS[id]]))),
        motion: MOTIONS.get(source?.motion) ?? 'focus-driven',
        portraitPalette: PALETTES.get(source?.portraitPalette) ?? 'cyan',
    });
}
export function homeCardPreset(snapshot) {
    const modes = new Set(Object.values(snapshot.cards));
    return modes.size === 1 ? Object.values(snapshot.cards)[0] : 'custom';
}
export function resolveHomeCardIdentity(item) {
    const id = item?.homeCardId ?? item?.userData?.payload?.item?.homeCardId ?? item?.payload?.item?.homeCardId;
    return HOME_CARD_IDS.includes(id) ? id : null;
}
// #endregion

// #region Shared preferences; persistence belongs to the existing GUI store
export class HomeCardPreferenceStore {
    #snapshot = defaultHomeCardPreferences();
    #listeners = new Set();
    #motionOverride = 'system';
    getSnapshot = () => this.#snapshot;
    getMotionOverride = () => this.#motionOverride;
    subscribe(listener) {
        this.#listeners.add(listener);
        return () => this.#listeners.delete(listener);
    }
    restore(value) { this.#commit(normalizeHomeCardPreferences(value)); }
    setCard(id, presentation) {
        HOME_CARD_IDS.includes(id) && this.#commit(normalizeHomeCardPreferences({
            ...this.#snapshot, cards: { ...this.#snapshot.cards, [id]: presentation },
        }));
    }
    setPreset(preset) {
        PRESENTATIONS.has(preset) && this.#commit(normalizeHomeCardPreferences({
            ...this.#snapshot, cards: Object.fromEntries(HOME_CARD_IDS.map(id => [id, preset])),
        }));
    }
    setMotion(motion) { this.#commit(normalizeHomeCardPreferences({ ...this.#snapshot, motion })); }
    setPortraitPalette(portraitPalette) { this.#commit(normalizeHomeCardPreferences({ ...this.#snapshot, portraitPalette })); }
    reset() { this.#commit(Object.freeze({ ...defaultHomeCardPreferences(), cards: ORIGINAL_HOME_CARDS })); }
    setMotionOverride(mode) {
        this.#motionOverride = mode === 'static' ? 'static' : 'system';
        this.#listeners.forEach(this.#notify);
    }
    #notify = listener => listener(this.#snapshot);
    #commit(snapshot) {
        const changed = JSON.stringify(snapshot) !== JSON.stringify(this.#snapshot);
        changed && (() => { this.#snapshot = snapshot; this.#listeners.forEach(this.#notify); })();
    }
}
export const homeCardPreferences = new HomeCardPreferenceStore();
// #endregion

// #region Finite motion and layout functions
export const clampUnit = value => Math.min(1, Math.max(0, Number(value) || 0));
export const smoothUnit = value => { const x = clampUnit(value); return x * x * (3 - 2 * x); };
export function resolveHomeGraphicMotion(snapshot, override, systemReducedMotion) {
    return override === 'static' || systemReducedMotion ? 'static' : snapshot.motion;
}
export function resolveHomeGraphicBounds(width, height, headerBottom, bottomBound = -height * .44, topBound = height * .19, target = {}) {
    const top = Math.min(topBound - height * .04, headerBottom - height * .05);
    const bottom = bottomBound + height * .05;
    const availableHeight = Math.max(.01, top - bottom);
    target.width = width * .9;
    target.height = availableHeight;
    target.centerY = (top + bottom) * .5;
    return target;
}
// #endregion
