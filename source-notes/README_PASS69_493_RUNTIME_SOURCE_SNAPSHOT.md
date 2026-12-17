# JAM OS XR — PASS69.493 Runtime Source Snapshot

Pass: `PASS69.493 — XR Reality Bend Controller-Cursor Origin Calibration + Protected-Space Gate`

Baseline: `PASS69.492 — XR Reality Bend Controller-Cursor Emitter Foundation`

## Scope

This pass hardens the first reusable XR Reality Bend system before expanding it. It remains controller/XR-native-cursor only.

## Key changes

- Calibrated `XRRealityBendRippleEffect` defaults for a more readable clear virtual-matter dimple, crest, echo, and reseal.
- Added `setTuning()` / `getTuning()` to the effect and controller emitter for headset calibration without an XR Settings UI.
- Updated `XRControllerRealityBendEmitter` to prefer the XR-native cursor empty-space point when available, then fall back to controller ray distance.
- Added a per-pointer minimum emit interval so one held trigger cannot spam ripple sources.
- Hardened `XRRealityBendProtectionRegistry` with ancestry marker checks, native-cursor hit blocking, hovered/last-target blocking, and stronger protected-space diagnostics.
- Updated `JamOSXRAdapter` diagnostics and debug API with `window.__JAMOS_XR_REALITY_BEND__.setTuning(patch, reason)`.
- Preserved PASS69.491 Arc Timeline choreography/reseal lock and PASS69.492 no-hands/no-gaze/no-postprocess boundaries.

## Input boundary

Allowed now:

- XR controllers
- controller ray
- XR-native cursor / reticle
- controller select/trigger edge in safe empty XR space

Still not added:

- hand tracking ripple emitter
- pinch ripple emitter
- hand-hover ripple emitter
- gaze/head emitter
- ambient automatic ripples
- full-scene framebuffer refraction/postprocess

## Debug API

```js
window.__JAMOS_XR_REALITY_BEND__?.setEnabled(false, 'debug-test');
window.__JAMOS_XR_REALITY_BEND__?.setEnabled(true, 'debug-test');
window.__JAMOS_XR_REALITY_BEND__?.setTuning({
  radius: 0.82,
  strength: 0.9,
  softness: 0.112,
  anisotropy: 0.42,
  duration: 1.18,
  fallbackDistanceMeters: 2.45
}, 'headset-calibration');
window.__JAMOS_XR_REALITY_BEND__?.getDiagnostics();
```

## Protected boundaries

The emitter remains passive. It observes resolved controller/cursor state and existing hit arrays; it does not own select, squeeze, joystick, route, focus, CardRail, browser, XRWB, or hand input behavior.
