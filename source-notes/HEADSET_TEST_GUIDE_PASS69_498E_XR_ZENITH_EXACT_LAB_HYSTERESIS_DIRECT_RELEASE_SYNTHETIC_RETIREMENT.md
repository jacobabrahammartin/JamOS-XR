# PASS69.498E Headset Test Guide

Test only the immersive hand/controller relationship plus boundary sanity.

1. Enter immersive XR using the normal PASS69.497B/498D path. Confirm the DOM page does not render the immersive world behind it before confirmed immersive entry.
2. Confirm both existing controller rays work exactly as before. PASS69.498E does not gate or modify controller rays.
3. Confirm free holographic hands appear/materialize exactly as before and retain normal finger/thumb articulation.
4. Hold a controller naturally with the same-side tracked hand. Keep the relationship steady through acquisition. The visual palm should lock to the controller after the existing 20-sample stable calibration and should not chase/follow it.
5. Move/rotate the held controller. Whole-hand palm motion should remain rigid to the controller while real thumb/finger articulation continues.
6. Check thumb/index against the visible controller mesh. Contact correction remains presentation-only; pinch/poke/grab behavior must remain unchanged.
7. Release the controller. After the Lab-equivalent 0.35 s release hysteresis, the hand must return directly to current raw tracking with no bounded spring/bridge tail.
8. Pick the controller back up. Acquisition uses the Lab-equivalent 0.18 s time-domain hysteresis independent of headset refresh rate.
9. Test left held/right free, right held/left free, then both held.
10. Confirm controller shaders/wire VFX, hand shaders, manual materialization/dematerialization, Card Rail gestures, poke/grab, About Arc gestures, and XRWB behavior are unchanged.

Fail the pass if controller rays disappear, hands disappear, DOM/immersive boundaries change, free-hand behavior regresses, or a synthetic controller-only hand appears when no real articulated hand is present.
