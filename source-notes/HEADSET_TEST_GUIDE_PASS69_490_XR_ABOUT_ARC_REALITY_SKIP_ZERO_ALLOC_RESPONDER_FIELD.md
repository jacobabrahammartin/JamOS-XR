# PASS69.490 Headset Test Guide — XR About Arc Reality-Skip Zero-Allocation Responder Field

## Goal
Verify that the Arc Timeline reality-skip still appears after the Advanced About Arc line reveal, and that PASS69.490 adds a more responsive local virtual-matter shimmer without disturbing interaction ownership.

## Test path
1. Launch JAM OS XR in VR.
2. Navigate to the XR About Me section.
3. Trigger or observe the Advanced Arc Timeline entry.
4. Watch the medium-size white write-head orb ride ahead of the line reveal.
5. At the end of the reveal, confirm the orb performs the curved-state skip toward the raised center-apex.
6. Observe the local virtual-matter response:
   - Arc stroke/glow should subtly intensify around the active field.
   - The orb glow/rim should respond to the dimple/crest energy.
   - The effect should remain restrained and clear, not cyan-water-like.
7. Confirm normal UI, controllers, hands, unrelated GLBs, route systems, and panels do not visually react to this local Arc field.

## Toggle check
In debug/runtime console, if accessible:

```js
window.__JAMOS_ARCSPINE3D__?.setRealitySkipEnabled(false, 'headset-test');
window.__JAMOS_ARCSPINE3D__?.setRealitySkipEnabled(true, 'headset-test');
```

Expected behavior:
- Off clears active local field sources and stops the skip/ripple visual response.
- On returns the system to clean readiness for the next Arc entry cycle.

## Failure signals
- The Arc line becomes permanently brighter after the skip.
- The orb remains scaled up after reseal.
- The skip affects controller models or normal UI panels.
- The Arc field continues rendering after source count reaches zero.
- Any black-screen, XR entry, controller, hand, or route regression.
