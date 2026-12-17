import * as THREE from "three";
import { createGlassPanel, createTextPlane, createSpatialButton } from "./XRSpatialUIPrimitives.js";
export class SpatialAutonomousAgentPanel extends THREE.Group {
    object3d = this;
    shell;
    titleText;
    bodyText;
    primaryButton;
    secondaryButton;
    statusText;
    constructor() {
        super();
        this.name = "SpatialAutonomousAgentPanel";
        this.shell = createGlassPanel(0.56, 0.28, 0.016, 0.035, 0x05233f, 0x1dc7ff, 0.22);
        this.add(this.shell);
        this.titleText = createTextPlane("Autonomous Agent", 0.42, 0.055, { fontSizePx: 60, fontWeight: "800", align: "left" });
        this.titleText.mesh.position.set(-0.03, 0.1, 0.013);
        this.add(this.titleText.mesh);
        this.statusText = createTextPlane("Idle", 0.16, 0.04, { fontSizePx: 38, textColor: "#83e6ff" });
        this.statusText.mesh.position.set(0.18, 0.1, 0.013);
        this.add(this.statusText.mesh);
        this.bodyText = createTextPlane("", 0.46, 0.12, { fontSizePx: 34, lineHeightPx: 42, align: "left", verticalAlign: "top", maxLines: 4 });
        this.bodyText.mesh.position.set(0, 0.0, 0.013);
        this.add(this.bodyText.mesh);
        this.primaryButton = createSpatialButton({ width: 0.16, height: 0.05, label: "Start", plateColor: 0x0c294b, emissiveColor: 0x61dfff, glowColor: 0x12a8ff });
        this.primaryButton.root.position.set(0.1, -0.095, 0.018);
        this.add(this.primaryButton.root);
        this.secondaryButton = createSpatialButton({ width: 0.16, height: 0.05, label: "Mute", plateColor: 0x0c1f38, emissiveColor: 0x85ddff, glowColor: 0x0f8ff0 });
        this.secondaryButton.root.position.set(-0.09, -0.095, 0.018);
        this.add(this.secondaryButton.root);
    }
    setCopy(title, body) {
        this.titleText.update(title);
        this.bodyText.update(body);
    }
    setState(state) {
        this.statusText.update(state.charAt(0).toUpperCase() + state.slice(1));
        this.primaryButton.setText(state === "active" ? "Stop" : "Start");
        this.secondaryButton.setText(state === "muted" ? "Unmute" : "Mute");
    }
    update() {
        this.primaryButton.updateWorldHit();
        this.secondaryButton.updateWorldHit();
    }
}
