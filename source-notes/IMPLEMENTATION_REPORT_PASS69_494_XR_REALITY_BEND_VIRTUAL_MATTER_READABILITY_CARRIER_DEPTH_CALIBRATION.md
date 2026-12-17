# PASS69.494 — XR Reality Bend Virtual-Matter Readability + Carrier Depth Calibration

## Summary
PASS69.494 keeps the reusable XR Reality Bend system controller/XR-native-cursor only and calibrates the visual field so an empty-space controller select reads as clear virtual-matter bending rather than a weak glow, flat selection ring, water ripple, particle burst, or full-scene postprocess.

## Scope kept intact
- No hand ripple emitter.
- No pinch ripple.
- No hand-hover ripple.
- No gaze/head ripple.
- No ambient/automatic emitter.
- No global framebuffer/postprocess pipeline.
- No CardRail, XRWB, browser/mobile, route, or hand pointer rewrite.
- PASS69.491 Arc Timeline choreography remains intact.

## Files updated
- `src/xr/reality-bend/XRRealityBendRippleEffect.js`
- `src/xr/reality-bend/XRControllerRealityBendEmitter.js`
- `src/xr/reality-bend/XRRealityBendProtectionRegistry.js`
- `src/JamOSXRAdapter.js`
- `jamos-deploy-version.json`

## Reality bend visual changes
`XRRealityBendRippleEffect` now uses four preallocated carrier layers per source:

1. `dimple` — compact pressure compression at the origin.
2. `crest` — main expanding anisotropic shell.
3. `echo` — weaker trailing shell.
4. `reseal` — late subtle snap-back carrier.

These carriers are created once per fixed source slot. No new mesh/material is created when a ripple emits.

## New tuning fields
The effect tuning now exposes:

```js
window.__JAMOS_XR_REALITY_BEND__?.setTuning({
  radius: 0.84,
  maxRadius: 0.84,
  strength: 0.92,
  softness: 0.105,
  anisotropy: 0.46,
  duration: 1.2,
  dimpleStrength: 1.08,
  crestStrength: 0.96,
  echoStrength: 0.36,
  resealStrength: 0.28,
  carrierOpacity: 0.42,
  carrierDepthScale: 1.08
}, 'pass69.494-headset-visual-calibration');
```

## Controller/cursor scope
`XRControllerRealityBendEmitter` remains the only active emitter. It tags emitted sources with the depth-calibrated virtual-matter visual profile but still observes controller select edges passively. It does not own select, squeeze, joystick, focus, route state, CardRail, hands, or gaze.

## Protection scope
`XRRealityBendProtectionRegistry` remains the protected-space gate. PASS69.494 does not broaden the registry into scene traversal. Existing protected target behavior is preserved.

## Validation
Syntax checks passed for:

```text
node --check src/main.js
node --check src/JamOSXRAdapter.js
node --check src/ArcSpineSpatial3D.js
node --check src/xr/about/XRRealityBendLocalField.js
node --check src/xr/about/XRAboutArcOrbRippleTransition.js
node --check src/xr/reality-bend/XRRealityBendRippleEffect.js
node --check src/xr/reality-bend/XRControllerRealityBendEmitter.js
node --check src/xr/reality-bend/XRRealityBendProtectionRegistry.js
```

ZIP integrity checks passed with `unzip -tq`.

## Build limitation
The runtime source snapshot still does not include a `package.json` / Vite build chain, so a full npm/Vite build could not be executed here. The deploy bundle was updated by mirroring the modified direct-module source into both root `src/` and nested `dist/src/`.
