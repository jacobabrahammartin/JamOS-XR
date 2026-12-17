# PASS69.513 — Atomic Hand Visual-Rig Pose Authority / Floor-Origin Elimination

## Baseline
PASS69.512 Manual Hand Presentation State Isolation + Anatomical Contact-Chord.

## Problem proven by audit
The active holographic hand renderer could write whichever WebXR joints were current and only afterward decide whether enough joints existed to expose the complete 25-bone SkinnedMesh. A wrist-valid 20/25 sample could therefore expose one skeleton containing current XR transforms plus untouched bind/stale transforms. The voxel/materialization presenter consumed the same mixed skeleton bone texture. This can create a hand-shaped/color-changing artifact near local-floor origin while the real tracked hand remains correct.

The old historical XRHandPresenceMeshes presenter is not restored or reintroduced. Degraded/partial optical tracking remains intentional input evidence and is preserved.

## Production repair
Exactly four existing production files changed.

### XRHandJointSampler.js
- Adds typed `XR_HAND_VISUAL_RIG_STATE`: `UNRESOLVED`, `COMPLETE_CURRENT`, `INCOMPLETE_CURRENT`, `LOST`.
- Adds transition-table-driven source/sample events.
- Adds per-side `visualRigSourceEpoch` and `visualPoseEpoch`.
- Removes `capabilities.fullVisualRigValid` as a competing boolean authority.
- Partial joints remain fully available to joint-specific consumers.

### XRHolographicHandRenderer.js
- Removes the old `>= 20 joints + wrist` full-hand presentation threshold.
- Visual-rig state is consumed from the sampler rather than recomputed locally.
- `COMPLETE_CURRENT` is the only state that can attempt a complete visual commit.
- Whole-rig raw fallback validates all 25 joints/bones before the first bone write.
- Root visibility additionally requires the *current source epoch and current visual pose epoch* to have successfully committed. A complete sampler frame with a rejected commit remains withheld.
- Legacy `spatialPhase` remains diagnostic-only and is mapped from the new typed state; it is no longer presentation authority.

### XRControllerHandGraspSolver.js
- Splits physical relationship observation from visual skeleton mutation.
- `observeTrackedRelationship()` still consumes legitimate partial optical evidence for held/released/pickup/release hysteresis and calibration state.
- `commitTrackedVisualPose()` requires `COMPLETE_CURRENT` and a complete 25-joint/bone cohort before any full-rig write.
- Controller-rooted presentation remains the existing bounded relationship correction; no synthetic controller hand was added.

### XRHandVoxelCertificationPresenter.js
- Consumes the renderer's shared visual-rig authorization record and source/pose epochs.
- Unauthorized/incomplete/lost rigs are withheld before voxel skeleton/bone-texture synchronization.
- Base holographic hand and voxel transition therefore cannot disagree about spatial pose eligibility.

## Protected behavior
PASS69.512 manual presentation policy and contact-chord work remains byte-stable:
- `XRHandPresentationAuthority.js` unchanged.
- `XRHandSprawlGestureResolver.js` unchanged.
- `XRImmersiveHandRuntimeAuthority.js` unchanged.
- Left/right manual targets remain independent.
- Anatomical helper contacts still only arm the sprawl; sprawl still commits the manual command.
- Controller entry, locator, wireframe, ray, CardRail and XRWB files are unchanged.

## Resulting invariant
Partial optical tracking can remain useful input evidence, but it can never partially mutate or spatially expose a complete hand SkinnedMesh. A complete hand/voxel may exist spatially only after one coherent `COMPLETE_CURRENT` 25-joint sample has been successfully committed for the exact current source/pose epoch.

## Validation performed
Static validation only. No Quest/headset/application runtime test was performed.
- 385/385 source JS modules parse with `node --check`.
- 385/385 deploy JS modules parse with `node --check`.
- 625 relative ESM imports resolve in source.
- 625 relative ESM imports resolve in deploy.
- Exactly four existing production files differ from PASS69.512 before documentation is added.
- Changed source/deploy production files are byte-identical.
- 31 source GLBs preserved.
- 425 deploy GLBs preserved.
- no `node_modules`.
