# PASS69.508 Headset Test Guide

Test Rail mode only. Grid behavior is outside this pass.

1. Enter immersive XR in the default Immersive CardRail Rail mode. With free hands, verify a deliberate open-hand left/right Rail swipe responds without a noticeable pre-arm pause.
2. Hold a controller on one side and use the opposite free hand for Rail swipes. Verify the controller does not suppress the opposite hand.
3. Put a controller down, wait for the established physical release classification, then make one deliberate Rail swipe. The first intended swipe should navigate; it should not merely wake hand ownership.
4. Pick the controller back up. Verify the same side returns to controller interaction while the opposite side remains independent.
5. Test ordinary single left Rail swipes with the other limb present but stationary. They should not pause while waiting for a possible Back gesture.
6. Test bilateral Back with hand+hand and controller+hand: both limbs deliberately begin the left sweep together. Once both have actually started, Back should own the transaction and fire once.
7. Perform the manual sealed-fist → fast-sprawl visibility gesture, then leave the hand open. `RELEASE_REQUIRED` should prevent another visibility toggle but must not prevent subsequent Rail navigation.
8. Explicitly request Spatial CardRail while remaining in Rail layout. Repeat single Rail swipes and mixed-limb Back. Gestures should operate on SpatialCardRailXR, never the dormant ImmersiveCardRailXR.
9. Switch to Grid. PASS69.508 gesture routing should be dormant; verify no new Rail-swipe behavior leaks into Grid.

Protected regression checks: controller ray continuity, controller locator/search ripple, manual/automatic hand presentation, XRWB Search/Welcome shell.
