const TAU = Math.PI * 2;
const HALF_PI = Math.PI * 0.5;

export const XR_WRIST_CARDINAL_ORDER = Object.freeze(['north', 'east', 'south', 'west']);

export const XR_WRIST_QUADRANT = Object.freeze({
    SE: 'SE',
    NE: 'NE',
    NW: 'NW',
    SW: 'SW',
});

export const DEFAULT_XR_WRIST_GEOMETRY_PROFILE = Object.freeze({
    centerlineRadius: 0.050,
    presenterRadialThickness: 0.008,
    bandAxialWidth: 0.024,
    crossSectionExponent: 4.2,
    circumferenceColumns: 128,
    profileRows: 24,
    skinRadialBias: 0.0008,
    wristCenterAxialOffset: -0.014,
    pillLength: 0.046,
    pillWidth: 0.020,
    pillLongitudinalColumns: 24,
    pillWidthRows: 4,
    pillRadialGap: 0.0014,
    buttonVisualWidth: 0.0145,
    buttonPairOffset: 0.0102,
    buttonSurfaceBias: 0.0010,
    dividerWidth: 0.016,
    dividerHeight: 0.00075,
});

function finitePositive(value, label) {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0)
        throw new RangeError(`[XRWristGeometryAuthority] ${label} must be > 0.`);
    return n;
}

function integerPositive(value, label) {
    const n = Number(value);
    if (!Number.isInteger(n) || n <= 0)
        throw new RangeError(`[XRWristGeometryAuthority] ${label} must be a positive integer.`);
    return n;
}

function normalizeProfile(input = DEFAULT_XR_WRIST_GEOMETRY_PROFILE) {
    const p = { ...DEFAULT_XR_WRIST_GEOMETRY_PROFILE, ...(input ?? {}) };
    const circumferenceColumns = integerPositive(p.circumferenceColumns, 'circumferenceColumns');
    if ((circumferenceColumns % 4) !== 0)
        throw new RangeError('[XRWristGeometryAuthority] circumferenceColumns must divide evenly into four quadrants.');
    const profileRows = integerPositive(p.profileRows, 'profileRows');
    if ((profileRows % 4) !== 0)
        throw new RangeError('[XRWristGeometryAuthority] profileRows must divide evenly into four profile quadrants.');
    const pillLongitudinalColumns = integerPositive(p.pillLongitudinalColumns, 'pillLongitudinalColumns');
    if ((pillLongitudinalColumns % 2) !== 0)
        throw new RangeError('[XRWristGeometryAuthority] pillLongitudinalColumns must be even for center-out reveal symmetry.');
    return Object.freeze({
        centerlineRadius: finitePositive(p.centerlineRadius, 'centerlineRadius'),
        presenterRadialThickness: finitePositive(p.presenterRadialThickness, 'presenterRadialThickness'),
        bandAxialWidth: finitePositive(p.bandAxialWidth, 'bandAxialWidth'),
        crossSectionExponent: finitePositive(p.crossSectionExponent, 'crossSectionExponent'),
        circumferenceColumns,
        profileRows,
        skinRadialBias: finitePositive(p.skinRadialBias, 'skinRadialBias'),
        wristCenterAxialOffset: Number(p.wristCenterAxialOffset) || 0,
        pillLength: finitePositive(p.pillLength, 'pillLength'),
        pillWidth: finitePositive(p.pillWidth, 'pillWidth'),
        pillLongitudinalColumns,
        pillWidthRows: integerPositive(p.pillWidthRows, 'pillWidthRows'),
        pillRadialGap: finitePositive(p.pillRadialGap, 'pillRadialGap'),
        buttonVisualWidth: finitePositive(p.buttonVisualWidth, 'buttonVisualWidth'),
        buttonPairOffset: finitePositive(p.buttonPairOffset, 'buttonPairOffset'),
        buttonSurfaceBias: finitePositive(p.buttonSurfaceBias, 'buttonSurfaceBias'),
        dividerWidth: finitePositive(p.dividerWidth, 'dividerWidth'),
        dividerHeight: finitePositive(p.dividerHeight, 'dividerHeight'),
    });
}

function cardinalRecord(name, angle, centerRadius) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return Object.freeze({
        name,
        angle,
        position: Object.freeze([c * centerRadius, s * centerRadius, 0]),
        radial: Object.freeze([c, s, 0]),
        tangent: Object.freeze([-s, c, 0]),
        forearm: Object.freeze([0, 0, 1]),
    });
}

function resolveSnapshot(profile, revision) {
    const radialHalf = profile.presenterRadialThickness * 0.5;
    const axialHalf = profile.bandAxialWidth * 0.5;
    const outerRadius = profile.centerlineRadius + radialHalf;
    const innerRadius = profile.centerlineRadius - radialHalf;
    const pillCenterRadius = outerRadius + profile.pillRadialGap;
    const quadrantColumns = profile.circumferenceColumns / 4;
    const hemisphereColumns = profile.circumferenceColumns / 2;
    const cardinals = Object.freeze({
        north: cardinalRecord('north', HALF_PI, pillCenterRadius),
        east: cardinalRecord('east', 0, pillCenterRadius),
        south: cardinalRecord('south', -HALF_PI, pillCenterRadius),
        west: cardinalRecord('west', Math.PI, pillCenterRadius),
    });
    return Object.freeze({
        revision,
        profile,
        diameter: profile.centerlineRadius * 2,
        outerDiameter: outerRadius * 2,
        innerDiameter: innerRadius * 2,
        circumference: TAU * profile.centerlineRadius,
        radialHalf,
        axialHalf,
        outerRadius,
        innerRadius,
        pillCenterRadius,
        quadrantColumns,
        hemisphereColumns,
        logicalQuadCells: profile.circumferenceColumns * profile.profileRows,
        bottomStartAngle: -HALF_PI,
        topMeetAngle: HALF_PI,
        cardinals,
        quadrantRanges: Object.freeze({
            SE: Object.freeze([0, quadrantColumns - 1]),
            NE: Object.freeze([quadrantColumns, quadrantColumns * 2 - 1]),
            NW: Object.freeze([quadrantColumns * 2, quadrantColumns * 3 - 1]),
            SW: Object.freeze([quadrantColumns * 3, profile.circumferenceColumns - 1]),
        }),
    });
}

export function xrWristQuadrantForColumn(column, snapshot) {
    const c = Number(column);
    const q = snapshot.quadrantColumns;
    if (!Number.isInteger(c) || c < 0 || c >= snapshot.profile.circumferenceColumns)
        throw new RangeError(`[XRWristGeometryAuthority] invalid circumference column ${String(column)}.`);
    if (c < q)
        return XR_WRIST_QUADRANT.SE;
    if (c < q * 2)
        return XR_WRIST_QUADRANT.NE;
    if (c < q * 3)
        return XR_WRIST_QUADRANT.NW;
    return XR_WRIST_QUADRANT.SW;
}

export function xrWristPathAddressForColumn(column, snapshot) {
    const c = Number(column);
    const half = snapshot.hemisphereColumns;
    const centerT = (c + 0.5) / snapshot.profile.circumferenceColumns;
    if (c < half) {
        return Object.freeze({
            hemisphere: 1,
            pathT: (c + 0.5) / half,
            quadrant: xrWristQuadrantForColumn(c, snapshot),
            circumferenceT: centerT,
        });
    }
    return Object.freeze({
        hemisphere: -1,
        pathT: (snapshot.profile.circumferenceColumns - c - 0.5) / half,
        quadrant: xrWristQuadrantForColumn(c, snapshot),
        circumferenceT: centerT,
    });
}

export class XRWristGeometryAuthority {
    constructor(profile = DEFAULT_XR_WRIST_GEOMETRY_PROFILE) {
        this.listeners = new Set();
        this.snapshot = resolveSnapshot(normalizeProfile(profile), 0);
    }

    getSnapshot() {
        return this.snapshot;
    }

    subscribe(listener, emitCurrent = true) {
        if (typeof listener !== 'function')
            throw new TypeError('[XRWristGeometryAuthority] listener must be a function.');
        this.listeners.add(listener);
        if (emitCurrent)
            listener(this.snapshot, null);
        return () => this.listeners.delete(listener);
    }

    setProfile(profile, reason = 'profile-update') {
        const normalized = normalizeProfile(profile);
        const previous = this.snapshot;
        this.snapshot = resolveSnapshot(normalized, previous.revision + 1);
        for (const listener of Array.from(this.listeners)) {
            try {
                listener(this.snapshot, previous, reason);
            }
            catch { }
        }
        return this.snapshot;
    }
}

export const sharedXRWristGeometryAuthority = new XRWristGeometryAuthority();
