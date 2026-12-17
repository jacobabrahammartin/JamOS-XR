# XR Operating Instructions — Manual Row Conveyor

This package is the live replacement for the retired generated operating-instructions text/scroll system.

## Canonical geometry

- The authored visible `text_panel` never moves.
- An exact-aspect invisible carrier is attached locally to `text_panel` and never moves.
- `XROperatingInstructionsRowConveyor.contentRoot` is the only Y-transform authority.
- Each materialized row owns one horizontal line proxy plus connected left, center, and right point proxies.
- Glyphs are mounted immediately above that row line and move with the row.
- A row root is visible only while its line center lies inside the exact carrier bounds. Typed glyphs on rows outside the carrier are therefore invisible without moving or modifying `text_panel`.

Production proxy materials are invisible. Optional diagnostics use:

- carrier: orange;
- horizontal line: blue;
- left point: hunter green;
- center point: purple;
- right point: dark pink.

## Manual-default behavior

The panel opens through the finite Aqua origin-scale animation, then typing starts at row zero. There is no automatic scrolling.

Typing advances row by row while the next renderable row is on the carrier. When the next row is outside the carrier, typing waits. Controller thumbstick input is accepted only while the ray owns the carrier or one of its row primitives. Scrolling pauses typing, moves exactly one row, settles, updates row visibility, and resumes only when the active/next row is on the carrier.

The conveyor creates the initial eight rows and lazily materializes two additional rows whenever the active window approaches the current end. It does not run permanent frame work.

Closing disables interaction, reverse-untypes the currently carrier-visible typed glyphs, hides all remaining private glyph state, runs the inverse Aqua origin collapse, unbinds the carrier, and releases the authored panel. Reopening prepares a fresh session and retypes from the beginning.

## Runtime scripts

- `XROperatingInstructionsTextSystem.ts` — public lifecycle and coordination authority.
- `XROperatingInstructionsRowConveyor.ts` — exact carrier, row primitive map, lazy row growth, interaction targets, and finite manual row scrolling.
- `XROperatingInstructionsTextRenderer.ts` — private glyph prototypes, exact metrics, wrapping, scale, and row-mounted glyph presentation.
- `XROperatingInstructionsTypingStateMachine.ts` — one-timer revision-cancelled typing, row gating, pause/resume, and reverse untyping.
- `XROperatingInstructionsTypes.ts` — shared contracts only.

Supporting integration files:

- `XROperatingInstructionsDocumentFactory.ts` — route/layout-aware semantic copy.
- `XROperatingInstructionsAquaScaleAnimator.ts` — finite origin-scale open/close choreography.

The retired viewport/stencil, generated presenter, old row-scroll authority, old primitive-proxy authority, old coordinator, old glyph cache, and old typing authority are not present in the live source package.

## Ownership and performance

The existing `projects-blackbox-ui-sans-600` typeface files are immutable source assets only. This feature owns independent geometry clones, meshes, materials, timers, row roots, proxy targets, transforms, and disposal. It never borrows or mutates Black Box, Folder, Projects, or other XR text runtime objects.

The system is finite and event-driven:

- one cancellable typing timer;
- one optional finite scroll interpolation;
- no automatic scrolling;
- no interval polling;
- no permanent animation-frame loop;
- initial eight rows, then two-row lazy growth;
- shared primitive geometries and materials across row proxies;
- row-root visibility as the sole carrier culling rule.
