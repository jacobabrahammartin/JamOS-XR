# PASS69.501 Runtime Source Snapshot

PASS69.501 is a surgical continuation of PASS69.500R1.

Production runtime changes are limited to:
- `src/JamOSXRAdapter.js`
- `src/xr/hands/XRHolographicHandRenderer.js`
- `src/xr/hands/XRControllerHandGraspSolver.js`

The pass separates optical-hand presentation eligibility from held-controller relationship evidence, removes the redundant current-session pose boolean, and fully removes the legacy duplicate hand presenter from `JamOSXRAdapter`.

No `node_modules` are included.
