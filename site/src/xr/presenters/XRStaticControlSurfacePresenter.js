import * as THREE from 'three';
import { sharedJamOSXRAssetRegistry } from '../assets/JamOSXRAssetRegistry.js';
import { sharedXRAuthoredMeshCounterpartRegistry, } from '../assets/XRAuthoredMeshCounterpartRegistry.js';
import { attachXRInteractionTarget, detachXRInteractionTarget, notifyXRInteractionTargetStateChanged, XR_INTERACTION_LAYER } from '../../XRInteractionTargets.js';
import { createTextPlane } from '../../XRSpatialUIPrimitives.js';
import { notifyXRHoverGlowContentChanged } from '../interaction/XRHoverGlowStateMachine.js';
import { defaultXR3DGlowModeAuthority } from '../interaction/XR3DGlowModeAuthority.js';
import { XRStaticStageAnchorBindingGuard } from '../layout/XRStaticStageAnchorBindingGuard.js';
import { XRModeControlsSpotlightPoseController, XR_MODE_CONTROLS_PROJECTS_SPOTLIGHT_FORWARD_METERS, XR_MODE_CONTROLS_SPOTLIGHT_FLOOR_CLEARANCE_METERS, XR_MODE_CONTROLS_SPOTLIGHT_FLOOR_TILT_DEGREES, XR_MODE_CONTROLS_SPOTLIGHT_FORWARD_METERS, XR_MODE_CONTROLS_SPOTLIGHT_SHORT_DESCENT_METERS, } from '../layout/XRModeControlsSpotlightPoseController.js';
import { XRSpatialPresenterRetirementController } from './XRSpatialPresenterRetirementController.js';
const XR_STATIC_LAYOUT_TOP_ASSET_ID = 'xr-top-layout-preassembled';
const XR_STATIC_LAYOUT_MAIN_ASSET_ID = 'xr-main-layout-preassembled';
const XR_STATIC_LAYOUT_SPLIT_ID = 'xr-front-stage-split-preassembled';
// Single root scale for the authored GLB. The GLB keeps the complete authored
// relationship; this scalar only converts that authoring space into XR meters.
const DEFAULT_FRONT_STAGE_SCALE = 0.08;
// PASS69.435: when Spatial owns the presenter, physically park the authored
// spotlight/mode-control cohort beyond the normal 100 m camera far plane.
// This keeps the successful carrier return animation and every mesh/proxy
// registered/aligned while making the retired cohort genuinely non-visible
// without opacity, visibility flags, destruction, or proxy detachment.
const XR_SPATIAL_MODE_CONTROLS_RETIREMENT_TOP_BELOW_FLOOR_METERS = 128.0;
const XR_SPATIAL_MODE_CONTROLS_RETIREMENT_MIN_DROP_METERS = 132.0;
// Pass 69.38.17: mode-control floor safety lift is intentionally disabled.
const XR_CONTROL_SEMANTIC_ACTIONS = {
    accessibility: 'xr.accessibility.open',
    operatingInstructions: 'xr.instructions.open',
    switchGrid: 'xr.layout.grid',
    switchRail: 'xr.layout.rail',
    immersiveRail: 'xr.presenter.immersiveRail',
    spatialRail: 'xr.presenter.spatialRail',
    back: 'xr.navigation.back',
};
const XR_CONTROL_TARGET_KINDS = {
    accessibility: 'accessibility-mode-button',
    operatingInstructions: 'operating-instructions-button',
    switchGrid: 'switch-to-grid-button',
    switchRail: 'switch-to-rail-button',
    immersiveRail: 'immersive-card-rail-selector-button',
    spatialRail: 'spatial-card-rail-selector-button',
    back: 'section-back-button',
};
const XR_CONTROL_COUNTERPART_KEYS = {
    accessibility: 'accessibility-mode-button',
    operatingInstructions: 'operating-instructions-button',
    switchGrid: 'switch-to-grid',
    switchRail: 'switch-to-rail',
    immersiveRail: 'immersive-rail-selector',
    spatialRail: 'spatial-rail-selector',
    back: 'back-button',
};
const XR_CONTROL_SOURCE_ASSET_IDS = {
    accessibility: XR_STATIC_LAYOUT_TOP_ASSET_ID,
    operatingInstructions: XR_STATIC_LAYOUT_TOP_ASSET_ID,
    switchGrid: XR_STATIC_LAYOUT_MAIN_ASSET_ID,
    switchRail: XR_STATIC_LAYOUT_MAIN_ASSET_ID,
    immersiveRail: XR_STATIC_LAYOUT_MAIN_ASSET_ID,
    spatialRail: XR_STATIC_LAYOUT_MAIN_ASSET_ID,
    back: XR_STATIC_LAYOUT_MAIN_ASSET_ID,
};
// Authored 3D-text replacement buttons for the two controls whose preassembled
// layout meshes were placed correctly but did not display their label text. The
// visual is substituted under the resolved control node (so placement, anchor,
// and hit proxy are unchanged); only the rendered button mesh is swapped. The
// existing layout meshes for these controls are hidden, not removed.
const XR_CONTROL_VISUAL_SUBSTITUTION_ASSET = {
    accessibility: 'xr-control-accessibility-mode-button',
    operatingInstructions: 'xr-control-operating-instructions-button',
};
// PASS69.167: the two raised top-utility button labels are semantic black 3D
// text layers. The bright authored pill/decal materials remain under the
// centralized unlit authority; only the actual 3D text meshes receive this
// narrowly scoped black material override.
const XR_TOP_CONTROL_3D_TEXT_BLACK = 0x000000;
const XR_TOP_CONTROL_TEXT_HALO = 0x000000;
const XR_TOP_CONTROL_ACTIVE_TINT_RENDER_ORDER = 250;
const XR_TOP_CONTROL_TEXT_RENDER_ORDER = 260;
const XR_TOP_CONTROL_ACTIVE_PILL_COLOR = Object.freeze({
    accessibility: 0xff8a00,
    operatingInstructions: 0x4fb6ff,
});
function isTopUtilityButton3DTextMesh(mesh) {
    const rawName = String(mesh.name || '');
    const normalized = normalizeNodeName(rawName);
    return /3d\s*text/i.test(rawName)
        || normalized.includes('3dtext')
        || normalized.includes('3d text')
        || normalized.endsWith(' text');
}
function makeTopUtilityButtonBlackTextMaterial(id, source) {
    const material = new THREE.MeshBasicMaterial({
        color: XR_TOP_CONTROL_3D_TEXT_BLACK,
        // PASS69.309: keep the semantic black text visually solid, but enroll it
        // in Three.js's transparent render queue so XR_TOP_CONTROL_TEXT_RENDER_ORDER
        // can place it after the persistent active-tint overlay. The prior opaque
        // queue assignment let the later transparent tint composite over the text.
        transparent: true,
        opacity: 1,
        blending: THREE.NormalBlending,
        side: source?.side ?? THREE.FrontSide,
        depthTest: source?.depthTest !== false,
        depthWrite: false,
        fog: false,
        toneMapped: false,
    });
    material.name = `JamOSXRTopUtilityButton3DTextBlackUnlit_${id}`;
    material.userData.jamosXRMaterialAuthority = 'top-utility-button-black-3d-text';
    material.userData.jamosXRTopUtilityButton3DTextColorAuthority = 'PASS69.167 semantic black text separate from pill/decal luminance';
    material.userData.jamosXRTopUtilityButton3DTextColor = '#000000';
    material.userData.jamosXRTopUtilityButtonControlId = id;
    material.userData.jamosXRTopUtilityBlackTextRenderQueueAuthority = 'PASS69.309 transparent-queue-opacity-one-above-active-tint';
    return material;
}
function hardenTopUtilityButton3DTextMaterial(id, root) {
    if (id !== 'accessibility' && id !== 'operatingInstructions')
        return 0;
    let hardened = 0;
    root.traverse((obj) => {
        const mesh = obj;
        if (!mesh.isMesh || !isTopUtilityButton3DTextMesh(mesh))
            return;
        const source = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        mesh.material = makeTopUtilityButtonBlackTextMaterial(id, source);
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.renderOrder = Math.max(mesh.renderOrder || 0, XR_TOP_CONTROL_TEXT_RENDER_ORDER);
        mesh.userData.jamosXRTopUtilityButton3DText = true;
        mesh.userData.jamosXRHoverGlowRole = 'text';
        mesh.userData.jamosXRTopUtilityButton3DTextColorAuthority = 'PASS69.167 black-label-layer-not-pill-material';
        mesh.userData.jamosXRTopUtilityButton3DTextColor = '#000000';
        mesh.userData.jamosXRTopUtilityButtonControlId = id;
        mesh.userData.jamosXRTopUtilityButtonControlId = id;
        hardened += 1;
    });
    root.userData.jamosXRTopUtilityButton3DTextHardenedBlackCount = hardened;
    root.userData.jamosXRTopUtilityButton3DTextColorAuthority = 'PASS69.167 black 3D text material override after asset-registry clone';
    return hardened;
}
function enforceTopUtilityButtonBlackTextAppearance(id, root, reason) {
    let enforced = 0;
    root.traverse((object) => {
        const mesh = object;
        if (!mesh.isMesh || mesh.userData.jamosXRTopUtilityActiveTintOverlay === true)
            return;
        const isText = isTopUtilityButton3DTextMesh(mesh)
            || mesh.userData.jamosXRHoverGlowRole === 'text'
            || mesh.userData.jamosXRUtilityButtonTextLabel === true;
        if (!isText)
            return;
        mesh.userData.jamosXRHoverGlowRole = 'text';
        mesh.userData.jamosXRTopUtilityButton3DText = true;
        mesh.userData.jamosXRTopUtilityButton3DTextColor = '#000000';
        mesh.userData.jamosXRTopUtilityButton3DTextColorAuthority = 'PASS69.206 persistent-black-core-independent-of-pill-and-glow-mode';
        mesh.userData.jamosXRTopUtilityButtonControlId = id;
        mesh.userData.jamosXRTopUtilityButtonBlackReassertReason = reason;
        mesh.renderOrder = Math.max(mesh.renderOrder || 0, XR_TOP_CONTROL_TEXT_RENDER_ORDER);
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of materials) {
            const mutable = material;
            mutable.color?.setHex(XR_TOP_CONTROL_3D_TEXT_BLACK);
            mutable.emissive?.setHex(XR_TOP_CONTROL_3D_TEXT_BLACK);
            if (typeof mutable.emissiveIntensity === 'number')
                mutable.emissiveIntensity = 0;
            if (typeof mutable.toneMapped === 'boolean')
                mutable.toneMapped = false;
            // PASS69.309: reassert the foreground render-queue contract on every
            // state transition. Opacity 1 keeps the text fully solid; transparent
            // true only selects the later transparent render pass so renderOrder 260
            // remains above the active tint (<=250) and below the hover shell.
            mutable.transparent = true;
            if (typeof mutable.opacity === 'number')
                mutable.opacity = 1;
            mutable.blending = THREE.NormalBlending;
            mutable.depthWrite = false;
            mutable.needsUpdate = true;
            mutable.userData.jamosXRTopUtilityPersistentBlackText = true;
            mutable.userData.jamosXRTopUtilityButtonControlId = id;
            mutable.userData.jamosXRTopUtilityPersistentBlackTextReason = reason;
            mutable.userData.jamosXRTopUtilityBlackTextRenderQueueAuthority = 'PASS69.309 transparent-queue-opacity-one-above-active-tint';
        }
        enforced += 1;
    });
    root.userData.jamosXRTopUtilityPersistentBlackTextCount = enforced;
    root.userData.jamosXRTopUtilityPersistentBlackTextReason = reason;
    return enforced;
}
function classifyTopUtilityButtonHoverRoles(root) {
    root.traverse((object) => {
        const mesh = object;
        if (!mesh.isMesh)
            return;
        mesh.userData.jamosXRHoverGlowRole = isTopUtilityButton3DTextMesh(mesh) ? 'text' : 'body';
        mesh.userData.jamosXRTopUtilityHoverRoleAuthority = 'PASS69.200-explicit-body-vs-black-text-no-texture-name-inference';
    });
}
function makeTopUtilityActiveTintMaterial(source, color) {
    const original = source;
    const material = new THREE.MeshBasicMaterial({
        color,
        map: original.map ?? null,
        alphaMap: original.alphaMap ?? null,
        alphaTest: Number(original.alphaTest ?? 0),
        vertexColors: original.vertexColors === true,
        transparent: true,
        opacity: 0.82,
        blending: THREE.NormalBlending,
        depthTest: source.depthTest !== false,
        depthWrite: false,
        side: source.side ?? THREE.FrontSide,
        fog: false,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
        premultipliedAlpha: original.premultipliedAlpha === true,
    });
    material.name = `JamOSXRTopUtilityActiveTint_${source.name || source.uuid}`;
    material.userData.jamosXRTopUtilityActiveTintMaterial = true;
    return material;
}
// PASS69.78: authored bottom navigation primitive-proxy textures.
// These are not UI fallbacks and they do not create a generated button band.
// The meshes below remain the actual raycast objects; the PNG material is used
// only when the XR Developer Panel "Prims" visibility toggle is enabled.
const XR_BOTTOM_PRIMITIVE_PROXY_TEXTURES = {
    back: { url: './assets/xr/primitives/bottom-navigation/button_back_proxy_visible_alpha_crop.png', contentAspect: 944 / 249 },
    switchGrid: { url: './assets/xr/primitives/bottom-navigation/switch_to_grid_button_proxy_visible_alpha_crop.png', contentAspect: 998 / 223 },
    switchRail: { url: './assets/xr/primitives/bottom-navigation/switch_to_rail_button_proxy_visible_alpha_crop.png', contentAspect: 971 / 243 },
    immersiveRail: { url: './assets/xr/primitives/bottom-navigation/immersive_rail_proxy_visible_alpha_crop.png', contentAspect: 769 / 757 },
    spatialRail: { url: './assets/xr/primitives/bottom-navigation/xr_spatial_rail_proxy_visible_alpha_crop.png', contentAspect: 1791 / 1670 },
};
const XR_BOTTOM_PRIMITIVE_PROXY_GROUP_ID = 'bottom-controls:primitive-proxies';
const XR_BOTTOM_PRIMITIVE_PROXY_TEXTURE_LOADER = new THREE.TextureLoader();
const XR_BOTTOM_PRIMITIVE_PROXY_DEBUG_MATERIALS = new Map();
function hasTexturedBottomPrimitiveProxy(id) {
    return !!XR_BOTTOM_PRIMITIVE_PROXY_TEXTURES[id];
}
function getTexturedBottomPrimitiveProxyDebugMaterial(id) {
    const profile = XR_BOTTOM_PRIMITIVE_PROXY_TEXTURES[id];
    if (!profile)
        return null;
    const cached = XR_BOTTOM_PRIMITIVE_PROXY_DEBUG_MATERIALS.get(id);
    if (cached)
        return cached;
    const texture = XR_BOTTOM_PRIMITIVE_PROXY_TEXTURE_LOADER.load(profile.url);
    texture.name = `XRPrimitiveProxyTexture_${id}`;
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
        alphaTest: 0.02,
        depthWrite: false,
        depthTest: true,
        depthFunc: THREE.LessEqualDepth,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
        colorWrite: true,
        toneMapped: false,
        side: THREE.DoubleSide,
    });
    material.name = `XRPrimitiveProxyTexturedDebug_${id}`;
    material.userData.jamosXRPrimitiveProxyDebugTexture = profile.url;
    material.userData.jamosXRPrimitiveProxyDebugTextureAuthority = 'xr-developer-panel-prims-toggle-visible-only';
    XR_BOTTOM_PRIMITIVE_PROXY_DEBUG_MATERIALS.set(id, material);
    return material;
}
function fitProxySizeToTextureContentAspect(id, size) {
    const profile = XR_BOTTOM_PRIMITIVE_PROXY_TEXTURES[id];
    if (!profile || !Number.isFinite(profile.contentAspect) || profile.contentAspect <= 0)
        return;
    if (!Number.isFinite(size.x) || !Number.isFinite(size.y) || size.x <= 0 || size.y <= 0)
        return;
    const current = size.x / Math.max(1e-6, size.y);
    if (current > profile.contentAspect)
        size.x = size.y * profile.contentAspect;
    else
        size.y = size.x / profile.contentAspect;
}
const XR_PREASSEMBLED_CONTROL_NODE_ALIASES = {
    accessibility: [
        'accessibility mode button parent',
        'AccessibilityMode_ClosedWatertightSilverBody',
        'AccessibilityMode_BakedFrontTexture_Decal',
    ],
    operatingInstructions: [
        'operating instructions button parent',
        'OperatingInstructions_ClosedWatertightSilverBody_NoBottomGap_V',
        'OperatingInstructions_BakedFrontTexture_Decal_NoBottomGap_V',
    ],
    switchGrid: [
        'switch to grid parent',
    ],
    switchRail: [
        'switch the rail parent',
        'switch to rail parent',
    ],
    immersiveRail: [
        'immersive cardrail buttonparent',
        'immersive cardrail button parent',
    ],
    spatialRail: [
        'spatial cardrail buttonnparent',
        'spatial cardrail button parent',
    ],
    back: [
        'back button parent',
        'Back button parent',
    ],
};
const XR_PRIMITIVE_PROXY_ANCHOR_NODE_ALIASES = {
    accessibility: [
        'AccessibilityMode_ClosedWatertightSilverBody',
        'AccessibilityMode_BakedFrontTexture_Decal',
    ],
    operatingInstructions: [
        'OperatingInstructions_ClosedWatertightSilverBody_NoBottomGap_V',
        'OperatingInstructions_BakedFrontTexture_Decal_NoBottomGap_V',
    ],
    switchGrid: [
        'SwitchToGrid_ClosedWatertightBody',
        'SwitchToGrid_BakedFrontTexture_Decal',
    ],
    switchRail: [
        'SwitchToRail_ClosedWatertightBody',
        'SwitchToRail_BakedFrontTexture_Decal',
    ],
    immersiveRail: [
        'OuterSelectorFrame_ThickCyanRail',
        'ImmersiveCardRail_ClosedWatertightBody',
    ],
    spatialRail: [
        'OuterSpatialSelectorFrame_ThickCyanRail',
        'SpatialCardRail_ClosedWatertightBody',
    ],
    back: [
        'BackButton_ClosedWatertightBody',
        'Back_Button_ClosedWatertightBody',
        'BackButton_BakedFrontTexture_Decal',
    ],
};
const XR_PREASSEMBLED_REFERENCE_NODE_ALIASES = {
    cardRailReference: ['immersive card rail clone'],
    spotlitControls: ['spotlit located controls'],
    mp3Player: ['MP3 player parent'],
    playlist: ['playlist parent'],
    miniPlaylist: ['mini playlist'],
    backButton: ['back button parent'],
};
const XR_PLAYLIST_HANDLE_UNDER_MP3_GAP_METERS = 0.035;
const XR_PREASSEMBLED_MEDIA_NODE_ALIASES = {
    transportControls: ['MP3TopControls_CorrectedCompactAudio_ROOT__TransportControls'],
    previous: [
        'MP3TopControls_CorrectedCompactAudio_ROOT__TransportControls__RewindButton__Actual3DControl__Triangle',
    ],
    pause: [
        'MP3TopControls_CorrectedCompactAudio_ROOT__TransportControls__PauseButton__ReusableBacking__00_ReusableBlueSquareTransportBacking_ROOT__BlueButtonBacking',
    ],
    play: [
        'MP3TopControls_CorrectedCompactAudio_ROOT__TransportControls__PlayButton__ReusableBacking__00_ReusableBlueSquareTransportBacking_ROOT__BlueButtonBacking',
    ],
    next: [
        'MP3TopControls_CorrectedCompactAudio_ROOT__TransportControls__ForwardButton_MirroredRight__ReusableBacking__00_ReusableBlueSquareTransportBacking_ROOT__BlueButtonBacking',
    ],
    audioToggle: [
        // PASS69.212: the complete compact-audio root is the interaction and
        // primitive-proxy bounds authority. The legacy first-letter alias produced
        // a tiny generated hit box and is retained only as a final compatibility
        // fallback for older authored layouts.
        'CompactAudioButton_BaselineAssembled_ROOT',
        'MP3TopControls_CorrectedCompactAudio_ROOT__CompactAudioButton__BaselineCompactAudio__06_CompactAudioButton_BaselineAssembled_ROOT__AudioText__Char_00_A',
    ],
    nowPlayingPanel: [
        'MP3TopControls_CorrectedCompactAudio_ROOT__NowPlayingPanel',
    ],
    playlistRowsRoot: ['MP3PlaylistRowsComponentized_ROOT'],
    playlistMagnificationOrigin: ['PlaylistMagnificationOrigin'],
    playlistViewportRoot: ['PlaylistViewportRoot'],
    playlistFixedPanelRoot: ['PlaylistFixedPanelRoot'],
    playlistScrollContentRoot: ['PlaylistScrollContentRoot'],
    playlistTitleLibraryRoot: ['PlaylistTitleLibraryRoot'],
    playlistHandle: ['MP3PlaylistHandleLineChevron_ROOT'],
};
function normalizeNodeName(name) {
    return String(name || '')
        .trim()
        .toLowerCase()
        .replace(/[_-]+/g, ' ')
        .replace(/\s+/g, ' ');
}
function findFirstNodeByAliases(root, aliases) {
    const exactAliases = new Set(aliases.map((name) => String(name)));
    let exactMatch = null;
    root.traverse((obj) => {
        if (exactMatch)
            return;
        if (exactAliases.has(obj.name))
            exactMatch = obj;
    });
    if (exactMatch)
        return exactMatch;
    const normalizedAliases = new Set(aliases.map(normalizeNodeName));
    let normalizedMatch = null;
    root.traverse((obj) => {
        if (normalizedMatch)
            return;
        if (normalizedAliases.has(normalizeNodeName(obj.name)))
            normalizedMatch = obj;
    });
    return normalizedMatch;
}
function findFirstMeshByAliases(root, aliases) {
    const exactAliases = new Set(aliases.map((name) => String(name)));
    let exactMatch = null;
    root.traverse((obj) => {
        if (exactMatch)
            return;
        const mesh = obj;
        if (!mesh.isMesh)
            return;
        if (exactAliases.has(obj.name)) {
            exactMatch = { anchor: mesh, alias: obj.name, policy: 'exact-authored-mesh-anchor' };
        }
    });
    if (exactMatch)
        return exactMatch;
    const normalizedAliases = new Set(aliases.map(normalizeNodeName));
    let normalizedMatch = null;
    root.traverse((obj) => {
        if (normalizedMatch)
            return;
        const mesh = obj;
        if (!mesh.isMesh)
            return;
        if (normalizedAliases.has(normalizeNodeName(obj.name))) {
            normalizedMatch = { anchor: mesh, alias: obj.name, policy: 'exact-authored-mesh-anchor' };
        }
    });
    return normalizedMatch;
}
function makeInvisibleXRHitProxy(id, size) {
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.001, size.x), Math.max(0.001, size.y), Math.max(0.001, size.z)), new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: false,
        colorWrite: false,
        toneMapped: false,
    }));
    proxy.name = id;
    proxy.visible = true;
    proxy.frustumCulled = false;
    proxy.renderOrder = 20000;
    proxy.userData.jamosHitProxy = true;
    proxy.userData.nonVisualInteractionProxy = true;
    proxy.userData.jamosXRInputActive = true;
    proxy.userData.ignoreXRRaycast = false;
    proxy.layers.set(XR_INTERACTION_LAYER);
    proxy.userData.jamosXRInvisibleMaterial = proxy.material;
    return proxy;
}
function disposeMeshIfPresent(obj) {
    const mesh = obj;
    if (!mesh.isMesh)
        return;
    try {
        mesh.geometry?.dispose?.();
    }
    catch { }
    const material = mesh.material;
    try {
        Array.isArray(material) ? material.forEach((m) => m.dispose()) : material?.dispose?.();
    }
    catch { }
}
function worldBoxToLocalBox(owner, worldBox) {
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
function meshGeometryBoxInOwnerSpace(mesh, owner) {
    const geometry = mesh.geometry;
    if (!geometry)
        return null;
    try {
        if (!geometry.boundingBox)
            geometry.computeBoundingBox();
    }
    catch { }
    const bbox = geometry.boundingBox?.clone() ?? null;
    if (!bbox || bbox.isEmpty())
        return null;
    mesh.updateWorldMatrix(true, false);
    owner.updateWorldMatrix(true, true);
    const localBox = new THREE.Box3();
    const corners = [
        new THREE.Vector3(bbox.min.x, bbox.min.y, bbox.min.z),
        new THREE.Vector3(bbox.min.x, bbox.min.y, bbox.max.z),
        new THREE.Vector3(bbox.min.x, bbox.max.y, bbox.min.z),
        new THREE.Vector3(bbox.min.x, bbox.max.y, bbox.max.z),
        new THREE.Vector3(bbox.max.x, bbox.min.y, bbox.min.z),
        new THREE.Vector3(bbox.max.x, bbox.min.y, bbox.max.z),
        new THREE.Vector3(bbox.max.x, bbox.max.y, bbox.min.z),
        new THREE.Vector3(bbox.max.x, bbox.max.y, bbox.max.z),
    ];
    for (const corner of corners)
        localBox.expandByPoint(owner.worldToLocal(mesh.localToWorld(corner)));
    return localBox.isEmpty() ? null : localBox;
}
function topUtilityRenderedBodyBoxInOwnerSpace(renderedRoot, owner) {
    const result = new THREE.Box3();
    let found = false;
    renderedRoot.traverse((object) => {
        const mesh = object;
        if (!mesh.isMesh || mesh.visible === false)
            return;
        if (mesh.userData.jamosXRHoverGlowRole !== 'body')
            return;
        if (mesh.userData.jamosXRTopUtilityActiveTintOverlay === true
            || mesh.userData.jamosXRHoverGlowShell === true
            || mesh.userData.jamosXRPrimitiveProxy === true
            || mesh.userData.ignoreXRRaycast === true)
            return;
        const box = meshGeometryBoxInOwnerSpace(mesh, owner);
        if (!box)
            return;
        result.union(box);
        found = true;
    });
    return found && !result.isEmpty() ? result : null;
}
function replaceExactHitProxyGeometry(proxy, size) {
    const safeSize = new THREE.Vector3(Math.max(0.001, Number(size.x) || 0), Math.max(0.001, Number(size.y) || 0), Math.max(0.001, Number(size.z) || 0));
    const previous = proxy.geometry;
    proxy.geometry = new THREE.BoxGeometry(safeSize.x, safeSize.y, safeSize.z);
    try {
        previous?.dispose?.();
    }
    catch { }
}
function setTexturedPrimitiveDebugVisualVisible(proxy, visible) {
    const data = proxy.userData ?? {};
    if (!data.jamosXRInvisibleMaterial && proxy.material)
        data.jamosXRInvisibleMaterial = proxy.material;
    proxy.material = data.jamosXRInvisibleMaterial ?? proxy.material;
    proxy.visible = true;
    proxy.userData.jamosXRDevMenuPrimitiveVisible = !!visible;
    const debugVisual = data.jamosXRPrimitiveProxyDebugVisual;
    if (debugVisual) {
        debugVisual.visible = !!visible;
        debugVisual.traverse((obj) => {
            obj.visible = !!visible;
            obj.frustumCulled = false;
            obj.userData.jamosXRInputActive = false;
            obj.userData.ignoreXRRaycast = true;
            const mesh = obj;
            if (mesh.isMesh) {
                const material = mesh.material;
                if (Array.isArray(material))
                    material.forEach((m) => { try {
                        m.needsUpdate = true;
                    }
                    catch { } });
                else
                    try {
                        material && (material.needsUpdate = true);
                    }
                    catch { }
            }
        });
    }
}
function primitiveNameForControl(id) {
    switch (id) {
        case 'back': return 'XRBottomControlPrimitive_Back';
        case 'switchGrid': return 'XRBottomControlPrimitive_SwitchToGrid';
        case 'switchRail': return 'XRBottomControlPrimitive_SwitchToRail';
        case 'immersiveRail': return 'XRBottomControlPrimitive_ImmersiveCardRail';
        case 'spatialRail': return 'XRBottomControlPrimitive_SpatialCardRail';
        case 'accessibility': return 'XRTopControlPrimitive_Accessibility';
        case 'operatingInstructions': return 'XRTopControlPrimitive_OperatingInstructions';
        default: return `XRControlPrimitive_${String(id)}`;
    }
}
function resolvePrimitiveProxyAnchor(id, visualNode) {
    return findFirstMeshByAliases(visualNode, XR_PRIMITIVE_PROXY_ANCHOR_NODE_ALIASES[id]);
}
function setProxyDebugMaterial(proxy, visible) {
    const data = proxy.userData ?? {};
    if (data.jamosXRPrimitiveProxyUsesAuthoredTexture) {
        setTexturedPrimitiveDebugVisualVisible(proxy, visible);
        return;
    }
    if (!data.jamosXRInvisibleMaterial)
        data.jamosXRInvisibleMaterial = proxy.material;
    if (!data.jamosXRDebugMaterial) {
        data.jamosXRDebugMaterial = new THREE.MeshBasicMaterial({
            color: 0x00eaff,
            transparent: true,
            opacity: 0.18,
            depthWrite: false,
            depthTest: false,
            colorWrite: true,
            wireframe: true,
            toneMapped: false,
            side: THREE.DoubleSide,
        });
    }
    proxy.material = visible ? data.jamosXRDebugMaterial : data.jamosXRInvisibleMaterial;
    proxy.visible = true;
    proxy.userData.jamosXRDevMenuPrimitiveVisible = !!visible;
}
function createHitProxyForAuthoredNode(id, visualNode, anchorMesh, semanticAction) {
    // Top utility controls keep the established invisible primitive interaction
    // proxies, but PASS69.400 realigns them once to the final new body footprint.
    // Bottom navigation controls use the authored
    // texture proxy system and are sized from their own resolved control root,
    // never from the shared bottom navigation band.
    const useTexturedBottomProxy = hasTexturedBottomPrimitiveProxy(id);
    const useIndependentTopUtilityProxy = id === 'accessibility' || id === 'operatingInstructions';
    // Top utility proxy ownership must not live under the authored mesh that is
    // hidden during async visual substitution. Keep it under the stable visual
    // root so raycast enrollment survives the replacement.
    const ownerForLocalProxy = useTexturedBottomProxy || useIndependentTopUtilityProxy ? visualNode : anchorMesh;
    let size = new THREE.Vector3(0.18, 0.08, 0.02);
    let center = new THREE.Vector3(0, 0, 0.002);
    let boundaryPolicy = 'pass69.72-exact-mesh-local-geometry-no-parent-band-no-offset-fallback';
    if (useTexturedBottomProxy) {
        const localBox = meshGeometryBoxInOwnerSpace(anchorMesh, ownerForLocalProxy);
        if (!localBox) {
            visualNode.userData.jamosXRPrimitiveProxyMissingReason = 'exact-authored-anchor-has-empty-geometry-bounds';
            return null;
        }
        size = localBox.getSize(new THREE.Vector3());
        center = localBox.getCenter(new THREE.Vector3());
        if (!Number.isFinite(size.x) || size.x <= 0)
            size.x = 0.18;
        if (!Number.isFinite(size.y) || size.y <= 0)
            size.y = 0.08;
        if (!Number.isFinite(size.z) || size.z <= 0)
            size.z = 0.02;
        // PASS69.102: the raycast object must be the individual authored mesh
        // footprint, not the whole bottom-control parent row and not the visible PNG
        // rectangle. The cropped PNG is a developer-only child visual; this hidden
        // box stays small, control-specific, and semantically distinct.
        size.x *= id === 'back' || id === 'switchGrid' || id === 'switchRail' ? 1.04 : 1.02;
        size.y *= id === 'back' || id === 'switchGrid' || id === 'switchRail' ? 1.08 : 1.04;
        fitProxySizeToTextureContentAspect(id, size);
        size.z = THREE.MathUtils.clamp(size.z * 0.70, 0.010, 0.09);
        center.z = localBox.max.z + Math.max(0.0015, size.z * 0.05) - size.z * 0.5;
        boundaryPolicy = 'pass69.102-exact-authored-mesh-hitbox-debug-png-separated-no-bottom-band';
    }
    else {
        anchorMesh.updateWorldMatrix(true, false);
        const geometry = anchorMesh.geometry;
        if (!geometry) {
            anchorMesh.userData.jamosXRPrimitiveProxyMissingReason = 'exact-authored-mesh-has-no-geometry';
            return null;
        }
        if (useIndependentTopUtilityProxy) {
            const ownerBox = meshGeometryBoxInOwnerSpace(anchorMesh, visualNode);
            if (ownerBox && !ownerBox.isEmpty()) {
                ownerBox.getSize(size);
                ownerBox.getCenter(center);
            }
        }
        else {
            try {
                if (!geometry.boundingBox)
                    geometry.computeBoundingBox();
            }
            catch { }
            const bbox = geometry.boundingBox?.clone() ?? null;
            if (bbox && !bbox.isEmpty()) {
                bbox.getSize(size);
                bbox.getCenter(center);
            }
        }
        if (!Number.isFinite(size.x) || size.x <= 0)
            size.x = 0.18;
        if (!Number.isFinite(size.y) || size.y <= 0)
            size.y = 0.08;
        if (!Number.isFinite(size.z) || size.z <= 0)
            size.z = 0.02;
        const controlMax = id === 'accessibility' || id === 'operatingInstructions'
            ? new THREE.Vector3(0.78, 0.30, 0.06)
            : new THREE.Vector3(0.56, 0.22, 0.045);
        if (useIndependentTopUtilityProxy) {
            // PASS69.202: exact authored/replacement pill footprint. Do not shrink or
            // float the proxy forward; it occupies the same local box as the button.
            size.x = THREE.MathUtils.clamp(size.x, 0.035, controlMax.x);
            size.y = THREE.MathUtils.clamp(size.y, 0.030, controlMax.y);
            size.z = THREE.MathUtils.clamp(size.z, 0.006, controlMax.z);
            boundaryPolicy = 'pass69.202-exact-rendered-button-local-box-stable-root-owned-no-shrink-no-forward-offset';
        }
        else {
            size.x = THREE.MathUtils.clamp(size.x * 0.96, 0.035, controlMax.x);
            size.y = THREE.MathUtils.clamp(size.y * 0.96, 0.030, controlMax.y);
            size.z = THREE.MathUtils.clamp(size.z, 0.006, controlMax.z);
            center.z += Math.max(0.002, size.z * 0.08);
        }
    }
    const proxy = makeInvisibleXRHitProxy(primitiveNameForControl(id), size);
    proxy.position.copy(center);
    proxy.quaternion.identity();
    proxy.scale.set(1, 1, 1);
    proxy.userData.jamosXRSemanticAction = semanticAction;
    proxy.userData.jamosXRPrimitiveProxy = true;
    proxy.userData.jamosXRPrimitiveProxyControlId = id;
    proxy.userData.jamosXRPrimitiveProxyName = proxy.name;
    proxy.userData.jamosXRDevMenuPrimitiveVisible = false;
    proxy.userData.jamosXRAuthoredControlId = id;
    proxy.userData.jamosXRVisualNodeName = visualNode.name;
    proxy.userData.jamosXRHitProxyBoundaryPolicy = boundaryPolicy;
    proxy.userData.jamosXRHitProxyConformsToControlId = id;
    proxy.userData.jamosXRPrimitiveProxyGroup = XR_BOTTOM_PRIMITIVE_PROXY_GROUP_ID;
    proxy.userData.jamosXRPrimitiveProxyAnchorName = anchorMesh.name;
    proxy.userData.jamosXRPrimitiveProxyAnchorIsMesh = true;
    proxy.userData.jamosXRPrimitiveProxyOwnerNodeName = ownerForLocalProxy.name;
    proxy.userData.jamosXRTopUtilityStableVisualRootOwner = useIndependentTopUtilityProxy;
    if (useIndependentTopUtilityProxy)
        proxy.userData.jamosXRTopUtilityStableOwnerAuthority = 'PASS69.400-top-layout-anchor-owned-proxy-survives-single-visual-pair-commit';
    proxy.userData.jamosXRPrimitiveProxyUsesAuthoredTexture = useTexturedBottomProxy;
    proxy.layers.set(XR_INTERACTION_LAYER);
    const texturedDebugMaterial = getTexturedBottomPrimitiveProxyDebugMaterial(id);
    if (texturedDebugMaterial) {
        const debugVisual = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.001, size.x), Math.max(0.001, size.y)), texturedDebugMaterial);
        debugVisual.name = `${primitiveNameForControl(id)}_VisibleRGBADeveloperOnly`;
        debugVisual.position.set(0, 0, Math.max(0.002, size.z * 0.52));
        debugVisual.visible = false;
        debugVisual.frustumCulled = false;
        debugVisual.renderOrder = 21000;
        debugVisual.userData.jamosXRPrimitiveProxyDebugVisual = true;
        debugVisual.userData.jamosXRPrimitiveProxyDebugVisualForControlId = id;
        debugVisual.userData.jamosXRPrimitiveProxyDebugVisualAuthority = 'PASS69.102-dev-prims-only-non-raycast-rgba-png-child';
        debugVisual.userData.jamosXRInputActive = false;
        debugVisual.userData.ignoreXRRaycast = true;
        proxy.add(debugVisual);
        proxy.userData.jamosXRDebugMaterial = texturedDebugMaterial;
        proxy.userData.jamosXRPrimitiveProxyDebugVisual = debugVisual;
        proxy.userData.jamosXRPrimitiveProxyTextureUrl = XR_BOTTOM_PRIMITIVE_PROXY_TEXTURES[id]?.url ?? null;
        proxy.userData.jamosXRPrimitiveProxyVisibilityAuthority = 'XR Developer Panel Prims toggle controls child PNG only';
        proxy.userData.jamosXRPrimitiveProxyDebugVisualKind = 'cropped-authored-rgba-png-texture-child-not-raycast-surface';
    }
    setProxyDebugMaterial(proxy, false);
    ownerForLocalProxy.add(proxy);
    return proxy;
}
function makeResolvedReferences() {
    return {
        cardRailReference: null,
        spotlitControls: null,
        mp3Player: null,
        playlist: null,
        miniPlaylist: null,
        backButton: null,
    };
}
// IMMERSIVE XR MESH COUNTERPART REPLACEMENT RULE:
// The preassembled authored layout is consumed as a temporary placement mesh map.
// PASS69.294 keeps the corrected authored `spotlit located controls` parent intact
// as the collective rotation pivot. The temporary import root is destroyed only
// after that complete authored control composition is extracted.
export class XRStaticControlSurfacePresenter {
    root = new THREE.Group();
    actions;
    substitutedControlVisuals = new Set();
    substitutedControlVisualRoots = new Map();
    substitutionLoadGeneration = 0;
    layoutMode = 'rail';
    layoutInstance = null;
    topLayoutInstance = null;
    mainLayoutInstance = null;
    topRuntimeRoot = null;
    mainRuntimeRoot = null;
    cardWindowRuntimeRoot = null;
    modeControlsAnchor = null;
    modeControlsSpatialRetirementRoot = null;
    modeControlsFloorPivotRoot = null;
    modeControlsContentRoot = null;
    modeControlsAuthoredCenterPivotCaptured = false;
    modeControlsFloorPoseBinding = null;
    modeControlsAuthoredPlacementPosition = null;
    modeControlsAuthoredPivotQuaternion = null;
    modeControlsAuthoredCenterInMainRuntimeRoot = null;
    modeControlsSpotlightPoseController;
    spatialPresenterRetirementController;
    audioRuntimeRoot = null;
    playlistRuntimeRoot = null;
    accessibilityRuntimeRoot = null;
    operatingInstructionsRuntimeRoot = null;
    utilityButtonLabels = {};
    utilityButtonLabelRoots = {};
    utilityControlActiveState = {
        accessibility: false,
        operatingInstructions: false,
    };
    utilityControlActiveTintMeshes = {
        accessibility: [],
        operatingInstructions: [],
    };
    unsubscribeGlowMode;
    importRootsHidden = false;
    extractedNodeNames = [];
    loadingPromise = null;
    loaded = false;
    failed = false;
    failureReason = null;
    frontStageScale = DEFAULT_FRONT_STAGE_SCALE;
    pendingAnchorPose = null;
    pendingAnchorPoses = {};
    lastFloorSafetyLift = 0;
    lastExplicitVisibilityResyncReason = 'never';
    lastExplicitVisibilityResyncAt = 0;
    requestedRootVisible = false;
    stageAnchorsBound = false;
    stageAnchorBindingGuard = new XRStaticStageAnchorBindingGuard();
    lastStageAnchorPlacementChanged = false;
    lastStageAnchorBindingReason = 'never';
    referenceNodes = makeResolvedReferences();
    resolvedControls;
    backControlAvailable = false;
    backControlTemplateNode = null;
    activeBackControlClone = null;
    activeBackControlSectionId = null;
    pendingBackControlSectionId = null;
    lastBackControlLifecycleReason = 'never';
    playlistHandleAlignmentReport = {
        applied: false,
        reason: 'not-aligned',
        gapMeters: XR_PLAYLIST_HANDLE_UNDER_MP3_GAP_METERS,
        worldDeltaY: 0,
        mp3BottomY: null,
        handleTopY: null,
        finalHandleTopY: null,
    };
    constructor(parent, actions = {}) {
        this.actions = actions;
        this.root.name = 'XRStaticControlSurfacePresenterRoot';
        this.root.visible = false;
        this.root.userData.jamosXRSemanticRole = 'layout-control';
        this.root.userData.jamosXRVisualOwner = 'XRStaticControlSurfacePresenter';
        this.root.userData.jamosXRMeshCounterpartReplacement = true;
        this.root.userData.jamosXRPlacementAuthority = 'xr-front-stage-split-preassembled-root';
        this.root.userData.jamosXRUsesPerControlAnchors = true;
        this.root.userData.jamosXRUsesCameraFacing = false;
        this.root.userData.jamosXRUsesHeadTracking = false;
        parent.add(this.root);
        this.resolvedControls = {
            accessibility: this.makeUnresolvedControl('accessibility'),
            operatingInstructions: this.makeUnresolvedControl('operatingInstructions'),
            switchGrid: this.makeUnresolvedControl('switchGrid'),
            switchRail: this.makeUnresolvedControl('switchRail'),
            immersiveRail: this.makeUnresolvedControl('immersiveRail'),
            spatialRail: this.makeUnresolvedControl('spatialRail'),
            back: this.makeUnresolvedControl('back'),
        };
        this.modeControlsSpotlightPoseController = new XRModeControlsSpotlightPoseController({
            getAnimationFrameSource: () => this.actions.getAnimationFrameSource?.() ?? null,
            onPoseChanged: (placementRoot, pivotRoot, snapshot) => {
                placementRoot.userData.jamosXRModeControlsSpotlightPoseSnapshot = snapshot;
                placementRoot.userData.jamosXRModeControlsSpotlightPoseState = snapshot.state;
                placementRoot.userData.jamosXRModeControlsSpotlightPoseMotion = snapshot.motion;
                pivotRoot.userData.jamosXRModeControlsSpotlightPoseSnapshot = snapshot;
                placementRoot.userData.jamosXRModeControlsInteractionMatricesRefreshed = snapshot.interactionMatricesRefreshed;
                notifyXRInteractionTargetStateChanged(placementRoot, `mode-controls-spotlight-pose:${snapshot.state}:${snapshot.motion}`);
            },
            onSnapshot: (snapshot) => {
                this.root.userData.jamosXRModeControlsSpotlightPoseSnapshot = snapshot;
                this.root.userData.jamosXRModeControlsSpotlightPosePolicy = 'event-driven-shared-parent-finite-transition-zero-idle-polling';
            },
        });
        this.spatialPresenterRetirementController = new XRSpatialPresenterRetirementController({
            durationMs: 420,
            getAnimationFrameSource: () => this.actions.getAnimationFrameSource?.() ?? null,
            onSnapshot: (snapshot) => {
                this.root.userData.jamosXRSpatialBottomControlRetirementSnapshot = snapshot;
                this.root.userData.jamosXRSpatialBottomControlRetirementPolicy = 'PASS69.430-original-3d-meshes-hit-proxies-and-dev-pngs-stay-coupled-below-floor';
            },
        });
        this.unsubscribeGlowMode = defaultXR3DGlowModeAuthority.subscribe((snapshot) => {
            this.reassertTopUtilityBlackText(`glow-mode:${snapshot.overallEnabled ? 'on' : 'off'}:${snapshot.reason}`);
        }, false);
    }
    setActions(actions) {
        this.actions = actions || {};
    }
    acceptSpotlightScaleSnapshot(snapshot) {
        return this.modeControlsSpotlightPoseController.acceptScaleSnapshot(snapshot);
    }
    acceptLayoutPresentationSnapshot(snapshot) {
        return this.modeControlsSpotlightPoseController.acceptLayoutSnapshot(snapshot);
    }
    getModeControlsSpotlightPoseSnapshot() {
        return this.modeControlsSpotlightPoseController.getSnapshot();
    }
    setGatewayModeControlsSuppressed(suppressed, reason = 'gateway-stage-mode-controls') {
        return this.modeControlsSpotlightPoseController.setGatewaySuppressed(!!suppressed, reason);
    }
    getModeControlsSpotlightPoseReport() {
        const anchor = this.modeControlsAnchor;
        const bottomControlIds = new Set([
            'switchGrid',
            'switchRail',
            'immersiveRail',
            'spatialRail',
            'back',
        ]);
        const proxies = [];
        anchor?.traverse((object) => {
            const controlId = String(object.userData?.jamosXRPrimitiveProxyControlId ?? '');
            if (!object.userData?.jamosXRPrimitiveProxy || !bottomControlIds.has(controlId))
                return;
            const pngChildren = object.children.filter((child) => child.userData?.jamosXRPrimitiveProxyDebugVisual === true);
            let cursor = object;
            let descendantOfSpotlitControls = false;
            while (cursor) {
                descendantOfSpotlitControls = descendantOfSpotlitControls || cursor === this.modeControlsFloorPivotRoot;
                cursor = cursor.parent;
            }
            proxies.push({
                name: object.name,
                controlId,
                parentName: object.parent?.name ?? null,
                descendantOfSpotlitControls,
                hasVisiblePngChild: pngChildren.length > 0,
                pngChildNames: pngChildren.map((child) => child.name),
            });
        });
        return {
            snapshot: this.modeControlsSpotlightPoseController.getSnapshot(),
            collectiveParent: anchor?.name ?? null,
            collectiveParentBound: !!anchor,
            placementRoot: this.modeControlsAnchor?.name ?? null,
            floorPivotRoot: this.modeControlsFloorPivotRoot?.name ?? null,
            contentRoot: this.modeControlsContentRoot?.name ?? null,
            pivotNormalizedInCode: false,
            authoredCenterPivotCaptured: this.modeControlsAuthoredCenterPivotCaptured,
            authoredCenterPivotActive: this.modeControlsAuthoredCenterPivotCaptured && this.modeControlsFloorPivotRoot?.name === 'spotlit located controls',
            runtimeOriginOffsetApplied: false,
            bottomPrimitiveProxyCount: proxies.length,
            bottomPrimitiveProxies: proxies,
            proxyParentingPolicy: 'all-3d-controls-hit-proxies-and-developer-png-remain-permanent-descendants-of-authored-spotlit-located-controls-center-pivot',
            interactionMatrixRefreshPolicy: 'finite-transition-write-then-placement-root-updateWorldMatrix-before-interaction-notification',
            authoredBindingCenter: this.modeControlsAuthoredCenterInMainRuntimeRoot?.toArray() ?? null,
            floorPoseBinding: this.modeControlsFloorPoseBinding ? {
                authoredPlacement: this.modeControlsFloorPoseBinding.authoredPlacementPosition.toArray(),
                floorPlacement: this.modeControlsFloorPoseBinding.floorPlacementPosition.toArray(),
                shortDescentMeters: this.modeControlsFloorPoseBinding.shortDescentMeters,
                floorTiltDegrees: this.modeControlsFloorPoseBinding.floorTiltDegrees,
                floorWorldY: this.modeControlsFloorPoseBinding.floorWorldY,
                floorClearanceMeters: this.modeControlsFloorPoseBinding.floorClearanceMeters,
                resolvedFloorMinimumWorldY: this.modeControlsFloorPoseBinding.resolvedFloorMinimumWorldY,
                requestedDescentMeters: this.modeControlsFloorPoseBinding.requestedDescentMeters,
                resolvedDescentMeters: this.modeControlsFloorPoseBinding.resolvedDescentMeters,
                requiredSafetyLiftMeters: this.modeControlsFloorPoseBinding.requiredSafetyLiftMeters,
                appliedSafetyLiftMeters: this.modeControlsFloorPoseBinding.appliedSafetyLiftMeters,
                floorPoseValid: this.modeControlsFloorPoseBinding.floorPoseValid,
                fallbackToAuthoredPose: this.modeControlsFloorPoseBinding.fallbackToAuthoredPose,
            } : null,
        };
    }
    setTopUtilityControlActiveStates(state, reason = 'top-utility-active-state') {
        for (const id of ['accessibility', 'operatingInstructions']) {
            if (state[id] == null)
                continue;
            const next = state[id] === true;
            if (this.utilityControlActiveState[id] === next)
                continue;
            this.utilityControlActiveState[id] = next;
            this.applyTopUtilityControlVisualState(id, reason);
        }
    }
    getTopUtilityControlActiveState(id) {
        return this.utilityControlActiveState[id] === true;
    }
    async preload() {
        await this.ensureLayoutLoaded();
    }
    setVisible(visible, reason = 'control-visibility') {
        this.requestedRootVisible = !!visible;
        this.applyRootVisibility(reason);
        this.applyLayoutModeVisibility(reason);
    }
    applyRootVisibility(reason = 'root-visibility-authority') {
        const canShow = this.requestedRootVisible && this.loaded && this.stageAnchorsBound && !this.failed;
        this.root.visible = canShow;
        if (this.layoutInstance)
            this.layoutInstance.visible = canShow;
        sharedJamOSXRAssetRegistry.setDormancy(this.root, canShow ? 'visible-idle' : this.loaded ? 'loaded-hidden' : 'unloaded', reason);
        this.root.userData.jamosXRPreplacementVisibilityGate = 'loaded-and-stage-anchors-bound-before-visible';
        this.root.userData.jamosXRStageAnchorsBoundBeforeVisible = this.stageAnchorsBound;
    }
    setLayoutMode(mode) {
        this.layoutMode = mode === 'grid' ? 'grid' : 'rail';
        this.applyLayoutModeVisibility('layout-mode');
    }
    setBackControlAvailable(available, reason = 'route-back-availability', sectionId = 'section') {
        // PASS69.88: preserve the legacy external API, but route it through the
        // navigation-owned Back lifecycle. Home/no-back destroys the section-scoped
        // Back instance; non-Home section entry installs a fresh clone from the
        // cached authored source so mesh, proxy, visibility, and interaction cannot
        // drift apart through stale global toggles.
        if (available)
            this.installSectionBackButton(sectionId, reason);
        else
            this.destroySectionBackButton(reason);
    }
    installSectionBackButton(sectionId = 'section', reason = 'section-entry-back-button') {
        const normalizedSection = String(sectionId || 'section').toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || 'section';
        this.backControlAvailable = true;
        this.pendingBackControlSectionId = normalizedSection;
        this.lastBackControlLifecycleReason = reason;
        this.root.userData.jamosXRBackButtonLifecycleAuthority = 'pass69.88-navigation-owned-section-entry-clone';
        this.root.userData.jamosXRBackButtonLifecycleReason = reason;
        this.root.userData.jamosXRBackButtonSectionId = normalizedSection;
        this.root.userData.jamosXRBackControlAvailability = 'available-section-scoped-clone';
        this.root.userData.jamosXRBackControlAvailabilityReason = reason;
        if (!this.loaded) {
            this.applyLayoutModeVisibility(reason + ':pending-layout-load');
            return;
        }
        const control = this.resolvedControls.back;
        const template = this.backControlTemplateNode ?? control.visualNode;
        if (!template) {
            control.missing = true;
            this.applyLayoutModeVisibility(reason + ':missing-template');
            return;
        }
        this.backControlTemplateNode = template;
        template.visible = false;
        template.userData.jamosXRBackButtonTemplate = true;
        template.userData.jamosXRBackButtonTemplateVisibility = 'hidden-template-never-interactive';
        if (this.activeBackControlClone && this.activeBackControlSectionId === normalizedSection) {
            control.visualNode = this.activeBackControlClone;
            control.resolvedNodeName = this.activeBackControlClone.name;
            control.missing = false;
            // PASS69.452: reasserting the same section must self-heal the
            // interaction half too. A rare lifecycle race could leave the
            // visible clone alive after its proxy was detached/retired.
            if (!control.hitProxy || !control.hitProxy.parent) {
                this.disposeHitProxyMesh(control.hitProxy);
                control.hitProxy = null;
                sharedXRAuthoredMeshCounterpartRegistry.bindRoot(XR_CONTROL_COUNTERPART_KEYS.back, this.activeBackControlClone, 'authored');
                this.attachHitProxyForResolvedControl(control, reason + ':existing-section-clone-proxy-repair');
            }
            this.applyLayoutModeVisibility(reason + ':existing-section-clone');
            return;
        }
        this.destroyActiveBackButtonInstance(reason + ':replace-existing-instance');
        const parent = template.parent
            ?? this.modeControlsContentRoot
            ?? this.modeControlsFloorPivotRoot
            ?? this.modeControlsAnchor
            ?? this.mainRuntimeRoot
            ?? this.root;
        const clone = template.clone(true);
        clone.name = `XRSectionBackButtonMesh_${normalizedSection}`;
        clone.visible = true;
        clone.userData.jamosXRAuthoredControlId = 'back';
        clone.userData.jamosXRSemanticAction = XR_CONTROL_SEMANTIC_ACTIONS.back;
        clone.userData.jamosXRBackButtonInstance = true;
        clone.userData.jamosXRBackButtonSectionId = normalizedSection;
        clone.userData.jamosXRBackButtonLifecycleAuthority = 'pass69.88-section-entry-clone-from-cached-authored-template';
        clone.userData.jamosXRBackButtonLifecycleReason = reason;
        parent.add(clone);
        this.activeBackControlClone = clone;
        this.activeBackControlSectionId = normalizedSection;
        control.visualNode = clone;
        control.resolvedNodeName = clone.name;
        control.missing = false;
        control.hitProxy = null;
        sharedXRAuthoredMeshCounterpartRegistry.bindRoot(XR_CONTROL_COUNTERPART_KEYS.back, clone, 'authored');
        this.attachHitProxyForResolvedControl(control, reason + ':section-back-proxy');
        this.applyLayoutModeVisibility(reason + ':installed-section-back');
    }
    destroySectionBackButton(reason = 'return-home-back-button-destroy') {
        this.backControlAvailable = false;
        this.pendingBackControlSectionId = null;
        this.lastBackControlLifecycleReason = reason;
        this.root.userData.jamosXRBackButtonLifecycleAuthority = 'pass69.88-navigation-owned-section-entry-clone';
        this.root.userData.jamosXRBackButtonLifecycleReason = reason;
        this.root.userData.jamosXRBackButtonSectionId = null;
        this.root.userData.jamosXRBackControlAvailability = 'hidden-home-destroyed';
        this.root.userData.jamosXRBackControlAvailabilityReason = reason;
        this.destroyActiveBackButtonInstance(reason);
        const control = this.resolvedControls.back;
        if (this.backControlTemplateNode) {
            this.backControlTemplateNode.visible = false;
            control.visualNode = this.backControlTemplateNode;
            control.resolvedNodeName = this.backControlTemplateNode.name;
            control.missing = false;
        }
        sharedXRAuthoredMeshCounterpartRegistry.setVisible(XR_CONTROL_COUNTERPART_KEYS.back, false, 'pass69.88-home-no-back');
        this.applyLayoutModeVisibility(reason + ':destroyed-section-back');
    }
    bindToStageAnchors(resolve, layoutMode, reason = 'bind-to-stage-anchors') {
        this.layoutMode = layoutMode === 'grid' ? 'grid' : 'rail';
        const captureAnchor = (slot, ...names) => {
            const anchor = names.map((name) => resolve(name)).find(Boolean) ?? null;
            if (!anchor)
                return;
            anchor.updateWorldMatrix(true, false);
            const pose = {
                position: anchor.getWorldPosition(new THREE.Vector3()),
                quaternion: anchor.getWorldQuaternion(new THREE.Quaternion()),
                sourceName: anchor.name || names[0] || slot,
            };
            this.pendingAnchorPoses[slot] = pose;
            if (slot === 'main')
                this.pendingAnchorPose = pose;
        };
        // Split authored stage ownership: top utility/media collections keep their
        // own semantic anchors. Layout mode changes only button visibility; they do
        // not participate in the placement signature below.
        captureAnchor('main', 'BottomNavigationAnchor', 'GridRailSwitchButtonAnchor');
        captureAnchor('audio', 'AudioPlayerAnchor');
        captureAnchor('playlist', 'PlaylistAnchor');
        captureAnchor('accessibility', 'AccessibilityButtonAnchor');
        captureAnchor('operatingInstructions', 'OperatingInstructionsButtonAnchor');
        const poseSnapshot = Object.fromEntries(Object.entries(this.pendingAnchorPoses).flatMap(([slot, pose]) => pose ? [[slot, {
                    sourceName: pose.sourceName,
                    position: pose.position.toArray(),
                    quaternion: pose.quaternion.toArray(),
                }]] : []));
        const evaluation = this.stageAnchorBindingGuard.evaluate(poseSnapshot, reason);
        this.lastStageAnchorPlacementChanged = evaluation.placementChanged;
        this.lastStageAnchorBindingReason = reason;
        this.stageAnchorsBound = !!(this.pendingAnchorPoses.main || this.pendingAnchorPoses.audio);
        if (evaluation.placementChanged) {
            this.bindLayoutRootToPendingAnchor();
        }
        else {
            this.root.userData.jamosXRStageAnchorPlacementRebindSkipped = true;
            this.root.userData.jamosXRStageAnchorPlacementRebindSkipReason = `${reason}:layout-or-visibility-only`;
        }
        this.root.userData.jamosXRGridLayoutPlacementIsolation = 'grid-mode-visibility-only-no-audio-or-playlist-anchor-rebind';
        this.applyRootVisibility('stage-anchors-bound-preplaced');
        this.applyLayoutModeVisibility(reason);
    }
    resyncAuthoredControlVisibility(context = {}) {
        const reason = context.reason || 'explicit-resync';
        this.lastExplicitVisibilityResyncReason = reason;
        this.lastExplicitVisibilityResyncAt = (() => { try {
            return performance.now();
        }
        catch {
            return Date.now();
        } })();
        this.applyLayoutModeVisibility(reason);
    }
    getInteractiveRoots() {
        if (!this.root.visible || !this.loaded || this.failed)
            return [];
        return Object.values(this.resolvedControls)
            .filter((control) => !!control.hitProxy && control.hitProxy.userData.jamosXRInputActive !== false && control.hitProxy.userData.ignoreXRRaycast !== true && control.visibleWhen())
            .map((control) => control.hitProxy);
    }
    getLayoutInstance() {
        return this.layoutInstance;
    }
    getResolvedReferenceNode(id) {
        return this.referenceNodes[id] ?? null;
    }
    findNodeByAliases(aliases) {
        return this.layoutInstance ? findFirstNodeByAliases(this.layoutInstance, aliases) : null;
    }
    setReferenceNodeVisible(id, visible, reason = 'reference-visibility') {
        const node = this.referenceNodes[id] ?? null;
        if (!node)
            return;
        node.visible = !!visible;
        node.userData.jamosXRReferenceVisibilityReason = reason;
    }
    getPreassembledMediaNodes() {
        const playlist = this.referenceNodes.playlist ?? null;
        const fixedRowsRoot = this.findNodeByAliases(XR_PREASSEMBLED_MEDIA_NODE_ALIASES.playlistRowsRoot);
        const playlistMagnificationOrigin = this.findNodeByAliases(XR_PREASSEMBLED_MEDIA_NODE_ALIASES.playlistMagnificationOrigin);
        const playlistViewportRoot = this.findNodeByAliases(XR_PREASSEMBLED_MEDIA_NODE_ALIASES.playlistViewportRoot);
        const playlistFixedPanelRoot = this.findNodeByAliases(XR_PREASSEMBLED_MEDIA_NODE_ALIASES.playlistFixedPanelRoot);
        const playlistScrollContentRoot = this.findNodeByAliases(XR_PREASSEMBLED_MEDIA_NODE_ALIASES.playlistScrollContentRoot);
        const playlistTitleLibraryRoot = this.findNodeByAliases(XR_PREASSEMBLED_MEDIA_NODE_ALIASES.playlistTitleLibraryRoot);
        const roleOf = (node) => String(node?.userData?.jamosXRRole ?? '');
        const physicalIndexOf = (node) => {
            const explicit = Number(node.userData?.jamosXRPhysicalSlotIndex);
            const match = String(node.name || '').match(/PlaylistSlot_(\d+)/i);
            return Number.isFinite(explicit) ? explicit : Number(match?.[1] ?? Number.MAX_SAFE_INTEGER);
        };
        const findSlotChild = (slot, role, fallback) => {
            let resolved = null;
            slot.traverse((obj) => {
                if (resolved || obj === slot)
                    return;
                const nodeRole = roleOf(obj);
                if (nodeRole === role || fallback.test(String(obj.name || '')))
                    resolved = obj;
            });
            return resolved;
        };
        // Spatial Playlist physical ownership is exactly the seven direct slot
        // roots. Descendants intentionally reuse the PlaylistSlot_XX prefix and
        // must never be promoted into independent rows/proxies.
        const playlistSlots = [];
        const isPlaylistSlotRoot = (obj) => roleOf(obj) === 'playlist-slot'
            || /^PlaylistSlot_\d+(?:_Buffer)?$/i.test(String(obj.name || ''));
        for (const obj of playlistScrollContentRoot?.children ?? []) {
            if (isPlaylistSlotRoot(obj))
                playlistSlots.push(obj);
        }
        playlistSlots.sort((a, b) => physicalIndexOf(a) - physicalIndexOf(b));
        const playlistRows = playlistSlots
            .map((slot) => findSlotChild(slot, 'playlist-slot-row', /RowsGroup__Row(?!.*Divider)/i))
            .filter((node) => !!node);
        const playlistDividers = playlistSlots
            .map((slot) => findSlotChild(slot, 'playlist-slot-divider', /RowsGroup__Divider/i))
            .filter((node) => !!node);
        const playlistTitleMounts = playlistSlots
            .map((slot) => findSlotChild(slot, 'playlist-title-mount', /PlaylistTitleMount/i))
            .filter((node) => !!node);
        const playlistActiveStateAnchors = playlistSlots
            .map((slot) => findSlotChild(slot, 'playlist-active-state-anchor', /PlaylistActiveStateAnchor/i))
            .filter((node) => !!node);
        const playlistInteractionAnchors = playlistSlots
            .map((slot) => findSlotChild(slot, 'playlist-interaction-anchor', /PlaylistInteractionAnchor/i))
            .filter((node) => !!node);
        const playlistAuthoredTitles = [];
        playlist?.traverse((obj) => {
            const trackIndex = Number(obj.userData?.jamosXRTrackIndex);
            if (Number.isInteger(trackIndex) && /^Playlist_Song_\d+_/i.test(String(obj.name || '')))
                playlistAuthoredTitles.push(obj);
        });
        playlistAuthoredTitles.sort((a, b) => Number(a.userData.jamosXRTrackIndex) - Number(b.userData.jamosXRTrackIndex));
        const play = this.findNodeByAliases(XR_PREASSEMBLED_MEDIA_NODE_ALIASES.play);
        const pause = this.findNodeByAliases(XR_PREASSEMBLED_MEDIA_NODE_ALIASES.pause);
        const playlistRevealRoot = playlistViewportRoot ?? fixedRowsRoot;
        return {
            mp3Player: this.referenceNodes.mp3Player ?? null,
            transportControls: this.findNodeByAliases(XR_PREASSEMBLED_MEDIA_NODE_ALIASES.transportControls),
            previous: this.findNodeByAliases(XR_PREASSEMBLED_MEDIA_NODE_ALIASES.previous),
            play,
            pause,
            playPause: pause ?? play,
            next: this.findNodeByAliases(XR_PREASSEMBLED_MEDIA_NODE_ALIASES.next),
            audioToggle: this.findNodeByAliases(XR_PREASSEMBLED_MEDIA_NODE_ALIASES.audioToggle),
            nowPlayingPanel: this.findNodeByAliases(XR_PREASSEMBLED_MEDIA_NODE_ALIASES.nowPlayingPanel),
            playlist,
            playlistRowsRoot: fixedRowsRoot,
            playlistRowsComponentRoot: fixedRowsRoot,
            playlistRevealRoot,
            playlistMagnificationOrigin,
            playlistViewportRoot,
            playlistFixedPanelRoot,
            playlistScrollContentRoot,
            playlistTitleLibraryRoot,
            playlistHandle: this.findNodeByAliases(XR_PREASSEMBLED_MEDIA_NODE_ALIASES.playlistHandle),
            miniPlaylist: this.referenceNodes.miniPlaylist ?? null,
            playlistSlots,
            playlistRows,
            playlistDividers,
            playlistTitleMounts,
            playlistActiveStateAnchors,
            playlistInteractionAnchors,
            playlistAuthoredTitles,
        };
    }
    getAuthoredRailReference() {
        const node = this.referenceNodes.cardRailReference ?? null;
        if (!node) {
            return {
                cardRailReference: null,
                sourceAssetId: XR_STATIC_LAYOUT_MAIN_ASSET_ID,
                visible: false,
                worldBox: null,
                worldSize: null,
            };
        }
        node.updateWorldMatrix(true, true);
        const box = new THREE.Box3().setFromObject(node);
        const size = box.isEmpty() ? null : box.getSize(new THREE.Vector3());
        return {
            cardRailReference: node,
            sourceAssetId: XR_STATIC_LAYOUT_MAIN_ASSET_ID,
            visible: node.visible,
            worldBox: box.isEmpty() ? null : box,
            worldSize: size,
        };
    }
    getReplacementReportEntries() {
        return Object.values(this.resolvedControls).map((control) => ({
            controlId: control.id,
            owner: 'XRStaticControlSurfacePresenter',
            meshAssetId: XR_CONTROL_SOURCE_ASSET_IDS[control.id],
            meshVisualActive: !!control.visualNode?.visible && this.root.visible,
            hitProxyActive: !!control.hitProxy?.visible && this.root.visible,
            semanticAction: control.semanticAction,
            resolvedNodeName: control.resolvedNodeName,
            missing: control.missing,
            placementAuthority: control.id === 'accessibility' || control.id === 'operatingInstructions'
                ? 'PASS69.445-PASS69.309-fitted-authored-button-visual-under-existing-layout-anchor'
                : 'authored-textured-bottom-primitive-proxy-local-control-root-no-band',
            sourceAssetId: XR_CONTROL_SOURCE_ASSET_IDS[control.id],
            oldTextureVisualActive: false,
            oldCanvasVisualActive: false,
            oldSvgPlaneActive: false,
            oldPngPlaneActive: false,
            oldSpriteAtlasActive: false,
            oldGeneratedRootActive: false,
            oldInteractiveRootActive: false,
            replacementStatus: this.loaded && !control.missing
                ? (control.id === 'accessibility' || control.id === 'operatingInstructions'
                    ? (this.substitutedControlVisualRoots.has(control.id) ? 'PASS69.309-dedicated-authored-button-substitution-active' : 'PASS69.309-dedicated-authored-button-substitution-pending')
                    : (hasTexturedBottomPrimitiveProxy(control.id) ? 'mesh-map-extracted-authored-textured-primitive-proxy' : 'mesh-map-extracted-independent-control'))
                : this.failed ? 'mesh-map-load-failed-no-fallback' : 'mesh-map-pending',
            topUtilityVisualAssetId: XR_CONTROL_VISUAL_SUBSTITUTION_ASSET[control.id] ?? null,
            topUtilityVisualRoot: this.substitutedControlVisualRoots.get(control.id)?.name ?? null,
        }));
    }
    getReport() {
        return {
            visible: this.root.visible,
            role: 'independent-authored-xr-front-stage-static-bottom-control-layout',
            sourceAssetId: XR_STATIC_LAYOUT_SPLIT_ID,
            sourceAssetIds: [XR_STATIC_LAYOUT_TOP_ASSET_ID, XR_STATIC_LAYOUT_MAIN_ASSET_ID],
            usingPreassembledLayout: false,
            usingPreassembledLayoutAsTemporaryMeshMap: true,
            temporaryMeshMapDestroyed: this.importRootsHidden,
            usingSplitPreassembledLayout: !!this.topLayoutInstance && !!this.mainLayoutInstance,
            usingRuntimeExtractedCollections: !!this.topRuntimeRoot && !!this.mainRuntimeRoot && !!this.modeControlsAnchor,
            importRootsHiddenAfterExtraction: this.importRootsHidden,
            extractedNodeNames: this.extractedNodeNames.slice(),
            cardWindowRuntimeRoot: this.cardWindowRuntimeRoot?.name ?? null,
            modeControlsAnchor: this.modeControlsAnchor?.name ?? null,
            controlsShareCardPresenterTransform: !!(this.modeControlsAnchor && this.cardWindowRuntimeRoot && this.modeControlsAnchor.parent === this.cardWindowRuntimeRoot),
            topLayoutUsesIndependentAnchors: true,
            mediaUsesSpotlightAnchor: false,
            topUtilityButtonsExtractedFromHiddenImportRoot: true,
            topLayoutLoaded: !!this.topLayoutInstance,
            mainLayoutLoaded: !!this.mainLayoutInstance,
            placementAuthority: 'xr-front-stage-runtime-extracted-authored-collections-split-anchors',
            perControlAnchorPlacementActive: true,
            stageAnchorsBoundBeforeVisible: this.stageAnchorsBound,
            stageAnchorPlacementChangedOnLastSync: this.lastStageAnchorPlacementChanged,
            lastStageAnchorBindingReason: this.lastStageAnchorBindingReason,
            stageAnchorBindingGuard: this.stageAnchorBindingGuard.getReport(),
            gridModePlacementPolicy: 'ImmersiveCardRailXR-only-static-media-and-playlist-anchors-unchanged',
            gridModeMovesMediaChrome: false,
            gridModeMovesPlaylistBody: false,
            visibilityGate: 'hide-until-loaded-and-stage-anchors-bound',
            legacyIndividualButtonPrimaryPathActive: false,
            bottomControlFallbacksAllowed: false,
            legacyTextureNavRetired: true,
            layoutMode: this.layoutMode,
            layoutLoaded: this.loaded,
            layoutFailed: this.failed,
            failureReason: this.failureReason,
            frontStageScale: this.frontStageScale,
            lastFloorSafetyLift: this.lastFloorSafetyLift,
            lastExplicitVisibilityResyncReason: this.lastExplicitVisibilityResyncReason,
            lastExplicitVisibilityResyncAt: this.lastExplicitVisibilityResyncAt || null,
            backButtonLifecycle: {
                available: this.backControlAvailable,
                activeSectionId: this.activeBackControlSectionId,
                pendingSectionId: this.pendingBackControlSectionId,
                hasTemplate: !!this.backControlTemplateNode,
                hasActiveClone: !!this.activeBackControlClone,
                activeCloneName: this.activeBackControlClone?.name ?? null,
                lastReason: this.lastBackControlLifecycleReason,
                authority: 'pass69.88-navigation-owned-section-entry-clone-mesh-proxy-lockstep',
            },
            switchGridVisible: !!this.resolvedControls.switchGrid?.visualNode?.visible,
            switchRailVisible: !!this.resolvedControls.switchRail?.visualNode?.visible,
            topUtilityControlState: {
                accessibility: { active: this.utilityControlActiveState.accessibility, activeColor: '#ff8a00', tintMeshCount: this.utilityControlActiveTintMeshes.accessibility.length },
                operatingInstructions: { active: this.utilityControlActiveState.operatingInstructions, activeColor: '#4fb6ff', tintMeshCount: this.utilityControlActiveTintMeshes.operatingInstructions.length },
                hoverTextCore: '#000000',
                hoverTextHalo: '#4a4a4a',
                colorAuthority: 'PASS69.445 authoritative PASS69.309 persistent active-tint overlay',
                proxyAuthority: 'PASS69.202 replacement-pill-exact-local-geometry-box',
            },
            pendingAnchorSource: this.pendingAnchorPose?.sourceName ?? null,
            pendingAnchorSources: Object.fromEntries(Object.entries(this.pendingAnchorPoses).map(([slot, pose]) => [slot, pose?.sourceName ?? null])),
            independentRuntimeRoots: {
                audio: this.audioRuntimeRoot?.name ?? null,
                playlist: this.playlistRuntimeRoot?.name ?? null,
                accessibility: this.accessibilityRuntimeRoot?.name ?? null,
                operatingInstructions: this.operatingInstructionsRuntimeRoot?.name ?? null,
                main: this.modeControlsAnchor?.name ?? null,
            },
            rootPosition: this.root.position.toArray(),
            interactiveRoots: this.getInteractiveRoots().map((root) => root.name),
            resolvedReferences: {
                cardRailReference: this.referenceNodes.cardRailReference?.name ?? null,
                spotlitControls: this.referenceNodes.spotlitControls?.name ?? null,
                mp3Player: this.referenceNodes.mp3Player?.name ?? null,
                playlist: this.referenceNodes.playlist?.name ?? null,
                miniPlaylist: this.referenceNodes.miniPlaylist?.name ?? null,
                backButton: this.referenceNodes.backButton?.name ?? null,
            },
            controls: Object.fromEntries(Object.entries(this.resolvedControls).map(([id, control]) => [
                id,
                {
                    semanticAction: control.semanticAction,
                    resolvedNodeName: control.resolvedNodeName,
                    missing: control.missing,
                    visualVisible: !!control.visualNode?.visible,
                    hitProxyVisible: !!control.hitProxy?.visible,
                    placementAuthority: control.id === 'accessibility' || control.id === 'operatingInstructions' ? 'PASS69.445-PASS69.309-fitted-authored-button-visual-under-existing-layout-anchor' : 'authored-textured-bottom-primitive-proxy-local-control-root-no-band',
                    oldTextureVisualActive: false,
                    oldCanvasVisualActive: false,
                    oldSvgPlaneActive: false,
                    oldPngPlaneActive: false,
                    oldSpriteAtlasActive: false,
                    oldGeneratedRootActive: false,
                    oldInteractiveRootActive: false,
                },
            ])),
            mediaIntegration: (() => {
                const nodes = this.getPreassembledMediaNodes();
                return {
                    usingPreassembledMediaNodes: !!nodes.mp3Player,
                    mp3Player: nodes.mp3Player?.name ?? null,
                    transportControls: nodes.transportControls?.name ?? null,
                    previous: nodes.previous?.name ?? null,
                    play: nodes.play?.name ?? null,
                    pause: nodes.pause?.name ?? null,
                    next: nodes.next?.name ?? null,
                    audioToggle: nodes.audioToggle?.name ?? null,
                    nowPlayingPanel: nodes.nowPlayingPanel?.name ?? null,
                    playlist: nodes.playlist?.name ?? null,
                    miniPlaylist: nodes.miniPlaylist?.name ?? null,
                    playlistHandle: nodes.playlistHandle?.name ?? null,
                    playlistHandleAlignment: { ...this.playlistHandleAlignmentReport },
                    playlistRowsResolvedCount: nodes.playlistRows.length,
                    visualOwner: 'xr-top-layout-preassembled',
                    logicOwner: 'XRControlsMediaRuntime',
                    topLayoutAssetId: XR_STATIC_LAYOUT_TOP_ASSET_ID,
                };
            })(),
            railReference: (() => {
                const ref = this.getAuthoredRailReference();
                return {
                    sourceAssetId: ref.sourceAssetId,
                    cardRailReference: ref.cardRailReference?.name ?? null,
                    visible: ref.visible,
                    worldSize: ref.worldSize ? ref.worldSize.toArray() : null,
                    role: 'ImmersiveCardRailXR calibration/template/reference',
                };
            })(),
            replacementReport: this.getReplacementReportEntries(),
        };
    }
    dispose() {
        this.unsubscribeGlowMode?.();
        this.modeControlsSpotlightPoseController.dispose('static-control-surface-dispose');
        this.spatialPresenterRetirementController.dispose();
        this.substitutionLoadGeneration += 1;
        for (const id of ['accessibility', 'operatingInstructions']) {
            for (const overlay of this.utilityControlActiveTintMeshes[id]) {
                overlay.parent?.remove(overlay);
                const materials = Array.isArray(overlay.material) ? overlay.material : [overlay.material];
                for (const material of materials)
                    material.dispose();
            }
            this.utilityControlActiveTintMeshes[id] = [];
        }
        for (const instance of this.substitutedControlVisualRoots.values()) {
            instance.parent?.remove(instance);
            sharedJamOSXRAssetRegistry.releaseInstance(instance);
        }
        this.substitutedControlVisualRoots.clear();
        this.substitutedControlVisuals.clear();
        for (const control of Object.values(this.resolvedControls)) {
            if (control.hitProxy)
                detachXRInteractionTarget(control.hitProxy);
            sharedXRAuthoredMeshCounterpartRegistry.bindRoot(XR_CONTROL_COUNTERPART_KEYS[control.id], null, this.failed ? 'fallback' : 'none');
        }
        if (this.root.parent)
            this.root.parent.remove(this.root);
        this.root.clear();
        this.layoutInstance = null;
        this.topLayoutInstance = null;
        this.mainLayoutInstance = null;
        this.topRuntimeRoot = null;
        this.mainRuntimeRoot = null;
        this.cardWindowRuntimeRoot = null;
        this.modeControlsAnchor = null;
        this.modeControlsSpatialRetirementRoot = null;
        this.modeControlsFloorPivotRoot = null;
        this.modeControlsContentRoot = null;
        this.modeControlsAuthoredCenterPivotCaptured = false;
        this.modeControlsFloorPoseBinding = null;
        this.modeControlsAuthoredPlacementPosition = null;
        this.modeControlsAuthoredPivotQuaternion = null;
        this.modeControlsAuthoredCenterInMainRuntimeRoot = null;
        this.audioRuntimeRoot = null;
        this.playlistRuntimeRoot = null;
        this.accessibilityRuntimeRoot = null;
        this.operatingInstructionsRuntimeRoot = null;
        this.importRootsHidden = false;
        this.extractedNodeNames.length = 0;
        this.loaded = false;
    }
    makeUnresolvedControl(id) {
        return {
            id,
            semanticAction: XR_CONTROL_SEMANTIC_ACTIONS[id],
            visualNode: null,
            hitProxy: null,
            activate: () => this.activateControl(id),
            visibleWhen: () => this.isControlVisibleForState(id),
            resolvedNodeName: null,
            missing: true,
        };
    }
    async ensureLayoutLoaded() {
        if (this.loaded)
            return true;
        if (this.failed)
            return false;
        if (this.loadingPromise)
            return this.loadingPromise;
        this.loadingPromise = this.loadPreassembledLayout().finally(() => {
            this.loadingPromise = null;
        });
        return this.loadingPromise;
    }
    async loadPreassembledLayout() {
        const [topPrototype, mainPrototype] = await Promise.all([
            sharedJamOSXRAssetRegistry.ensure(XR_STATIC_LAYOUT_TOP_ASSET_ID),
            sharedJamOSXRAssetRegistry.ensure(XR_STATIC_LAYOUT_MAIN_ASSET_ID),
        ]);
        if (!topPrototype || !mainPrototype) {
            this.failed = true;
            this.failureReason = `${XR_STATIC_LAYOUT_TOP_ASSET_ID}/${XR_STATIC_LAYOUT_MAIN_ASSET_ID} failed to load`;
            this.root.visible = false;
            return false;
        }
        const topLayout = sharedJamOSXRAssetRegistry.createInstance(XR_STATIC_LAYOUT_TOP_ASSET_ID, {
            name: 'XRPreassembledTopLayout_Instance',
            renderOrder: 201,
        });
        const mainLayout = sharedJamOSXRAssetRegistry.createInstance(XR_STATIC_LAYOUT_MAIN_ASSET_ID, {
            name: 'XRPreassembledMainLayout_Instance',
            renderOrder: 201,
        });
        if (!topLayout || !mainLayout) {
            this.failed = true;
            this.failureReason = `${XR_STATIC_LAYOUT_TOP_ASSET_ID}/${XR_STATIC_LAYOUT_MAIN_ASSET_ID} instance creation failed`;
            this.root.visible = false;
            return false;
        }
        const layout = new THREE.Group();
        layout.name = 'XRPreassembledFrontStageLayout_Instance';
        layout.visible = true;
        layout.userData.jamosXRPlacementAuthority = 'authored-split-preassembled-layout-import-then-extract';
        layout.userData.jamosXRUsesPerControlAnchors = true;
        layout.userData.jamosXRVisualOwner = 'XRStaticControlSurfacePresenter';
        layout.userData.jamosXRSemanticRole = 'split-front-stage-layout-runtime-wrapper';
        layout.userData.jamosXRTopLayoutAssetId = XR_STATIC_LAYOUT_TOP_ASSET_ID;
        layout.userData.jamosXRMainLayoutAssetId = XR_STATIC_LAYOUT_MAIN_ASSET_ID;
        layout.userData.jamosXRClonePolicy = 'temporary-mesh-map-consumed-and-destroyed-after-independent-control-extraction';
        const topRuntimeRoot = new THREE.Group();
        topRuntimeRoot.name = 'XRTopLayoutRuntimeRoot';
        topRuntimeRoot.userData.jamosXRRuntimeAuthority = 'top-layout-independent-runtime-root';
        topRuntimeRoot.userData.jamosXRSourceAssetId = XR_STATIC_LAYOUT_TOP_ASSET_ID;
        const mainRuntimeRoot = new THREE.Group();
        mainRuntimeRoot.name = 'XRMainLayoutRuntimeRoot';
        mainRuntimeRoot.userData.jamosXRRuntimeAuthority = 'main-layout-independent-runtime-root';
        mainRuntimeRoot.userData.jamosXRSourceAssetId = XR_STATIC_LAYOUT_MAIN_ASSET_ID;
        const cardWindowRuntimeRoot = new THREE.Group();
        cardWindowRuntimeRoot.name = 'XRCardWindowCloneSourceRoot';
        cardWindowRuntimeRoot.userData.jamosXRRuntimeAuthority = 'card-window-clone-source-only';
        cardWindowRuntimeRoot.userData.jamosXRCanBeClonedForCards = true;
        const modeControlsSpatialRetirementRoot = new THREE.Group();
        modeControlsSpatialRetirementRoot.name = 'XRModeControlsSpatialRetirementRoot';
        modeControlsSpatialRetirementRoot.userData.jamosXRRuntimeAuthority = 'PASS69.430-spatial-presenter-retirement-carrier';
        modeControlsSpatialRetirementRoot.userData.jamosXRRetainsOriginalMeshesAndPrimitiveProxies = true;
        modeControlsSpatialRetirementRoot.userData.jamosXRUsesAlphaVisibilityForRetirement = false;
        const modeControlsAnchor = new THREE.Group();
        modeControlsAnchor.name = 'XRModeLayoutControlsAnchor';
        modeControlsAnchor.userData.jamosXRRuntimeAuthority = 'static-spotlight-position-controls-placement-root';
        modeControlsAnchor.userData.jamosXRMustNotBeParentedToCard = true;
        modeControlsAnchor.userData.jamosXRMustNotClonePerCard = true;
        modeControlsAnchor.userData.jamosXRModeControlsPivotAuthority = 'authored-spotlit-located-controls-parent-origin';
        modeControlsAnchor.userData.jamosXRModeControlsRuntimeOriginOffsets = false;
        const audioRuntimeRoot = new THREE.Group();
        audioRuntimeRoot.name = 'XRAudioPlayerIndependentAnchorRoot';
        audioRuntimeRoot.userData.jamosXRRuntimeAuthority = 'audio-player-independent-anchor-root';
        audioRuntimeRoot.userData.jamosXRAnchorSlot = 'AudioPlayerAnchor';
        const playlistRuntimeRoot = new THREE.Group();
        playlistRuntimeRoot.name = 'XRPlaylistIndependentAnchorRoot';
        playlistRuntimeRoot.userData.jamosXRRuntimeAuthority = 'playlist-independent-anchor-root';
        playlistRuntimeRoot.userData.jamosXRAnchorSlot = 'PlaylistAnchor';
        const accessibilityRuntimeRoot = new THREE.Group();
        accessibilityRuntimeRoot.name = 'XRAccessibilityButtonIndependentAnchorRoot';
        accessibilityRuntimeRoot.userData.jamosXRRuntimeAuthority = 'accessibility-button-independent-anchor-root';
        accessibilityRuntimeRoot.userData.jamosXRAnchorSlot = 'AccessibilityButtonAnchor';
        const operatingInstructionsRuntimeRoot = new THREE.Group();
        operatingInstructionsRuntimeRoot.name = 'XROperatingInstructionsButtonIndependentAnchorRoot';
        operatingInstructionsRuntimeRoot.userData.jamosXRRuntimeAuthority = 'operating-instructions-button-independent-anchor-root';
        operatingInstructionsRuntimeRoot.userData.jamosXRAnchorSlot = 'OperatingInstructionsButtonAnchor';
        topRuntimeRoot.add(audioRuntimeRoot, playlistRuntimeRoot, accessibilityRuntimeRoot, operatingInstructionsRuntimeRoot);
        modeControlsSpatialRetirementRoot.add(modeControlsAnchor);
        mainRuntimeRoot.add(cardWindowRuntimeRoot, modeControlsSpatialRetirementRoot);
        layout.add(topRuntimeRoot, mainRuntimeRoot);
        topLayout.visible = true;
        mainLayout.visible = true;
        topLayout.userData.jamosXRPlacementAuthority = 'temporary-import-root-top';
        mainLayout.userData.jamosXRPlacementAuthority = 'temporary-import-root-main';
        topLayout.userData.jamosXRImportOnly = true;
        mainLayout.userData.jamosXRImportOnly = true;
        topLayout.userData.jamosXRDoNotNormalizeIndependently = true;
        mainLayout.userData.jamosXRDoNotNormalizeIndependently = true;
        mainLayout.userData.jamosXRSpotlitControlsClonePolicy = 'extract-complete-authored-centered-spotlit-controls-parent';
        mainLayout.userData.jamosXRCardRailReferenceClonePolicy = 'extract-to-card-window-clone-source';
        layout.add(topLayout);
        layout.add(mainLayout);
        this.layoutInstance = layout;
        this.topLayoutInstance = topRuntimeRoot;
        this.mainLayoutInstance = mainRuntimeRoot;
        this.topRuntimeRoot = topRuntimeRoot;
        this.mainRuntimeRoot = mainRuntimeRoot;
        this.cardWindowRuntimeRoot = cardWindowRuntimeRoot;
        this.modeControlsAnchor = modeControlsAnchor;
        this.modeControlsSpatialRetirementRoot = modeControlsSpatialRetirementRoot;
        this.modeControlsFloorPivotRoot = null;
        this.modeControlsContentRoot = null;
        this.audioRuntimeRoot = audioRuntimeRoot;
        this.playlistRuntimeRoot = playlistRuntimeRoot;
        this.accessibilityRuntimeRoot = accessibilityRuntimeRoot;
        this.operatingInstructionsRuntimeRoot = operatingInstructionsRuntimeRoot;
        this.root.add(layout);
        this.extractAuthoredCollectionsFromImportRoots(topLayout, mainLayout);
        this.resolveAuthoredReferenceNodes();
        this.resolveAuthoredControlNodes();
        this.attachHitProxiesToResolvedNodes();
        this.captureModeControlsAuthoredCenterPivot('preassembled-authored-center-pivot-ready');
        this.captureModeControlsAuthoredBindingCenter();
        modeControlsAnchor.userData.jamosXRModeControlsPrimitiveProxyCohort = this.getModeControlsSpotlightPoseReport();
        this.loaded = true;
        this.failed = false;
        this.failureReason = null;
        if (this.pendingBackControlSectionId && this.backControlAvailable) {
            this.installSectionBackButton(this.pendingBackControlSectionId, 'layout-loaded-pending-section-back');
        }
        this.bindLayoutRootToPendingAnchor();
        this.applyRootVisibility('split-layout-loaded-preplaced');
        this.applyLayoutModeVisibility('split-layout-loaded');
        sharedJamOSXRAssetRegistry.setDormancy(this.root, this.root.visible ? 'visible-idle' : 'loaded-hidden', 'split-layout-loaded');
        return true;
    }
    extractAuthoredCollectionsFromImportRoots(topImportRoot, mainImportRoot) {
        this.extractedNodeNames.length = 0;
        const attachPreservingWorld = (node, parent, role) => {
            if (!node)
                return null;
            node.updateWorldMatrix(true, true);
            parent.attach(node);
            node.visible = true;
            node.userData.jamosXRRuntimeExtracted = true;
            node.userData.jamosXRRuntimeExtractionRole = role;
            node.userData.jamosXRRuntimeParent = parent.name;
            this.extractedNodeNames.push(`${role}:${node.name}`);
            return node;
        };
        const topMap = [
            ['mp3Player', findFirstNodeByAliases(topImportRoot, XR_PREASSEMBLED_REFERENCE_NODE_ALIASES.mp3Player), this.audioRuntimeRoot ?? this.topRuntimeRoot ?? this.root, 'mp3-player-independent-anchor'],
            ['playlist', findFirstNodeByAliases(topImportRoot, XR_PREASSEMBLED_REFERENCE_NODE_ALIASES.playlist), this.playlistRuntimeRoot ?? this.topRuntimeRoot ?? this.root, 'playlist-independent-anchor'],
            ['miniPlaylist', findFirstNodeByAliases(topImportRoot, XR_PREASSEMBLED_REFERENCE_NODE_ALIASES.miniPlaylist), this.playlistRuntimeRoot ?? this.topRuntimeRoot ?? this.root, 'mini-playlist-independent-anchor'],
        ];
        for (const [id, node, parent, role] of topMap)
            this.referenceNodes[id] = attachPreservingWorld(node, parent, role);
        // PASS 69.38.28: these top utility controls used to remain under the
        // temporary top import root, which is hidden immediately below. That made
        // the controls resolve and report visible while an ancestor stayed hidden.
        // Extract each utility button into its own live runtime root and bind it
        // to its own semantic anchor instead of the spotlight/mode-control anchor.
        const topControlMap = [
            ['accessibility', findFirstNodeByAliases(topImportRoot, XR_PREASSEMBLED_CONTROL_NODE_ALIASES.accessibility), this.accessibilityRuntimeRoot ?? this.topRuntimeRoot ?? this.root, 'accessibility-button-independent-anchor'],
            ['operatingInstructions', findFirstNodeByAliases(topImportRoot, XR_PREASSEMBLED_CONTROL_NODE_ALIASES.operatingInstructions), this.operatingInstructionsRuntimeRoot ?? this.topRuntimeRoot ?? this.root, 'operating-instructions-button-independent-anchor'],
        ];
        for (const [, node, parent, role] of topControlMap)
            attachPreservingWorld(node, parent, role);
        // Playlist rows and handle may be authored as siblings instead of children
        // of `playlist parent`. If so, extract them too; if they were descendants
        // of the playlist parent, this safely resolves to null after the parent was
        // moved and no duplicate extraction occurs.
        attachPreservingWorld(findFirstNodeByAliases(topImportRoot, XR_PREASSEMBLED_MEDIA_NODE_ALIASES.playlistRowsRoot), this.playlistRuntimeRoot ?? this.topRuntimeRoot ?? this.root, 'playlist-rows-independent-anchor');
        attachPreservingWorld(findFirstNodeByAliases(topImportRoot, XR_PREASSEMBLED_MEDIA_NODE_ALIASES.playlistHandle), this.playlistRuntimeRoot ?? this.topRuntimeRoot ?? this.root, 'playlist-handle-independent-anchor');
        const cardRailReference = findFirstNodeByAliases(mainImportRoot, XR_PREASSEMBLED_REFERENCE_NODE_ALIASES.cardRailReference);
        if (cardRailReference) {
            cardRailReference.userData.jamosXRLayoutLocatorOnly = true;
            cardRailReference.userData.jamosXRRemovedFromRuntime = 'pass69.70-layout-clone-removal';
            cardRailReference.parent?.remove(cardRailReference);
            cardRailReference.traverse((obj) => disposeMeshIfPresent(obj));
            this.extractedNodeNames.push(`layout-locator-destroyed:${cardRailReference.name}`);
        }
        const spotlitControlsMap = findFirstNodeByAliases(mainImportRoot, XR_PREASSEMBLED_REFERENCE_NODE_ALIASES.spotlitControls);
        const authoredModeControlsPivot = attachPreservingWorld(spotlitControlsMap, this.modeControlsAnchor ?? this.mainRuntimeRoot ?? this.root, 'authored-centered-spotlit-bottom-controls-pivot');
        if (authoredModeControlsPivot) {
            authoredModeControlsPivot.userData.jamosXRMeshMapConsumedAsCompleteBottomControlsComposition = true;
            authoredModeControlsPivot.userData.jamosXRRuntimeAuthority = 'corrected-authored-center-pivot-root';
            authoredModeControlsPivot.userData.jamosXRModeControlsPivotPolicy = 'use-authored-spotlit-located-controls-origin-directly';
            authoredModeControlsPivot.userData.jamosXRModeControlsRuntimeOriginOffsetApplied = false;
            this.modeControlsFloorPivotRoot = authoredModeControlsPivot;
            this.modeControlsContentRoot = authoredModeControlsPivot;
            this.extractedNodeNames.push(`authored-center-pivot:${authoredModeControlsPivot.name}`);
        }
        this.referenceNodes.cardRailReference = null;
        this.referenceNodes.spotlitControls = authoredModeControlsPivot ?? this.modeControlsAnchor ?? null;
        this.referenceNodes.backButton = findFirstNodeByAliases(authoredModeControlsPivot ?? this.modeControlsAnchor ?? this.layoutInstance ?? mainImportRoot, XR_PREASSEMBLED_REFERENCE_NODE_ALIASES.backButton);
        topImportRoot.parent?.remove(topImportRoot);
        mainImportRoot.parent?.remove(mainImportRoot);
        topImportRoot.traverse((obj) => disposeMeshIfPresent(obj));
        mainImportRoot.traverse((obj) => disposeMeshIfPresent(obj));
        topImportRoot.userData.jamosXRImportRootDestroyedAfterExtraction = true;
        mainImportRoot.userData.jamosXRImportRootDestroyedAfterExtraction = true;
        this.importRootsHidden = true;
    }
    resolveAuthoredReferenceNodes() {
        if (!this.layoutInstance)
            return;
        for (const id of Object.keys(XR_PREASSEMBLED_REFERENCE_NODE_ALIASES)) {
            if (!this.referenceNodes[id]) {
                this.referenceNodes[id] = findFirstNodeByAliases(this.layoutInstance, XR_PREASSEMBLED_REFERENCE_NODE_ALIASES[id]);
            }
        }
    }
    resolveAuthoredControlNodes() {
        if (!this.layoutInstance)
            return;
        for (const id of Object.keys(XR_PREASSEMBLED_CONTROL_NODE_ALIASES)) {
            const visualNode = findFirstNodeByAliases(this.layoutInstance, XR_PREASSEMBLED_CONTROL_NODE_ALIASES[id]);
            const control = this.resolvedControls[id];
            control.visualNode = visualNode;
            control.resolvedNodeName = visualNode?.name ?? null;
            control.missing = !visualNode;
            if (visualNode) {
                visualNode.userData.jamosXRSemanticAction = control.semanticAction;
                visualNode.userData.jamosXRAuthoredControlId = id;
                visualNode.userData.jamosXRPlacementAuthority = 'authored-split-preassembled-layout-node';
                visualNode.userData.jamosXRSourceAssetId = XR_CONTROL_SOURCE_ASSET_IDS[id];
                visualNode.userData.jamosXRUsesPerControlAnchors = false;
                if (id === 'accessibility' || id === 'operatingInstructions' || id === 'switchGrid' || id === 'switchRail' || id === 'immersiveRail' || id === 'spatialRail' || id === 'back') {
                    visualNode.userData.jamosXRStaticControlExactParentResolved = true;
                    visualNode.userData.jamosXRStaticBottomControlExactParentResolved = true; // compatibility for existing tooling
                }
                if (id === 'back') {
                    this.backControlTemplateNode = visualNode;
                    visualNode.visible = false;
                    visualNode.userData.jamosXRBackButtonTemplate = true;
                    visualNode.userData.jamosXRBackButtonTemplateVisibility = 'hidden-template-never-interactive';
                }
                sharedXRAuthoredMeshCounterpartRegistry.bindRoot(XR_CONTROL_COUNTERPART_KEYS[id], visualNode, 'authored');
                if (id === 'accessibility' || id === 'operatingInstructions')
                    classifyTopUtilityButtonHoverRoles(visualNode);
                const substitutionAssetId = XR_CONTROL_VISUAL_SUBSTITUTION_ASSET[id];
                if (substitutionAssetId)
                    this.substituteControlVisual(id, visualNode, substitutionAssetId);
            }
            else {
                sharedXRAuthoredMeshCounterpartRegistry.setFallbackActive(XR_CONTROL_COUNTERPART_KEYS[id], false);
            }
        }
    }
    // Swap the rendered visual of a resolved control to an authored 3D-text button
    // GLB while keeping the resolved layout node (placement, anchor, hit proxy). The
    // new button is fitted to the authored node's footprint and centered on it, so it
    // occupies the same on-screen position/size the layout button did — only now with
    // its label text. Async load: the old mesh is hidden first; on load failure it is
    // restored so the control never disappears.
    substituteControlVisual(id, visualNode, assetId) {
        if (this.substitutedControlVisuals.has(id))
            return;
        this.substitutedControlVisuals.add(id);
        const generation = this.substitutionLoadGeneration;
        visualNode.updateWorldMatrix(true, true);
        const worldBox = new THREE.Box3().setFromObject(visualNode);
        if (worldBox.isEmpty() || !Number.isFinite(worldBox.min.x)) {
            this.substitutedControlVisuals.delete(id);
            return;
        }
        const localBox = worldBoxToLocalBox(visualNode, worldBox);
        const targetSize = localBox.getSize(new THREE.Vector3());
        const targetCenter = localBox.getCenter(new THREE.Vector3());
        const hiddenOriginals = [];
        visualNode.traverse((object) => {
            const mesh = object;
            if (!mesh.isMesh || !object.visible)
                return;
            object.visible = false;
            object.userData.jamosXRAuthoredVisualReplacedByTextButton = id;
            hiddenOriginals.push(object);
        });
        void sharedJamOSXRAssetRegistry.ensure(assetId).then(() => {
            if (generation !== this.substitutionLoadGeneration || !visualNode.parent)
                return;
            const instance = sharedJamOSXRAssetRegistry.createInstance(assetId, {
                name: `XRControlTextButtonVisual_${id}`,
            });
            if (!instance) {
                for (const object of hiddenOriginals)
                    object.visible = true;
                this.substitutedControlVisuals.delete(id);
                return;
            }
            instance.visible = true;
            instance.position.set(0, 0, 0);
            instance.quaternion.identity();
            instance.scale.set(1, 1, 1);
            instance.updateWorldMatrix(true, true);
            const box = new THREE.Box3().setFromObject(instance);
            const size = box.getSize(new THREE.Vector3());
            const fit = Math.min(targetSize.x / Math.max(1e-4, size.x), targetSize.y / Math.max(1e-4, size.y));
            if (Number.isFinite(fit) && fit > 0)
                instance.scale.setScalar(fit);
            instance.updateWorldMatrix(true, true);
            const fitBox = new THREE.Box3().setFromObject(instance);
            const fitCenter = fitBox.getCenter(new THREE.Vector3());
            instance.position.set(targetCenter.x - fitCenter.x, targetCenter.y - fitCenter.y, targetCenter.z - fitCenter.z + 0.004);
            const blackTextMeshCount = hardenTopUtilityButton3DTextMaterial(id, instance);
            classifyTopUtilityButtonHoverRoles(instance);
            if (id === 'accessibility' || id === 'operatingInstructions') {
                enforceTopUtilityButtonBlackTextAppearance(id, instance, `authored-substitution:${id}`);
            }
            instance.userData.jamosXRControlVisualSubstitution = id;
            instance.userData.jamosXRControlVisualSubstitutionAssetId = assetId;
            instance.userData.jamosXRControlVisualSubstitutionAuthority = 'asset-registry-central-unlit-fitted-to-resolved-node-footprint';
            instance.userData.jamosXRTopControlAlphaPolicy = 'binary-cutout-depth-writing-no-alpha-blend';
            instance.userData.jamosXRTopUtilityButton3DTextBlackMaterialCount = blackTextMeshCount;
            instance.userData.jamosXRTopUtilityButton3DTextColorAuthority = 'PASS69.167 semantic black text layer separate from bright pill/decal';
            visualNode.userData.jamosXRTopUtilityButton3DTextBlackMaterialCount = blackTextMeshCount;
            visualNode.userData.jamosXRTopUtilityButton3DTextColorAuthority = 'PASS69.167 semantic black text layer separate from bright pill/decal';
            visualNode.add(instance);
            this.substitutedControlVisualRoots.set(id, instance);
            if (id === 'accessibility' || id === 'operatingInstructions') {
                this.buildTopUtilityActiveTintMeshes(id, instance);
                this.applyTopUtilityControlVisualState(id, `authored-substitution:${id}`);
                this.syncTopUtilityHitProxyToRenderedVisual(id, instance, `authored-substitution:${id}`);
            }
            notifyXRHoverGlowContentChanged(visualNode, `top-utility-authored-visual-substitution:${id}`);
        }).catch(() => {
            if (generation !== this.substitutionLoadGeneration)
                return;
            for (const object of hiddenOriginals)
                object.visible = true;
            this.substitutedControlVisuals.delete(id);
        });
    }
    syncTopUtilityHitProxyToRenderedVisual(id, renderedRoot, reason) {
        const control = this.resolvedControls[id];
        const owner = control?.visualNode ?? null;
        const proxy = control?.hitProxy ?? null;
        if (!owner || !proxy)
            return;
        const exactBox = topUtilityRenderedBodyBoxInOwnerSpace(renderedRoot, owner);
        if (!exactBox) {
            proxy.userData.jamosXRTopUtilityProxyAlignmentFailure = 'rendered-body-box-missing';
            return;
        }
        const size = exactBox.getSize(new THREE.Vector3());
        const center = exactBox.getCenter(new THREE.Vector3());
        replaceExactHitProxyGeometry(proxy, size);
        proxy.position.copy(center);
        proxy.quaternion.identity();
        proxy.scale.set(1, 1, 1);
        proxy.userData.jamosXRTopUtilityProxyAlignmentAuthority = 'PASS69.202 replacement-pill-exact-local-geometry-box';
        proxy.userData.jamosXRTopUtilityProxyAlignmentReason = reason;
        proxy.userData.jamosXRTopUtilityProxyAlignedRenderedRoot = renderedRoot.name;
        proxy.userData.jamosXRTopUtilityProxyExactSize = size.toArray();
        proxy.userData.jamosXRTopUtilityProxyExactCenter = center.toArray();
        proxy.userData.jamosXRTopUtilityProxyWiredControlId = id;
        owner.userData.jamosXRTopUtilityProxyAlignmentAuthority = proxy.userData.jamosXRTopUtilityProxyAlignmentAuthority;
        owner.userData.jamosXRTopUtilityProxyExactSize = size.toArray();
        owner.userData.jamosXRTopUtilityProxyExactCenter = center.toArray();
        notifyXRInteractionTargetStateChanged(proxy, `top-utility-proxy-realigned:${id}:${reason}`);
        notifyXRHoverGlowContentChanged(owner, `top-utility-proxy-rewired:${id}:${reason}`);
    }
    disposeHitProxyMesh(proxy) {
        if (!proxy)
            return;
        try {
            detachXRInteractionTarget(proxy);
        }
        catch { }
        try {
            proxy.parent?.remove(proxy);
        }
        catch { }
        try {
            proxy.geometry?.dispose?.();
        }
        catch { }
        // The visible debug material can be a shared cached texture material owned by
        // the XR Developer Panel Prims toggle. Do not dispose the shared debug
        // material when destroying a section-scoped Back proxy; only dispose the
        // per-proxy invisible material if it exists.
        try {
            const invisible = proxy.userData?.jamosXRInvisibleMaterial;
            if (invisible && invisible !== proxy.userData?.jamosXRDebugMaterial)
                invisible.dispose?.();
        }
        catch { }
    }
    destroyActiveBackButtonInstance(reason = 'destroy-active-back-button-instance') {
        const control = this.resolvedControls.back;
        this.disposeHitProxyMesh(control.hitProxy);
        control.hitProxy = null;
        if (this.activeBackControlClone) {
            this.activeBackControlClone.userData.jamosXRBackButtonDestroyedReason = reason;
            try {
                this.activeBackControlClone.parent?.remove(this.activeBackControlClone);
            }
            catch { }
        }
        this.activeBackControlClone = null;
        this.activeBackControlSectionId = null;
        if (this.backControlTemplateNode) {
            control.visualNode = this.backControlTemplateNode;
            control.resolvedNodeName = this.backControlTemplateNode.name;
            control.missing = false;
            this.backControlTemplateNode.visible = false;
        }
    }
    attachHitProxyForResolvedControl(control, reason = 'attach-hit-proxy') {
        if (!control.visualNode || control.hitProxy)
            return;
        const proxyAnchor = resolvePrimitiveProxyAnchor(control.id, control.visualNode);
        if (!proxyAnchor) {
            control.visualNode.userData.jamosXRPrimitiveProxyMissing = true;
            control.visualNode.userData.jamosXRPrimitiveProxyMissingReason = 'exact-authored-mesh-anchor-not-found-no-parent-band-fallback';
            control.visualNode.userData.jamosXRPrimitiveProxyRequiredAliases = XR_PRIMITIVE_PROXY_ANCHOR_NODE_ALIASES[control.id].slice();
            return;
        }
        const hitProxy = createHitProxyForAuthoredNode(control.id, control.visualNode, proxyAnchor.anchor, control.semanticAction);
        if (!hitProxy) {
            control.visualNode.userData.jamosXRPrimitiveProxyMissing = true;
            control.visualNode.userData.jamosXRPrimitiveProxyMissingReason = 'exact-authored-mesh-anchor-found-but-proxy-not-created';
            control.visualNode.userData.jamosXRPrimitiveProxyAnchorName = proxyAnchor.anchor.name;
            return;
        }
        control.hitProxy = hitProxy;
        if (control.id === 'accessibility' || control.id === 'operatingInstructions') {
            const renderedRoot = this.substitutedControlVisualRoots.get(control.id) ?? null;
            if (renderedRoot)
                this.syncTopUtilityHitProxyToRenderedVisual(control.id, renderedRoot, `${reason}:late-proxy-attach`);
        }
        control.visualNode.userData.jamosXRPrimitiveProxyMissing = false;
        control.visualNode.userData.jamosXRPrimitiveProxyAnchorName = proxyAnchor.anchor.name;
        control.visualNode.userData.jamosXRPrimitiveProxyAnchorPolicy = proxyAnchor.policy;
        control.visualNode.userData.jamosXRPrimitiveProxyAttachedReason = reason;
        attachXRInteractionTarget(hitProxy, {
            id: `xr-bottom-control-primitive-${control.id}`,
            kind: 'xr-mesh-control',
            object: hitProxy,
            root: control.visualNode,
            layer: 'bottom-controls:primitive-proxies',
            priority: 20,
            acceptedModalities: ['controller', 'screen', 'unknown'],
            acceptedInteractionTypes: [
                'ray-hover',
                'trigger-press',
                'screen',
            ],
            activate: () => control.activate(),
            onHoverChange: (hovered) => {
                if (control.visualNode)
                    control.visualNode.userData.jamosXRHovered = !!hovered;
            },
            onPressChange: (pressed) => {
                if (control.visualNode)
                    control.visualNode.userData.jamosXRPressed = !!pressed;
            },
            getRaycastObjects: () => (control.hitProxy ? [control.hitProxy] : []),
            hoverVisual: control.id === 'accessibility' || control.id === 'operatingInstructions'
                ? {
                    root: control.visualNode,
                    profile: 'selection-icon',
                    ownershipKey: `top-utility-control:${control.id}`,
                    bodyStrength: 1.35,
                    textStrength: 1.15,
                    rimStrength: 0.42,
                    bodyEmissiveMultiplier: 5,
                    bodyShellMultiplier: 5,
                    maxRimMeshes: 16,
                    preserveSourceChroma: true,
                    preserveTextCoreColor: true,
                    textShellColor: XR_TOP_CONTROL_TEXT_HALO,
                    textShellBlendMode: 'dark',
                }
                : control.id === 'immersiveRail' || control.id === 'spatialRail'
                    ? {
                        root: control.visualNode,
                        profile: 'selection-icon',
                        ownershipKey: `rail-selector-control:${control.id}`,
                        bodyStrength: 1.35,
                        textStrength: 1,
                        rimStrength: 0.30,
                        maxRimMeshes: 16,
                        // Both selector GLBs use a transparent baked front-glow decal.
                        // Keeping its source map/alpha on the additive shell prevents the
                        // spatial selector's quad from appearing as a solid square plane.
                        preserveSourceChroma: true,
                    }
                    : undefined,
            userData: {
                id: control.id,
                semanticAction: control.semanticAction,
                owner: 'XRBottomControls',
                targetKind: XR_CONTROL_TARGET_KINDS[control.id],
                groupId: XR_BOTTOM_PRIMITIVE_PROXY_GROUP_ID,
                placementAuthority: control.id === 'back' ? 'pass69.88-section-scoped-back-mesh-proxy-lockstep' : 'anchor-resolved-authored-mesh-primitive-proxy',
                visualNodeName: control.visualNode?.name ?? null,
                proxyAnchorName: hitProxy.parent?.name ?? null,
                proxyAnchorPolicy: 'exact-authored-mesh-local-geometry-no-parent-band-debug-visual-separated',
                sectionId: control.id === 'back' ? this.activeBackControlSectionId : undefined,
            },
        });
    }
    attachHitProxiesToResolvedNodes() {
        for (const control of Object.values(this.resolvedControls)) {
            if (control.id === 'back') {
                this.backControlTemplateNode = control.visualNode ?? this.backControlTemplateNode;
                if (control.visualNode) {
                    control.visualNode.visible = false;
                    control.visualNode.userData.jamosXRBackButtonTemplate = true;
                    control.visualNode.userData.jamosXRBackButtonTemplateVisibility = 'hidden-template-never-interactive';
                }
                continue;
            }
            if (!control.visualNode || control.hitProxy)
                continue;
            const proxyAnchor = resolvePrimitiveProxyAnchor(control.id, control.visualNode);
            if (!proxyAnchor) {
                control.visualNode.userData.jamosXRPrimitiveProxyMissing = true;
                control.visualNode.userData.jamosXRPrimitiveProxyMissingReason = 'exact-authored-mesh-anchor-not-found-no-parent-band-fallback';
                control.visualNode.userData.jamosXRPrimitiveProxyRequiredAliases = XR_PRIMITIVE_PROXY_ANCHOR_NODE_ALIASES[control.id].slice();
                continue;
            }
            const hitProxy = createHitProxyForAuthoredNode(control.id, control.visualNode, proxyAnchor.anchor, control.semanticAction);
            if (!hitProxy) {
                control.visualNode.userData.jamosXRPrimitiveProxyMissing = true;
                control.visualNode.userData.jamosXRPrimitiveProxyMissingReason = 'exact-authored-mesh-anchor-found-but-proxy-not-created';
                control.visualNode.userData.jamosXRPrimitiveProxyAnchorName = proxyAnchor.anchor.name;
                continue;
            }
            control.hitProxy = hitProxy;
            if (control.id === 'accessibility' || control.id === 'operatingInstructions') {
                const renderedRoot = this.substitutedControlVisualRoots.get(control.id) ?? null;
                if (renderedRoot)
                    this.syncTopUtilityHitProxyToRenderedVisual(control.id, renderedRoot, 'resolved-node-proxy-attach');
            }
            control.visualNode.userData.jamosXRPrimitiveProxyMissing = false;
            control.visualNode.userData.jamosXRPrimitiveProxyAnchorName = proxyAnchor.anchor.name;
            control.visualNode.userData.jamosXRPrimitiveProxyAnchorPolicy = proxyAnchor.policy;
            attachXRInteractionTarget(hitProxy, {
                id: `xr-bottom-control-primitive-${control.id}`,
                kind: 'xr-mesh-control',
                object: hitProxy,
                root: control.visualNode,
                layer: 'bottom-controls:primitive-proxies',
                priority: 20,
                acceptedModalities: ['controller', 'screen', 'unknown'],
                acceptedInteractionTypes: [
                    'ray-hover',
                    'trigger-press',
                    'screen',
                ],
                activate: () => control.activate(),
                onHoverChange: (hovered) => {
                    if (control.visualNode)
                        control.visualNode.userData.jamosXRHovered = !!hovered;
                },
                onPressChange: (pressed) => {
                    if (control.visualNode)
                        control.visualNode.userData.jamosXRPressed = !!pressed;
                },
                getRaycastObjects: () => (control.hitProxy ? [control.hitProxy] : []),
                hoverVisual: control.id === 'accessibility' || control.id === 'operatingInstructions'
                    ? {
                        root: control.visualNode,
                        profile: 'selection-icon',
                        ownershipKey: `top-utility-control:${control.id}`,
                        bodyStrength: 1.35,
                        textStrength: 1.15,
                        rimStrength: 0.42,
                        bodyEmissiveMultiplier: 5,
                        bodyShellMultiplier: 5,
                        maxRimMeshes: 16,
                        preserveSourceChroma: true,
                        preserveTextCoreColor: true,
                        textShellColor: XR_TOP_CONTROL_TEXT_HALO,
                        textShellBlendMode: 'dark',
                    }
                    : control.id === 'immersiveRail' || control.id === 'spatialRail'
                        ? {
                            root: control.visualNode,
                            profile: 'selection-icon',
                            ownershipKey: `rail-selector-control:${control.id}`,
                            bodyStrength: 1.35,
                            textStrength: 1,
                            rimStrength: 0.30,
                            maxRimMeshes: 16,
                            // Both selector GLBs use a transparent baked front-glow decal.
                            // Keeping its source map/alpha on the additive shell prevents the
                            // spatial selector's quad from appearing as a solid square plane.
                            preserveSourceChroma: true,
                        }
                        : undefined,
                userData: {
                    id: control.id,
                    semanticAction: control.semanticAction,
                    owner: 'XRBottomControls',
                    targetKind: XR_CONTROL_TARGET_KINDS[control.id],
                    groupId: XR_BOTTOM_PRIMITIVE_PROXY_GROUP_ID,
                    placementAuthority: 'anchor-resolved-authored-mesh-primitive-proxy',
                    visualNodeName: control.visualNode?.name ?? null,
                    proxyAnchorName: hitProxy.parent?.name ?? null,
                    proxyAnchorPolicy: 'exact-authored-mesh-local-geometry-no-parent-band-debug-visual-separated',
                },
            });
        }
    }
    reassertTopUtilityBlackText(reason) {
        for (const id of ['accessibility', 'operatingInstructions']) {
            const root = this.resolvedControls[id]?.visualNode
                ?? this.substitutedControlVisualRoots.get(id)
                ?? null;
            if (!root)
                continue;
            enforceTopUtilityButtonBlackTextAppearance(id, root, reason);
        }
    }
    buildTopUtilityActiveTintMeshes(id, root) {
        for (const existing of this.utilityControlActiveTintMeshes[id]) {
            existing.parent?.remove(existing);
            const materials = Array.isArray(existing.material) ? existing.material : [existing.material];
            for (const material of materials)
                material.dispose();
        }
        this.utilityControlActiveTintMeshes[id] = [];
        const activeColor = XR_TOP_CONTROL_ACTIVE_PILL_COLOR[id];
        root.traverse((object) => {
            const mesh = object;
            if (!mesh.isMesh)
                return;
            if (isTopUtilityButton3DTextMesh(mesh)
                || mesh.userData.jamosXRHoverGlowRole === 'text'
                || mesh.userData.jamosXRUtilityButtonTextLabel === true)
                return;
            if (mesh.userData.jamosXRTopUtilityActiveTintOverlay === true)
                return;
            mesh.userData.jamosXRHoverGlowRole = 'body';
            const sourceMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            const overlayMaterials = sourceMaterials.map((material) => makeTopUtilityActiveTintMaterial(material, activeColor));
            const overlay = new THREE.Mesh(mesh.geometry, Array.isArray(mesh.material) ? overlayMaterials : overlayMaterials[0]);
            overlay.name = `XRTopUtilityActiveTint_${id}_${mesh.name || mesh.uuid}`;
            overlay.position.set(0, 0, 0);
            overlay.quaternion.identity();
            overlay.scale.set(1, 1, 1);
            overlay.visible = false;
            overlay.renderOrder = Math.min(mesh.renderOrder + 3, XR_TOP_CONTROL_ACTIVE_TINT_RENDER_ORDER);
            overlay.castShadow = false;
            overlay.receiveShadow = false;
            overlay.frustumCulled = mesh.frustumCulled;
            overlay.userData.jamosXRTopUtilityActiveTintOverlay = true;
            overlay.userData.jamosXRTopUtilityActiveTintControlId = id;
            overlay.userData.jamosXRHoverGlowExclude = true;
            overlay.userData.ignoreXRRaycast = true;
            overlay.userData.jamosXRInputActive = false;
            overlay.raycast = () => undefined;
            mesh.add(overlay);
            this.utilityControlActiveTintMeshes[id].push(overlay);
        });
    }
    applyTopUtilityControlVisualState(id, reason) {
        const active = this.utilityControlActiveState[id] === true;
        const activeColor = XR_TOP_CONTROL_ACTIVE_PILL_COLOR[id];
        for (const overlay of this.utilityControlActiveTintMeshes[id])
            overlay.visible = active;
        const root = this.resolvedControls[id]?.visualNode
            ?? this.substitutedControlVisualRoots.get(id)
            ?? null;
        root?.traverse((object) => {
            const mesh = object;
            if (!mesh.isMesh || mesh.userData.jamosXRTopUtilityActiveTintOverlay === true)
                return;
            if (isTopUtilityButton3DTextMesh(mesh) || mesh.userData.jamosXRHoverGlowRole === 'text') {
                delete mesh.userData.jamosXRHoverGlowColorOverride;
                mesh.userData.jamosXRTopUtilityPersistentColor = '#000000';
                return;
            }
            if (active)
                mesh.userData.jamosXRHoverGlowColorOverride = activeColor;
            else
                delete mesh.userData.jamosXRHoverGlowColorOverride;
            mesh.userData.jamosXRTopUtilityPersistentPillState = active ? 'active-color-no-static-glow' : 'authored-default';
        });
        if (root)
            enforceTopUtilityButtonBlackTextAppearance(id, root, `active-state:${active ? 'active' : 'inactive'}:${reason}`);
        const visualNode = this.resolvedControls[id]?.visualNode ?? null;
        if (visualNode) {
            visualNode.userData.jamosXRTopUtilityControlActive = active;
            visualNode.userData.jamosXRTopUtilityControlActiveColor = active ? `#${activeColor.toString(16).padStart(6, '0')}` : null;
            visualNode.userData.jamosXRTopUtilityControlActiveStateReason = reason;
            notifyXRHoverGlowContentChanged(visualNode, `top-utility-active-state:${id}:${active ? 'active' : 'inactive'}:${reason}`);
        }
    }
    ensureUtilityButtonLabel(id) {
        const control = this.resolvedControls[id];
        if (!control?.visualNode)
            return;
        const labelText = id === 'accessibility' ? 'ACCESSIBILITY\nMODE' : 'OPERATING\nINSTRUCTIONS';
        let label = this.utilityButtonLabels[id] ?? null;
        let contentChanged = false;
        if (!label) {
            label = createTextPlane(labelText, 0.62, 0.16, {
                fontSizePx: 56,
                fontWeight: '800',
                textColor: '#000000',
                shadowColor: 'rgba(74, 74, 74, 0.72)',
                shadowBlurPx: 20,
                lineHeightPx: 58,
                maxLines: 2,
                background: 'rgba(0,0,0,0)',
                borderColor: 'rgba(0,0,0,0)',
                opacity: 0.96,
            });
            label.mesh.name = `XRUtilityButton3DTextLabel_${id}`;
            label.mesh.userData.jamosXRUtilityButtonTextLabel = true;
            label.mesh.userData.jamosXRUtilityButtonTextAuthority = 'runtime-xr-native-label-for-authored-button';
            label.mesh.userData.jamosXRHoverGlowRole = 'text';
            label.mesh.renderOrder = XR_TOP_CONTROL_TEXT_RENDER_ORDER;
            this.utilityButtonLabels[id] = label;
            contentChanged = true;
        }
        if (label.mesh.parent !== control.visualNode) {
            control.visualNode.add(label.mesh);
            contentChanged = true;
        }
        // Card/button meshes in this authored set face the front stage. The text
        // label is a small XR-native plane clamped just below the authored button,
        // not a world-origin/floor object.
        label.mesh.position.set(0, -0.34, 0.035);
        label.mesh.rotation.set(0, 0, 0);
        label.mesh.scale.set(1, 1, 1);
        label.mesh.visible = !!control.visualNode.visible;
        enforceTopUtilityButtonBlackTextAppearance(id, label.mesh, `runtime-label:${id}`);
        this.utilityButtonLabelRoots[id] = label.mesh;
        if (contentChanged)
            notifyXRHoverGlowContentChanged(control.visualNode, `top-utility-runtime-text-label:${id}`);
    }
    syncUtilityButtonLabels() {
        this.ensureUtilityButtonLabel('accessibility');
        this.ensureUtilityButtonLabel('operatingInstructions');
        for (const id of ['accessibility', 'operatingInstructions']) {
            const label = this.utilityButtonLabels[id];
            const control = this.resolvedControls[id];
            if (label)
                label.mesh.visible = !!(this.root.visible && control?.visualNode?.visible && !control?.missing);
        }
    }
    activateControl(id) {
        switch (id) {
            case 'accessibility':
                this.actions.openAccessibility?.();
                break;
            case 'operatingInstructions':
                this.actions.openOperatingInstructions?.();
                break;
            case 'switchGrid':
                this.actions.activateGridLayout?.();
                break;
            case 'switchRail':
                this.actions.activateRailLayout?.();
                break;
            case 'immersiveRail':
                this.actions.activateImmersiveRail?.();
                break;
            case 'spatialRail':
                this.actions.activateSpatialRail?.();
                break;
            case 'back':
                this.actions.goBack?.();
                break;
            default:
                break;
        }
    }
    isControlVisibleForState(id) {
        if (!this.root.visible || this.failed)
            return false;
        if (id === 'back')
            return this.backControlAvailable;
        if (id === 'switchGrid')
            return this.layoutMode === 'rail';
        if (id === 'switchRail')
            return this.layoutMode === 'grid';
        return true;
    }
    applyLayoutModeVisibility(reason = 'layout-mode') {
        if (this.layoutInstance)
            this.layoutInstance.visible = !this.failed;
        this.setControlVisible('accessibility', this.isControlVisibleForState('accessibility'));
        this.setControlVisible('operatingInstructions', this.isControlVisibleForState('operatingInstructions'));
        this.setControlVisible('immersiveRail', this.isControlVisibleForState('immersiveRail'));
        this.setControlVisible('spatialRail', this.isControlVisibleForState('spatialRail'));
        this.setControlVisible('back', this.isControlVisibleForState('back'));
        this.setControlVisible('switchGrid', this.isControlVisibleForState('switchGrid'));
        this.setControlVisible('switchRail', this.isControlVisibleForState('switchRail'));
        this.syncUtilityButtonLabels();
        this.root.userData.jamosXRLayoutMode = this.layoutMode;
        this.root.userData.jamosXRLastVisibilityReason = reason;
        this.root.userData.jamosXRTopUtilityButtonTextLabels = { accessibility: !!this.utilityButtonLabels.accessibility, operatingInstructions: !!this.utilityButtonLabels.operatingInstructions };
    }
    setControlVisible(id, visible) {
        const control = this.resolvedControls[id];
        if (!control)
            return;
        const show = !!visible && !control.missing;
        if (id === 'back' && control.visualNode === this.backControlTemplateNode && !this.activeBackControlClone) {
            if (control.visualNode)
                control.visualNode.visible = false;
        }
        else if (control.visualNode)
            control.visualNode.visible = show;
        if (control.hitProxy) {
            control.hitProxy.visible = true;
            control.hitProxy.userData.jamosXRInputActive = show;
            control.hitProxy.userData.ignoreXRRaycast = !show;
            setProxyDebugMaterial(control.hitProxy, show && !!control.hitProxy.userData.jamosXRDevMenuPrimitiveVisible);
            notifyXRInteractionTargetStateChanged(control.hitProxy, `static-control-visibility:${id}:${show ? 'active' : 'inactive'}`);
        }
        sharedXRAuthoredMeshCounterpartRegistry.setVisible(XR_CONTROL_COUNTERPART_KEYS[id], show, 'preassembled-control-visibility');
    }
    bindLayoutRootToPendingAnchor() {
        if (!this.layoutInstance)
            return;
        // The presenter root is only a neutral scene-owned container. Do not
        // position it as an implicit world-origin anchor; the semantic runtime
        // subroots below own actual placement and are resolved parent-locally.
        this.root.userData.jamosXRPlacementAuthority = 'neutral-container-semantic-subroots-own-placement';
        this.root.userData.jamosXRUsesCameraFacing = false;
        this.root.userData.jamosXRUsesHeadTracking = false;
        const playlistTitleLibraryRoot = this.findNodeByAliases(XR_PREASSEMBLED_MEDIA_NODE_ALIASES.playlistTitleLibraryRoot);
        if (playlistTitleLibraryRoot) {
            playlistTitleLibraryRoot.visible = false;
            playlistTitleLibraryRoot.userData.jamosXRLayoutBoundsExcluded = true;
            playlistTitleLibraryRoot.userData.jamosXRTitleStorage = 'runtime-hidden-library';
        }
        const bind = (slot, runtimeRoot, reference, fallbackReference) => {
            const pose = this.pendingAnchorPoses[slot];
            const ref = reference || fallbackReference || runtimeRoot;
            if (!pose || !runtimeRoot || !ref)
                return;
            this.bindRuntimeRootToAnchor(runtimeRoot, ref, pose, slot);
        };
        bind('main', this.mainRuntimeRoot, this.referenceNodes.spotlitControls || this.modeControlsAnchor, this.mainRuntimeRoot);
        bind('audio', this.audioRuntimeRoot, this.referenceNodes.mp3Player, this.audioRuntimeRoot);
        bind('playlist', this.playlistRuntimeRoot, this.referenceNodes.playlist || this.referenceNodes.miniPlaylist, this.playlistRuntimeRoot);
        bind('accessibility', this.accessibilityRuntimeRoot, this.resolvedControls.accessibility.visualNode, this.accessibilityRuntimeRoot);
        bind('operatingInstructions', this.operatingInstructionsRuntimeRoot, this.resolvedControls.operatingInstructions.visualNode, this.operatingInstructionsRuntimeRoot);
        // PASS69.161: keep the authored Spatial Playlist UI and its animations,
        // but move only the authored line/chevron handle into the clear utility
        // slot directly beneath the MP3 player. This is a one-time bounds-based
        // placement correction and is not part of the frame loop.
        this.alignPlaylistHandleDirectlyUnderMP3Player('split-anchor-bind');
        this.applyAuthoredLayoutFloorSafetyLift();
        this.refreshModeControlsSpotlightPoseBinding('split-anchor-bind');
        this.refreshSpatialPresenterRetirementBinding('split-anchor-bind');
    }
    alignPlaylistHandleDirectlyUnderMP3Player(reason) {
        const mp3Player = this.referenceNodes.mp3Player ?? null;
        const handle = this.findNodeByAliases(XR_PREASSEMBLED_MEDIA_NODE_ALIASES.playlistHandle);
        const parent = handle?.parent ?? null;
        if (!mp3Player || !handle || !parent) {
            this.playlistHandleAlignmentReport = {
                applied: false,
                reason: `${reason}:missing-node`,
                gapMeters: XR_PLAYLIST_HANDLE_UNDER_MP3_GAP_METERS,
                worldDeltaY: 0,
                mp3BottomY: null,
                handleTopY: null,
                finalHandleTopY: null,
            };
            return;
        }
        mp3Player.updateWorldMatrix(true, true);
        handle.updateWorldMatrix(true, true);
        const mp3Box = new THREE.Box3().setFromObject(mp3Player);
        const handleBox = new THREE.Box3().setFromObject(handle);
        if (mp3Box.isEmpty() || handleBox.isEmpty()) {
            this.playlistHandleAlignmentReport = {
                applied: false,
                reason: `${reason}:empty-bounds`,
                gapMeters: XR_PLAYLIST_HANDLE_UNDER_MP3_GAP_METERS,
                worldDeltaY: 0,
                mp3BottomY: mp3Box.isEmpty() ? null : mp3Box.min.y,
                handleTopY: handleBox.isEmpty() ? null : handleBox.max.y,
                finalHandleTopY: null,
            };
            return;
        }
        const desiredHandleTopY = mp3Box.min.y - XR_PLAYLIST_HANDLE_UNDER_MP3_GAP_METERS;
        const worldDeltaY = desiredHandleTopY - handleBox.max.y;
        const currentWorld = handle.getWorldPosition(new THREE.Vector3());
        const targetWorld = currentWorld.clone();
        targetWorld.y += worldDeltaY;
        parent.updateWorldMatrix(true, false);
        const currentLocal = parent.worldToLocal(currentWorld.clone());
        const targetLocal = parent.worldToLocal(targetWorld.clone());
        handle.position.add(targetLocal.sub(currentLocal));
        handle.updateWorldMatrix(true, true);
        const finalBox = new THREE.Box3().setFromObject(handle);
        handle.userData.jamosXRPlacementAuthority = 'pass69.161-bounds-aligned-directly-under-mp3';
        handle.userData.jamosXRPlacementReason = reason;
        handle.userData.jamosXRMP3GapMeters = XR_PLAYLIST_HANDLE_UNDER_MP3_GAP_METERS;
        handle.userData.jamosXRWorldDeltaY = worldDeltaY;
        this.playlistHandleAlignmentReport = {
            applied: true,
            reason,
            gapMeters: XR_PLAYLIST_HANDLE_UNDER_MP3_GAP_METERS,
            worldDeltaY,
            mp3BottomY: mp3Box.min.y,
            handleTopY: handleBox.max.y,
            finalHandleTopY: finalBox.isEmpty() ? null : finalBox.max.y,
        };
    }
    captureModeControlsAuthoredCenterPivot(reason) {
        const placementRoot = this.modeControlsAnchor;
        const pivotRoot = this.modeControlsFloorPivotRoot;
        if (!placementRoot || !pivotRoot || this.modeControlsAuthoredCenterPivotCaptured)
            return;
        placementRoot.updateWorldMatrix(true, true);
        this.modeControlsAuthoredCenterPivotCaptured = true;
        this.modeControlsAuthoredPlacementPosition = placementRoot.position.clone();
        this.modeControlsAuthoredPivotQuaternion = pivotRoot.quaternion.clone();
        pivotRoot.userData.jamosXRModeControlsPivotPolicy = 'authored-spotlit-located-controls-center-origin';
        pivotRoot.userData.jamosXRModeControlsPivotSourceAsset = XR_STATIC_LAYOUT_MAIN_ASSET_ID;
        pivotRoot.userData.jamosXRModeControlsRuntimeOriginOffsetApplied = false;
        pivotRoot.userData.jamosXRModeControlsAuthoredPivotLocalPosition = pivotRoot.position.toArray();
        placementRoot.userData.jamosXRModeControlsPivotNormalization = `${reason}:authored-origin-used-directly-no-runtime-offset`;
    }
    refreshModeControlsSpotlightPoseBinding(reason) {
        const placementRoot = this.modeControlsAnchor;
        const pivotRoot = this.modeControlsFloorPivotRoot;
        const contentRoot = this.modeControlsContentRoot;
        const parent = placementRoot?.parent ?? null;
        if (!placementRoot || !pivotRoot || !contentRoot || !parent) {
            this.modeControlsFloorPoseBinding = null;
            this.modeControlsSpotlightPoseController.unbindTarget(`${reason}:missing-mode-controls-hierarchy`);
            return;
        }
        this.captureModeControlsAuthoredCenterPivot(`${reason}:authored-center-pivot`);
        // PASS69.430: Spotlight pose math remains authored-space math even when
        // the independent Spatial retirement carrier is currently parked below
        // the floor. Neutralize that outer carrier synchronously for the one-shot
        // binding calculation, then restore it before publishing the binding.
        const retirementRoot = this.modeControlsSpatialRetirementRoot;
        const savedRetirementPosition = retirementRoot?.position?.clone?.() ?? null;
        if (retirementRoot) {
            retirementRoot.position.set(0, 0, 0);
            retirementRoot.updateWorldMatrix(true, true);
        }
        const authoredPlacementPosition = this.modeControlsAuthoredPlacementPosition?.clone() ?? placementRoot.position.clone();
        const authoredPivotQuaternion = this.modeControlsAuthoredPivotQuaternion?.clone() ?? pivotRoot.quaternion.clone();
        const savedPlacementPosition = placementRoot.position.clone();
        const savedPivotQuaternion = pivotRoot.quaternion.clone();
        placementRoot.position.copy(authoredPlacementPosition);
        pivotRoot.quaternion.copy(authoredPivotQuaternion);
        placementRoot.updateWorldMatrix(true, true);
        const authoredPlacementWorld = placementRoot.getWorldPosition(new THREE.Vector3());
        const authoredForwardWorld = new THREE.Vector3(0, 0, 1)
            .applyQuaternion(pivotRoot.getWorldQuaternion(new THREE.Quaternion()))
            .normalize();
        const floorTiltQuaternion = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(XR_MODE_CONTROLS_SPOTLIGHT_FLOOR_TILT_DEGREES));
        const requestedFloorPivotQuaternion = authoredPivotQuaternion
            .clone()
            .multiply(floorTiltQuaternion)
            .normalize();
        const sharedFloorWorldY = Number(globalThis.__JAMOS_XR_SHARED_FLOOR_Y__ ?? 0);
        const safeFloorWorldY = sharedFloorWorldY + XR_MODE_CONTROLS_SPOTLIGHT_FLOOR_CLEARANCE_METERS;
        const resolveFloorPoseForForwardMeters = (forwardMeters) => {
            const requestedFloorPlacementWorld = authoredPlacementWorld.clone();
            requestedFloorPlacementWorld.y -= XR_MODE_CONTROLS_SPOTLIGHT_SHORT_DESCENT_METERS;
            requestedFloorPlacementWorld.addScaledVector(authoredForwardWorld, forwardMeters);
            parent.updateWorldMatrix(true, false);
            const requestedFloorPlacementLocal = parent.worldToLocal(requestedFloorPlacementWorld.clone());
            placementRoot.position.copy(requestedFloorPlacementLocal);
            pivotRoot.quaternion.copy(requestedFloorPivotQuaternion);
            placementRoot.updateWorldMatrix(true, true);
            const requestedFloorBounds = new THREE.Box3().setFromObject(contentRoot);
            const requiredSafetyLiftMeters = requestedFloorBounds.isEmpty()
                ? 0
                : Math.max(0, safeFloorWorldY - requestedFloorBounds.min.y);
            const appliedSafetyLiftMeters = Math.min(requiredSafetyLiftMeters, XR_MODE_CONTROLS_SPOTLIGHT_SHORT_DESCENT_METERS);
            const resolvedFloorPlacementWorld = requestedFloorPlacementWorld.clone();
            resolvedFloorPlacementWorld.y = Math.min(requestedFloorPlacementWorld.y + appliedSafetyLiftMeters, authoredPlacementWorld.y);
            const resolvedFloorPlacementLocal = parent.worldToLocal(resolvedFloorPlacementWorld.clone());
            placementRoot.position.copy(resolvedFloorPlacementLocal);
            pivotRoot.quaternion.copy(requestedFloorPivotQuaternion);
            placementRoot.updateWorldMatrix(true, true);
            const resolvedFloorBounds = new THREE.Box3().setFromObject(contentRoot);
            const resolvedFloorMinimumWorldY = resolvedFloorBounds.isEmpty()
                ? safeFloorWorldY
                : resolvedFloorBounds.min.y;
            const floorPoseValid = resolvedFloorBounds.isEmpty()
                || resolvedFloorMinimumWorldY >= safeFloorWorldY - 1e-5;
            const fallbackToAuthoredPose = !floorPoseValid;
            const floorPlacementPosition = fallbackToAuthoredPose
                ? authoredPlacementPosition.clone()
                : resolvedFloorPlacementLocal.clone();
            const floorPivotQuaternion = fallbackToAuthoredPose
                ? authoredPivotQuaternion.clone()
                : requestedFloorPivotQuaternion.clone();
            const resolvedDescentMeters = fallbackToAuthoredPose
                ? 0
                : Math.max(0, authoredPlacementWorld.y - resolvedFloorPlacementWorld.y);
            return Object.freeze({
                forwardMeters,
                floorPlacementPosition,
                floorPivotQuaternion,
                resolvedFloorMinimumWorldY,
                resolvedDescentMeters,
                requiredSafetyLiftMeters,
                appliedSafetyLiftMeters,
                floorPoseValid,
                fallbackToAuthoredPose,
            });
        };
        const defaultFloorPose = resolveFloorPoseForForwardMeters(XR_MODE_CONTROLS_SPOTLIGHT_FORWARD_METERS);
        const projectsFloorPose = resolveFloorPoseForForwardMeters(XR_MODE_CONTROLS_PROJECTS_SPOTLIGHT_FORWARD_METERS);
        const floorPlacementPosition = defaultFloorPose.floorPlacementPosition;
        const floorPivotQuaternion = defaultFloorPose.floorPivotQuaternion;
        const projectsFloorPlacementPosition = projectsFloorPose.floorPlacementPosition;
        const projectsFloorPivotQuaternion = projectsFloorPose.floorPivotQuaternion;
        const resolvedFloorMinimumWorldY = defaultFloorPose.resolvedFloorMinimumWorldY;
        const resolvedDescentMeters = defaultFloorPose.resolvedDescentMeters;
        const requiredSafetyLiftMeters = defaultFloorPose.requiredSafetyLiftMeters;
        const appliedSafetyLiftMeters = defaultFloorPose.appliedSafetyLiftMeters;
        const floorPoseValid = defaultFloorPose.floorPoseValid;
        const fallbackToAuthoredPose = defaultFloorPose.fallbackToAuthoredPose;
        const resolveGatewayHiddenPlacement = (basePlacementPosition, basePivotQuaternion) => {
            placementRoot.position.copy(basePlacementPosition);
            pivotRoot.quaternion.copy(basePivotQuaternion);
            placementRoot.updateWorldMatrix(true, true);
            const bounds = new THREE.Box3().setFromObject(contentRoot);
            const placementWorld = placementRoot.getWorldPosition(new THREE.Vector3());
            const desiredTopWorldY = sharedFloorWorldY - 0.16;
            const worldDrop = bounds.isEmpty()
                ? -0.84
                : Math.min(-0.24, desiredTopWorldY - bounds.max.y);
            const hiddenWorld = placementWorld.clone();
            hiddenWorld.y += worldDrop;
            return parent.worldToLocal(hiddenWorld);
        };
        const gatewayHiddenAuthoredPlacementPosition = resolveGatewayHiddenPlacement(authoredPlacementPosition, authoredPivotQuaternion);
        const gatewayHiddenFloorPlacementPosition = resolveGatewayHiddenPlacement(floorPlacementPosition, floorPivotQuaternion);
        const gatewayHiddenProjectsFloorPlacementPosition = resolveGatewayHiddenPlacement(projectsFloorPlacementPosition, projectsFloorPivotQuaternion);
        placementRoot.position.copy(savedPlacementPosition);
        pivotRoot.quaternion.copy(savedPivotQuaternion);
        placementRoot.updateWorldMatrix(true, true);
        if (retirementRoot && savedRetirementPosition) {
            retirementRoot.position.copy(savedRetirementPosition);
            retirementRoot.updateWorldMatrix(true, true);
        }
        const binding = Object.freeze({
            placementRoot,
            pivotRoot,
            authoredPlacementPosition,
            floorPlacementPosition,
            projectsFloorPlacementPosition,
            gatewayHiddenAuthoredPlacementPosition,
            gatewayHiddenFloorPlacementPosition,
            gatewayHiddenProjectsFloorPlacementPosition,
            authoredPivotQuaternion,
            floorPivotQuaternion,
            projectsFloorPivotQuaternion,
            shortDescentMeters: XR_MODE_CONTROLS_SPOTLIGHT_SHORT_DESCENT_METERS,
            forwardMeters: XR_MODE_CONTROLS_SPOTLIGHT_FORWARD_METERS,
            projectsForwardMeters: XR_MODE_CONTROLS_PROJECTS_SPOTLIGHT_FORWARD_METERS,
            authoredForwardWorld: authoredForwardWorld.clone(),
            floorTiltDegrees: XR_MODE_CONTROLS_SPOTLIGHT_FLOOR_TILT_DEGREES,
            floorWorldY: sharedFloorWorldY,
            floorClearanceMeters: XR_MODE_CONTROLS_SPOTLIGHT_FLOOR_CLEARANCE_METERS,
            resolvedFloorMinimumWorldY,
            requestedDescentMeters: XR_MODE_CONTROLS_SPOTLIGHT_SHORT_DESCENT_METERS,
            resolvedDescentMeters,
            requiredSafetyLiftMeters,
            appliedSafetyLiftMeters,
            floorPoseValid,
            fallbackToAuthoredPose,
        });
        this.modeControlsFloorPoseBinding = binding;
        placementRoot.userData.jamosXRModeControlsFloorPoseBinding = {
            reason,
            authoredPlacement: authoredPlacementPosition.toArray(),
            floorPlacement: floorPlacementPosition.toArray(),
            projectsFloorPlacement: projectsFloorPlacementPosition.toArray(),
            gatewayHiddenAuthoredPlacement: gatewayHiddenAuthoredPlacementPosition.toArray(),
            gatewayHiddenFloorPlacement: gatewayHiddenFloorPlacementPosition.toArray(),
            gatewayHiddenProjectsFloorPlacement: gatewayHiddenProjectsFloorPlacementPosition.toArray(),
            shortDescentMeters: XR_MODE_CONTROLS_SPOTLIGHT_SHORT_DESCENT_METERS,
            forwardMeters: XR_MODE_CONTROLS_SPOTLIGHT_FORWARD_METERS,
            projectsForwardMeters: XR_MODE_CONTROLS_PROJECTS_SPOTLIGHT_FORWARD_METERS,
            authoredForwardWorld: authoredForwardWorld.toArray(),
            floorTiltDegrees: XR_MODE_CONTROLS_SPOTLIGHT_FLOOR_TILT_DEGREES,
            floorWorldY: sharedFloorWorldY,
            floorClearanceMeters: XR_MODE_CONTROLS_SPOTLIGHT_FLOOR_CLEARANCE_METERS,
            requiredSafetyLiftMeters,
            appliedSafetyLiftMeters,
            resolvedDescentMeters,
            floorPoseValid,
            fallbackToAuthoredPose,
            resolvedFloorMinimumWorldY,
            projectsRequiredSafetyLiftMeters: projectsFloorPose.requiredSafetyLiftMeters,
            projectsAppliedSafetyLiftMeters: projectsFloorPose.appliedSafetyLiftMeters,
            projectsResolvedDescentMeters: projectsFloorPose.resolvedDescentMeters,
            projectsFloorPoseValid: projectsFloorPose.floorPoseValid,
            projectsFallbackToAuthoredPose: projectsFloorPose.fallbackToAuthoredPose,
            projectsResolvedFloorMinimumWorldY: projectsFloorPose.resolvedFloorMinimumWorldY,
            placementPolicy: 'route-aware-anchor-translation-only-projects-0.15m-other-sections-0.12m-forward-clearance-floor-safety-y-only',
            pivotPolicy: 'spotlit-located-controls-rotation-only-authored-center-minus-60.70712918-degree-local-x-floor-deck-tilt',
            proxyInheritancePolicy: '3d-mesh-hit-proxy-and-png-remain-permanent-descendants-of-spotlit-located-controls',
            runtimeOriginOffsetApplied: false,
            authoredPivotNodeName: pivotRoot.name,
        };
        this.modeControlsSpotlightPoseController.bindTarget(binding, `${reason}:resolved-floor-pose-binding`);
    }
    refreshSpatialPresenterRetirementBinding(reason = 'spatial-presenter-retirement-bind') {
        const retirementRoot = this.modeControlsSpatialRetirementRoot;
        const contentRoot = this.modeControlsContentRoot ?? this.modeControlsAnchor;
        const parent = retirementRoot?.parent ?? null;
        if (!retirementRoot || !contentRoot || !parent)
            return this.spatialPresenterRetirementController.publishSnapshot();
        // PASS69.430: compute one deep floor-parking pose at an event boundary.
        // Original authored meshes + original hit proxies + Developer-Prims PNG
        // children remain visible/registered descendants; only their stable carrier
        // moves. No alpha-hide or proxy reparenting is used.
        const saved = retirementRoot.position.clone();
        retirementRoot.position.set(0, 0, 0);
        retirementRoot.updateWorldMatrix(true, true);
        const bounds = new THREE.Box3().setFromObject(contentRoot);
        const carrierWorld = retirementRoot.getWorldPosition(new THREE.Vector3());
        const sharedFloorWorldY = Number(globalThis.__JAMOS_XR_SHARED_FLOOR_Y__ ?? 0);
        // PASS69.435: PASS69.432's 3.5 m retirement was still close enough to
        // remain visibly present in the open XR scene. Preserve the exact finite
        // carrier choreography, but park the highest point of the authored cohort
        // 128 m below the shared floor, with at least a 132 m physical drop. The
        // app's normal camera far plane is 100 m, so the retired meshes are outside
        // the renderable view while remaining live, registered, and fully recoverable.
        const desiredTopWorldY = sharedFloorWorldY - XR_SPATIAL_MODE_CONTROLS_RETIREMENT_TOP_BELOW_FLOOR_METERS;
        const worldDrop = bounds.isEmpty()
            ? -XR_SPATIAL_MODE_CONTROLS_RETIREMENT_MIN_DROP_METERS
            : Math.min(-XR_SPATIAL_MODE_CONTROLS_RETIREMENT_MIN_DROP_METERS, desiredTopWorldY - bounds.max.y);
        const parkedWorld = carrierWorld.clone();
        parkedWorld.y += worldDrop;
        parent.updateWorldMatrix(true, false);
        const parkedLocal = parent.worldToLocal(parkedWorld.clone());
        retirementRoot.position.copy(saved);
        retirementRoot.updateWorldMatrix(true, true);
        retirementRoot.userData.jamosXRSpatialPresenterParkWorldDropMeters = worldDrop;
        retirementRoot.userData.jamosXRSpatialPresenterParkDesiredTopWorldY = desiredTopWorldY;
        retirementRoot.userData.jamosXRSpatialPresenterParkPolicy = 'clip-safe-128m-below-floor-min-132m-physical-retirement-no-alpha-no-destroy-no-proxy-detach';
        return this.spatialPresenterRetirementController.bindTarget(retirementRoot, parkedLocal, `${reason}:clip-safe-deep-floor-parking`);
    }
    setRailPresenterOwner(owner, reason = 'rail-presenter-owner') {
        return this.spatialPresenterRetirementController.setOwner(owner, reason);
    }
    getSpatialPresenterRetirementSnapshot() {
        return this.spatialPresenterRetirementController.getSnapshot();
    }
    isSectionBackButtonAvailable() {
        const control = this.resolvedControls.back;
        return !!this.backControlAvailable
            && !!this.activeBackControlClone
            && !!this.activeBackControlClone.parent
            && control?.visualNode === this.activeBackControlClone
            && !!control?.hitProxy
            && !!control.hitProxy.parent;
    }
    captureModeControlsAuthoredBindingCenter() {
        const anchor = this.modeControlsAnchor;
        const runtimeRoot = this.mainRuntimeRoot;
        if (!anchor || !runtimeRoot) {
            this.modeControlsAuthoredCenterInMainRuntimeRoot = null;
            return;
        }
        this.modeControlsAuthoredCenterInMainRuntimeRoot = this.getObjectBoxCenterInSpace(anchor, runtimeRoot);
        runtimeRoot.userData.jamosXRModeControlsAuthoredBindingCenter = this.modeControlsAuthoredCenterInMainRuntimeRoot.toArray();
        runtimeRoot.userData.jamosXRModeControlsBindingIgnoresAnimatedPose = true;
    }
    bindRuntimeRootToAnchor(runtimeRoot, reference, anchorPose, slot) {
        const referenceCenterInRuntimeRoot = slot === 'playlist'
            ? this.getPlaylistVisibleAnchorCenterInSpace(runtimeRoot, reference)
            : slot === 'main' && this.modeControlsAuthoredCenterInMainRuntimeRoot
                ? this.modeControlsAuthoredCenterInMainRuntimeRoot.clone()
                : this.getObjectBoxCenterInSpace(reference, runtimeRoot);
        const anchorPosition = anchorPose.position.clone();
        const anchorQuaternion = anchorPose.quaternion.clone();
        const scale = Math.max(0.0001, this.frontStageScale);
        const rotatedOffset = referenceCenterInRuntimeRoot
            .multiplyScalar(scale)
            .applyQuaternion(anchorQuaternion);
        const worldPosition = anchorPosition.sub(rotatedOffset);
        const worldQuaternion = anchorQuaternion;
        const parent = runtimeRoot.parent;
        if (parent) {
            parent.updateWorldMatrix(true, false);
            runtimeRoot.position.copy(parent.worldToLocal(worldPosition.clone()));
            const parentWorldQuat = parent.getWorldQuaternion(new THREE.Quaternion());
            runtimeRoot.quaternion.copy(parentWorldQuat.invert().multiply(worldQuaternion));
        }
        else {
            runtimeRoot.position.copy(worldPosition);
            runtimeRoot.quaternion.copy(worldQuaternion);
        }
        runtimeRoot.scale.setScalar(scale);
        runtimeRoot.userData.jamosXRPlacementAuthority = `${slot}-semantic-front-stage-anchor`;
        runtimeRoot.userData.jamosXRPlacementAnchor = anchorPose.sourceName;
        runtimeRoot.userData.jamosXRUsesCameraFacing = false;
        runtimeRoot.userData.jamosXRUsesHeadTracking = false;
    }
    getPlaylistVisibleAnchorCenterInSpace(space, fallbackReference) {
        space.updateWorldMatrix(true, true);
        const fixedPanel = this.findNodeByAliases(XR_PREASSEMBLED_MEDIA_NODE_ALIASES.playlistFixedPanelRoot);
        const handle = this.findNodeByAliases(XR_PREASSEMBLED_MEDIA_NODE_ALIASES.playlistHandle);
        const visibleRoots = [fixedPanel, handle].filter((node) => !!node);
        const worldBox = new THREE.Box3();
        for (const node of visibleRoots) {
            node.updateWorldMatrix(true, true);
            const nodeBox = new THREE.Box3().setFromObject(node);
            if (!nodeBox.isEmpty())
                worldBox.union(nodeBox);
        }
        if (worldBox.isEmpty())
            return this.getObjectBoxCenterInSpace(fallbackReference, space);
        return space.worldToLocal(worldBox.getCenter(new THREE.Vector3()));
    }
    getObjectBoxCenterInSpace(obj, space) {
        space.updateWorldMatrix(true, true);
        obj.updateWorldMatrix(true, true);
        const box = new THREE.Box3().setFromObject(obj);
        if (box.isEmpty())
            return new THREE.Vector3();
        const center = box.getCenter(new THREE.Vector3());
        return space.worldToLocal(center);
    }
    applyAuthoredLayoutFloorSafetyLift() {
        // Pass 69.38.17: the user explicitly needs these controls low near the
        // spotlight/floor band.  The prior safety lift pushed them back into the
        // cards and made Switch Grid/Rail and Back overlap content.  No lift.
        this.lastFloorSafetyLift = 0;
        this.root.userData.jamosXRAuthoredLayoutFloorSafetyLift = 0;
        this.root.userData.jamosXRAuthoredStaticControlsMinWorldY = 'disabled-pass69-38-17';
    }
}
