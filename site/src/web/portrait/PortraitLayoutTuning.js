const KEY = 'jamxr.portrait-layout-tuning.v2';
const DEFAULTS = Object.freeze({ railY: 6.00, railZ: 8.00, gridY: 1.18, railSpotScale: 1.00, railSpotY: 0.00, railSpotZ: 0.00, gridSpotScale: 1.00, gridSpotY: 0.00, gridSpotZ: 0.00 });
let state = { ...DEFAULTS };
try { state = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
// Grid Y is now an offset within the visible gap rather than from the padded plane.
// Rebase that one coordinate once; preserve every other saved tuning value.
try {
    switch (localStorage.getItem(`${KEY}.grid-gap`)) {
        case '1': break;
        default:
            state = { ...state, gridSpotY: DEFAULTS.gridSpotY };
            localStorage.setItem(KEY, JSON.stringify(state));
            localStorage.setItem(`${KEY}.grid-gap`, '1');
    }
} catch {}
export const getPortraitLayoutTuning = () => ({ ...state });
export const setPortraitLayoutTuning = (key, value) => {
    const next = Number.isFinite(Number(value)) ? Number(value) : DEFAULTS[key];
    state = { ...state, [key]: next };
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
    window.dispatchEvent(new CustomEvent('jamos:portrait-layout-tuning', { detail: getPortraitLayoutTuning() }));
    return state;
};
export const resetPortraitLayoutTuning = () => Object.keys(DEFAULTS).forEach(key => setPortraitLayoutTuning(key, DEFAULTS[key]));
export { DEFAULTS as PORTRAIT_LAYOUT_TUNING_DEFAULTS };
