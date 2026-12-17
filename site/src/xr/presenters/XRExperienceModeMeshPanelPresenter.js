import * as THREE from 'three';
import { XRAuthoredMeshGroupPresenter } from './XRAuthoredMeshGroupPresenter.js';
import { dispatchJamOSExplicitExperienceMode } from '../../ExperienceModeEvents.js';
import { publishJamOSXRSemanticSoundEvent } from '../audio/JamOSXRSemanticSoundEvents.js';
import { enforceXRFrontStageDepthTestInvariant, getXRFrontStageDepthTestInvariantReport, markXRFrontStagePanelAuthority, } from '../surfaces/XRFrontStagePanelAuthority.js';
import { getSharedXRInvisibleInteractionMaterial, setXRBakedUIRootOpacity } from '../assets/JamOSXRBakedUILuminanceAuthority.js';
import { XREnvironmentalPanelInteractionAuthority, } from '../interaction/XREnvironmentalPanelInteractionAuthority.js';
import { XROperatingInstructionsAquaScaleAnimator } from '../operating-instructions-text/XROperatingInstructionsAquaScaleAnimator.js';
const EXPERIENCE_OPTION_PROXY_SOURCES = [
    { option: 'tutorial', sourceName: 'Option_Tutorial_Border', activation: 'mode-enabled' },
    { option: 'automated', sourceName: 'Option_AutomatedAgent_Border', activation: 'mode-enabled' },
    { option: 'off', sourceName: 'Option_Off_Border', activation: 'mode-enabled' },
    { option: 'remember', sourceName: 'RememberChoice_Checkbox_Border', activation: 'reserved-disabled' },
];
const EXPERIENCE_MODE_SELECTIONS = Object.freeze({
    tutorial: Object.freeze({ mode: 'tutorial', reason: 'tutorial-selected', soundId: 'tutorial-selected' }),
    automated: Object.freeze({ mode: 'automated', reason: 'environmental-selected', soundId: 'environmental-selected' }),
    off: Object.freeze({ mode: 'off', reason: 'off-selected', soundId: 'off-selected' }),
});
const EXPERIENCE_MODE_PANEL_OCCLUSION_SOURCE_NAME = 'ExperienceModePanel_ROOT';
const EXPERIENCE_MODE_HEADER_SOURCE_NAME = 'Header_Group';
const EXPERIENCE_MODE_PANEL_PROXY_FRONT_OFFSET = 0.003;
const ENVIRONMENT_PANEL_TARGET_WIDTH_METERS = 1.58;
const ENVIRONMENT_PANEL_TARGET_HEIGHT_METERS = 0.84;
const EXPECTED_OVERLAY_SLOT_LOCAL_POSITION = new THREE.Vector3(0, 1.58, -1.62);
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
function boxFromCertifiedLocalBounds(certified) {
    const min = certified?.min;
    const max = certified?.max;
    if (!Array.isArray(min) || !Array.isArray(max) || min.length < 3 || max.length < 3)
        return null;
    if (![...min.slice(0, 3), ...max.slice(0, 3)].every(Number.isFinite))
        return null;
    const box = new THREE.Box3(
        new THREE.Vector3(min[0], min[1], min[2]),
        new THREE.Vector3(max[0], max[1], max[2]),
    );
    return box.isEmpty() ? null : box;
}
function normalizeName(value) {
    return String(value || '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
}
function findByNames(root, names) {
    const exact = new Set(names);
    let found = null;
    root.traverse((obj) => { if (!found && exact.has(obj.name))
        found = obj; });
    if (found)
        return found;
    const norm = new Set(names.map(normalizeName));
    root.traverse((obj) => { if (!found && norm.has(normalizeName(obj.name)))
        found = obj; });
    return found;
}
function findExactByName(root, name) {
    let found = null;
    root.traverse((obj) => {
        if (!found && obj.name === name)
            found = obj;
    });
    return found;
}
const EXPERIENCE_MODE_TEXT_NODE_PATTERN = /(Header_(Title|Subtitle)|Option_.*_(Title|Description)|RememberChoice_Label)$/i;
const EXPERIENCE_MODE_TEXT_DEPTH_LIFT = 0.006;
const EXPERIENCE_MODE_TEXT_RENDER_ORDER = 132;
function isExperienceModeTextMesh(obj) {
    const mesh = obj;
    return !!mesh.isMesh && EXPERIENCE_MODE_TEXT_NODE_PATTERN.test(String(obj.name || ''));
}
function materialOpacityForText(source) {
    const raw = Number(source?.opacity ?? 1);
    return Number.isFinite(raw) ? THREE.MathUtils.clamp(raw, 0, 1) : 1;
}
function resolveExperienceModeAuthoredGlowColor(source, mesh) {
    const typed = source;
    const emissive = typed?.emissive;
    const emissiveIntensity = Math.max(0, Number(typed?.emissiveIntensity ?? 1));
    if (emissive?.isColor && emissiveIntensity > 0 && (emissive.r + emissive.g + emissive.b) > 0.015) {
        return emissive.clone().multiplyScalar(Math.max(0.35, emissiveIntensity));
    }
    if (typed?.color?.isColor)
        return typed.color.clone();
    const colorAttribute = mesh.geometry?.getAttribute?.('color');
    if (colorAttribute && colorAttribute.itemSize >= 3 && colorAttribute.count > 0) {
        const color = new THREE.Color(0, 0, 0);
        const sampleCount = Math.min(colorAttribute.count, 96);
        const stride = Math.max(1, Math.floor(colorAttribute.count / sampleCount));
        let count = 0;
        for (let index = 0; index < colorAttribute.count && count < sampleCount; index += stride, count += 1) {
            color.r += colorAttribute.getX(index);
            color.g += colorAttribute.getY(index);
            color.b += colorAttribute.getZ(index);
        }
        if (count > 0)
            color.multiplyScalar(1 / count);
        if ((color.r + color.g + color.b) > 0.015)
            return color;
    }
    return new THREE.Color(0xffffff);
}
function makeExperienceModeTextMaterial(source, mesh) {
    const typed = source;
    const opacity = materialOpacityForText(source);
    const material = new THREE.MeshBasicMaterial({
        map: typed?.map ?? typed?.emissiveMap ?? null,
        alphaMap: typed?.alphaMap ?? null,
        color: 0xffffff,
        vertexColors: Boolean(mesh.geometry?.getAttribute?.('color')),
        transparent: Boolean(typed?.transparent || opacity < 0.999 || typed?.alphaMap),
        opacity,
        alphaTest: Math.max(0, Number(typed?.alphaTest ?? 0)),
        side: THREE.DoubleSide,
        depthTest: true,
        depthWrite: false,
        blending: typed?.blending ?? THREE.NormalBlending,
        fog: false,
        toneMapped: false,
    });
    material.name = `${mesh.name || 'ExperienceModeText'}__JamOSXRTextVisibleUnlit`;
    material.polygonOffset = true;
    material.polygonOffsetFactor = -6;
    material.polygonOffsetUnits = -6;
    material.userData = {
        ...(source?.userData ?? {}),
        jamosXRMaterialAuthority: 'central-unlit-ui:experience-mode-text-visibility',
        jamosXRExperienceModeTextVisibilityMaterial: true,
        jamosXRTextDepthWriteDisabled: true,
        jamosXRTextDoubleSided: true,
    };
    return material;
}
export class XRExperienceModeMeshPanelPresenter {
    root = new THREE.Group();
    placementRoot = new THREE.Group();
    animationRoot = new THREE.Group();
    centeringRoot = new THREE.Group();
    authored;
    options;
    scaleAnimator;
    instance = null;
    highlight = null;
    rowTargets = new Map();
    panelOccluder = null;
    headerHoverTarget = null;
    blockedActivationCount = 0;
    lastBlockedOption = null;
    lastResolveState = 'not-loaded';
    visibleWanted = false;
    interactionBuilt = false;
    interactionAuthority = new XREnvironmentalPanelInteractionAuthority();
    overlayPanelSlot;
    rawAuthoredBounds = null;
    fittedScale = 1;
    worldBoundsAfterFit = null;
    textVisibilityHardened = false;
    textVisibilityHardenedCount = 0;
    preparePromise = null;
    prepared = false;
    presented = false;
    presentationPhase = 'closed';
    presentationCommitCount = 0;
    rejectedLegacyOpenCount = 0;
    selectionRevision = 0;
    selectedOption = null;
    constructor(parent, options = {}) {
        this.overlayPanelSlot = parent;
        this.options = options;
        this.root.name = 'XREnvironmentalModePanel';
        this.placementRoot.name = 'XREnvironmentalModePlacementRoot';
        this.animationRoot.name = 'XREnvironmentalModeAquaOriginScaleRoot';
        this.centeringRoot.name = 'XREnvironmentalModeCenteringRoot';
        this.root.visible = false;
        this.applyOverlaySlotLocalIdentityPose();
        this.placementRoot.position.set(0, 0, 0);
        this.placementRoot.quaternion.identity();
        this.placementRoot.scale.setScalar(1);
        this.animationRoot.position.set(0, 0, 0);
        this.animationRoot.quaternion.identity();
        this.animationRoot.scale.setScalar(1);
        this.centeringRoot.position.set(0, 0, 0);
        this.centeringRoot.quaternion.identity();
        this.centeringRoot.scale.setScalar(1);
        this.root.userData.jamosXRVisualOwner = 'XRExperienceModeMeshPanelPresenter';
        this.root.userData.jamosXRStageAnchored = true;
        this.root.userData.jamosXRHeadLocked = false;
        this.root.userData.jamosXRNoCameraParent = true;
        this.root.userData.jamosXRPostBootOverlaySlotInstantiation = true;
        this.root.userData.jamosXRDynamicOverlayRemountAllowed = false;
        this.root.userData.jamosXRSceneOriginFallbackAllowed = false;
        this.root.userData.jamosXRFloorSpaceFallbackAllowed = false;
        this.root.userData.jamosXRWrapperHierarchy = [this.root.name, this.placementRoot.name, this.animationRoot.name, this.centeringRoot.name];
        this.root.userData.jamosXRNormalizationAuthority = 'dedicated-local-bounds-wrapper-no-world-center-to-local-translation';
        this.root.userData.jamosXRUpdatePolicy = 'event-driven-finite-aqua-entry-exit-plus-interaction-hover-only';
        this.placementRoot.userData.jamosXRTransformAuthority = 'width-height-fit-only-no-anchor-translation-no-depth-normalization';
        this.animationRoot.userData.jamosXRTransformAuthority = 'XROperatingInstructionsAquaScaleAnimator-uniform-origin-scale-only';
        this.centeringRoot.userData.jamosXRTransformAuthority = 'authored-local-bounds-centering-only';
        markXRFrontStagePanelAuthority(this.root, 'xr-environmental-settings-panel', 'experience-mode-panel-post-xr-boot-direct-overlay-slot');
        this.root.add(this.placementRoot);
        this.placementRoot.add(this.animationRoot);
        this.animationRoot.add(this.centeringRoot);
        parent.add(this.root);
        this.scaleAnimator = new XROperatingInstructionsAquaScaleAnimator(this.animationRoot, {
            openDurationMs: 560,
            closeDurationMs: 480,
            closedScale: 0.001,
            openOvershootScale: 1.075,
            openSettleScale: 0.985,
            closeAnticipationScale: 1.075,
            requestFrame: (reason) => this.requestFrame(reason),
        });
        this.authored = new XRAuthoredMeshGroupPresenter({
            assetId: 'xr-experience-mode-selectable-panel',
            counterpartKey: 'experience-mode-panel',
            rootName: 'XRExperienceModeMeshPanelRoot',
            parent: this.centeringRoot,
            renderOrder: 126,
        });
    }
    async prepare() {
        if (this.prepared)
            return;
        if (this.preparePromise)
            return this.preparePromise;
        const request = this.prepareInternal();
        this.preparePromise = request;
        try {
            await request;
            this.prepared = true;
            this.lastResolveState = `${this.lastResolveState}:prepared-hidden`;
            this.root.userData.jamosXREnvironmentalPanelPrepared = true;
        }
        finally {
            if (this.preparePromise === request)
                this.preparePromise = null;
        }
    }
    async ensureLoaded() {
        try {
            await this.prepare();
            return this.prepared;
        }
        catch {
            return false;
        }
    }
    commitPresentation() {
        if (this.presented)
            return true;
        if (!this.prepared || !this.interactionBuilt || !this.interactionAuthority.isInteractionReady())
            return false;
        const anchorValid = this.root.parent === this.overlayPanelSlot
            && this.overlayPanelSlot.name === 'XROverlayPanelSlot'
            && this.overlayPanelSlot.parent?.name === 'XRFrontStageRoot';
        if (!anchorValid)
            return false;
        this.visibleWanted = true;
        this.selectedOption = null;
        this.root.visible = true;
        this.authored.setVisible(true, 'authority-atomic-presentation-commit');
        this.presented = true;
        this.presentationPhase = 'opening';
        // Interaction remains detached until the exact Aqua opening pose settles.
        // The animation root is the sole transform writer during this finite phase.
        this.interactionAuthority.setPresented(false, 'presenter-aqua-opening-controls-disabled');
        this.presentationCommitCount += 1;
        this.root.userData.jamosXREnvironmentalPanelPresentationCommitCount = this.presentationCommitCount;
        this.root.userData.jamosXREnvironmentalPanelVisible = true;
        this.root.userData.jamosXREnvironmentalPanelAtomicCommit = true;
        this.root.userData.jamosXREnvironmentalPanelPresentationPhase = this.presentationPhase;
        void this.scaleAnimator.startOpen('environmental-panel:aqua-open').then((completed) => {
            if (!completed || !this.presented || !this.visibleWanted || this.presentationPhase !== 'opening')
                return;
            this.presentationPhase = 'open';
            this.root.userData.jamosXREnvironmentalPanelPresentationPhase = this.presentationPhase;
            this.interactionAuthority.setPresented(true, 'presenter-aqua-open-complete-controls-active');
            this.requestFrame('environmental-panel-aqua-open-complete');
        });
        return this.root.visible && this.presented && this.isInteractionReady();
    }
    setInteractionSuspended(suspended, reason = 'interaction-arbitration') {
        this.interactionAuthority.setSuspended(!!suspended, reason);
        this.root.userData.jamosXREnvironmentalPanelInteractionSuspended = !!suspended;
        this.root.userData.jamosXREnvironmentalPanelInteractionSuspendedReason = reason;
    }
    isPrepared() {
        return this.prepared && this.interactionBuilt && this.interactionAuthority.isPrepared() && !!this.instance;
    }
    isPresented() { return this.presented && this.root.visible; }
    isInteractionReady() {
        return this.interactionBuilt && this.interactionAuthority.isInteractionReady();
    }
    complete(reason) {
        this.finalizeRetirement(reason);
    }
    /** Legacy visibility writers are intentionally fail-closed in PASS69.268. */
    setVisible(visible, reason = 'legacy-visibility-request') {
        if (visible) {
            this.rejectedLegacyOpenCount += 1;
            this.root.userData.jamosXREnvironmentalPanelRejectedLegacyOpen = reason;
            return;
        }
        this.scaleAnimator.cancel(`${reason}:legacy-hide-cancel-animation`);
        this.scaleAnimator.snapClosed(`${reason}:legacy-hide-origin`);
        this.interactionAuthority.setPresented(false, reason);
        this.root.visible = false;
        this.authored.setVisible(false, reason);
        this.presented = false;
        this.visibleWanted = false;
        this.presentationPhase = 'closed';
        this.root.userData.jamosXREnvironmentalPanelPresentationPhase = this.presentationPhase;
    }
    open() {
        this.setVisible(true, 'legacy-open-rejected-single-authority');
    }
    close() {
        this.setVisible(false, 'authority-close-or-dispose');
    }
    async prepareInternal() {
        const ok = await this.authored.ensureLoaded();
        if (!ok) {
            this.lastResolveState = 'asset-load-failed';
            throw new Error('environmental-panel-asset-load-failed');
        }
        this.instance = this.authored.getInstance?.() ?? null;
        markXRFrontStagePanelAuthority(this.authored.root, 'xr-environmental-settings-panel', 'experience-mode-authored-root');
        if (this.instance)
            markXRFrontStagePanelAuthority(this.instance, 'xr-environmental-settings-panel', 'experience-mode-authored-instance');
        if (!this.instance) {
            this.lastResolveState = 'no-instance';
            throw new Error('environmental-panel-no-instance');
        }
        enforceXRFrontStageDepthTestInvariant(this.instance, 'xr-environmental-settings-panel', 'experience-mode-authored-instance-mounted');
        // Fit and interaction geometry are resolved at authored 1x scale. The Aqua
        // root is then returned to exact origin-scale before first presentation.
        this.scaleAnimator.snapOpen('environmental-panel:prepare-authored-scale-reference');
        try {
            if (!this.applyAuthoredLocalBoundsFit()) {
                this.lastResolveState = 'authored-local-bounds-fit-failed';
                throw new Error('environmental-panel-authored-local-bounds-fit-failed');
            }
            this.hardenAuthoredTextVisibility();
            this.resolveComponents();
            if (!this.buildInteractionTargets()) {
                this.lastResolveState = 'exact-authored-interaction-geometry-missing';
                throw new Error('environmental-panel-exact-authored-interaction-geometry-missing');
            }
        }
        finally {
            this.scaleAnimator.snapClosed('environmental-panel:prepare-complete-origin');
        }
        this.root.visible = false;
        this.authored.setVisible(false, 'prepared-hidden');
        this.interactionAuthority.setPresented(false, 'prepared-hidden');
        this.presentationPhase = 'closed';
        this.root.userData.jamosXREnvironmentalPanelPresentationPhase = this.presentationPhase;
    }
    getInteractiveRoots() {
        return this.root.visible ? this.interactionAuthority.getInteractiveRoots() : [];
    }
    update(dt) {
        const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const scaleChanged = this.scaleAnimator.update(nowMs);
        this.interactionAuthority.update(dt);
        return scaleChanged || this.scaleAnimator.hasActiveFrameWork();
    }
    hasActiveFrameWork() {
        return this.scaleAnimator.hasActiveFrameWork();
    }
    requestFrame(reason) {
        this.options.onFrameWorkRequest?.(reason);
    }
    getReport() {
        return {
            assetId: 'xr-experience-mode-selectable-panel',
            rootName: this.root.name,
            parentName: this.root.parent?.name ?? null,
            expectedParentName: 'XROverlayPanelSlot',
            directOverlayPanelSlotChild: this.root.parent === this.overlayPanelSlot
                && this.overlayPanelSlot.name === 'XROverlayPanelSlot'
                && this.overlayPanelSlot.parent?.name === 'XRFrontStageRoot',
            localPosition: this.root.position.toArray(),
            localQuaternion: this.root.quaternion.toArray(),
            localScale: this.root.scale.toArray(),
            wrapperHierarchy: [this.root.name, this.placementRoot.name, this.animationRoot.name, this.centeringRoot.name, this.authored.root.name],
            placementRootLocalPosition: this.placementRoot.position.toArray(),
            placementRootLocalScale: this.placementRoot.scale.toArray(),
            animationRootLocalScale: this.animationRoot.scale.toArray(),
            aquaScale: this.scaleAnimator.getReport(),
            presentationPhase: this.presentationPhase,
            centeringRootLocalPosition: this.centeringRoot.position.toArray(),
            centeringRootLocalScale: this.centeringRoot.scale.toArray(),
            normalizationAuthority: 'dedicated-local-bounds-wrapper-no-world-center-to-local-translation',
            genericNormalizationActive: false,
            depthNormalizationActive: false,
            targetWidthMeters: ENVIRONMENT_PANEL_TARGET_WIDTH_METERS,
            targetHeightMeters: ENVIRONMENT_PANEL_TARGET_HEIGHT_METERS,
            rawAuthoredBounds: this.rawAuthoredBounds,
            fittedScale: this.fittedScale,
            worldBoundsAfterFit: this.worldBoundsAfterFit,
            overlaySlotLocalPosition: this.overlayPanelSlot.position.toArray(),
            expectedOverlaySlotLocalPosition: EXPECTED_OVERLAY_SLOT_LOCAL_POSITION.toArray(),
            interactionRegistered: this.interactionAuthority.isRegistered(),
            interactionReady: this.isInteractionReady(),
            interactionAuthority: this.interactionAuthority.getDiagnostics(),
            prepared: this.prepared,
            presented: this.presented,
            presentationCommitCount: this.presentationCommitCount,
            rejectedLegacyOpenCount: this.rejectedLegacyOpenCount,
            dynamicRemountAllowed: false,
            sceneOriginFallbackAllowed: false,
            visible: this.root.visible,
            worldOrStageAnchored: true,
            headLocked: false,
            cameraParentAllowed: false,
            loaded: !!this.instance,
            resolveState: this.lastResolveState,
            frontStageDepthInvariant: getXRFrontStageDepthTestInvariantReport(this.instance),
            textVisibilityHardened: this.textVisibilityHardened,
            textVisibilityHardenedCount: this.textVisibilityHardenedCount,
            textVisibilityPolicy: 'experience-mode-authored-text-dedicated-double-sided-depth-read-no-depth-write-front-biased',
            highlightName: this.highlight?.name ?? null,
            highlightAvailable: !!this.highlight,
            highlightInvisibleByDefault: !!this.highlight,
            highlightMovingSinglePanel: !!this.highlight,
            headerHoverTarget: this.headerHoverTarget ? {
                sourceName: this.headerHoverTarget.sourceName,
                hitName: this.headerHoverTarget.hit.name,
                size: this.headerHoverTarget.size.toArray(),
                glowPolicy: 'dedicated-interaction-authority-exact-child-geometry-additive-halo',
            } : null,
            hoverVisualPolicy: 'dedicated-environmental-panel-interaction-authority-no-generic-hover-visual-descriptors',
            panelOccluderGlowPolicy: 'no-visual-geometric-occlusion-only',
            headerGlowPolicy: 'interaction-authority-owned-exact-header-child-geometry-additive-halo',
            postSelectionInteractionPolicy: 'retired-after-selection-all-hit-proxies-detached-hidden-ignore-raycast',
            rowTargets: Array.from(this.rowTargets.values()).map((r) => ({
                option: r.option,
                sourceName: r.sourceName,
                hitName: r.hit.name,
                size: r.size.toArray(),
                visualRootName: r.visualRoot.name,
                triggerEnabled: r.activation === 'mode-enabled',
            })),
            exactAuthoredBorderProxyAuthority: true,
            interactionProxySpace: 'XREnvironmentalModeCenteringRoot-authored-local-space',
            panelOcclusionTarget: this.panelOccluder ? {
                sourceName: this.panelOccluder.sourceName,
                hitName: this.panelOccluder.hit.name,
                size: this.panelOccluder.size.toArray(),
                blocksRaycastBehind: true,
            } : null,
            activationPolicy: 'tutorial-environmental-off-trigger-enabled-remember-reserved-disabled',
            enabledExplicitEvents: ['jamos:experience:tutorial-selected', 'jamos:experience:autonomous-selected', 'jamos:experience:off-selected'],
            closePolicy: 'selection-detaches-input-immediately-then-480ms-aqua-origin-scale-then-session-completes',
            blockedActivationCount: this.blockedActivationCount,
            lastBlockedOption: this.lastBlockedOption,
            authoredHighlightOptional: true,
            noDomOverlayFallback: true,
            retiredAfterSelection: Boolean(this.interactionAuthority.getDiagnostics().disposition === 'retired-after-selection'),
        };
    }
    dispose() {
        this.scaleAnimator.dispose();
        this.interactionAuthority.dispose();
        this.prepared = false;
        this.presented = false;
        this.preparePromise = null;
        for (const target of this.rowTargets.values()) {
            try {
                target.hit.geometry.dispose();
            }
            catch { }
        }
        this.rowTargets.clear();
        if (this.headerHoverTarget) {
            try {
                this.headerHoverTarget.hit.geometry.dispose();
            }
            catch { }
            this.headerHoverTarget = null;
        }
        if (this.panelOccluder) {
            try {
                this.panelOccluder.hit.geometry.dispose();
            }
            catch { }
            this.panelOccluder = null;
        }
        this.authored.dispose();
        this.root.parent?.remove(this.root);
    }
    applyAuthoredLocalBoundsFit() {
        if (!this.instance)
            return false;
        this.root.position.set(0, 0, 0);
        this.root.quaternion.identity();
        this.root.scale.setScalar(1);
        this.placementRoot.position.set(0, 0, 0);
        this.placementRoot.quaternion.identity();
        this.placementRoot.scale.setScalar(1);
        this.animationRoot.position.set(0, 0, 0);
        this.animationRoot.quaternion.identity();
        this.centeringRoot.position.set(0, 0, 0);
        this.centeringRoot.quaternion.identity();
        this.centeringRoot.scale.setScalar(1);
        this.root.updateWorldMatrix(true, true);
        const certifiedLocalBounds = this.authored.getCertifiedLocalBounds?.() ?? null;
        const certifiedBounds = boxFromCertifiedLocalBounds(certifiedLocalBounds);
        const bounds = certifiedBounds ?? getBoundsRelativeTo(this.instance, this.centeringRoot);
        const boundsSource = certifiedBounds ? 'build-time-bounds-atlas' : 'runtime-relative-mesh-traversal';
        if (!bounds)
            return false;
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const scale = Math.min(ENVIRONMENT_PANEL_TARGET_WIDTH_METERS / Math.max(0.0001, size.x), ENVIRONMENT_PANEL_TARGET_HEIGHT_METERS / Math.max(0.0001, size.y));
        if (!Number.isFinite(scale) || scale <= 0)
            return false;
        this.centeringRoot.position.set(-center.x, -center.y, -center.z);
        this.placementRoot.scale.setScalar(scale);
        this.root.updateWorldMatrix(true, true);
        // Keep the exact authored world-bounds diagnostic on the historical live-tree
        // traversal. The atlas only replaces the local fit traversal, never runtime
        // world-space diagnostic truth under arbitrary overlay-slot transforms.
        const worldBounds = new THREE.Box3().setFromObject(this.instance);
        const worldSize = worldBounds.getSize(new THREE.Vector3());
        const worldCenter = worldBounds.getCenter(new THREE.Vector3());
        this.rawAuthoredBounds = {
            min: bounds.min.toArray(),
            max: bounds.max.toArray(),
            size: size.toArray(),
            center: center.toArray(),
        };
        this.fittedScale = scale;
        this.worldBoundsAfterFit = {
            min: worldBounds.min.toArray(),
            max: worldBounds.max.toArray(),
            size: worldSize.toArray(),
            center: worldCenter.toArray(),
        };
        this.root.userData.jamosXREnvironmentalPanelRawBounds = this.rawAuthoredBounds;
        this.root.userData.jamosXREnvironmentalPanelBoundsSource = boundsSource;
        this.root.userData.jamosXREnvironmentalPanelFittedScale = scale;
        this.root.userData.jamosXREnvironmentalPanelWorldBoundsAfterFit = this.worldBoundsAfterFit;
        this.root.userData.jamosXREnvironmentalPanelCenteringSpace = 'XREnvironmentalModeCenteringRoot-local-space';
        this.root.userData.jamosXREnvironmentalPanelFinalWorldCenterAuthority = 'XROverlayPanelSlot-world-transform';
        return true;
    }
    hardenAuthoredTextVisibility() {
        if (!this.instance || this.textVisibilityHardened)
            return;
        let count = 0;
        this.instance.traverse((obj) => {
            if (!isExperienceModeTextMesh(obj))
                return;
            const mesh = obj;
            const existing = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
            const authoredGlowColor = resolveExperienceModeAuthoredGlowColor(existing ?? null, mesh);
            mesh.userData.jamosXRExperienceModeAuthoredGlowColor = `#${authoredGlowColor.getHexString()}`;
            mesh.material = makeExperienceModeTextMaterial(existing ?? null, mesh);
            mesh.renderOrder = Math.max(Number(mesh.renderOrder ?? 0), EXPERIENCE_MODE_TEXT_RENDER_ORDER);
            mesh.frustumCulled = false;
            mesh.castShadow = false;
            mesh.receiveShadow = false;
            if (!mesh.userData.jamosXRExperienceModeTextDepthLiftApplied) {
                mesh.position.z += EXPERIENCE_MODE_TEXT_DEPTH_LIFT;
                mesh.userData.jamosXRExperienceModeTextDepthLiftApplied = EXPERIENCE_MODE_TEXT_DEPTH_LIFT;
            }
            mesh.userData.jamosXRExperienceModeTextVisibilityHardened = true;
            mesh.userData.jamosXRHoverGlowRole = 'text';
            mesh.userData.jamosXRExperienceModeTextRenderOrder = EXPERIENCE_MODE_TEXT_RENDER_ORDER;
            mesh.userData.jamosXRExperienceModeTextDepthWrite = false;
            count += 1;
        });
        this.textVisibilityHardened = true;
        this.textVisibilityHardenedCount = count;
        this.root.userData.jamosXRExperienceModeTextVisibilityHardenedCount = count;
        this.root.userData.jamosXRExperienceModeTextVisibilityPolicy = 'dedicated-unlit-double-sided-depth-read-no-depth-write-front-biased';
    }
    resolveComponents() {
        if (!this.instance)
            return;
        const highlight = findByNames(this.instance, ['invisible by default mode selection panel highlight']);
        this.highlight = highlight;
        if (highlight) {
            highlight.visible = false;
            highlight.userData.jamosXRExperienceModeHoverHighlight = true;
            highlight.userData.jamosXRInvisibleByDefault = true;
            setXRBakedUIRootOpacity(highlight, 0);
        }
        this.lastResolveState = highlight ? 'resolved-highlight-and-rows' : 'resolved-rows-no-authored-highlight';
    }
    buildInteractionTargets() {
        if (!this.instance)
            return false;
        if (this.interactionBuilt)
            return this.rowTargets.size === EXPERIENCE_OPTION_PROXY_SOURCES.length && !!this.panelOccluder && !!this.headerHoverTarget;
        this.instance.updateWorldMatrix(true, true);
        this.centeringRoot.updateWorldMatrix(true, true);
        const panelSource = findExactByName(this.instance, EXPERIENCE_MODE_PANEL_OCCLUSION_SOURCE_NAME);
        const panelBounds = panelSource ? getBoundsRelativeTo(panelSource, this.centeringRoot) : null;
        if (!panelSource || !panelBounds || panelBounds.isEmpty()) {
            this.root.userData.jamosXRExperienceModeMissingInteractionSource = EXPERIENCE_MODE_PANEL_OCCLUSION_SOURCE_NAME;
            return false;
        }
        const headerSource = findExactByName(this.instance, EXPERIENCE_MODE_HEADER_SOURCE_NAME);
        const headerBounds = headerSource ? getBoundsRelativeTo(headerSource, this.centeringRoot) : null;
        if (!headerSource || !headerBounds || headerBounds.isEmpty()) {
            this.root.userData.jamosXRExperienceModeMissingInteractionSource = EXPERIENCE_MODE_HEADER_SOURCE_NAME;
            return false;
        }
        const resolvedRows = [];
        for (const spec of EXPERIENCE_OPTION_PROXY_SOURCES) {
            const source = findExactByName(this.instance, spec.sourceName);
            const bounds = source ? getBoundsRelativeTo(source, this.centeringRoot) : null;
            if (!source || !bounds || bounds.isEmpty()) {
                this.root.userData.jamosXRExperienceModeMissingInteractionSource = spec.sourceName;
                return false;
            }
            resolvedRows.push({ spec, source, bounds });
        }
        const panelCenter = panelBounds.getCenter(new THREE.Vector3());
        const panelSize = panelBounds.getSize(new THREE.Vector3());
        const interactionPlaneZ = panelBounds.max.z + EXPERIENCE_MODE_PANEL_PROXY_FRONT_OFFSET;
        const panelHit = new THREE.Mesh(new THREE.PlaneGeometry(panelSize.x, panelSize.y), getSharedXRInvisibleInteractionMaterial());
        panelHit.name = 'XRExperienceModePanelRayOccluder';
        panelHit.position.set(panelCenter.x, panelCenter.y, interactionPlaneZ);
        panelHit.userData.jamosXRInputOnlyHitTarget = true;
        panelHit.userData.jamosXRNoRenderedPixels = true;
        panelHit.userData.jamosXRPrimitiveProxy = true;
        panelHit.userData.jamosXRInputRayOccluder = true;
        panelHit.userData.jamosXRBlocksRaycastBehind = true;
        panelHit.userData.jamosXRExactAuthoredSourceName = EXPERIENCE_MODE_PANEL_OCCLUSION_SOURCE_NAME;
        panelHit.userData.jamosXRExactAuthoredWidth = panelSize.x;
        panelHit.userData.jamosXRExactAuthoredHeight = panelSize.y;
        panelHit.userData.jamosXRFrontStagePanelProfile = 'xr-environmental-settings-panel';
        this.centeringRoot.add(panelHit);
        this.panelOccluder = {
            sourceName: EXPERIENCE_MODE_PANEL_OCCLUSION_SOURCE_NAME,
            source: panelSource,
            hit: panelHit,
            center: panelCenter.clone(),
            size: panelSize.clone(),
        };
        const headerCenter = headerBounds.getCenter(new THREE.Vector3());
        const headerSize = headerBounds.getSize(new THREE.Vector3());
        const headerHit = new THREE.Mesh(new THREE.PlaneGeometry(headerSize.x, headerSize.y), getSharedXRInvisibleInteractionMaterial());
        headerHit.name = 'XRExperienceModeHeaderHoverHit';
        headerHit.position.set(headerCenter.x, headerCenter.y, interactionPlaneZ + EXPERIENCE_MODE_PANEL_PROXY_FRONT_OFFSET * 2);
        headerHit.userData.jamosXRInputOnlyHitTarget = true;
        headerHit.userData.jamosXRNoRenderedPixels = true;
        headerHit.userData.jamosXRPrimitiveProxy = true;
        headerHit.userData.jamosXRExperienceModeHeaderHoverOnly = true;
        headerHit.userData.jamosXRFrontStagePanelProfile = 'xr-environmental-settings-panel';
        headerHit.userData.jamosXRExactAuthoredSourceName = EXPERIENCE_MODE_HEADER_SOURCE_NAME;
        this.centeringRoot.add(headerHit);
        this.headerHoverTarget = {
            sourceName: EXPERIENCE_MODE_HEADER_SOURCE_NAME,
            source: headerSource,
            hit: headerHit,
            center: headerCenter.clone(),
            size: headerSize.clone(),
        };
        for (const { spec, source, bounds } of resolvedRows) {
            const centerLocal = bounds.getCenter(new THREE.Vector3());
            const sizeLocal = bounds.getSize(new THREE.Vector3());
            const hit = new THREE.Mesh(new THREE.PlaneGeometry(sizeLocal.x, sizeLocal.y), getSharedXRInvisibleInteractionMaterial());
            hit.name = `XRExperienceModeRowHit_${spec.option}`;
            hit.position.set(centerLocal.x, centerLocal.y, interactionPlaneZ + EXPERIENCE_MODE_PANEL_PROXY_FRONT_OFFSET);
            hit.userData.jamosXRInputOnlyHitTarget = true;
            hit.userData.jamosXRNoRenderedPixels = true;
            hit.userData.jamosXRPrimitiveProxy = true;
            hit.userData.jamosXRExperienceOption = spec.option;
            hit.userData.jamosXRExperienceActivationPolicy = spec.activation;
            hit.userData.jamosXRTriggerEnabled = spec.activation === 'mode-enabled';
            hit.userData.jamosXRFrontStagePanelProfile = 'xr-environmental-settings-panel';
            hit.userData.jamosXRPanelIsImmersiveCardRailCard = false;
            hit.userData.jamosXRExactAuthoredSourceName = spec.sourceName;
            hit.userData.jamosXRExactAuthoredWidth = sizeLocal.x;
            hit.userData.jamosXRExactAuthoredHeight = sizeLocal.y;
            hit.userData.jamosXRProxyDimensionsAuthority = 'exact-authored-border-width-height';
            hit.userData.jamosXRSegmentedPanelRowContentAuthority = 'exact-authored-border-node';
            this.centeringRoot.add(hit);
            const visualRoot = source.parent ?? source;
            visualRoot.userData.jamosXRHoverGlowOwnership = `environmental-mode-row:${spec.option}`;
            const target = {
                option: spec.option,
                sourceName: spec.sourceName,
                activation: spec.activation,
                source,
                visualRoot,
                hit,
                center: centerLocal.clone(),
                size: sizeLocal.clone(),
            };
            this.rowTargets.set(spec.option, target);
        }
        const interactionReady = this.interactionAuthority.prepare({
            panelRoot: this.root,
            panelOccluder: this.panelOccluder,
            headerTarget: this.headerHoverTarget,
            rowTargets: Array.from(this.rowTargets.values()),
            highlight: this.highlight,
            onActivateOption: (option) => this.activateOption(option),
        });
        if (!interactionReady) {
            this.root.userData.jamosXRExperienceModeMissingInteractionSource = 'dedicated environmental interaction authority';
            return false;
        }
        this.interactionBuilt = true;
        this.lastResolveState = this.highlight
            ? 'resolved-dedicated-interaction-authority-with-authored-highlight'
            : 'resolved-dedicated-interaction-authority-no-authored-highlight';
        this.root.userData.jamosXRExperienceModeInteractionGeometryAuthority = 'exact-glb-border-nodes-dedicated-interaction-authority';
        this.root.userData.jamosXRExperienceModePanelRayOcclusionAuthority = 'ExperienceModePanel_ROOT-full-authored-bounds-geometric-ray-occluder';
        this.interactionAuthority.setPresented(false, 'interaction-targets-built-hidden');
        return true;
    }
    applyOverlaySlotLocalIdentityPose() {
        this.root.position.set(0, 0, 0);
        this.root.quaternion.identity();
        this.root.scale.set(1, 1, 1);
        this.root.updateMatrix();
        this.root.userData.jamosXREnvironmentalPanelLocalPoseAuthority = 'XROverlayPanelSlot-local-origin-assigned-once-at-construction';
    }
    retireInteractionForSelection(reason) {
        const diagnostics = this.interactionAuthority.getDiagnostics();
        if (diagnostics.disposition === 'retired-after-selection')
            return false;
        this.interactionAuthority.retire(reason);
        this.root.userData.jamosXRExperienceModePanelRetiredAfterSelection = true;
        this.root.userData.jamosXRExperienceModePanelRetirementReason = reason;
        this.root.userData.jamosXRExperienceModePanelRetiredAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
        return true;
    }
    finalizeRetirement(reason) {
        this.visibleWanted = false;
        this.interactionAuthority.setPresented(false, `${reason}:finalize-retirement`);
        this.scaleAnimator.snapClosed(`${reason}:finalize-retirement-origin`);
        this.root.visible = false;
        this.presented = false;
        this.presentationPhase = 'closed';
        this.authored.setVisible(false, `${reason}:retired-after-selection`);
        this.root.userData.jamosXREnvironmentalPanelVisible = false;
        this.root.userData.jamosXREnvironmentalPanelPresentationPhase = this.presentationPhase;
    }
    activateOption(option) {
        if (this.interactionAuthority.getDiagnostics().disposition !== 'available')
            return;
        const selection = EXPERIENCE_MODE_SELECTIONS[option];
        if (!selection) {
            this.blockedActivationCount += 1;
            this.lastBlockedOption = option;
            this.root.userData.jamosXRLastBlockedExperienceOption = option;
            return;
        }
        const reason = `${selection.reason}:xr-native-mesh-confirmed`;
        if (!this.retireInteractionForSelection(reason))
            return;
        this.visibleWanted = false;
        this.selectedOption = option;
        this.presentationPhase = 'closing';
        this.root.userData.jamosXREnvironmentalPanelPresentationPhase = this.presentationPhase;
        const revision = ++this.selectionRevision;
        dispatchJamOSExplicitExperienceMode(selection.mode, {
            source: 'XRExperienceModeMeshPanelPresenter',
            reason,
            xrNativeMeshPanel: true,
            activationPolicy: 'tutorial-environmental-off-explicit-selection',
        });
        publishJamOSXRSemanticSoundEvent('control-committed', `XRExperienceModeMeshPanelPresenter:${selection.soundId}`, `xr-control:environmental-mode:${selection.soundId}`);
        void this.scaleAnimator.startClose(`${reason}:aqua-close`).then((completed) => {
            if (!completed || revision !== this.selectionRevision || this.presentationPhase !== 'closing')
                return;
            this.finalizeRetirement(`${reason}:aqua-close-complete`);
            this.options.onSelectionCloseComplete?.({
                option,
                mode: selection.mode,
                reason: `${reason}:aqua-close-complete`,
            });
        });
    }
}
