import * as THREE from 'three';
import { attachXRInteractionTarget, detachXRInteractionTarget } from '../../XRInteractionTargets.js';
import { sharedJamOSXRAssetRegistry } from '../assets/JamOSXRAssetRegistry.js';
import { sharedXRAuthoredMeshCounterpartRegistry } from '../assets/XRAuthoredMeshCounterpartRegistry.js';
import { markXRFrontStagePanelAuthority } from '../surfaces/XRFrontStagePanelAuthority.js';
import { createXRBakedUIRootOpacityController, getSharedXRInvisibleInteractionMaterial, setXRBakedUIRootOpacity, } from '../assets/JamOSXRBakedUILuminanceAuthority.js';
import { XRSystemOverviewEmbeddedDigitalRipple } from '../effects/XRSystemOverviewEmbeddedDigitalRipple.js';
const ASSET_ID = 'xr-system-overview-flat-components';
const THREE_D_ASSET_ID = 'xr-system-overview-3d-visualizations';
const AUTHORED_PANEL_ROOT = 'XR system overview panel';
const AUTHORED_CLOSE_ROOT = '07_TopRightCloseButton_ComponentRoot';
const AUTHORED_FLAT_STORAGE_ROOT = 'flat storage icons';
const AUTHORED_3D_ROOT = 'XR system overview storage visualizations';
const DEFAULT_TARGET_WIDTH_METERS = 1.46;
const DEFAULT_TARGET_HEIGHT_METERS = 0.90;
const DEFAULT_EMERGENCE_DURATION_SECONDS = 0.85;
const POST_FLAT_RENDER_FRAME_GATE = 1;
const FLAT_STORAGE_FADE_START_PROGRESS = 0.04;
const FLAT_STORAGE_FADE_END_PROGRESS = 0.72;
function normalizedName(value) {
    return String(value ?? '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
}
function findExactNamedNode(root, expectedName) {
    const expected = normalizedName(expectedName);
    let match = null;
    root.traverse((node) => {
        if (!match && normalizedName(node.name) === expected)
            match = node;
    });
    return match;
}
function getBoundsRelativeTo(root, targetSpace) {
    root.updateWorldMatrix(true, true);
    targetSpace.updateWorldMatrix(true, false);
    const inverseTarget = new THREE.Matrix4().copy(targetSpace.matrixWorld).invert();
    const relativeMatrix = new THREE.Matrix4();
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
        relativeMatrix.multiplyMatrices(inverseTarget, mesh.matrixWorld);
        const box = source.clone().applyMatrix4(relativeMatrix);
        if (!hasBounds) {
            out.copy(box);
            hasBounds = true;
        }
        else {
            out.union(box);
        }
    });
    return hasBounds && !out.isEmpty() ? out : null;
}
function easeOutCubic(t) {
    const clamped = THREE.MathUtils.clamp(t, 0, 1);
    return 1 - Math.pow(1 - clamped, 3);
}
export class XRSystemOverviewAuthoredPresenter {
    root = new THREE.Group();
    placementRoot = new THREE.Group();
    centeringRoot = new THREE.Group();
    threeDEmergenceRoot = new THREE.Group();
    digitalRipple = new XRSystemOverviewEmbeddedDigitalRipple();
    isRequestCurrent;
    onClose;
    onFrameWorkStateChange;
    targetWidthMeters;
    targetHeightMeters;
    emergenceDurationSeconds;
    activeToken = null;
    instance = null;
    authoredPanelRoot = null;
    authoredCloseRoot = null;
    authoredFlatStorageRoot = null;
    flatStorageOpacityController = null;
    closeHitProxy = null;
    threeDInstance = null;
    authored3DRoot = null;
    disposed = false;
    loadState = 'unloaded';
    threeDLoadState = 'unloaded';
    threeDSequenceState = 'dormant';
    sequenceFrameGate = 0;
    emergenceElapsedSeconds = 0;
    emergenceStartOffsetZ = 0;
    submergenceElapsedSeconds = 0;
    submergenceDurationSeconds = 0;
    submergenceStartProgress = 0;
    submergenceReason = '';
    flatStorageOpacity = 1;
    frameWorkActive = false;
    loadAttempts = 0;
    threeDLoadAttempts = 0;
    acceptedOpenRequests = 0;
    staleCompletionsDiscarded = 0;
    staleThreeDCompletionsDiscarded = 0;
    threeDEmergenceCount = 0;
    threeDSubmergenceCount = 0;
    closeCount = 0;
    lastReason = 'constructed-dormant';
    rawBounds = null;
    threeDRawBounds = null;
    fittedScale = 1;
    constructor(options) {
        this.isRequestCurrent = options.isRequestCurrent;
        this.onClose = options.onClose;
        this.onFrameWorkStateChange = options.onFrameWorkStateChange ?? (() => { });
        this.targetWidthMeters = Math.max(0.1, options.targetWidthMeters ?? DEFAULT_TARGET_WIDTH_METERS);
        this.targetHeightMeters = Math.max(0.1, options.targetHeightMeters ?? DEFAULT_TARGET_HEIGHT_METERS);
        this.emergenceDurationSeconds = Math.max(0.05, options.emergenceDurationSeconds ?? DEFAULT_EMERGENCE_DURATION_SECONDS);
        this.root.name = 'XRSystemOverviewAuthoredRoot';
        this.placementRoot.name = 'XRSystemOverviewPlacementRoot';
        this.centeringRoot.name = 'XRSystemOverviewCenteringRoot';
        this.threeDEmergenceRoot.name = 'XRSystemOverview3DEmergenceRoot';
        this.root.visible = false;
        this.root.userData.jamosXRSemanticRole = 'system-overview';
        this.root.userData.jamosXRVisualOwner = 'XRSystemOverviewAuthoredPresenter';
        this.root.userData.jamosXRLogicOwner = 'XRSystemOverviewAuthoredPresenter';
        this.root.userData.jamosXRAssetId = ASSET_ID;
        this.root.userData.jamosXR3DAssetId = THREE_D_ASSET_ID;
        this.root.userData.jamosXRLoadAuthority = 'explicit-settings-card-request-token-only';
        this.root.userData.jamosXR3DLoadAuthority = 'flat-mounted-first-then-sequential-on-demand';
        this.root.userData.jamosXRNoHeadLock = true;
        this.root.userData.jamosXRNoGeneratedFallback = true;
        this.root.userData.jamosXR3DLayerActive = false;
        this.root.userData.jamosXRWrapperHierarchy = [this.root.name, this.placementRoot.name, this.centeringRoot.name];
        this.root.userData.jamosXR3DEmergenceWrapper = this.threeDEmergenceRoot.name;
        this.root.userData.jamosXR3DSubmergencePolicy = 'authored-X-only-exact-reverse-of-current-finite-emergence-clock';
        markXRFrontStagePanelAuthority(this.root, 'xr-system-overview-flat-panel', 'flat-authored-presenter-constructor');
        this.placementRoot.userData.jamosXRTransformAuthority = 'world-placement-orientation-and-width-height-fit';
        this.placementRoot.userData.jamosXRDepthNormalizationAllowed = false;
        this.centeringRoot.userData.jamosXRTransformAuthority = 'shared-authored-coordinate-space-and-flat-bounds-centering-only';
        this.threeDEmergenceRoot.userData.jamosXRTransformAuthority = 'finite-local-z-emergence-only';
        this.threeDEmergenceRoot.userData.jamosXRNoScaleOrRotationAnimation = true;
        this.threeDEmergenceRoot.visible = false;
        this.root.add(this.placementRoot);
        this.placementRoot.add(this.centeringRoot);
        this.centeringRoot.add(this.threeDEmergenceRoot);
        options.parent.add(this.root);
        this.reapplyPlacement();
    }
    async requestOpen(token) {
        if (this.disposed)
            return false;
        if (this.activeToken && this.activeToken.requestGeneration !== token.requestGeneration) {
            this.requestClose('request-superseded');
        }
        this.activeToken = token;
        this.lastReason = 'explicit-open-request-received';
        this.root.userData.jamosXRActiveRequestGeneration = token.requestGeneration;
        this.root.userData.jamosXRActiveSessionRevision = token.xrSessionRevision;
        this.root.userData.jamosXRActiveSettingsSectionRevision = token.settingsSectionRevision;
        if (!this.isTokenCurrent(token))
            return false;
        if (this.instance) {
            this.acceptedOpenRequests += 1;
            this.showLoadedInstance('cached-explicit-request');
            this.scheduleThreeDSequence(token, 'cached-flat-visible-before-3d-sequence');
            return true;
        }
        this.loadState = 'loading';
        this.loadAttempts += 1;
        const prototype = await sharedJamOSXRAssetRegistry.ensure(ASSET_ID);
        if (!this.isTokenCurrent(token)) {
            this.staleCompletionsDiscarded += 1;
            this.lastReason = 'stale-completion-discarded-after-asset-await';
            return false;
        }
        if (!prototype) {
            this.loadState = 'failed';
            this.lastReason = 'flat-authored-asset-load-failed-no-fallback';
            return false;
        }
        const instance = sharedJamOSXRAssetRegistry.createInstance(ASSET_ID, {
            name: 'XRSystemOverviewFlatComponentsInstance',
        });
        if (!instance) {
            this.loadState = 'failed';
            this.lastReason = 'flat-authored-instance-create-failed-no-fallback';
            return false;
        }
        if (!this.isTokenCurrent(token)) {
            this.staleCompletionsDiscarded += 1;
            sharedJamOSXRAssetRegistry.releaseInstance(instance);
            this.lastReason = 'stale-completion-discarded-before-mount';
            return false;
        }
        const panelRoot = findExactNamedNode(instance, AUTHORED_PANEL_ROOT);
        const closeRoot = findExactNamedNode(instance, AUTHORED_CLOSE_ROOT);
        const flatStorageRoot = findExactNamedNode(instance, AUTHORED_FLAT_STORAGE_ROOT);
        if (!panelRoot || !closeRoot) {
            sharedJamOSXRAssetRegistry.releaseInstance(instance);
            this.loadState = 'failed';
            this.lastReason = !panelRoot ? 'required-authored-panel-root-missing' : 'required-authored-close-root-missing';
            return false;
        }
        this.instance = instance;
        this.authoredPanelRoot = panelRoot;
        this.authoredCloseRoot = closeRoot;
        this.authoredFlatStorageRoot = flatStorageRoot;
        this.flatStorageOpacityController = createXRBakedUIRootOpacityController(flatStorageRoot);
        this.centeringRoot.add(instance);
        this.applyAuthoredBoundsFit();
        this.setFlatStorageOpacity(1, 'flat-storage-initialized-visible');
        this.installCloseHitProxy();
        if (!this.isTokenCurrent(token)) {
            this.staleCompletionsDiscarded += 1;
            this.unmountInstance('stale-completion-discarded-after-mount');
            return false;
        }
        this.loadState = 'loaded';
        this.acceptedOpenRequests += 1;
        sharedXRAuthoredMeshCounterpartRegistry.bindRoot('system-overview-flat-components', this.root, 'authored');
        this.showLoadedInstance('first-explicit-request-loaded');
        this.scheduleThreeDSequence(token, 'first-flat-visible-before-3d-sequence');
        return true;
    }
    update(deltaSeconds) {
        if (this.disposed || !this.activeToken || !this.isTokenCurrent(this.activeToken)) {
            this.digitalRipple.stop('no-current-system-overview-request');
            this.setFrameWorkActive(false, 'no-current-system-overview-request');
            return;
        }
        const dt = THREE.MathUtils.clamp(Number.isFinite(deltaSeconds) ? deltaSeconds : 0, 0, 0.1);
        if (this.threeDSequenceState === 'awaiting-flat-render') {
            if (this.sequenceFrameGate > 0) {
                this.sequenceFrameGate -= 1;
                return;
            }
            const token = this.activeToken;
            if (this.threeDInstance) {
                this.beginThreeDEmergence(token, 'cached-3d-after-flat-render-gate');
            }
            else {
                this.threeDSequenceState = 'loading';
                this.lastReason = 'flat-rendered-before-3d-load-start';
                this.setFrameWorkActive(false, '3d-asset-await-is-event-driven');
                void this.ensureThreeDLayer(token);
            }
            return;
        }
        if (this.threeDSequenceState === 'emerging') {
            this.emergenceElapsedSeconds = Math.min(this.emergenceDurationSeconds, this.emergenceElapsedSeconds + dt);
            const progress = this.emergenceDurationSeconds > 0
                ? this.emergenceElapsedSeconds / this.emergenceDurationSeconds
                : 1;
            const eased = easeOutCubic(progress);
            this.threeDEmergenceRoot.position.z = THREE.MathUtils.lerp(this.emergenceStartOffsetZ, 0, eased);
            const flatStorageFadeProgress = THREE.MathUtils.smoothstep(progress, FLAT_STORAGE_FADE_START_PROGRESS, FLAT_STORAGE_FADE_END_PROGRESS);
            this.setFlatStorageOpacity(1 - flatStorageFadeProgress, '3d-emergence-flat-storage-crossfade');
            this.root.userData.jamosXR3DEmergenceProgress = progress;
            this.root.userData.jamosXR3DEmergenceOffsetZ = this.threeDEmergenceRoot.position.z;
            this.root.userData.jamosXRFlatStorageFadeProgress = flatStorageFadeProgress;
            if (progress >= 1) {
                this.threeDEmergenceRoot.position.z = 0;
                this.threeDSequenceState = 'settled';
                this.root.userData.jamosXR3DEmergenceProgress = 1;
                this.root.userData.jamosXR3DEmergenceOffsetZ = 0;
                this.root.userData.jamosXRFlatStorageFadeProgress = 1;
                this.setFlatStorageOpacity(0, '3d-emergence-settled-flat-storage-hidden');
                const rippleStarted = this.digitalRipple.start('3d-emergence-complete');
                this.root.userData.jamosXRDigitalRippleActive = rippleStarted;
                this.lastReason = rippleStarted
                    ? '3d-emergence-settled-digital-ripple-active'
                    : '3d-emergence-settled-authored-position';
                sharedJamOSXRAssetRegistry.setDormancy(this.threeDInstance, rippleStarted ? 'animating' : 'visible-idle', this.lastReason);
                if (!rippleStarted)
                    this.setFrameWorkActive(false, '3d-emergence-finite-work-complete-no-ripple-target');
            }
            return;
        }
        if (this.threeDSequenceState === 'submerging') {
            this.submergenceElapsedSeconds = Math.min(this.submergenceDurationSeconds, this.submergenceElapsedSeconds + dt);
            const closeProgress = this.submergenceDurationSeconds > 0
                ? this.submergenceElapsedSeconds / this.submergenceDurationSeconds
                : 1;
            // Retrace the *actual current emergence clock* backwards rather than inventing
            // a second exit curve. This reproduces the same Z positions and flat-storage
            // crossfade states in exact reverse order, including partial-emergence closes.
            const reverseEmergenceProgress = this.submergenceStartProgress * (1 - closeProgress);
            const eased = easeOutCubic(reverseEmergenceProgress);
            this.threeDEmergenceRoot.position.z = THREE.MathUtils.lerp(this.emergenceStartOffsetZ, 0, eased);
            const flatStorageFadeProgress = THREE.MathUtils.smoothstep(reverseEmergenceProgress, FLAT_STORAGE_FADE_START_PROGRESS, FLAT_STORAGE_FADE_END_PROGRESS);
            this.setFlatStorageOpacity(1 - flatStorageFadeProgress, '3d-submergence-flat-storage-crossfade');
            this.root.userData.jamosXR3DSubmergenceProgress = closeProgress;
            this.root.userData.jamosXR3DSubmergenceReverseEmergenceProgress = reverseEmergenceProgress;
            this.root.userData.jamosXR3DEmergenceProgress = reverseEmergenceProgress;
            this.root.userData.jamosXR3DEmergenceOffsetZ = this.threeDEmergenceRoot.position.z;
            this.root.userData.jamosXRFlatStorageFadeProgress = flatStorageFadeProgress;
            if (closeProgress >= 1) {
                const completionReason = this.submergenceReason || 'authored-close-button-trigger';
                this.threeDEmergenceRoot.position.z = this.emergenceStartOffsetZ;
                this.setFlatStorageOpacity(1, '3d-submergence-complete-flat-storage-restored');
                this.root.userData.jamosXR3DSubmergenceProgress = 1;
                this.root.userData.jamosXR3DSubmergenceReverseEmergenceProgress = 0;
                this.root.userData.jamosXR3DEmergenceProgress = 0;
                this.root.userData.jamosXR3DEmergenceOffsetZ = this.emergenceStartOffsetZ;
                this.root.userData.jamosXRFlatStorageFadeProgress = 0;
                this.requestClose(`${completionReason}:submergence-complete`);
                this.onClose(completionReason);
            }
            return;
        }
        if (this.digitalRipple.hasActiveFrameWork()) {
            this.digitalRipple.update(dt);
            this.root.userData.jamosXRDigitalRippleActive = true;
            return;
        }
        this.root.userData.jamosXRDigitalRippleActive = false;
        this.setFrameWorkActive(false, 'system-overview-sequence-idle');
    }
    hasActiveFrameWork() {
        return this.threeDSequenceState === 'awaiting-flat-render'
            || this.threeDSequenceState === 'emerging'
            || this.threeDSequenceState === 'submerging'
            || this.digitalRipple.hasActiveFrameWork();
    }
    requestAnimatedClose(reason = 'authored-close-button-trigger') {
        if (this.disposed || !this.root.visible)
            return false;
        if (this.threeDSequenceState === 'submerging')
            return true;
        const canReverseThreeD = !!this.threeDInstance?.visible
            && this.threeDEmergenceRoot.visible
            && (this.threeDSequenceState === 'emerging' || this.threeDSequenceState === 'settled');
        if (!canReverseThreeD) {
            const closed = this.requestClose(reason);
            if (closed)
                this.onClose(reason);
            return closed;
        }
        const startProgress = this.threeDSequenceState === 'settled'
            ? 1
            : THREE.MathUtils.clamp(this.emergenceDurationSeconds > 0
                ? this.emergenceElapsedSeconds / this.emergenceDurationSeconds
                : 1, 0, 1);
        if (startProgress <= 0.0001) {
            const closed = this.requestClose(reason);
            if (closed)
                this.onClose(reason);
            return closed;
        }
        // The ripple is a post-emergence effect. Reverse-close retires it first, then
        // retraces the finite emergence presentation itself without touching its shader
        // architecture or creating a second exit animation system.
        this.digitalRipple.stop(`${reason}:submergence-begin-ripple-retired`);
        this.root.userData.jamosXRDigitalRippleActive = false;
        this.submergenceStartProgress = startProgress;
        this.submergenceElapsedSeconds = 0;
        this.submergenceDurationSeconds = Math.max(0.05, this.emergenceDurationSeconds * startProgress);
        this.submergenceReason = reason;
        this.threeDSequenceState = 'submerging';
        this.threeDSubmergenceCount += 1;
        this.root.userData.jamosXRInputActive = false;
        this.root.userData.jamosXR3DSubmergenceProgress = 0;
        this.root.userData.jamosXR3DSubmergenceReverseEmergenceProgress = startProgress;
        this.root.userData.jamosXR3DSubmergenceDurationSeconds = this.submergenceDurationSeconds;
        this.root.userData.jamosXR3DSubmergenceReason = reason;
        if (this.closeHitProxy) {
            this.closeHitProxy.visible = false;
            this.closeHitProxy.userData.jamosXRInputActive = false;
            this.closeHitProxy.userData.ignoreXRRaycast = true;
        }
        this.lastReason = `${reason}:3d-submergence-started`;
        sharedJamOSXRAssetRegistry.setDormancy(this.threeDInstance, 'animating', this.lastReason);
        this.setFrameWorkActive(true, '3d-submergence-finite-work-started');
        return true;
    }
    requestClose(reason = 'overlay-state-reset') {
        const alreadyDormant = !this.activeToken
            && !this.root.visible
            && this.threeDSequenceState === 'dormant'
            && !this.frameWorkActive
            && (!this.instance || !this.instance.visible)
            && (!this.threeDInstance || !this.threeDInstance.visible)
            && !this.threeDEmergenceRoot.visible;
        if (alreadyDormant) {
            this.lastReason = reason;
            this.root.userData.jamosXRCloseReason = reason;
            return false;
        }
        this.activeToken = null;
        this.digitalRipple.stop(`system-overview-close:${reason}`);
        this.root.userData.jamosXRDigitalRippleActive = false;
        this.closeCount += 1;
        this.lastReason = reason;
        this.root.visible = false;
        this.root.userData.jamosXRInputActive = false;
        this.root.userData.jamosXRCloseReason = reason;
        this.root.userData.jamosXR3DLayerActive = false;
        this.root.userData.jamosXR3DEmergenceProgress = 0;
        this.root.userData.jamosXRFlatStorageFadeProgress = 0;
        this.setFlatStorageOpacity(1, `system-overview-close-reset:${reason}`);
        if (this.instance)
            this.instance.visible = false;
        if (this.threeDInstance)
            this.threeDInstance.visible = false;
        this.threeDEmergenceRoot.visible = false;
        this.threeDEmergenceRoot.position.z = this.emergenceStartOffsetZ;
        this.threeDSequenceState = 'dormant';
        this.sequenceFrameGate = 0;
        this.emergenceElapsedSeconds = 0;
        this.submergenceElapsedSeconds = 0;
        this.submergenceDurationSeconds = 0;
        this.submergenceStartProgress = 0;
        this.submergenceReason = '';
        this.root.userData.jamosXR3DSubmergenceProgress = 0;
        this.root.userData.jamosXR3DSubmergenceReverseEmergenceProgress = 0;
        this.setFrameWorkActive(false, `system-overview-close:${reason}`);
        if (this.closeHitProxy) {
            this.closeHitProxy.visible = false;
            this.closeHitProxy.userData.jamosXRInputActive = false;
            this.closeHitProxy.userData.ignoreXRRaycast = true;
        }
        sharedJamOSXRAssetRegistry.setDormancy(this.root, this.instance ? 'loaded-hidden' : 'unloaded', reason);
        sharedJamOSXRAssetRegistry.setDormancy(this.threeDInstance, this.threeDInstance ? 'loaded-hidden' : 'unloaded', reason);
        sharedXRAuthoredMeshCounterpartRegistry.setVisible('system-overview-flat-components', false, reason);
        sharedXRAuthoredMeshCounterpartRegistry.setVisible('system-overview-3d-visualizations', false, reason);
        return true;
    }
    invalidateForSectionChange(_revision) {
        this.requestClose('settings-section-exit');
    }
    invalidateForSessionEnd(_revision) {
        this.requestClose('xr-session-end');
    }
    reapplyPlacement() {
        this.root.position.set(0, 0, 0);
        this.root.quaternion.identity();
        this.root.scale.setScalar(1);
        this.placementRoot.position.set(0, 0, 0);
        this.placementRoot.quaternion.identity();
        this.placementRoot.scale.setScalar(this.fittedScale);
        this.root.userData.jamosXRPanelPlacementAuthority = 'XRSystemOverviewPresentationAnchor-local-origin';
        this.root.userData.jamosXRPanelScalePolicy = 'width-height-fit-no-depth-limit';
    }
    getInteractiveRoots() {
        return this.root.visible && this.closeHitProxy?.visible ? [this.closeHitProxy] : [];
    }
    getDiagnostics() {
        return {
            assetId: ASSET_ID,
            threeDAssetId: THREE_D_ASSET_ID,
            visible: this.root.visible,
            loadState: this.loadState,
            threeDLoadState: this.threeDLoadState,
            threeDSequenceState: this.threeDSequenceState,
            loadAttempts: this.loadAttempts,
            threeDLoadAttempts: this.threeDLoadAttempts,
            acceptedOpenRequests: this.acceptedOpenRequests,
            staleCompletionsDiscarded: this.staleCompletionsDiscarded,
            staleThreeDCompletionsDiscarded: this.staleThreeDCompletionsDiscarded,
            threeDEmergenceCount: this.threeDEmergenceCount,
            threeDSubmergenceCount: this.threeDSubmergenceCount,
            closeCount: this.closeCount,
            activeToken: this.activeToken ? { ...this.activeToken } : null,
            hierarchy: [this.root.name, this.placementRoot.name, this.centeringRoot.name, this.authoredPanelRoot?.name ?? null],
            threeDHierarchy: [this.threeDEmergenceRoot.name, this.authored3DRoot?.name ?? null],
            authoredPanelRootFound: !!this.authoredPanelRoot,
            authoredCloseRootFound: !!this.authoredCloseRoot,
            authored3DRootFound: !!this.authored3DRoot,
            closeHitProxyRegistered: !!this.closeHitProxy,
            closeHitProxyVisible: !!this.closeHitProxy?.visible,
            rawBounds: this.rawBounds,
            threeDRawBounds: this.threeDRawBounds,
            threeDBoundsAuthority: this.root.userData.jamosXR3DBoundsAuthority ?? null,
            threeDAssetRuntimeOptimization: sharedJamOSXRAssetRegistry.getEntry(THREE_D_ASSET_ID)?.runtimeOptimization ?? null,
            fittedScale: this.fittedScale,
            targetWidthMeters: this.targetWidthMeters,
            targetHeightMeters: this.targetHeightMeters,
            emergenceDurationSeconds: this.emergenceDurationSeconds,
            emergenceStartOffsetRawZ: this.emergenceStartOffsetZ,
            emergenceStartOffsetMeters: this.emergenceStartOffsetZ * this.fittedScale,
            emergenceCurrentOffsetRawZ: this.threeDEmergenceRoot.position.z,
            submergenceElapsedSeconds: this.submergenceElapsedSeconds,
            submergenceDurationSeconds: this.submergenceDurationSeconds,
            submergenceStartProgress: this.submergenceStartProgress,
            submergenceReason: this.submergenceReason || null,
            flatStorageRoot: this.authoredFlatStorageRoot?.name ?? null,
            flatStorageOpacity: this.flatStorageOpacity,
            flatStorageOpacityControllerCached: !!this.flatStorageOpacityController,
            flatStorageOpacityCompositionCount: this.flatStorageOpacityController?.compositionCount ?? 0,
            flatStorageFadeStartProgress: FLAT_STORAGE_FADE_START_PROGRESS,
            flatStorageFadeEndProgress: FLAT_STORAGE_FADE_END_PROGRESS,
            frameWorkActive: this.frameWorkActive,
            digitalRipple: this.digitalRipple.getDiagnostics(),
            sequencePolicy: 'flat-visible-first-then-one-render-frame-then-3d-load-and-finite-z-emergence-with-flat-storage-crossfade-then-embedded-digital-ripple; authored-X-close-retires-ripple-and-retraces-the-same-emergence-clock-in-reverse-before-final-close',
            depthNormalizationAllowed: false,
            generatedFallbackAllowed: false,
            threeDimensionalLayerActive: !!this.root.userData.jamosXR3DLayerActive,
            lastReason: this.lastReason,
        };
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.requestClose('presenter-dispose');
        if (this.closeHitProxy)
            detachXRInteractionTarget(this.closeHitProxy);
        this.closeHitProxy?.geometry?.dispose();
        this.closeHitProxy?.parent?.remove(this.closeHitProxy);
        this.closeHitProxy = null;
        this.unmountInstance('presenter-dispose');
        this.digitalRipple.dispose();
        sharedXRAuthoredMeshCounterpartRegistry.bindRoot('system-overview-flat-components', null, 'none');
        sharedXRAuthoredMeshCounterpartRegistry.bindRoot('system-overview-3d-visualizations', null, 'none');
        this.root.parent?.remove(this.root);
    }
    isTokenCurrent(token) {
        return !this.disposed
            && this.activeToken?.requestGeneration === token.requestGeneration
            && this.isRequestCurrent(token);
    }
    showLoadedInstance(reason) {
        if (!this.instance || !this.activeToken || !this.isTokenCurrent(this.activeToken))
            return;
        this.root.visible = true;
        this.instance.visible = true;
        this.setFlatStorageOpacity(1, `${reason}:flat-storage-visible`);
        this.root.userData.jamosXRInputActive = true;
        if (this.closeHitProxy) {
            this.closeHitProxy.visible = true;
            this.closeHitProxy.userData.jamosXRInputActive = true;
            this.closeHitProxy.userData.ignoreXRRaycast = false;
        }
        this.lastReason = reason;
        sharedJamOSXRAssetRegistry.setDormancy(this.root, 'visible-idle', reason);
        sharedXRAuthoredMeshCounterpartRegistry.setVisible('system-overview-flat-components', true, reason);
    }
    scheduleThreeDSequence(token, reason) {
        if (!this.instance || !this.root.visible || !this.isTokenCurrent(token))
            return;
        this.digitalRipple.stop(`${reason}:pre-emergence-reset`);
        this.root.userData.jamosXRDigitalRippleActive = false;
        this.threeDSequenceState = 'awaiting-flat-render';
        this.sequenceFrameGate = POST_FLAT_RENDER_FRAME_GATE;
        this.emergenceElapsedSeconds = 0;
        this.submergenceElapsedSeconds = 0;
        this.submergenceDurationSeconds = 0;
        this.submergenceStartProgress = 0;
        this.submergenceReason = '';
        this.setFlatStorageOpacity(1, `${reason}:flat-storage-crossfade-reset`);
        this.threeDEmergenceRoot.visible = false;
        this.threeDEmergenceRoot.position.z = this.emergenceStartOffsetZ;
        if (this.threeDInstance)
            this.threeDInstance.visible = false;
        this.root.userData.jamosXR3DLayerActive = false;
        this.root.userData.jamosXRFlatStorageFadeProgress = 0;
        this.root.userData.jamosXR3DSequencePolicy = 'flat-mounted-and-visible-before-3d-acquisition-or-reveal';
        this.lastReason = reason;
        this.setFrameWorkActive(true, reason);
    }
    async ensureThreeDLayer(token) {
        if (!this.isTokenCurrent(token) || !this.instance || !this.root.visible)
            return;
        if (this.threeDInstance) {
            this.beginThreeDEmergence(token, 'cached-3d-layer-ready');
            return;
        }
        this.threeDLoadState = 'loading';
        this.threeDLoadAttempts += 1;
        const prototype = await sharedJamOSXRAssetRegistry.ensure(THREE_D_ASSET_ID);
        if (!this.isTokenCurrent(token)) {
            this.staleThreeDCompletionsDiscarded += 1;
            this.lastReason = 'stale-3d-completion-discarded-after-asset-await';
            return;
        }
        if (!prototype) {
            this.threeDLoadState = 'failed';
            this.threeDSequenceState = 'failed';
            this.lastReason = '3d-authored-asset-load-failed-flat-remains-visible';
            return;
        }
        const threeDInstance = sharedJamOSXRAssetRegistry.createInstance(THREE_D_ASSET_ID, {
            name: 'XRSystemOverview3DVisualizationsInstance',
        });
        if (!threeDInstance) {
            this.threeDLoadState = 'failed';
            this.threeDSequenceState = 'failed';
            this.lastReason = '3d-authored-instance-create-failed-flat-remains-visible';
            return;
        }
        if (!this.isTokenCurrent(token)) {
            this.staleThreeDCompletionsDiscarded += 1;
            sharedJamOSXRAssetRegistry.releaseInstance(threeDInstance);
            this.lastReason = 'stale-3d-completion-discarded-before-mount';
            return;
        }
        const authored3DRoot = findExactNamedNode(threeDInstance, AUTHORED_3D_ROOT);
        if (!authored3DRoot) {
            sharedJamOSXRAssetRegistry.releaseInstance(threeDInstance);
            this.threeDLoadState = 'failed';
            this.threeDSequenceState = 'failed';
            this.lastReason = 'required-authored-3d-root-missing-flat-remains-visible';
            return;
        }
        this.threeDInstance = threeDInstance;
        this.authored3DRoot = authored3DRoot;
        this.threeDEmergenceRoot.position.set(0, 0, 0);
        this.threeDEmergenceRoot.add(threeDInstance);
        const rippleInstalled = this.digitalRipple.install(threeDInstance, '3d-authored-instance-mounted');
        this.root.userData.jamosXRDigitalRippleInstalled = rippleInstalled;
        this.root.userData.jamosXRDigitalRipplePolicy = 'embedded-circle-ripple-wire-grid-gpu-animation-after-emergence';
        this.captureThreeDBoundsAndEmergenceOffset();
        threeDInstance.visible = false;
        this.threeDEmergenceRoot.visible = false;
        if (!this.isTokenCurrent(token)) {
            this.staleThreeDCompletionsDiscarded += 1;
            this.unmountThreeDInstance('stale-3d-completion-discarded-after-mount');
            return;
        }
        this.threeDLoadState = 'loaded';
        sharedXRAuthoredMeshCounterpartRegistry.bindRoot('system-overview-3d-visualizations', this.threeDEmergenceRoot, 'authored');
        this.beginThreeDEmergence(token, '3d-loaded-after-flat-visible');
    }
    captureThreeDBoundsAndEmergenceOffset() {
        if (!this.threeDInstance)
            return;
        this.threeDEmergenceRoot.position.set(0, 0, 0);
        const precomputed = sharedJamOSXRAssetRegistry.getPrecomputedMetrics(THREE_D_ASSET_ID)?.bounds ?? null;
        let bounds = null;
        if (precomputed?.min?.length === 3 && precomputed?.max?.length === 3) {
            bounds = new THREE.Box3(
                new THREE.Vector3().fromArray(precomputed.min),
                new THREE.Vector3().fromArray(precomputed.max),
            );
            this.root.userData.jamosXR3DBoundsAuthority = 'pass69.416-build-time-precomputed-authored-emergence-bounds';
        }
        else {
            this.root.updateWorldMatrix(true, true);
            bounds = getBoundsRelativeTo(this.threeDInstance, this.centeringRoot);
            this.root.userData.jamosXR3DBoundsAuthority = 'runtime-relative-bounds-fallback';
        }
        if (!bounds) {
            this.emergenceStartOffsetZ = -1.25;
            return;
        }
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const flatCenterZ = Number(this.rawBounds?.center?.[2] ?? 0);
        const authoredForwardDelta = center.z - flatCenterZ;
        this.emergenceStartOffsetZ = authoredForwardDelta > 0.01
            ? -authoredForwardDelta
            : -Math.max(0.5, size.z * 0.35);
        this.threeDRawBounds = {
            min: bounds.min.toArray(),
            max: bounds.max.toArray(),
            size: size.toArray(),
            center: center.toArray(),
        };
        this.root.userData.jamosXR3DRawAuthoredBounds = this.threeDRawBounds;
        this.root.userData.jamosXR3DEmergenceStartOffsetRawZ = this.emergenceStartOffsetZ;
        this.root.userData.jamosXR3DEmergenceStartOffsetMeters = this.emergenceStartOffsetZ * this.fittedScale;
    }
    beginThreeDEmergence(token, reason) {
        if (!this.threeDInstance || !this.isTokenCurrent(token) || !this.root.visible)
            return;
        this.digitalRipple.stop(`${reason}:emergence-in-progress`);
        this.root.userData.jamosXRDigitalRippleActive = false;
        this.emergenceElapsedSeconds = 0;
        this.setFlatStorageOpacity(1, `${reason}:flat-storage-crossfade-start`);
        this.threeDEmergenceRoot.position.set(0, 0, this.emergenceStartOffsetZ);
        this.threeDEmergenceRoot.visible = true;
        this.threeDInstance.visible = true;
        this.threeDSequenceState = 'emerging';
        this.threeDEmergenceCount += 1;
        this.root.userData.jamosXR3DLayerActive = true;
        this.root.userData.jamosXR3DEmergenceProgress = 0;
        this.root.userData.jamosXR3DEmergenceOffsetZ = this.emergenceStartOffsetZ;
        this.lastReason = reason;
        sharedJamOSXRAssetRegistry.setDormancy(this.threeDInstance, 'animating', reason);
        sharedXRAuthoredMeshCounterpartRegistry.setVisible('system-overview-3d-visualizations', true, reason);
        this.setFrameWorkActive(true, '3d-emergence-finite-work-started');
    }
    setFlatStorageOpacity(opacity, reason) {
        const clamped = THREE.MathUtils.clamp(Number.isFinite(opacity) ? opacity : 1, 0, 1);
        const opacityChanged = Math.abs(this.flatStorageOpacity - clamped) > 1e-6;
        this.flatStorageOpacity = clamped;
        if (this.authoredFlatStorageRoot) {
            this.authoredFlatStorageRoot.visible = clamped > 0.001;
            if (opacityChanged) {
                if (this.flatStorageOpacityController)
                    this.flatStorageOpacityController.setOpacity(clamped);
                else
                    setXRBakedUIRootOpacity(this.authoredFlatStorageRoot, clamped);
            }
            this.authoredFlatStorageRoot.userData.jamosXRFlatStorageOpacity = clamped;
            this.authoredFlatStorageRoot.userData.jamosXRFlatStorageFadeReason = reason;
        }
        this.root.userData.jamosXRFlatStorageOpacity = clamped;
        this.root.userData.jamosXRFlatStorageFadeReason = reason;
    }
    setFrameWorkActive(active, reason) {
        if (this.frameWorkActive === active)
            return;
        this.frameWorkActive = active;
        this.root.userData.jamosXRFiniteFrameWorkActive = active;
        this.root.userData.jamosXRFiniteFrameWorkReason = reason;
        this.onFrameWorkStateChange(active, reason);
    }
    applyAuthoredBoundsFit() {
        if (!this.instance)
            return;
        this.centeringRoot.position.set(0, 0, 0);
        this.placementRoot.scale.setScalar(1);
        this.root.updateWorldMatrix(true, true);
        const bounds = getBoundsRelativeTo(this.instance, this.centeringRoot);
        if (!bounds)
            return;
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const widthScale = this.targetWidthMeters / Math.max(0.0001, size.x);
        const heightScale = this.targetHeightMeters / Math.max(0.0001, size.y);
        this.fittedScale = Math.min(widthScale, heightScale);
        this.centeringRoot.position.set(-center.x, -center.y, -center.z);
        this.placementRoot.scale.setScalar(this.fittedScale);
        this.rawBounds = {
            min: bounds.min.toArray(),
            max: bounds.max.toArray(),
            size: size.toArray(),
            center: center.toArray(),
        };
        this.root.userData.jamosXRRawAuthoredBounds = this.rawBounds;
        this.root.userData.jamosXRFittedScale = this.fittedScale;
        this.root.userData.jamosXRDepthNormalizationAllowed = false;
        this.root.updateWorldMatrix(true, true);
    }
    installCloseHitProxy() {
        if (!this.authoredCloseRoot || this.closeHitProxy)
            return;
        const bounds = getBoundsRelativeTo(this.authoredCloseRoot, this.centeringRoot);
        if (!bounds)
            return;
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        size.x = Math.max(0.10, size.x * 1.28);
        size.y = Math.max(0.10, size.y * 1.28);
        size.z = Math.max(0.04, size.z * 1.5);
        const proxy = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), getSharedXRInvisibleInteractionMaterial());
        proxy.name = 'XRSystemOverviewAuthoredCloseSolidHitProxy';
        proxy.position.copy(center);
        proxy.visible = false;
        proxy.userData.jamosXRHitProxy = true;
        proxy.userData.jamosXRPrimitiveProxy = true;
        proxy.userData.jamosXRSemanticRole = 'system-overview-close';
        proxy.userData.jamosXRSemanticAction = 'xr.system.overview.close';
        proxy.userData.jamosXRAuthoredAnchorNode = AUTHORED_CLOSE_ROOT;
        proxy.userData.jamosXRVisualOwner = 'XRSystemOverviewAuthoredPresenter';
        proxy.userData.jamosXRInputActive = false;
        proxy.userData.ignoreXRRaycast = true;
        this.centeringRoot.add(proxy);
        attachXRInteractionTarget(proxy, {
            id: 'xr-system-overview-authored-close',
            kind: 'xr-system-overview-close',
            object: proxy,
            root: this.root,
            layer: 'XR_UI_TARGETS',
            priority: 900,
            acceptedModalities: ['controller', 'hand'],
            acceptedInteractionTypes: ['ray-hover', 'trigger-press', 'hand-ray-pinch'],
            hoverTarget: { id: 'xr-system-overview-authored-close', type: 'button', source: AUTHORED_CLOSE_ROOT },
            activate: () => {
                this.requestAnimatedClose('authored-close-button-trigger');
            },
            onHoverChange: (hovered) => { this.root.userData.jamosXRCloseHovered = !!hovered; },
            onPressChange: (pressed) => { this.root.userData.jamosXRClosePressed = !!pressed; },
            getRaycastObjects: () => proxy.visible && !proxy.userData.ignoreXRRaycast ? [proxy] : [],
        });
        this.closeHitProxy = proxy;
    }
    unmountThreeDInstance(reason) {
        this.digitalRipple.uninstall(`${reason}:digital-ripple-detach-before-asset-release`);
        this.root.userData.jamosXRDigitalRippleInstalled = false;
        this.root.userData.jamosXRDigitalRippleActive = false;
        if (this.threeDInstance) {
            sharedJamOSXRAssetRegistry.releaseInstance(this.threeDInstance);
            this.threeDInstance.parent?.remove(this.threeDInstance);
        }
        this.threeDInstance = null;
        this.authored3DRoot = null;
        this.threeDRawBounds = null;
        this.threeDEmergenceRoot.visible = false;
        this.threeDEmergenceRoot.position.set(0, 0, 0);
        this.threeDSequenceState = 'dormant';
        if (!this.disposed)
            this.threeDLoadState = 'unloaded';
        sharedXRAuthoredMeshCounterpartRegistry.bindRoot('system-overview-3d-visualizations', null, 'none');
        this.lastReason = reason;
    }
    unmountInstance(reason) {
        this.setFrameWorkActive(false, reason);
        this.unmountThreeDInstance(reason);
        if (this.closeHitProxy) {
            detachXRInteractionTarget(this.closeHitProxy);
            this.closeHitProxy.geometry.dispose();
            this.closeHitProxy.parent?.remove(this.closeHitProxy);
            this.closeHitProxy = null;
        }
        if (this.instance) {
            sharedJamOSXRAssetRegistry.releaseInstance(this.instance);
            this.instance.parent?.remove(this.instance);
        }
        this.instance = null;
        this.authoredPanelRoot = null;
        this.authoredCloseRoot = null;
        this.authoredFlatStorageRoot = null;
        this.flatStorageOpacityController = null;
        this.flatStorageOpacity = 1;
        if (!this.disposed)
            this.loadState = 'unloaded';
        this.lastReason = reason;
    }
}
