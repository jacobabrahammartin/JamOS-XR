# PASS69.483.3 — Spatial Card Rail Leveler Key-Lock + Directional VFX

## Baseline
PASS69.483.2 is the protected runtime baseline. This is a focused Spatial Card Rail workspace-leveler pass; hand-pointer, precision aim, Contact, Projects, Rail gesture, controller, Grid, and reusable Email-keyboard behavior are outside the runtime change fence.

## Runtime change fence
Modified:
- `src/xr/spatial-keyboard/SpatialCardRailKeyboardXR.js`
- `src/xr/spatial-keyboard/XRSpatialWorkspaceHeightAdjuster.js`

New:
- `src/xr/spatial-keyboard/XRSpatialLevelerIndicatorMaterial.js`
- `assets/xr/spatial-keyboard/leveler/leveler-direction-arrow-orange-rgba.png`
- `assets/xr/spatial-keyboard/leveler/leveler-rotation-orange-rgba.png`

## Placement correction
The leveler is no longer sourced from the Space key's X/Y pose. Its anchor now comes from the keyboard lower-deck edge:
- local X = keyboard center
- local Y = `(-deckHeight / 2) + 0.012 m`
- local Z = existing independent forward stack/clearance

With the current `deckHeight = 0.455 m`, this resolves to local Y `-0.2155 m`, about `53.5 mm` lower than the previous Space-row center near `-0.162 m`.

## Mechanical state contract
Authoritative phases are:
- `locked-horizontal`
- `rotating-up`
- `unlocked-y`
- `moving-up`
- `moving-down`
- `rotating-back`

The existing grab-start-relative pitch input remains the proven physical unlock signal, but the visible handle now follows one deterministic keyboard-local quaternion path:
- locked: horizontal pill
- unlocked: upright/vertical pill
- release: exact inverse quaternion path back to horizontal

The existing workspace-height preview/commit authority and Y-only adjustment are preserved.

## Direction semantics
Movement arrows are driven by actual applied workspace movement, not raw controller jitter. A `0.00065 m` applied-delta dead zone prevents visual flicker and also keeps the arrow neutral when the workspace is already clamped at a height limit.

Presentation:
- locked: up gray, down gray, rotation hidden, dots gray
- rotating-up: rotation orange (unlock direction), dots orange
- unlocked neutral: up/down gray, dots orange
- moving-up: up orange, down gray, dots orange
- moving-down: up gray, down orange, dots orange
- rotating-back: rotation orange with mirrored/inverse direction, dots easing back to gray after release

## VFX material
`XRSpatialLevelerIndicatorMaterial` is intentionally small and unlit. A single activity uniform (`0..1`) converts the authored RGBA texture from grayscale/dim to its authored orange/glowing appearance. This avoids sprite snapping and avoids duplicate gray/orange planes.

VFX activity eases over approximately `145 ms`; semantic grab/movement state changes immediately and is not delayed by the visual transition.

The three grab dots use the same semantic activity value: gray/dim when idle and smoothly orange/bright while grab ownership is active.

## Asset transparency
Both leveler PNG assets are true RGBA. Their canvas corners are alpha 0; no baked black rectangle is used by the runtime.

## Performance
- no new scene traversal
- no new XRFrame sampling
- no watchdog
- no permanent animation loop
- persistent color/quaternion scratch objects in hot paths
- indicator VFX request finite frame work only while activity is settling
- no duplicate gray/orange indicator meshes
- idle leveler has no transition work

## Validation
Static/runtime-graph validation must pass before packaging:
- all runtime JS modules parse
- all relative ESM imports resolve
- runtime source/deploy parity for modified/new modules
- protected PASS69.483.2 hand/Contact/Rail/controller modules remain byte-identical
- true-alpha PNG checks pass
- source/deploy ZIP integrity passes

Quest headset validation is still required for final spatial placement, key-turn ergonomics, indicator scale, glow intensity, and dead-zone feel.
