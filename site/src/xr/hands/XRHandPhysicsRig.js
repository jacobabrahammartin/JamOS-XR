// @ts-nocheck
import * as THREE from "three";
export class XRHandPhysicsRig {
    enabled = true;
    object3d = new THREE.Group();
    constructor() {
        this.object3d.name = "XRHandPhysicsRig";
    }
    update(_handState, _activityLevel = 0) { }
    dispose() {
        this.object3d.clear();
    }
}
