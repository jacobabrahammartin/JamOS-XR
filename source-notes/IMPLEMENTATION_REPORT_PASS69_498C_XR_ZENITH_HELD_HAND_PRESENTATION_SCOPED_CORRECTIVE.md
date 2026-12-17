# PASS69.498C — XR Zenith Held-Hand Presentation Scoped Corrective

## Baseline and rejection boundary

PASS69.498C starts again from the untouched PASS69.497B source snapshot. The rejected PASS69.498 runtime is not used as a baseline and none of its authority/source-registry/ray-gating changes are carried forward.

## Runtime scope

Exactly two runtime JavaScript files are intentionally changed:

1. `src/xr/hands/XRControllerHandGraspSolver.js`
2. `src/xr/hands/XRHolographicHandRenderer.js`

No DOM/XR session boundary, browser presenter, controller-ray, global input ownership, XRWB, source registry, hand lifecycle, interaction, shader, materialization, voxel, or controller-VFX authority is modified.

## Held-hand integration

The existing PASS69.497B live-hand path remains authoritative for raw WebXR joints. When the existing same-side controller/hand grasp solver reaches its already-established `HELD` relationship:

1. The visible hand remains on raw tracking while 20 stable controller-grasp-frame to tracked-palm samples are collected.
2. Unstable relative pose samples reset the bounded sample run instead of committing a one-frame startup transform.
3. A consensus grip-to-palm translation and quaternion are accepted only when positional/angular residual quality passes the calibration threshold.
4. After acceptance, controller grip pose rigidly owns whole-hand visual translation/orientation.
5. Current raw optical joints are converted to the current raw-palm local frame and reconstructed beneath the frozen controller-rooted palm frame.
6. Raw WebXR joint samples are never rewritten. Poke, pinch, grab, gestures, Card Rail interaction, and Arc interaction continue reading the original PASS69.497B sampler.
7. During release, the controller-rooted visual can remain active through the existing `RELEASING` phase. When that relationship ends, the existing bounded live-pose bridge is used only to return the visual hand to raw tracking; it is not a held-controller follower.

## Controller relationship isolation

PASS69.498C does not use held state to gate controllers. `XRInputRaycaster.js` is byte-identical to PASS69.497B. Controller rays, cursor behavior, button edges, controller visibility, interaction arming, source ownership, and session behavior therefore remain exactly on the proven PASS69.497B path.

The existing `XRControllerGraspFrame` is only read as a visual transform anchor by the hand grasp solver. It is not made into a new global authority.

## Real-hand vs synthetic controller presentation

When a real articulated hand source is present, the renderer will not substitute the controller-button-driven synthetic fallback pose if live joints temporarily become unusable. The real-hand presentation path either uses current live joints, partial real joints, or retains the last real presentation until real tracking is usable again.

The pre-existing synthetic controller-only presentation remains confined to the separate condition where there is no articulated hand source at all. It is not allowed to replace a present real hand.

## Thumb/index controller contact

Contact correction runs only when the new live controller-rooted presentation is active.

- Controller contact surfaces come from actual loaded controller mesh triangles.
- Controller geometry is discovered/cached only when the controller model hierarchy changes, not by scene traversal every XR frame.
- Only the index and thumb distal presentation chains are corrected.
- Raw WebXR joints are untouched.
- Non-penetrating fingers receive zero correction.
- Penetrating fingers receive a bounded minimum outward visual projection with 4 mm visual clearance and a 12 mm maximum correction.
- No physics engine, rigid-body finger solver, controller-button finger animation, timer, or new frame loop is introduced.

## Shader preservation

`XRHolographicHandMaterial.js` is unchanged. During controller-rooted/contact-corrected presentation only, its existing index/thumb world-position uniforms are fed from the final rendered bones so shader accents stay registered to the visible fingers. Free-hand shader input remains the original raw joint positions.

The materialization, dematerialization, voxel-hand, and controller-wireframe shader files are byte-identical to PASS69.497B.

## Explicitly protected runtime

See `PROTECTED_SCOPE_MANIFEST_PASS69_498C.json`. Critical protected files include `src/main.js`, `src/JamOSXRAdapter.js`, `src/XRInputRaycaster.js`, `src/xr/input/XRInputSourceRegistry.js`, `XRImmersiveHandRuntimeAuthority.js`, `XRHandPresentationAuthority.js`, `XRHandJointSampler.js`, all existing poke/grab/gesture authorities, hand materialization/shader files, controller wire VFX, and the PASS69.497B XRWB committed-slot authority set.

## Physical validation status

Static/source validation can prove scope and syntax, but cannot prove headset optical/controller registration. Quest testing remains required for the new visual relationship/contact behavior. Any controller-ray, DOM/immersive-boundary, hand-visibility, materialization, gesture, or XRWB regression is an immediate reject condition because none of those systems are within this pass's authorized scope.
