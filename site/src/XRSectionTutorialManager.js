import * as THREE from "three";
import { SpatialSectionTutorialGuide } from "./SpatialSectionTutorialGuide.js";
export class XRSectionTutorialManager extends THREE.Group {
    object3d = this;
    guide;
    sequences = new Map();
    onComplete;
    onDismiss;
    onStep;
    mode;
    currentSection = "home";
    currentIndex = -1;
    running = false;
    constructor(options = {}) {
        super();
        this.name = "XRSectionTutorialManager";
        this.mode = options.mode ?? "tutorial";
        this.onComplete = options.onComplete;
        this.onDismiss = options.onDismiss;
        this.onStep = options.onStep;
        this.guide = new SpatialSectionTutorialGuide({
            onEvent: (event) => {
                if (event.type === "primary")
                    this.next();
                else if (event.type === "secondary" || event.type === "closed")
                    this.dismissCurrent();
            },
        });
        this.guide.visible = false;
        this.add(this.guide);
    }
    setMode(mode) { this.mode = mode; }
    getMode() { return this.mode; }
    registerSection(section, targets) {
        this.sequences.set(section, targets.map((target) => ({
            id: target.id,
            title: target.title,
            body: target.body,
            actionLabel: target.actionLabel,
            secondaryLabel: target.secondaryLabel,
            target: target.object,
        })));
    }
    start(section) {
        if (this.mode !== "tutorial")
            return;
        const sequence = this.sequences.get(section);
        if (!sequence?.length)
            return;
        this.currentSection = section;
        this.currentIndex = 0;
        this.running = true;
        this.guide.setStep(sequence[0]);
        this.onStep?.(sequence[0]);
    }
    next() {
        if (!this.running)
            return;
        const sequence = this.sequences.get(this.currentSection);
        if (!sequence)
            return;
        this.currentIndex += 1;
        if (this.currentIndex >= sequence.length) {
            this.finish();
            return;
        }
        this.guide.setStep(sequence[this.currentIndex]);
        this.onStep?.(sequence[this.currentIndex]);
    }
    dismissCurrent() {
        const sequence = this.sequences.get(this.currentSection);
        const step = sequence?.[this.currentIndex];
        if (step)
            this.onDismiss?.(this.currentSection, step.id);
        this.finish(false);
    }
    finish(notify = true) {
        const wasRunning = this.running;
        this.running = false;
        this.currentIndex = -1;
        this.guide.setStep(null);
        if (notify && wasRunning)
            this.onComplete?.(this.currentSection);
    }
    getCurrentStep() {
        const sequence = this.sequences.get(this.currentSection);
        return sequence?.[this.currentIndex] ?? null;
    }
    update(dt, camera) {
        if (!this.running)
            return;
        this.guide.update(dt, camera ?? null);
    }
}
