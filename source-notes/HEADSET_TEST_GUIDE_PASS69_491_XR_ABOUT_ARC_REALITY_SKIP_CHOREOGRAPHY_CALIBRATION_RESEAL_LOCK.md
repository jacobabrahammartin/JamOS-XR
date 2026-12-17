# PASS69.491 Headset Test Guide

## Goal

Confirm that the XR About Me Arc Timeline reality-skip is visually clearer and that the orb does not become interaction-ready until the local field has resealed.

## Test path

1. Deploy the PASS69.491 Netlify bundle.
2. Open Jam OS XR on Quest Browser.
3. Enter immersive XR using the existing Web-side AR/VR buttons.
4. Navigate to the XR About Me section.
5. Trigger the Advanced Arc Timeline entry path.

## Expected results

### Curved Arc state

- The medium white orb rides slightly in front of the Arc line during reveal.
- The orb reads as a write-head sphere, not a tiny particle.
- After reveal, the orb reality-skips upward to a raised center-apex point.
- The skip has a readable pre-pull/dimple/flight/apex/reseal sequence.
- The apex position should feel higher and clearer than PASS69.490.
- The effect remains local to the Arc and nearby opted-in responders.

### Reseal behavior

- The Arc should not become active/unblocked at the exact instant the orb reaches the apex if the field is still visible.
- Input should resume only after the field/visual response has settled.
- The orb role should be post-reseal only after the reseal completes.

### Flat/reverse behavior

- Flat or reversing states should not use the dramatic upward apex skip.
- The orb should return linearly toward the center/header target.
- The disturbance should be calmer and narrower than the curved skip.

## Debug helpers

The existing code-level toggle remains available:

```js
window.__JAMOS_ARCSPINE3D__?.setRealitySkipEnabled(false, 'debug-test');
window.__JAMOS_ARCSPINE3D__?.setRealitySkipEnabled(true, 'debug-test');
```

New tuning/diagnostic entry point:

```js
window.__JAMOS_ARCSPINE3D__?.setRealitySkipChoreographyTuning({
  curvedDuration: 1.0,
  apexImpactAt: 0.72,
  orbLift: 0.22
}, 'headset-tune');

window.__JAMOS_ARCSPINE3D__?.collectRealitySkipDiagnostics?.();
```

## Regression checks

- No hand ripple behavior should appear.
- No controller/cursor empty-space ripple behavior should appear yet.
- No UI panels, controllers, hands, or unrelated GLBs should distort.
- Browser/XRWB CardRail behavior should be unchanged.
- The effect should sleep after reseal.
