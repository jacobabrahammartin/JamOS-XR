import * as THREE from 'three';
function runtimeNow() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
}
function smoothstep01(value) {
    const t = THREE.MathUtils.clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
}
function easeOutExpo(value) {
    const t = THREE.MathUtils.clamp(value, 0, 1);
    return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}
function easeInCubic(value) {
    const t = THREE.MathUtils.clamp(value, 0, 1);
    return t * t * t;
}
/**
 * Generic finite, update-driven origin-scale animator inspired by the restrained
 * overshoot/settle motion of mid-2000s Aqua-era Mac UI. It is the sole writer
 * of the supplied animation root's uniform scale and owns no panel lifecycle,
 * interaction, text, or feature-specific state.
 */
export class XRAquaOriginScaleAnimator {
    target;
    openDurationMs;
    closeDurationMs;
    closedScale;
    openOvershootScale;
    openSettleScale;
    closeAnticipationScale;
    requestFrameCallback;
    phase = 'closed';
    startedAtMs = 0;
    startScale = 1;
    reason = 'constructed-closed';
    revision = 0;
    resolver = null;
    constructor(target, options = {}) {
        this.target = target;
        this.openDurationMs = Math.max(120, options.openDurationMs ?? 560);
        this.closeDurationMs = Math.max(120, options.closeDurationMs ?? 480);
        this.closedScale = Math.max(0.0001, options.closedScale ?? 0.001);
        this.openOvershootScale = Math.max(1, options.openOvershootScale ?? 1.075);
        this.openSettleScale = THREE.MathUtils.clamp(options.openSettleScale ?? 0.985, 0.9, 1);
        this.closeAnticipationScale = Math.max(1, options.closeAnticipationScale ?? 1.05);
        this.requestFrameCallback = options.requestFrame;
        this.snapClosed('constructor');
    }
    startOpen(reason = 'open') {
        if (this.phase === 'disposed')
            return Promise.resolve(false);
        if (this.phase === 'open')
            return Promise.resolve(true);
        return this.begin('opening', reason);
    }
    startClose(reason = 'close') {
        if (this.phase === 'disposed')
            return Promise.resolve(false);
        if (this.phase === 'closed')
            return Promise.resolve(true);
        return this.begin('closing', reason);
    }
    update(nowMs = runtimeNow()) {
        if (this.phase !== 'opening' && this.phase !== 'closing')
            return false;
        const duration = this.phase === 'opening' ? this.openDurationMs : this.closeDurationMs;
        const progress = THREE.MathUtils.clamp((nowMs - this.startedAtMs) / duration, 0, 1);
        const nextScale = this.phase === 'opening'
            ? this.sampleOpening(progress)
            : this.sampleClosing(progress);
        this.target.scale.setScalar(Math.max(this.closedScale, nextScale));
        this.target.updateMatrix();
        if (progress < 1) {
            this.requestFrame(`aqua-scale-${this.phase}`);
            return true;
        }
        if (this.phase === 'opening') {
            this.target.scale.setScalar(1);
            this.phase = 'open';
        }
        else {
            this.target.scale.setScalar(this.closedScale);
            this.phase = 'closed';
        }
        this.target.updateMatrix();
        const resolve = this.resolver;
        this.resolver = null;
        resolve?.(true);
        return true;
    }
    cancel(reason = 'cancelled') {
        if (this.phase !== 'opening' && this.phase !== 'closing')
            return;
        this.revision += 1;
        this.reason = reason;
        const resolve = this.resolver;
        this.resolver = null;
        this.phase = this.target.scale.x <= this.closedScale * 1.5 ? 'closed' : 'open';
        resolve?.(false);
    }
    snapClosed(reason = 'snap-closed') {
        if (this.phase === 'disposed')
            return;
        this.cancel(`${reason}:cancel-active`);
        this.target.scale.setScalar(this.closedScale);
        this.target.updateMatrix();
        this.phase = 'closed';
        this.reason = reason;
    }
    snapOpen(reason = 'snap-open') {
        if (this.phase === 'disposed')
            return;
        this.cancel(`${reason}:cancel-active`);
        this.target.scale.setScalar(1);
        this.target.updateMatrix();
        this.phase = 'open';
        this.reason = reason;
    }
    hasActiveFrameWork() {
        return this.phase === 'opening' || this.phase === 'closing';
    }
    getPhase() {
        return this.phase;
    }
    getReport() {
        return {
            owner: 'XRAquaOriginScaleAnimator',
            phase: this.phase,
            scale: this.target.scale.x,
            openDurationMs: this.openDurationMs,
            closeDurationMs: this.closeDurationMs,
            closedScale: this.closedScale,
            openOvershootScale: this.openOvershootScale,
            openSettleScale: this.openSettleScale,
            closeAnticipationScale: this.closeAnticipationScale,
            revision: this.revision,
            reason: this.reason,
            activeFrameWork: this.hasActiveFrameWork(),
        };
    }
    dispose() {
        if (this.phase === 'disposed')
            return;
        this.cancel('dispose');
        this.target.scale.setScalar(this.closedScale);
        this.phase = 'disposed';
    }
    begin(phase, reason) {
        this.cancel(`${reason}:replace-active-animation`);
        this.phase = phase;
        this.reason = reason;
        this.startedAtMs = runtimeNow();
        this.startScale = Math.max(this.closedScale, this.target.scale.x);
        this.revision += 1;
        const promise = new Promise((resolve) => {
            this.resolver = resolve;
        });
        this.requestFrame(`aqua-scale-${phase}-start`);
        return promise;
    }
    sampleOpening(progress) {
        if (progress <= 0.68) {
            return THREE.MathUtils.lerp(this.startScale, this.openOvershootScale, easeOutExpo(progress / 0.68));
        }
        if (progress <= 0.86) {
            return THREE.MathUtils.lerp(this.openOvershootScale, this.openSettleScale, smoothstep01((progress - 0.68) / 0.18));
        }
        return THREE.MathUtils.lerp(this.openSettleScale, 1, smoothstep01((progress - 0.86) / 0.14));
    }
    sampleClosing(progress) {
        if (progress <= 0.16) {
            return THREE.MathUtils.lerp(this.startScale, this.openSettleScale, smoothstep01(progress / 0.16));
        }
        if (progress <= 0.34) {
            return THREE.MathUtils.lerp(this.openSettleScale, this.closeAnticipationScale, smoothstep01((progress - 0.16) / 0.18));
        }
        return THREE.MathUtils.lerp(this.closeAnticipationScale, this.closedScale, easeInCubic((progress - 0.34) / 0.66));
    }
    requestFrame(reason) {
        this.requestFrameCallback?.(reason);
    }
}
