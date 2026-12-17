# PASS69.499 Headset Test Guide — Controller Entry Materialization

## Primary AR/VR entry test
1. Start from normal Jam OS Web / XR-browser-web.
2. Enter immersive VR, then repeat in immersive AR.
3. Hold both controllers normally during entry.
4. Confirm controller rays/input are usable and tracked normally throughout; the visual effect must never delay or seize controller input.
5. Confirm each controller body begins visually absent/zero-alpha, then forms as a dense cyan holographic controller with small voxel mesh-map blocks.
6. Confirm the existing cyan wireframe begins emerging while the holographic/voxel startup is still active, rather than waiting until after the temporary effect finishes.
7. Confirm the normal controller body becomes visible beneath the fading holographic presentation.
8. Confirm the temporary voxel mesh-map completely disappears and does not remain as hidden active geometry after the sequence.
9. Confirm the existing controller wireframe remains on the normal controller after entry.

## Independent-side tests
- Enter with only one controller connected/awake. Its animation should run without waiting for the missing controller.
- Wake/connect the other controller during the same entry window. It should run its own equivalent sequence without restarting the first controller.
- If both are ready at entry, they should appear naturally synchronized from the common entry timestamp without visible cross-controller dependency.

## Interaction during materialization
During the entry animation:
- move and rotate each controller aggressively;
- press trigger;
- squeeze grip;
- move thumbsticks.

Expected: tracking and controller semantics remain normal. The wireframe may react using its existing select/squeeze profile while the entry presentation continues.

## Hand/controller regression test
Repeat the PASS69.498E controller-held hand checks:
- grip a controller with a tracked hand;
- verify the whole-hand controller-rooted relationship remains stable;
- verify real optical finger articulation remains live;
- release and confirm direct return to the current raw WebXR hand pose;
- verify no synthetic controller-driven hand appears if optical hand truth is absent.

PASS69.499 must not alter any of these behaviors.

## XR-browser-web regression
Before and after immersive testing, verify Meta Quest Browser normal-page controller behavior remains the PASS69.497B authority:
- joystick commits one card per neutral-edge step;
- endpoints clamp/no wrap;
- trigger activates the committed integer rail slot;
- hover remains visual-only for card selection;
- 180 ms hover-return buffer remains intact.

## Failure signatures to report
- normal controller body flashes before the startup effect;
- controller model disappears together with its wireframe during handoff;
- wireframe creates duplicate lines around the temporary hologram;
- temporary voxel blocks remain after entry;
- one controller waits for the other;
- entry animation restarts during ordinary controller use;
- hand gripping/release behavior differs from PASS69.498E;
- XRWB joystick/trigger behavior changes.
