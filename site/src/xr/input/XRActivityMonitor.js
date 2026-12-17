// @ts-nocheck
const CONTROLLER_LEVEL_KEY_LEFT = "controller:left";
const CONTROLLER_LEVEL_KEY_RIGHT = "controller:right";
const CONTROLLER_LEVEL_KEY_NONE = "controller:none";
function controllerLevelKey(handedness) {
    if (handedness === "left")
        return CONTROLLER_LEVEL_KEY_LEFT;
    if (handedness === "right")
        return CONTROLLER_LEVEL_KEY_RIGHT;
    return CONTROLLER_LEVEL_KEY_NONE;
}
export class XRActivityMonitor {
    levels = new Map();
    recordController(sample) {
        const active = sample?.selectPressed || sample?.squeezePressed || sample?.buttonPressed || sample?.meaningfulMovement;
        this.recordControllerState(sample?.handedness ?? "none", !!active);
    }
    // PASS69.217 — scalar hot-path entry avoids a temporary sample object for
    // each connected controller on every XR frame. The legacy object API remains
    // available for compatibility with diagnostics/tests.
    recordControllerState(handedness, active) {
        const key = controllerLevelKey(handedness);
        this.levels.set(key, Math.max(this.levels.get(key) ?? 0, active ? 1 : 0.25));
    }
    recordHand(sample) {
        const key = `hand:${sample?.handedness ?? "none"}`;
        const active = sample?.tracked && ((sample?.pinchStrength ?? 0) > 0.05 || sample?.meaningfulMovement || sample?.rayHoverActive);
        this.levels.set(key, Math.max(this.levels.get(key) ?? 0, active ? 1 : 0.2));
    }
    getLevel(kind, handedness) {
        return this.levels.get(`${kind}:${handedness}`) ?? 0;
    }
    decay() {
        for (const [key, value] of this.levels) {
            const next = value * 0.92;
            if (next < 0.01)
                this.levels.delete(key);
            else
                this.levels.set(key, next);
        }
    }
    getDiagnostics() {
        return Object.fromEntries(this.levels);
    }
    reset() {
        this.levels.clear();
    }
}
