# PASS69.491 Implementation Report

## Title

`XR About Arc Reality-Skip Choreography Calibration + Reseal Lock`

## Baseline

Implemented on top of `PASS69.490 — XR About Arc Reality-Skip Zero-Allocation Responder Field`.

## Files changed

- `src/ArcSpineSpatial3D.js`
- `src/xr/about/XRAboutArcOrbRippleTransition.js`

## What changed

### 1. Choreography calibration authority

`ArcSpineSpatial3D.js` now contains `ARCSPINE_REALITY_SKIP_CHOREOGRAPHY`, a local code-level tuning authority for this Arc-only testbed. It captures:

- write-head lead progress,
- medium orb radius / Z bias,
- raised apex lift and forward offset,
- flat/header return offset,
- local field radius/softness/strength/anisotropy,
- transition timing,
- apex impact timing,
- reseal visual threshold.

This is intentionally not an XR Settings UI and not a global reality-bend system.

### 2. More readable curved skip

The curved state now uses a higher and slightly forward-biased apex target. The transition duration and orb lift were tuned so the medium white write-head orb should read more clearly as moving through a raised virtual-matter skip instead of completing too quickly.

### 3. Explicit transition stages

`XRAboutArcOrbRippleTransition.js` now tracks explicit stages:

- `pre_pull`
- `dimple`
- `flight_crest`
- `apex_impact`
- `reseal`
- `flat_linear_return`
- `flat_calm_reseal`
- `reseal_lock`

These stages are stored in orb `userData` diagnostics so headset debugging can verify which phase owns the orb at a given time.

### 4. Reseal lock

PASS69.490 could complete Advanced entry as soon as the orb movement finished, even while the apex-impact/echo field could still be visually active. PASS69.491 adds `realitySkipResealLockActive` so the Arc remains input-blocked until:

- the local reality-bend field has no active sources, and
- the material-response fade is below the calibrated reseal threshold.

Only then does `completeAdvancedEntry()` unblock the Arc and mark the orb as a post-reseal visual anchor.

### 5. Preserved boundaries

The pass does not implement the future reusable controller/cursor reality-bend system. It also does not add hand/pinch ripple behavior. Those remain future passes after this Arc test is headset-validated.

## Validation

The following syntax checks passed:

```text
node --check src/main.js
node --check src/ArcSpineSpatial3D.js
node --check src/xr/about/XRRealityBendLocalField.js
node --check src/xr/about/XRAboutArcOrbRippleTransition.js
```

## Known limitation

The runtime snapshot/bundle layout still does not include a complete Vite/package build chain, so this pass was validated with direct syntax checks and deploy-bundle source mirroring rather than a full `npm run build`.
