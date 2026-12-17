# PASS69.486 — XR Per-Side Mixed-Modality Ownership Hardening

## Baseline
PASS69.485 XR Dual-Arc Web-Clasp Emitter Stabilization.

## Purpose
Make left/right hand/controller participation deterministic and source-local without changing PASS69.485 ARK/index aim behavior.

## Implementation
- `XRInputSourceRegistry` now records both hands and controllers per handed side.
- Opposite-side sources coexist (`hand:left + controller:right`, `controller:left + hand:right`).
- During brief same-side overlap, controller presence owns that side only; the opposite side is untouched.
- Controller source acquisition/rebind starts interaction-unarmed and requires one neutral actuator sample (trigger, squeeze, aux, thumbstick button, and stick axes neutral) before semantic input can begin.
- Returning/rebound hand sources likewise require one neutral thumb-index/runtime-select sample before direct/ray interactions resume.
- A same-side hand yield cancels only that hand's hand-ray, direct-poke, immersive-card, and arbiter ownership. Pointer lifecycle preference is intentionally preserved.
- Controller loss/rebind cancels only that controller's active grab/arbiter ownership, clears its transient hover/press state, and resets its haptic actuator when supported.
- Holographic hand presentation is suppressed only on the side currently owned by a controller.
- Bilateral Back consumes only active, neutral-armed hand lanes; a controller never impersonates the missing hand.
- Full XR session teardown remains global and unchanged.

## Runtime change fence
Modified only:
- `src/xr/input/XRInputSourceRegistry.js`
- `src/XRInputRaycaster.js`
- `src/XRInputArbiter.js`
- `src/xr/controllers/XRControllerGrabDragSystem.js`
- `src/xr/hands/XRImmersiveHandRuntimeAuthority.js`
- `src/xr/hands/XRPhysicalPokeSystem.js`
- `src/xr/hands/XRHolographicHandRenderer.js`

No runtime modules were added or removed.

## Protected unchanged from PASS69.485
- `XRStructuralPointerFrameResolver.js`
- `XRIndexAimResolver.js`
- `XRHandRayPointerSystem.js`
- `XRHandPointerLifecycleAuthority.js`
- `XRHandConfirmGestureResolver.js`
- `XRImmersiveCardRailGestureSystem.js`
- Spatial Card Rail leveler/VFX files
- reusable Email keyboard
- `main.js`
- `JamOSXRAdapter.js`

## Validation
- 361 source runtime JS modules parse.
- 361 deploy runtime JS modules parse.
- 588 relative ESM imports resolve in both trees.
- Source/deploy runtime parity is exact.
- Synthetic per-side registry tests pass opposite-side coexistence, same-side controller priority, hand restoration, and source-object rebind.
- `XRInputArbiter.releaseSource()` test confirms releasing the right controller lock does not release an unrelated left-hand lock.
- Quest headset acceptance is still required.

## Headset release gates
1. Two hands unchanged.
2. Two controllers unchanged.
3. Left hand + right controller work simultaneously.
4. Left controller + right hand work simultaneously.
5. Picking up a controller only yields the same-side hand.
6. Putting it down restores only that hand after neutral re-entry.
7. Held trigger/pinch during handoff cannot synthesize a new transaction.
8. Opposite-side hover/capture/pointer lifecycle survives the handoff.
9. One hand + one controller cannot qualify bilateral Back.
10. PASS69.485 normal aim, ARK pinch, Contact scrolling, Rail telekinesis, pointer ring lifecycle, leveler and keyboard behavior remain unchanged.
