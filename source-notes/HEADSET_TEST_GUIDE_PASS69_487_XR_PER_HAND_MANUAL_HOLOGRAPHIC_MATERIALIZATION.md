# Headset Test Guide — PASS69.487

## Primary manual presentation tests
1. Enter XR and allow the existing automatic holographic hand presentation to work normally.
2. With the **left** hand materialized, make a clear fist and rapidly sprawl all fingers. The left holographic mesh should dematerialize once; the right side must be unchanged.
3. Repeat the left fist→sprawl. The left holographic mesh should materialize once.
4. Repeat steps 2–3 on the **right** hand.
5. Perform the gesture with both hands together. Each side must independently route from its own current presentation state. If one side is on and one off, they should swap states rather than being forced to a common state.
6. Hold the terminal splay pose. It must not retrigger.
7. Open a fist slowly. It should expire without a command.
8. Walk around with a fist, relaxed open palm, or ordinary pointing pose. None should toggle presentation without the authored fist→rapid-sprawl sequence.

## Independence/regression tests
- Dematerialize one holographic hand manually, then verify its tracking/interaction still works: physical Rail interaction, existing Rail gesture vocabulary, direct poke, pointer ring, ARK pointer when extended, Contact/Projects hand behavior, and bilateral Back when two actual hands qualify.
- Verify pointer state does not change when the hologram materializes/dematerializes.
- Test `left hand + right controller` and `left controller + right hand`. Only the actual hand side may recognize the materialization gesture.
- Put down/pick up a controller repeatedly. Real hand-source release should restore automatic presentation policy when that side returns; opposite-side state must remain untouched.
- Verify PASS69.486.2 retracted Rail telekinesis still works.
- Verify PASS69.485 normal pointing and pinch stability are unchanged.

## Tuning observations to record
- Is 45–420 ms comfortable for the fist→sprawl motion?
- Does a natural relaxed opening ever false-trigger?
- Does the thumb-gap requirement feel too strict?
- Does the existing pixel/reveal shader read clearly enough for manual summon/dismiss?

Do not tune thresholds until behavior is observed in Quest. This pass is statically/ synthetically validated but not headset-proven.
