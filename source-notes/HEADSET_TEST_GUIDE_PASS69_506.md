# PASS69.506 Headset Test Guide

This pass is specifically about ray continuity and mixed hand/controller coexistence. It does not claim physical Quest acceptance until these are tested.

## A. Controller ray stability
1. Enter immersive XR holding both controllers.
2. Hold a controller relatively still over a stable target for several seconds.
3. Slowly move, rotate, and stop it repeatedly.
4. Confirm the controller ray/cursor does not visibly blink from brief tracking gaps.
5. If the controller is genuinely lost, confirm stale interaction does not continue.

Expected: brief pose gaps retain presentation only; fresh pose is required before interaction resumes.

## B. Held controller + opposite free hand
1. Hold the left controller and put the right controller down.
2. Confirm the left controller ray remains stable.
3. Use the right free hand with Immersive/Spatial CardRail gestures, direct poke/grab, and other established hand interactions.
4. Repeat mirrored: right controller held + left free hand.

Expected: the two sides coexist independently. Free-hand activity on one side does not remove the opposite controller ray.

## C. Optical fingers while holding a controller
1. Hold one controller.
2. Move/open/curl the optical fingers on that same hand naturally.
3. Perform incidental pinch-like finger movement without intentionally releasing the controller.

Expected: the held controller retains its interaction lane; optical finger articulation does not steal the controller ray.

## D. Controller release / pickup hand persistence
1. Start with hands materialized.
2. Put a controller down.
3. Confirm release does not trigger hand dematerialization.
4. Pick the controller back up.
5. If that side hand was already materialized, confirm there is no unnecessary materialization restart.
6. If that side hand had been manually dematerialized, confirm pickup ensures automatic materialization.

## E. Manual visibility gesture false positives
Try normal grabs, swipes, CardRail gestures, object-reaching motions, and ordinary fist/open-hand movement.

Expected: these should not accidentally toggle manual hand visibility.

Then intentionally perform:
1. all four fingers sealed toward the palm,
2. thumb contacting/sealing against the index region,
3. a brief stable seal,
4. a very fast sprawl open.

Expected: deliberate gesture commits the existing manual visibility toggle. Slow opening should cancel.

## F. Locator regression check
Put controllers down and test the PASS69.505 vertical-palm controller search and passive proximity locator.

Expected: locator wireframe/ripple behavior is unchanged from PASS69.505.

## G. XR-browser-web regression check
Outside immersive XR, verify Search icon presence and Welcome-screen utility-button layering remain correct from PASS69.504.
