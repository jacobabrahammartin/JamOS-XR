# MP03 — Web-first hosted media integration

Baseline: c6f6e0935a47897e1d1e922f9f49aae0bd52a4a6. MP02 media catalog registration: 16d8fee8bd1e12fdd78e8a55000b8e47dff20473.

- Browser-only transport routes the 23 registered videos and 12 registered Web/shared MP3s using exact authored paths.
- Existing project/card/playlist metadata, labels, icons, folder documents, local system sounds, and immersive presenters are unchanged. The original files remain in the deployment and are available as fallbacks.
- Browser media prefers versioned direct hosted sources; on an actual media failure it falls back to the exact local path before the original proxy/missing-media mechanism. The boot tone remains a local system effect; the same file is hosted only when used as a playlist track.
- Catalog refresh downloads metadata only, with a validated bundled snapshot when offline/unavailable; no directory scanning or media downloads are initiated by the refresh.
- Add `?media=local` to the JamOS URL for a local-only diagnostic override. The normal default prefers hosting. Refreshing without the parameter restores normal mode.
- Diagnostics: `window.__JAMOS_WEB_HOSTED_MEDIA_REPORT__()`.
- Deferred tracks: data-overdraw, megabyte-meditation, x68000, bg-loop. XR-only Tetris audio is not routed in MP03.
- Test: `node tests/mp03-media.test.mjs`. Local syntax/identity/transport/fallback regression tests passed. Physical browser device testing remains required; no claim of complete end-to-end playback on Note 9/Quest.
- No original media is removed. Separate future pass will evaluate XR transport and optional local fallback pruning, only after device testing.
