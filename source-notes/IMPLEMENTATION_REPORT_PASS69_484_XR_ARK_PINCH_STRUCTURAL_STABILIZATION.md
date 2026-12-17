# PASS69.484 — XR ARK Pinch Structural Stabilization

## Baseline
PASS69.483.3 is the direct runtime/deploy baseline. This pass does not replace the existing index pointer. Normal extended, non-pinching aim remains the PASS69.483 fused index estimator and existing index-emitter behavior.

## Runtime change fence
NEW:
- `src/xr/hands/XRStructuralPointerFrameResolver.js`

MODIFIED:
- `src/xr/hands/XRIndexAimResolver.js`
- `src/xr/hands/XRHandRayPointerSystem.js`
- `src/xr/hands/XRImmersiveHandRuntimeAuthority.js`

No runtime files were removed.

## ARK structural resolver
`XRStructuralPointerFrameResolver` consumes only the existing `XRHandJointSampler` snapshot. It creates no new XRFrame sampling, raycasts, physics queries, scene traversal, prediction engine, or hot-path allocation.

The resolver derives a stable structural direction from the index metacarpal/proximal/intermediate chain and a virtual thumb/index-web anchor from tracked skeletal joints. The soft webbing itself is not claimed to be a directly tracked WebXR landmark.

The live thumb-tip/index-tip aperture supplies:
- exact midpoint
- span
- normalized pinch influence from 55 mm approach to 25 mm contact

The ARK pill is centered on the live midpoint projected onto the stable structural line. Pill length is driven by thumb-index span, so it expands when open and collapses as pinch closes. Its radius derives from tracked index/thumb proximal radii plus a small tolerance.

## Reused ArcSpine pattern
No About/Timeline presentation module is imported into the hand runtime. Instead the existing ArcSpine design pattern is reused mathematically:
- fixed normalized `t` samples
- deterministic straight-to-curved centerline
- curvature that can collapse to zero
- one resolved point/sphere attached to the path

The ARK centerline bows only when the adaptive midpoint agrees with the stable structural corridor. Large radial disagreement straightens the path and reduces fingertip authority.

The emitter kernel remains constrained to the ARK centerline. It is not a collider and never blocks a finger.

## Aim fusion
`XRIndexAimResolver` preserves the complete PASS69.483 normal estimator. ARK influence is gated by pinch proximity.

As pinch influence rises:
- direction authority shifts toward the existing fingertip-excluded centerline + proximal index axis
- distal/tip steering authority is correspondingly bounded by the structural blend
- origin authority smoothly transitions from the existing index emitter toward the ARK centerline emitter
- structural confidence can protect trackability during natural pinch articulation

Whole-hand motion still changes the structural frame immediately. No heavy smoothing was added.

## Hover and semantic pinch
Normal 120 ms / 1.15 degree hover retention remains unchanged outside pinch approach.

During structural pinch approach only, retention may extend to 240 ms / 1.85 degrees so an already legitimate target is not discarded merely because the fingertips are closing. This does not magnetically steer the ray.

The existing primary thumb-index pinch remains the one physical gesture. Downstream semantics remain unchanged:
- click/select target -> pending/selection transaction
- Contact scroll surface -> existing continuous captured scrolling
- Immersive Rail -> existing telekinesis press/swipe capture

`XRHandRayPointerSystem` continues to bind a legitimate established hover on the actual pinch-start edge before a fresh world query.

## Pointer lifecycle and dormancy
PASS69.483.2 lifecycle is preserved byte-for-byte. Left/right pointers remain default-retracted and independently toggle from the proximal index ring.

When a pointer is retracted, `XRStructuralPointerFrameResolver.suspend()` runs instead of structural resolution, so ARK/distance work remains dormant together with aim/raycast/hover work. Direct poke, keyboard, physical Rail, near Contact, whole-hand gestures and bilateral Back remain on their existing paths.

## Developer visualization
ARK helpers reuse the existing XR developer visibility authority. They are created lazily only when developer visibility is enabled:
- translucent green analytical pill shell
- blue sampled ARK centerline
- orange resolved emitter sphere
- small raw midpoint marker

They are non-raycastable and absent from production presentation.

## Protected byte-identical systems
Validated unchanged against PASS69.483.3:
- `XRHandJointSampler.js`
- `XRHandPointerLifecycleAuthority.js`
- `XRHandConfirmGestureResolver.js`
- `XRPhysicalPokeSystem.js`
- `XRImmersiveCardRailGestureSystem.js`
- `XRImmersiveCardRailHandInteraction.js`
- `SpatialCardRailKeyboardXR.js`
- `XRSpatialWorkspaceHeightAdjuster.js`
- `XRSpatialLevelerIndicatorMaterial.js`
- `XRTextInputKeyboard.js`
- `ArcSpineSpatial3D.js`
- `main.js`
- `JamOSXRAdapter.js`

## Static validation
- 361 source runtime JS modules parse: PASS
- 361 deploy runtime JS modules parse: PASS
- 588 source relative ESM imports resolve: PASS
- 588 deploy relative ESM imports resolve: PASS
- source/deploy runtime parity: exact
- change fence: 1 new + 3 modified + 0 removed
- new ARK resolver has no XRFrame sampling, scene traversal, raycast, or hot-path `new THREE.*`
- developer helper geometry is lazy developer-only work
- synthetic far/open case has exactly zero pinch influence
- synthetic pinch case collapses pill length
- synthetic normal and asymmetric approaches keep emitter near centerline `t = 0.5`
- synthetic near-pinch residual radial error is below 5 mm

Static tests validate implementation invariants; they do not prove Quest ergonomics or perceived accuracy.

## Provenance limitation
The available baseline is the PASS69.483.3 runtime-source snapshot / prebuilt Netlify descendant, not a complete rebuildable npm/Vite/TypeScript project. Therefore this pass is delivered honestly as a runtime-source snapshot plus matching Netlify build descendant. No unperformed npm/tsc/vite rebuild is claimed.
