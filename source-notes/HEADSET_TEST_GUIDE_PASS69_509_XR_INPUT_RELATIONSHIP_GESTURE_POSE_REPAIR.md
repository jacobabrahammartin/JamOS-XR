# PASS69.509 — XR Input Relationship / Gesture Repair — Quest Acceptance

Use the repaired PASS69.509 deploy. Test manually on Quest.

1. **Right controller release**: hold right controller normally, then put it down while keeping the right hand in view. The controller-held hand relationship should progress through release-candidate and yield to the real right hand after the existing confirmation interval. Repeat left side.
2. **Mixed modality**: hold left controller + use right hand, then mirror. Neither side should suppress or steal the other.
3. **Manual hand visibility**: with a side free-hand-owned, perform the existing strict sealed-fist -> fast-sprawl gesture. It should toggle that hand materialization. Repeat to toggle back. No threshold was loosened.
4. **Two-hand Back**: with both hands free, open both and perform the existing synchronized left slap/swish. Back should commit. It is not a slow hello-wave.
5. **Select disambiguation**: open palm and press forward toward the focused rail item. It should select. Perform a lateral slap/wave with incidental forward drift; it must not select.
6. **Origin/floor hand**: enter XR and deliberately move hands through tracking edges/occlusion. No app-owned hand should appear as a gray/reference hand at local-floor origin. If a gray origin hand still exists while JamOS holographic-hand diagnostics report both roots hidden, record that separately because it would indicate another presenter/browser-native visual rather than this renderer.
7. **Regression**: direct poke, CardRail hand contact, controller rays, controller buttons, mixed-limb navigation, materialization visuals, and XRWB one-card navigation must remain unchanged.
