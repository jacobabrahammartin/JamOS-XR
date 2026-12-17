# PASS69.507 Headset Test Guide

Test only the corrected boundaries; the vertical-palm search/ripple behavior should remain unchanged.

## A. Found controller wireframe
1. Put a controller down.
2. Use the vertical-palm search gesture until the controller is found.
3. Confirm the found-location ripple emits.
4. Confirm the controller remains a steady strong cyan wireframe after FOUND.
5. Begin picking it up.
6. Confirm the wireframe remains visible during reacquisition and retires only after the controller is actually held/reacquired.

## B. Pickup rebind
1. Put a previously calibrated controller down.
2. Pick it up without pressing Grip/Trigger.
3. Confirm the controller/hand relationship settles as pickup begins rather than floating until a button press.
4. Confirm buttons remain interaction input, not calibration authority.

## C. Passive proximity
1. Put one or both controllers down.
2. Do not perform the hand-search gesture.
3. Move physically toward/past one controller.
4. Confirm proximity reveals the cyan wireframe with the subtle pulse.
5. Move into found range and confirm steady found glow + location ripple.
6. Confirm no hand-origin ripple occurs on the passive path.

## D. Manual materialize/dematerialize
1. Form the deliberate sealed fist.
2. Confirm thumb/index contact is included.
3. Hold briefly, then sprawl open quickly.
4. Confirm the manual visibility toggle commits.
5. Repeat to toggle back.
6. Confirm ordinary grabs, swipes, and slow openings do not trigger the toggle.

## E. Meta/system button lifecycle
1. Enter immersive XR with hands materialized.
2. Open the Meta/system UI.
3. Return to Jam OS XR.
4. Confirm hands re-enter their existing materialization lifecycle automatically.
5. Confirm the immersive session, CardRail state, controller locator, and controller-ray state are not rebuilt or reset unnecessarily.

## F. Regression protections
- Vertical-palm hand search still works.
- Search hand ripple still emits and scans functionally.
- Controller-found location ripple still emits.
- Controller ray remains stable under PASS69.506 behavior.
- Mixed left/right controller/free-hand operation remains independent.
- XR-browser-web Search icon and Welcome-screen utility layering remain correct.
