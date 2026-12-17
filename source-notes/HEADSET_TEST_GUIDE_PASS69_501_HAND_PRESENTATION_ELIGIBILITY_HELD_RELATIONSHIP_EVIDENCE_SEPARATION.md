# PASS69.501 Headset Test Guide

Test on the normal Jam OS XR immersive path.

1. Enter XR with neither controller intentionally held in the tracked hands. Confirm no hand appears at floor/origin before optical hand pose exists.
2. Present left and right hands independently. Confirm each holographic hand appears independently and fingers/thumbs follow real motion.
3. Temporarily occlude one or more fingers. The hand may enter degraded tracking but should not disappear merely because the held-controller classifier lacks full evidence.
4. Hold one controller with one hand while leaving the other hand free. Confirm the sides remain independent.
5. Keep the held hand naturally wrapped around the controller. Confirm the relationship settles without controller-button-driven synthetic finger curl.
6. Press trigger/buttons while holding. Confirm controller input works and real optical finger/thumb motion remains the articulation source.
7. Put the controller down. Confirm the hand returns directly to current raw optical tracking without an origin jump or synthetic grasp bridge.
8. Briefly lose controller pose while a held relationship is established. The controller spatial presenter should hide on invalid pose; the optical hand should remain current; semantic held confidence may retain the existing 0.45 s grace.
9. Reacquire controller pose. Confirm no XR-entry VFX or controller body appears at floor/origin.
10. Verify existing pinch, poke, grab, Back, CardRail telekinesis, Search, and XRWB behavior for regression.

Do not interpret static verification as headset acceptance. Headset behavior is authoritative.
