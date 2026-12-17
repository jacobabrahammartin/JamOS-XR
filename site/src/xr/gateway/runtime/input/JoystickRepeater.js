export const DEFAULT_REPEAT_CONFIG = Object.freeze({
    engage: 0.55,
    release: 0.3,
    initialDelay: 0.17,
    repeatInterval: 0.065,
});
export function createRepeatState() {
    return { direction: 0, initialDelayRemaining: 0, repeatDelayRemaining: 0 };
}
export function resetRepeat(state) {
    state.direction = 0;
    state.initialDelayRemaining = 0;
    state.repeatDelayRemaining = 0;
}
export function applyDeadZone(value, deadZone = 0.18) {
    const magnitude = Math.abs(value);
    if (magnitude <= deadZone)
        return 0;
    const normalized = (magnitude - deadZone) / (1 - deadZone);
    return Math.sign(value) * Math.min(1, normalized);
}
export function updateSignedRepeat(state, rawValue, deltaSeconds, emit, config = DEFAULT_REPEAT_CONFIG) {
    const value = applyDeadZone(rawValue);
    const candidate = value <= -config.engage ? -1 : value >= config.engage ? 1 : 0;
    if (state.direction === 0) {
        if (candidate === 0)
            return;
        state.direction = candidate;
        state.initialDelayRemaining = config.initialDelay;
        state.repeatDelayRemaining = config.repeatInterval;
        emit(candidate);
        return;
    }
    if (Math.abs(value) <= config.release || Math.sign(value) !== state.direction) {
        resetRepeat(state);
        if (candidate !== 0) {
            state.direction = candidate;
            state.initialDelayRemaining = config.initialDelay;
            state.repeatDelayRemaining = config.repeatInterval;
            emit(candidate);
        }
        return;
    }
    let remaining = Math.max(0, Math.min(deltaSeconds, 0.1));
    if (state.initialDelayRemaining > 0) {
        const consumed = Math.min(remaining, state.initialDelayRemaining);
        state.initialDelayRemaining -= consumed;
        remaining -= consumed;
        if (state.initialDelayRemaining > 0)
            return;
    }
    state.repeatDelayRemaining -= remaining;
    while (state.repeatDelayRemaining <= 0) {
        emit(state.direction);
        state.repeatDelayRemaining += config.repeatInterval;
    }
}
export function updatePositiveRepeat(state, rawValue, deltaSeconds, emit, config = DEFAULT_REPEAT_CONFIG) {
    updateSignedRepeat(state, rawValue, deltaSeconds, (direction) => {
        if (direction === 1)
            emit();
    }, config);
    if (state.direction === -1)
        resetRepeat(state);
}
