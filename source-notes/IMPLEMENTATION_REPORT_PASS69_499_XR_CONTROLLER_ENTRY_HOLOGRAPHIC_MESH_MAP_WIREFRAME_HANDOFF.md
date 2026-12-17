# PASS69.499 — XR Controller Entry Holographic Mesh-Map / Early Wireframe Handoff

## Baseline
`JamOS_PASS69_498E_XR_ZENITH_EXACT_LAB_HYSTERESIS_DIRECT_RELEASE_SYNTHETIC_GRASP_RETIREMENT_RUNTIME_SOURCE_SNAPSHOT.zip`

PASS69.498E remains authoritative for hand/controller held-relationship truth. This pass does not modify that architecture.

## Runtime scope
Exactly three runtime files differ from PASS69.498E:
- `src/XRInputRaycaster.js`
- `src/xr/controllers/XRControllerWireframeVFXAuthority.js`
- `src/xr/controllers/XRControllerEntryPresentationAuthority.js` (new)

`src/main.js`, `JamOSXRAdapter`, `XRSessionManager`, controller input/ray/grab systems, the PASS69.498E hand/grip solver and renderer, hand sampling/lifecycle/gestures/materialization, and the locked XR-browser-web file set remain byte-stable.

## Entry authority
`XRControllerEntryPresentationAuthority` is a presentation-only authority. It passively consumes the existing `jamos:xr-session-phase-change` event and arms only on the existing `entry` phase. It does not request, create, confirm, suspend, resume, or end XR sessions.

Left and right controllers have independent channels. There is no pair coordinator and no requirement that both controller models resolve together. When both are already available they receive the same entry timestamp and therefore appear synchronized naturally; when one resolves later it proceeds independently.

## Controller visual sequence
The persistent WebXR controller/grip/input hierarchy remains live throughout the effect.

1. The already-resolved `XRControllerModel` geometry is observed; no second controller GLB/model is loaded.
2. Source controller body materials are saved by exact reference and temporarily replaced with a zero-color-write suppression material. The controller Object3D itself remains visible so child wireframe overlays can render.
3. A temporary dense additive holographic overlay is created from each source controller mesh.
4. A temporary instanced voxel mesh-map is derived from the same controller geometry. It is capped at 1,400 voxel instances per controller.
5. Hologram and voxel uniforms begin at zero alpha.
6. The existing controller wireframe authority is held in `entry-awaiting-model` / `entry-prepared` with geometry allowed to prepare while its shader remains hidden.
7. At 24% of the 1,080 ms entry presentation, the existing wireframe begins a dedicated 220 ms entry handoff toward its already-authored ambient/input profile.
8. At 60%, the exact original controller materials are restored beneath the still-dense holographic/voxel layers.
9. Hologram and mesh-map dissolve away; the original controller body plus the existing persistent wireframe remain.
10. All temporary holographic materials, voxel material, voxel geometry, and temporary overlay objects are removed/disposed at completion.

## State model
Controller entry presentation uses explicit string states rather than an entry/pair boolean architecture:
- `dormant`
- `awaiting-controller`
- `awaiting-model`
- `entry-materializing`
- `entry-handoff`
- `held`
- `disposed`

The wireframe entry preparation lane similarly uses `entry-awaiting-model` and `entry-prepared` states rather than a new `entryHold` boolean.

## Timing / scheduling
- Entry presentation: `1080 ms`
- Wireframe handoff begins: `0.24` normalized entry progress
- Wireframe entry reveal: `220 ms`
- Original body restoration: `0.60` normalized entry progress

The effect samples absolute `performance.now()` time inside the already-existing XR input update path. It creates no animation loop, interval, timeout, or frame-count-based transition.

## Preserved authorities
No changes were made to:
- `XRSessionManager` / session construction or session truth
- immersive entry transaction in `main.js`
- `getController()` / `getControllerGrip()` tracking authority
- controller select/squeeze/gamepad/ray/grab behavior
- PASS69.498E held/released relationship inference
- controller-rooted hand presentation and raw WebXR articulation
- hand materialization/dematerialization
- immersive hand gestures / CardRail hand interactions
- XR-browser-web committed-slot/controller authority

## Future extension boundary
Release/re-grab materialization and the palm locator/search field are intentionally not implemented in this pass. The new controller-presentation authority provides the isolated visual lane those later semantic transitions can call without rewriting session, input, hand, or wireframe ownership.

## Automated verification
`AUTOMATED_VERIFICATION_PASS69_499.txt`: **77 / 77 checks passed**.
