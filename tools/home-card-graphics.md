# Optional Home card graphics

Based on `feature/handheld-portrait` commit `b1021330e8fce6da6888d1dc4aeca84ff5f8c9c6`.

## User controls

Settings → OS Settings / System Config → Home Card Graphics.
Original is the default. Enhanced enables all five visuals. Each card can be changed independently; Custom is derived from those choices. More retains its existing application icons. Preferences use the existing `jamxr.gui.v1` snapshot under `homeCardGraphics`, with an independently validated version-1 payload. Importing unrelated partial settings does not erase these preferences.

- About Me: supplied isolated portrait, independent background and border, alpha-confined wireframe wave; cyan or spectrum palette.
- Projects: a muted 12-second 3×3 collage made from all nine project videos already in `site/videos`, plus a static WebP poster. Original keeps the existing showreel. The enhancement and original preview never deliberately play together.
- Skills: derivative of the supplied JamOS DNA master. The original input is preserved. The derivative is 2,269,768 bytes, 93,264 vertices, 12 meshes/materials, with no runtime compression extension. Alpha glow shells and invisible bars were omitted at card scale; PBR scalars were consolidated.
- Contact: code-authored handshake, communication symbols, rings and routed circuit pulses; decorative geometry is not a separate input target.
- Settings: four masks authored in one 1536-square master space, a shared central image, absolute rotational transforms and selection circuit activation. The finite outgoing cue survives the browser rail's immediate route rebuild without delaying navigation.

Animated mode loops only while focused. Focus driven runs one bounded cycle per focus arrival, with Settings assembly derived from host focus and activation still available. Static and reduced motion stop decorative time progression. Browser visibility and immersive entry pause the enhancement decoder. The existing frame hosts own updates; there is no new render loop, renderer, camera or animation framework.

## Geometry and accessibility limits

The artwork masks tile their shared master at the assembled endpoint; this is checked from the actual generated Canvas alpha masks in Chromium. All four assembled transforms are exactly identity; forward/reverse evaluations agree and do not accumulate drift. This is raster artwork registration, not certification that the source's artistic external teeth are conjugate mechanical gears. The traced outlines and swept-volume clearance need a real mechanical geometry pass before claiming physically exact tooth meshing. The original image is not silently presented as mechanically certified.

The portrait UV registration is a calibrated affine approximation between two differently sized images. The reveal is confined by portrait alpha. Visual inspection on the actual phone is still useful for facial landmark refinement. Contrast ratios and full WCAG conformance are not certified by this pass; Home typography glow is reduced in both presentation modes, and new controls have labels, focus outlines, native keyboard operation and motion options.

The default immersive rail uses the shared visual slot and existing frame-work requests, focus progression, opacity and resource ownership. Preferences can be set in browser System Config before XR entry. The alternate spatial rail retains its existing presentation. No headset or Android hardware was available for physical-device validation.

## Validation

- `node --test tests/*.test.mjs`
- `CHROMIUM_EXECUTABLE=/path/to/chromium python tests/browser-home-card-graphics.py`
- Syntax checks for main, CardRail, the immersive rail and every new module.

The browser fixture uses the real CardRail, Three.js 0.160.1, assets, shaders and controls. It checks original-mode zero enhancement requests, all five loads, static animation time, OS reduced motion, resource release, interrupted loads, shared-mask tiling, portrait layout, grid switching and the selection cue surviving a route rebuild. It is not a complete application boot or headset test. The older About source-contract assertions were updated to recognize the portrait branch's existing runtime-mode reset and inverse presentation factor; their pre-update failure was reproduced against the unmodified base.

## Rebuilding the DNA derivative

Development-only dependencies: `@gltf-transform/core@4.2.1`, `@gltf-transform/functions@4.2.1`, `meshoptimizer@0.23.0`. These are not application dependencies.

```sh
node tools/prepare_home_dna.mjs /path/to/JAMOS_cascading_neon_logo_double_helix_3D_dense_glass_metal.glb site/assets/home-card-graphics/skills-dna.glb
```

The montage takes seconds 8–20 from each of the nine existing project videos, scales/crops each to 212×120 at 24 FPS, and places them in a 3×3 grid with 4-pixel gutters. Output uses H.264 CRF 27 with faststart and no audio. The first frame supplies the poster.
