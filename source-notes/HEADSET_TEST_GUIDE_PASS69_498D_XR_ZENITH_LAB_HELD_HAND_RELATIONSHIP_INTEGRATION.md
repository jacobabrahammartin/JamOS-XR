# PASS69.498D Headset Test Guide

1. Enter immersive XR exactly as in PASS69.497B. Confirm the DOM/immersive boundary behaves identically and no immersive scene renders behind the DOM page before confirmed immersive entry.
2. Confirm both controller rays work exactly as PASS69.497B before evaluating hands.
3. With hand tracking active, verify free hands materialize and track normally. Test poke, pinch, grab, Card Rail gestures, navigation gestures, and existing materialization behavior.
4. Hold one controller naturally while the same-side articulated hand is tracked. The visual hand should remain free-tracked briefly while stable calibration samples are collected, then become controller-rooted without a jump.
5. Move and rotate the held controller. The palm should move rigidly with it instead of floating/chasing, while thumb and fingers remain optically articulated.
6. Lift the index finger and move the thumb while still holding the controller. Those local motions should remain real, not canned controller-button animation.
7. Observe thumb/index contact against the controller. Visible distal bones should be prevented from passing deeply through the controller surface while raw interaction behavior remains unchanged.
8. Put the controller down. The hand should return to ordinary free optical presentation without rematerializing, disappearing, duplicating, or affecting the opposite side.
9. Pick it up again. Reacquired alignment should be comparable to startup alignment because both use the same stable multi-sample calibration path.
10. Repeat independently left and right, then with both controllers simultaneously.

Stop testing and revert to PASS69.498C if any controller ray, DOM/immersive boundary, XRWB behavior, hand visibility/materialization, poke/grab/gesture behavior, or controller shader behavior changes from the known-good baseline.
