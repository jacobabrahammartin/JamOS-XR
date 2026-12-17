# PASS69.494 Runtime Source Snapshot

PASS69.494 calibrates the reusable XR Reality Bend visual field for headset readability.

Primary files:

```text
src/xr/reality-bend/XRRealityBendRippleEffect.js
src/xr/reality-bend/XRControllerRealityBendEmitter.js
src/xr/reality-bend/XRRealityBendProtectionRegistry.js
src/JamOSXRAdapter.js
```

Key behavior:
- controller/XR-native-cursor only,
- one empty-space select edge emits one bounded reality-bend ripple,
- protected UI/card/panel/button/Arc/hand/controller targets reject emission,
- four preallocated carrier layers: dimple, crest, echo, reseal,
- no per-ripple mesh creation,
- no scene-wide traversal,
- no CPU particles,
- no physics,
- no full-scene postprocess,
- sleep when inactive.
