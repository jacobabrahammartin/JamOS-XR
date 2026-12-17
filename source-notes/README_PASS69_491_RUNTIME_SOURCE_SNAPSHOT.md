# JAM OS XR — PASS69.491 Runtime Source Snapshot

Pass: `PASS69.491 — XR About Arc Reality-Skip Choreography Calibration + Reseal Lock`

Baseline: `PASS69.490 — XR About Arc Reality-Skip Zero-Allocation Responder Field`

## Scope

This pass keeps the Arc Timeline reality-skip local to the XR About Me Arc system and focuses on headset-readable choreography calibration rather than expanding into the future global controller/cursor reality-bend system.

## Key changes

- Added one code-level choreography config authority inside `ArcSpineSpatial3D.js` for the medium white write-head orb skip.
- Raised and slightly forward-biased the curved center-apex target so the skip reads more clearly in headset.
- Tuned the curved skip duration, apex-impact timing, orb lift, field radius, softness, strength, and anisotropy.
- Reworked `XRAboutArcOrbRippleTransition.js` to expose explicit stages: `pre_pull`, `dimple`, `flight_crest`, `apex_impact`, and `reseal`.
- Added a reseal lock so the Arc does not complete/unblock immediately when the orb finishes moving if the local field or material-response fade is still active.
- Preserved the rule that the orb is presentation-only while writing/skipping/resealing, then becomes a post-reseal visual anchor only after the field has settled.

## Protected boundaries

- No hand ripple emitter was added.
- No controller/cursor empty-space emitter was added yet.
- No full-scene framebuffer refraction or global postprocess was added.
- No broad Arc rewrite was performed.
- No browser/XRWB/CardRail route behavior was changed.
