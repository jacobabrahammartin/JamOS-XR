# PASS69.511 Focused Quest Test Guide

Physical Quest testing was not performed during implementation.

## A. Entry while holding controllers
1. Enter XR holding both controllers naturally.
2. Both controller entry animations should run.
3. At completion, neither authored controller body may disappear merely because HELD relationship proof is still unresolved.
4. Repeat with only left held, only right held, and both held.

## B. Controller down at entry
1. Put one controller down before entering XR and keep the matching free hand visible.
2. Its entry animation may still run once current controller pose/model truth exists.
3. Release must be proven through the normal 0.35 s relationship hysteresis before the body dematerializes.
4. The opposite held controller must remain unaffected.

## C. Put down → direct pickup without search
1. Start with a held visible controller.
2. Put it down and allow release to commit; the authored body should dematerialize to locator-ready hidden presentation.
3. Do **not** perform the locator search gesture.
4. Pick the controller back up normally.
5. On genuine HELD commit, the existing solid authored body should materialize back in and return to normal controller presentation.

## D. Locator search still preserves FOUND != PICKUP
1. Put a controller down and let release commit.
2. Use only the matching-hand locator search.
3. Verify voxel→wireframe locator materialization and FOUND confirmation.
4. Leave the controller untouched: solid body must remain absent.
5. Physically pick it up: only genuine HELD may begin solid-body materialization.

## E. Manual hand materialize/dematerialize
1. Use a free, hand-owned tracked hand.
2. Form the existing deliberate sealed fist and then perform the existing fast sprawl.
3. The same hand should toggle holographic presentation.
4. Repeat to restore it.
5. Test left and right independently, then both independently.
6. Confirm that holding a same-side controller does **not** allow that hand visibility gesture to steal controller ownership.

## Fail conditions
- held controller disappears after entry;
- unresolved startup relationship is treated as released;
- direct pickup stays invisible;
- FOUND alone restores the solid controller;
- manual fist/sprawl still produces no presentation command;
- manual visibility gesture runs on a controller-owned side;
- opposite-side controller/hand state changes unexpectedly.
