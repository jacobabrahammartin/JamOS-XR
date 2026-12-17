/*──────────────────────────────────────────────────────────────────────────────
  JamOSSceneShell.ts — Pass 69.11 Web/XR Scene Shell Separation Architecture

  Jam OS is a dual-surface (browser + XR) operating-system-style experience with
  XR-native counterparts for the browser presentation. Prior to Pass 69.11 the
  browser and XR visuals shared a single THREE.Scene and a single camera, and
  isolation depended on visibility suppression being perfect across many code
  paths. This module replaces that fragile coupling with two independent scene
  shells:

    - Web Scene Shell : owns browser / desktop / mobile / xr-browser-web 3D
      presentation (CardRail, grid/floor/environment, backdrop, browser 3D UI).
    - XR Scene Shell  : owns immersive AR/VR presentation (XRBackgroundManager,
      XR grid/floor/background, XRFrontStageRoot, ImmersiveCardRailXR,
      SpatialCardRailXR, XR controls/media runtime, XR-native panels, XR
      controller/cursor/ray visuals).

  Only shared APP STATE crosses the boundary. Object3D roots never cross it.

  Camera contract (Pass 69.11 corrected):
    - webShell.scene  !== xrShell.scene
    - webShell.camera !== xrShell.camera
    - The web composer renders ONLY webShell.scene with webShell.camera.
    - JamOSXRAdapter receives ONLY xrShell.scene and xrShell.camera.
    - xrShell.camera is a MINIMAL reference camera object. During an active
      WebXR session the real headset view is driven by renderer.xr / the WebXR
      runtime's per-eye cameras; Three.js writes the head pose into the
      reference camera's matrixWorld inside renderer.render(xrScene, xrCamera).
      Nothing in this module manually orbits or "fakes" the headset camera.

  This module owns no XR/browser content. It only constructs the empty shells,
  exposes scene/camera/sub-root handles, and provides diagnostics that prove
  scene AND camera separation at runtime.
──────────────────────────────────────────────────────────────────────────────*/
import * as THREE from "three";
function makeShellGroups(scene, kind) {
    const root = new THREE.Group();
    root.name = `JamOS${kind === "web" ? "Web" : "XR"}ShellRoot`;
    const environmentRoot = new THREE.Group();
    environmentRoot.name = `JamOS${kind === "web" ? "Web" : "XR"}EnvironmentRoot`;
    const presenterRoot = new THREE.Group();
    presenterRoot.name = `JamOS${kind === "web" ? "Web" : "XR"}PresenterRoot`;
    const uiRoot = new THREE.Group();
    uiRoot.name = `JamOS${kind === "web" ? "Web" : "XR"}UiRoot`;
    // Sub-roots are identity transforms at the scene origin, so any content that
    // is (optionally) parented under them keeps its exact world transform. This
    // makes the shells safe to adopt without altering existing layout/placement.
    scene.add(environmentRoot);
    scene.add(presenterRoot);
    scene.add(uiRoot);
    scene.add(root);
    return { root, environmentRoot, presenterRoot, uiRoot };
}
function makeShellCamera(config, name) {
    const camera = new THREE.PerspectiveCamera(config.fov, config.aspect, config.near, config.far);
    camera.name = name;
    if (config.position)
        camera.position.set(config.position.x, config.position.y, config.position.z);
    return camera;
}
/**
 * Build the Web Scene Shell. The caller owns populating it with the browser
 * environment, CardRail, backdrop, and browser 3D UI exactly as before — this
 * factory only provides the dedicated scene, web camera, and sub-roots.
 */
export function createJamOSWebSceneShell(_renderer, cameraConfig) {
    const scene = new THREE.Scene();
    scene.name = "JamOSWebScene";
    const camera = makeShellCamera(cameraConfig, "JamOSWebCamera");
    const groups = makeShellGroups(scene, "web");
    const shell = {
        kind: "web",
        scene,
        camera,
        ...groups,
    };
    registerSceneShell(shell);
    return shell;
}
/**
 * Build the XR Scene Shell. The caller (JamOSXRAdapter + the XR runtime wiring
 * in main.ts) populates it with XRBackgroundManager, XRFrontStageRoot,
 * ImmersiveCardRailXR, SpatialCardRailXR, XR controls/media runtime, and the
 * XR-native counterpart roots. The xrReferenceCamera produced here is the
 * minimal reference object handed to renderer.render(xrScene, xrReferenceCamera)
 * — WebXR drives the actual headset view.
 */
export function createJamOSXRSceneShell(_renderer, cameraConfig) {
    const scene = new THREE.Scene();
    scene.name = "JamOSXRScene";
    const camera = makeShellCamera(cameraConfig, "JamOSXRReferenceCamera");
    const groups = makeShellGroups(scene, "xr");
    const shell = {
        kind: "xr",
        scene,
        camera,
        ...groups,
    };
    registerSceneShell(shell);
    return shell;
}
let __webShell = null;
let __xrShell = null;
let __roots = {};
let __ctx = {};
let __activeAuthority = "web";
function registerSceneShell(shell) {
    if (shell.kind === "web")
        __webShell = shell;
    else
        __xrShell = shell;
}
/** Walk up the parent chain and return the owning THREE.Scene, if any. */
function resolveOwningScene(object) {
    let current = object ?? null;
    let guard = 0;
    while (current && guard++ < 4096) {
        if (current.isScene)
            return current;
        current = current.parent;
    }
    return null;
}
function classifyOwnership(object) {
    if (!object)
        return "none";
    const owning = resolveOwningScene(object);
    if (!owning)
        return "none";
    if (__webShell && owning === __webShell.scene)
        return "web";
    if (__xrShell && owning === __xrShell.scene)
        return "xr";
    return "unknown";
}
function safeResolve(getter) {
    if (!getter)
        return null;
    try {
        return getter() ?? null;
    }
    catch {
        return null;
    }
}
export function buildJamOSSceneShellReport() {
    const mode = (() => { try {
        return String(__ctx.getMode?.() ?? "unknown");
    }
    catch {
        return "unknown";
    } })();
    const xrSessionPhase = (() => { try {
        return String(__ctx.getXrSessionPhase?.() ?? "unknown");
    }
    catch {
        return "unknown";
    } })();
    const rendererPresenting = (() => { try {
        return __ctx.isRendererPresenting?.() ?? null;
    }
    catch {
        return null;
    } })();
    const activeRenderAuthority = (() => { try {
        return __ctx.getActiveRenderAuthority?.() ?? __activeAuthority;
    }
    catch {
        return __activeAuthority;
    } })();
    const renderedByComposer = (() => { try {
        return __ctx.isComposerRenderingWeb?.() ?? (activeRenderAuthority === "web");
    }
    catch {
        return activeRenderAuthority === "web";
    } })();
    const renderedByXRLoop = (() => { try {
        return __ctx.isXRLoopRenderingXR?.() ?? (activeRenderAuthority === "xr");
    }
    catch {
        return activeRenderAuthority === "xr";
    } })();
    const web = __webShell;
    const xr = __xrShell;
    const browserCardRail = safeResolve(__roots.browserCardRail);
    const browserGrid = safeResolve(__roots.browserGrid);
    const browserBackdrop = safeResolve(__roots.browserBackdrop);
    const xrBackground = safeResolve(__roots.xrBackground);
    const xrFrontStage = safeResolve(__roots.xrFrontStage);
    const immersiveCardRail = safeResolve(__roots.immersiveCardRail);
    const browserTTSOrb = safeResolve(__roots.browserTTSOrb);
    const xrTTSOrb = safeResolve(__roots.xrTTSOrb);
    const rootOwnership = {
        browserCardRailScene: classifyOwnership(browserCardRail),
        browserGridScene: classifyOwnership(browserGrid),
        browserBackdropScene: classifyOwnership(browserBackdrop),
        xrBackgroundScene: classifyOwnership(xrBackground),
        xrFrontStageScene: classifyOwnership(xrFrontStage),
        immersiveCardRailScene: classifyOwnership(immersiveCardRail),
        browserTTSOrbScene: classifyOwnership(browserTTSOrb),
        xrTTSOrbScene: classifyOwnership(xrTTSOrb),
    };
    // Pass 69.13: resolve + classify the secondary leakage-prone roots.
    const spatialSpotlight3D = safeResolve(__roots.spatialSpotlight3D);
    const immersiveHolographicSyntaxSpotlight = safeResolve(__roots.immersiveHolographicSyntaxSpotlight);
    const spatialGridRailBackButtons = safeResolve(__roots.spatialGridRailBackButtons);
    const flyingBadgesXR = safeResolve(__roots.flyingBadgesXR);
    const xrSectionVisuals = safeResolve(__roots.xrSectionVisuals);
    const xrSkillsBackdrop = safeResolve(__roots.xrSkillsBackdrop);
    const browserSectionVisuals = safeResolve(__roots.browserSectionVisuals);
    const browserSkillsBackdrop = safeResolve(__roots.browserSkillsBackdrop);
    const browserFlyingBadges = safeResolve(__roots.browserFlyingBadges);
    const browserSpot = safeResolve(__roots.browserSpot);
    const browserSyntaxSpot = safeResolve(__roots.browserSyntaxSpot);
    const browserVideoModal = safeResolve(__roots.browserVideoModal);
    const xrVideoModal = safeResolve(__roots.xrVideoModal);
    const secondaryRootOwnership = {
        spatialSpotlight3DScene: classifyOwnership(spatialSpotlight3D),
        immersiveHolographicSyntaxSpotlightScene: classifyOwnership(immersiveHolographicSyntaxSpotlight),
        spatialGridRailBackButtonsScene: classifyOwnership(spatialGridRailBackButtons),
        flyingBadgesXRScene: classifyOwnership(flyingBadgesXR),
        xrSectionVisualsScene: classifyOwnership(xrSectionVisuals),
        xrSkillsBackdropScene: classifyOwnership(xrSkillsBackdrop),
        browserSectionVisualsScene: classifyOwnership(browserSectionVisuals),
        browserSkillsBackdropScene: classifyOwnership(browserSkillsBackdrop),
        browserFlyingBadgesScene: classifyOwnership(browserFlyingBadges),
        browserSpotScene: classifyOwnership(browserSpot),
        browserSyntaxSpotScene: classifyOwnership(browserSyntaxSpot),
        browserVideoModalScene: classifyOwnership(browserVideoModal),
        xrVideoModalScene: classifyOwnership(xrVideoModal),
    };
    const violations = [];
    // Browser-only roots must never live in the XR scene.
    if (rootOwnership.browserCardRailScene === "xr")
        violations.push("BROWSER_CARDRAIL_ATTACHED_TO_XR_SCENE");
    if (rootOwnership.browserGridScene === "xr")
        violations.push("BROWSER_GRID_ATTACHED_TO_XR_SCENE");
    if (rootOwnership.browserBackdropScene === "xr")
        violations.push("BROWSER_BACKDROP_ATTACHED_TO_XR_SCENE");
    if (rootOwnership.browserTTSOrbScene === "xr")
        violations.push("BROWSER_TTS_ORB_ATTACHED_TO_XR_SCENE");
    // XR-only roots must never live in the web scene.
    if (rootOwnership.xrBackgroundScene === "web")
        violations.push("XR_BACKGROUND_ATTACHED_TO_WEB_SCENE");
    if (rootOwnership.xrFrontStageScene === "web")
        violations.push("XR_FRONT_STAGE_ATTACHED_TO_WEB_SCENE");
    if (rootOwnership.immersiveCardRailScene === "web")
        violations.push("IMMERSIVE_CARDRAIL_ATTACHED_TO_WEB_SCENE");
    if (rootOwnership.xrTTSOrbScene === "web")
        violations.push("XR_TTS_ORB_ATTACHED_TO_WEB_SCENE");
    // Same Object3D root must not appear under both shells (clone/reparent leak).
    const checkDualMembership = (label, object) => {
        if (!object || !web || !xr)
            return;
        const inWeb = resolveOwningScene(object) === web.scene;
        const inXr = resolveOwningScene(object) === xr.scene;
        if (inWeb && inXr)
            violations.push(`${label}_PRESENT_UNDER_BOTH_SHELLS`);
    };
    checkDualMembership("BROWSER_CARDRAIL", browserCardRail);
    checkDualMembership("XR_FRONT_STAGE", xrFrontStage);
    checkDualMembership("IMMERSIVE_CARDRAIL", immersiveCardRail);
    checkDualMembership("BROWSER_TTS_ORB", browserTTSOrb);
    checkDualMembership("XR_TTS_ORB", xrTTSOrb);
    // Render-authority vs scene-rendered consistency.
    if (activeRenderAuthority === "xr" && renderedByComposer) {
        violations.push("ACTIVE_AUTHORITY_XR_BUT_WEB_SCENE_RENDERED");
    }
    if (activeRenderAuthority === "web" && renderedByXRLoop) {
        violations.push("ACTIVE_AUTHORITY_WEB_BUT_XR_SCENE_RENDERED");
    }
    // Hard structural separation invariants.
    const distinctSceneObjects = !!web && !!xr && web.scene !== xr.scene;
    const distinctCameraObjects = !!web && !!xr && web.camera !== xr.camera;
    if (!distinctSceneObjects)
        violations.push("WEB_AND_XR_SHARE_SAME_SCENE_OBJECT");
    if (!distinctCameraObjects)
        violations.push("WEB_AND_XR_SHARE_SAME_CAMERA_OBJECT");
    // Pass 69.13: secondary-root cross-context checks.
    //
    // Browser visual roots must NEVER be attached to the XR scene. These are
    // active regression guards and are expected to stay empty.
    if (secondaryRootOwnership.browserSectionVisualsScene === "xr")
        violations.push("BROWSER_SECTION_VISUALS_ATTACHED_TO_XR_SCENE");
    if (secondaryRootOwnership.browserSkillsBackdropScene === "xr")
        violations.push("BROWSER_SKILLS_BACKDROP_ATTACHED_TO_XR_SCENE");
    if (secondaryRootOwnership.browserFlyingBadgesScene === "xr")
        violations.push("BROWSER_FLYING_BADGES_ATTACHED_TO_XR_SCENE");
    if (secondaryRootOwnership.browserSpotScene === "xr")
        violations.push("BROWSER_SPOT_ATTACHED_TO_XR_SCENE");
    if (secondaryRootOwnership.browserSyntaxSpotScene === "xr")
        violations.push("BROWSER_SYNTAX_SPOT_ATTACHED_TO_XR_SCENE");
    if (secondaryRootOwnership.browserVideoModalScene === "xr")
        violations.push("BROWSER_VIDEO_MODAL_ATTACHED_TO_XR_SCENE");
    //
    // Pass 69.15: these XR-named roots were moved from environmentGroup (webScene)
    // into xrScene. They are now ACTIVE regression guards — if any of them is found
    // attached to the web scene again, it is a violation. ("none" is tolerated for
    // lazily-constructed roots that do not exist yet in the current session.)
    if (secondaryRootOwnership.spatialSpotlight3DScene === "web")
        violations.push("SPATIAL_SPOTLIGHT3D_ATTACHED_TO_WEB_SCENE");
    if (secondaryRootOwnership.immersiveHolographicSyntaxSpotlightScene === "web")
        violations.push("IMMERSIVE_SYNTAX_SPOTLIGHT_ATTACHED_TO_WEB_SCENE");
    if (secondaryRootOwnership.spatialGridRailBackButtonsScene === "web")
        violations.push("SPATIAL_GRID_RAIL_BACK_BUTTONS_ATTACHED_TO_WEB_SCENE");
    if (secondaryRootOwnership.flyingBadgesXRScene === "web")
        violations.push("FLYING_BADGES_XR_ATTACHED_TO_WEB_SCENE");
    return {
        mode,
        xrSessionPhase,
        rendererPresenting,
        activeRenderAuthority,
        webShell: {
            sceneUuid: web?.scene.uuid ?? null,
            cameraUuid: web?.camera.uuid ?? null,
            sceneChildCount: web ? web.scene.children.length : null,
            rootChildCount: web ? web.root.children.length : null,
            environmentRootChildCount: web ? web.environmentRoot.children.length : null,
            presenterRootChildCount: web ? web.presenterRoot.children.length : null,
            uiRootChildCount: web ? web.uiRoot.children.length : null,
            renderedByComposer,
        },
        xrShell: {
            sceneUuid: xr?.scene.uuid ?? null,
            cameraUuid: xr?.camera.uuid ?? null,
            sceneChildCount: xr ? xr.scene.children.length : null,
            rootChildCount: xr ? xr.root.children.length : null,
            environmentRootChildCount: xr ? xr.environmentRoot.children.length : null,
            presenterRootChildCount: xr ? xr.presenterRoot.children.length : null,
            uiRootChildCount: xr ? xr.uiRoot.children.length : null,
            renderedByXRLoop,
        },
        cameraSeparation: {
            webCameraUuid: web?.camera.uuid ?? null,
            xrCameraUuid: xr?.camera.uuid ?? null,
            distinctCameraObjects,
        },
        sceneSeparation: {
            webSceneUuid: web?.scene.uuid ?? null,
            xrSceneUuid: xr?.scene.uuid ?? null,
            distinctSceneObjects,
        },
        rootOwnership,
        secondaryRootOwnership,
        violations,
    };
}
/** Update which shell is currently presenting (web / xr / transition). */
export function setJamOSActiveRenderAuthority(authority) {
    __activeAuthority = authority;
}
export function getJamOSActiveRenderAuthority() {
    return __activeAuthority;
}
/**
 * Install the diagnostic. main.ts supplies live getters for the major roots and
 * the runtime context so the report reflects real ownership/authority state.
 */
export function installJamOSSceneShellDiagnostic(roots, ctx) {
    __roots = { ...__roots, ...roots };
    __ctx = { ...__ctx, ...ctx };
    try {
        window.__JAMOS_SCENE_SHELL_REPORT__ =
            () => buildJamOSSceneShellReport();
    }
    catch {
        /* window unavailable — diagnostics are best-effort only */
    }
}
