# PASS69.483.3 Quest Headset Test Guide

Test only after confirming PASS69.483.2 pointer behavior remains intact.

1. Open the Spatial Card Rail keyboard.
2. Confirm the leveler is no longer visually over the Space bar. It should remain centered and Z-stacked near the keyboard lower deck edge.
3. At rest confirm: horizontal pill, gray dots, gray up/down arrows, no active rotation icon.
4. Grab the three-dot pill. Dots should ease gray -> orange without delaying grab ownership.
5. Perform the existing unlock turn. The pill should visibly rotate from horizontal to upright/vertical, not yaw sideways across the keyboard plane. The rotation indicator should glow orange only while the turn is occurring.
6. Once upright, stop moving. Both direction arrows should be gray.
7. Move the workspace upward. Only the up arrow should ease orange.
8. Stop. Up arrow should ease back to gray.
9. Move downward. Only the down arrow should ease orange.
10. At min/max height limits, pushing farther into the clamp should not falsely show continuing directional movement.
11. Release. Height must commit immediately, the dots should begin easing to gray, and the leveler must rotate back through the exact inverse path. The rotation indicator must show the reverse/locking direction only during the return.
12. When fully locked: horizontal pose, both arrows gray, rotation indicator inactive, dots gray.
13. Verify existing keyboard typing, theme controls, Spatial Card Rail search, controller ray, and PASS69.483.2 hand pointers remain unchanged.

Headset tuning candidates only if needed after functional success: lower-edge inset, indicator scale/spacing, 145 ms VFX ease, 0.65 mm movement visual dead zone, active glow strength.
