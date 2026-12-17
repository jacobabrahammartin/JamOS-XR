# PASS69.510 — Focused Quest Test Guide

Physical testing was not performed during implementation. Use this guide on the target Meta Quest Browser/WebXR environment.

## 1. Both controllers held before XR entry

- Hold both controllers normally.
- Enter immersive XR.
- Verify both controller entry animations occur.
- Verify neither controller dematerializes after entry.
- Verify normal held wireframe/controller presentation is restored.
- Verify normal controller rays/interaction remain available only from valid current controller input.

## 2. Left held, right put down before XR entry

- Hold left controller.
- Put right controller down in a trackable location.
- Enter immersive XR.
- Verify both sides can perform their entry presentation without either side cancelling the other.
- Verify left remains normal after entry.
- Verify right completes entry and then follows the ordinary release dematerialization into locator-ready invisibility.
- Pick up right later and verify only the existing reacquire/pickup materialization restores the authored solid controller.

## 3. Right held, left put down before XR entry

Repeat test 2 with sides reversed. Verify strict per-side independence.

## 4. Both controllers put down before XR entry

- Put both controllers down where WebXR can still resolve them.
- Enter immersive XR.
- Verify entry does not manufacture controllers at the floor/origin.
- Verify each side that obtains current pose/model truth gets its normal entry presentation.
- Verify each side classified as physically released then uses the ordinary release/locator lifecycle independently.

## 5. Physical state resolves during entry

- Begin entry while one side is transitioning between held/released classification.
- Verify candidate/unknown truth does not cancel or restart entry presentation.
- Verify the latest definitive `held` or `released` state determines the one-time runtime handoff.

## 6. Physical state resolves after visual entry completes

- Exercise a case where physical classification is delayed.
- Verify the entry visual effect completes rather than looping or replaying.
- Verify the controller does not guess held/released.
- When definitive physical truth arrives, verify the handoff occurs once without a second entry animation.

## 7. Pose loss during entry

- Cause a controller to temporarily lose current tracking during entry.
- Verify no controller body/hand appears at `(0,0,0)` or the floor as a fallback.
- Verify temporary entry resources are cancelled/rearmed according to current-pose truth.
- Restore tracking and verify presentation recovers without stale-session placement.

## 8. Locator invariant

For a released controller:

`release -> invisible -> matching-hand locator search -> voxel/wireframe materialize -> FOUND confirmation -> leave untouched -> remains at real location -> physically pick up -> HELD_OBSERVED -> authored solid materializes`

Confirm specifically that `FOUND` still does **not** perform pickup or create held ownership.

## 9. Entry smoothness observation

Observe the first immersive seconds for the previously reported frame-skipping/stutter. PASS69.510 caches controller voxel topology per enrolled mesh, so repeated geometry quantization should no longer occur when an entry/locator overlay is constructed. Record any remaining stutter separately from correctness so later optimization can target the actual remaining admission/load work without changing this lifecycle.
