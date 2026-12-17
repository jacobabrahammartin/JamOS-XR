# PASS69.504 — XRWB Deploy Stylesheet Shell Restore

## Audit finding
PASS69.503 `index.html` referenced `./src/styles.css`, but that file is not present in the Netlify deploy. The deploy already contains the two established production stylesheets:

- `./assets/index.css`
- `./assets/web/search-card-rail.css`

Both are byte-identical to the known-good PASS69.497C deploy copies.

This single shell regression explains both reported symptoms:

1. `JamOSWebSearchCardRail` still creates `#jamos-search-card-rail-open`, but without `search-card-rail.css` its activator has no fixed positioning/layer presentation.
2. `#a11y-btn` and `#ops-btn` still exist normally, but without `assets/index.css` the established UI/black-curtain/boot layering is not applied, allowing raw controls to appear over the Welcome presentation.

## Production correction
Only Netlify `index.html` presentation wiring changed:

```html
<link rel="stylesheet" href="./assets/index.css" />
<link rel="stylesheet" href="./assets/web/search-card-rail.css" />
```

The dead `./src/styles.css` reference was removed.

## Protected scope
No runtime JavaScript changed. No welcome sequence/timing was edited. No Search logic, Search index, CardRail, XRWB navigation/ownership, immersive XR, hand/controller, materialization, gesture, keyboard, or presenter authority was modified.
