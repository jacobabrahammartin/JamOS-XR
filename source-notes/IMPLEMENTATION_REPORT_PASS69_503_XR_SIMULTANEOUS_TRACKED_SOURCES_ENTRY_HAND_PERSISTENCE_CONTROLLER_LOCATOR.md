# PASS69.503 — XR Simultaneous Tracked Sources / Entry Hand Persistence / Controller Locator

## Production scope
Exactly five existing runtime files changed from PASS69.502:

1. `src/XRSessionManager.js`
2. `src/xr/hands/XRImmersiveHandRuntimeAuthority.js`
3. `src/xr/hands/XRHandPresentationAuthority.js`
4. `src/XRInputRaycaster.js`
5. `src/xr/controllers/XRControllerEntryPresentationAuthority.js`

## Corrections
- Requests Meta/Quest `tracked-sources` as an optional XR session feature alongside `hand-tracking` in AR and VR session choices.
- At confirmed immersive-session start, both authored Jam OS hand presentation records immediately enter their existing materialization lifecycle in parallel with controller entry.
- Current real WebXR joint pose remains the sole spatial visibility requirement; no current pose means no visible hand root and therefore no floor/origin hand.
- Once an automatic hand has materialized for the session, transient hand-source/pose loss no longer dematerializes it. The root is spatially withheld until current optical pose returns.
- A controller that has already completed entry and then loses current grip pose retains its existing wireframe at the last proven transform while the solid controller body is suppressed.
- Controller ray/input authority still requires a current tracked target-ray pose. Locator persistence never authorizes stale interaction.

## Protected
No changes to hand joint sampling, gesture systems, pinch/poke/grab/CardRail interaction, held relationship thresholds, held calibration, hand renderer, Search/XRWB authority, main.js, or asset paths.

## Headset authority
Static verification cannot prove Quest runtime delivery of `trackedSources` or physical tracking quality. Quest testing remains authoritative.
