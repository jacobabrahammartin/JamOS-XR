// @ts-nocheck
import * as THREE from "./three.js";
import { TetrisCore } from "./tetris/TetrisCore.js";
import { AutoplayController } from "./autoplay/AutoplayController.js";
import { AudioDirector, DEFAULT_BACKGROUND_TRACK_ID } from "./audio/AudioDirector.js";
import { GatewayXRInputAdapter } from "./input/GatewayXRInputAdapter.js";
import { GatewayRestartPressGesture } from "./input/GatewayRestartPressGesture.js";
import { GatewayEmbeddedAssetLibrary, disposeEmbeddedGatewayAssets } from "./scene/GatewayEmbeddedAssetLibrary.js";
import { GatewayEmbeddedView } from "./scene/GatewayEmbeddedView.js";
import { GatewayEmbeddedOutcomeCinematic } from "./scene/GatewayEmbeddedOutcomeCinematic.js";
import { attachXRInteractionTarget, detachXRInteractionTarget } from "../../../XRInteractionTargets.js";

const RESTART_LONG_HOLD_MS = 1050;
const RESTART_QUICK_PRESS_MAX_MS = 340;
const OUTCOME_POST_HOLD_MS = 320;

export class GatewayEmbeddedChallengeRuntime {
  constructor(options) {
    this.opts = options;
    this.variant = options.variant;
    this.root = new THREE.Group();
    this.root.name = `GatewaySelectedChallenge_${this.variant}`;
    this.root.userData.gatewaySelectedVariant = this.variant;
    this.root.userData.gatewayVariantChosenByCode = true;
    this.assets = null;
    this.view = null;
    this.outcomeCinematic = null;
    this.core = null;
    this.autoplay = new AutoplayController();
    this.audio = new AudioDirector();
    this.input = null;
    this.keyboard = null;
    this.keyboardInteractables = [];
    this.keyboardRegisteredTargets = [];
    this.keyboardTargetIds = new Map();
    this.keyboardDrag = null;
    this.keyboardDragMatrix = new THREE.Matrix4();
    this.registeredTargets = [];
    this.lifecycle = "constructed";
    this.outcomeElapsedMs = 0;
    this.outcomeDurationMs = 0;
    this.restartGesture = new GatewayRestartPressGesture({
      longPressMs: RESTART_LONG_HOLD_MS,
      quickPressMaxMs: RESTART_QUICK_PRESS_MAX_MS,
      onQuickActivate: () => this.restartSameChallenge(),
      onLongActivate: () => {
        if (!this.core || this.core.state !== "paused" || this.keyboard?.isOpen || this.lifecycle === "disposed") return;
        this.view?.restartButton?.setText?.("RESTART", "KEYBOARD REQUESTED");
        void this.openSecretKeyboard();
      },
      onPresentation: (phase) => {
        if (!this.view?.restartButton || this.keyboard?.isOpen) return;
        if (phase === "holding") {
          this.view.restartButton.setText("RESTART", "HOLD FOR KEYBOARD");
          return;
        }
        if (phase === "long-fired") {
          this.view.restartButton.setText("RESTART", "KEYBOARD REQUESTED");
          return;
        }
        this.view.restartButton.setText("RESTART", "HOLD TRIGGER: ACCESS");
      },
    });
    this.elapsedSeconds = 0;
    this.lastCoreState = "idle";
  }

  async prepare(onProgress = () => undefined, onStage = () => undefined) {
    if (this.lifecycle === "prepared" || this.lifecycle === "committed") return this;
    if (this.lifecycle !== "constructed") throw new Error(`Gateway challenge cannot prepare from lifecycle ${this.lifecycle}`);
    let currentPreparationStage = "challenge-prepare";
    const stage = (name, detail = {}) => {
      currentPreparationStage = String(name ?? currentPreparationStage);
      try { onStage(currentPreparationStage, { variant: this.variant, ...detail }); } catch {}
    };
    let assets = null;
    let view = null;
    let outcomeCinematic = null;
    let core = null;
    let input = null;
    try {
      stage("challenge-construction", { phase: "start" });
      const library = new GatewayEmbeddedAssetLibrary(this.variant);
      stage("selected-assets", { phase: "start", family: library.family });
      assets = await library.load(onProgress, stage);
      stage("selected-assets", { phase: "complete", family: assets.family, loadedGlbCount: assets.loadedGlbCount });
      if (this.lifecycle === "disposed") throw new Error("Gateway challenge was disposed while assets were loading");

      stage("embedded-view-construction", { phase: "start" });
      view = new GatewayEmbeddedView(assets);
      stage("embedded-view-construction", { phase: "complete" });

      stage("outcome-cinematic-construction", { phase: "start" });
      outcomeCinematic = new GatewayEmbeddedOutcomeCinematic(assets);
      stage("outcome-cinematic-construction", { phase: "complete" });

      stage("game-core-construction", { phase: "start" });
      core = new TetrisCore();
      core.setVariant(this.variant);
      if (this.variant === "tetris") core.setMode("strict");
      stage("game-core-construction", { phase: "complete" });

      stage("input-adapter-construction", { phase: "start" });
      input = new GatewayXRInputAdapter(this.opts.adapter?.input);
      stage("input-adapter-construction", { phase: "complete" });

      // Transaction commit is intentionally split into two boundaries. Asset/view
      // construction completes here while the root is still detached from the live
      // Gateway scene and no XR interaction target has been registered. The host
      // attaches the completed root and calls commitToHost() exactly once.
      this.assets = assets;
      this.view = view;
      this.outcomeCinematic = outcomeCinematic;
      this.core = core;
      this.input = input;
      this.root.add(view, outcomeCinematic.root);

      stage("initial-view-sync", { phase: "start" });
      this.view.updateFromCore(this.core);
      stage("initial-view-sync", { phase: "complete" });
      this.lifecycle = "prepared";
      stage("challenge-ready-transaction", { phase: "complete", interactionRegistered: false, sceneAttached: false });
      this.opts.onPrepared?.(this);
      return this;
    } catch (error) {
      // Transaction rollback. Nothing remains attached to GatewayExperienceRoot;
      // partial CPU/GPU ownership is released before diagnostics are shown.
      for (const object of this.registeredTargets.splice(0)) {
        try { detachXRInteractionTarget(object); } catch {}
      }
      try { input?.dispose?.(); } catch {}
      if (this.input === input) this.input = null;
      try { outcomeCinematic?.dispose?.(); } catch {}
      if (this.outcomeCinematic === outcomeCinematic) this.outcomeCinematic = null;
      try { view?.dispose?.(); } catch {}
      if (this.view === view) this.view = null;
      try { this.root.clear(); } catch {}
      disposeEmbeddedGatewayAssets(assets);
      if (this.assets === assets) this.assets = null;
      if (this.core === core) this.core = null;
      this.lifecycle = "failed";
      const preparedError = error instanceof Error ? error : new Error(String(error));
      if (!preparedError.gatewayPrepStage) preparedError.gatewayPrepStage = currentPreparationStage || "challenge-prepare";
      preparedError.gatewayPrepVariant = this.variant;
      stage("challenge-prepare-failed", {
        phase: "failed",
        failedStage: preparedError.gatewayPrepStage,
        asset: preparedError.gatewayPrepAsset ?? null,
        message: preparedError.message,
      });
      throw preparedError;
    }
  }

  initializeAudioFromActivation() {
    try { this.audio.initializeFromUserGesture(); } catch {}
  }

  commitToHost() {
    if (this.lifecycle !== "prepared") throw new Error(`Gateway challenge cannot commit from lifecycle ${this.lifecycle}`);
    try {
      this.registerGameplayTargets();
      this.lifecycle = "committed";
      return true;
    } catch (error) {
      for (const object of this.registeredTargets.splice(0)) {
        try { detachXRInteractionTarget(object); } catch {}
      }
      throw error;
    }
  }

  async startGameplay() {
    if (this.lifecycle !== "committed") return false;
    this.lifecycle = "playing";
    this.outcomeElapsedMs = 0;
    this.core.start();
    this.input.setContext("playing");
    this.view.updateFromCore(this.core);
    try {
      await this.audio.start({ trackId: DEFAULT_BACKGROUND_TRACK_ID, musicMode: "on" });
    } catch {
      // Audio autoplay policy must never prevent the XR challenge itself.
    }
    this.opts.onGameplayStarted?.(this.variant);
    return true;
  }

  registerGameplayTargets() {
    const register = (object, target) => {
      attachXRInteractionTarget(object, target);
      this.registeredTargets.push(object);
    };
    register(this.view.pauseButton.hitTarget, {
      id: "gateway-challenge-pause",
      kind: "gateway-challenge-control",
      object: this.view.pauseButton.hitTarget,
      root: this.root,
      layer: "GATEWAY_XR_CHALLENGE",
      priority: 1200,
      acceptedModalities: ["controller"],
      acceptedInteractionTypes: ["ray-hover", "trigger-press"],
      activate: () => this.pause(),
      onHoverChange: (hovered) => this.view.pauseButton.setHover(!!hovered),
      onPressChange: (pressed) => this.view.pauseButton.setPressed(!!pressed),
      getRaycastObjects: () => this.view.pauseButton.visible && this.view.pauseButton.enabled ? [this.view.pauseButton.hitTarget] : [],
    });
    register(this.view.resumeButton.hitTarget, {
      id: "gateway-challenge-resume",
      kind: "gateway-challenge-control",
      object: this.view.resumeButton.hitTarget,
      root: this.root,
      layer: "GATEWAY_XR_CHALLENGE",
      priority: 1200,
      acceptedModalities: ["controller"],
      acceptedInteractionTypes: ["ray-hover", "trigger-press"],
      activate: () => this.resume(),
      onHoverChange: (hovered) => this.view.resumeButton.setHover(!!hovered),
      onPressChange: (pressed) => this.view.resumeButton.setPressed(!!pressed),
      getRaycastObjects: () => this.view.resumeButton.visible && this.view.resumeButton.enabled ? [this.view.resumeButton.hitTarget] : [],
    });
    register(this.view.restartButton.hitTarget, {
      id: "gateway-challenge-restart",
      kind: "gateway-challenge-control-secret-keyboard-trigger",
      object: this.view.restartButton.hitTarget,
      root: this.root,
      layer: "GATEWAY_XR_CHALLENGE",
      priority: 1250,
      acceptedModalities: ["controller"],
      acceptedInteractionTypes: ["ray-hover", "trigger-press"],
      // JamOS semantic activate is emitted on trigger-down. This target must
      // defer its action until the finite Restart gesture resolves.
      activate: () => undefined,
      onHoverChange: (hovered) => {
        this.view.restartButton.setHover(!!hovered);
        this.restartGesture.setHovered(!!hovered);
      },
      onPressChange: (pressed) => {
        this.view.restartButton.setPressed(!!pressed);
        if (!this.core || this.core.state !== "paused" || this.keyboard?.isOpen || this.lifecycle === "disposed") {
          if (!pressed) this.restartGesture.cancel("restart-not-available");
          return;
        }
        if (pressed) {
          this.restartGesture.begin();
          return;
        }
        this.restartGesture.release();
      },
      getRaycastObjects: () => this.view.restartButton.visible && this.view.restartButton.enabled ? [this.view.restartButton.hitTarget] : [],
    });
  }

  pause() {
    if (!this.core?.pause?.()) return false;
    this.input?.setContext("paused");
    this.audio.pause();
    this.view?.updateFromCore(this.core);
    return true;
  }

  resume() {
    if (this.keyboard?.isOpen) return false;
    if (!this.core?.resume?.()) return false;
    this.restartGesture.cancel("resume");
    this.input?.setContext("playing");
    this.audio.resume();
    this.view?.updateFromCore(this.core);
    return true;
  }

  restartSameChallenge() {
    if (!this.core || this.lifecycle === "outcome" || this.lifecycle === "concluded" || this.lifecycle === "disposed") return false;
    this.restartGesture.cancel("quick-restart");
    this.autoplay.deactivate(this.core);
    this.closeKeyboard(true);
    this.core.start();
    this.input?.setContext("playing");
    this.audio.resume();
    this.view?.updateFromCore(this.core);
    this.opts.onRestart?.(this.variant);
    return true;
  }

  async openSecretKeyboard() {
    if (this.keyboard?.isOpen || !this.core || this.core.state !== "paused" || this.lifecycle === "disposed") return false;
    if (!this.keyboard) {
      const [{ SpatialKeyboard }, { isStrictWinAutoplayCommand }] = await Promise.all([
        import("./keyboard/SpatialKeyboard.js"),
        import("./keyboard/KeyboardCommand.js"),
      ]);
      if (this.lifecycle === "disposed") return false;
      this.keyboard = new SpatialKeyboard();
      this.keyboard.name = "GatewaySecretSpatialKeyboard";
      this.opts.scene.add(this.keyboard);
      this.keyboardCommandValidator = isStrictWinAutoplayCommand;
      this.registerKeyboardTargets();
    }
    const activeCamera = this.opts.renderer?.xr?.getCamera?.(this.opts.camera) ?? this.opts.camera;
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    activeCamera?.getWorldPosition?.(position);
    activeCamera?.getWorldQuaternion?.(quaternion);
    this.keyboard.open(position, quaternion, {
      onSubmit: (command) => this.handleKeyboardSubmit(command),
      onCancel: () => this.keyboard?.close?.(),
      onClosed: () => this.handleKeyboardClosed(),
    });
    this.input?.setContext("paused");
    this.opts.adapter?.input?.setInteractionScopeRoots?.([this.opts.scopeRoot, this.keyboard], "gateway-secret-keyboard-open");
    this.opts.onKeyboardStateChanged?.("open");
    return true;
  }

  registerKeyboardTargets() {
    this.keyboardInteractables = this.keyboard?.getInteractables?.() ?? [];
    this.keyboardTargetIds.clear();
    this.keyboardInteractables.forEach((interactable, index) => {
      const id = `gateway-secret-keyboard-${index}`;
      this.keyboardTargetIds.set(id, interactable);
      const object = interactable.target;
      attachXRInteractionTarget(object, {
        id,
        kind: index === this.keyboardInteractables.length - 2 ? "gateway-keyboard-dock" : "gateway-keyboard-key",
        object,
        root: this.keyboard,
        layer: "GATEWAY_SECRET_KEYBOARD",
        priority: 1600,
        acceptedModalities: ["controller"],
        acceptedInteractionTypes: ["ray-hover", "trigger-press"],
        activate: (context) => {
          if (!interactable.isEnabled?.()) return;
          interactable.onActivate?.();
          const hand = context?.handedness === "left" ? "left" : "right";
          this.input?.pulse(hand, 0.28, 28);
        },
        onHoverChange: (hovered) => interactable.onHover?.(!!hovered),
        onPressChange: (pressed) => interactable.onPress?.(!!pressed),
        getRaycastObjects: () => interactable.isEnabled?.() ? [object] : [],
      });
      this.registeredTargets.push(object);
      this.keyboardRegisteredTargets.push(object);
    });
  }

  handleKeyboardSubmit(command) {
    if (!this.keyboard || !this.core) return;
    if (this.keyboardCommandValidator?.(command)) {
      this.keyboard.acceptAndClose("ACCESS COMMAND ACCEPTED", 0.48);
      this.autoplay.activate(this.core);
      this.input?.setContext("playing");
      this.audio.resume();
      this.opts.onSecretAutoplayArmed?.(this.variant);
    } else {
      this.keyboard.reject("COMMAND NOT RECOGNIZED");
    }
  }

  handleKeyboardClosed() {
    this.restartGesture.cancel("keyboard-closed");
    this.opts.adapter?.input?.setInteractionScopeRoots?.([this.opts.scopeRoot], "gateway-secret-keyboard-closed");
    if (this.core?.state === "paused") this.input?.setContext("paused");
    this.destroyKeyboard("closed");
    this.opts.onKeyboardStateChanged?.("closed");
  }

  closeKeyboard(force = false) {
    if (!this.keyboard) return;
    if (force) { this.destroyKeyboard("forced-close"); return; }
    this.keyboard.close?.();
    this.opts.adapter?.input?.setInteractionScopeRoots?.([this.opts.scopeRoot], "gateway-secret-keyboard-close");
  }

  destroyKeyboard(reason = "destroy") {
    if (!this.keyboard) return;
    const dead = new Set(this.keyboardRegisteredTargets);
    for (const object of this.keyboardRegisteredTargets.splice(0)) {
      try { detachXRInteractionTarget(object); } catch {}
    }
    if (dead.size) this.registeredTargets = this.registeredTargets.filter((object) => !dead.has(object));
    this.keyboardTargetIds.clear();
    this.keyboardInteractables.length = 0;
    this.keyboardDrag = null;
    try { this.keyboard.dispose?.(); } catch {}
    this.keyboard = null;
    this.keyboardCommandValidator = null;
    this.opts.adapter?.input?.setInteractionScopeRoots?.([this.opts.scopeRoot], `gateway-secret-keyboard-${reason}`);
  }

  updateGameplay(deltaSeconds, now) {
    const dt = Math.max(0, Math.min(0.05, Number(deltaSeconds) || 0));
    this.elapsedSeconds += dt;

    this.input?.update(dt);
    this.updateKeyboardDrag();

    if (!this.keyboard?.isOpen) {
      for (const command of this.input?.consumeCommands?.() ?? []) {
        const before = this.core.state;
        this.core.execute(command);
        if (command.type === "PAUSE" && before !== this.core.state) {
          if (this.core.state === "paused") {
            this.input?.setContext("paused");
            this.audio.pause();
          } else {
            this.input?.setContext("playing");
            this.audio.resume();
          }
        }
      }
    } else {
      this.input?.consumeCommands?.();
    }

    if (this.autoplay.active) {
      for (const command of this.autoplay.update(this.core, dt)) this.core.execute(command);
    }
    this.core.update(dt);
    const events = this.core.consumePresentationEvents();
    this.audio.handlePresentationEvents(events);
    this.view.handlePresentationEvents(events);
    this.view.updateFromCore(this.core);
    this.view.updateAnimation(this.elapsedSeconds, dt);
    this.keyboard?.update?.(dt, this.elapsedSeconds);

    if (this.core.state === "won" || this.core.state === "game-over") this.beginOutcome();
  }

  updateOutcome(deltaSeconds) {
    const dt = Math.max(0, Math.min(0.05, Number(deltaSeconds) || 0));
    this.elapsedSeconds += dt;
    this.outcomeElapsedMs += dt * 1000;
    this.view?.updateAnimation(this.elapsedSeconds, dt);
    this.outcomeCinematic?.update?.(dt);
    if (this.outcomeElapsedMs >= this.outcomeDurationMs) this.finishOutcome();
  }

  updateKeyboardDrag() {
    if (!this.keyboard?.isOpen) {
      this.keyboardDrag = null;
      return;
    }
    for (const hand of ["left", "right"]) {
      const state = this.input?.getController(hand);
      if (!state) continue;
      if (!this.keyboardDrag && state.squeezeJustPressed && state.lastTargetId) {
        const interactable = this.keyboardTargetIds.get(state.lastTargetId);
        if (interactable?.onDragStart && this.input.getViewerControllerWorldMatrix(hand, this.keyboardDragMatrix)) {
          interactable.onDragStart(hand, this.keyboardDragMatrix);
          this.keyboardDrag = { hand, interactable, previousSqueeze: true };
        }
      }
    }
    const drag = this.keyboardDrag;
    if (!drag) return;
    const state = this.input?.getController(drag.hand);
    if (!state || !state.squeezePressed) {
      if (this.input?.getViewerControllerWorldMatrix(drag.hand, this.keyboardDragMatrix)) drag.interactable.onDragEnd?.(drag.hand, this.keyboardDragMatrix);
      this.keyboardDrag = null;
      return;
    }
    if (this.input?.getViewerControllerWorldMatrix(drag.hand, this.keyboardDragMatrix)) drag.interactable.onDrag?.(drag.hand, this.keyboardDragMatrix);
  }

  beginOutcome() {
    if (this.lifecycle !== "playing") return;
    this.restartGesture.cancel("outcome");
    this.lifecycle = "outcome";
    this.autoplay.deactivate(this.core);
    this.input?.setContext("paused");
    this.closeKeyboard(true);
    this.audio.pause();
    const success = this.core.state === "won" && (this.core.outcome === "tetris-complete" || this.core.outcome === "xetris-complete");
    this.view.showOutcome(success, this.variant, this.core.outcome);
    const mode = success ? (this.variant === "xetris" ? "xetris-breach" : "tetris-upload") : "failure-collapse";
    const cinematicSeconds = this.outcomeCinematic?.begin?.(mode, this.core.board) ?? 1.85;
    this.outcomeElapsedMs = 0;
    this.outcomeDurationMs = cinematicSeconds * 1000 + OUTCOME_POST_HOLD_MS;
    this.outcomeResult = { success, variant: this.variant, outcome: this.core.outcome };
    this.opts.onOutcomeStarted?.(this.outcomeResult);
  }

  finishOutcome() {
    if (this.lifecycle !== "outcome") return;
    this.lifecycle = "concluded";
    this.opts.onConcluded?.(this.outcomeResult);
  }

  suspendForXRVisibility() {
    this.restartGesture.cancel("xr-visibility-suspend");
    try { this.audio.pause(); } catch {}
  }

  resumeFromXRVisibility() {
    if (this.lifecycle === "playing" && this.core?.state === "playing" && !this.keyboard?.isOpen) {
      try { this.audio.resume(); } catch {}
    }
  }

  suspendForHostTransition() {
    this.restartGesture.cancel("host-transition");
    try { this.input?.setContext("paused"); } catch {}
    try { this.audio.pause(); } catch {}
  }

  revokeInteractions(reason = "revoke") {
    this.restartGesture.cancel(`interaction-${reason}`);
    this.destroyKeyboard(`interaction-${reason}`);
    for (const object of this.registeredTargets.splice(0)) {
      try { detachXRInteractionTarget(object); } catch {}
    }
  }

  async dispose(reason = "dispose") {
    if (this.lifecycle === "disposed") return;
    this.lifecycle = "disposed";
    this.restartGesture.dispose();
    this.destroyKeyboard("runtime-dispose");
    for (const object of this.registeredTargets.splice(0)) {
      try { detachXRInteractionTarget(object); } catch {}
    }
    try { this.input?.dispose?.(); } catch {}
    this.input = null;
    try { this.autoplay?.deactivate?.(this.core); } catch {}
    // GPU/scene ownership is released synchronously before awaiting AudioContext
    // closure so returning to JamOS never leaves a live hidden Gateway scene.
    try { this.outcomeCinematic?.dispose?.(); } catch {}
    this.outcomeCinematic = null;
    try { this.view?.dispose?.(); } catch {}
    this.view = null;
    try { this.root.parent?.remove?.(this.root); } catch {}
    this.root.clear();
    disposeEmbeddedGatewayAssets(this.assets);
    this.assets = null;
    this.core = null;
    try { await this.audio?.dispose?.(); } catch {}
    this.opts.onDisposed?.(reason);
  }

  getDiagnostics() {
    return {
      variant: this.variant,
      variantChosenByCode: true,
      lifecycle: this.lifecycle,
      prepared: this.lifecycle === "prepared" || this.lifecycle === "committed" || this.lifecycle === "playing" || this.lifecycle === "outcome" || this.lifecycle === "concluded",
      started: this.lifecycle === "playing" || this.lifecycle === "outcome" || this.lifecycle === "concluded",
      coreState: this.core?.state ?? "absent",
      coreOutcome: this.core?.outcome ?? "absent",
      autoplayActive: this.autoplay?.active ?? false,
      keyboardInstantiated: !!this.keyboard,
      keyboardOpen: this.keyboard?.isOpen ?? false,
      restartGesture: this.restartGesture?.getDiagnostics?.() ?? null,
      liveTargets: this.registeredTargets.length,
      assetsLive: !!this.assets,
      selectedFamily: this.assets?.family ?? null,
      loadedGlbCount: this.assets?.loadedGlbCount ?? 0,
      unselectedVariantRuntimeInstantiated: false,
    };
  }
}
