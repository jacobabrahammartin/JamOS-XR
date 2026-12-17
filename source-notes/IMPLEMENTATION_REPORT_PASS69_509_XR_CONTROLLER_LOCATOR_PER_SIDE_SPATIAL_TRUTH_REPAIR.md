# PASS69.509 — XR Controller Locator Per-Side Spatial Truth Repair

## Scope
Focused correction of the existing controller locator/search implementation. No new locator authority, gesture manager, input ownership system, semantic system, polling loop, or controller presenter was introduced.

Production delta from the immediately previous repaired PASS69.509 checkpoint is exactly four existing files:

1. `src/xr/controllers/XRControllerLocatorAuthority.js`
2. `src/xr/controllers/XRControllerWireframeVFXAuthority.js`
3. `src/xr/controllers/XRControllerEntryPresentationAuthority.js`
4. `src/XRInputRaycaster.js`

## 1. Search is now strictly per side
The previous locator used one global search state and `revealSearchCandidates()` iterated every locatable controller. One searching hand could therefore reveal/search both controllers.

The same existing locator authority now maintains the existing typed search sequence independently for left and right:

`idle -> open-hand-ready -> palm-vertical-armed -> searching`

- left hand search addresses only the controller record whose handedness is `left`
- right hand search addresses only the controller record whose handedness is `right`
- both hands may hold the search posture simultaneously and search their own controllers independently
- each hand uses its own existing reality-ripple source id

No search state owns controller pickup, input, or hand ownership.

## 2. Stale retained held-era poses cannot start locator presentation
The previous runtime allowed a held controller that lost grip pose to become locatable from its retained last proven grip pose. `XRInputRaycaster` can reapply a retained locator pose when locator presentation is visible. If tracking disappeared while the controller was still near the user's hand, a later search could therefore reveal the controller at that stale hand-era pose.

The repaired contract is fail-closed:

- physical release must be committed by the existing controller/hand classifier
- a `LOCATABLE` controller may start search/proximity presentation only while its controller point is `CURRENT`
- pose loss by itself no longer promotes a held controller to locatable
- a release that occurs while no current controller point exists does not manufacture locator truth
- once a controller was legitimately revealed from a current released pose, a later brief pose dropout may retain that already-proven locator position

This preserves the useful retained-visual behavior without allowing a stale pre-release hand pose to become a discovered controller location.

## 3. Found remains separate from pickup/re-grab
The existing state chain remains:

`FOUND -> REACQUIRING -> HELD`

Search/found does not dispatch pickup. `REACQUIRING` still requires the existing physical classifier's `pickup-candidate`; `HELD` still requires the classifier's committed held state.

When search finds its associated controller, the associated hand search ripple is cancelled before the controller-found ripple is emitted. This also keeps the existing fixed three-source reality-ripple pool sufficient when both hands search simultaneously.

## 4. Located controller uses wireframe-only presentation
While locator visual state is active (`search-pulse`, `proximity-pulse`, or `found-glow`):

- the authored solid controller body uses the existing transparent/no-color-write suppression material
- the existing controller wireframe remains visible
- no replacement controller mesh is created
- interaction/ray/button authority remains governed by current controller pose and existing input ownership

When locator state returns to `off`, the authored body is restored only if current tracked pose permits it. Pose-loss suppression is not accidentally overridden.

## 5. Found wireframe is now a functional confirmation cue
The existing wireframe is reused; no second VFX system was created.

On `found-glow`:

1. the tranquil wireframe begins moving toward the existing dimmed profile
2. at 50% of that dim transaction, it transitions into a gradual rise toward the existing charged emission profile
3. the controller-found reality ripple still emits at the controller location

This makes the wireframe serve as a functional locator confirmation rather than only decorative linework.

## Protected behavior
This pass does not change:

- `XRControllerHandGraspSolver` held/released hysteresis from the preceding input repair
- manual hand materialize/dematerialize gesture grammar
- two-hand left-slap Back recognizer and its thresholds
- forward-press selection repair from the preceding pass
- controller/hand per-side ownership registry
- controller rays, buttons, CardRail gestures, XRWB input, or Search CardRail
- reality-ripple renderer/pool size
- controller GLB assets

## Physical validation
Static/module validation can prove code structure and packaging, but Quest remains authoritative for controller tracking behavior, actual retained-pose quality, gesture comfort, ripple appearance, and wireframe timing.
