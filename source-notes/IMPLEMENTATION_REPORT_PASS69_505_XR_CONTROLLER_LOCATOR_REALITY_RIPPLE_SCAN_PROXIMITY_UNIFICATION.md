# PASS69.505 — XR Controller Locator Reality-Ripple Scan / Proximity Unification

## Scope
PASS69.505 completes the controller locator as a semantic coordinator over existing Jam OS XR systems. It does not replace hand tracking, controller tracking, materialization, grasp calibration, CardRail gestures, XRWB Search, or the reality-ripple renderer.

Production source delta from PASS69.504 is exactly seven files:

1. `src/xr/controllers/XRControllerLocatorAuthority.js` — new semantic coordinator only.
2. `src/xr/controllers/XRControllerWireframeVFXAuthority.js` — typed locator visual states and tranquil pulse/found glow on the existing wireframe material.
3. `src/xr/reality-bend/XRRealityBendRippleEffect.js` — source-specific sampling/retarget/cancel and deterministic fixed-pool priority.
4. `src/XRInputRaycaster.js` — retain a proven grip transform for locator presentation without granting stale ray/input authority.
5. `src/xr/controllers/XRControllerEntryPresentationAuthority.js` — removes locator semantics from the entry presenter; pose-loss body suppression remains its only concern.
6. `src/xr/hands/XRImmersiveHandRuntimeAuthority.js` — allocation-free read access to the already-existing controller physical relationship state.
7. `src/JamOSXRAdapter.js` — lifecycle/update wiring for the locator.

## Search gesture contract
Search is a typed sequence:

`idle -> open-hand-ready -> palm-vertical-armed -> searching`

The locator observes canonical current WebXR hand joints. It does not take the hand interaction lane and does not suppress CardRail, poke, pinch, hand ray, or Back gestures.

The committed search state emits a reality-ripple source at the palm. The source remains retargeted to the live palm while held. The controller's invisible locator point is sampled against that exact ripple source through `sampleSourceFieldAt()`. Therefore the visual search field and the functional scan are the same field.

No visible hit point, mesh collider, physics body, or scene traversal is created.

## Controller locator point
A controller's current `gripPosePosition` is copied only while `gripPosePhase === "tracked"`. When current grip pose becomes unavailable, the previous proven position becomes `retained`; the locator never manufactures `(0,0,0)` as spatial truth.

A controller becomes normally locatable only after the existing grasp solver has established it as held and then commits release, or after the existing pose-loss grace expires while a proven retained controller point exists. The grasp solver itself is unchanged.

## Visual states
The existing `XRControllerWireframeVFXAuthority` now supports:

- `off`
- `search-pulse`
- `proximity-pulse`
- `found-glow`

Search pulse is a slow cyan breathing modulation, not a flash. Proximity pulse is intentionally quieter. Found changes to a steady stronger glow.

## Found sequence
When the search ripple crest reaches a controller's invisible locator point:

`search-revealed -> found`

The tranquil pulse stops, the existing wireframe moves to steady found glow, and a second reality ripple emits just under that controller's retained/current world-space position.

## Passive proximity
Passive proximity is independent from deliberate search. It does not emit a hand ripple.

It becomes relevant only while a locatable controller exists. The viewer must move at least the configured movement probe distance before controller distances are reevaluated. Only the two registered controller points are tested, with squared-distance comparisons. There is no scene-wide query.

Proximity can reveal the same controller wireframe and can promote the same controller to `found`. Search can subsequently take higher presentation precedence without creating another controller presenter.

## Interaction safety
Locator presentation does not reactivate controller interaction. Existing target-ray current-pose requirements remain unchanged. A retained controller can be visible as a locator while its ray, buttons, and interaction remain ineligible.

## Ripple pool
The existing fixed three-source ripple pool remains unchanged in size. Allocation is deterministic:

- ordinary controller/cursor ripple: default priority 1
- controller found-location ripple: priority 2
- deliberate hand search ripple: priority 3

No second ripple renderer or particle system is introduced.

## Protected foundations
No production changes were made to:

- `XRHandJointSampler.js`
- `XRHandPresentationAuthority.js`
- `XRHolographicHandRenderer.js`
- `XRControllerHandGraspSolver.js`
- hand ray/poke/grab/CardRail gesture systems
- Search CardRail runtime
- XR-browser-web navigation/authority runtime
- Welcome sequencing

PASS69.504's corrected stylesheet shell is preserved.

## Performance model
There is no physics engine, rendered search volume, scene traversal, or additional animation loop. The locator observes the already-running XR frame. Search field sampling is bounded to at most two controller points while deliberate search is active. Passive proximity performs controller distance checks only after meaningful viewer movement and only for locatable controllers. The existing wireframe authority animates at most two pulse channels while those states are active.

## Physical validation
Automated/static validation cannot establish Quest tracking quality, gesture comfort, controller discoverability, or final ripple appearance. Headset behavior remains user-test authority.
