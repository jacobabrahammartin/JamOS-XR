# PASS69.501 — Hand Presentation Eligibility / Held-Relationship Evidence Separation

## Baseline
PASS69.500R1 corrected runtime source snapshot.

## Scope
Exactly three production runtime files changed:

1. `src/JamOSXRAdapter.js`
2. `src/xr/hands/XRHolographicHandRenderer.js`
3. `src/xr/hands/XRControllerHandGraspSolver.js`

No sampler, gesture, CardRail, Search, XRWB, controller input, controller-entry VFX, or session ownership files were changed.

## Correction 1 — presentation truth is no longer grasp-evidence truth
PASS69.500R1 still used the grasp solver's strong hand-evidence check to admit the holographic hand spatially. PASS69.501 removes that coupling.

The existing holographic hand may now consume any current real WebXR articulated joint evidence. The renderer's spatial phase is resolved from current joint application:

- `awaiting-current-pose`
- `tracked`
- `degraded`
- `pose-lost`

Zero current joints never makes the hand spatially visible.

## Correction 2 — exact Hand Lab relationship snapshot
Controller-held physical relationship classification now requires the same articulated hand snapshot joints used by the known-good Hand Lab:

- wrist
- thumb tip
- index tip
- middle tip
- ring tip
- pinky tip
- index metacarpal
- middle metacarpal
- pinky metacarpal

This stronger evidence is used only to prove controller holding. It does not decide whether a real optical hand can render.

Existing Lab-derived relationship constants remain unchanged:

- held score: `0.66`
- released score: `0.30`
- pickup confirmation: `0.18 s`
- release confirmation: `0.35 s`
- controller pose-loss held grace: `0.45 s`
- stable grip→palm calibration: `20` samples

Real WebXR joints remain the finger/thumb articulation source.

## Correction 3 — typed spatial state only
`currentSessionPoseEstablished` is removed. Current-session spatial readiness is represented exclusively through the existing typed spatial phase transition table. No replacement boolean was added.

## Correction 4 — legacy duplicate hand presenter fully removed from adapter
`JamOSXRAdapter` no longer imports, constructs, protects, installs, uninstalls, or disposes `XRHandPresenceMeshes`. The file remains in the historical source tree but has no runtime ownership path from the adapter. The authoritative immersive holographic-hand runtime is the sole normal hand presenter.

## Explicitly preserved
- `XRHandJointSampler`
- `XRHandPresentationAuthority`
- `XRImmersiveHandRuntimeAuthority`
- `XRInputSourceRegistry`
- controller source/input ownership
- controller rays and gamepad input
- PASS69.499 controller-entry materialization/VFX
- pinch, poke, grab, Back, CardRail telekinesis, index aim
- Search runtime and search rail
- PASS69.497B XRWB authority
- left/right independent modality behavior
- no synthetic controller-driven hand anatomy restored

## Deployment asset integrity
PASS69.501 Netlify distribution is built on the recovered full-asset PASS69.500R1 deploy and preserves 425 GLBs. The entire PASS69.501 `src/` tree replaces deploy `src/`, so no older 497C runtime code is inherited.

Static verification resolves all 107 concrete GLB URLs found in current runtime source and all 39 explicit GLB entries in `JamOSXRAssetManifest.js`.

## Headset authority
Static verification cannot certify Quest tracking quality. The headset test should confirm both hands appear at current optical positions, never at local-floor origin, and controller holding enters/exits cleanly while fingers and thumbs continue following real optical joints.
