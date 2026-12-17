# PASS69.512 — Manual Hand Presentation State Isolation + Anatomical Contact-Chord Sprawl Arming

## Purpose
Repair the manual holographic-hand materialize/dematerialize state boundary and replace ambiguous fist-only arming with two anatomically anchored helper contacts. The helper contacts **do not trigger presentation**. They only prime the existing fast-sprawl command.

## Defects repaired
1. Manual toggle direction was inferred from sampled materialization alpha (`> 0.5`). That allowed an in-progress transition to be interpreted as the wrong user intent.
2. Manual ownership did not encode whether the per-hand target was materially visible or hidden. Automatic controller/session observations could therefore conflict with manual intent.
3. XR visibility suspend/resume forced both hands through dematerialize/materialize and required both hands to end `materialized`, contradicting intentional per-side manual hidden state.
4. The old thumb/index requirement was a generic thumb-terminal to index-terminal proximity test. Combining that rule with an anatomically correct thumb-facing lower-index contact would make the command unnecessarily contradictory. PASS69.512 keeps the strict closed-finger/fist requirements while the new index-side helper becomes the explicit thumb/index contact qualification.

## Production changes
Exactly three existing production modules are modified:
- `src/xr/hands/XRHandPresentationAuthority.js`
- `src/xr/hands/XRHandSprawlGestureResolver.js`
- `src/xr/hands/XRImmersiveHandRuntimeAuthority.js`

No controller/locator/ray/wireframe modules are modified.

## 1. Explicit per-hand visibility policy
`XRHandPresentationAuthority` now separates presentation animation phase from semantic visibility target.

Animation phase remains:
- `dematerialized`
- `materializing`
- `materialized`
- `dematerializing`

New per-hand visibility policy:
- `automatic`
- `manual-materialized`
- `manual-dematerialized`

Left and right keep independent records.

A manual command now toggles the semantic target rather than current alpha:
- `materialized` or `materializing` -> `manual-dematerialized`
- `dematerialized` or `dematerializing` -> `manual-materialized`

Mid-animation reversal uses the existing absolute-time materialization/dematerialization samplers and starts from the current sampled materialization amount. No pop/restart path is added.

Automatic controller/visual-ready commands may continue to update modality and pose truth, but they cannot change an explicit manual visibility policy.

## 2. XR visibility is no longer hand visibility authority
Session presentation remains typed as `active / suspended / resuming / inactive`, but suspend no longer rewrites left/right visibility targets.

On resume:
- `automatic` hands retain their existing presentation lifecycle.
- explicit manual targets are reconciled to their own target.
- a manually dematerialized hand is considered a successful reconciled state.

The old global `left materialized && right materialized` resume requirement is removed.

## 3. Anatomical helper contacts
The existing `XRHandSprawlGestureResolver` is extended; no second gesture manager is introduced.

Two typed contact regions are resolved from the canonical WebXR hand-joint snapshot:

### Thenar prominence helper
- broad capsule/ellipsoid derived from wrist -> thumb-metacarpal anatomy
- scaled from live palm width and joint radii
- contacted by the curled finger terminals/distal fallbacks

### Index proximal-side helper
- lower portion of the index proximal segment
- offset toward the thumb-facing side
- contacted by the thumb terminal/distal fallback
- replaces generic thumb-tip/index-tip proximity as the authoritative thumb/index qualification for this manual command

Contact state per helper:
- `clear`
- `contact`
- `held`

The contact system uses a small acquisition envelope plus a wider release envelope, following the existing `XRPhysicalPokeSystem` hysteresis principle, but it does **not** register these intra-hand regions with `XRInteractionTargetRegistry` and therefore cannot contend with normal UI poke ownership.

## 4. Manual sprawl grammar
Per hand:

`neutral`
-> `fist-seal-candidate`
-> `fist-sealed`
-> `contact-chord-candidate`
-> `sprawl-primed`
-> `sprawl-armed`
-> `release-required`

The closed-finger/fist grammar and fast-sprawl openness/velocity requirements remain.

The two anatomical contacts must both reach `held`, then remain simultaneously qualified for the chord hold. Reaching `sprawl-primed` produces **no materialization or dematerialization command**.

Only breaking from the primed closed pose into the existing qualifying fast sprawl may emit:

`manual-sprawl-commit`

That commit is then consumed by `XRHandPresentationAuthority`, which resolves the per-side semantic visibility target.

## 5. Developer Mode visualization
`XRImmersiveHandRuntimeAuthority` owns presentation-only diagnostic meshes for the two contact regions.

- thenar helper: cyan
- index-side helper: orange
- contact/held state increases visual response
- `sprawl-primed` / `sprawl-armed`: white confirmation

The meshes are created once, use shared geometry, and are transform-updated from the resolver's already-computed contact-zone geometry. They are explicitly marked:
- `jamosXRInputActive = false`
- `ignoreXRRaycast = true`

Normal XR keeps the diagnostic root invisible. Existing XR Developer Mode `setDebugVisible()` controls it.

## Architectural protections
- no new controller authority
- no new gesture manager
- no new RAF loop
- no `setTimeout`/`setInterval` qualification path
- no new `update(dt)` semantic orchestrator
- no new persistent held/contact booleans; helper contact truth is represented by typed phases
- no interaction-target registration for the intra-hand helpers
- no controller-ray, locator, wireframe, CardRail, or XRWB changes
- `FOUND != PICKUP` remains untouched

## Validation
Static validation only; physical Quest testing was not performed.

- 386/386 source JavaScript files parse with `node --check`
- 388/388 deploy JavaScript files parse with `node --check`
- 624 relative ESM imports resolve in source
- 624 relative ESM imports resolve in deploy
- exact PASS69.511 -> PASS69.512 production delta: three modified files, zero removed production files
- all three changed source/deploy files are byte-identical
- source GLBs: 31
- deploy GLBs: 425
- no `node_modules`
