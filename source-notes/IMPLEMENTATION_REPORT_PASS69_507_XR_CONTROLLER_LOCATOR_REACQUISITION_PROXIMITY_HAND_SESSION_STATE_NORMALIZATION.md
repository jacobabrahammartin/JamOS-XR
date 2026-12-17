# PASS69.507 — XR Controller Locator Reacquisition / Proximity / Hand Session State Normalization

## Scope
PASS69.507 is a corrective state-normalization pass on PASS69.506. It preserves the confirmed-good vertical-palm controller search/ripple behavior and the PASS69.506 controller-ray/per-side coexistence work.

Exactly five production source files change:

1. `src/xr/controllers/XRControllerLocatorAuthority.js`
2. `src/xr/hands/XRControllerHandGraspSolver.js`
3. `src/xr/hands/XRHandSprawlGestureResolver.js`
4. `src/xr/hands/XRImmersiveHandRuntimeAuthority.js`
5. `src/JamOSXRAdapter.js`

## 1. FOUND → REACQUIRING → HELD
The locator no longer equates `pickup-candidate` with a completed reacquisition.

Typed phases now include:
- `found`
- `reacquiring`
- `held`

`FOUND` and `REACQUIRING` both map to the existing `FOUND_GLOW` cyan wireframe presentation. The locator wireframe retires only after the physical classifier commits `held`.

No new controller presenter is created.

## 2. Accepted controller↔hand calibration survives release
A normal controller release no longer clears an already-accepted grip→palm calibration. Cold/incomplete calibration samples are still discarded.

The existing controller-rooted hand presenter now has explicit rooted presentation phases:
- `free`
- `calibrating`
- `reacquiring`
- `held`
- `pose-withheld`

When a previously calibrated controller enters `pickup-candidate`, the accepted calibration can immediately seed `reacquiring` presentation. Current controller grip pose and current optical hand joints remain mandatory for the actual rendered pose. No controller button is used as calibration authority.

The existing Lab physical hysteresis constants are unchanged.

## 3. Passive proximity uses swept movement
Passive proximity remains asleep until the viewer has moved the existing movement threshold. Once movement is committed, only the two registered controller locator points are tested.

The functional test now uses the shortest distance from each controller locator point to the viewer's movement segment between probes rather than only the endpoint position.

This adds no scene traversal, no collider, no physics body, no hit mesh, and no new permanent loop.

Proximity produces semantic events (`proximity-entered`, `proximity-found`, `proximity-exited`) which drive typed locator transitions. Distance observations do not directly choose visual state.

## 4. Manual materialization keeps strict semantics but tolerates optical occlusion
The manual gesture remains:

`sealed fist → mandatory thumb/index seal → brief hold → fast sprawl`

All four fingers must still provide closed/palm-seal evidence. When a fingertip is occluded by the fist, the same finger's distal joint may supply the terminal evidence. Thumb/index contact remains mandatory, with thumb/index distal fallback only when the corresponding tip is not optically valid.

The fast-sprawl timing/velocity contract remains intact; slow opening still cancels.

## 5. Meta/system UI visibility is a typed hand-session lifecycle
No second `visibilitychange` listener is installed.

The existing `XRSessionManager → JamOSXRAdapter` visibility callback is reused. The hand runtime receives that semantic observation and transitions through:
- `active`
- `suspended`
- `resuming`

`visible-blurred` or `hidden` suspends hand presentation and starts the existing dematerialization lifecycle. `visible` after suspension starts the existing materialization lifecycle for both hands. Normal optical pose loss remains separate and does not dematerialize hands.

## Protected systems
The following remain functionally untouched:
- PASS69.506 `XRInputRaycaster` controller-ray continuity
- PASS69.506 `XRInputSourceRegistry` per-side coexistence
- `XRHandPresentationAuthority`
- `XRHolographicHandRenderer`
- `XRHandJointSampler`
- `XRHandRayPointerSystem`
- `XRImmersiveCardRailGestureSystem`
- `XRImmersiveLimbNavigationGestureResolver`
- `XRControllerWireframeVFXAuthority`
- `XRRealityBendRippleEffect`
- vertical-palm search gesture profile and search ripple profile
- XRWB/Search/Welcome runtime and deployment shell
- all authored GLB assets

## Physical headset status
Static and behavioral probes can verify state transitions and packaging, but the Quest headset remains authoritative for final visual/interaction acceptance.
