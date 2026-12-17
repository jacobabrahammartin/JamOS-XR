# PASS69.511 — XR Controller Held-Truth / Re-grab / Manual Hand Gesture Repair

## Baseline
PASS69.510 XR Entry Physical Truth Handoff.

## Purpose
Repair the physical Quest regressions reported after PASS69.510 without replacing the existing controller locator, entry presenter, grasp solver, hand presentation authority, or input ownership architecture.

## Definitive audit findings

### 1. Unproven HELD was still promoted directly to RELEASED
`XRControllerHandGraspSolver` entered the strong-evidence path with a physical state of `unknown`, but any sample that did not reach `LAB_HELD_SCORE` fell through immediately to `released`. PASS69.510 then correctly consumed that `released` value at entry completion and dematerialized the controller body. This made a controller disappear even while physically held whenever startup hand/controller relationship evidence had not yet crossed the HELD threshold.

PASS69.511 keeps `unknown` semantically unresolved. A cold/entry controller can become `released` only after strong current hand geometry places the palm at or beyond the existing far-distance boundary and that release evidence persists for the existing 0.35 s release hysteresis. Wrist-only partial evidence can continue release only for an already established `held` / `release-candidate` relationship; it can no longer manufacture a cold-entry release.

### 2. Pickup-candidate cancellation erased its origin
A pickup candidate that lost complete hand evidence was forced to `released`, even when that candidate originated from an unresolved startup relationship rather than a proven released controller. PASS69.511 records a typed `candidateOriginState` (`unknown` or `released`) and returns a failed pickup candidate to that origin. No boolean mode is introduced.

### 3. Ordinary re-grab did not use solid-body materialization
The controller body materialization path only started when `HELD_OBSERVED` arrived from `found` or `reacquiring`. A normal pickup from `locatable`, `search-revealed`, or `proximity-revealed` could therefore bypass the authored solid-body pickup animation. PASS69.511 routes `HELD_OBSERVED` from every locator-owned body state into the existing `startLocatorBodyMaterialization()` path. `FOUND != PICKUP` remains unchanged: search/found still cannot manufacture HELD.

### 4. Manual fist→sprawl could be structurally blocked by the general pinch-neutral gate
The manual materialize/dematerialize resolver was sampled only after `reconcileHandLane()` returned interaction-ready. A newly hand-owned lane cannot become interaction-ready while `pinch === true`. The deliberate sealed-fist gesture itself requires thumb/index closure and may legitimately register as a pinch, so the runtime could refuse to sample the gesture precisely while its required fist was being formed.

PASS69.511 samples the existing manual visibility resolver from current **hand-owned optical truth** after physical controller reconciliation but before the general interaction-neutral gate. Controller-owned sides remain ineligible. The existing sealed-fist/sprawl thresholds, phases, per-side independence, and manual presentation authority are unchanged.

## Production files changed
1. `src/xr/hands/XRControllerHandGraspSolver.js`
2. `src/xr/controllers/XRControllerEntryPresentationAuthority.js`
3. `src/xr/hands/XRImmersiveHandRuntimeAuthority.js`

No new runtime module, controller manager, gesture manager, ownership registry, RAF loop, timer, interval, or `update(dt)` presentation orchestrator is added.

## Preserved invariants
- Controller entry animation remains per-side and pose-gated.
- PASS69.510 entry handoff remains in place.
- No origin/floor fallback pose is introduced.
- Controller release still requires the existing 0.35 s hysteresis.
- Controller pickup still requires the existing 0.18 s HELD hysteresis.
- `FOUND` remains locator confirmation only and cannot create pickup/HELD.
- Search remains left→left and right→right.
- Manual hand visibility remains presentation-only and cannot create hand interaction ownership.
- Controller-owned sides cannot arm the manual hand visibility gesture.
- Existing manual gesture shape thresholds are not loosened.

## Physical validation
No Quest/headset test was performed. Physical acceptance is intentionally left to the user's manual headset test.
