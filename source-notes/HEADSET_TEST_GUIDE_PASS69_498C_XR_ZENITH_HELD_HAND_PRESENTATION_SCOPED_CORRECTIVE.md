# PASS69.498C — Quest Headset Acceptance Guide

## Immediate boundary checks — test these first

1. Open JAM OS normally in Meta Quest Browser. Immersive VR/AR scene content must **not** render behind the normal DOM page.
2. Enter immersive XR through the normal proven entry path.
3. Both controllers must retain the exact PASS69.497B ray/cursor behavior. Do not continue the test if controller rays are missing.
4. Existing holographic hands must materialize exactly as PASS69.497B did. Do not continue if hand visibility/materialization regresses.

Any failure in 1–4 rejects the build immediately.

## Free-hand baseline

- Put controllers down and use tracked hands normally.
- Verify finger/thumb articulation, poke, pinch, grab, Card Rail gestures, limb navigation gestures, About Arc hand gestures, and manual materialization behavior are unchanged.
- Verify holographic/voxel shader appearance is unchanged.

## Controller pickup

For each side independently:

1. Pick up one controller naturally while the same-side hand remains tracked.
2. During the short stable calibration collection, the hand should remain on its normal raw tracking path.
3. Once stable calibration commits, whole-hand translation/orientation should stop floating/chasing relative to that controller.
4. Move and rotate the controller through a comfortable range. The palm should remain rigidly registered to the controller while thumb/finger articulation remains live.
5. Test left and right independently and then both together.

## Startup while already holding controllers

Enter immersive XR while already holding both controllers. Initial alignment should converge to the same quality as a later put-down/pick-up cycle. A materially worse startup alignment is a calibration failure.

## Thumb/index contact

While the held-hand presentation is stable:

- Rest the index naturally around/on the trigger area.
- Rest/move the thumb around the thumbstick/button/top-shell region.
- The visible thumb/index should not pass through controller surfaces when a valid mesh crossing is detected.
- Finger motion must remain optical rather than snapping to a canned trigger/button pose.
- Poke/pinch/grab behavior must still be based on the real hand, not the corrected visible finger.

## Release

1. Put a controller down while keeping the hand visible.
2. The held visual should release back to normal raw tracked presentation.
3. No hand respawn/materialization restart.
4. No duplicate hand.
5. No controller-ray behavior change caused by the hand release.

## Mixed modality

Test:

- left controller held + right free hand
- right controller held + left free hand
- both controllers held with both articulated hands present

Each side must remain independent.

## Hard reject conditions

Reject PASS69.498C if any of the following occur:

- controller ray/cursor behavior changes from PASS69.497B;
- DOM/browser content and immersive content overlap outside the existing designed boundary;
- hands fail to appear or materialization changes;
- XRWB joystick/card-by-card behavior changes;
- poke, grab, gestures, Card Rail, Arc interactions, or manual materialization regress;
- controller shaders/wire VFX change;
- whole held hand still continuously chases/floats against the controller after calibration;
- contact correction produces large jumps, finger explosions, or affects raw interactions.
