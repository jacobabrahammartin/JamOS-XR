# PASS69.492 Headset Test Guide

## Goal

Verify that the reusable XR Reality Bend system emits only from controller/XR-native-cursor empty-space select events and remains dormant everywhere else.

## Required checks

1. Enter immersive VR/AR normally.
2. Point a controller ray into safe empty XR space away from cards, panels, buttons, Arc targets, keyboard, controller visuals, and hand visuals.
3. Press trigger/select once.
4. Confirm one clear virtual-matter dimple/crest/echo/reseal appears near the controller cursor/ray fallback point.
5. Wait for the effect to reseal and confirm it disappears completely.
6. Press trigger/select on normal UI, cards, buttons, settings panels, Arc orb/Arc targets, or any interactive object.
7. Confirm no reality-bend ripple emits on protected interactive targets.
8. Confirm hand tracking does not create reality-bend ripples.
9. Confirm gaze/head movement does not create reality-bend ripples.
10. Confirm PASS69.491 Arc Timeline reality-skip still works.

## Debug commands

```js
window.__JAMOS_XR_REALITY_BEND__?.getDiagnostics();
window.__JAMOS_XR_REALITY_BEND__?.setEnabled(false, 'headset-test');
window.__JAMOS_XR_REALITY_BEND__?.setEnabled(true, 'headset-test');
```

## Pass criteria

- Controller select in empty space emits one ripple.
- Protected targets do not emit ripples.
- Hands do not emit ripples.
- Gaze/head does not emit ripples.
- Arc Timeline PASS69.491 remains intact.
- The system sleeps after reseal.
