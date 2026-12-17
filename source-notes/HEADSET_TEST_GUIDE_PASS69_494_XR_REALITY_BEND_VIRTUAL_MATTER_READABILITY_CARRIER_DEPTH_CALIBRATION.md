# PASS69.494 Headset Test Guide

## Purpose
Confirm that the controller/XR-native-cursor reality bend ripple reads as clear virtual-matter distortion in headset.

## Expected behavior
1. Enter immersive XR.
2. Aim a controller cursor/ray at safe empty XR space.
3. Press select/trigger once.
4. Confirm one ripple appears at the empty-space world point.
5. Confirm the ripple has visible stages:
   - compact dimple at the origin,
   - expanding main crest,
   - weaker echo,
   - late reseal/snap-back.
6. Confirm the ripple feels spatial and slightly directional along the controller ray.
7. Confirm the effect fades out cleanly and sleeps.

## Protected-space checks
The ripple should not emit when selecting:
- UI panels,
- cards,
- buttons,
- settings objects,
- keyboard objects,
- Arc Timeline orb/targets,
- controller visuals,
- hand visuals,
- developer/debug panels.

## Non-goals in this pass
The following should remain absent:
- hand ripple emitter,
- pinch ripple,
- hand-hover ripple,
- gaze/head ripple,
- ambient/automatic ripple,
- full-scene framebuffer/postprocess refraction.

## Runtime tuning helper
Use this only for headset calibration:

```js
window.__JAMOS_XR_REALITY_BEND__?.setTuning({
  radius: 0.84,
  maxRadius: 0.84,
  strength: 0.92,
  softness: 0.105,
  anisotropy: 0.46,
  duration: 1.2,
  dimpleStrength: 1.08,
  crestStrength: 0.96,
  echoStrength: 0.36,
  resealStrength: 0.28,
  carrierOpacity: 0.42,
  carrierDepthScale: 1.08
}, 'headset-visual-calibration');
```

## Diagnostics

```js
window.__JAMOS_XR_REALITY_BEND__?.getDiagnostics();
```

Expected diagnostic identity:

```text
PASS69.494-virtual-matter-readability-carrier-depth-calibration
```
