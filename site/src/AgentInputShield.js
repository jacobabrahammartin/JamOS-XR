/**
 * AgentInputShield.ts
 * A high-performance "Logic Mask" that sits between the User's Mouse and the 3D World.
 *
 * When Active:
 * 1) CardRail ignores raycasts/picking entirely (saves CPU).
 * 2) Any active hover/drag momentum is force-reset (prevents "stuck popped" state).
 * 3) The cursor can still move visually (so it doesn't feel broken).
 *
 * Auto-Gating:
 * - Listens to "jamos:agent-mode-change" to lock/unlock with the Autonomous Agent lifecycle.
 * - Also supports temporary overrides via "jamos:agent-input-shield" (e.g., allow user to click bento subsections).
 */
import { JAMOS_EXPERIENCE_EVENT_AUTONOMOUS_SELECTED, JAMOS_EXPERIENCE_EVENT_OFF_SELECTED, JAMOS_EXPERIENCE_EVENT_TUTORIAL_SELECTED } from "./ExperienceModeEvents.js";
export class AgentInputShield {
    static instance = null;
    rail;
    isShieldActive = false;
    abortController = null;
    forceUnlockRail() {
        try {
            this.rail.setInputLocked(false);
        }
        catch { }
        try {
            this.rail.setXRInputLock?.(false);
        }
        catch { }
        try {
            document.body.style.cursor = "";
        }
        catch { }
    }
    isAutonomousRuntimeActive() {
        if (typeof window === "undefined")
            return false;
        try {
            const w = window;
            // Pass 69.5 final closure:
            // A stale __AUTO_AGENT_ACTIVE__ flag or stale body class by itself must
            // never be enough to lock CardRail.  The shield may only engage after
            // the autonomous runtime publishes a true runtime-active signal.
            return !!(w.__JAMOS_AUTONOMOUS_RUNTIME_ACTIVE__ === true ||
                w.__AUTO_AGENT_RUNNING__ === true);
        }
        catch {
            return false;
        }
    }
    canEnableShield() {
        if (this.isAutonomousRuntimeActive())
            return true;
        // The environment-mode chooser is allowed to select "automated" without
        // immediately making the user a passenger.  The shield may only lock the
        // rail after the autonomous runtime itself has started and published its
        // active state.  This prevents stale/early agent-input-shield events from
        // disabling CardRail after the chooser is dismissed.
        this.forceUnlockRail();
        return false;
    }
    constructor(rail) {
        this.rail = rail;
        this.bindToAgentState();
    }
    /** Initialize (or re-bind) the singleton shield. Safe to call multiple times. */
    static init(rail) {
        if (!AgentInputShield.instance) {
            AgentInputShield.instance = new AgentInputShield(rail);
        }
        else {
            AgentInputShield.instance.rail = rail;
        }
        return AgentInputShield.instance;
    }
    static getInstance() {
        if (!AgentInputShield.instance)
            throw new Error("AgentInputShield not initialized! Call init(rail) first.");
        return AgentInputShield.instance;
    }
    bindToAgentState() {
        if (typeof window === "undefined")
            return;
        this.abortController?.abort();
        this.abortController = new AbortController();
        const signal = this.abortController.signal;
        // Primary lifecycle gate (agent start/stop)
        window.addEventListener("jamos:agent-mode-change", (ev) => {
            const active = !!(ev && ev.detail && ev.detail.active);
            if (active && this.canEnableShield())
                this.enableShield();
            else
                this.disableShield();
        }, { signal });
        // Temporary overrides (e.g., allow user to click subsection bento icons)
        window.addEventListener("jamos:agent-input-shield", (ev) => {
            const enabled = (ev && ev.detail && typeof ev.detail.enabled === "boolean") ? ev.detail.enabled : null;
            if (enabled === null)
                return;
            if (enabled && this.canEnableShield())
                this.enableShield();
            else
                this.disableShield();
        }, { signal });
        // Pass 69.38.11: experience mode uses three explicit events.  Tutorial/off
        // hard-release the shield; autonomous selection is only an intent until the
        // real agent runtime emits jamos:agent-mode-change active=true.
        window.addEventListener(JAMOS_EXPERIENCE_EVENT_TUTORIAL_SELECTED, () => this.disableShield(), { signal });
        window.addEventListener(JAMOS_EXPERIENCE_EVENT_OFF_SELECTED, () => this.disableShield(), { signal });
        window.addEventListener(JAMOS_EXPERIENCE_EVENT_AUTONOMOUS_SELECTED, () => {
            if (!this.isAutonomousRuntimeActive())
                this.disableShield();
        }, { signal });
        window.addEventListener("jamos:xr-mode-change", () => {
            if (!this.isShieldActive)
                this.forceUnlockRail();
        }, { signal });
    }
    /** ENGAGE SHIELDS — call when the Autonomous Agent starts. */
    enableShield() {
        if (!this.canEnableShield())
            return;
        if (this.isShieldActive)
            return;
        this.isShieldActive = true;
        try {
            this.rail.setInputLocked(true);
        }
        catch { }
        try {
            this.rail.setXRInputLock?.(true);
        }
        catch { }
        // Optional: visual confirmation (default cursor implies "system is driving")
        try {
            document.body.style.cursor = "default";
        }
        catch { }
        console.log("[AgentInputShield] Inputs Masked. User is now a passenger.");
    }
    /** DISENGAGE SHIELDS — call when the user takes back control. */
    disableShield() {
        const wasActive = this.isShieldActive;
        this.isShieldActive = false;
        this.forceUnlockRail();
        if (wasActive) {
            console.log("[AgentInputShield] Inputs Restored.");
        }
    }
    isActive() {
        return this.isShieldActive;
    }
    dispose() {
        this.disableShield();
        this.abortController?.abort();
        this.abortController = null;
        if (AgentInputShield.instance === this) {
            AgentInputShield.instance = null;
        }
    }
}
