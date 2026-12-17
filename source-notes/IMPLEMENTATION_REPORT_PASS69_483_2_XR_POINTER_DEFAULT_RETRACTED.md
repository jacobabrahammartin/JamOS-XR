# PASS69.483.2 — XR Pointer Default-Retracted Startup Correction

## Headset-driven requirement
Both left and right hand distance pointers must begin retracted. On the first valid tracked-hand frame, the existing endpoint reticle ring is worn at the proximal/baseward index anchor. No distance ray should already be deployed.

## Runtime change
Only `src/xr/hands/XRHandPointerLifecycleAuthority.js` changes relative to PASS69.483.1.

- New records initialize `phase = retracted`, `progress = 0`, `easedProgress = 0`.
- `reset()` restores that same retracted state instead of extended.
- The distance lane therefore starts dormant because `requiresDistanceAim(retracted)` is false.
- `XRHandRayPointerSystem` already renders the existing reticle ring at the lifecycle anchor in the retracted phase, so no duplicate wearable-ring mesh was added.
- Startup toggle is unarmed until one valid thumb/index separation is observed. This prevents an already-touching thumb during initial tracking acquisition from immediately extending the pointer.
- After separation, the existing same-side proximal thumb-pad contact toggles retracted→extending and later extended→retracting.

## Protected
PASS69.483.1 proximal index contact geometry, PASS69.483 precision aim, stable origin, hover retention, thumb-middle confirmation, Contact scrolling/captures, Rail telekinesis/Back, direct poke, controllers, Grid, and Email keyboard theme/glyph work remain unchanged.
