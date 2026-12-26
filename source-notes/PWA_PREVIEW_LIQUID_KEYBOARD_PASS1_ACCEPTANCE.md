# PWA Preview — Liquid Keyboard Pass 1 Acceptance Guide

## Scope

This branch extends the source of **JamOS-XR-PWA-Preview** by updating the
`feature/handheld-portrait` source tree in `JamOS-XR`. Do **not** alter the
production `main` branch or publish the app until the Preview checks pass.

The current browser keyboard is retained, including its four hinged/segmented
panels, existing card-search controller, Welcome-name target, symbol/navigation
pages, button semantics, sound events and JamOS icon SVGs.

## Functional implementation

- Exact existing `SVG_MOON` in dark mode; exact `SVG_SUN` in light mode,
  consolidated in the keyboard by ESC. The previous header copies are
  hidden as visuals while their original theme state remains authoritative.
- System Config → Keyboard & Typing: native collapsible, independently
  persisted settings. Default appearance remains `original`; swipe is off
  until enabled. Existing saved keyboard preferences take priority.
- The key pointer router resolves tap versus word swipe versus ESC shortcut
  versus Welcome caret scrub versus Backspace word-delete. It never owns
  result-card navigation. Pointer cancellation never commits text.
- A geometry-aware, offline word matcher with precomputed path templates,
  endpoint pruning, bounded sequence alignment, contextual candidate
  reranking and tapped-prefix + swipe-suffix composition.
- Visible word suggestions, next-word prediction and conservative spelling
  correction are optional; disabling their UI does not disable recognition.
- The new liquid **DOM presentation** uses opt-in CSS optical materials and
  finite key-local ripple effects plus an SVG visual trail. This is a
  performance-safe first integration: it is **not a production GLSL
  volumetric/refraction shader**. No new WebGL context or render loop.
- Existing fullscreen `MouseWaterRippleEffect`, video JamOS Glass shader,
  WebXR spatial keyboard and search/indexing remain separate and unchanged.

## Automated checks

```sh
node --check site/src/main.js
node --check site/src/web/search-card-rail/JamOSWebSearchCardRail.js
node --check site/src/web/keyboard/JamOSKeyboardPreferences.js
node --check site/src/web/keyboard/JamOSKeyboardPreferencesUI.js
node --check site/src/web/keyboard/JamOSKeyboardGestureRouter.js
node --check site/src/web/keyboard/JamOSSwipeDecoder.js
node --check site/src/web/keyboard/JamOSKeyboardLiquidVisuals.js
node --test tests/*.test.mjs
```

## Manual Preview acceptance checklist

1. Open Preview in browser without previous preferences: verify **Original**
   keyboard appearance and swipe disabled; four-panel fold animations, all
   key labels, paging, search, clear, Enter and scrolling work unchanged.
2. Open both Rail/Grid and Peek On/Off in portrait and landscape. Verify
   keyboard stays in its correct dock region, and playlist/audio/badge/title
   do not overlap the fold or suggestion surface.
3. Verify exactly one authored theme key beside ESC on the letter page.
   Dark mode displays Moon; light mode displays Sun; press to toggle.
   Check symbols/navigation pages and existing desktop full profile.
4. System Config → Keyboard & Typing: open/close nested accordions and
   scroll to the end; verify live toggles and sliders, saved preferences
   after refresh, and independent material/trail/recognition switches.
5. Enable swipe. Draw HELLO, WORLD, WATER, LIQUID, KEYBOARD, DEVELOPER,
   and JAMOS. Turn suggestions off and ensure words still commit.
   Type DEV via taps, then glide E-L-O-P for DEVELOP. Confirm the
   original tap keyboard remains available.
6. Turn on suggestions, next-word predictions and autocorrection separately.
   Verify alternatives can be chosen and nothing forces a correction to
   unknown names or technical terms.
7. Test OSC/browser keyboard switch, Welcome-name input, maxLength and caret
   handling. Search results must still be resolved and navigated by the
   original JamOS search controller.
8. Test ESC-A, ESC-C/X/V/Z/Y and ESC-T; Space swipe caret in Welcome;
   swipe left from Backspace. Disable each in settings and verify the
   underlying tap behavior is preserved.
9. Change orientation, close the keyboard and switch to system keyboard
   **mid-gesture**; ensure unfinished gestures are cancelled and no late
   word appears.
10. On a low-end Android phone, inspect responsiveness, GPU load and
    `backdrop-filter` fallback. In Meta Quest Browser, verify the browser
    keyboard does not steal immersive XR pointer ownership.

## Known limitations / next passes

- The starter lexicon is extensible but not yet a comprehensive all-language
  vocabulary; unknown terms remain manually typeable.
- The first pass supports prefix-tap → swipe completion; unrestricted
  alternating multi-stroke composition and neural reranking need dedicated
  accuracy fixtures and should be implemented after this acceptance pass.
- CSS liquid appearance simulates the optical depth; true background
  transmission/refraction through a physically displaced GLSL key volume
  requires further compositor/texture-ownership research and device profiling.
- No real-device manual test has been completed by this change alone.

## Preview deployment contract

The separate `JamOS-XR-PWA-Preview` workflow checks out
`JamOS-XR@feature/handheld-portrait` and executes Node checks before Pages
deployment. Do not infer a live Preview update from an isolated feature-branch
commit. Merge or cherry-pick to that source ref and trigger the Preview
workflow, then verify the deployed `preview-info.json` source commit.
