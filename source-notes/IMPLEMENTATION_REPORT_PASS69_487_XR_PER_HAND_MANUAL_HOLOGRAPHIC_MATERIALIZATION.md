# PASS69.487 — XR Per-Hand Manual Holographic Materialization Authority

## Purpose
Add an intentional **fist → rapid finger-sprawl** presentation command for the left hand, right hand, or both independently, while retaining the existing automatic holographic-hand presentation and protecting PASS69.486.2 mixed-modality/gesture repairs and PASS69.485 aim behavior.

## Architectural contract
Tracking, interaction ownership, and holographic presentation remain separate domains. Manually dematerializing a holographic hand changes presentation only; it does not disable hand tracking, Rail gestures, direct poke, Contact/Projects hand interaction, pointer lifecycle, ARK aim, or bilateral gesture eligibility.

The new feature has no toggle function. The same physical `manual-sprawl-commit` event is routed by stable presentation phase:

- `dematerialized` → `materializeHand(handedness, "manual-sprawl", nowMs)`
- `materialized` → `dematerializeHand(handedness, "manual-sprawl", nowMs)`
- `materializing` / `dematerializing` → no manual route until the transition is settled

Materialization and dematerialization are separate public command paths and separate effect modules. Neither command calls the other.

## New runtime modules
- `src/xr/hands/XRHandSprawlGestureResolver.js`
- `src/xr/hands/XRHandPresentationAuthority.js`
- `src/xr/hands/XRHandMaterializationEffect.js`
- `src/xr/hands/XRHandDematerializationEffect.js`

## Modified runtime modules
- `src/xr/hands/XRHolographicHandRenderer.js`
- `src/xr/hands/XRImmersiveHandRuntimeAuthority.js`

No runtime modules were removed.

## Gesture grammar
Per side, the resolver owns one finite gesture phase: `neutral`, `fist-armed`, or `release-required`. It consumes the already-canonical `XRHandJointSampler` snapshot and derives a hand shape from the four finger chains, fingertip span, inter-finger gaps, and thumb/index separation normalized by palm width.

The authored timing window is currently **45–420 ms** from fist arming to qualifying splay. This is an initial deterministic Quest-tuning profile, not a claim that the threshold is headset-proven.

The resolver has no `if/else` statements, no timer, no `requestAnimationFrame`, no `update(dt)`, and no persistent boolean gesture authority. A held splay cannot emit repeatedly. Left and right records are independent; doing both gestures together simply produces two independent commits.

## Presentation authority
`XRHandPresentationAuthority` owns one phase and one owner per side:

Phases: `dematerialized`, `materializing`, `materialized`, `dematerializing`.

Owners: `automatic`, `manual`.

Existing automatic presentation remains the default. A successful manual command changes only that side to manual ownership for the active logical hand lifecycle, so automatic readiness cannot immediately undo a manual dematerialization. A real hand-source release/controller handoff returns that side to automatic ownership. A WebXR source-object rebind on the same active hand preserves manual presentation intent while 486.2 continues to perform interaction-source cleanup/rearming.

## Absolute-time presentation
The previous holographic renderer integrated materialization using `dt`. PASS69.487 preserves the same authored 0.22 s materialization / 0.16 s dematerialization durations but moves progression to two separate pure absolute-time samplers. The renderer uses the existing render call only to sample the current presentation value from `nowMs`; there is no new animation loop and no accumulated progress state.

`XRHolographicHandRenderer` now consumes presentation truth rather than deciding automatic/manual policy. It retains a persistent per-entry render sample, avoiding a new per-frame sample-object allocation.

## Automatic behavior retained
The existing semantics are preserved:
- first presentation waits for sufficient visual hand geometry;
- once a side has presented successfully during the session, acquiring/tracked/degraded lifecycle may retain/rematerialize promptly;
- controller ownership/source loss dematerializes that side;
- hand return restores automatic ownership;
- manual presentation never changes tracking or interaction arming.

## Protected from PASS69.486.2 / PASS69.485
Hash-identical runtime files include the ARK/dual-arc structural aim modules, hand ray, pointer lifecycle, thumb-middle confirm, Immersive Rail gesture grammar, physical Rail hand interaction, direct poke, input source registry, arbiter, controller grab system, Spatial leveler/VFX, reusable text-input keyboard, `ArcSpineSpatial3D`, `main.js`, and `JamOSXRAdapter.js`.

## Validation
- 365 source runtime JS modules parse.
- 365 deploy runtime JS modules parse.
- 594 relative ESM imports resolve in source and deploy trees; 0 missing.
- Exact runtime source ↔ deploy parity across 405 runtime files.
- Runtime fence: 4 added, 2 modified, 0 removed.
- Synthetic gesture tests pass for fist/splay/neutral, partial-joint rejection, single-commit behavior, slow-expiry behavior, per-side independence, and bilateral independent commits.
- Presentation tests pass for automatic start, manual off/on, automatic-blocking under manual ownership, source-object rebind preservation, real source release restoring automatic ownership, warm-source reacquisition, and transition race rejection.
- Static feature assertions pass: no new feature `if/else`, no `update(dt)`, no timers/RAF, no toggle function, and separate materialize/dematerialize command bodies.

## Headset acceptance still required
Quest testing is required for ergonomic threshold tuning, actual hand-source timing, perceived VFX quality, and confirmation that fist/sprawl classification does not collide with natural poses in the real application.

## Provenance
This lineage is a runtime-source snapshot plus prebuilt Netlify bundle, not a complete rebuildable npm/Vite/TypeScript project. No unperformed npm install, `tsc`, Vite build, GLB compression, or deploy-freshness build step is claimed.
