# PASS69.497 — PASS69.504 Alternate Reconciliation + Surface/Hand Merge, XRWB Preserved

## Scope
PASS69.497 reconciles the uploaded alternate bundle:

`JamOS_PASS69_504_XR_CONTROLLER_SURFACE_ANATOMICAL_FINGER_WRAP_PROJECT_BUNDLE.zip`

into the current authority:

- PASS69.495 XR Reality Bend opt-in responder/environment reaction system;
- PASS69.496 XR-browser-web hover/raycast recovery with committed-slot preservation.

This pass treats PASS69.504 as a **merge candidate**, not a replacement baseline.

## Merge rule
Current authority wins for:

- XRWB `main.js` joystick/card-by-card committed-slot navigation;
- XRWB trigger selection routed through the committed slot;
- XRWB hover/raycast recovery buffer from PASS69.496;
- PASS69.491 Arc reality-skip choreography;
- PASS69.492-495 reality-bend controller/cursor-only emitter, protection registry, readable carrier, and responder registry;
- CardRail behavior and mode boundaries.

The alternate bundle contributes only verified immersive XR controller/hand/surface improvements.

## Imported from PASS69.504 alternate
The following runtime modules were imported into both source and deploy mirrors:

- `src/XRInputRaycaster.js`
- `src/xr/controllers/XRControllerWireframeVFXAuthority.js`
- `src/xr/hands/XRControllerHandGraspSolver.js`
- `src/xr/hands/XRHandDistancePointerPolicy.js`
- `src/xr/hands/XRHandVoxelCertificationPresenter.js`
- `src/xr/hands/XRHandVoxelMaterial.js`
- `src/xr/hands/XRImmersiveLimbNavigationGestureResolver.js`
- `src/xr/hands/XRPerSideLimbMotionAuthority.js`
- `src/xr/hands/XRHandDematerializationEffect.js`
- `src/xr/hands/XRHandGrabDragSystem.js`
- `src/xr/hands/XRHandMaterializationEffect.js`
- `src/xr/hands/XRHandPointerLifecycleAuthority.js`
- `src/xr/hands/XRHandPresentationAuthority.js`
- `src/xr/hands/XRHandSprawlGestureResolver.js`
- `src/xr/hands/XRHolographicHandMaterial.js`
- `src/xr/hands/XRHolographicHandRenderer.js`
- `src/xr/hands/XRImmersiveHandRuntimeAuthority.js`
- `src/xr/hands/XRPhysicalPokeSystem.js`
- `src/xr/input/XRInputSourceRegistry.js`
- `src/xr/projects/XRProjectMediaSurfacePresenter.js`
- `src/xr/spatial-keyboard/SpatialCardRailKeyboardXR.js`
- `src/xr/spatial-keyboard/XRSpatialLevelerIndicatorMaterial.js`
- `src/xr/spatial-keyboard/XRSpatialWorkspaceHeightAdjuster.js`

## Deliberately rejected from PASS69.504 alternate

- `src/main.js`
- `dist/src/main.js`

Reason: the alternate `main.js` did not include the current PASS69.496 XRWB hover/raycast committed-slot preservation work. The PASS69.496 `main.js` remains authoritative.

## Reconciliation matrix

| Area | Decision | Reason |
|---|---|---|
| XRWB joystick navigation | Keep current | User confirmed joystick already works; no rewrite. |
| XRWB trigger selection | Keep current | Trigger must select the committed card slot, not hover target. |
| XRWB hover/raycast recovery | Keep current | PASS69.496 side pass is the latest fix. |
| Reality-bend emitter/carrier/responders | Keep current | PASS69.504 files are byte-identical for reality-bend modules; preserve controller/cursor-only scope. |
| Arc reality-skip | Keep current | PASS69.504 `ArcSpineSpatial3D.js` is byte-identical to current authority. |
| Controller-surface anatomical finger wrap | Import alternate | PASS69.504 provides the fixed-length fallback grasp solver and surface-aware controller contact model. |
| Hand distance pointer policy | Import alternate | Preserves the intentional hand-distance-ray-off direction. |
| Gesture/surface-touch hand runtime | Import alternate | Matches upcoming gesture/surface-touch direction without restoring pinch/hand-ray casting. |
| Spatial leveler X-roll test + VFX readability | Import alternate | Isolated spatial-keyboard/leveler improvement; no CardRail rewrite. |
| Media surface scrub movement | Import alternate | Adds controlled press-move seek behavior for project media surfaces. |

## Protected non-goals
PASS69.497 does not add:

- hand ripple emitters;
- pinch ripple emitters;
- gaze/head/ambient ripples;
- full-scene postprocessing;
- XRWB joystick rewrites;
- CardRail rewrites;
- desktop/mobile/immersive mode-boundary rewrites;
- automatic restoration of pinch or hand-ray casting.

## Result
The merged output preserves the work completed in this conversation while adding the alternate branch's immersive controller/hand/surface improvements. It is intended to become the next reconciliation authority before any further PASS69.496 responder-contract work or future Arc/surface-touch expansion.
