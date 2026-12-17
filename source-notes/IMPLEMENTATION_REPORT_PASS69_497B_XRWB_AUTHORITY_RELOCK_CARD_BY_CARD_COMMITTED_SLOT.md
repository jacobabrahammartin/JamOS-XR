# PASS69.497B — XRWB Authority Re-Lock / Card-by-Card Committed Slot Preservation

## Why this pass exists

The PASS69.504 alternate project is not XR-browser-web joystick authority. Its XRWB joystick behavior is rejected for this branch. The current desired XRWB behavior is the proven PASS69.496 behavior:

- joystick navigation commits one card at a time;
- trigger selection activates the committed slot, not the card currently hovered;
- hover/raycast feedback is visual and semantic only;
- hover cannot steal card selection truth after joystick navigation;
- endpoints clamp and do not loop.

## Implementation

This pass starts from PASS69.497, preserving the PASS69.504 immersive hand/controller surface merge, then restores the strict XRWB authority file set from PASS69.496 byte-for-byte. The re-lock is intentionally conservative: it does not rewrite the joystick system, does not import PASS69.504 XRWB behavior, and does not touch reality-bend modules.

## Restored authority files

See `XRWB_AUTHORITY_RELOCK_MANIFEST_PASS69_497B.json` for SHA-256 proof that the restored XRWB file set matches PASS69.496 authority in runtime source and deploy `dist/src`.

Primary lock files:

- `src/main.js`
- `src/input/XRBrowserWebRailNavigation.js`
- `src/input/JamOSInputOwnershipDirector.js`
- `src/CardRail.js`
- `src/BrowserAnimationOwnershipGate.js`
- `src/DOMPresenterEventGuard.js`
- `src/JamOSBrowserSurfaceAuthority.js`
- `src/JamOSWebAdapter.js`
- `src/WebEnvironmentalModePanel.js`

## Protected from change

- XRWB joystick card-by-card authority
- XRWB trigger committed-slot selection
- XRWB hover/raycast visual feedback buffer
- PASS69.491 Arc reality-skip choreography
- PASS69.492–495 reality-bend system
- PASS69.504 immersive controller-surface/hand merge imports
- intentional pinch/hand-ray-off direction

## Rejected

PASS69.504 XR-browser-web joystick behavior remains rejected. PASS69.504 was used only as an immersive hand/controller/surface merge candidate.
