# PASS69.506 — Controller Ray Pose Continuity / Per-Side Hand-Controller Coexistence / Intentional Manual Materialization

## Scope
PASS69.506 is a surgical immersive-XR stabilization pass built directly on PASS69.505. Exactly four production source files changed:

1. `src/XRInputRaycaster.js`
2. `src/xr/input/XRInputSourceRegistry.js`
3. `src/xr/hands/XRImmersiveHandRuntimeAuthority.js`
4. `src/xr/hands/XRHandSprawlGestureResolver.js`

No controller-locator, reality-ripple, holographic-hand renderer, grasp solver, CardRail, XR-browser-web, Search, Welcome-sequence, or authored-asset implementation was changed.

## 1. Controller target-ray continuity
The target-ray pose lifecycle now has an explicit `DEGRADED` phase. A transient missing `XRFrame.getPose(targetRaySpace, referenceSpace)` sample no longer immediately removes the last proven ray/cursor presentation.

- `TRACKED`: current target-ray pose exists; presentation and interaction are eligible.
- `DEGRADED`: a previously tracked target ray has a transient pose gap inside the centralized 120 ms grace window; the last proven ray/cursor presentation is retained, but no new raycast sample or interaction is permitted.
- `POSE_LOST`: sustained pose loss after the grace window.

Interaction remains strictly current-pose-only. `DEGRADED` never authorizes new hover decisions, trigger activation, thumbstick spatial interaction, or stale selection commits.

A degraded transition also disarms controller interaction until neutral re-arm, preventing a trigger held through a pose dropout from becoming a false new press when current pose returns.

## 2. Controller presentation is no longer coupled to interaction arming
Per-side controller presentation ownership is now `controllerOwned`; interaction eligibility separately requires `interactionArmed` and current target-ray tracking. This prevents a valid controller presenter from blinking merely because the input edge latch is temporarily disarmed.

## 3. Physical relationship is the sole same-side modality handoff truth
The obsolete 120 ms controller-stillness/yield heuristic and its translation/angular thresholds were removed from `XRInputSourceRegistry`.

The registry now consumes the existing physical relationship already produced by the controller-hand grasp system:

- `held`
- `release-candidate`
- `released`
- `pickup-candidate`
- `unknown`

Policy:

- `held` / `release-candidate`: same-side controller remains locked as interaction owner.
- `pickup-candidate`: hand takeover is blocked while controller acquisition is in progress.
- `released`: meaningful free-hand intent may take the side.
- `unknown`: preserve current owner rather than guessing.

Controller motion/button intent can still immediately reclaim a hand-owned side.

This preserves true mixed modality: one side may remain a controller ray while the opposite side remains a free hand with its normal gesture systems.

## 4. Dormant hand-distance-ray semantics are inert
The hand-distance-ray policy is already OFF in the production runtime. PASS69.506 now makes that policy authoritative during source arbitration.

`pinchJustStarted` and `runtimeSelectStarted` are only interpreted as distance-ray ownership intent when `distanceRayIntentEligible === true`. With the dormant hand-distance-ray policy OFF, those distance-ray semantics cannot steal a held controller's interaction lane or indirectly blink its cursor.

This does not disable direct hand interaction, CardRail gestures, Spatial CardRail gestures, limb gestures, physical poke/grab, controller-locator search gesture, or manual visibility gesture.

## 5. Fresh physical state is reconciled before hand gesture dispatch
`XRImmersiveHandRuntimeAuthority` now performs a second per-side lane reconciliation after the fresh controller/hand physical relationship has been updated for the frame and before actual gesture dispatch.

This prevents a same-frame race where optical hand movement could be admitted as a gesture candidate immediately before the grasp system confirms that the same-side controller is physically held. The opposite hand remains independent.

## 6. Controller pickup ensures hand materialization; release never dematerializes
Physical transitions to `pickup-candidate` or `held` call the existing idempotent hand `materializeHand(...)` path for that side.

- Already `MATERIALIZED` / `MATERIALIZING`: no destructive restart.
- `DEMATERIALIZED` / `DEMATERIALIZING`: existing materialization lifecycle is ensured.

There is deliberately no inverse release command. `release-candidate` / `released` do not dematerialize the hand. Temporary optical pose loss also remains presentation-withheld rather than dematerialization, preserving the PASS69.503 hand persistence rule.

## 7. Manual visibility gesture is now intentional
`XRHandSprawlGestureResolver` no longer accepts the old tolerant loosely-closed-hand grammar.

The new typed sequence is:

`NEUTRAL → FIST_SEAL_CANDIDATE → FIST_SEALED → SPRAWL_ARMED → RELEASE_REQUIRED`

A valid fist seal requires:

- all four fingertips close to the derived palm-center region,
- a stronger closure score,
- mandatory thumb/index contact.

The seal must hold for 45 ms. The subsequent sprawl must be fast, with a maximum 220 ms commit window and strengthened expansion-velocity/openness requirements. Slow or expired opening cancels rather than toggling hand visibility.

The existing `manual-sprawl-commit` event and existing hand-presentation authority remain the presentation owners; no second materialization system was introduced.

## Protected systems
Verified byte-identical to PASS69.505 include:

- `XRHandJointSampler.js`
- `XRHolographicHandRenderer.js`
- `XRHandPresentationAuthority.js`
- `XRControllerHandGraspSolver.js`
- `XRHandRayPointerSystem.js`
- `XRPhysicalPokeSystem.js`
- `XRHandGrabDragSystem.js`
- `XRImmersiveCardRailGestureSystem.js`
- `XRImmersiveLimbNavigationGestureResolver.js`
- `XRIndexAimResolver.js`
- `XRControllerLocatorAuthority.js`
- `XRControllerWireframeVFXAuthority.js`
- `XRRealityBendRippleEffect.js`
- `JamOSXRAdapter.js`
- XR-browser-web navigation / ownership files
- Web Search CardRail files
- PASS69.504 stylesheet shell

## Asset integrity
The PASS69.506 deploy preserves all 425 GLBs byte-for-byte from PASS69.505. Holographic hand assets remain:

- `assets/xr/hands/holographic/left.glb` — 94,572 bytes
- `assets/xr/hands/holographic/right.glb` — 94,004 bytes

## Automated verification
84/84 checks passed, including:

- exact four-file production delta,
- 380/380 JavaScript modules syntax-parse,
- zero missing relative JS imports,
- per-side arbitration behavior probe,
- dormant distance-ray pinch isolation,
- sealed-fist / fast-sprawl positive and negative probes,
- protected-file byte identity,
- 425/425 GLB byte identity,
- deploy-root and PASS69.504 shell checks.

Physical Quest headset behavior still requires user testing.
