export const XR_PROJECT_VIDEO_LAYER_OWNERSHIP = Object.freeze({
    unbound: "shared",
    default: "shared",
    maximizing: "exclusive",
    "apex-maximizing": "exclusive",
    maximized: "exclusive",
    "restoring-default": "exclusive",
    disposed: "shared",
});
export const XR_PROJECT_DOCK_DEPTH_STATE_MATRIX = Object.freeze({
    shared: Object.freeze({
        vacant: "authored",
        occupied: "dock-front-hover",
    }),
    exclusive: Object.freeze({
        vacant: "video-owned",
        occupied: "video-owned",
    }),
});
const OCCUPANCY_BY_COUNT = Object.freeze([
    "vacant",
    "occupied",
]);
export function resolveXRProjectDockHoverOccupancy(sourceCount) {
    return OCCUPANCY_BY_COUNT[Math.min(1, Math.max(0, Math.trunc(sourceCount)))];
}
export function resolveXRProjectDockDepthState(videoPhase, sourceCount) {
    const ownership = XR_PROJECT_VIDEO_LAYER_OWNERSHIP[videoPhase];
    const occupancy = resolveXRProjectDockHoverOccupancy(sourceCount);
    return XR_PROJECT_DOCK_DEPTH_STATE_MATRIX[ownership][occupancy];
}
