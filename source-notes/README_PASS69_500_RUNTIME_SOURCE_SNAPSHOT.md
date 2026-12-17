# Jam OS PASS69.500 Runtime Source Snapshot

**Pass:** 69.500 — XR Hand Lab Pose-Truth Reconciliation / Current-Pose Gating / Independent Hand-Controller Stabilization

**Baseline:** PASS69.499 controller-entry holographic mesh-map / early wireframe handoff.

**Reference control:** `default-webxr-hand-lab-v1.0.4-dist.zip`.

This pass finishes the current-pose portion of the Hand Lab migration without replacing Jam OS XR's hand, gesture, CardRail, session, or ownership architecture. It separates source presence from current spatial pose truth so hands/controllers cannot become visible or spatially interactive at an unresolved `(0,0,0)` / `local-floor` origin.

Production changes are restricted to seven files:

- `src/XRInputRaycaster.js`
- `src/xr/controllers/XRControllerEntryPresentationAuthority.js`
- `src/xr/hands/XRControllerHandGraspSolver.js`
- `src/xr/hands/XRHandPresentationAuthority.js`
- `src/xr/hands/XRHolographicHandRenderer.js`
- `src/xr/hands/XRImmersiveHandRuntimeAuthority.js`
- `src/xr/input/XRInputSourceRegistry.js`

The native joint sampler, Jam hand gestures, CardRail hand interaction, controller input/ray/grab subsystems, wireframe authority, `main.js`, `JamOSXRAdapter`, and XR-browser-web authority are protected and byte-identical to PASS69.499.

Automated verification: **135/135 passed**. Headset behavior still requires physical Quest/WebXR validation.
