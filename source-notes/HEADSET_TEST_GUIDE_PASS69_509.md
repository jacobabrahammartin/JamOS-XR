# PASS69.509 Quest Acceptance Guide

## Additional Bounds Atlas + Transparent Single-Pass Expansion checkpoint

No physical Quest testing was performed during implementation.

### 1. Authored native cursor bounds
Enter immersive XR with the authored mesh cursor enabled. Confirm its physical size, centering, pointer endpoint alignment, glass outline/fill registration, hover response, and no-ray fallback are unchanged. Exit/re-enter XR and confirm the cursor is still centered correctly.

### 2. Experience Mode panel fit
Open the Experience Mode panel through the normal supported flow. Confirm panel width/height, center, front-stage placement, Aqua origin-scale animation, row hit targets, header target, and close behavior are unchanged. The atlas owns only the local fit bounds; world-space diagnostics still use the previous live-tree bounds path.

### 3. MP3 hover symbols
Hover Previous, Play/Pause, and Next. Confirm each authored 3D symbol retains its exact scale, centering, emissive appearance, and hover lifecycle.

### 4. Native scene backdrop
Exercise Home/About/Projects/Skills/Contact in VR and AR where native scene visuals are enabled. Confirm the soft gradient backdrop has the same opacity, vignette, placement, and two-sided readability. The drifting tetrahedra were not changed.

### 5. Native/retro cursor planes
Check arrow, hand, magnifier lens/glare, and retro atlas cursor modes. Confirm no back-face disappearance, alpha-edge change, atlas-frame regression, or unexpected brightness change.

### 6. CardRail generated text planes
Inspect title, subtitle, and description surfaces on non-Projects section cards in rail and grid modes and through layout transitions. Confirm text alpha, glow texture, front/back visibility, layering, and occlusion remain unchanged. Projects specialized composition should remain unchanged except for its existing generated title plane where applicable.

### 7. Protected transparency exclusions
Specifically inspect ripple effects, rounded Projects media, glass panels, ring effects, and Reality Bend/Arc visuals. These were intentionally excluded and should be byte/behavior-equivalent to the preceding 509 checkpoint.

### 8. Protected input regression
Verify controller/hand coexistence, pinch/poke, Rail gestures, Back gesture, controller release/re-grab, and XR-browser-web committed-slot behavior. This checkpoint changes no input authority.

---

## Immutable Resource Sharing + Material Invalidation Sweep checkpoint

This is a manual headset acceptance guide. No physical Quest testing was performed during implementation.

### 1. Native ripple pool
Exercise normal cursor/world ripple emission repeatedly, including rapid pointer movement and click/press ripple bursts. Confirm ripple plane size, orientation, color, additive glow, radius growth, lifetime, and maximum concurrent behavior are visually unchanged. The 96-slot pool now shares one immutable plane geometry; only material/uniform state remains per slot.

### 2. Native cursor non-atlas skins
Use any non-atlas retro/native cursor skin that switches arrow/open-hand/grab-frame textures. Confirm every texture frame still appears in the same order and no frame becomes black, stale, or one interaction behind.

### 3. Retro mouse atlas
Exercise hover, press, grab, hold, and release. Confirm atlas animation/UV frame changes are identical. Texture identity swaps must not require a shader recompile unless the material changes between no-map and mapped states.

### 4. Procedural hover glow
Hover and unhover runtime-generated controls that use `XRProceduralGlowExtension`. Confirm color gain, opacity ramp, settling behavior, and visibility are unchanged when opacity crosses 1.0.

### 5. CardRail text depth occlusion
Inspect generated CardRail title/subtitle/description text in both rail/grid layouts and during advanced transitions. Confirm text remains depth-tested and does not incorrectly write depth or bleed through foreground surfaces.

### 6. Projects media
Enter Projects, switch posters, activate preview/video surfaces, maximize/restore video, and return to cards. Confirm poster/video texture swaps, rounded clipping, depth occlusion, controls, playback continuity, and interaction proxies are unchanged.

### 7. Session lifecycle
Exit immersive XR and re-enter, then repeat cursor/ripple/Projects checks. Reject the checkpoint if any shared geometry is prematurely disposed or if any material appears black/missing after re-entry.

### 8. Diagnostics
Inspect the native ripple diagnostics. `immutablePoolGeometry.geometryCount` should report `1` while the field is alive, with `slotCount` equal to the configured pool size (96 by default).

### 9. Protected input regression
Verify controller/hand coexistence, pinch/poke, rail gestures, Back gesture, controller release/re-grab, and XR-browser-web committed-slot behavior. None of these authorities were changed.

---

## Previous PASS69.509 manual checks retained


This is a manual headset acceptance guide. No physical Quest testing was performed during implementation.

### 1. Baseline boot and ownership
Enter immersive VR and AR using the normal Jam OS flow. Confirm the normal CardRail presenter appears, controller/hand ownership is unchanged, and no new loading UI or transition authority appears.

### 2. Route-entry GPU admission
From Home, enter Projects, About, Skills, Contact, and Settings using normal navigation. Confirm the previous section remains visually stable while the existing route transition prepares and that the destination commits with the same transition choreography/timing semantics as before.

Repeat the routes several times so some destinations are cached. Cached and uncached destinations must both remain correct.

### 3. Rapid superseding route requests
While a destination is preparing, request a different valid section using the normal supported navigation path. Confirm the newly requested section wins, no obsolete section appears afterward, interaction does not remain suspended, and the rail does not wedge.

This specifically exercises cancellation of the superseded `NEXT_PRESENTATION` admission batch.

### 4. Projects route
Enter Projects repeatedly. Confirm authored rail shells, active poster, spotlight text, folder/dock behavior, video entry, and grid/rail transitions are visually unchanged. Route preparation must not omit or delay the active Project visual contract beyond the existing bounded transition behavior.

### 5. About Arc hidden prewarm
From XR Home, exercise the existing About/Arc prewarm trigger and then enter About. Confirm Arc appearance, textures, timeline placement, Reality Bend/Arc behavior, and transition timing are unchanged.

The old dedicated Arc texture queue no longer exists; the visual result must be identical.

### 6. Input regression
Verify controller ray selection, controller/hand coexistence, pinch/poke, rail gestures, Back gesture, mixed-limb behavior, and controller release/re-grab. None of these systems are resource-admission clients and their semantics must remain unchanged.

### 7. Session lifecycle
Exit immersive XR and re-enter. Repeat Home -> Projects and Home -> About. Confirm no stale admission batch causes a wrong route, missing texture, black material, delayed shader, or stuck transition.

### 8. Diagnostics
In a developer console, inspect:

`window.__JAMOS_XR_PASS69_90_ZENITH_HOTPATH_REPORT__().resourceAdmission`

Expected architecture fields include lane priority:

`session-critical -> next-presentation -> dormant-prewarm -> suspended`

and stage order:

`network-fetch -> decode-parse -> scene-build -> texture-upload -> shader-compile`.

During a route preparation, a `next-presentation` batch should be visible. During Arc hidden prewarm, a `dormant-prewarm` batch should be visible. Once runnable work is exhausted, `runnableWork` should become false and the `asset-warmup-runtime` wake lane should return dormant rather than staying in permanent frame-work.

### 9. Visual acceptance
Reject the checkpoint if any authored asset, texture resolution, material appearance, glow, transparency, CardRail pose, Arc pose, Project poster, Contact presentation, or transition choreography is visibly changed.

---

## Boot regression repair acceptance

1. Deploy the repaired PASS69.509 Netlify ZIP as a complete atomic deploy.
2. Load the normal Jam OS web page with a fresh reload. The page must no longer remain black because of a module parse failure.
3. Confirm the initial typed/title/BIOS boot presentation appears through the same normal web ownership path as PASS69.508.
4. Select the BIOS/start surface and confirm the HELLO/WELCOME stage advances rather than stranding on the black curtain.
5. Continue through the normal Jam OS web boot and verify desktop/mobile/XR-browser-web ownership still resolves normally.
6. Then run the previously listed immersive XR regression checks.

Reject the checkpoint immediately if the browser console reports `Unexpected end of input`, if `JamOSXRAssetBoundsAtlas.js` fails module parsing, or if the normal web boot UI is never constructed.

