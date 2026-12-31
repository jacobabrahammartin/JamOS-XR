// @ts-nocheck
import * as THREE from "three";
import { XRBackgroundManager } from "./XRBackgroundManager.js";
import { XRUIRoot } from "./xrui/XRUIRoot.js";
import { XRInputRaycaster } from "./XRInputRaycaster.js";
import { XRSemanticBridge } from "./XRSemanticBridge.js";
import { XRSessionManager } from "./XRSessionManager.js";
import { XRButton } from "./xrui/XRButtons.js";
import { XRPanel } from "./xrui/XRPanel.js";
import { XRText } from "./xrui/XRText.js";
import { XRBoxArtHorizonBackdrop } from "./XRBoxArtHorizonBackdrop.js";
import { XRBillboardLayer } from "./XRBillboardLayer.js";
import { xrSafe } from "./xrSafe.js";
import { formatXRGridGapButtonLabel, formatXRGridGapReadout } from "./xr/developer/XRGridGapValueReadout.js";
import { XRDeveloperPanelHingeRig } from "./xr/developer/XRDeveloperPanelHingeRig.js";
import { cursorParams, XR_NATIVE_CURSOR_RIPPLE_AVAILABLE } from "./Settings.js";
import { XRNativeWaterRippleField } from "./xr/effects/XRNativeWaterRippleField.js";
import { XRInteractionTrailMesh } from "./xr/effects/XRInteractionTrailMesh.js";
import { XRNativeCursorSystem } from "./xr/input/XRNativeCursorSystem.js";
import { XRRealityBendRippleEffect } from "./xr/reality-bend/XRRealityBendRippleEffect.js";
import { XRControllerRealityBendEmitter } from "./xr/reality-bend/XRControllerRealityBendEmitter.js";
import { XRControllerLocatorAuthority } from "./xr/controllers/XRControllerLocatorAuthority.js";
import { XRRealityBendProtectionRegistry } from "./xr/reality-bend/XRRealityBendProtectionRegistry.js";
import { XRRealityBendResponderRegistry } from "./xr/reality-bend/XRRealityBendResponderRegistry.js";
import { XRBrowserCursorSystem } from "./xr/input/XRBrowserCursorSystem.js";
import { XRPanelAnchorPyramid } from "./XRPanelAnchorPyramid.js";
import { addXRDeveloperModeListener, isXRDeveloperModeEnabled as isXRDeveloperModeAuthorityEnabled } from "./XRDeveloperModeAuthority.js";
import { attachXRInteractionTarget, detachXRInteractionTarget, notifyXRInteractionTargetStateChanged, setXRPrimitiveProxyDebugVisible, } from "./XRInteractionTargets.js";
import { XR_3D_GLOW_MODE_CHANGED_EVENT } from './xr/interaction/XR3DGlowModeAuthority.js';
import { addXRBakedUILuminanceModeListener, getXRBakedUILuminanceMode, setXRBakedUILuminanceMode, } from "./xr/assets/JamOSXRBakedUILuminanceAuthority.js";
const XR_NATIVE_CURSOR_VISUAL_STATE_LOOKUP = Object.freeze({
    'authored-mesh': 'authored-mesh',
    'minimal-native': 'minimal-native',
    hidden: 'hidden',
});
// LEGACY XR ATLAS BADGE PATH RETIRED:
// This manifest constant remains only so old defensive adapter methods can
// resolve and immediately discard legacy inputs without reviving an immersive
// XR atlas/GIF badge. Immersive XR uses XRJamosBadgePresenter with a GLB mesh
// badge only; DOM atlas badge behavior is scoped to web/xr-browser-web.
const XR_JAMOS_BADGE_ATLAS_MANIFEST_URL = ""; // Pass 69.29: old badge atlas URL intentionally blank/retired.
const XR_ERROR_CONSOLE_PAGE_SIZE = 4;
const XR_ERROR_CONSOLE_SCROLL_ENTER_THRESHOLD = 0.55;
const XR_ERROR_CONSOLE_SCROLL_RELEASE_THRESHOLD = 0.25;
const XR_DEVELOPER_LUMINANCE_BUTTONS = [
    { mode: 'scene-authored-unlit', key: 'luminanceScene', label: 'Scene' },
    { mode: 'audit-unlit', key: 'luminanceAudit', label: 'Audit' },
    { mode: 'preserve-authored-unlit', key: 'luminancePreserve', label: 'Preserve' },
    { mode: 'soft-lift', key: 'luminanceSoft', label: 'Soft' },
    { mode: 'balanced-self-lit', key: 'luminanceBalanced', label: 'Balanced' },
    { mode: 'detail-self-lit', key: 'luminanceDetail', label: 'Detail' },
    { mode: 'accessibility-bright', key: 'luminanceBright', label: 'A11y Bright' },
];
function formatXRBakedUILuminanceModeLabel(mode) {
    switch (mode) {
        case 'scene-authored-unlit': return 'Scene Authored Unlit';
        case 'audit-unlit': return 'Audit Unlit';
        case 'preserve-authored-unlit': return 'Preserve Authored Unlit';
        case 'soft-lift': return 'Soft Lift';
        case 'balanced-self-lit': return 'Balanced Self Lit';
        case 'detail-self-lit': return 'Detail Self Lit';
        case 'accessibility-bright': return 'Accessibility Bright';
    }
}
export class JamOSXRAdapter {
    opts;
    sessionManager;
    background = new XRBackgroundManager();
    uiRoot = new XRUIRoot();
    input;
    nativeCursor;
    xrBrowserCursor;
    realityBendRippleEffect;
    controllerRealityBendEmitter;
    controllerLocator;
    realityBendProtectionRegistry;
    realityBendResponderRegistry;
    realityBendEnvironmentResponderRoot = new THREE.Group();
    realityBendEnvironmentResponderMeshes = [];
    realityBendEnvironmentResponderGeometry = null;
    xrBrowserCursorBridgeEnabledLastFrame = false;
    nativeCursorOwnerLastFrame = 'none';
    bridge;
    billboard;
    billboardLayer = new XRBillboardLayer();
    rendererClearSnapshot = null;
    panels = [];
    buttons = {};
    eventDisposers = [];
    interactiveRootsScratch = [];
    emptyInteractionHits = [];
    semanticHitsScratch = [];
    semanticEventsScratch = [];
    statusText = null;
    overviewText = null;
    guideText = null;
    timelineText = null;
    overviewShell = null;
    guideShell = null;
    timelineShell = null;
    mediaText = null;
    stageText = null;
    layoutRuntimeText = null;
    inputDiagnosticsText = null;
    semanticInspectorText = null;
    errorConsoleText = null;
    // PASS69.395 — error-console scrolling is local presentation state only.
    // It never changes incident ownership or XR input semantics outside the panel.
    errorConsoleScrollOffset = 0;
    errorConsoleScrollLatchByController = new Map();
    errorConsoleDirectionalInputOwned = false;
    developerSceneText = null;
    developerPerformanceText = null;
    developerLogText = null;
    developerInputDeckText = null;
    developerInspectorText = null;
    developerAtmosphereText = null;
    backdropRoot = new THREE.Group();
    backdropMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false });
    backdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.backdropMat);
    lastBackdropAspect = 2.0;
    lastBackdropTexture = null;
    lastBackdropOpacity = -1;
    lastBackdropVisible = false;
    lastBackdropY = Number.NaN;
    lastBackdropDepth = Number.NaN;
    backdropPlacementDirty = true;
    immersiveBackdropDormancyCommitted = false;
    spatialHudRoot = new THREE.Group();
    spatialHudInteractiveRoots = [];
    spatialHudLookTarget = new THREE.Vector3();
    spatialHudUp = new THREE.Vector3(0, 1, 0);
    spatialHudBadgeFallbackTexture = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, THREE.RGBAFormat);
    spatialHudBadgeMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, alphaTest: 0.001, opacity: 1, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false });
    spatialHudBadgeMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.spatialHudBadgeMaterial);
    spatialHudBadgeAnimator = null;
    spatialHudBadgeImageSrc = '';
    spatialHudBadgeAtlasSrc = '';
    spatialHudBadgeAspect = 3.4;
    spatialHudBadgeUsingFallback = true;
    spatialHudBadgeResolvedSrc = '';
    spatialHudPanels = new Map();
    spatialHudButtons = new Map();
    spatialHudVisiblePanelIds = new Set();
    spatialHudVisibleButtonIds = new Set();
    utilityStageProfile = this.uiRoot.getStagingProfile();
    browserCameraSnapshot = null;
    dragControllerIndex = null;
    dragGrabOffset = new THREE.Vector3();
    dragPlane = new THREE.Plane();
    dragNormal = new THREE.Vector3();
    dragHit = new THREE.Vector3();
    dragWorldPos = new THREE.Vector3();
    dragLocalPos = new THREE.Vector3();
    prevSnapshot = {
        route: "",
        layout: "",
        activeCardIndex: -1,
        totalCards: 0,
        a11yOn: false,
        modeLabel: "",
        overviewVisible: true,
        guideVisible: false,
        timelineVisible: false,
        activeCardLabel: "",
        activeCardSub: "",
        activeCardDesc: "",
        activeCardSection: "",
        moreMenuOptionsKey: "",
        experienceMode: "standard",
        timelineHintKey: "",
        lastSectionEnter: "",
        instructionScript: "route",
        instructionIndex: 0,
        instructionKey: "",
        mediaTrackTitle: "",
        mediaIsPlaying: false,
        stageKey: "",
        layoutKey: "",
        backdropKey: "",
        inputDiagnosticsKey: "",
        semanticInspectorKey: "",
        incidentKey: "",
        luminanceMode: "",
        glowModeKey: "",
        atmosphereKey: "",
    };
    overviewVisible = true;
    guideVisible = false;
    timelineVisible = false;
    experienceMode = "standard";
    instructionScript = "route";
    instructionIndex = 0;
    instructionClock = 0;
    instructionAdvanceSeconds = 4.5;
    timelineHint = { year: "", entryIndex: null };
    lastSectionEnter = "";
    last = performance.now();
    installed = false;
    stationaryUtilityUi = true;
    developerMenu = null;
    errorConsoleMenu = null;
    developerMenuOpen = false;
    developerMenuScale = 0.01;
    developerMenuScaleTarget = 0.01;
    errorConsoleScale = 0.01;
    errorConsoleScaleTarget = 0.01;
    developerMenuComboWindowMs = 220;
    leftAuxDeadline = 0;
    rightAuxDeadline = 0;
    comboLatched = false;
    controllerMenuWorld = new THREE.Vector3();
    controllerMenuLookTarget = new THREE.Vector3();
    controllerMenuQuat = new THREE.Quaternion();
    developerMenuOpenScale = 1.34;
    errorConsoleOpenScale = 1.26;
    developerMenuAttached = true;
    errorConsoleAttached = true;
    developerMenuGrabControllerIndex = null;
    errorConsoleGrabControllerIndex = null;
    developerMenuTargetWorld = new THREE.Vector3();
    errorConsoleTargetWorld = new THREE.Vector3();
    developerMenuHomeWorld = new THREE.Vector3();
    errorConsoleHomeWorld = new THREE.Vector3();
    developerMenuForward = new THREE.Vector3();
    developerMenuUp = new THREE.Vector3();
    developerMenuRight = new THREE.Vector3();
    errorConsoleForward = new THREE.Vector3();
    errorConsoleUp = new THREE.Vector3();
    errorConsoleRight = new THREE.Vector3();
    developerReleasedWorld = new THREE.Vector3();
    developerReleasedQuat = new THREE.Quaternion();
    errorReleasedWorld = new THREE.Vector3();
    errorReleasedQuat = new THREE.Quaternion();
    developerGrabLocalOffset = new THREE.Vector3();
    errorGrabLocalOffset = new THREE.Vector3();
    developerGrabLocalQuat = new THREE.Quaternion();
    errorGrabLocalQuat = new THREE.Quaternion();
    controllerMenuQuatInverse = new THREE.Quaternion();
    grabWorldPos = new THREE.Vector3();
    panelGrabWorldQuat = new THREE.Quaternion();
    panelReturnStartWorld = { developer: new THREE.Vector3(), error: new THREE.Vector3() };
    panelReturnStartQuat = { developer: new THREE.Quaternion(), error: new THREE.Quaternion() };
    panelReturnTargetWorld = { developer: new THREE.Vector3(), error: new THREE.Vector3() };
    panelReturnTargetQuat = { developer: new THREE.Quaternion(), error: new THREE.Quaternion() };
    panelReturnLookTarget = { developer: new THREE.Vector3(), error: new THREE.Vector3() };
    panelReturnT = { developer: 0, error: 0 };
    panelReturning = { developer: false, error: false };
    panelReturnControllerIndex = { developer: null, error: null };
    panelHomeSqueezeWasDown = { developer: false, error: false };
    // Pass 44 Bug 7 fix: track when grip first went down per-panel so we can
    // detect the rising edge across a small window of frames instead of relying
    // on `squeezeJustPressed` being true on a single specific frame. WebXR
    // gamepads on Quest can report pressed=true and squeezeJustPressed=false on
    // the very first frame the user clamps the grip — squeezestart fires the
    // event late, the gamepad's button[1].pressed lags by one frame, etc.
    // The single-frame edge previously used here would miss those cases and the
    // panel would stay attached for the entire grip-hold.
    // panelHomeSqueezeFiredForHold: edge has already been consumed for the
    // current grip-hold; do not fire again until grip is released.
    panelHomeSqueezeFiredForHold = { developer: false, error: false };
    panelReturnDurationSeconds = 0.42;
    errorConsoleLookTarget = new THREE.Vector3();
    errorConsoleQuat = new THREE.Quaternion();
    panelHomeQuat = new THREE.Quaternion();
    cameraWorld = new THREE.Vector3();
    panelAnchorPyramid = null;
    // One gate cache mirrors the single in-memory XR Developer Mode authority.
    developerModeGateLast = true;
    panelOpenTinyScale = 0.01;
    developerAttachedMaxSpreadWidth = 2.55;
    developerDetachedMaxSpreadWidth = 3.35;
    developerAttachedGrabMaxDistance = 1.25;
    developerDetachedGrabMaxDistance = 3.35;
    errorAttachedGrabMaxDistance = 1.35;
    errorDetachedGrabMaxDistance = 2.75;
    developerMenuSections = [];
    // PASS69.364 — post-spawn developer-panel hinge choreography. The existing
    // menu spawn remains the sole authority until its flat pose + root scale
    // settle; only then does this rig acquire the section groups.
    developerMenuHingeRig = null;
    developerMenuHingeProfile = 'arc';
    developerMenuHingePresentation = 'closed';
    developerMenuSectionLayoutAuthority = 'host';
    developerMenuHingeSettleEpsilon = 0.0015;
    developerMenuMinimumPanelGap = 0.035;
    developerMenuFlatTargetKey = '';
    // PASS69.215 — each blue developer pane's existing XRPanel mesh is also the
    // physical ray occluder. Buttons remain separate foreground targets; no
    // duplicate plane, second raycast pass, or frame-polled blocker is created.
    developerPanelOccluderMeshes = [];
    developerPanelOccludersActive = false;
    developerMenuSpreadT = 0;
    developerMenuSpreadTarget = 0;
    developmentPrimitivesEnabled = false;
    xrDiagnosticsEnabled = true;
    lastFrameLoopFaultKey = "";
    lastFrameLoopFaultAt = 0;
    constructor(opts) {
        this.opts = opts;
        this.sessionManager = new XRSessionManager(opts.renderer, {
            onStart: (kind, session, detail) => this.onStart(kind, session, detail),
            onEnd: () => this.onEnd(),
            onVisibilityChange: (visibilityState, session, detail) => this.onSessionVisibilityChange(visibilityState, session, detail),
            onReferenceSpaceReset: (event, referenceSpace, detail) => this.onReferenceSpaceReset(event, referenceSpace, detail),
            onBeforeEndCleanup: () => this.cleanupDeveloperPanelInteractionOwnership(),
        });
        this.input = new XRInputRaycaster(opts.renderer);
        this.bridge = new XRSemanticBridge(opts.core);
        this.input.setInputArbiter?.(this.bridge.getArbiter());
        // PASS69.469: articulated hand interaction has no static dependency on the
        // normal JamOS Web startup graph. The XR-only runtime is imported only after
        // XRSessionManager reports a real immersive session.
        this.immersiveHandRuntime = null;
        this.immersiveHandRuntimeLoadRevision = 0;
        this.wristModeTransitionPromise = null;
        this.pendingHandPresentationEntry = Object.freeze({ policy: 'scene-entry', expiresAtMs: 0 });
        try {
            const handoffListener = (event) => {
                const detail = event?.detail ?? {};
                const requestedMode = detail?.requestedMode === 'ar' || detail?.requestedMode === 'vr'
                    ? detail.requestedMode
                    : null;
                const currentMode = detail?.currentMode === 'ar' || detail?.currentMode === 'vr'
                    ? detail.currentMode
                    : null;
                const isTransition = detail?.selectionDisposition === 'transition-candidate'
                    && requestedMode !== null
                    && currentMode !== null
                    && requestedMode !== currentMode;
                this.pendingHandPresentationEntry = isTransition
                    ? Object.freeze({ policy: 'handoff-continuity', expiresAtMs: performance.now() + 3_000 })
                    : Object.freeze({ policy: 'scene-entry', expiresAtMs: 0 });
            };
            window.addEventListener('jamos:xr-wrist-mode-selected', handoffListener);
            this.eventDisposers.push(() => window.removeEventListener('jamos:xr-wrist-mode-selected', handoffListener));
        }
        catch { }
        try {
            this.xrDiagnosticsEnabled = this.isXRDeveloperModeEnabled();
            const diagnosticsToggleHandler = (_event) => {
                // Diagnostics are part of the same runtime authority. Ignore any
                // independent/stale diagnostics request that would create a half-on
                // developer mode.
                this.xrDiagnosticsEnabled = this.isXRDeveloperModeEnabled();
                this.refreshRuntimeUi(true);
            };
            window.addEventListener('jamos:xr-diagnostics-toggle', diagnosticsToggleHandler);
            this.eventDisposers.push(() => window.removeEventListener('jamos:xr-diagnostics-toggle', diagnosticsToggleHandler));
        }
        catch { }
        // PASS69.367 — XR Developer Mode can also be activated from authored
        // XR settings. Listen to the single authority at the event boundary so that
        // this alternate path receives the same panel-open and primitive-proxy
        // visibility behavior as controller activation. No frame polling is added.
        try {
            let lastAuthorityEnabled = this.isXRDeveloperModeEnabled();
            const disposeDeveloperModeListener = addXRDeveloperModeListener((state) => {
                const nextEnabled = state?.enabled === true;
                const wasEnabled = lastAuthorityEnabled;
                lastAuthorityEnabled = nextEnabled;
                this.xrDiagnosticsEnabled = nextEnabled;
                // PASS69.501 — Developer Mode may expose diagnostics from the
                // authoritative immersive hand runtime, but no second hand presenter
                // exists in this adapter anymore.
                this.immersiveHandRuntime?.setDebugVisible?.(nextEnabled);
                // addXRDeveloperModeListener emits the current state immediately.
                // Treat that as initialization only; runtime work belongs strictly to
                // a real authority edge so browser/XR construction gains no new side
                // effects.
                if (nextEnabled === wasEnabled)
                    return;
                if (!nextEnabled) {
                    // PASS69.375 — Developer Mode and the developer Prims visibility
                    // preference are separate authorities. Locking Developer Mode must
                    // not globally erase primitive PNGs that are still explicitly On;
                    // the Settings Developer Mode proxy is the alternate unlock path.
                    try {
                        setXRPrimitiveProxyDebugVisible(this.developmentPrimitivesEnabled);
                    }
                    catch { }
                    this.reconcileDeveloperSurfaceGates();
                    this.refreshRuntimeUi(true);
                    return;
                }
                // Reassert the remembered Prims preference. This is what makes the
                // authored PNG proxy children return when developer mode is enabled
                // through the alternate settings path.
                try {
                    setXRPrimitiveProxyDebugVisible(this.developmentPrimitivesEnabled);
                }
                catch { }
                if (!wasEnabled)
                    this.requestDeveloperMenuOpen('xr-developer-authority-enabled', state?.source ?? 'authority');
                this.refreshRuntimeUi(true);
            }, true);
            this.eventDisposers.push(disposeDeveloperModeListener);
        }
        catch { }
        try {
            const glowModeHandler = () => this.refreshRuntimeUi(true);
            window.addEventListener(XR_3D_GLOW_MODE_CHANGED_EVENT, glowModeHandler);
            this.eventDisposers.push(() => window.removeEventListener(XR_3D_GLOW_MODE_CHANGED_EVENT, glowModeHandler));
        }
        catch { }
        const nativeCursorRipple = new XRNativeWaterRippleField({
            root: opts.scene,
            visible: false,
            opacity: 0.92,
            radiusScale: 1.7,
            emptySpaceBurstEcho: true,
            cursorWakeMinIntervalSeconds: 0.052,
            cursorWakeMinDistanceMeters: 0.014,
        });
        const nativeCursorTrail = new XRInteractionTrailMesh({
            root: opts.scene,
            visible: false,
            lineWidth: 0.014,
            haloWidth: 0.034,
            pointLifeSeconds: 0.78,
        });
        const xrCursorGrabSequence = Array.isArray(cursorParams.assets?.grabSequence) && cursorParams.assets.grabSequence.length > 0
            ? cursorParams.assets.grabSequence
            : [cursorParams.assets.handOpen, cursorParams.assets.handClosed].filter(Boolean);
        // Pass 64: keep the atlas player available, but do not enable the retro
        // cursor skin by default. XR OS Settings controls runtime activation.
        const xrRetroAtlasConfig = cursorParams.xrNativeRetroAtlas ?? undefined;
        this.nativeCursor = new XRNativeCursorSystem({
            root: opts.scene,
            camera: opts.camera,
            waterRippleField: nativeCursorRipple,
            trailMesh: nativeCursorTrail,
            trailPreferenceEnabled: cursorParams.xrNativeTrailEnabled !== false,
            rippleAvailable: XR_NATIVE_CURSOR_RIPPLE_AVAILABLE,
            ripplePreferenceEnabled: XR_NATIVE_CURSOR_RIPPLE_AVAILABLE && cursorParams.xrNativeRippleEnabled === true,
            authoredCursorAssetId: String(cursorParams.xrNativeCursorAuthoredAssetId ?? 'xr-native-mesh-cursor'),
            cursorWorldSize: Number(cursorParams.xrNativeCursorWorldSize ?? 0.11),
            authoredCursorWorldSize: Number(cursorParams.xrNativeCursorWorldSize ?? 0.11),
            visualState: 'hidden',
            skin: {
                enabled: cursorParams.xrNativeRetroSkinEnabled === true,
                assets: {
                    arrow: cursorParams.assets.arrow,
                    handOpen: cursorParams.assets.handOpen,
                    handClosed: cursorParams.assets.handClosed,
                    grabSequence: xrCursorGrabSequence.length > 0
                        ? xrCursorGrabSequence
                        : [cursorParams.assets.handOpen, cursorParams.assets.handClosed],
                },
                sizesPx: {
                    arrow: Number(cursorParams.sizeArrow ?? 75),
                    hand: Number(cursorParams.sizeHand ?? 100),
                    grab: Number(cursorParams.sizeGrab ?? 100),
                },
                atlas: xrRetroAtlasConfig,
            },
        });
        this.xrBrowserCursor = new XRBrowserCursorSystem({
            nativeCursor: this.nativeCursor,
            enabled: false,
            isSubmissionAllowed: () => false,
        });
        this.input.setNativeCursorSystem?.(this.nativeCursor);
        this.realityBendProtectionRegistry = new XRRealityBendProtectionRegistry();
        this.realityBendRippleEffect = new XRRealityBendRippleEffect({
            enabled: true,
            visible: true,
            xrSessionActive: false,
            maxSources: 3,
            duration: 1.2,
            maxRadius: 0.84,
            softness: 0.105,
            strength: 0.92,
            anisotropy: 0.46,
            dimpleStrength: 1.08,
            crestStrength: 0.96,
            echoStrength: 0.36,
            resealStrength: 0.28,
            carrierOpacity: 0.42,
            carrierDepthScale: 1.08,
        });
        this.realityBendRippleEffect.attach(opts.scene);
        this.realityBendProtectionRegistry.protect(this.realityBendRippleEffect.group, 'reality-bend-self-protection');
        this.controllerLocator = new XRControllerLocatorAuthority({
            input: this.input,
            rippleEffect: this.realityBendRippleEffect,
            camera: opts.camera,
            getHandStates: () => this.immersiveHandRuntime?.getHandStates?.() ?? [],
            getControllerPhysicalState: (handedness) => this.immersiveHandRuntime?.getControllerPhysicalState?.(handedness) ?? 'unknown',
            isManualPresentationGestureLaneOwned: (handedness) => this.immersiveHandRuntime?.isManualPresentationGestureLaneOwned?.(handedness) === true,
        });
        this.realityBendResponderRegistry = new XRRealityBendResponderRegistry({
            effect: this.realityBendRippleEffect,
            protectionRegistry: this.realityBendProtectionRegistry,
            enabled: true,
            runtimeEnabled: false,
            maxResponderDistance: 1.18,
            strength: 0.32,
            opacityBias: 0.12,
            scaleBias: 0.018,
            shimmerBias: 0.08,
        });
        this.createRealityBendEnvironmentResponders('constructor');
        this.controllerRealityBendEmitter = new XRControllerRealityBendEmitter({
            effect: this.realityBendRippleEffect,
            protectionRegistry: this.realityBendProtectionRegistry,
            getControllerPointers: () => this.input.getControllerStates?.() ?? [],
            getNativeCursorState: () => this.getRealityBendNativeCursorState(),
            getNowSeconds: () => {
                try { return performance.now() * 0.001; }
                catch { return Date.now() * 0.001; }
            },
            fallbackDistanceMeters: 2.45,
            radius: 0.84,
            duration: 1.2,
            strength: 0.92,
            softness: 0.105,
            anisotropy: 0.46,
            minEmitIntervalSeconds: 0.18,
        });
        this.syncXRNativeCursorOwnershipState("constructor");
        this.billboard = new XRBoxArtHorizonBackdrop();
        this.installRealityBendDefaultProtections('constructor');
        this.utilityStageProfile = this.uiRoot.getStagingProfile();
        this.backdropRoot.name = "JamOSXRBackdropRoot";
        this.backdropMesh.frustumCulled = false;
        this.backdropMesh.position.set(0, 0, 0);
        this.backdropRoot.add(this.backdropMesh);
        this.spatialHudRoot.name = 'JamOSXRSpatialHudRoot';
        this.background.root.visible = false;
        this.uiRoot.root.visible = false;
        this.spatialHudRoot.visible = false;
        this.billboard.plane.visible = false;
        this.billboardLayer.root.visible = false;
        this.billboardLayer.root.matrixAutoUpdate = false;
        this.billboardLayer.root.updateMatrix();
        this.backdropRoot.visible = false;
        this.backdropMesh.visible = false;
        this.spatialHudBadgeFallbackTexture.colorSpace = THREE.SRGBColorSpace;
        this.spatialHudBadgeFallbackTexture.generateMipmaps = false;
        this.spatialHudBadgeFallbackTexture.minFilter = THREE.LinearFilter;
        this.spatialHudBadgeFallbackTexture.magFilter = THREE.LinearFilter;
        this.spatialHudBadgeFallbackTexture.needsUpdate = true;
        this.spatialHudBadgeMaterial.map = this.spatialHudBadgeFallbackTexture;
        this.spatialHudBadgeMesh.name = 'JamOSXRSpatialBadge';
        this.spatialHudBadgeMesh.frustumCulled = false;
        this.spatialHudBadgeMesh.renderOrder = 34;
        this.spatialHudRoot.add(this.spatialHudBadgeMesh);
        this.billboardLayer.add(this.billboard.plane);
        this.installEventBridgeListeners();
        this.buildUi();
        this.buildSpatialHud();
        try {
            globalThis.__JAMOS_XR_ADAPTER__ = this;
            globalThis.__JAMOS_XR_REALITY_BEND__ = Object.freeze({
                setEnabled: (enabled, reason = 'debug-api') => this.setRealityBendRippleEnabled(enabled, reason),
                setTuning: (patch, reason = 'debug-api') => this.setRealityBendRippleTuning(patch, reason),
                setResponderTuning: (patch, reason = 'debug-api') => this.setRealityBendResponderTuning(patch, reason),
                getDiagnostics: () => this.getRealityBendRippleDiagnostics(),
                collectDiagnostics: () => this.getRealityBendRippleDiagnostics(),
            });
        }
        catch { }
    }
    buildSpatialHud() {
        this.spatialHudBadgeMesh.visible = false;
        // Pass69.82: bottom Back/Grid/Rail generated XRButton primitives are no
        // longer constructed in JamOSXRAdapter. The authored textured primitive
        // proxies in XRStaticControlSurfacePresenter own those actions.
    }
    removeSpatialHudInteractiveRoot(root) {
        const index = this.spatialHudInteractiveRoots.indexOf(root);
        if (index >= 0)
            this.spatialHudInteractiveRoots.splice(index, 1);
    }
    destroySpatialHudPanels() {
        for (const [, entry] of this.spatialHudPanels) {
            this.spatialHudRoot.remove(entry.shell);
            entry.panel.dispose();
            entry.title.dispose();
            entry.body.dispose();
            entry.shell.clear();
        }
        this.spatialHudPanels.clear();
        this.spatialHudVisiblePanelIds.clear();
    }
    destroySpatialHudButtons() {
        for (const [, entry] of this.spatialHudButtons) {
            this.removeSpatialHudInteractiveRoot(entry.button.root);
            this.spatialHudRoot.remove(entry.root);
            entry.button.dispose();
            entry.root.clear();
        }
        this.spatialHudButtons.clear();
        this.spatialHudVisibleButtonIds.clear();
    }
    setDevelopmentPrimitivesEnabled(enabled) {
        const next = !!enabled;
        if (this.developmentPrimitivesEnabled === next)
            return;
        this.developmentPrimitivesEnabled = next;
        try {
            setXRPrimitiveProxyDebugVisible(next);
        }
        catch { }
        if (!next) {
            this.destroySpatialHudPanels();
            this.destroySpatialHudButtons();
            // LEGACY XR ATLAS BADGE PATH RETIRED:
            // Diagnostics primitives may be destroyed here, but immersive XR badge
            // ownership is no longer handled by JamOSXRAdapter/GIF/atlas HUD meshes.
            // The only live immersive badge is XRJamosBadgePresenter's GLB pivot.
        }
        this.refreshRuntimeUi(true);
    }
    setXRDiagnosticsEnabled(_enabled) {
        // No independent diagnostics state: Developer Mode ON means diagnostics ON;
        // User Mode means diagnostics OFF. The existing button remains a status
        // surface but cannot create a contradictory half-enabled runtime.
        const next = this.isXRDeveloperModeEnabled();
        this.xrDiagnosticsEnabled = next;
        try {
            const setter = globalThis.__JAMOS_SET_XR_DIAGNOSTICS_ENABLED__;
            if (typeof setter === 'function')
                setter(next, 'xr-developer-single-authority');
            else
                globalThis.__JAMOS_XR_DIAGNOSTICS_ENABLED__ = next;
        }
        catch { }
        this.refreshRuntimeUi(true);
    }
    invokeSpatialHudAction(action) {
        const key = String(action ?? '').trim();
        if (!key)
            return;
        const handler = this.opts.commands?.[key];
        if (typeof handler !== 'function')
            return;
        try {
            handler();
        }
        catch (error) {
            this.reportPanelIncident(`XR spatial HUD action failed (${key})`, error);
        }
    }
    getOrCreateSpatialHudPanel(id) {
        let entry = this.spatialHudPanels.get(id);
        if (entry)
            return entry;
        const shell = new THREE.Group();
        shell.name = `JamOSXRSpatialPanel_${id}`;
        const panel = new XRPanel({ width: 1.0, height: 0.72, depth: 0.018, color: 0x19338a, opacity: 0.975 });
        const title = new XRText({ text: '', width: 0.84, height: 0.14, fontSize: 38, paddingPx: 28, align: 'left', resolutionScale: 1.45 });
        const body = new XRText({ text: '', width: 0.84, height: 0.38, fontSize: 28, paddingPx: 28, align: 'left', resolutionScale: 1.42, lineHeightMultiplier: 1.2 });
        title.mesh.position.set(0, 0.2, 0.02);
        body.mesh.position.set(0, -0.04, 0.02);
        shell.add(panel.mesh, title.mesh, body.mesh);
        this.spatialHudRoot.add(shell);
        entry = { shell, panel, title, body };
        this.spatialHudPanels.set(id, entry);
        return entry;
    }
    getOrCreateSpatialHudButton(snapshot) {
        const key = String(snapshot.id ?? '').trim();
        const baseWidth = Math.max(0.12, Number(snapshot.width ?? 0.24));
        const baseHeight = Math.max(0.06, Number(snapshot.height ?? 0.082));
        let entry = this.spatialHudButtons.get(key);
        if (entry)
            return entry;
        const btn = new XRButton(`xr-spatial-${key}`, String(snapshot.label ?? 'Action'), baseWidth, baseHeight, {
            base: Number(snapshot.baseColor ?? 0x2140be),
            hover: Number(snapshot.hoverColor ?? 0x3460ff),
            pressed: Number(snapshot.pressedColor ?? 0x6fc2ff),
            text: String(snapshot.textColor ?? '#f6fbff'),
        }, { source: 'xr-spatial', id: key }, () => this.invokeSpatialHudAction(snapshot.action));
        const root = new THREE.Group();
        root.name = `JamOSXRSpatialButton_${key}`;
        root.add(btn.root);
        this.spatialHudRoot.add(root);
        this.spatialHudInteractiveRoots.push(btn.root);
        entry = { root, button: btn, baseWidth, baseHeight };
        this.spatialHudButtons.set(key, entry);
        return entry;
    }
    // Deterministic readable-front orientation.
    //
    // A JamOS XR panel/button is authored so its readable face is +Z. We want
    // that +Z face to point at `target` (a controller/menu/stage anchor — NOT the
    // headset camera; this method is never fed camera.position, preserving the
    // no-head/gaze/camera-following rule).
    //
    // The previous implementation did lookAt(target) (which points -Z at the
    // target) then rotateY(PI) to flip +Z forward, then ran a SECOND corrective
    // check that re-flipped by PI whenever a floating-point dot product landed
    // marginally negative. Because this runs every frame on attached panels, that
    // second flip could toggle frame-to-frame at the boundary and leave controls
    // facing backward. The fix computes a single, stable quaternion in one shot
    // with no corrective re-flip, so the result is identical every frame for the
    // same inputs.
    orientObjectFrontToTarget(object, target) {
        const fromWorld = this._orientFromWorld;
        object.getWorldPosition(fromWorld);
        const forward = this._orientForward;
        forward.copy(target).sub(fromWorld);
        if (forward.lengthSq() < 1e-8)
            return; // degenerate; leave authored orientation intact
        forward.normalize();
        // Build an orthonormal basis whose +Z column is `forward`, using a stable
        // world-up reference. If forward is near-parallel to up, fall back to a
        // side reference so the basis never collapses (which is what produced the
        // intermittent roll/flip before).
        const up = this._orientUp.set(0, 1, 0);
        if (Math.abs(forward.dot(up)) > 0.9995)
            up.set(0, 0, 1);
        const right = this._orientRight.crossVectors(up, forward);
        if (right.lengthSq() < 1e-8) {
            right.set(1, 0, 0);
        }
        right.normalize();
        const trueUp = this._orientTrueUp.crossVectors(forward, right).normalize();
        // Columns: X=right, Y=trueUp, Z=forward → object's +Z faces the target.
        const m = this._orientMatrix.makeBasis(right, trueUp, forward);
        const worldQuat = this._orientWorldQuat.setFromRotationMatrix(m);
        // Convert the desired WORLD quaternion into the object's LOCAL space so the
        // result is correct regardless of parent transforms (panels live under
        // animated controller-home groups).
        const parent = object.parent;
        if (parent) {
            parent.updateWorldMatrix(true, false);
            const parentQuat = parent.getWorldQuaternion(this._orientParentQuat);
            object.quaternion.copy(parentQuat.invert().multiply(worldQuat));
        }
        else {
            object.quaternion.copy(worldQuat);
        }
    }
    // Reusable scratch for orientObjectFrontToTarget (no per-frame allocation).
    _orientFromWorld = new THREE.Vector3();
    _orientForward = new THREE.Vector3();
    _orientUp = new THREE.Vector3();
    _orientRight = new THREE.Vector3();
    _orientTrueUp = new THREE.Vector3();
    _orientMatrix = new THREE.Matrix4();
    _orientWorldQuat = new THREE.Quaternion();
    _orientParentQuat = new THREE.Quaternion();
    applySpatialHudPose(object, snapshot) {
        const pos = snapshot.position;
        if (!pos)
            return;
        object.position.set(pos.x, pos.y, pos.z);
        if (snapshot.quaternion) {
            object.quaternion.set(snapshot.quaternion.x, snapshot.quaternion.y, snapshot.quaternion.z, snapshot.quaternion.w);
        }
    }
    clampSpatialHudToElevatedLane(object, height, zBias = 0) {
        // Pass 29: this used to force panels up to a minY = railY + 0.96 + height*0.30,
        // which overrode every authored Y position from the front-stage anchor
        // model and pushed all panels into a narrow elevated band. That caused
        // the title/badge/section-label/audio/playlist to clump at the top of
        // the view in both AR and VR. The new behavior preserves the authored
        // Y/Z values and only protects against the obvious failure cases:
        //   - Y below the shared floor (would clip into the ground)
        //   - Z in front of the user (the front-stage shell is always behind
        //     -0.5m so anything more positive than that is definitely a bug)
        // Adjust authored anchor poses (XR_FRONT_STAGE_ANCHOR_LOCAL_POSES in
        // main.ts) to change layout — do not reintroduce a hidden global clamp.
        const sharedFloorY = (() => {
            try {
                return Number(window.__JAMOS_XR_SHARED_FLOOR_Y__ ?? 0);
            }
            catch {
                return 0;
            }
        })();
        const minSafeY = sharedFloorY + Math.max(0.05, height * 0.5);
        const maxSafeZ = -0.5 + zBias;
        if (object.position.y < minSafeY)
            object.position.y = minSafeY;
        if (object.position.z > maxSafeZ)
            object.position.z = maxSafeZ;
    }
    resolveTwinBandPose(role, source, width = 1, height = 1) {
        // Pass 29: the previous version of this function forced media to
        // railY + 2.10 and playlist to railY + 1.12, which was an additional
        // elevation on top of the elevated-lane clamp. With the new front-stage
        // anchor poses (audio at y=2.32, playlist at y=2.13, rail at y=1.10)
        // the authored positions already place these surfaces correctly above
        // the rail, so this function now just passes through the requested
        // pose with light X clamping to keep them centered.
        const _stage = this.opts.getStageSnapshot?.() ?? {};
        void _stage;
        void width;
        void height;
        const nextX = THREE.MathUtils.clamp(Number(source.x ?? 0), -0.32, 0.32);
        const nextY = Number(source.y ?? 0);
        const nextZ = Number(source.z ?? -1.7);
        void role;
        return { x: nextX, y: nextY, z: nextZ };
    }
    updateSpatialHudPanels(snapshot) {
        this.spatialHudVisiblePanelIds.clear();
        const panels = snapshot?.panels ?? [];
        for (const panelSnap of panels) {
            const id = String(panelSnap.id ?? '').trim();
            if (!id || id === 'xr-media-prev' || id === 'xr-media-play' || id === 'xr-media-next')
                continue;
            const entry = this.getOrCreateSpatialHudPanel(id);
            const visible = !!panelSnap.visible && !!panelSnap.position;
            entry.shell.visible = visible;
            if (!visible)
                continue;
            this.spatialHudVisiblePanelIds.add(id);
            this.applySpatialHudPose(entry.shell, panelSnap);
            const width = Math.max(0.44, Number(panelSnap.width ?? 0.92));
            const height = Math.max(0.26, Number(panelSnap.height ?? 0.62));
            this.clampSpatialHudToElevatedLane(entry.shell, height, 0.02);
            entry.shell.scale.set(width, height / 0.72, 1);
            const panelMat = entry.panel.mesh.material;
            panelMat.color.setHex(Number(panelSnap.panelColor ?? 0x19338a));
            panelMat.opacity = THREE.MathUtils.clamp(Number(panelSnap.opacity ?? 0.975), 0, 1);
            entry.title.setOptions({ text: String(panelSnap.title ?? ''), color: String(panelSnap.titleColor ?? '#f4fbff') });
            entry.body.setOptions({ text: String(panelSnap.body ?? ''), color: String(panelSnap.textColor ?? '#e5f3ff') });
        }
        for (const [id, entry] of this.spatialHudPanels) {
            if (!this.spatialHudVisiblePanelIds.has(id))
                entry.shell.visible = false;
        }
    }
    updateSpatialHudButtons(snapshot) {
        this.spatialHudVisibleButtonIds.clear();
        const buttons = snapshot?.buttons ?? [];
        for (const buttonSnap of buttons) {
            const id = String(buttonSnap.id ?? '').trim();
            if (!id)
                continue;
            const entry = this.getOrCreateSpatialHudButton(buttonSnap);
            const visible = !!buttonSnap.visible && !!buttonSnap.position;
            entry.root.visible = visible;
            entry.button.setVisible(visible);
            if (!visible)
                continue;
            this.spatialHudVisibleButtonIds.add(id);
            this.applySpatialHudPose(entry.root, buttonSnap);
            entry.button.setLabel(String(buttonSnap.label ?? 'Action'));
            const width = Math.max(0.12, Number(buttonSnap.width ?? entry.baseWidth));
            const height = Math.max(0.06, Number(buttonSnap.height ?? entry.baseHeight));
            this.clampSpatialHudToElevatedLane(entry.root, height, 0.04);
            entry.root.scale.set(width / entry.baseWidth, height / entry.baseHeight, 1);
        }
        for (const [id, entry] of this.spatialHudButtons) {
            if (!this.spatialHudVisibleButtonIds.has(id)) {
                entry.root.visible = false;
                entry.button.setVisible(false);
            }
        }
    }
    resolveSpatialBadgeAtlasSource(src) {
        const trimmed = String(src ?? '').trim();
        if (!trimmed)
            return XR_JAMOS_BADGE_ATLAS_MANIFEST_URL;
        if (/\.json(?:$|[?#])/i.test(trimmed))
            return trimmed;
        if (/JAMosLogo|xr_jam_os_gif_badge|\.gif(?:$|[?#])/i.test(trimmed))
            return XR_JAMOS_BADGE_ATLAS_MANIFEST_URL;
        return trimmed;
    }
    // LEGACY XR ATLAS BADGE PATH RETIRED:
    // This method intentionally disposes any old GIF/atlas animator and leaves
    // the spatial HUD badge mesh hidden. The only XR Jam OS badge is the GLB
    // presenter owned by main.ts/xrScene.
    ensureSpatialBadgeImage(_src) {
        this.spatialHudBadgeAnimator?.dispose();
        this.spatialHudBadgeAnimator = null;
        this.spatialHudBadgeMesh.visible = false;
    }
    updateSpatialBadgeFrame(_dt = 0, opacity = 1) {
        this.spatialHudBadgeMaterial.opacity = THREE.MathUtils.clamp(Number(opacity ?? 1), 0, 1);
        this.spatialHudBadgeMesh.visible = false;
        this.spatialHudBadgeMesh.userData.badgeUsingGpuFlipbook = false;
        this.spatialHudBadgeMesh.userData.badgeRuntime = 'xr-glb-owned-by-main';
    }
    // PASS69.125 (F-02): one-time dormancy transition for the retired generated
    // spatial-twin HUD. With development primitives disabled the frame loop
    // calls this exactly once; afterwards the legacy twin performs zero
    // per-frame snapshot composition, DOM reads, or matrix work.
    spatialHudDormancyCommitted = false;
    nativeCursorOwnershipAuditAt = 0;
    commitSpatialHudDormancy() {
        try {
            this.spatialHudRoot.visible = false;
            this.spatialHudBadgeMesh.visible = false;
            this.destroySpatialHudPanels();
            this.destroySpatialHudButtons();
            this.spatialHudRoot.updateMatrixWorld(true);
            this.spatialHudRoot.userData.jamosXRPass69125SpatialTwinDormant = 'development-primitives-disabled-one-time-transition';
        }
        catch { }
    }
    updateSpatialHud(dt = 0) {
        const snapshot = this.opts.getSpatialTwinSnapshot?.() ?? null;
        const rootVisible = !!snapshot?.visible;
        const primitivesVisible = rootVisible && this.developmentPrimitivesEnabled;
        this.spatialHudRoot.visible = rootVisible;
        if (!rootVisible) {
            this.spatialHudBadgeMesh.visible = false;
            for (const entry of this.spatialHudPanels.values())
                entry.shell.visible = false;
            for (const entry of this.spatialHudButtons.values()) {
                entry.root.visible = false;
                entry.button.setVisible(false);
            }
            return;
        }
        // Pass 69.19: no XR atlas/GIF spatial badge. The GLB badge presenter
        // owned by main.ts is the only immersive Jam OS badge/logo path.
        this.spatialHudBadgeMesh.visible = false;
        this.spatialHudBadgeMesh.userData.badgeRuntime = 'xr-glb-owned-by-main';
        if (!primitivesVisible) {
            this.destroySpatialHudPanels();
            this.destroySpatialHudButtons();
            this.spatialHudRoot.updateMatrixWorld(true);
            return;
        }
        // Pass69.82: there is no generated Back/Grid/Rail bottom button path here.
        // The only live bottom navigation proxies are authored textured primitive
        // proxies resolved against the actual bottom-control meshes.
        this.updateSpatialHudPanels(snapshot);
        this.updateSpatialHudButtons(snapshot);
        this.spatialHudRoot.updateMatrixWorld(true);
    }
    submitXRBrowserCursorInput(input) {
        if (String(this.opts.modeGate.getMode?.() ?? "web") !== "xr-browser-web")
            return;
        if (!this.xrBrowserCursor.isEnabled?.())
            return;
        this.xrBrowserCursor.submit?.(input);
    }
    clearXRBrowserCursorInput() {
        // Public cleanup hook used by main.ts. It is intentionally mode-gated so
        // an external stale cleanup cannot wipe the immersive cursor after AR/VR
        // has taken ownership. Browser-bridge disable transitions are handled
        // inside syncXRNativeCursorOwnershipState().
        if (String(this.opts.modeGate.getMode?.() ?? "web") !== "xr-browser-web")
            return;
        this.xrBrowserCursor.clearInput?.();
    }
    clearXRBrowserCursorInteractionState() {
        if (String(this.opts.modeGate.getMode?.() ?? "web") !== "xr-browser-web")
            return;
        this.xrBrowserCursor.clearInteractionState?.();
        this.nativeCursor.clearVFX?.('browser-cursor-interaction-clear');
    }
    forceClearXRBrowserCursorBridgeForOwnershipChange() {
        this.xrBrowserCursor.clearInteractionState?.();
        this.nativeCursor.clearVFX?.('browser-bridge-ownership-change');
    }
    releaseXRBrowserCursorOwnershipForImmersive(reason = "immersive-entry") {
        try {
            this.xrBrowserCursor.releaseOwnershipForImmersive?.(reason);
        }
        catch { }
        try {
            this.forceClearXRBrowserCursorBridgeForOwnershipChange();
        }
        catch { }
        this.xrBrowserCursorBridgeEnabledLastFrame = false;
        if (this.nativeCursorOwnerLastFrame === 'xr-browser-web-bridge')
            this.nativeCursorOwnerLastFrame = 'none';
    }
    acceptXRBrowserCursorOwnershipForBrowserXR(reason = "browser-resume") {
        // Pass 69.32: browser XR/Quest shell may expose AR/VR buttons, but that is
        // not a controller-owner state for Jam OS.  Keep the browser bridge released;
        // immersive native cursor/input ownership is accepted only after AR/VR
        // selection succeeds and the mode is xr-ar/xr-vr.
        void reason;
        try {
            this.xrBrowserCursor.releaseOwnershipForImmersive?.('pass69.32-browser-bridge-disabled');
        }
        catch { }
        try {
            this.forceClearXRBrowserCursorBridgeForOwnershipChange();
        }
        catch { }
        this.xrBrowserCursorBridgeEnabledLastFrame = false;
        if (this.nativeCursorOwnerLastFrame === 'xr-browser-web-bridge')
            this.nativeCursorOwnerLastFrame = 'none';
        this.syncXRNativeCursorOwnershipState('browser-bridge-disabled');
    }
    acceptXRNativeCursorOwnershipForImmersive(reason = "immersive-entry") {
        const mode = String(this.opts.modeGate.getMode?.() ?? 'web');
        if (mode !== 'xr-vr' && mode !== 'xr-ar')
            return;
        const visualState = this.resolveXRNativeCursorVisualState(true, false);
        const retroEnabled = visualState === 'minimal-native' && cursorParams.xrNativeRetroSkinEnabled === true;
        try {
            this.nativeCursor.acceptOwnershipForImmersive?.({
                visualState,
                retroSkinEnabled: retroEnabled,
                bindLeftController: true,
                bindRightController: true,
            });
        }
        catch { }
        try {
            this.input.setNativeCursorEnabled?.(true);
        }
        catch { }
        try {
            this.input.setNativeCursorVisualState?.(visualState);
        }
        catch { }
        this.syncXRNativeCursorOwnershipState(reason || 'immersive-accept');
    }
    setXRNativeCursorEnabled(enabled, reason = 'settings') {
        cursorParams.xrNativeCursorEnabled = !!enabled;
        this.syncXRNativeCursorOwnershipState(reason);
    }
    setXRNativeCursorVisualMode(mode, reason = 'settings') {
        if (mode !== 'authored-mesh' && mode !== 'minimal-native' && mode !== 'hidden')
            return;
        cursorParams.xrNativeCursorVisualMode = mode;
        cursorParams.xrNativeCursorVisualEnabled = mode !== 'hidden';
        this.syncXRNativeCursorOwnershipState(reason);
    }
    setXRNativeCursorTrailEnabled(enabled, reason = 'settings-compatibility') {
        // Compatibility bridge only. XRNativeCursorSystem owns preference and
        // presentation; the adapter does not recompute trail activation.
        if (typeof enabled !== 'boolean')
            return;
        cursorParams.xrNativeTrailEnabled = enabled;
        this.nativeCursor.setTrailPreferenceEnabled?.(enabled, reason);
    }
    setXRNativeCursorRippleEnabled(enabled, reason = 'settings-compatibility') {
        if (typeof enabled !== 'boolean')
            return;
        const committed = XR_NATIVE_CURSOR_RIPPLE_AVAILABLE && enabled === true;
        cursorParams.xrNativeRippleEnabled = committed;
        this.nativeCursor.setRipplePreferenceEnabled?.(committed, reason);
    }
    setXRNativeCursorEffectsEnabled(enabled, reason = 'settings-compatibility') {
        // Compatibility bridge only. Both preferences are committed directly to
        // native-cursor authorities; adapter ownership does not decide VFX state.
        if (typeof enabled !== 'boolean')
            return;
        cursorParams.xrNativeTrailEnabled = enabled;
        cursorParams.xrNativeRippleEnabled = false;
        this.nativeCursor.setTrailPreferenceEnabled?.(enabled, `${reason}:trail`);
        this.nativeCursor.setRipplePreferenceEnabled?.(false, `${reason}:ripple-unavailable`);
    }
    syncXRNativeCursorSettings(reason = 'settings-sync') {
        this.nativeCursor.setTrailPreferenceEnabled?.(cursorParams.xrNativeTrailEnabled !== false, `${reason}:trail-preference`);
        cursorParams.xrNativeRippleEnabled = false;
        this.nativeCursor.setRipplePreferenceEnabled?.(false, `${reason}:ripple-unavailable`);
        this.syncXRNativeCursorOwnershipState(reason);
    }
    resolveXRNativeCursorVisualState(nativeOwnershipEnabled, browserBridgeEnabled) {
        if (!nativeOwnershipEnabled && !browserBridgeEnabled)
            return 'hidden';
        const requested = String(cursorParams.xrNativeCursorVisualMode ?? 'authored-mesh');
        return XR_NATIVE_CURSOR_VISUAL_STATE_LOOKUP[requested] ?? 'authored-mesh';
    }
    syncXRNativeCursorOwnershipState(reason = "frame") {
        const mode = String(this.opts.modeGate.getMode?.() ?? "web");
        const immersive = mode === "xr-vr" || mode === "xr-ar";
        const browserBridge = mode === "xr-browser-web";
        const nativeOwnershipEnabled = immersive && cursorParams.xrNativeCursorEnabled !== false;
        // Pass 69.32: xr-browser-web is only the browser/experience-choice surface.
        // It must not accept Jam OS native/controller bridge ownership just because
        // AR/VR buttons are visible.  Immersive native ownership is enabled only
        // after the selected AR/VR session is confirmed by mode/onImmersiveEnter.
        const browserBridgeEnabled = false
            && browserBridge
            && !immersive
            && cursorParams.xrBrowserCursorBridgeEnabled !== false
            && cursorParams.xrNativeCursorEnabled !== false;
        // Cursor ownership/input, cursor presentation, and effects are independent
        // state dimensions. The raycaster remains live in hidden visual mode, and
        // ripple/trail can remain enabled without a rendered cursor mesh.
        const visualState = this.resolveXRNativeCursorVisualState(nativeOwnershipEnabled, browserBridgeEnabled);
        const skinEnabled = visualState === 'minimal-native' && cursorParams.xrNativeRetroSkinEnabled === true;
        cursorParams.xrNativeCursorVisualEnabled = visualState !== 'hidden';
        const nextOwner = nativeOwnershipEnabled
            ? 'immersive-native'
            : (browserBridgeEnabled ? 'xr-browser-web-bridge' : 'none');
        const browserBridgeWasEnabled = this.xrBrowserCursorBridgeEnabledLastFrame;
        const ownerChanged = nextOwner !== this.nativeCursorOwnerLastFrame;
        this.input.setNativeCursorEnabled?.(nativeOwnershipEnabled);
        this.input.setNativeCursorVisualState?.(visualState);
        this.nativeCursor.setCamera?.(this.opts.camera);
        try {
            this.nativeCursor.setProjectIconMagnifierRouteContext?.(String(this.opts.getSnapshot?.()?.route ?? 'home'));
        }
        catch { }
        if (nextOwner === 'immersive-native') {
            this.nativeCursor.acceptOwnershipForImmersive?.({
                visualState,
                retroSkinEnabled: skinEnabled,
                bindLeftController: true,
                bindRightController: true,
            });
        }
        else if (nextOwner === 'xr-browser-web-bridge') {
            this.nativeCursor.acceptOwnershipForBrowserBridge?.({
                visualState,
                retroSkinEnabled: skinEnabled,
            });
        }
        else {
            this.nativeCursor.releaseOwnershipToBrowser?.();
        }
        this.nativeCursor.setSkinEnabled?.(skinEnabled);
        this.nativeCursor.setVisualState?.(visualState, reason);
        if (browserBridgeWasEnabled && !browserBridgeEnabled) {
            this.forceClearXRBrowserCursorBridgeForOwnershipChange();
        }
        if (ownerChanged && nextOwner === 'immersive-native') {
            this.xrBrowserCursor.releaseOwnershipForImmersive?.(reason);
            this.input.clearNativeCursorState?.();
        }
        this.xrBrowserCursor.setEnabled?.(browserBridgeEnabled);
        if (!nativeOwnershipEnabled && !browserBridgeEnabled) {
            this.input.clearNativeCursorState?.();
            this.nativeCursor.clearTransientState?.();
            this.nativeCursor.clearVFX?.('native-cursor-owner-none');
        }
        this.xrBrowserCursorBridgeEnabledLastFrame = browserBridgeEnabled;
        this.nativeCursorOwnerLastFrame = nextOwner;
        try {
            document.body.dataset.jamosXrCursorOwner = immersive
                ? (nativeOwnershipEnabled ? `xr-native-${visualState}` : "immersive-disabled")
                : (browserBridgeEnabled ? "xr-browser-web-bridge" : "browser-dom");
            document.body.dataset.jamosXrCursorVisual = visualState;
            document.body.dataset.jamosXrRetroCursor = skinEnabled ? 'enabled' : 'disabled';
        }
        catch { }
        if (ownerChanged) {
            try {
                console.info('[ModeOwnership][Cursor]', {
                    reason,
                    mode,
                    owner: nextOwner,
                    visualState,
                    trail: this.nativeCursor.getTrailAuthorityDiagnostics?.(),
                    ripple: this.nativeCursor.getRippleAuthorityDiagnostics?.(),
                    retro: skinEnabled,
                    leftBound: nativeOwnershipEnabled,
                    rightBound: nativeOwnershipEnabled,
                });
            }
            catch { }
        }
    }
    getXRNativeCursorTrailDiagnostics() {
        return {
            adapterRole: 'session-appropriation-only',
            owner: this.nativeCursorOwnerLastFrame,
            mode: String(this.opts.modeGate.getMode?.() ?? 'web'),
            authority: this.nativeCursor.getTrailAuthorityDiagnostics?.() ?? null,
        };
    }
    createRealityBendEnvironmentResponders(reason = 'environment-responders') {
        if (!this.realityBendEnvironmentResponderRoot.parent)
            this.opts.scene.add(this.realityBendEnvironmentResponderRoot);
        this.realityBendEnvironmentResponderRoot.name = 'XRRealityBendEnvironmentResponderRoot';
        this.realityBendEnvironmentResponderRoot.visible = false;
        if (this.realityBendEnvironmentResponderMeshes.length > 0)
            return;
        this.realityBendEnvironmentResponderGeometry = new THREE.PlaneGeometry(0.74, 0.32, 1, 1);
        const placements = [
            { name: 'center', x: 0, y: 1.34, z: -2.36, ry: 0, opacityBias: 0.15, scaleBias: 0.024 },
            { name: 'left', x: -0.58, y: 1.26, z: -2.52, ry: THREE.MathUtils.degToRad(8), opacityBias: 0.11, scaleBias: 0.018 },
            { name: 'right', x: 0.58, y: 1.26, z: -2.52, ry: THREE.MathUtils.degToRad(-8), opacityBias: 0.11, scaleBias: 0.018 },
        ];
        for (const placement of placements) {
            const material = new THREE.MeshBasicMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0,
                depthTest: true,
                depthWrite: false,
                side: THREE.DoubleSide,
                blending: THREE.AdditiveBlending,
                toneMapped: false,
            });
            material.name = `XRRealityBendEnvironmentResponderMaterial_${placement.name}`;
            const mesh = new THREE.Mesh(this.realityBendEnvironmentResponderGeometry, material);
            mesh.name = `XRRealityBendEnvironmentResponder_${placement.name}`;
            mesh.position.set(placement.x, placement.y, placement.z);
            mesh.rotation.set(0, placement.ry, 0);
            mesh.frustumCulled = true;
            mesh.renderOrder = 4750;
            mesh.userData.jamosXRRealityBendAllow = true;
            mesh.userData.jamosXRRealityBendEnvironmentAllow = true;
            mesh.userData.jamosXRRealityBendResponder = true;
            mesh.userData.jamosXRRealityBendResponderRole = 'environment-surface';
            mesh.userData.jamosXRNoRenderedPixels = false;
            mesh.raycast = () => {};
            this.realityBendEnvironmentResponderRoot.add(mesh);
            this.realityBendEnvironmentResponderMeshes.push(mesh);
            this.realityBendProtectionRegistry?.allow?.(mesh, `${reason}:${placement.name}`);
            this.realityBendResponderRegistry?.register?.(mesh, {
                role: 'environment-surface',
                environmentAllow: true,
                strength: 0.34,
                opacityBias: placement.opacityBias,
                scaleBias: placement.scaleBias,
                shimmerBias: 0.08,
                activationThreshold: 0.006,
                disableRaycast: true,
                reason: `${reason}:${placement.name}`,
            });
        }
    }

    setRealityBendResponderTuning(patch = {}, reason = 'settings') {
        return this.realityBendResponderRegistry?.setTuning?.(patch, reason) ?? null;
    }

    setRealityBendRippleEnabled(enabled, reason = 'settings') {
        const next = enabled === true;
        this.realityBendRippleEffect?.setUserEnabled?.(next, reason);
        this.controllerRealityBendEmitter?.setUserEnabled?.(next, reason);
        this.realityBendResponderRegistry?.setUserEnabled?.(next, reason);
        return next;
    }
    setRealityBendRippleTuning(patch = {}, reason = 'settings') {
        const effectTuning = this.realityBendRippleEffect?.setTuning?.(patch, reason) ?? null;
        const emitterTuning = this.controllerRealityBendEmitter?.setTuning?.(patch, reason) ?? null;
        const responderTuning = this.realityBendResponderRegistry?.setTuning?.(patch, reason) ?? null;
        return { effect: effectTuning, emitter: emitterTuning, responder: responderTuning };
    }
    getRealityBendNativeCursorState() {
        const cursor = this.nativeCursor ?? null;
        const point = cursor?.getActivePoint?.() ?? null;
        const hitState = cursor?.hitState ?? null;
        return {
            hasHit: hitState?.hasHit === true,
            point,
            target: hitState?.target ?? null,
            sourceId: hitState?.sourceId ?? '',
            sourceKind: hitState?.sourceKind ?? 'unknown',
            handedness: hitState?.handedness ?? 'none',
        };
    }
    installRealityBendDefaultProtections(reason = 'default-protections') {
        const registry = this.realityBendProtectionRegistry;
        if (!registry)
            return;
        registry.protect(this.uiRoot?.root, `${reason}:ui-root`);
        registry.protect(this.spatialHudRoot, `${reason}:spatial-hud`);
        registry.protect(this.background?.root, `${reason}:background-root`);
        registry.protect(this.billboardLayer?.root, `${reason}:billboard-layer`);
        registry.protect(this.billboard?.plane, `${reason}:billboard-plane`);
        const controllers = this.input?.getControllerStates?.() ?? [];
        for (const pointer of controllers) {
            registry.protect(pointer?.group, `${reason}:controller-group`);
            registry.protect(pointer?.line, `${reason}:controller-line`);
        }
    }
    getRealityBendRippleDiagnostics() {
        return {
            pass: 'PASS69.495-opt-in-responder-registry-environment-surface-reaction',
            effect: this.realityBendRippleEffect?.getDiagnostics?.() ?? null,
            emitter: this.controllerRealityBendEmitter?.getDiagnostics?.() ?? null,
            controllerLocator: this.controllerLocator?.getDiagnostics?.() ?? null,
            protection: this.realityBendProtectionRegistry?.getDiagnostics?.() ?? null,
            responder: this.realityBendResponderRegistry?.getDiagnostics?.() ?? null,
            nativeCursorState: this.getRealityBendNativeCursorState(),
            inputScope: 'controllers-and-xr-native-cursor-only',
            handsEnabledForRealityBend: false,
            controllerLocatorHandRippleEnabled: true,
            gazeEnabledForRealityBend: false,
            visualCalibrationPass: 'PASS69.494',
            responderPass: 'PASS69.495',
            visualProfile: 'clear-virtual-matter-dimple-crest-echo-reseal-depth-carriers-with-opt-in-environment-responders',
            fullScenePostprocess: false,
            sceneWideTraversal: false,
            responderDiscovery: 'explicit-registration-only',
        };
    }
    install() {
        if (this.installed)
            return;
        this.installed = true;
        this.background.root.visible = false;
        this.opts.scene.add(this.background.root);
        this.uiRoot.root.visible = false;
        this.opts.scene.add(this.uiRoot.root);
        if (this.developerMenu) {
            this.developerMenu.visible = false;
            this.opts.scene.add(this.developerMenu);
        }
        if (this.errorConsoleMenu) {
            this.errorConsoleMenu.visible = false;
            this.opts.scene.add(this.errorConsoleMenu);
        }
        // Anchor pyramid indicators — live in world space, independent per controller.
        this.panelAnchorPyramid = new XRPanelAnchorPyramid(this.opts.scene);
        this.spatialHudRoot.visible = false;
        this.billboard.plane.visible = false;
        this.billboardLayer.root.visible = false;
        this.billboardLayer.root.matrixAutoUpdate = false;
        this.billboardLayer.root.updateMatrix();
        this.backdropRoot.visible = false;
        this.backdropMesh.visible = false;
        this.opts.scene.add(this.spatialHudRoot);
        this.opts.scene.add(this.billboardLayer.root);
        for (const controller of this.input.getControllerGroups())
            this.opts.scene.add(controller);
        this.snapUiToUser();
        this.refreshRuntimeUi(true);
    }
    async enter(kind) {
        this.install();
        // XR Transition Authority: do not suspend the browser RAF before
        // requestSession has actually succeeded. onStart() is the confirmed
        // WebXR commit point and already suspends the web loop there.
        try {
            await this.sessionManager.enter(kind, this.frameLoop);
        }
        catch (error) {
            this.reportPanelIncident(`XR enter failed (${kind})`, error);
            throw error;
        }
    }
    async exit() {
        try {
            await this.sessionManager.exit();
        }
        catch (error) {
            this.reportPanelIncident('XR exit failed', error);
            throw error;
        }
    }
    async toggle(kind) {
        if (this.sessionManager.isActive())
            await this.exit();
        else
            await this.enter(kind);
    }
    async isSupported(kind) {
        return this.sessionManager.isSupported(kind);
    }
    snapUiToUser() {
        const stage = this.opts.getStageSnapshot?.() ?? {};
        this.uiRoot.clearUtilityPin();
        this.applyStageProfile(stage);
        this.uiRoot.root.visible = true;
        // PASS 69.38.27: XR camera should only provide the one-shot player floor
        // projection/yaw used to place the adapter UI root. Do not pin this root to
        // literal world origin, and do not keep following the headset after this
        // snap. Stage bands/controller anchors determine child placement.
        try {
            const cameraWorld = new THREE.Vector3();
            const cameraQuat = new THREE.Quaternion();
            const forward = new THREE.Vector3(0, 0, -1);
            this.opts.camera.getWorldPosition(cameraWorld);
            this.opts.camera.getWorldQuaternion(cameraQuat);
            forward.applyQuaternion(cameraQuat);
            forward.y = 0;
            if (forward.lengthSq() < 0.000001)
                forward.set(0, 0, -1);
            forward.normalize();
            const yaw = Math.atan2(-forward.x, -forward.z);
            this.uiRoot.root.position.set(cameraWorld.x, 0, cameraWorld.z);
            this.uiRoot.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
            this.uiRoot.root.userData.jamosXRRootPosePolicy = 'player-floor-yaw-one-shot-not-world-origin';
        }
        catch {
            this.uiRoot.root.position.copy(this.opts.camera.position);
            this.uiRoot.root.position.y = 0;
            this.uiRoot.root.quaternion.identity();
            this.uiRoot.root.userData.jamosXRRootPosePolicy = 'camera-floor-fallback-not-literal-origin';
        }
        this.uiRoot.root.updateMatrixWorld(true);
    }
    startImmersiveHandRuntime(session, entryMaterializationPolicy = 'scene-entry') {
        const revision = ++this.immersiveHandRuntimeLoadRevision;
        try {
            this.immersiveHandRuntime?.dispose?.("immersive-runtime-restart");
        }
        catch { }
        this.immersiveHandRuntime = null;
        void import("./xr/hands/XRImmersiveHandRuntimeAuthority.js")
            .then((module) => {
                if (revision !== this.immersiveHandRuntimeLoadRevision)
                    return;
                if (!session || this.opts.renderer?.xr?.getSession?.() !== session)
                    return;
                const Runtime = module?.XRImmersiveHandRuntimeAuthority;
                if (typeof Runtime !== "function")
                    return;
                const runtime = new Runtime({
                    renderer: this.opts.renderer,
                    scene: this.opts.scene,
                    input: this.input,
                    arbiter: this.bridge.getArbiter(),
                    gestureContext: {
                        getPresenterOwner: () => this.opts.getImmersiveRailGesturePresenterOwner?.() ?? null,
                        getLayout: () => this.opts.getImmersiveRailGestureLayout?.() ?? null,
                        getFrontStageRoot: () => this.opts.getImmersiveRailGestureFrontStageRoot?.() ?? null,
                        getRail: () => this.opts.getImmersiveRailGestureRail?.() ?? null,
                        isBackAvailable: () => this.opts.isImmersiveRailGestureBackAvailable?.() === true,
                        performBack: (reason) => this.opts.performImmersiveRailGestureBack?.(reason),
                    },
                    wristControlContext: {
                        getCurrentMode: () => {
                            const mode = String(this.opts.modeGate?.getMode?.() ?? '');
                            return mode === 'xr-ar' ? 'ar' : mode === 'xr-vr' ? 'vr' : null;
                        },
                        onModeSelected: (detail) => this.handleWristModeSelection(detail),
                    },
                    entryMaterializationPolicy,
                });
                runtime.start(session);
                runtime.setDebugVisible?.(this.isXRDeveloperModeEnabled());
                this.immersiveHandRuntime = runtime;
            })
            .catch((error) => {
                try { console.error("[JamOS XR] immersive hand runtime failed to load", error); } catch { }
            });
    }
    handleWristModeSelection(detail = {}) {
        const requestedMode = detail?.requestedMode === 'ar' || detail?.requestedMode === 'vr'
            ? detail.requestedMode
            : null;
        const currentMode = this.opts.modeGate?.getMode?.() === 'xr-ar'
            ? 'ar'
            : this.opts.modeGate?.getMode?.() === 'xr-vr'
                ? 'vr'
                : null;
        if (!requestedMode || !this.sessionManager?.isActive?.() || requestedMode === currentMode)
            return Promise.resolve(false);
        if (this.wristModeTransitionPromise)
            return this.wristModeTransitionPromise;

        this.wristModeTransitionPromise = (async () => {
            await this.exit();
            await this.enter(requestedMode);
            return true;
        })().catch((error) => {
            this.reportPanelIncident?.('XR wrist AR/VR mode switch failed', error);
            return false;
        }).finally(() => {
            this.wristModeTransitionPromise = null;
        });
        return this.wristModeTransitionPromise;
    }
    stopImmersiveHandRuntime(reason = "immersive-runtime-stop") {
        ++this.immersiveHandRuntimeLoadRevision;
        try {
            this.immersiveHandRuntime?.dispose?.(reason);
        }
        catch { }
        this.immersiveHandRuntime = null;
    }
    onStart(kind, session, detail) {
        const sessionMode = String(detail?.sessionMode ?? session?.__jamosRequestedSessionMode ?? (kind === "ar" ? "immersive-ar" : "immersive-vr"));
        const committedKind = sessionMode === "immersive-ar" ? "ar" : "vr";
        try {
            this.opts.suspendWebLoopForImmersive?.('JamOSXRAdapter.onStart:' + String(kind));
        }
        catch { }
        this.browserCameraSnapshot = {
            position: this.opts.camera.position.clone(),
            quaternion: this.opts.camera.quaternion.clone(),
            fov: this.opts.camera.fov,
        };
        try {
            const color = new THREE.Color();
            this.opts.renderer.getClearColor(color);
            this.rendererClearSnapshot = { color, alpha: typeof this.opts.renderer.getClearAlpha === 'function' ? this.opts.renderer.getClearAlpha() : 1 };
        }
        catch {
            this.rendererClearSnapshot = null;
        }
        this.dragControllerIndex = null;
        this.developerMenuOpen = false;
        this.lastFrameLoopFaultKey = "";
        this.lastFrameLoopFaultAt = 0;
        this.immersiveBackdropDormancyCommitted = false;
        this.developerMenuScale = 0.01;
        this.developerMenuScaleTarget = 0.01;
        this.errorConsoleScale = 0.01;
        this.errorConsoleScaleTarget = 0.01;
        this.comboLatched = false;
        this.developerModeGateLast = this.isXRDeveloperModeEnabled();
        try {
            this.panelAnchorPyramid?.hideAllImmediate();
        }
        catch { }
        this.developerMenuAttached = true;
        this.errorConsoleAttached = true;
        this.developerMenuGrabControllerIndex = null;
        this.errorConsoleGrabControllerIndex = null;
        // Pass 44 Bug 8 fix: clear the cached released-pose state on session
        // start/end. Previously these stale Vector3/Quaternion values from a
        // prior session could end up driving updateDeveloperMenuAnchor's
        // released-pose lerp on next entry if a panel transitioned through
        // worldAnchored before resolvePanelHomePose succeeded for the first
        // time. Zeroing them puts the panel at the world origin until the
        // first detach captures a real release pose.
        this.developerReleasedWorld.set(0, 0, 0);
        this.developerReleasedQuat.identity();
        this.errorReleasedWorld.set(0, 0, 0);
        this.errorReleasedQuat.identity();
        // Pass 44 Bug 7 fix companion: also clear the squeeze latches on
        // session-start so a previous session's mid-hold state cannot leak
        // forward and suppress the first detach edge of the new session.
        this.panelHomeSqueezeWasDown.developer = false;
        this.panelHomeSqueezeWasDown.error = false;
        this.panelHomeSqueezeFiredForHold.developer = false;
        this.panelHomeSqueezeFiredForHold.error = false;
        this.cancelDeveloperPanelReturn('developer');
        this.cancelDeveloperPanelReturn('error');
        this.opts.developerPanelRuntime?.resetPanelLifecycleStates?.();
        this.resetDeveloperMenuHingeLifecycle('session-start');
        this.developerMenuSpreadT = 0;
        this.developerMenuSpreadTarget = 0;
        this.layoutDeveloperMenuSections(0);
        this.setDeveloperPanelSurfaceOccludersActive(false, 'session-start-reset');
        this.lastFrameLoopFaultKey = "";
        this.lastFrameLoopFaultAt = 0;
        this.uiRoot.clearUtilityPin();
        this.background.root.visible = true;
        this.uiRoot.root.visible = true;
        const pendingHandEntry = this.pendingHandPresentationEntry;
        const entryMaterializationPolicy = pendingHandEntry.expiresAtMs > performance.now()
            ? pendingHandEntry.policy
            : 'scene-entry';
        this.pendingHandPresentationEntry = Object.freeze({ policy: 'scene-entry', expiresAtMs: 0 });
        this.startImmersiveHandRuntime(session, entryMaterializationPolicy);
        this.spatialHudRoot.visible = true;
        this.billboardLayer.root.visible = true;
        try {
            document.documentElement.dataset.jamosXRRequestedSessionMode = sessionMode;
            document.documentElement.dataset.jamosXREnvironmentBlendMode = String(detail?.environmentBlendMode ?? session?.environmentBlendMode ?? "unknown");
            document.documentElement.dataset.jamosXRPassthroughState = String(detail?.passthroughState ?? session?.__jamosPassthroughState ?? (committedKind === "ar" ? "unknown" : "not-applicable"));
        }
        catch { }
        this.opts.modeGate.setMode(committedKind === "ar" ? "xr-ar" : "xr-vr");
        this.opts.core.setMode(committedKind === "ar" ? "xr-ar" : "xr-vr");
        this.opts.gateRegistry.disableAllForXR("JamOSXRAdapter.enter");
        this.syncXRNativeCursorOwnershipState("immersive-enter");
        this.realityBendRippleEffect?.setXRSessionActive?.(true, 'immersive-enter');
        this.controllerLocator?.start?.(performance.now());
        this.controllerRealityBendEmitter?.setRuntimeEnabled?.(true, 'immersive-enter');
        this.realityBendResponderRegistry?.setRuntimeEnabled?.(true, 'immersive-enter');
        if (this.realityBendEnvironmentResponderRoot)
            this.realityBendEnvironmentResponderRoot.visible = true;
        this.last = performance.now();
        this.background.setMode(committedKind === "ar" ? "ar" : "vr");
        this.snapUiToUser();
        if (this.developerMenu)
            this.developerMenu.visible = false;
        if (this.errorConsoleMenu)
            this.errorConsoleMenu.visible = false;
        this.refreshRuntimeUi(true);
        try {
            this.opts.onImmersiveEnter?.(committedKind, session, { ...detail, sessionMode, committedKind });
        }
        catch (error) {
            this.reportPanelIncident('XR immersive enter hook failed', error);
        }
        xrSafe(() => {
            this.opts.renderer.setClearColor(0x000000, committedKind === "ar" ? 0 : 1);
        }, undefined, "xr-clear-color");
    }
    cleanupDeveloperPanelInteractionOwnership() {
        this.cancelDeveloperPanelGrab('developer');
        this.cancelDeveloperPanelGrab('error');
        this.cancelDeveloperPanelReturn('developer');
        this.cancelDeveloperPanelReturn('error');
        try {
            this.bridge.getArbiter().cancelLocksForTargetPrefix?.('xr-developer-panel');
        }
        catch { }
        try {
            this.bridge.getArbiter().cancelLocksForTargetPrefix?.('xr-error-console-panel');
        }
        catch { }
        this.opts.developerPanelRuntime?.resetPanelLifecycleStates?.();
    }
    onSessionVisibilityChange(visibilityState, session, detail) {
        // PASS69.507 — the existing XRSessionManager visibility boundary is the
        // single lifecycle source for hand suspension/resume. Do not install a
        // second XR visibility listener inside the hand runtime. Keep this bounded
        // hand choreography isolated from main.js's established visibility stages.
        try {
            this.immersiveHandRuntime?.handleSessionVisibilityState?.(
                visibilityState,
                performance.now(),
            );
        }
        catch (error) {
            try { console.warn('[JamOSXRAdapter] XR hand visibility choreography failed', error); }
            catch { }
        }
        try {
            this.opts.onSessionVisibilityChange?.(visibilityState, session, detail);
        }
        catch (error) {
            if (this.opts.developerPanelRuntime) {
                this.reportPanelIncident('XR session visibility handler failed at adapter firewall', error);
                return;
            }
            try {
                console.warn('[JamOSXRAdapter] XR session visibility handler failed at adapter firewall', error);
            }
            catch { }
        }
    }
    onReferenceSpaceReset(event, referenceSpace, detail) {
        try {
            this.snapUiToUser();
            this.refreshRuntimeUi(true);
            this.opts.onReferenceSpaceReset?.(event, referenceSpace, detail);
        }
        catch (error) {
            this.reportPanelIncident('XR reference-space reset recovery failed', error);
        }
    }
    onEnd() {
        this.stopImmersiveHandRuntime("immersive-session-end");
        this.dragControllerIndex = null;
        this.immersiveBackdropDormancyCommitted = false;
        this.experienceMode = "standard";
        this.instructionIndex = 0;
        this.instructionClock = 0;
        const restoreMode = this.opts.getRestoreModeOnExit?.() ?? "web";
        this.developerMenuOpen = false;
        this.developerMenuAttached = true;
        this.errorConsoleAttached = true;
        this.developerMenuGrabControllerIndex = null;
        this.errorConsoleGrabControllerIndex = null;
        // Pass 44 Bug 8 fix: clear cached released poses on session end so a
        // worldAnchored pose at exit can never drive a re-entry's first frame
        // before the strict home pose has been resolved.
        this.developerReleasedWorld.set(0, 0, 0);
        this.developerReleasedQuat.identity();
        this.errorReleasedWorld.set(0, 0, 0);
        this.errorReleasedQuat.identity();
        // Pass 44 Bug 7 fix companion: clear squeeze latches on session end.
        this.panelHomeSqueezeWasDown.developer = false;
        this.panelHomeSqueezeWasDown.error = false;
        this.panelHomeSqueezeFiredForHold.developer = false;
        this.panelHomeSqueezeFiredForHold.error = false;
        this.cancelDeveloperPanelReturn('developer');
        this.cancelDeveloperPanelReturn('error');
        this.opts.developerPanelRuntime?.resetPanelLifecycleStates?.();
        this.developerMenuScale = 0.01;
        this.developerMenuScaleTarget = 0.01;
        this.errorConsoleScale = 0.01;
        this.errorConsoleScaleTarget = 0.01;
        this.resetDeveloperMenuHingeLifecycle('session-end');
        this.developerMenuSpreadT = 0;
        this.developerMenuSpreadTarget = 0;
        this.layoutDeveloperMenuSections(0);
        this.setDeveloperPanelSurfaceOccludersActive(false, 'session-end');
        if (this.developerMenu)
            this.developerMenu.visible = false;
        if (this.errorConsoleMenu)
            this.errorConsoleMenu.visible = false;
        try {
            this.panelAnchorPyramid?.hideAllImmediate();
        }
        catch { }
        this.background.root.visible = false;
        this.uiRoot.root.visible = false;
        this.spatialHudRoot.visible = false;
        this.billboard.plane.visible = false;
        this.billboardLayer.root.visible = false;
        this.controllerRealityBendEmitter?.setRuntimeEnabled?.(false, 'immersive-exit');
        this.controllerLocator?.stop?.(performance.now(), 'immersive-exit');
        this.realityBendResponderRegistry?.setRuntimeEnabled?.(false, 'immersive-exit');
        if (this.realityBendEnvironmentResponderRoot)
            this.realityBendEnvironmentResponderRoot.visible = false;
        this.realityBendRippleEffect?.setXRSessionActive?.(false, 'immersive-exit');
        // Reset input arbiter on session end.
        try {
            this.bridge.getArbiter().reset();
        }
        catch { }
        try {
            this.input.clearNativeCursorState?.();
        }
        catch { }
        try {
            if (this.rendererClearSnapshot) {
                this.opts.renderer.setClearColor(this.rendererClearSnapshot.color, this.rendererClearSnapshot.alpha);
                this.rendererClearSnapshot = null;
            }
        }
        catch { }
        // True ownership exchange: hide adapter-owned immersive roots before
        // notifying the app-level exit hook. This prevents a one-frame mixed state
        // during abnormal session termination while still letting the hook restore
        // browser ownership for headset sleep/browser-interrupted exits.
        try {
            this.opts.onImmersiveExit?.();
        }
        catch (error) {
            this.reportPanelIncident('XR immersive exit hook failed', error);
        }
        this.billboardLayer.root.matrixAutoUpdate = false;
        this.billboardLayer.root.updateMatrix();
        this.backdropRoot.visible = false;
        this.backdropMesh.visible = false;
        const restoreBrowserCamera = this.opts.shouldRestoreBrowserCameraOnExit?.() ?? true;
        if (restoreBrowserCamera && this.browserCameraSnapshot) {
            this.opts.camera.position.copy(this.browserCameraSnapshot.position);
            this.opts.camera.quaternion.copy(this.browserCameraSnapshot.quaternion);
            this.opts.camera.fov = this.browserCameraSnapshot.fov;
            this.opts.camera.updateProjectionMatrix();
        }
        this.browserCameraSnapshot = null;
        // Pass 67.1: JamOSXRAdapter owns only adapter-local XR cleanup on session end.
        // Non-immersive mode/core/gate restore is transactionally owned by the
        // delayed recovery hook in main.ts so headset/browser interruptions cannot
        // create multiple normal browser-restore owners.
        void restoreMode;
        this.syncXRNativeCursorOwnershipState("immersive-exit");
    }
    frameLoop = (_time, _frame) => {
        const now = performance.now();
        const dt = Math.min(0.1, (now - this.last) / 1000);
        this.last = now;
        try {
            this.input.updateControllers(_frame, this.opts.camera, dt);
            this.immersiveHandRuntime?.update?.(_frame, dt, now);
            this.controllerLocator?.update?.(now);
            try {
                const perf = globalThis.__JAMOS_XR_PERFORMANCE_MONITOR__;
                if (perf?.isEnabled?.())
                    perf.count.xrAdapterUpdates++;
            }
            catch { }
            this.updateDeveloperMenuToggle(now);
            // Pass 44 Bug 5 fix: grip-detection (updateDeveloperPanelGrabInteractions)
            // must run BEFORE updateDeveloperMenuAnchor in the same frame.
            // Previously the anchor update ran first and lerped attached panels toward
            // the controller home pose, calling setPanelReleasedPose with the
            // controller-following pose. The grip detection then ran later and cleared
            // attached, but the released pose had already been corrupted that frame.
            // Frame skips or missed squeeze edges then left the panel re-anchoring on
            // the next frame because attached was still true when the next anchor
            // update ran.
            // Assembling roots and casting before the anchor update is safe — controller
            // poses are already updated and visibility flags are stable across the
            // remaining frame work.
            const forceInteractionRaycast = this.dragControllerIndex != null || this.developerMenuGrabControllerIndex != null || this.errorConsoleGrabControllerIndex != null;
            const shouldSampleInteractionRays = this.input.shouldSampleInteractionRays?.(forceInteractionRaycast) ?? true;
            const arcSpineInteractionScopeActive = !forceInteractionRaycast && (this.opts.isArcSpineInteractionScopeActive?.() === true);
            let uiHits = this.emptyInteractionHits;
            if (shouldSampleInteractionRays) {
                // PASS69.125 (C-01): the per-frame interaction-root discovery that used
                // to run here was dead work — XRInputRaycaster raycasts the central
                // XRInteractionTargetRegistry lane and explicitly discards supplied
                // roots. Developer panels, generated UI, HUD proxies, and host roots
                // all register with the central registry, which is the single raycast
                // scope authority. No root array is assembled or scanned any more.
                uiHits = this.input.castAgainstObjects(this.interactiveRootsScratch, {
                    force: forceInteractionRaycast,
                    reason: forceInteractionRaycast ? 'active-drag-or-grab' : 'dirty-input-or-target-state',
                    deferNativeCursorSync: arcSpineInteractionScopeActive,
                });
            }
            else {
                this.input.markInteractionRaysSkipped?.();
            }
            // PASS69.125 (C-20): telemetry now reports the actual registry lane
            // workload sampled by the raycaster, not a defunct root count.
            try {
                const perf = globalThis.__JAMOS_XR_PERFORMANCE_MONITOR__;
                if (perf?.isEnabled?.())
                    perf.noteRaycast?.(this.input.getLastRaycastLaneTargetCount?.() ?? 0, uiHits.length, { sampled: shouldSampleInteractionRays });
            }
            catch { }
            this.updateDeveloperPanelGrabInteractions(uiHits);
            this.updateErrorConsoleScrollInteractions(uiHits);
            this.updateUtilityDrag(uiHits);
            this.updateDeveloperMenuAnchor(dt);
            // Camera/head-follow disabled for this XR experience on purpose.
            // PASS69.125 (C-09/F-01/F-02): the legacy generated read models are no
            // longer unconditional frame work.
            // - Instruction playback advances only while the adapter-local
            //   instruction flow is actually engaged (tutorial/autonomous surface).
            // - refreshRuntimeUi() rebuilds snapshot keys only while a developer
            //   surface or the instruction surface can consume them.
            // - The generated spatial-twin HUD updates only while development
            //   primitives are enabled; disabling commits one dormancy transition
            //   and then performs zero per-frame work.
            const instructionSurfaceEngaged = this.experienceMode !== 'standard';
            if (instructionSurfaceEngaged)
                this.updateInstructionPlayback(dt);
            if (instructionSurfaceEngaged || this.isAnyDeveloperPanelSurfaceActive())
                this.refreshRuntimeUi();
            if (this.developmentPrimitivesEnabled) {
                this.spatialHudDormancyCommitted = false;
                this.updateSpatialHud(dt);
            }
            else if (!this.spatialHudDormancyCommitted) {
                this.spatialHudDormancyCommitted = true;
                this.commitSpatialHudDormancy();
            }
            const arcSpineHits = shouldSampleInteractionRays && arcSpineInteractionScopeActive && this.dragControllerIndex == null
                ? (this.opts.getArcSpineSemanticHits?.(this.input) ?? this.emptyInteractionHits)
                : this.emptyInteractionHits;
            const semanticHits = this.semanticHitsScratch;
            semanticHits.length = 0;
            if (shouldSampleInteractionRays && this.dragControllerIndex == null) {
                if (arcSpineHits.length) {
                    for (const hit of arcSpineHits)
                        semanticHits.push(hit);
                }
                else if (uiHits.length) {
                    for (const hit of uiHits) {
                        // XRHit is a strict superset of XRSemanticHit. Forwarding the live
                        // record removes a second per-hit object allocation without
                        // changing semantic ownership, hit ordering, or world positions.
                        semanticHits.push(hit);
                    }
                }
                else {
                    // Legacy rail semantic fallbacks stay available for routes that still
                    // need them. ArcSpine no longer uses this path: its dedicated About-only
                    // ray resolver above either owns an actual Arc target or yields the ray.
                    const useFallback = this.opts.shouldUseFallbackSemanticHits?.() ?? true;
                    if (useFallback) {
                        const fallbackHits = this.opts.getSemanticHits?.(this.input) ?? [];
                        for (const hit of fallbackHits)
                            semanticHits.push(hit);
                    }
                }
            }
            if (shouldSampleInteractionRays) {
                if (arcSpineInteractionScopeActive)
                    this.input.syncNativeCursorFromHits?.(arcSpineHits.length ? arcSpineHits : uiHits);
                this.input.applyExternalSemanticHits(semanticHits);
                this.bridge.applySemanticHits(semanticHits);
                this.input.setActiveSemanticTargetId(semanticHits[0]?.target?.id ?? null);
            }
            const semanticEvents = this.semanticEventsScratch;
            semanticEvents.length = 0;
            this.input.consumeSemanticEvents?.(semanticEvents);
            this.immersiveHandRuntime?.consumeSemanticEvents?.(semanticEvents);
            this.bridge.applySemanticEvents?.(semanticEvents);
            // PASS69.125 (F-05): cursor ownership is semantic state. It is committed
            // by the explicit event sites (constructor, immersive enter/exit/accept,
            // bridge transitions) and re-verified here only on a bounded 750 ms
            // audit — never recomputed every frame.
            if ((now - this.nativeCursorOwnershipAuditAt) >= 750) {
                this.nativeCursorOwnershipAuditAt = now;
                this.syncXRNativeCursorOwnershipState("ownership-audit");
            }
            // PASS69.125 (P3-01/P3-02): the cursor system reports typed activity;
            // with visuals and effects dormant its update is skipped entirely.
            if (this.nativeCursor.hasActiveWork?.() !== false)
                this.nativeCursor.update?.(dt, now / 1000);
            this.controllerRealityBendEmitter?.update?.(now / 1000, {
                uiHits,
                arcSpineHits,
                semanticHits,
                nativeCursorState: this.getRealityBendNativeCursorState(),
                mode: this.opts.modeGate.getMode?.(),
            });
            const realityBendHasWork = this.realityBendRippleEffect?.hasActiveWork?.() === true
                || this.realityBendResponderRegistry?.hasActiveWork?.() === true;
            if (realityBendHasWork) {
                this.realityBendRippleEffect?.update?.(now / 1000);
                this.realityBendResponderRegistry?.update?.(now / 1000, this.realityBendRippleEffect);
            }
            // Pass 69.16: rebuilding the full input diagnostics snapshot (object spread
            // + shallowMerge + incident-context sync, ~4 allocations) every XR frame is
            // wasted work when no developer panel/console is visible to consume it. Gate
            // it on panel visibility. The cheap incident `mode` is still kept current so
            // a fault report (reportIncident) always has the active mode; the richer
            // input snapshot is refreshed live whenever a panel is actually shown.
            try {
                const devPanelVisible = (this.developerMenu?.visible === true) || (this.errorConsoleMenu?.visible === true);
                if (devPanelVisible && this.xrDiagnosticsEnabled) {
                    this.opts.developerPanelRuntime?.updateInputDiagnostics({ ...this.input.getDiagnosticsSnapshot(), arbiter: this.bridge.getArbiter().getDiagnostics?.() });
                    if (this.dragControllerIndex != null) {
                        this.opts.developerPanelRuntime?.updateSemanticInspector({ blockedReason: 'utility-drag-active' });
                    }
                    this.opts.developerPanelRuntime?.updateIncidentContext({
                        mode: this.opts.modeGate.getMode(),
                    });
                }
            }
            catch { }
            this.opts.sharedUpdate?.(dt, now, this.input);
            this.immersiveHandRuntime?.applyPostLayoutFeedback?.();
            this.background.update(dt, this.opts.camera);
            try {
                const perf = globalThis.__JAMOS_XR_PERFORMANCE_MONITOR__;
                if (perf?.isEnabled?.())
                    perf.count.xrBackgroundUpdates++;
            }
            catch { }
            if (!this.immersiveBackdropDormancyCommitted) {
                this.refreshBackdropBillboard();
                if (this.opts.backdropDormantDuringImmersive === true && !this.lastBackdropVisible) {
                    this.immersiveBackdropDormancyCommitted = true;
                }
            }
            // PASS69.125 (C-22): XRBoxArtHorizonBackdrop.update() is a documented
            // no-op (direct texture carrier); the per-frame dispatch was removed.
            // The immersive backdrop stays world-stable; it is never billboarded
            // toward the headset camera.
            this.opts.renderer.render(this.opts.scene, this.opts.camera);
        }
        catch (error) {
            this.reportFrameLoopFault(error);
        }
    };
    // PASS69.391 — the XR host bridge swaps the already-existing shared XR
    // update authority only while Gateway owns presentation. Inactive JamOS keeps
    // the exact original function dispatch with no permanent Gateway branch.
    setSharedUpdate(update) {
        if (typeof update !== 'function')
            throw new TypeError('JamOSXRAdapter sharedUpdate must be a function.');
        this.opts.sharedUpdate = update;
        return update;
    }
    getSharedUpdate() {
        return this.opts.sharedUpdate ?? null;
    }
    isInteractiveRootVisible(object) {
        let current = object ?? null;
        while (current) {
            if (!current.visible)
                return false;
            current = current.parent;
        }
        return true;
    }
    reportFrameLoopFault(error) {
        const now = performance.now();
        const key = (() => {
            if (error instanceof Error)
                return `${error.name}:${error.message}`;
            try {
                return String(error);
            }
            catch {
                return 'unknown-frame-loop-error';
            }
        })();
        if (this.lastFrameLoopFaultKey === key && (now - this.lastFrameLoopFaultAt) < 1200)
            return;
        this.lastFrameLoopFaultKey = key;
        this.lastFrameLoopFaultAt = now;
        this.reportPanelIncident('XR frame loop fault', error);
    }
    registerDeveloperPanelSurfaceOccluder(mesh, title) {
        const slug = String(title || 'panel')
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '') || 'panel';
        const id = `xr-developer-panel-surface:${slug}`;
        mesh.name = `XRDeveloperPanelSurface:${slug}`;
        mesh.userData.jamosXRInputActive = false;
        mesh.userData.jamosXRDeveloperPanelSurfaceOccluder = true;
        mesh.userData.jamosXRDeveloperPanelSurfaceOcclusionPolicy = 'existing-panel-mesh-nearest-physical-occluder-single-registry-raycast';
        attachXRInteractionTarget(mesh, {
            id,
            kind: 'xr-developer-panel-surface',
            object: mesh,
            root: mesh.parent ?? mesh,
            layer: 'XR_DEVELOPER_PANEL',
            priority: -100,
            blocksRaycastBehind: true,
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
            hoverTarget: { id, type: 'xr-developer-panel-surface', source: 'JamOSXRAdapter' },
            getRaycastObjects: () => [mesh],
            userData: {
                owner: 'JamOSXRAdapter',
                panelTitle: title,
                passiveSurface: true,
                occlusionOnly: true,
            },
        });
        this.developerPanelOccluderMeshes.push(mesh);
    }
    setDeveloperPanelSurfaceOccludersActive(active, reason) {
        const next = !!active;
        if (this.developerPanelOccludersActive === next)
            return;
        this.developerPanelOccludersActive = next;
        for (const mesh of this.developerPanelOccluderMeshes) {
            mesh.userData.jamosXRInputActive = next;
            mesh.userData.jamosXRDeveloperPanelSurfaceOccluderActive = next;
            mesh.userData.jamosXRDeveloperPanelSurfaceOccluderLastReason = reason;
        }
        // One cache revision wakes the existing controller-ray lane after every
        // panel open/close transaction; all registered surface state changes are already applied.
        notifyXRInteractionTargetStateChanged(this.developerPanelOccluderMeshes[0] ?? null, `developer-panel-surface-occluders:${next ? 'active' : 'inactive'}:${reason}`);
    }
    buildUi() {
        const hud = new THREE.Group();
        hud.name = "JamOSXRDeveloperMenu";
        hud.userData.jamosXRSpatialAtmosphereExempt = true;
        hud.visible = false;
        hud.scale.setScalar(0.01);
        const createGlassPane = (title, width, height, color, opacity = 0.90, textHeightFactor = 0.72) => {
            const shell = new THREE.Group();
            const panel = new XRPanel({ width, height, depth: 0.018, color, opacity });
            this.panels.push(panel);
            shell.add(panel.mesh);
            this.registerDeveloperPanelSurfaceOccluder(panel.mesh, title);
            const rim = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.94, height * 0.92), new THREE.MeshBasicMaterial({
                color: 0x9addff,
                transparent: true,
                opacity: 0.08,
                depthWrite: false,
                toneMapped: false,
                side: THREE.DoubleSide,
            }));
            rim.position.set(0, 0, 0.0125);
            shell.add(rim);
            const shine = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.22, height * 0.92), new THREE.MeshBasicMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.08,
                depthWrite: false,
                toneMapped: false,
                side: THREE.DoubleSide,
            }));
            shine.position.set(-width * 0.18, 0.01, 0.013);
            shine.rotation.z = 0.14;
            shell.add(shine);
            const footerGlow = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.82, height * 0.05), new THREE.MeshBasicMaterial({
                color: 0x42c6ff,
                transparent: true,
                opacity: 0.16,
                depthWrite: false,
                toneMapped: false,
                side: THREE.DoubleSide,
            }));
            footerGlow.position.set(0, -height * 0.43, 0.013);
            shell.add(footerGlow);
            const text = new XRText({
                text: title,
                width: width * 0.88,
                height: height * textHeightFactor,
                fontSize: width > 0.56 ? 24 : 22,
                paddingPx: 30,
                align: 'left',
                resolutionScale: 2.15,
                lineHeightMultiplier: 1.14,
            });
            text.mesh.position.set(0, 0.02, 0.02);
            shell.add(text.mesh);
            return { shell, text };
        };
        const createToolbarButton = (parent, id, label, x, y, onActivate, width = 0.13, height = 0.06) => {
            const btn = new XRButton(id, label, width, height, undefined, undefined, onActivate);
            btn.root.position.set(x, y, 0.02);
            parent.add(btn.root);
            return btn;
        };
        const paneWidth = 0.56;
        const paneHeight = 0.96;
        const scenePane = createGlassPane('SCENE HIERARCHY', paneWidth, paneHeight, 0x214f90, 0.90);
        scenePane.shell.position.set(0, 0, 0);
        hud.add(scenePane.shell);
        this.registerDeveloperMenuSection(scenePane.shell, 0, { width: paneWidth, height: paneHeight, depth: 0.018 });
        this.developerSceneText = scenePane.text;
        this.statusText = scenePane.text;
        this.overviewText = scenePane.text;
        const perfPane = createGlassPane('PERFORMANCE', paneWidth, paneHeight, 0x2362a0, 0.90);
        perfPane.shell.position.set(0, 0, 0);
        hud.add(perfPane.shell);
        this.registerDeveloperMenuSection(perfPane.shell, 1, { width: paneWidth, height: paneHeight, depth: 0.018 });
        this.developerPerformanceText = perfPane.text;
        this.layoutRuntimeText = perfPane.text;
        this.stageText = perfPane.text;
        const logPane = createGlassPane('LOG CONSOLE', paneWidth, paneHeight, 0x1e4a83, 0.90);
        logPane.shell.position.set(0, 0, 0);
        hud.add(logPane.shell);
        this.registerDeveloperMenuSection(logPane.shell, 2, { width: paneWidth, height: paneHeight, depth: 0.018 });
        this.developerLogText = logPane.text;
        this.guideText = logPane.text;
        this.timelineText = logPane.text;
        const inputPane = createGlassPane('XR INPUT', paneWidth, paneHeight, 0x214f90, 0.90);
        inputPane.shell.position.set(0, 0, 0);
        hud.add(inputPane.shell);
        this.registerDeveloperMenuSection(inputPane.shell, 3, { width: paneWidth, height: paneHeight, depth: 0.018 });
        this.developerInputDeckText = inputPane.text;
        this.inputDiagnosticsText = inputPane.text;
        this.semanticInspectorText = inputPane.text;
        const inspectorPane = createGlassPane('INSPECTOR', paneWidth, paneHeight, 0x2f6ca8, 0.90);
        inspectorPane.shell.position.set(0, 0, 0);
        hud.add(inspectorPane.shell);
        this.registerDeveloperMenuSection(inspectorPane.shell, 4, { width: paneWidth, height: paneHeight, depth: 0.018 });
        this.developerInspectorText = inspectorPane.text;
        this.mediaText = inspectorPane.text;
        const atmospherePane = createGlassPane('SPATIAL ATMOSPHERE XR', paneWidth, paneHeight, 0x173f6e, 0.92, 0.36);
        atmospherePane.shell.position.set(0, 0, 0);
        atmospherePane.text.mesh.position.y = 0.24;
        hud.add(atmospherePane.shell);
        this.registerDeveloperMenuSection(atmospherePane.shell, 5, { width: paneWidth, height: paneHeight, depth: 0.018 });
        this.developerAtmosphereText = atmospherePane.text;
        const addPaneGhosts = (parent) => {
            for (let i = 0; i < 2; i += 1) {
                const ghost = new THREE.Mesh(new THREE.PlaneGeometry(paneWidth * 0.96, paneHeight * 0.96), new THREE.MeshBasicMaterial({
                    color: 0x58c2ff,
                    transparent: true,
                    opacity: i === 0 ? 0.10 : 0.07,
                    depthWrite: false,
                    toneMapped: false,
                    side: THREE.DoubleSide,
                }));
                ghost.position.set(i === 0 ? -0.06 : 0.06, i === 0 ? -0.01 : -0.03, -0.06 - (i * 0.035));
                parent.add(ghost);
            }
        };
        addPaneGhosts(scenePane.shell);
        addPaneGhosts(inspectorPane.shell);
        addPaneGhosts(atmospherePane.shell);
        // Scene hierarchy pane controls
        this.buttons.home = createToolbarButton(scenePane.shell, 'xr-home', 'Home', -0.20, -0.40, () => this.opts.commands?.goHome?.());
        this.buttons.prev = createToolbarButton(scenePane.shell, 'xr-prev', 'Prev', -0.06, -0.40, () => this.opts.commands?.prevCard?.());
        this.buttons.next = createToolbarButton(scenePane.shell, 'xr-next', 'Next', 0.08, -0.40, () => this.opts.commands?.nextCard?.());
        this.buttons.guide = createToolbarButton(scenePane.shell, 'xr-route-panel', 'Overview', -0.20, -0.32, () => this.setGuideVisible(!this.guideVisible), 0.15);
        this.buttons.details = createToolbarButton(scenePane.shell, 'xr-details', 'Details', -0.03, -0.32, () => this.setOverviewVisible(!this.overviewVisible), 0.15);
        this.buttons.timeline = createToolbarButton(scenePane.shell, 'xr-timeline-panel', 'Timeline', 0.14, -0.32, () => this.setTimelineVisible(!this.timelineVisible), 0.15);
        this.buttons.exit = createToolbarButton(scenePane.shell, 'xr-exit', 'Exit XR', 0.31, -0.32, () => { void this.exit(); }, 0.17);
        // Performance pane controls
        this.buttons.layout = createToolbarButton(perfPane.shell, 'xr-layout', 'Grid/Rail', -0.19, -0.40, () => this.opts.commands?.toggleLayout?.(), 0.17);
        this.buttons.a11y = createToolbarButton(perfPane.shell, 'xr-a11y', 'A11y', -0.02, -0.40, () => this.opts.commands?.toggleA11y?.(), 0.14);
        this.buttons.recenter = createToolbarButton(perfPane.shell, 'xr-recenter', 'Recenter', 0.15, -0.40, () => this.snapUiToUser(), 0.18);
        this.buttons.modeOff = createToolbarButton(perfPane.shell, 'xr-mode-off', 'Mode Off', 0.34, -0.40, () => this.stopExperienceMode(), 0.17);
        this.buttons.devPrimitives = createToolbarButton(perfPane.shell, 'xr-layout-primitives', 'Prims Off', 0.00, -0.32, () => this.setDevelopmentPrimitivesEnabled(!this.developmentPrimitivesEnabled), 0.20);
        this.buttons.xrDiagnostics = createToolbarButton(perfPane.shell, 'xr-diagnostics-toggle', 'Diag On', 0.23, -0.32, () => this.setXRDiagnosticsEnabled(true), 0.18);
        // PASS69.201: state-driven 3D glow controls. These live on the second
        // blue developer panel and are normal XR buttons, not frame-polled UI.
        this.buttons.glowOverall = createToolbarButton(perfPane.shell, 'xr-3d-glow-overall-toggle', '3D Glow On', -0.135, -0.105, () => { this.opts.commands?.toggleXR3DGlowOverall?.(); this.refreshRuntimeUi(true); }, 0.25, 0.055);
        this.buttons.glowImmersiveRail = createToolbarButton(perfPane.shell, 'xr-3d-glow-rail-toggle', 'Rail Glow On', 0.135, -0.105, () => { this.opts.commands?.toggleXR3DGlowImmersiveRail?.(); this.refreshRuntimeUi(true); }, 0.25, 0.055);
        this.buttons.glowOverall.setVisualStyle({ color: 0xf7fbff, labelColor: '#173a70', opacity: 0.98, pulseColor: 0xccecff });
        this.buttons.glowImmersiveRail.setVisualStyle({ color: 0xf7fbff, labelColor: '#173a70', opacity: 0.98, pulseColor: 0xccecff });
        // PASS69.152: live unlit luminance profiles belong to Performance panel 2 only.
        const setLiveLuminanceMode = (mode) => {
            setXRBakedUILuminanceMode(mode, { persist: true, reapply: true });
        };
        this.buttons.luminanceScene = createToolbarButton(perfPane.shell, 'xr-luminance-scene', 'Scene', -0.205, -0.18, () => setLiveLuminanceMode('scene-authored-unlit'), 0.125, 0.052);
        this.buttons.luminanceAudit = createToolbarButton(perfPane.shell, 'xr-luminance-audit', 'Audit', -0.068, -0.18, () => setLiveLuminanceMode('audit-unlit'), 0.125, 0.052);
        this.buttons.luminancePreserve = createToolbarButton(perfPane.shell, 'xr-luminance-preserve', 'Preserve', 0.069, -0.18, () => setLiveLuminanceMode('preserve-authored-unlit'), 0.125, 0.052);
        this.buttons.luminanceSoft = createToolbarButton(perfPane.shell, 'xr-luminance-soft', 'Soft', 0.206, -0.18, () => setLiveLuminanceMode('soft-lift'), 0.125, 0.052);
        this.buttons.luminanceBalanced = createToolbarButton(perfPane.shell, 'xr-luminance-balanced', 'Balanced', -0.175, -0.245, () => setLiveLuminanceMode('balanced-self-lit'), 0.16, 0.052);
        this.buttons.luminanceDetail = createToolbarButton(perfPane.shell, 'xr-luminance-detail', 'Detail', 0.00, -0.245, () => setLiveLuminanceMode('detail-self-lit'), 0.16, 0.052);
        this.buttons.luminanceBright = createToolbarButton(perfPane.shell, 'xr-luminance-bright', 'A11y Bright', 0.175, -0.245, () => setLiveLuminanceMode('accessibility-bright'), 0.16, 0.052);
        // Log pane controls
        this.buttons.routePrev = createToolbarButton(logPane.shell, 'xr-route-prev-step', 'Back', -0.20, -0.40, () => this.prevInstructionStep('route'));
        this.buttons.routeNext = createToolbarButton(logPane.shell, 'xr-route-next-step', 'Next', -0.06, -0.40, () => this.nextInstructionStep('route'));
        this.buttons.routeShow = createToolbarButton(logPane.shell, 'xr-route-show', 'Show Me', 0.08, -0.40, () => this.startInstructionFlow('route', false), 0.14);
        this.buttons.routeDemo = createToolbarButton(logPane.shell, 'xr-route-demo', 'Auto', 0.23, -0.40, () => this.startInstructionFlow('route', true));
        this.buttons.routeModeOff = createToolbarButton(logPane.shell, 'xr-route-mode-off', 'Off', 0.36, -0.40, () => this.stopExperienceMode());
        this.buttons.timelinePrev = createToolbarButton(logPane.shell, 'xr-timeline-prev-step', 'T Back', -0.17, -0.32, () => this.prevInstructionStep('timeline'));
        this.buttons.timelineNext = createToolbarButton(logPane.shell, 'xr-timeline-next-step', 'T Next', -0.01, -0.32, () => this.nextInstructionStep('timeline'));
        this.buttons.timelineShow = createToolbarButton(logPane.shell, 'xr-timeline-show', 'T Show', 0.15, -0.32, () => this.startInstructionFlow('timeline', false));
        this.buttons.timelineDemo = createToolbarButton(logPane.shell, 'xr-timeline-demo', 'T Auto', 0.31, -0.32, () => this.startInstructionFlow('timeline', true));
        this.buttons.timelineClear = createToolbarButton(logPane.shell, 'xr-timeline-clear', 'Clear', 0.45, -0.32, () => this.clearTimelineHint());
        // Inspector / settings pane controls
        const mkInspectorBtn = (id, label, x, y, onActivate, width = 0.14) => {
            const btn = new XRButton(id, label, width, 0.055, undefined, undefined, onActivate);
            btn.root.position.set(x, y, 0.02);
            inspectorPane.shell.add(btn.root);
            return btn;
        };
        this.buttons.layoutRailMinus = mkInspectorBtn('xr-layout-rail-minus', 'Rail -', -0.20, -0.24, () => this.opts.commands?.adjustXRLayout?.('railScale', -1));
        this.buttons.layoutRailPlus = mkInspectorBtn('xr-layout-rail-plus', 'Rail +', -0.04, -0.24, () => this.opts.commands?.adjustXRLayout?.('railScale', 1));
        this.buttons.layoutGridMinus = mkInspectorBtn('xr-layout-grid-minus', 'Grid -', 0.12, -0.24, () => this.opts.commands?.adjustXRLayout?.('gridScale', -1));
        this.buttons.layoutGridPlus = mkInspectorBtn('xr-layout-grid-plus', 'Grid +', 0.28, -0.24, () => this.opts.commands?.adjustXRLayout?.('gridScale', 1));
        this.buttons.layoutRailGapMinus = mkInspectorBtn('xr-layout-rail-gap-minus', 'RailGap -', -0.20, -0.31, () => this.opts.commands?.adjustXRLayout?.('railSpacing', -1), 0.155);
        this.buttons.layoutRailGapPlus = mkInspectorBtn('xr-layout-rail-gap-plus', 'RailGap +', -0.035, -0.31, () => this.opts.commands?.adjustXRLayout?.('railSpacing', 1), 0.155);
        this.buttons.layoutGapXMinus = mkInspectorBtn('xr-layout-gapx-minus', 'GridX -', 0.13, -0.31, () => this.opts.commands?.adjustXRLayout?.('gridGapX', -1), 0.145);
        this.buttons.layoutGapXPlus = mkInspectorBtn('xr-layout-gapx-plus', 'GridX +', 0.285, -0.31, () => this.opts.commands?.adjustXRLayout?.('gridGapX', 1), 0.145);
        this.buttons.layoutGapYMinus = mkInspectorBtn('xr-layout-gapy-minus', 'GridY -', -0.20, -0.38, () => this.opts.commands?.adjustXRLayout?.('gridGapY', -1), 0.145);
        this.buttons.layoutGapYPlus = mkInspectorBtn('xr-layout-gapy-plus', 'GridY +', -0.04, -0.38, () => this.opts.commands?.adjustXRLayout?.('gridGapY', 1), 0.145);
        this.buttons.layoutReset = mkInspectorBtn('xr-layout-reset', 'Reset Layout', 0.17, -0.38, () => this.opts.commands?.resetXRLayout?.(), 0.22);
        this.buttons.normalCardScaleDown = mkInspectorBtn('xr-normal-card-scale-down', 'Card /2', -0.205, -0.445, () => this.opts.commands?.scaleNormalRailCardsDownHalf?.(), 0.145);
        this.buttons.normalCardScaleUp = mkInspectorBtn('xr-normal-card-scale-up', 'Card x2', -0.045, -0.445, () => this.opts.commands?.scaleNormalRailCardsUp2x?.(), 0.145);
        this.buttons.normalCardScaleReset = mkInspectorBtn('xr-normal-card-scale-reset', 'Card 1x', 0.115, -0.445, () => this.opts.commands?.resetNormalRailCardScale?.(), 0.145);
        this.buttons.railDampingDown = mkInspectorBtn('xr-rail-constraint-damping-down', 'Motion -', 0.275, -0.445, () => this.opts.commands?.adjustRailConstraintDamping?.(-1), 0.145);
        this.buttons.railDampingUp = mkInspectorBtn('xr-rail-constraint-damping-up', 'Motion +', 0.435, -0.445, () => this.opts.commands?.adjustRailConstraintDamping?.(1), 0.145);
        this.buttons.projectsDockScaleDown = mkInspectorBtn('xr-projects-dock-scale-down', 'Dock -', 0.435, -0.515, () => this.opts.commands?.adjustProjectsDockScale?.(-1), 0.145);
        this.buttons.projectsDockScaleUp = mkInspectorBtn('xr-projects-dock-scale-up', 'Dock +', 0.435, -0.585, () => this.opts.commands?.adjustProjectsDockScale?.(1), 0.145);
        this.buttons.projectsPosterDepthDown = mkInspectorBtn('xr-projects-poster-depth-down', 'PosterZ -', 0.435, -0.655, () => this.opts.commands?.adjustProjectsPosterScreenDepth?.(-1), 0.145);
        this.buttons.projectsPosterDepthUp = mkInspectorBtn('xr-projects-poster-depth-up', 'PosterZ +', 0.435, -0.725, () => this.opts.commands?.adjustProjectsPosterScreenDepth?.(1), 0.145);
        this.buttons.stageRailYMinus = mkInspectorBtn('xr-stage-rail-y-minus', 'RailY -', -0.205, -0.515, () => this.opts.commands?.adjustXRStageAxis?.('railY', -1), 0.145);
        this.buttons.stageRailYPlus = mkInspectorBtn('xr-stage-rail-y-plus', 'RailY +', -0.045, -0.515, () => this.opts.commands?.adjustXRStageAxis?.('railY', 1), 0.145);
        this.buttons.stageGridYMinus = mkInspectorBtn('xr-stage-grid-y-minus', 'GridY -', 0.115, -0.515, () => this.opts.commands?.adjustXRStageAxis?.('gridY', -1), 0.145);
        this.buttons.stageGridYPlus = mkInspectorBtn('xr-stage-grid-y-plus', 'GridY +', 0.275, -0.515, () => this.opts.commands?.adjustXRStageAxis?.('gridY', 1), 0.145);
        this.buttons.stageControlsYMinus = mkInspectorBtn('xr-stage-controls-y-minus', 'CtrlY -', -0.205, -0.585, () => this.opts.commands?.adjustXRStageAxis?.('controlsY', -1), 0.145);
        this.buttons.stageControlsYPlus = mkInspectorBtn('xr-stage-controls-y-plus', 'CtrlY +', -0.045, -0.585, () => this.opts.commands?.adjustXRStageAxis?.('controlsY', 1), 0.145);
        this.buttons.stageArcYMinus = mkInspectorBtn('xr-stage-arc-y-minus', 'ArcY -', 0.115, -0.585, () => this.opts.commands?.adjustXRStageAxis?.('arcY', -1), 0.145);
        this.buttons.stageArcYPlus = mkInspectorBtn('xr-stage-arc-y-plus', 'ArcY +', 0.275, -0.585, () => this.opts.commands?.adjustXRStageAxis?.('arcY', 1), 0.145);
        this.buttons.stageMp3YMinus = mkInspectorBtn('xr-stage-media-chrome-y-minus', 'Chrome -', -0.205, -0.655, () => this.opts.commands?.adjustXRStageAxis?.('mediaChromeY', -1), 0.145);
        this.buttons.stageMp3YPlus = mkInspectorBtn('xr-stage-media-chrome-y-plus', 'Chrome +', -0.045, -0.655, () => this.opts.commands?.adjustXRStageAxis?.('mediaChromeY', 1), 0.145);
        this.buttons.stagePlaylistYMinus = mkInspectorBtn('xr-stage-playlist-body-y-minus', 'Body -', 0.115, -0.655, () => this.opts.commands?.adjustXRStageAxis?.('playlistBodyY', -1), 0.145);
        this.buttons.stagePlaylistYPlus = mkInspectorBtn('xr-stage-playlist-body-y-plus', 'Body +', 0.275, -0.655, () => this.opts.commands?.adjustXRStageAxis?.('playlistBodyY', 1), 0.145);
        this.buttons.stageSectionalBadgeYMinus = mkInspectorBtn('xr-stage-section-identity-y-minus', 'Identity - (0.00)', -0.135, -0.725, () => { this.opts.commands?.adjustXRStageAxis?.('sectionIdentityY', -1); this.refreshRuntimeUi(true); }, 0.31);
        this.buttons.stageSectionalBadgeYPlus = mkInspectorBtn('xr-stage-section-identity-y-plus', 'Identity + (0.00)', 0.205, -0.725, () => { this.opts.commands?.adjustXRStageAxis?.('sectionIdentityY', 1); this.refreshRuntimeUi(true); }, 0.31);
        this.buttons.playlistRowsExpandedYLower = mkInspectorBtn('xr-playlist-rows-expanded-y-lower', 'plyui-Y:(0.00)', 0.035, -0.795, () => { this.opts.commands?.lowerXRPlaylistRowsExpandedY?.(); this.refreshRuntimeUi(true); }, 0.31);
        this.buttons.backdropYMinus = mkInspectorBtn('xr-backdrop-y-minus', 'Y -', -0.20, -0.10, () => this.opts.commands?.adjustXRBackdrop?.('y', -1));
        this.buttons.backdropYPlus = mkInspectorBtn('xr-backdrop-y-plus', 'Y +', -0.04, -0.10, () => this.opts.commands?.adjustXRBackdrop?.('y', 1));
        this.buttons.backdropDepthMinus = mkInspectorBtn('xr-backdrop-depth-minus', 'Depth -', 0.12, -0.10, () => this.opts.commands?.adjustXRBackdrop?.('depth', -1), 0.16);
        this.buttons.backdropDepthPlus = mkInspectorBtn('xr-backdrop-depth-plus', 'Depth +', 0.30, -0.10, () => this.opts.commands?.adjustXRBackdrop?.('depth', 1), 0.16);
        this.buttons.backdropOpacityMinus = mkInspectorBtn('xr-backdrop-opacity-minus', 'Op -', -0.20, -0.17, () => this.opts.commands?.adjustXRBackdrop?.('opacity', -1));
        this.buttons.backdropOpacityPlus = mkInspectorBtn('xr-backdrop-opacity-plus', 'Op +', -0.04, -0.17, () => this.opts.commands?.adjustXRBackdrop?.('opacity', 1));
        this.buttons.backdropVisible = mkInspectorBtn('xr-backdrop-visible', 'Visible', 0.16, -0.17, () => this.opts.commands?.toggleXRBackdropVisible?.(), 0.18);
        this.buttons.backdropFollow = mkInspectorBtn('xr-backdrop-follow', 'Follow', 0.35, -0.17, () => this.opts.commands?.toggleXRBackdropFollowStage?.(), 0.18);
        const mkAtmosphereBtn = (id, label, x, y, onActivate, width = 0.22) => {
            const btn = new XRButton(id, label, width, 0.055, undefined, undefined, onActivate);
            btn.root.position.set(x, y, 0.02);
            atmospherePane.shell.add(btn.root);
            return btn;
        };
        const atmosphereAction = (action) => () => {
            action?.();
            this.refreshRuntimeUi(true);
        };
        this.buttons.atmosphereEnabled = mkAtmosphereBtn('xr-atmosphere-enabled', 'Atmosphere On', -0.135, -0.09, atmosphereAction(() => this.opts.commands?.toggleXRSpatialAtmosphereEnabled?.()), 0.25);
        this.buttons.atmosphereAuto = mkAtmosphereBtn('xr-atmosphere-auto', 'Auto Video Off', 0.135, -0.09, atmosphereAction(() => this.opts.commands?.toggleXRSpatialAtmosphereAutoFollow?.()), 0.25);
        this.buttons.atmospherePreviewDown = mkAtmosphereBtn('xr-atmosphere-preview-down', 'Preview -', -0.135, -0.15, atmosphereAction(() => this.opts.commands?.adjustXRSpatialAtmospherePreview?.(-1)), 0.25);
        this.buttons.atmospherePreviewUp = mkAtmosphereBtn('xr-atmosphere-preview-up', 'Preview +', 0.135, -0.15, atmosphereAction(() => this.opts.commands?.adjustXRSpatialAtmospherePreview?.(1)), 0.25);
        this.buttons.atmospherePreviewClear = mkAtmosphereBtn('xr-atmosphere-preview-clear', 'Clear 0%', -0.135, -0.21, atmosphereAction(() => this.opts.commands?.setXRSpatialAtmospherePreview?.(0)), 0.25);
        this.buttons.atmospherePreviewFull = mkAtmosphereBtn('xr-atmosphere-preview-full', 'Full 100%', 0.135, -0.21, atmosphereAction(() => this.opts.commands?.setXRSpatialAtmospherePreview?.(1)), 0.25);
        this.buttons.atmosphereHexDown = mkAtmosphereBtn('xr-atmosphere-hex-down', 'Hex -', -0.135, -0.27, atmosphereAction(() => this.opts.commands?.adjustXRSpatialAtmosphereMinimumHex?.(-1)), 0.25);
        this.buttons.atmosphereHexUp = mkAtmosphereBtn('xr-atmosphere-hex-up', 'Hex +', 0.135, -0.27, atmosphereAction(() => this.opts.commands?.adjustXRSpatialAtmosphereMinimumHex?.(1)), 0.25);
        this.buttons.atmosphereDimDown = mkAtmosphereBtn('xr-atmosphere-dim-down', 'Dim -', -0.135, -0.33, atmosphereAction(() => this.opts.commands?.adjustXRSpatialAtmosphereDimStrength?.(-1)), 0.25);
        this.buttons.atmosphereDimUp = mkAtmosphereBtn('xr-atmosphere-dim-up', 'Dim +', 0.135, -0.33, atmosphereAction(() => this.opts.commands?.adjustXRSpatialAtmosphereDimStrength?.(1)), 0.25);
        this.buttons.atmosphereGlowDown = mkAtmosphereBtn('xr-atmosphere-glow-down', 'Glow -', -0.135, -0.39, atmosphereAction(() => this.opts.commands?.adjustXRSpatialAtmosphereGlowSuppression?.(-1)), 0.25);
        this.buttons.atmosphereGlowUp = mkAtmosphereBtn('xr-atmosphere-glow-up', 'Glow +', 0.135, -0.39, atmosphereAction(() => this.opts.commands?.adjustXRSpatialAtmosphereGlowSuppression?.(1)), 0.25);
        this.buttons.atmosphereRefresh = mkAtmosphereBtn('xr-atmosphere-refresh', 'Rescan Scene', -0.135, -0.445, atmosphereAction(() => this.opts.commands?.refreshXRSpatialAtmosphereRegistration?.()), 0.25);
        this.buttons.atmosphereReset = mkAtmosphereBtn('xr-atmosphere-reset', 'Reset Values', 0.135, -0.445, atmosphereAction(() => this.opts.commands?.resetXRSpatialAtmosphere?.()), 0.25);
        this.buttons.errorCopyActive = undefined;
        this.buttons.errorCopySession = undefined;
        this.buttons.errorExportText = undefined;
        this.buttons.errorExportJson = undefined;
        this.buttons.errorClearRecovered = undefined;
        this.buttons.errorClearAll = undefined;
        const errorMenu = new THREE.Group();
        errorMenu.name = 'JamOSXRErrorConsole';
        errorMenu.userData.jamosXRSpatialAtmosphereExempt = true;
        errorMenu.visible = false;
        errorMenu.scale.setScalar(0.01);
        const errorPanel = new XRPanel({ width: 1.34, height: 1.16, depth: 0.018, color: 0x5a1820, opacity: 0.985 });
        this.panels.push(errorPanel);
        const errorText = new XRText({
            text: 'XR ERROR CONSOLE',
            width: 1.20,
            height: 0.78,
            fontSize: 27,
            paddingPx: 32,
            align: 'left',
            resolutionScale: 1.9,
            lineHeightMultiplier: 1.16,
        });
        errorText.mesh.position.set(0, 0.1, 0.02);
        errorMenu.add(errorPanel.mesh, errorText.mesh);
        this.errorConsoleText = errorText;
        const mkErrorBtn = (id, label, x, y, onActivate, width = 0.2) => {
            const btn = new XRButton(id, label, width, 0.078, undefined, undefined, onActivate);
            btn.root.position.set(x, y, 0.02);
            errorMenu.add(btn.root);
            return btn;
        };
        this.buttons.errorCopyActive = mkErrorBtn('xr-error-copy-active', 'Copy Live', -0.42, -0.30, () => { void this.opts.commands?.copyXRIncidents?.('active'); }, 0.2);
        this.buttons.errorCopySession = mkErrorBtn('xr-error-copy-session', 'Copy Session', -0.18, -0.30, () => { void this.opts.commands?.copyXRIncidents?.('all'); }, 0.24);
        this.buttons.errorExportText = mkErrorBtn('xr-error-export-text', 'Export Txt', 0.09, -0.30, () => this.opts.commands?.exportXRIncidents?.('text-all'), 0.2);
        this.buttons.errorExportJson = mkErrorBtn('xr-error-export-json', 'Export JSON', 0.33, -0.30, () => this.opts.commands?.exportXRIncidents?.('json'), 0.22);
        this.buttons.errorClearRecovered = mkErrorBtn('xr-error-clear-recovered', 'Clear Recovered', -0.14, -0.41, () => this.opts.commands?.clearRecoveredXRIncidents?.(), 0.28);
        this.buttons.errorClearAll = mkErrorBtn('xr-error-clear-all', 'Clear All', 0.18, -0.41, () => this.opts.commands?.clearAllXRIncidents?.(), 0.2);
        this.developerMenu = hud;
        this.errorConsoleMenu = errorMenu;
        this.layoutDeveloperMenuSections(0);
        this.initializeDeveloperMenuHingeRig();
        this.eventDisposers.push(addXRBakedUILuminanceModeListener(() => this.refreshRuntimeUi(true)));
    }
    initializeDeveloperMenuHingeRig() {
        try {
            this.developerMenuHingeRig?.dispose?.();
            this.developerMenuHingeRig = new XRDeveloperPanelHingeRig({
                hostRoot: this.developerMenu,
                sources: this.developerMenuSections,
                profileId: this.developerMenuHingeProfile,
                stepAnglesDeg: [20, 45, 65, 80],
                arcRadius: 2.25,
                arcCurvature: 1,
                transitionDuration: 0.72,
                onPoseSettled: (pose) => this.onDeveloperMenuHingePoseSettled(pose),
            });
            this.developerMenuHingeRig.setDebugVisible(false);
        }
        catch (error) {
            this.developerMenuHingeRig = null;
            try {
                console.warn('[JamOSXRAdapter] developer hinge choreography unavailable; preserving host developer-menu layout', error);
            }
            catch { }
        }
    }
    registerDeveloperMenuSection(group, order, envelope) {
        this.developerMenuSections.push({
            group,
            targetX: 0,
            order,
            envelope: Object.freeze({
                width: Math.max(0.0001, Number(envelope?.width) || 0.56),
                height: Math.max(0.0001, Number(envelope?.height) || 0.96),
                depth: Math.max(0.00001, Number(envelope?.depth) || 0.018),
            }),
        });
        this.developerMenuFlatTargetKey = '';
    }
    ensureDeveloperMenuFlatTargets() {
        if (!this.developerMenuSections.length)
            return;
        const attached = this.developerMenuAttached;
        const key = `${attached ? 'attached' : 'detached'}:${this.developerMenuSections.length}`;
        if (key === this.developerMenuFlatTargetKey)
            return;

        const count = this.developerMenuSections.length;
        if (count === 1) {
            this.developerMenuSections[0].targetX = 0;
            this.developerMenuFlatTargetKey = key;
            return;
        }

        // Preserve the existing attached/detached spread character, but never
        // let the authored panel envelopes overlap. The source dimensions are
        // known at construction time; no Box3/scene measurement is required.
        const hostCenterSpan = attached ? this.developerAttachedMaxSpreadWidth : this.developerDetachedMaxSpreadWidth;
        const firstWidth = this.developerMenuSections[0].envelope.width;
        const lastWidth = this.developerMenuSections[count - 1].envelope.width;
        const authoredEdgeSpan = hostCenterSpan + ((firstWidth + lastWidth) * 0.5);
        const totalPanelWidth = this.developerMenuSections.reduce((sum, entry) => sum + entry.envelope.width, 0);
        const minimumEdgeSpan = totalPanelWidth + (this.developerMenuMinimumPanelGap * (count - 1));
        const edgeSpan = Math.max(authoredEdgeSpan, minimumEdgeSpan);
        const gap = Math.max(this.developerMenuMinimumPanelGap, (edgeSpan - totalPanelWidth) / (count - 1));

        let cursorX = -edgeSpan * 0.5;
        for (const entry of this.developerMenuSections) {
            entry.targetX = cursorX + (entry.envelope.width * 0.5);
            cursorX += entry.envelope.width + gap;
        }
        this.developerMenuFlatTargetKey = key;
    }
    layoutDeveloperMenuSections(immediate = this.developerMenuSpreadT) {
        if (!this.developerMenuSections.length || this.developerMenuSectionLayoutAuthority === 'hinge')
            return;
        this.ensureDeveloperMenuFlatTargets();
        const count = this.developerMenuSections.length;
        const t = THREE.MathUtils.clamp(immediate, 0, 1);
        const attached = this.developerMenuAttached;
        const stackLift = attached ? 0.012 : 0.018;
        const stackDepth = attached ? 0.05 : 0.065;
        const fanArc = attached ? 0.018 : 0.028;
        for (let i = 0; i < count; i += 1) {
            const entry = this.developerMenuSections[i];
            const normalized = count > 1 ? i / (count - 1) : 0.5;
            const collapsedX = (i - ((count - 1) * 0.5)) * 0.018;
            const collapsedY = (count - 1 - i) * stackLift;
            const collapsedZ = -stackDepth * i;
            const expandedY = Math.sin((normalized - 0.5) * Math.PI) * fanArc;
            entry.group.position.set(THREE.MathUtils.lerp(collapsedX, entry.targetX, t), THREE.MathUtils.lerp(collapsedY, expandedY, t), THREE.MathUtils.lerp(collapsedZ, 0, t));
            entry.group.rotation.y = THREE.MathUtils.lerp((normalized - 0.5) * 0.10, 0, t);
            entry.group.rotation.x = THREE.MathUtils.lerp(-0.03, 0, t);
            entry.group.rotation.z = 0;
        }
    }
    prepareDeveloperMenuHingeSpawn() {
        try {
            this.developerMenuHingeRig?.releaseToHostFlat?.();
        }
        catch (error) {
            try {
                console.warn('[JamOSXRAdapter] developer hinge spawn reset failed; host menu remains authoritative', error);
            }
            catch { }
        }
        this.developerMenuSectionLayoutAuthority = 'host';
        this.developerMenuHingePresentation = 'host-opening';
        this.developerMenuFlatTargetKey = '';
        // Every open gets a deterministic host-spawn replay, including a rapid
        // reopen that interrupts the previous close before its hidden collapse
        // finished. The hinge rig is not allowed to inherit a prior spread pose.
        this.developerMenuSpreadT = 0;
        this.developerMenuSpreadTarget = 0;
        this.layoutDeveloperMenuSections(0);
    }
    tryBeginDeveloperMenuHingePresentation() {
        if (this.developerMenuSectionLayoutAuthority !== 'host' || this.developerMenuHingePresentation !== 'host-opening')
            return false;
        if (this.developerMenuScaleTarget <= 0.02)
            return false;

        const spreadError = Math.abs(this.developerMenuSpreadT - 1);
        const scaleError = Math.abs(this.developerMenuScale - this.developerMenuOpenScale);
        if (Math.max(spreadError, scaleError) > this.developerMenuHingeSettleEpsilon)
            return false;

        // Commit the existing host spawn to its exact authored flat endpoint
        // before the hinge hierarchy takes ownership. This prevents inherited
        // easing residue from becoming a baseline transform.
        this.developerMenuSpreadT = 1;
        this.developerMenuSpreadTarget = 1;
        this.developerMenuScale = this.developerMenuOpenScale;
        this.layoutDeveloperMenuSections(1);
        this.developerMenu?.scale.setScalar(this.developerMenuOpenScale);

        const rig = this.developerMenuHingeRig;
        if (!rig) {
            this.developerMenuHingePresentation = 'presented-flat';
            return false;
        }

        try {
            if (!rig.acquireFromFlatPose()) {
                this.developerMenuHingePresentation = 'presented-flat';
                return false;
            }
            this.developerMenuSectionLayoutAuthority = 'hinge';
            this.developerMenuHingePresentation = 'hinge-opening';
            rig.setProfile(this.developerMenuHingeProfile, false);
            return rig.fanOut(this.developerMenuHingeProfile);
        }
        catch (error) {
            try {
                rig.releaseToHostFlat();
            }
            catch { }
            this.developerMenuSectionLayoutAuthority = 'host';
            this.developerMenuHingePresentation = 'presented-flat';
            try {
                console.warn('[JamOSXRAdapter] developer hinge handoff failed; preserving exact flat host layout', error);
            }
            catch { }
            return false;
        }
    }
    onDeveloperMenuHingePoseSettled(pose) {
        if (this.developerMenuSectionLayoutAuthority !== 'hinge')
            return;
        this.developerMenuHingePresentation = pose === 'flat' ? 'presented-flat' : 'presented';
        try {
            this.developerMenu?.updateMatrixWorld(true);
            if (this.developerMenu)
                notifyXRInteractionTargetStateChanged(this.developerMenu, `developer-hinge-${pose}-settled`);
        }
        catch { }
    }
    prepareDeveloperMenuHingeClose() {
        if (this.developerMenuHingePresentation === 'closed' || this.developerMenuHingePresentation === 'host-closing')
            return;
        try {
            this.developerMenuHingeRig?.releaseToHostFlat?.();
        }
        catch (error) {
            try {
                console.warn('[JamOSXRAdapter] developer hinge release failed during close; host close continues', error);
            }
            catch { }
        }
        this.developerMenuSectionLayoutAuthority = 'host';
        this.developerMenuHingePresentation = 'host-closing';
    }
    resetDeveloperMenuHingeLifecycle(reason = 'reset') {
        try {
            this.developerMenuHingeRig?.releaseToHostFlat?.();
        }
        catch { }
        this.developerMenuSectionLayoutAuthority = 'host';
        this.developerMenuHingePresentation = 'closed';
        this.developerMenuFlatTargetKey = '';
        void reason;
    }
    setDeveloperMenuHingeProfile(profileId, animate = true) {
        if (profileId !== 'folded' && profileId !== 'arc')
            return false;
        this.developerMenuHingeProfile = profileId;
        const rig = this.developerMenuHingeRig;
        if (!rig)
            return false;
        rig.setProfile(profileId, false);
        if (animate && this.developerMenuSectionLayoutAuthority === 'hinge') {
            this.developerMenuHingePresentation = 'hinge-opening';
            return rig.fanOut(profileId);
        }
        return true;
    }
    setDeveloperMenuHingeDebugVisible(visible) {
        this.developerMenuHingeRig?.setDebugVisible?.(visible);
    }
    flattenDeveloperMenuHinges() {
        if (this.developerMenuSectionLayoutAuthority !== 'hinge')
            return false;
        this.developerMenuHingePresentation = 'hinge-opening';
        return this.developerMenuHingeRig?.flatten?.() ?? false;
    }
    fanDeveloperMenuHinges(profileId = this.developerMenuHingeProfile) {
        if (this.developerMenuSectionLayoutAuthority !== 'hinge')
            return false;
        this.developerMenuHingePresentation = 'hinge-opening';
        return this.developerMenuHingeRig?.fanOut?.(profileId) ?? false;
    }
    getDeveloperMenuHingeSnapshot() {
        return this.developerMenuHingeRig?.getSnapshot?.() ?? null;
    }
    isDeveloperPanelActive() {
        return this.developerMenuScaleTarget > 0.02 || this.developerMenuScale > 0.02;
    }
    isErrorConsoleActive() {
        return this.errorConsoleScaleTarget > 0.02 || this.errorConsoleScale > 0.02;
    }
    isAnyDeveloperPanelSurfaceActive() {
        return this.isDeveloperPanelActive() || this.isErrorConsoleActive();
    }
    updateDeveloperMenuSections(dt) {
        if (this.developerMenuSectionLayoutAuthority === 'hinge') {
            if (this.developerMenuHingeRig?.hasActiveFrameWork?.())
                this.developerMenuHingeRig.update(dt);
            return;
        }

        // Spread intent follows the open target, not the decaying current scale.
        // This keeps host presentation state deterministic during open/close.
        const developerPanelWantsOpen = this.developerMenuScaleTarget > 0.02;
        this.developerMenuSpreadTarget = developerPanelWantsOpen ? 1 : 0;
        this.developerMenuSpreadT = THREE.MathUtils.damp(
            this.developerMenuSpreadT,
            this.developerMenuSpreadTarget,
            developerPanelWantsOpen ? 10 : 14,
            Math.max(0.001, dt),
        );
        if (Math.abs(this.developerMenuSpreadT - this.developerMenuSpreadTarget) <= this.developerMenuHingeSettleEpsilon)
            this.developerMenuSpreadT = this.developerMenuSpreadTarget;
        this.layoutDeveloperMenuSections(this.developerMenuSpreadT);
    }
    finalizeDeveloperMenuHingeClosedBaseline() {
        if (this.developerMenuHingePresentation !== 'host-closing')
            return false;
        if (this.developerMenuScaleTarget > 0.02 || this.developerMenuScale > 0.025)
            return false;

        // The menu is already below its visibility threshold. Commit the hidden
        // host baseline synchronously instead of waiting for another visible-frame
        // spread animation. This guarantees a truly closed lifecycle and an exact
        // collapsed source pose before the next spawn without adding idle work.
        this.developerMenuSectionLayoutAuthority = 'host';
        this.developerMenuSpreadTarget = 0;
        this.developerMenuSpreadT = 0;
        this.developerMenuFlatTargetKey = '';
        this.layoutDeveloperMenuSections(0);
        this.developerMenuHingePresentation = 'closed';
        return true;
    }
    installEventBridgeListeners() {
        const add = (type, handler) => {
            window.addEventListener(type, handler);
            this.eventDisposers.push(() => window.removeEventListener(type, handler));
        };
        add("jamos:section-enter", (event) => {
            this.lastSectionEnter = String(event?.detail?.section || event?.detail?.id || "").toUpperCase();
            this.refreshRuntimeUi(true);
        });
        add("jamos:fake-timeline-hover", (event) => {
            const detail = (event?.detail || {});
            if (detail.clear) {
                this.timelineHint = { year: "", entryIndex: null };
            }
            else {
                const nextYear = typeof detail.year === "string" || typeof detail.year === "number"
                    ? String(detail.year)
                    : this.timelineHint.year;
                const nextEntry = Number.isFinite(detail.entryIndex)
                    ? Number(detail.entryIndex)
                    : this.timelineHint.entryIndex;
                this.timelineHint = { year: nextYear, entryIndex: nextEntry };
            }
            this.refreshRuntimeUi(true);
        });
    }
    setOverviewVisible(visible) {
        this.overviewVisible = !!visible;
        if (this.overviewShell)
            this.overviewShell.visible = this.overviewVisible;
        this.refreshRuntimeUi(true);
    }
    setGuideVisible(visible) {
        this.guideVisible = !!visible;
        if (this.guideShell)
            this.guideShell.visible = this.guideVisible;
        this.refreshRuntimeUi(true);
    }
    setTimelineVisible(visible) {
        this.timelineVisible = !!visible;
        if (this.timelineShell)
            this.timelineShell.visible = this.timelineVisible;
        this.refreshRuntimeUi(true);
    }
    clearTimelineHint() {
        this.timelineHint = { year: "", entryIndex: null };
        this.dispatchWindowEvent("jamos:fake-timeline-hover", { clear: true, source: "xr-timeline-panel" });
        this.refreshRuntimeUi(true);
    }
    startInstructionFlow(script, autonomous) {
        const snapshot = this.opts.getSnapshot?.() ?? {};
        const route = String(snapshot.route || "home").toUpperCase();
        if (script === "timeline" && route !== "ABOUT") {
            this.timelineVisible = false;
            this.refreshRuntimeUi(true);
            return;
        }
        this.instructionScript = script;
        this.experienceMode = autonomous ? "autonomous" : "tutorial";
        this.instructionIndex = 0;
        this.instructionClock = 0;
        if (script === "route")
            this.setGuideVisible(true);
        if (script === "timeline")
            this.setTimelineVisible(true);
        this.dispatchOperatingFlowEvent("start", snapshot, route);
        this.refreshRuntimeUi(true);
    }
    stopExperienceMode() {
        const snapshot = this.opts.getSnapshot?.() ?? {};
        const route = String(snapshot.route || "home").toUpperCase();
        this.experienceMode = "standard";
        this.instructionClock = 0;
        this.dispatchOperatingFlowEvent("stop", snapshot, route);
        xrSafe(() => {
            window.__AUTO_AGENT_ACTIVE__ = false;
        }, undefined, "xr-mode-off-flag");
        this.refreshRuntimeUi(true);
    }
    prevInstructionStep(script) {
        const snapshot = this.opts.getSnapshot?.() ?? {};
        const route = String(snapshot.route || "home").toUpperCase();
        const steps = this.getInstructionSteps(script, route, snapshot);
        if (!steps.length)
            return;
        if (this.instructionScript !== script || this.experienceMode === "standard") {
            this.instructionScript = script;
            this.experienceMode = "tutorial";
            this.instructionIndex = 0;
        }
        else {
            this.instructionIndex = (this.instructionIndex - 1 + steps.length) % steps.length;
        }
        this.instructionClock = 0;
        this.dispatchOperatingFlowEvent("step", snapshot, route);
        this.refreshRuntimeUi(true);
    }
    nextInstructionStep(script) {
        const snapshot = this.opts.getSnapshot?.() ?? {};
        const route = String(snapshot.route || "home").toUpperCase();
        const steps = this.getInstructionSteps(script, route, snapshot);
        if (!steps.length)
            return;
        if (this.instructionScript !== script || this.experienceMode === "standard") {
            this.instructionScript = script;
            this.experienceMode = "tutorial";
            this.instructionIndex = 0;
        }
        else {
            this.instructionIndex = (this.instructionIndex + 1) % steps.length;
        }
        this.instructionClock = 0;
        this.dispatchOperatingFlowEvent("step", snapshot, route);
        this.refreshRuntimeUi(true);
    }
    updateInstructionPlayback(dt) {
        if (this.experienceMode !== "autonomous")
            return;
        const snapshot = this.opts.getSnapshot?.() ?? {};
        const route = String(snapshot.route || "home").toUpperCase();
        const steps = this.getInstructionSteps(this.instructionScript, route, snapshot);
        if (steps.length <= 1)
            return;
        this.instructionClock += Math.max(0, dt);
        if (this.instructionClock < this.instructionAdvanceSeconds)
            return;
        this.instructionClock = 0;
        this.instructionIndex = (this.instructionIndex + 1) % steps.length;
        this.dispatchOperatingFlowEvent("step", snapshot, route);
    }
    dispatchOperatingFlowEvent(phase, snapshot, route) {
        const steps = this.getInstructionSteps(this.instructionScript, route, snapshot);
        const safeSteps = steps.length ? steps : [{ id: "idle", title: "Idle", body: "No XR operating script is active." }];
        const clampedIndex = Math.max(0, Math.min(this.instructionIndex, safeSteps.length - 1));
        const step = safeSteps[clampedIndex];
        this.dispatchWindowEvent("jamos:xr-operating-flow-change", {
            xr: true,
            phase,
            mode: this.experienceMode,
            script: this.instructionScript,
            route: String(route || "HOME").toLowerCase(),
            activeCardIndex: Number.isFinite(snapshot.activeCardIndex) ? Number(snapshot.activeCardIndex) : -1,
            stepIndex: clampedIndex,
            totalSteps: safeSteps.length,
            stepId: step.id,
            stepTitle: step.title,
            source: this.instructionScript === "timeline" ? "xr-timeline-panel" : "xr-overview-panel",
        });
    }
    getTutorialSectionId(route) {
        switch (String(route || "").toUpperCase()) {
            case "HOME": return "home";
            case "ABOUT": return "about";
            case "PROJECTS": return "projects";
            case "SKILLS": return "skills";
            case "CONTACT": return "contact";
            case "SETTINGS": return "settings";
            default: return "general";
        }
    }
    getRouteSectionId(route) {
        const clean = String(route || "home").trim().toLowerCase();
        return clean || "home";
    }
    dispatchWindowEvent(name, detail) {
        xrSafe(() => {
            window.dispatchEvent(new CustomEvent(name, { detail }));
        }, undefined, `dispatch-${name}`);
    }
    reportPanelIncident(message, error) {
        try {
            this.opts.developerPanelRuntime?.reportIncident({
                severity: 'warning',
                category: 'app-reported',
                message,
                error,
                context: {
                    mode: this.opts.modeGate.getMode(),
                },
            });
        }
        catch { }
    }
    reportPanelSuccess(message, raw) {
        try {
            const context = { mode: this.opts.modeGate.getMode() };
            const runtime = this.opts.developerPanelRuntime;
            if (typeof runtime?.reportSuccess === 'function') {
                runtime.reportSuccess(message, context, raw ?? null);
                return;
            }
            runtime?.reportIncident?.({
                severity: 'info',
                category: 'semantic',
                message,
                state: 'recovered',
                raw: raw ?? null,
                context,
            });
        }
        catch { }
    }
    clampSentence(text, maxLen) {
        const clean = String(text || "").replace(/\s+/g, " ").trim();
        if (clean.length <= maxLen)
            return clean;
        const slice = clean.slice(0, Math.max(24, maxLen - 1));
        const cut = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf(", "), slice.lastIndexOf(" "));
        return `${slice.slice(0, cut > 24 ? cut : slice.length).trim()}…`;
    }
    getExperienceModeLabel() {
        switch (this.experienceMode) {
            case "tutorial": return "SHOW ME";
            case "autonomous": return "AUTO DEMO";
            default: return "STANDARD";
        }
    }
    applyStageProfile(stage) {
        const contentDistance = Number(stage.contentDepth);
        const utilityDistance = Number(stage.utilityForward);
        this.utilityStageProfile.utilityLeft = Number.isFinite(stage.utilityLeft) ? Number(stage.utilityLeft) : this.utilityStageProfile.utilityLeft;
        // Stage tuning stores forward/depth as positive user-facing distances.
        // XRUIRoot consumes signed local-Z coordinates, where negative Z is in front
        // of the viewer. Convert only at this boundary so the rest of the tuning UI
        // can keep using intuitive positive distance values without placing panels
        // behind the headset.
        this.utilityStageProfile.utilityForward = Number.isFinite(utilityDistance)
            ? -Math.max(0.2, Math.abs(utilityDistance))
            : this.utilityStageProfile.utilityForward;
        this.utilityStageProfile.utilityHeight = Number.isFinite(stage.utilityHeight) ? Number(stage.utilityHeight) : this.utilityStageProfile.utilityHeight;
        this.utilityStageProfile.contentForward = Number.isFinite(contentDistance)
            ? -Math.max(0.8, Math.abs(contentDistance))
            : this.utilityStageProfile.contentForward;
        this.utilityStageProfile.contentHeight = Number.isFinite(stage.contentPlaneHeight) ? Number(stage.contentPlaneHeight) - 1.55 : this.utilityStageProfile.contentHeight;
        this.uiRoot.setStagingProfile(this.utilityStageProfile);
    }
    refreshBackdropBillboard() {
        const backdrop = this.opts.getBackdropState?.() ?? {};
        const texture = (backdrop.texture ?? null);
        const opacity = THREE.MathUtils.clamp(Number(backdrop.opacity ?? 0.35), 0, 1);
        const visible = !!texture && (backdrop.visible ?? true) && opacity > 0.001;
        const y = Number(backdrop.y ?? 1.85);
        const depth = Number(backdrop.depth ?? 9.5);
        this.billboardLayer.root.visible = visible;
        if (this.billboard.plane.visible !== visible)
            this.billboard.plane.visible = visible;
        // Pass 36: the legacy hidden backdrop mesh/material is intentionally inert.
        // XR box art is now presented only through XRBoxArtHorizonBackdrop.
        this.backdropRoot.visible = false;
        this.backdropMesh.visible = false;
        if (!visible) {
            this.billboard.setDisplayTexture(null, 0);
            this.lastBackdropTexture = null;
            this.lastBackdropOpacity = 0;
            this.lastBackdropVisible = false;
            this.lastBackdropY = y;
            this.lastBackdropDepth = depth;
            this.backdropPlacementDirty = true;
            return;
        }
        const image = texture && texture.image ? texture.image : null;
        const iw = image?.width || 16;
        const ih = image?.height || 9;
        const aspect = Math.max(0.25, iw / Math.max(1, ih));
        if (Math.abs(aspect - this.lastBackdropAspect) > 1e-4) {
            this.lastBackdropAspect = aspect;
            this.billboard.setPlaneAspect(aspect, 4.5);
            this.backdropPlacementDirty = true;
        }
        if (this.lastBackdropTexture !== texture || this.lastBackdropOpacity !== opacity || !this.lastBackdropVisible) {
            this.billboard.setDisplayTexture(texture, opacity);
            this.lastBackdropTexture = texture;
            this.lastBackdropOpacity = opacity;
        }
        if (this.lastBackdropY !== y || this.lastBackdropDepth !== depth || this.backdropPlacementDirty) {
            this.billboard.setWorldPlacement(y, depth);
            this.lastBackdropY = y;
            this.lastBackdropDepth = depth;
            this.backdropPlacementDirty = false;
        }
        this.lastBackdropVisible = true;
    }
    isDescendantOf(node, root) {
        let cursor = node ?? null;
        while (cursor) {
            if (cursor === root)
                return true;
            cursor = cursor.parent;
        }
        return false;
    }
    updateErrorConsoleScrollInteractions(uiHits) {
        const root = this.errorConsoleMenu;
        this.errorConsoleDirectionalInputOwned = false;
        if (!root || !this.isErrorConsoleActive()) {
            this.errorConsoleScrollLatchByController.clear();
            return;
        }
        const sessionCount = this.opts.developerPanelRuntime?.getIncidentSnapshot?.()?.sessionHistory?.length ?? 0;
        const maxOffset = Math.max(0, sessionCount - XR_ERROR_CONSOLE_PAGE_SIZE);
        this.errorConsoleScrollOffset = THREE.MathUtils.clamp(this.errorConsoleScrollOffset, 0, maxOffset);
        for (const state of this.input.getControllerStates?.() ?? []) {
            if (!state?.connected)
                continue;
            const controllerIndex = state.index;
            const pointingAtPanel = uiHits.some((hit) => hit.controllerIndex === controllerIndex && this.isDescendantOf(hit.object, root));
            const holdingPanel = this.errorConsoleGrabControllerIndex === controllerIndex;
            if (!pointingAtPanel && !holdingPanel) {
                this.errorConsoleScrollLatchByController.delete(controllerIndex);
                continue;
            }
            const y = Number(state.thumbstickY) || 0;
            if (Math.abs(y) > XR_ERROR_CONSOLE_SCROLL_RELEASE_THRESHOLD)
                this.errorConsoleDirectionalInputOwned = true;
            if (Math.abs(y) <= XR_ERROR_CONSOLE_SCROLL_RELEASE_THRESHOLD) {
                this.errorConsoleScrollLatchByController.set(controllerIndex, false);
                continue;
            }
            if (Math.abs(y) < XR_ERROR_CONSOLE_SCROLL_ENTER_THRESHOLD || this.errorConsoleScrollLatchByController.get(controllerIndex) === true)
                continue;
            const previous = this.errorConsoleScrollOffset;
            // WebXR thumbstick Y is negative upward and positive downward. The
            // newest incidents live at offset 0, so down walks toward older rows.
            this.errorConsoleScrollOffset = THREE.MathUtils.clamp(previous + (y > 0 ? 1 : -1), 0, maxOffset);
            this.errorConsoleScrollLatchByController.set(controllerIndex, true);
            if (this.errorConsoleScrollOffset !== previous)
                this.refreshRuntimeUi(true);
        }
    }
    isErrorConsoleDirectionalInputOwned() {
        return this.errorConsoleDirectionalInputOwned === true;
    }
    beginUtilityDrag(controllerIndex, worldPoint) {
        this.dragControllerIndex = controllerIndex;
        this.dragWorldPos.copy(worldPoint);
        this.dragLocalPos.copy(this.dragWorldPos);
        this.uiRoot.root.worldToLocal(this.dragLocalPos);
        this.dragGrabOffset.copy(this.dragLocalPos).sub(this.uiRoot.utilityRoot.position);
        this.uiRoot.setUtilityPinnedPosition(this.uiRoot.utilityRoot.position);
    }
    stopUtilityDrag() {
        this.dragControllerIndex = null;
    }
    updateUtilityDrag(uiHits) {
        if (this.developerMenuOpen)
            return;
        let squeezeStarter = null;
        for (let i = 0; i < uiHits.length; i++) {
            const hit = uiHits[i];
            const state = this.input.getControllerState(hit.controllerIndex);
            if (!state?.squeezeJustPressed || !this.isDescendantOf(hit.object, this.uiRoot.utilityRoot))
                continue;
            squeezeStarter = hit;
            break;
        }
        if (squeezeStarter && this.dragControllerIndex == null) {
            this.beginUtilityDrag(squeezeStarter.controllerIndex, squeezeStarter.point);
        }
        if (this.dragControllerIndex == null)
            return;
        const controller = this.input.getControllerState(this.dragControllerIndex);
        if (!controller || !controller.connected || !controller.squeezePressed) {
            this.stopUtilityDrag();
            return;
        }
        this.uiRoot.utilityRoot.getWorldPosition(this.dragWorldPos);
        this.dragNormal.set(0, 0, 1).applyQuaternion(this.uiRoot.root.quaternion).normalize();
        this.dragPlane.setFromNormalAndCoplanarPoint(this.dragNormal, this.dragWorldPos);
        if (!controller.raycaster.ray.intersectPlane(this.dragPlane, this.dragHit))
            return;
        this.dragLocalPos.copy(this.dragHit);
        this.uiRoot.root.worldToLocal(this.dragLocalPos);
        this.dragLocalPos.sub(this.dragGrabOffset);
        this.dragLocalPos.x = THREE.MathUtils.clamp(this.dragLocalPos.x, -1.8, 0.4);
        this.dragLocalPos.y = THREE.MathUtils.clamp(this.dragLocalPos.y, -1.4, 0.9);
        this.dragLocalPos.z = THREE.MathUtils.clamp(this.dragLocalPos.z, -1.9, -0.18);
        this.uiRoot.setUtilityPinnedPosition(this.dragLocalPos);
    }
    getInstructionSteps(script, route, snapshot) {
        const layout = String(snapshot.layout || "rail").toUpperCase();
        const label = String(snapshot.activeCardLabel || "").trim();
        const sub = String(snapshot.activeCardSub || "").trim();
        const desc = String(snapshot.activeCardDesc || "").trim();
        const section = String(snapshot.activeCardSection || route || "").trim();
        const a11yOn = !!snapshot.a11yEnabled;
        const options = Array.isArray(snapshot.moreMenuOptions)
            ? snapshot.moreMenuOptions.map((entry) => String(entry || "").trim()).filter(Boolean)
            : [];
        if (script === "timeline") {
            return [
                {
                    id: "timeline-orient",
                    title: "Timeline Focus",
                    body: "The About route timeline is handled directly in XR now. Point at year pills and timeline cards to explore history without depending on the web tutorial overlay.",
                    actionHint: "Open the Timeline panel only on About.",
                },
                {
                    id: "timeline-years",
                    title: "Year Navigation",
                    body: this.timelineHint.year
                        ? `The current bridged year hint is ${this.timelineHint.year}. Use the timeline surface to move between years, then inspect entries spatially.`
                        : "Move across the year pills to jump between historical groupings. When a year is focused, use the entry cards in-world for details.",
                    actionHint: "Use Back/Next to review XR guidance steps or Show Me to restart from the first step.",
                },
                {
                    id: "timeline-entry",
                    title: "Entry Reading",
                    body: this.timelineHint.entryIndex != null
                        ? `A timeline entry hint is currently active at slot ${this.timelineHint.entryIndex + 1}. Focus it in-world to reinforce the same context visually.`
                        : "Select a timeline entry to bring the narrative forward in space. The XR panel stays as guidance instead of replacing the content surface itself.",
                    actionHint: "Clear removes the current bridged hint while leaving the timeline route intact.",
                },
                {
                    id: "timeline-context",
                    title: "About Context",
                    body: label || sub || desc
                        ? `Current About focus: ${label || "—"}${sub ? ` • ${sub}` : ""}. ${desc ? this.clampSentence(desc, 108) : "Use the focused card to anchor the timeline story to the rest of the route."}`
                        : "Tie the timeline to the currently focused About card so the route reads as one continuous XR experience instead of separate overlays.",
                    actionHint: "Auto advances these timeline steps locally inside XR.",
                },
            ];
        }
        const focusLine = label
            ? `The current focus is ${label}${sub ? ` • ${sub}` : ""}.`
            : "The current focus card is your anchor for this route.";
        const routeSpecific = (() => {
            switch (route) {
                case "HOME":
                    return "Home is the spatial launch point. Use the focused card as the entry into the rest of JamOS rather than relying on a web instruction sheet.";
                case "ABOUT":
                    return "About blends focused card reading with the timeline route. The Timeline panel gives route-specific XR guidance without leaving headset mode.";
                case "PROJECTS":
                    return "Projects use the exact center dock folder icon to open or close the authored 3D folder directly in XR.";
                case "SKILLS":
                    return "Skills is best treated as a spatial survey. Move card to card and use the overview steps to understand the structure of the route.";
                case "CONTACT":
                    return "Contact stays lightweight. The XR operating flow should keep you oriented while the focused card provides the actionable destination.";
                case "SETTINGS":
                    return a11yOn
                        ? "Accessibility mode is already on, so the route should emphasize clear focus, contrast, and legible spacing while staying headset-native."
                        : "Settings can change the feel of the experience quickly. Use the A11y control here without falling back to the web tutorial shell.";
                default:
                    return "This route stays XR-native. The operating flow explains what to do without depending on the web controller.";
            }
        })();
        const actionSummary = options.length
            ? `Available card actions include ${options.slice(0, 3).join(", ")}.`
            : "Card actions are driven by the focused rail or grid target when available.";
        return [
            {
                id: "system-orient",
                title: "System Overview",
                body: `You are on ${route} in ${layout} mode. ${routeSpecific}`,
                actionHint: "Use Show Me for guided stepping or Auto for local headset playback.",
            },
            {
                id: "system-focus",
                title: "Focused Context",
                body: `${focusLine} ${desc ? this.clampSentence(desc, 116) : "Use the highlighted card as the main semantic anchor for this route."}`,
                actionHint: "Open Details for focused card content and use Overview for route guidance.",
            },
            {
                id: "system-navigation",
                title: "Movement and Selection",
                body: `Prev and Next move the active card. ${layout === "GRID"
                    ? "Grid mode spreads content spatially across the route."
                    : "Rail mode keeps navigation linear and easier to scan."} Recenter brings the HUD back to the headset viewpoint.`,
                actionHint: "Use Back/Next inside the Overview panel to step through guidance manually.",
            },
            {
                id: "system-actions",
                title: "Available Actions",
                body: actionSummary,
                actionHint: route === "PROJECTS" ? "Use the exact center dock folder icon for the authored folder." : "Use the focused card or dock target for route actions.",
            },
            {
                id: "system-accessibility",
                title: "Comfort and Accessibility",
                body: `Accessibility is ${a11yOn ? "enabled" : "disabled"}. XR-native guidance keeps the route legible without the old DOM instruction overlays competing for focus.`,
                actionHint: "Use A11y at any time; the overview script will stay aligned with the live state.",
            },
            {
                id: "system-section",
                title: "Semantic Backbone",
                body: `Route section id is ${this.getRouteSectionId(route)} and tutorial section id is ${this.getTutorialSectionId(route)}. The XR flow now owns the operating script and only emits lightweight XR flow events for observability.`,
                actionHint: section ? `Current section label: ${section}.` : "Section context updates as the focused route changes.",
            },
        ];
    }
    buildGuidePanelText(route, layout, moreMenuOptions, label, sub, desc, snapshot) {
        const steps = this.getInstructionSteps("route", route, snapshot);
        const clampedIndex = Math.max(0, Math.min(this.instructionIndex, Math.max(0, steps.length - 1)));
        const step = steps[clampedIndex];
        const lines = [];
        lines.push(`${route} XR OVERVIEW • MODE ${this.getExperienceModeLabel()}`);
        lines.push(`STEP ${steps.length ? clampedIndex + 1 : 0}/${steps.length || 0} • ${step?.title || "Ready"}`);
        lines.push(step?.body || "Use Show Me to begin the XR-native operating flow.");
        if (step?.actionHint)
            lines.push(`DO THIS ${step.actionHint}`);
        const focus = label ? `FOCUS ${label}${sub ? ` • ${sub}` : ""}` : "FOCUS the currently highlighted card";
        lines.push(focus);
        if (desc)
            lines.push(this.clampSentence(desc, 110));
        if (layout === "GRID")
            lines.push("Grid mode spreads the route spatially; Rail mode keeps the guided path linear.");
        if (moreMenuOptions.length)
            lines.push(`CARD ACTIONS ${moreMenuOptions.slice(0, 3).join(" • ")}`);
        return lines.join("\n");
    }
    buildTimelinePanelText(label, sub, desc, route, snapshot) {
        if (route !== "ABOUT") {
            return "Timeline tools are available while you are on the About route.";
        }
        const steps = this.getInstructionSteps("timeline", route, snapshot);
        const clampedIndex = Math.max(0, Math.min(this.instructionIndex, Math.max(0, steps.length - 1)));
        const step = steps[clampedIndex];
        const lines = [];
        lines.push(`ABOUT TIMELINE • MODE ${this.getExperienceModeLabel()}`);
        lines.push(`STEP ${steps.length ? clampedIndex + 1 : 0}/${steps.length || 0} • ${step?.title || "Ready"}`);
        lines.push(step?.body || "Use Show Me to begin timeline guidance.");
        if (step?.actionHint)
            lines.push(`DO THIS ${step.actionHint}`);
        if (this.timelineHint.year)
            lines.push(`TIMELINE HINT YEAR ${this.timelineHint.year}`);
        if (this.timelineHint.entryIndex != null)
            lines.push(`TIMELINE HINT ENTRY ${this.timelineHint.entryIndex + 1}`);
        if (label || sub)
            lines.push(`CURRENT FOCUS ${label || "—"}${sub ? ` • ${sub}` : ""}`);
        if (desc)
            lines.push(this.clampSentence(desc, 122));
        if (!this.timelineHint.year && this.lastSectionEnter)
            lines.push(`LAST XR SECTION EVENT ${this.lastSectionEnter}`);
        return lines.join("\n");
    }
    getSharedXRFloorY() {
        try {
            const value = Number(window.__JAMOS_XR_SHARED_FLOOR_Y__ ?? 0);
            return Number.isFinite(value) ? value : 0;
        }
        catch {
            return 0;
        }
    }
    getHomeControllerForPanel(panel) {
        const requiredHandedness = panel === 'developer' ? 'left' : 'right';
        const required = this.input.getControllerStates?.()
            ?.find((controller) => controller?.connected && controller.handedness === requiredHandedness) ?? null;
        return required;
        // Future flexible fallback option:
        // const left = this.input.getControllerByHandedness('left');
        // const right = this.input.getControllerByHandedness('right');
        // const primary = this.input.getPrimaryController();
        // const ordered = panel === 'developer'
        //   ? [left, primary, right]
        //   : [right, primary, left];
        // return ordered.find((controller): controller is XRControllerState => !!controller?.connected) ?? null;
        //
        // Disabled for Pass 40 because current behavior must be strict:
        // developer = left controller only, error = right controller only.
        // NOTE: XRInputRaycaster.getControllerByHandedness intentionally has fallback
        // behavior for legacy systems, so developer-panel home ownership must scan
        // getControllerStates() directly to avoid opposite-controller ownership.
    }
    getPanelRoot(panel) {
        return panel === 'developer' ? this.developerMenu : this.errorConsoleMenu;
    }
    getPanelGrabControllerIndex(panel) {
        return panel === 'developer' ? this.developerMenuGrabControllerIndex : this.errorConsoleGrabControllerIndex;
    }
    setPanelGrabControllerIndex(panel, value) {
        if (panel === 'developer')
            this.developerMenuGrabControllerIndex = value;
        else
            this.errorConsoleGrabControllerIndex = value;
    }
    isPanelAttached(panel) {
        return panel === 'developer' ? this.developerMenuAttached : this.errorConsoleAttached;
    }
    setPanelAttached(panel, value) {
        if (panel === 'developer')
            this.developerMenuAttached = value;
        else
            this.errorConsoleAttached = value;
        // These panels are scene-owned. They may track toward controller-home poses
        // while controllerAnchored, but they must never be parented under a controller.
        // If a prior pass or runtime glitch leaves one under a controller, reattach it
        // to the scene while preserving its world pose so released/worldAnchored states
        // cannot continue inheriting controller motion.
        this.ensurePanelSceneOwned(panel);
    }
    getPanelScale(panel) {
        return panel === 'developer' ? this.developerMenuScale : this.errorConsoleScale;
    }
    getPanelScaleTarget(panel) {
        return panel === 'developer' ? this.developerMenuScaleTarget : this.errorConsoleScaleTarget;
    }
    setPanelReleasedPose(panel, object) {
        if (panel === 'developer') {
            object.getWorldPosition(this.developerReleasedWorld);
            object.getWorldQuaternion(this.developerReleasedQuat);
        }
        else {
            object.getWorldPosition(this.errorReleasedWorld);
            object.getWorldQuaternion(this.errorReleasedQuat);
        }
    }
    getPanelReleasedPose(panel, outPos, outQuat) {
        if (panel === 'developer') {
            outPos.copy(this.developerReleasedWorld);
            outQuat.copy(this.developerReleasedQuat);
        }
        else {
            outPos.copy(this.errorReleasedWorld);
            outQuat.copy(this.errorReleasedQuat);
        }
    }
    getControllerPoseObject(controller) {
        if (!controller?.connected)
            return null;
        return controller.gripGroup ?? controller.group ?? null;
    }
    resolvePanelHomePose(panel, outPos, outLookTarget) {
        const anchor = this.getHomeControllerForPanel(panel);
        const poseObject = this.getControllerPoseObject(anchor);
        if (!anchor?.connected || !poseObject)
            return null;
        poseObject.getWorldPosition(this.controllerMenuWorld);
        poseObject.getWorldQuaternion(this.controllerMenuQuat);
        const right = panel === 'developer' ? this.developerMenuRight : this.errorConsoleRight;
        const up = panel === 'developer' ? this.developerMenuUp : this.errorConsoleUp;
        const forward = panel === 'developer' ? this.developerMenuForward : this.errorConsoleForward;
        right.set(1, 0, 0).applyQuaternion(this.controllerMenuQuat).normalize();
        up.set(0, 1, 0).applyQuaternion(this.controllerMenuQuat).normalize();
        forward.set(0, 0, -1).applyQuaternion(this.controllerMenuQuat).normalize();
        const fallbackSign = anchor.handedness === 'right' ? 1 : -1;
        const authoredSideSign = panel === 'developer' ? -1 : 1;
        const sideOffset = 0.16 * (anchor.handedness === 'left' || anchor.handedness === 'right' ? authoredSideSign : fallbackSign);
        const upOffset = panel === 'developer' ? 0.225 : 0.215;
        const forwardOffset = panel === 'developer' ? 0.30 : 0.31;
        outPos.copy(this.controllerMenuWorld)
            .addScaledVector(right, sideOffset)
            .addScaledVector(up, upOffset)
            .addScaledVector(forward, forwardOffset);
        // Pass 69.17: controller developer/error menus are controller/tool anchored.
        // They must not face or follow the headset camera. Orient from the controller
        // menu anchor basis instead.
        outLookTarget.copy(outPos).addScaledVector(forward, -1.0).addScaledVector(up, 0.1);
        return anchor;
    }
    getPanelTargetId(panel) {
        return panel === 'developer' ? 'xr-developer-panel' : 'xr-error-console-panel';
    }
    getPanelHomeControllerIndex(panel) {
        const controller = this.getHomeControllerForPanel(panel);
        return controller?.index ?? null;
    }
    ensurePanelSceneOwned(panel, object = this.getPanelRoot(panel)) {
        if (!object)
            return;
        const scene = this.opts.scene;
        if (object.parent === scene)
            return;
        try {
            object.updateMatrixWorld(true);
            scene.attach(object);
            object.updateMatrixWorld(true);
        }
        catch {
            try {
                if (object.parent)
                    object.parent.remove(object);
                scene.add(object);
                object.updateMatrixWorld(true);
            }
            catch { }
        }
    }
    isPanelHomeActionAvailable(panel) {
        const object = this.getPanelRoot(panel);
        if (!object)
            return false;
        return object.visible || this.getPanelScaleTarget(panel) > 0.02 || this.getPanelScale(panel) > 0.025 || this.panelReturning[panel];
    }
    consumeHomeSqueezeEdge(panel, home) {
        // Pass 44 Bug 7 fix: per-grip-hold latching edge.
        //
        // The previous logic was a one-shot rising edge that depended on
        // `squeezeJustPressed` being observed on the same frame the grip first
        // pressed, with `panelHomeSqueezeWasDown` as a fallback. When
        // `squeezeJustPressed` was missed for any reason (XR frame skip, late
        // gamepad button update, late `squeezestart` event), `panelHomeSqueezeWasDown`
        // was set to `true` on that same frame, which permanently disqualified
        // the rest of the grip-hold from generating an edge — so the panel
        // never detached for the entire hold and grip events were silently lost.
        //
        // The new logic latches the consumed edge for the duration of the
        // current grip-hold and resets it cleanly on grip release. As long as
        // the controller is connected and grip becomes pressed, exactly one
        // edge will be returned for that hold — no matter which frame
        // squeezeJustPressed was observed on.
        const connected = !!home?.connected;
        const down = connected && !!(home.squeezePressed || home.squeezeJustPressed);
        const wasDown = this.panelHomeSqueezeWasDown[panel];
        this.panelHomeSqueezeWasDown[panel] = down;
        // Reset the per-hold latch on grip release or controller disconnect.
        if (!down) {
            this.panelHomeSqueezeFiredForHold[panel] = false;
            return false;
        }
        // Already fired the edge for this grip-hold — do not fire again until
        // the user lifts grip. This is what guarantees independence between
        // the two panels: a continuous hold cannot toggle attach/detach
        // repeatedly across frames.
        if (this.panelHomeSqueezeFiredForHold[panel])
            return false;
        // Fire on rising edge OR on the same frame `squeezeJustPressed` is
        // observed (for redundancy with WebXR squeezestart). Once we fire,
        // mark the latch so we ignore subsequent frames of this same hold.
        if (!wasDown || home.squeezeJustPressed) {
            this.panelHomeSqueezeFiredForHold[panel] = true;
            return true;
        }
        return false;
    }
    detachDeveloperPanelToWorld(panel, controller) {
        const object = this.getPanelRoot(panel);
        if (!object || !controller?.connected)
            return;
        // Do not let an arbiter denial keep a controller-attached developer panel
        // trapped on the controller. The developer panel is a diagnostic/safety UI;
        // grip-release has priority so the user can always get it out of the way.
        const inputClaimed = this.claimDeveloperPanelInput(panel, controller, 'grab-start');
        if (!inputClaimed) {
            this.reportPanelIncident(panel + " panel grip detach proceeding despite input arbiter denial to prevent controller-tracking lock", null);
        }
        this.cancelDeveloperPanelReturn(panel);
        this.setPanelGrabControllerIndex(panel, null);
        this.ensurePanelSceneOwned(panel, object);
        object.updateMatrixWorld(true);
        // Immediate grip detach is intentionally a world-anchor toggle, not a
        // raycast-dependent drag. That guarantees a controller-attached developer
        // panel stops inheriting controller motion the same frame grip is pressed.
        this.setPanelAttached(panel, false);
        this.setPanelReleasedPose(panel, object);
        this.updateDeveloperPanelRuntimeState(panel, 'worldAnchored', 'expanded', null);
        if (this.isXRDeveloperModeEnabled()) {
            try {
                object.updateMatrixWorld(true);
                this.panelAnchorPyramid?.onDetachedFromController(panel, object);
            }
            catch { }
        }
        if (inputClaimed)
            this.releaseDeveloperPanelInput(panel, controller, 'grab-end');
        this.reportPanelSuccess(`${panel === 'developer' ? 'Left developer panel stack' : 'Right error panel'} grip-detached to world anchor; controller tracking stopped immediately; pyramid anchor marker rising`, {
            panel,
            controllerIndex: controller.index ?? null,
            anchorState: 'worldAnchored',
            ownership: 'released',
            parent: object.parent?.name ?? '(unnamed)',
            pyramid: 'rising',
        });
    }
    updateDeveloperPanelRuntimeState(panel, anchorState, visibilityState, controllerIndex = null) {
        try {
            this.opts.developerPanelRuntime?.setPanelLifecycleState?.(panel, {
                anchorState,
                visibilityState: visibilityState ?? (this.getPanelScaleTarget(panel) > 0.55 ? 'expanded' : 'collapsed'),
                controllerIndex,
            });
        }
        catch { }
    }
    claimDeveloperPanelInput(panel, controller, action = 'grab-start') {
        const arbiter = this.bridge.getArbiter?.();
        if (!arbiter?.submit)
            return true;
        const handedness = controller?.handedness ?? (panel === 'developer' ? 'left' : 'right');
        const sourceId = `developer-panel-${handedness}-${controller?.index ?? 'home'}`;
        const decision = arbiter.submit({
            action,
            sourceKind: 'controller',
            handedness,
            interactionType: 'developer-panel',
            targetId: this.getPanelTargetId(panel),
            targetObject: this.getPanelRoot(panel) ?? undefined,
            controllerIndex: controller?.index ?? null,
            sourceId,
            timestamp: performance.now(),
        });
        return !!decision.allowed;
    }
    releaseDeveloperPanelInput(panel, controller, action = 'grab-end') {
        try {
            this.claimDeveloperPanelInput(panel, controller ?? this.getHomeControllerForPanel(panel), action);
        }
        catch { }
    }
    cancelDeveloperPanelReturn(panel) {
        this.panelReturning[panel] = false;
        this.panelReturnT[panel] = 0;
        this.panelReturnControllerIndex[panel] = null;
    }
    beginDeveloperPanelReturnToController(panel) {
        const object = this.getPanelRoot(panel);
        const targetPos = this.panelReturnTargetWorld[panel];
        const lookTarget = this.panelReturnLookTarget[panel];
        const home = this.resolvePanelHomePose(panel, targetPos, lookTarget);
        if (!object || !home) {
            this.reportPanelIncident(panel + ' panel return-to-controller skipped: no connected controller home pose', null);
            return;
        }
        object.getWorldPosition(this.panelReturnStartWorld[panel]);
        object.getWorldQuaternion(this.panelReturnStartQuat[panel]);
        // Compute the destination quaternion at the controller-home destination, not
        // from the released world pose. Otherwise a world-anchored panel can glide
        // home while retaining a stale released-facing orientation.
        object.position.copy(targetPos);
        this.orientObjectFrontToTarget(object, lookTarget);
        object.getWorldQuaternion(this.panelReturnTargetQuat[panel]);
        object.position.copy(this.panelReturnStartWorld[panel]);
        object.quaternion.copy(this.panelReturnStartQuat[panel]);
        this.panelReturnT[panel] = 0;
        this.panelReturning[panel] = true;
        this.panelReturnControllerIndex[panel] = home.index ?? null;
        this.setPanelGrabControllerIndex(panel, null);
        this.setPanelAttached(panel, false);
        this.releaseDeveloperPanelInput(panel, home, 'cancel');
        this.updateDeveloperPanelRuntimeState(panel, 'returningToController', 'collapsed', home.index ?? null);
        this.reportPanelSuccess(`${panel === 'developer' ? 'Left developer panel' : 'Right error panel'} re-anchoring to controller`, {
            panel,
            controllerIndex: home.index ?? null,
            anchorState: 'returningToController',
            pyramid: this.isXRDeveloperModeEnabled() && this.getPanelScaleTarget(panel) > 0.02 ? 'tracking-panel' : 'closing',
        });
    }
    updateDeveloperPanelReturn(panel, dt) {
        if (!this.panelReturning[panel])
            return false;
        const object = this.getPanelRoot(panel);
        if (!object) {
            this.cancelDeveloperPanelReturn(panel);
            return false;
        }
        const targetPos = this.panelReturnTargetWorld[panel];
        const lookTarget = this.panelReturnLookTarget[panel];
        const home = this.resolvePanelHomePose(panel, targetPos, lookTarget);
        if (!home) {
            this.cancelDeveloperPanelReturn(panel);
            this.setPanelAttached(panel, false);
            this.updateDeveloperPanelRuntimeState(panel, 'worldAnchored');
            return false;
        }
        this.orientObjectFrontToTarget(object, lookTarget);
        this.panelReturnTargetQuat[panel].copy(object.quaternion);
        const duration = Math.max(0.001, this.panelReturnDurationSeconds);
        this.panelReturnT[panel] = Math.min(1, this.panelReturnT[panel] + Math.max(0.001, dt) / duration);
        const t = this.panelReturnT[panel];
        const ease = 1 - Math.pow(1 - t, 3);
        object.position.copy(this.panelReturnStartWorld[panel]).lerp(targetPos, ease);
        object.quaternion.copy(this.panelReturnStartQuat[panel]).slerp(this.panelReturnTargetQuat[panel], ease);
        this.setPanelReleasedPose(panel, object);
        if (t < 1)
            return true;
        object.position.copy(targetPos);
        object.quaternion.copy(this.panelReturnTargetQuat[panel]);
        this.cancelDeveloperPanelReturn(panel);
        this.setPanelAttached(panel, true);
        this.setPanelGrabControllerIndex(panel, null);
        this.setPanelReleasedPose(panel, object);
        this.updateDeveloperPanelRuntimeState(panel, 'controllerAnchored', this.getPanelScaleTarget(panel) > 0.55 ? 'expanded' : 'collapsed', home.index ?? null);
        if (this.isXRDeveloperModeEnabled() && this.getPanelScaleTarget(panel) > 0.02) {
            try {
                object.updateMatrixWorld(true);
                this.panelAnchorPyramid?.updateAnchorTarget(panel, object);
            }
            catch { }
        }
        this.reportPanelSuccess(`${panel === 'developer' ? 'Left developer panel' : 'Right error panel'} re-anchored to controller`, {
            panel,
            controllerIndex: home.index ?? null,
            anchorState: 'controllerAnchored',
        });
        return true;
    }
    hardSnapPanelToHome(panel, resetScale = false) {
        const object = this.getPanelRoot(panel);
        const pos = panel === 'developer' ? this.developerMenuHomeWorld : this.errorConsoleHomeWorld;
        const lookTarget = panel === 'developer' ? this.controllerMenuLookTarget : this.errorConsoleLookTarget;
        if (!object || !this.resolvePanelHomePose(panel, pos, lookTarget))
            return false;
        object.position.copy(pos);
        this.orientObjectFrontToTarget(object, lookTarget);
        object.getWorldQuaternion(this.panelHomeQuat);
        if (resetScale)
            object.scale.setScalar(this.panelOpenTinyScale);
        this.setPanelReleasedPose(panel, object);
        this.cancelDeveloperPanelReturn(panel);
        this.setPanelGrabControllerIndex(panel, null);
        this.setPanelAttached(panel, true);
        this.updateDeveloperPanelRuntimeState(panel, 'controllerAnchored', this.getPanelScaleTarget(panel) > 0.55 ? 'expanded' : 'collapsed', this.getPanelHomeControllerIndex(panel));
        this.reportPanelSuccess(`${panel === 'developer' ? 'Left developer panel' : 'Right error panel'} hard-snapped to controller home`, {
            panel,
            controllerIndex: this.getPanelHomeControllerIndex(panel),
            anchorState: 'controllerAnchored',
        });
        return true;
    }
    reattachDeveloperPanelToHome(panel) {
        this.setPanelGrabControllerIndex(panel, null);
        this.beginDeveloperPanelReturnToController(panel);
    }
    getPanelGrabMaxDistance(panel) {
        if (panel === 'developer') {
            return this.developerMenuAttached ? this.developerAttachedGrabMaxDistance : this.developerDetachedGrabMaxDistance;
        }
        return this.errorConsoleAttached ? this.errorAttachedGrabMaxDistance : this.errorDetachedGrabMaxDistance;
    }
    recoverPanelBeforeGrabIfNeeded(panel, object, controllerWorld) {
        object.getWorldPosition(this.grabWorldPos);
        const maxDistance = this.getPanelGrabMaxDistance(panel);
        if (this.grabWorldPos.distanceTo(controllerWorld) <= maxDistance)
            return true;
        if (!this.isPanelAttached(panel)) {
            this.reportPanelIncident(panel + ' panel grab skipped: targeted released pose is outside safe controller reach', null);
            return false;
        }
        const recovered = this.hardSnapPanelToHome(panel, false);
        object.updateWorldMatrix(true, false);
        if (!recovered)
            return false;
        object.getWorldPosition(this.grabWorldPos);
        return this.grabWorldPos.distanceTo(controllerWorld) <= maxDistance;
    }
    beginDeveloperPanelGrab(panel, controllerIndex) {
        const controller = this.input.getControllerState(controllerIndex);
        const object = this.getPanelRoot(panel);
        const poseObject = this.getControllerPoseObject(controller);
        if (!controller?.connected || !object || !poseObject)
            return;
        this.ensurePanelSceneOwned(panel, object);
        this.cancelDeveloperPanelReturn(panel);
        poseObject.getWorldPosition(this.controllerMenuWorld);
        poseObject.getWorldQuaternion(this.controllerMenuQuat);
        if (!this.recoverPanelBeforeGrabIfNeeded(panel, object, this.controllerMenuWorld)) {
            this.setPanelGrabControllerIndex(panel, null);
            this.releaseDeveloperPanelInput(panel, controller, 'cancel');
            this.reportPanelIncident(panel + ' panel grab cancelled: recovery failed before input ownership could be held', null);
            return;
        }
        if (!this.claimDeveloperPanelInput(panel, controller, 'grab-start'))
            return;
        poseObject.getWorldPosition(this.controllerMenuWorld);
        poseObject.getWorldQuaternion(this.controllerMenuQuat);
        this.controllerMenuQuatInverse.copy(this.controllerMenuQuat).invert();
        object.getWorldPosition(this.grabWorldPos);
        const localOffset = panel === 'developer' ? this.developerGrabLocalOffset : this.errorGrabLocalOffset;
        localOffset.copy(this.grabWorldPos).sub(this.controllerMenuWorld).applyQuaternion(this.controllerMenuQuatInverse);
        const localQuat = panel === 'developer' ? this.developerGrabLocalQuat : this.errorGrabLocalQuat;
        object.getWorldQuaternion(localQuat);
        localQuat.premultiply(this.controllerMenuQuatInverse);
        this.setPanelGrabControllerIndex(panel, controllerIndex);
        this.setPanelAttached(panel, false);
        this.setPanelReleasedPose(panel, object);
        this.updateDeveloperPanelRuntimeState(panel, 'grabbed', 'expanded', controllerIndex);
        if (this.isXRDeveloperModeEnabled()) {
            try {
                object.updateMatrixWorld(true);
                this.panelAnchorPyramid?.onDetachedFromController(panel, object);
            }
            catch { }
        }
        this.reportPanelSuccess(`${panel === 'developer' ? 'Left developer panel' : 'Right error panel'} grip grab started; input ownership claimed for developer panel grab; panel detached from controller tracking; pyramid anchor marker rising`, {
            panel,
            controllerIndex,
            anchorState: 'grabbed',
            ownership: 'claimed',
            pyramid: 'rising',
        });
    }
    releaseDeveloperPanelGrab(panel) {
        const object = this.getPanelRoot(panel);
        if (object) {
            this.ensurePanelSceneOwned(panel, object);
            this.setPanelReleasedPose(panel, object);
        }
        const controllerIndex = this.getPanelGrabControllerIndex(panel);
        const controller = controllerIndex == null ? null : this.input.getControllerState(controllerIndex);
        this.setPanelGrabControllerIndex(panel, null);
        this.setPanelAttached(panel, false);
        this.cancelDeveloperPanelReturn(panel);
        this.releaseDeveloperPanelInput(panel, controller, 'grab-end');
        this.updateDeveloperPanelRuntimeState(panel, 'worldAnchored', 'expanded', null);
        // Raise the inverted glass pyramid at the panel's released world position.
        if (object) {
            try {
                object.updateMatrixWorld(true);
            }
            catch { }
            if (this.isXRDeveloperModeEnabled()) {
                try {
                    this.panelAnchorPyramid?.onWorldAnchored(panel, object);
                }
                catch { }
            }
        }
        this.reportPanelSuccess(`${panel === 'developer' ? 'Left developer panel' : 'Right error panel'} unanchored from controller; world-anchored, pyramid anchor marker raised`, {
            panel,
            controllerIndex,
            anchorState: 'worldAnchored',
            pyramid: 'raised',
        });
    }
    cancelDeveloperPanelGrab(panel, keepWorldPose = true) {
        const object = this.getPanelRoot(panel);
        if (keepWorldPose && object)
            this.setPanelReleasedPose(panel, object);
        const controllerIndex = this.getPanelGrabControllerIndex(panel);
        const controller = controllerIndex == null ? null : this.input.getControllerState(controllerIndex);
        this.setPanelGrabControllerIndex(panel, null);
        this.releaseDeveloperPanelInput(panel, controller, 'cancel');
    }
    updateDeveloperPanelGrab(panel, dt) {
        const controllerIndex = this.getPanelGrabControllerIndex(panel);
        if (controllerIndex == null)
            return false;
        const controller = this.input.getControllerState(controllerIndex);
        const object = this.getPanelRoot(panel);
        const poseObject = this.getControllerPoseObject(controller);
        if (!controller?.connected || !object || !poseObject || !controller.squeezePressed) {
            this.releaseDeveloperPanelGrab(panel);
            return false;
        }
        this.ensurePanelSceneOwned(panel, object);
        this.claimDeveloperPanelInput(panel, controller, 'grab-move');
        poseObject.getWorldPosition(this.controllerMenuWorld);
        poseObject.getWorldQuaternion(this.controllerMenuQuat);
        const localOffset = panel === 'developer' ? this.developerGrabLocalOffset : this.errorGrabLocalOffset;
        const localQuat = panel === 'developer' ? this.developerGrabLocalQuat : this.errorGrabLocalQuat;
        const alpha = 1 - Math.exp(-18 * Math.max(0.001, dt));
        this.grabWorldPos.copy(localOffset).applyQuaternion(this.controllerMenuQuat).add(this.controllerMenuWorld);
        object.position.lerp(this.grabWorldPos, alpha);
        this.panelGrabWorldQuat.copy(this.controllerMenuQuat).multiply(localQuat);
        object.quaternion.slerp(this.panelGrabWorldQuat, alpha);
        this.setPanelReleasedPose(panel, object);
        try {
            object.updateMatrixWorld(true);
            this.panelAnchorPyramid?.updateAnchorTarget(panel, object);
        }
        catch { }
        return true;
    }
    isPanelReadyForGrab(panel) {
        return this.getPanelScale(panel) >= 0.55 && this.getPanelScaleTarget(panel) >= 0.55;
    }
    updateDeveloperPanelGrabInteractions(uiHits) {
        const panels = ['developer', 'error'];
        const releasedThisFrame = new Set();
        for (const panel of panels) {
            const activeControllerIndex = this.getPanelGrabControllerIndex(panel);
            if (activeControllerIndex == null)
                continue;
            const controller = this.input.getControllerState(activeControllerIndex);
            if (!controller?.connected || !controller.squeezePressed) {
                this.releaseDeveloperPanelGrab(panel);
                releasedThisFrame.add(panel);
            }
        }
        for (const panel of panels) {
            const home = this.getHomeControllerForPanel(panel);
            const homeGripEdge = this.consumeHomeSqueezeEdge(panel, home);
            // Strict home-controller toggle path. This path intentionally bypasses
            // raycast hits and scale thresholds: the whole point is that a panel
            // already attached to its assigned controller must be releasable even if
            // the controller ray cannot hit its own attached surface.
            if (homeGripEdge && home && this.isPanelHomeActionAvailable(panel)) {
                if (this.getPanelGrabControllerIndex(panel) != null) {
                    this.releaseDeveloperPanelGrab(panel);
                    releasedThisFrame.add(panel);
                    continue;
                }
                if (this.isPanelAttached(panel)) {
                    this.detachDeveloperPanelToWorld(panel, home);
                    releasedThisFrame.add(panel);
                    continue;
                }
                if (!this.panelReturning[panel]) {
                    this.reattachDeveloperPanelToHome(panel);
                    continue;
                }
            }
            if (releasedThisFrame.has(panel))
                continue;
            if (this.getPanelGrabControllerIndex(panel) != null)
                continue;
            if (!this.isPanelReadyForGrab(panel))
                continue;
            // Fallback: raycast-hit drag for panels that are already world-anchored.
            // Controller-anchored panels never use fallback ray hits for detach; home
            // detach is strict left-only/right-only and handled above.
            const root = this.getPanelRoot(panel);
            const hit = root ? uiHits.find((entry) => this.isDescendantOf(entry.object, root) && !!this.input.getControllerState(entry.controllerIndex)?.squeezeJustPressed) : null;
            if (hit && !this.isPanelAttached(panel))
                this.beginDeveloperPanelGrab(panel, hit.controllerIndex);
        }
        // Pass 44 Bug 9 fix companion: use strict handedness for the
        // aux-secondary re-anchor shortcut too. With the lenient
        // getControllerByHandedness, a single connected controller could
        // re-anchor both panels at once. Strict ownership lookup keeps the
        // shortcut aligned with the home assignment: developer=left only,
        // error=right only.
        const left = this.getHomeControllerForPanel('developer');
        const right = this.getHomeControllerForPanel('error');
        if (left?.auxSecondaryJustPressed && this.isDeveloperPanelActive()) {
            this.reattachDeveloperPanelToHome('developer');
        }
        if (right?.auxSecondaryJustPressed && this.isErrorConsoleActive()) {
            this.reattachDeveloperPanelToHome('error');
        }
    }
    isXRDeveloperModeEnabled() {
        return isXRDeveloperModeAuthorityEnabled();
    }
    isXRErrorPanelEnabled() {
        // The error panel is not an independent gate. It is one of the surfaces
        // controlled by the single XR Developer Mode runtime authority.
        return this.isXRDeveloperModeEnabled();
    }
    requestDeveloperMenuOpen(reason = 'developer-menu-open-request', source = 'runtime') {
        if (!this.isXRDeveloperModeEnabled())
            return false;
        const immersive = this.opts.modeGate.getMode() === 'xr-vr' || this.opts.modeGate.getMode() === 'xr-ar';
        if (!immersive)
            return false;
        if (this.developerMenuScaleTarget > 0.02 || this.developerMenu?.visible === true) {
            try {
                setXRPrimitiveProxyDebugVisible(this.developmentPrimitivesEnabled);
            }
            catch { }
            return true;
        }
        const snapped = this.hardSnapPanelToHome('developer', true);
        if (!snapped) {
            this.developerMenuScale = this.panelOpenTinyScale;
            this.developerMenuScaleTarget = this.panelOpenTinyScale;
            this.setDeveloperPanelSurfaceOccludersActive(false, `${reason}:open-failed`);
            if (this.developerMenu)
                this.developerMenu.visible = false;
            this.reportPanelIncident(`Developer panel open skipped: no connected controller home pose (${source})`, null);
            return false;
        }
        this.prepareDeveloperMenuHingeSpawn();
        this.developerMenuScale = this.panelOpenTinyScale;
        this.developerMenuScaleTarget = this.developerMenuOpenScale;
        this.updateDeveloperPanelRuntimeState('developer', 'controllerAnchored', 'expanded', this.getPanelHomeControllerIndex('developer'));
        if (this.developerMenu) {
            this.developerMenu.visible = true;
            try {
                this.developerMenu.updateMatrixWorld(true);
                this.panelAnchorPyramid?.onPanelSpawn('developer', this.developerMenu);
            }
            catch { }
        }
        this.setDeveloperPanelSurfaceOccludersActive(true, reason);
        try {
            setXRPrimitiveProxyDebugVisible(this.developmentPrimitivesEnabled);
        }
        catch { }
        return true;
    }
    reconcileDeveloperSurfaceGates() {
        const developerEnabled = this.isXRDeveloperModeEnabled();
        if (developerEnabled === this.developerModeGateLast)
            return;
        this.developerModeGateLast = developerEnabled;
        if (!developerEnabled) {
            this.developerMenuScaleTarget = this.panelOpenTinyScale;
            this.errorConsoleScaleTarget = this.panelOpenTinyScale;
            // Developer mode is being hard-disabled and both surfaces are hidden
            // immediately below. Release any active hinge hierarchy now so no
            // hidden transition or stale parent graph survives the gate change.
            this.resetDeveloperMenuHingeLifecycle('developer-mode-disabled');
            this.developerMenuSpreadT = 0;
            this.developerMenuSpreadTarget = 0;
            this.layoutDeveloperMenuSections(0);
            this.cancelDeveloperPanelGrab('developer');
            this.cancelDeveloperPanelGrab('error');
            this.setDeveloperPanelSurfaceOccludersActive(false, 'xr-developer-mode-disabled');
            if (this.developerMenu)
                this.developerMenu.visible = false;
            if (this.errorConsoleMenu)
                this.errorConsoleMenu.visible = false;
            try {
                this.panelAnchorPyramid?.hideAllImmediate();
            }
            catch { }
            this.updateDeveloperPanelRuntimeState('developer', 'controllerAnchored', 'collapsed', this.getPanelHomeControllerIndex('developer'));
            this.updateDeveloperPanelRuntimeState('error', 'controllerAnchored', 'collapsed', this.getPanelHomeControllerIndex('error'));
        }
    }
    updateDeveloperMenuToggle(now) {
        this.reconcileDeveloperSurfaceGates();
        const immersive = this.opts.modeGate.getMode() === 'xr-vr' || this.opts.modeGate.getMode() === 'xr-ar';
        // Pass 44 Bug 9 fix: use strict-handedness home lookup for the toggle
        // open/close path. The previous code called getControllerByHandedness('left')
        // and getControllerByHandedness('right'), but that function falls back to
        // ANY connected controller when the requested side is missing. With only
        // one controller connected, both `left` and `right` could resolve to the
        // same controller object — `right.auxPrimaryJustPressed` then fired on the
        // left controller's button, opening BOTH panels simultaneously from a single
        // physical button press. Routing through getHomeControllerForPanel keeps the
        // aux-primary toggle aligned with the panel's strict ownership: developer =
        // left only, error = right only. If the corresponding side isn't connected,
        // the panel simply doesn't toggle from this controller — matching the
        // squeeze/grip strictness used elsewhere.
        const left = this.getHomeControllerForPanel('developer');
        const right = this.getHomeControllerForPanel('error');
        if (!immersive) {
            this.comboLatched = false;
            this.panelHomeSqueezeWasDown.developer = false;
            this.panelHomeSqueezeWasDown.error = false;
            this.panelHomeSqueezeFiredForHold.developer = false;
            this.panelHomeSqueezeFiredForHold.error = false;
            this.developerMenuOpen = false;
            this.cancelDeveloperPanelGrab('developer');
            this.cancelDeveloperPanelGrab('error');
            this.developerMenuScaleTarget = 0.01;
            this.errorConsoleScaleTarget = 0.01;
            this.resetDeveloperMenuHingeLifecycle('non-immersive');
            this.setDeveloperPanelSurfaceOccludersActive(false, 'non-immersive');
            if (this.developerMenu)
                this.developerMenu.visible = false;
            if (this.errorConsoleMenu)
                this.errorConsoleMenu.visible = false;
            // XR-only markers never remain visible in web/non-immersive modes.
            try {
                this.panelAnchorPyramid?.hideAllImmediate();
            }
            catch { }
            return;
        }
        if (left?.auxPrimaryJustPressed && this.isXRDeveloperModeEnabled()) {
            const opening = this.developerMenuScaleTarget <= 0.02;
            if (opening) {
                this.requestDeveloperMenuOpen('developer-panel-open', 'left-controller-aux-primary');
            }
            else {
                this.prepareDeveloperMenuHingeClose();
                this.developerMenuScaleTarget = this.panelOpenTinyScale;
                try {
                    this.panelAnchorPyramid?.onPanelClosed('developer');
                }
                catch { }
                this.setDeveloperPanelSurfaceOccludersActive(false, 'developer-panel-close');
                if (!this.developerMenuAttached || this.developerMenuGrabControllerIndex != null)
                    this.beginDeveloperPanelReturnToController('developer');
                else {
                    this.cancelDeveloperPanelGrab('developer');
                    this.updateDeveloperPanelRuntimeState('developer', 'controllerAnchored', 'collapsed', this.getPanelHomeControllerIndex('developer'));
                }
            }
        }
        if (right?.auxPrimaryJustPressed && this.isXRDeveloperModeEnabled()) {
            const opening = this.errorConsoleScaleTarget <= 0.02;
            if (opening) {
                this.errorConsoleScrollOffset = 0;
                this.errorConsoleScrollLatchByController.clear();
                const snapped = this.hardSnapPanelToHome('error', true);
                if (snapped) {
                    this.errorConsoleScale = this.panelOpenTinyScale;
                    this.errorConsoleScaleTarget = this.errorConsoleOpenScale;
                    this.updateDeveloperPanelRuntimeState('error', 'controllerAnchored', 'expanded', this.getPanelHomeControllerIndex('error'));
                    if (this.errorConsoleMenu) {
                        this.errorConsoleMenu.visible = true;
                        try {
                            this.errorConsoleMenu.updateMatrixWorld(true);
                            this.panelAnchorPyramid?.onPanelSpawn('error', this.errorConsoleMenu);
                        }
                        catch { }
                    }
                }
                else {
                    this.errorConsoleScale = this.panelOpenTinyScale;
                    this.errorConsoleScaleTarget = this.panelOpenTinyScale;
                    if (this.errorConsoleMenu)
                        this.errorConsoleMenu.visible = false;
                    this.reportPanelIncident('Error console open skipped: no connected controller home pose', null);
                }
            }
            else {
                this.errorConsoleScaleTarget = this.panelOpenTinyScale;
                try {
                    this.panelAnchorPyramid?.onPanelClosed('error');
                }
                catch { }
                if (!this.errorConsoleAttached || this.errorConsoleGrabControllerIndex != null)
                    this.beginDeveloperPanelReturnToController('error');
                else {
                    this.cancelDeveloperPanelGrab('error');
                    this.updateDeveloperPanelRuntimeState('error', 'controllerAnchored', 'collapsed', this.getPanelHomeControllerIndex('error'));
                }
            }
        }
        this.developerMenuOpen = this.isAnyDeveloperPanelSurfaceActive();
    }
    updateDeveloperMenuAnchor(dt) {
        const menu = this.developerMenu;
        const consoleMenu = this.errorConsoleMenu;
        this.ensurePanelSceneOwned('developer', menu);
        this.ensurePanelSceneOwned('error', consoleMenu);
        if (!menu && !consoleMenu)
            return;
        const developerPanelActive = this.isDeveloperPanelActive();
        const errorConsoleActive = this.isErrorConsoleActive();
        const visibleTarget = developerPanelActive || errorConsoleActive || this.panelReturning.developer || this.panelReturning.error;
        const immersive = this.opts.modeGate.getMode() === 'xr-vr' || this.opts.modeGate.getMode() === 'xr-ar';
        const developerEnabled = this.isXRDeveloperModeEnabled();
        if (!immersive || !developerEnabled) {
            try {
                this.panelAnchorPyramid?.hideAllImmediate();
            }
            catch { }
        }
        else {
            const sharedFloorY = this.getSharedXRFloorY();
            try {
                this.panelAnchorPyramid?.setFloorY(sharedFloorY);
            }
            catch { }
            try {
                this.background.setFloorY?.(sharedFloorY);
            }
            catch { }
            if (developerPanelActive && menu) {
                try {
                    menu.updateMatrixWorld(true);
                    this.panelAnchorPyramid?.updateAnchorTarget('developer', menu);
                }
                catch { }
            }
            if (errorConsoleActive && consoleMenu) {
                try {
                    consoleMenu.updateMatrixWorld(true);
                    this.panelAnchorPyramid?.updateAnchorTarget('error', consoleMenu);
                }
                catch { }
            }
            // Continue ticking during close so the authored retreat animation can
            // finish even after the panel itself is no longer considered active.
            try {
                this.panelAnchorPyramid?.update(Math.max(0.001, dt));
            }
            catch { }
        }
        if (!visibleTarget) {
            // Pass 69.19: when controller dev/error panels are closed, do not run
            // controller-menu anchor tracking or panel-anchor pyramid updates.
            this.developerMenuScale = THREE.MathUtils.damp(this.developerMenuScale, 0.01, 14, Math.max(0.001, dt));
            this.errorConsoleScale = THREE.MathUtils.damp(this.errorConsoleScale, 0.01, 14, Math.max(0.001, dt));
            if (menu) {
                menu.scale.setScalar(Math.max(0.001, this.developerMenuScale));
                if (this.developerMenuScale <= 0.025)
                    menu.visible = false;
            }
            if (consoleMenu) {
                consoleMenu.scale.setScalar(Math.max(0.001, this.errorConsoleScale));
                if (this.errorConsoleScale <= 0.025)
                    consoleMenu.visible = false;
            }
            this.finalizeDeveloperMenuHingeClosedBaseline();
            return;
        }
        this.updateDeveloperMenuSections(dt);
        const alpha = 1 - Math.exp(-18 * Math.max(0.001, dt));
        if (menu) {
            this.developerMenuScale = THREE.MathUtils.damp(this.developerMenuScale, this.developerMenuScaleTarget, developerPanelActive ? 18 : 16, Math.max(0.001, dt));
            menu.visible = this.developerMenuScaleTarget > 0.02 || this.developerMenuScale > 0.025;
            menu.scale.setScalar(Math.max(0.001, this.developerMenuScale));
            if (!this.updateDeveloperPanelReturn('developer', dt) && !this.updateDeveloperPanelGrab('developer', dt)) {
                if (this.developerMenuAttached && this.resolvePanelHomePose('developer', this.developerMenuHomeWorld, this.controllerMenuLookTarget)) {
                    menu.position.lerp(this.developerMenuHomeWorld, alpha);
                    this.orientObjectFrontToTarget(menu, this.controllerMenuLookTarget);
                    // Pass 44 Bug 6 fix: do NOT call setPanelReleasedPose() here while
                    // the panel is attached and tracking the controller. Doing so
                    // overwrote developerReleasedWorld every frame with the
                    // mid-lerp controller-following pose, so the moment a detach
                    // happened mid-lerp the released pose was stale (matching the
                    // controller, not a stable world position).
                    // detachDeveloperPanelToWorld() and updateDeveloperPanelReturn()
                    // both already call setPanelReleasedPose() with the correct
                    // camera-facing orientation at transition time, which is the
                    // only moment the cached released pose actually needs to update.
                }
                else {
                    // World-anchored/released developer panel: never resolve or follow a
                    // controller pose here. The cached released pose is the single source
                    // of truth until an explicit home re-anchor action starts.
                    this.ensurePanelSceneOwned('developer', menu);
                    this.getPanelReleasedPose('developer', this.developerMenuTargetWorld, this.controllerMenuQuat);
                    menu.position.lerp(this.developerMenuTargetWorld, alpha);
                    menu.quaternion.slerp(this.controllerMenuQuat, alpha);
                }
            }
            this.tryBeginDeveloperMenuHingePresentation();
        }
        if (consoleMenu) {
            this.errorConsoleScale = THREE.MathUtils.damp(this.errorConsoleScale, this.errorConsoleScaleTarget, errorConsoleActive ? 18 : 16, Math.max(0.001, dt));
            consoleMenu.visible = this.errorConsoleScaleTarget > 0.02 || this.errorConsoleScale > 0.025;
            consoleMenu.scale.setScalar(Math.max(0.001, this.errorConsoleScale));
            if (!this.updateDeveloperPanelReturn('error', dt) && !this.updateDeveloperPanelGrab('error', dt)) {
                if (this.errorConsoleAttached && this.resolvePanelHomePose('error', this.errorConsoleHomeWorld, this.errorConsoleLookTarget)) {
                    consoleMenu.position.lerp(this.errorConsoleHomeWorld, alpha);
                    this.orientObjectFrontToTarget(consoleMenu, this.errorConsoleLookTarget);
                    // Pass 44 Bug 6 fix: same as developer-panel branch above —
                    // do not snapshot the controller-following pose into the
                    // released-pose cache while attached. detach/return paths
                    // are the only correct places to update it.
                }
                else {
                    // World-anchored/released error panel: never resolve or follow a
                    // controller pose here. The cached released pose is the single source
                    // of truth until an explicit home re-anchor action starts.
                    this.ensurePanelSceneOwned('error', consoleMenu);
                    this.getPanelReleasedPose('error', this.errorConsoleTargetWorld, this.errorConsoleQuat);
                    consoleMenu.position.lerp(this.errorConsoleTargetWorld, alpha);
                    consoleMenu.quaternion.slerp(this.errorConsoleQuat, alpha);
                }
            }
        }
    }
    formatDeveloperSceneDeckText(snapshot, route, layout, cardText, modeLabel, activeCardLabel, activeCardSection) {
        return [
            'SCENE HIERARCHY',
            `Mode  ${modeLabel}`,
            `Route ${route}   Layout ${layout}`,
            `Card  ${cardText}`,
            '',
            'Root',
            `  XR Rig`,
            `    Active Card  ${activeCardLabel || '—'}`,
            `    Section      ${activeCardSection || route || '—'}`,
            '  Environment',
            `    Shell        ${this.isDeveloperPanelActive() ? 'Visible' : 'Hidden'}`,
            `    Error Pane   ${this.isErrorConsoleActive() ? 'Visible' : 'Hidden'}`,
            '  UI Layer',
            `    Experience   ${this.getExperienceModeLabel()}`,
        ].join('\n');
    }
    formatDeveloperPerformanceDeckText(stage, layoutText, backdropState) {
        return [
            'PERFORMANCE',
            `Stage Depth     ${Number(stage.contentDepth ?? 0).toFixed(2)}`,
            `Content BandY   ${Number(stage.contentPlaneHeight ?? 0).toFixed(2)}`,
            `Grid GeneralY   ${Number(stage.gridRowZeroGeneral ?? 0).toFixed(2)}`,
            `Grid AboutY     ${Number(stage.gridRowZeroAbout ?? 0).toFixed(2)}`,
            `Utility L/Z/Y   ${Number(stage.utilityLeft ?? 0).toFixed(2)} / ${Number(stage.utilityForward ?? 0).toFixed(2)} / ${Number(stage.utilityHeight ?? 0).toFixed(2)}`,
            `Backdrop Y/Z    ${Number(backdropState?.y ?? 0).toFixed(2)} / ${Number(backdropState?.depth ?? 0).toFixed(2)}`,
            `Backdrop Op     ${Number(backdropState?.opacity ?? 0).toFixed(2)}`,
            `UI Luminance    ${formatXRBakedUILuminanceModeLabel(getXRBakedUILuminanceMode())}`,
            '',
            layoutText,
        ].join('\n');
    }
    formatDeveloperLogDeckText(route, activeCardLabel, activeCardDesc, incidentText) {
        const desc = String(activeCardDesc || 'No active card description.').replace(/\s+/g, ' ').slice(0, 180);
        return [
            'LOG CONSOLE',
            `Route          ${route}`,
            `Card           ${activeCardLabel || '—'}`,
            `Experience     ${this.getExperienceModeLabel()}`,
            '',
            `Summary        ${desc}`,
            '',
            incidentText,
        ].join('\n');
    }
    formatDeveloperInputDeckText() {
        return [
            'XR INPUT',
            this.formatInputDiagnosticsText(),
            '',
            this.formatSemanticInspectorText(),
        ].join('\n');
    }
    formatDeveloperInspectorDeckText(stage, backdropState, layoutState) {
        const gapX = Number(layoutState?.gridGapX ?? 0);
        const gapY = Number(layoutState?.gridGapY ?? 0);
        return [
            'INSPECTOR',
            `Rail / Grid     Gaps ${formatXRGridGapReadout(gapX, gapY)}`,
            `Projects Poster  Z ${Number(layoutState?.projectsPosterScreenDepth ?? 0.084).toFixed(3)}`,
            `Backdrop        Vis ${backdropState?.visible ? 'On' : 'Off'}  Follow ${backdropState?.followStage ? 'On' : 'Off'}`,
            `Backdrop Tune   Y ${Number(backdropState?.y ?? 0).toFixed(2)}  Z ${Number(backdropState?.depth ?? 0).toFixed(2)}  Op ${Number(backdropState?.opacity ?? 0).toFixed(2)}`,
            `Stage Tune      Depth ${Number(stage.contentDepth ?? 0).toFixed(2)}  BandY ${Number(stage.contentPlaneHeight ?? 0).toFixed(2)}`,
            `Rail/Grid/Ctrl  RailY ${Number(stage.immersiveRailYOffset ?? 0).toFixed(2)}  GridY ${Number(stage.gridModeYOffset ?? 0).toFixed(2)}  CtrlY ${Number(stage.modeControlsYOffset ?? 0).toFixed(2)}`,
            `Media Chrome   Y ${Number(stage.mediaChromeYOffset ?? 0).toFixed(2)}  (MP3 + handler)`,
            `Playlist Body  Y ${Number(stage.playlistBodyYOffset ?? 0).toFixed(2)}  (rows + viewport)`,
            `Section ID     Y ${Number(stage.sectionIdentityYOffset ?? 0).toFixed(2)}  (typing + badge)`,
            `Utilities       Left ${Number(stage.utilityLeft ?? 0).toFixed(2)}  Forward ${Number(stage.utilityForward ?? 0).toFixed(2)}  Height ${Number(stage.utilityHeight ?? 0).toFixed(2)}`,
            `Arc Offset      ${Number(stage.aboutTimelineYOffset ?? 0).toFixed(2)}`,
            `Primitives      ${this.developmentPrimitivesEnabled ? 'Enabled' : 'Disabled'}`,
            `Diagnostics     ${this.xrDiagnosticsEnabled ? 'Enabled' : 'Disabled'}`,
            `Panel Grip      ${this.getPanelGrabControllerIndex('developer') != null ? 'Latched' : (this.isPanelAttached('developer') ? 'Controller Home' : 'Released In World')}`,
        ].join('\n');
    }
    formatDeveloperAtmosphereDeckText(state) {
        if (!state) {
            return [
                'SPATIAL ATMOSPHERE XR',
                'Runtime state unavailable.',
            ].join('\n');
        }
        const registration = state.registration;
        const floorHex = Math.max(0, Math.min(255, Math.round(Number(state.minimumHexLevel) || 0)))
            .toString(16)
            .padStart(2, '0')
            .toUpperCase();
        const lines = [
            'SPATIAL ATMOSPHERE XR',
            `System ${state.enabled ? 'ON' : 'OFF'} • Video Auto ${state.autoFollowProjectVideo ? 'ON' : 'OFF'}`,
            `Effective ${(state.effectiveBlend * 100).toFixed(0)}% • Preview ${(state.previewBlend * 100).toFixed(0)}%`,
            `Video ${(state.projectBlend * 100).toFixed(0)}% → ${(state.projectTargetBlend * 100).toFixed(0)}% • Gen ${state.projectGeneration}`,
            `Floor #${floorHex}${floorHex}${floorHex} • Dim ${(state.worldDimStrength * 100).toFixed(0)}% • Glow ${(state.glowSuppression * 100).toFixed(0)}%`,
            `Patched Built-in ${registration.builtInPatched} • Shader ${registration.customShaderPatched}`,
            `Skipped ${registration.customShaderSkipped} • Glow ${registration.glowMaterials} • Emissive ${registration.emissiveMaterials}`,
            `Exempt ${registration.exemptRoots + registration.exemptMaterials} • Scan r${registration.registrationRevision} • ${registration.uniqueMaterials} materials`,
        ];
        if (registration.skippedMaterialNames?.length) {
            lines.push(`Skipped names: ${registration.skippedMaterialNames.slice(0, 2).join(', ').slice(0, 48)}`);
        }
        return lines.join('\n');
    }
    formatLayoutRuntimeText() {
        const layout = this.opts.developerPanelRuntime?.getLayoutReadModel()
            ?? this.opts.getResolvedLayout?.()
            ?? {
                profile: 'base',
                source: 'base',
                railScale: 1,
                normalRailCardScale: 1,
                projectsDockScale: 1 / 2,
                gridScale: 1,
                gridGapX: 0,
                gridGapY: 0,
                isImmersiveXR: false,
                isXRBrowserWeb: false,
            };
        return [
            'XR LAYOUT',
            `Profile ${String(layout.profile ?? 'base')} • Source ${String(layout.source ?? 'base')}`,
            `Rail ${Number(layout.railScale ?? 1).toFixed(3)} • RailGap ${Number(layout.railSpacing ?? 2.56).toFixed(2)} • Grid ${Number(layout.gridScale ?? 1).toFixed(3)}`,
            `Normal Cards ${Number(layout.normalRailCardScale ?? 1).toFixed(2)}x • Dock ${Number(layout.projectsDockScale ?? (1 / 2)).toFixed(2)}x • PosterZ ${Number(layout.projectsPosterScreenDepth ?? 0.084).toFixed(3)}`,
            `Motion ${Number(layout.railConstraintDamping ?? 4.2).toFixed(2)} • Index ${Number(layout.railVisualDamping ?? 2.35).toFixed(2)}`,
            `GapX ${Number(layout.gridGapX ?? 0).toFixed(3)} • GapY ${Number(layout.gridGapY ?? 0).toFixed(3)}`,
            `Immersive ${layout.isImmersiveXR ? 'YES' : 'NO'} • XR Web ${layout.isXRBrowserWeb ? 'YES' : 'NO'}`,
            `Dev Primitives ${this.developmentPrimitivesEnabled ? 'ON' : 'OFF'} • Diagnostics ${this.xrDiagnosticsEnabled ? 'ON' : 'OFF'}`,
            `Media Owner XRControlsMediaRuntime`,
        ].join('\n');
    }
    formatInputDiagnosticsText() {
        if (!this.xrDiagnosticsEnabled) {
            return [
                'INPUT DIAGNOSTICS',
                'Disabled by default for XR performance.',
                'Use PERFORMANCE → Diag On to enable live input/semantic telemetry.',
            ].join('\n');
        }
        const input = this.opts.developerPanelRuntime?.getInputDiagnostics() ?? {
            leftControllerConnected: false,
            rightControllerConnected: false,
            handsActive: false,
            headPointerActive: false,
            dominantInputSource: 'unknown',
            pinchDetected: false,
            triggerPressed: false,
            squeezePressed: false,
            auxPressed: false,
            hoveredTargetId: null,
            activeSemanticTargetId: null,
        };
        return [
            'INPUT DIAGNOSTICS',
            `L Ctrl ${input.leftControllerConnected ? 'ON' : 'OFF'} • R Ctrl ${input.rightControllerConnected ? 'ON' : 'OFF'} • Hands ${input.handsActive ? 'ON' : 'OFF'}`,
            `Head ${input.headPointerActive ? 'ON' : 'OFF'} • Dominant ${String(input.dominantInputSource ?? 'unknown').toUpperCase()}`,
            `Pinch ${input.pinchDetected ? 'ON' : 'OFF'} • Trigger ${input.triggerPressed ? 'ON' : 'OFF'} • Squeeze ${input.squeezePressed ? 'ON' : 'OFF'} • Aux ${input.auxPressed ? 'ON' : 'OFF'}`,
            `Hover ${input.hoveredTargetId ?? 'n/a'}`,
            `Active ${input.activeSemanticTargetId ?? 'n/a'}`,
        ].join('\n');
    }
    formatSemanticInspectorText() {
        if (!this.xrDiagnosticsEnabled) {
            return [
                'SEMANTIC INSPECTOR',
                'Disabled until XR diagnostics are enabled.',
            ].join('\n');
        }
        const semantic = this.opts.developerPanelRuntime?.getSemanticInspector() ?? {
            hoveredSemanticTarget: null,
            pressedSemanticTarget: null,
            source: 'unknown',
            targetType: null,
            route: null,
            lastActionFired: null,
            blockedReason: null,
        };
        return [
            'SEMANTIC INSPECTOR',
            `Hover ${semantic.hoveredSemanticTarget ?? 'n/a'}`,
            `Pressed ${semantic.pressedSemanticTarget ?? 'n/a'} • Source ${String(semantic.source ?? 'unknown').toUpperCase()}`,
            `Type ${semantic.targetType ?? 'n/a'} • Route ${semantic.route ?? 'n/a'}`,
            `Action ${semantic.lastActionFired ?? 'n/a'}`,
            `Blocked ${semantic.blockedReason ?? 'n/a'}`,
        ].join('\n');
    }
    formatErrorConsoleText() {
        const runtime = this.opts.developerPanelRuntime;
        const incidents = runtime?.getIncidentSnapshot();
        const phase = runtime?.getSessionPhase?.() ?? 'unknown';
        const sessionId = runtime?.getSessionId?.() ?? 0;
        const active = incidents?.active ?? [];
        const session = incidents?.sessionHistory ?? [];
        const maxOffset = Math.max(0, session.length - XR_ERROR_CONSOLE_PAGE_SIZE);
        this.errorConsoleScrollOffset = THREE.MathUtils.clamp(this.errorConsoleScrollOffset, 0, maxOffset);
        const page = session.slice(this.errorConsoleScrollOffset, this.errorConsoleScrollOffset + XR_ERROR_CONSOLE_PAGE_SIZE);
        const rows = page.length
            ? page.map((entry, index) => {
                const occurrence = entry.occurrenceCount > 1 ? ` x${entry.occurrenceCount}` : '';
                const ordinal = this.errorConsoleScrollOffset + index + 1;
                const state = entry.state === 'recovered'
                    ? (entry.category === 'system-overview-flow' && entry.severity === 'info' ? 'SUCCESS' : 'RECOVERED')
                    : entry.severity.toUpperCase();
                return `${ordinal}. ${state} ${entry.category.toUpperCase()}${occurrence}\n${this.clampSentence(entry.message, 78)}`;
            })
            : ['No session incidents.'];
        const first = session.length ? this.errorConsoleScrollOffset + 1 : 0;
        const last = session.length ? Math.min(session.length, this.errorConsoleScrollOffset + XR_ERROR_CONSOLE_PAGE_SIZE) : 0;
        return [
            'XR ERROR CONSOLE',
            `Phase ${String(phase).toUpperCase()} • Active ${active.length} • Session ${session.length} • SID ${sessionId}`,
            `View ${first}-${last}/${session.length} • Point/hold panel + thumbstick ↑↓`,
            ...rows,
        ].join('\n\n');
    }
    refreshRuntimeUi(force = false) {
        const developerSurfacesActive = this.isAnyDeveloperPanelSurfaceActive();
        const liveDiagnosticsActive = developerSurfacesActive && this.xrDiagnosticsEnabled;
        const errorConsoleOpen = this.isErrorConsoleActive();
        const snapshot = this.opts.getSnapshot?.() ?? {};
        const activeCardIndex = Number.isFinite(snapshot.activeCardIndex)
            ? Number(snapshot.activeCardIndex)
            : -1;
        const totalCards = Math.max(0, Number(snapshot.totalCards ?? 0));
        const route = String(snapshot.route || "home").toUpperCase();
        const layout = String(snapshot.layout || "rail").toUpperCase();
        const modeLabel = String(snapshot.modeLabel || (this.opts.modeGate.getMode() === "xr-ar" ? "XR AR" : "XR VR"));
        const a11yOn = !!snapshot.a11yEnabled;
        const activeCardLabel = String(snapshot.activeCardLabel || "").trim();
        const activeCardSub = String(snapshot.activeCardSub || "").trim();
        const activeCardDesc = String(snapshot.activeCardDesc || "").trim();
        const activeCardSection = String(snapshot.activeCardSection || "").trim();
        const moreMenuOptions = Array.isArray(snapshot.moreMenuOptions)
            ? snapshot.moreMenuOptions.map((entry) => String(entry || "").trim()).filter(Boolean)
            : [];
        const moreMenuOptionsKey = moreMenuOptions.join("|");
        const timelineHintKey = `${this.timelineHint.year}|${this.timelineHint.entryIndex ?? ""}`;
        const cardText = totalCards > 0 ? `${Math.max(1, activeCardIndex + 1)} / ${totalCards}` : "—";
        const media = this.opts.getMediaState?.() ?? {};
        const mediaTrackTitle = String(media.trackTitle ?? "").trim();
        const mediaIsPlaying = !!media.isPlaying;
        const stage = this.opts.getStageSnapshot?.() ?? {};
        const stageKey = [
            Number(stage.contentDepth ?? 0).toFixed(3),
            Number(stage.contentPlaneHeight ?? 0).toFixed(3),
            Number(stage.gridRowZeroGeneral ?? 0).toFixed(3),
            Number(stage.gridRowZeroAbout ?? 0).toFixed(3),
            Number(stage.spotlightYOffset ?? 0).toFixed(3),
            Number(stage.utilityLeft ?? 0).toFixed(3),
            Number(stage.utilityForward ?? 0).toFixed(3),
            Number(stage.utilityHeight ?? 0).toFixed(3),
            Number(stage.backdropY ?? 0).toFixed(3),
            Number(stage.backdropDepth ?? 0).toFixed(3),
        ].join('|');
        const instructionSteps = this.getInstructionSteps(this.instructionScript, route, snapshot);
        const instructionCount = instructionSteps.length;
        if (instructionCount > 0)
            this.instructionIndex = Math.max(0, Math.min(this.instructionIndex, instructionCount - 1));
        else
            this.instructionIndex = 0;
        const instructionKey = instructionSteps.map((step) => `${step.id}:${step.title}`).join("|");
        // Pass 69.19: rich developer/error read models are visible-panel-only.
        // Closed panels must not build diagnostic keys or text every XR frame.
        const layoutReadModel = developerSurfacesActive ? (this.opts.developerPanelRuntime?.getLayoutReadModel() ?? this.opts.getResolvedLayout?.() ?? null) : null;
        const backdropReadModel = developerSurfacesActive ? (this.opts.developerPanelRuntime?.getBackdropReadModel() ?? this.opts.getBackdropControlState?.() ?? null) : null;
        const inputDiagnostics = liveDiagnosticsActive ? (this.opts.developerPanelRuntime?.getInputDiagnostics() ?? null) : null;
        const semanticInspector = liveDiagnosticsActive ? (this.opts.developerPanelRuntime?.getSemanticInspector() ?? null) : null;
        const incidentSnapshot = liveDiagnosticsActive ? (this.opts.developerPanelRuntime?.getIncidentSnapshot() ?? null) : null;
        const layoutKey = layoutReadModel
            ? [
                String(layoutReadModel.profile ?? 'base'),
                String(layoutReadModel.source ?? 'base'),
                Number(layoutReadModel.railScale ?? 0).toFixed(3),
                Number(layoutReadModel.railSpacing ?? 2.56).toFixed(3),
                Number(layoutReadModel.normalRailCardScale ?? 1).toFixed(3),
                Number(layoutReadModel.railVisualDamping ?? 2.35).toFixed(3),
                Number(layoutReadModel.railConstraintDamping ?? 4.2).toFixed(3),
                Number(layoutReadModel.gridScale ?? 0).toFixed(3),
                Number(layoutReadModel.gridGapX ?? 0).toFixed(3),
                Number(layoutReadModel.gridGapY ?? 0).toFixed(3),
                layoutReadModel.isImmersiveXR ? '1' : '0',
                layoutReadModel.isXRBrowserWeb ? '1' : '0',
            ].join('|')
            : 'none';
        const backdropKey = backdropReadModel
            ? [
                backdropReadModel.visible ? '1' : '0',
                backdropReadModel.followStage ? '1' : '0',
                Number(backdropReadModel.opacity ?? 0).toFixed(3),
                Number(backdropReadModel.y ?? 0).toFixed(3),
                Number(backdropReadModel.depth ?? 0).toFixed(3),
            ].join('|')
            : 'none';
        const inputDiagnosticsKey = inputDiagnostics
            ? [
                inputDiagnostics.leftControllerConnected ? '1' : '0',
                inputDiagnostics.rightControllerConnected ? '1' : '0',
                inputDiagnostics.handsActive ? '1' : '0',
                inputDiagnostics.headPointerActive ? '1' : '0',
                String(inputDiagnostics.dominantInputSource ?? 'unknown'),
                inputDiagnostics.pinchDetected ? '1' : '0',
                inputDiagnostics.triggerPressed ? '1' : '0',
                inputDiagnostics.squeezePressed ? '1' : '0',
                inputDiagnostics.auxPressed ? '1' : '0',
                String(inputDiagnostics.hoveredTargetId ?? 'n/a'),
                String(inputDiagnostics.activeSemanticTargetId ?? 'n/a'),
            ].join('|')
            : 'none';
        const semanticInspectorKey = semanticInspector
            ? [
                String(semanticInspector.hoveredSemanticTarget ?? 'n/a'),
                String(semanticInspector.pressedSemanticTarget ?? 'n/a'),
                String(semanticInspector.source ?? 'unknown'),
                String(semanticInspector.targetType ?? 'n/a'),
                String(semanticInspector.route ?? 'n/a'),
                String(semanticInspector.lastActionFired ?? 'n/a'),
                String(semanticInspector.blockedReason ?? 'n/a'),
            ].join('|')
            : 'none';
        const incidentKey = incidentSnapshot
            ? [
                String(this.opts.developerPanelRuntime?.getSessionPhase?.() ?? 'unknown'),
                incidentSnapshot.active.length,
                incidentSnapshot.sessionHistory.length,
                ...(incidentSnapshot.active.slice(0, 4).map((entry) => `${entry.id}:${entry.state}:${entry.occurrenceCount}`)),
            ].join('|')
            : 'none';
        const atmosphereState = developerSurfacesActive
            ? (this.opts.getXRSpatialAtmosphereState?.() ?? null)
            : null;
        const atmosphereKey = atmosphereState
            ? [
                atmosphereState.enabled ? '1' : '0',
                atmosphereState.autoFollowProjectVideo ? '1' : '0',
                Number(atmosphereState.previewBlend ?? 0).toFixed(3),
                Number(atmosphereState.minimumHexLevel ?? 0).toFixed(0),
                Number(atmosphereState.worldDimStrength ?? 0).toFixed(3),
                Number(atmosphereState.glowSuppression ?? 0).toFixed(3),
                Number(atmosphereState.projectBlend ?? 0).toFixed(3),
                Number(atmosphereState.projectTargetBlend ?? 0).toFixed(3),
                Number(atmosphereState.effectiveBlend ?? 0).toFixed(3),
                String(atmosphereState.projectGeneration ?? 0),
                String(atmosphereState.revision ?? 0),
                String(atmosphereState.registration?.registrationRevision ?? 0),
            ].join('|')
            : 'none';
        const luminanceMode = getXRBakedUILuminanceMode();
        const glowMode = this.opts.getXR3DGlowModeState?.() ?? {
            overallEnabled: true,
            immersiveCardRailEnabled: true,
            effectiveImmersiveCardRailEnabled: true,
            revision: 0,
            reason: 'adapter-default-on',
        };
        const glowModeKey = [
            glowMode.overallEnabled ? '1' : '0',
            glowMode.immersiveCardRailEnabled ? '1' : '0',
            glowMode.effectiveImmersiveCardRailEnabled ? '1' : '0',
            String(glowMode.revision ?? 0),
        ].join('|');
        const prev = this.prevSnapshot;
        if (!force
            && prev.route === route
            && prev.layout === layout
            && prev.activeCardIndex === activeCardIndex
            && prev.totalCards === totalCards
            && prev.a11yOn === a11yOn
            && prev.modeLabel === modeLabel
            && prev.overviewVisible === this.overviewVisible
            && prev.guideVisible === this.guideVisible
            && prev.timelineVisible === this.timelineVisible
            && prev.activeCardLabel === activeCardLabel
            && prev.activeCardSub === activeCardSub
            && prev.activeCardDesc === activeCardDesc
            && prev.activeCardSection === activeCardSection
            && prev.moreMenuOptionsKey === moreMenuOptionsKey
            && prev.experienceMode === this.experienceMode
            && prev.timelineHintKey === timelineHintKey
            && prev.lastSectionEnter === this.lastSectionEnter
            && prev.instructionScript === this.instructionScript
            && prev.instructionIndex === this.instructionIndex
            && prev.instructionKey === instructionKey
            && prev.mediaTrackTitle === mediaTrackTitle
            && prev.mediaIsPlaying === mediaIsPlaying
            && prev.stageKey === stageKey
            && prev.layoutKey === layoutKey
            && prev.backdropKey === backdropKey
            && prev.inputDiagnosticsKey === inputDiagnosticsKey
            && prev.semanticInspectorKey === semanticInspectorKey
            && prev.incidentKey === incidentKey
            && prev.luminanceMode === luminanceMode
            && prev.glowModeKey === glowModeKey
            && prev.atmosphereKey === atmosphereKey)
            return;
        Object.assign(prev, {
            route,
            layout,
            activeCardIndex,
            totalCards,
            a11yOn,
            modeLabel,
            overviewVisible: this.overviewVisible,
            guideVisible: this.guideVisible,
            timelineVisible: this.timelineVisible,
            activeCardLabel,
            activeCardSub,
            activeCardDesc,
            activeCardSection,
            moreMenuOptionsKey,
            experienceMode: this.experienceMode,
            timelineHintKey,
            lastSectionEnter: this.lastSectionEnter,
            instructionScript: this.instructionScript,
            instructionIndex: this.instructionIndex,
            instructionKey,
            mediaTrackTitle,
            mediaIsPlaying,
            stageKey,
            layoutKey,
            backdropKey,
            inputDiagnosticsKey,
            semanticInspectorKey,
            incidentKey,
            luminanceMode,
            glowModeKey,
            atmosphereKey,
        });
        const timelineRoute = route === "ABOUT";
        const timelinePanelVisible = this.timelineVisible && timelineRoute;
        if (this.overviewShell && this.overviewShell !== this.developerMenu)
            this.overviewShell.visible = this.overviewVisible;
        if (this.guideShell && this.guideShell !== this.developerMenu)
            this.guideShell.visible = this.guideVisible;
        if (this.timelineShell && this.timelineShell !== this.developerMenu)
            this.timelineShell.visible = timelinePanelVisible;
        const backdropState = backdropReadModel ?? this.opts.getBackdropControlState?.() ?? { visible: true, followStage: true, opacity: 1, y: 0, depth: 0 };
        this.statusText?.setOptions({
            text: this.formatDeveloperSceneDeckText(snapshot, route, layout, cardText, modeLabel, activeCardLabel, activeCardSection),
        });
        this.developerSceneText?.setOptions({
            text: this.formatDeveloperSceneDeckText(snapshot, route, layout, cardText, modeLabel, activeCardLabel, activeCardSection),
        });
        this.buttons.layout?.setLabel(layout === "GRID" ? "To Rail" : "To Grid");
        this.buttons.a11y?.setLabel(a11yOn ? "A11y On" : "A11y Off");
        this.buttons.guide?.setLabel(this.guideVisible ? "Overview On" : "Overview");
        this.buttons.details?.setLabel(this.overviewVisible ? "Details On" : "Details");
        this.buttons.timeline?.setLabel(timelinePanelVisible ? "Timeline On" : "Timeline");
        this.buttons.timeline?.setVisible(timelineRoute);
        this.buttons.modeOff?.setVisible(this.experienceMode !== "standard");
        const routeInstructionActive = this.instructionScript === "route" && this.experienceMode !== "standard";
        const timelineInstructionActive = this.instructionScript === "timeline" && this.experienceMode !== "standard";
        this.buttons.routeModeOff?.setVisible(routeInstructionActive);
        this.buttons.routeShow?.setLabel(routeInstructionActive && this.experienceMode === "tutorial" ? "Restart" : "Show Me");
        this.buttons.routeDemo?.setLabel(routeInstructionActive && this.experienceMode === "autonomous" ? "Auto On" : "Auto");
        this.buttons.routePrev?.setVisible(true);
        this.buttons.routeNext?.setVisible(true);
        this.buttons.timelineShow?.setLabel(timelineInstructionActive && this.experienceMode === "tutorial" ? "Restart" : "Show Me");
        this.buttons.timelineDemo?.setLabel(timelineInstructionActive && this.experienceMode === "autonomous" ? "Auto On" : "Auto");
        this.buttons.timelinePrev?.setVisible(timelineRoute);
        this.buttons.timelineNext?.setVisible(timelineRoute);
        this.buttons.timelineShow?.setVisible(timelineRoute);
        this.buttons.timelineDemo?.setVisible(timelineRoute);
        this.buttons.timelineClear?.setVisible(timelineRoute);
        this.buttons.devPrimitives?.setLabel(this.developmentPrimitivesEnabled ? 'Prims On' : 'Prims Off');
        const sectionIdentityYOffset = Number(this.opts.getStageSnapshot?.().sectionIdentityYOffset ?? 0);
        this.buttons.stageSectionalBadgeYMinus?.setLabel(`Identity - (${sectionIdentityYOffset.toFixed(2)})`);
        this.buttons.stageSectionalBadgeYPlus?.setLabel(`Identity + (${sectionIdentityYOffset.toFixed(2)})`);
        const playlistRowsTuning = this.opts.getPlaylistRowsTuning?.() ?? {};
        const playlistRowsYOffset = Number(playlistRowsTuning.offsetMeters ?? 0);
        const playlistRowsTargetY = Number(playlistRowsTuning.targetCenterYOffsetMeters ?? playlistRowsYOffset);
        const playlistRowsAnimationActive = playlistRowsTuning.transitionActive === true;
        const developerPanelOpen = this.developerMenu?.visible === true;
        this.buttons.playlistRowsExpandedYLower?.setLabel(`plyui-Y:(${playlistRowsTargetY.toFixed(2)})`);
        this.buttons.playlistRowsExpandedYLower?.setEnabled(!(developerPanelOpen && playlistRowsAnimationActive));
        this.buttons.playlistRowsExpandedYLower?.root.userData && Object.assign(this.buttons.playlistRowsExpandedYLower.root.userData, {
            jamosXRPlaylistRowsDeveloperYOffsetMeters: playlistRowsYOffset,
            jamosXRPlaylistRowsTargetCenterYOffsetMeters: playlistRowsTargetY,
            jamosXRPlaylistRowsAnimationActive: playlistRowsAnimationActive,
            jamosXRPlaylistRowsPresentationState: String(playlistRowsTuning.presentationState ?? 'unknown'),
        });
        this.buttons.xrDiagnostics?.setLabel(this.xrDiagnosticsEnabled ? 'Diag On' : 'Diag Off');
        if (layoutReadModel) {
            const gapX = Number(layoutReadModel.gridGapX ?? 0);
            const gapY = Number(layoutReadModel.gridGapY ?? 0);
            this.buttons.layoutGapXMinus?.setLabel(formatXRGridGapButtonLabel('X', -1, gapX));
            this.buttons.layoutGapXPlus?.setLabel(formatXRGridGapButtonLabel('X', 1, gapX));
            this.buttons.layoutGapYMinus?.setLabel(formatXRGridGapButtonLabel('Y', -1, gapY));
            this.buttons.layoutGapYPlus?.setLabel(formatXRGridGapButtonLabel('Y', 1, gapY));
        }
        const applyGlowModeButtonStyle = (button, enabled, label) => {
            button?.setLabel(label);
            button?.setVisualStyle(enabled
                ? { color: 0xf7fbff, labelColor: '#173a70', opacity: 0.98, pulseColor: 0xccecff }
                : { color: 0x343a44, labelColor: '#ffffff', opacity: 0.96, pulseColor: 0x596474 });
            if (button?.root?.userData) {
                button.root.userData.jamosXR3DGlowModeEnabled = enabled;
                button.root.userData.jamosXR3DGlowModeStyle = enabled ? 'white-dark-blue-text' : 'dark-grey-white-text';
            }
        };
        applyGlowModeButtonStyle(this.buttons.glowOverall, glowMode.overallEnabled, `3D Glow ${glowMode.overallEnabled ? 'On' : 'Off'}`);
        // The master masks the rail output without destroying its preference. A
        // masked rail is visually off while its label explains that its local On
        // choice will return when the master is restored.
        const railMasked = !glowMode.overallEnabled && glowMode.immersiveCardRailEnabled;
        applyGlowModeButtonStyle(this.buttons.glowImmersiveRail, glowMode.effectiveImmersiveCardRailEnabled, railMasked ? 'Rail Glow Masked' : `Rail Glow ${glowMode.immersiveCardRailEnabled ? 'On' : 'Off'}`);
        if (atmosphereState) {
            this.buttons.atmosphereEnabled?.setLabel(`Atmosphere ${atmosphereState.enabled ? 'On' : 'Off'}`);
            this.buttons.atmosphereAuto?.setLabel(`Auto Video ${atmosphereState.autoFollowProjectVideo ? 'On' : 'Off'}`);
            this.buttons.atmospherePreviewDown?.setLabel(`Preview - (${Math.round(atmosphereState.previewBlend * 100)}%)`);
            this.buttons.atmospherePreviewUp?.setLabel(`Preview + (${Math.round(atmosphereState.previewBlend * 100)}%)`);
            this.buttons.atmosphereHexDown?.setLabel(`Hex - (${Math.round(atmosphereState.minimumHexLevel)})`);
            this.buttons.atmosphereHexUp?.setLabel(`Hex + (${Math.round(atmosphereState.minimumHexLevel)})`);
            this.buttons.atmosphereDimDown?.setLabel(`Dim - (${Math.round(atmosphereState.worldDimStrength * 100)}%)`);
            this.buttons.atmosphereDimUp?.setLabel(`Dim + (${Math.round(atmosphereState.worldDimStrength * 100)}%)`);
            this.buttons.atmosphereGlowDown?.setLabel(`Glow - (${Math.round(atmosphereState.glowSuppression * 100)}%)`);
            this.buttons.atmosphereGlowUp?.setLabel(`Glow + (${Math.round(atmosphereState.glowSuppression * 100)}%)`);
            applyGlowModeButtonStyle(this.buttons.atmosphereEnabled, atmosphereState.enabled, `Atmosphere ${atmosphereState.enabled ? 'On' : 'Off'}`);
            applyGlowModeButtonStyle(this.buttons.atmosphereAuto, atmosphereState.autoFollowProjectVideo, `Auto Video ${atmosphereState.autoFollowProjectVideo ? 'On' : 'Off'}`);
        }
        for (const entry of XR_DEVELOPER_LUMINANCE_BUTTONS) {
            const button = this.buttons[entry.key];
            button?.setLabel(entry.mode === luminanceMode ? `• ${entry.label}` : entry.label);
        }
        if (developerSurfacesActive) {
            const errorText = errorConsoleOpen ? this.formatErrorConsoleText() : '';
            this.developerPerformanceText?.setOptions({
                text: this.formatDeveloperPerformanceDeckText(stage, this.formatLayoutRuntimeText(), backdropState),
            });
            this.developerLogText?.setOptions({
                text: this.formatDeveloperLogDeckText(route, activeCardLabel, activeCardDesc, errorText),
            });
            this.developerInputDeckText?.setOptions({
                text: this.formatDeveloperInputDeckText(),
            });
            this.developerInspectorText?.setOptions({
                text: this.formatDeveloperInspectorDeckText(stage, backdropState, layoutReadModel),
            });
            this.developerAtmosphereText?.setOptions({
                text: this.formatDeveloperAtmosphereDeckText(atmosphereState),
            });
            this.layoutRuntimeText?.setOptions({ text: this.formatDeveloperPerformanceDeckText(stage, this.formatLayoutRuntimeText(), backdropState) });
            this.inputDiagnosticsText?.setOptions({ text: this.formatDeveloperInputDeckText() });
            this.semanticInspectorText?.setOptions({ text: this.formatDeveloperInputDeckText() });
            this.mediaText?.setOptions({ text: this.formatDeveloperInspectorDeckText(stage, backdropState, layoutReadModel) });
            this.errorConsoleText?.setOptions({ text: errorConsoleOpen ? this.formatErrorConsoleText() : '' });
        }
        this.overviewText?.setOptions({ text: this.formatDeveloperSceneDeckText(snapshot, route, layout, cardText, modeLabel, activeCardLabel, activeCardSection) });
        if (this.guideVisible)
            this.guideText?.setOptions({ text: this.formatDeveloperLogDeckText(route, activeCardLabel, activeCardDesc, '') });
        if (timelinePanelVisible)
            this.timelineText?.setOptions({ text: this.formatDeveloperLogDeckText(route, activeCardLabel, activeCardDesc, '') });
        this.buttons.backdropVisible?.setLabel(backdropState.visible ? 'Visible On' : 'Visible Off');
        this.buttons.backdropFollow?.setLabel(backdropState.followStage ? 'Follow On' : 'Follow Off');
        this.stageText?.setOptions({
            text: `XR STAGE\n` +
                `Depth ${Number(stage.contentDepth ?? 0).toFixed(2)} • BandY ${Number(stage.contentPlaneHeight ?? 0).toFixed(2)} • Spot ${Number(stage.spotlightYOffset ?? 0).toFixed(2)}\n` +
                `Grid ${Number(stage.gridRowZeroGeneral ?? 0).toFixed(2)} • About ${Number(stage.gridRowZeroAbout ?? 0).toFixed(2)}\n` +
                `Util L ${Number(stage.utilityLeft ?? 0).toFixed(2)} • Z ${Number(stage.utilityForward ?? 0).toFixed(2)} • Y ${Number(stage.utilityHeight ?? 0).toFixed(2)}\n` +
                `Arc Y ${Number(stage.aboutTimelineYOffset ?? 0).toFixed(2)} • Backdrop Y ${Number(backdropState.y ?? 0).toFixed(2)} • Z ${Number(backdropState.depth ?? 0).toFixed(2)} • Op ${Number(backdropState.opacity ?? 0).toFixed(2)}`,
        });
    }
    dispose() {
        void this.exit().catch(() => { });
        const controllerGroups = this.input.getControllerGroups();
        this.background.dispose();
        this.billboard.dispose();
        this.billboardLayer.dispose?.();
        this.bridge.dispose?.();
        this.controllerLocator?.dispose?.();
        this.input.dispose?.();
        this.realityBendResponderRegistry?.dispose?.();
        this.controllerRealityBendEmitter?.dispose?.();
        this.realityBendRippleEffect?.dispose?.();
        for (const mesh of this.realityBendEnvironmentResponderMeshes.splice(0)) {
            try { mesh.material?.dispose?.(); } catch { }
        }
        try { this.realityBendEnvironmentResponderGeometry?.dispose?.(); } catch { }
        this.realityBendEnvironmentResponderGeometry = null;
        for (const dispose of this.eventDisposers.splice(0))
            xrSafe(() => dispose(), undefined, "xr-adapter-dispose-listener");
        this.setDeveloperPanelSurfaceOccludersActive(false, 'adapter-dispose');
        try {
            this.developerMenuHingeRig?.dispose?.();
        }
        catch { }
        this.developerMenuHingeRig = null;
        for (const mesh of this.developerPanelOccluderMeshes.splice(0))
            detachXRInteractionTarget(mesh);
        for (const panel of this.panels)
            panel.dispose?.();
        for (const btn of Object.values(this.buttons))
            btn?.dispose?.();
        this.statusText?.dispose?.();
        this.overviewText?.dispose?.();
        this.guideText?.dispose?.();
        this.timelineText?.dispose?.();
        this.mediaText?.dispose?.();
        this.stageText?.dispose?.();
        this.layoutRuntimeText?.dispose?.();
        this.inputDiagnosticsText?.dispose?.();
        this.semanticInspectorText?.dispose?.();
        this.errorConsoleText?.dispose?.();
        this.developerSceneText?.dispose?.();
        this.developerPerformanceText?.dispose?.();
        this.developerLogText?.dispose?.();
        this.developerInputDeckText?.dispose?.();
        this.developerInspectorText?.dispose?.();
        this.developerAtmosphereText?.dispose?.();
        this.developerAtmosphereText = null;
        for (const entry of this.spatialHudPanels.values()) {
            entry.title.dispose?.();
            entry.body.dispose?.();
            entry.panel.dispose?.();
        }
        for (const entry of this.spatialHudButtons.values())
            entry.button.dispose?.();
        this.spatialHudPanels.clear();
        this.spatialHudButtons.clear();
        this.spatialHudBadgeAnimator?.dispose();
        this.spatialHudBadgeAnimator = null;
        this.spatialHudBadgeMesh.geometry.dispose();
        this.spatialHudBadgeMaterial.dispose();
        this.spatialHudBadgeFallbackTexture.dispose();
        this.backdropMesh.geometry.dispose();
        this.backdropMat.dispose();
        if (this.installed) {
            this.opts.scene.remove(this.background.root);
            this.opts.scene.remove(this.uiRoot.root);
            if (this.developerMenu)
                this.opts.scene.remove(this.developerMenu);
            if (this.errorConsoleMenu)
                this.opts.scene.remove(this.errorConsoleMenu);
            this.opts.scene.remove(this.spatialHudRoot);
            this.opts.scene.remove(this.billboardLayer.root);
            this.opts.scene.remove(this.realityBendEnvironmentResponderRoot);
            for (const controller of controllerGroups)
                this.opts.scene.remove(controller);
            try {
                this.panelAnchorPyramid?.dispose();
            }
            catch { }
            this.panelAnchorPyramid = null;
            this.installed = false;
        }
        this.uiRoot.clearUtilityPin?.();
        this.uiRoot.dispose?.();
        this.overviewShell = null;
        this.guideShell = null;
        this.timelineShell = null;
        this.statusText = null;
        this.overviewText = null;
        this.guideText = null;
        this.timelineText = null;
        this.mediaText = null;
        this.stageText = null;
        this.layoutRuntimeText = null;
        this.inputDiagnosticsText = null;
        this.semanticInspectorText = null;
        this.errorConsoleText = null;
        this.developerSceneText = null;
        this.developerPerformanceText = null;
        this.developerLogText = null;
        this.developerInputDeckText = null;
        this.developerInspectorText = null;
        this.developerMenu = null;
        this.errorConsoleMenu = null;
    }
}
