# PASS69.483.2 runtime-source snapshot

This is the focused runtime-source descendant of PASS69.483.1. The upstream lineage supplied in this conversation is still a prebuilt Netlify/runtime bundle rather than the complete rebuildable npm/Vite project, so this artifact is intentionally labeled a runtime-source snapshot.

PASS69.483.2 changes only `src/xr/hands/XRHandPointerLifecycleAuthority.js` at runtime: both hand pointers default/reset to `retracted`, the existing reticle ring is worn at the proximal index anchor on the first valid hand frame, the distance lane sleeps by default, and the first deliberate toggle requires a prior observed thumb/index separation so an already-touching hand cannot auto-extend at startup.
