/**
 * PASS69.187 — shared, static front-stage elevation for the immersive
 * sectional typing/untyping surface and the GLB JAM OS logo badge.
 *
 * This is a pose-only polish. It does not alter scale, depth, animation,
 * typing timing, glow, badge spin, or section lifecycle behavior.
 */
export const XR_SECTION_IDENTITY_ELEVATION_METERS = 0.04;
export function elevateXRSectionIdentityY(baseY) {
    const y = Number(baseY);
    return (Number.isFinite(y) ? y : 0) + XR_SECTION_IDENTITY_ELEVATION_METERS;
}
