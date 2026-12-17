# PASS69.486.1 — XR Gesture Independence + Retracted Telekinesis Repair

## Baseline
PASS69.486 XR Per-Side Mixed-Modality Ownership Hardening.

## Purpose
Restore the intended architectural contract that pointer lifecycle controls the user-facing/general distance pointer, not the existing hand gesture vocabulary. In particular, a retracted hand pointer must still be able to use the already-authored Immersive Card Rail telekinesis gesture without waking general UI hover or rendering a beam.

## Root cause
`XRImmersiveHandRuntimeAuthority` used `XRHandPointerLifecycleAuthority.requiresDistanceAim()` as the only wake condition for `XRStructuralPointerFrameResolver` and `XRIndexAimResolver`. Because `retracted` returns false, `XRHandRayPointerSystem` never received usable aim and returned before Immersive Rail telekinesis could acquire its focused card. Physical Rail interaction and bilateral Back were architecturally separate, but the telekinetic Rail gesture still depended on the hand-ray acquisition path.

## Repair
- Added explicit hand-ray participation states in `XRHandRayPointerSystem`:
  - `dormant`
  - `rail-gesture-only`
  - `general`
- A retracted pointer remains `dormant` normally.
- A retracted hand enters `rail-gesture-only` only while the existing Rail gesture authority says that hand is a valid telekinesis participant and the physical index-thumb pinch is active/starting, or while an already-established telekinesis capture must finish.
- `rail-gesture-only` wakes the existing PASS69.485 ARK/index aim math through a narrow internal participation token. It does not change the actual pointer lifecycle state.
- Added interaction type `hand-rail-gesture`; only immersive generated Rail card targets are registered for it.
- The Rail-only lane raycasts only that interaction type. It cannot acquire Contact, Email, Projects, keyboard, ordinary buttons, or other general hand-ray targets.
- No visible beam/general reticle/normal hover is shown in Rail-only mode. The same wearable ring remains on the index while the pointer is retracted.
- A Rail-only candidate may begin the existing telekinesis capture while the pinch is already held; this prevents requiring a fragile one-frame `pinchJustStarted` coincidence after aim wakes.
- Captured Rail telekinesis continues through the existing capture/update/release grammar and keeps the visible pointer retracted.
- General extended-pointer behavior is unchanged.

## Runtime change fence
Modified only:
- `src/xr/hands/XRHandRayPointerSystem.js`
- `src/xr/hands/XRImmersiveHandRuntimeAuthority.js`

No runtime modules were added or removed.

## Protected unchanged from PASS69.486
- `XRImmersiveCardRailGestureSystem.js` — original Rail telekinesis and bilateral Back grammar unchanged
- `XRImmersiveCardRailHandInteraction.js` — physical Rail press/swipe unchanged
- `XRHandPointerLifecycleAuthority.js` — retracted/default state and ring toggle unchanged
- `XRStructuralPointerFrameResolver.js` — PASS69.485 dual-arc/web-clasp math unchanged
- `XRIndexAimResolver.js` — PASS69.485 direction authority unchanged
- `XRHandConfirmGestureResolver.js`
- `XRPhysicalPokeSystem.js`
- `XRInputSourceRegistry.js` — PASS69.486 mixed-modality authority unchanged
- `XRInputArbiter.js`
- `XRControllerGrabDragSystem.js`
- `XRHolographicHandRenderer.js`
- Spatial Card Rail leveler/VFX
- reusable Email keyboard
- `main.js`
- `JamOSXRAdapter.js`

## Performance behavior
- Retracted + no Rail pinch intent: structural aim, distance raycast, general hover and hit processing remain dormant.
- Retracted + valid Rail pinch intent: only canonical structural/index aim and Rail-only target acquisition wake.
- No additional XRFrame sampling.
- No scene traversal or second ray system.
- No new recurring timer/watchdog.
- Existing canonical aim is shared; the gesture lane does not duplicate ARK/index calculations.

## Static validation
- 361 source runtime JS modules parse.
- 361 deploy runtime JS modules parse.
- 588 relative ESM imports resolve in both trees.
- Source/deploy runtime parity is exact.
- Runtime change fence: 2 modified, 0 added, 0 removed.
- Protected gesture/pointer/ARK/mixed-modality files hash-identical to PASS69.486.

## Quest headset release gates
1. Retract both hand pointers and confirm the visible beams/general ray hover stay off.
2. With a retracted pointer, pinch the focused Immersive Rail card and confirm telekinetic press/swipe works.
3. Keep the pointer retracted throughout the Rail capture; no beam/target reticle should appear.
4. Retracted physical Rail press/swipe remains unchanged.
5. Retracted bilateral two-open-hand Back remains unchanged.
6. Direct poke and near Contact interactions remain unchanged.
7. Extended pointer behavior, PASS69.485 ARK pinch stabilization and Contact distant scrolling remain unchanged.
8. PASS69.486 left-hand/right-controller and left-controller/right-hand handoff behavior remains unchanged.
9. One hand + one controller still cannot qualify bilateral Back.
10. Repeated retract/extend cycles do not leave stale Rail captures or hover.

Quest headset acceptance is still required before PASS69.486.1 is considered headset-proven.
