# JamOS XR PWA preview deployment

The workflow in this directory belongs in **jacobabrahammartin/JamOS-XR-PWA-Preview** at `.github/workflows/deploy-preview.yml`, not in the production repository's workflow directory. Create this public repository, enable GitHub Pages with GitHub Actions as its source, and add that workflow on its default main branch. Pushes to the preview repository's main branch and manual workflow dispatches deploy the latest feature/pwa-installation commit.

The workflow checks out the source repository without duplicating its asset history in the preview repository, validates tests, prepares an ephemeral distribution and uploads only the site directory. No credentials beyond the preview repository's built-in workflow token are required. Production main and its Pages workflow remain unchanged.

The generated preview manifest identifies JamOS XR Preview, retaining relative scope and start URL. A preview-only storage adapter namespaces localStorage and sessionStorage API operations, including clear(), because GitHub project sites under the same account share an origin. This is a compatibility layer, not a security boundary; it does not isolate origin-wide cookies, IndexedDB, or arbitrary third-party scripts. Use a separate browser profile for testing permission, storage and installation edge cases.

The deployment publishes a preview-info.json file identifying the exact source commit. Run the workflow again after each PWA branch update. Check the live preview app's manifest, service-worker scope, installation, direct installed launch, browser continuation, offline fallback and portrait-to-landscape transitions before merging.
