# PASS69.500 Quest Headset Test Guide

The primary acceptance rule is simple: **no hand, controller body, controller ray, or PASS69.499 entry VFX may ever appear at XR floor/origin without a current pose.**

## Test 1 — enter XR holding both controllers
Expected:
- neither controller flashes at the floor;
- controller entry VFX starts only at the physical controller locations;
- holographic hands do not park at the floor while hand joints are unavailable;
- controller input remains usable after pose acquisition.

## Test 2 — hands only / controllers not actively held
Expected:
- each real hand appears only when current articulated pose data exists;
- fingers, thumb, wrist, pinch/poke/grab behavior continue using native WebXR joints;
- no synthetic controller-driven hand appears.

## Test 3 — mixed modality, left controller + right hand
Expected:
- left/right operate independently;
- left controller visibility follows left current grip pose;
- right hand visibility follows right current hand pose;
- one side cannot suppress or spatially relocate the other except through existing intentional ownership arbitration.

Repeat mirrored: right controller + left hand.

## Test 4 — hold a controller with a tracked hand
Expected:
- existing Lab-derived held detection still uses the 0.66/0.30 thresholds and 0.18/0.35 second confirmations;
- after the existing 20-sample stable grip→palm calibration, the palm remains rigidly related to the controller;
- real optical joints continue driving finger/thumb articulation;
- button pressing and natural finger movement remain visible rather than becoming a canned grip pose.

## Test 5 — brief controller tracking interruption while held
Occlude or move the controller through a brief tracking-loss condition if practical.
Expected:
- controller body disappears rather than moving to floor/origin;
- controller ray disappears if target-ray pose is invalid;
- the hand immediately follows current optical hand tracking instead of freezing to stale controller coordinates;
- semantic held confidence may survive a short <=0.45 s loss;
- quick pose reacquisition can restore controller-rooted presentation without a false release/re-pickup cycle.

## Test 6 — longer controller pose loss
Expected:
- after grace expires, relationship becomes unknown/released according to existing classifier transitions;
- no stale controller visual remains;
- no ray is emitted from a stale/default pose.

## Test 7 — release and reacquire
Expected:
- existing PASS69.498E release behavior remains intact;
- hand returns directly to current optical pose on release;
- re-grab requires real relationship evidence and stable calibration/reacquisition;
- left/right remain independent.

## Test 8 — exit XR and re-enter
This specifically tests the PASS69.500 session reset.
Expected:
- no old hand/controller pose is reused;
- both sides begin spatially withheld until current-session pose truth arrives;
- no floor-origin flash on second entry;
- PASS69.499 controller entry VFX can run at the newly tracked physical location.

## Regression checks — must still work
- CardRail hand telekinesis/grab behavior
- pinch behavior currently enabled by the baseline
- direct poke
- Back / limb navigation gestures
- index aim / pointer lifecycle
- controller select/squeeze/gamepad input
- controller ray and cursor when spatially tracked
- independent left/right hand/controller arbitration
- browser / desktop / mobile behavior
- XR-browser-web one-card-per-step navigation and committed-slot trigger authority

## Diagnostic interpretation
If a presenter is missing but diagnostics say source present, inspect its current pose phase. `awaiting-current-pose` or `pose-lost` is now an intentional spatial-withhold state, not a failure to recognize the device.

If native hand tracking is valid but the custom Jam hand's individual fingers still look worse than the Hand Lab, treat that as a separate **joint-to-custom-rig presentation mapping audit** after this pass. Do not weaken current-pose gating to compensate for a rig-mapping issue.
