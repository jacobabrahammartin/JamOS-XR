# PASS69.498D — XR Zenith Lab Held-Hand Relationship Integration

## Baseline
PASS69.498D starts from the verified PASS69.498C corrective baseline, which itself restarted from the untouched PASS69.497B authority baseline after PASS69.498 was rejected.

## Runtime edit boundary
Only these runtime files differ from PASS69.497B:
- `src/xr/hands/XRControllerHandGraspSolver.js`
- `src/xr/hands/XRHolographicHandRenderer.js`

No controller-ray, XRWB, DOM/immersive boundary, source-registry, session, hand lifecycle, materialization/shader, controller-VFX, poke/grab, Card Rail gesture, navigation gesture, or About Arc authority is modified.

## What PASS69.498D adds
The existing JAM held-hand presentation path now uses the Lab-proven physical relationship model instead of the old overly-tight grip-origin thresholds that prevented the PASS69.498C visual upgrade from consistently activating.

### Presentation-only physical grasp evidence
The solver evaluates the already-available same-side live hand and controller using the Lab weighting:
- palm↔grip distance: 48%
- fingertip enclosure: 34%
- hand/controller motion correlation: 12%
- controller activity as supporting evidence only: 6%

This evidence exists only inside `XRControllerHandGraspSolver`; it is not exported as controller input authority and cannot disable or enable JAM controller rays.

The presentation states are derived using bounded consecutive evidence samples rather than timers:
- released
- pickup-candidate
- held
- release-candidate

### Stable grip→palm calibration
After physical held evidence is established, the hand remains on normal raw WebXR presentation while 20 stable controller→palm samples are collected. The calibration rejects unstable relative position/orientation samples and commits only if residual quality passes the existing PASS69.498C quality threshold.

Startup while already holding the controller uses the same calibration path as later pickup.

### Controller-rooted palm + real optical articulation
While the presentation is held:
1. The frozen measured grip→palm transform supplies whole-hand translation/orientation.
2. Each current raw WebXR joint is converted to optical palm-local coordinates.
3. That real local articulation is reapplied under the controller-rooted palm frame.
4. Raw `XRHandJointSampler` data remains unchanged and continues to own interaction.

There is no follower spring and no continuously recomputed grip→palm offset while held.

### Per-side presentation trim foundation
Each side now has a separate zero-default presentation trim layer after measured calibration. The solver exposes `setHeldPresentationTrim()` / `resetHeldPresentationTrim()` without changing any global developer panel or controller-ray routing. Default trim is exactly zero, so this pass does not guess an alignment offset.

### Thumb/index contact
PASS69.498C's presentation-only thumb/index mesh-contact projection remains active after held calibration. It uses actual controller model triangles and modifies only rendered distal hand bones. Raw fingertip positions used by JAM interaction systems are untouched.

### Shader preservation
The existing holographic hand shader remains unchanged. `XRHolographicHandRenderer` feeds rendered thumb/index tip world positions to the existing shader uniforms only while controller-rooted presentation is active, preventing glow displacement after contact correction.

## Explicitly unchanged
- `src/main.js`
- `src/JamOSXRAdapter.js`
- `src/XRInputRaycaster.js`
- `src/xr/input/XRInputSourceRegistry.js`
- `src/xr/hands/XRImmersiveHandRuntimeAuthority.js`
- `src/xr/hands/XRHandPresentationAuthority.js`
- `src/xr/hands/XRHandJointSampler.js`
- hand poke/grab/gesture systems
- hand materialization/dematerialization/voxel shaders
- controller model/wire VFX
- all PASS69.497B XRWB relock files

## Important boundary invariant
Failure to prove a held relationship leaves the existing PASS69.497B free-hand visual path running. It does not suppress the hand, suppress a controller, change a ray, change source ownership, or affect the DOM/immersive boundary.
