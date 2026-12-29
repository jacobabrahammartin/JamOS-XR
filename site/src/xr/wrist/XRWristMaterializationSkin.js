import * as THREE from 'three';
import { createXRWristMaterializationGeometry } from './XRWristMaterializationGeometry.js';

export class XRWristMaterializationSkin {
    constructor({ geometryAuthority, material }) {
        this.geometryAuthority = geometryAuthority;
        this.material = material;
        this.root = new THREE.Group();
        this.root.name = 'XRWristMaterializationSkinRoot';
        this.mesh = null;
        this.unsubscribeGeometry = this.geometryAuthority.subscribe((snapshot) => this.rebuild(snapshot));
        this.setProgress(0);
        this.setVisible(false);
    }

    rebuild(snapshot) {
        const geometry = createXRWristMaterializationGeometry(snapshot);
        if (!this.mesh) {
            this.mesh = new THREE.Mesh(geometry, this.material);
            this.mesh.name = 'XRWristMaterializationSkin';
            this.mesh.frustumCulled = false;
            this.mesh.renderOrder = 45;
            this.root.add(this.mesh);
        }
        else {
            this.mesh.geometry.dispose();
            this.mesh.geometry = geometry;
        }
        this.root.userData.jamosXRWristLogicalQuadCells = snapshot.logicalQuadCells;
        this.root.userData.jamosXRWristStartSeam = 'south-bottom-minus-y';
        this.root.userData.jamosXRWristMeetSeam = 'north-top-plus-y';
    }

    setProgress(value) {
        this.material.uniforms.uProgress.value = THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
    }

    setVisible(visible) {
        this.root.visible = !!visible;
    }

    dispose() {
        this.unsubscribeGeometry?.();
        this.unsubscribeGeometry = null;
        this.mesh?.geometry?.dispose?.();
        this.mesh?.removeFromParent?.();
        this.mesh = null;
        this.root.removeFromParent();
    }
}
