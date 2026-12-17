// Immersive-XR rail spacing contract. Card scale is independently authored
// at 1.0; spacing remains adjustable through the XR Developer Panel.
export const XR_IMMERSIVE_RAIL_SPACING_BASELINE = 3.60;
export const XR_IMMERSIVE_RAIL_SPACING_MIN = 3.10;
export const XR_IMMERSIVE_RAIL_SPACING_MAX = 7.50;
export const XR_IMMERSIVE_RAIL_SPACING_STEP = 0.20;
// PASS69.199 — headset-corrected immersive Grid Mode center-to-center gaps.
// With three columns, the X stride remains deterministic at -7.18, 0, +7.18.
// The corrected Y stride is 5.22 per row. Developer Panel +/- controls retain
// the existing 0.10 adjustment step around these baselines.
export const XR_IMMERSIVE_GRID_GAP_X_BASELINE = 7.18;
export const XR_IMMERSIVE_GRID_GAP_Y_BASELINE = 5.22;
const DEFAULT_DELTA = {
    railScale: 0.025,
    railSpacing: XR_IMMERSIVE_RAIL_SPACING_STEP,
    gridScale: 0.025,
    gridGapX: 0.1,
    gridGapY: 0.1,
};
function clampFinite(value, fallback) {
    return Number.isFinite(value) ? value : fallback;
}
function mergeSnapshot(base, partial) {
    return {
        railScale: clampFinite(partial?.railScale ?? base.railScale, base.railScale),
        railSpacing: clampFinite(partial?.railSpacing ?? base.railSpacing, base.railSpacing),
        gridScale: clampFinite(partial?.gridScale ?? base.gridScale, base.gridScale),
        gridGapX: clampFinite(partial?.gridGapX ?? base.gridGapX, base.gridGapX),
        gridGapY: clampFinite(partial?.gridGapY ?? base.gridGapY, base.gridGapY),
    };
}
function normalizeProfileSnapshot(profile, snapshot) {
    if (profile !== 'immersiveXR')
        return snapshot;
    return {
        ...snapshot,
        railSpacing: Math.min(XR_IMMERSIVE_RAIL_SPACING_MAX, Math.max(XR_IMMERSIVE_RAIL_SPACING_MIN, snapshot.railSpacing)),
    };
}
export class XRLayoutRuntime {
    base;
    defaults;
    state;
    onDidChange;
    currentContext = {
        isImmersiveXR: false,
        isXRBrowserWeb: false,
    };
    constructor(options) {
        this.base = mergeSnapshot(options.base);
        this.defaults = {
            xrBrowserWeb: mergeSnapshot(this.base, options.xrBrowserWeb),
            immersiveXR: normalizeProfileSnapshot('immersiveXR', mergeSnapshot(this.base, options.immersiveXR)),
        };
        this.state = {
            xrBrowserWeb: { ...this.defaults.xrBrowserWeb },
            immersiveXR: { ...this.defaults.immersiveXR },
        };
        this.onDidChange = options.onDidChange;
    }
    getBaseSnapshot() {
        return { ...this.base };
    }
    getProfileSnapshot(profile) {
        return { ...this.state[profile] };
    }
    getAllProfiles() {
        return {
            xrBrowserWeb: { ...this.state.xrBrowserWeb },
            immersiveXR: { ...this.state.immersiveXR },
        };
    }
    setContext(context) {
        const nextContext = {
            isImmersiveXR: !!context.isImmersiveXR,
            isXRBrowserWeb: !!context.isXRBrowserWeb,
        };
        if (nextContext.isImmersiveXR === this.currentContext.isImmersiveXR &&
            nextContext.isXRBrowserWeb === this.currentContext.isXRBrowserWeb) {
            return this.resolve(this.currentContext);
        }
        this.currentContext = nextContext;
        return this.emitChange();
    }
    getContext() {
        return { ...this.currentContext };
    }
    resolve(context = this.currentContext) {
        const isImmersiveXR = !!context.isImmersiveXR;
        const isXRBrowserWeb = !!context.isXRBrowserWeb && !isImmersiveXR;
        if (isImmersiveXR) {
            return {
                ...this.state.immersiveXR,
                profile: 'immersiveXR',
                source: 'immersiveXR',
                isImmersiveXR: true,
                isXRBrowserWeb: false,
            };
        }
        if (isXRBrowserWeb) {
            return {
                ...this.state.xrBrowserWeb,
                profile: 'xrBrowserWeb',
                source: 'xrBrowserWeb',
                isImmersiveXR: false,
                isXRBrowserWeb: true,
            };
        }
        return {
            ...this.base,
            profile: 'base',
            source: 'base',
            isImmersiveXR: false,
            isXRBrowserWeb: false,
        };
    }
    patchProfile(profile, patch) {
        this.state[profile] = normalizeProfileSnapshot(profile, mergeSnapshot(this.state[profile], patch));
        return this.emitChange();
    }
    adjustProfile(profile, key, direction, magnitude) {
        const delta = (magnitude ?? DEFAULT_DELTA[key]) * direction;
        const next = clampFinite(this.state[profile][key] + delta, this.state[profile][key]);
        this.state[profile] = normalizeProfileSnapshot(profile, {
            ...this.state[profile],
            [key]: next,
        });
        return this.emitChange();
    }
    resetProfile(profile) {
        this.state[profile] = { ...this.defaults[profile] };
        return this.emitChange();
    }
    resetAll() {
        this.state.xrBrowserWeb = { ...this.defaults.xrBrowserWeb };
        this.state.immersiveXR = { ...this.defaults.immersiveXR };
        return this.emitChange();
    }
    getActiveProfileKey(context = this.currentContext) {
        if (context.isImmersiveXR)
            return 'immersiveXR';
        if (context.isXRBrowserWeb)
            return 'xrBrowserWeb';
        return null;
    }
    patchActiveProfile(patch, context = this.currentContext) {
        const profile = this.getActiveProfileKey(context);
        if (!profile)
            return this.emitChange();
        return this.patchProfile(profile, patch);
    }
    adjustActiveProfile(key, direction, magnitude, context = this.currentContext) {
        const profile = this.getActiveProfileKey(context);
        if (!profile)
            return this.emitChange();
        return this.adjustProfile(profile, key, direction, magnitude);
    }
    resetActiveProfile(context = this.currentContext) {
        const profile = this.getActiveProfileKey(context);
        if (!profile)
            return this.emitChange();
        return this.resetProfile(profile);
    }
    createCommandFacade(contextProvider = () => this.currentContext) {
        return {
            adjustRailScale: (direction, magnitude) => this.adjustActiveProfile('railScale', direction, magnitude, contextProvider()),
            adjustRailSpacing: (direction, magnitude) => this.adjustActiveProfile('railSpacing', direction, magnitude, contextProvider()),
            adjustGridScale: (direction, magnitude) => this.adjustActiveProfile('gridScale', direction, magnitude, contextProvider()),
            adjustGridGapX: (direction, magnitude) => this.adjustActiveProfile('gridGapX', direction, magnitude, contextProvider()),
            adjustGridGapY: (direction, magnitude) => this.adjustActiveProfile('gridGapY', direction, magnitude, contextProvider()),
            resetLayout: () => this.resetActiveProfile(contextProvider()),
            resolve: () => this.resolve(contextProvider()),
        };
    }
    emitChange() {
        const resolved = this.resolve(this.currentContext);
        this.onDidChange?.(resolved);
        return resolved;
    }
}
