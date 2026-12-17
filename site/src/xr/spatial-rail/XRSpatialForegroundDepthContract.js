// PASS69.443 — shared Spatial Card Rail foreground depth/occlusion contract.
//
// Spatial has several deliberate late-render visual effects (spotlight / return
// beacon) and a few legacy no-depth-test text/decorative materials. Search and
// the Spatial mode/back chrome are true foreground interaction surfaces, so
// they render after those Spatial decorations while retaining real depth test
// and depth write. They are therefore not HUD overlays: a genuinely closer
// depth-writing surface can still occlude them.

export const XR_SPATIAL_FOREGROUND_DEPTH_CONTRACT = Object.freeze({
    // Above SpatialSpotlight3D (~10020), SpatialCardRailMiniSpotlight (~11600),
    // and SpatialCardRailReturnBeacon (up to ~11845), but below developer/debug
    // proxy lanes (~20000+) that intentionally remain diagnostic overlays.
    renderOrder: 12080,
    alphaTest: 0.0125,
    interactionProxyForwardOffsetMeters: 0.0015,
    policy: 'late-spatial-foreground-with-real-depth-test-write',
});

export function applyXRSpatialForegroundDepthContract(mesh, role = 'spatial-foreground') {
    if (!mesh)
        return mesh;
    mesh.renderOrder = XR_SPATIAL_FOREGROUND_DEPTH_CONTRACT.renderOrder;
    const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of materials) {
        material.depthTest = true;
        material.depthWrite = true;
        if (material.transparent === true && Number(material.alphaTest ?? 0) < XR_SPATIAL_FOREGROUND_DEPTH_CONTRACT.alphaTest)
            material.alphaTest = XR_SPATIAL_FOREGROUND_DEPTH_CONTRACT.alphaTest;
        material.needsUpdate = true;
    }
    mesh.userData = mesh.userData ?? {};
    mesh.userData.jamosXRSpatialForegroundDepthRole = role;
    mesh.userData.jamosXRSpatialForegroundDepthPolicy = XR_SPATIAL_FOREGROUND_DEPTH_CONTRACT.policy;
    mesh.userData.jamosXRSpatialForegroundRenderOrder = XR_SPATIAL_FOREGROUND_DEPTH_CONTRACT.renderOrder;
    return mesh;
}

export function placeXRSpatialForegroundInteractionProxy(proxy, z = XR_SPATIAL_FOREGROUND_DEPTH_CONTRACT.interactionProxyForwardOffsetMeters, role = 'spatial-foreground-hit-proxy') {
    if (!proxy)
        return proxy;
    proxy.position.z = Number.isFinite(Number(z)) ? Number(z) : XR_SPATIAL_FOREGROUND_DEPTH_CONTRACT.interactionProxyForwardOffsetMeters;
    proxy.userData = proxy.userData ?? {};
    proxy.userData.jamosXRSpatialForegroundDepthRole = role;
    proxy.userData.jamosXRSpatialForegroundInteractionPlanePolicy = 'near-coplanar-with-visible-surface-blocks-deeper-targets';
    proxy.userData.jamosXRSpatialForegroundProxyForwardOffsetMeters = proxy.position.z;
    return proxy;
}
