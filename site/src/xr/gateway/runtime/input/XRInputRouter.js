import { mapRawGamepad } from "./XRGamepadProfiles.js";
import { createRepeatState, resetRepeat, updatePositiveRepeat, updateSignedRepeat } from "./JoystickRepeater.js";
export const DEFAULT_BINDINGS = Object.freeze({
    left: Object.freeze({
        thumbstickX: "horizontalMove",
        thumbstickDown: "softDrop",
        thumbstickUp: "none",
        primaryButton: "hold",
        secondaryButton: "rotateCounterclockwise",
        thumbstickClick: "pause",
        trigger: "raySelect",
        grip: "none",
    }),
    right: Object.freeze({
        thumbstickX: "none",
        thumbstickDown: "none",
        thumbstickUp: "none",
        primaryButton: "rotateClockwise",
        secondaryButton: "hardDrop",
        thumbstickClick: "pause",
        trigger: "raySelect",
        grip: "none",
    }),
});
function createHandState(hand) {
    return {
        hand,
        connected: false,
        profiles: [],
        thumbstickX: 0,
        thumbstickY: 0,
        triggerPressed: false,
        gripPressed: false,
        primaryPressed: false,
        secondaryPressed: false,
        thumbstickPressed: false,
        horizontalRepeat: createRepeatState(),
        verticalRepeat: createRepeatState(),
    };
}
function createPreviousButtons() {
    return { trigger: false, grip: false, primary: false, secondary: false, thumbstick: false, upEngaged: false };
}
export class XRInputRouter {
    constructor(bindings = DEFAULT_BINDINGS) {
        this.states = {
            left: createHandState("left"),
            right: createHandState("right"),
        };
        this.previous = {
            left: createPreviousButtons(),
            right: createPreviousButtons(),
        };
        this.primed = { left: false, right: false };
        this.commands = [];
        this.menuCommands = [];
        this.contextValue = "launcher";
        this.lastActionValue = "NONE";
        this.bindings = bindings;
    }
    get context() {
        return this.contextValue;
    }
    setContext(context) {
        if (context === this.contextValue)
            return;
        this.contextValue = context;
        this.commands.length = 0;
        this.menuCommands.length = 0;
        // Context changes stop repeats without erasing physical button history.
        // Preserving edge state prevents a held pause button from immediately
        // issuing the opposite command on the first frame after a transition.
        for (const hand of ["left", "right"]) {
            resetRepeat(this.states[hand].horizontalRepeat);
            resetRepeat(this.states[hand].verticalRepeat);
        }
    }
    connect(hand, profiles) {
        const state = this.states[hand];
        state.connected = true;
        state.profiles = [...profiles];
        this.resetHandTransient(hand);
        this.primed[hand] = false;
    }
    disconnect(hand) {
        const state = this.states[hand];
        state.connected = false;
        state.profiles = [];
        this.resetHandTransient(hand);
        this.primed[hand] = false;
    }
    updateHand(hand, frame, deltaSeconds) {
        const state = this.states[hand];
        if (!state.connected)
            return;
        const mapped = mapRawGamepad(hand, state.profiles, frame);
        state.thumbstickX = mapped.x;
        state.thumbstickY = mapped.y;
        state.triggerPressed = mapped.trigger;
        state.gripPressed = mapped.grip;
        state.primaryPressed = mapped.primary;
        state.secondaryPressed = mapped.secondary;
        state.thumbstickPressed = mapped.thumbstick;
        const previous = this.previous[hand];
        if (!this.primed[hand]) {
            // The first frame after connect, reconnect, session reset, or re-entry
            // establishes the physical baseline. Held controls cannot become ghost
            // edge presses or stuck movement during lifecycle transitions.
            previous.trigger = mapped.trigger;
            previous.grip = mapped.grip;
            previous.primary = mapped.primary;
            previous.secondary = mapped.secondary;
            previous.thumbstick = mapped.thumbstick;
            previous.upEngaged = mapped.y <= -0.76;
            resetRepeat(state.horizontalRepeat);
            resetRepeat(state.verticalRepeat);
            this.primed[hand] = true;
            return;
        }
        const bindings = this.effectiveBindings(hand);
        if (this.contextValue === "menu") {
            updateSignedRepeat(state.horizontalRepeat, mapped.x, deltaSeconds, (direction) => {
                this.menuCommands.push({ type: "MENU_STEP", direction, source: hand });
                this.lastActionValue = `MENU STEP ${direction > 0 ? "+1" : "-1"} / ${hand.toUpperCase()}`;
            });
            resetRepeat(state.verticalRepeat);
            previous.upEngaged = false;
        }
        else if (this.contextValue === "playing") {
            if (bindings.thumbstickX === "horizontalMove") {
                updateSignedRepeat(state.horizontalRepeat, mapped.x, deltaSeconds, (direction) => {
                    this.enqueue({ type: "MOVE", direction, source: hand });
                });
            }
            else {
                resetRepeat(state.horizontalRepeat);
            }
            if (bindings.thumbstickDown === "softDrop") {
                updatePositiveRepeat(state.verticalRepeat, mapped.y, deltaSeconds, () => {
                    this.enqueue({ type: "SOFT_DROP", source: hand });
                });
            }
            else {
                resetRepeat(state.verticalRepeat);
            }
            const upEngaged = mapped.y <= -0.76;
            if (bindings.thumbstickUp === "hardDrop" && upEngaged && !previous.upEngaged) {
                this.enqueue({ type: "HARD_DROP", source: hand });
            }
            previous.upEngaged = upEngaged;
            this.emitButtonEdge(hand, bindings.primaryButton, mapped.primary, previous.primary);
            this.emitButtonEdge(hand, bindings.secondaryButton, mapped.secondary, previous.secondary);
            this.emitButtonEdge(hand, bindings.thumbstickClick, mapped.thumbstick, previous.thumbstick);
            this.emitButtonEdge(hand, bindings.grip, mapped.grip, previous.grip);
        }
        else {
            resetRepeat(state.horizontalRepeat);
            resetRepeat(state.verticalRepeat);
            previous.upEngaged = false;
            if (this.contextValue === "paused") {
                this.emitButtonEdge(hand, bindings.thumbstickClick, mapped.thumbstick, previous.thumbstick);
            }
        }
        previous.trigger = mapped.trigger;
        previous.grip = mapped.grip;
        previous.primary = mapped.primary;
        previous.secondary = mapped.secondary;
        previous.thumbstick = mapped.thumbstick;
    }
    consumeMenuCommands() {
        if (this.menuCommands.length === 0)
            return [];
        return this.menuCommands.splice(0, this.menuCommands.length);
    }
    consumeCommands() {
        if (this.commands.length === 0)
            return [];
        return this.commands.splice(0, this.commands.length);
    }
    resetAll() {
        this.commands.length = 0;
        this.menuCommands.length = 0;
        this.lastActionValue = "NONE";
        this.resetHandTransient("left");
        this.resetHandTransient("right");
        this.primed.left = false;
        this.primed.right = false;
    }
    getDiagnostics() {
        return {
            context: this.contextValue,
            lastAction: this.lastActionValue,
            left: this.snapshot("left"),
            right: this.snapshot("right"),
        };
    }
    effectiveBindings(hand) {
        const configured = this.bindings[hand];
        const other = hand === "left" ? "right" : "left";
        if (this.states[other].connected)
            return configured;
        // One-controller fallback keeps the remaining hand able to move, drop and pause.
        return {
            ...configured,
            thumbstickX: "horizontalMove",
            thumbstickDown: "softDrop",
            thumbstickUp: "hardDrop",
        };
    }
    emitButtonEdge(hand, action, current, previous) {
        if (!current || previous)
            return;
        switch (action) {
            case "hardDrop":
                this.enqueue({ type: "HARD_DROP", source: hand });
                break;
            case "rotateClockwise":
                this.enqueue({ type: "ROTATE", direction: 1, source: hand });
                break;
            case "rotateCounterclockwise":
                this.enqueue({ type: "ROTATE", direction: -1, source: hand });
                break;
            case "hold":
                this.enqueue({ type: "HOLD", source: hand });
                break;
            case "pause":
                this.enqueue({ type: "PAUSE", source: hand });
                break;
            default:
                break;
        }
    }
    enqueue(command) {
        this.commands.push(command);
        this.lastActionValue = command.type === "MOVE" || command.type === "ROTATE"
            ? `${command.type} ${command.direction > 0 ? "+1" : "-1"} / ${command.source.toUpperCase()}`
            : `${command.type} / ${command.source.toUpperCase()}`;
    }
    resetHandTransient(hand) {
        const state = this.states[hand];
        state.thumbstickX = 0;
        state.thumbstickY = 0;
        state.triggerPressed = false;
        state.gripPressed = false;
        state.primaryPressed = false;
        state.secondaryPressed = false;
        state.thumbstickPressed = false;
        resetRepeat(state.horizontalRepeat);
        resetRepeat(state.verticalRepeat);
        this.previous[hand] = createPreviousButtons();
    }
    snapshot(hand) {
        const state = this.states[hand];
        return {
            ...state,
            profiles: [...state.profiles],
            horizontalRepeat: { ...state.horizontalRepeat },
            verticalRepeat: { ...state.verticalRepeat },
        };
    }
}
