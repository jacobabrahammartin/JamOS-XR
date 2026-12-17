# PASS69.488 — XR About Me Arc Hand Interaction + Occlusion Foundation

## Scope
PASS69.488 makes the existing `ArcSpineSpatial3D` timeline in **XR About Me** a first-class hand interaction surface without changing its geometry, layout, reveal choreography, year/card semantics, or About lifecycle.

The pass adds three hand interaction lanes on the existing Arc targets:

1. **Extended canonical hand ray** — existing PASS69.485 ARK/index aim provides hover; existing index-thumb pinch activates the same semantic Arc target.
2. **Retracted-pointer raised/open-palm lane** — an About-only open-palm resolver may temporarily wake the same canonical ARK/index aim with no visible beam/general UI acquisition. The frontmost Arc target receives hover; index-thumb pinch selects it, or a deliberate forward palm push activates it.
3. **Direct physical touch** — existing `XRPhysicalPokeSystem` is enabled for Arc year pills/cards with one shared direct-touch priority so physical proximity resolves overlapping controls.

## Existing About boundary reused
No global Arc interaction manager/scanner was added. `ArcSpineSpatial3D.syncXRInteractionTargetState()` remains the source of eligibility through `jamosXRInputActive`. The hand runtime caches whether the About Arc gesture lane is live only when the existing interaction registry revision changes. Therefore Arc gesture classification/aim stays dormant outside XR About Me.

## Strict frontmost occlusion
Both Arc year-pill and entry-card semantic targets now set `blocksRaycastBehind: true`. `XRInteractionTargetRegistry` already resolves the nearest blocking intersection before target-priority scoring, so a rear high-priority Arc target cannot win through a visible front Arc surface. The registry still returns only one ray target per query.

Direct touch uses the existing one-best-candidate/one-owner `XRPhysicalPokeSystem`. All Arc controls receive the same direct-poke priority (`128`), so target proximity rather than the Arc's controller-ray priorities resolves overlapping touch candidates.

## Open-palm push transaction
`XRAboutArcHandGestureResolver` consumes only the canonical `XRHandJointSampler` snapshot. It does not sample XRFrame, raycast, traverse the scene, or own targets. Initial open-palm thresholds are:

- mean four-finger extension ratio >= `0.82`
- index-to-pinky fingertip span >= `1.02` palm widths
- thumb-to-index gap >= `0.24` palm widths
- full required gesture joint set, valid palm, active hand lane, and no active primary pinch

Once the frontmost Arc target is hovered, the push transaction is deterministic from wrist displacement and absolute timestamps:

- forward commit distance: `0.032 m`
- commit window: `45–460 ms`
- maximum lateral drift: `0.055 m`
- post-commit backward retreat to rearm: `0.014 m`

There is no new timer, requestAnimationFrame loop, XRFrame sampler, physics body, or prediction system.

## Runtime change fence relative to PASS69.487

Added:
- `src/xr/hands/XRAboutArcHandGestureResolver.js`

Modified:
- `src/ArcSpineSpatial3D.js` — interaction-target occlusion metadata only
- `src/xr/hands/XRHandRayPointerSystem.js` — restricted About Arc gesture participation/hover/pinch/push path
- `src/xr/hands/XRImmersiveHandRuntimeAuthority.js` — About Arc target augmentation, direct poke profile, and registry-revision-gated wake/sleep integration

Removed: none.

## Explicitly deferred
PASS69.488 does **not** add the writing orb, ripple/ownership bridge, Arc mode selector, closer/reversed-curvature Arc presentation, About-card floor transition, Spatial Card Rail Arc mode, Grid/Immersive-Rail Arc poses, or wrist AR/VR selector.

## Protected behavior
PASS69.485 structural/dual-arc aim files, pointer lifecycle, precision confirm, Rail gesture grammar, physical Rail interaction, existing `XRPhysicalPokeSystem`, PASS69.487 manual hand materialization/presentation modules, mixed input registry/arbiter/controller code, Spatial leveler/VFX, text keyboard, `main.js`, and `JamOSXRAdapter.js` remain byte-identical to PASS69.487.

## Acceptance status
Static/runtime-source validation and synthetic gesture/occlusion tests pass. Real Quest headset acceptance is still required.

**Provenance:** this lineage is a runtime-source snapshot plus prebuilt Netlify bundle, not a complete rebuildable npm/Vite/TypeScript project. No npm/tsc/vite rebuild is claimed.
