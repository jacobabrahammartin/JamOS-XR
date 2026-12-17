import * as THREE from "three";

export const SPATIAL_KEYBOARD_CURVE_MODE = Object.freeze({
    FLAT: "flat",
    CONVEX: "convex",
    CONCAVE: "concave",
});

const Y_AXIS = new THREE.Vector3(0, 1, 0);

export function curveTargetForMode(mode) {
    return mode === SPATIAL_KEYBOARD_CURVE_MODE.FLAT ? 0 : 1;
}

export function resolveSpatialKeyboardArcPose({
    linearX,
    baseY,
    zBias = 0,
    curvature = 1,
    radius = 2.35,
    mode = SPATIAL_KEYBOARD_CURVE_MODE.CONVEX,
    outPosition,
    outQuaternion,
}) {
    const safeRadius = Math.max(0.0001, Number(radius) || 2.35);
    const t = THREE.MathUtils.clamp(Number(curvature) || 0, 0, 1);
    const angle = linearX / safeRadius;
    const arcX = safeRadius * Math.sin(angle);
    // +Z is toward the viewer in the rail-local convention used by JamOS XR.
    // Convex therefore places the middle closest and lets the outer keys recede.
    const depthSign = mode === SPATIAL_KEYBOARD_CURVE_MODE.CONCAVE ? 1 : -1;
    const arcZ = depthSign * safeRadius * (1 - Math.cos(angle));
    outPosition.set(
        THREE.MathUtils.lerp(linearX, arcX, t),
        baseY,
        THREE.MathUtils.lerp(0, arcZ, t) + zBias,
    );
    const yaw = -depthSign * angle * t;
    outQuaternion.setFromAxisAngle(Y_AXIS, yaw);
    return { angle, yaw };
}
