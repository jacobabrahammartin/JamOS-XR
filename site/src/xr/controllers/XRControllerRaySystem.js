// @ts-nocheck
export class XRControllerRaySystem {
    raycastRegisteredTargets(raycaster, roots, registry, out, interactionType = "ray-hover") {
        if (registry?.raycastRegisteredTargets) {
            return registry.raycastRegisteredTargets(raycaster, roots, out, "controller", interactionType);
        }
        out.length = 0;
        return out;
    }
}
