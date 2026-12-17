# PASS69.488 — Quest Headset Test Guide

Test only after deploying the matching PASS69.488 Netlify bundle.

## 1. About-only wake/sleep
- Enter XR Home/Projects/Skills/Contact/Settings and verify no Arc hover or open-palm Arc interaction appears.
- Enter **XR About Me** and wait for the existing Arc/presentation to reach its normal interactable state.

## 2. Extended index ray
- Extend one hand pointer with the existing proximal-index ring gesture.
- Point at a visible Arc year pill, then an Arc entry card.
- Verify exactly one frontmost target receives hover.
- Pinch the hovered target and verify its existing Arc semantic activation occurs once.
- Confirm PASS69.485 aim behavior/ring lifecycle are otherwise unchanged.

## 3. Retracted open-palm distance interaction
- Retract the visible hand pointer.
- Raise/spread the hand toward an Arc pill/card.
- Verify the intended frontmost target can hover while **no visible general hand-ray beam/reticle is deployed**.
- Pinch the established hover and verify one activation.
- Repeat using the push grammar: establish open-palm hover, then move the wrist roughly 3–4 cm toward the target with a deliberate short push. Verify one activation only.
- Keep the hand forward; verify it does not repeat. Pull back at least ~1.4 cm, then push again and verify it rearms.

## 4. Direct physical touch
- Reach to an Arc year pill and press it with the index fingertip. Verify existing hover/pressed feedback and one activation.
- Repeat on an Arc entry card.
- Verify near physical contact wins over the distance gesture/ray lane rather than causing two activations.

## 5. Occlusion / stacked targets
- Aim through a pill/card alignment where another Arc target is visibly behind the front one.
- Verify only the front visible target hovers and activates even if the rear target has higher authored controller priority.
- Move laterally until the rear target becomes genuinely exposed; hover should transfer only then.
- Repeat with direct touch where targets visually overlap; one nearest physical target should own the contact.

## 6. About exit cleanup
- Leave XR About Me while hovering a target. Re-enter another section and verify no Arc hover remains.
- Leave while a fingertip is near/contacting a pill and verify the contact is released.
- Return to About and verify interaction wakes cleanly with no stale press/hover state.

## 7. Regression matrix
Verify:
- PASS69.487 fist→rapid-sprawl manual holographic materialization still works per hand.
- pointer default/retraction/ring toggle unchanged;
- Rail telekinesis and bilateral Back unchanged;
- direct poke elsewhere unchanged;
- Contact/Projects/Spatial keyboard/leveler unchanged;
- left hand + right controller and left controller + right hand still work;
- controller Arc hover/trigger behavior remains unchanged.

## Tuning note
The initial open-palm geometry and 45–460 ms push window are authored starting values. Tune only from headset evidence; do not broaden them speculatively if normal open-hand poses feel good.
