export const BUILD_ID = "xr-tetris-xetris-20260810-21d-xr-baselayer-compatibility";
export const XR_TETRIS_METRICS = Object.freeze({
    columns: 10,
    rows: 20,
    cellPitch: 0.1,
    blockSize: 0.094,
    blockGap: 0.006,
    gridLeft: -0.5,
    gridTop: 1.0,
    blockCenterZ: 0.065,
    assemblyDistance: 1.85,
    minimumAssemblyCenterHeight: 1.2,
    maximumAssemblyCenterHeight: 1.45,
    assemblyEyeOffset: 0.25,
});
export const PIECE_TYPES = ["I", "J", "L", "O", "S", "T", "Z"];
export const GAME_MODES = Object.freeze({
    strict: Object.freeze({
        mode: "strict",
        targetLines: 10,
        label: "STRICT — 10 LINES",
    }),
    endless: Object.freeze({
        mode: "endless",
        targetLines: null,
        label: "ENDLESS",
    }),
});
export const VARIANT_CONFIG = Object.freeze({
    tetris: Object.freeze({
        id: "tetris",
        label: "TETRIS",
        visualFamily: "inverted",
    }),
    xetris: Object.freeze({
        id: "xetris",
        label: "XETRIS",
        visualFamily: "regular",
        maximumHoles: 5,
        targetCells: 200,
    }),
});
export const DEFAULT_GAME_MODE = "strict";
export const DEFAULT_GAMEPLAY_VARIANT = "tetris";
