# PASS69.508 — XR Rail Gesture Handoff / Active-Presenter Routing / Mixed-Limb Navigation Continuity

## Scope
PASS69.508 is a surgical immersive-XR Rail-mode gesture transition pass. It does not alter Grid gesture behavior, holographic-hand rendering/materialization, controller ray continuity, controller locator/reality-ripple behavior, grasp calibration, XR-browser-web navigation, Search CardRail, or Welcome sequencing.

## Production files changed
1. `src/xr/input/XRInputSourceRegistry.js`
2. `src/xr/hands/XRHandSprawlGestureResolver.js`
3. `src/xr/hands/XRImmersiveHandRuntimeAuthority.js`
4. `src/xr/hands/XRImmersiveLimbNavigationGestureResolver.js`
5. `src/main.js`

## Implemented corrections

### 1. Physical relationship is the sole same-side modality handoff authority
`XRInputSourceRegistry` now maps the existing physical controller states to owner targets:

- `released` → hand, when a same-side tracked hand is present
- `pickup-candidate` → controller
- `held` → controller
- `release-candidate` → controller
- `unknown` → preserve current owner

Controller motion/button/stick and hand movement/pinch remain activity observations only. They no longer form a second ownership-transfer policy. This removes the old behavior where the first intended hand motion after release could merely acquire ownership and then be discarded by the owner-epoch baseline reset.

### 2. Immediate baseline-driven Rail readiness
The limb resolver no longer uses the fixed 80 ms neutral-hold admission window. Owner/source changes still reset velocity to prevent synthetic swipe impulses, but once the next valid authoritative pose establishes the baseline, the Rail gesture becomes armed immediately. Dead `neutralSinceMs` timing bookkeeping was removed.

### 3. Single Rail swipes no longer wait for possible Back
The old `pendingSingle*` transaction and 165 ms single-left hold were removed. A normal left/right Rail swipe commits as soon as it satisfies the existing distance/dominance/speed criteria.

The 165 ms value remains only as a synchronization envelope for the *two actual left-start observations* required by bilateral Back. One limb starting left does not own or stall navigation. Once both limbs independently cross the left-start threshold within that window, the bilateral transaction owns navigation until Back commits or the bounded gesture transaction expires.

### 4. Mixed controller + hand Back remains per-side and explicit
The existing per-side limb motion authority remains unchanged. Because source ownership is now physical-state driven, combinations such as controller+hand and hand+controller can enter bilateral Back without a movement-triggered modality handoff in front of them. Controller button/stick activity is still treated as busy interaction where already established.

### 5. Manual materialization rearm no longer blocks navigation
`XRHandSprawlGestureResolver` now exposes `ownsNavigationLane()`. Only the committed intent phases `FIST_SEALED` and `SPRAWL_ARMED` exclude Rail navigation. `FIST_SEAL_CANDIDATE` and `RELEASE_REQUIRED` do not. The existing strict sealed-fist / thumb-index / fast-sprawl recognition itself is unchanged.

### 6. Effective presenter routing
The hand runtime now receives the existing `getActiveImmersiveRailPresenter()` result instead of a hard-wired `ImmersiveCardRailXR`. The limb navigation resolver has explicit presenter phases:

- `dormant`
- `immersive-rail`
- `spatial-rail`

Only Rail layout is active in PASS69.508. Grid is deliberately dormant/protected. Spatial Rail navigation uses the existing `SpatialCardRailXR.requestRailDirection()` API; Immersive Rail preserves the existing `next()/previous()` path. No second rail/presenter/gesture authority is created.

## Performance / ownership characteristics
- no new per-frame subsystem
- no new scene traversal
- no new timers or frame counters
- no hand distance ray re-enable
- no new booleans for modality ownership
- removed dead neutral timing bookkeeping
- removed obsolete pending-single synchronization state
- active presenter comes from existing rail presenter authority

## Headset acceptance
Static verification can prove source scope, syntax, imports, protected byte identity, and package integrity. Physical Quest gesture latency/reliability remains a headset acceptance item.
