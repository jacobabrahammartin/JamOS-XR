// @ts-nocheck
import * as THREE from "../three.js";
import { CanvasTextPanel } from "../ui/CanvasTextPanel.js";
import { WorldButton } from "../ui/WorldButton.js";
import { attachXRInteractionTarget, detachXRInteractionTarget } from "../../../../XRInteractionTargets.js";

const shorten = (value, max = 98) => {
  const text = String(value ?? "unknown").replace(/\s+/g, " ").trim();
  return text.length <= max ? text : `${text.slice(0, Math.max(0, max - 1))}…`;
};

/** Error-only XR surface. It is dynamically imported only after preparation fails. */
export class GatewayPrepDiagnosticPanel extends THREE.Group {
  constructor(options = {}) {
    super();
    this.name = "GatewayPrepDiagnosticPanel";
    this.elapsedSeconds = 0;
    this.returnRequested = false;
    this.scopeRoot = this;
    this.userData.jamosXRPlacementAuthority = "direct-child-of-XROverlayPanelSlot-local-origin";
    this.onReturn = typeof options.onReturn === "function" ? options.onReturn : () => undefined;

    this.panel = new CanvasTextPanel(1.48, 0.86, 1500, 880);
    this.panel.position.set(0, 0.04, 0.015);
    this.add(this.panel);

    this.returnButton = new WorldButton("RETURN TO JAM OS", "DEVELOPER MODE REMAINS LOCKED", 0.78, 0.17);
    this.returnButton.position.set(0, -0.52, 0.035);
    this.add(this.returnButton);

    attachXRInteractionTarget(this.returnButton.hitTarget, {
      id: "gateway-prep-diagnostic-return",
      kind: "gateway-prep-diagnostic-control",
      object: this.returnButton.hitTarget,
      root: this.scopeRoot,
      layer: "GATEWAY_XR_DIAGNOSTIC",
      priority: 1800,
      blocksRaycastBehind: true,
      acceptedModalities: ["controller"],
      acceptedInteractionTypes: ["ray-hover", "trigger-press"],
      activate: () => {
        if (this.returnRequested) return;
        this.returnRequested = true;
        this.returnButton.setEnabled(false);
        this.onReturn();
      },
      onHoverChange: (hovered) => this.returnButton.setHover(!!hovered),
      onPressChange: (pressed) => this.returnButton.setPressed(!!pressed),
      getRaycastObjects: () => this.returnButton.visible && this.returnButton.enabled ? [this.returnButton.hitTarget] : [],
    });
  }

  show(report = {}) {
    const stackLine = String(report.stack ?? "").split("\n").map((line) => line.trim()).find((line) => line && !line.startsWith(`${report.name ?? "Error"}:`)) ?? "stack unavailable";
    this.panel.draw([
      "GATEWAY PREP ERROR",
      `VARIANT  ${String(report.variant ?? "unknown").toUpperCase()}`,
      `STAGE    ${shorten(report.stage, 82)}`,
      `ASSET    ${shorten(report.asset ?? report.module ?? "none", 82)}`,
      `ERROR    ${shorten(`${report.name ?? "Error"}: ${report.message ?? "unknown"}`, 92)}`,
      `STACK    ${shorten(stackLine, 92)}`,
      "THE GATEWAY IS PAUSED HERE FOR DIAGNOSIS.",
      "RETURN restores Jam OS without unlocking Developer Mode.",
    ], "#ff668c");
  }

  update(deltaSeconds) {
    this.elapsedSeconds += Math.max(0, Math.min(0.05, Number(deltaSeconds) || 0));
    this.returnButton.update(this.elapsedSeconds);
  }

  dispose() {
    try { detachXRInteractionTarget(this.returnButton.hitTarget); } catch {}
    try { this.returnButton.dispose(); } catch {}
    try { this.panel.dispose(); } catch {}
    try { this.parent?.remove(this); } catch {}
    this.clear();
  }
}
