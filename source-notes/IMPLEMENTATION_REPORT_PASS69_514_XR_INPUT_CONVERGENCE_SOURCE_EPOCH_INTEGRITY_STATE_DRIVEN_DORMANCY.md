# PASS69.514 — XR Input Convergence / Source-Epoch Integrity / State-Driven Dormancy

## Baseline

Implemented from the authoritative PASS69.513 runtime source/deploy pair.

This is a surgical convergence/dormancy pass. It does **not** implement the larger passive-preparation / persistent-static-resource lifecycle proposed for PASS69.515.

## Purpose

PASS69.510–69.513 repaired controller entry/physical truth, direct re-grab, independent manual hand presentation, anatomical contact-chord arming, and atomic complete-hand visual pose authority. Two follow-up audits found that the steady-state runtime still performed duplicate physical/ownership reconciliation and kept several inactive systems awake.

PASS69.514 establishes the runtime invariant:

`current source truth -> current physical relationship -> one per-side ownership commit -> one hand-lane reconciliation -> visual/gesture/direct-interaction dispatch`

No FPS thresholds, frame budgets, N-frame waits, semantic `update(dt)` accumulation, readiness timers, or polling loops were added.

## Production delta — exactly 10 existing files

1. `src/XRInputRaycaster.js`
2. `src/JamOSXRAdapter.js`
3. `src/main.js`
4. `src/xr/controllers/XRControllerEntryPresentationAuthority.js`
5. `src/xr/controllers/XRControllerLocatorAuthority.js`
6. `src/xr/hands/XRControllerHandGraspSolver.js`
7. `src/xr/hands/XRHandSprawlGestureResolver.js`
8. `src/xr/hands/XRHandVoxelCertificationPresenter.js`
9. `src/xr/hands/XRHolographicHandRenderer.js`
10. `src/xr/hands/XRImmersiveHandRuntimeAuthority.js`

No production files were added or removed.

## 1. One current physical/ownership transaction per side

`XRImmersiveHandRuntimeAuthority.update()` no longer performs an ownership reconciliation before the holographic renderer and then repeats it after the renderer discovers fresh controller grasp truth.

The new ordering is:

1. sample current hand joints;
2. obtain current controller snapshots;
3. `XRHolographicHandRenderer.observeControllerRelationships(...)` updates controller↔hand relationship truth **without visual skeleton mutation**;
4. publish that fresh physical state to the input registry;
5. publish current hand activity evidence;
6. run `reconcilePerSideOwnership(nowMs)` exactly once;
7. reconcile each hand interaction lane once;
8. resolve manual presentation-command ownership;
9. commit visual presentation;
10. dispatch gesture/direct interaction from the committed lane state.

This preserves the safety behavior where controller interaction still requires neutral re-arm after ownership acquisition, but removes the old same-update "previous relationship -> ownership -> fresh relationship -> ownership again" churn.

## 2. Controller source/session epoch integrity

PASS69.513 protected full-hand visual truth with source/pose epochs. PASS69.514 applies equivalent identity discipline to controller grasp truth.

`XRInputRaycaster` now owns a monotonic per-controller `controllerSourceEpoch`. It advances across:

- current controller source acquisition;
- source loss;
- same-side `XRInputSource` object rebind;
- XR session identity change.

`XRControllerHandGraspSolver` stores the observed controller source reference + source epoch per side. A mismatch invalidates source-specific relationship/calibration state before current evidence is classified.

Invalidated state includes:

- HELD/RELEASED candidate history -> `unknown`;
- accepted held calibration and sample history;
- controller-relative bridge history;
- held-contact state;
- cached controller profile relationship state.

The invalidation does **not** fabricate `released` and does not directly assign hand ownership. Current evidence must establish the new source relationship.

## 3. Absolute-time physical hysteresis

Controller pickup/release/tracking-loss qualification no longer uses semantic accumulation such as:

`candidateSeconds += dt`

The physical state record now carries state-entry timestamps. Qualification is derived from absolute elapsed time, for example:

`nowMs - stateEnteredAtMs >= RELEASE_HOLD_MS`

The existing thresholds remain 180 ms pickup, 350 ms release, and 450 ms current-grip-pose-loss grace.

This is deterministic time-domain hysteresis without timers, intervals, frame counters, or refresh-rate-dependent frame counts. `dt` remains available only where bounded visual pose interpolation legitimately needs it.

## 4. Typed manual-presentation command lane

PASS69.512's gesture meaning is preserved:

`strict fist -> dual anatomical contact chord -> SPRAWL_PRIMED -> deliberate fast sprawl -> manual presentation commit`

The helper contacts still do **not** materialize/dematerialize a hand directly.

PASS69.514 adds a typed runtime lane:

- `DORMANT`
- `OWNED`

The lane becomes owned only after deliberate contact-chord intent, specifically the resolver's command phases `CONTACT_CHORD_CANDIDATE`, `SPRAWL_PRIMED`, `SPRAWL_ARMED`, and `RELEASE_REQUIRED`. A generic fist does not own the command lane.

On the transition to `OWNED`, competing same-hand interactions are cancelled/released without resetting the sprawl resolver itself. While owned, that hand is excluded from ordinary CardRail/limb gesture and direct-interaction dispatch. After release/re-arm, ordinary interaction requires a fresh neutral acquisition.

## 5. Locator cannot reinterpret the manual command

`XRControllerLocatorAuthority` now receives the manual-presentation lane predicate from the immersive hand runtime.

If the same hand is executing the manual presentation command, locator search recognition for that side is suppressed and any active search gesture is returned to `IDLE`. This prevents the open-hand posture following a committed sprawl from simultaneously being interpreted as the lost-controller search gesture.

The locator's open/vertical-hand geometry also sleeps unless at least one side has actual locator-search recognition work.

`FOUND != PICKUP` is unchanged.

## 6. Controller model enrollment is event-driven

The controller profile presentation path no longer uses readiness re-audits based on:

- `requestAnimationFrame(...)`;
- the 500 ms `setTimeout(...)` profile re-scan;
- the 1-second periodic controller-model audit.

Instead, each controller model subtree is enrolled from actual `childadded` mutation edges. Existing descendants receive listeners once; a newly added descendant subtree is enrolled once. Presentation-generated wireframe/entry overlay objects are explicitly excluded from enrollment recursion.

For each real profile subtree, the existing authorities prepare:

- exposure-independent materials;
- controller wireframe overlays;
- controller entry presentation mesh mapping.

`XRControllerEntryPresentationAuthority` now accepts an `observationRoot` so a late subtree can be observed without rescanning the entire canonical model root.

## 7. State-driven steady-state dormancy

### Stable manually dematerialized hand

Physical relationship and optical input truth remain active, but `XRHolographicHandRenderer` skips the complete 25-bone visual-rig commit while the presentation sample is stably `DEMATERIALIZED + hidden`.

This does not alter PASS69.513's atomic visual-rig authority. When presentation wakes, a current `COMPLETE_CURRENT` visual pose still must successfully commit before the full hand/voxel can appear.

### Anatomical contact resolver

The thenar/index anatomical contact geometry is no longer evaluated while the resolver is semantically neutral. Contact computation wakes only in phases that can legitimately progress the manual command or release/re-arm it.

### Developer helper visualization

Developer visualization now has a typed `DORMANT / ACTIVE` presentation phase. When dormant, no helper mesh position/quaternion/scale/material/matrix updates are performed. The invisible anatomical detector remains functional.

### Controller VFX

`XRInputRaycaster` now calls controller entry/wireframe `update()` only when each authority's existing `hasActiveFrameWork()` says time-varying work exists.

### Locator search recognition

Open-hand/finger-chain/vertical-palm recognition sleeps while no controller is locatable and no search gesture is active.

## 8. Normal-runtime frame counting cleanup

The optional performance HUD remains available, but `pass69125XRLoopFrameCount` increments only when that HUD is explicitly enabled.

`XRHandVoxelCertificationPresenter` no longer increments its transition frame diagnostic during ordinary materialization transitions.

The controller `poseFrameId` was deliberately **not** removed. It is a current-pose transaction identity used to certify same-sample spatial data, not a timing threshold or N-frame readiness mechanism.

## Explicitly protected / unchanged

The following remain byte-identical to PASS69.513:

- `src/xr/hands/XRHandPresentationAuthority.js`
- `src/xr/hands/XRHandJointSampler.js`
- `src/xr/controllers/XRControllerWireframeVFXAuthority.js`
- `src/xr/hands/XRImmersiveCardRailGestureSystem.js`
- `src/CardRail.js`
- `src/BrowserAnimationOwnershipGate.js`
- `src/DOMPresenterEventGuard.js`

Conceptually protected:

- PASS69.512 `AUTOMATIC / MANUAL_MATERIALIZED / MANUAL_DEMATERIALIZED` visibility policy;
- animation phase remains separate from visibility policy;
- left/right manual independence;
- helper contacts are arming-only;
- fast sprawl remains the manual presentation commit;
- PASS69.513 `COMPLETE_CURRENT` 25/25 whole-hand visual authorization;
- partial joints remain available to legitimate joint-specific consumers;
- direct controller re-grab and `unknown != released` behavior;
- `FOUND != PICKUP`;
- XRWB / DOM CardRail ownership architecture.

## Deliberately deferred to PASS69.515

PASS69.514 does **not** change the larger XR lifecycle that currently constructs/starts hand static resources during immersive startup and disposes them on XR exit.

The next lifecycle-focused pass may introduce a typed passive-preparation lifecycle such as:

`DORMANT -> PREPARING -> PREPARED -> SESSION_ACTIVE -> PREPARED`

so hand GLBs/materials/voxel maps can be prepared outside the immersive critical path and retained across sessions while all session/source/pose/ownership truth is invalidated on exit. That larger lifecycle change was intentionally kept out of this pass to reduce regression risk.

## Static validation

- Source JS: 386 files passed `node --check`.
- Deploy JS: 388 files passed `node --check`.
- Relative ESM imports: 625 resolved / 0 missing in source; 625 / 0 missing in deploy.
- Production delta vs PASS69.513: exactly the 10 files listed above; no production additions/removals.
- Changed source/deploy production files are byte-identical.
- Source GLBs: 31.
- Deploy GLBs: 425.
- No `node_modules` in either tree.
- Deploy root retains `index.html`, `_headers`, and `_redirects`.
- Exact ten-file patch dry-run passed against PASS69.513 candidate files.

**No physical Quest test or application runtime test was performed.** Headset acceptance remains the user's manual test step.
