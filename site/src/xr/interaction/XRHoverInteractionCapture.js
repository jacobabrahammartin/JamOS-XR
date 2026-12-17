function defaultNowMs() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}

/**
 * Small reusable XR hover ownership helper.
 *
 * Physical hover enters are committed immediately. Physical leaves are allowed a
 * short grace window (and optional minimum hold from enter) before the logical
 * hover is released. This keeps fast visual motion from tearing down the very
 * interaction that caused it, while never moving or overriding the user's real
 * cursor/controller pose.
 */
export class XRHoverInteractionCapture {
    states = new Map();
    requestFiniteFrameWork;
    now;
    releaseGraceMs;
    minimumHoldMs;
    id;
    constructor(options = {}) {
        this.id = String(options.id ?? "XRHoverInteractionCapture");
        this.requestFiniteFrameWork = typeof options.requestFiniteFrameWork === "function"
            ? options.requestFiniteFrameWork
            : () => undefined;
        this.now = typeof options.now === "function" ? options.now : defaultNowMs;
        this.releaseGraceMs = Math.max(0, Number(options.releaseGraceMs) || 0);
        this.minimumHoldMs = Math.max(0, Number(options.minimumHoldMs) || 0);
    }
    present(key, physicalHovered, commit) {
        const captureKey = String(key ?? "");
        if (!captureKey || typeof commit !== "function")
            return;
        const now = this.now();
        let state = this.states.get(captureKey);
        if (!state) {
            state = {
                physicalHovered: false,
                logicalHovered: false,
                enteredAt: 0,
                releaseAt: 0,
                commit,
            };
            this.states.set(captureKey, state);
        }
        state.commit = commit;
        const wasPhysicalHovered = state.physicalHovered;
        state.physicalHovered = !!physicalHovered;
        if (state.physicalHovered) {
            state.releaseAt = 0;
            if (!state.logicalHovered) {
                state.logicalHovered = true;
                state.enteredAt = now;
                state.commit(true, { key: captureKey, reason: "physical-enter" });
            }
            return;
        }
        if (!state.logicalHovered) {
            this.states.delete(captureKey);
            return;
        }
        if (wasPhysicalHovered || state.releaseAt <= 0) {
            const minimumHoldUntil = state.enteredAt + this.minimumHoldMs;
            state.releaseAt = Math.max(now + this.releaseGraceMs, minimumHoldUntil);
            this.requestFiniteFrameWork(`${this.id}:release-pending:${captureKey}`);
        }
    }
    update() {
        const now = this.now();
        let pending = false;
        for (const [key, state] of this.states) {
            if (state.physicalHovered) {
                if (state.logicalHovered)
                    continue;
                this.states.delete(key);
                continue;
            }
            if (!state.logicalHovered) {
                this.states.delete(key);
                continue;
            }
            if (state.releaseAt > now) {
                pending = true;
                continue;
            }
            state.logicalHovered = false;
            state.releaseAt = 0;
            state.commit(false, { key, reason: "capture-release" });
            this.states.delete(key);
        }
        if (pending)
            this.requestFiniteFrameWork(`${this.id}:release-pending`);
        return pending;
    }
    hasActiveFrameWork() {
        for (const state of this.states.values()) {
            if (state.logicalHovered && !state.physicalHovered && state.releaseAt > 0)
                return true;
        }
        return false;
    }
    reset(options = {}) {
        const emitLeave = options.emitLeave === true;
        if (emitLeave) {
            for (const [key, state] of this.states) {
                if (state.logicalHovered)
                    state.commit(false, { key, reason: "capture-reset" });
            }
        }
        this.states.clear();
    }
    getReport() {
        const now = this.now();
        return Object.freeze({
            role: "XRHoverInteractionCapture",
            id: this.id,
            releaseGraceMs: this.releaseGraceMs,
            minimumHoldMs: this.minimumHoldMs,
            activeCaptureCount: this.states.size,
            captures: Object.freeze([...this.states.entries()].map(([key, state]) => Object.freeze({
                key,
                physicalHovered: state.physicalHovered,
                logicalHovered: state.logicalHovered,
                releasePendingMs: state.releaseAt > 0 ? Math.max(0, Math.round(state.releaseAt - now)) : 0,
            }))),
            cursorOwnershipPolicy: "logical-hover-only-never-warps-physical-cursor-or-controller",
        });
    }
}

export default XRHoverInteractionCapture;
