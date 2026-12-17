# PASS69.505 Headset Test Guide

The pass is not headset-accepted until tested on Quest.

## Protect entry first
1. Enter immersive AR or VR normally.
2. Confirm PASS69.503/504 hand entry/materialization behavior is unchanged.
3. Confirm controllers enter normally and current controller rays/input still require current tracking.

## Deliberate locator search
1. Hold a controller normally long enough for normal held relationship to be established.
2. Put that controller down.
3. Raise an open optical hand, then rotate/hold the palm vertically.
4. Expected: hand-origin reality ripple starts only after the vertical-palm sequence commits.
5. Expected: locatable laid-down controller shows cyan tranquil wireframe breathing immediately during search.
6. Continue holding the search pose until the scan reaches the controller location.
7. Expected: controller becomes FOUND; breathing stops; wireframe becomes steady brighter cyan; a second ripple appears beneath the controller location.
8. Pick the controller back up.
9. Expected: locator presentation retires and normal held controller behavior resumes.

## Search cancellation / coexistence
1. Begin search, then lower or rotate the search hand away.
2. Expected: hand search ripple retires without changing normal hand materialization.
3. Confirm CardRail/pinch/poke/ray/Back gestures remain functional and were not globally suppressed by the locator.

## Passive proximity
1. Put one controller down and do not perform the vertical-palm search gesture.
2. Remain still at a distance: controller should not aggressively reveal merely because it exists.
3. Move meaningfully toward the controller.
4. Inside proximity reveal range: expect quieter cyan wireframe breathing.
5. Continue closer: expect FOUND steady glow plus controller-location ripple.
6. There should be no hand-origin ripple in passive proximity mode.

## Two-controller independence
Repeat with left only, right only, and both laid down. One controller becoming found/reacquired must not incorrectly change the other controller's physical or interaction state.

## AR
Repeat the deliberate and passive locator checks in AR. No visible hit sphere/search volume should exist; locator behavior should use the same world-space retained controller positions.
