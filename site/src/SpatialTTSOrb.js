import * as THREE from "three";
import { createTextPlane } from "./XRSpatialUIPrimitives.js";
export class SpatialTTSOrb extends THREE.Group {
    object3d = this;
    orb;
    ring;
    label;
    time = 0;
    energy = 0;
    targetEnergy = 0;
    constructor(radius = 0.055) {
        super();
        this.name = "SpatialTTSOrb";
        this.orb = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 24), new THREE.MeshBasicMaterial({
            color: 0x4fe1ff,
            transparent: true,
            opacity: 0.86,
            depthTest: true,
            depthWrite: false,
            toneMapped: false,
            fog: false,
        }));
        this.add(this.orb);
        this.ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.45, radius * 0.1, 12, 48), new THREE.MeshBasicMaterial({ color: 0x59ddff, transparent: true, opacity: 0.6 }));
        this.ring.rotation.x = Math.PI * 0.5;
        this.add(this.ring);
        this.label = createTextPlane("TTS", 0.14, 0.04, { fontSizePx: 40, textColor: "#c9f8ff" });
        this.label.mesh.position.set(0, -0.105, 0);
        this.add(this.label.mesh);
    }
    setState(state) {
        this.label.update(state === "muted" ? "Muted" : state === "speaking" ? "Speaking" : state === "thinking" ? "Thinking" : "TTS");
        this.targetEnergy = state === "speaking" ? 1 : state === "thinking" ? 0.55 : 0.1;
    }
    setEnergy(amount) { this.targetEnergy = THREE.MathUtils.clamp(amount, 0, 1); }
    update(dt, camera) {
        this.time += dt;
        this.energy = THREE.MathUtils.lerp(this.energy, this.targetEnergy, 1 - Math.exp(-8 * Math.max(0.001, dt)));
        const pulse = 1 + Math.sin(this.time * (3.5 + this.energy * 6.5)) * (0.025 + this.energy * 0.045);
        this.orb.scale.setScalar(pulse);
        this.ring.scale.setScalar(1 + this.energy * 0.25);
        this.orb.material.opacity = THREE.MathUtils.clamp(0.58 + this.energy * 0.32, 0, 1);
        this.ring.material.opacity = 0.28 + this.energy * 0.52;
        void camera;
        // Pass 69.17: TTS label is orb/anchor locked; it must not face the headset camera.
    }
}
