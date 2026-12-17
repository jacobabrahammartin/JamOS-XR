/**
 * PASS69.143 — Projects dock/media elevator only.
 *
 * This authority has no folder state and no project-card ownership. It owns one
 * visual progress value: 0 is the authored rest pose and 1 is the raised dock /
 * collapsed media pose. XRProjectFolderPresenter issues explicit destination
 * commands; the dock and media presenters apply the resulting progress.
 */
export const XR_PROJECT_ELEVATOR_TIMING = {
    raiseSeconds: 1.05,
    restoreSeconds: 0.72,
};
function clamp01(value) {
    return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}
function moveProgress(current, target, durationSeconds, deltaSeconds) {
    const duration = Math.max(0.001, Number(durationSeconds) || 0.001);
    const step = Math.max(0, Number(deltaSeconds) || 0) / duration;
    if (current < target)
        return Math.min(target, current + step);
    if (current > target)
        return Math.max(target, current - step);
    return target;
}
export class XRProjectElevatorAuthority {
    dockPresenter = null;
    mediaPresenter = null;
    progress = 0;
    targetProgress = 0;
    setTargets(targets) {
        if ("dockPresenter" in targets)
            this.dockPresenter = targets.dockPresenter ?? null;
        if ("mediaPresenter" in targets)
            this.mediaPresenter = targets.mediaPresenter ?? null;
        this.present();
    }
    raiseDockAndMedia() {
        this.targetProgress = 1;
    }
    restoreDockAndMedia() {
        this.targetProgress = 0;
    }
    resetToRestImmediately() {
        this.progress = 0;
        this.targetProgress = 0;
        this.present();
    }
    update(deltaSeconds) {
        if (!this.hasActiveAnimation())
            return false;
        const duration = this.targetProgress > this.progress
            ? XR_PROJECT_ELEVATOR_TIMING.raiseSeconds
            : XR_PROJECT_ELEVATOR_TIMING.restoreSeconds;
        const next = clamp01(moveProgress(this.progress, this.targetProgress, duration, deltaSeconds));
        if (Math.abs(next - this.progress) <= 0.000001)
            return false;
        this.progress = next;
        if (Math.abs(this.progress - this.targetProgress) <= 0.000001)
            this.progress = this.targetProgress;
        this.present();
        return true;
    }
    hasActiveAnimation() {
        return Math.abs(this.progress - this.targetProgress) > 0.000001;
    }
    isAtRest() {
        return this.targetProgress === 0 && this.progress <= 0.000001;
    }
    isRaised() {
        return this.targetProgress === 1 && this.progress >= 0.999999;
    }
    getProgress() {
        return this.progress;
    }
    present() {
        this.dockPresenter?.presentElevatorProgress(this.progress);
        this.mediaPresenter?.presentElevatorProgress(this.progress);
    }
}
export default XRProjectElevatorAuthority;
