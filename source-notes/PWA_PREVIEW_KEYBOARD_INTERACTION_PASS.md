# Keyboard interaction ownership and swipe acquisition

The keyboard remains the existing segmented DOM keyboard. Input routing does
not depend on the custom cursor being enabled or visible.

## Changes

- `JamOSInteractionSurface` observes pointer origins in capture phase. Each
  contact retains its keyboard or application surface until completion or
  cancellation. Concurrent outside contacts do not change a typing contact.
- `JamOSKeyboardPointerSession` owns one typing contact and delegates its
  samples to the established gesture router. Window capture preserves tracking
  across gaps and outside the keyboard when explicit pointer capture fails.
- Capture loss, cancellation, window blur, hidden documents, viewport changes,
  preference changes, keyboard reset and disposal have explicit cleanup paths.
- Cursor positioning remains available over the keyboard. Cursor trail/click
  effects and full-screen water emissions exclude keyboard-owned contacts.
  Automatic magnifier element capture also excludes those contacts.
- Trail feedback starts with movement samples before word classification.
  Recognition uses the same sampled gesture and works with the trail hidden.
- Two retained SVG polylines use bounded reusable point storage. Keyboard
  bounds are measured at contact start. No additional animation loop or WebGL
  context is introduced. Existing depth/highlight styling is retained.
- `__JAMOS_WEB_SEARCH_CARD_RAIL__.report()` includes acquisition counters,
  capture mode, terminal reason, sample counts, preference state, trail state
  and recognition disposition. These added fields do not contain typed text.
- Versioned entry/module URLs refresh this pass together, including the shared
  preferences singleton. Existing saved preferences and visual defaults are retained.

## Verification

Run the repository checks with `node --test tests/*.test.mjs` and syntax-check
the edited JavaScript modules. The new ownership tests cover independent
contacts, boundary crossing, terminal propagation, pointer reuse, capture
fallback, unrelated releases, capture loss and blur cleanup.

`tests/browser-keyboard-interaction.cjs` exercises actual Chromium touch input
against the real keyboard, Settings binding, cursor and water effect modules.
Provide `JAMOS_CHROMIUM` and `JAMOS_THREE_ROOT` as documented in the test.
It checks portrait, compact landscape and full desktop keyboard profiles;
visible trail and word entry; cursor-off and hidden-trail operation; capture
fallback; Peek/Non-Peek; outside input; cancellation; tap entry and reopening.

The full JamOS welcome screen was also exercised locally with software WebGL:
the live gesture reported `word`, the trail reported `drawing` with opacity 1,
and release entered `hello ` into the actual welcome input.

These browser checks emulate input; they do not replace testing on the user's
physical Android device. Existing optional screen effects are preserved. This
pass makes no claim of a measured GPU or frame-rate improvement.

## Trail surface correction

The shared icon selector used `:is(#jamos-search-card-rail-open,
.jamos-web-search-card-rail) svg`. Its ID specificity also applied to the rail
branch, overriding the later 100% size on the swipe trail SVG. On a 400 by 160
pixel keyboard, Chromium measured a 21 by 21 pixel trail despite active path
samples and full opacity. The selector now targets the search launcher and
actual rail icon containers. The trail element has an explicit block display
and keeps its existing visual layers. The browser acceptance test checks the
rendered trail against all four keyboard edges during a visible swipe and
skips that geometry check when the user chooses the hidden trail material.

The integrated keyboard's fresh-profile `swipeEnabled` default was false,
unlike the working standalone keyboard. It now defaults to true for both
Welcome and search. A persisted explicit `false` still wins during preference
normalization, and the Settings toggle can turn it off and back on. The
entry-point and shared preferences imports are versioned together so both
keyboard locations use the same live preference authority after deployment.

When dictionary recognition is inconclusive, the gesture no longer disappears
silently. The same captured points are resolved against the visible key centers
and committed as a literal key path. This keeps unknown names, technical terms
and words outside the starter lexicon typeable without fabricating characters;
every fallback character came from a key physically crossed by that gesture.

The literal resolver first simplifies the captured trajectory and retains only
destination anchors where the path changes direction. A straight glide across
several key centers therefore contributes its start and end keys, while a
deliberate turn at a destination can contribute another anchor. Intermediate
keys crossed at constant velocity are not emitted as text.
