# PASS69.483 — XR Precision Telescoping Pointer + Per-Hand Index Ring Lifecycle

## Baseline and provenance

PASS69.483 is derived from the exact PASS69.482 runtime/deploy checkpoint created from the user-supplied PASS69.481 Netlify build bundle. The supplied lineage is a prebuilt browser/runtime bundle, not the complete rebuildable Vite/TypeScript project root; therefore this pass does **not** claim an npm/tsc/vite rebuild from unavailable source. The deployment runtime remains native ESM under `dist/src/` and `dist/index.html` imports `./src/main.js` directly.

## Runtime change fence

### New
- `dist/src/xr/hands/XRHandPointerLifecycleAuthority.js`
- `dist/src/xr/hands/XRHandConfirmGestureResolver.js`

### Modified
- `dist/src/xr/hands/XRIndexAimResolver.js`
- `dist/src/xr/hands/XRHandRayPointerSystem.js`
- `dist/src/xr/hands/XRImmersiveHandRuntimeAuthority.js`
- `dist/src/xr/keyboard/XRTextInputKeyboard.js`

### Deploy/provenance only
- `dist/jamos-deploy-version.json`
- `dist/reset-site.html`

## 1. Precision aim refinement

PASS69.482's weighted estimator is retained as one signal:
- metacarpal → tip: 0.10
- proximal → tip: 0.50
- intermediate → tip: 0.27
- distal → tip: 0.13

PASS69.483 reinforces it with a stable positional backbone rather than replacing it. The best-fit PCA backbone uses the proximal, intermediate, and distal index joints; the fingertip is intentionally excluded from the backbone so pinch articulation cannot drag the principal axis itself. The weighted signal, backbone, proximal chain, and bounded distal refinement are fused into one authoritative direction.

The distal/tip refinement is constrained to a maximum 2.25° deviation from the positional backbone. Joint/sphere rotations are not used as trajectory authority.

The resolver also compares raw angular change with base-finger/wrist motion. Isolated distal articulation receives more stabilization while coherent whole-hand/index motion remains responsive. Filtering remains lightweight and confidence-aware rather than becoming a high-latency smoothing layer.

### Stable emitter origin

The ray emitter is reconstructed from the fitted backbone near the distal/tip region. The distal joint is projected onto the backbone and the emitter advances along that same backbone by the distal segment length plus the existing 6 mm forward offset. Raw fingertip translation is no longer the origin authority.

## 2. Hover and selection intent stability

A legitimate acquired hover receives a small retention window:
- 120 ms maximum retention
- 1.15° maximum angular relationship to the last legitimate target anchor

The visible ray is never bent toward the retained target. During retention the visible hit point remains on the currently resolved geometric ray, so this is semantic hysteresis rather than magnetic target snapping.

Existing index-thumb pinch receives controller-like intent protection: if a legitimate hover was established immediately before the pinch edge, the pinch transaction may begin from that established target before the articulating fingertip is required to reacquire it. This protects ordinary activation, Contact distant scrolling, and Rail telekinesis without changing their established capture mechanics.

## 3. Alternate precision confirmation

`XRHandConfirmGestureResolver` adds an independent thumb-middle-finger confirmation grammar while the index remains the aim authority.

State machine:
`ready -> contact -> latched -> separation -> ready`

Only one confirmation edge is emitted per contact. It uses the already sampled thumb-tip and middle-finger-tip positions/radii, performs no XRFrame sampling or scene raycast, and cannot fire while the existing index-thumb pinch lane is engaged.

The event feeds the existing hand-ray semantic activation path. Targets do not receive a parallel application-specific selection implementation.

## 4. Per-hand telescoping pointer lifecycle

`XRHandPointerLifecycleAuthority` owns independent left/right phases:
- `retracted`
- `extending`
- `extended`
- `retracting`

The existing pointer endpoint `RingGeometry(0.006, 0.010, 20)` is reused as the wearable ring. There is no second visible pointer ring.

The resting anchor is derived from the index proximal joint plus 18% of the proximal→intermediate segment. Orientation follows that segment so the ring wraps around the finger, and scale derives from tracked joint radius with a small clearance floor.

The toggle zone is an analytic, invisible, same-hand thumb-to-index ring volume. It is not registered as a world raycast target. Contact is edge-triggered and latched until the thumb exits, preventing repeated toggles while held.

Pointer toggling is denied during an active hand-ray capture, an existing primary index-thumb pinch, or an extension/retraction transition.

### Visual lifecycle

Retraction visibly moves the same endpoint ring back toward the index anchor while the ray line telescopes behind it. Ring orientation and scale interpolate toward the wearable pose. Extension is the inverse. If no legitimate target exists, a finite on-axis staging endpoint is used for presentation; no extra semantic world query is performed merely to animate the transition.

### Genuine dormant optimization

When retracted:
- canonical hand sampling remains available;
- direct poke remains available;
- keyboard poke remains available;
- physical Immersive Rail interaction remains available;
- near Contact interaction remains available;
- whole-hand gestures and bilateral Back remain available;
- the tiny local thumb/ring toggle check remains available;
- `XRIndexAimResolver` is suspended;
- hand-ray semantic target raycasting is skipped;
- distance hover/hit processing is skipped;
- ray line rendering is skipped;
- the target reticle is not rendered; the same ring is rendered only as the wearable index ring.

## 5. Reusable Contact/Email XR keyboard polish

`XRTextInputKeyboard` now uses the same proven label shader behavior as the Spatial Card Rail keyboard, including texel-aware glyph alpha/halo treatment and explicit independent glyph palette uniforms.

Theme state is local to each reusable keyboard instance:
- light: light keycaps + dark glyphs
- dark: dark keycaps + light glyphs

The reusable keyboard loads the exact same authored Spatial Card Rail theme asset:
`/assets/xr/spatial-keyboard/spatial_ui_set_preview.glb`

The same authored pill, moon, and sun components are used. No new icon set was created and no mutable theme state is shared with the Spatial Card Rail keyboard. Moon selects dark; sun selects light. The two theme controls are registered for controller ray/trigger and augmented with the existing keyboard-theme direct-poke profile for hand touch.

Contact Email delivery/function behavior was not changed.

## Protected behavior

The pass does not modify the canonical hand sampler, physical poke implementation, Immersive Card Rail gesture state machine, physical Rail hand-interaction implementation, Spatial Card Rail keyboard runtime, main browser entry, JamOSXRAdapter, Contact email function, or Netlify routing configuration.

Protected behavior includes PASS69.479 Contact near/distant scrolling, PASS69.480 native keyboard interaction, PASS69.481 secure same-session email delivery, Rail telekinesis, bilateral Back, physical Rail press/swipe, Projects ownership, Spatial Card Rail hand interactions, controllers, and Grid behavior.

## Validation

Static/runtime validation: **48/48 checks passed**.
- 359 browser runtime JS modules parse with `node --check`.
- 578 relative ESM imports resolve.
- Runtime change fence is exact: 2 new modules, 4 modified modules, 0 removed modules.
- Protected sampler/poke/Rail/Spatial/main/adapter hashes remain unchanged.
- New hand authorities contain no XRFrame joint sampling and no scene traversal/raycast.
- Hot update/resolve paths contain no new Three.js object allocations.
- The same authored Spatial keyboard theme GLB is present.
- Contact email function and `netlify.toml` hashes remain unchanged.

A deterministic isolated-geometry sanity case with 4 mm of fingertip-only lateral displacement produced ~4.248° raw swing from the PASS69.482 weighted estimator and a 2.250° bounded PASS69.483 fused result (47.0% lower) before temporal stabilization. In that idealized case the reconstructed emitter's lateral backbone hop is 0 mm. This is a mathematical sanity check, **not** a substitute for Quest headset acceptance testing.

## Headset validation still required

Actual Quest tracking characteristics, finger comfort, toggle discoverability, animation feel, glyph legibility, and controller-comparison accuracy cannot be certified without running the build in the headset. See the accompanying headset test guide.
