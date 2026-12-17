# PASS69.489 — XR About Arc Reality-Skip Local Field

## Scope
Implemented the next-pass XR About Arc Timeline reality-skip foundation on top of PASS69.488. The pass is scoped to the immersive About Arc presenter and does not rewrite CardRail, XRWB input, global route ownership, hand systems, controller models, or ordinary front-stage UI.

## New files
- `src/xr/about/XRRealityBendLocalField.js`
- `src/xr/about/XRAboutArcOrbRippleTransition.js`

## Modified files
- `src/ArcSpineSpatial3D.js`
- `src/main.js`

## Implementation summary
- Added a medium white write-head interaction orb visual to `ArcSpineSpatial3D`.
- During Advanced entry, the orb rides slightly ahead of the Arc line reveal so it preserves the illusion that it is writing the line.
- Added a bounded local reality-bend field with a maximum of three preallocated ripple sources.
- Added curved-state behavior: after line reveal, the orb reality-skips toward a raised center-apex and emits a bounded anisotropic virtual-matter disturbance.
- Added flat/reverse behavior: if the Arc is effectively flat, the orb returns linearly toward the center header with a calmer local field.
- Added source phases matching the handoff direction: pre-pull/dimple/flight crest, apex impact/echo/reseal.
- Added an opted-in Arc line responder by sampling the local field into the Arc spine geometry only while active.
- Added transparent/refractive shell carriers for dimple, crest, and echo without per-skip mesh creation.
- Added field and transition diagnostics to Arc render diagnostics.
- Extended the Advanced entry watchdog to allow the new line-reveal + skip + reseal sequence to complete without falling back prematurely.

## Protected boundaries
- No DOM ripple logic was used.
- No `document`/`window` pointer ownership was added.
- No controller/hand/gaze ownership was changed.
- No XRInteractionTarget ownership rewrite was performed.
- Ordinary UI, controllers, hands, unrelated GLBs, panels, and route systems remain protected by default.
- The field sleeps when no sources are active.

## Validation
Static syntax validation passed with `node --check` for:
- `src/main.js`
- `src/ArcSpineSpatial3D.js`
- `src/xr/about/XRRealityBendLocalField.js`
- `src/xr/about/XRAboutArcOrbRippleTransition.js`

## Notes
This pass implements the local Arc Timeline testbed. It intentionally avoids a full-scene stereo framebuffer refraction pipeline. The visual foundation is world-space local deformation, preallocated transparent shell carriers, bounded source sampling, and opted-in Arc material/geometry response.
