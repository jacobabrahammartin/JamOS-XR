// @ts-nocheck

/**
 * Event-driven Restart gesture arbitration for the embedded Gateway.
 *
 * The donor Gateway distinguishes a quick Restart click from an intentional
 * sustained trigger hold. JamOS emits target.activate on trigger-down, so the
 * embedded bridge must not use activate as the Restart action. This arbiter
 * owns one finite timer only while Restart is physically pressed:
 *
 *   press-start -> arm long hold
 *   quick valid release -> Restart
 *   long threshold -> secret keyboard request exactly once
 *   release after long threshold -> consumed; never Restart
 *
 * There is no per-frame gesture polling and no idle timer.
 */
export class GatewayRestartPressGesture {
  constructor(options = {}) {
    this.longPressMs = Math.max(250, Number(options.longPressMs) || 1050);
    this.quickPressMaxMs = Math.max(50, Number(options.quickPressMaxMs) || 340);
    this.now = typeof options.now === "function"
      ? options.now
      : () => {
          try { return performance.now(); }
          catch { return Date.now(); }
        };
    this.schedule = typeof options.schedule === "function"
      ? options.schedule
      : (callback, delayMs) => setTimeout(callback, delayMs);
    this.cancelSchedule = typeof options.cancelSchedule === "function"
      ? options.cancelSchedule
      : (handle) => clearTimeout(handle);
    this.onQuickActivate = typeof options.onQuickActivate === "function" ? options.onQuickActivate : () => undefined;
    this.onLongActivate = typeof options.onLongActivate === "function" ? options.onLongActivate : () => undefined;
    this.onPresentation = typeof options.onPresentation === "function" ? options.onPresentation : () => undefined;

    this.phase = "idle";
    this.startedAt = 0;
    this.timerHandle = null;
    this.hovered = false;
  }

  setHovered(hovered) {
    this.hovered = !!hovered;
  }

  begin() {
    this.cancel("rearm", false);
    this.phase = "pressed";
    this.startedAt = this.now();
    this.onPresentation("holding");
    this.timerHandle = this.schedule(() => this.fireLong(), this.longPressMs);
  }

  release() {
    if (this.phase === "idle") return "none";
    const phase = this.phase;
    const elapsedMs = Math.max(0, this.now() - this.startedAt);
    this.clearTimer();
    this.phase = "idle";
    this.startedAt = 0;

    if (phase === "long-fired") {
      // The sustained gesture already owns the interaction. selectend must not
      // fall through to Restart after the keyboard has been requested.
      return "long";
    }

    const quick = this.hovered && elapsedMs <= this.quickPressMaxMs;
    this.onPresentation("idle");
    if (!quick) return "none";
    this.onQuickActivate();
    return "quick";
  }

  fireLong() {
    if (this.phase !== "pressed") return false;
    if (!this.hovered) {
      this.cancel("hover-invalid");
      return false;
    }
    this.clearTimer();
    this.phase = "long-fired";
    this.onPresentation("long-fired");
    this.onLongActivate();
    return true;
  }

  cancel(reason = "cancel", restorePresentation = true) {
    this.clearTimer();
    this.phase = "idle";
    this.startedAt = 0;
    if (restorePresentation) this.onPresentation("idle", reason);
  }

  dispose() {
    this.cancel("dispose", false);
    this.hovered = false;
  }

  clearTimer() {
    if (this.timerHandle === null || this.timerHandle === undefined) return;
    try { this.cancelSchedule(this.timerHandle); } catch {}
    this.timerHandle = null;
  }

  getDiagnostics() {
    return {
      phase: this.phase,
      hovered: this.hovered,
      timerArmed: this.timerHandle !== null && this.timerHandle !== undefined,
      longPressMs: this.longPressMs,
      quickPressMaxMs: this.quickPressMaxMs,
    };
  }
}
