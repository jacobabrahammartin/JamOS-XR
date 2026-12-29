import * as THREE from "three";
import { XRAgentGuidancePresenter } from "./XRAgentGuidancePresenter.js";
export class XRAutonomousJamOSAgent extends THREE.Group {
    object3d = this;
    presenter;
    steps = [];
    mode = "off";
    active = false;
    stepIndex = -1;
    constructor() {
        super();
        this.name = "XRAutonomousJamOSAgent";
        this.presenter = new XRAgentGuidancePresenter();
        this.presenter.visible = false;
        this.add(this.presenter);
    }
    setMode(mode) { this.mode = mode; }
    getMode() { return this.mode; }
    setSteps(steps) {
        this.steps.length = 0;
        this.steps.push(...steps);
    }
    start() {
        if (this.mode === "off" || !this.steps.length)
            return;
        this.active = true;
        this.stepIndex = 0;
        this.showStep();
    }
    stop() {
        this.active = false;
        this.stepIndex = -1;
        this.presenter.hide();
    }
    next() {
        if (!this.active)
            return;
        this.stepIndex += 1;
        if (this.stepIndex >= this.steps.length) {
            this.stop();
            return;
        }
        this.showStep();
    }
    showStep() {
        const step = this.steps[this.stepIndex];
        if (!step)
            return;
        this.presenter.setAnchor(step.target ?? null);
        this.presenter.present({ title: step.title, body: step.body, state: "active" });
    }
    getCurrentStep() {
        return this.steps[this.stepIndex] ?? null;
    }
    update(dt, camera) {
        if (!this.active)
            return;
        this.presenter.update(dt, camera ?? null);
    }
}
