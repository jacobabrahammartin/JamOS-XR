import * as THREE from "three";
import { SpatialAutonomousAgentPanel } from "./SpatialAutonomousAgentPanel.js";
export class XRAgentGuidancePresenter extends THREE.Group {
    object3d = this;
    panel;
    anchor = null;
    desiredPosition = new THREE.Vector3(0.45, 1.45, -0.9);
    anchorOffset = new THREE.Vector3(0.42, 0.05, 0);
    constructor() {
        super();
        this.name = "XRAgentGuidancePresenter";
        this.panel = new SpatialAutonomousAgentPanel();
        this.add(this.panel);
    }
    setAnchor(anchor) { this.anchor = anchor; }
    present(message) {
        this.panel.setCopy(message.title, message.body);
        this.panel.setState(message.state ?? "ready");
        this.visible = true;
    }
    hide() { this.visible = false; }
    update(dt, camera) {
        void camera;
        if (this.anchor) {
            this.anchor.getWorldPosition(this.desiredPosition).add(this.anchorOffset);
        }
        this.position.lerp(this.desiredPosition, 1 - Math.exp(-7 * Math.max(0.001, dt)));
        // Pass 69.17: guidance is stage/anchor locked and must not face the headset camera.
        this.panel.update();
    }
}
