export const SPATIAL_KEYBOARD_THEME = Object.freeze({
    LIGHT: "light",
    DARK: "dark",
});

// PASS69.420 — visual acceptance palette derived from the approved mockups.
// Numeric key/deck colors support a finite light<->dark interpolation without
// creating a second keyboard or any idle update obligation.
export const SPATIAL_KEYBOARD_THEMES = Object.freeze({
    light: Object.freeze({
        keyFill: 0xf5f6f8,
        keyHover: 0xffffff,
        keyPressed: 0xdff7ff,
        keyEdgeIdle: 0x65c7e6,
        keyEdgeHover: 0x48e4ff,
        keyEdgePressed: 0xbdf8ff,
        textColor: 0x080808,
        interactionTextColor: 0x082a46,
        deckFill: 0xf7f8fa,
        deckEdge: 0x69d8f5,
        deckEmissive: 0x123845,
        deckOpacity: 0.965,
        glowOpacity: 0.34,
        searchFill: "rgba(248,250,252,0.985)",
        searchStroke: "rgba(147,231,255,0.92)",
        searchText: "#303944",
        searchPlaceholder: "#657581",
        searchCornerRadiusPx: 48,
        moonEmphasis: 1.0,
        sunEmphasis: 0.30,
    }),
    dark: Object.freeze({
        keyFill: 0x151b21,
        keyHover: 0x22313a,
        keyPressed: 0x163a48,
        keyEdgeIdle: 0x145069,
        keyEdgeHover: 0x3de0ff,
        keyEdgePressed: 0xb8f7ff,
        textColor: 0xf1f5f7,
        interactionTextColor: 0xffffff,
        deckFill: 0x0d151b,
        deckEdge: 0x23cceb,
        deckEmissive: 0x052b38,
        deckOpacity: 0.955,
        glowOpacity: 0.30,
        searchFill: "rgba(11,20,28,0.955)",
        searchStroke: "rgba(55,216,255,0.95)",
        searchText: "#f3f8fa",
        searchPlaceholder: "#9aaeba",
        searchCornerRadiusPx: 68,
        moonEmphasis: 0.30,
        sunEmphasis: 1.0,
    }),
});
