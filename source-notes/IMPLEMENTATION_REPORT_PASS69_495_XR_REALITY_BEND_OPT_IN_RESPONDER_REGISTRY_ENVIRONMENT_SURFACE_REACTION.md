# PASS69.495 — XR Reality Bend Opt-In Responder Registry + Environment Surface Reaction

## Status
Implemented as a scoped follow-up to PASS69.494.

## Intent
PASS69.495 adds an explicit opt-in responder layer to the reusable XR Reality Bend system. The controller/XR-native-cursor ripple remains the only active emitter, but nearby intentionally registered environment surfaces can now react to the virtual-matter field.

## Added
- `src/xr/reality-bend/XRRealityBendResponderRegistry.js`
  - Explicit responder registration only.
  - No scene-wide discovery.
  - No scene traversal during the frame update.
  - Base material opacity/transparent/color/emissive snapshots are captured at registration time.
  - Responders restore when the field sleeps, is disabled, exits XR, or is disposed.

## Updated
- `src/JamOSXRAdapter.js`
  - Creates `XRRealityBendResponderRegistry`.
  - Adds three explicit safe environment responder surfaces.
  - Registers those surfaces as opt-in reality-bend environment responders.
  - Enables responders only during immersive XR.
  - Clears/restores responders on immersive exit and dispose.
  - Extends `window.__JAMOS_XR_REALITY_BEND__` with `setResponderTuning()` and `collectDiagnostics()`.
- `src/xr/reality-bend/XRControllerRealityBendEmitter.js`
  - Keeps controller/XR-native-cursor-only input scope.
  - Uses XR-native cursor hit point when the target is an explicitly allowed environment responder.
- `src/xr/reality-bend/XRRealityBendProtectionRegistry.js`
  - Adds responder permission helper while preserving protected target rejection.
- `src/xr/reality-bend/XRRealityBendRippleEffect.js`
  - Updates diagnostics/pass identity for the responder-aware pass.

## Preserved boundaries
- No hand ripple emitter.
- No pinch ripple.
- No hand-hover ripple.
- No gaze/head ripple.
- No ambient automatic ripple.
- No global framebuffer/postprocess pipeline.
- No CPU particle simulation.
- No per-ripple mesh creation.
- No scene-wide traversal.
- PASS69.491 Arc Timeline choreography remains intact.
- PASS69.494 carrier readability remains intact.

## Runtime tuning
```js
window.__JAMOS_XR_REALITY_BEND__?.setResponderTuning({
  opacityBias: 0.12,
  scaleBias: 0.018,
  shimmerBias: 0.08,
  maxResponderDistance: 1.18
}, 'headset-responder-calibration');
```

## Diagnostics
```js
window.__JAMOS_XR_REALITY_BEND__?.collectDiagnostics();
```

Expected responder fields:
- `registeredResponders`
- `activeResponders`
- `restoredResponders`
- `skippedProtectedResponders`
- responder tuning values
