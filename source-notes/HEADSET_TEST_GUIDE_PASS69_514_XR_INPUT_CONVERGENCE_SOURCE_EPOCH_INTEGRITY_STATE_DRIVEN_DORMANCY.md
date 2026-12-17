# PASS69.514 — Focused Quest Headset Test Guide

This guide is for manual headset acceptance. PASS69.514 received static validation only; it was not physically tested in Quest by the build process.

## 1. Basic immersive entry regression

Enter immersive XR with:

- both controllers held;
- one controller held / one put down;
- both controllers put down if your normal test flow permits it.

Confirm controller entry presentation still starts and completes normally and the established held/down behavior from PASS69.510–511 is unchanged. Subjectively watch for startup hitching, but do not use an FPS/frame-count acceptance threshold.

## 2. Stable controller held truth

With a controller physically held, keep it still, move it naturally, and articulate the matching optical hand if available.

Expected:

- controller remains classified/owned normally;
- no surprise disappearance after entry;
- no competing same-side hand input;
- opposite side remains independent.

## 3. Release -> locator -> re-grab

Put one controller down, allow release qualification, then use the established locator flow and pick it back up.

Expected:

- release remains deliberate rather than immediate UNKNOWN=>RELEASED inference;
- locator behavior remains per side;
- `FOUND` does not itself become pickup;
- actual held evidence restores solid controller presentation through the existing re-grab path.

Repeat after allowing a controller to sleep/reconnect if Quest naturally causes an input-source rebind. A rebound source must not inherit stale HELD/calibration truth from the old source.

## 4. Manual hand presentation command

On one optical hand:

1. form the strict fist;
2. contact/hold the thenar helper and thumb-facing lower/proximal index-side helper together;
3. verify there is still **no** materialization/dematerialization just from the contacts;
4. execute the deliberate fast sprawl;
5. verify only the sprawl commits the manual visibility change.

Repeat to reverse the hand presentation target.

Expected:

- left and right remain independent;
- mid-animation semantic reversal remains possible;
- the helper contacts remain arming-only.

## 5. Manual command versus locator/CardRail

With a controller down/locatable, execute the manual contact-chord + sprawl gesture on the matching hand.

Expected:

- the manual presentation command owns that hand once the deliberate chord is established;
- the post-sprawl open hand does **not** simultaneously start the lost-controller locator search;
- CardRail/limb/direct interactions do not commit from that same hand during the manual command transaction;
- ordinary interaction returns only after the manual gesture releases/re-arms.

Afterward, deliberately perform the normal lost-controller search gesture. It must still work.

## 6. Stable manually dematerialized hand

Leave one hand fully `MANUAL_DEMATERIALIZED` for a while, then execute the valid command that materializes it again.

Expected:

- hidden hand remains optically usable for its intentional materialization gesture;
- materialization target was not forgotten while visual-rig work slept;
- on wake, the full hand appears only from current complete pose truth.

## 7. PASS69.513 floor-origin regression

Throughout the session, especially through tracking degradation/reacquisition and manual materialization transitions, look near local-floor/world origin.

Expected:

- no extra holographic/color-changing hand or hand fragment at origin;
- partial tracking may withhold the complete visual hand, but must never expose mixed current/bind/stale full-hand geometry.

## 8. Developer Mode anatomical diagnostics

With Developer Mode off, normal manual gesture behavior must still work and no helper diagnostics should be visible.

Enable Developer Mode.

Expected:

- thenar/index helper regions become visible for calibration;
- their visuals reflect contact/held/primed states;
- they remain non-raycastable presentation-only helpers;
- disabling Developer Mode immediately hides them without altering manual gesture truth.

## 9. Controller model late-profile regression

On fresh page/XR launches where the controller profile/model resolves asynchronously, watch the controller body and wireframe entry presentation.

Expected:

- no flash caused by a late unenrolled controller subtree;
- wireframe/entry presentation still enrolls as model subtrees arrive;
- no behavior depends on a 500 ms delayed re-scan or 1-second periodic model audit.

## 10. Long steady-state session

Spend time navigating and interacting after entry with both controllers held normally.

Expected:

- no repeated once-per-second controller presentation hitch;
- locator search recognition remains dormant until a controller is actually locatable;
- stable controller entry/wireframe VFX do not visibly restart;
- no progressive source/ownership drift.

Report any failure by side (`left`/`right`), physical source state (held/down/rebound), hand presentation state, and what semantic action immediately preceded it. Do not diagnose a failure from FPS/frame counts alone.
