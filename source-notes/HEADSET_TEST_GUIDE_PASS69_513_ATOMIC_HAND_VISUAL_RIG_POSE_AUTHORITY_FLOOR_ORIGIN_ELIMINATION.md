# PASS69.513 Focused Quest Test Guide

Physical Quest testing was not performed during implementation.

## 1 — Normal full tracking
Enter immersive XR with both hands normally visible. Verify both holographic hands track normally and no additional hand-shaped mesh appears near the local-floor/world origin.

## 2 — Entry/materialization
Watch the initial hand materialization and voxel transition. Verify no full or partial color-changing hand remains at the floor while the real hand tracks elsewhere.

## 3 — Deliberate partial optical tracking
With a hand established, partially occlude one or more fingers/joints from headset tracking. Expected: the complete holographic hand may temporarily withhold rather than display a malformed/stale full hand. No hand fragment should appear at origin. Restore full tracking and verify the hand returns immediately under the existing presentation target.

## 4 — Manual left/right presentation regression
For each side independently, use the PASS69.512 anatomical contact chord to prime the command and then perform the required fast sprawl. Verify manual materialize/dematerialize still works independently. A manually materialized target should survive temporary pose withholding and return when a complete current rig returns.

## 5 — Controller relationship regression
Hold a controller normally, put it down, and pick it back up. Verify held/released/re-grab behavior remains correct. Partial optical tracking must not manufacture release merely because the full visual rig is withheld.

## 6 — XR re-entry
Exit and re-enter immersive XR. Verify no previous-session hand/bone pose appears at origin before a new complete current visual pose commits.

## Acceptance
Pass only if the floor-origin hand class is gone without loss of controller relationship behavior, joint-specific partial tracking, manual left/right visibility policy, anatomical contact-chord arming, or voxel materialization choreography during valid full tracking.
