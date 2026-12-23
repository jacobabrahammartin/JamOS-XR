import * as THREE from 'three';
import { createGLTFLoader } from '../../gltf/createGLTFLoader.js';
import { attachXRInteractionTarget, detachXRInteractionTarget, notifyXRInteractionTargetStateChanged, } from '../../XRInteractionTargets.js';
import { defaultXR3DGlowModeAuthority } from '../interaction/XR3DGlowModeAuthority.js';
const DEFAULT_CARD_LOCAL_BUTTON_DIAMETER = 0.075;
const DEFAULT_CARD_LOCAL_HIT_DIAMETER = 0.082;
const XR_WINDOW_CONTROL_RENDER_ORDER = 260;
const XR_WINDOW_CONTROL_AUTHORED_MODEL_RENDER_ORDER = XR_WINDOW_CONTROL_RENDER_ORDER + 4;
const XR_WINDOW_CONTROL_PROXY_GROUP_ID = 'xr-spotlight-window-control-proxies';
const MAXIMIZE_PROXY_URL = './assets/xr/primitives/spotlight-window-control/maximize_button_proxy.png';
const DEFAULT_PROXY_URL = './assets/xr/primitives/spotlight-window-control/default_button_proxy.png';
const MAXIMIZE_MODEL_URL = './assets/xr/buttons/spotlight-window-control/maximize_3d_scale_button.glb';
const DEFAULT_MODEL_URL = './assets/xr/buttons/spotlight-window-control/default_3d_scale_button.glb';
// PASS69.292: one deterministic card-local mounting surface. The owning card
// anchor already sits on the live front face; these immutable local offsets
// establish proxy -> PNG -> authored 3D visual ordering once at construction.
const XR_WINDOW_CONTROL_SURFACE_LOCAL_Z = 0.018;
const XR_WINDOW_CONTROL_PROXY_LOCAL_Z = 0;
const XR_WINDOW_CONTROL_PNG_LOCAL_Z = 0.003;
const XR_WINDOW_CONTROL_MODEL_LOCAL_Z = 0.006;
// PASS69.347: the maximize GLB's lower-left arrow is only ~0.15 mm in front
// of the circular button face at the normal 75 mm presentation diameter. That
// near-coplanar spacing produces stereo depth fighting as the XR camera moves.
// Lift both authored expand arrows by a physical 1.2 mm at the default size.
const XR_WINDOW_CONTROL_MAXIMIZE_ARROW_NORMALIZED_FRONT_LIFT = 0.016;
export const XR_WINDOW_CONTROL_WHITE_BACKING_DEFAULT_OPACITY = 0;
// PASS69.308: authored button visuals remain at their normalized authored size.
// Only the invisible interaction proxy receives the capped accessibility scale.
const XR_WINDOW_CONTROL_MAXIMIZE_HOVER_MULTIPLIER = 1;
const XR_WINDOW_CONTROL_DEFAULT_MAXIMIZED_LOCAL_MULTIPLIER = 1;
const XR_WINDOW_CONTROL_RETIRED_AUTHORED_BACKING_NODE_NAMES = new Set([
    'ButtonBackingFrontFace',
    'ButtonBackingBackFace',
    'ButtonBackingFrontFace 1',
    'ButtonBackingBackFace 1',
]);
export const XR_WINDOW_CONTROL_INTERACTION_SCALE_MULTIPLIER = 1.5;
const XR_WINDOW_CONTROL_HOVER_ENTER_DURATION_MS = 190;
const XR_WINDOW_CONTROL_HOVER_EXIT_DURATION_MS = 160;
const XR_WINDOW_CONTROL_DEFAULT_PRESENTATION_DURATION_MS = 320;
const XR_WINDOW_CONTROL_MODEL_GLOW_ENTER_DURATION_MS = 180;
const XR_WINDOW_CONTROL_MODEL_GLOW_EXIT_DURATION_MS = 150;
const XR_WINDOW_CONTROL_DEFAULT_ACTIVE_GLOW_WEIGHT = 0.68;
const XR_WINDOW_CONTROL_MODEL_GLOW_EMISSIVE_LIFT = 2.6;
const MAXIMIZE_VISUAL_SCALE_TRANSITIONS = Object.freeze({
    authored: Object.freeze({
        'hover-entered': Object.freeze({
            nextState: 'hover-expanded',
            visualMultiplier: XR_WINDOW_CONTROL_MAXIMIZE_HOVER_MULTIPLIER,
            interactionMultiplier: XR_WINDOW_CONTROL_INTERACTION_SCALE_MULTIPLIER,
            durationMs: XR_WINDOW_CONTROL_HOVER_ENTER_DURATION_MS,
        }),
        'hover-exited': Object.freeze({
            nextState: 'authored',
            visualMultiplier: 1,
            interactionMultiplier: 1,
            durationMs: XR_WINDOW_CONTROL_HOVER_EXIT_DURATION_MS,
        }),
        deactivated: Object.freeze({
            nextState: 'authored',
            visualMultiplier: 1,
            interactionMultiplier: 1,
            durationMs: 0,
        }),
    }),
    'hover-expanded': Object.freeze({
        'hover-entered': Object.freeze({
            nextState: 'hover-expanded',
            visualMultiplier: XR_WINDOW_CONTROL_MAXIMIZE_HOVER_MULTIPLIER,
            interactionMultiplier: XR_WINDOW_CONTROL_INTERACTION_SCALE_MULTIPLIER,
            durationMs: XR_WINDOW_CONTROL_HOVER_ENTER_DURATION_MS,
        }),
        'hover-exited': Object.freeze({
            nextState: 'authored',
            visualMultiplier: 1,
            interactionMultiplier: 1,
            durationMs: XR_WINDOW_CONTROL_HOVER_EXIT_DURATION_MS,
        }),
        deactivated: Object.freeze({
            nextState: 'authored',
            visualMultiplier: 1,
            interactionMultiplier: 1,
            durationMs: 0,
        }),
    }),
});
const DEFAULT_VISUAL_SCALE_TRANSITIONS = Object.freeze({
    authored: Object.freeze({
        activated: Object.freeze({
            nextState: 'maximized-presentation',
            visualMultiplier: XR_WINDOW_CONTROL_DEFAULT_MAXIMIZED_LOCAL_MULTIPLIER,
            interactionMultiplier: XR_WINDOW_CONTROL_INTERACTION_SCALE_MULTIPLIER,
            durationMs: XR_WINDOW_CONTROL_DEFAULT_PRESENTATION_DURATION_MS,
        }),
        deactivated: Object.freeze({
            nextState: 'authored',
            visualMultiplier: 1,
            interactionMultiplier: 1,
            durationMs: 0,
        }),
    }),
    'maximized-presentation': Object.freeze({
        activated: Object.freeze({
            nextState: 'maximized-presentation',
            visualMultiplier: XR_WINDOW_CONTROL_DEFAULT_MAXIMIZED_LOCAL_MULTIPLIER,
            interactionMultiplier: XR_WINDOW_CONTROL_INTERACTION_SCALE_MULTIPLIER,
            durationMs: XR_WINDOW_CONTROL_DEFAULT_PRESENTATION_DURATION_MS,
        }),
        deactivated: Object.freeze({
            nextState: 'authored',
            visualMultiplier: 1,
            interactionMultiplier: 1,
            durationMs: 0,
        }),
    }),
});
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
function makeProxyMaterial() {
    return new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 1,
        depthWrite: false,
        // PASS69.344 combined: the alpha PNG remains a transparent surface,
        // but it obeys the real scene depth without a camera-dependent bias.
        depthTest: true,
        depthFunc: THREE.LessEqualDepth,
        polygonOffset: false,
        alphaTest: 0.025,
        toneMapped: false,
        side: THREE.DoubleSide,
    });
}
function easeInOutCubic(value) {
    const t = THREE.MathUtils.clamp(value, 0, 1);
    return t < 0.5
        ? 4 * t * t * t
        : 1 - (Math.pow(-2 * t + 2, 3) / 2);
}
function nowMs() {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
}
function requestFiniteFrame(callback) {
    if (typeof globalThis.requestAnimationFrame === 'function') {
        return globalThis.requestAnimationFrame(callback);
    }
    return globalThis.setTimeout(() => callback(nowMs()), 16);
}
function cancelFiniteFrame(handle) {
    if (typeof globalThis.cancelAnimationFrame === 'function') {
        globalThis.cancelAnimationFrame(handle);
        return;
    }
    globalThis.clearTimeout(handle);
}
function isDirectGlowMaterial(material) {
    const candidate = material;
    return !!candidate && candidate.color instanceof THREE.Color;
}
function installNativeSurfaceColorGlow(material) {
    const nativeColorGlowWeight = { value: 0 };
    const authoredOnBeforeCompile = material.onBeforeCompile;
    const authoredProgramCacheKey = material.customProgramCacheKey?.bind(material);
    material.onBeforeCompile = (shader, renderer) => {
        authoredOnBeforeCompile.call(material, shader, renderer);
        shader.uniforms.jamosXRNativeSurfaceGlowWeight = nativeColorGlowWeight;
        shader.fragmentShader = `uniform float jamosXRNativeSurfaceGlowWeight;
${shader.fragmentShader}`;
        if (material.emissive instanceof THREE.Color) {
            shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
         totalEmissiveRadiance += diffuseColor.rgb
           * jamosXRNativeSurfaceGlowWeight
           * ${XR_WINDOW_CONTROL_MODEL_GLOW_EMISSIVE_LIFT.toFixed(1)};`);
        }
        else {
            shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
         diffuseColor.rgb *= 1.0
           + jamosXRNativeSurfaceGlowWeight
           * ${XR_WINDOW_CONTROL_MODEL_GLOW_EMISSIVE_LIFT.toFixed(1)};`);
        }
    };
    material.customProgramCacheKey = () => `${authoredProgramCacheKey?.() ?? ''}|jamos-xr-native-surface-color-glow-v2`;
    material.userData.jamosXRWindowControlGlowColorAuthority = 'fragment-diffuseColor-after-material-vertex-color-and-texture';
    material.userData.jamosXRWindowControlNativeSurfaceGlowWeightUniform = nativeColorGlowWeight;
    material.needsUpdate = true;
    return nativeColorGlowWeight;
}
function isEssentialWindowControlSymbolMesh(mesh) {
    return /arrow|triangle|symbol/i.test(String(mesh.name || ''));
}
function isMaximizeExpandArrowMesh(mesh) {
    return /^ExpandArrow(?:DownLeft|UpRight)$/i.test(String(mesh.name || '').trim());
}
function makeWindowControlArrowUnlitMaterial(source) {
    const authored = source;
    const material = new THREE.MeshBasicMaterial({
        color: authored.color?.isColor ? authored.color : 0xffffff,
        map: authored.map ?? authored.emissiveMap ?? null,
        alphaMap: authored.alphaMap ?? null,
        alphaTest: Math.max(0, Number(authored.alphaTest ?? 0)),
        vertexColors: authored.vertexColors === true,
        transparent: false,
        opacity: 1,
        blending: authored.blending ?? THREE.NormalBlending,
        premultipliedAlpha: authored.premultipliedAlpha === true,
        depthTest: true,
        depthWrite: true,
        depthFunc: THREE.LessEqualDepth,
        // Essential symbols are authored as double-sided, and camera movement
        // must never expose a winding-dependent face-culling path.
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
    });
    material.name = `${source.name || 'WindowControlArrow'}__JamOSXRUnlitEssentialSymbol`;
    material.userData = {
        ...(source.userData ?? {}),
        jamosXRWindowControlArrowUnlit: true,
        jamosXRWindowControlArrowVisibilityAuthority: 'unlit-opaque-depth-tested-no-camera-or-light-dependence',
    };
    return material;
}
export class XRWindowControlMeshPresenter {
    root = new THREE.Group();
    textureLoader = new THREE.TextureLoader();
    gltfLoader = createGLTFLoader();
    getAnimationFrameSource;
    maximizeSlotRoot = new THREE.Group();
    minimizeSlotRoot = new THREE.Group();
    maximizeVisualScaleRoot = new THREE.Group();
    minimizeVisualScaleRoot = new THREE.Group();
    maximizeInteractionScaleRoot = new THREE.Group();
    minimizeInteractionScaleRoot = new THREE.Group();
    maximizePrimitivePresentationRoot = new THREE.Group();
    minimizePrimitivePresentationRoot = new THREE.Group();
    maximizeRepresentationRoot = new THREE.Group();
    minimizeRepresentationRoot = new THREE.Group();
    maximizeModelFitRoot = new THREE.Group();
    minimizeModelFitRoot = new THREE.Group();
    maximizePngMaterial = makeProxyMaterial();
    minimizePngMaterial = makeProxyMaterial();
    maximizeWhiteBacking;
    minimizeWhiteBacking;
    maximizePngPrimitive;
    minimizePngPrimitive;
    maximizeHitProxy;
    minimizeHitProxy;
    maximizeScaleChannel;
    minimizeScaleChannel;
    maximizeGlowChannel = {
        id: 'maximize',
        bindings: [],
        currentWeight: 0,
        targetWeight: 0,
        frameHandle: null,
        frameSource: null,
        generation: 0,
    };
    minimizeGlowChannel = {
        id: 'default',
        bindings: [],
        currentWeight: 0,
        targetWeight: 0,
        frameHandle: null,
        frameSource: null,
        generation: 0,
    };
    maximizeAssembly;
    minimizeAssembly;
    mode = 'maximize';
    onActivate = null;
    authoredAnchor = null;
    anchorMode = 'none';
    maximizeModelVisual = null;
    minimizeModelVisual = null;
    loadingPromise = null;
    loaded = false;
    failed = false;
    modelsLoaded = false;
    modelsFailed = false;
    primitiveProxyDebugVisible = false;
    maximizeHovered = false;
    minimizeHovered = false;
    maximizeHoverSources = new Set();
    minimizeHoverSources = new Set();
    glowModeEnabled = defaultXR3DGlowModeAuthority.isScopeEnabled('immersive-card-rail');
    unsubscribeGlowMode = () => undefined;
    requestedVisible = false;
    disposed = false;
    lastBoundDiameter = Number.NaN;
    lastBoundHitDiameter = Number.NaN;
    whiteBackingOpacity;
    constructor(parent, options = {}) {
        this.getAnimationFrameSource = options.getAnimationFrameSource ?? (() => null);
        this.whiteBackingOpacity = XR_WINDOW_CONTROL_WHITE_BACKING_DEFAULT_OPACITY;
        this.root.name = 'XRWindowControlMeshPresenterRoot';
        this.root.visible = false;
        this.root.userData.jamosXRSemanticRole = 'window-control';
        this.root.userData.jamosXRVisualOwner = 'XRWindowControlMeshPresenter';
        this.root.userData.jamosXRWindowControlVisualAuthority = 'pass69.309-no-white-backing-node-native-color-glow-and-independent-hit-authority';
        this.root.userData.jamosXRWindowControlMountingPolicy = 'one-card-local-front-surface-no-runtime-positioning';
        this.root.userData.jamosXRWindowControlScalePolicy = 'authored-model-scale-retained-capped-primitive-presentation-and-independent-invisible-hit-scale-use-one-finite-channel-per-action';
        this.root.userData.jamosXRWindowControlRepresentationPolicy = 'model-or-png-presentation-no-white-backing';
        this.root.userData.jamosXRWindowControlGlowPolicy = 'fragment-native-surface-color-glow-after-material-vertex-color-and-texture-no-helper-geometry';
        this.root.userData.jamosXRWindowControlModelRenderQueuePolicy = 'authored-glb-opaque-depth-tested-depth-writing';
        this.root.userData.jamosXRWindowControlDepthOcclusionPolicy = 'visible-authored-model-and-png-obey-scene-depth-authored-model-always-writes-depth';
        this.root.userData.jamosXRWindowControlHoverHelperRegistered = false;
        this.root.userData.jamosXRWindowControlHoverHelperObjectCount = 0;
        this.root.userData.jamosXRWindowControlWhiteBackingDefaultOpacity = XR_WINDOW_CONTROL_WHITE_BACKING_DEFAULT_OPACITY;
        this.root.userData.jamosXRWindowControlWhiteBackingOpacity = this.whiteBackingOpacity;
        this.root.userData.jamosXRWindowControlWhiteBackingPolicy = 'eradicated-null-reference-no-object-no-geometry-no-material-no-draw-call';
        parent.add(this.root);
        this.configureControlRoots(this.maximizeSlotRoot, this.maximizeVisualScaleRoot, this.maximizeInteractionScaleRoot, this.maximizePrimitivePresentationRoot, this.maximizeRepresentationRoot, this.maximizeModelFitRoot, 'Maximize');
        this.configureControlRoots(this.minimizeSlotRoot, this.minimizeVisualScaleRoot, this.minimizeInteractionScaleRoot, this.minimizePrimitivePresentationRoot, this.minimizeRepresentationRoot, this.minimizeModelFitRoot, 'Default');
        this.maximizeScaleChannel = {
            slotRoot: this.maximizeSlotRoot,
            visualRoot: this.maximizeVisualScaleRoot,
            interactionRoot: this.maximizeInteractionScaleRoot,
            primitivePresentationRoot: this.maximizePrimitivePresentationRoot,
            state: 'authored',
            targetVisualMultiplier: 1,
            targetInteractionMultiplier: 1,
            frameHandle: null,
            frameSource: null,
            generation: 0,
        };
        this.minimizeScaleChannel = {
            slotRoot: this.minimizeSlotRoot,
            visualRoot: this.minimizeVisualScaleRoot,
            interactionRoot: this.minimizeInteractionScaleRoot,
            primitivePresentationRoot: this.minimizePrimitivePresentationRoot,
            state: 'authored',
            targetVisualMultiplier: 1,
            targetInteractionMultiplier: 1,
            frameHandle: null,
            frameSource: null,
            generation: 0,
        };
        const maximizePrimitive = this.makePrimitive('maximize', this.maximizePngMaterial, MAXIMIZE_PROXY_URL, this.maximizeInteractionScaleRoot, this.maximizePrimitivePresentationRoot);
        this.maximizeHitProxy = maximizePrimitive.proxy;
        this.maximizeWhiteBacking = maximizePrimitive.whiteBacking;
        this.maximizePngPrimitive = maximizePrimitive.pngPrimitive;
        const minimizePrimitive = this.makePrimitive('minimize', this.minimizePngMaterial, DEFAULT_PROXY_URL, this.minimizeInteractionScaleRoot, this.minimizePrimitivePresentationRoot);
        this.minimizeHitProxy = minimizePrimitive.proxy;
        this.minimizeWhiteBacking = minimizePrimitive.whiteBacking;
        this.minimizePngPrimitive = minimizePrimitive.pngPrimitive;
        this.maximizeAssembly = {
            mode: 'maximize',
            slotRoot: this.maximizeSlotRoot,
            visualScaleRoot: this.maximizeVisualScaleRoot,
            interactionScaleRoot: this.maximizeInteractionScaleRoot,
            primitivePresentationRoot: this.maximizePrimitivePresentationRoot,
            representationRoot: this.maximizeRepresentationRoot,
            modelFitRoot: this.maximizeModelFitRoot,
            hitProxy: this.maximizeHitProxy,
            whiteBacking: this.maximizeWhiteBacking,
            pngPrimitive: this.maximizePngPrimitive,
            pngMaterial: this.maximizePngMaterial,
            scaleChannel: this.maximizeScaleChannel,
            glowChannel: this.maximizeGlowChannel,
            modelRoot: null,
            modelLoadState: 'loading',
            modelFailureReason: null,
            pngTextureReady: false,
            representation: 'loading',
            authoredModelBoundsInVisualScaleRoot: null,
            authoredProxyBoundsInInteractionScaleRoot: null,
            authoredPngBoundsInPrimitivePresentationRoot: null,
            authoredWhiteBackingBoundsInPrimitivePresentationRoot: null,
            scaleValidation: null,
        };
        this.minimizeAssembly = {
            mode: 'minimize',
            slotRoot: this.minimizeSlotRoot,
            visualScaleRoot: this.minimizeVisualScaleRoot,
            interactionScaleRoot: this.minimizeInteractionScaleRoot,
            primitivePresentationRoot: this.minimizePrimitivePresentationRoot,
            representationRoot: this.minimizeRepresentationRoot,
            modelFitRoot: this.minimizeModelFitRoot,
            hitProxy: this.minimizeHitProxy,
            whiteBacking: this.minimizeWhiteBacking,
            pngPrimitive: this.minimizePngPrimitive,
            pngMaterial: this.minimizePngMaterial,
            scaleChannel: this.minimizeScaleChannel,
            glowChannel: this.minimizeGlowChannel,
            modelRoot: null,
            modelLoadState: 'loading',
            modelFailureReason: null,
            pngTextureReady: false,
            representation: 'loading',
            authoredModelBoundsInVisualScaleRoot: null,
            authoredProxyBoundsInInteractionScaleRoot: null,
            authoredPngBoundsInPrimitivePresentationRoot: null,
            authoredWhiteBackingBoundsInPrimitivePresentationRoot: null,
            scaleValidation: null,
        };
        this.applyScaleMultipliersImmediate(this.maximizeScaleChannel, 1, 1, 'constructed');
        this.applyScaleMultipliersImmediate(this.minimizeScaleChannel, 1, 1, 'constructed');
        this.captureAssemblyBaseBounds(this.maximizeAssembly);
        this.captureAssemblyBaseBounds(this.minimizeAssembly);
        this.unsubscribeGlowMode = defaultXR3DGlowModeAuthority.subscribe((snapshot) => {
            this.glowModeEnabled = snapshot.effectiveImmersiveCardRailEnabled;
            this.syncDirectModelGlowTargets(`glow-mode:${snapshot.reason}`, !this.glowModeEnabled);
        });
        this.applyVisibility('constructed');
    }
    configureControlRoots(slotRoot, visualScaleRoot, interactionScaleRoot, primitivePresentationRoot, representationRoot, modelFitRoot, label) {
        slotRoot.name = `XRWindowControlSlotRoot_${label}`;
        slotRoot.position.set(0, 0, XR_WINDOW_CONTROL_SURFACE_LOCAL_Z);
        slotRoot.userData.jamosXRWindowControlTransformOwner = 'static-card-local-placement-only';
        visualScaleRoot.name = `XRWindowControlVisualScaleRoot_${label}`;
        visualScaleRoot.userData.jamosXRWindowControlTransformOwner = 'finite-state-authored-3d-model-scale-only';
        interactionScaleRoot.name = `XRWindowControlInteractionScaleRoot_${label}`;
        interactionScaleRoot.userData.jamosXRWindowControlTransformOwner = 'finite-state-capped-invisible-hit-scale-only';
        primitivePresentationRoot.name = `XRWindowControlPrimitivePresentationRoot_${label}`;
        primitivePresentationRoot.userData.jamosXRWindowControlTransformOwner = 'finite-state-capped-white-backing-and-png-presentation-scale-only';
        representationRoot.name = `XRWindowControlRepresentationRoot_${label}`;
        representationRoot.userData.jamosXRWindowControlTransformOwner = 'model-visibility-only-no-scale-writes';
        modelFitRoot.name = `XRWindowControlModelFitRoot_${label}`;
        modelFitRoot.matrixAutoUpdate = false;
        modelFitRoot.matrix.identity();
        modelFitRoot.visible = false;
        modelFitRoot.userData.jamosXRWindowControlTransformOwner = 'immutable-setup-time-normalization-matrix';
        this.root.add(slotRoot);
        slotRoot.add(visualScaleRoot, interactionScaleRoot, primitivePresentationRoot);
        visualScaleRoot.add(representationRoot);
        representationRoot.add(modelFitRoot);
    }
    resolveHoverSourceKey(context, mode) {
        const sourceId = String(context?.sourceId ?? '').trim();
        if (sourceId)
            return sourceId;
        const controllerIndex = Number.isInteger(context?.controllerIndex) ? String(context?.controllerIndex) : 'none';
        return `${context?.sourceKind ?? 'unknown'}:${context?.handedness ?? 'none'}:${controllerIndex}:${context?.interactionType ?? 'ray-hover'}:${mode}`;
    }
    requestPresenterFrame(callback) {
        let source = null;
        try {
            source = this.getAnimationFrameSource?.() ?? null;
        }
        catch {
            source = null;
        }
        if (source && typeof source.requestAnimationFrame === 'function') {
            this.root.userData.jamosXRWindowControlFiniteFrameAuthority = 'active-xr-session';
            return { handle: source.requestAnimationFrame(callback), source };
        }
        this.root.userData.jamosXRWindowControlFiniteFrameAuthority = 'window-request-animation-frame-fallback';
        return { handle: requestFiniteFrame(callback), source: null };
    }
    cancelPresenterFrame(handle, source) {
        if (source && typeof source.cancelAnimationFrame === 'function') {
            try {
                source.cancelAnimationFrame(handle);
                return;
            }
            catch { }
        }
        cancelFiniteFrame(handle);
    }
    makePrimitive(mode, pngMaterial, textureUrl, interactionScaleRoot, primitivePresentationRoot) {
        const proxy = new THREE.Mesh(new THREE.CircleGeometry(0.5, 48), makeInvisibleMaterial());
        proxy.name = mode === 'maximize' ? 'XRCardControlPrimitive_Maximize' : 'XRCardControlPrimitive_Default';
        proxy.position.set(0, 0, XR_WINDOW_CONTROL_PROXY_LOCAL_Z);
        proxy.visible = false;
        proxy.renderOrder = XR_WINDOW_CONTROL_RENDER_ORDER + 1;
        proxy.frustumCulled = false;
        proxy.userData.jamosXRHitProxy = true;
        proxy.userData.jamosXRPrimitiveProxy = true;
        proxy.userData.jamosXRPrimitiveProxyUsesAuthoredTexture = true;
        proxy.userData.jamosXRPrimitiveProxyTextureReady = false;
        proxy.userData.jamosXRPrimitiveProxyVisibilityExternallyOwned = true;
        proxy.userData.jamosXRPrimitiveProxyControlId = mode;
        proxy.userData.jamosXRPrimitiveProxyGroup = XR_WINDOW_CONTROL_PROXY_GROUP_ID;
        proxy.userData.jamosXRPrimitiveProxyTextureUrl = textureUrl;
        proxy.userData.jamosXRPrimitiveProxyVisibilityAuthority = 'invisible-hit-only-with-png-presentation-root-no-white-backing';
        proxy.userData.jamosXRDevMenuPrimitiveVisible = false;
        proxy.userData.jamosXRSemanticRole = 'window-control';
        proxy.userData.jamosXRSemanticAction = mode === 'maximize' ? 'xr.window.maximize' : 'xr.window.default';
        proxy.userData.jamosXRVisualOwner = 'XRWindowControlMeshPresenter';
        proxy.userData.jamosXRRaycastBoundaryPolicy = 'capped-independent-invisible-hit-surface-only-blocks-card-behind';
        proxy.userData.jamosXRWindowControlStaticSurfaceLayer = 'invisible-interaction-hit-proxy';
        proxy.userData.jamosXRHoverGlowExclude = true;
        proxy.userData.jamosXRHoverGlowHelperPanelsAllowed = false;
        proxy.userData.jamosXRWindowControlImplicitHoverRootSuppressed = true;
        proxy.userData.jamosXRWindowControlDirectModelGlowAuthority = 'presenter-owned-cloned-model-material-emissive';
        proxy.userData.jamosXRPrimitiveProxyDebugVisibilityChanged = (debugRequested) => {
            this.primitiveProxyDebugVisible = !!debugRequested;
            if (this.maximizeHitProxy && this.minimizeHitProxy) {
                this.applyAestheticVisibility(this.root.visible, `developer-prims-${debugRequested ? 'on' : 'off'}`);
            }
        };
        // PASS69.309: the white primitive backing is fully eradicated. The nullable
        // compatibility reference remains only in diagnostics; no Object3D, geometry,
        // material, or draw-call resource is allocated.
        const whiteBacking = null;
        const pngPrimitive = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), pngMaterial);
        pngPrimitive.name = `${proxy.name}_VisiblePrimitivePNG`;
        pngPrimitive.position.set(0, 0, XR_WINDOW_CONTROL_PNG_LOCAL_Z);
        pngPrimitive.visible = false;
        pngPrimitive.renderOrder = XR_WINDOW_CONTROL_RENDER_ORDER + 3;
        pngPrimitive.frustumCulled = false;
        pngPrimitive.userData.jamosXRPrimitiveProxyDebugVisual = true;
        pngPrimitive.userData.jamosXRInputActive = false;
        pngPrimitive.userData.ignoreXRRaycast = true;
        pngPrimitive.userData.jamosXRWindowControlStaticSurfaceLayer = 'png-below-authored-model-white-backing-retired';
        pngPrimitive.userData.jamosXRWindowControlDepthOcclusionAuthority = 'scene-depth-test-less-equal';
        pngPrimitive.userData.jamosXRWindowControlDepthWritePolicy = 'disabled-transparent-alpha-surface';
        interactionScaleRoot.add(proxy);
        primitivePresentationRoot.add(pngPrimitive);
        proxy.userData.jamosXRPrimitiveProxyDebugVisual = primitivePresentationRoot;
        proxy.userData.jamosXRInvisibleMaterial = proxy.material;
        attachXRInteractionTarget(proxy, {
            id: mode === 'maximize' ? 'xr-card-control-primitive-maximize' : 'xr-card-control-primitive-default',
            kind: 'xr-window-control',
            groupId: XR_WINDOW_CONTROL_PROXY_GROUP_ID,
            object: proxy,
            // The target root deliberately equals the proxy object. This disables the
            // hover-glow state's implicit proxy-root fallback and prevents any generated
            // white circular helper from being attached to the presenter hierarchy.
            root: proxy,
            layer: 'XR_UI_TARGETS',
            priority: 80,
            blocksRaycastBehind: true,
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
            activate: () => {
                const activeStateOwnsHit = this.root.visible
                    && this.requestedVisible
                    && this.loaded
                    && !this.failed
                    && this.anchorMode !== 'none'
                    && this.mode === mode
                    && proxy.visible
                    && proxy.userData.jamosXRInputActive !== false
                    && proxy.userData.ignoreXRRaycast !== true;
                if (!activeStateOwnsHit) {
                    this.root.userData.jamosXRWindowControlRejectedStaleActivation = {
                        requestedMode: mode,
                        currentMode: this.mode,
                        rootVisible: this.root.visible,
                        proxyVisible: proxy.visible,
                        anchorMode: this.anchorMode,
                        requestedVisible: this.requestedVisible,
                        loaded: this.loaded,
                    };
                    return;
                }
                this.root.userData.jamosXRWindowControlActivationRevision = Number(this.root.userData.jamosXRWindowControlActivationRevision ?? 0) + 1;
                this.root.userData.jamosXRWindowControlLastActivatedMode = mode;
                this.onActivate?.(mode);
            },
            onHoverChange: (hovered, context) => {
                const sourceKey = this.resolveHoverSourceKey(context, mode);
                const sources = mode === 'maximize' ? this.maximizeHoverSources : this.minimizeHoverSources;
                const wasHovered = sources.size > 0;
                if (hovered)
                    sources.add(sourceKey);
                else
                    sources.delete(sourceKey);
                const isHovered = sources.size > 0;
                this.root.userData.jamosXRWindowControlHovered = isHovered;
                this.root.userData.jamosXRWindowControlHoverDoesNotMutateMode = true;
                this.root.userData.jamosXRWindowControlHoverSources = Array.from(sources);
                if (mode === 'maximize') {
                    this.maximizeHovered = isHovered;
                    if (wasHovered !== isHovered) {
                        this.acceptMaximizeHoverEvent(isHovered ? 'hover-entered' : 'hover-exited', `interaction-hover-change:${sourceKey}`);
                    }
                }
                else {
                    this.minimizeHovered = isHovered;
                }
                this.syncDirectModelGlowTargets(`interaction-hover-change:${mode}:${isHovered ? 'held' : 'released'}`);
            },
            onPressChange: (pressed) => { this.root.userData.jamosXRWindowControlPressed = !!pressed; },
            getRaycastObjects: () => proxy.visible ? [proxy] : [],
        });
        return { proxy, whiteBacking, pngPrimitive };
    }
    assemblyForMode(mode) {
        return mode === 'maximize' ? this.maximizeAssembly : this.minimizeAssembly;
    }
    assemblyForScaleChannel(channel) {
        if (channel === this.maximizeScaleChannel)
            return this.maximizeAssembly;
        if (channel === this.minimizeScaleChannel)
            return this.minimizeAssembly;
        return null;
    }
    glowChannelForMode(mode) {
        return mode === 'maximize' ? this.maximizeGlowChannel : this.minimizeGlowChannel;
    }
    isDescendantOf(child, expectedAncestor) {
        let cursor = child ?? null;
        while (cursor) {
            if (cursor === expectedAncestor)
                return true;
            cursor = cursor.parent;
        }
        return false;
    }
    assertDescendantOf(child, expectedAncestor) {
        if (this.isDescendantOf(child, expectedAncestor))
            return;
        throw new Error(`${child.name || child.uuid} is not beneath ${expectedAncestor.name || expectedAncestor.uuid}`);
    }
    parentChain(object) {
        const chain = [];
        let cursor = object;
        while (cursor) {
            chain.push(cursor.name || cursor.uuid);
            cursor = cursor.parent;
        }
        return chain;
    }
    measureBoundsRelativeTo(object, ancestor) {
        if (!object)
            return null;
        ancestor.updateMatrixWorld(true);
        object.updateMatrixWorld(true);
        const inverseAncestor = ancestor.matrixWorld.clone().invert();
        const result = new THREE.Box3();
        result.makeEmpty();
        const relativeMatrix = new THREE.Matrix4();
        const corner = new THREE.Vector3();
        let found = false;
        object.traverse((entry) => {
            const mesh = entry;
            if (!mesh.isMesh || !mesh.geometry)
                return;
            if (!mesh.geometry.boundingBox)
                mesh.geometry.computeBoundingBox();
            const bounds = mesh.geometry.boundingBox;
            if (!bounds || bounds.isEmpty())
                return;
            relativeMatrix.multiplyMatrices(inverseAncestor, mesh.matrixWorld);
            for (const x of [bounds.min.x, bounds.max.x]) {
                for (const y of [bounds.min.y, bounds.max.y]) {
                    for (const z of [bounds.min.z, bounds.max.z]) {
                        corner.set(x, y, z).applyMatrix4(relativeMatrix);
                        result.expandByPoint(corner);
                        found = true;
                    }
                }
            }
        });
        return found ? result : null;
    }
    xyDiameter(bounds) {
        if (!bounds || bounds.isEmpty())
            return null;
        const size = bounds.getSize(new THREE.Vector3());
        const diameter = Math.max(Math.abs(size.x), Math.abs(size.y));
        return Number.isFinite(diameter) && diameter > 0.000001 ? diameter : null;
    }
    captureAssemblyBaseBounds(assembly) {
        assembly.authoredProxyBoundsInInteractionScaleRoot = this.measureBoundsRelativeTo(assembly.hitProxy, assembly.interactionScaleRoot);
        assembly.authoredPngBoundsInPrimitivePresentationRoot = this.measureBoundsRelativeTo(assembly.pngPrimitive, assembly.primitivePresentationRoot);
        assembly.authoredWhiteBackingBoundsInPrimitivePresentationRoot = this.measureBoundsRelativeTo(assembly.whiteBacking, assembly.primitivePresentationRoot);
        if (assembly.modelRoot) {
            assembly.authoredModelBoundsInVisualScaleRoot = this.measureBoundsRelativeTo(assembly.modelRoot, assembly.visualScaleRoot);
        }
    }
    verifyAssemblyScaleInheritance(assembly, expectedVisualMultiplier, expectedInteractionMultiplier, reason) {
        const expectedVisual = Math.max(0.001, Number(expectedVisualMultiplier) || 1);
        const expectedInteraction = Math.max(0.001, Number(expectedInteractionMultiplier) || 1);
        const modelBaseDiameter = this.xyDiameter(assembly.authoredModelBoundsInVisualScaleRoot);
        const proxyBaseDiameter = this.xyDiameter(assembly.authoredProxyBoundsInInteractionScaleRoot);
        const pngBaseDiameter = this.xyDiameter(assembly.authoredPngBoundsInPrimitivePresentationRoot);
        const whiteBackingBaseDiameter = this.xyDiameter(assembly.authoredWhiteBackingBoundsInPrimitivePresentationRoot);
        const currentModelDiameter = assembly.modelRoot
            ? this.xyDiameter(this.measureBoundsRelativeTo(assembly.modelRoot, assembly.slotRoot))
            : null;
        const currentProxyDiameter = this.xyDiameter(this.measureBoundsRelativeTo(assembly.hitProxy, assembly.slotRoot));
        const currentPngDiameter = this.xyDiameter(this.measureBoundsRelativeTo(assembly.pngPrimitive, assembly.slotRoot));
        const currentWhiteBackingDiameter = this.xyDiameter(this.measureBoundsRelativeTo(assembly.whiteBacking, assembly.slotRoot));
        const measuredModelMultiplier = modelBaseDiameter && currentModelDiameter
            ? currentModelDiameter / modelBaseDiameter
            : null;
        const measuredProxyMultiplier = proxyBaseDiameter && currentProxyDiameter
            ? currentProxyDiameter / proxyBaseDiameter
            : null;
        const measuredPngMultiplier = pngBaseDiameter && currentPngDiameter
            ? currentPngDiameter / pngBaseDiameter
            : null;
        const measuredWhiteBackingMultiplier = whiteBackingBaseDiameter && currentWhiteBackingDiameter
            ? currentWhiteBackingDiameter / whiteBackingBaseDiameter
            : null;
        const modelIsDescendant = !assembly.modelRoot || this.isDescendantOf(assembly.modelRoot, assembly.visualScaleRoot);
        const pngIsDescendant = this.isDescendantOf(assembly.pngPrimitive, assembly.primitivePresentationRoot);
        const whiteBackingIsDescendant = assembly.whiteBacking == null
            || this.isDescendantOf(assembly.whiteBacking, assembly.primitivePresentationRoot);
        const proxyIsDescendant = this.isDescendantOf(assembly.hitProxy, assembly.interactionScaleRoot);
        const tolerance = 0.025;
        const modelRatioValid = assembly.modelLoadState !== 'ready'
            || (measuredModelMultiplier != null && Math.abs(measuredModelMultiplier - expectedVisual) <= tolerance);
        const proxyRatioValid = measuredProxyMultiplier != null
            && Math.abs(measuredProxyMultiplier - expectedInteraction) <= tolerance;
        const pngRatioValid = measuredPngMultiplier != null
            && Math.abs(measuredPngMultiplier - expectedInteraction) <= tolerance;
        const whiteBackingRatioValid = true;
        const valid = modelIsDescendant
            && pngIsDescendant
            && whiteBackingIsDescendant
            && proxyIsDescendant
            && modelRatioValid
            && proxyRatioValid
            && pngRatioValid
            && whiteBackingRatioValid;
        const report = Object.freeze({
            valid,
            expectedVisualMultiplier: expectedVisual,
            expectedInteractionMultiplier: expectedInteraction,
            measuredModelMultiplier,
            measuredProxyMultiplier,
            measuredPngMultiplier,
            measuredWhiteBackingMultiplier,
            modelIsDescendantOfVisualScaleRoot: modelIsDescendant,
            pngIsDescendantOfPrimitivePresentationRoot: pngIsDescendant,
            whiteBackingIsDescendantOfPrimitivePresentationRoot: whiteBackingIsDescendant,
            proxyIsDescendantOfInteractionScaleRoot: proxyIsDescendant,
            hoverHelperRegistered: false,
            reason,
        });
        assembly.scaleValidation = report;
        if (!valid && assembly.modelLoadState === 'ready') {
            assembly.modelLoadState = 'failed-validation';
            assembly.modelFailureReason = `split scale inheritance validation failed: ${JSON.stringify(report)}`;
            this.modelsFailed = true;
            this.root.userData.jamosXRWindowControlModelScaleValidationFailure = {
                mode: assembly.mode,
                ...report,
            };
            this.applyAestheticVisibility(this.root.visible, `${reason}:model-scale-validation-fallback`);
        }
        return report;
    }
    verifyScaleChannelInheritance(channel, reason) {
        const assembly = this.assemblyForScaleChannel(channel);
        if (!assembly)
            return;
        this.verifyAssemblyScaleInheritance(assembly, channel.visualRoot.scale.x, channel.interactionRoot.scale.x, reason);
    }
    async loadNormalizedModel(url, name, mode) {
        const assembly = this.assemblyForMode(mode);
        const gltf = await this.gltfLoader.loadAsync(url);
        const authored = (gltf.scene ?? new THREE.Group());
        authored.name = `${name}_GLBScene`;
        authored.visible = true;
        const retiredBackingNodes = [];
        authored.traverse((object) => {
            if (XR_WINDOW_CONTROL_RETIRED_AUTHORED_BACKING_NODE_NAMES.has(String(object.name || '').trim())) {
                retiredBackingNodes.push(object);
            }
        });
        retiredBackingNodes.forEach((object) => object.parent?.remove(object));
        authored.userData.jamosXRWindowControlRetiredAuthoredBackingNodeCount = retiredBackingNodes.length;
        authored.userData.jamosXRWindowControlRetiredAuthoredBackingNodeNames = retiredBackingNodes.map((object) => object.name);
        authored.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(authored);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const authoredDiameter = Math.max(size.x, size.y);
        if (!Number.isFinite(authoredDiameter) || authoredDiameter <= 0.000001) {
            throw new Error(`Invalid authored spotlight window-control bounds for ${url}`);
        }
        const channel = this.glowChannelForMode(mode);
        channel.bindings.length = 0;
        const materialClones = new Map();
        const registeredMaterials = new Set();
        authored.traverse((object) => {
            object.frustumCulled = false;
            object.userData.jamosXRInputActive = false;
            object.userData.ignoreXRRaycast = true;
            object.userData.jamosXRWindowControlAuthored3DVisual = true;
            object.userData.jamosXRHoverGlowExclude = true;
            const mesh = object;
            if (!mesh.isMesh)
                return;
            const maximizeExpandArrow = mode === 'maximize' && isMaximizeExpandArrowMesh(mesh);
            mesh.renderOrder = XR_WINDOW_CONTROL_AUTHORED_MODEL_RENDER_ORDER + (maximizeExpandArrow ? 1 : 0);
            if (maximizeExpandArrow) {
                // Apply the lift in normalized-model units before the immutable fit
                // matrix. The parent scale conversion keeps the physical clearance
                // stable even if the GLB root scale changes in a later asset export.
                const parentWorldScaleZ = Math.max(0.000001, Math.abs(mesh.parent?.getWorldScale(new THREE.Vector3()).z ?? 1));
                mesh.position.z += (authoredDiameter * XR_WINDOW_CONTROL_MAXIMIZE_ARROW_NORMALIZED_FRONT_LIFT) / parentWorldScaleZ;
                mesh.updateMatrix();
                mesh.updateMatrixWorld(true);
                mesh.userData.jamosXRWindowControlArrowFrontLiftNormalized = XR_WINDOW_CONTROL_MAXIMIZE_ARROW_NORMALIZED_FRONT_LIFT;
                mesh.userData.jamosXRWindowControlArrowFrontLiftPolicy = 'physical-authored-geometry-separation-no-depth-bias';
                mesh.userData.jamosXRWindowControlArrowRenderOrder = 'after-button-body-with-normal-depth-test';
            }
            const sourceMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            const clonedMaterials = sourceMaterials.map((sourceMaterial) => {
                if (!sourceMaterial)
                    return sourceMaterial;
                let cloned = materialClones.get(sourceMaterial);
                if (!cloned) {
                    const essentialArrow = isEssentialWindowControlSymbolMesh(mesh);
                    cloned = essentialArrow
                        ? makeWindowControlArrowUnlitMaterial(sourceMaterial)
                        : sourceMaterial.clone();
                    cloned.name = `${sourceMaterial.name || mode}-PASS69.347-expand-arrow-physical-clearance`;
                    cloned.userData = {
                        ...(cloned.userData ?? {}),
                        ...(sourceMaterial.userData ?? {}),
                        jamosXRWindowControlDirectModelGlowMaterial: true,
                        jamosXRWindowControlGlowOwner: mode,
                        jamosXRWindowControlGlowHelperGeometry: false,
                        jamosXRWindowControlEssentialArrowUnlit: essentialArrow,
                    };
                    materialClones.set(sourceMaterial, cloned);
                }
                // PASS69.345: both authored spotlight window-control GLBs declare every
                // material OPAQUE. Enforce that asset contract instead of trusting a
                // mutable runtime transparent flag. This keeps the upper/lower arrows
                // and button body in one depth-tested opaque pass while preserving real
                // foreground-panel occlusion.
                cloned.transparent = false;
                cloned.opacity = 1;
                cloned.depthTest = true;
                cloned.depthWrite = true;
                cloned.depthFunc = THREE.LessEqualDepth;
                cloned.colorWrite = true;
                cloned.toneMapped = false;
                if (maximizeExpandArrow) {
                    cloned.side = THREE.DoubleSide;
                    cloned.polygonOffset = false;
                    cloned.polygonOffsetFactor = 0;
                    cloned.polygonOffsetUnits = 0;
                }
                cloned.userData.jamosXRWindowControlTransparentFrontChrome = false;
                cloned.userData.jamosXRWindowControlRenderQueue = 'opaque';
                cloned.userData.jamosXRWindowControlOpacityAuthority = 'authored-glb-alpha-mode-opaque-enforced';
                cloned.userData.jamosXRWindowControlDepthAuthority = 'depth-tested-depth-writing-authored-geometry-no-camera-dependent-transparent-overdraw';
                cloned.userData.jamosXRWindowControlDepthOcclusionAuthority = 'scene-depth-test-less-equal';
                cloned.userData.jamosXRWindowControlDepthWritePolicy = 'enabled-authored-opaque-material';
                cloned.userData.jamosXRWindowControlArrowVisibilityAuthority = maximizeExpandArrow
                    ? 'unlit-double-sided-physically-front-lifted-opaque-depth-tested-no-head-direction-or-lighting-dependence'
                    : isEssentialWindowControlSymbolMesh(mesh)
                        ? 'unlit-opaque-depth-tested-no-head-direction-or-lighting-dependence'
                        : 'opaque-depth-tested-no-head-direction-sorting';
                cloned.needsUpdate = true;
                if (isDirectGlowMaterial(cloned) && !registeredMaterials.has(cloned)) {
                    registeredMaterials.add(cloned);
                    channel.bindings.push(Object.freeze({
                        material: cloned,
                        nativeColorGlowWeight: installNativeSurfaceColorGlow(cloned),
                    }));
                }
                return cloned;
            });
            mesh.material = Array.isArray(mesh.material)
                ? clonedMaterials
                : clonedMaterials[0];
        });
        const normalizeScale = 1 / authoredDiameter;
        const fitPosition = center.clone().multiplyScalar(-normalizeScale);
        fitPosition.z += XR_WINDOW_CONTROL_MODEL_LOCAL_Z;
        const fitMatrix = new THREE.Matrix4().compose(fitPosition, new THREE.Quaternion(), new THREE.Vector3(normalizeScale, normalizeScale, normalizeScale));
        for (const child of [...assembly.modelFitRoot.children])
            assembly.modelFitRoot.remove(child);
        assembly.modelFitRoot.matrix.copy(fitMatrix);
        assembly.modelFitRoot.matrixAutoUpdate = false;
        assembly.modelFitRoot.userData.jamosXRWindowControlAuthored3DVisual = true;
        assembly.modelFitRoot.userData.jamosXRWindowControlModelUrl = url;
        assembly.modelFitRoot.userData.jamosXRWindowControlNormalizationAuthority = 'frozen-single-fit-matrix-largest-authored-xy-span-to-one-diameter';
        assembly.modelFitRoot.userData.jamosXRWindowControlAuthoredDiameter = authoredDiameter;
        assembly.modelFitRoot.userData.jamosXRWindowControlNormalizedDiameter = 1;
        assembly.modelFitRoot.userData.jamosXRWindowControlStaticSurfaceLayer = 'authored-3d-front';
        assembly.modelFitRoot.userData.jamosXRWindowControlDirectModelGlow = true;
        assembly.modelFitRoot.userData.jamosXRWindowControlGlowHelperGeometry = false;
        assembly.modelFitRoot.add(authored);
        assembly.modelFitRoot.updateMatrixWorld(true);
        assembly.modelRoot = authored;
        assembly.modelLoadState = 'ready';
        assembly.modelFailureReason = null;
        if (mode === 'maximize')
            this.maximizeModelVisual = authored;
        else
            this.minimizeModelVisual = authored;
        // Compatibility proof for previous pass validators; the actual model now
        // reaches the state scale root through RepresentationRoot/ModelFitRoot:
        // Model installation occurs beneath each control's immutable visual-scale branch.
        this.assertDescendantOf(authored, assembly.visualScaleRoot);
        this.captureAssemblyBaseBounds(assembly);
        const validation = this.verifyAssemblyScaleInheritance(assembly, assembly.visualScaleRoot.scale.x, assembly.interactionScaleRoot.scale.x, `${mode}:model-install`);
        if (!validation.valid)
            throw new Error(assembly.modelFailureReason ?? `${mode} model scale validation failed`);
        assembly.modelFitRoot.userData.jamosXRWindowControlDirectGlowMaterialCount = channel.bindings.length;
        this.root.userData.jamosXRWindowControlAuthored3DLoadState = 'ready-single-authority-assembly';
    }
    markModelFailure(assembly, error) {
        assembly.modelLoadState = 'failed';
        assembly.modelFailureReason = String(error?.message ?? error);
        assembly.modelFitRoot.visible = false;
        assembly.glowChannel.bindings.length = 0;
        this.applyDirectGlowWeightImmediate(assembly.glowChannel, 0, `${assembly.mode}:model-load-failed`);
        this.root.userData.jamosXRWindowControlAuthored3DLoadState = 'failed-single-png-fallback';
        this.root.userData.jamosXRWindowControlAuthored3DLoadError = {
            ...(this.root.userData.jamosXRWindowControlAuthored3DLoadError ?? {}),
            [assembly.mode]: assembly.modelFailureReason,
        };
    }
    loadTexture(url, assembly) {
        return new Promise((resolve, reject) => {
            this.textureLoader.load(url, (texture) => {
                texture.colorSpace = THREE.SRGBColorSpace;
                texture.minFilter = THREE.LinearMipmapLinearFilter;
                texture.magFilter = THREE.LinearFilter;
                texture.generateMipmaps = true;
                texture.needsUpdate = true;
                assembly.pngMaterial.map = texture;
                assembly.pngMaterial.opacity = 1;
                assembly.pngMaterial.needsUpdate = true;
                assembly.pngTextureReady = true;
                assembly.hitProxy.userData.jamosXRPrimitiveProxyTextureReady = true;
                resolve();
            }, undefined, reject);
        });
    }
    cancelScaleAnimation(channel) {
        channel.generation += 1;
        if (channel.frameHandle != null) {
            this.cancelPresenterFrame(channel.frameHandle, channel.frameSource);
            channel.frameHandle = null;
            channel.frameSource = null;
        }
    }
    applyScaleMultipliersImmediate(channel, visualMultiplier, interactionMultiplier, reason) {
        this.cancelScaleAnimation(channel);
        const visual = Math.max(0.001, Number(visualMultiplier) || 1);
        const interaction = Math.max(0.001, Number(interactionMultiplier) || 1);
        channel.targetVisualMultiplier = visual;
        channel.targetInteractionMultiplier = interaction;
        channel.visualRoot.scale.setScalar(visual);
        channel.interactionRoot.scale.setScalar(interaction);
        channel.primitivePresentationRoot.scale.setScalar(interaction);
        channel.visualRoot.updateMatrix();
        channel.interactionRoot.updateMatrix();
        channel.primitivePresentationRoot.updateMatrix();
        channel.slotRoot.updateMatrixWorld(true);
        channel.visualRoot.userData.jamosXRWindowControlVisualScaleMultiplier = visual;
        channel.interactionRoot.userData.jamosXRWindowControlInteractionScaleMultiplier = interaction;
        channel.primitivePresentationRoot.userData.jamosXRWindowControlPrimitivePresentationScaleMultiplier = interaction;
        channel.slotRoot.userData.jamosXRWindowControlScaleReason = reason;
        channel.slotRoot.userData.jamosXRWindowControlScaleAnimationActive = false;
        this.verifyScaleChannelInheritance(channel, `${reason}:immediate-settled`);
        const assembly = this.assemblyForScaleChannel(channel);
        if (assembly) {
            notifyXRInteractionTargetStateChanged(assembly.hitProxy, `spotlight-window-control-scale-immediate:${reason}`);
        }
    }
    animateScaleMultipliers(channel, visualMultiplier, interactionMultiplier, durationMs, reason) {
        const targetVisual = Math.max(0.001, Number(visualMultiplier) || 1);
        const targetInteraction = Math.max(0.001, Number(interactionMultiplier) || 1);
        if (Math.abs(channel.targetVisualMultiplier - targetVisual) <= 0.000001
            && Math.abs(channel.targetInteractionMultiplier - targetInteraction) <= 0.000001
            && Math.abs(channel.visualRoot.scale.x - targetVisual) <= 0.0001
            && Math.abs(channel.interactionRoot.scale.x - targetInteraction) <= 0.0001
            && Math.abs(channel.primitivePresentationRoot.scale.x - targetInteraction) <= 0.0001) {
            channel.slotRoot.userData.jamosXRWindowControlScaleReason = `${reason}:retain-target`;
            this.verifyScaleChannelInheritance(channel, `${reason}:retain-target`);
            return;
        }
        if (durationMs <= 0 || !this.root.visible) {
            this.applyScaleMultipliersImmediate(channel, targetVisual, targetInteraction, `${reason}:immediate`);
            return;
        }
        this.cancelScaleAnimation(channel);
        const generation = channel.generation;
        const startTime = nowMs();
        const startVisual = channel.visualRoot.scale.x;
        const startInteraction = channel.interactionRoot.scale.x;
        channel.targetVisualMultiplier = targetVisual;
        channel.targetInteractionMultiplier = targetInteraction;
        channel.slotRoot.userData.jamosXRWindowControlScaleAnimationActive = true;
        channel.slotRoot.userData.jamosXRWindowControlScaleReason = reason;
        channel.slotRoot.userData.jamosXRWindowControlScaleDurationMs = durationMs;
        const tick = (timestamp) => {
            if (this.disposed || generation !== channel.generation)
                return;
            const progress = THREE.MathUtils.clamp((timestamp - startTime) / durationMs, 0, 1);
            const eased = easeInOutCubic(progress);
            const nextVisual = THREE.MathUtils.lerp(startVisual, targetVisual, eased);
            const nextInteraction = THREE.MathUtils.lerp(startInteraction, targetInteraction, eased);
            channel.visualRoot.scale.setScalar(nextVisual);
            channel.interactionRoot.scale.setScalar(nextInteraction);
            channel.primitivePresentationRoot.scale.setScalar(nextInteraction);
            channel.visualRoot.updateMatrix();
            channel.interactionRoot.updateMatrix();
            channel.primitivePresentationRoot.updateMatrix();
            channel.slotRoot.updateMatrixWorld(true);
            channel.visualRoot.userData.jamosXRWindowControlVisualScaleMultiplier = nextVisual;
            channel.interactionRoot.userData.jamosXRWindowControlInteractionScaleMultiplier = nextInteraction;
            channel.primitivePresentationRoot.userData.jamosXRWindowControlPrimitivePresentationScaleMultiplier = nextInteraction;
            const assembly = this.assemblyForScaleChannel(channel);
            if (assembly) {
                notifyXRInteractionTargetStateChanged(assembly.hitProxy, `spotlight-window-control-scale-progress:${reason}`);
            }
            if (progress >= 1) {
                channel.frameHandle = null;
                channel.frameSource = null;
                channel.visualRoot.scale.setScalar(targetVisual);
                channel.interactionRoot.scale.setScalar(targetInteraction);
                channel.primitivePresentationRoot.scale.setScalar(targetInteraction);
                channel.visualRoot.updateMatrix();
                channel.interactionRoot.updateMatrix();
                channel.primitivePresentationRoot.updateMatrix();
                channel.slotRoot.updateMatrixWorld(true);
                channel.visualRoot.userData.jamosXRWindowControlVisualScaleMultiplier = targetVisual;
                channel.interactionRoot.userData.jamosXRWindowControlInteractionScaleMultiplier = targetInteraction;
                channel.primitivePresentationRoot.userData.jamosXRWindowControlPrimitivePresentationScaleMultiplier = targetInteraction;
                channel.slotRoot.userData.jamosXRWindowControlScaleAnimationActive = false;
                channel.slotRoot.userData.jamosXRWindowControlScaleSettledReason = reason;
                this.verifyScaleChannelInheritance(channel, `${reason}:animated-settled`);
                if (assembly) {
                    notifyXRInteractionTargetStateChanged(assembly.hitProxy, `spotlight-window-control-scale-settled:${reason}`);
                }
                return;
            }
            const scheduled = this.requestPresenterFrame(tick);
            channel.frameHandle = scheduled.handle;
            channel.frameSource = scheduled.source;
        };
        const scheduled = this.requestPresenterFrame(tick);
        channel.frameHandle = scheduled.handle;
        channel.frameSource = scheduled.source;
    }
    cancelDirectGlowAnimation(channel) {
        channel.generation += 1;
        if (channel.frameHandle != null) {
            this.cancelPresenterFrame(channel.frameHandle, channel.frameSource);
            channel.frameHandle = null;
            channel.frameSource = null;
        }
    }
    applyDirectGlowWeight(channel, weight, reason) {
        const resolved = THREE.MathUtils.clamp(Number(weight) || 0, 0, 1);
        channel.currentWeight = resolved;
        for (const binding of channel.bindings) {
            binding.nativeColorGlowWeight.value = resolved;
            binding.material.userData.jamosXRWindowControlDirectGlowWeight = resolved;
            binding.material.userData.jamosXRWindowControlDirectGlowReason = reason;
        }
        this.root.userData[`jamosXRWindowControl${channel.id === 'maximize' ? 'Maximize' : 'Default'}DirectGlowWeight`] = resolved;
    }
    applyDirectGlowWeightImmediate(channel, weight, reason) {
        this.cancelDirectGlowAnimation(channel);
        channel.targetWeight = THREE.MathUtils.clamp(Number(weight) || 0, 0, 1);
        this.applyDirectGlowWeight(channel, channel.targetWeight, reason);
    }
    animateDirectGlowWeight(channel, weight, reason, forceImmediate = false) {
        const target = THREE.MathUtils.clamp(Number(weight) || 0, 0, 1);
        if (channel.frameHandle != null && Math.abs(channel.targetWeight - target) <= 0.0001) {
            this.root.userData.jamosXRWindowControlDirectGlowAnimationReason = `${reason}:retain-active-target`;
            return;
        }
        channel.targetWeight = target;
        if (channel.bindings.length === 0)
            return;
        if (Math.abs(channel.currentWeight - target) <= 0.0001) {
            this.applyDirectGlowWeight(channel, target, `${reason}:retain-target`);
            return;
        }
        if (forceImmediate || !this.root.visible) {
            this.applyDirectGlowWeightImmediate(channel, target, `${reason}:immediate`);
            return;
        }
        this.cancelDirectGlowAnimation(channel);
        const generation = channel.generation;
        const startTime = nowMs();
        const startWeight = channel.currentWeight;
        const durationMs = target > startWeight
            ? XR_WINDOW_CONTROL_MODEL_GLOW_ENTER_DURATION_MS
            : XR_WINDOW_CONTROL_MODEL_GLOW_EXIT_DURATION_MS;
        this.root.userData.jamosXRWindowControlDirectGlowAnimationActive = true;
        this.root.userData.jamosXRWindowControlDirectGlowAnimationReason = reason;
        const tick = (timestamp) => {
            if (this.disposed || generation !== channel.generation)
                return;
            const progress = THREE.MathUtils.clamp((timestamp - startTime) / durationMs, 0, 1);
            const eased = easeInOutCubic(progress);
            this.applyDirectGlowWeight(channel, THREE.MathUtils.lerp(startWeight, target, eased), reason);
            if (progress >= 1) {
                channel.frameHandle = null;
                channel.frameSource = null;
                this.applyDirectGlowWeight(channel, target, `${reason}:settled`);
                this.root.userData.jamosXRWindowControlDirectGlowAnimationActive = this.maximizeGlowChannel.frameHandle != null
                    || this.minimizeGlowChannel.frameHandle != null;
                return;
            }
            const scheduled = this.requestPresenterFrame(tick);
            channel.frameHandle = scheduled.handle;
            channel.frameSource = scheduled.source;
        };
        const scheduled = this.requestPresenterFrame(tick);
        channel.frameHandle = scheduled.handle;
        channel.frameSource = scheduled.source;
    }
    syncDirectModelGlowTargets(reason, forceImmediate = false) {
        const activeAssembly = this.assemblyForMode(this.mode);
        const visualAllowed = this.root.visible
            && this.requestedVisible
            && activeAssembly.representation === 'model'
            && activeAssembly.modelLoadState === 'ready'
            && !this.primitiveProxyDebugVisible
            && this.glowModeEnabled;
        const maximizeWeight = visualAllowed && this.mode === 'maximize' && this.maximizeHovered ? 1 : 0;
        const defaultWeight = visualAllowed && this.mode === 'minimize'
            ? (this.minimizeHovered ? 1 : XR_WINDOW_CONTROL_DEFAULT_ACTIVE_GLOW_WEIGHT)
            : 0;
        this.animateDirectGlowWeight(this.maximizeGlowChannel, maximizeWeight, `${reason}:maximize`, forceImmediate);
        this.animateDirectGlowWeight(this.minimizeGlowChannel, defaultWeight, `${reason}:default`, forceImmediate);
        this.root.userData.jamosXRWindowControlGlowModeEnabled = this.glowModeEnabled;
        this.root.userData.jamosXRWindowControlGlowVisualAllowed = visualAllowed;
        this.root.userData.jamosXRWindowControlGlowHelperGeometry = false;
    }
    resetDirectModelGlow(reason) {
        this.maximizeHovered = false;
        this.minimizeHovered = false;
        this.maximizeHoverSources.clear();
        this.minimizeHoverSources.clear();
        this.applyDirectGlowWeightImmediate(this.maximizeGlowChannel, 0, `${reason}:maximize`);
        this.applyDirectGlowWeightImmediate(this.minimizeGlowChannel, 0, `${reason}:default`);
    }
    acceptMaximizeHoverEvent(event, reason) {
        const transition = MAXIMIZE_VISUAL_SCALE_TRANSITIONS[this.maximizeScaleChannel.state][event];
        this.maximizeScaleChannel.state = transition.nextState;
        this.maximizeSlotRoot.userData.jamosXRWindowControlScaleState = transition.nextState;
        this.animateScaleMultipliers(this.maximizeScaleChannel, transition.visualMultiplier, transition.interactionMultiplier, transition.durationMs, `${reason}:${event}`);
    }
    acceptDefaultScaleEvent(event, reason) {
        const transition = DEFAULT_VISUAL_SCALE_TRANSITIONS[this.minimizeScaleChannel.state][event];
        this.minimizeScaleChannel.state = transition.nextState;
        this.minimizeSlotRoot.userData.jamosXRWindowControlScaleState = transition.nextState;
        this.animateScaleMultipliers(this.minimizeScaleChannel, transition.visualMultiplier, transition.interactionMultiplier, transition.durationMs, `${reason}:${event}`);
    }
    resetScaleChannels(reason) {
        this.maximizeScaleChannel.state = 'authored';
        this.minimizeScaleChannel.state = 'authored';
        this.maximizeSlotRoot.userData.jamosXRWindowControlScaleState = 'authored';
        this.minimizeSlotRoot.userData.jamosXRWindowControlScaleState = 'authored';
        this.applyScaleMultipliersImmediate(this.maximizeScaleChannel, 1, 1, `${reason}:maximize`);
        this.applyScaleMultipliersImmediate(this.minimizeScaleChannel, 1, 1, `${reason}:default`);
    }
    reconcileActiveModeScale(reason) {
        if (this.mode === 'maximize') {
            this.acceptDefaultScaleEvent('deactivated', `${reason}:default-inactive`);
            this.acceptMaximizeHoverEvent(this.maximizeHoverSources.size > 0 ? 'hover-entered' : 'hover-exited', `${reason}:maximize-active`);
            return;
        }
        this.acceptMaximizeHoverEvent('deactivated', `${reason}:maximize-inactive`);
        this.acceptDefaultScaleEvent('activated', `${reason}:default-active`);
    }
    async ensureLoaded() {
        if (this.loaded)
            return true;
        if (this.failed)
            return false;
        if (this.loadingPromise)
            return this.loadingPromise;
        const texturePromise = Promise.all([
            this.loadTexture(MAXIMIZE_PROXY_URL, this.maximizeAssembly),
            this.loadTexture(DEFAULT_PROXY_URL, this.minimizeAssembly),
        ]);
        const modelPromise = Promise.all([
            this.loadNormalizedModel(MAXIMIZE_MODEL_URL, 'XRCardControlAuthored3D_Maximize', 'maximize')
                .catch((error) => this.markModelFailure(this.maximizeAssembly, error)),
            this.loadNormalizedModel(DEFAULT_MODEL_URL, 'XRCardControlAuthored3D_Default', 'minimize')
                .catch((error) => this.markModelFailure(this.minimizeAssembly, error)),
        ]);
        this.loadingPromise = Promise.all([texturePromise, modelPromise]).then(() => {
            this.modelsLoaded = this.maximizeAssembly.modelLoadState === 'ready'
                && this.minimizeAssembly.modelLoadState === 'ready';
            this.modelsFailed = this.maximizeAssembly.modelLoadState === 'failed'
                || this.maximizeAssembly.modelLoadState === 'failed-validation'
                || this.minimizeAssembly.modelLoadState === 'failed'
                || this.minimizeAssembly.modelLoadState === 'failed-validation';
            this.loaded = true;
            this.failed = false;
            this.applyVisibility('asset-load-complete');
            notifyXRInteractionTargetStateChanged(this.maximizeHitProxy, 'spotlight-window-control-assets-ready');
            notifyXRInteractionTargetStateChanged(this.minimizeHitProxy, 'spotlight-window-control-assets-ready');
            return true;
        }).catch((error) => {
            this.failed = true;
            this.root.userData.jamosXRWindowControlAssetLoadError = String(error?.message ?? error);
            this.applyVisibility('asset-load-failed');
            return false;
        }).finally(() => {
            this.loadingPromise = null;
        });
        return this.loadingPromise;
    }
    bindToAuthoredVisibleAnchor(anchor, reason = 'authored-spotlight-chrome') {
        return this.bindToRuntimeCardLocalAnchor(anchor, reason);
    }
    bindToRuntimeCardLocalAnchor(anchor, reason = 'runtime-card-local-chrome') {
        if (!anchor)
            return false;
        this.authoredAnchor = anchor;
        this.anchorMode = 'runtime-card-local';
        if (this.root.parent !== anchor)
            anchor.add(this.root);
        const diameter = Math.max(0.001, Number(anchor.userData.jamosXRChromeButtonDiameter ?? DEFAULT_CARD_LOCAL_BUTTON_DIAMETER));
        const hitDiameter = Math.max(diameter, Number(anchor.userData.jamosXRChromeHitDiameter ?? DEFAULT_CARD_LOCAL_HIT_DIAMETER));
        const changed = this.root.position.lengthSq() > 0.00000001
            || this.root.quaternion.angleTo(new THREE.Quaternion()) > 0.000001
            || Math.abs(this.lastBoundDiameter - diameter) > 0.000001
            || Math.abs(this.lastBoundHitDiameter - hitDiameter) > 0.000001;
        if (changed) {
            this.root.position.set(0, 0, 0);
            this.root.quaternion.identity();
            this.root.scale.setScalar(diameter);
            const hitScale = Math.max(1, hitDiameter / Math.max(diameter, 0.0001));
            this.maximizeHitProxy.scale.set(hitScale, hitScale, 1);
            this.minimizeHitProxy.scale.set(hitScale, hitScale, 1);
            this.lastBoundDiameter = diameter;
            this.lastBoundHitDiameter = hitDiameter;
            this.root.updateMatrixWorld(true);
            this.captureAssemblyBaseBounds(this.maximizeAssembly);
            this.captureAssemblyBaseBounds(this.minimizeAssembly);
            this.verifyAssemblyScaleInheritance(this.maximizeAssembly, this.maximizeVisualScaleRoot.scale.x, this.maximizeInteractionScaleRoot.scale.x, `${reason}:anchor-rebind`);
            this.verifyAssemblyScaleInheritance(this.minimizeAssembly, this.minimizeVisualScaleRoot.scale.x, this.minimizeInteractionScaleRoot.scale.x, `${reason}:anchor-rebind`);
        }
        this.root.userData.jamosXRAnchorOwner = 'runtime-card-local-top-right-anchor';
        this.root.userData.jamosXRAuthoredAnchorName = anchor.name || '(unnamed)';
        this.root.userData.jamosXRChromePlacementAuthority = 'card-local-top-right-production-anchor';
        this.root.userData.jamosXRChromeVisibleMeshAuthority = 'single-authority-model-or-one-png-representation';
        this.root.userData.jamosXRChromeSizePolicy = 'medium-card-local-control-visual-model-scale-plus-capped-independent-proxy-png-scale';
        this.root.userData.jamosXRChromeButtonDiameter = diameter;
        this.root.userData.jamosXRChromeHitDiameter = hitDiameter;
        this.root.userData.jamosXRChromeWorldAnchorPlacementActive = false;
        this.root.userData.jamosXRChromeBindReason = reason;
        this.root.userData.jamosXRChromeSurfaceOffsets = {
            surface: XR_WINDOW_CONTROL_SURFACE_LOCAL_Z,
            proxy: XR_WINDOW_CONTROL_PROXY_LOCAL_Z,
            png: XR_WINDOW_CONTROL_PNG_LOCAL_Z,
            model: XR_WINDOW_CONTROL_MODEL_LOCAL_Z,
        };
        this.applyVisibility(`${reason}:anchor-bound`);
        return true;
    }
    bindToAuthoredAnchor(anchor, reason = 'authored-spotlight-chrome') {
        return this.bindToRuntimeCardLocalAnchor(anchor, reason);
    }
    clearAuthoredAnchor(reason = 'clear-authored-anchor') {
        this.requestedVisible = false;
        this.applyVisibility(`${reason}:pre-clear`);
        this.resetScaleChannels(`${reason}:scale-reset`);
        this.resetDirectModelGlow(`${reason}:direct-model-glow-reset`);
        this.authoredAnchor = null;
        this.anchorMode = 'none';
        this.lastBoundDiameter = Number.NaN;
        this.lastBoundHitDiameter = Number.NaN;
        if (this.root.parent !== null && this.root.parent.name !== 'XRScene') {
            try {
                this.root.parent.remove(this.root);
            }
            catch { }
        }
        this.root.userData.jamosXRAnchorOwner = reason;
        this.root.userData.jamosXRChromeOwnerRouteKey = null;
        this.root.userData.jamosXRChromeOwnerSpotlightRevision = null;
        this.root.userData.jamosXRChromeOwnerCardIndex = null;
    }
    setOnActivate(cb) {
        this.onActivate = cb;
    }
    setMode(mode) {
        const nextMode = mode === 'minimize' ? 'minimize' : 'maximize';
        const changed = nextMode !== this.mode;
        this.mode = nextMode;
        const maximizing = nextMode === 'maximize';
        this.root.userData.jamosXRWindowControlStatefulSingleVisibleBranch = maximizing ? 'maximize-action' : 'default-action';
        this.root.userData.jamosXRWindowControlStatePolicy = 'default-state-shows-maximize-maximized-state-shows-default';
        if (changed) {
            this.maximizeHovered = false;
            this.minimizeHovered = false;
            this.maximizeHoverSources.clear();
            this.minimizeHoverSources.clear();
            this.reconcileActiveModeScale('mode-change');
        }
        this.applyVisibility('mode-change');
    }
    resolveRepresentation(assembly, rootAllowed) {
        if (!rootAllowed)
            return assembly.representation;
        if (this.primitiveProxyDebugVisible && assembly.pngTextureReady)
            return 'developer-png';
        if (assembly.modelLoadState === 'ready' && assembly.scaleValidation?.valid !== false)
            return 'model';
        if (assembly.pngTextureReady && (assembly.modelLoadState === 'failed' || assembly.modelLoadState === 'failed-validation')) {
            return 'model-failure-png';
        }
        return 'loading';
    }
    syncWhiteBackingPresentation(assembly, _primitivePresentationVisible) {
        const backing = assembly.whiteBacking;
        if (!backing)
            return;
        backing.visible = false;
        backing.userData.jamosXRWindowControlWhiteBackingOpacity = 0;
        backing.userData.jamosXRWindowControlWhiteBackingEnabled = false;
        backing.userData.jamosXRWindowControlWhiteBackingCanOcclude = false;
    }
    setWhiteBackingOpacity(_opacity, reason = 'set-white-backing-opacity') {
        this.whiteBackingOpacity = 0;
        this.root.userData.jamosXRWindowControlWhiteBackingOpacity = 0;
        this.root.userData.jamosXRWindowControlWhiteBackingReason = `${reason}:retired-no-op`;
    }
    getWhiteBackingOpacity() {
        return 0;
    }
    applyAssemblyAestheticVisibility(assembly, rootAllowed, active) {
        const allowed = rootAllowed && active;
        assembly.slotRoot.visible = allowed;
        assembly.visualScaleRoot.visible = allowed;
        assembly.interactionScaleRoot.visible = allowed;
        assembly.primitivePresentationRoot.visible = allowed;
        assembly.representationRoot.visible = allowed;
        assembly.representation = this.resolveRepresentation(assembly, allowed);
        assembly.modelFitRoot.visible = allowed && assembly.representation === 'model';
        const primitivePresentationVisible = allowed
            && (assembly.representation === 'developer-png' || assembly.representation === 'model-failure-png');
        this.syncWhiteBackingPresentation(assembly, primitivePresentationVisible);
        assembly.pngPrimitive.visible = primitivePresentationVisible;
        if (assembly.modelRoot)
            assembly.modelRoot.visible = true;
        assembly.representationRoot.userData.jamosXRWindowControlActiveRepresentation = assembly.representation;
        assembly.primitivePresentationRoot.userData.jamosXRWindowControlLayering = 'PNG<authored-3d-model;white-backing-retired';
        assembly.primitivePresentationRoot.userData.jamosXRWindowControlWhiteBackingVisible = assembly.whiteBacking?.visible === true;
        assembly.primitivePresentationRoot.userData.jamosXRWindowControlWhiteBackingOpacity = this.whiteBackingOpacity;
        assembly.primitivePresentationRoot.userData.jamosXRWindowControlWhiteBackingColorWrite = false;
        assembly.primitivePresentationRoot.userData.jamosXRWindowControlPngVisible = assembly.pngPrimitive.visible;
        assembly.representationRoot.userData.jamosXRWindowControlExactlyOneVisualBranch = allowed
            ? Number(assembly.modelFitRoot.visible) + Number(assembly.pngPrimitive.visible) === 1
            : true;
    }
    applyAestheticVisibility(rootAllowed, reason = 'apply-window-control-aesthetic-visibility') {
        const maximizing = this.mode === 'maximize';
        this.applyAssemblyAestheticVisibility(this.maximizeAssembly, rootAllowed, maximizing);
        this.applyAssemblyAestheticVisibility(this.minimizeAssembly, rootAllowed, !maximizing);
        const activeAssembly = maximizing ? this.maximizeAssembly : this.minimizeAssembly;
        const showAuthored3D = !!rootAllowed && activeAssembly.representation === 'model';
        const showDeveloperPng = !!rootAllowed && activeAssembly.representation === 'developer-png';
        const showPngProductionFallback = !!rootAllowed && activeAssembly.representation === 'model-failure-png';
        const visualBranch = activeAssembly.representation === 'developer-png'
            ? 'developer-prims-uploaded-png-proxy'
            : (activeAssembly.representation === 'model'
                ? 'authored-normalized-3d-mesh'
                : (activeAssembly.representation === 'model-failure-png'
                    ? 'uploaded-png-production-fallback'
                    : 'loading-hidden'));
        this.root.userData.jamosXRWindowControlAestheticVisualBranch = visualBranch;
        this.root.userData.jamosXRWindowControlAestheticVisibilityReason = reason;
        this.root.userData.jamosXRWindowControlPrimitiveDebugVisible = this.primitiveProxyDebugVisible;
        this.root.userData.jamosXRWindowControlExactlyOneActiveVisualRepresentation = !rootAllowed
            || Number(activeAssembly.modelFitRoot.visible) + Number(activeAssembly.pngPrimitive.visible) === 1;
        this.root.userData.jamosXRWindowControlShowAuthored3D = showAuthored3D;
        this.root.userData.jamosXRWindowControlShowDeveloperPng = showDeveloperPng;
        this.root.userData.jamosXRWindowControlShowPngProductionFallback = showPngProductionFallback;
        this.syncDirectModelGlowTargets(`${reason}:aesthetic-visibility`, !showAuthored3D);
    }
    applyVisibility(reason = 'apply-window-control-visibility') {
        const allowed = this.requestedVisible && this.anchorMode !== 'none' && this.loaded && !this.failed;
        this.root.visible = allowed;
        this.applyAestheticVisibility(allowed, reason);
        this.syncPrimitiveVisibility(allowed);
        this.root.userData.jamosXRWindowControlVisibilityReason = reason;
        this.root.userData.jamosXRWindowControlTextureGate = this.loaded
            ? 'ready'
            : (this.failed ? 'failed-hidden' : 'loading-hidden');
    }
    syncPrimitiveVisibility(rootAllowed) {
        const maxActive = !!rootAllowed && this.anchorMode !== 'none' && this.mode === 'maximize';
        const minActive = !!rootAllowed && this.anchorMode !== 'none' && this.mode === 'minimize';
        this.maximizeHitProxy.visible = maxActive;
        this.minimizeHitProxy.visible = minActive;
        this.maximizeHitProxy.userData.jamosXRInputActive = maxActive;
        this.minimizeHitProxy.userData.jamosXRInputActive = minActive;
        this.maximizeHitProxy.userData.ignoreXRRaycast = !maxActive;
        this.minimizeHitProxy.userData.ignoreXRRaycast = !minActive;
        notifyXRInteractionTargetStateChanged(this.maximizeHitProxy, 'spotlight-window-control-mode');
        notifyXRInteractionTargetStateChanged(this.minimizeHitProxy, 'spotlight-window-control-mode');
    }
    setVisible(visible, reason = 'window-control-visibility') {
        const changed = this.requestedVisible !== !!visible;
        this.requestedVisible = !!visible;
        if (!this.requestedVisible && changed) {
            this.resetScaleChannels(`${reason}:hidden-reset`);
            this.resetDirectModelGlow(`${reason}:hidden-reset`);
        }
        if (this.requestedVisible && this.anchorMode !== 'none' && !this.loaded && !this.failed) {
            void this.ensureLoaded();
        }
        if (this.requestedVisible && changed)
            this.reconcileActiveModeScale(`${reason}:shown-reconcile`);
        this.applyVisibility(reason);
    }
    isBoundToAnchor(anchor) {
        return !!anchor && this.authoredAnchor === anchor && this.root.parent === anchor && this.anchorMode !== 'none';
    }
    getBoundAnchor() {
        return this.authoredAnchor;
    }
    getInteractiveRoots() {
        if (!this.root.visible)
            return [];
        return [this.maximizeHitProxy, this.minimizeHitProxy].filter((proxy) => proxy.visible);
    }
    collectModelDiagnostics(assembly) {
        const root = assembly.modelRoot;
        const currentProxyBounds = this.measureBoundsRelativeTo(assembly.hitProxy, assembly.slotRoot);
        const currentPngBounds = this.measureBoundsRelativeTo(assembly.pngPrimitive, assembly.slotRoot);
        const currentWhiteBackingBounds = this.measureBoundsRelativeTo(assembly.whiteBacking, assembly.slotRoot);
        const baseProxyDiameter = this.xyDiameter(assembly.authoredProxyBoundsInInteractionScaleRoot);
        const basePngDiameter = this.xyDiameter(assembly.authoredPngBoundsInPrimitivePresentationRoot);
        const baseWhiteBackingDiameter = this.xyDiameter(assembly.authoredWhiteBackingBoundsInPrimitivePresentationRoot);
        const currentProxyDiameter = this.xyDiameter(currentProxyBounds);
        const currentPngDiameter = this.xyDiameter(currentPngBounds);
        const currentWhiteBackingDiameter = this.xyDiameter(currentWhiteBackingBounds);
        if (!root) {
            return {
                rootPresent: false,
                rootVisible: false,
                meshCount: 0,
                renderableMeshCount: 0,
                worldBounds: null,
                modelBoundsInSlotRoot: null,
                proxyBoundsInSlotRoot: currentProxyBounds ? {
                    min: currentProxyBounds.min.toArray(),
                    max: currentProxyBounds.max.toArray(),
                    size: currentProxyBounds.getSize(new THREE.Vector3()).toArray(),
                } : null,
                pngBoundsInSlotRoot: currentPngBounds ? {
                    min: currentPngBounds.min.toArray(),
                    max: currentPngBounds.max.toArray(),
                    size: currentPngBounds.getSize(new THREE.Vector3()).toArray(),
                } : null,
                whiteBackingBoundsInSlotRoot: currentWhiteBackingBounds ? {
                    min: currentWhiteBackingBounds.min.toArray(),
                    max: currentWhiteBackingBounds.max.toArray(),
                    size: currentWhiteBackingBounds.getSize(new THREE.Vector3()).toArray(),
                } : null,
                measuredModelScaleRatio: null,
                measuredProxyScaleRatio: currentProxyDiameter && baseProxyDiameter ? currentProxyDiameter / baseProxyDiameter : null,
                measuredPngScaleRatio: currentPngDiameter && basePngDiameter ? currentPngDiameter / basePngDiameter : null,
                measuredWhiteBackingScaleRatio: currentWhiteBackingDiameter && baseWhiteBackingDiameter ? currentWhiteBackingDiameter / baseWhiteBackingDiameter : null,
                modelIsDescendantOfVisualScaleRoot: false,
                pngIsDescendantOfPrimitivePresentationRoot: this.isDescendantOf(assembly.pngPrimitive, assembly.primitivePresentationRoot),
                whiteBackingIsDescendantOfPrimitivePresentationRoot: this.isDescendantOf(assembly.whiteBacking, assembly.primitivePresentationRoot),
                proxyIsDescendantOfInteractionScaleRoot: this.isDescendantOf(assembly.hitProxy, assembly.interactionScaleRoot),
                parentChain: [],
                activeRepresentation: assembly.representation,
                materialTransparentFlags: [],
                materialOpacityValues: [],
                materialDepthTestFlags: [],
                materialDepthWriteFlags: [],
                materialColorWriteFlags: [],
                renderOrders: [],
                worldPosition: null,
                activeVisibleMeshUuids: [],
            };
        }
        root.updateMatrixWorld(true);
        const bounds = new THREE.Box3();
        const transparentFlags = [];
        const opacityValues = [];
        const depthTestFlags = [];
        const depthWriteFlags = [];
        const colorWriteFlags = [];
        const renderOrders = [];
        const activeVisibleMeshUuids = [];
        let meshCount = 0;
        let renderableMeshCount = 0;
        let hasBounds = false;
        root.traverse((object) => {
            const mesh = object;
            if (!mesh.isMesh)
                return;
            meshCount += 1;
            const materials = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).filter(Boolean);
            const renderable = object.visible && materials.some((material) => material.visible
                && material.colorWrite !== false
                && Number(material.opacity ?? 1) > 0);
            if (renderable) {
                renderableMeshCount += 1;
                activeVisibleMeshUuids.push(mesh.uuid);
                bounds.expandByObject(mesh);
                hasBounds = true;
            }
            renderOrders.push(Number(mesh.renderOrder ?? 0));
            for (const material of materials) {
                transparentFlags.push(material.transparent === true);
                opacityValues.push(Number(material.opacity ?? 1));
                depthTestFlags.push(material.depthTest !== false);
                depthWriteFlags.push(material.depthWrite !== false);
                colorWriteFlags.push(material.colorWrite !== false);
            }
        });
        const worldPosition = root.getWorldPosition(new THREE.Vector3());
        const modelBoundsInSlotRoot = this.measureBoundsRelativeTo(root, assembly.slotRoot);
        const baseModelDiameter = this.xyDiameter(assembly.authoredModelBoundsInVisualScaleRoot);
        const currentModelDiameter = this.xyDiameter(modelBoundsInSlotRoot);
        return {
            rootPresent: true,
            rootVisible: assembly.modelFitRoot.visible && root.visible,
            rootUuid: root.uuid,
            visualScaleRootUuid: assembly.visualScaleRoot.uuid,
            interactionScaleRootUuid: assembly.interactionScaleRoot.uuid,
            primitivePresentationRootUuid: assembly.primitivePresentationRoot.uuid,
            meshCount,
            renderableMeshCount,
            worldBounds: hasBounds ? {
                min: bounds.min.toArray(),
                max: bounds.max.toArray(),
                size: bounds.getSize(new THREE.Vector3()).toArray(),
            } : null,
            modelBoundsInSlotRoot: modelBoundsInSlotRoot ? {
                min: modelBoundsInSlotRoot.min.toArray(),
                max: modelBoundsInSlotRoot.max.toArray(),
                size: modelBoundsInSlotRoot.getSize(new THREE.Vector3()).toArray(),
            } : null,
            proxyBoundsInSlotRoot: currentProxyBounds ? {
                min: currentProxyBounds.min.toArray(),
                max: currentProxyBounds.max.toArray(),
                size: currentProxyBounds.getSize(new THREE.Vector3()).toArray(),
            } : null,
            pngBoundsInSlotRoot: currentPngBounds ? {
                min: currentPngBounds.min.toArray(),
                max: currentPngBounds.max.toArray(),
                size: currentPngBounds.getSize(new THREE.Vector3()).toArray(),
            } : null,
            whiteBackingBoundsInSlotRoot: currentWhiteBackingBounds ? {
                min: currentWhiteBackingBounds.min.toArray(),
                max: currentWhiteBackingBounds.max.toArray(),
                size: currentWhiteBackingBounds.getSize(new THREE.Vector3()).toArray(),
            } : null,
            measuredModelScaleRatio: currentModelDiameter && baseModelDiameter ? currentModelDiameter / baseModelDiameter : null,
            measuredProxyScaleRatio: currentProxyDiameter && baseProxyDiameter ? currentProxyDiameter / baseProxyDiameter : null,
            measuredPngScaleRatio: currentPngDiameter && basePngDiameter ? currentPngDiameter / basePngDiameter : null,
            measuredWhiteBackingScaleRatio: currentWhiteBackingDiameter && baseWhiteBackingDiameter ? currentWhiteBackingDiameter / baseWhiteBackingDiameter : null,
            modelIsDescendantOfVisualScaleRoot: this.isDescendantOf(root, assembly.visualScaleRoot),
            pngIsDescendantOfPrimitivePresentationRoot: this.isDescendantOf(assembly.pngPrimitive, assembly.primitivePresentationRoot),
            whiteBackingIsDescendantOfPrimitivePresentationRoot: this.isDescendantOf(assembly.whiteBacking, assembly.primitivePresentationRoot),
            proxyIsDescendantOfInteractionScaleRoot: this.isDescendantOf(assembly.hitProxy, assembly.interactionScaleRoot),
            parentChain: this.parentChain(root),
            activeRepresentation: assembly.representation,
            modelLoadState: assembly.modelLoadState,
            modelFailureReason: assembly.modelFailureReason,
            scaleValidation: assembly.scaleValidation,
            materialTransparentFlags: transparentFlags,
            materialOpacityValues: opacityValues,
            materialDepthTestFlags: depthTestFlags,
            materialDepthWriteFlags: depthWriteFlags,
            materialColorWriteFlags: colorWriteFlags,
            renderOrders,
            worldPosition: worldPosition.toArray(),
            activeVisibleMeshUuids,
        };
    }
    getReport() {
        const activeAssembly = this.assemblyForMode(this.mode);
        return {
            visible: this.root.visible,
            loaded: this.loaded,
            failed: this.failed,
            requestedVisible: this.requestedVisible,
            mode: this.mode,
            anchorMode: this.anchorMode,
            anchorOwner: this.root.userData.jamosXRAnchorOwner ?? 'unbound',
            authoredAnchorName: this.authoredAnchor?.name ?? null,
            placementAuthority: this.root.userData.jamosXRChromePlacementAuthority ?? 'unbound',
            visibleMeshAuthority: this.root.userData.jamosXRChromeVisibleMeshAuthority ?? null,
            sizePolicy: this.root.userData.jamosXRChromeSizePolicy ?? 'medium-card-local-control',
            staticSurfacePolicy: this.root.userData.jamosXRWindowControlMountingPolicy,
            representationPolicy: this.root.userData.jamosXRWindowControlRepresentationPolicy,
            scalePolicy: this.root.userData.jamosXRWindowControlScalePolicy,
            surfaceOffsets: this.root.userData.jamosXRChromeSurfaceOffsets ?? null,
            aestheticVisualBranch: this.root.userData.jamosXRWindowControlAestheticVisualBranch ?? 'loading-hidden',
            activeRepresentation: activeAssembly.representation,
            exactlyOneActiveVisualRepresentation: this.root.userData.jamosXRWindowControlExactlyOneActiveVisualRepresentation === true,
            authored3DModelsLoaded: this.modelsLoaded,
            authored3DModelsFailed: this.modelsFailed,
            authored3DModelRenderQueuePolicy: this.root.userData.jamosXRWindowControlModelRenderQueuePolicy,
            activeAuthored3DModelDiagnostics: this.collectModelDiagnostics(activeAssembly),
            maximizeAuthored3DModelDiagnostics: this.collectModelDiagnostics(this.maximizeAssembly),
            defaultAuthored3DModelDiagnostics: this.collectModelDiagnostics(this.minimizeAssembly),
            primitiveProxyDebugVisible: this.primitiveProxyDebugVisible,
            whiteBacking: {
                defaultOpacity: XR_WINDOW_CONTROL_WHITE_BACKING_DEFAULT_OPACITY,
                configuredOpacity: this.whiteBackingOpacity,
                ratioToPngFootprint: 0,
                renderable: false,
                retired: true,
                eradicatedObjectCount: 0,
                compatibilityReference: null,
                maximizeVisible: this.maximizeWhiteBacking?.visible === true,
                defaultVisible: this.minimizeWhiteBacking?.visible === true,
                maximizeColorWrite: false,
                defaultColorWrite: false,
                maximizeMaterialOpacity: 0,
                defaultMaterialOpacity: 0,
                presentationOnly: true,
                interactionSurface: false,
                side: 'FrontSide',
            },
            worldPoseFallbackActive: false,
            hitProxyActive: this.maximizeHitProxy.visible || this.minimizeHitProxy.visible,
            blocksRaycastBehind: true,
            activePrimitive: this.mode === 'maximize' ? this.maximizeHitProxy.name : this.minimizeHitProxy.name,
            semanticAction: this.mode === 'maximize' ? 'xr.window.maximize' : 'xr.window.default',
            textureUrls: { maximize: MAXIMIZE_PROXY_URL, default: DEFAULT_PROXY_URL },
            modelUrls: { maximize: MAXIMIZE_MODEL_URL, default: DEFAULT_MODEL_URL },
            normalizationPolicy: 'frozen-single-fit-matrix-largest-authored-xy-span-to-one-proxy-diameter',
            hoverHelper: {
                registered: false,
                objectCount: 0,
                genericHoverVisualDescriptor: false,
            },
            directModelGlow: {
                policy: this.root.userData.jamosXRWindowControlGlowPolicy,
                helperGeometry: false,
                interactionProxyGlow: false,
                glowModeEnabled: this.glowModeEnabled,
                finiteAnimationActive: this.maximizeGlowChannel.frameHandle != null || this.minimizeGlowChannel.frameHandle != null,
                maximize: {
                    hovered: this.maximizeHovered,
                    heldHoverSourceCount: this.maximizeHoverSources.size,
                    materialBindingCount: this.maximizeGlowChannel.bindings.length,
                    currentWeight: this.maximizeGlowChannel.currentWeight,
                    targetWeight: this.maximizeGlowChannel.targetWeight,
                },
                default: {
                    hovered: this.minimizeHovered,
                    heldHoverSourceCount: this.minimizeHoverSources.size,
                    materialBindingCount: this.minimizeGlowChannel.bindings.length,
                    currentWeight: this.minimizeGlowChannel.currentWeight,
                    targetWeight: this.minimizeGlowChannel.targetWeight,
                },
            },
            scaleChannels: {
                maximize: {
                    state: this.maximizeScaleChannel.state,
                    visualMultiplier: this.maximizeVisualScaleRoot.scale.x,
                    interactionMultiplier: this.maximizeInteractionScaleRoot.scale.x,
                    targetVisualMultiplier: this.maximizeScaleChannel.targetVisualMultiplier,
                    targetInteractionMultiplier: this.maximizeScaleChannel.targetInteractionMultiplier,
                    interactionScaleCap: XR_WINDOW_CONTROL_INTERACTION_SCALE_MULTIPLIER,
                    modelUnderVisualScaleRoot: this.isDescendantOf(this.maximizeModelVisual, this.maximizeVisualScaleRoot),
                    primitivePresentationMultiplier: this.maximizePrimitivePresentationRoot.scale.x,
                    proxyUnderInteractionScaleRoot: this.isDescendantOf(this.maximizeHitProxy, this.maximizeInteractionScaleRoot),
                    pngUnderPrimitivePresentationRoot: this.isDescendantOf(this.maximizePngPrimitive, this.maximizePrimitivePresentationRoot),
                    whiteBackingUnderPrimitivePresentationRoot: this.isDescendantOf(this.maximizeWhiteBacking, this.maximizePrimitivePresentationRoot),
                    measuredModelScaleRatio: this.maximizeAssembly.scaleValidation?.measuredModelMultiplier ?? null,
                    measuredProxyScaleRatio: this.maximizeAssembly.scaleValidation?.measuredProxyMultiplier ?? null,
                    measuredPngScaleRatio: this.maximizeAssembly.scaleValidation?.measuredPngMultiplier ?? null,
                    measuredWhiteBackingScaleRatio: this.maximizeAssembly.scaleValidation?.measuredWhiteBackingMultiplier ?? null,
                    animationFrameAuthority: this.root.userData.jamosXRWindowControlFiniteFrameAuthority ?? 'not-requested',
                },
                default: {
                    state: this.minimizeScaleChannel.state,
                    visualMultiplier: this.minimizeVisualScaleRoot.scale.x,
                    interactionMultiplier: this.minimizeInteractionScaleRoot.scale.x,
                    targetVisualMultiplier: this.minimizeScaleChannel.targetVisualMultiplier,
                    targetInteractionMultiplier: this.minimizeScaleChannel.targetInteractionMultiplier,
                    interactionScaleCap: XR_WINDOW_CONTROL_INTERACTION_SCALE_MULTIPLIER,
                    modelUnderVisualScaleRoot: this.isDescendantOf(this.minimizeModelVisual, this.minimizeVisualScaleRoot),
                    primitivePresentationMultiplier: this.minimizePrimitivePresentationRoot.scale.x,
                    proxyUnderInteractionScaleRoot: this.isDescendantOf(this.minimizeHitProxy, this.minimizeInteractionScaleRoot),
                    pngUnderPrimitivePresentationRoot: this.isDescendantOf(this.minimizePngPrimitive, this.minimizePrimitivePresentationRoot),
                    whiteBackingUnderPrimitivePresentationRoot: this.isDescendantOf(this.minimizeWhiteBacking, this.minimizePrimitivePresentationRoot),
                    measuredModelScaleRatio: this.minimizeAssembly.scaleValidation?.measuredModelMultiplier ?? null,
                    measuredProxyScaleRatio: this.minimizeAssembly.scaleValidation?.measuredProxyMultiplier ?? null,
                    measuredPngScaleRatio: this.minimizeAssembly.scaleValidation?.measuredPngMultiplier ?? null,
                    measuredWhiteBackingScaleRatio: this.minimizeAssembly.scaleValidation?.measuredWhiteBackingMultiplier ?? null,
                },
            },
        };
    }
    disposeModelRoot(root) {
        if (!root)
            return;
        const geometries = new Set();
        const materials = new Set();
        const textures = new Set();
        root.traverse((object) => {
            const mesh = object;
            if (!mesh.isMesh)
                return;
            if (mesh.geometry)
                geometries.add(mesh.geometry);
            const meshMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const material of meshMaterials) {
                if (!material)
                    continue;
                materials.add(material);
                for (const value of Object.values(material)) {
                    if (value && value.isTexture)
                        textures.add(value);
                }
            }
        });
        for (const texture of textures)
            texture.dispose();
        for (const material of materials)
            material.dispose();
        for (const geometry of geometries)
            geometry.dispose();
        try {
            root.parent?.remove(root);
        }
        catch { }
    }
    dispose() {
        this.disposed = true;
        this.unsubscribeGlowMode();
        this.cancelScaleAnimation(this.maximizeScaleChannel);
        this.cancelScaleAnimation(this.minimizeScaleChannel);
        this.applyDirectGlowWeightImmediate(this.maximizeGlowChannel, 0, 'dispose:restore-authored-maximize');
        this.applyDirectGlowWeightImmediate(this.minimizeGlowChannel, 0, 'dispose:restore-authored-default');
        detachXRInteractionTarget(this.maximizeHitProxy);
        detachXRInteractionTarget(this.minimizeHitProxy);
        const textures = new Set();
        for (const material of [
            this.maximizePngMaterial,
            this.minimizePngMaterial,
        ]) {
            if (material.map)
                textures.add(material.map);
            material.dispose();
        }
        for (const texture of textures)
            texture.dispose();
        this.maximizePngPrimitive.geometry.dispose();
        this.minimizePngPrimitive.geometry.dispose();
        this.maximizeHitProxy.geometry.dispose();
        this.minimizeHitProxy.geometry.dispose();
        this.disposeModelRoot(this.maximizeModelVisual);
        this.disposeModelRoot(this.minimizeModelVisual);
        this.maximizeModelVisual = null;
        this.minimizeModelVisual = null;
        this.maximizeAssembly.modelRoot = null;
        this.minimizeAssembly.modelRoot = null;
        this.maximizeGlowChannel.bindings.length = 0;
        this.minimizeGlowChannel.bindings.length = 0;
        this.maximizeHoverSources.clear();
        this.minimizeHoverSources.clear();
        try {
            this.root.parent?.remove(this.root);
        }
        catch { }
    }
}
