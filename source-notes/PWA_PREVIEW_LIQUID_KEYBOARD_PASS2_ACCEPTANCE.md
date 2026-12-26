# PWA Preview — Liquid Keyboard Pass 2 acceptance guide

## Integration boundary

This pass extends the **existing** browser keyboard and Pass 1 feature modules in `JamOS-XR@feature/handheld-portrait`. The separately deployed `JamOS-XR-PWA-Preview` workflow must validate and publish that source. Do not merge into the application's production `main` branch.

The original JamOS keyboard, fold/wing geometry, original SVG icons (Moon on dark; Sun on light), search indexing, result navigation, Welcome input, immersive XR keyboard, audio, and screen-wide MouseWaterRippleEffect are unchanged by this pass.

## What's added

- `JamOSSwipeDecoder.decodeComposition(segments, context)`: offline, ordered tap/swipe/tap/swipe candidate matching with exact tap evidence, per-stroke geometry, optional one-character boundary overlap, bounded candidate scoring, and a fixed 24-finalist elastic-alignment stage.
- A guarded live composition state in `JamOSWebSearchCardRail`. Unresolved strokes retain evidence without inserting invented text. Subsequent taps or strokes can complete a match, provided the authoritative text, caret and input context remain unchanged.
- When automatic spacing is turned off, a completed swipe can continue into another tap/swipe sequence. With automatic spacing enabled, confidently completed words retain the normal immediate word-boundary behavior.
- Explicit cancellation of transient composition on keyboard closure, target changes, non-text key actions or foreign text edits. The existing single-stroke decoder remains as the fallback.
- Separate deterministic regression tests in `tests/keyboard-liquid-swipe-pass2.test.mjs`.

## Automated checks

```sh
node --check site/src/web/keyboard/JamOSSwipeDecoder.js
node --check site/src/web/search-card-rail/JamOSWebSearchCardRail.js
node --test tests/keyboard-liquid-swipe-pass1.test.mjs tests/keyboard-liquid-swipe-pass2.test.mjs
node --test tests/*.test.mjs
```

## Browser acceptance scenarios

1. Verify default Original keyboard unchanged in compact/full and portrait/landscape, including fold animations and each existing JamOS icon.
2. In System Config → Keyboard & Typing, enable swipe; keep visible suggestions off and verify recognized whole words still commit.
3. Tap DEV, then swipe E–L–O–P: confirm DEVELOP, including initial swipe overlap V–E–L–O–P.
4. With swipe on, make a short **unrecognized** gesture, then tap and continue swiping. Ensure the first gesture did not invent letters and the completed composition commits once.
5. Turn **Automatic spacing** off, swipe a recognized word, tap additional letters, then glide again. Verify the composition is eligible for continuation only while the same input text and caret remain current.
6. Turn Automatic spacing on: completed words should still receive the existing word-boundary behavior. No word should be retroactively merged across an explicit space.
7. Switch between Search and Welcome text fields or move the caret mid-composition. The earlier composition must be discarded.
8. Enable/disable visible suggestions independently from swipe recognition. Verify liquid key materials, local contact ripples and swipe trails remain independently configurable.
9. Verify Escape, Spacebar scrubbing, Backspace gestures and keyboard paging still have their original routing/ownership.
10. Verify no late text appears after keyboard close, browser pointer cancellation, orientation changes or switching to System Keyboard.

## Known limits

- This is a stronger **offline lexicon-based decoder**, not yet a trained neural recognizer or a comprehensive multilingual dictionary. Synthetic fixtures do not establish real-user swipe accuracy.
- A fully recognized word with automatic spacing enabled is committed immediately; the engine deliberately does not silently merge the next independent word back into it.
- No production GLSL volumetric/refraction renderer was introduced; the existing optional DOM/CSS liquid presentation remains as in Pass 1.
- Manual tests on Android and Meta Quest Browser remain necessary to validate pointer accuracy and frame-time impact.

## Deployment verification

After the separate Preview GitHub Action succeeds, inspect its test summary and the deployed `preview-info.json`. Verify `sourceCommit` matches the exact `feature/handheld-portrait` head used in this pass. A source-branch commit by itself does not publish the Preview.
