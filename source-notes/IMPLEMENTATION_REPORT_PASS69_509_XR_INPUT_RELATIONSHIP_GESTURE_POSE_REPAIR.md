# PASS69.509 — XR Input Relationship Release / Gesture Disambiguation / Spatial Pose Guard

## Scope
This is a repair checkpoint inside PASS69.509. It changes exactly three existing production files and creates no new runtime subsystem.

### 1. Right/left controller release can complete through partial hand evidence
The established grasp classifier required the complete Hand-Lab relationship snapshot (wrist, five fingertips, and three metacarpals) before it could calculate a release score. During a real controller put-down, Quest may temporarily lose one fingertip/metacarpal while the wrist remains current. That path became `unknown`/controller-owned and could block the same-side free hand.

The fix does **not** weaken pickup/held proof. Full Lab evidence remains mandatory to acquire or confirm `held`. For `held`, `release-candidate`, or `unknown`, a current wrist that remains at least the existing `LAB_DISTANCE_FAR_METERS` (0.190 m) from the current controller grip is sufficient evidence that the controller is not held. It must still persist for the existing 0.35 s release confirmation.

No current wrist while an established hold exists does not manufacture a release; the spatial hand renderer withholds presentation independently until current pose returns.

### 2. Manual hand materialize/dematerialize grammar is preserved
`XRHandSprawlGestureResolver.js` and `XRHandPresentationAuthority.js` are unchanged from PASS69.508. The sealed-fist -> fast-sprawl -> release-required grammar is not loosened. The repair is upstream: once physical release reaches `released`, the existing source registry can yield that side back to its actual optical hand, allowing the already-established manual visibility gesture to run again.

### 3. Bilateral Back / slap grammar is preserved
Every existing `SINGLE_*` and `BILATERAL_*` movement threshold in `XRImmersiveLimbNavigationGestureResolver.js` remains unchanged. The two-hand Back failure can occur when one nominally free side remains stale controller-owned; the release correction removes that blocker.

### 4. Telekinesis/select is explicitly open-palm + forward press
The existing open-palm qualification remains. Selection now additionally requires forward displacement to dominate lateral displacement by 1.55x. Existing 38 mm forward commit distance, 0.14 m/s minimum speed, 55 mm absolute lateral ceiling, and 45–420 ms commit window remain unchanged. This prevents a lateral slap/wave with incidental forward motion from becoming selection.

### 5. Origin/floor hand guard
Previously any nonzero number of current joints could expose the entire skinned hand. If only a tiny partial sample was current, untouched bind-pose bones could leave a gray/reference-looking hand at local-floor origin. Full 25-joint pose remains accepted. Partial spatial presentation now requires a current wrist/palm anchor and at least 20 of 25 current joints; otherwise the hand root is spatially withheld. Joint sampling itself is unchanged.

## Production files
- `src/xr/hands/XRControllerHandGraspSolver.js`
- `src/xr/hands/XRHolographicHandRenderer.js`
- `src/xr/hands/XRImmersiveLimbNavigationGestureResolver.js`

## Protected unchanged authorities
- `XRInputSourceRegistry.js`
- `XRHandSprawlGestureResolver.js`
- `XRHandPresentationAuthority.js`
- `XRHandJointSampler.js`
- `XRImmersiveHandRuntimeAuthority.js` ownership/gesture sequencing (no change in this checkpoint)
- XRWB committed-slot / joystick authority

No physical Quest test was performed.
