# PASS69.498E — XR Zenith Exact Lab Hysteresis / Direct Release / Synthetic Grasp Retirement

## Baseline
PASS69.498D. No rejected PASS69.498 runtime code was reintroduced.

## Runtime scope
Only these immersive hand-presentation files are intentionally changed:
- `src/xr/hands/XRControllerHandGraspSolver.js`
- `src/xr/hands/XRHolographicHandRenderer.js`

No controller-ray, XRWB, DOM/immersive boundary, session ownership, source registry, hand lifecycle/sampler, gesture, poke/grab, shader/materialization, hand-model, controller-model, or controller-VFX authority is modified.

## Changes
1. Replaces PASS69.498D's refresh-rate-dependent `12`/`20` frame pickup/release counters with the Hand Lab's exact time-domain hysteresis:
   - pickup candidate: `0.18 s`
   - release candidate: `0.35 s`
   Delta is accumulated from the existing XR-frame timestamp path; there are no `setTimeout`/interval timers.
2. Held-controller release now returns directly to the current raw WebXR hand pose. The old bounded live-return bridge is explicitly not activated for `live-controller-rooted -> live`.
3. The synthetic controller-driven no-hand grasp runtime branch is retired. `XRHolographicHandRenderer` no longer calls synthetic fallback/release entry points, and the solver exposes no `applyFallback` or `applyFallbackRelease` runtime method.
4. Existing PASS69.498D behavior is preserved for:
   - 20-sample stable grip→palm calibration
   - controller-rooted palm presentation
   - real optical palm-local articulation
   - thumb/index presentation-only mesh contact correction
   - raw interaction joint isolation
   - JAM holographic/materialization/voxel presentation.

## Models
No GLB is changed. JAM's hand GLBs are already byte-identical to the Hand Lab generic-hand GLBs, so replacing them would provide no tracking/alignment benefit.

## Non-goals
No Hand Lab environment, cube, alignment/debug UI, diagnostic panels, scene setup, lighting, or global input architecture is imported.
