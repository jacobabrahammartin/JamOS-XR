# Focused Quest Test Guide — PASS69.512

Physical Quest testing was not performed during implementation.

## A. Developer Mode helper calibration
1. Enter immersive XR and enable XR Developer Mode.
2. Confirm each tracked free hand shows two diagnostic helper regions only on that same hand:
   - broad cyan thenar/thumb-prominence region
   - smaller orange thumb-facing region on the lower index/proximal segment
3. Confirm neither diagnostic region reacts to controller rays or ordinary UI targeting.
4. Close one hand into the deliberate fist. Confirm the helper regions remain attached to the anatomy rather than floating at a stale/world origin.
5. Press/hold both intended anatomical contacts. Their contact/held response should become visibly stronger.
6. When both are qualified and the chord hold completes, both diagnostics should turn white. **No hand materialization/dematerialization animation should start yet.**

## B. Sprawl commit
1. From the white/primed closed pose, sprawl open quickly.
2. Confirm exactly one manual presentation transition starts on that side.
3. Keep the hand open. It must not retrigger.
4. Repeat the complete close + dual-contact hold + fast-sprawl transaction to reverse the same hand.
5. A fist/sprawl without both helper contacts must not commit.
6. Both contacts held without the fast sprawl must not commit.

## C. Independent left/right targets
1. Manually dematerialize only the left hand. Right must remain unchanged.
2. Manually dematerialize/materialize only the right hand. Left must retain its own target.
3. Put the hands into opposite states (one materialized, one dematerialized) and verify neither side forces the other.
4. Trigger a manual reversal while a materialization/dematerialization animation is still in progress. The animation should reverse smoothly from its current amount rather than use a 50% alpha guess.

## D. Automatic-state isolation
1. With one hand manually dematerialized, exercise same-side controller put-down/pick-up and ordinary optical hand reacquisition.
2. Confirm those automatic observations do not force the manually hidden hand visible.
3. The opposite side must remain independent.

## E. Meta/system visibility
1. Put left/right hands into deliberately different manual visibility states.
2. Open the Meta/system UI and return to Jam OS XR.
3. Confirm each side resumes/reconciles to its own prior manual visibility policy; the runtime must not force both hands materialized.

## F. Regression boundary
Verify existing controller entry, release/re-grab, locator search, controller rays, direct poke, Rail gestures, bilateral Back, and controller `FOUND != PICKUP` behavior remain unchanged.
