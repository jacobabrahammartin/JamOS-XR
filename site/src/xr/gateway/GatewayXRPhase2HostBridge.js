// @ts-nocheck
import * as THREE from "three";
import { GatewaySkyboxEnvironmentTransition } from "./GatewaySkyboxEnvironmentTransition.js";
import { GatewayEmbeddedLoadingAccent } from "./runtime/scene/GatewayEmbeddedLoadingAccent.js";

const ENTER_DURATION_SECONDS = 1.08;
const EXIT_DURATION_SECONDS = 0.90;
const FLOOR_RISE_DURATION_SECONDS = 0.64;
const FLOOR_RETRACT_METERS = 5.8;
const RAIL_RETREAT_METERS = 1.65;

const GATEWAY_STATES = Object.freeze({
  IDLE: "idle",
  ENTERING: "entering",
  PREPARING: "preparing",
  RISING: "rising",
  ACTIVATING: "activating",
  ACTIVE: "active",
  OUTCOME: "outcome",
  DIAGNOSTIC: "diagnostic",
  SUSPENDED: "suspended",
  EXITING: "exiting",
  DISPOSING: "disposing",
});

const LEGAL_TRANSITIONS = Object.freeze({
  [GATEWAY_STATES.IDLE]: new Set([GATEWAY_STATES.ENTERING]),
  [GATEWAY_STATES.ENTERING]: new Set([GATEWAY_STATES.PREPARING, GATEWAY_STATES.SUSPENDED, GATEWAY_STATES.DISPOSING]),
  [GATEWAY_STATES.PREPARING]: new Set([GATEWAY_STATES.RISING, GATEWAY_STATES.DIAGNOSTIC, GATEWAY_STATES.SUSPENDED, GATEWAY_STATES.DISPOSING]),
  [GATEWAY_STATES.RISING]: new Set([GATEWAY_STATES.ACTIVATING, GATEWAY_STATES.DIAGNOSTIC, GATEWAY_STATES.SUSPENDED, GATEWAY_STATES.DISPOSING]),
  [GATEWAY_STATES.ACTIVATING]: new Set([GATEWAY_STATES.ACTIVE, GATEWAY_STATES.DIAGNOSTIC, GATEWAY_STATES.SUSPENDED, GATEWAY_STATES.DISPOSING]),
  [GATEWAY_STATES.ACTIVE]: new Set([GATEWAY_STATES.OUTCOME, GATEWAY_STATES.EXITING, GATEWAY_STATES.SUSPENDED, GATEWAY_STATES.DISPOSING]),
  [GATEWAY_STATES.OUTCOME]: new Set([GATEWAY_STATES.EXITING, GATEWAY_STATES.SUSPENDED, GATEWAY_STATES.DISPOSING]),
  [GATEWAY_STATES.DIAGNOSTIC]: new Set([GATEWAY_STATES.EXITING, GATEWAY_STATES.SUSPENDED, GATEWAY_STATES.DISPOSING]),
  [GATEWAY_STATES.EXITING]: new Set([GATEWAY_STATES.SUSPENDED, GATEWAY_STATES.DISPOSING]),
  [GATEWAY_STATES.SUSPENDED]: new Set([
    GATEWAY_STATES.ENTERING,
    GATEWAY_STATES.PREPARING,
    GATEWAY_STATES.RISING,
    GATEWAY_STATES.ACTIVATING,
    GATEWAY_STATES.ACTIVE,
    GATEWAY_STATES.OUTCOME,
    GATEWAY_STATES.DIAGNOSTIC,
    GATEWAY_STATES.EXITING,
    GATEWAY_STATES.DISPOSING,
  ]),
  [GATEWAY_STATES.DISPOSING]: new Set([GATEWAY_STATES.IDLE]),
});

const easeOutCubic = (t) => 1 - Math.pow(1 - THREE.MathUtils.clamp(t, 0, 1), 3);
const easeInOutCubic = (t) => {
  const x = THREE.MathUtils.clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const clampDt = (value) => Math.max(0, Math.min(0.05, Number(value) || 0));

function createDeferred() {
  let resolve;
  const promise = new Promise((resolver) => { resolve = resolver; });
  return { promise, resolve };
}

function materialsForRoot(root) {
  const seen = new Set();
  const snapshots = [];
  root?.traverse?.((object) => {
    const values = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
    for (const material of values) {
      if (!material || seen.has(material)) continue;
      seen.add(material);
      const uniformOpacityChannels = [];
      for (const key of ["opacity", "uOpacity", "alpha", "uAlpha"]) {
        const uniform = material.uniforms?.[key];
        if (uniform && Number.isFinite(Number(uniform.value))) {
          uniformOpacityChannels.push({ key, uniform, value: Number(uniform.value) });
        }
      }
      snapshots.push({
        material,
        opacity: Number.isFinite(material.opacity) ? material.opacity : 1,
        transparent: material.transparent === true,
        depthWrite: material.depthWrite !== false,
        uniformOpacityChannels,
      });
    }
  });
  return snapshots;
}
function prepareFadeMaterials(snapshots) {
  for (const entry of snapshots) {
    if (!entry.material.transparent) { entry.material.transparent = true; entry.material.needsUpdate = true; }
    entry.material.depthWrite = false;
  }
}
function applyFade(snapshots, visibleFraction) {
  const fraction = THREE.MathUtils.clamp(visibleFraction, 0, 1);
  for (const entry of snapshots) {
    entry.material.opacity = entry.opacity * fraction;
    for (const channel of entry.uniformOpacityChannels ?? []) {
      channel.uniform.value = channel.value * fraction;
    }
  }
}
function restoreMaterials(snapshots) {
  for (const entry of snapshots) {
    const material = entry.material;
    const transparencyChanged = material.transparent !== entry.transparent;
    material.opacity = entry.opacity;
    for (const channel of entry.uniformOpacityChannels ?? []) {
      channel.uniform.value = channel.value;
    }
    material.transparent = entry.transparent;
    material.depthWrite = entry.depthWrite;
    if (transparencyChanged) material.needsUpdate = true;
  }
}
function selectVariantByCode() {
  try {
    const sample = new Uint32Array(1);
    crypto.getRandomValues(sample);
    return (sample[0] & 1) === 0 ? "tetris" : "xetris";
  } catch {
    return Math.random() < 0.5 ? "tetris" : "xetris";
  }
}

/**
 * PASS69.401 gameplay-first host.
 *
 * Lifecycle advancement is event/subscription owned. There is deliberately no
 * central per-frame phase switch and no readiness-boolean barrier. Each finite
 * operation owns the shared XR update slot only for its lifetime, then hands it
 * directly to the next operation on completion.
 */
export class GatewayXRPhase2HostBridge {
  constructor(options) {
    this.opts = options;
    this.state = GATEWAY_STATES.IDLE;
    this.generation = 0;
    this.selectedVariant = null;
    this.result = null;

    this.experienceRoot = null;
    this.assemblyRoot = null;
    this.loadingAccent = null;
    this.environmentTransition = null;
    this.challenge = null;
    this.preparingChallenge = null;
    this.prepDiagnosticPanel = null;

    this.rail = null;
    this.railVisualRoot = null;
    this.railSnapshot = null;
    this.backgroundSnapshots = [];
    this.scopeRoot = null;
    this.baseSharedUpdate = null;
    this.frameOwner = null;
    this.frameOwnerLabel = "none";
    this.session = null;
    this.suspension = null;

    this.entranceElapsed = 0;
    this.riseElapsed = 0;
    this.exitElapsed = 0;
    this.lastAssetProgress = null;
    this.lastPrepStage = { stage: "not-started", detail: null };
    this.prepError = null;

    this.entranceDeferred = null;
    this.startupTransaction = null;

    this.entranceFrame = (dt) => this.tickEntrance(dt);
    this.preparationWaitFrame = (dt) => this.tickPreparationWait(dt);
    this.riseFrame = (dt) => this.tickFloorRise(dt);
    this.activatingFrame = (dt) => this.tickGatewayStatic(dt);
    this.gameplayFrame = (dt, now) => this.tickGameplay(dt, now);
    this.outcomeFrame = (dt) => this.tickOutcome(dt);
    this.diagnosticFrame = (dt) => this.tickDiagnostic(dt);
    this.exitFrame = (dt) => this.tickExit(dt);
    this.suspendedFrame = () => undefined;

    this.boundSessionVisibility = () => this.handleSessionVisibility(this.session?.visibilityState);
    this.boundSessionEnd = () => this.finishCleanup("session-end");
  }

  transitionTo(nextState, info = {}) {
    if (nextState === this.state) return this.state;
    const allowed = LEGAL_TRANSITIONS[this.state];
    if (!allowed?.has(nextState)) {
      const error = new Error(`Illegal Gateway XR lifecycle transition ${this.state} -> ${nextState}`);
      this.opts.onIntegrationError?.(error, "illegal-lifecycle-transition");
      throw error;
    }
    this.state = nextState;
    this.opts.onPhaseChanged?.(nextState, { selectedVariant: this.selectedVariant, ...info });
    this.publishDiagnostics(`state:${nextState}`);
    return nextState;
  }

  installFrameOwner(owner, label) {
    if (typeof owner !== "function") throw new TypeError(`Gateway XR frame owner must be a function (${label})`);
    this.frameOwner = owner;
    this.frameOwnerLabel = String(label ?? "gateway-frame-owner");
    this.opts.adapter?.setSharedUpdate?.(owner);
  }

  start(detail = {}) {
    if (this.state !== GATEWAY_STATES.IDLE) return false;
    const { adapter, scene } = this.opts;
    const parent = this.opts.getPlaySpaceParent?.();
    if (!adapter || !scene || !parent) throw new Error("Gateway Phase 2 requires live JamOS XR adapter, scene, and play-space parent.");
    this.baseSharedUpdate = adapter.getSharedUpdate?.() ?? this.opts.baseSharedUpdate;
    if (typeof this.baseSharedUpdate !== "function") throw new Error("Gateway Phase 2 could not capture JamOS XR shared-update authority.");

    this.selectedVariant = selectVariantByCode();
    this.generation += 1;
    const generation = this.generation;

    this.experienceRoot = new THREE.Group();
    this.experienceRoot.name = "GatewayExperienceRoot";
    this.experienceRoot.userData.jamosGatewayXRPhase2 = true;
    this.experienceRoot.userData.selectedVariant = this.selectedVariant;
    this.experienceRoot.userData.variantSelectionAuthority = "code-random-once-per-challenge";
    parent.add(this.experienceRoot);
    this.scopeRoot = this.experienceRoot;

    this.assemblyRoot = new THREE.Group();
    this.assemblyRoot.name = "GatewayChallengeFloorRiseRoot";
    this.assemblyRoot.position.y = -FLOOR_RETRACT_METERS;
    this.experienceRoot.add(this.assemblyRoot);

    this.loadingAccent = new GatewayEmbeddedLoadingAccent();
    this.loadingAccent.position.set(0, 1.56, 0.08);
    this.experienceRoot.add(this.loadingAccent);

    this.environmentTransition = new GatewaySkyboxEnvironmentTransition({
      background: this.opts.getBackgroundManager?.() ?? adapter.background ?? null,
      nativeVisuals: this.opts.getXRNativeSceneVisuals?.() ?? null,
      scene,
    });

    this.rail = this.opts.getRailPresenter?.() ?? null;
    this.railVisualRoot = this.rail?.getGatewayPresentationRoot?.() ?? this.rail ?? null;
    if (this.railVisualRoot) {
      this.railSnapshot = {
        position: this.railVisualRoot.position.clone(),
        visible: this.railVisualRoot.visible !== false,
        materials: materialsForRoot(this.railVisualRoot),
      };
      prepareFadeMaterials(this.railSnapshot.materials);
      this.rail?.setInteractionSuspended?.("gateway-xr-phase2", true, "GatewayXRPhase2HostBridge");
      this.railVisualRoot.userData.jamosGatewayPresentationAuthority = "intrinsic-rail-presentation-root-shell-text-media-cohort";
    }

    const visualRoots = this.opts.getForegroundVisualRoots?.() ?? [];
    this.backgroundSnapshots = visualRoots.filter(Boolean).map((root) => ({ root, visible: root.visible !== false, materials: materialsForRoot(root) }));
    for (const snapshot of this.backgroundSnapshots) prepareFadeMaterials(snapshot.materials);

    adapter.input?.setInteractionScopeRoots?.([this.scopeRoot], "gateway-xr-phase2-enter");
    adapter.bridge?.getArbiter?.()?.reset?.();

    this.session = this.opts.renderer?.xr?.getSession?.() ?? null;
    this.session?.addEventListener?.("visibilitychange", this.boundSessionVisibility);
    this.session?.addEventListener?.("end", this.boundSessionEnd);

    this.entranceElapsed = 0;
    this.entranceDeferred = createDeferred();
    this.transitionTo(GATEWAY_STATES.ENTERING, { ...detail, selectedVariant: this.selectedVariant });
    this.installFrameOwner(this.entranceFrame, "gateway-entry-finite-transition");

    const preparationPromise = this.prepareSelectedChallenge(generation);
    this.startupTransaction = this.coordinateStartup(generation, this.entranceDeferred.promise, preparationPromise);
    return true;
  }

  async coordinateStartup(generation, entrancePromise, preparationPromise) {
    const [entrance, preparation] = await Promise.allSettled([entrancePromise, preparationPromise]);
    if (generation !== this.generation || this.state === GATEWAY_STATES.IDLE || this.state === GATEWAY_STATES.DISPOSING) {
      if (preparation.status === "fulfilled") await preparation.value?.dispose?.("stale-startup-transaction");
      return false;
    }
    await this.waitForOperationalResume(generation);
    if (generation !== this.generation) {
      if (preparation.status === "fulfilled") await preparation.value?.dispose?.("stale-startup-after-suspend");
      return false;
    }
    if (entrance.status === "rejected") {
      if (preparation.status === "fulfilled") await preparation.value?.dispose?.("entrance-failed");
      const report = this.normalizePreparationError(entrance.reason, "gateway-entry-transition");
      this.prepError = report;
      this.opts.onIntegrationError?.(entrance.reason, "gateway-entry-transition");
      await this.enterPreparationDiagnostic(report, generation);
      return false;
    }
    if (preparation.status === "rejected") {
      const report = this.normalizePreparationError(preparation.reason);
      this.prepError = report;
      this.opts.onIntegrationError?.(preparation.reason, `challenge-prepare:${report.stage}`);
      await this.enterPreparationDiagnostic(report, generation);
      return false;
    }
    try {
      await this.commitPreparedChallenge(preparation.value, generation);
      return true;
    } catch (error) {
      const report = this.normalizePreparationError(error, "challenge-host-commit");
      this.prepError = report;
      this.opts.onIntegrationError?.(error, `challenge-commit:${report.stage}`);
      await this.enterPreparationDiagnostic(report, generation);
      return false;
    }
  }

  async prepareSelectedChallenge(generation) {
    let challenge = null;
    try {
      this.setPrepStage("runtime-module-import", { phase: "start", module: "GatewayEmbeddedChallengeRuntime.js" });
      const module = await import("./runtime/GatewayEmbeddedChallengeRuntime.js");
      this.setPrepStage("runtime-module-import", { phase: "complete", module: "GatewayEmbeddedChallengeRuntime.js" });
      if (generation !== this.generation) throw new Error("Gateway preparation generation changed before challenge construction");
      challenge = new module.GatewayEmbeddedChallengeRuntime({
        variant: this.selectedVariant,
        scene: this.opts.scene,
        camera: this.opts.camera,
        renderer: this.opts.renderer,
        adapter: this.opts.adapter,
        scopeRoot: this.scopeRoot,
        onPrepared: () => undefined,
        onGameplayStarted: (variant) => this.publishDiagnostics(`gameplay-started:${variant}`),
        onOutcomeStarted: (result) => this.onChallengeOutcomeStarted(result),
        onConcluded: (result) => this.onChallengeConcluded(result),
        onKeyboardStateChanged: (state) => this.publishDiagnostics(`keyboard-${state}`),
        onSecretAutoplayArmed: () => this.publishDiagnostics("secret-autoplay-armed"),
      });
      this.preparingChallenge = challenge;
      challenge.initializeAudioFromActivation();
      await challenge.prepare((loaded, total, label) => {
        this.lastAssetProgress = { loaded, total, label };
        this.publishDiagnostics("asset-progress");
      }, (stage, detail) => this.setPrepStage(stage, detail));
      if (generation !== this.generation) throw new Error("Gateway challenge became stale after selected assets prepared");
      this.preparingChallenge = null;
      return challenge;
    } catch (error) {
      this.preparingChallenge = null;
      try { await challenge?.dispose?.("preparation-transaction-failed"); } catch {}
      throw error;
    }
  }

  async commitPreparedChallenge(challenge, generation) {
    if (generation !== this.generation) {
      await challenge.dispose("stale-before-host-commit");
      return false;
    }
    this.setPrepStage("host-assembly-commit", { phase: "start", variant: this.selectedVariant });
    this.assemblyRoot.add(challenge.root);
    try {
      challenge.commitToHost();
      this.challenge = challenge;
      this.setPrepStage("host-assembly-commit", { phase: "complete", variant: this.selectedVariant });
    } catch (error) {
      try { challenge.root.parent?.remove?.(challenge.root); } catch {}
      try { await challenge.dispose("host-commit-failed"); } catch {}
      if (!error.gatewayPrepStage) error.gatewayPrepStage = "host-assembly-commit";
      throw error;
    }
    if (this.loadingAccent) this.loadingAccent.visible = false;
    this.riseElapsed = 0;
    this.transitionTo(GATEWAY_STATES.RISING, { selectedVariant: this.selectedVariant });
    this.installFrameOwner(this.riseFrame, "gateway-floor-rise-finite-transition");
    this.publishDiagnostics("real-gameplay-assembly-committed");
    return true;
  }

  tickEntrance(deltaSeconds) {
    const dt = clampDt(deltaSeconds);
    this.environmentTransition?.updateNative(dt);
    this.loadingAccent?.update(dt);
    this.entranceElapsed += dt;
    const raw = THREE.MathUtils.clamp(this.entranceElapsed / ENTER_DURATION_SECONDS, 0, 1);
    this.applyRailAndEnvironment(easeInOutCubic(raw));
    if (raw < 1) return;
    this.applyRailAndEnvironment(1);
    if (this.railVisualRoot) this.railVisualRoot.visible = false;
    for (const snapshot of this.backgroundSnapshots) snapshot.root.visible = false;
    this.transitionTo(GATEWAY_STATES.PREPARING, { selectedVariant: this.selectedVariant });
    this.installFrameOwner(this.preparationWaitFrame, "gateway-selected-assets-preparation-wait");
    const deferred = this.entranceDeferred;
    this.entranceDeferred = null;
    deferred?.resolve?.({ completed: true });
  }

  tickPreparationWait(deltaSeconds) {
    const dt = clampDt(deltaSeconds);
    this.environmentTransition?.updateNative(dt);
    this.loadingAccent?.update(dt);
  }

  tickFloorRise(deltaSeconds) {
    const dt = clampDt(deltaSeconds);
    this.environmentTransition?.updateNative(dt);
    this.riseElapsed += dt;
    const raw = THREE.MathUtils.clamp(this.riseElapsed / FLOOR_RISE_DURATION_SECONDS, 0, 1);
    this.assemblyRoot.position.y = THREE.MathUtils.lerp(-FLOOR_RETRACT_METERS, 0, easeOutCubic(raw));
    if (raw < 1) return;
    this.assemblyRoot.position.y = 0;
    void this.activateChallengeAfterRise();
  }

  async activateChallengeAfterRise() {
    if (this.state !== GATEWAY_STATES.RISING) return false;
    this.transitionTo(GATEWAY_STATES.ACTIVATING, { selectedVariant: this.selectedVariant });
    this.installFrameOwner(this.activatingFrame, "gateway-gameplay-activation");
    try {
      const started = await this.challenge?.startGameplay?.();
      if (started !== true) throw new Error("Selected Gateway challenge refused gameplay activation after floor rise");
      await this.waitForOperationalResume(this.generation);
      if (this.state === GATEWAY_STATES.SUSPENDED || this.state === GATEWAY_STATES.DISPOSING || this.state === GATEWAY_STATES.IDLE) return false;
      this.transitionTo(GATEWAY_STATES.ACTIVE, { selectedVariant: this.selectedVariant });
      this.installFrameOwner(this.gameplayFrame, "gateway-selected-game-gameplay");
      this.publishDiagnostics("active-real-gameplay");
      return true;
    } catch (error) {
      const report = this.normalizePreparationError(error, "gameplay-activation");
      this.prepError = report;
      this.opts.onIntegrationError?.(error, "gameplay-activation");
      await this.enterPreparationDiagnostic(report, this.generation);
      return false;
    }
  }

  tickGatewayStatic(deltaSeconds) {
    this.environmentTransition?.updateNative(clampDt(deltaSeconds));
  }

  tickGameplay(deltaSeconds, now) {
    const dt = clampDt(deltaSeconds);
    this.environmentTransition?.updateNative(dt);
    this.challenge?.updateGameplay?.(dt, now);
  }

  onChallengeOutcomeStarted(result) {
    if (this.state !== GATEWAY_STATES.ACTIVE) return;
    this.transitionTo(GATEWAY_STATES.OUTCOME, { result, selectedVariant: this.selectedVariant });
    this.installFrameOwner(this.outcomeFrame, "gateway-existing-green-red-outcome-cinematic");
  }

  tickOutcome(deltaSeconds) {
    const dt = clampDt(deltaSeconds);
    this.environmentTransition?.updateNative(dt);
    this.challenge?.updateOutcome?.(dt);
  }

  onChallengeConcluded(result) {
    if (this.state !== GATEWAY_STATES.OUTCOME) return;
    this.result = result;
    if (result?.success === true) {
      try { this.opts.onChallengeSuccess?.(result); } catch (error) { this.opts.onIntegrationError?.(error, "developer-mode-success-handoff"); }
    }
    this.beginExit(result?.success ? "challenge-win" : "challenge-loss", result);
  }

  beginExit(reason, result = null) {
    if (this.state === GATEWAY_STATES.IDLE || this.state === GATEWAY_STATES.DISPOSING || this.state === GATEWAY_STATES.EXITING) return false;
    this.result = result ?? this.result;
    this.challenge?.suspendForHostTransition?.();
    this.challenge?.revokeInteractions?.("gateway-return");
    if (this.railVisualRoot) this.railVisualRoot.visible = true;
    for (const snapshot of this.backgroundSnapshots) snapshot.root.visible = snapshot.visible;
    this.opts.adapter?.input?.setInteractionScopeRoots?.([this.scopeRoot], `gateway-xr-phase2-exit:${reason}`);
    this.exitElapsed = 0;
    this.transitionTo(GATEWAY_STATES.EXITING, { reason, result: this.result, selectedVariant: this.selectedVariant });
    this.installFrameOwner(this.exitFrame, "gateway-return-finite-transition");
    this.publishDiagnostics(reason);
    return true;
  }

  tickExit(deltaSeconds) {
    const dt = clampDt(deltaSeconds);
    this.environmentTransition?.updateNative(dt);
    this.exitElapsed += dt;
    const raw = THREE.MathUtils.clamp(this.exitElapsed / EXIT_DURATION_SECONDS, 0, 1);
    const reverse = 1 - easeInOutCubic(raw);
    this.applyRailAndEnvironment(reverse);
    if (this.assemblyRoot) {
      const floorReverse = 1 - easeInOutCubic(THREE.MathUtils.clamp(raw / 0.82, 0, 1));
      this.assemblyRoot.position.y = THREE.MathUtils.lerp(-FLOOR_RETRACT_METERS, 0, floorReverse);
    }
    if (raw >= 1) this.finishCleanup("return-complete");
  }

  setPrepStage(stage, detail = null) {
    this.lastPrepStage = { stage: String(stage ?? "unknown"), detail: detail ? { ...detail } : null };
    this.publishDiagnostics(`prep-stage:${this.lastPrepStage.stage}`);
  }

  normalizePreparationError(error, fallbackStage = "challenge-prepare") {
    const prepared = error instanceof Error ? error : new Error(String(error));
    const detail = this.lastPrepStage?.detail ?? null;
    return {
      variant: this.selectedVariant,
      stage: String(prepared.gatewayPrepStage ?? detail?.failedStage ?? this.lastPrepStage?.stage ?? fallbackStage),
      asset: prepared.gatewayPrepAsset ?? detail?.asset ?? null,
      url: prepared.gatewayPrepUrl ?? detail?.url ?? null,
      module: detail?.module ?? null,
      name: prepared.name || "Error",
      message: prepared.message || String(prepared),
      stack: String(prepared.stack ?? ""),
    };
  }

  async enterPreparationDiagnostic(report, generation) {
    if (generation !== this.generation || this.state === GATEWAY_STATES.IDLE || this.state === GATEWAY_STATES.DISPOSING) return false;
    await this.waitForOperationalResume(generation);
    if (generation !== this.generation) return false;

    this.applyRailAndEnvironment(1);
    if (this.railVisualRoot) this.railVisualRoot.visible = false;
    for (const snapshot of this.backgroundSnapshots) snapshot.root.visible = false;
    if (this.loadingAccent) this.loadingAccent.visible = false;

    try { await this.challenge?.dispose?.("preparation-diagnostic-rollback"); } catch {}
    this.challenge = null;
    try { await this.preparingChallenge?.dispose?.("preparation-diagnostic-rollback"); } catch {}
    this.preparingChallenge = null;

    try {
      const module = await import("./runtime/scene/GatewayPrepDiagnosticPanel.js");
      if (generation !== this.generation) return false;
      this.prepDiagnosticPanel?.dispose?.();
      this.prepDiagnosticPanel = new module.GatewayPrepDiagnosticPanel({
        onReturn: () => this.beginExit("challenge-prep-diagnostic-return", { success: false, preparationError: this.prepError }),
      });
      this.prepDiagnosticPanel.show(report);
      const diagnosticParent = this.opts.getDiagnosticParent?.() ?? this.experienceRoot;
      diagnosticParent.add(this.prepDiagnosticPanel);
      this.opts.adapter?.input?.setInteractionScopeRoots?.([this.prepDiagnosticPanel], "gateway-prep-diagnostic-front-stage-overlay");
    } catch (panelError) {
      this.opts.onIntegrationError?.(panelError, "challenge-prep-diagnostic-panel");
      if (this.loadingAccent) {
        this.loadingAccent.visible = true;
        this.loadingAccent.traverse?.((object) => {
          if (object?.material?.color?.setHex) object.material.color.setHex(0xff3355);
        });
      }
    }
    this.transitionTo(GATEWAY_STATES.DIAGNOSTIC, { selectedVariant: this.selectedVariant, preparationError: report });
    this.installFrameOwner(this.diagnosticFrame, "gateway-error-only-front-stage-diagnostic");
    this.publishDiagnostics("challenge-prepare-diagnostic-held");
    return true;
  }

  tickDiagnostic(deltaSeconds) {
    this.prepDiagnosticPanel?.update?.(clampDt(deltaSeconds));
  }

  applyRailAndEnvironment(blend) {
    const t = THREE.MathUtils.clamp(blend, 0, 1);
    if (this.railSnapshot && this.railVisualRoot) {
      this.railVisualRoot.position.copy(this.railSnapshot.position);
      this.railVisualRoot.position.z -= RAIL_RETREAT_METERS * t;
      applyFade(this.railSnapshot.materials, 1 - t);
      this.railVisualRoot.updateMatrix?.();
      this.railVisualRoot.updateWorldMatrix?.(true, true);
    }
    for (const snapshot of this.backgroundSnapshots) applyFade(snapshot.materials, 1 - t);
    this.environmentTransition?.apply(t);
  }

  handleSessionVisibility(visibilityState) {
    const state = String(visibilityState ?? "visible");
    const dispatch = {
      hidden: () => this.suspendForSystemOverlay(state),
      "visible-blurred": () => this.suspendForSystemOverlay(state),
      visible: () => this.resumeFromSystemOverlay(state),
    };
    return (dispatch[state] ?? dispatch.visible)();
  }

  suspendForSystemOverlay(reason) {
    if (this.state === GATEWAY_STATES.IDLE || this.state === GATEWAY_STATES.DISPOSING || this.state === GATEWAY_STATES.SUSPENDED) return false;
    const resumeDeferred = createDeferred();
    this.suspension = {
      state: this.state,
      frameOwner: this.frameOwner,
      frameOwnerLabel: this.frameOwnerLabel,
      resumeDeferred,
    };
    this.challenge?.suspendForXRVisibility?.();
    this.transitionTo(GATEWAY_STATES.SUSPENDED, { reason: `xr-system-overlay:${reason}` });
    this.installFrameOwner(this.suspendedFrame, "gateway-xr-system-overlay-suspended");
    return true;
  }

  resumeFromSystemOverlay(reason) {
    if (this.state !== GATEWAY_STATES.SUSPENDED || !this.suspension) return false;
    const record = this.suspension;
    this.suspension = null;
    this.transitionTo(record.state, { reason: `xr-system-overlay-resume:${reason}` });
    this.installFrameOwner(record.frameOwner, record.frameOwnerLabel);
    this.challenge?.resumeFromXRVisibility?.();
    record.resumeDeferred.resolve(true);
    return true;
  }

  async waitForOperationalResume(generation) {
    if (this.state !== GATEWAY_STATES.SUSPENDED || !this.suspension) return true;
    await this.suspension.resumeDeferred.promise;
    return generation === this.generation;
  }

  forceCleanup(reason = "forced-cleanup") {
    if (this.state === GATEWAY_STATES.IDLE) return;
    this.finishCleanup(reason);
  }

  finishCleanup(reason) {
    if (this.state === GATEWAY_STATES.IDLE || this.state === GATEWAY_STATES.DISPOSING) return;
    const adapter = this.opts.adapter;
    this.generation += 1;
    const cleanupGeneration = this.generation;

    if (this.state === GATEWAY_STATES.SUSPENDED && this.suspension) {
      this.suspension.resumeDeferred.resolve(false);
      this.suspension = null;
    }
    this.transitionTo(GATEWAY_STATES.DISPOSING, { reason, result: this.result });

    try { this.session?.removeEventListener?.("visibilitychange", this.boundSessionVisibility); } catch {}
    try { this.session?.removeEventListener?.("end", this.boundSessionEnd); } catch {}
    this.session = null;

    try { adapter?.input?.clearInteractionScopeRoots?.(`gateway-xr-phase2-exit:${reason}`); } catch {}
    try { adapter?.bridge?.getArbiter?.()?.reset?.(); } catch {}

    if (this.railSnapshot && this.railVisualRoot) {
      this.railVisualRoot.position.copy(this.railSnapshot.position);
      this.railVisualRoot.visible = this.railSnapshot.visible;
      restoreMaterials(this.railSnapshot.materials);
      this.railVisualRoot.updateMatrix?.();
      this.railVisualRoot.updateWorldMatrix?.(true, true);
      this.rail?.setInteractionSuspended?.("gateway-xr-phase2", false, "GatewayXRPhase2HostBridge");
      delete this.railVisualRoot.userData.jamosGatewayPresentationAuthority;
    }
    for (const snapshot of this.backgroundSnapshots) {
      snapshot.root.visible = snapshot.visible;
      restoreMaterials(snapshot.materials);
    }
    this.backgroundSnapshots.length = 0;
    try { this.environmentTransition?.restore?.(); } catch {}
    this.environmentTransition = null;

    try { this.loadingAccent?.dispose?.(); } catch {}
    this.loadingAccent = null;
    try { this.prepDiagnosticPanel?.dispose?.(); } catch {}
    this.prepDiagnosticPanel = null;

    const challenge = this.challenge;
    this.challenge = null;
    if (challenge) void challenge.dispose(reason).catch(() => undefined);
    const preparingChallenge = this.preparingChallenge;
    this.preparingChallenge = null;
    if (preparingChallenge && preparingChallenge !== challenge) void preparingChallenge.dispose(reason).catch(() => undefined);

    try { this.experienceRoot?.parent?.remove?.(this.experienceRoot); } catch {}
    try { this.experienceRoot?.clear?.(); } catch {}
    this.experienceRoot = null;
    this.assemblyRoot = null;
    this.scopeRoot = null;

    if (typeof this.baseSharedUpdate === "function") adapter?.setSharedUpdate?.(this.baseSharedUpdate);
    this.frameOwner = null;
    this.frameOwnerLabel = "none";

    this.rail = null;
    this.railVisualRoot = null;
    this.railSnapshot = null;
    this.lastAssetProgress = null;
    this.lastPrepStage = { stage: "not-started", detail: null };
    this.prepError = null;
    this.entranceDeferred?.resolve?.({ aborted: true });
    this.entranceDeferred = null;
    this.startupTransaction = null;

    const completedResult = this.result;
    const completedVariant = this.selectedVariant;
    this.transitionTo(GATEWAY_STATES.IDLE, { reason, result: completedResult, selectedVariant: completedVariant, cleanupGeneration });
    this.opts.onDisposed?.(this, reason, completedResult);
    this.selectedVariant = null;
    this.result = null;
  }

  publishDiagnostics(reason) {
    const report = this.getDiagnostics(reason);
    try { globalThis.__JAMOS_GATEWAY_XR_PHASE2_REPORT__ = () => ({ ...report }); } catch {}
    try {
      document.body.dataset.jamosGatewayXRPhase2 = report.phase;
      document.body.dataset.jamosGatewayXRPhase2Reason = reason;
      if (report.selectedVariant) document.body.dataset.jamosGatewayXRSelectedVariant = report.selectedVariant;
    } catch {}
  }

  getDiagnostics(reason = "snapshot") {
    return {
      pass: "69.417",
      donorBehaviorPass: "69.403",
      integration: "Secret Developer Gateway transplant onto PASS69.416 + Developer Settings cohort",
      phase: this.state,
      reason,
      selectedVariant: this.selectedVariant,
      variantSelectionAuthority: "code-random-once-per-new-gateway-challenge",
      playerGameSelectorPresent: false,
      experienceRootPresent: !!this.experienceRoot?.parent,
      actualSkyboxTransition: this.environmentTransition?.getDiagnostics?.() ?? { giantPlaneEnvironmentPresent: false },
      raycastScopeRootCount: this.opts.adapter?.input?.getInteractionScopeRoots?.().length ?? 0,
      sharedUpdateOwner: this.frameOwnerLabel,
      centralPerFrameLifecycleDispatcherPresent: false,
      readinessBooleanBarrierPresent: false,
      temporaryVisibilityDestructiveCleanup: false,
      railSuspended: this.rail?.isInteractionSuspended?.() ?? false,
      railPresentationRoot: this.railVisualRoot?.name ?? null,
      railPresentationRootPolicy: 'intrinsic-card-shell-generated-text-media-cohort',
      railShaderOpacityChannelsCaptured: this.railSnapshot?.materials?.reduce?.((sum, entry) => sum + (entry.uniformOpacityChannels?.length ?? 0), 0) ?? 0,
      assemblyCommitted: !!this.challenge?.root?.parent,
      assemblyFloorOffsetMeters: Number(this.assemblyRoot?.position?.y ?? 0),
      assetProgress: this.lastAssetProgress,
      preparationStage: this.lastPrepStage,
      preparationError: this.prepError,
      preparationDiagnosticVisible: !!this.prepDiagnosticPanel?.parent,
      preparationFailurePolicy: "diagnostic-only-after-gameplay-first-preparation-repair;hold-until-explicit-return",
      challenge: this.challenge?.getDiagnostics?.() ?? this.preparingChallenge?.getDiagnostics?.() ?? null,
      developerModeGrantPolicy: "win-only-through-existing-JamOS-authority",
      zeroIdlePolicy: "no-live-gateway-scene-gameplay-input-keyboard-audio-or-frame-owner-after-disposal",
    };
  }
}
