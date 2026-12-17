# PASS69.483.1 — Headset Test Guide

## Primary repair test

Test each hand independently.

### Right hand
1. Keep the right hand tracked with the right hand-ray pointer extended.
2. Touch/press the **right thumb tip/pad against the proximal/baseward part of the right index finger**, around the joint area where the wearable ring is intended to rest. Do not aim for the index fingertip.
3. Expected: exactly one retract transition begins. The existing endpoint ring should visibly telescope back and settle on the right index finger.
4. Keep the thumb touching the index finger. Expected: no repeated toggles.
5. Separate the thumb fully to rearm.
6. Touch the same proximal index area again. Expected: exactly one extend transition begins.

Repeat the same sequence with the left hand.

## Independence acceptance

- Left toggle affects only left pointer.
- Right toggle affects only right pointer.
- One hand does not need the other hand to perform the gesture.
- Cross-hand thumb/index contact does not count.

## Existing interaction protection

Verify after the toggle repair:

- index-thumb fingertip pinch still performs its existing selection/drag/telekinesis grammar;
- thumb-middle precision confirmation still emits one select edge;
- direct poke and keyboard touch still work while a pointer is retracted;
- Contact distant scrolling still works when pointer is extended;
- Rail telekinesis still works when pointer is extended;
- attempting to toggle while an active hand-ray capture is owned does not cancel that capture;
- bilateral Back remains unchanged;
- controller behavior remains unchanged.

## Visual acceptance

Retraction must be visibly animated: endpoint ring travels inward, ray shortens, ring rotates/scales into the wearable index ring. Extension performs the inverse. It must not simply blink off/on.
