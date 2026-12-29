export const XR_WRIST_PHASE = Object.freeze({
    DORMANT: 'dormant',
    RING_MATERIALIZING: 'ring-materializing',
    RING_SETTLING: 'ring-settling',
    CONTROLS_MATERIALIZING: 'controls-materializing',
    INTERFILLS_BOOTING: 'interfills-booting',
    BORDERS_WRITING: 'borders-writing',
    PRESENTED: 'presented',
    CONTROLS_DEMATERIALIZING: 'controls-dematerializing',
    RING_DEMATERIALIZING: 'ring-dematerializing',
});

export const DEFAULT_XR_WRIST_PHASE_DURATIONS_MS = Object.freeze({
    [XR_WRIST_PHASE.RING_MATERIALIZING]: 1900,
    [XR_WRIST_PHASE.RING_SETTLING]: 180,
    [XR_WRIST_PHASE.CONTROLS_MATERIALIZING]: 520,
    [XR_WRIST_PHASE.INTERFILLS_BOOTING]: 460,
    [XR_WRIST_PHASE.BORDERS_WRITING]: 520,
    [XR_WRIST_PHASE.CONTROLS_DEMATERIALIZING]: 520,
    [XR_WRIST_PHASE.RING_DEMATERIALIZING]: 1500,
});

function clamp01(value) {
    return Math.max(0, Math.min(1, Number(value) || 0));
}

function nextForwardPhase(phase) {
    switch (phase) {
        case XR_WRIST_PHASE.RING_MATERIALIZING: return XR_WRIST_PHASE.RING_SETTLING;
        case XR_WRIST_PHASE.RING_SETTLING: return XR_WRIST_PHASE.CONTROLS_MATERIALIZING;
        case XR_WRIST_PHASE.CONTROLS_MATERIALIZING: return XR_WRIST_PHASE.INTERFILLS_BOOTING;
        case XR_WRIST_PHASE.INTERFILLS_BOOTING: return XR_WRIST_PHASE.BORDERS_WRITING;
        case XR_WRIST_PHASE.BORDERS_WRITING: return XR_WRIST_PHASE.PRESENTED;
        case XR_WRIST_PHASE.CONTROLS_DEMATERIALIZING: return XR_WRIST_PHASE.RING_DEMATERIALIZING;
        case XR_WRIST_PHASE.RING_DEMATERIALIZING: return XR_WRIST_PHASE.DORMANT;
        default: return phase;
    }
}

function phaseDuration(phase, durations) {
    if (phase === XR_WRIST_PHASE.DORMANT || phase === XR_WRIST_PHASE.PRESENTED)
        return Number.POSITIVE_INFINITY;
    const value = Number(durations[phase]);
    if (!Number.isFinite(value) || value <= 0)
        throw new RangeError(`[XRWristPresentationMachine] invalid duration for ${phase}.`);
    return value;
}

function frozenState(revision, phase, handedness, startedAtMs, reason) {
    return Object.freeze({
        revision,
        phase,
        handedness: handedness === 'left' || handedness === 'right' ? handedness : null,
        startedAtMs: Number(startedAtMs) || 0,
        reason: String(reason || phase),
    });
}

export class XRWristPresentationMachine {
    constructor({ durations = DEFAULT_XR_WRIST_PHASE_DURATIONS_MS } = {}) {
        this.durations = Object.freeze({ ...DEFAULT_XR_WRIST_PHASE_DURATIONS_MS, ...(durations ?? {}) });
        this.listeners = new Set();
        this.state = frozenState(0, XR_WRIST_PHASE.DORMANT, null, 0, 'init');
    }

    getSnapshot(nowMs = performance.now()) {
        return Object.freeze({
            ...this.state,
            progress: this.getPhaseProgress(nowMs),
            transitionActive: this.hasActiveTransition(),
        });
    }

    subscribe(listener, emitCurrent = false) {
        if (typeof listener !== 'function')
            throw new TypeError('[XRWristPresentationMachine] listener must be a function.');
        this.listeners.add(listener);
        if (emitCurrent)
            listener(this.getSnapshot(), null);
        return () => this.listeners.delete(listener);
    }

    hasActiveTransition() {
        return this.state.phase !== XR_WRIST_PHASE.DORMANT && this.state.phase !== XR_WRIST_PHASE.PRESENTED;
    }

    getPhaseProgress(nowMs = performance.now()) {
        if (!this.hasActiveTransition())
            return this.state.phase === XR_WRIST_PHASE.PRESENTED ? 1 : 0;
        const duration = phaseDuration(this.state.phase, this.durations);
        return clamp01((Number(nowMs) - this.state.startedAtMs) / duration);
    }

    requestMaterialize(handedness = 'right', nowMs = performance.now(), reason = 'materialize-request') {
        if (this.state.phase !== XR_WRIST_PHASE.DORMANT)
            return false;
        const hand = handedness === 'left' ? 'left' : 'right';
        this.commit(XR_WRIST_PHASE.RING_MATERIALIZING, hand, nowMs, reason);
        return true;
    }

    requestDismiss(nowMs = performance.now(), reason = 'dismiss-request') {
        if (this.state.phase !== XR_WRIST_PHASE.PRESENTED)
            return false;
        this.commit(XR_WRIST_PHASE.CONTROLS_DEMATERIALIZING, this.state.handedness, nowMs, reason);
        return true;
    }

    advance(nowMs = performance.now()) {
        if (!this.hasActiveTransition())
            return this.getSnapshot(nowMs);
        if (this.getPhaseProgress(nowMs) < 1)
            return this.getSnapshot(nowMs);
        const currentPhase = this.state.phase;
        const next = nextForwardPhase(currentPhase);
        const hand = next === XR_WRIST_PHASE.DORMANT ? null : this.state.handedness;
        this.commit(next, hand, nowMs, `${currentPhase}-complete`);
        return this.getSnapshot(nowMs);
    }

    reset(nowMs = performance.now(), reason = 'reset') {
        this.commit(XR_WRIST_PHASE.DORMANT, null, nowMs, reason);
        return this.getSnapshot(nowMs);
    }

    commit(phase, handedness, nowMs, reason) {
        const previous = this.state;
        this.state = frozenState(previous.revision + 1, phase, handedness, nowMs, reason);
        const snapshot = this.getSnapshot(nowMs);
        for (const listener of Array.from(this.listeners)) {
            try {
                listener(snapshot, previous);
            }
            catch { }
        }
        return snapshot;
    }
}
