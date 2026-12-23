import * as THREE from 'three';
import { createGLTFLoader } from '../../gltf/createGLTFLoader.js';
import { attachXRInteractionTarget, detachXRInteractionTarget, notifyXRInteractionTargetStateChanged, XR_INTERACTION_LAYER, } from '../../XRInteractionTargets.js';
const MAXIMIZE_MODEL_URL = './assets/xr/projects/video-scale-controls/maximize_video_3d_scale_button.glb';
const DEFAULT_MODEL_URL = './assets/xr/projects/video-scale-controls/return_default_video_3d_scale_button.glb';
const MAXIMIZE_PROXY_URL = './assets/xr/projects/video-scale-controls/maximize_video_proxy.png';
const DEFAULT_PROXY_URL = './assets/xr/projects/video-scale-controls/return_default_video_proxy.png';
const CONTROL_GROUP = 'XR_PROJECTS_VIDEO_MORPH_SCALE_CONTROLS';
const CONTROL_RENDER_ORDER = 910;
const CONTROL_RENDER_ORDER_GAP_ABOVE_VIDEO = 160;
const CONTROL_DEPTH_BIAS_FACTOR = -2;
const CONTROL_DEPTH_BIAS_UNITS = -4;
const CONTROL_WORLD_DIAMETER = 0.105;
const CONTROL_WORLD_HIT_DIAMETER = 0.118;
const CONTROL_WORLD_INSET_X = 0.062;
const CONTROL_WORLD_INSET_Y = 0.058;
const CONTROL_DEFAULT_WORLD_Z_CLEARANCE = 0.056;
const CONTROL_MAXIMIZED_WORLD_Z_CLEARANCE = 0.018;
const CONTROL_MODEL_VISIBLE_DIAMETER = 0.086;
const CONTROL_REVEAL_SECONDS = 0.18;
const CONTROL_RETRACT_SECONDS = 0.22;
const CONTROL_HOVER_SCALE_MULTIPLIER = 2;
const CONTROL_HOVER_SCALE_IN_SECONDS = 0.14;
const CONTROL_HOVER_SCALE_OUT_SECONDS = 0.18;
const CONTROL_DEPTH_TO_MAX_SECONDS = 0.38;
const CONTROL_DEPTH_TO_DEFAULT_SECONDS = 0.34;
const CONTROL_PEEK_PROGRESS = 0.28;
const CONTROL_HIDDEN_DIAGONAL_WORLD_OFFSET = 0.072;
const CONTROL_HOVER_GLOW_LIFT = 1.85;
const CONTROL_AUTHORED_CYAN = 0x02d8ff;
function makeInvisibleMaterial() {
    return new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: false,
        colorWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
    });
}
function clamp01(value) {
    return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}
function easeInOutCubic(value) {
    const t = clamp01(value);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
function moveTowards(current, target, amount) {
    if (current < target)
        return Math.min(target, current + Math.max(0, amount));
    if (current > target)
        return Math.max(target, current - Math.max(0, amount));
    return target;
}
function dispatchProjectVideoPresentationIntent(type, detail) {
    try {
        window.dispatchEvent(new CustomEvent(type, {
            detail: { ...detail, xrOnly: true, authority: 'XRProjectVideoMorphControlPresenter' },
        }));
    }
    catch { }
}
function disposeMaterial(material) {
    if (Array.isArray(material)) {
        for (const entry of material) {
            try {
                entry.dispose();
            }
            catch { }
        }
        return;
    }
    try {
        material?.dispose();
    }
    catch { }
}
function configureVideoScaleControlDepth(material) {
    material.depthTest = true;
    material.depthWrite = material.transparent !== true;
    material.depthFunc = THREE.LessEqualDepth;
    material.polygonOffset = true;
    material.polygonOffsetFactor = CONTROL_DEPTH_BIAS_FACTOR;
    material.polygonOffsetUnits = CONTROL_DEPTH_BIAS_UNITS;
    material.userData.jamosXRProjectVideoScaleDepthAuthority =
        'PASS69.328-depth-tested-front-biased-above-video';
}
function collectModelBounds(root) {
    root.updateMatrixWorld(true);
    const inverseRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const localMatrix = new THREE.Matrix4();
    const bounds = new THREE.Box3().makeEmpty();
    root.traverse((object) => {
        const mesh = object;
        if (!mesh.isMesh || !mesh.geometry)
            return;
        if (!mesh.geometry.boundingBox)
            mesh.geometry.computeBoundingBox();
        const geometryBounds = mesh.geometry.boundingBox;
        if (!geometryBounds)
            return;
        localMatrix.multiplyMatrices(inverseRoot, mesh.matrixWorld);
        bounds.union(geometryBounds.clone().applyMatrix4(localMatrix));
    });
    return bounds.isEmpty() ? null : bounds;
}
function installVideoScaleControlGlow(material, hoverUniform) {
    const authoredOnBeforeCompile = material.onBeforeCompile;
    const authoredProgramCacheKey = material.customProgramCacheKey?.bind(material);
    configureVideoScaleControlDepth(material);
    material.toneMapped = false;
    material.side = THREE.DoubleSide;
    material.onBeforeCompile = (shader, renderer) => {
        authoredOnBeforeCompile.call(material, shader, renderer);
        shader.uniforms.jamosXRVideoControlHoverGlow = hoverUniform;
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float jamosXRVideoControlHoverGlow;')
            .replace('#include <color_fragment>', `#include <color_fragment>
float jamosXRArrowGlow = clamp(jamosXRVideoControlHoverGlow, 0.0, 1.0);
vec3 jamosXRArrowCyan = vec3(0.008, 0.84, 1.0);
diffuseColor.rgb = mix(diffuseColor.rgb, max(diffuseColor.rgb, jamosXRArrowCyan), jamosXRArrowGlow * 0.42);
diffuseColor.rgb *= 1.0 + jamosXRArrowGlow * ${CONTROL_HOVER_GLOW_LIFT.toFixed(2)};`);
    };
    material.customProgramCacheKey = () => `${authoredProgramCacheKey?.() ?? material.type}:jamos-xr-project-video-unlit-glow-no-fragment-mask-v3`;
    material.needsUpdate = true;
    material.userData.jamosXRProjectVideoScaleRoundedMask = false;
    material.userData.jamosXRProjectVideoScaleFragmentClip = false;
    material.userData.jamosXRProjectVideoScaleUnlitVertexColorAuthority = true;
    material.userData.jamosXRHoverGlowTarget = true;
    material.userData.jamosXRHoverGlowHelperPanelsAllowed = false;
}
export class XRProjectVideoMorphControlPresenter {
    root = new THREE.Group();
    mediaSurface;
    options;
    maximize;
    restoreDefault;
    disposed = false;
    requestedVisible = false;
    /** External media-hover gate. The control remains absent until the active spotlight video/control envelope is hovered. */
    hoverVisibilityAllowed = false;
    debugPrimitivesVisible = false;
    activeAction = 'maximize';
    interactionEnabled = false;
    revealProgress = CONTROL_PEEK_PROGRESS;
    revealTarget = CONTROL_PEEK_PROGRESS;
    hoverScaleProgress = 0;
    hoverScaleTarget = 0;
    depthProgress = 0;
    depthTarget = 0;
    hoveredAction = null;
    snapshot = null;
    loadGeneration = 0;
    constructor(mediaSurface, options) {
        this.mediaSurface = mediaSurface;
        this.options = options;
        this.root.name = 'XRProjectVideoScaleControlSlot';
        this.root.frustumCulled = false;
        this.root.userData.jamosXRVisualOwner = 'XRProjectVideoMorphControlPresenter';
        this.root.userData.jamosXRProjectVideoScaleControlAuthority = 'PASS69.321-video-only-corner-control';
        this.root.userData.jamosXRSpatialAtmosphereExempt = true;
        this.root.userData.jamosXRProjectVideoScaleControlPlacement = 'media-surface-upper-right-local-dimensions';
        this.root.userData.jamosXRProjectVideoScaleControlPermanentFrameLoop = false;
        this.root.userData.jamosXRProjectVideoScaleControlGeneratedWhiteBacking = false;
        this.maximize = this.createAssembly('maximize', MAXIMIZE_PROXY_URL);
        this.restoreDefault = this.createAssembly('default', DEFAULT_PROXY_URL);
        this.root.add(this.maximize.root, this.restoreDefault.root);
        mediaSurface.add(this.root);
        this.applyStateVisibility('constructed');
        const generation = ++this.loadGeneration;
        void this.loadModel(this.maximize, MAXIMIZE_MODEL_URL, generation);
        void this.loadModel(this.restoreDefault, DEFAULT_MODEL_URL, generation);
        void this.loadProxyTexture(this.maximize, MAXIMIZE_PROXY_URL, generation);
        void this.loadProxyTexture(this.restoreDefault, DEFAULT_PROXY_URL, generation);
    }
    presentSnapshot(snapshot, reason = 'controller-snapshot') {
        if (this.disposed)
            return;
        this.snapshot = snapshot;
        this.requestedVisible = snapshot.bound
            && snapshot.phase !== 'unbound'
            && snapshot.phase !== 'disposed'
            && (snapshot.eligible
                || snapshot.phase === 'maximizing'
                || snapshot.phase === 'apex-maximizing'
                || snapshot.phase === 'maximized'
                || snapshot.phase === 'restoring-default');
        this.activeAction = snapshot.phase === 'maximized' || snapshot.phase === 'restoring-default'
            ? 'default'
            : 'maximize';
        if (this.hoveredAction && this.hoveredAction !== this.activeAction) {
            this.hoveredAction = null;
            this.revealTarget = CONTROL_PEEK_PROGRESS;
            this.hoverScaleTarget = 0;
        }
        this.depthTarget = snapshot.phase === 'maximizing'
            || snapshot.phase === 'apex-maximizing'
            || snapshot.phase === 'maximized'
            ? 1
            : 0;
        this.interactionEnabled = snapshot.eligible
            && (snapshot.phase === 'default' || snapshot.phase === 'maximized');
        this.root.userData.jamosXRProjectVideoScaleControllerSnapshot = snapshot;
        this.applyStateVisibility(reason);
    }
    syncMediaGeometry(reason = 'media-geometry-sync') {
        if (this.disposed)
            return;
        this.mediaSurface.updateWorldMatrix(true, false);
        const geometry = this.mediaSurface.geometry;
        if (!geometry.boundingBox)
            geometry.computeBoundingBox();
        const bounds = geometry.boundingBox;
        const size = bounds?.getSize(new THREE.Vector3()) ?? new THREE.Vector3(1, 1, 0);
        const halfWidth = Math.max(0.001, size.x * 0.5);
        const halfHeight = Math.max(0.001, size.y * 0.5);
        const worldScale = this.mediaSurface.getWorldScale(new THREE.Vector3());
        const safeWorldScaleX = Math.max(0.0001, Math.abs(worldScale.x));
        const safeWorldScaleY = Math.max(0.0001, Math.abs(worldScale.y));
        const safeWorldScaleZ = Math.max(0.0001, Math.abs(worldScale.z));
        const localInsetX = CONTROL_WORLD_INSET_X / safeWorldScaleX;
        const localInsetY = CONTROL_WORLD_INSET_Y / safeWorldScaleY;
        const worldClearanceZ = THREE.MathUtils.lerp(CONTROL_DEFAULT_WORLD_Z_CLEARANCE, CONTROL_MAXIMIZED_WORLD_Z_CLEARANCE, easeInOutCubic(this.depthProgress));
        const localClearanceZ = worldClearanceZ / safeWorldScaleZ;
        this.root.position.set(halfWidth - localInsetX, halfHeight - localInsetY, localClearanceZ);
        this.root.quaternion.identity();
        const presentationRenderOrder = Math.max(CONTROL_RENDER_ORDER, Number(this.mediaSurface.renderOrder || 0) + CONTROL_RENDER_ORDER_GAP_ABOVE_VIDEO);
        const inverseScale = new THREE.Vector3(1 / safeWorldScaleX, 1 / safeWorldScaleY, 1 / safeWorldScaleZ);
        for (const assembly of [this.maximize, this.restoreDefault]) {
            assembly.hitProxy.renderOrder = presentationRenderOrder + 2;
            assembly.pngPrimitive.renderOrder = presentationRenderOrder + 3;
            assembly.maskedVisualRoot.traverse((object) => {
                const mesh = object;
                if (mesh.isMesh)
                    mesh.renderOrder = presentationRenderOrder + 5;
            });
            assembly.interactionRoot.scale.copy(inverseScale);
            assembly.primitiveRoot.scale.copy(inverseScale);
            assembly.maskedVisualRoot.scale.copy(inverseScale);
        }
        this.updateRevealVisual();
        this.root.userData.jamosXRProjectVideoScaleControlGeometry = {
            halfWidth,
            halfHeight,
            worldScale: [worldScale.x, worldScale.y, worldScale.z],
            worldDiameter: CONTROL_WORLD_DIAMETER,
            worldHitDiameter: CONTROL_WORLD_HIT_DIAMETER,
            defaultWorldZClearance: CONTROL_DEFAULT_WORLD_Z_CLEARANCE,
            maximizedWorldZClearance: CONTROL_MAXIMIZED_WORLD_Z_CLEARANCE,
            depthProgress: this.depthProgress,
            circularProxyPreserved: true,
            reason,
        };
        notifyXRInteractionTargetStateChanged(this.maximize.hitProxy, `${reason}:maximize`);
        notifyXRInteractionTargetStateChanged(this.restoreDefault.hitProxy, `${reason}:default`);
    }
    hasActiveFrameWork() {
        return !this.disposed && (Math.abs(this.revealProgress - this.revealTarget) > 0.0001
            || Math.abs(this.hoverScaleProgress - this.hoverScaleTarget) > 0.0001
            || Math.abs(this.depthProgress - this.depthTarget) > 0.0001);
    }
    update(deltaSeconds) {
        if (this.disposed)
            return false;
        const safeDt = Math.max(0, Math.min(0.1, Number(deltaSeconds) || 0));
        if (Math.abs(this.revealProgress - this.revealTarget) > 0.0001) {
            const duration = this.revealTarget > this.revealProgress ? CONTROL_REVEAL_SECONDS : CONTROL_RETRACT_SECONDS;
            this.revealProgress = moveTowards(this.revealProgress, this.revealTarget, safeDt / Math.max(0.001, duration));
        }
        if (Math.abs(this.hoverScaleProgress - this.hoverScaleTarget) > 0.0001) {
            const duration = this.hoverScaleTarget > this.hoverScaleProgress
                ? CONTROL_HOVER_SCALE_IN_SECONDS
                : CONTROL_HOVER_SCALE_OUT_SECONDS;
            this.hoverScaleProgress = moveTowards(this.hoverScaleProgress, this.hoverScaleTarget, safeDt / Math.max(0.001, duration));
        }
        if (Math.abs(this.depthProgress - this.depthTarget) > 0.0001) {
            const duration = this.depthTarget > this.depthProgress
                ? CONTROL_DEPTH_TO_MAX_SECONDS
                : CONTROL_DEPTH_TO_DEFAULT_SECONDS;
            this.depthProgress = moveTowards(this.depthProgress, this.depthTarget, safeDt / Math.max(0.001, duration));
        }
        this.updateRevealVisual();
        this.applyGlow();
        return this.hasActiveFrameWork();
    }
    setVisible(visible, reason = 'visibility-change') {
        this.hoverVisibilityAllowed = !!visible;
        this.applyStateVisibility(reason);
    }
    dispose(reason = 'dispose') {
        if (this.disposed)
            return;
        this.disposed = true;
        this.loadGeneration += 1;
        for (const assembly of [this.maximize, this.restoreDefault]) {
            try {
                detachXRInteractionTarget(assembly.hitProxy);
            }
            catch { }
            try {
                assembly.hitProxy.geometry.dispose();
            }
            catch { }
            disposeMaterial(assembly.hitProxy.material);
            try {
                assembly.pngPrimitive.geometry.dispose();
            }
            catch { }
            disposeMaterial(assembly.pngMaterial);
            for (const material of assembly.modelMaterials)
                disposeMaterial(material);
            assembly.root.traverse((object) => {
                const mesh = object;
                if (!mesh.isMesh || mesh === assembly.hitProxy || mesh === assembly.pngPrimitive)
                    return;
                try {
                    mesh.geometry?.dispose();
                }
                catch { }
            });
        }
        try {
            this.root.parent?.remove(this.root);
        }
        catch { }
        this.root.userData.jamosXRProjectVideoScaleControlDisposedReason = reason;
    }
    getReport() {
        return {
            role: 'XRProjectVideoMorphControlPresenter',
            authority: 'PASS69.328-video-scale-control-depth-tested-front-biased',
            visible: this.root.visible,
            requestedVisible: this.requestedVisible,
            hoverVisibilityAllowed: this.hoverVisibilityAllowed,
            activeAction: this.activeAction,
            interactionEnabled: this.interactionEnabled,
            revealProgress: this.revealProgress,
            revealTarget: this.revealTarget,
            hoverScaleProgress: this.hoverScaleProgress,
            hoverScaleTarget: this.hoverScaleTarget,
            hoverScaleMultiplier: CONTROL_HOVER_SCALE_MULTIPLIER,
            depthProgress: this.depthProgress,
            depthTarget: this.depthTarget,
            hoveredAction: this.hoveredAction,
            debugPrimitivesVisible: this.debugPrimitivesVisible,
            maximizeModelLoaded: this.maximize.modelLoaded,
            defaultModelLoaded: this.restoreDefault.modelLoaded,
            roundedMaskOnlyOn3DModels: true,
            pngPrimitiveUnmasked: true,
            fixedCircularHitProxy: true,
            depthTestedAgainstVideo: true,
            depthWriteDisabledForTransparentArrowEdges: true,
            frontDepthBias: { factor: CONTROL_DEPTH_BIAS_FACTOR, units: CONTROL_DEPTH_BIAS_UNITS },
            renderOrderGapAboveVideo: CONTROL_RENDER_ORDER_GAP_ABOVE_VIDEO,
            blocksRaycastBehind: true,
            priority: 130,
            snapshot: this.snapshot,
        };
    }
    createAssembly(action, textureUrl) {
        const root = new THREE.Group();
        root.name = action === 'maximize' ? 'XRProjectVideoScaleControl_Maximize' : 'XRProjectVideoScaleControl_ReturnDefault';
        const interactionRoot = new THREE.Group();
        interactionRoot.name = `${root.name}_InteractionRoot`;
        const primitiveRoot = new THREE.Group();
        primitiveRoot.name = `${root.name}_PrimitiveDebugPresentationRoot`;
        const maskedVisualRoot = new THREE.Group();
        maskedVisualRoot.name = `${root.name}_MaskedVisualRevealRoot`;
        const modelFitRoot = new THREE.Group();
        modelFitRoot.name = `${root.name}_ModelFitRoot`;
        maskedVisualRoot.add(modelFitRoot);
        root.add(interactionRoot, primitiveRoot, maskedVisualRoot);
        const hitProxy = new THREE.Mesh(new THREE.CircleGeometry(CONTROL_WORLD_HIT_DIAMETER * 0.5, 48), makeInvisibleMaterial());
        hitProxy.name = action === 'maximize' ? 'MaximizeVideoHitProxy' : 'ReturnDefaultVideoHitProxy';
        hitProxy.layers.set(XR_INTERACTION_LAYER);
        hitProxy.renderOrder = CONTROL_RENDER_ORDER + 2;
        hitProxy.frustumCulled = false;
        hitProxy.userData.jamosXRHitProxy = true;
        hitProxy.userData.jamosXRPrimitiveProxy = true;
        hitProxy.userData.jamosXRPrimitiveProxyUsesAuthoredTexture = true;
        hitProxy.userData.jamosXRPrimitiveProxyTextureReady = false;
        hitProxy.userData.jamosXRPrimitiveProxyVisibilityExternallyOwned = true;
        hitProxy.userData.jamosXRPrimitiveProxyGroup = CONTROL_GROUP;
        hitProxy.userData.jamosXRPrimitiveProxyControlId = action;
        hitProxy.userData.jamosXRPrimitiveProxyTextureUrl = textureUrl;
        hitProxy.userData.jamosXRPrimitiveProxyVisibilityAuthority = 'video-morph-control-presenter-mutually-exclusive-action';
        hitProxy.userData.jamosXRDevMenuPrimitiveVisible = false;
        hitProxy.userData.jamosXRProjectVideoMorphControl = true;
        hitProxy.userData.jamosXRProjectVideoMorphAction = action;
        hitProxy.userData.jamosXRRaycastBoundaryPolicy = 'fixed-circular-proxy-blocks-video-only-inside-control-area';
        hitProxy.userData.jamosXRPrimitiveProxyDebugVisibilityChanged = (debugRequested) => {
            const next = !!debugRequested;
            // PASS69.322: the registry invokes this callback from its own primitive-
            // debug synchronization. Re-entering applyStateVisibility() from here
            // recursively notified the registry again and overflowed the stack when
            // the Projects spotlight video control was registered.
            if (this.debugPrimitivesVisible === next)
                return;
            this.debugPrimitivesVisible = next;
            this.applyDebugPresentationVisibility(`developer-prims-${next ? 'on' : 'off'}`);
        };
        interactionRoot.add(hitProxy);
        const pngMaterial = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 1,
            alphaTest: 0.002,
            depthWrite: false,
            depthTest: true,
            depthFunc: THREE.LessEqualDepth,
            polygonOffset: true,
            polygonOffsetFactor: CONTROL_DEPTH_BIAS_FACTOR,
            polygonOffsetUnits: CONTROL_DEPTH_BIAS_UNITS,
            toneMapped: false,
            side: THREE.DoubleSide,
        });
        const pngPrimitive = new THREE.Mesh(new THREE.PlaneGeometry(CONTROL_WORLD_DIAMETER, CONTROL_WORLD_DIAMETER), pngMaterial);
        pngPrimitive.name = `${hitProxy.name}_VisiblePrimitivePNG`;
        pngPrimitive.position.z = 0.002;
        pngPrimitive.renderOrder = CONTROL_RENDER_ORDER + 3;
        pngPrimitive.frustumCulled = false;
        pngPrimitive.visible = false;
        pngPrimitive.userData.jamosXRPrimitiveProxyDebugVisual = true;
        pngPrimitive.userData.jamosXRProjectVideoScaleDepthAuthority =
            'PASS69.328-depth-tested-front-biased-above-video';
        pngPrimitive.userData.jamosXRInputActive = false;
        pngPrimitive.userData.ignoreXRRaycast = true;
        primitiveRoot.add(pngPrimitive);
        hitProxy.userData.jamosXRPrimitiveProxyDebugVisual = primitiveRoot;
        hitProxy.userData.jamosXRInvisibleMaterial = hitProxy.material;
        const target = {
            id: action === 'maximize' ? 'xr-project-video-maximize-control' : 'xr-project-video-default-control',
            kind: action === 'maximize' ? 'xr-project-video-maximize-control' : 'xr-project-video-default-control',
            object: hitProxy,
            root: hitProxy,
            layer: CONTROL_GROUP,
            priority: 130,
            blocksRaycastBehind: true,
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
            handRayProject: {
                layer: 'video-scale-control',
                action,
                isEnabled: () => {
                    const state = this.options.getProjectsHandLayerState?.() ?? null;
                    return state?.isActiveCard?.() !== false && state?.isFolderFrontmost?.() !== true;
                },
            },
            hoverTarget: {
                id: `${CONTROL_GROUP}:${action}:hover`,
                type: `xr-project-video-${action}-control`,
                source: 'XRProjectVideoMorphControlPresenter',
                payload: { action },
            },
            activate: (context) => this.activate(action, context),
            onHoverChange: (hovered, context) => this.setHovered(action, !!hovered, context),
            getRaycastObjects: () => hitProxy.visible
                && hitProxy.userData.jamosXRInputActive !== false
                && hitProxy.userData.ignoreXRRaycast !== true
                ? [hitProxy]
                : [],
            userData: {
                groupId: CONTROL_GROUP,
                action: action === 'maximize' ? 'project-video-maximize-requested' : 'project-video-default-requested',
                consumesTrigger: true,
                captureTriggerOnHover: true,
                exactVideoCornerSurfaceOnly: true,
                authority: 'PASS69.323-XRProjectVideoMorphControlPresenter',
            },
        };
        attachXRInteractionTarget(hitProxy, target);
        return {
            action,
            root,
            interactionRoot,
            primitiveRoot,
            maskedVisualRoot,
            modelFitRoot,
            hitProxy,
            pngPrimitive,
            pngMaterial,
            modelMaterials: [],
            glowBindings: [],
            modelLoaded: false,
            modelFailed: false,
        };
    }
    activate(action, context) {
        if (this.disposed || !this.root.visible || !this.interactionEnabled || action !== this.activeAction)
            return;
        const reason = `${action === 'maximize' ? 'project-video-maximize-requested' : 'project-video-default-requested'}:${context?.sourceId ?? context?.handedness ?? 'controller'}`;
        dispatchProjectVideoPresentationIntent(action === 'maximize' ? 'project-video-maximize-requested' : 'project-video-default-requested', {
            action,
            reason,
            sourceId: context?.sourceId ?? null,
            handedness: context?.handedness ?? 'none',
            controllerIndex: context?.controllerIndex ?? null,
        });
        const accepted = action === 'maximize'
            ? this.options.onRequestMaximized(reason)
            : this.options.onRequestDefault(reason);
        this.root.userData.jamosXRProjectVideoScaleLastActivation = {
            action,
            accepted,
            reason,
            interactionType: context?.interactionType ?? 'trigger-press',
            sourceId: context?.sourceId ?? null,
        };
        if (accepted)
            this.options.requestFiniteFrameWork?.(`${reason}:accepted`);
    }
    setHovered(action, hovered, context) {
        if (hovered && action === this.activeAction)
            this.hoveredAction = action;
        else if (!hovered && this.hoveredAction === action)
            this.hoveredAction = null;
        this.revealTarget = this.hoveredAction ? 1 : CONTROL_PEEK_PROGRESS;
        this.hoverScaleTarget = this.hoveredAction ? 1 : 0;
        this.applyGlow();
        this.options.onHoverChange?.(action, hovered, context);
        this.options.requestFiniteFrameWork?.(`xr-project-video-scale-control-${action}-${hovered ? 'hover-enter' : 'hover-exit'}`);
    }
    updateRevealVisual() {
        const eased = easeInOutCubic(this.revealProgress);
        const hoverScale = THREE.MathUtils.lerp(1, CONTROL_HOVER_SCALE_MULTIPLIER, easeInOutCubic(this.hoverScaleProgress));
        const offset = CONTROL_HIDDEN_DIAGONAL_WORLD_OFFSET * (1 - eased);
        for (const assembly of [this.maximize, this.restoreDefault]) {
            assembly.modelFitRoot.position.set(offset, offset, 0.006);
            assembly.modelFitRoot.scale.setScalar(assembly.action === this.activeAction ? hoverScale : 1);
            assembly.modelFitRoot.userData.jamosXRProjectVideoControlRevealProgress = this.revealProgress;
            assembly.modelFitRoot.userData.jamosXRProjectVideoControlHoverScale = assembly.action === this.activeAction
                ? hoverScale
                : 1;
        }
        this.root.userData.jamosXRProjectVideoScaleControlRevealProgress = this.revealProgress;
        this.root.userData.jamosXRProjectVideoScaleControlHoverScale = hoverScale;
    }
    applyGlow() {
        for (const assembly of [this.maximize, this.restoreDefault]) {
            const activeGlow = assembly.action === this.activeAction
                ? easeInOutCubic(this.hoverScaleProgress)
                : 0;
            for (const binding of assembly.glowBindings) {
                binding.hoverUniform.value = activeGlow;
                binding.material.opacity = Math.min(1, binding.baseOpacity + 0.08 * activeGlow);
                const blending = activeGlow > 0.0001 ? THREE.AdditiveBlending : THREE.NormalBlending;
                if (binding.material.blending !== blending) {
                    binding.material.blending = blending;
                    binding.material.needsUpdate = true;
                }
            }
        }
    }
    areActionPresentationsReady() {
        return this.maximize.modelLoaded
            && !this.maximize.modelFailed
            && this.restoreDefault.modelLoaded
            && !this.restoreDefault.modelFailed;
    }
    applyStateVisibility(reason) {
        if (this.disposed)
            return;
        const transitionKeepsControlVisible = this.snapshot?.phase === 'maximizing'
            || this.snapshot?.phase === 'apex-maximizing'
            || this.snapshot?.phase === 'restoring-default';
        const hoverEnvelopeVisible = this.hoverVisibilityAllowed || transitionKeepsControlVisible;
        const presentationsReady = this.areActionPresentationsReady();
        const visible = this.requestedVisible && hoverEnvelopeVisible && presentationsReady;
        this.root.visible = visible;
        const maximizeActive = visible && this.activeAction === 'maximize';
        const defaultActive = visible && this.activeAction === 'default';
        this.applyAssemblyVisibility(this.maximize, maximizeActive, reason);
        this.applyAssemblyVisibility(this.restoreDefault, defaultActive, reason);
        this.root.userData.jamosXRProjectVideoScaleControlVisibilityReason = reason;
        this.root.userData.jamosXRProjectVideoScaleControlHoverVisibilityAllowed = this.hoverVisibilityAllowed;
        this.root.userData.jamosXRProjectVideoScaleControlPresentationsReady = presentationsReady;
    }
    /** Visual-only Developer Prims branch update; deliberately no registry notification. */
    applyDebugPresentationVisibility(reason) {
        if (this.disposed)
            return;
        const presentationsReady = this.areActionPresentationsReady();
        for (const assembly of [this.maximize, this.restoreDefault]) {
            const actionVisible = presentationsReady
                && this.root.visible
                && this.activeAction === assembly.action
                && assembly.modelLoaded
                && !assembly.modelFailed;
            assembly.primitiveRoot.visible = actionVisible && this.debugPrimitivesVisible;
            assembly.pngPrimitive.visible = actionVisible && this.debugPrimitivesVisible;
            assembly.maskedVisualRoot.visible = actionVisible && !this.debugPrimitivesVisible;
        }
        this.root.userData.jamosXRProjectVideoScaleControlDebugVisibilityReason = reason;
    }
    applyAssemblyVisibility(assembly, actionVisible, reason) {
        const presentationVisible = actionVisible && assembly.modelLoaded && !assembly.modelFailed;
        const hitActive = presentationVisible && this.interactionEnabled;
        assembly.root.visible = presentationVisible;
        assembly.hitProxy.visible = presentationVisible;
        assembly.hitProxy.userData.jamosXRInputActive = hitActive;
        assembly.hitProxy.userData.ignoreXRRaycast = !hitActive;
        assembly.primitiveRoot.visible = presentationVisible && this.debugPrimitivesVisible;
        assembly.pngPrimitive.visible = presentationVisible && this.debugPrimitivesVisible;
        assembly.maskedVisualRoot.visible = presentationVisible && !this.debugPrimitivesVisible;
        notifyXRInteractionTargetStateChanged(assembly.hitProxy, `${reason}:${assembly.action}:${hitActive ? 'active' : 'inactive'}`);
    }
    async loadModel(assembly, url, generation) {
        try {
            const gltf = await createGLTFLoader().loadAsync(url);
            if (this.disposed || generation !== this.loadGeneration)
                return;
            const model = gltf.scene.clone(true);
            model.name = `${assembly.root.name}_Authored3DModel`;
            const materials = [];
            const glowBindings = [];
            model.traverse((object) => {
                object.frustumCulled = false;
                object.userData.jamosXRInputActive = false;
                object.userData.ignoreXRRaycast = true;
                const mesh = object;
                if (!mesh.isMesh)
                    return;
                mesh.renderOrder = CONTROL_RENDER_ORDER + 5;
                mesh.userData.jamosXRHoverGlowRole = 'body';
                mesh.userData.jamosXRHoverGlowTarget = true;
                mesh.userData.jamosXRHoverGlowHelperPanelsAllowed = false;
                mesh.userData.jamosXRProjectVideoScaleAuthoredCyanVertexColor = true;
                const sourceMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
                const cloned = sourceMaterials.map((source) => {
                    const sourceMaterial = source;
                    const hasVertexColor = !!mesh.geometry.getAttribute('color');
                    const hoverUniform = { value: 0 };
                    const authoredOpacity = Number.isFinite(Number(source.opacity)) ? Number(source.opacity) : 1;
                    const authoredTransparent = source.transparent === true || authoredOpacity < 0.999;
                    const material = new THREE.MeshBasicMaterial({
                        color: hasVertexColor
                            ? 0xffffff
                            : sourceMaterial.color?.isColor
                                ? sourceMaterial.color
                                : CONTROL_AUTHORED_CYAN,
                        vertexColors: hasVertexColor || sourceMaterial.vertexColors === true,
                        transparent: authoredTransparent,
                        opacity: authoredOpacity,
                        alphaTest: Number.isFinite(Number(sourceMaterial.alphaTest)) ? Number(sourceMaterial.alphaTest) : 0,
                        depthWrite: !authoredTransparent,
                        depthTest: true,
                        depthFunc: THREE.LessEqualDepth,
                        polygonOffset: true,
                        polygonOffsetFactor: CONTROL_DEPTH_BIAS_FACTOR,
                        polygonOffsetUnits: CONTROL_DEPTH_BIAS_UNITS,
                        side: THREE.DoubleSide,
                        toneMapped: false,
                        fog: false,
                        blending: THREE.NormalBlending,
                    });
                    material.name = `${source.name || mesh.name || assembly.action}_UnlitAuthoredCyan`;
                    material.userData = {
                        ...source.userData,
                        jamosXRProjectVideoScaleMaterialAuthority: 'unlit-authored-vertex-color-no-light-dependency',
                        jamosXRProjectVideoScaleNeverAdoptsBlackLighting: true,
                        jamosXRHoverGlowTarget: true,
                        jamosXRHoverGlowHelperPanelsAllowed: false,
                    };
                    installVideoScaleControlGlow(material, hoverUniform);
                    materials.push(material);
                    glowBindings.push({
                        material,
                        hoverUniform,
                        baseOpacity: material.opacity,
                    });
                    return material;
                });
                mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
            });
            assembly.modelFitRoot.add(model);
            const bounds = collectModelBounds(model);
            if (bounds) {
                const size = bounds.getSize(new THREE.Vector3());
                const center = bounds.getCenter(new THREE.Vector3());
                const fitScale = CONTROL_MODEL_VISIBLE_DIAMETER / Math.max(0.001, size.x, size.y);
                model.position.copy(center).multiplyScalar(-fitScale);
                model.scale.setScalar(fitScale);
            }
            assembly.modelMaterials.push(...materials);
            assembly.glowBindings.push(...glowBindings);
            assembly.modelLoaded = true;
            assembly.modelFailed = false;
            assembly.root.userData.jamosXRProjectVideoScaleModelUrl = url;
            assembly.root.userData.jamosXRProjectVideoScaleModelLoaded = true;
            this.applyGlow();
            this.applyStateVisibility(`${assembly.action}:model-loaded`);
        }
        catch (error) {
            if (this.disposed || generation !== this.loadGeneration)
                return;
            assembly.modelFailed = true;
            assembly.root.userData.jamosXRProjectVideoScaleModelLoaded = false;
            assembly.root.userData.jamosXRProjectVideoScaleModelError = String(error?.message ?? error);
            this.applyStateVisibility(`${assembly.action}:model-failed-png-debug-fallback`);
        }
    }
    loadProxyTexture(assembly, url, generation) {
        return new Promise((resolve) => {
            new THREE.TextureLoader().load(url, (texture) => {
                if (this.disposed || generation !== this.loadGeneration) {
                    try {
                        texture.dispose();
                    }
                    catch { }
                    resolve();
                    return;
                }
                texture.colorSpace = THREE.SRGBColorSpace;
                texture.premultiplyAlpha = false;
                texture.minFilter = THREE.LinearMipmapLinearFilter;
                texture.magFilter = THREE.LinearFilter;
                texture.generateMipmaps = true;
                texture.needsUpdate = true;
                assembly.pngMaterial.map = texture;
                assembly.pngMaterial.needsUpdate = true;
                assembly.hitProxy.userData.jamosXRPrimitiveProxyTextureReady = true;
                notifyXRInteractionTargetStateChanged(assembly.hitProxy, `${assembly.action}:png-loaded`);
                resolve();
            }, undefined, () => {
                assembly.hitProxy.userData.jamosXRPrimitiveProxyTextureReady = false;
                resolve();
            });
        });
    }
}
export default XRProjectVideoMorphControlPresenter;
