# Headset Test Guide — PASS69.497B XRWB Authority Re-Lock

## Target

Meta Quest Browser running Jam OS as a normal 2D web page. This is not immersive WebXR.

## Must pass

1. Open Jam OS in Meta Quest Browser.
2. Use the Quest joystick on the CardRail.
3. Confirm right commits exactly one card step at a time: `0 → 1 → 2 → 3`.
4. Confirm left commits exactly one card step at a time: `3 → 2 → 1 → 0`.
5. Confirm endpoints clamp and do not loop.
6. Hover a different card visually, then press trigger.
7. Confirm trigger activates the committed joystick slot, not the hover card.
8. Move joystick, release to neutral, then hover again.
9. Confirm hover can return visually but cannot pull committed selection backward.
10. Confirm desktop/mobile/immersive XR behavior was not intentionally changed by this pass.

## Failure meaning

If joystick does not move card-by-card, or trigger selects hover instead of the committed slot, then the deployed bundle is not using the restored PASS69.496 XRWB authority files.
