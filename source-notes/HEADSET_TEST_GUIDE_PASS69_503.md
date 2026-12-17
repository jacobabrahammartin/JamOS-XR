# PASS69.503 headset test guide

1. Enter immersive XR while physically holding both controllers.
   - Both controller entry effects should begin.
   - Both authored holographic hand assets should also enter their materialization lifecycle during entry when Quest supplies current optical hand pose.
   - No hand or controller may appear at floor/origin.

2. Keep holding both controllers.
   - Hands should remain available from simultaneous optical tracked sources when Quest supports the requested feature.
   - Fingers/thumbs remain real optical articulation.

3. Put one controller down.
   - Its semantic ray/input must stop if current target-ray pose is lost.
   - Its wireframe locator should remain at the last proven controller transform instead of disappearing.
   - The same-side hand should not dematerialize; if optical pose is temporarily absent it should return immediately when pose returns.

4. Put both controllers down and bring hands back into view.
   - Hands should not replay a long materialization delay after transient tracking loss.
   - They should reappear from current optical pose because their presentation state remains materialized.

5. Re-grab either controller independently.
   - Solid controller body should restore when current pose returns without replaying initial entry choreography.
   - Existing held-hand relationship/calibration behavior should remain unchanged.
