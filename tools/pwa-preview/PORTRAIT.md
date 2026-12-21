# Handheld portrait preview pass 1
Source: feature/handheld-portrait, based on feature/pwa-installation at c0219064bce7ac19f6f19988449e0c7e23941e43. Production main and the PWA install branch are not modified.

- Handheld web/PWA uses one committed viewport geometry for both orientations. Desktop, XR-browser and immersive retain their surface policies. On supported handhelds the rotation cover is no longer required.
- Browser BIOS and installed PWA welcome handoff use the original boot controller. The same shader materials and reveal clock select registered portrait spectrum maps; no second WebGL context.
- CardRail consumes a portrait-only projection profile, with one grid column, existing step threshold/scroll damping, original rail index/drag/depth/scale controls rotated into a vertical cascade. Home retains all distant cards. Media geometry remains proportional as the holographic frame morphs. Layout changes preserve selection and rebase live transforms on target root changes.
- Existing utility buttons, audio player, and playlist retain ownership and state. Portrait uses scoped CSS anchors; the existing entry-style effects replay only on committed orientation changes.
- No additional floor, canvas, card dataset, navigation system, audio playback instance, or boot sequence.

## Acceptance (real device)
1. Browser cold launch in portrait: BIOS logo and prompt fully visible; choose Continue or Install. Installed launch lands on welcome. Validate both portrait source maps, typography, caption, ripple, name keyboard, and Enter System.
2. At welcome rotate mid-reveal repeatedly, ensure no replay/reset, and no stale asset. Confirm exact landscape welcome.
3. Home: grid steps through all cards; rail exposes every future home card above foreground; tap and swipe semantics; toggle repeatedly without losing card. Rotate mid-animation, both directions, then compare landscape to a direct landscape boot.
4. Expand/collapse player and playlist, scroll playlist, rotate while playing, confirm track/timestamp/open state intact. Open accessibility, operating instructions, and maximize media; chrome remains under the correct owner.
5. About timeline, Projects subfolders, search, and settings: verify layouts and keyboard. Test normal desktop, Quest flat browser, immersive AR/VR exclusion.

The automated tests cover the viewport scheduler, policy, fitted portrait geometry, PWA installation/preview isolation, prepared map dimensions and existing layout contracts. GPU/real-device visual acceptance is separate; this is an experimental preview, not a production merge.
