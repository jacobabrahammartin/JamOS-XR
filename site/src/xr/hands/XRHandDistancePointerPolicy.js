// PASS69.500 — current production hand-distance-pointer policy.
//
// Hand surface touch, grab, Rail/Grid smack gestures, bilateral Back, forward
// spotlight push and per-hand visibility gestures are NOT distance-ray features
// and remain available. Controller rays remain owned by XRInputRaycaster.
//
// Keep the dormant ring lifecycle/same-side controller forced-retract code intact
// for a future re-enable, but no hand-originated distance ray may participate while
// this policy is disabled.
export const XR_HAND_DISTANCE_POINTER_POLICY = Object.freeze({
    enabled: false,
    generalRayEnabled: false,
    pinchTelekinesisRayEnabled: false,
    indexRingRayEnabled: false,
    aboutArcDistanceRayEnabled: false,
    reason: "pass69.500-hand-distance-rays-dormant",
});

export function isXRHandDistancePointerEnabled() {
    return XR_HAND_DISTANCE_POINTER_POLICY.enabled === true;
}
