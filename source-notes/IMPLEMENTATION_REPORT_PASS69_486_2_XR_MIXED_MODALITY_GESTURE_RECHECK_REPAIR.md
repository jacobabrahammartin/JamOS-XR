# PASS69.486.2 — XR Mixed-Modality + Gesture Recheck Repair

## Purpose
Second-pass audit/correction of PASS69.486 and PASS69.486.1. This checkpoint supersedes both for headset testing.

## Defects found by re-audit
1. PASS69.486.1 requested Rail-only aim by calling `isTelekinesisEligible(..., -1)` / `isTelekinesisCaptureValid(..., -1)`. The existing gesture system treats every integer as an explicit card index, so `-1` could reject the wake request whenever the Rail focus was a normal non-negative card index.
2. PASS69.486 neutral-gated hand source-object rebinds but did not first cancel the old source's hand-ray/poke/card/arbiter transaction. A WebXR hand object replacement could therefore strand source-local state.
3. PASS69.486 primary pinch re-entry safety did not explicitly rearm the already-existing proximal pointer-ring toggle or thumb-middle precision-confirm state. Their visible/interaction preference must be preserved, but held contacts at source return must not synthesize actions.

## Repairs
- Added `XRImmersiveCardRailGestureSystem.canRequestTelekinesisAim(handState, rail)` for pre-target Rail aim qualification. Gesture grammar, focused-card validation, telekinesis thresholds, bilateral Back, and physical Rail behavior remain unchanged.
- Retracted Rail-only wake now uses `canRequestTelekinesisAim()` before acquisition. Once a Rail capture exists, `rayCaptured` itself keeps the canonical aim lane awake; capture validity is still checked through the actual captured target profile/card index inside `XRHandRayPointerSystem`.
- Hand source-object rebind now invokes the same source-local teardown used for hand yield before neutral re-entry, without touching the opposite hand or resetting pointer preference.
- `XRHandPointerLifecycleAuthority.prepareSourceReentry()` preserves `retracted/extending/extended/retracting` phase but makes the proximal ring require a fresh thumb separation before another toggle.
- `XRHandConfirmGestureResolver.prepareSourceReentry()` latches the thumb-middle one-shot across source return until separation, preventing a held contact from firing as a new confirmation.
- Deploy metadata now identifies this checkpoint as PASS69.486.2.

## Runtime change fence relative to PASS69.486.1
Modified:
- `src/xr/hands/XRImmersiveCardRailGestureSystem.js`
- `src/xr/hands/XRImmersiveHandRuntimeAuthority.js`
- `src/xr/hands/XRHandPointerLifecycleAuthority.js`
- `src/xr/hands/XRHandConfirmGestureResolver.js`

Unchanged from PASS69.486.1:
- `XRHandRayPointerSystem.js` rail-only participation implementation
- PASS69.485 ARK / dual-arc aim modules
- `XRInputSourceRegistry.js`
- `XRInputRaycaster.js`
- `XRInputArbiter.js`
- controller grab/source cleanup
- direct poke
- physical Immersive Rail hand interaction
- Spatial Card Rail leveler/VFX
- Email keyboard
- `main.js`
- `JamOSXRAdapter.js`

## Validation
- 361 source runtime JS files parse with Node syntax checking.
- 361 deploy runtime JS files parse.
- 588 relative ESM imports resolve in source runtime tree.
- Exact `src/` ↔ `dist/src/` runtime parity.
- PASS69.486 registry/arbiter functional test passes for both mixed orientations, same-side controller priority, hand restore, source-object rebind detection, and source-local lock release.
- Gesture/re-entry functional checks pass for Rail aim request vs focused-card validation, pointer phase preservation with rearm, and thumb-middle source-reentry latch.
- Protected PASS69.485 aim, physical Rail, mixed controller ownership, leveler, and app entry files hash-identical to the prior checkpoint.

## Headset acceptance still required
Static/tool validation cannot prove Quest runtime source exposure timing, ergonomics, or browser tracking behavior. Treat PASS69.486.2 as the only deploy to test for these two passes.
