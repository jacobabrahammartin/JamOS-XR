# PASS69.490 — XR About Arc Reality-Skip Zero-Allocation Responder Field

## Scope
PASS69.490 continues the PASS69.489 local Arc Timeline reality-skip work without changing the broader JAM OS / JAM OS XR route, CardRail, hand tracking, or front-stage UI ownership model.

This pass keeps the medium-size white interaction orb / write-head sphere behavior from PASS69.489 and strengthens the local virtual-matter field implementation around it.

## Implemented

### 1. Zero-allocation field sampling repair
`src/xr/about/XRRealityBendLocalField.js` previously returned a fresh pressure object from every `evaluateSourcePressure(...)` call. Since `sampleDisplacement(...)` is used while rebuilding the Arc line geometry during active ripple work, that could allocate repeatedly during the exact transition we are trying to keep Quest-friendly.

PASS69.490 replaces that with reusable pressure/sample structures:

- `tmpPressure`
- `tmpFieldSample`
- `evaluateSourcePressure(..., outPressure)`
- `sampleField(localPoint, out, options)`
- `resetFieldSample(out)`

The runtime field now exposes reusable pressure components without allocating per segment or per responder sample.

### 2. Structured local field response sampling
The field can now return more than displacement:

- `energy`
- `dimple`
- `crest`
- `echo`
- `pre`
- `boundary`
- `directional`
- `radial`
- optional displacement vector

This makes the Arc Timeline able to react to the actual waveform instead of treating the field as only a positional offset.

### 3. Arc visual responder layer
`src/ArcSpineSpatial3D.js` now samples the local field at the orb/write-head probe point during the skip and uses the waveform energy to drive restrained local visual response:

- Arc stroke opacity bias
- Arc glow opacity bias
- write-head glow opacity bias
- write-head prism rim opacity bias
- tiny write-head core scale response

This remains local to the Arc Timeline. It does not affect controllers, hands, normal front-stage UI, unrelated GLBs, panels, or route systems.

### 4. First-class runtime toggle
The Arc Timeline now has a production-ready code toggle:

```js
arcSpine.setRealitySkipEnabled(true, 'settings-or-debug-reason');
arcSpine.setRealitySkipEnabled(false, 'settings-or-debug-reason');
```

The method routes to the local field's user-enabled state, cancels active skip work when disabled, clears active field sources, resets visual response, and leaves the system ready for future XR Settings mesh integration without a retrofit.

## Files changed

- `src/xr/about/XRRealityBendLocalField.js`
- `src/ArcSpineSpatial3D.js`

## Preserved

- PASS69.488 About Arc hand interaction and occlusion foundation.
- PASS69.489 medium-size white orb / write-head interpretation.
- Curved state: reality-skip toward raised center-apex.
- Flat/reverse state: linear movement toward center header.
- Arc transition authority stays separate from local field authority.
- No scene-wide traversal every frame.
- No CPU particle simulation.
- No mesh creation/disposal per skip.
- No global framebuffer refraction pipeline.
- No DOM, browser CardRail, XRWB, or route changes.

## Validation

```text
node --check src/main.js
node --check src/ArcSpineSpatial3D.js
node --check src/xr/about/XRRealityBendLocalField.js
node --check src/xr/about/XRAboutArcOrbRippleTransition.js
```

All syntax checks pass.

## Known limitation
This runtime source snapshot still does not include a package.json/Vite build chain, so a full npm build was not available in-container. The Netlify bundle was updated by copying the changed direct-module source files into the deploy bundle's `src/` tree.
