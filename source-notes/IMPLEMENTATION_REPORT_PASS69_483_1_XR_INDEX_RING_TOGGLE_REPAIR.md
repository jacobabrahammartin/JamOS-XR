# PASS69.483.1 — XR Per-Hand Index-Ring Toggle Contact Repair

## Why this repair exists

Quest headset testing of PASS69.483 showed that the per-hand pointer lifecycle itself was present, but the thumb-to-index toggle did not reliably fire when the user physically pressed the thumb against the proximal/baseward index-finger joint area.

The defect was in the analytic contact detector, not in the retract/extend state machine or animation system.

PASS69.483 modeled the hidden toggle as a thin torus around the wearable ring circumference. WebXR exposes the tracked thumb-tip joint center, not the physical thumb-pad surface, so a visually/physically correct thumb press against the index finger could miss that narrow torus-center test.

PASS69.483 also rejected a valid ring contact whenever the canonical sampler simultaneously classified the current thumb/index geometry as a primary pinch. That protection was too broad because the proximal-ring gesture and fingertip pinch are already spatially distinct.

## Focused runtime repair

Only this runtime file changes relative to PASS69.483:

- `src/xr/hands/XRHandPointerLifecycleAuthority.js`

The hidden toggle is now a short proximal-index **surface-contact band** around the same wearable-ring anchor. Contact uses the tracked proximal index radius, thumb radius, segment length, and a small Quest-appropriate surface allowance. This approximates thumb-pad-to-finger contact while remaining an allocation-free analytic test.

The primary-pinch veto is removed after a legitimate proximal toggle-band contact is established. Fingertip pinch remains spatially outside the proximal band, so existing index-thumb pinch behavior is not redefined.

Active hand-ray capture protection remains unchanged: an owned Contact/Rail distance transaction cannot be accidentally destroyed by the pointer toggle.

## Preserved PASS69.483 systems

Byte-identical to PASS69.483 in the repaired runtime:

- `XRIndexAimResolver.js`
- `XRHandRayPointerSystem.js`
- `XRImmersiveHandRuntimeAuthority.js`
- `XRHandJointSampler.js`
- `XRPhysicalPokeSystem.js`
- `XRImmersiveCardRailGestureSystem.js`
- `XRImmersiveCardRailHandInteraction.js`
- `XRHandConfirmGestureResolver.js`
- `XRTextInputKeyboard.js`
- `JamOSXRAdapter.js`
- `main.js`

Therefore PASS69.483.1 does not change precision-ray math, hover retention, telescoping animation, thumb-middle precision confirmation, direct poke, Rail gesture grammar, Contact Email keyboard/theme work, controllers, or Grid behavior.

## Static validation

- 359 runtime `.js` modules: parse cleanly with `node --check`.
- 586 discovered relative ESM imports: all resolve.
- Runtime source snapshot and deploy `dist/src` are byte-identical.
- Relative to pristine PASS69.483, exactly one runtime file changes and zero runtime files are added/removed.
- Critical protected runtime hashes remain unchanged.
- Synthetic contact geometry verifies:
  - thumb-pad contact at proximal ring band -> accepted;
  - modest Quest-style tracking offset -> accepted;
  - ordinary fingertip index-thumb pinch position -> rejected by the proximal band;
  - thumb far from index -> rejected.

Headset validation is still required for ergonomic feel and real tracking behavior.
