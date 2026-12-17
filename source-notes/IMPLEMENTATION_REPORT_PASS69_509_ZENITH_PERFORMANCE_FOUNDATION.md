# PASS69.509 ZENITH PERFORMANCE FOUNDATION
## OS-level Resource Admission Authority checkpoint

### Scope
This checkpoint continues inside PASS69.509. It does not create PASS69.510.

The implementation adds a typed, event-woken resource admission authority that meters expensive XR preparation work without becoming semantic, navigation, ownership, or presentation authority.

### Production delta from the immediately previous PASS69.509 checkpoint
Exactly four production files changed:

- `src/main.js`
- `src/ImmersiveCardRailXR.js`
- `src/xr/ImmersiveCardRailXR.js`
- `src/xr/resources/XRResourceAdmissionAuthority.js` (new)

The cumulative PASS69.508 -> current PASS69.509 production-source delta is 22 files. `src/main.js` was already a PASS69.509 delta; the other three files are new distinct delta entries.

### Typed admission lanes
The authority defines four explicit lanes:

- `SESSION_CRITICAL`
- `NEXT_PRESENTATION`
- `DORMANT_PREWARM`
- `SUSPENDED`

Priority is strict. A higher-priority lane that is waiting on an already-started asynchronous operation blocks new lower-priority admission so dormant work cannot compete with an admitted destination.

`SUSPENDED` has zero start budget and can be explicitly resumed by moving a batch to another lane.

### Typed work stages
The authority defines separate admission stages:

- `NETWORK_FETCH`
- `DECODE_PARSE`
- `SCENE_BUILD`
- `TEXTURE_UPLOAD`
- `SHADER_COMPILE`

Stages are ordered barriers by default. A batch does not enter a later stage until all tasks in earlier stages are terminal.

This checkpoint intentionally migrates only proven existing workloads. Network/decode/scene-build are now available as typed lanes for future migration, but unrelated loaders were not rewritten just to force adoption.

### Real migrated workload 1: ArcSpine hidden prewarm
The old Arc-specific `arcSpineGPUWarmupQueue` and its manual two-texture pump are removed.

ArcSpine now submits its existing hidden texture prewarm as a `DORMANT_PREWARM` / `TEXTURE_UPLOAD` batch. The lane budget remains two texture admissions per pump, preserving the previous conservative Quest-oriented pacing.

Arc lifecycle, route truth, visibility, construction, and About presentation remain unchanged.

### Real migrated workload 2: immersive CardRail route warmup
The existing PASS69.122 route preparation remains semantically authoritative. Once the destination CPU-side objects are ready, the rail submits a `NEXT_PRESENTATION` batch containing:

1. route texture uploads, then
2. authored/spotlight shader compile targets.

`NEXT_PRESENTATION` admits at most three texture uploads per pump and one shader compile at a time. `compileAsync()` remains preferred; synchronous `compile()` remains supported by the authority.

The rail still owns its existing route transition token, destination readiness, atomic commit gate, and 120-frame escape cap.

If the resource authority is not wired, the complete prior PASS69.122 direct warmup implementation remains as the fallback path.

If a route transition is superseded, its queued resource-admission batch is cancelled so obsolete destination work cannot keep consuming admission budget.

### Event-woken scheduler behavior
`XRResourceAdmissionAuthority` contains no RAF, interval, timeout, or `update(dt)` loop.

A transition from no runnable work to runnable work wakes the existing `asset-warmup-runtime` lane in `XRPresenterWakeRegistry`. `main.js` pumps the authority only when that presenter lane receives a run.

When no work is runnable, the lane sleeps. Importantly, an asynchronous shader/network task that is merely waiting does not keep a frame-work lane alive. Completion wakes the lane only when another task becomes runnable.

### Budget policy
Default start budgets per pump:

| Lane | network | decode/parse | scene build | texture upload | shader compile |
|---|---:|---:|---:|---:|---:|
| SESSION_CRITICAL | 4 | 2 | 1 | 4 | 1 |
| NEXT_PRESENTATION | 4 | 1 | 1 | 3 | 1 |
| DORMANT_PREWARM | 2 | 1 | 1 | 2 | 1 |
| SUSPENDED | 0 | 0 | 0 | 0 | 0 |

Async in-flight ceilings are 4 network, 1 decode/parse, 1 scene build, and 1 shader compile. Texture admission is synchronous and count-budgeted.

### Bounded scheduler memory
Terminal/cancelled batch records are retained only as a bounded recent set (maximum 64 batches). Diagnostic event history is also bounded.

### Protected architecture
This checkpoint does not change:

- JamOSSemanticBrain
- XR-browser-web committed-slot authority
- controller/hand ownership
- grasp classification
- hand joint sampling
- direct-touch decisions
- raycast target selection
- CardRail route/navigation semantics
- route transition animation/commit authority
- visible meshes, materials, textures, resolutions, or authored GLBs

### Validation performed
Static/integrity validation only; no physical Quest test was run.

The resource-authority harness verifies:

- NEXT_PRESENTATION preempts DORMANT_PREWARM
- NEXT_PRESENTATION texture budget = 3/pump
- DORMANT_PREWARM texture budget = 2/pump
- shader compilation serialized at one in flight
- higher-priority async wait blocks lower-priority admission rather than spinning or competing
- asynchronous wait sleeps the wake lane
- completion wakes only when additional work becomes runnable
- strict network -> decode/parse -> scene-build stage barriers
- SUSPENDED consumes zero work until explicitly resumed
- cancelled queued work does not execute

All 22 integrated PASS69.508 -> current PASS69.509 changed/new JavaScript files pass `node --check` in both source and deploy copies and match byte-for-byte between source/deploy.

Authored assets remain unchanged relative to the previous 509 checkpoint; because the previous checkpoint was byte-identical to PASS69.508 for those assets, the current checkpoint remains byte-identical to PASS69.508 as well:

- 31 source GLBs unchanged
- 425 deploy GLBs unchanged
- 9 Contact snapshot PNGs unchanged, all 3360 x 2000

### Physical acceptance still required
Quest testing should verify route-entry continuity under repeated Home/Projects/About/Skills/Contact transitions, rapid superseding route requests, About hidden prewarm, session exit/re-entry, and diagnostics returning the admission runtime to a non-runnable/dormant state after work settles.

---

## Current checkpoint — Immutable Resource Sharing + Material Invalidation Sweep

This checkpoint performs a narrow follow-on audit of immutable GPU resources and false `material.needsUpdate` usage without changing semantic or visual authority.

### Production delta from the immediately previous PASS69.509 checkpoint
Exactly seven production files changed:

- `src/xr/effects/XRNativeWaterRippleField.js`
- `src/xr/input/XRNativeCursorSystem.js`
- `src/xr/input/XRRetroMouseAtlasFlipbookPlayer.js`
- `src/xr/interaction/XRProceduralGlowExtension.js`
- `src/xr/text/XRImmersiveCardRailTextOcclusionAuthority.js`
- `src/xr/projects/XRProjectMediaSurfacePresenter.js`
- `src/xr/ImmersiveCardRailXR.js`

The cumulative PASS69.508 -> current PASS69.509 production-source delta is 28 files. `src/xr/ImmersiveCardRailXR.js` was already part of 509; the other six are new distinct delta entries.

### Native ripple immutable geometry sharing
`XRNativeWaterRippleField` previously created one `PlaneGeometry(2, 2, 1, 1)` and cloned it for every world-ripple slot. The default pool is 96 slots even though every slot uses identical undeformed geometry.

The pool now owns exactly one immutable plane geometry and every slot mesh references it. Per-slot materials remain private because `uAge` and the ripple shader uniforms are independent. Mesh transforms, lifetime, visibility, radius, aspect, render order, blending, and all ripple semantics are unchanged.

At the default pool size this changes geometry allocation from 96 geometry objects to 1, avoiding 95 duplicate geometry/attribute/index resource objects. Disposal now releases 96 private materials and the shared geometry exactly once.

### Asset-registry audit result
`JamOSXRAssetRegistry.createInstance()` was audited and intentionally not rewritten. Its `prototypeRoot.clone(true)` already shares BufferGeometry/material/texture references. The central-unlit compiler creates private geometry only when it must bake source color/alpha into vertex RGBA, which is a real per-instance compilation requirement rather than accidental cloning.

### Material invalidation firewall expansion
Thirteen known false/redundant program invalidation sites were audited in the selected hot paths. Nine are removed entirely; four map assignments are narrowed to `null <-> texture` topology transitions only.

- native cursor arrow/hand frame changes: swapping one loaded texture for another no longer invalidates MeshBasicMaterial programs; only `USE_MAP` presence changes do
- retro mouse atlas: same map-presence rule
- procedural hover glow: opacity/transparent render-state changes no longer increment material version during the finite hover transition
- immersive CardRail text occlusion: depthTest/depthWrite/depthFunc normalization no longer invalidates shader programs
- Projects media: primitive visibility/depth-state normalization no longer invalidates programs; the one-time authored material setup still does because it changes `side`/`toneMapped` shader topology
- immersive CardRail media/poster surfaces: changing a persistent ShaderMaterial `uniforms.map.value` no longer invalidates the shader program

Legitimate GPU updates remain untouched: `Texture.needsUpdate`, BufferAttribute/instanceMatrix updates, material `side`/`toneMapped` changes, and null-to-texture or texture-to-null map topology changes.

### Validation performed
Static/integrity validation only; no physical Quest test was run.

- all seven changed production files pass `node --check` in source and deploy copies
- source/deploy copies are byte-identical for all seven files
- default ripple pool contract is 96 slots -> 1 shared geometry + 96 private materials
- per-slot `geometry.clone()` removed and per-slot geometry disposal removed
- 13 selected material invalidation sites classified: 9 removed, 4 topology-gated
- 31 source GLBs unchanged
- 425 deploy GLBs unchanged
- 9 Contact snapshot PNGs unchanged

### Physical acceptance still required
Quest testing should verify native cursor skins, retro mouse grab/release animation, hover glow, CardRail text occlusion, Projects poster/video swaps, native ripple visual shape/lifetime, and XR session re-entry.
---

## Current checkpoint — Additional Bounds Atlas + Transparent Single-Pass Expansion

This checkpoint expands only previously proven PASS69.509 optimizations. It does not introduce a new scene authority, culling authority, material system, or input path.

### Production delta from the immediately previous PASS69.509 checkpoint
Exactly eight production files changed:

- `src/xr/assets/JamOSXRAssetBoundsAtlas.js`
- `src/xr/assets/JamOSXRAssetManifest.js`
- `src/xr/input/XRNativeCursorSystem.js`
- `src/xr/input/XRRetroMouseAtlasFlipbookPlayer.js`
- `src/xr/presenters/XRAuthoredMeshGroupPresenter.js`
- `src/xr/presenters/XRExperienceModeMeshPanelPresenter.js`
- `src/xr/XRNativeSceneVisuals.js`
- `src/xr/ImmersiveCardRailXR.js`

The cumulative PASS69.508 -> current PASS69.509 production-source delta is **31 files**.

### Bounds atlas expansion
The build-time atlas expands from **9 to 15 hash-bound GLBs**. Six new assets were certified from their exact deploy bytes with zero offline AABB error:

- native authored XR cursor
- Experience Mode selectable panel
- MP3 Previous hover symbol
- MP3 Pause hover symbol
- MP3 Play hover symbol
- MP3 Next hover symbol

The native cursor now uses the certified local AABB for its normalization span and post-scale centering box when the registry reports the exact certified asset. Both previous `setFromObject()` normalization traversals remain as fallback when certification is unavailable.

Experience Mode uses the certified local AABB for its authored local-fit calculation when available. The historical relative-mesh traversal remains as fallback. Its post-fit **world-space diagnostic** intentionally keeps the previous `Box3.setFromObject()` path so arbitrary overlay-slot transforms cannot change diagnostic semantics.

The four MP3 hover symbols use atlas bounds at registry-load time; their visual/presentation paths are otherwise unchanged.

### Transparent single-pass expansion
Nine new material roles are certified, all tied directly to explicit `PlaneGeometry` construction sites:

- native scene soft-gradient backdrop
- native cursor arrow plane
- native cursor hand plane
- native cursor magnifier lens plane
- native cursor magnifier glare plane
- retro mouse atlas plane
- generated CardRail title plane
- generated CardRail subtitle plane
- generated CardRail description plane

There is still **no global `forceSinglePass` rule**. Native drift tetrahedra, world/water ripple shaders, rounded Projects media, rings, frosted/stacked glass, volumetric/concave geometry, and arbitrary authored transparent GLBs are explicitly not admitted by this checkpoint.

### Validation performed
Static/integrity validation only; no physical Quest test was run.

- 6/6 new GLB hashes match their certification entries
- offline scene AABBs match the atlas with maximum absolute error `0.0`
- atlas entry count is exactly 15
- 9 new transparent planar material roles are explicitly construction-site certified
- all 8 workstream production files pass `node --check` in source and deploy
- all 31 integrated PASS69.508 -> current PASS69.509 changed/new JavaScript files pass syntax validation and source/deploy parity
- 31 source GLBs are byte-identical to PASS69.508
- 425 deploy GLBs are byte-identical to PASS69.508
- 9 Contact snapshot PNGs are byte-identical to PASS69.508

### Physical acceptance still required
Quest testing should verify authored cursor scale/centering, Experience Mode panel fit, MP3 hover symbols, native scene backdrop, cursor arrow/hand/magnifier planes, retro cursor atlas animation, and CardRail title/subtitle/description readability from both expected viewing sides. Reject the checkpoint for any transparency-order, centering, clipping, or visual-layering regression.
---

## PASS69.509 Boot Module-Graph Regression Repair

A browser boot regression was reported after the cumulative PASS69.509 optimization sequence. The normal web boot coordinator and Welcome choreography were audited first and are byte-identical to PASS69.508. The actual failure occurred earlier, while the browser was parsing the ES-module graph.

### Exact root cause
`src/xr/assets/JamOSXRAssetBoundsAtlas.js` ended with the exported helper `getJamOSXRBuildTimeBoundsAtlasEntry(...)` missing its final closing brace. Because `main.js` imports the XR asset registry and the registry imports the bounds atlas, Chromium rejected that module with `SyntaxError: Unexpected end of input` before `BootVisuals` could be constructed. This explains the black/non-loading page without any Welcome-code change.

The repair is exactly one production-token change at EOF: the missing `}` is restored. No optimization behavior, input authority, Welcome choreography, bounds values, material policy, or authored asset was changed.

### Validation correction
Earlier PASS69.509 reports used `node --check file.js` as part of syntax validation. In this environment that command returned success for this malformed ESM file, so those earlier syntax claims were insufficient for ES-module completeness. The validation gate is now upgraded to module grammar: `node --check --input-type=module < file.js`, plus a browser module-graph harness.

The repaired checkpoint validates all 385 JavaScript files under `src/` with module-mode parsing. The browser module harness reproduces the pre-fix failure at `JamOSXRAssetBoundsAtlas.js`, then verifies the repaired cumulative 509 reaches the same initial web-owner/title boot state as PASS69.508 under identical external-library stubs.

### Welcome artwork audit
The four historical production Welcome/JamOS PNG candidates requested by `main.js` are not present in the user-supplied PASS69.508 deploy archive and are also absent from the cumulative 509 package. This was not introduced by the optimization passes. The PASS69.508 boot coordinator already contains a fail-open static fallback for that inherited asset condition. No replacement artwork was fabricated during this repair.

Physical browser/Quest acceptance remains required; no physical Quest test was run.

