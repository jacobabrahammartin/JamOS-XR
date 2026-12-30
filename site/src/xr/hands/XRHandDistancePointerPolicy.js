// Qualified distance-pointer policy. General pointing is available on demand;
// both hands start retracted. Optional gesture lanes have independent XR controls.
//
// Hand surface touch, grab, Rail/Grid smack gestures, bilateral Back, forward
// spotlight push and per-hand visibility gestures are NOT distance-ray features
// and remain available. Controller rays remain owned by XRInputRaycaster.
//
// Controller acquisition and visibility reservations still retract the hand ray.
export const XR_HAND_DISTANCE_POINTER_POLICY = Object.freeze({
    enabled: true,
    generalRayEnabled: true,
    pinchTelekinesisRayEnabled: false,
    indexRingRayEnabled: true,
    aboutArcDistanceRayEnabled: false,
    reason: "qualified-ring-general-ray; optional-gesture-lanes-explicit",
});

export function isXRHandDistancePointerEnabled() {
    return XR_HAND_DISTANCE_POINTER_POLICY.enabled === true;
}
