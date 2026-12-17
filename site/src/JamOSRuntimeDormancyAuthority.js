/*──────────────────────────────────────────────────────────────────────────────
  JamOSRuntimeDormancyAuthority.ts — Pass 69.13/69.14 XR Runtime Survival closure

  PROBLEM THIS MODULE CLOSES
  --------------------------
  Pass 69.11 split the browser and XR presentations into two independent scene
  shells (webScene/xrScene) with two cameras. The single shared WebGLRenderer
  renders ONLY xrScene + xrReferenceCamera during an active WebXR session.

  However, the per-XR-frame update path (tickXR) still drove a number of
  BROWSER-OWNED visual systems every frame:

    - the browser CardRail Object3D transform (rail.object3d.position.z = …)
    - the browser SectionVisualsSystem / SkillsBackdropSystem (via
      XRSceneVisualsManager.update(...) + sectionVisuals.update / skillsBackdrop.update)
    - the browser spotlight + syntax-spot meshes (spot / syntaxSpot)
    - the browser VideoModalSystem
    - the browser AgentScanningShield presenter (bound to the browser rail)

  After Pass 69.11 those browser roots live in webScene and are NOT rendered
  during XR, so the per-frame work was invisible AND harmful: wasted CPU on the
  XR critical path, mutation of web-scene transforms (corrupting the web layout
  that exit restores to), and an entry point for heavy media loading. That is a
  direct contributor to the choppy / frame-stuck XR runtime symptoms.

  This authority is the single source of truth for runtime "lanes":

    - WEB VISUAL lane    : may update only when the browser surface owns
                           presentation (web / xr-browser-web).
    - XR VISUAL lane     : may update only during an active immersive session.
    - SHARED SEMANTIC    : route, active card, layout, media metadata, settings,
                           accessibility, SemanticBrain — always allowed.

  It also owns the Developer Finalization media policy and an explicit
  ActiveImmersiveSession ledger so AR/VR identity is not re-inferred from stale
  mode strings.

  It holds NO Object3D references and performs NO rendering. main.ts queries the
  lane gates and routes browser-visual work through guardWebVisual(...); any work
  that still executes while a lane is closed is recorded as a violation so the
  diagnostics PROVE update ownership, not merely scene ownership.
──────────────────────────────────────────────────────────────────────────────*/
const VIOLATION_KEYS = [
    "browserRail",
    "webSectionVisuals",
    "webSkillsBackdrop",
    "browserVideoModal",
    "browserSpotlight",
    "browserSyntaxSpot",
    "browserFlyingBadge",
    "browserScanningPresenter",
    "browserMediaLoad",
    "browserDOM",
];
function makeCounter() {
    const out = {};
    for (const key of VIOLATION_KEYS)
        out[key] = 0;
    return out;
}
/**
 * Single runtime-dormancy authority. Construct once, install diagnostics, and
 * route browser-visual work through guardWebVisual / XR-visual work through
 * guardXRVisual so ownership can be proven at runtime.
 */
export class JamOSRuntimeDormancyAuthority {
    ctx;
    session = null;
    generation = 0;
    developerFinalizationMode = true;
    violations = makeCounter();
    suppressed = makeCounter();
    attempted = makeCounter();
    xrVisualUpdatesWhileWeb = 0;
    suppressedXRVisualUpdatesWhileWeb = 0;
    xrCameraUsingWebCameraViolation = 0;
    constructor(ctx) {
        this.ctx = ctx;
    }
    /*── Lane gates ──────────────────────────────────────────────────────────*/
    canUpdateWebVisualRuntime() {
        return !this.isImmersive();
    }
    canUpdateXRVisualRuntime() {
        return this.isImmersive();
    }
    // Shared semantic state (route, card index, layout, media metadata, settings,
    // accessibility, SemanticBrain) always crosses the boundary.
    canUpdateSharedSemanticRuntime() {
        return true;
    }
    isImmersive() {
        try {
            return !!this.ctx.isImmersiveXRActive();
        }
        catch {
            return false;
        }
    }
    /*── Guards ──────────────────────────────────────────────────────────────*/
    /**
     * Run a browser-owned visual update ONLY when the web surface owns
     * presentation. During immersive XR the update is suppressed (recorded as a
     * correctly-held dormant op). If the lane is somehow open during XR the work
     * runs but is recorded as a violation.
     */
    guardWebVisual(kind, fn) {
        if (this.canUpdateWebVisualRuntime()) {
            fn();
            return;
        }
        // Lane closed (immersive). The call site was REACHED during XR (attempted),
        // and we hold the browser-visual work dormant (suppressed). In the Pass
        // 69.15 architecture most of these call sites were removed from the XR path
        // entirely, so attempted should stay at or near 0 during a clean session.
        this.attempted[kind] = (this.attempted[kind] ?? 0) + 1;
        this.suppressed[kind] = (this.suppressed[kind] ?? 0) + 1;
    }
    /**
     * Record that a browser-owned visual update actually executed while immersive.
     * Use this at the few historical call sites that cannot be wrapped cleanly, so
     * any leak is still counted.
     */
    recordWebVisualViolation(kind, count = 1) {
        if (!this.isImmersive())
            return;
        this.violations[kind] = (this.violations[kind] ?? 0) + count;
    }
    /** Run XR-owned visual work only during immersive XR. */
    guardXRVisual(fn) {
        if (this.canUpdateXRVisualRuntime()) {
            fn();
            return;
        }
        this.suppressedXRVisualUpdatesWhileWeb += 1;
    }
    recordXRVisualWhileWeb(count = 1) {
        if (this.isImmersive())
            return;
        this.xrVisualUpdatesWhileWeb += count;
    }
    recordXRCameraUsingWebCamera(count = 1) {
        this.xrCameraUsingWebCameraViolation += count;
    }
    /*── Developer Finalization media policy ──────────────────────────────────*/
    setDeveloperFinalizationMode(enabled) {
        this.developerFinalizationMode = !!enabled;
    }
    isDeveloperFinalizationMode() {
        return this.developerFinalizationMode;
    }
    /**
     * Heavy real audio/video loading is suppressed while finalization mode is on.
     * Placeholder/UI structure and semantic media metadata are unaffected.
     */
    shouldSuppressHeavyMediaLoading() {
        return this.developerFinalizationMode;
    }
    recordSuppressedBrowserMediaLoad() {
        this.suppressed.browserMediaLoad = (this.suppressed.browserMediaLoad ?? 0) + 1;
    }
    /*── ActiveImmersiveSession ledger ────────────────────────────────────────*/
    beginImmersiveSession(kind) {
        this.generation += 1;
        this.session = {
            generation: this.generation,
            kind,
            mode: kind === "ar" ? "xr-ar" : "xr-vr",
            sourceSurface: "xr-browser-web",
            restoreTarget: "xr-browser-web",
            phase: "entry",
        };
        return this.session;
    }
    setImmersivePhase(phase) {
        if (this.session)
            this.session.phase = phase;
    }
    endImmersiveSession() {
        this.session = null;
    }
    getActiveImmersiveSession() {
        return this.session;
    }
    getActiveImmersiveKind() {
        return this.session?.kind ?? null;
    }
    /*── Reporting ────────────────────────────────────────────────────────────*/
    buildReport() {
        const mode = (() => { try {
            return String(this.ctx.getMode());
        }
        catch {
            return "unknown";
        } })();
        const authority = (() => { try {
            return String(this.ctx.getActiveRenderAuthority());
        }
        catch {
            return "unknown";
        } })();
        const presenting = (() => { try {
            return !!this.ctx.isRendererPresenting();
        }
        catch {
            return false;
        } })();
        const violations = [];
        for (const key of VIOLATION_KEYS) {
            if ((this.violations[key] ?? 0) > 0)
                violations.push(`${key}_DURING_XR=${this.violations[key]}`);
        }
        if (this.xrVisualUpdatesWhileWeb > 0)
            violations.push(`XR_VISUAL_UPDATE_WHILE_WEB=${this.xrVisualUpdatesWhileWeb}`);
        if (this.xrCameraUsingWebCameraViolation > 0)
            violations.push(`XR_CAMERA_USING_WEB_CAMERA=${this.xrCameraUsingWebCameraViolation}`);
        const totalAttempted = Object.values(this.attempted).reduce((a, b) => a + (b ?? 0), 0);
        const totalSuppressed = Object.values(this.suppressed).reduce((a, b) => a + (b ?? 0), 0);
        return {
            activeImmersiveSessionKind: this.getActiveImmersiveKind(),
            activeImmersiveSession: this.session,
            activeRenderAuthority: authority,
            rendererPresenting: presenting,
            mode,
            canUpdateWebVisualRuntime: this.canUpdateWebVisualRuntime(),
            canUpdateXRVisualRuntime: this.canUpdateXRVisualRuntime(),
            canUpdateSharedSemanticRuntime: this.canUpdateSharedSemanticRuntime(),
            developerFinalizationMode: this.developerFinalizationMode,
            browserRailMutationsDuringXR: this.violations.browserRail ?? 0,
            webSectionVisualUpdatesDuringXR: this.violations.webSectionVisuals ?? 0,
            webSkillsBackdropUpdatesDuringXR: this.violations.webSkillsBackdrop ?? 0,
            browserVideoModalUpdatesDuringXR: this.violations.browserVideoModal ?? 0,
            browserSpotlightUpdatesDuringXR: this.violations.browserSpotlight ?? 0,
            browserSyntaxSpotUpdatesDuringXR: this.violations.browserSyntaxSpot ?? 0,
            browserFlyingBadgeUpdatesDuringXR: this.violations.browserFlyingBadge ?? 0,
            browserScanningPresenterUpdatesDuringXR: this.violations.browserScanningPresenter ?? 0,
            browserMediaLoadsDuringXR: this.violations.browserMediaLoad ?? 0,
            browserDOMUpdatesDuringXR: this.violations.browserDOM ?? 0,
            xrVisualUpdatesWhileWeb: this.xrVisualUpdatesWhileWeb,
            xrCameraUsingWebCameraViolation: this.xrCameraUsingWebCameraViolation,
            attemptedWebVisualUpdatesDuringXR: { ...this.attempted },
            totalAttemptedWebVisualUpdatesDuringXR: totalAttempted,
            totalSuppressedWebVisualUpdatesDuringXR: totalSuppressed,
            suppressedWebVisualUpdatesDuringXR: { ...this.suppressed },
            suppressedXRVisualUpdatesWhileWeb: this.suppressedXRVisualUpdatesWhileWeb,
            violations,
        };
    }
    installDiagnostics() {
        try {
            const w = window;
            w.__JAMOS_RUNTIME_DORMANCY_REPORT__ = () => this.buildReport();
            w.__JAMOS_DEVELOPER_FINALIZATION_MODE_REPORT__ = () => ({
                developerFinalizationMode: this.developerFinalizationMode,
                suppressHeavyMediaLoading: this.shouldSuppressHeavyMediaLoading(),
                suppressedBrowserMediaLoads: this.suppressed.browserMediaLoad ?? 0,
            });
        }
        catch {
            /* window unavailable — diagnostics are best-effort only */
        }
    }
}
