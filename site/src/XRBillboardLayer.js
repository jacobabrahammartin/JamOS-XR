import * as THREE from "three";
export class XRBillboardLayer {
    root = new THREE.Group();
    tracked = new Set();
    constructor() {
        this.root.name = 'XRBillboardLayer';
        this.root.renderOrder = -900;
    }
    add(object) {
        this.root.add(object);
        this.tracked.add(object);
        // Preserve lower explicit render orders from the backdrop itself. This layer is
        // a rear box-art carrier, not a late overlay in front of section/skills visuals.
        if (!Number.isFinite(object.renderOrder) || object.renderOrder > -800)
            object.renderOrder = -900;
        object.frustumCulled = false;
        object.userData.xrBillboard = true;
        return object;
    }
    remove(object) {
        this.tracked.delete(object);
        object.removeFromParent();
    }
    update(camera) {
        void camera;
        // Pass 69.17: Jam OS XR UI/backdrop carriers must not billboard to the
        // headset camera. Keep tracked objects world/stage oriented; this method is
        // retained as a no-op compatibility hook for old call sites.
    }
    dispose() {
        for (const object of this.tracked)
            object.removeFromParent();
        this.tracked.clear();
        this.root.clear();
    }
}
