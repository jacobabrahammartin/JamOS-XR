# PASS69.510 — XR Entry Physical Truth Handoff

## Scope

This pass repairs controller entry handoff on top of PASS69.509 without replacing the existing controller locator, release, search, found, reacquire, wireframe, hand, ray, or ownership architecture.

The repair is deliberately limited to five existing production files:

- `src/XRInputRaycaster.js`
- `src/xr/controllers/XRControllerEntryPresentationAuthority.js`
- `src/xr/controllers/XRControllerLocatorAuthority.js`
- `src/xr/hands/XRControllerHandGraspSolver.js`
- `src/xr/hands/XRImmersiveHandRuntimeAuthority.js`

`XRControllerWireframeVFXAuthority.js` is intentionally unchanged.

## Proven defects in PASS69.509

### 1. Entry completion declared the controller `held`

`XRControllerEntryPresentationAuthority` completed its visual transaction by assigning the channel phase `held`. That phase was presentation state, but its name and behavior implicitly conflated “entry animation finished” with “physical held truth established.”

This was unsafe for left-down, right-down, or both-down XR entry.

### 2. An initially released controller could not enter the existing locator lifecycle

`XRControllerLocatorAuthority` deliberately required an already established held relationship before ordinary runtime release could commit. That is correct for runtime edge validation, but it left a cold-entry controller that was already released without a legal handoff from entry into `LOCATABLE`.

### 3. Cold/no-source physical state was reported as `released`

The hand/controller grasp solver initialized and no-source-reset physical relationship state as `released`. Absence of evidence is not proof of release. This could manufacture release semantics before the grasp relationship had actually been classified.

### 4. Authored controller body restoration at 60% was blocked

The PASS69.499 entry choreography intended the authored controller body to restore at `BODY_RESTORE_AT = 0.60`. The shared restore helper rejected restoration while an entry transition was active, so the intended 60% restore call could not succeed.

### 5. Voxel topology was quantized on each overlay construction

Entry mesh-map voxel cell discovery repeated geometry sampling and quantization when an overlay was created. That work is deterministic per source mesh and can be cached once when the mesh is enrolled.

## PASS69.510 solution

### Entry presentation and physical truth are now separate

Each controller entry channel tracks a typed physical disposition:

- `UNRESOLVED`
- `HELD_OBSERVED`
- `RELEASED_OBSERVED`

The entry visual transaction remains independent. Left and right can therefore run their normal entry choreography even while physical classification is still resolving.

Entry completion now enters `entry-awaiting-physical-handoff`, not `held`.

If definitive physical truth was already observed during the animation, handoff occurs immediately. If truth is still unresolved, the visual transaction is complete and inactive; no timer, frame counter, or new polling loop waits for it. A later real physical-state edge commits the handoff.

### The existing release/locator lifecycle is reused

A released entry handoff dispatches the existing locator `RELEASE_COMMITTED` event once a current controller point is proven. That invokes the existing PASS69.509 presentation path:

`RELEASE_COMMITTED -> body dematerialization -> wireframe fade -> LOCATABLE`

No “controller-down-at-entry” lifecycle was added.

A held entry handoff dispatches the existing `HELD_OBSERVED` locator event and establishes the existing held relationship history.

### Point validity stays authoritative

A released entry handoff is not allowed to create a locator point. If its handoff arrives before the locator has `CURRENT` point truth, it waits for the existing point-phase transition edge to `CURRENT` and commits on that edge.

There is no `(0,0,0)` fallback, floor fallback, stale-session pose manufacture, or synthetic controller location in this pass.

### Cold physical truth is now `unknown`

The grasp solver now uses `unknown` for initial/no-source/fallback physical relationship state. Genuine `released` continues to come from the existing physical relationship classifier and hysteresis.

### Authored body restoration is repaired

Entry has a narrowly scoped body-restoration operation that still requires current tracked pose and still respects locator wireframe-only ownership, but does not reject merely because the entry visual transition is active. The intended 60% authored-body restoration can therefore occur.

### Voxel topology is cached per source mesh

Quantized voxel cell locations are cached in a `WeakMap` when controller meshes are enrolled. Entry/locator overlay construction reuses that topology instead of resampling and requantizing controller geometry for each materialization.

The cache owns no controller semantics and naturally releases entries with the source meshes.

## Runtime behavior after this pass

### Both controllers physically held at entry

Both controller entry animations run. Physical `HELD_OBSERVED` truth is retained per side. At completion each side hands directly to the existing held runtime presentation.

### One controller held, one put down

Both entry animations run independently. The held side stays in ordinary held presentation. The released side hands to the existing release transaction and becomes locator-ready/invisible exactly as though it had been put down after entry.

### Both controllers put down

Both entry animations still receive their normal presentation opportunity whenever each has current pose/model truth. Each definitively released side then enters the existing release/locator lifecycle independently.

### Physical truth resolves after the visual animation

The entry visual transaction completes and sleeps in `entry-awaiting-physical-handoff`. The next definitive `held` or `released` semantic edge commits the handoff. Candidate/unknown states do not guess.

### Controller picked up later

Nothing new is used. The existing locator flow remains authoritative:

`LOCATABLE -> search/proximity -> FOUND -> REACQUIRING -> HELD_OBSERVED`

`FOUND` remains distinct from `PICKUP`.

## Architecture preserved

This pass adds no:

- new controller manager
- new semantic ownership authority
- RAF loop
- timer loop
- interval
- frame counter
- `update(dt)` semantic orchestrator
- “held at entry” boolean
- Quest-specific delay
- artificial floor/origin pose
- duplicate release/reacquire state machine

The hand runtime continues reporting existing physical relationship truth through the XR input facade. The facade only forwards a physical-state semantic edge to entry presentation when the canonical registry state actually changes.

The locator’s rare pending released-entry case is reconciled only on an existing point-phase transition to `CURRENT`, not by a newly added per-frame pending-state decision.

## Session ordering audit

`JamOSXRAdapter.onStart()` starts the immersive hand runtime and synchronously starts `XRControllerLocatorAuthority` during confirmed immersive startup. The controller entry animation itself requires current pose/model truth and runs for 1080 ms before runtime handoff. Therefore the locator is active before an entry handoff can be emitted; no startup event buffer or timing delay is required.

## Physical testing

Physical Meta Quest testing was **not performed**. This pass is statically validated and packaged for the user’s headset test.
