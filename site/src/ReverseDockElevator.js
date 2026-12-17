import * as THREE from "three";
const DEFAULTS = {
    downDistance: 0.30,
    blackBoxMinScaleY: 0.18,
    textMinScaleY: 0.24,
    openLambda: 18,
    closeLambda: 9,
    projectRouteOnly: true,
};
function clamp01(v) {
    return Math.max(0, Math.min(1, v));
}
function easeInOut(v) {
    const t = clamp01(v);
    return t * t * (3 - (2 * t));
}
export class ReverseDockElevator {
    rail;
    opts;
    target = 0;
    progress = 0;
    activeCardIndex = -1;
    lastAppliedCardIndex = -1;
    onVideoModalOpen = (event) => {
        const detail = event.detail || {};
        if (typeof detail.index === "number" && Number.isFinite(detail.index)) {
            this.activeCardIndex = detail.index;
        }
        else if (this.rail) {
            this.activeCardIndex = this.rail.getFocusedIndex();
        }
        this.target = 1;
    };
    onVideoModalChange = (event) => {
        const detail = event.detail || {};
        if (typeof detail.index === "number" && Number.isFinite(detail.index)) {
            this.activeCardIndex = detail.index;
        }
        else if (detail.open && this.rail) {
            this.activeCardIndex = this.rail.getFocusedIndex();
        }
        // Reverse with the modal itself. Waiting for close-complete made the dock and
        // black box remain compressed until after the video had already landed.
        this.target = detail.open ? 1 : 0;
    };
    onVideoModalCloseComplete = (event) => {
        const detail = event.detail || {};
        if (typeof detail.index === "number" && Number.isFinite(detail.index)) {
            this.activeCardIndex = detail.index;
        }
        this.target = 0;
    };
    constructor(rail, options = {}) {
        this.rail = rail;
        this.opts = { ...DEFAULTS, ...options };
        try {
            window.addEventListener("jamos:video-modal-open", this.onVideoModalOpen, { passive: true });
        }
        catch { }
        try {
            window.addEventListener("jamos:video-modal-change", this.onVideoModalChange, { passive: true });
        }
        catch { }
        try {
            window.addEventListener("jamos:video-modal-close-complete", this.onVideoModalCloseComplete, { passive: true });
        }
        catch { }
    }
    setRail(rail) {
        this.rail = rail;
    }
    dispose() {
        try {
            window.removeEventListener("jamos:video-modal-open", this.onVideoModalOpen);
        }
        catch { }
        try {
            window.removeEventListener("jamos:video-modal-change", this.onVideoModalChange);
        }
        catch { }
        try {
            window.removeEventListener("jamos:video-modal-close-complete", this.onVideoModalCloseComplete);
        }
        catch { }
        if (this.rail && this.lastAppliedCardIndex >= 0) {
            try {
                this.rail.clearReverseDockElevatorState(this.lastAppliedCardIndex);
            }
            catch { }
        }
        this.lastAppliedCardIndex = -1;
        this.activeCardIndex = -1;
        this.progress = 0;
        this.target = 0;
    }
    update(dt, route) {
        const rail = this.rail;
        if (!rail)
            return;
        if (this.opts.projectRouteOnly && route && route !== "projects") {
            this.resetAppliedState();
            return;
        }
        if (this.target === 0 && this.progress <= 0.001 && this.lastAppliedCardIndex < 0) {
            return;
        }
        const lambda = this.target > this.progress ? this.opts.openLambda : this.opts.closeLambda;
        this.progress = THREE.MathUtils.damp(this.progress, this.target, lambda, dt);
        if (Math.abs(this.progress - this.target) <= 0.001)
            this.progress = this.target;
        const hasEffect = this.target > 0 || this.progress > 0.001;
        if (!hasEffect) {
            this.resetAppliedState();
            return;
        }
        let index = this.activeCardIndex;
        if (!(typeof index === "number" && Number.isFinite(index) && index >= 0)) {
            index = rail.getFocusedIndex();
        }
        const eased = easeInOut(this.progress);
        rail.setReverseDockElevatorState(index, {
            dockOffsetY: -this.opts.downDistance * eased,
            descScaleY: THREE.MathUtils.lerp(1, this.opts.blackBoxMinScaleY, eased),
            descTextScaleY: THREE.MathUtils.lerp(1, this.opts.textMinScaleY, eased),
            typeProgOverride: clamp01(1 - eased),
        });
        if (this.lastAppliedCardIndex >= 0 && this.lastAppliedCardIndex !== index) {
            try {
                rail.clearReverseDockElevatorState(this.lastAppliedCardIndex);
            }
            catch { }
        }
        this.lastAppliedCardIndex = index;
        if (this.target === 0 && this.progress <= 0.001) {
            this.resetAppliedState();
        }
    }
    resetAppliedState() {
        const rail = this.rail;
        if (rail && this.lastAppliedCardIndex >= 0) {
            try {
                rail.clearReverseDockElevatorState(this.lastAppliedCardIndex);
            }
            catch { }
        }
        if (this.target === 0)
            this.activeCardIndex = -1;
        this.lastAppliedCardIndex = -1;
        if (this.target === 0)
            this.progress = 0;
    }
}
