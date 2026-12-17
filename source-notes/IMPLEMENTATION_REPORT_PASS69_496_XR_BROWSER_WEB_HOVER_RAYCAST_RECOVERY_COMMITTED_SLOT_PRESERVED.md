# PASS69.496 — XR Browser Web Hover/Raycast Recovery + Committed Slot Preservation

## Scope
This is a targeted XR-browser-web side pass. It does not continue the reality-bend responder-contract expansion. It preserves the already-working Quest controller joystick navigation and trigger selection model while repairing hover/raycast feedback reliability.

## Protected truths
- XR-browser-web remains separate from desktop, mobile, and immersive WebXR.
- Joystick navigation remains the committed CardRail slot authority.
- Trigger selection for card bodies activates the committed rail slot, not whichever card hover is touching.
- Hover is visual/raycast feedback and semantic affordance support only.
- Hover is quarantined while joystick lease is active.
- No hand/pinch/hand-ray work was changed.
- PASS69.491–495 reality-bend work is preserved.

## Code changes
- Updated `src/main.js` only.
- Added `XR_WEB_HOVER_RETURN_BUFFER_MS = 180`.
- Added hover stabilizer fields for last-good hover, last-good hover source, and buffered-hover reason.
- Added `clearXRWebHoverStabilizerState()`.
- Added `resolveXRWebBufferedHover()` to hold a valid ray hover through short Quest Browser ray jitter gaps.
- Added `triggerXRWebCommittedSlotSelection()`.
- DOM pointer fallback hover now uses buffered hover and force-applies XR-browser-web hover visual parity.
- Controller pointer hover now uses buffered hover and force-applies hover parity outside joystick lease.
- Card trigger activation now goes through committed slot selection; submenu, dock, and video hover affordances remain semantic hover selections.
- Joystick lease acquisition/release explicitly clears hover buffers to prevent stale hover from pulling focus back after joystick movement.
- XR-browser-web diagnostics now include hover stabilizer state and the committed-slot selection rule.

## Non-changes
- No joystick navigation rewrite.
- No CardRail rewrite.
- No XRWB mode detection rewrite.
- No mobile/desktop behavior change.
- No immersive XR hand/controller input change.
- No hand raycasting restoration.
- No reality-bend emitter/responder change.
