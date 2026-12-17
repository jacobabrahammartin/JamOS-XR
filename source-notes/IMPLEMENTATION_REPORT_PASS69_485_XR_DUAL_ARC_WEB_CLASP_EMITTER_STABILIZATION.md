# PASS69.485 — XR Dual-Arc Web-Clasp Emitter Stabilization

## Baseline
PASS69.484 is the direct baseline. This pass evolves pinch-origin stability without replacing normal index pointing.

## Runtime changes
- `src/xr/hands/XRStructuralPointerFrameResolver.js`
- `src/xr/hands/XRIndexAimResolver.js`
- `src/xr/hands/XRHandRayPointerSystem.js`
- `src/xr/hands/XRImmersiveHandRuntimeAuthority.js`

No runtime modules were added or removed.

## Structural ray
While the per-hand pointer is extended, the mathematical ray is rooted at a stable index MCP/base-derived point. The resolved index direction remains the single ray direction authority.

Normal pointing keeps the projected index-side emitter. Pinch transition moves the emitter toward a dual-arc thumb-base/web + clasp solution. Full pinch gives the web/clasp emitter 100% origin authority. Both emitters are projected onto the same structural ray.

The raycaster starts at the structural root, while `raycaster.near` begins just beyond the active visible emitter so geometry behind the emitter cannot activate.

## Web arc and clasp spine
A new procedural web arc spans derived thumb-base and index-base skeletal anchors. Its midpoint sphere is a stable anatomical support reference. The live thumb/index tip midpoint remains the adaptive clasp center. A thumb-base -> clasp spine provides the live pinch-origin alignment.

The existing PASS69.484 ARK/index corridor remains as structural support. The web arc and clasp spine do not create another ray.

## Exact-on-ray emitter filtering
Origin smoothing now filters only scalar distance along the resolved structural ray, then reconstructs the emitter from `structuralRoot + resolvedDirection * distance`. This prevents temporal smoothing from pulling the active emitter off-axis during hand rotation.

## Developer visualization
The existing developer-mode ARK visualization now includes the web arc, web midpoint sphere and enlarged index stability region. The orange emitter sphere is synchronized after final aim resolution so it represents the active emitter actually used by the pointer.

## Protected behavior
Byte-identical from PASS69.484: canonical hand sampler, pointer lifecycle/default-retracted behavior, alternate thumb-middle confirmation, physical poke, Immersive Rail gesture grammar, direct Rail interaction, Spatial keyboard, PASS69.483.3 leveler/VFX, Email keyboard, ArcSpineSpatial3D, controllers, main.js and JamOSXRAdapter.

## Validation
- 361 source runtime JS modules parse.
- 361 deploy runtime JS modules parse.
- 588 relative ESM imports resolve.
- Source/deploy runtime parity exact.
- Change fence: 4 modified, 0 new, 0 removed.
- Open 70 mm pinch span => structural pinch influence 0.
- 40 mm approach => influence 0.5.
- 25 mm contact => influence 1.
- No new XRFrame hand sampling, resolver raycaster, scene traversal, physics, prediction system, or hot-path Three.js allocations.

Quest headset acceptance is still required for final ergonomic/accuracy claims.
