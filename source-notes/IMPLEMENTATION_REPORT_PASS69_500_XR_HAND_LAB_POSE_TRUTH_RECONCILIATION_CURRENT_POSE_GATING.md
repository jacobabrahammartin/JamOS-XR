# PASS69.500 Implementation Report

## Scope

PASS69.500 corrects the Jam OS XR hand/controller floor-origin failure discovered before this implementation pass. The Default WebXR Hand Lab v1.0.4 was used as a known-good control for current-pose validity and held-controller behavior. The pass does **not** transplant the Lab runtime into Jam OS; it finishes the already-started migration by feeding Jam's existing ownership/presentation systems trustworthy current-frame pose state.

## Root cause addressed

Jam OS had several paths where **source existence or presentation policy could imply spatial visibility even when the current XR frame did not contain a valid pose**. Under `local-floor`, an unresolved/default transform is at floor origin, matching the observed hands/controllers parked in the floor.

The Hand Lab instead distinguishes source presence from current pose. PASS69.500 establishes that same invariant in Jam OS.

## Production changes

### `src/xr/input/XRInputSourceRegistry.js`
- `updateFromSession()` now observes standard `session.inputSources` plus additional articulated hand sources from `session.trackedSources`.
- Dedupe uses reusable scratch structures.
- Tracked-source controllers are intentionally excluded in this pass because Jam does not yet own the Lab's tracked-controller bridge.
- Existing per-side owner arbitration remains intact.

### `src/XRInputRaycaster.js`
- Adds per-controller current pose phases: `unavailable`, `awaiting-current-pose`, `tracked`, `pose-lost`.
- Samples `XRFrame.getPose(gripSpace, referenceSpace)` and `XRFrame.getPose(targetRaySpace, referenceSpace)` directly.
- Controller model visibility requires current grip pose.
- Spatial ray/interactions require current target-ray pose.
- Controller motion history resets across pose loss so reacquisition is not interpreted as teleport motion.
- Current pose state is invalidated when the XRSession object changes.
- Source ownership and gamepad observation remain separate from spatial pose validity.

### `src/xr/controllers/XRControllerEntryPresentationAuthority.js`
- PASS69.499 entry materialization is preserved.
- Adds `awaiting-pose` / current-pose state gating.
- Entry VFX cannot start until the controller has a valid current grip pose and resolved model geometry.
- Pose loss during entry restores original body materials and disposes transient hologram/voxel resources.
- A controller that already completed entry does not replay entry merely because tracking briefly disappears.

### `src/xr/hands/XRHandPresentationAuthority.js`
- Controller ownership may request dynamic-grasp presentation policy but cannot manufacture spatial hand existence.
- Automatic controller-grasp materialization now waits for current articulated hand joints.
- Warm presentation policy may remain semantically warm while the renderer spatially withholds an unposed hand.

### `src/xr/hands/XRHolographicHandRenderer.js`
- Removes `retained` as a fresh-session rendering bootstrap.
- Adds hand spatial phases: `awaiting-current-pose`, `tracked`, `degraded`, `pose-lost`.
- Fresh session establishes a hand only after a complete current-session visual rig is observed.
- After establishment, partial current tracking may degrade gracefully; zero current joints hides the root.
- `beginSession()` invalidates prior-session spatial/grasp truth while preserving loaded hand assets/materials.

### `src/xr/hands/XRControllerHandGraspSolver.js`
Preserves the existing Lab-derived relationship/calibration architecture:
- acquire score `0.66`
- release score `0.30`
- pickup confirmation `0.18 s`
- release confirmation `0.35 s`
- 20-sample grip→palm calibration
- controller-rooted rigid palm + real optical finger articulation

Corrections:
- The solver now consumes explicit current grip pose snapshots rather than treating the Three.js grip Object3D as proof of current tracking.
- Adds the Lab's `0.45 s` tracking-loss grace for an already-confirmed held relationship.
- Relationship confidence may survive that grace, but spatial controller-rooted palm authority stops immediately when the grip pose is invalid; the real optical hand becomes the presentation source.
- Accepted calibration may be reused for same-relationship pose reacquisition; incomplete calibration samples restart.

### `src/xr/hands/XRImmersiveHandRuntimeAuthority.js`
- Explicitly resets the hand sampler at session start.
- Begins a new holographic-hand spatial session without reloading assets.
- Prevents previous-session coordinates from being admissible current-session pose evidence.

## Explicitly protected

No production changes were made to:
- `XRHandJointSampler.js`
- Jam hand gesture resolvers
- CardRail hand telekinesis / poke / grab behavior
- index aim / hand pointer lifecycle
- hand materialization/dematerialization effects
- controller wireframe authority
- controller input/ray/grab subsystem implementations
- `main.js`
- `JamOSXRAdapter.js`
- XR-browser-web navigation/ownership authority

Synthetic controller-driven hands remain retired.

## Expected runtime behavior

### XR entry
1. Controller source may connect.
2. Controller remains `awaiting-current-pose`; no model/ray at floor origin.
3. Current grip pose arrives; controller model is spatially eligible.
4. PASS69.499 entry VFX begins at the real tracked controller.
5. Holographic hand remains withheld until current-session articulated pose truth is established.
6. Native WebXR joints drive hand/finger/thumb articulation.
7. Existing held classifier and 20-sample calibration establish controller-rooted palm relationship when evidence qualifies.

### Temporary controller pose loss
- controller body hides when grip pose is unavailable;
- ray interaction stops when target-ray pose is unavailable;
- already-held semantic relationship may survive up to 0.45 seconds;
- the visual hand immediately falls back to current raw optical articulation rather than freezing to stale controller pose;
- pose reacquisition does not replay completed XR-entry VFX.

## Verification

Automated/static/probe verification: **135/135 passed**.

The suite covers:
- all seven modified modules parse with Node;
- exactly seven production `src/` files differ from PASS69.499;
- protected interaction/gesture files are byte-identical;
- all PASS69.497B XRWB authority hashes still match;
- Lab-derived held/calibration constants are unchanged;
- no new `setTimeout` / `setInterval` orchestration was introduced;
- executable source-registry and hand-presentation behavior probes pass.

A separate final source import audit also confirmed **zero missing relative JavaScript imports** in the `src/` tree.

Physical headset testing is still required; automated verification cannot prove Quest tracking quality or visual alignment.
