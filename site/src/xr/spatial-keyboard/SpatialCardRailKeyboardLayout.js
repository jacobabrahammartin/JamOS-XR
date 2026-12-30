export const SPATIAL_KEYBOARD_LAYER = Object.freeze({
    LETTERS: "letters",
    SYMBOLS: "symbols",
});

export const SPATIAL_KEYBOARD_SHIFT = Object.freeze({
    OFF: "off",
    ARMED: "armed",
});

export const SPATIAL_KEYBOARD_MAX_KEYS = 56;

// PASS69.420 — authored headset-targeted fidelity constants.
// These are intentionally static/low-cost: no ergonomic value is sampled or
// recomputed per frame. Runtime animation only consumes them while a finite
// transition owns the dedicated spatial-keyboard presenter lane.
export const SPATIAL_KEYBOARD_METRICS = Object.freeze({
    keyUnit: 0.088,
    keyHeight: 0.070,
    keyDepth: 0.026,
    keyGap: 0.010,
    rowGap: 0.011,
    curveRadius: 1.72,
    keyboardPitchRadians: (-65 * Math.PI) / 180,
    keyHoverLift: 0.0045,
    keyPressDepth: 0.0060,
    hitPaddingX: 0.014,
    hitPaddingY: 0.010,

    // Approved vertical hierarchy: search field -> Spatial Card Rail ->
    // moon/sun control -> full human-scale convex keyboard.
    keyboardFinalY: -0.520,
    keyboardFinalZ: 0.300,
    keyboardSpawnY: -1.420,
    keyboardSpawnZ: -2.350,
    searchY: 0.285,
    searchZ: 0.018,
    themeY: -0.300,
    themeZ: 0.128,

    searchWidth: 0.900,
    searchHeight: 0.122,
    searchFieldInteractionPriority: 940,
    searchMicInteractionPriority: 955,
    searchClearInteractionPriority: 960,
    keyboardCloseInteractionPriority: 965,
    themePlateWidth: 0.162,
    themePlateHeight: 0.074,
    themeControlSpacing: 0.052,
    themeIconScale: 0.88,

    deckWidth: 1.310,
    deckHeight: 0.455,
    deckCornerRadius: 0.052,
    deckBackZ: -0.020,
    deckEdgeZ: -0.016,

    emergenceSeconds: 0.86,
    dismissSeconds: 0.52,
    themeTransitionSeconds: 0.22,
    curveTransitionSeconds: 0.32,
    emergenceCurveStart: 0.16,
    emergenceCurveEnd: 0.92,
    emergenceOpacityStart: 0.06,
    emergenceOpacityEnd: 0.54,

    keyHapticIntensity: 0.24,
    keyHapticDurationMs: 24,
    themeHapticIntensity: 0.18,
    themeHapticDurationMs: 20,
    clearHapticIntensity: 0.16,
    clearHapticDurationMs: 18,
    closeHapticIntensity: 0.18,
    closeHapticDurationMs: 24,
    // PASS69.424 voice control/recognition semantic haptics. All pulses are
    // event-owned; there is no waveform or periodic haptic sampling.
    voicePressHapticIntensity: 0.12,
    voicePressHapticDurationMs: 14,
    voiceListeningHapticIntensity: 0.20,
    voiceListeningHapticDurationMs: 24,
    voiceFinalHapticIntensity: 0.28,
    voiceFinalHapticDurationMs: 34,
    voiceCancelHapticIntensity: 0.10,
    voiceCancelHapticDurationMs: 12,
    voiceErrorHapticIntensity: 0.22,
    voiceErrorHapticDurationMs: 40,
    searchMicHitWidth: 0.108,
    searchMicHitHeight: 0.112,
});

function letters(text) {
    return text.split("").map((letter) => ({
        id: `letter-${letter.toLowerCase()}`,
        label: letter.toLowerCase(),
        output: letter.toLowerCase(),
        width: 1,
        letter: true,
    }));
}

const LETTER_ROWS_BASE = Object.freeze([
    Object.freeze([
        ..."1234567890".split("").map((value) => ({ id: `number-${value}`, label: value, output: value, width: 1 })),
        { id: "minus", label: "-", output: "-", width: 1 },
        { id: "equal", label: "=", output: "=", width: 1 },
        { id: "backspace", label: "⌫", command: "backspace", width: 1.55 },
    ]),
    Object.freeze([
        ...letters("QWERTYUIOP"),
        { id: "left-bracket", label: "[", output: "[", width: 1 },
        { id: "right-bracket", label: "]", output: "]", width: 1 },
        { id: "backslash", label: "\\", output: "\\", width: 1 },
    ]),
    Object.freeze([
        ...letters("ASDFGHJKL"),
        { id: "semicolon", label: ";", output: ";", width: 1 },
        { id: "apostrophe", label: "'", output: "'", width: 1 },
        { id: "enter", label: "Enter", command: "enter", width: 1.72 },
    ]),
    Object.freeze([
        { id: "shift-left", label: "⇧", command: "shift", width: 1.42 },
        ...letters("ZXCVBNM"),
        { id: "comma", label: ",", output: ",", width: 1 },
        { id: "period", label: ".", output: ".", width: 1 },
        { id: "slash", label: "/", output: "/", width: 1 },
        { id: "shift-right", label: "⇧", command: "shift", width: 1.42 },
    ]),
    Object.freeze([
        { id: "symbols", label: "?123", command: "layer", width: 1.35 },
        { id: "bottom-comma", label: ",", output: ",", width: 1.0 },
        { id: "space", label: "Space", command: "space", width: 5.10 },
        { id: "bottom-period", label: ".", output: ".", width: 1.0 },
        { id: "at", label: "@", output: "@", width: 1.05 },
        { id: "curve", label: "⌨", command: "curve", width: 1.18 },
    ]),
]);

const SYMBOL_ROWS_BASE = Object.freeze([
    Object.freeze([
        ..."1234567890".split("").map((value) => ({ id: `number-${value}`, label: value, output: value, width: 1 })),
        { id: "minus", label: "-", output: "-", width: 1 },
        { id: "backspace", label: "⌫", command: "backspace", width: 1.55 },
    ]),
    Object.freeze([
        ...["!", "@", "#", "$", "%", "^", "&", "*", "(", ")", "[", "]"].map((value, index) => ({ id: `symbol-row1-${index}`, label: value, output: value, width: 1 })),
    ]),
    Object.freeze([
        ...["+", "=", "_", "-", ":", ";", "\"", "'", "{", "}"].map((value, index) => ({ id: `symbol-row2-${index}`, label: value, output: value, width: 1 })),
        { id: "enter", label: "Enter", command: "enter", width: 1.72 },
    ]),
    Object.freeze([
        ...["<", ">", "?", "/", "\\", "|", "~", "`", ",", "."].map((value, index) => ({ id: `symbol-row3-${index}`, label: value, output: value, width: 1 })),
    ]),
    Object.freeze([
        { id: "letters", label: "ABC", command: "layer", width: 1.35 },
        { id: "bottom-comma", label: ",", output: ",", width: 1.0 },
        { id: "space", label: "Space", command: "space", width: 5.10 },
        { id: "bottom-period", label: ".", output: ".", width: 1.0 },
        { id: "at", label: "@", output: "@", width: 1.05 },
        { id: "curve", label: "⌨", command: "curve", width: 1.18 },
    ]),
]);

export function getSpatialCardRailKeyboardRows(layer = SPATIAL_KEYBOARD_LAYER.LETTERS, shift = SPATIAL_KEYBOARD_SHIFT.OFF) {
    const rows = layer === SPATIAL_KEYBOARD_LAYER.SYMBOLS ? SYMBOL_ROWS_BASE : LETTER_ROWS_BASE;
    if (layer !== SPATIAL_KEYBOARD_LAYER.LETTERS || shift !== SPATIAL_KEYBOARD_SHIFT.ARMED)
        return rows;
    return rows.map((row) => row.map((key) => key.letter ? { ...key, label: key.label.toUpperCase() } : key));
}
