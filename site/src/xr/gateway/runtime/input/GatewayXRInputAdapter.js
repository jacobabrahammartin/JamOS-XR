// @ts-nocheck
import { XRInputRouter } from "./XRInputRouter.js";

function createFrame() {
  return {
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 6 }, () => ({ pressed: false, value: 0 })),
  };
}
function writeButton(button, pressed) {
  button.pressed = !!pressed;
  button.value = pressed ? 1 : 0;
}

/**
 * Structural adapter: while the temporary Gateway runtime owns input, this
 * object translates JamOS controller state into Gateway's existing command
 * router. It does not create or poll a second WebXR controller system.
 */
export class GatewayXRInputAdapter {
  constructor(jamosInput) {
    this.jamosInput = jamosInput;
    this.router = new XRInputRouter();
    this.connected = { left: false, right: false };
    this.controllerByHand = { left: null, right: null };
    this.frames = { left: createFrame(), right: createFrame() };
  }

  setContext(context) { this.router.setContext(context); }

  update(deltaSeconds) {
    const states = this.jamosInput?.getControllerStates?.();
    this.controllerByHand.left = null;
    this.controllerByHand.right = null;
    if (states) {
      for (let index = 0; index < states.length; index += 1) {
        const state = states[index];
        const hand = state?.handedness;
        if ((hand !== "left" && hand !== "right") || state?.kind === "hand" || !state?.connected) continue;
        this.controllerByHand[hand] = state;
      }
    }
    this.updateHand("left", deltaSeconds);
    this.updateHand("right", deltaSeconds);
  }

  updateHand(hand, deltaSeconds) {
    const state = this.controllerByHand[hand];
    if (state && !this.connected[hand]) {
      this.router.connect(hand, ["meta-quest-touch"]);
      this.connected[hand] = true;
    } else if (!state && this.connected[hand]) {
      this.router.disconnect(hand);
      this.connected[hand] = false;
    }
    if (!state) return;
    const frame = this.frames[hand];
    const x = Number(state.rawThumbstickX ?? state.thumbstickX ?? 0);
    const y = Number(state.rawThumbstickY ?? state.thumbstickY ?? 0);
    frame.axes[0] = x; frame.axes[1] = y; frame.axes[2] = x; frame.axes[3] = y;
    writeButton(frame.buttons[0], state.selectPressed);
    writeButton(frame.buttons[1], state.squeezePressed);
    writeButton(frame.buttons[2], false);
    writeButton(frame.buttons[3], state.thumbstickPressed);
    writeButton(frame.buttons[4], state.auxPrimaryPressed);
    writeButton(frame.buttons[5], state.auxSecondaryPressed);
    this.router.updateHand(hand, frame, deltaSeconds);
  }

  consumeCommands() { return this.router.consumeCommands(); }
  reset() { this.router.resetAll(); }
  getController(hand) { return this.controllerByHand[hand] ?? null; }

  getViewerControllerWorldMatrix(hand, outMatrix) {
    const controller = this.getController(hand);
    if (!controller?.group) return false;
    controller.group.updateMatrixWorld?.(true);
    outMatrix.copy(controller.group.matrixWorld);
    return true;
  }

  pulse(hand, intensity = 0.35, durationMs = 35) {
    const controller = this.getController(hand);
    if (!controller) return;
    try { this.jamosInput?.pulseControllerHaptics?.(controller.index, intensity, durationMs); } catch {}
  }

  dispose() {
    if (this.connected.left) this.router.disconnect("left");
    if (this.connected.right) this.router.disconnect("right");
    this.connected.left = false;
    this.connected.right = false;
    this.controllerByHand.left = null;
    this.controllerByHand.right = null;
    this.router.resetAll();
  }
}
