import * as THREE from 'three';
import { attachXRInteractionTarget, batchXRInteractionTargetMutation, detachXRInteractionTarget, notifyXRInteractionTargetStateChanged } from '../../XRInteractionTargets.js';
import { sharedJamOSXRAssetRegistry } from '../assets/JamOSXRAssetRegistry.js';
import { getSharedXRInvisibleInteractionMaterial } from '../assets/JamOSXRBakedUILuminanceAuthority.js';
import { XRAquaOriginScaleAnimator } from '../animation/XRAquaOriginScaleAnimator.js';
import { enforceXRFrontStageDepthTestInvariant, getXRFrontStageDepthTestInvariantReport, markXRFrontStagePanelAuthority } from '../surfaces/XRFrontStagePanelAuthority.js';
import { XRWebSnapshotSurface } from './XRWebSnapshotSurface.js';
import { XRContactEmailComposerSurface } from './XRContactEmailComposerSurface.js';

const ASSET_ID = 'xr-contact-web-front-stage-overlay';
const PANEL_ROOT_NAME = 'XR contact section web front stage overlay';
const INFORMATION_PANEL_NAME = 'information_panel';
const OUTER_FRAME_NAME = 'outer_frame 1';
const INNER_FRAME_NAME = 'inner_frame 1';
const CLOSE_ROOT_NAME = 'Xr_contact_instructions_panel__Header_CloseButton';
const RETURN_DEFAULT_ROOT_NAME = 'XR contact instructions default scale button';
const MAXIMIZE_ROOT_NAME = 'XR contact instructions maximize button';
const TARGET_FRAME_WIDTH_METERS = 1.08;
const TARGET_FRAME_HEIGHT_METERS = 0.64;
const CONTENT_FRONT_EPSILON_METERS = 0.0035;
const CONTENT_HIT_FRONT_EPSILON_METERS = 0.0025;
// The authored information_panel source mesh uses a 0.04 radius over a 1.20
// local-height profile. Preserve that vertical corner proportion on the generated
// rounded surface instead of choosing an unrelated generic browser radius.
const CONTENT_CORNER_RADIUS_TO_HEIGHT = 0.04 / 1.20;
const DEFAULT_SCALE = 1;
const MAXIMIZED_SCALE = 1.65;
const SCALE_TRANSITION_MS = 480;
const SCALE_SETTLE_EPSILON = 0.0001;

function runtimeNow() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function normalizeName(value) {
    return String(value ?? '').trim().toLowerCase().replace(/[\s_-]+/g, '');
}

function findNamed(root, expected) {
    const target = normalizeName(expected);
    let found = null;
    root?.traverse?.((node) => {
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
        if (!node.isMesh || !node.geometry)
            return;
        if (!node.geometry.boundingBox)
            node.geometry.computeBoundingBox();
        const source = node.geometry.boundingBox;
        if (!source || source.isEmpty())
            return;
        relative.multiplyMatrices(inverse, node.matrixWorld);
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

function easeInOutCubic(value) {
    const t = THREE.MathUtils.clamp(value, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}


function createControlHoverDescriptor(action, root) {
    return {
        root,
        profile: 'selection-icon',
        colorMode: 'native',
        ownershipKey: `xr-contact-web-snapshot:${action}`,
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
 * PASS69.461 Contact presentation authority. The uploaded landscape GLB owns the
 * authored shell only; a generated rounded XRWebSnapshotSurface clamps over its
 * information_panel and owns all dynamic snapshot/email pixels and interaction.
 */
export class XRContactWebSnapshotPresenter {
    constructor(options) {
        this.options = options;
        this.overlayPanelSlot = options.overlayPanelSlot;
        this.isRequestCurrent = options.isRequestCurrent ?? (() => true);
        this.onClose = options.onClose ?? (() => {});
        this.onFrameWorkRequest = options.onFrameWorkRequest ?? (() => {});
        this.root = new THREE.Group();
        this.root.name = 'XRContactWebSnapshotPresenterRoot';
        this.placementRoot = new THREE.Group();
        this.placementRoot.name = 'XRContactWebSnapshotPlacementRoot';
        this.animationRoot = new THREE.Group();
        this.animationRoot.name = 'XRContactWebSnapshotAquaOriginScaleRoot';
        this.modeScaleRoot = new THREE.Group();
        this.modeScaleRoot.name = 'XRContactWebSnapshotModeScaleRoot';
        this.centeringRoot = new THREE.Group();
        this.centeringRoot.name = 'XRContactWebSnapshotCenteringRoot';
        this.root.add(this.placementRoot);
        this.placementRoot.add(this.animationRoot);
        this.animationRoot.add(this.modeScaleRoot);
        this.modeScaleRoot.add(this.centeringRoot);
        this.overlayPanelSlot.add(this.root);
        this.root.visible = false;
        this.root.userData.jamosXRVisualOwner = 'XRContactWebSnapshotPresenter';
        this.root.userData.jamosXRLogicOwner = 'XRContactWebSnapshotPresenter';
        this.root.userData.jamosXRSemanticRole = 'contact-web-snapshot-overlay';
        this.root.userData.jamosXRStageAnchored = true;
        this.root.userData.jamosXRHeadLocked = false;
        this.root.userData.jamosXRNoCameraParent = true;
        this.root.userData.jamosXRDirectOverlaySlotChild = true;
        this.root.userData.jamosXRAuthoredGLBPresentationGeometryImmutable = true;
        this.root.userData.jamosXRGeneratedContentSurfaceClampedOverInformationPanel = true;
        this.root.userData.jamosXRUpdatePolicy = 'event-driven-finite-aqua-mode-scale-and-scroll-inertia';
        markXRFrontStagePanelAuthority(this.root, 'contact-web-snapshot-panel', 'contact-web-snapshot-presenter-constructor');
        this.scaleAnimator = new XRAquaOriginScaleAnimator(this.animationRoot, {
            openDurationMs: 560,
            closeDurationMs: 480,
            closedScale: 0.001,
            openOvershootScale: 1.075,
            openSettleScale: 0.985,
            closeAnticipationScale: 1.05,
            requestFrame: (reason) => this.requestFrame(reason),
        });
        this.modeScaleRoot.scale.setScalar(DEFAULT_SCALE);
        this.instance = null;
        this.panelRoot = null;
        this.outerFrame = null;
        this.innerFrame = null;
        this.informationPanel = null;
        this.closeRoot = null;
        this.returnDefaultRoot = null;
        this.maximizeRoot = null;
        this.controls = null;
        this.targetsAttached = false;
        this.surface = null;
        this.emailSurface = null;
        this.activeContentKind = 'web-snapshot';
        this.openWanted = false;
        this.lifecycleState = 'unloaded';
        this.requestRevision = 0;
        this.scaleMode = 'default';
        this.scalePhase = 'default-idle';
        this.scaleTransition = null;
        this.fittedScale = 1;
        this.contentBounds = null;
        this.lastReason = 'constructed-dormant';
        this.suspendedAtMs = 0;
        this.pendingDocumentRequest = null;
        this.pendingDocumentRevision = 0;
        this.documentCommitRequestedSnapshotId = null;
        this.shellPrewarmPromise = null;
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
        this.root.userData.jamosXRDirectOverlaySlotChild = true;
    }

    prewarmShellAsset(reason = 'contact-web-snapshot-hover-prewarm') {
        // PASS69.471: hover may warm only the small authored landscape shell GLB.
        // Never fetch/decode local snapshot pages, create raster canvases, or reveal UI here.
        if (!this.shellPrewarmPromise) {
            this.shellPrewarmPromise = sharedJamOSXRAssetRegistry.ensure(ASSET_ID)
                .finally(() => { this.shellPrewarmPromise = null; });
        }
        this.root.userData.jamosXRContactShellPrewarmReason = reason;
        return this.shellPrewarmPromise;
    }

    async materializeDocument(request, reason = 'contact-web-snapshot-document-commit', revision = this.requestRevision) {
        if (!request || !this.surface || this.activeContentKind !== 'web-snapshot' || !this.openWanted || this.lifecycleState !== 'open')
            return false;
        if (!this.isCurrent(revision, request))
            return false;
        this.pendingDocumentRequest = null;
        this.pendingDocumentRevision = 0;
        this.documentCommitRequestedSnapshotId = null;
        this.root.userData.jamosXRContactDocumentMaterializationState = 'starting';
        this.root.userData.jamosXRContactDocumentMaterializationReason = reason;
        void this.surface.open({
            pdfUrl: request.pdfUrl,
            pageUrls: request.pageUrls ?? [],
            title: request.title,
            snapshotId: request.snapshotId,
            snapshotRevision: request.snapshotRevision,
        }).then((accepted) => {
            if (!this.isCurrent(revision, request))
                return;
            this.root.userData.jamosXRContactDocumentMaterializationState = accepted ? 'ready-or-rendering' : 'rejected';
        }).catch((error) => {
            if (!this.isCurrent(revision, request))
                return;
            this.root.userData.jamosXRContactDocumentMaterializationState = 'failed';
            this.root.userData.jamosXRContactDocumentMaterializationError = error instanceof Error ? error.message : String(error ?? 'unknown');
        });
        return true;
    }

    commitStagedDocument(snapshotId, reason = 'external-handoff-staged-document-commit') {
        const id = String(snapshotId ?? '');
        if (!id)
            return false;
        const pending = this.pendingDocumentRequest;
        if (pending && String(pending.snapshotId ?? '') === id && this.lifecycleState === 'open')
            return this.materializeDocument(pending, reason, this.pendingDocumentRevision || this.requestRevision);
        // The OS/browser can return before the shell's async GLB/Aqua preparation
        // finishes. Record the commit against the snapshot identity; requestOpen()
        // consumes it immediately after the shell reaches its stable open state.
        this.documentCommitRequestedSnapshotId = id;
        this.root.userData.jamosXRContactDocumentMaterializationState = 'commit-queued-until-shell-open';
        this.root.userData.jamosXRContactDocumentMaterializationReason = reason;
        return true;
    }

    async requestOpen(request) {
        const revision = ++this.requestRevision;
        this.openWanted = true;
        this.lastReason = request?.reason ?? 'contact-web-snapshot-open';
        this.lifecycleState = 'loading-shell';
        this.reapplyPlacement();
        const mounted = await this.ensureMounted(revision, request);
        if (!mounted || !this.isCurrent(revision, request))
            return false;
        this.root.visible = true;
        this.instance.visible = true;
        this.activeContentKind = request?.contentKind === 'email-composer' ? 'email-composer' : 'web-snapshot';
        const webContentActive = this.activeContentKind === 'web-snapshot';
        this.surface.root.visible = webContentActive;
        this.emailSurface.root.visible = !webContentActive;
        if (webContentActive) {
            this.surface.prepareLoading({
                title: request.title,
                snapshotId: request.snapshotId,
                snapshotRevision: request.snapshotRevision,
            });
        }
        else {
            this.emailSurface.prepare(request?.emailDraft ?? {});
        }
        this.root.userData.jamosXRContactActiveContentKind = this.activeContentKind;
        this.scaleTransition = null;
        this.scaleMode = 'default';
        this.scalePhase = 'default-idle';
        this.modeScaleRoot.scale.setScalar(DEFAULT_SCALE);
        this.syncScaleControlVisibility('open-prepare');
        this.surface.setInteractionActive(false, 'aqua-opening');
        this.emailSurface.setInteractionActive(false, 'aqua-opening');
        this.detachControlTargets();
        this.scaleAnimator.snapClosed(`${this.lastReason}:entry-origin`);
        this.lifecycleState = 'opening';
        this.root.userData.jamosXRContactPanelTransition = 'aqua-opening';
        sharedJamOSXRAssetRegistry.setDormancy(this.instance, 'animating', `${this.lastReason}:aqua-opening`);
        this.requestFrame('contact-web-snapshot-aqua-opening-armed');
        const opened = await this.scaleAnimator.startOpen(`${this.lastReason}:aqua-open`);
        if (!opened || !this.isCurrent(revision, request))
            return false;
        this.lifecycleState = 'open';
        this.root.userData.jamosXRContactPanelTransition = 'open-settled';
        this.attachControlTargets();
        this.getActiveContentSurface()?.setInteractionActive?.(true, 'aqua-open-settled');
        this.syncScaleControlVisibility('aqua-open-settled');
        sharedJamOSXRAssetRegistry.setDormancy(this.instance, 'visible-idle', `${this.lastReason}:aqua-open-settled`);
        if (this.activeContentKind === 'web-snapshot') {
            const deferDocument = request?.deferDocumentMaterialization === true;
            const queuedCommitMatches = String(this.documentCommitRequestedSnapshotId ?? '') === String(request?.snapshotId ?? '');
            if (deferDocument && !queuedCommitMatches) {
                // A deliberately staged web snapshot may keep the shell open while
                // local page materialization waits for explicit resume ownership.
                this.pendingDocumentRequest = request;
                this.pendingDocumentRevision = revision;
                this.root.userData.jamosXRContactDocumentMaterializationState = 'staged-shell-open-local-pages-deferred';
            }
            else {
                await this.materializeDocument(request, queuedCommitMatches
                    ? 'queued-external-handoff-commit-after-shell-open'
                    : 'card-body-shell-open-commit', revision);
            }
        }
        else {
            this.pendingDocumentRequest = null;
            this.pendingDocumentRevision = 0;
            this.documentCommitRequestedSnapshotId = null;
            this.root.userData.jamosXRContactDocumentMaterializationState = 'not-applicable-email-composer';
        }
        this.requestFrame('contact-web-snapshot-open-settled');
        return true;
    }

    async requestClose(reason = 'contact-web-snapshot-close') {
        if (!this.instance || this.lifecycleState === 'closed' || this.lifecycleState === 'unloaded') {
            this.root.visible = false;
            return;
        }
        this.openWanted = false;
        ++this.requestRevision;
        this.lastReason = reason;
        this.pendingDocumentRequest = null;
        this.pendingDocumentRevision = 0;
        this.documentCommitRequestedSnapshotId = null;
        this.detachControlTargets();
        // Cancel snapshot fetch/decode/raster ownership immediately, but keep the last
        // composited CanvasTexture visible while the whole cohort Aqua-closes.
        this.surface?.beginClose?.(`${reason}:cancel-expensive-work`);
        this.emailSurface?.beginClose?.(`${reason}:email-interaction-off`);
        this.lifecycleState = 'closing';
        this.root.userData.jamosXRContactPanelTransition = 'aqua-closing';
        this.settleScaleTransitionForClose(`${reason}:settle-mode-scale`);
        sharedJamOSXRAssetRegistry.setDormancy(this.instance, 'animating', `${reason}:aqua-close`);
        this.requestFrame('contact-web-snapshot-aqua-closing-armed');
        const completed = await this.scaleAnimator.startClose(`${reason}:aqua-close`);
        if (!completed)
            return;
        await this.surface?.close?.(`${reason}:origin-scale-complete`);
        await this.emailSurface?.close?.(`${reason}:origin-scale-complete`);
        this.root.visible = false;
        if (this.instance) {
            this.instance.visible = false;
            sharedJamOSXRAssetRegistry.setDormancy(this.instance, 'loaded-hidden', `${reason}:closed`);
        }
        if (this.lifecycleState !== 'disposed')
            this.lifecycleState = 'closed';
        this.root.userData.jamosXRContactPanelTransition = 'closed-settled';
        this.onClose(reason);
        this.requestFrame('contact-web-snapshot-close-complete');
    }

    async ensureMounted(revision, request) {
        if (this.instance && this.surface && this.emailSurface && this.controls)
            return true;
        // Never reuse a half-mounted shell with missing Contact-owned controls/content.
        if (this.instance || this.surface || this.emailSurface || this.controls || this.maximizeRoot)
            this.teardownPreparedShell('incomplete-mount-retry');
        const prototype = await sharedJamOSXRAssetRegistry.ensure(ASSET_ID);
        if (!prototype || !this.isCurrent(revision, request)) {
            this.lifecycleState = prototype ? 'stale' : 'failed';
            return false;
        }
        const instance = sharedJamOSXRAssetRegistry.createInstance(ASSET_ID, {
            name: 'XRContactWebSnapshotAuthoredInstance',
            renderOrder: 140,
        });
        if (!instance)
            return false;
        this.centeringRoot.add(instance);
        // Keep the authored shell completely hidden until its full shell/content/
        // authored-control cohort has mounted; no pre-Aqua partial panel is exposed.
        instance.visible = false;
        enforceXRFrontStageDepthTestInvariant(instance, 'contact-web-snapshot-panel', 'contact-web-snapshot-shell-mounted');
        this.instance = instance;
        this.panelRoot = findNamed(instance, PANEL_ROOT_NAME) ?? instance;
        this.outerFrame = findNamed(this.panelRoot, OUTER_FRAME_NAME);
        this.innerFrame = findNamed(this.panelRoot, INNER_FRAME_NAME);
        this.informationPanel = findNamed(this.panelRoot, INFORMATION_PANEL_NAME);
        this.closeRoot = findNamed(this.panelRoot, CLOSE_ROOT_NAME);
        this.returnDefaultRoot = findNamed(this.panelRoot, RETURN_DEFAULT_ROOT_NAME);
        this.maximizeRoot = findNamed(this.panelRoot, MAXIMIZE_ROOT_NAME);
        if (!this.outerFrame || !this.informationPanel || !this.closeRoot || !this.returnDefaultRoot || !this.maximizeRoot) {
            this.lifecycleState = 'failed';
            this.teardownPreparedShell('missing-required-authored-roots');
            return false;
        }
        const rawBounds = boundsRelativeTo(this.outerFrame, instance);
        if (!rawBounds) {
            this.lifecycleState = 'failed';
            this.teardownPreparedShell('missing-outer-frame-bounds');
            return false;
        }
        const rawSize = rawBounds.getSize(new THREE.Vector3());
        const fit = Math.min(
            TARGET_FRAME_WIDTH_METERS / Math.max(0.001, rawSize.x),
            TARGET_FRAME_HEIGHT_METERS / Math.max(0.001, rawSize.y),
        );
        instance.scale.setScalar(fit);
        instance.updateWorldMatrix(true, true);
        const fittedBounds = boundsRelativeTo(this.outerFrame, this.centeringRoot);
        const fittedCenter = fittedBounds?.getCenter(new THREE.Vector3()) ?? new THREE.Vector3();
        instance.position.sub(fittedCenter);
        instance.updateWorldMatrix(true, true);
        this.fittedScale = fit;
        markXRFrontStagePanelAuthority(instance, 'contact-web-snapshot-panel', 'contact-authored-shell-fitted');
        const contentBounds = boundsRelativeTo(this.informationPanel, this.centeringRoot);
        if (!contentBounds) {
            this.lifecycleState = 'failed';
            this.teardownPreparedShell('missing-information-panel-bounds');
            return false;
        }
        const contentSize = contentBounds.getSize(new THREE.Vector3());
        const contentCenter = contentBounds.getCenter(new THREE.Vector3());
        const worldWidth = Math.max(0.1, contentSize.x);
        const worldHeight = Math.max(0.1, contentSize.y);
        const cornerRadius = Math.min(worldHeight * CONTENT_CORNER_RADIUS_TO_HEIGHT, Math.min(worldWidth, worldHeight) * 0.09);
        this.contentBounds = {
            width: worldWidth,
            height: worldHeight,
            aspect: worldWidth / Math.max(0.0001, worldHeight),
            center: contentCenter.toArray(),
            min: contentBounds.min.toArray(),
            max: contentBounds.max.toArray(),
            cornerRadius,
        };
        this.surface = new XRWebSnapshotSurface({
            parent: this.centeringRoot,
            width: worldWidth,
            height: worldHeight,
            cornerRadius,
            visualZ: 0,
            hitZOffset: CONTENT_HIT_FRONT_EPSILON_METERS,
            textureWidthPx: 3072,
            onFrameWorkRequest: (reason) => this.requestFrame(reason),
        });
        this.surface.setLocalPosition(contentCenter.x, contentCenter.y, contentBounds.max.z + CONTENT_FRONT_EPSILON_METERS);
        this.surface.root.visible = false;
        this.emailSurface = new XRContactEmailComposerSurface({
            parent: this.centeringRoot,
            // PASS69.480: keyboard follows Aqua through animationRoot, but remains
            // outside modeScaleRoot so panel Maximize never scales the keyboard.
            keyboardParent: this.animationRoot,
            width: worldWidth,
            height: worldHeight,
            cornerRadius,
            visualZ: 0,
            hitZOffset: CONTENT_HIT_FRONT_EPSILON_METERS,
            textureHeightPx: 1400,
            requestFiniteFrameWork: (reason) => this.requestFrame(reason),
            pulse: this.options.pulse ?? (() => {}),
        });
        this.emailSurface.setLocalPosition(contentCenter.x, contentCenter.y, contentBounds.max.z + CONTENT_FRONT_EPSILON_METERS);
        this.emailSurface.root.visible = false;
        if (!this.isCurrent(revision, request)) {
            this.teardownPreparedShell('stale-after-authored-control-mount');
            this.lifecycleState = 'stale';
            return false;
        }
        this.maximizeRoot.userData.jamosXRContactPanelScaleControl = 'maximize';
        this.returnDefaultRoot.userData.jamosXRContactPanelScaleControl = 'return-default';
        this.controls = {
            close: this.createControlBinding('close', this.closeRoot, () => this.options.onRequestClose?.('contact-web-snapshot-close-button')),
            maximize: this.createControlBinding('maximize', this.maximizeRoot, () => this.requestScaleMode('maximized', 'contact-web-snapshot-maximize')),
            returnDefault: this.createControlBinding('return-default', this.returnDefaultRoot, () => this.requestScaleMode('default', 'contact-web-snapshot-return-default')),
        };
        this.syncScaleControlVisibility('authored-controls-installed');
        instance.visible = false;
        this.surface.root.visible = false;
        this.emailSurface.root.visible = false;
        sharedJamOSXRAssetRegistry.setDormancy(instance, 'loaded-hidden', 'contact-web-snapshot-mounted');
        this.lifecycleState = 'prepared';
        return true;
    }

    clearAuthoredReferences() {
        this.panelRoot = null;
        this.outerFrame = null;
        this.innerFrame = null;
        this.informationPanel = null;
        this.closeRoot = null;
        this.returnDefaultRoot = null;
        this.maximizeRoot = null;
        this.contentBounds = null;
        this.fittedScale = 1;
    }

    teardownPreparedShell(reason = 'teardown-prepared-shell') {
        this.detachControlTargets();
        if (this.controls) {
            for (const binding of Object.values(this.controls)) {
                binding.proxy.removeFromParent();
                binding.proxy.geometry.dispose();
            }
        }
        this.controls = null;
        this.surface?.dispose?.();
        this.surface = null;
        this.emailSurface?.dispose?.();
        this.emailSurface = null;
        this.activeContentKind = 'web-snapshot';
        this.releaseAuthoredInstance(reason);
        this.clearAuthoredReferences();
    }

    releaseAuthoredInstance(reason) {
        if (!this.instance)
            return;
        this.instance.removeFromParent();
        sharedJamOSXRAssetRegistry.setDormancy(this.instance, 'disposed', reason);
        sharedJamOSXRAssetRegistry.releaseInstance(this.instance);
        this.instance = null;
    }

    createControlBinding(action, visualRoot, activate) {
        const bounds = boundsRelativeTo(visualRoot, this.centeringRoot);
        const size = bounds?.getSize(new THREE.Vector3()) ?? new THREE.Vector3(0.08, 0.08, 0.01);
        const center = bounds?.getCenter(new THREE.Vector3()) ?? new THREE.Vector3();
        const proxy = new THREE.Mesh(
            new THREE.BoxGeometry(Math.max(0.055, size.x * 1.22), Math.max(0.055, size.y * 1.22), Math.max(0.018, size.z * 1.7)),
            getSharedXRInvisibleInteractionMaterial(),
        );
        proxy.name = `XRContactWebSnapshot_${action}_HitProxy`;
        proxy.position.copy(center);
        proxy.position.z = Math.max(center.z, bounds?.max.z ?? center.z) + 0.008;
        proxy.visible = false;
        proxy.userData.jamosXRHitProxy = true;
        proxy.userData.jamosXRPrimitiveProxy = true;
        proxy.userData.jamosXRInputOnlyHitTarget = true;
        proxy.userData.jamosXRNoRenderedPixels = true;
        proxy.userData.jamosXRInputActive = false;
        proxy.userData.ignoreXRRaycast = true;
        proxy.userData.jamosXRPrimitiveProxyGroup = 'contact-web-snapshot-authored-controls';
        this.centeringRoot.add(proxy);
        return {
            action,
            visualRoot,
            proxy,
            activate,
            targetId: `xr-contact-web-snapshot-${action}`,
            target: {
                id: `xr-contact-web-snapshot-${action}`,
                kind: 'xr-contact-web-snapshot-control',
                object: proxy,
                root: this.root,
                layer: 'XR_UI_TARGETS',
                priority: 120,
                blocksRaycastBehind: true,
                acceptedModalities: ['controller'],
                acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
                hoverVisual: createControlHoverDescriptor(action, visualRoot),
                activate,
                onHoverChange: (hovered) => { proxy.userData.jamosXRHovered = !!hovered; },
                onPressChange: (pressed) => { proxy.userData.jamosXRPressed = !!pressed; },
                getRaycastObjects: () => this.isControlInteractionActive()
                    && proxy.visible
                    && !proxy.userData.ignoreXRRaycast
                    ? [proxy]
                    : [],
            },
        };
    }

    attachControlTargets() {
        if (this.targetsAttached || !this.controls)
            return;
        batchXRInteractionTargetMutation('xr-contact-web-snapshot-target-attach', () => {
            for (const binding of Object.values(this.controls))
                attachXRInteractionTarget(binding.proxy, binding.target);
        });
        this.targetsAttached = true;
        this.syncScaleControlVisibility('targets-attached');
    }

    detachControlTargets() {
        if (!this.targetsAttached || !this.controls)
            return;
        batchXRInteractionTargetMutation('xr-contact-web-snapshot-target-detach', () => {
            for (const binding of Object.values(this.controls))
                detachXRInteractionTarget(binding.proxy);
        });
        this.targetsAttached = false;
        this.syncScaleControlVisibility('targets-detached');
    }

    isControlInteractionActive() {
        return this.lifecycleState === 'open'
            && this.openWanted
            && this.root.visible
            && !!this.instance
            && this.targetsAttached;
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

    requestScaleMode(mode, reason) {
        if (!this.isControlInteractionActive() || this.scaleTransition)
            return false;
        const targetMode = mode === 'maximized' ? 'maximized' : 'default';
        if (targetMode === this.scaleMode)
            return false;
        const targetScale = targetMode === 'maximized' ? MAXIMIZED_SCALE : DEFAULT_SCALE;
        const currentScale = Math.max(0.0001, Number(this.modeScaleRoot.scale.x) || DEFAULT_SCALE);
        const distance = Math.abs(targetScale - currentScale);
        if (distance <= SCALE_SETTLE_EPSILON) {
            this.applyScaleModeImmediate(targetMode, `${reason}:already-at-target`);
            return true;
        }
        this.scalePhase = targetMode === 'maximized' ? 'maximizing' : 'restoring-default';
        this.scaleTransition = {
            from: currentScale,
            to: targetScale,
            startedAtMs: runtimeNow(),
            durationMs: SCALE_TRANSITION_MS * distance / (MAXIMIZED_SCALE - DEFAULT_SCALE),
            targetMode,
            reason,
        };
        this.syncScaleControlVisibility(`${reason}:transition-start`);
        sharedJamOSXRAssetRegistry.setDormancy(this.instance, 'animating', reason);
        this.requestFrame('contact-web-snapshot-mode-scale-start');
        return true;
    }

    updateModeScale(nowInput) {
        const transition = this.scaleTransition;
        if (!transition)
            return false;
        const linear = THREE.MathUtils.clamp((nowInput - transition.startedAtMs) / Math.max(1, transition.durationMs), 0, 1);
        this.modeScaleRoot.scale.setScalar(THREE.MathUtils.lerp(transition.from, transition.to, easeInOutCubic(linear)));
        this.modeScaleRoot.updateMatrixWorld(true);
        if (linear < 1 - SCALE_SETTLE_EPSILON) {
            this.requestFrame('contact-web-snapshot-mode-scale-active');
            return true;
        }
        const completedMode = transition.targetMode;
        this.scaleTransition = null;
        this.scaleMode = completedMode;
        this.scalePhase = completedMode === 'maximized' ? 'maximized-idle' : 'default-idle';
        this.modeScaleRoot.scale.setScalar(completedMode === 'maximized' ? MAXIMIZED_SCALE : DEFAULT_SCALE);
        this.modeScaleRoot.updateMatrixWorld(true);
        this.syncScaleControlVisibility('contact-web-snapshot-mode-scale-complete');
        sharedJamOSXRAssetRegistry.setDormancy(this.instance, 'visible-idle', 'contact-web-snapshot-mode-scale-complete');
        // No PDF reraster occurs during the transform. Current high-resolution raster
        // remains valid; a future quality policy may refresh only after this settle.
        this.root.userData.jamosXRWebSnapshotLastScaleSettled = completedMode;
        return true;
    }

    applyScaleModeImmediate(mode, reason) {
        this.scaleTransition = null;
        this.scaleMode = mode;
        this.scalePhase = mode === 'maximized' ? 'maximized-idle' : 'default-idle';
        this.modeScaleRoot.scale.setScalar(mode === 'maximized' ? MAXIMIZED_SCALE : DEFAULT_SCALE);
        this.modeScaleRoot.updateMatrixWorld(true);
        this.syncScaleControlVisibility(reason);
    }

    settleScaleTransitionForClose(reason) {
        const targetMode = this.scaleTransition?.targetMode ?? this.scaleMode;
        this.applyScaleModeImmediate(targetMode, reason);
    }

    syncScaleControlVisibility(reason) {
        if (!this.controls)
            return;
        const interactionActive = this.isControlInteractionActive();
        const scaleIdle = this.scalePhase === 'default-idle' || this.scalePhase === 'maximized-idle';
        const showMaximize = scaleIdle && this.scaleMode === 'default';
        const showReturnDefault = scaleIdle && this.scaleMode === 'maximized';
        this.controls.close.visualRoot.visible = true;
        this.controls.maximize.visualRoot.visible = showMaximize;
        this.controls.returnDefault.visualRoot.visible = showReturnDefault;
        this.setProxyInteractive(this.controls.close.proxy, interactionActive, `${reason}:close`);
        this.setProxyInteractive(this.controls.maximize.proxy, interactionActive && showMaximize, `${reason}:maximize`);
        this.setProxyInteractive(this.controls.returnDefault.proxy, interactionActive && showReturnDefault, `${reason}:return-default`);
    }

    getActiveContentSurface() {
        return this.activeContentKind === 'email-composer' ? this.emailSurface : this.surface;
    }

    update(nowInput = runtimeNow()) {
        if (this.lifecycleState === 'disposed' || this.suspendedAtMs > 0)
            return false;
        const now = Number(nowInput) || runtimeNow();
        let changed = this.scaleAnimator.update(now);
        changed = this.updateModeScale(now) || changed;
        changed = this.getActiveContentSurface()?.update?.(now) || changed;
        return changed;
    }

    hasActiveFrameWork() {
        if (this.suspendedAtMs > 0)
            return false;
        return this.scaleAnimator.hasActiveFrameWork()
            || this.scaleTransition !== null
            || !!this.getActiveContentSurface()?.hasActiveFrameWork?.();
    }

    claimDirectionalInput(controllers, nowInput) {
        if (this.lifecycleState !== 'open')
            return { kind: 'passed', reason: 'contact-web-snapshot-not-open' };
        return this.getActiveContentSurface()?.claimDirectionalInput?.(controllers, nowInput)
            ?? { kind: 'passed', reason: 'contact-panel-content-surface-missing' };
    }

    hasDirectionalInputWork(controllers) {
        if (this.lifecycleState !== 'open' || this.activeContentKind !== 'web-snapshot')
            return false;
        return !!this.surface?.hasDirectionalInputWork?.(controllers);
    }

    getInteractiveRoots() {
        const roots = [];
        if (this.controls) {
            for (const binding of Object.values(this.controls)) {
                if (binding.proxy.visible && !binding.proxy.userData.ignoreXRRaycast)
                    roots.push(binding.proxy);
            }
        }
        roots.push(...(this.getActiveContentSurface()?.getInteractiveRoots?.() ?? []));
        return roots;
    }

    handleVisibilitySuspended(reason = 'xr-visibility-suspended') {
        if (this.suspendedAtMs > 0)
            return;
        this.suspendedAtMs = runtimeNow();
        this.getActiveContentSurface()?.suspend?.(reason);
        this.root.userData.jamosXRVisibilitySuspended = true;
        this.root.userData.jamosXRVisibilitySuspendReason = reason;
    }

    handleVisibilityResumed(reason = 'xr-visibility-resumed') {
        if (this.suspendedAtMs <= 0) {
            this.getActiveContentSurface()?.resume?.(reason);
            return;
        }
        const now = runtimeNow();
        const pausedFor = Math.max(0, now - this.suspendedAtMs);
        this.suspendedAtMs = 0;
        if (this.scaleAnimator.hasActiveFrameWork())
            this.scaleAnimator.startedAtMs += pausedFor;
        if (this.scaleTransition)
            this.scaleTransition.startedAtMs += pausedFor;
        this.getActiveContentSurface()?.resume?.(reason);
        this.root.userData.jamosXRVisibilitySuspended = false;
        this.root.userData.jamosXRVisibilityResumeReason = reason;
        this.root.userData.jamosXRVisibilityPauseDurationMs = pausedFor;
        if (this.hasActiveFrameWork())
            this.requestFrame('contact-web-snapshot-visibility-resume-finite-work');
    }

    isCurrent(revision, request) {
        return this.openWanted
            && revision === this.requestRevision
            && this.lifecycleState !== 'disposed'
            && this.isRequestCurrent(request?.token ?? null);
    }

    requestFrame(reason) {
        this.onFrameWorkRequest(reason);
    }

    getReport() {
        return {
            owner: 'XRContactWebSnapshotPresenter',
            assetId: ASSET_ID,
            lifecycleState: this.lifecycleState,
            rootVisible: this.root.visible,
            directOverlaySlotChild: this.root.parent === this.overlayPanelSlot,
            fittedScale: this.fittedScale,
            contentBounds: this.contentBounds,
            authoredGLBRetextured: false,
            generatedContentSurface: !!this.surface,
            documentPresentationMode: 'same-origin-lossless-hires-direct-bitmap',
            emailComposerSurface: !!this.emailSurface,
            activeContentKind: this.activeContentKind,
            scaleMode: this.scaleMode,
            scalePhase: this.scalePhase,
            modeScale: this.modeScaleRoot.scale.x,
            scaleTransitionActive: !!this.scaleTransition,
            rerasterDuringScaleTransition: false,
            aqua: this.scaleAnimator.getReport(),
            panelTransition: this.root.userData.jamosXRContactPanelTransition ?? 'unknown',
            surface: this.surface?.getDiagnostics?.() ?? null,
            emailSurface: this.emailSurface?.getDiagnostics?.() ?? null,
            frontStageDepthInvariant: getXRFrontStageDepthTestInvariantReport(this.instance),
            interactiveRoots: this.getInteractiveRoots().map((root) => root.name),
            authoredMaximizePresentInContactGLB: !!this.maximizeRoot,
            maximizeAuthoredRoot: this.maximizeRoot?.name ?? null,
            dynamicMaximizeFallback: false,
            visibilitySuspended: this.suspendedAtMs > 0,
            pendingDocumentSnapshotId: this.pendingDocumentRequest?.snapshotId ?? null,
            pendingDocumentRevision: this.pendingDocumentRevision || null,
            documentCommitRequestedSnapshotId: this.documentCommitRequestedSnapshotId,
            documentMaterializationState: this.root.userData.jamosXRContactDocumentMaterializationState ?? 'idle',
            lastReason: this.lastReason,
        };
    }

    dispose(reason = 'contact-web-snapshot-dispose') {
        if (this.lifecycleState === 'disposed')
            return;
        this.openWanted = false;
        ++this.requestRevision;
        this.teardownPreparedShell(reason);
        this.scaleAnimator.dispose();
        this.root.removeFromParent();
        this.lifecycleState = 'disposed';
    }
}
