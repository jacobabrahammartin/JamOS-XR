import * as THREE from 'three';
import { attachXRInteractionTarget, batchXRInteractionTargetMutation, detachXRInteractionTarget, notifyXRInteractionTargetStateChanged, } from '../../XRInteractionTargets.js';
import { getSharedXRInvisibleInteractionMaterial } from '../assets/JamOSXRBakedUILuminanceAuthority.js';
import { sharedJamOSXRAssetRegistry } from '../assets/JamOSXRAssetRegistry.js';
import { XROperatingInstructionsAquaScaleAnimator } from '../operating-instructions-text/XROperatingInstructionsAquaScaleAnimator.js';
import { XROperatingInstructionsTextSystem } from '../operating-instructions-text/XROperatingInstructionsTextSystem.js';
import { enforceXRFrontStageDepthTestInvariant, getXRFrontStageDepthTestInvariantReport, markXRFrontStagePanelAuthority, } from '../surfaces/XRFrontStagePanelAuthority.js';
const ASSET_ID = 'xr-operating-instructions-authored-panel';
const TARGET_WIDTH_METERS = 0.78;
const TARGET_HEIGHT_METERS = 1.0;
const TITLE_WIDTH_RATIO = 0.82;
const TITLE_HEIGHT_RATIO = 0.18;
const TITLE_PANEL_GAP_RATIO = 0.012;
const TITLE_FRONT_EPSILON = 0.012;
const OPERATING_INSTRUCTIONS_VISIBLE_ROW_COUNT = 20;
const OPERATING_INSTRUCTIONS_TEXT_ABOVE_LINE_FACTOR = 0.18;
const OPERATING_INSTRUCTIONS_GLOW_SCALE = 1.022;
const OPERATING_INSTRUCTIONS_GLOW_OPACITY = 0.34;
const OPERATING_INSTRUCTIONS_GLOW_INTENSITY = 3.2;
const CLOSE_ROOT_NAME = 'XR_Operating_Instructions__Header_CloseButton';
const MAXIMIZE_ROOT_NAME = 'XR operating instructions maximize button';
const RETURN_DEFAULT_ROOT_NAME = 'XR operating instructions default scale button';
const DEFAULT_SCALE_MULTIPLIER = 1;
const MAXIMIZED_SCALE_MULTIPLIER = 3;
const SCALE_TRANSITION_DURATION_MS = 480;
const SCALE_SETTLE_EPSILON = 0.0001;
function normalizeName(value) {
    return String(value ?? '').trim().toLowerCase().replace(/[\s_-]+/g, '');
}
function findNamed(root, expected) {
    const target = normalizeName(expected);
    let found = null;
    root.traverse((node) => {
        if (!found && normalizeName(node.name) === target)
            found = node;
    });
    return found;
}
function boundsRelativeTo(root, space) {
    root.updateWorldMatrix(true, true);
    space.updateWorldMatrix(true, false);
    const inverse = new THREE.Matrix4().copy(space.matrixWorld).invert();
    const relative = new THREE.Matrix4();
    const out = new THREE.Box3();
    let hasBounds = false;
    root.traverse((node) => {
        const mesh = node;
        if (!mesh.isMesh || !mesh.geometry)
            return;
        if (!mesh.geometry.boundingBox)
            mesh.geometry.computeBoundingBox();
        const source = mesh.geometry.boundingBox;
        if (!source || source.isEmpty())
            return;
        relative.multiplyMatrices(inverse, mesh.matrixWorld);
        const transformed = source.clone().applyMatrix4(relative);
        if (!hasBounds) {
            out.copy(transformed);
            hasBounds = true;
        }
        else {
            out.union(transformed);
        }
    });
    return hasBounds && !out.isEmpty() ? out : null;
}
function controllerSourceId(controller, index) {
    return String(controller.sourceId
        || controller.id
        || controller.handedness
        || (Number.isFinite(Number(controller.index)) ? `controller-${Number(controller.index)}` : `controller-${index}`));
}
function easeInOutCubic(value) {
    const t = THREE.MathUtils.clamp(value, 0, 1);
    return t < 0.5
        ? 4 * t * t * t
        : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
function createOperatingInstructionsButtonGlow(action, root) {
    return {
        root,
        profile: 'selection-icon',
        colorMode: 'native',
        ownershipKey: `xr-operating-instructions:${action}`,
        bodyStrength: action === 'close' ? 1.42 : 1.5,
        textStrength: 1.08,
        rimStrength: 0,
        maxRimMeshes: 0,
        bodyEmissiveMultiplier: 1.34,
        bodyShellMultiplier: 0,
        textShellMultiplier: 0,
        preserveSourceChroma: true,
        retainCompiledBindingsWhenIdle: true,
        roundedPanel: null,
        surfaceContoursOnly: true,
        modeScope: 'global',
    };
}
/**
 * Authored XR panel lifecycle authority. Entry/exit scaling belongs to
 * animationRoot. Default/maximized panel sizing belongs to modeScaleRoot.
 * The authored close, maximize, and return-default meshes remain visual-only;
 * exact invisible proxy geometry owns controller-ray interaction.
 */
export class XROperatingInstructionsAuthoredPanelPresenter {
    root = new THREE.Group();
    placementRoot = new THREE.Group();
    animationRoot = new THREE.Group();
    modeScaleRoot = new THREE.Group();
    centeringRoot = new THREE.Group();
    options;
    overlayPanelSlot;
    coordinator;
    scaleAnimator;
    instance = null;
    textPanel = null;
    innerFrame = null;
    outerFrame = null;
    controls = null;
    targetsAttached = false;
    scaleMode = 'default';
    scalePhase = 'default-idle';
    scaleTransition = null;
    openPromise = null;
    closePromise = null;
    requestRevision = 0;
    openWanted = false;
    lifecycleState = 'unloaded';
    openCount = 0;
    closeCount = 0;
    scaleModeChangeCount = 0;
    staleLoadCount = 0;
    lastReason = 'constructed-dormant';
    fittedScale = 1;
    frameBounds = null;
    titleCorrectionScale = 1;
    titleBottomClearanceMeters = 0;
    titleFrontClearanceMeters = 0;
    constructor(options) {
        this.options = options;
        this.overlayPanelSlot = options.overlayPanelSlot;
        this.root.name = 'XROperatingInstructionsAuthoredPanelRoot';
        this.placementRoot.name = 'XROperatingInstructionsPlacementRoot';
        this.animationRoot.name = 'XROperatingInstructionsAquaOriginScaleRoot';
        this.modeScaleRoot.name = 'XROperatingInstructionsModeScaleRoot';
        this.centeringRoot.name = 'XROperatingInstructionsCenteringRoot';
        this.root.visible = false;
        this.root.userData.jamosXRVisualOwner = 'XROperatingInstructionsAuthoredPanelPresenter';
        this.root.userData.jamosXRLogicOwner = 'XROperatingInstructionsAuthoredPanelPresenter';
        this.root.userData.jamosXRSemanticRole = 'operating-instructions-authored-overlay';
        this.root.userData.jamosXRStageAnchored = true;
        this.root.userData.jamosXRHeadLocked = false;
        this.root.userData.jamosXRNoCameraParent = true;
        this.root.userData.jamosXRDirectOverlaySlotChild = true;
        this.root.userData.jamosXRNoGeneratedPanelFallback = true;
        this.root.userData.jamosXRUpdatePolicy = 'event-driven-finite-manual-row-conveyor-typing-aqua-entry-exit-and-mode-scale';
        this.root.userData.jamosXROperatingInstructionsTextGlowPolicy = 'exact-glyph-geometry-single-static-additive-shell-global-glow-master-aware';
        this.root.userData.jamosXRScaleControlArchitecture = 'embedded-authored-maximize-and-return-default-visuals-with-exclusive-runtime-proxies';
        this.root.userData.jamosXRWrapperHierarchy = [
            this.root.name,
            this.placementRoot.name,
            this.animationRoot.name,
            this.modeScaleRoot.name,
            this.centeringRoot.name,
        ];
        this.placementRoot.userData.jamosXRTransformAuthority = 'overlay-slot-local-identity-plus-authored-frame-fit';
        this.animationRoot.userData.jamosXRTransformAuthority = 'XROperatingInstructionsAquaScaleAnimator-uniform-origin-scale-only';
        this.modeScaleRoot.userData.jamosXRTransformAuthority = 'xr-operating-instructions-mode-scale-1x-or-3x-entire-panel-hierarchy';
        this.centeringRoot.userData.jamosXRTransformAuthority = 'authored-outer-frame-local-center';
        this.centeringRoot.userData.jamosXRScaleInheritanceAuthority = 'authored-panel-title-generated-text-and-controls-inherit-mode-scale-root';
        markXRFrontStagePanelAuthority(this.root, 'operating-instructions-panel', 'authored-operating-instructions-direct-overlay-slot');
        this.root.add(this.placementRoot);
        this.placementRoot.add(this.animationRoot);
        this.animationRoot.add(this.modeScaleRoot);
        this.modeScaleRoot.add(this.centeringRoot);
        this.overlayPanelSlot.add(this.root);
        const requestFrame = (reason) => this.requestFrame(reason);
        this.coordinator = new XROperatingInstructionsTextSystem({
            typing: { typingDelayMs: 38, untypingDelayMs: 14 },
            renderer: {
                visibleRowCount: OPERATING_INSTRUCTIONS_VISIBLE_ROW_COUNT,
                textAboveLineFactor: OPERATING_INSTRUCTIONS_TEXT_ABOVE_LINE_FACTOR,
                bodyCapHeightMeters: 0.0155,
                secondaryCapHeightMeters: 0.0135,
                stepHeadingCapHeightMeters: 0.0165,
                sectionHeadingCapHeightMeters: 0.0175,
                glyphFrontClearanceMeters: 0.0015,
                glowEnabled: true,
                glowScale: OPERATING_INSTRUCTIONS_GLOW_SCALE,
                glowOpacity: OPERATING_INSTRUCTIONS_GLOW_OPACITY,
                glowIntensity: OPERATING_INSTRUCTIONS_GLOW_INTENSITY,
            },
            conveyor: {
                visibleRowCount: OPERATING_INSTRUCTIONS_VISIBLE_ROW_COUNT,
                growByRows: 2,
                aheadThresholdRows: 2,
                initialRepeatDelayMs: 180,
                repeatIntervalMs: 170,
                scrollDurationMs: 360,
                engageThreshold: 0.16,
                releaseThreshold: 0.08,
                debugVisuals: false,
            },
            rowCompletePauseMs: 260,
            requestFrame,
        });
        this.scaleAnimator = new XROperatingInstructionsAquaScaleAnimator(this.animationRoot, {
            openDurationMs: 560,
            closeDurationMs: 480,
            closedScale: 0.001,
            openOvershootScale: 1.075,
            openSettleScale: 0.985,
            closeAnticipationScale: 1.075,
            requestFrame,
        });
        this.modeScaleRoot.scale.setScalar(DEFAULT_SCALE_MULTIPLIER);
        this.reapplyPlacement();
    }
    reapplyPlacement() {
        this.root.position.set(0, 0, 0);
        this.root.quaternion.identity();
        this.root.scale.set(1, 1, 1);
        this.placementRoot.position.set(0, 0, 0);
        this.placementRoot.quaternion.identity();
        this.placementRoot.scale.set(1, 1, 1);
        this.root.userData.jamosXRLayoutSlot = this.overlayPanelSlot.name || 'XROverlayPanelSlot';
        this.root.userData.jamosXRLayoutPoseSpace = 'direct-parent-local-identity';
    }
    requestOpen(reason = 'operating-instructions-toggle-open') {
        if (this.lifecycleState === 'disposed')
            return Promise.resolve(false);
        if (this.openWanted && this.lifecycleState === 'open' && this.instance)
            return Promise.resolve(true);
        if (this.openWanted
            && (this.lifecycleState === 'loading' || this.lifecycleState === 'preparing' || this.lifecycleState === 'opening')
            && this.openPromise) {
            return this.openPromise;
        }
        this.openWanted = true;
        this.openCount += 1;
        this.lastReason = reason;
        const revision = ++this.requestRevision;
        this.reapplyPlacement();
        this.scaleAnimator.cancel(`${reason}:open-replaces-close-animation`);
        this.coordinator.close(`${reason}:open-reset`);
        const pending = this.openInternal(revision, reason);
        this.openPromise = pending;
        void pending.finally(() => {
            if (this.openPromise === pending)
                this.openPromise = null;
        });
        return pending;
    }
    requestClose(reason = 'operating-instructions-toggle-close') {
        if (this.lifecycleState === 'disposed')
            return Promise.resolve();
        if (!this.openWanted && this.closePromise)
            return this.closePromise;
        if (!this.openWanted && !this.instance)
            return Promise.resolve();
        this.openWanted = false;
        this.closeCount += 1;
        this.lastReason = reason;
        const revision = ++this.requestRevision;
        this.scaleAnimator.cancel(`${reason}:close-replaces-open-animation`);
        const pending = this.closeInternal(revision, reason);
        this.closePromise = pending;
        void pending.finally(() => {
            if (this.closePromise === pending)
                this.closePromise = null;
        });
        return pending;
    }
    update(nowMs) {
        if (this.lifecycleState === 'disposed')
            return false;
        const runtimeNow = nowMs ?? (typeof performance !== 'undefined' ? performance.now() : Date.now());
        const entryExitChanged = this.scaleAnimator.update(runtimeNow);
        const modeScaleChanged = this.updateModeScale(runtimeNow);
        const textActive = this.coordinator.update(runtimeNow);
        const active = this.hasActiveFrameWork();
        if (active)
            this.requestFrame('operating-instructions-presenter-active-frame-work');
        return entryExitChanged || modeScaleChanged || textActive || active;
    }
    hasActiveFrameWork() {
        return this.scaleAnimator.hasActiveFrameWork()
            || this.coordinator.hasActiveFrameWork()
            || this.scaleTransition !== null;
    }
    hasActiveRowScrollWork() {
        const scrolling = this.coordinator.getReport().scrolling;
        return this.lifecycleState === 'open' && scrolling.isAnimating;
    }
    getInteractiveRoots() {
        if (!this.isControlInteractionActive())
            return [];
        const controls = this.controls;
        if (!controls)
            return [];
        return [controls.close.proxy, controls.maximize.proxy, controls.returnDefault.proxy]
            .filter((proxy) => proxy.visible && !proxy.userData.ignoreXRRaycast);
    }
    getScaleMode() {
        return this.scaleMode;
    }
    setScaleMode(mode, animate = true, reason = 'operating-instructions-scale-mode-api') {
        if (this.lifecycleState === 'disposed')
            return false;
        if (!this.instance || !animate || !this.isControlInteractionActive()) {
            if (this.scaleTransition?.targetMode === mode || (!this.scaleTransition && this.scaleMode === mode))
                return false;
            this.applyScaleModeImmediate(mode, `${reason}:immediate`);
            return true;
        }
        return this.requestScaleMode(mode, reason);
    }
    claimDirectionalInput(controllers, nowMs) {
        if (this.lifecycleState !== 'open' || !this.openWanted) {
            return { kind: 'passed', reason: 'operating-instructions-not-open', sourceId: 'none' };
        }
        let neutralResult = {
            kind: 'passed',
            reason: 'no-connected-controller',
            sourceId: 'none',
        };
        for (let index = 0; index < controllers.length; index += 1) {
            const controller = controllers[index];
            if (!controller?.connected)
                continue;
            const axisY = Number.isFinite(Number(controller.rawThumbstickY))
                ? Number(controller.rawThumbstickY)
                : Number(controller.thumbstickY) || 0;
            const sourceId = controllerSourceId(controller, index);
            const targetId = controller.lastTargetId ?? controller.currentTargetId ?? null;
            const result = this.coordinator.applyManualAxis(sourceId, axisY, nowMs, targetId);
            if (result.kind !== 'passed')
                return result;
            neutralResult = result;
        }
        return neutralResult;
    }
    dispose(reason = 'operating-instructions-presenter-dispose') {
        if (this.lifecycleState === 'disposed')
            return;
        this.openWanted = false;
        this.requestRevision += 1;
        this.scaleTransition = null;
        this.scaleAnimator.dispose();
        this.coordinator.dispose();
        this.teardownAuthoredControls(`${reason}:controls`);
        const instance = this.instance;
        this.instance = null;
        if (instance) {
            instance.removeFromParent();
            sharedJamOSXRAssetRegistry.setDormancy(instance, 'disposed', reason);
            sharedJamOSXRAssetRegistry.releaseInstance(instance);
        }
        this.clearAuthoredReferences();
        this.root.visible = false;
        this.overlayPanelSlot.remove(this.root);
        this.lifecycleState = 'disposed';
        this.lastReason = reason;
    }
    getReport() {
        return {
            owner: 'XROperatingInstructionsAuthoredPanelPresenter',
            assetId: ASSET_ID,
            overlayAnchor: this.overlayPanelSlot.name || null,
            directOverlaySlotChild: this.root.parent === this.overlayPanelSlot,
            rootVisible: this.root.visible,
            instanceMounted: !!this.instance,
            textPanelBound: !!this.textPanel,
            controlsInstalled: !!this.controls,
            targetsAttached: this.targetsAttached,
            interactiveRootCount: this.getInteractiveRoots().length,
            closeControlVisible: !!this.controls?.close.visualRoot.visible,
            maximizeControlVisible: !!this.controls?.maximize.visualRoot.visible,
            returnDefaultControlVisible: !!this.controls?.returnDefault.visualRoot.visible,
            scaleMode: this.scaleMode,
            scalePhase: this.scalePhase,
            scaleMultiplier: this.modeScaleRoot.scale.x,
            scaleTransition: this.scaleTransition
                ? {
                    from: this.scaleTransition.from,
                    to: this.scaleTransition.to,
                    targetMode: this.scaleTransition.targetMode,
                    durationMs: this.scaleTransition.durationMs,
                    reason: this.scaleTransition.reason,
                }
                : null,
            openWanted: this.openWanted,
            lifecycleState: this.lifecycleState,
            requestRevision: this.requestRevision,
            openCount: this.openCount,
            closeCount: this.closeCount,
            scaleModeChangeCount: this.scaleModeChangeCount,
            staleLoadCount: this.staleLoadCount,
            fittedScale: this.fittedScale,
            titleCorrectionScale: this.titleCorrectionScale,
            titleBottomClearanceMeters: this.titleBottomClearanceMeters,
            titleFrontClearanceMeters: this.titleFrontClearanceMeters,
            frameBounds: this.frameBounds,
            lastReason: this.lastReason,
            aquaScale: this.scaleAnimator.getReport(),
            textSystem: this.coordinator.getReport(),
            frontStageDepthInvariant: getXRFrontStageDepthTestInvariantReport(this.instance),
            wrapperHierarchy: [
                this.root.name,
                this.placementRoot.name,
                this.animationRoot.name,
                this.modeScaleRoot.name,
                this.centeringRoot.name,
            ],
            updatePolicy: 'event-driven-finite-manual-row-conveyor-typing-aqua-origin-scale-and-mode-scale',
            disposePolicy: 'detach-controls-text-untypes-close-scale-scales-to-origin-then-scene-instance-and-proxies-release',
        };
    }
    async openInternal(revision, reason) {
        const mounted = await this.ensureMountedAndPrepared(revision, reason);
        if (!mounted || !this.isCurrentOpenRequest(revision))
            return false;
        const instance = this.instance;
        if (!instance)
            return false;
        this.root.visible = true;
        instance.visible = true;
        sharedJamOSXRAssetRegistry.setDormancy(instance, 'visible-idle', reason);
        this.lifecycleState = 'opening';
        this.syncControlVisibility(`${reason}:opening-controls-disabled`);
        const animationCompleted = await this.scaleAnimator.startOpen(`${reason}:aqua-open`);
        if (!animationCompleted || !this.isCurrentOpenRequest(revision))
            return false;
        this.lifecycleState = 'open';
        this.attachControlTargets();
        const textStarted = this.coordinator.open({ reason: `${reason}:typing-start` });
        if (!textStarted) {
            this.detachControlTargets();
            this.lifecycleState = 'failed';
            this.lastReason = `${reason}:text-start-failed`;
            return false;
        }
        this.lastReason = `${reason}:aqua-open-complete-controls-active-typing-started`;
        this.requestFrame('operating-instructions-open-complete');
        return true;
    }
    async closeInternal(revision, reason) {
        const instance = this.instance;
        if (!instance) {
            this.root.visible = false;
            if (this.lifecycleState !== 'failed')
                this.lifecycleState = 'unloaded';
            return;
        }
        this.detachControlTargets();
        this.settleScaleTransitionForClose(`${reason}:settle-mode-scale`);
        this.lifecycleState = 'closing-untyping';
        await this.coordinator.requestUntypeForClose(`${reason}:untyping`);
        if (!this.isCurrentCloseRequest(revision))
            return;
        this.lifecycleState = 'closing-scale';
        const animationCompleted = await this.scaleAnimator.startClose(`${reason}:aqua-close`);
        if (!animationCompleted || !this.isCurrentCloseRequest(revision))
            return;
        this.releaseMountedInstance(`${reason}:origin-scale-complete`);
        this.root.visible = false;
        this.lifecycleState = 'unloaded';
        this.lastReason = `${reason}:untyped-scaled-to-origin-released`;
        this.requestFrame('operating-instructions-close-complete');
    }
    async ensureMountedAndPrepared(revision, reason) {
        if (this.instance && this.textPanel && this.innerFrame && this.outerFrame && this.controls)
            return true;
        this.lifecycleState = 'loading';
        const prototype = await sharedJamOSXRAssetRegistry.ensure(ASSET_ID);
        if (!this.isCurrentOpenRequest(revision)) {
            this.staleLoadCount += 1;
            this.lastReason = `${reason}:stale-load-discarded`;
            return false;
        }
        if (!prototype) {
            this.lifecycleState = 'failed';
            this.lastReason = `${reason}:asset-load-failed-no-generated-fallback`;
            return false;
        }
        const instance = sharedJamOSXRAssetRegistry.createInstance(ASSET_ID, {
            name: 'XROperatingInstructionsAuthoredPanelInstance',
            renderOrder: 142,
        });
        if (!instance) {
            this.lifecycleState = 'failed';
            this.lastReason = `${reason}:instance-create-failed`;
            return false;
        }
        if (!this.isCurrentOpenRequest(revision)) {
            this.staleLoadCount += 1;
            sharedJamOSXRAssetRegistry.releaseInstance(instance);
            this.lastReason = `${reason}:stale-instance-discarded`;
            return false;
        }
        enforceXRFrontStageDepthTestInvariant(instance, 'operating-instructions-panel', `${reason}:authored-instance-mounted`);
        this.centeringRoot.add(instance);
        this.instance = instance;
        if (!this.normalizeAuthoredInstance(instance)) {
            this.releaseMountedInstance(`${reason}:required-authored-elements-missing`);
            this.lifecycleState = 'failed';
            this.lastReason = `${reason}:required-authored-frame-title-text-or-controls-missing`;
            return false;
        }
        // Text metrics are always generated at the authored 1x scale. The complete
        // authored hierarchy is then enlarged by modeScaleRoot without rebuilding
        // glyphs or individually rescaling title/body content.
        const requestedMode = this.scaleMode;
        this.scaleAnimator.snapOpen(`${reason}:prepare-authored-scale-reference`);
        this.modeScaleRoot.scale.setScalar(DEFAULT_SCALE_MULTIPLIER);
        instance.updateWorldMatrix(true, true);
        this.lifecycleState = 'preparing';
        try {
            this.coordinator.bind({
                textPanel: this.textPanel,
            });
            const prepared = await this.coordinator.prepare(this.options.getDocument());
            if (!prepared || !this.isCurrentOpenRequest(revision)) {
                if (!this.isCurrentOpenRequest(revision))
                    this.staleLoadCount += 1;
                this.releaseMountedInstance(`${reason}:prepare-rejected-or-stale`);
                return false;
            }
        }
        catch (error) {
            this.releaseMountedInstance(`${reason}:prepare-error`);
            this.lifecycleState = 'failed';
            this.lastReason = `${reason}:prepare-error:${error instanceof Error ? error.message : String(error)}`;
            return false;
        }
        finally {
            this.applyScaleModeImmediate(requestedMode, `${reason}:restore-requested-mode-after-prepare`);
            this.scaleAnimator.snapClosed(`${reason}:prepare-complete-origin`);
        }
        markXRFrontStagePanelAuthority(instance, 'operating-instructions-panel', 'authored-operating-instructions-instance-mounted');
        instance.visible = true;
        this.root.visible = true;
        sharedJamOSXRAssetRegistry.setDormancy(instance, 'visible-idle', reason);
        this.lastReason = `${reason}:mounted-prepared-awaiting-aqua-open`;
        return true;
    }
    releaseMountedInstance(reason) {
        const instance = this.instance;
        if (!instance)
            return;
        this.teardownAuthoredControls(`${reason}:control-teardown`);
        this.coordinator.unbind(reason);
        this.instance = null;
        instance.visible = false;
        instance.removeFromParent();
        sharedJamOSXRAssetRegistry.setDormancy(instance, 'disposed', reason);
        sharedJamOSXRAssetRegistry.releaseInstance(instance);
        this.clearAuthoredReferences();
    }
    clearAuthoredReferences() {
        this.textPanel = null;
        this.innerFrame = null;
        this.outerFrame = null;
    }
    isCurrentOpenRequest(revision) {
        return this.openWanted && revision === this.requestRevision && this.lifecycleState !== 'disposed';
    }
    isCurrentCloseRequest(revision) {
        return !this.openWanted && revision === this.requestRevision && this.lifecycleState !== 'disposed';
    }
    requestFrame(reason) {
        this.options.onFrameWorkRequest?.(reason);
    }
    normalizeAuthoredInstance(instance) {
        instance.position.set(0, 0, 0);
        instance.quaternion.identity();
        instance.scale.set(1, 1, 1);
        const textPanel = findNamed(instance, 'text_panel');
        const outerFrame = findNamed(instance, 'outer_frame');
        const innerFrame = findNamed(instance, 'inner_frame');
        const titleRoot = findNamed(instance, 'XR_Operating_Instructions_titletext')
            ?? findNamed(instance, 'XR Operating Instructions Text');
        const closeRoot = findNamed(instance, CLOSE_ROOT_NAME);
        const maximizeRoot = findNamed(instance, MAXIMIZE_ROOT_NAME);
        const returnDefaultRoot = findNamed(instance, RETURN_DEFAULT_ROOT_NAME);
        if (!textPanel
            || !outerFrame
            || !innerFrame
            || !titleRoot
            || !closeRoot
            || !maximizeRoot
            || !returnDefaultRoot) {
            return false;
        }
        const outerBounds = boundsRelativeTo(outerFrame, instance);
        const innerBounds = boundsRelativeTo(innerFrame, instance);
        const titleBounds = boundsRelativeTo(titleRoot, instance);
        if (!outerBounds || !innerBounds || !titleBounds)
            return false;
        const outerSize = outerBounds.getSize(new THREE.Vector3());
        const outerCenter = outerBounds.getCenter(new THREE.Vector3());
        const titleSize = titleBounds.getSize(new THREE.Vector3());
        const titleCenter = titleBounds.getCenter(new THREE.Vector3());
        if (outerSize.x <= 0 || outerSize.y <= 0 || titleSize.x <= 0 || titleSize.y <= 0)
            return false;
        const titleTargetWidth = outerSize.x * TITLE_WIDTH_RATIO;
        const titleTargetHeight = outerSize.y * TITLE_HEIGHT_RATIO;
        const titleScale = Math.min(titleTargetWidth / titleSize.x, titleTargetHeight / titleSize.y);
        this.titleCorrectionScale = titleScale;
        titleRoot.scale.multiplyScalar(titleScale);
        const correctedTitleHalfHeight = titleSize.y * titleScale * 0.5;
        const titlePanelGap = outerSize.y * TITLE_PANEL_GAP_RATIO;
        const correctedTitleCenterY = outerBounds.max.y + titlePanelGap + correctedTitleHalfHeight;
        titleRoot.position.x += outerCenter.x - titleCenter.x * titleScale;
        titleRoot.position.y += correctedTitleCenterY - titleCenter.y * titleScale;
        titleRoot.position.z += outerBounds.max.z + TITLE_FRONT_EPSILON - titleBounds.min.z * titleScale;
        const fit = Math.min(TARGET_WIDTH_METERS / outerSize.x, TARGET_HEIGHT_METERS / outerSize.y);
        this.fittedScale = fit;
        this.titleBottomClearanceMeters = titlePanelGap * fit;
        this.titleFrontClearanceMeters = TITLE_FRONT_EPSILON * fit;
        instance.scale.setScalar(fit);
        instance.position.set(-outerCenter.x * fit, -outerCenter.y * fit, -outerCenter.z * fit);
        instance.updateMatrixWorld(true);
        instance.traverse((node) => {
            node.userData.jamosXRNoRaycastTarget = true;
            node.userData.jamosXRExcludeFromInteractionTargets = true;
            node.userData.jamosXRModeScaleRoot = this.modeScaleRoot.name;
            node.userData.jamosXRScaleInheritanceAuthority = 'authored-instance-descendant-of-mode-scale-root';
            const mesh = node;
            if (!mesh.isMesh)
                return;
            mesh.castShadow = false;
            mesh.receiveShadow = false;
            mesh.renderOrder = Math.max(mesh.renderOrder, 142);
        });
        this.textPanel = textPanel;
        this.outerFrame = outerFrame;
        this.innerFrame = innerFrame;
        this.frameBounds = {
            min: outerBounds.min.toArray(),
            max: outerBounds.max.toArray(),
            size: outerSize.toArray(),
            center: outerCenter.toArray(),
        };
        this.root.userData.jamosXRAuthoredPanelFit = {
            targetWidthMeters: TARGET_WIDTH_METERS,
            targetHeightMeters: TARGET_HEIGHT_METERS,
            fittedScale: fit,
            titleScale,
            titlePlacement: 'above-outer-frame-with-fixed-bottom-and-front-clearance',
            titleBottomClearanceMeters: this.titleBottomClearanceMeters,
            titleFrontClearanceMeters: this.titleFrontClearanceMeters,
            authority: 'outer-frame-fit-plus-title-authoring-unit-normalization-once',
        };
        return this.installAuthoredControls({
            closeRoot,
            maximizeRoot,
            returnDefaultRoot,
        });
    }
    installAuthoredControls(input) {
        this.teardownAuthoredControls('install-replaces-existing-controls');
        const closeProxy = this.createControlProxy(input.closeRoot, 'XROperatingInstructionsCloseProxy', 1.34, 0.05);
        const maximizeProxy = this.createControlProxy(input.maximizeRoot, 'XROperatingInstructionsMaximizeProxy', 1.22, 0.05);
        const returnDefaultProxy = this.createControlProxy(input.returnDefaultRoot, 'XROperatingInstructionsReturnDefaultProxy', 1.22, 0.05);
        if (!closeProxy || !maximizeProxy || !returnDefaultProxy) {
            for (const proxy of [closeProxy, maximizeProxy, returnDefaultProxy]) {
                if (!proxy)
                    continue;
                proxy.removeFromParent();
                proxy.geometry.dispose();
            }
            return false;
        }
        const closeTarget = {
            id: 'xr-operating-instructions-close',
            kind: 'xr-operating-instructions-close-control',
            object: closeProxy,
            root: input.closeRoot,
            layer: 'XR_UI_TARGETS',
            priority: 960,
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
            hoverTarget: {
                id: 'xr-operating-instructions-close',
                type: 'button',
                source: input.closeRoot.name,
            },
            hoverVisual: createOperatingInstructionsButtonGlow('close', input.closeRoot),
            activate: () => {
                this.options.onRequestClose('operating-instructions-authored-close-button-trigger');
            },
            onHoverChange: (hovered) => {
                closeProxy.userData.jamosXRHovered = !!hovered;
            },
            onPressChange: (pressed) => {
                closeProxy.userData.jamosXRPressed = !!pressed;
            },
            getRaycastObjects: () => this.isControlInteractionActive()
                && closeProxy.visible
                && !closeProxy.userData.ignoreXRRaycast
                ? [closeProxy]
                : [],
        };
        const maximizeTarget = {
            id: 'xr-operating-instructions-maximize',
            kind: 'xr-operating-instructions-maximize-control',
            object: maximizeProxy,
            root: input.maximizeRoot,
            layer: 'XR_UI_TARGETS',
            priority: 950,
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
            hoverTarget: {
                id: 'xr-operating-instructions-maximize',
                type: 'button',
                source: input.maximizeRoot.name,
            },
            hoverVisual: createOperatingInstructionsButtonGlow('maximize', input.maximizeRoot),
            activate: () => {
                this.requestScaleMode('maximized', 'operating-instructions-maximize-trigger');
            },
            onHoverChange: (hovered) => {
                maximizeProxy.userData.jamosXRHovered = !!hovered;
            },
            onPressChange: (pressed) => {
                maximizeProxy.userData.jamosXRPressed = !!pressed;
            },
            getRaycastObjects: () => this.isControlInteractionActive()
                && maximizeProxy.visible
                && !maximizeProxy.userData.ignoreXRRaycast
                ? [maximizeProxy]
                : [],
        };
        const returnDefaultTarget = {
            id: 'xr-operating-instructions-return-default',
            kind: 'xr-operating-instructions-return-default-control',
            object: returnDefaultProxy,
            root: input.returnDefaultRoot,
            layer: 'XR_UI_TARGETS',
            priority: 950,
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
            hoverTarget: {
                id: 'xr-operating-instructions-return-default',
                type: 'button',
                source: input.returnDefaultRoot.name,
            },
            hoverVisual: createOperatingInstructionsButtonGlow('return-default', input.returnDefaultRoot),
            activate: () => {
                this.requestScaleMode('default', 'operating-instructions-return-default-trigger');
            },
            onHoverChange: (hovered) => {
                returnDefaultProxy.userData.jamosXRHovered = !!hovered;
            },
            onPressChange: (pressed) => {
                returnDefaultProxy.userData.jamosXRPressed = !!pressed;
            },
            getRaycastObjects: () => this.isControlInteractionActive()
                && returnDefaultProxy.visible
                && !returnDefaultProxy.userData.ignoreXRRaycast
                ? [returnDefaultProxy]
                : [],
        };
        this.controls = {
            close: {
                visualRoot: input.closeRoot,
                proxy: closeProxy,
                target: closeTarget,
            },
            maximize: {
                visualRoot: input.maximizeRoot,
                proxy: maximizeProxy,
                target: maximizeTarget,
            },
            returnDefault: {
                visualRoot: input.returnDefaultRoot,
                proxy: returnDefaultProxy,
                target: returnDefaultTarget,
            },
        };
        this.applyScaleModeImmediate(this.scaleMode, 'authored-controls-installed');
        return true;
    }
    createControlProxy(visualRoot, name, expansion, minimumPhysicalSizeMeters) {
        const bounds = boundsRelativeTo(visualRoot, this.centeringRoot);
        if (!bounds)
            return null;
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        size.x = Math.max(minimumPhysicalSizeMeters, size.x * expansion);
        size.y = Math.max(minimumPhysicalSizeMeters, size.y * expansion);
        size.z = Math.max(0.018, size.z * 1.8);
        const proxy = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), getSharedXRInvisibleInteractionMaterial());
        proxy.name = name;
        proxy.position.copy(center);
        proxy.visible = false;
        proxy.userData.jamosXRHitProxy = true;
        proxy.userData.jamosXRPrimitiveProxy = true;
        proxy.userData.jamosXRHoverGlowExclude = true;
        proxy.userData.jamosXRHoverGlowHelperPanelsAllowed = false;
        proxy.userData.jamosXRPrimitiveProxyGroup = 'operating-instructions-authored-controls';
        proxy.userData.jamosXRSemanticRole = name;
        proxy.userData.jamosXRVisualOwner = 'XROperatingInstructionsAuthoredPanelPresenter';
        proxy.userData.jamosXRModeScaleRoot = this.modeScaleRoot.name;
        proxy.userData.jamosXRScaleInheritanceAuthority = 'centering-root-descendant-of-mode-scale-root';
        proxy.userData.jamosXRInputActive = false;
        proxy.userData.ignoreXRRaycast = true;
        this.centeringRoot.add(proxy);
        return proxy;
    }
    attachControlTargets() {
        if (this.targetsAttached || !this.controls)
            return;
        batchXRInteractionTargetMutation('xr-operating-instructions-target-attach', () => {
            attachXRInteractionTarget(this.controls.close.proxy, this.controls.close.target);
            attachXRInteractionTarget(this.controls.maximize.proxy, this.controls.maximize.target);
            attachXRInteractionTarget(this.controls.returnDefault.proxy, this.controls.returnDefault.target);
        });
        this.targetsAttached = true;
        this.syncControlVisibility('targets-attached');
    }
    detachControlTargets() {
        if (!this.targetsAttached || !this.controls)
            return;
        batchXRInteractionTargetMutation('xr-operating-instructions-target-detach', () => {
            detachXRInteractionTarget(this.controls.close.proxy);
            detachXRInteractionTarget(this.controls.maximize.proxy);
            detachXRInteractionTarget(this.controls.returnDefault.proxy);
        });
        this.targetsAttached = false;
        this.syncControlVisibility('targets-detached');
    }
    teardownAuthoredControls(reason) {
        this.detachControlTargets();
        const controls = this.controls;
        if (!controls)
            return;
        for (const binding of [controls.close, controls.maximize, controls.returnDefault]) {
            binding.proxy.removeFromParent();
            binding.proxy.geometry.dispose();
        }
        this.controls = null;
        this.targetsAttached = false;
        this.root.userData.jamosXROperatingInstructionsControlTeardownReason = reason;
    }
    isControlInteractionActive() {
        return this.lifecycleState === 'open'
            && this.openWanted
            && this.root.visible
            && !!this.instance
            && this.targetsAttached;
    }
    requestScaleMode(mode, reason) {
        if (!this.isControlInteractionActive())
            return false;
        if (this.scaleTransition)
            return false;
        if (mode === this.scaleMode)
            return false;
        const targetScale = mode === 'maximized'
            ? MAXIMIZED_SCALE_MULTIPLIER
            : DEFAULT_SCALE_MULTIPLIER;
        const currentScale = Math.max(0.0001, Number(this.modeScaleRoot.scale.x) || DEFAULT_SCALE_MULTIPLIER);
        const distance = Math.abs(targetScale - currentScale);
        if (distance <= SCALE_SETTLE_EPSILON) {
            this.applyScaleModeImmediate(mode, `${reason}:already-at-target`);
            return true;
        }
        this.scalePhase = mode === 'maximized' ? 'maximizing' : 'restoring-default';
        this.scaleTransition = {
            from: currentScale,
            to: targetScale,
            startedAtMs: typeof performance !== 'undefined' ? performance.now() : Date.now(),
            durationMs: SCALE_TRANSITION_DURATION_MS
                * distance
                / (MAXIMIZED_SCALE_MULTIPLIER - DEFAULT_SCALE_MULTIPLIER),
            targetMode: mode,
            reason,
        };
        this.root.userData.jamosXRScaleTransition = {
            from: this.scaleMode,
            to: mode,
            phase: this.scalePhase,
            reason,
        };
        this.syncControlVisibility(`${reason}:transition-start`);
        if (this.instance)
            sharedJamOSXRAssetRegistry.setDormancy(this.instance, 'animating', reason);
        this.requestFrame('operating-instructions-mode-scale-start');
        this.lastReason = `${reason}:mode-scale-transition-started`;
        return true;
    }
    updateModeScale(nowMs) {
        const transition = this.scaleTransition;
        if (!transition)
            return false;
        const linear = THREE.MathUtils.clamp((nowMs - transition.startedAtMs) / Math.max(1, transition.durationMs), 0, 1);
        const scale = THREE.MathUtils.lerp(transition.from, transition.to, easeInOutCubic(linear));
        this.modeScaleRoot.scale.setScalar(scale);
        this.modeScaleRoot.updateMatrixWorld(true);
        if (linear < 1 - SCALE_SETTLE_EPSILON) {
            this.requestFrame('operating-instructions-mode-scale-active');
            return true;
        }
        const completedMode = transition.targetMode;
        this.scaleTransition = null;
        this.scaleMode = completedMode;
        this.scalePhase = completedMode === 'maximized' ? 'maximized-idle' : 'default-idle';
        this.modeScaleRoot.scale.setScalar(completedMode === 'maximized'
            ? MAXIMIZED_SCALE_MULTIPLIER
            : DEFAULT_SCALE_MULTIPLIER);
        this.modeScaleRoot.updateMatrixWorld(true);
        this.scaleModeChangeCount += 1;
        this.root.userData.jamosXRScaleTransition = null;
        this.syncControlVisibility('operating-instructions-mode-scale-complete');
        if (this.instance) {
            sharedJamOSXRAssetRegistry.setDormancy(this.instance, 'visible-idle', 'operating-instructions-mode-scale-complete');
        }
        this.lastReason = `operating-instructions-${completedMode}-mode-scale-complete`;
        return true;
    }
    applyScaleModeImmediate(mode, reason) {
        this.scaleTransition = null;
        this.scaleMode = mode;
        this.scalePhase = mode === 'maximized' ? 'maximized-idle' : 'default-idle';
        this.modeScaleRoot.scale.setScalar(mode === 'maximized'
            ? MAXIMIZED_SCALE_MULTIPLIER
            : DEFAULT_SCALE_MULTIPLIER);
        this.modeScaleRoot.updateMatrixWorld(true);
        this.root.userData.jamosXRScaleTransition = null;
        this.syncControlVisibility(reason);
        this.lastReason = reason;
    }
    settleScaleTransitionForClose(reason) {
        const targetMode = this.scaleTransition?.targetMode ?? this.scaleMode;
        this.applyScaleModeImmediate(targetMode, reason);
    }
    setProxyInteractive(proxy, interactive, reason) {
        const changed = proxy.visible !== interactive
            || proxy.userData.jamosXRInputActive !== interactive
            || proxy.userData.ignoreXRRaycast === interactive;
        proxy.visible = interactive;
        proxy.userData.jamosXRInputActive = interactive;
        proxy.userData.ignoreXRRaycast = !interactive;
        if (!interactive) {
            proxy.userData.jamosXRHovered = false;
            proxy.userData.jamosXRPressed = false;
        }
        if (changed)
            notifyXRInteractionTargetStateChanged(proxy, reason);
    }
    syncControlVisibility(reason) {
        const controls = this.controls;
        if (!controls)
            return;
        const interactionActive = this.isControlInteractionActive();
        const scaleIdle = this.scalePhase === 'default-idle' || this.scalePhase === 'maximized-idle';
        const showMaximize = scaleIdle && this.scaleMode === 'default';
        const showReturnDefault = scaleIdle && this.scaleMode === 'maximized';
        controls.close.visualRoot.visible = true;
        controls.maximize.visualRoot.visible = showMaximize;
        controls.returnDefault.visualRoot.visible = showReturnDefault;
        this.setProxyInteractive(controls.close.proxy, interactionActive, `${reason}:close`);
        this.setProxyInteractive(controls.maximize.proxy, interactionActive && showMaximize, `${reason}:maximize`);
        this.setProxyInteractive(controls.returnDefault.proxy, interactionActive && showReturnDefault, `${reason}:return-default`);
    }
}
