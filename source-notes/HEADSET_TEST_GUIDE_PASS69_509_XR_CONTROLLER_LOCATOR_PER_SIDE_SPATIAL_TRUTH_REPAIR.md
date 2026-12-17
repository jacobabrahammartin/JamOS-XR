# PASS69.509 — Focused Headset Test: Controller Locator

## Boot sanity
1. Deploy the supplied Netlify ZIP.
2. Confirm normal Hello/Welcome boot and enter immersive XR.

## Left-only search
1. Hold the left controller normally, then place it down and allow physical release to commit.
2. Keep the right controller held or otherwise not locatable.
3. Raise only the left hand into the established vertical open-palm controller-search posture.
4. Confirm the hand reality ripple originates at the left palm.
5. Confirm only the left controller wireframe becomes the search/found target.
6. Confirm the right controller never reveals because of the left-hand search.
7. Confirm the solid left-controller body is transparent while locator wireframe is active.
8. Confirm the controller remains at its actual world location and never appears at the left hand.

## Right-only search
Repeat the same sequence for right hand/right controller. Left controller must not reveal from right-hand search.

## Dual-hand search
1. Release both controllers at distinct physical locations.
2. Raise both hands into the search posture.
3. Confirm left palm searches only left controller and right palm only right controller.
4. Confirm both hand ripple sources can coexist.
5. When each controller is found, confirm a found ripple emits at that associated controller location.

## Found-wireframe confirmation
Observe a found controller:
1. tranquil wireframe should begin to dim
2. around halfway through the dim transition, emission should reverse into a gradual charged rise
3. the solid controller body must remain suppressed while locator state is active
4. no controller teleport/move-to-hand choreography should occur

## Fail-closed stale-pose check
If a released controller temporarily loses current tracking before search:
- it is acceptable for locator presentation to remain unavailable until current controller pose returns
- it is NOT acceptable to reveal the controller at an old hand-held position

## Pickup separation
1. Find a controller with the locator.
2. Keep hands away from it after it is found.
3. Confirm it remains `FOUND` visually and does not become held/reacquired.
4. Physically reach to and grasp the controller.
5. Only then should existing physical pickup evidence transition it through reacquiring to held and retire locator presentation.

## Regression checks from preceding input repair
- right controller can still commit release when put down
- free right hand becomes available afterward
- strict manual fist->sprawl materialize/dematerialize still works
- two available hands can still perform the established left-slap Back gesture
- lateral slap/wave does not become open-palm forward-press selection
- no gray/reference hand remains at the floor/world origin
