# PASS69.509 Runtime Source Snapshot

Baseline: PASS69.508.

Umbrella: **ZENITH PERFORMANCE FOUNDATION**.

This snapshot contains the complete runtime source plus the integrated PASS69.509 optimization foundation. PASS69.509 remains one release number; internal workstreams do not advance to 510/511/etc.

Current distinct production source deltas from PASS69.508: **19**.

1. `src/XRInputRaycaster.js` — frame-stamps already-authoritative current WebXR grip/target-ray poses.
2. `src/main.js` — protected XR-browser-web hot-path cleanup.
3. `src/xr/assets/JamOSXRAssetBoundsAtlas.js` — certified build-time local bounds for stable authored assets.
4. `src/xr/assets/JamOSXRAssetManifest.js` — residency/static-transform/bounds/batch certification metadata.
5. `src/xr/assets/JamOSXRAssetRegistry.js` — parking/static-transform/bounds/batch integration.
6. `src/xr/assets/JamOSXRBakedUILuminanceAuthority.js` — indexed-preserving unlit RGBA compiler and semantic-batch integration.
7. `src/xr/assets/JamOSXRSemanticBatchIslandCompiler.js` — fail-closed semantic batch-island compiler.
8. `src/xr/badge/XRBadgeScaleAnimationController.js` — removes per-frame material program invalidation for value-only blur animation.
9. `src/xr/contact/XRWebSnapshotDocumentSession.js` — hard-bounded three-page decoded working set.
10. `src/xr/contact/XRWebSnapshotSurface.js` — GPU page-ring renderer and certified planar single-pass surfaces.
11. `src/xr/controllers/XRControllerGrabDragSystem.js` — event-gated/certified controller grip pose reuse.
12. `src/xr/hands/XRDirectTouchRegionTransformAtlas.js` — shared target-region transform atlas.
13. `src/xr/hands/XRImmersiveHandRuntimeAuthority.js` — forwards frame/atlas context without changing ownership ordering.
14. `src/xr/hands/XRPerSideLimbMotionAuthority.js` — certified current-frame grip pose reuse with matrix fallback.
15. `src/xr/hands/XRPhysicalPokeSystem.js` — shared direct-touch target/region spatial reuse with independent hand decisions.
16. `src/xr/input/XRInputPoseFrame.js` — read-only current-frame controller pose reuse/certification.
17. `src/xr/input/XRInteractionTargetRegistry.js` — conservative broad phase plus certified interaction-only render-layer separation.
18. `src/xr/presenters/XRIndexedBoxArtPresenter.js` — certified bounds atlas consumption and planar PNG single-pass fallback.
19. `src/xr/text/XRCardSpotlightTextExtrusionPresenter.js` — immutable geometry/texture leasing with private material state.

No authored GLB or Contact snapshot PNG is rewritten by these workstreams. Interaction semantics remain owned by the existing Jam OS XR authorities; all accelerators fail conservative.

Current checkpoint adds **interaction-only geometry render separation** inside `XRInteractionTargetRegistry`: only explicit pure hit proxies whose materials cannot write color/depth/stencil and have no custom render callbacks are removed from normal render layers. Visual+interactive objects retain their prior render masks.

See:

- `IMPLEMENTATION_REPORT_PASS69_509_ZENITH_PERFORMANCE_FOUNDATION.md`
- `PASS69_509_INTERACTION_ONLY_RENDER_SEPARATION_CERTIFICATION.json`
- `VALIDATION_RESULTS_PASS69_509_INTERACTION_ONLY_RENDER_SEPARATION.json`
- `PASS69_509_BASELINE_DELTA_MANIFEST.json`
- `HEADSET_TEST_GUIDE_PASS69_509.md`
## PASS69.509 current checkpoint
The current integrated source includes the OS-level typed Resource Admission Authority. CardRail destination GPU warmup is admitted through `NEXT_PRESENTATION`; Arc hidden texture warmup uses `DORMANT_PREWARM`. The authority has no private frame loop and does not own semantic state.
