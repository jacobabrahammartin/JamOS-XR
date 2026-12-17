import * as THREE from "three";
import { createGlassPanel, createTextPlane, createSpatialButton } from "./XRSpatialUIPrimitives.js";
const TMP_V0 = new THREE.Vector3();
const TMP_V1 = new THREE.Vector3();
export class SpatialSectionTutorialGuide extends THREE.Group {
    object3d = this;
    shell;
    titleText;
    bodyText;
    tether;
    primaryButton;
    secondaryButton;
    closeButton;
    onEvent;
    currentStep = null;
    target = null;
    anchorOffset = new THREE.Vector3(0.28, 0.12, 0);
    desiredPosition = new THREE.Vector3();
    desiredLookAt = new THREE.Vector3();
    constructor(options = {}) {
        super();
        this.name = "SpatialSectionTutorialGuide";
        this.onEvent = options.onEvent;
        const width = options.width ?? 0.58;
        const height = options.height ?? 0.34;
        this.shell = createGlassPanel(width, height, 0.016, 0.035, 0x052240, 0x1cc8ff, 0.24);
        this.add(this.shell);
        this.titleText = createTextPlane("Tutorial", width * 0.8, 0.065, {
            fontSizePx: 64,
            textColor: "#dff9ff",
            fontWeight: "800",
            align: "left",
            verticalAlign: "middle",
        });
        this.titleText.mesh.position.set(-width * 0.06, height * 0.28, 0.012);
        this.add(this.titleText.mesh);
        this.bodyText = createTextPlane("", width * 0.86, height * 0.42, {
            fontSizePx: 38,
            lineHeightPx: 48,
            textColor: "#bfefff",
            fontWeight: "600",
            align: "left",
            verticalAlign: "top",
            maxLines: 7,
        });
        this.bodyText.mesh.position.set(0, 0.018, 0.012);
        this.add(this.bodyText.mesh);
        this.primaryButton = createSpatialButton({
            width: 0.15,
            height: 0.052,
            label: "Continue",
            plateColor: 0x0b2a52,
            emissiveColor: 0x4edbff,
            glowColor: 0x1aa8ff,
            labelScale: 0.85,
        });
        this.primaryButton.root.position.set(width * 0.14, -height * 0.34, 0.018);
        this.add(this.primaryButton.root);
        this.secondaryButton = createSpatialButton({
            width: 0.15,
            height: 0.052,
            label: "Skip",
            plateColor: 0x0b2340,
            emissiveColor: 0x82dfff,
            glowColor: 0x0d92f2,
            labelScale: 0.85,
        });
        this.secondaryButton.root.position.set(-width * 0.02, -height * 0.34, 0.018);
        this.add(this.secondaryButton.root);
        this.closeButton = createSpatialButton({
            width: 0.06,
            height: 0.052,
            label: "×",
            plateColor: 0x2a1020,
            emissiveColor: 0xff80a5,
            glowColor: 0xff5b86,
            labelScale: 1,
        });
        this.closeButton.root.position.set(width * 0.4, height * 0.28, 0.018);
        this.add(this.closeButton.root);
        const tetherGeometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
        this.tether = new THREE.Line(tetherGeometry, new THREE.LineBasicMaterial({ color: 0x61dfff, transparent: true, opacity: 0.8 }));
        this.add(this.tether);
    }
    setStep(step) {
        this.currentStep = step;
        this.target = step?.target ?? null;
        this.visible = !!step;
        if (!step)
            return;
        this.titleText.update(step.title);
        this.bodyText.update(step.body);
        this.primaryButton.setText(step.actionLabel ?? "Continue");
        this.secondaryButton.setText(step.secondaryLabel ?? "Skip");
    }
    setAnchorOffset(offset) {
        this.anchorOffset.set(offset.x, offset.y, offset.z);
    }
    update(dt, camera) {
        if (!this.visible || !this.currentStep)
            return;
        if (this.target) {
            this.target.getWorldPosition(TMP_V0);
            this.desiredPosition.copy(TMP_V0).add(this.anchorOffset);
            this.desiredLookAt.copy(TMP_V0);
        }
        this.position.lerp(this.desiredPosition, 1 - Math.exp(-8 * Math.max(0.001, dt)));
        void camera;
        this.lookAt(this.desiredLookAt);
        this.updateTether();
        this.primaryButton.updateWorldHit();
        this.secondaryButton.updateWorldHit();
        this.closeButton.updateWorldHit();
    }
    activate(kind) {
        if (!this.currentStep)
            return;
        if (kind === "close") {
            this.onEvent?.({ type: "closed", stepId: this.currentStep.id });
            return;
        }
        this.onEvent?.({ type: kind, stepId: this.currentStep.id });
    }
    updateTether() {
        if (!this.target)
            return;
        const points = this.tether.geometry.attributes.position;
        this.target.getWorldPosition(TMP_V0);
        this.localToWorld(TMP_V1.set(0, -0.11, 0));
        points.setXYZ(0, this.worldToLocal(TMP_V1.clone()).x, this.worldToLocal(TMP_V1.clone()).y, this.worldToLocal(TMP_V1.clone()).z);
        const localTarget = this.worldToLocal(TMP_V0.clone());
        points.setXYZ(1, localTarget.x, localTarget.y, localTarget.z);
        points.needsUpdate = true;
    }
}
