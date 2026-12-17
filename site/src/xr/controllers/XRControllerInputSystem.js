function createButtonSample() {
    return { pressed: false, touched: false, value: 0, justPressed: false, justReleased: false };
}
function createSourceState() {
    return {
        previousSelect: false,
        previousSqueeze: false,
        sample: {
            select: createButtonSample(),
            squeeze: createButtonSample(),
        },
    };
}
function updateButtonSample(out, button, previousPressed) {
    const value = Number(button?.value ?? (button?.pressed ? 1 : 0)) || 0;
    const pressed = !!button?.pressed || value > 0.65;
    out.pressed = pressed;
    out.touched = !!button?.touched;
    out.value = value;
    out.justPressed = pressed && !previousPressed;
    out.justReleased = !pressed && previousPressed;
}
export class XRControllerInputSystem {
    // PASS69.217 — WebXR input-source objects are stable for the lifetime of a
    // connected controller. Keying directly by object identity avoids rebuilding
    // profile/gamepad strings and allocating nested result objects every frame.
    stateBySource = new WeakMap();
    disconnectedState = createSourceState();
    sample(source) {
        let state = this.disconnectedState;
        if (source && (typeof source === "object" || typeof source === "function")) {
            const existing = this.stateBySource.get(source);
            state = existing ?? createSourceState();
            if (!existing)
                this.stateBySource.set(source, state);
        }
        const buttons = source?.gamepad?.buttons;
        updateButtonSample(state.sample.select, buttons?.[0], state.previousSelect);
        updateButtonSample(state.sample.squeeze, buttons?.[1], state.previousSqueeze);
        state.previousSelect = state.sample.select.pressed;
        state.previousSqueeze = state.sample.squeeze.pressed;
        return state.sample;
    }
    reset(source) {
        if (source && (typeof source === "object" || typeof source === "function")) {
            this.stateBySource.delete(source);
            return;
        }
        this.stateBySource = new WeakMap();
        this.disconnectedState.previousSelect = false;
        this.disconnectedState.previousSqueeze = false;
        updateButtonSample(this.disconnectedState.sample.select, null, false);
        updateButtonSample(this.disconnectedState.sample.squeeze, null, false);
    }
}
