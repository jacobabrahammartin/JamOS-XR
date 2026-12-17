# PASS69.496 Headset Test Guide — XR Browser Web Hover/Raycast Recovery

## Test surface
Use Meta Quest Browser running Jam OS as a normal 2D browser page, not immersive AR/VR.

## Expected behavior
1. Joystick card-by-card navigation still works exactly as before.
2. Trigger selection activates the currently committed/spotlit CardRail slot.
3. Moving the controller ray over cards should recover visible XR-browser-web hover/raycast feedback.
4. Short ray jitter or brief gaps should not immediately erase hover feedback.
5. While joystick navigation is active, hover remains quarantined and does not pull focus back.
6. After joystick returns to neutral, hover must earn a fresh ray hit and cannot reuse stale hover.
7. Submenu, dock, and video semantic affordances can still activate from hover.

## Debug reports
Run in Quest Browser console when needed:

```js
window.__JAMOS_XR_BROWSER_WEB_CONTROLLER_ONLY_INPUT_REPORT__('pass69.496-headset-test')
window.__JAMOS_XR_BROWSER_WEB_CARDRAIL_INPUT_PIPELINE_REPORT__('pass69.496-headset-test')
```

Look for:
- `hoverStabilizer.lastBufferedHoverReason`
- `hoverStabilizer.lastGoodHoverSource`
- `hoverStabilizer.committedSelectionRule`
- `rail.focusedIndex`
- `pointerFallback.hoverKind`
- `pointerFallback.hoverCardIndex`

## Regression checks
- Desktop mouse behavior should be unchanged.
- Mobile touch behavior should be unchanged.
- Immersive AR/VR behavior should be unchanged.
- Hand/pinch/hand-ray behavior is not restored or modified by this pass.
- Reality-bend controller/cursor-only ripple work remains preserved.
