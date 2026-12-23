// @ts-nocheck
import * as THREE from 'three';
import { createButton } from './XRSpatialUIPrimitives.js';
import { XR_UI_TEXTURES, makeXRUITextureMaterial, setXRUITexture } from './XRUITextureRegistry.js';
import { attachXRInteractionTarget, detachXRInteractionTarget, notifyXRInteractionTargetStateChanged } from './XRInteractionTargets.js';
import { applyXRReadableMaterialTuning, inflateXRHitTarget, resolveXRDeviceComfortProfile } from './XRDeviceComfortProfile.js';
import { sharedJamOSXRAssetRegistry } from './xr/assets/JamOSXRAssetRegistry.js';
import { notifyXRHoverGlowContentChanged } from './xr/interaction/XRHoverGlowStateMachine.js';
const V0 = new THREE.Vector3();
const V1 = new THREE.Vector3();
const V2 = new THREE.Vector3();
const V3 = new THREE.Vector3();
const Q0 = new THREE.Quaternion();
const XR_UI_TEXTURE_SCALE = 1.82;
const XR_UI_AUDIO_PLAYER_SCALE = 2.18;
const XR_ACCESSIBILITY_BUTTON_TRANSITION_SPEED = 7.5;
const XR_ACCESSIBILITY_BUTTON_ACTIVE_GLOW_SCALE = 1.035;
const XR_PREASSEMBLED_MEDIA_HIT_PADDING = new THREE.Vector3(0.025, 0.025, 0.04);
const XR_MP3_HOVER_SYMBOL_ASSET_IDS = Object.freeze({
    previous: 'xr-mp3-hover-symbol-previous',
    pause: 'xr-mp3-hover-symbol-pause',
    play: 'xr-mp3-hover-symbol-play',
    next: 'xr-mp3-hover-symbol-next',
});
const XR_MP3_HOVER_SYMBOL_FILL = 0.56;
const XR_MP3_HOVER_SYMBOL_FRONT_OFFSET = 0.012;
const XR_MP3_HOVER_SYMBOL_RENDER_ORDER = 20120;
function resolvePlaylistSongId(track, index) {
    const explicit = String(track?.songId ?? '').trim();
    if (explicit)
        return explicit;
    const source = String(track?.src ?? '').trim();
    const sourceLeaf = source.split(/[\/]/).pop()?.replace(/\.[^.]+$/, '').trim();
    if (sourceLeaf)
        return sourceLeaf;
    const title = String(track?.title ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return title || `track-${index}`;
}
function makePreassembledInvisibleHitProxy(id, size) {
    const hit = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.001, size.x), Math.max(0.001, size.y), Math.max(0.001, size.z)), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, depthTest: false, colorWrite: false, toneMapped: false }));
    hit.name = id;
    hit.visible = false;
    hit.frustumCulled = false;
    hit.renderOrder = 20000;
    hit.userData.jamosHitProxy = true;
    hit.userData.nonVisualInteractionProxy = true;
    hit.userData.jamosXRInputActive = true;
    hit.userData.ignoreXRRaycast = false;
    hit.userData.jamosXRPreassembledMediaHitProxy = true;
    return hit;
}
function worldBoxToOwnerLocalBox(owner, worldBox) {
    owner.updateWorldMatrix(true, true);
    const inverse = owner.matrixWorld.clone().invert();
    const corners = [
        new THREE.Vector3(worldBox.min.x, worldBox.min.y, worldBox.min.z),
        new THREE.Vector3(worldBox.min.x, worldBox.min.y, worldBox.max.z),
        new THREE.Vector3(worldBox.min.x, worldBox.max.y, worldBox.min.z),
        new THREE.Vector3(worldBox.min.x, worldBox.max.y, worldBox.max.z),
        new THREE.Vector3(worldBox.max.x, worldBox.min.y, worldBox.min.z),
        new THREE.Vector3(worldBox.max.x, worldBox.min.y, worldBox.max.z),
        new THREE.Vector3(worldBox.max.x, worldBox.max.y, worldBox.min.z),
        new THREE.Vector3(worldBox.max.x, worldBox.max.y, worldBox.max.z),
    ];
    const localBox = new THREE.Box3();
    for (const corner of corners)
        localBox.expandByPoint(corner.applyMatrix4(inverse));
    return localBox;
}
function createPreassembledHitForNode(id, visualNode, cb, options = {}) {
    const owner = options.owner ?? visualNode;
    const boundsNode = options.boundsNode ?? visualNode;
    boundsNode.updateWorldMatrix(true, true);
    const worldBox = new THREE.Box3().setFromObject(boundsNode);
    if (!worldBox.isEmpty())
        worldBox.expandByVector(XR_PREASSEMBLED_MEDIA_HIT_PADDING);
    const localBox = worldBox.isEmpty()
        ? new THREE.Box3(new THREE.Vector3(-0.12, -0.06, -0.025), new THREE.Vector3(0.12, 0.06, 0.025))
        : worldBoxToOwnerLocalBox(owner, worldBox);
    const size = localBox.getSize(new THREE.Vector3());
    const center = localBox.getCenter(new THREE.Vector3());
    if (!Number.isFinite(size.x) || size.x <= 0)
        size.x = 0.20;
    if (!Number.isFinite(size.y) || size.y <= 0)
        size.y = 0.10;
    if (!Number.isFinite(size.z) || size.z <= 0)
        size.z = 0.06;
    const hit = makePreassembledInvisibleHitProxy(id, size);
    hit.position.copy(center);
    owner.add(hit);
    attachXRInteractionTarget(hit, {
        id,
        kind: options.kind ?? 'xr-preassembled-media-control',
        object: hit,
        root: owner,
        layer: 'XR_MESH_CONTROLS',
        priority: Number(options.priority) || 0,
        groupId: options.groupId,
        blocksRaycastBehind: options.blocksRaycastBehind === true,
        acceptedModalities: options.acceptedModalities ?? ['controller', 'screen', 'unknown'],
        acceptedInteractionTypes: options.acceptedInteractionTypes ?? ['ray-hover', 'trigger-press', 'screen'],
        hoverVisual: options.enableHoverVisual === false ? undefined : {
            root: options.hoverVisualRoot ?? visualNode,
            profile: options.hoverVisualProfile ?? 'selection-icon',
            ownershipKey: options.hoverVisualOwnershipKey,
            directHoverRoot: options.hoverDirectVisualRoot ?? null,
            directBodyBoost: options.hoverDirectBodyBoost,
            directTextBoost: options.hoverDirectTextBoost,
            directRimBoost: options.hoverDirectRimBoost,
            directAdditiveShellOnly: options.hoverDirectAdditiveShellOnly,
            directShellScaleBoost: options.hoverDirectShellScaleBoost,
            preserveSourceChroma: options.hoverPreserveSourceChroma,
        },
        activate: (context) => cb(context),
        onHoverChange: options.onHoverChange,
        onPressChange: options.onPressChange,
        getRaycastObjects: () => [hit],
        userData: {
            owner: 'XRControlsMediaRuntime',
            visualOwner: 'xr-top-layout-preassembled',
            placementAuthority: 'authored-node-bounds',
            ...(options.userData ?? {}),
        },
    });
    return hit;
}
const XR_MP3_PRIMITIVE_PROXY_GROUP_ID = 'mp3-player:primitive-proxies';
const XR_MP3_PRIMITIVE_PROXY_TEXTURES = Object.freeze({
    backingPlate: { url: './assets/xr/primitives/mp3-player/backing_plate_proxy.png', aspect: 1024 / 164 },
    rewind: { url: './assets/xr/primitives/mp3-player/rewind_button_proxy.png', aspect: 1 },
    pause: { url: './assets/xr/primitives/mp3-player/pause_button_proxy.png', aspect: 1 },
    play: { url: './assets/xr/primitives/mp3-player/play_button_proxy.png', aspect: 1 },
    fastForward: { url: './assets/xr/primitives/mp3-player/fast_forward_button_proxy.png', aspect: 1 },
    nowPlaying: { url: './assets/xr/primitives/mp3-player/cyan_pill_proxy.png', aspect: 1024 / 146 },
    equalizerPanel: { url: './assets/xr/primitives/mp3-player/equalizer_panel_proxy.png', aspect: 512 / 99 },
    equalizerBars: { url: './assets/xr/primitives/mp3-player/equalizer_bars_group_proxy.png', aspect: 256 / 242 },
    dropdownTriangle: { url: './assets/xr/primitives/mp3-player/dropdown_triangle_proxy.png', aspect: 128 / 114 },
});
const XR_MP3_PRIMITIVE_PROXY_TEXTURE_LOADER = new THREE.TextureLoader();
const XR_MP3_PRIMITIVE_PROXY_DEBUG_MATERIALS = new Map();
function getXRMP3PrimitiveProxyDebugMaterial(textureId) {
    const cached = XR_MP3_PRIMITIVE_PROXY_DEBUG_MATERIALS.get(textureId);
    if (cached)
        return cached;
    const profile = XR_MP3_PRIMITIVE_PROXY_TEXTURES[textureId];
    const texture = XR_MP3_PRIMITIVE_PROXY_TEXTURE_LOADER.load(profile.url);
    texture.name = `XRMP3PrimitiveProxyTexture_${textureId}`;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0.96,
        alphaTest: 0.025,
        depthWrite: false,
        depthTest: false,
        colorWrite: true,
        toneMapped: false,
        side: THREE.DoubleSide,
    });
    material.name = `XRMP3PrimitiveProxyDebug_${textureId}`;
    material.userData.jamosXRPrimitiveProxyDebugTexture = profile.url;
    material.userData.jamosXRPrimitiveProxyDebugTextureAuthority = 'PASS69.213-XRDeveloperPanel-Prims-lazy-self-visual';
    XR_MP3_PRIMITIVE_PROXY_DEBUG_MATERIALS.set(textureId, material);
    return material;
}
function disposeXRMP3PrimitiveProxyDebugAssets() {
    for (const material of XR_MP3_PRIMITIVE_PROXY_DEBUG_MATERIALS.values()) {
        try {
            material.map?.dispose?.();
        }
        catch { }
        try {
            material.dispose();
        }
        catch { }
    }
    XR_MP3_PRIMITIVE_PROXY_DEBUG_MATERIALS.clear();
}
function fitXRMP3ProxyPlaneToTexture(width, height, textureId) {
    const aspect = XR_MP3_PRIMITIVE_PROXY_TEXTURES[textureId].aspect;
    let fittedWidth = Math.max(0.001, width);
    let fittedHeight = Math.max(0.001, height);
    const currentAspect = fittedWidth / fittedHeight;
    if (currentAspect > aspect)
        fittedWidth = fittedHeight * aspect;
    else
        fittedHeight = fittedWidth / aspect;
    return { width: fittedWidth, height: fittedHeight };
}
function findXRMP3ProxyDescendant(root, pattern) {
    if (!root)
        return null;
    let result = null;
    root.traverse((obj) => {
        if (!result && pattern.test(String(obj.name || '')))
            result = obj;
    });
    return result;
}
function makeXRMP3PrimitiveProxySupplementalVisual(hit, owner, layers) {
    const group = new THREE.Group();
    group.name = `${hit.name}__AuthoredSupplementalPNGVisuals`;
    group.visible = false;
    group.frustumCulled = false;
    group.userData.jamosXRPrimitiveProxyDebugVisualAuthority = 'PASS69.213-supplemental-MP3-PNG-components-only';
    group.userData.jamosXRInputActive = false;
    group.userData.ignoreXRRaycast = true;
    for (let index = 0; index < layers.length; index++) {
        const layer = layers[index];
        layer.boundsNode.updateWorldMatrix(true, true);
        const worldBox = new THREE.Box3().setFromObject(layer.boundsNode);
        if (worldBox.isEmpty())
            continue;
        const localBox = worldBoxToOwnerLocalBox(owner, worldBox);
        const size = localBox.getSize(new THREE.Vector3());
        const center = localBox.getCenter(new THREE.Vector3());
        const scale = Number.isFinite(layer.scale) ? Math.max(0.01, Number(layer.scale)) : 1;
        const fitted = fitXRMP3ProxyPlaneToTexture(size.x * scale, size.y * scale, layer.textureId);
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(fitted.width, fitted.height), getXRMP3PrimitiveProxyDebugMaterial(layer.textureId));
        plane.name = `${hit.name}__${layer.textureId}__SupplementalVisibleWhenPrimsOn`;
        plane.position.set(center.x - hit.position.x, center.y - hit.position.y, 0.001 + index * 0.0008);
        plane.renderOrder = layer.renderOrder;
        plane.frustumCulled = false;
        plane.layers.mask = hit.layers.mask;
        plane.userData.jamosXRInputActive = false;
        plane.userData.ignoreXRRaycast = true;
        plane.userData.jamosXRPrimitiveProxyComponent = layer.textureId;
        plane.userData.jamosXRPrimitiveProxyAlignmentAuthority = 'authored-3D-component-local-bounds-one-time';
        group.add(plane);
    }
    return group;
}
function createXRMP3AuthoredPrimitiveProxyForNode(id, visualNode, cb, options) {
    const owner = options.owner ?? visualNode;
    const boundsNode = options.boundsNode ?? visualNode;
    boundsNode.updateWorldMatrix(true, true);
    const worldBox = new THREE.Box3().setFromObject(boundsNode);
    const localBox = worldBox.isEmpty()
        ? new THREE.Box3(new THREE.Vector3(-0.12, -0.06, -0.001), new THREE.Vector3(0.12, 0.06, 0.001))
        : worldBoxToOwnerLocalBox(owner, worldBox);
    const rawSize = localBox.getSize(new THREE.Vector3());
    const center = localBox.getCenter(new THREE.Vector3());
    const requestedWidth = Math.max(0.001, rawSize.x * (Number(options.widthRatio) || 1));
    const requestedHeight = Math.max(0.001, rawSize.y * (Number(options.heightRatio) || 1));
    const fitted = fitXRMP3ProxyPlaneToTexture(requestedWidth, requestedHeight, options.textureId);
    const invisibleMaterial = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: false,
        colorWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
    });
    // The PNG carrier plane is itself the only registered raycast surface.
    // Prims toggles this mesh between its invisible and authored PNG material.
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(fitted.width, fitted.height), invisibleMaterial);
    hit.name = id;
    hit.position.set(center.x, center.y, localBox.max.z + (Number(options.frontOffset) || 0.008));
    hit.visible = true;
    hit.frustumCulled = false;
    hit.renderOrder = 20000;
    hit.userData.jamosHitProxy = true;
    hit.userData.nonVisualInteractionProxy = true;
    hit.userData.jamosXRInputActive = true;
    hit.userData.ignoreXRRaycast = false;
    hit.userData.jamosXRPreassembledMediaHitProxy = true;
    hit.userData.jamosXRPrimitiveProxy = true;
    hit.userData.jamosXRPrimitiveProxyUsesAuthoredTexture = true;
    hit.userData.jamosXRPrimitiveProxyUsesSelfAuthoredTexture = true;
    hit.userData.jamosXRPrimitiveProxyGroup = XR_MP3_PRIMITIVE_PROXY_GROUP_ID;
    hit.userData.jamosXRInvisibleMaterial = invisibleMaterial;
    hit.userData.jamosXRPrimitiveProxyVisibleMaterialFactory = () => getXRMP3PrimitiveProxyDebugMaterial(options.textureId);
    hit.userData.jamosXRMP3AuthoredPrimitiveProxy = true;
    hit.userData.jamosXRMP3ProxyWidth = fitted.width;
    hit.userData.jamosXRMP3ProxyHeight = fitted.height;
    hit.userData.jamosXRPrimitiveProxyVisibilityAuthority = 'XR Developer Panel Prims swaps the single PNG proxy mesh material';
    hit.userData.jamosXRPrimitiveProxyPrimaryComponent = options.textureId;
    const supplementalLayers = (options.debugLayers ?? []).filter((layer) => (layer.textureId !== options.textureId || layer.boundsNode !== boundsNode));
    if (supplementalLayers.length > 0) {
        hit.userData.jamosXRPrimitiveProxyDebugVisualFactory = () => (makeXRMP3PrimitiveProxySupplementalVisual(hit, owner, supplementalLayers));
    }
    owner.add(hit);
    attachXRInteractionTarget(hit, {
        id,
        kind: options.kind ?? 'xr-preassembled-mp3-authored-primitive-control',
        object: hit,
        root: owner,
        layer: 'XR_MESH_CONTROLS',
        priority: Number(options.priority) || 0,
        groupId: XR_MP3_PRIMITIVE_PROXY_GROUP_ID,
        blocksRaycastBehind: options.blocksRaycastBehind === true,
        acceptedModalities: options.acceptedModalities ?? ['controller', 'screen', 'unknown'],
        acceptedInteractionTypes: options.acceptedInteractionTypes ?? ['ray-hover', 'trigger-press', 'screen'],
        hoverVisual: options.enableHoverVisual === false ? undefined : {
            root: options.hoverVisualRoot ?? visualNode,
            profile: options.hoverVisualProfile ?? 'selection-icon',
            ownershipKey: options.hoverVisualOwnershipKey,
            directHoverRoot: options.hoverDirectVisualRoot ?? null,
            directBodyBoost: options.hoverDirectBodyBoost,
            directTextBoost: options.hoverDirectTextBoost,
            directRimBoost: options.hoverDirectRimBoost,
            directAdditiveShellOnly: options.hoverDirectAdditiveShellOnly,
            directShellScaleBoost: options.hoverDirectShellScaleBoost,
            preserveSourceChroma: options.hoverPreserveSourceChroma,
        },
        activate: (context) => cb(context),
        onHoverChange: options.onHoverChange,
        onPressChange: options.onPressChange,
        getRaycastObjects: () => [hit],
        userData: {
            owner: 'XRControlsMediaRuntime',
            visualOwner: 'xr-top-layout-preassembled',
            placementAuthority: 'PASS69.213-authored-PNG-plane-is-the-single-interaction-proxy',
            primitiveProxyTextureId: options.textureId,
            ...(options.userData ?? {}),
        },
    });
    return hit;
}
function addTextureFace(button, url, width, height, z = 0.018) {
    const material = makeXRUITextureMaterial(url, { depthWrite: false, depthTest: true, opacity: 1 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.name = 'XRControlTextureFace';
    mesh.position.z = z;
    mesh.renderOrder = 96;
    button.root.add(mesh);
    button.label.mesh.position.z = z + 0.004;
    button.label.mesh.visible = false;
    return {
        mesh,
        material,
        setTexture: (nextUrl) => setXRUITexture(material, nextUrl),
        setOpacity: (opacity) => {
            material.opacity = THREE.MathUtils.clamp(opacity, 0, 1);
        },
    };
}
export class XRControlsMediaRuntime extends THREE.Group {
    options;
    sceneRef;
    cameraRef;
    getRailAnchor;
    getFrontStageAnchor;
    raycaster = new THREE.Raycaster();
    session = null;
    controllers = [null, null];
    selectListener = null;
    topBand = new THREE.Group();
    audioPlayerRoot = new THREE.Group();
    mediaBand = new THREE.Group();
    layoutBand = new THREE.Group();
    backButton;
    layoutButton;
    audioButton;
    instructionsButton;
    accessibilityButton;
    prevButton;
    playButton;
    generatedDecorativeVisualRoots = [];
    buttons = new Map();
    hoverableButtons = [];
    authoredControlHits = [];
    authoredHitActions = new Map();
    preassembledMediaNodes = null;
    preassembledMediaHits = [];
    // PASS69.197: the MP3 shell may resolve before every authored playlist
    // anchor. Track hit targets individually so a partial first adoption can
    // retry and complete without duplicating the already-working controls.
    preassembledMediaHitById = new Map();
    preassembledMediaVisualByHit = new Map();
    mp3HoverSymbolInstances = new Map();
    mp3HoverSymbolLoadPromises = new Map();
    mp3HoverSymbolSources = new Map();
    mp3HoverSymbolGeneration = 0;
    disposed = false;
    preassembledMediaAttached = false;
    playlistTracks = [];
    playlistCatalogKey = '';
    playlistCurrentIndex = -1;
    playlistLastAnnouncedIndex = -2;
    playlistLastPlaying = false;
    playlistPendingReason = 'initial';
    unsubscribePlaylistEvents = [];
    lastAuthoredVisualOwnershipKey = '';
    preassembledLastAdoptionReason = 'not-adopted';
    parentWorldPositionScratch = new THREE.Vector3();
    parentWorldQuaternionScratch = new THREE.Quaternion();
    playFace;
    layoutFace;
    audioFace;
    instructionsFace;
    accessibilityFace;
    accessibilityActiveFace;
    backVisible = false;
    instructionsActive = false;
    accessibilityActive = false;
    accessibilityVisualProgress = 0;
    accessibilityVisualTarget = 0;
    audioEnabled = true;
    mediaState = { title: '', isPlaying: false, currentTime: 0, duration: 0, currentIndex: -1 };
    mediaStateKey = '';
    layoutMode = null;
    visibleWanted = false;
    hoverTarget = null;
    presentationMode = 'vr';
    comfortProfile = resolveXRDeviceComfortProfile('vr');
    pulseTimers = [];
    constructor(options) {
        super();
        this.options = options;
        this.sceneRef = options.scene;
        this.bindPlaylistEventChannel();
        // PASS69.447: start the tiny blue transport-symbol loads as soon as the
        // media runtime exists. This is component-local readiness work only; it
        // does not delay or participate in XR session entry/exit semantics.
        this.prewarmMP3HoverSymbolAssets();
        this.cameraRef = options.camera;
        this.getRailAnchor = options.getRailAnchor;
        this.getFrontStageAnchor = options.getFrontStageAnchor;
        this.name = 'XRControlsMediaRuntime';
        this.renderOrder = 90;
        this.backButton = createButton({ width: 0.38, height: 0.15, label: 'BACK', plateOpacity: 0.04 });
        this.layoutButton = createButton({ width: 0.62, height: 0.16, label: 'GRID', plateOpacity: 0.04 });
        this.audioButton = createButton({ width: 0.50, height: 0.15, label: 'AUDIO', plateOpacity: 0.04 });
        this.instructionsButton = createButton({ width: 0.70, height: 0.15, label: 'INSTRUCTIONS', plateOpacity: 0.04 });
        this.accessibilityButton = createButton({ width: 0.70, height: 0.15, label: 'ACCESSIBILITY', plateOpacity: 0.04 });
        this.prevButton = createButton({ width: 0.15, height: 0.15, label: 'PREV', plateOpacity: 0.04 });
        this.playButton = createButton({ width: 0.15, height: 0.15, label: 'PLAY', plateOpacity: 0.04 });
        this.topBand.name = 'XRControlsUtilityBand';
        this.audioPlayerRoot.name = 'XRControlsAudioPlayerRoot';
        this.mediaBand.name = 'XRControlsMiniPlayerBand';
        this.layoutBand.name = 'XRControlsLayoutBand';
        this.add(this.topBand, this.audioPlayerRoot, this.layoutBand);
        // PASS69.136: the preassembled top-layout MP3/playlist is the sole visual
        // owner. The standalone authored shell is not constructed or loaded.
        this.topBand.add(this.accessibilityButton.root, this.instructionsButton.root);
        this.audioPlayerRoot.add(this.audioButton.root, this.mediaBand);
        this.mediaBand.add(this.prevButton.root, this.playButton.root);
        this.layoutBand.add(this.backButton.root, this.layoutButton.root);
        // PASS 28 completion: each production XR control now lives under its own
        // named front-stage anchor at runtime. Local coordinates below are offsets
        // inside those anchors, not absolute stage coordinates.
        this.accessibilityButton.root.position.set(0, 0, 0);
        this.instructionsButton.root.position.set(0, 0, 0);
        this.audioButton.root.position.set(0, 0.135, 0.012);
        this.backButton.root.position.set(-0.36, 0.00, 0.00);
        this.mediaBand.position.set(0, -0.045, 0);
        this.prevButton.root.position.set(-0.38, 0.00, 0.00);
        this.playButton.root.position.set(-0.20, 0.00, 0.00);
        this.layoutButton.root.position.set(0.18, 0.00, 0.00);
        this.accessibilityFace = addTextureFace(this.accessibilityButton, XR_UI_TEXTURES.utility.accessibilityMode, 0.66, 0.132, 0.018);
        this.accessibilityActiveFace = addTextureFace(this.accessibilityButton, XR_UI_TEXTURES.utility.accessibilityModeActive, 0.66, 0.132, 0.023);
        this.accessibilityActiveFace.setOpacity(0);
        this.accessibilityActiveFace.mesh.visible = false;
        this.audioFace = addTextureFace(this.audioButton, XR_UI_TEXTURES.utility.audio, 0.46, 0.132);
        this.instructionsFace = addTextureFace(this.instructionsButton, XR_UI_TEXTURES.utility.operatingInstructions, 0.66, 0.132);
        addTextureFace(this.backButton, XR_UI_TEXTURES.utility.backText, 0.34, 0.13);
        addTextureFace(this.prevButton, XR_UI_TEXTURES.media.previousSquare, 0.145, 0.145);
        this.playFace = addTextureFace(this.playButton, XR_UI_TEXTURES.media.playSquare, 0.145, 0.145);
        this.layoutFace = addTextureFace(this.layoutButton, XR_UI_TEXTURES.layout.switchToGrid, 0.56, 0.145);
        this.generatedDecorativeVisualRoots.push(this.audioButton.plate, this.audioButton.ring, this.audioButton.glow, this.audioButton.label.mesh, this.audioFace.mesh, this.prevButton.plate, this.prevButton.ring, this.prevButton.glow, this.prevButton.label.mesh, this.playButton.plate, this.playButton.ring, this.playButton.glow, this.playButton.label.mesh, this.playFace.mesh, this.instructionsButton.plate, this.instructionsButton.ring, this.instructionsButton.glow, this.instructionsButton.label.mesh, this.instructionsFace.mesh, this.accessibilityButton.plate, this.accessibilityButton.ring, this.accessibilityButton.glow, this.accessibilityButton.label.mesh, this.accessibilityFace.mesh, this.accessibilityActiveFace.mesh, this.backButton.plate, this.backButton.ring, this.backButton.glow, this.backButton.label.mesh, this.layoutButton.plate, this.layoutButton.ring, this.layoutButton.glow, this.layoutButton.label.mesh, this.layoutFace.mesh);
        this.registerButton(this.backButton, () => this.options.onBack?.());
        this.registerButton(this.layoutButton, () => this.options.onToggleLayout?.());
        this.registerButton(this.audioButton, () => this.options.onToggleAudio?.());
        this.registerButton(this.instructionsButton, () => this.options.onToggleInstructions?.());
        this.registerButton(this.accessibilityButton, () => this.options.onToggleAccessibility?.());
        this.registerButton(this.prevButton, () => this.options.onPrevTrack?.());
        this.registerButton(this.playButton, () => this.options.onTogglePlay?.());
        // PASS 69.29: do not allow legacy generated media/top/control texture
        // visuals to flash before the authored MP3/static mesh presenters finish
        // loading. Hit proxies on the authored shell remain the only interactive
        // path for MP3 in immersive XR.
        for (const oldRoot of [
            this.audioButton.root, this.prevButton.root, this.playButton.root,
            this.instructionsButton.root, this.accessibilityButton.root,
            this.backButton.root, this.layoutButton.root,
        ]) {
            oldRoot.visible = false;
            oldRoot.userData.jamosXRLegacyTextureControlRetired = true;
            oldRoot.userData.jamosXRInputActive = false;
        }
        this.applyInteractionComfort();
        this.sceneRef.add(this);
        // Pass 29: the production bottom-row navigation (Back + single dynamic
        // mode-toggle) is owned by SpatialGridRailBackButtons. Hiding the
        // duplicate layoutBand here ensures we never render two "Switch to
        // Grid"/"Switch to Rail" buttons or two Back buttons at the same
        // bottom-row anchor. The buttons themselves remain wired so that any
        // external caller invoking onToggleLayout/onBack still works, but they
        // are not visible in immersive AR/VR. Authored media remains
        // owned by the preassembled static-control presenter.
        this.layoutBand.visible = false;
        this.backButton.root.visible = false;
        this.layoutButton.root.visible = false;
        this.setVisible(false);
    }
    registerButton(button, cb) {
        this.buttons.set(button.hit, cb);
        this.hoverableButtons.push(button);
        attachXRInteractionTarget(button.hit, {
            id: 'xr-control-' + this.buttons.size + '-' + button.hit.uuid,
            kind: 'xr-control-button',
            object: button.hit,
            root: this,
            layer: 'XR_UI_TARGETS',
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
            activate: () => { cb(); this.pulseButton(button.hit); },
            onHoverChange: (hovered) => button.setHover(hovered ? 1 : 0),
            onPressChange: (pressed) => button.setPressed(pressed ? 1 : 0),
        });
    }
    getInteractiveRoots() {
        if (!this.visibleWanted || !this.visible)
            return [];
        const roots = [this];
        for (const hit of this.preassembledMediaHits)
            if (hit.visible)
                roots.push(hit);
        for (const hit of this.authoredControlHits)
            if (hit.visible)
                roots.push(hit);
        return roots;
    }
    setTracks(tracks) {
        const nextTracks = Array.isArray(tracks) ? [...tracks] : [];
        const catalogKey = nextTracks.map((track, index) => [
            resolvePlaylistSongId(track, index),
            String(track?.title ?? ''),
            String(track?.src ?? ''),
        ].join('::')).join('|');
        if (catalogKey === this.playlistCatalogKey)
            return;
        this.playlistCatalogKey = catalogKey;
        this.playlistTracks = nextTracks;
        this.options.playlistEvents.emit({
            type: 'catalog-changed',
            tracks: this.playlistTracks.map((track, index) => ({
                songId: resolvePlaylistSongId(track, index),
                trackIndex: index,
                displayTitle: String(track?.title ?? `Track ${index + 1}`),
            })),
        });
    }
    setActiveTrackIndex(index) {
        this.playlistCurrentIndex = Number.isInteger(Number(index)) ? Number(index) : -1;
        this.publishNowPlayingIfChanged(this.mediaState.isPlaying);
    }
    publishNowPlayingIfChanged(isPlaying) {
        const index = this.playlistCurrentIndex;
        if (index === this.playlistLastAnnouncedIndex && isPlaying === this.playlistLastPlaying)
            return;
        const previousTrackIndex = this.playlistLastAnnouncedIndex;
        let reason = this.playlistPendingReason;
        if (!reason) {
            const count = this.playlistTracks.length;
            reason = count > 0 && previousTrackIndex >= 0 && index === (previousTrackIndex + 1) % count
                ? 'automatic-next'
                : 'external-change';
        }
        const track = this.playlistTracks[index] ?? null;
        this.options.playlistEvents.emit({
            type: 'now-playing-changed',
            songId: track ? resolvePlaylistSongId(track, index) : '',
            trackIndex: index,
            previousTrackIndex,
            isPlaying: !!isPlaying,
            reason,
        });
        this.playlistLastAnnouncedIndex = index;
        this.playlistLastPlaying = !!isPlaying;
        this.playlistPendingReason = null;
    }
    bindPlaylistEventChannel() {
        if (this.unsubscribePlaylistEvents.length)
            return;
        this.unsubscribePlaylistEvents.push(this.options.playlistEvents.on('track-selected', (event) => {
            this.playlistPendingReason = 'playlist-selection';
            this.options.onSelectTrack?.({ songId: event.songId, trackIndex: event.trackIndex });
        }));
    }
    setLayoutMode(mode) {
        if (this.layoutMode === mode)
            return;
        this.layoutMode = mode;
        const shouldShowRailFace = mode === 'grid';
        this.layoutFace.setTexture(shouldShowRailFace ? XR_UI_TEXTURES.layout.switchToRail : XR_UI_TEXTURES.layout.switchToGrid);
        this.layoutButton.setText(shouldShowRailFace ? 'RAIL' : 'GRID');
    }
    setBackVisible(visible) {
        if (this.backVisible === !!visible)
            return;
        this.backVisible = !!visible;
    }
    setInstructionsActive(active) {
        if (this.instructionsActive === !!active)
            return;
        this.instructionsActive = !!active;
    }
    setAccessibilityActive(active) {
        this.accessibilityActive = !!active;
        this.accessibilityVisualTarget = this.accessibilityActive ? 1 : 0;
    }
    getAccessibilityButtonStatus() {
        const progress = THREE.MathUtils.clamp(this.accessibilityVisualProgress, 0, 1);
        return {
            active: this.accessibilityActive,
            transitionProgress: progress,
            state: progress <= 0.01 ? 'default' : progress >= 0.99 ? 'active' : 'transitioning',
            defaultTexture: XR_UI_TEXTURES.utility.accessibilityMode,
            activeTexture: XR_UI_TEXTURES.utility.accessibilityModeActive,
            activeTextureVisible: this.accessibilityActiveFace.mesh.visible,
        };
    }
    setAudioEnabled(enabled) {
        if (this.audioEnabled === !!enabled)
            return;
        this.audioEnabled = !!enabled;
    }
    setMediaState(state) {
        const currentIndex = Number.isInteger(Number(state.currentIndex)) ? Number(state.currentIndex) : -1;
        const key = [
            state.title || '',
            state.isPlaying ? 1 : 0,
            Math.floor(Number(state.currentTime) || 0),
            Math.floor(Number(state.duration) || 0),
            currentIndex,
        ].join('|');
        if (key === this.mediaStateKey)
            return;
        this.mediaStateKey = key;
        this.mediaState = { ...state, currentIndex };
        this.playlistCurrentIndex = currentIndex;
        this.publishNowPlayingIfChanged(!!state.isPlaying);
    }
    setVisible(visible) {
        if (this.visibleWanted === !!visible && this.visible === !!visible)
            return;
        this.visibleWanted = !!visible;
        this.visible = !!visible;
        this.syncAuthoredMediaVisualOwnership(visible ? 'visible' : 'hidden');
        if (!visible) {
            this.hoverTarget = null;
            this.clearPulseTimers();
            for (const button of this.hoverableButtons) {
                button.setHover(0);
                button.setPressed(0);
            }
        }
    }
    setPresentationMode(mode) {
        if (this.presentationMode === mode)
            return;
        this.presentationMode = mode;
        this.comfortProfile = resolveXRDeviceComfortProfile(mode);
        this.applyInteractionComfort();
    }
    applyInteractionComfort() {
        inflateXRHitTarget(this, this.comfortProfile);
        applyXRReadableMaterialTuning(this, this.comfortProfile);
    }
    attachXR(renderer) {
        this.controllers = [renderer.xr.getController(0), renderer.xr.getController(1)];
        const session = renderer.xr.getSession();
        if (session)
            this.bindSession(session);
    }
    detachXR() {
        if (this.session && this.selectListener)
            this.session.removeEventListener('select', this.selectListener);
        this.clearPulseTimers();
        this.selectListener = null;
        this.session = null;
        this.controllers = [null, null];
        this.setVisible(false);
    }
    bindSession(session) {
        if (this.session === session)
            return;
        if (this.session && this.selectListener)
            this.session.removeEventListener('select', this.selectListener);
        this.session = session;
        this.selectListener = () => this.handleSelect();
        // Direct session.select fallback is disabled while central XR input owns activation.
    }
    handleSelect() {
        if (!this.visibleWanted || !this.session)
            return;
        for (const controller of this.controllers) {
            if (!controller)
                continue;
            const hit = this.intersect(controller);
            if (!hit)
                continue;
            const action = this.buttons.get(hit);
            if (action) {
                action();
                this.pulseButton(hit);
                return;
            }
        }
    }
    pulseButton(hit) {
        const button = this.hoverableButtons.find((entry) => entry.hit === hit);
        if (!button)
            return;
        button.setPressed(1);
        const timer = setTimeout(() => {
            button.setPressed(0);
            const index = this.pulseTimers.indexOf(timer);
            if (index >= 0)
                this.pulseTimers.splice(index, 1);
        }, 90);
        this.pulseTimers.push(timer);
    }
    intersect(controller) {
        this.setRayFromController(controller);
        const targets = this.getVisibleButtonHits();
        const hits = this.raycaster.intersectObjects(targets, false);
        return hits[0]?.object ?? null;
    }
    setRayFromController(controller) {
        const maybeFn = this.raycaster.setFromXRController;
        if (typeof maybeFn === 'function') {
            maybeFn.call(this.raycaster, controller);
            return;
        }
        controller.updateWorldMatrix(true, false);
        const origin = controller.getWorldPosition(V0);
        const direction = V1.set(0, 0, -1).applyQuaternion(controller.getWorldQuaternion(Q0)).normalize();
        this.raycaster.set(origin, direction);
    }
    update(dt) {
        if (!this.visibleWanted)
            return;
        this.tryAdoptPreassembledMediaNodes('update');
        this.syncMediaControlState();
        this.syncButtonStates();
        this.syncAccessibilityButtonTransition(dt);
        this.syncHoverState();
        this.anchorToRailFamily();
    }
    syncMediaControlState() {
        // PASS69.161: dynamic XR media/playlist text planes are retired. The
        // authored Spatial Playlist UI GLB and its authored animation remain the
        // sole visual playlist presentation; only the non-text play texture state
        // is synchronized here.
        this.playFace.setTexture(this.mediaState.isPlaying ? XR_UI_TEXTURES.media.pauseSquare : XR_UI_TEXTURES.media.playSquare);
    }
    syncButtonStates() {
        // Pass 29: the production bottom row is owned by SpatialGridRailBackButtons.
        // Force-hide the duplicate Back/Layout buttons in this runtime regardless
        // of any external setBackVisible() calls, so we never render two of each.
        this.backButton.root.visible = false;
        this.layoutButton.root.visible = false;
        this.layoutBand.visible = false;
        // PASS 69.29: top utility visuals are mesh-owned by XRStaticControlSurfacePresenter.
        // These legacy generated texture buttons remain non-visual/non-interactive in immersive XR.
        this.instructionsButton.root.visible = false;
        this.accessibilityButton.root.visible = false;
        this.instructionsButton.setPressed(this.instructionsActive ? 1 : 0);
        this.accessibilityButton.setPressed(this.accessibilityActive ? 1 : 0);
        this.audioButton.setDisabled(!this.audioEnabled);
        this.audioFace.setOpacity(this.audioEnabled ? 1 : 0.42);
        this.instructionsFace.setOpacity(this.instructionsActive ? 1 : 0.72);
    }
    syncAccessibilityButtonTransition(dt) {
        const safeDt = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, 0.08) : 0.016;
        const target = this.accessibilityVisualTarget;
        this.accessibilityVisualProgress = THREE.MathUtils.damp(this.accessibilityVisualProgress, target, XR_ACCESSIBILITY_BUTTON_TRANSITION_SPEED, safeDt);
        if (Math.abs(this.accessibilityVisualProgress - target) < 0.005)
            this.accessibilityVisualProgress = target;
        const p = THREE.MathUtils.clamp(this.accessibilityVisualProgress, 0, 1);
        const eased = p * p * (3 - 2 * p);
        const defaultOpacity = THREE.MathUtils.clamp(1 - eased, 0, 1);
        const activeOpacity = THREE.MathUtils.clamp(eased, 0, 1);
        this.accessibilityFace.setOpacity(defaultOpacity);
        this.accessibilityActiveFace.mesh.visible = activeOpacity > 0.01;
        this.accessibilityActiveFace.setOpacity(activeOpacity);
        const activeScale = THREE.MathUtils.lerp(XR_ACCESSIBILITY_BUTTON_ACTIVE_GLOW_SCALE, 1, activeOpacity);
        const defaultScale = THREE.MathUtils.lerp(1, 0.985, activeOpacity);
        this.accessibilityFace.mesh.scale.set(defaultScale, defaultScale, 1);
        this.accessibilityActiveFace.mesh.scale.set(activeScale, activeScale, 1);
        this.accessibilityActiveFace.material.color.setScalar(THREE.MathUtils.lerp(1.12, 1.0, activeOpacity));
    }
    syncHoverState() {
        // Pass 69.20: central XR input owns hover/select delivery through
        // XRInteractionTargets.  Do not run a second per-runtime raycast every
        // frame from the media controls.
        return;
    }
    applyAnchorPose(target, anchorName, localOffset, scale = 1) {
        const anchor = this.getFrontStageAnchor?.(anchorName) ?? null;
        if (!anchor)
            return false;
        anchor.updateWorldMatrix(true, false);
        anchor.getWorldPosition(V0);
        anchor.getWorldQuaternion(Q0);
        if (localOffset)
            V0.add(V1.copy(localOffset).applyQuaternion(Q0));
        // PASS 69.38.28: never copy a world anchor directly into a child-local
        // transform.  This runtime is scene-owned today, but if it is later
        // reparented under a stage/root container, this prevents the same
        // double-anchor regression from coming back.
        const parent = target.parent;
        if (parent) {
            parent.updateWorldMatrix(true, false);
            this.parentWorldPositionScratch.copy(V0);
            target.position.copy(parent.worldToLocal(this.parentWorldPositionScratch));
            parent.getWorldQuaternion(this.parentWorldQuaternionScratch);
            target.quaternion.copy(this.parentWorldQuaternionScratch.invert().multiply(Q0));
        }
        else {
            target.position.copy(V0);
            target.quaternion.copy(Q0);
        }
        target.scale.setScalar(scale);
        target.userData.jamosXRPlacementAuthority = `${anchorName}:parent-aware-front-stage-anchor`;
        return true;
    }
    anchorToRailFamily() {
        const stageRoot = this.getRailAnchor?.() ?? null;
        if (!stageRoot || stageRoot.name !== 'XRFrontStageRoot') {
            console.warn('[JamOS XR] XRControlsMediaRuntime missing XRFrontStageRoot; refusing camera/rail fallback for production controls.', stageRoot?.name ?? '(none)');
            this.visible = false;
            this.scale.setScalar(1);
            return;
        }
        // The runtime itself stays scene-owned identity; every visible production
        // UI piece is posed from its named front-stage anchor. This preserves the
        // no-overlap website stack and makes the audit values meaningful per item.
        this.position.set(0, 0, 0);
        this.quaternion.identity();
        this.scale.setScalar(1);
        this.topBand.position.set(0, 0, 0);
        this.topBand.quaternion.identity();
        let ok = true;
        ok = this.applyAnchorPose(this.accessibilityButton.root, 'AccessibilityButtonAnchor', undefined, XR_UI_TEXTURE_SCALE) && ok;
        ok = this.applyAnchorPose(this.instructionsButton.root, 'OperatingInstructionsButtonAnchor', undefined, XR_UI_TEXTURE_SCALE) && ok;
        ok = this.applyAnchorPose(this.audioPlayerRoot, 'AudioPlayerAnchor', undefined, XR_UI_AUDIO_PLAYER_SCALE) && ok;
        // The playlist visual is presenter-owned; this runtime only anchors its
        // remaining generated compatibility controls and MP3 state.
        ok = this.applyAnchorPose(this.layoutBand, 'GridRailSwitchButtonAnchor', undefined, 1) && ok;
        if (!ok) {
            console.warn('[JamOS XR] XRControlsMediaRuntime missing one or more named front-stage anchors; hiding production controls to avoid origin spawn.');
            this.visible = false;
            return;
        }
        this.audioPlayerRoot.updateWorldMatrix(true, false);
        this.audioPlayerRoot.getWorldPosition(V0);
        this.audioPlayerRoot.getWorldQuaternion(Q0);
        this.syncAuthoredMediaVisualOwnership('anchored');
        this.visible = true;
    }
    syncAuthoredMediaVisualOwnership(reason) {
        const usingBefore = this.usingPreassembledMediaNodes();
        const stablePreassembledAnchored = reason === 'anchored' && this.preassembledMediaAttached && usingBefore;
        const ownershipKey = [
            this.visibleWanted ? '1' : '0',
            usingBefore ? 'preassembled' : 'missing',
            'preassembled-only',
            'playlist-owned-by-XRSpatialPlaylistUIRuntime',
        ].join('|');
        if (stablePreassembledAnchored && this.lastAuthoredVisualOwnershipKey === ownershipKey)
            return;
        this.lastAuthoredVisualOwnershipKey = ownershipKey;
        this.tryAdoptPreassembledMediaNodes(reason);
        if (this.usingPreassembledMediaNodes()) {
            for (const hit of this.authoredControlHits)
                hit.visible = false;
            for (const obj of this.generatedDecorativeVisualRoots)
                if (obj)
                    obj.visible = false;
            this.audioButton.root.visible = false;
            this.prevButton.root.visible = false;
            this.playButton.root.visible = false;
            this.instructionsButton.root.visible = false;
            this.accessibilityButton.root.visible = false;
            this.mediaBand.visible = false;
            this.applyPreassembledMediaVisibility(reason);
            this.userData.jamosXRAuthoredMediaActive = false;
            this.userData.jamosXRPreassembledMediaActive = true;
            this.userData.jamosXRGeneratedMediaFallbackActive = false;
            this.userData.jamosXRDynamicTextParent = 'retired-pass69.161';
            this.userData.jamosXRLegacyGeneratedPlaylistTextActive = false;
            this.userData.jamosXRPlaylistVisualState = 'owned-by-XRSpatialPlaylistUIRuntime';
            return;
        }
        // PASS69.136: no standalone authored or generated visual fallback remains.
        // Until the preassembled top-layout nodes resolve, media visuals stay hidden.
        for (const obj of this.generatedDecorativeVisualRoots)
            if (obj)
                obj.visible = false;
        this.audioButton.root.visible = false;
        this.prevButton.root.visible = false;
        this.playButton.root.visible = false;
        this.instructionsButton.root.visible = false;
        this.accessibilityButton.root.visible = false;
        for (const hit of this.authoredControlHits)
            hit.visible = false;
        this.mediaBand.visible = false;
        this.userData.jamosXRAuthoredMediaActive = false;
        this.userData.jamosXRPreassembledMediaActive = false;
        this.userData.jamosXRGeneratedMediaFallbackActive = false;
        this.userData.jamosXRDynamicTextParent = 'retired-pass69.161';
        this.userData.jamosXRLegacyGeneratedPlaylistTextActive = false;
        this.userData.jamosXRPlaylistVisualState = 'preassembled-media-missing-hidden';
    }
    usingPreassembledMediaNodes() {
        return !!this.preassembledMediaNodes?.mp3Player;
    }
    registerPreassembledMediaHit(id, hit, visualNode) {
        this.preassembledMediaHitById.set(id, hit);
        this.preassembledMediaVisualByHit.set(hit, visualNode);
        this.preassembledMediaHits.push(hit);
        return hit;
    }
    tryAdoptPreassembledMediaNodes(reason = 'adopt-preassembled-media') {
        if (this.preassembledMediaAttached && this.preassembledMediaNodes?.mp3Player)
            return true;
        const presenter = this.options.getFrontStagePresenter?.() ?? null;
        if (!presenter)
            return false;
        try {
            void presenter.preload?.();
        }
        catch { }
        const nodes = presenter.getPreassembledMediaNodes?.() ?? null;
        if (!nodes?.mp3Player)
            return false;
        this.preassembledMediaNodes = nodes;
        this.preassembledLastAdoptionReason = reason;
        this.attachPreassembledMediaHitProxies(nodes);
        this.prepareMP3HoverSymbols(nodes);
        this.applyPreassembledMediaVisibility(reason);
        const requiredTransportHitsReady = [
            'xr-preassembled-mp3-previous-hit',
            'xr-preassembled-mp3-next-hit',
            'xr-preassembled-mp3-audio-toggle-hit',
        ].every((id) => this.preassembledMediaHitById.has(id))
            && (this.preassembledMediaHitById.has('xr-preassembled-mp3-play-pause-hit')
                || this.preassembledMediaHitById.has('xr-preassembled-mp3-play-hit'));
        this.preassembledMediaAttached = !!nodes.mp3Player && requiredTransportHitsReady;
        this.userData.jamosXRPreassembledMediaAdoptionPending = !this.preassembledMediaAttached;
        this.userData.jamosXRPlaylistUIOwner = 'XRSpatialPlaylistUIRuntime';
        for (const hit of this.authoredControlHits)
            hit.visible = false;
        return this.preassembledMediaAttached;
    }
    prewarmMP3HoverSymbolAssets() {
        for (const [role, assetId] of Object.entries(XR_MP3_HOVER_SYMBOL_ASSET_IDS)) {
            if (!assetId)
                continue;
            void sharedJamOSXRAssetRegistry.ensure(assetId).catch((error) => {
                this.userData.jamosXRMP3HoverSymbolPrewarmError = {
                    role,
                    assetId,
                    message: error instanceof Error ? error.message : String(error ?? 'unknown-load-error'),
                };
            });
        }
        this.userData.jamosXRMP3HoverSymbolPrewarmAuthority = 'PASS69.447-component-local-cold-entry-readiness-no-session-lifecycle-gating';
    }
    setMP3HoverSymbolSource(role, hovered, context) {
        const sourceKey = String(context?.sourceId
            || (context?.controllerIndex != null ? `controller-${context.controllerIndex}` : '')
            || context?.handedness
            || 'legacy-hover-source').trim() || 'legacy-hover-source';
        let sources = this.mp3HoverSymbolSources.get(role);
        if (!sources) {
            sources = new Set();
            this.mp3HoverSymbolSources.set(role, sources);
        }
        if (hovered)
            sources.add(sourceKey);
        else
            sources.delete(sourceKey);
        const instance = this.mp3HoverSymbolInstances.get(role) ?? null;
        if (!instance)
            return;
        sharedJamOSXRAssetRegistry.markVisible(instance, sources.size > 0, `mp3-hover-symbol:${role}:${hovered ? 'enter' : 'leave'}`);
    }
    prepareMP3HoverSymbols(nodes) {
        const bindings = [
            ['previous', nodes.previous],
            ['pause', nodes.pause ?? nodes.playPause],
            ['play', nodes.play],
            ['next', nodes.next],
        ];
        for (const [role, owner] of bindings) {
            if (owner)
                this.prepareMP3HoverSymbol(role, owner);
        }
    }
    prepareMP3HoverSymbol(role, owner) {
        if (this.disposed || this.mp3HoverSymbolInstances.has(role) || this.mp3HoverSymbolLoadPromises.has(role))
            return;
        const generation = this.mp3HoverSymbolGeneration;
        const assetId = XR_MP3_HOVER_SYMBOL_ASSET_IDS[role];
        const load = sharedJamOSXRAssetRegistry.ensure(assetId)
            .then(() => {
            if (this.disposed || generation !== this.mp3HoverSymbolGeneration || this.mp3HoverSymbolInstances.has(role))
                return;
            const instance = sharedJamOSXRAssetRegistry.createInstance(assetId, {
                name: `XRMP3HoverSymbol_${role}`,
                renderOrder: XR_MP3_HOVER_SYMBOL_RENDER_ORDER,
            });
            if (!instance)
                return;
            if (!this.mountMP3HoverSymbol(role, owner, instance)) {
                sharedJamOSXRAssetRegistry.releaseInstance(instance);
                return;
            }
            this.mp3HoverSymbolInstances.set(role, instance);
            const visible = (this.mp3HoverSymbolSources.get(role)?.size ?? 0) > 0;
            sharedJamOSXRAssetRegistry.markVisible(instance, visible, `mp3-hover-symbol:${role}:prepared`);
            notifyXRHoverGlowContentChanged(this.preassembledMediaNodes?.mp3Player ?? owner, `mp3-hover-symbol-mounted:${role}`);
        })
            .catch((error) => {
            this.userData.jamosXRMP3HoverSymbolLoadError = {
                role,
                assetId,
                message: error instanceof Error ? error.message : String(error ?? 'unknown-load-error'),
            };
        })
            .finally(() => {
            if (this.mp3HoverSymbolLoadPromises.get(role) === load)
                this.mp3HoverSymbolLoadPromises.delete(role);
        });
        this.mp3HoverSymbolLoadPromises.set(role, load);
    }
    mountMP3HoverSymbol(role, owner, instance) {
        owner.updateWorldMatrix(true, true);
        const ownerWorldBox = new THREE.Box3().setFromObject(owner);
        if (ownerWorldBox.isEmpty())
            return false;
        const ownerLocalBox = worldBoxToOwnerLocalBox(owner, ownerWorldBox);
        const ownerSize = ownerLocalBox.getSize(new THREE.Vector3());
        const ownerCenter = ownerLocalBox.getCenter(new THREE.Vector3());
        instance.visible = true;
        instance.position.set(0, 0, 0);
        instance.quaternion.identity();
        instance.scale.set(1, 1, 1);
        instance.updateWorldMatrix(true, true);
        const sourceBox = new THREE.Box3().setFromObject(instance);
        if (sourceBox.isEmpty())
            return false;
        const sourceSize = sourceBox.getSize(new THREE.Vector3());
        const scale = Math.min((ownerSize.x * XR_MP3_HOVER_SYMBOL_FILL) / Math.max(0.0001, sourceSize.x), (ownerSize.y * XR_MP3_HOVER_SYMBOL_FILL) / Math.max(0.0001, sourceSize.y));
        if (!Number.isFinite(scale) || scale <= 0)
            return false;
        instance.scale.setScalar(scale);
        instance.updateWorldMatrix(true, true);
        const scaledBox = new THREE.Box3().setFromObject(instance);
        const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
        instance.position.set(ownerCenter.x - scaledCenter.x, ownerCenter.y - scaledCenter.y, ownerLocalBox.max.z + XR_MP3_HOVER_SYMBOL_FRONT_OFFSET - scaledBox.min.z);
        instance.visible = false;
        instance.userData.jamosXRMP3HoverSymbolRole = role;
        instance.userData.jamosXRMP3HoverSymbolAuthority = 'XRControlsMediaRuntime-authored-blue-unlit-emissive-hover-symbol';
        instance.userData.jamosXRInputActive = false;
        instance.userData.ignoreXRRaycast = true;
        instance.traverse((object) => {
            object.userData.jamosXRMP3HoverSymbolRole = role;
            object.userData.jamosXRInputActive = false;
            object.userData.ignoreXRRaycast = true;
            object.frustumCulled = false;
            const mesh = object;
            if (!mesh.isMesh)
                return;
            mesh.renderOrder = XR_MP3_HOVER_SYMBOL_RENDER_ORDER;
            mesh.raycast = () => undefined;
            const sourceMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            const materials = sourceMaterials.map((material) => material.clone());
            mesh.material = Array.isArray(mesh.material) ? materials : materials[0];
            for (const material of materials) {
                material.depthWrite = false;
                material.depthTest = true;
                material.toneMapped = false;
                material.needsUpdate = true;
            }
        });
        owner.add(instance);
        return true;
    }
    releaseMP3HoverSymbols(reason = 'dispose') {
        this.mp3HoverSymbolGeneration += 1;
        this.mp3HoverSymbolLoadPromises.clear();
        this.mp3HoverSymbolSources.clear();
        for (const instance of this.mp3HoverSymbolInstances.values()) {
            instance.parent?.remove(instance);
            instance.traverse((object) => {
                const mesh = object;
                if (!mesh.isMesh)
                    return;
                const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
                for (const material of materials) {
                    try {
                        material.dispose();
                    }
                    catch { }
                }
            });
            sharedJamOSXRAssetRegistry.releaseInstance(instance);
        }
        this.mp3HoverSymbolInstances.clear();
        this.userData.jamosXRMP3HoverSymbolsReleasedReason = reason;
    }
    attachPreassembledMediaHitProxies(nodes) {
        const add = (node, id, cb) => {
            if (!node || this.preassembledMediaHitById.has(id))
                return;
            const hit = createPreassembledHitForNode(id, node, cb);
            this.registerPreassembledMediaHit(id, hit, node);
        };
        if (nodes.mp3Player && !this.preassembledMediaHitById.has('xr-preassembled-mp3-body-hover-hit')) {
            const mp3HoverHit = createXRMP3AuthoredPrimitiveProxyForNode('xr-preassembled-mp3-body-hover-hit', nodes.mp3Player, () => undefined, {
                textureId: 'backingPlate',
                owner: nodes.mp3Player,
                boundsNode: nodes.mp3Player,
                frontOffset: 0.006,
                kind: 'xr-preassembled-mp3-hover-surface',
                priority: -100,
                acceptedModalities: ['controller', 'screen', 'unknown'],
                acceptedInteractionTypes: ['ray-hover'],
                hoverVisualRoot: nodes.mp3Player,
                hoverVisualProfile: 'selection-glb',
                hoverVisualOwnershipKey: `mp3-player:${nodes.mp3Player.uuid}`,
                hoverPreserveSourceChroma: true,
                userData: {
                    interactionScopeId: 'xr-mp3-player-hover',
                    proxyComponent: 'backing-plate',
                },
            });
            mp3HoverHit.userData.jamosXRMP3BodyHoverHit = true;
            this.registerPreassembledMediaHit('xr-preassembled-mp3-body-hover-hit', mp3HoverHit, nodes.mp3Player);
        }
        if (nodes.nowPlayingPanel && !this.preassembledMediaHitById.has('xr-preassembled-mp3-now-playing-hover-hit')) {
            const nowPlayingHit = createXRMP3AuthoredPrimitiveProxyForNode('xr-preassembled-mp3-now-playing-hover-hit', nodes.nowPlayingPanel, () => undefined, {
                textureId: 'nowPlaying',
                frontOffset: 0.007,
                kind: 'xr-preassembled-mp3-now-playing-hover-surface',
                priority: -90,
                acceptedModalities: ['controller', 'screen', 'unknown'],
                acceptedInteractionTypes: ['ray-hover'],
                hoverVisualRoot: nodes.mp3Player ?? nodes.nowPlayingPanel,
                hoverVisualProfile: 'selection-glb',
                hoverVisualOwnershipKey: nodes.mp3Player ? `mp3-player:${nodes.mp3Player.uuid}` : undefined,
                hoverPreserveSourceChroma: true,
                userData: {
                    interactionScopeId: 'xr-mp3-player-hover',
                    proxyComponent: 'now-playing-cyan-pill',
                },
            });
            this.registerPreassembledMediaHit('xr-preassembled-mp3-now-playing-hover-hit', nowPlayingHit, nodes.nowPlayingPanel);
        }
        const addMP3Control = (node, id, cb, textureId, options = {}) => {
            if (!node || this.preassembledMediaHitById.has(id))
                return;
            const { userData: optionUserData, ...optionOverrides } = options;
            const hit = createXRMP3AuthoredPrimitiveProxyForNode(id, node, cb, {
                textureId,
                frontOffset: 0.008,
                priority: 100,
                hoverVisualRoot: nodes.mp3Player ?? node,
                hoverVisualProfile: 'selection-glb',
                hoverVisualOwnershipKey: nodes.mp3Player ? `mp3-player:${nodes.mp3Player.uuid}` : undefined,
                hoverDirectVisualRoot: nodes.mp3Player && node !== nodes.mp3Player ? node : null,
                hoverDirectBodyBoost: 0,
                hoverDirectTextBoost: 0,
                hoverDirectRimBoost: 0.88,
                hoverDirectAdditiveShellOnly: true,
                hoverDirectShellScaleBoost: 0.038,
                hoverPreserveSourceChroma: true,
                ...optionOverrides,
                userData: {
                    interactionScopeId: 'xr-mp3-player-controls',
                    directHoverBoost: true,
                    directHoverVisualStyle: 'front-visible-additive-shell-authored-multicolor-no-lighting-or-specular-boost',
                    preserveAuthoredButtonChroma: true,
                    proxyComponent: textureId,
                    ...(optionUserData ?? {}),
                },
            });
            this.registerPreassembledMediaHit(id, hit, node);
        };
        addMP3Control(nodes.previous, 'xr-preassembled-mp3-previous-hit', () => {
            this.playlistPendingReason = 'mp3-previous';
            this.options.onPrevTrack?.();
        }, 'rewind', {
            // The authored blue GLB is the sole transport-button hover visual.
            // Suppress the generic additive GLB glow here so a cold first XR
            // session can never flash the authored control fully white while the
            // blue symbol finishes mounting.
            enableHoverVisual: false,
            onHoverChange: (hovered, context) => this.setMP3HoverSymbolSource('previous', hovered, context),
        });
        // Preserve the established play/pause semantic action while giving both
        // authored physical buttons their own exact primitive proxy surface.
        addMP3Control(nodes.pause ?? nodes.playPause, 'xr-preassembled-mp3-play-pause-hit', () => this.options.onTogglePlay?.(), 'pause', {
            enableHoverVisual: false,
            onHoverChange: (hovered, context) => this.setMP3HoverSymbolSource('pause', hovered, context),
        });
        addMP3Control(nodes.play, 'xr-preassembled-mp3-play-hit', () => this.options.onTogglePlay?.(), 'play', {
            enableHoverVisual: false,
            onHoverChange: (hovered, context) => this.setMP3HoverSymbolSource('play', hovered, context),
        });
        addMP3Control(nodes.next, 'xr-preassembled-mp3-next-hit', () => {
            this.playlistPendingReason = 'mp3-next';
            this.options.onNextTrack?.();
        }, 'fastForward', {
            enableHoverVisual: false,
            onHoverChange: (hovered, context) => this.setMP3HoverSymbolSource('next', hovered, context),
        });
        const audioRoot = nodes.audioToggle ?? nodes.mp3Player;
        if (audioRoot) {
            const equalizerBars = findXRMP3ProxyDescendant(audioRoot, /__EqualizerBars$/i);
            const dropdownTriangle = findXRMP3ProxyDescendant(audioRoot, /__ChevronTriangle$/i);
            const debugLayers = [
                { textureId: 'equalizerPanel', boundsNode: audioRoot, renderOrder: 20024 },
            ];
            if (equalizerBars)
                debugLayers.push({ textureId: 'equalizerBars', boundsNode: equalizerBars, renderOrder: 20025 });
            if (dropdownTriangle)
                debugLayers.push({ textureId: 'dropdownTriangle', boundsNode: dropdownTriangle, renderOrder: 20026 });
            addMP3Control(audioRoot, 'xr-preassembled-mp3-audio-toggle-hit', () => this.options.onToggleAudio?.(), 'equalizerPanel', {
                debugLayers,
                userData: {
                    proxyComponent: 'equalizer-panel-with-bars-and-dropdown',
                },
            });
        }
    }
    applyPreassembledMediaVisibility(reason = 'preassembled-media-visibility') {
        const nodes = this.preassembledMediaNodes;
        if (!nodes)
            return;
        if (nodes.mp3Player)
            nodes.mp3Player.visible = !!this.visibleWanted;
        if (nodes.transportControls)
            nodes.transportControls.visible = !!this.visibleWanted;
        if (nodes.nowPlayingPanel)
            nodes.nowPlayingPanel.visible = !!this.visibleWanted;
        if (!this.visibleWanted) {
            for (const sources of this.mp3HoverSymbolSources.values())
                sources.clear();
            for (const [role, instance] of this.mp3HoverSymbolInstances) {
                sharedJamOSXRAssetRegistry.markVisible(instance, false, `mp3-hover-symbol:${role}:media-hidden`);
            }
        }
        for (const hit of this.preassembledMediaHits) {
            const visualNode = this.preassembledMediaVisualByHit.get(hit) ?? null;
            const targetActive = !!this.visibleWanted && (!visualNode || this.isWorldVisible(visualNode));
            const changed = hit.visible !== targetActive || hit.userData.jamosXRInputActive !== targetActive;
            hit.visible = targetActive;
            hit.userData.jamosXRInputActive = targetActive;
            hit.userData.ignoreXRRaycast = !targetActive;
            if (changed)
                notifyXRInteractionTargetStateChanged(hit, `preassembled-media-hit-active:${targetActive}`);
        }
        this.userData.jamosXRPreassembledMediaVisibilityReason = reason;
    }
    getAuthoredMeshReport() {
        return {
            usingPreassembledMP3Nodes: this.usingPreassembledMediaNodes(),
            preassembledMediaAttached: this.preassembledMediaAttached,
            preassembledLastAdoptionReason: this.preassembledLastAdoptionReason,
            legacyMP3ShellActive: false,
            legacyAuthoredShellFallbackRemoved: true,
            generatedDecorativeFallbackVisible: false,
            generatedMP3VisualConstructed: false,
            generatedMP3BoxHitVolumesActive: false,
            mp3PrimitiveProxyAuthority: 'PASS69.213-single-authored-PNG-plane-per-interaction-no-generated-duplicate',
            mp3PrimitiveProxyCount: this.preassembledMediaHits.filter((hit) => hit.userData.jamosXRMP3AuthoredPrimitiveProxy === true).length,
            mp3PrimitiveProxyDebugTexturesLoaded: XR_MP3_PRIMITIVE_PROXY_DEBUG_MATERIALS.size,
            mp3PrimitiveProxyDebugVisibility: 'XR-Developer-Panel-Prims-only',
            mp3PrimitiveProxyInteractionAlwaysActiveWhenPlayerVisible: true,
            mp3PrimitiveProxyLazyTextureAllocation: true,
            mp3HoverSymbolAuthority: 'XRControlsMediaRuntime-existing-hover-events-plus-shared-XR-asset-registry',
            mp3HoverSymbolAssetIds: { ...XR_MP3_HOVER_SYMBOL_ASSET_IDS },
            mp3HoverSymbolMountedRoles: Array.from(this.mp3HoverSymbolInstances.keys()),
            mp3HoverSymbolVisibleRoles: Array.from(this.mp3HoverSymbolInstances.entries())
                .filter(([, instance]) => instance.visible)
                .map(([role]) => role),
            mp3HoverSymbolPendingRoles: Array.from(this.mp3HoverSymbolLoadPromises.keys()),
            mp3HoverSymbolVisualPolicy: 'blue-unlit-emissive-symbol-is-sole-transport-hover-visual; generic-white/additive-hover-disabled-for-transport-controls; source-set-retains-cold-load-hover-until-mounted',
            playlistInteractionAuthority: 'XRSpatialPlaylistUIRuntime',
            playlistUIOwnedHere: false,
            playlistDirectionalPollingHere: false,
            playlistFrameUpdateHere: false,
            playlistEventBridgeActive: this.unsubscribePlaylistEvents.length > 0,
            playlistCatalogTrackCount: this.playlistTracks.length,
            playlistHandleInteractionRetained: false,
            playlistRowProxyCount: 0,
            playlistViewportProxyCount: 0,
            playlistUsesPreassembledNodes: this.usingPreassembledMediaNodes(),
            legacyPlaylistShellActive: false,
            mediaSpatialEntityId: 'xr-mp3-player',
            mediaInteractionScope: 'xr-mp3-player-controls',
            playlistSpatialEntityId: 'xr-spatial-playlist-ui',
            playlistInteractionScope: 'xr-spatial-playlist-toggle|xr-playlist-row-scroll',
            mediaResponsibilities: ['previous', 'next', 'play-pause', 'audio-routing', 'track-catalog', 'now-playing-events'],
            preassembledHitProxyCount: this.preassembledMediaHits.length,
            preassembledHitProxyVisible: this.preassembledMediaHits.filter((hit) => hit.visible).length,
            authoredHitProxyCount: this.authoredControlHits.length,
            authoredHitProxyVisible: this.authoredControlHits.filter((hit) => hit.visible).length,
            logicOwner: 'XRControlsMediaRuntime:media-transport-only',
            visualOwner: this.usingPreassembledMediaNodes() ? 'xr-top-layout-preassembled' : 'hidden-no-legacy-shell',
        };
    }
    clearPulseTimers() {
        while (this.pulseTimers.length) {
            const timer = this.pulseTimers.pop();
            if (timer)
                clearTimeout(timer);
        }
    }
    getVisibleButtonHits() {
        return Array.from(this.buttons.keys()).filter((hit) => this.isWorldVisible(hit));
    }
    isWorldVisible(object) {
        let node = object;
        while (node) {
            if (node.visible === false)
                return false;
            node = node.parent;
        }
        object.getWorldScale(V3);
        return V3.x > 0.0001 && V3.y > 0.0001 && V3.z > 0.0001;
    }
    dispose() {
        this.disposed = true;
        this.releaseMP3HoverSymbols('runtime-dispose');
        this.detachXR();
        this.sceneRef.remove(this);
        for (const hit of this.preassembledMediaHits) {
            try {
                detachXRInteractionTarget(hit);
                hit.traverse((obj) => {
                    if (obj === hit)
                        return;
                    const mesh = obj;
                    if (!mesh.isMesh)
                        return;
                    try {
                        mesh.geometry?.dispose?.();
                    }
                    catch { }
                });
                hit.parent?.remove(hit);
                hit.geometry?.dispose?.();
                const materials = Array.isArray(hit.material) ? hit.material : [hit.material];
                for (const material of materials)
                    material?.dispose?.();
            }
            catch { }
        }
        disposeXRMP3PrimitiveProxyDebugAssets();
        this.preassembledMediaHits.length = 0;
        this.preassembledMediaHitById.clear();
        this.preassembledMediaVisualByHit.clear();
        this.preassembledMediaAttached = false;
        while (this.unsubscribePlaylistEvents.length) {
            try {
                this.unsubscribePlaylistEvents.pop()?.();
            }
            catch { }
        }
        for (const button of this.hoverableButtons) {
            detachXRInteractionTarget(button.hit);
            button.dispose();
        }
    }
}
