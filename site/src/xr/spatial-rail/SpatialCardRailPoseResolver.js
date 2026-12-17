import * as THREE from "three";

// PASS69.431 — compact Spatial Arc Rail geometry authority.
// The search/navigation rail keeps card centers on one shallow curved track while
// decoupling card orientation from track curvature. This is intentionally not a
// carousel: neighboring landscape cards remain almost front-facing and the rail
// gets wider by radius before it is allowed to wrap aggressively around the user.

export const SPATIAL_CARD_RAIL_SECTION_CURVATURE = Object.freeze({
    default: 0.52,
    projects: 0.64,
});

export const SPATIAL_CARD_RAIL_TRACK_PROFILE = Object.freeze({
    neighborGapMeters: 0.018,
    maxYawSpanRadians: 1.34,
    curvature: SPATIAL_CARD_RAIL_SECTION_CURVATURE.default,
    orientationStrength: 0.12,
    presentationScale: 0.66,
    bendDirection: "shallow-screen-arc",
});

export function resolveSpatialCardRailSectionCurvature(options = {}) {
    return options.projectsOnly === true
        ? SPATIAL_CARD_RAIL_SECTION_CURVATURE.projects
        : SPATIAL_CARD_RAIL_SECTION_CURVATURE.default;
}

// Compatibility export retained for diagnostics/older validators. PASS69.428
// generalizes the count-aware fit rule to every Spatial section rather than
// encoding Projects as a separate geometry language.
export const SPATIAL_CARD_RAIL_PROJECTS_PROFILE = Object.freeze({
    minimumExpandedCardCount: 5,
    desiredCardGapMeters: SPATIAL_CARD_RAIL_TRACK_PROFILE.neighborGapMeters,
    maxYawSpanRadians: SPATIAL_CARD_RAIL_TRACK_PROFILE.maxYawSpanRadians,
    curvature: SPATIAL_CARD_RAIL_SECTION_CURVATURE.projects,
});

const _LOOK_MATRIX = new THREE.Matrix4();
const _Y_AXIS = new THREE.Vector3(0, 1, 0);
const _FLIP_Y = new THREE.Quaternion().setFromAxisAngle(_Y_AXIS, Math.PI);
const _DEFAULT_LOOK_TARGET = new THREE.Vector3(0, 0, 0.82);
const _CURVED_POSITION = new THREE.Vector3();
const _CURVED_QUATERNION = new THREE.Quaternion();
const _FIT_LEFT_POSITION = new THREE.Vector3();
const _FIT_RIGHT_POSITION = new THREE.Vector3();
const _FIT_LEFT_QUATERNION = new THREE.Quaternion();
const _FIT_RIGHT_QUATERNION = new THREE.Quaternion();
const _FIT_CENTER_DELTA = new THREE.Vector3();
const _FIT_DIRECTION = new THREE.Vector3();
const _FIT_LEFT_AXIS = new THREE.Vector3();
const _FIT_RIGHT_AXIS = new THREE.Vector3();
const _LOCAL_X = new THREE.Vector3(1, 0, 0);
const _EMPTY_POSE_OPTIONS = Object.freeze({});

export function resolveSpatialCardRailEnvelopeWidth(style, options = {}) {
    const cardWidth = Math.max(0.0001, Number(style?.cardWidth) || 0.44);
    const outerGap = Math.max(0, Number(style?.outerGap) || 0);
    const outerThickness = Math.max(0, Number(style?.outerThickness) || 0);
    const cardScale = Math.max(0.01, Number.isFinite(Number(options.cardScale))
        ? Number(options.cardScale)
        : SPATIAL_CARD_RAIL_TRACK_PROFILE.presentationScale);
    const shellWidthUnscaled = cardWidth + 2 * (outerGap + outerThickness);
    const shellWidth = shellWidthUnscaled * cardScale;
    const neighborGapMeters = Math.max(
        0,
        Number.isFinite(Number(options.neighborGapMeters))
            ? Number(options.neighborGapMeters)
            : SPATIAL_CARD_RAIL_TRACK_PROFILE.neighborGapMeters,
    );
    return Object.freeze({
        shellWidth,
        shellWidthUnscaled,
        cardScale,
        neighborGapMeters,
        effectiveWidth: shellWidth + neighborGapMeters,
    });
}

function resolveSignedNeighborGap(radius, slotStepRadians, shellWidth, curvature, orientationStrength) {
    const fitGeometry = { radius, curvature, orientationStrength };
    writeSpatialCardRailPoseAtTrackPositionInto(
        _FIT_LEFT_POSITION,
        _FIT_LEFT_QUATERNION,
        -slotStepRadians * 0.5,
        fitGeometry,
    );
    writeSpatialCardRailPoseAtTrackPositionInto(
        _FIT_RIGHT_POSITION,
        _FIT_RIGHT_QUATERNION,
        slotStepRadians * 0.5,
        fitGeometry,
    );
    _FIT_CENTER_DELTA.subVectors(_FIT_RIGHT_POSITION, _FIT_LEFT_POSITION);
    const centerDistance = _FIT_CENTER_DELTA.length();
    if (centerDistance <= 1e-8)
        return -shellWidth;
    _FIT_DIRECTION.copy(_FIT_CENTER_DELTA).multiplyScalar(1 / centerDistance);
    _FIT_LEFT_AXIS.copy(_LOCAL_X).applyQuaternion(_FIT_LEFT_QUATERNION);
    _FIT_RIGHT_AXIS.copy(_LOCAL_X).applyQuaternion(_FIT_RIGHT_QUATERNION);
    const halfWidth = shellWidth * 0.5;
    const leftExtent = Math.abs(_FIT_LEFT_AXIS.dot(_FIT_DIRECTION)) * halfWidth;
    const rightExtent = Math.abs(_FIT_RIGHT_AXIS.dot(_FIT_DIRECTION)) * halfWidth;
    return centerDistance - leftExtent - rightExtent;
}

function resolveRequiredTrackStep(radius, shellWidth, neighborGapMeters, curvature, orientationStrength) {
    let low = 0;
    let high = Math.min(Math.PI - 0.001, Math.max(0.08, 2 * Math.atan((shellWidth + neighborGapMeters) / (2 * radius)) * 1.35));
    while (high < Math.PI - 0.001
        && resolveSignedNeighborGap(radius, high, shellWidth, curvature, orientationStrength) < neighborGapMeters) {
        high = Math.min(Math.PI - 0.001, high * 1.45 + 0.02);
    }
    for (let i = 0; i < 28; i += 1) {
        const mid = (low + high) * 0.5;
        if (resolveSignedNeighborGap(radius, mid, shellWidth, curvature, orientationStrength) >= neighborGapMeters)
            high = mid;
        else
            low = mid;
    }
    return high;
}

export function resolveSpatialCardRailTrackGeometry(style, count, options = {}) {
    const safeCount = Math.max(1, Math.round(Number(count) || 1));
    const radiusBaseline = Math.max(0.0001, Number(style?.railRadius) || 1.34);
    const authoredYawSpanRadians = Math.max(0, Number(style?.railYawSpanRadians) || 1.08);
    const maxYawSpanRadians = Math.max(
        0.0001,
        Number(options.maxYawSpanRadians) || SPATIAL_CARD_RAIL_TRACK_PROFILE.maxYawSpanRadians,
    );
    const envelope = resolveSpatialCardRailEnvelopeWidth(style, options);
    const projectsOnly = options.projectsOnly === true;
    const curvature = THREE.MathUtils.clamp(
        Number.isFinite(Number(options.curvature))
            ? Number(options.curvature)
            : resolveSpatialCardRailSectionCurvature({ projectsOnly }),
        0,
        1,
    );
    const orientationStrength = THREE.MathUtils.clamp(
        Number.isFinite(Number(options.orientationStrength))
            ? Number(options.orientationStrength)
            : SPATIAL_CARD_RAIL_TRACK_PROFILE.orientationStrength,
        0,
        1,
    );

    if (safeCount <= 1) {
        return Object.freeze({
            radius: radiusBaseline,
            yawSpanRadians: 0,
            slotStepRadians: 0,
            authoredYawSpanRadians,
            maxYawSpanRadians,
            curvature,
            orientationStrength,
            bendDirection: SPATIAL_CARD_RAIL_TRACK_PROFILE.bendDirection,
            cardScale: envelope.cardScale,
            cardEnvelopeWidth: envelope.shellWidth,
            cardEnvelopeWidthUnscaled: envelope.shellWidthUnscaled,
            neighborGapMeters: envelope.neighborGapMeters,
            effectiveSlotWidth: envelope.effectiveWidth,
            expanded: false,
            capacityAdjusted: authoredYawSpanRadians !== 0,
            projectsOnly,
            count: safeCount,
        });
    }

    // Slot spacing is solved against the actual compact card envelope and the
    // almost-front-facing orientation produced by the same pose resolver. The
    // finite fit expands radius before exceeding the authored shallow span.
    let radius = radiusBaseline;
    let slotStepRadians = resolveRequiredTrackStep(
        radius,
        envelope.shellWidth,
        envelope.neighborGapMeters,
        curvature,
        orientationStrength,
    );
    let yawSpanRadians = slotStepRadians * (safeCount - 1);

    if (yawSpanRadians > maxYawSpanRadians) {
        const maxStep = maxYawSpanRadians / Math.max(1, safeCount - 1);
        let lowRadius = radiusBaseline;
        let highRadius = radiusBaseline;
        while (resolveSignedNeighborGap(highRadius, maxStep, envelope.shellWidth, curvature, orientationStrength) < envelope.neighborGapMeters)
            highRadius *= 1.5;
        for (let i = 0; i < 28; i += 1) {
            const midRadius = (lowRadius + highRadius) * 0.5;
            if (resolveSignedNeighborGap(midRadius, maxStep, envelope.shellWidth, curvature, orientationStrength) >= envelope.neighborGapMeters)
                highRadius = midRadius;
            else
                lowRadius = midRadius;
        }
        radius = Math.max(radiusBaseline, highRadius);
        slotStepRadians = resolveRequiredTrackStep(radius, envelope.shellWidth, envelope.neighborGapMeters, curvature, orientationStrength);
        yawSpanRadians = Math.min(maxYawSpanRadians, slotStepRadians * (safeCount - 1));
    }

    return Object.freeze({
        radius,
        yawSpanRadians,
        slotStepRadians,
        authoredYawSpanRadians,
        maxYawSpanRadians,
        curvature,
        orientationStrength,
        bendDirection: SPATIAL_CARD_RAIL_TRACK_PROFILE.bendDirection,
        cardScale: envelope.cardScale,
        cardEnvelopeWidth: envelope.shellWidth,
        cardEnvelopeWidthUnscaled: envelope.shellWidthUnscaled,
        neighborGapMeters: envelope.neighborGapMeters,
        effectiveSlotWidth: envelope.effectiveWidth,
        expanded: radius > radiusBaseline + 1e-6 || yawSpanRadians > authoredYawSpanRadians + 1e-6,
        capacityAdjusted: Math.abs(yawSpanRadians - authoredYawSpanRadians) > 1e-6 || radius > radiusBaseline + 1e-6,
        projectsOnly,
        count: safeCount,
    });
}

// Compatibility name retained; all callers now receive Arc Track geometry.
export function resolveSpatialCardRailGeometry(style, count, options = {}) {
    return resolveSpatialCardRailTrackGeometry(style, count, options);
}

export function resolveSpatialCardRailTrackPositionForOrdinal(ordinal, count, geometry) {
    const safeCount = Math.max(1, Math.round(Number(count) || 1));
    if (safeCount <= 1)
        return 0;
    const slotStepRadians = Number(geometry?.slotStepRadians)
        || (Number(geometry?.yawSpanRadians) || 0) / Math.max(1, safeCount - 1);
    const yawSpanRadians = slotStepRadians * Math.max(1, safeCount - 1);
    const safeOrdinal = THREE.MathUtils.clamp(Number(ordinal) || 0, 0, safeCount - 1);
    return -yawSpanRadians * 0.5 + slotStepRadians * safeOrdinal;
}

export function resolveSpatialCardRailAngleForOrdinal(ordinal, count, geometry) {
    return resolveSpatialCardRailTrackPositionForOrdinal(ordinal, count, geometry);
}

// PASS69.437 exposes the exact PASS69.431 master-track position formula as a
// reusable writer. Card center placement and card-surface conformance therefore
// consume one geometric authority rather than duplicating curve math.
export function writeSpatialCardRailTrackPointInto(outPosition, trackPosition, geometry, options = _EMPTY_POSE_OPTIONS) {
    const radius = Math.max(0.0001, Number(geometry?.radius) || 1.34);
    const safeTrackPosition = Number(trackPosition) || 0;
    const curvature = THREE.MathUtils.clamp(
        Number.isFinite(Number(options.curvature)) ? Number(options.curvature) : Number(geometry?.curvature ?? 1),
        0,
        1,
    );
    const curvedX = Math.sin(safeTrackPosition) * radius;
    const curvedZ = -Math.cos(safeTrackPosition) * radius + radius;
    const flatX = safeTrackPosition * radius;
    outPosition.set(
        THREE.MathUtils.lerp(flatX, curvedX, curvature),
        Number(options.y) || 0,
        curvedZ * curvature + (Number(options.depthOffset) || 0),
    );
    return safeTrackPosition;
}

// PASS69.433 hot-path writer. PASS69.437 keeps the same positional formula but
// allows callers to set orientationStrength=0 so Rail curvature is expressed by
// the card mesh surface rather than Y-axis toe-in. Fit diagnostics retain the
// original profile strength and therefore preserve PASS69.436 card-center layout.
export function writeSpatialCardRailPoseAtTrackPositionInto(outPosition, outQuaternion, trackPosition, geometry, options = _EMPTY_POSE_OPTIONS) {
    const radius = Math.max(0.0001, Number(geometry?.radius) || 1.34);
    const safeTrackPosition = writeSpatialCardRailTrackPointInto(outPosition, trackPosition, geometry, options);
    const curvature = THREE.MathUtils.clamp(
        Number.isFinite(Number(options.curvature)) ? Number(options.curvature) : Number(geometry?.curvature ?? 1),
        0,
        1,
    );
    const curvedX = Math.sin(safeTrackPosition) * radius;
    const curvedZ = -Math.cos(safeTrackPosition) * radius + radius;

    _CURVED_POSITION.set(curvedX, Number(options.y) || 0, curvedZ);
    const lookTarget = options.lookTarget?.isVector3 ? options.lookTarget : _DEFAULT_LOOK_TARGET;
    _LOOK_MATRIX.lookAt(_CURVED_POSITION, lookTarget, _Y_AXIS);
    _CURVED_QUATERNION.setFromRotationMatrix(_LOOK_MATRIX).multiply(_FLIP_Y);
    const orientationStrength = THREE.MathUtils.clamp(
        Number.isFinite(Number(options.orientationStrength))
            ? Number(options.orientationStrength)
            : Number(geometry?.orientationStrength ?? SPATIAL_CARD_RAIL_TRACK_PROFILE.orientationStrength),
        0,
        1,
    );
    outQuaternion.identity().slerp(_CURVED_QUATERNION, orientationStrength * curvature);
    return safeTrackPosition;
}

// Compatibility API retained for diagnostics / callers that consume the result
// descriptor. Performance-sensitive callers use the writer above.
export function resolveSpatialCardRailPoseAtTrackPositionInto(outPosition, outQuaternion, trackPosition, geometry, options = _EMPTY_POSE_OPTIONS) {
    const safeTrackPosition = writeSpatialCardRailPoseAtTrackPositionInto(
        outPosition,
        outQuaternion,
        trackPosition,
        geometry,
        options,
    );
    return {
        position: outPosition,
        quaternion: outQuaternion,
        trackPosition: safeTrackPosition,
        angle: safeTrackPosition,
    };
}

export function resolveSpatialCardRailPoseAtAngleInto(outPosition, outQuaternion, angle, geometry, options = {}) {
    return resolveSpatialCardRailPoseAtTrackPositionInto(outPosition, outQuaternion, angle, geometry, options);
}

export function resolveSpatialCardRailSlotPoseInto(outPosition, outQuaternion, ordinal, count, geometry, options = {}) {
    const trackPosition = resolveSpatialCardRailTrackPositionForOrdinal(ordinal, count, geometry);
    return resolveSpatialCardRailPoseAtTrackPositionInto(outPosition, outQuaternion, trackPosition, geometry, options);
}
