import * as THREE from "three";
import { SpatialTTSOrb } from "./SpatialTTSOrb.js";
import { XRTTSTransportController } from "./XRTTSTransportController.js";
export class XRTTSOrbSpatial extends THREE.Group {
    object3d = this;
    orb;
    transport;
    anchor = null;
    desiredPosition = new THREE.Vector3(0.25, 1.35, -0.72);
    anchorOffset = new THREE.Vector3(0.16, 0.12, 0);
    constructor(transport) {
        super();
        this.name = "XRTTSOrbSpatial";
        this.transport = transport ?? new XRTTSTransportController();
        this.orb = new SpatialTTSOrb();
        this.add(this.orb);
    }
    setAnchor(anchor) { this.anchor = anchor; }
    async speak(owner, text) {
        this.orb.setState("speaking");
        const completed = await this.transport.speak({ owner, text });
        const snap = this.transport.getSnapshot();
        this.orb.setState(snap.state === "muted" ? "muted" : "idle");
        return completed;
    }
    setMuted(muted) {
        this.transport.setMuted(muted);
        this.orb.setState(muted ? "muted" : "idle");
    }
    update(dt, camera) {
        void camera;
        if (this.anchor) {
            this.anchor.getWorldPosition(this.desiredPosition).add(this.anchorOffset);
        }
        this.position.lerp(this.desiredPosition, 1 - Math.exp(-7 * Math.max(0.001, dt)));
        const snap = this.transport.getSnapshot();
        const state = snap.state === "speaking" ? "speaking" : snap.state === "muted" ? "muted" : "idle";
        this.orb.setState(state);
        this.orb.update(dt, null);
    }
}
