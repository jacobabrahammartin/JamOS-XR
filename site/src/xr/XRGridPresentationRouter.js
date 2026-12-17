/**
 * PASS69.432 — Grid presenter routing keeps PASS69.175's fail-safe while adding
 * an explicitly capability-gated Spatial Grid path.
 *
 * The configured presenter remains persistent. If Spatial is configured and its
 * dedicated Grid implementation reports ready, Grid stays with Spatial. If the
 * Spatial presenter is absent/not ready/throws during construction, the exact
 * PASS69.175 ImmersiveCardRailXR fallback remains the effective owner so a
 * layout transition can never strand the user without a live grid presenter.
 */
export function resolveEffectiveXRGridPresenterOwner(configuredOwner, layout, options = {}) {
    if (layout !== 'grid')
        return configuredOwner;
    const spatialGridAvailable = options?.spatialGridAvailable === true;
    if (configuredOwner === 'spatial-alternate' && spatialGridAvailable)
        return 'spatial-alternate';
    return 'immersive-default';
}
export const XR_GRID_PRESENTATION_ROUTING_POLICY = Object.freeze({
    pass: 'PASS69.432',
    gridOwner: 'configured-spatial-when-ready-else-immersive-default-fallback',
    railOwner: 'configured-presenter',
    fallbackOwner: 'immersive-default',
    policy: 'one-visible-grid-presenter-capability-gated-spatial-with-pass69.175-immersive-fallback',
});
