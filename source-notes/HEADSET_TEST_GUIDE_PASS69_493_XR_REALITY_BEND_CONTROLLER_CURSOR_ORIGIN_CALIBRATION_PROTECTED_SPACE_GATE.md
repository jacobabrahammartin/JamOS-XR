# PASS69.493 Headset Test Guide

## Goal

Verify that the controller/XR-native-cursor reality-bend ripple fires once in safe empty XR space, appears at the expected world point, and does not fire on protected UI or interaction targets.

## Test steps

1. Enter immersive VR or AR normally.
2. Point a controller into empty environment space and press trigger/select once.
3. Confirm one clear virtual-matter dimple/crest/echo/reseal appears at the native cursor/fallback point.
4. Hold trigger and confirm it does not spam repeated sources.
5. Select cards, panels, buttons, settings controls, keyboard surfaces, Arc targets, and other UI.
6. Confirm no reality-bend ripple emits on those protected targets.
7. Confirm hands and gaze/head do not emit reality-bend ripples.
8. Exit immersive XR and confirm no ripple shell remains visible in web/XRWB.

## Debug commands

```js
window.__JAMOS_XR_REALITY_BEND__?.getDiagnostics();
window.__JAMOS_XR_REALITY_BEND__?.setEnabled(false, 'headset-test');
window.__JAMOS_XR_REALITY_BEND__?.setEnabled(true, 'headset-test');
window.__JAMOS_XR_REALITY_BEND__?.setTuning({ strength: 0.78 }, 'headset-strength-test');
```

## Expected boundaries

- Controller/cursor only.
- No hand/pinch/hand-hover ripples.
- No gaze/head ripples.
- No ambient automatic ripples.
- No CardRail, route, XRWB, browser, or mobile input behavior changes.
