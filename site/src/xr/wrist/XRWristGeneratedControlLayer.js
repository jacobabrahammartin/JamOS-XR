import * as THREE from 'three';
import {
    createXRWristGeneratedDividerGeometry,
    createXRWristGeneratedPillGeometry,
} from './XRWristMaterializationGeometry.js';
import { XR_WRIST_CARDINAL_ORDER } from './XRWristGeometryAuthority.js';

const FOREARM_NEGATIVE = new THREE.Vector3(0, 0, -1);

function applyCardinalBasis(anchor, cardinal) {
    const radial = new THREE.Vector3(...cardinal.radial);
    const tangent = new THREE.Vector3(...cardinal.tangent);
    const localX = FOREARM_NEGATIVE;
    const matrix = new THREE.Matrix4().makeBasis(localX, tangent, radial);
    anchor.position.fromArray(cardinal.position);
    anchor.quaternion.setFromRotationMatrix(matrix);
}

export class XRWristGeneratedControlLayer {
    constructor({ geometryAuthority, material }) {
        this.geometryAuthority = geometryAuthority;
        this.material = material;
        this.root = new THREE.Group();
        this.root.name = 'XRWristGeneratedControlLayer';
        this.root.visible = false;
        this.anchors = new Map();
        this.pills = new Map();
        this.buttonMounts = new Map();
        this.divider = null;
        this.pillGeometry = null;
        for (const name of XR_WRIST_CARDINAL_ORDER) {
            const anchor = new THREE.Group();
            anchor.name = `XRWristCardinal_${name}`;
            const mount = new THREE.Group();
            mount.name = `XRWristButtonMount_${name}`;
            anchor.add(mount);
            this.root.add(anchor);
            this.anchors.set(name, anchor);
            this.buttonMounts.set(name, mount);
        }
        this.unsubscribeGeometry = this.geometryAuthority.subscribe((snapshot) => this.rebuild(snapshot));
        this.setProgress(0);
    }

    rebuild(snapshot) {
        const previousPillGeometry = this.pillGeometry;
        const pillGeometry = createXRWristGeneratedPillGeometry(snapshot);
        this.pillGeometry = pillGeometry;
        for (const name of XR_WRIST_CARDINAL_ORDER) {
            const anchor = this.anchors.get(name);
            applyCardinalBasis(anchor, snapshot.cardinals[name]);
            let pill = this.pills.get(name);
            if (!pill) {
                pill = new THREE.Mesh(pillGeometry, this.material);
                pill.name = `XRWristGeneratedGlassPill_${name}`;
                pill.frustumCulled = false;
                pill.renderOrder = 46;
                anchor.add(pill);
                this.pills.set(name, pill);
            }
            else {
                pill.geometry = pillGeometry;
            }
        }
        // One shared geometry object is intentionally reused by all four pills.
        for (const pill of this.pills.values())
            pill.geometry = pillGeometry;
        if (previousPillGeometry && previousPillGeometry !== pillGeometry)
            previousPillGeometry.dispose();
        if (this.divider) {
            this.divider.geometry.dispose();
            this.divider.removeFromParent();
        }
        this.divider = new THREE.Mesh(createXRWristGeneratedDividerGeometry(snapshot), this.material);
        this.divider.name = 'XRWristGeneratedDivider_east';
        this.divider.position.z = snapshot.profile.buttonSurfaceBias * 0.45;
        this.divider.renderOrder = 47;
        this.anchors.get('east').add(this.divider);
        this.root.userData.jamosXRWristInvisibleCircleRadius = snapshot.profile.centerlineRadius;
        this.root.userData.jamosXRWristCardinalPillCount = 4;
    }

    getButtonMount(cardinal) {
        return this.buttonMounts.get(cardinal) ?? null;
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
        this.pillGeometry?.dispose?.();
        this.pillGeometry = null;
        this.divider?.geometry?.dispose?.();
        this.divider = null;
        this.pills.clear();
        this.anchors.clear();
        this.buttonMounts.clear();
        this.root.removeFromParent();
    }
}
