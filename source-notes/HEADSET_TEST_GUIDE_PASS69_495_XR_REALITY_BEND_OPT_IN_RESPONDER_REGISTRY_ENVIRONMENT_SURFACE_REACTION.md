# Headset Test Guide — PASS69.495

## Primary test
1. Enter immersive XR.
2. Aim the controller/XR-native cursor into safe empty front-center space.
3. Press select/trigger once.
4. Confirm one clear virtual-matter ripple appears.
5. Confirm the nearby opt-in environment surface subtly reacts during the ripple.
6. Confirm the surface restores after reseal.

## Protected-space test
1. Aim at UI/cards/buttons/panels/settings/keyboard/Arc targets.
2. Press select/trigger.
3. Confirm no reality-bend ripple is emitted from those protected targets.
4. Confirm those protected objects do not become responders.

## Scope test
Confirm all remain false:
- Hand ripple emission.
- Pinch ripple emission.
- Hand-hover ripple emission.
- Gaze/head ripple emission.
- Ambient automatic ripple emission.
- Full-scene postprocess distortion.

## Debug/tuning commands
```js
window.__JAMOS_XR_REALITY_BEND__?.setResponderTuning({
  opacityBias: 0.14,
  scaleBias: 0.022,
  shimmerBias: 0.10,
  maxResponderDistance: 1.2
}, 'headset-responder-test');

window.__JAMOS_XR_REALITY_BEND__?.collectDiagnostics();
```

## Success criteria
- Controller select in safe empty space emits exactly one ripple.
- At least one explicitly registered safe environment responder reacts.
- Protected UI/cards/buttons/panels do not emit and do not respond.
- Hands do not emit or respond.
- Responders restore after reseal.
- Field sleeps when inactive.
- No CardRail, XRWB, browser, mobile, or Arc Timeline regression.
