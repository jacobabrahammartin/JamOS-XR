// @ts-nocheck
import * as THREE from "three";
export class XRPanel {
    mesh;
    width;
    height;
    depth;
    opacity;
    constructor(options = {}) {
        this.width = options.width ?? 1;
        this.height = options.height ?? 0.4;
        this.depth = options.depth ?? 0.02;
        this.opacity = options.opacity ?? 0.85;
        this.mesh = new THREE.Mesh(new THREE.BoxGeometry(this.width, this.height, this.depth), new THREE.MeshBasicMaterial({
            color: options.color ?? 0x1838a8,
            transparent: true,
            opacity: this.opacity,
            depthWrite: false,
            depthTest: false,
            toneMapped: false,
        }));
        this.mesh.name = "XRPanel";
        this.mesh.renderOrder = 1000;
        this.mesh.frustumCulled = false;
    }
    setSize(width, height, depth = this.depth, _radius = 0) {
        this.width = width;
        this.height = height;
        this.depth = depth;
        this.mesh.geometry.dispose();
        this.mesh.geometry = new THREE.BoxGeometry(width, height, depth);
    }
    setOpacity(opacity) {
        this.opacity = THREE.MathUtils.clamp(Number(opacity), 0, 1);
        this.mesh.material.opacity = this.opacity;
        this.mesh.material.transparent = true;
        this.mesh.material.depthWrite = false;
        this.mesh.material.depthTest = false;
        this.mesh.material.toneMapped = false;
        this.mesh.material.needsUpdate = true;
    }
    dispose() {
        this.mesh.geometry.dispose();
        this.mesh.material.dispose();
    }
}
