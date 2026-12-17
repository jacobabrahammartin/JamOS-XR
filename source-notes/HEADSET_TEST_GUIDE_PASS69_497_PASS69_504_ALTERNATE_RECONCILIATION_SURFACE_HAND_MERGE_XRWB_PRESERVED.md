# Headset Test Guide — PASS69.497 Reconciliation Merge

## 1. XR Browser Web preservation test
In Meta Quest Browser, load the normal 2D Jam OS page.

Expected:

- joystick still moves the rail one committed card at a time;
- no looping at endpoints;
- trigger selects the committed card slot;
- trigger selection does not follow an unrelated hover card;
- hover/raycast feedback returns without stealing joystick authority.

## 2. Reality-bend preservation test
Enter immersive XR and use controller select in safe empty XR space.

Expected:

- controller/cursor-only reality-bend ripple still emits;
- protected UI/cards/panels do not emit or respond;
- dimple/crest/echo/reseal carrier remains visible;
- opt-in responder surfaces react only if registered;
- hands do not emit ripples.

## 3. Arc Timeline preservation test
Open About / Arc Timeline.

Expected:

- PASS69.491 white write-head orb behavior remains;
- curved skip targets raised apex;
- flat/reverse return targets center header calmly;
- Arc interaction is not rewritten by this merge.

## 4. Controller/hand fallback test
In immersive XR with controller fallback hand presentation active, test approach, hold, release.

Expected:

- controller model remains native WebXR-owned and unmoved;
- fallback fingers wrap around controller surface without visible finger-length collapse;
- index approaches trigger region;
- middle/ring/pinky wrap handle/squeeze surface;
- thumb rests toward thumbstick/buttons/thumbrest;
- release returns naturally.

## 5. Intentional hand-ray-off test
Confirm the uploaded alternate branch's direction is respected.

Expected:

- pinch/hand raycasting is not automatically restored;
- controller rays remain active where already intended;
- hand gesture/surface-touch path remains available for future refinement.

## 6. Spatial leveler test
Open the spatial keyboard/workspace height leveler.

Expected:

- capsule still owns Y-only height adjustment;
- X-roll presentation test mode is available;
- direction/rotation indicators are readable;
- no keyboard/CardRail rewrite occurs.
