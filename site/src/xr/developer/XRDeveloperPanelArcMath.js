const MIN_ARC_RADIUS = 1e-4;

function clamp01(value) {
    const finite = Number.isFinite(value) ? Number(value) : 0;
    return Math.max(0, Math.min(1, finite));
}

/**
 * Dedicated circular-arc primitive for the XR developer-panel choreographer.
 *
 * It preserves the proven distance/radius relationship already used by the
 * product's arc presentation, but it deliberately owns a separate interface
 * and lifecycle for this hinge-only use case.
 */
export function resolveDeveloperHorizontalArcAngle(linearDistance, radius) {
    const safeRadius = Math.max(MIN_ARC_RADIUS, Math.abs(Number(radius) || 0));
    return (Number(linearDistance) || 0) / safeRadius;
}

/**
 * Signed center distance drives symmetric absolute panel yaw for the inverted
 * developer-panel arc:
 *   left  distance < 0 => positive Y rotation
 *   right distance > 0 => negative Y rotation
 *
 * The hinge hierarchy converts these absolute panel tangents into local hinge
 * deltas, so the actual chain position follows from forward kinematics rather
 * than from per-frame curve-position writes.
 */
export function resolveDeveloperInvertedArcPanelYaw(signedDistanceFromApexCenter, radius, curvature = 1) {
    return -resolveDeveloperHorizontalArcAngle(signedDistanceFromApexCenter, radius) * clamp01(curvature);
}
