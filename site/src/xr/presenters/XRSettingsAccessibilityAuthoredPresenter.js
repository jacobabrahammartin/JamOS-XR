import * as THREE from 'three';
import { attachXRInteractionTarget, batchXRInteractionTargetMutation, detachXRInteractionTarget, notifyXRInteractionTargetStateChanged, } from '../../XRInteractionTargets.js';
import { sharedJamOSXRAssetRegistry } from '../assets/JamOSXRAssetRegistry.js';
import { sharedXRAuthoredMeshCounterpartRegistry } from '../assets/XRAuthoredMeshCounterpartRegistry.js';
import { getSharedXRInvisibleInteractionMaterial } from '../assets/JamOSXRBakedUILuminanceAuthority.js';
import { enforceXRFrontStageDepthTestInvariant, getXRFrontStageDepthTestInvariantReport, markXRFrontStagePanelAuthority, } from '../surfaces/XRFrontStagePanelAuthority.js';
import { JamOSXRAuthoredRowScrollPanel } from '../row-scroll/JamOSXRAuthoredRowScrollPanel.js';
import { defaultXRHoverGlowStateMachine } from '../interaction/XRHoverGlowStateMachine.js';
import { sharedXRDynamicSettingsLabelAuthority } from '../text/XRDynamicSettingsLabelAuthority.js';
const PANEL_CONFIG = {
    settings: {
        assetId: 'xr-settings-scroll-ready-panel',
        returnDefaultScaleButtonAssetId: 'xr-settings-section-return-default-scale-button',
        returnDefaultScaleButtonAuthoredRootName: 'XR settings section default scale button',
        returnDefaultScaleButtonRuntimeRootName: 'XR settings section return default scale button',
        counterpartKey: 'settings-panel',
        panelRootName: 'XR_settings_panel',
        headerTitleRootName: 'XR_settings_panel__Header_TitleText',
        closeRootName: 'XR_settings_panel__Header_CloseButton',
        viewportRootName: 'ScrollViewportRoot',
        rowContentRootName: 'RowContentRoot',
        clipBoundsName: 'ViewportClipBounds',
        panelHitboxName: 'XR_settings_panel__PanelHitbox_ExactPanelBounds',
        controls: [
            { id: 'tutorial-mode', type: 'toggle', nodeName: 'XR_settings_panel__Row01_Tutorial_Mode__Toggle', initialToggleValue: true },
            { id: 'autonomous-mode', type: 'toggle', nodeName: 'XR_settings_panel__Row02_Autonomous_Mode__Toggle', initialToggleValue: true },
            { id: 'flat-carousel', type: 'toggle', nodeName: 'XR_settings_panel__Row03_Flat_Carousel__Toggle', initialToggleValue: true },
            { id: 'spatial-cardrail', type: 'toggle', nodeName: 'XR_settings_panel__Row04_Spatial_CardRail__Toggle', initialToggleValue: true },
            { id: 'performance-overlay', type: 'toggle', nodeName: 'XR_settings_panel__Row05_Performance_Overlay__Toggle', initialToggleValue: true },
            { id: 'developer-panel', type: 'toggle', nodeName: 'XR_settings_panel__Row06_Developer_Panel__Toggle', initialToggleValue: true, developerOnly: true },
            { id: 'error-panel', type: 'toggle', nodeName: 'XR_settings_panel__Row07_Error_Panel__Toggle', initialToggleValue: true, developerOnly: true },
            { id: 'left-hand-pointer', type: 'toggle', nodeName: 'XR_settings_panel__Row08_Left_Pointer__Toggle', initialToggleValue: false, handLabel: 'Left hand pointer' },
            { id: 'right-hand-pointer', type: 'toggle', nodeName: 'XR_settings_panel__Row09_Right_Pointer__Toggle', initialToggleValue: false, handLabel: 'Right hand pointer' },
            { id: 'hand-telekinesis', type: 'toggle', nodeName: 'XR_settings_panel__Row10_Hand_Telekinesis__Toggle', initialToggleValue: false, handLabel: 'Pinch rail gestures' },
            { id: 'hand-about-ray', type: 'toggle', nodeName: 'XR_settings_panel__Row11_Hand_About__Toggle', initialToggleValue: false, handLabel: 'About distance gestures' },
        ],
    },
    accessibility: {
        assetId: 'xr-accessibility-scroll-ready-panel',
        returnDefaultScaleButtonAssetId: 'xr-accessibility-section-return-default-scale-button',
        returnDefaultScaleButtonAuthoredRootName: 'XR accessibility settings section default scale button',
        returnDefaultScaleButtonRuntimeRootName: 'XR accessibility settings section return default scale button',
        counterpartKey: 'accessibility-panel',
        panelRootName: 'Accessibility_settings_panel',
        headerTitleRootName: 'Accessibility_settings_panel__Header_TitleText',
        closeRootName: 'Accessibility_settings_panel__Header_CloseButton',
        viewportRootName: 'ScrollViewportRoot',
        rowContentRootName: 'RowContentRoot',
        clipBoundsName: 'ViewportClipBounds',
        panelHitboxName: 'Accessibility_settings_panel__PanelHitbox_ExactPanelBounds',
        controls: [
            { id: 'accessibility-mode', type: 'toggle', nodeName: 'Accessibility_settings_panel__Row01_Accessibility_Mode__Toggle', initialToggleValue: true },
            { id: 'text-scale', type: 'slider', nodeName: 'Accessibility_settings_panel__Row02_Text_Scale__Slider', initialSliderValue: 0.5 },
            { id: 'ui-scale', type: 'slider', nodeName: 'Accessibility_settings_panel__Row03_UI_Scale__Slider', initialSliderValue: 0.5 },
            { id: 'high-contrast', type: 'toggle', nodeName: 'Accessibility_settings_panel__Row04_High_Contrast__Toggle', initialToggleValue: false },
            { id: 'reduce-motion', type: 'toggle', nodeName: 'Accessibility_settings_panel__Row05_Reduce_Motion__Toggle', initialToggleValue: false },
            { id: 'audio-assistance', type: 'toggle', nodeName: 'Accessibility_settings_panel__Row06_Audio_Assistance__Toggle', initialToggleValue: false },
            { id: 'voice-assistance', type: 'toggle', nodeName: 'Accessibility_settings_panel__Row07_Voice_Assistance__Toggle', initialToggleValue: false },
        ],
    },
};
const DEFAULT_TARGET_WIDTH_METERS = 0.72;
const DEFAULT_TARGET_HEIGHT_METERS = 1.00;
const XR_SETTINGS_ACCESSIBILITY_ROW_SCROLL_PROXY_GROUP = 'settings-accessibility-row-scroll';
const XR_SETTINGS_ACCESSIBILITY_ROW_SCROLL_POC_ROW_COUNT = 11;
const XR_SETTINGS_ACCESSIBILITY_ROW_SCROLL_VISIBLE_ROWS = 7;
const CONTROL_HOVER_SCALE = 1.025;
const CONTROL_PRESS_SCALE = 0.96;
const CLOSE_HOVER_SCALE = 1.03;
const CLOSE_PRESS_SCALE = 0.93;
const VISUAL_SCALE_SPEED_PER_SECOND = 9.5;
const TOGGLE_TRAVEL_DURATION_SECONDS = 0.12;
const TOGGLE_OFF_TRACK_COLOR = new THREE.Color(0x26343d);
const TOGGLE_OFF_THUMB_COLOR = new THREE.Color(0x8f9aa3);
const TOGGLE_OFF_EMISSIVE_SCALE = 0.16;
const SLIDER_VALUE_EPSILON = 0.0025;
const PART_INDEX_PATTERN = /__Part_(\d{2})_/;
const MAXIMIZING_SCALE_BUTTON_ROOT_NAME = 'XR settings section maximize button';
const SETTINGS_ACCESSIBILITY_MAXIMIZE_PROXY_TEXTURE_URL = '/assets/xr/primitives/settings-accessibility-scale/maximize_button_proxy.png';
const SETTINGS_ACCESSIBILITY_RETURN_DEFAULT_PROXY_TEXTURE_URL = '/assets/xr/primitives/settings-accessibility-scale/return_default_button_proxy.png';
const SETTINGS_DEVELOPER_BADGE_PROXY_TEXTURE_URL = '/assets/xr/primitives/settings-accessibility/jamos_xr_badge_unlock_proxy.png';
const XR_DEVELOPER_UNLOCK_BADGE_TARGET_WIDTH_METERS = 0.48;
const XR_DEVELOPER_UNLOCK_BADGE_TARGET_HEIGHT_METERS = XR_DEVELOPER_UNLOCK_BADGE_TARGET_WIDTH_METERS * (864 / 1536);
const XR_DEVELOPER_UNLOCK_BADGE_PROXY_GROUP = 'xr-settings-jamos-badge-unlock-proxy';
const XR_DEVELOPER_UNLOCK_CLICK_THRESHOLD = 5;
const XR_DEVELOPER_UNLOCK_REVEAL_CLICK = 3;
const XR_DEVELOPER_UNLOCK_CLICK_WINDOW_MS = 2000;
const XR_DEVELOPER_UNLOCK_BADGE_SPAWN_ANIMATION_SECONDS = 0.28;
const XR_DEVELOPER_UNLOCK_BADGE_UNSPAWN_ANIMATION_SECONDS = 0.22;
const SETTINGS_DEVELOPER_PANEL_PROXY_TEXTURE_URL = '/assets/xr/primitives/settings-accessibility/developer_panel_toggle_proxy.png';
const MAXIMIZE_ARROW_UPPER_NAME = 'Maximize Arrow Upper Right';
const MAXIMIZE_ARROW_LOWER_NAME = 'Maximize Arrow Lower Left';
const DEFAULT_TRIANGLE_UPPER_NAME = 'Default Scale Triangle Upper Left';
const DEFAULT_TRIANGLE_LOWER_NAME = 'Default Scale Triangle Lower Right';
const DEFAULT_SCALE_MULTIPLIER = 1;
const MAXIMIZED_SCALE_MULTIPLIER = 3;
const FULL_SCALE_TRANSITION_SECONDS = 0.48;
const SCALE_SETTLE_EPSILON = 0.0001;
const PANEL_OPEN_ANIMATION_SECONDS = 0.52;
const PANEL_OPEN_OVERSHOOT_SCALE = 1.055;
const PANEL_OPEN_SETTLE_SCALE = 0.985;
const PANEL_CLOSE_ANIMATION_SECONDS = 0.34;
const PANEL_CLOSED_SCALE = 0.001;
function normalizedName(value) {
    return String(value ?? '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
}
function isAuthoredSettingsLabelNode(node) {
    const name = normalizedName(node?.name);
    return name.endsWith(' labeltext') || name.endsWith(' label text');
}
function removeClonedAuthoredSettingsLabels(row, protectedRoot) {
    const protectedNodes = new Set();
    protectedRoot?.traverse((node) => protectedNodes.add(node));
    const labels = [];
    row.traverse((node) => {
        switch (protectedNodes.has(node) || !isAuthoredSettingsLabelNode(node)) {
            case true: return;
            default: labels.push(node);
        }
    });
    labels.forEach((node) => node.parent?.remove(node));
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
function findCommonAncestorWithin(first, second, boundary) {
    const ancestors = new Set();
    let cursor = first;
    while (cursor) {
        ancestors.add(cursor);
        if (cursor === boundary)
            break;
        cursor = cursor.parent;
    }
    cursor = second;
    while (cursor) {
        if (ancestors.has(cursor))
            return cursor === boundary ? null : cursor;
        if (cursor === boundary)
            break;
        cursor = cursor.parent;
    }
    return null;
}
function findReturnDefaultAccessoryRoot(instance, config) {
    const exact = findExactNamedNode(instance, config.returnDefaultScaleButtonRuntimeRootName)
        ?? findExactNamedNode(instance, config.returnDefaultScaleButtonAuthoredRootName);
    if (exact)
        return exact;
    const upper = findExactNamedNode(instance, DEFAULT_TRIANGLE_UPPER_NAME);
    const lower = findExactNamedNode(instance, DEFAULT_TRIANGLE_LOWER_NAME);
    if (!upper || !lower)
        return null;
    return findCommonAncestorWithin(upper, lower, instance)
        ?? upper.parent
        ?? lower.parent;
}
function forceAccessoryVisibilityPath(accessoryRoot, instance, anchor) {
    let cursor = accessoryRoot;
    while (cursor) {
        cursor.visible = true;
        if (cursor === instance || cursor === anchor)
            break;
        cursor = cursor.parent;
    }
    instance.visible = true;
}
function enforceScaleControlDepthOcclusion(root, panelKind, action) {
    const cloned = new Map();
    root.traverse((object) => {
        const mesh = object;
        if (!mesh.isMesh || !mesh.material)
            return;
        const sources = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const next = sources.map((source) => {
            let material = cloned.get(source);
            if (!material) {
                material = source.clone();
                material.name = `${source.name || 'XRScaleControlMaterial'}__DepthOccluded`;
                material.depthTest = true;
                material.depthFunc = THREE.LessEqualDepth;
                material.depthWrite = source.transparent !== true
                    && Number(source.opacity ?? 1) >= 0.999
                    && !source.alphaMap;
                material.polygonOffset = false;
                material.polygonOffsetFactor = 0;
                material.polygonOffsetUnits = 0;
                material.needsUpdate = true;
                material.userData = {
                    ...(source.userData ?? {}),
                    jamosXRScaleControlDepthOcclusionAuthority: 'panel-geometry-depth-test',
                    jamosXRScaleControlPanelKind: panelKind,
                    jamosXRScaleControlAction: action,
                    jamosXRDepthTestRequired: true,
                    jamosXRDepthFunc: 'LessEqualDepth',
                };
                cloned.set(source, material);
            }
            return material;
        });
        mesh.material = Array.isArray(mesh.material) ? next : next[0];
        mesh.renderOrder = 0;
        mesh.frustumCulled = false;
        mesh.userData.jamosXRScaleControlDepthOcclusionVerified = true;
        mesh.userData.jamosXRScaleControlRenderOrder = 'normal-depth-sorted';
    });
    root.userData.jamosXRScaleControlDepthOcclusionAuthority = 'panel-geometry-depth-test';
    root.userData.jamosXRScaleControlDepthTestRequired = true;
}
function preserveReturnDefaultBakedUnlitMaterials(root) {
    const converted = new Map();
    root.traverse((object) => {
        const mesh = object;
        if (!mesh.isMesh || !mesh.material)
            return;
        const sources = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const next = sources.map((source) => {
            const cached = converted.get(source);
            if (cached)
                return cached;
            const authored = source;
            const colorMap = authored.map ?? authored.emissiveMap ?? null;
            if (colorMap && colorMap.colorSpace !== THREE.SRGBColorSpace) {
                colorMap.colorSpace = THREE.SRGBColorSpace;
                colorMap.needsUpdate = true;
            }
            if (authored.alphaMap && authored.alphaMap.colorSpace !== THREE.NoColorSpace) {
                authored.alphaMap.colorSpace = THREE.NoColorSpace;
                authored.alphaMap.needsUpdate = true;
            }
            const unlit = new THREE.MeshBasicMaterial({
                map: colorMap,
                alphaMap: authored.alphaMap ?? null,
                color: 0xffffff,
                transparent: source.transparent || Number(source.opacity ?? 1) < 0.999 || !!authored.alphaMap,
                opacity: THREE.MathUtils.clamp(Number(source.opacity ?? 1), 0, 1),
                alphaTest: Math.max(0, Number(authored.alphaTest ?? 0)),
                side: authored.side ?? THREE.DoubleSide,
                depthTest: source.depthTest !== false,
                depthWrite: source.depthWrite !== false,
                blending: authored.blending ?? THREE.NormalBlending,
                fog: false,
                vertexColors: Boolean(mesh.geometry.getAttribute('color')),
                toneMapped: false,
            });
            unlit.name = `${source.name || 'ReturnDefaultBaked'}__JamOSXRPreservedUnlit`;
            unlit.colorWrite = authored.colorWrite ?? true;
            unlit.polygonOffset = Boolean(authored.polygonOffset);
            unlit.polygonOffsetFactor = Number(authored.polygonOffsetFactor ?? 0);
            unlit.polygonOffsetUnits = Number(authored.polygonOffsetUnits ?? 0);
            unlit.userData = {
                ...(source.userData ?? {}),
                jamosXRMaterialAuthority: 'return-default-authored-baked-unlit-preservation',
                jamosXRSourceMaterialType: source.type,
                jamosXRSourceMaterialName: source.name,
                jamosXRSourceColorMap: authored.map ? 'base-color-map' : (authored.emissiveMap ? 'emissive-map-fallback' : 'none'),
                jamosXRToneMappingDisabled: true,
            };
            converted.set(source, unlit);
            return unlit;
        });
        mesh.material = Array.isArray(mesh.material) ? next : next[0];
        mesh.frustumCulled = false;
        mesh.userData.jamosXRReturnDefaultBakedUnlitVerified = true;
    });
    root.userData.jamosXRReturnDefaultMaterialPolicy = 'authored-baked-textures-preserved-as-mesh-basic-unlit';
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
function indexedPartNodes(root, acceptedIndices) {
    const accepted = new Set(acceptedIndices);
    const parts = [];
    root.traverse((node) => {
        if (node === root)
            return;
        const match = PART_INDEX_PATTERN.exec(node.name);
        if (!match)
            return;
        const index = Number(match[1]);
        if (accepted.has(index))
            parts.push({ index, node });
    });
    parts.sort((a, b) => a.index - b.index);
    return parts.map((part) => part.node);
}
function getCombinedBoundsRelativeTo(nodes, targetSpace) {
    const out = new THREE.Box3();
    let hasBounds = false;
    for (const node of nodes) {
        const bounds = getBoundsRelativeTo(node, targetSpace);
        if (!bounds)
            continue;
        if (!hasBounds) {
            out.copy(bounds);
            hasBounds = true;
        }
        else {
            out.union(bounds);
        }
    }
    return hasBounds && !out.isEmpty() ? out : null;
}
function moveToward(current, target, maxDelta) {
    if (Math.abs(target - current) <= maxDelta)
        return target;
    return current + Math.sign(target - current) * maxDelta;
}
function createNoVisualHoverDescriptor(root, ownershipKey) {
    return {
        root,
        profile: 'selection-glb',
        colorMode: 'native',
        ownershipKey,
        bodyStrength: 0,
        textStrength: 0,
        rimStrength: 0,
        maxRimMeshes: 0,
        bodyShellMultiplier: 0,
        textShellMultiplier: 0,
        roundedPanel: null,
        surfaceContoursOnly: true,
        modeScope: 'global',
    };
}
function createAuthoredRowHoverDescriptor(kind, logicalIndex, root) {
    return {
        root,
        profile: 'selection-glb',
        colorMode: 'native',
        ownershipKey: `xr-settings-accessibility-authored-row:${kind}:${logicalIndex}`,
        bodyStrength: 1.22,
        textStrength: 1.22,
        // Row/control bodies use their authored material channels. Only the
        // actual 3D label characters may receive a geometry-backed halo; broad
        // helper panels, contours, front planes, and body shells remain forbidden.
        rimStrength: 0.42,
        maxRimMeshes: 64,
        bodyShellMultiplier: 0,
        textShellMultiplier: 0.68,
        preserveTextCoreColor: true,
        textShellColor: 0xffffff,
        textShellBlendMode: 'additive',
        roundedPanel: null,
        surfaceContoursOnly: true,
        modeScope: 'global',
    };
}
function createAuthoredPanelTitleHoverDescriptor(kind, root) {
    return {
        root,
        profile: 'selection-text',
        colorMode: 'native',
        ownershipKey: `xr-settings-accessibility-authored-title:${kind}`,
        bodyStrength: 0,
        textStrength: 1.28,
        rimStrength: 0.48,
        maxRimMeshes: 32,
        bodyShellMultiplier: 0,
        textShellMultiplier: 0.78,
        preserveTextCoreColor: true,
        textShellColor: 0xffffff,
        textShellBlendMode: 'additive',
        roundedPanel: null,
        surfaceContoursOnly: true,
        modeScope: 'global',
    };
}
function hoverSourceKey(context) {
    const explicit = String(context?.sourceId ?? '').trim();
    return explicit || `${context?.sourceKind ?? 'controller'}:${context?.handedness ?? 'none'}:${context?.controllerIndex ?? 'none'}`;
}
function createAuthoredControlHoverDescriptor(kind, logicalIndex, rowRoot, controlRoot) {
    return {
        ...createAuthoredRowHoverDescriptor(kind, logicalIndex, rowRoot),
        // The whole authored row stays highlighted while the exact toggle/slider is
        // targeted. The control remains part of the same row-owned glow actor.
        directHoverRoot: controlRoot,
        directBodyBoost: 0.28,
        directTextBoost: 0,
        directRimBoost: 0,
        directAdditiveShellOnly: false,
        directShellScaleBoost: 0,
    };
}
function createAuthoredScaleButtonHoverDescriptor(kind, action, root) {
    return {
        root,
        profile: 'selection-icon',
        colorMode: 'native',
        ownershipKey: `xr-settings-accessibility-scale-button:${kind}:${action}`,
        bodyStrength: 1.48,
        textStrength: 1.18,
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
function boxCorners(box) {
    const { min, max } = box;
    return [
        new THREE.Vector3(min.x, min.y, min.z),
        new THREE.Vector3(min.x, min.y, max.z),
        new THREE.Vector3(min.x, max.y, min.z),
        new THREE.Vector3(min.x, max.y, max.z),
        new THREE.Vector3(max.x, min.y, min.z),
        new THREE.Vector3(max.x, min.y, max.z),
        new THREE.Vector3(max.x, max.y, min.z),
        new THREE.Vector3(max.x, max.y, max.z),
    ];
}
function maximumTravelInsideRadius(bounds, center, direction, safeRadius) {
    let maximum = Number.POSITIVE_INFINITY;
    for (const corner of boxCorners(bounds)) {
        const relative = corner.sub(center);
        relative.z = 0;
        const projection = relative.dot(direction);
        const discriminant = projection * projection + safeRadius * safeRadius - relative.lengthSq();
        if (discriminant < 0)
            return 0;
        maximum = Math.min(maximum, -projection + Math.sqrt(discriminant));
    }
    return Number.isFinite(maximum) ? Math.max(0, maximum) : 0;
}
function easeInOutCubic(value) {
    const t = THREE.MathUtils.clamp(value, 0, 1);
    return t < 0.5
        ? 4 * t * t * t
        : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
export class XRSettingsAccessibilityAuthoredPresenter {
    primitiveProxyTextureLoader = new THREE.TextureLoader();
    root = new THREE.Group();
    placementRoot = new THREE.Group();
    modeScaleRoot = new THREE.Group();
    centeringRoot = new THREE.Group();
    isRequestCurrent;
    onClose;
    onControlIntent;
    isDeveloperModeEnabled;
    onDeveloperUnlockRequest;
    badgeRoot;
    developerUnlockBadgeScopeRoot = null;
    developerUnlockBadgePrimitive = null;
    developerUnlockBadgeTexture = null;
    developerUnlockBadgeVisibleMaterial = null;
    developerUnlockBadgeAnimationPhase = 'absent';
    developerUnlockBadgeAnimationElapsedSeconds = 0;
    developerUnlockBadgeAnimationStartScale = 0;
    developerUnlockBadgeSettingsInteractionActive = false;
    developerUnlockBadgeSectionActive = false;
    developerUnlockBadgeRevealVisible = false;
    developerUnlockClickCount = 0;
    developerUnlockLastClickAtMs = -Infinity;
    developerUnlockRequestCount = 0;
    developerSettingsCohortState = 'locked';
    targetWidthMeters;
    targetHeightMeters;
    panels = {};
    scaleModes = {
        settings: 'default',
        accessibility: 'default',
    };
    scratchWorldPoint = new THREE.Vector3();
    activeToken = null;
    activeKind = null;
    disposed = false;
    loadState = {
        settings: 'unloaded',
        accessibility: 'unloaded',
    };
    loadAttempts = { settings: 0, accessibility: 0 };
    acceptedRequests = 0;
    staleCompletionsDiscarded = 0;
    closeCount = 0;
    controlActivationCount = 0;
    controlDragUpdateCount = 0;
    scaleModeChangeCount = 0;
    openAnimationActive = false;
    openAnimationElapsedSeconds = 0;
    openAnimationKind = null;
    openAnimationReason = 'none';
    closeAnimationActive = false;
    closeAnimationElapsedSeconds = 0;
    closeAnimationStartScale = 1;
    closeAnimationReason = 'none';
    lastReason = 'constructed-dormant';
    constructor(options) {
        this.pointerSettingsState = {};
        this.pointerStateListener = (event) => {
            this.pointerSettingsState = event.detail ?? {};
            Object.entries(this.pointerSettingsState).forEach(([id, value]) => this.setControlPreviewValue('settings', id, value, true));
        };
        globalThis.addEventListener?.('jamos:xr-hand-pointer-state', this.pointerStateListener);
        globalThis.dispatchEvent?.(new CustomEvent('jamos:xr-hand-pointer-state-request'));
        this.isRequestCurrent = options.isRequestCurrent;
        this.onClose = options.onClose;
        this.onControlIntent = options.onControlIntent ?? (() => { });
        this.isDeveloperModeEnabled = options.isDeveloperModeEnabled ?? (() => false);
        this.onDeveloperUnlockRequest = options.onDeveloperUnlockRequest ?? (() => false);
        this.developerSettingsCohortState = this.isDeveloperModeEnabled() === true ? 'enabled' : 'locked';
        this.badgeRoot = options.badgeRoot ?? null;
        this.targetWidthMeters = Math.max(0.2, options.targetWidthMeters ?? DEFAULT_TARGET_WIDTH_METERS);
        this.targetHeightMeters = Math.max(0.2, options.targetHeightMeters ?? DEFAULT_TARGET_HEIGHT_METERS);
        this.root.name = 'XRSettingsAccessibilityAuthoredRoot';
        this.placementRoot.name = 'XRSettingsAccessibilityPlacementRoot';
        this.modeScaleRoot.name = 'XRSettingsAccessibilityModeScaleRoot';
        this.centeringRoot.name = 'XRSettingsAccessibilityCenteringRoot';
        this.root.visible = false;
        this.root.userData.jamosXRSemanticRole = 'settings-accessibility-authored-overlay';
        this.root.userData.jamosXRVisualOwner = 'XRSettingsAccessibilityAuthoredPresenter';
        this.root.userData.jamosXRLogicOwner = 'XRSettingsAccessibilityAuthoredPresenter';
        this.root.userData.jamosXRLoadAuthority = 'explicit-authored-overlay-request-token-only';
        this.root.userData.jamosXRNoGeneratedText = true;
        this.root.userData.jamosXRNoGeneratedToggleVisuals = true;
        this.root.userData.jamosXRNoLegacyGeneratedPanelFallback = true;
        this.root.userData.jamosXRScaleControlArchitecture = 'panel-glb-maximize-plus-separate-return-default-accessory-glb';
        this.root.userData.jamosXRWrapperHierarchy = [this.root.name, this.placementRoot.name, this.modeScaleRoot.name, this.centeringRoot.name];
        markXRFrontStagePanelAuthority(this.root, 'xr-settings-accessibility-scroll-ready-panel', 'authored-scroll-ready-presenter-constructor');
        this.placementRoot.userData.jamosXRTransformAuthority = 'front-stage-overlay-slot-local-placement-and-width-height-fit';
        this.placementRoot.userData.jamosXRDepthNormalizationAllowed = false;
        this.modeScaleRoot.userData.jamosXRTransformAuthority = 'xr-settings-accessibility-mode-scale-1x-or-3x-entire-panel-hierarchy';
        this.centeringRoot.userData.jamosXRTransformAuthority = 'authored-panel-bounds-centering-only';
        this.centeringRoot.userData.jamosXRScaleInheritanceAuthority = 'all-authored-panel-visuals-scroll-content-and-primitive-proxies-inherit-mode-scale-root';
        this.root.add(this.placementRoot);
        this.placementRoot.add(this.modeScaleRoot);
        this.modeScaleRoot.add(this.centeringRoot);
        options.parent.add(this.root);
        this.reapplyPlacement();
    }
    async requestOpen(token) {
        if (this.disposed)
            return false;
        this.cancelCloseAnimation('explicit-open-cancels-close');
        this.cancelOpenAnimation('explicit-open-restarts-entry', false);
        this.root.scale.setScalar(PANEL_CLOSED_SCALE);
        this.root.updateMatrix();
        this.activeToken = token;
        this.activeKind = token.panelKind;
        this.hideAllPanels('request-switch-before-load');
        // Secret Developer XR Access is owned by the XR Settings *section*, not
        // by this panel/card request. Opening, closing, loading, or switching the
        // authored Settings/Accessibility panel must not spawn or destroy it.
        this.lastReason = `explicit-${token.panelKind}-open-request`;
        this.root.userData.jamosXRActiveRequestGeneration = token.requestGeneration;
        this.root.userData.jamosXRActivePanelKind = token.panelKind;
        this.root.userData.jamosXRActiveRequestSource = token.source;
        if (!this.isTokenCurrent(token))
            return false;
        const cached = this.panels[token.panelKind];
        if (cached) {
            this.acceptedRequests += 1;
            this.showPanel(token.panelKind, 'cached-explicit-request');
            if (!cached.scaleAction)
                void this.installScaleActionBindingForRecord(token.panelKind, cached);
            return true;
        }
        // The core authored panel is the spawn authority. Optional scale-control
        // accessories must never gate panel instantiation, scrolling, close-button
        // interaction, or primitive-proxy registration.
        const config = PANEL_CONFIG[token.panelKind];
        this.loadState[token.panelKind] = 'loading';
        this.loadAttempts[token.panelKind] += 1;
        this.lastReason = `${token.panelKind}-core-panel-loading`;
        const prototype = await sharedJamOSXRAssetRegistry.ensure(config.assetId);
        if (!this.isTokenCurrent(token)) {
            this.staleCompletionsDiscarded += 1;
            this.lastReason = 'stale-completion-discarded-after-panel-asset-await';
            return false;
        }
        if (!prototype) {
            this.loadState[token.panelKind] = 'failed';
            this.lastReason = `${token.panelKind}-authored-panel-asset-load-failed`;
            return false;
        }
        const instance = sharedJamOSXRAssetRegistry.createInstance(config.assetId, {
            name: token.panelKind === 'settings'
                ? 'XRSettingsScrollReadyPanelInstance'
                : 'XRAccessibilityScrollReadyPanelInstance',
        });
        if (!instance) {
            this.loadState[token.panelKind] = 'failed';
            this.lastReason = `${token.panelKind}-authored-instance-create-failed-no-fallback`;
            return false;
        }
        if (!this.isTokenCurrent(token)) {
            this.staleCompletionsDiscarded += 1;
            sharedJamOSXRAssetRegistry.releaseInstance(instance);
            this.lastReason = 'stale-completion-discarded-before-mount';
            return false;
        }
        const panelRoot = findExactNamedNode(instance, config.panelRootName);
        const headerTitleRoot = findExactNamedNode(instance, config.headerTitleRootName);
        const closeRoot = findExactNamedNode(instance, config.closeRootName);
        const viewportRoot = findExactNamedNode(instance, config.viewportRootName);
        const rowContentRoot = findExactNamedNode(instance, config.rowContentRootName);
        const clipBounds = findExactNamedNode(instance, config.clipBoundsName);
        const panelHitbox = findExactNamedNode(instance, config.panelHitboxName);
        if (!panelRoot || !headerTitleRoot || !closeRoot || !viewportRoot || !rowContentRoot || !clipBounds || !panelHitbox) {
            sharedJamOSXRAssetRegistry.releaseInstance(instance);
            this.loadState[token.panelKind] = 'failed';
            this.lastReason = `${token.panelKind}-required-authored-node-missing`;
            return false;
        }
        enforceXRFrontStageDepthTestInvariant(instance, 'xr-settings-accessibility-scroll-ready-panel', `${token.panelKind}-authored-instance-mounted`);
        this.centeringRoot.add(instance);
        const fitted = this.applyAuthoredBoundsFit(instance, panelRoot);
        if (!fitted) {
            sharedJamOSXRAssetRegistry.releaseInstance(instance);
            instance.parent?.remove(instance);
            this.loadState[token.panelKind] = 'failed';
            this.lastReason = `${token.panelKind}-authored-bounds-fit-failed`;
            return false;
        }
        const record = {
            instance,
            panelRoot,
            headerTitleRoot,
            headerGlowTarget: {
                id: `xr-${token.panelKind}-authored-panel-title-glow`,
                kind: 'xr-settings-accessibility-panel-title-glow',
                object: headerTitleRoot,
                root: headerTitleRoot,
                layer: 'XR_UI_TARGETS',
                priority: 0,
                acceptedModalities: ['controller'],
                acceptedInteractionTypes: ['ray-hover'],
                hoverTarget: {
                    id: `xr-${token.panelKind}-authored-panel-title-glow`,
                    type: 'panel-title',
                    source: config.headerTitleRootName,
                },
                hoverVisual: createAuthoredPanelTitleHoverDescriptor(token.panelKind, headerTitleRoot),
            },
            headerGlowSources: new Set(),
            closeRoot,
            viewportRoot,
            rowContentRoot,
            clipBounds,
            panelHitbox,
            proxies: [],
            targetRegistrations: [],
            targetsAttached: false,
            scrollPanel: null,
            controls: new Map(),
            developerReservedSlots: null,
            closeFeedback: null,
            activeSliderId: null,
            activeSliderSourceId: null,
            rawBounds: fitted.rawBounds,
            fittedScale: fitted.scale,
            scaleActionCore: null,
            scaleAction: null,
            scaleActionLoadPending: false,
            scaleAccessoryPrototypeReady: false,
            scaleAccessoryLoadFailed: false,
            pendingScaleRequest: null,
            coreScaleTransition: null,
            dynamicSettingsLabelRevision: 0,
        };
        headerTitleRoot.userData.jamosXRHoverGlowRole = 'text';
        headerTitleRoot.userData.jamosXRHoverGlowOwnership = 'associated-panel-hover-title-only';
        headerTitleRoot.userData.jamosXRHoverGlowHelperPanelsAllowed = false;
        this.panels[token.panelKind] = record;
        this.installHandPointerSettingRows(token.panelKind, record);
        this.prepareScrollContract(token.panelKind, record);
        this.installRowScrollPanel(token.panelKind, record);
        this.installCoreScaleActionTarget(token.panelKind, record);
        this.installInteractionTargets(token.panelKind, record);
        Object.entries(this.pointerSettingsState).forEach(([id, value]) => this.setControlPreviewValue('settings', id, value));
        if (!this.isTokenCurrent(token)) {
            this.staleCompletionsDiscarded += 1;
            this.unmountPanel(token.panelKind, 'stale-completion-discarded-after-core-mount');
            return false;
        }
        this.loadState[token.panelKind] = 'loaded';
        this.acceptedRequests += 1;
        sharedXRAuthoredMeshCounterpartRegistry.bindRoot(config.counterpartKey, instance, 'authored');
        this.showPanel(token.panelKind, 'first-explicit-request-loaded');
        // Non-blocking and non-fatal: the panel, row-scrolling system, authored
        // controls, close button, and every primitive proxy are already mounted.
        void this.installScaleActionBindingForRecord(token.panelKind, record);
        return true;
    }
    requestClose(reason = 'overlay-state-reset', animate = true) {
        const wasOpen = this.root.visible
            || this.activeToken !== null
            || this.activeKind !== null
            || this.openAnimationActive
            || this.closeAnimationActive;
        this.cancelOpenAnimation(`${reason}:close-cancels-entry`, true);
        this.activeToken = null;
        this.activeKind = null;
        if (!wasOpen)
            return;
        if (!this.closeAnimationActive)
            this.closeCount += 1;
        this.lastReason = reason;
        this.root.userData.jamosXRInputActive = false;
        this.root.userData.jamosXRActivePanelKind = null;
        this.quiescePanelsForClose(reason);
        if (!animate || this.disposed || !this.root.visible) {
            this.finishCloseAnimation(`${reason}:immediate`);
            return;
        }
        if (this.closeAnimationActive) {
            this.closeAnimationReason = reason;
            return;
        }
        this.closeAnimationActive = true;
        this.closeAnimationElapsedSeconds = 0;
        this.closeAnimationStartScale = Math.max(PANEL_CLOSED_SCALE, Number(this.root.scale.x) || 1);
        this.closeAnimationReason = reason;
        this.root.userData.jamosXRCloseAnimation = {
            phase: 'closing',
            reason,
            durationSeconds: PANEL_CLOSE_ANIMATION_SECONDS,
        };
        this.lastReason = `${reason}:close-animation-started`;
    }
    invalidateForSectionChange(_revision) {
        this.exitDeveloperUnlockBadgeSettingsSectionScope('settings-section-exit');
        this.requestClose('settings-section-exit');
    }
    invalidateForSessionEnd(_revision) {
        this.developerUnlockBadgeSectionActive = false;
        this.setDeveloperUnlockBadgeSettingsInteractionActive(false, 'xr-session-end:secret-developer-xr-access-input-off');
        this.resetDeveloperUnlockSequence('xr-session-end');
        this.requestClose('xr-session-end', false);
        this.scaleModes.settings = 'default';
        this.scaleModes.accessibility = 'default';
        for (const kind of ['settings', 'accessibility']) {
            const record = this.panels[kind];
            if (record) {
                this.applyScaleModeImmediate(kind, record, 'default', 'xr-session-end-reset-default-scale');
            }
        }
        this.modeScaleRoot.scale.setScalar(DEFAULT_SCALE_MULTIPLIER);
        this.modeScaleRoot.updateMatrixWorld(true);
    }
    reapplyPlacement() {
        this.root.position.set(0, 0, 0);
        this.root.quaternion.identity();
        if (!this.openAnimationActive && !this.closeAnimationActive) {
            this.root.scale.setScalar(this.root.visible ? 1 : PANEL_CLOSED_SCALE);
        }
        this.placementRoot.position.set(0, 0, 0);
        this.placementRoot.quaternion.identity();
        this.root.userData.jamosXRPanelPlacementAuthority = 'XROverlayPanelSlot-local-origin';
        this.root.userData.jamosXRPanelScalePolicy = 'per-authored-panel-width-height-fit-no-depth-limit';
    }
    getInteractiveRoots() {
        const record = this.getActiveRecord();
        if (!record)
            return [];
        return record.proxies.filter((proxy) => proxy.visible && !proxy.userData.ignoreXRRaycast);
    }
    claimDirectionalInput(controllers, nowMs) {
        const record = this.getActiveRecord();
        if (!record)
            return { kind: 'passed', reason: 'settings-accessibility-not-visible-or-current' };
        if (record.activeSliderId)
            return { kind: 'consumed', reason: `settings-accessibility-slider-drag:${record.activeSliderId}` };
        return record.scrollPanel?.claimDirectionalInput(controllers, nowMs)
            ?? { kind: 'passed', reason: 'settings-accessibility-scroll-panel-missing' };
    }
    update(dtSeconds, nowMs) {
        const clampedDt = Math.max(0, Math.min(0.1, dtSeconds));
        this.updateDeveloperUnlockBadgeAnimation(clampedDt);
        if (this.closeAnimationActive) {
            this.updateCloseAnimation(clampedDt);
            return;
        }
        if (this.openAnimationActive) {
            this.updateOpenAnimation(clampedDt);
            return;
        }
        const record = this.getActiveRecord();
        if (!record)
            return;
        record.scrollPanel?.update(nowMs);
        this.updateScaleAction(record, clampedDt);
        this.updateControlAnimations(record, clampedDt);
    }
    hasActiveRowScrollWork() {
        if (this.openAnimationActive || this.closeAnimationActive || this.developerUnlockBadgeAnimationPhase === 'spawning' || this.developerUnlockBadgeAnimationPhase === 'unspawning')
            return true;
        const record = this.getActiveRecord();
        if (!record)
            return false;
        return !!record.scrollPanel?.hasActiveFrameWork()
            || this.hasControlAnimationWork(record)
            || this.hasScaleActionWork(record);
    }
    getSettingsScaleMode() {
        return this.scaleModes.settings;
    }
    getAccessibilitySettingsScaleMode() {
        return this.scaleModes.accessibility;
    }
    setSettingsScaleMode(mode, animate = true) {
        return this.setScaleMode('settings', mode, animate, 'settings-scale-mode-api');
    }
    setAccessibilitySettingsScaleMode(mode, animate = true) {
        return this.setScaleMode('accessibility', mode, animate, 'accessibility-settings-scale-mode-api');
    }
    /**
     * Future wiring boundary. This updates only the already-loaded authored
     * control visual and local preview state; it does not mutate any Jam OS
     * setting or dispatch a control intent.
     */
    setControlPreviewValue(kind, controlId, value, animate = false) {
        const binding = this.panels[kind]?.controls.get(controlId);
        if (!binding)
            return false;
        if (binding.type === 'toggle') {
            binding.value = !!value;
            binding.targetOffsetX = binding.value ? binding.onOffsetX : binding.offOffsetX;
            binding.node.userData.jamosXRPreviewToggleValue = binding.value;
            this.applyToggleColorState(binding);
            if (!animate) {
                binding.currentOffsetX = binding.targetOffsetX;
                this.applyToggleOffset(binding, binding.currentOffsetX);
            }
            return true;
        }
        const normalized = THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
        binding.value = normalized;
        binding.node.userData.jamosXRPreviewSliderValue = normalized;
        this.applySliderValue(binding, normalized);
        return true;
    }
    getControlPreviewValue(kind, controlId) {
        return this.panels[kind]?.controls.get(controlId)?.value ?? null;
    }
    getReport() {
        const reportPanel = (kind) => {
            const record = this.panels[kind];
            return {
                assetId: PANEL_CONFIG[kind].assetId,
                loadState: this.loadState[kind],
                loadAttempts: this.loadAttempts[kind],
                loaded: !!record,
                visible: !!record?.instance.visible,
                targetCount: record?.proxies.length ?? 0,
                targetsAttached: record?.targetsAttached ?? false,
                activeSliderId: record?.activeSliderId ?? null,
                previewValues: record ? Object.fromEntries(Array.from(record.controls.entries()).map(([id, binding]) => [id, binding.value])) : {},
                controlAnimationActive: record ? this.hasControlAnimationWork(record) : false,
                scaleAnimationActive: record ? this.hasScaleActionWork(record) : false,
                scaleMode: this.scaleModes[kind],
                scaleActionReady: !!record?.scaleAction,
                coreMaximizeTargetReady: !!record?.scaleActionCore,
                scaleActionLoadPending: !!record?.scaleActionLoadPending,
                scaleAccessoryPrototypeReady: !!record?.scaleAccessoryPrototypeReady,
                scaleAccessoryLoadFailed: !!record?.scaleAccessoryLoadFailed,
                scaleAccessoryRuntimeInstanceCreated: !!record?.scaleAction?.returnDefaultButtonInstance,
                scaleAccessoryArchitecture: 'panel-glb-maximize-plus-separate-return-default-accessory-glb',
                pendingScaleRequest: record?.pendingScaleRequest?.mode ?? null,
                scalePhase: record?.scaleAction?.phase
                    ?? record?.coreScaleTransition?.phase
                    ?? (this.scaleModes[kind] === 'maximized' ? 'maximized-idle' : 'default-idle'),
                scaleMultiplier: record?.scaleAction?.currentScaleMultiplier
                    ?? record?.coreScaleTransition?.currentScaleMultiplier
                    ?? (this.scaleModes[kind] === 'maximized' ? MAXIMIZED_SCALE_MULTIPLIER : DEFAULT_SCALE_MULTIPLIER),
                scaleControlSlotName: record?.scaleAction?.slotRoot.name ?? record?.scaleActionCore?.slotRoot.name ?? null,
                scaleControlAnchorStatic: !!(record?.scaleAction?.slotRoot.userData.jamosXRStaticScaleControlAnchor
                    ?? record?.scaleActionCore?.slotRoot.userData.jamosXRStaticScaleControlAnchor),
                activeScaleAction: record?.scaleAction?.activeAction
                    ?? record?.coreScaleTransition?.activeAction
                    ?? (this.scaleModes[kind] === 'maximized' ? 'return-default' : 'maximize'),
                maximizingScaleButtonVisible: !!(record?.scaleAction?.maximizingRoot.visible ?? record?.scaleActionCore?.maximizingRoot.visible),
                returnDefaultScaleButtonVisible: !!record?.scaleAction?.returnDefaultRoot.visible,
                maximizingScaleProxyRegistered: !!(record?.scaleAction?.maximizingProxy ?? record?.scaleActionCore?.maximizingProxy),
                returnDefaultScaleProxyRegistered: !!record?.scaleAction?.returnDefaultProxy,
                returnDefaultScaleMeshAnchorName: record?.scaleAction?.returnDefaultRoot.userData.jamosXRStaticScaleControlAnchor ?? null,
                returnDefaultScaleProxyAnchorName: record?.scaleAction?.returnDefaultProxy.userData.jamosXRStaticScaleControlAnchor ?? null,
                returnDefaultScaleAnchorAlignmentVerified: !!record?.scaleAction?.returnDefaultRoot.userData.jamosXRScaleAccessoryAnchorAlignmentVerified,
                rawBounds: record?.rawBounds ?? null,
                fittedScale: record?.fittedScale ?? null,
                viewportRoot: record?.viewportRoot.name ?? null,
                rowContentRoot: record?.rowContentRoot.name ?? null,
                clipBounds: record?.clipBounds.name ?? null,
                panelHitbox: record?.panelHitbox.name ?? null,
                rowScroll: record?.scrollPanel?.getDiagnostics?.() ?? null,
                frontStageDepthInvariant: getXRFrontStageDepthTestInvariantReport(record?.instance),
            };
        };
        return {
            visible: this.root.visible,
            activeKind: this.activeKind,
            activeRequestGeneration: this.activeToken?.requestGeneration ?? null,
            acceptedRequests: this.acceptedRequests,
            staleCompletionsDiscarded: this.staleCompletionsDiscarded,
            closeCount: this.closeCount,
            openAnimation: {
                active: this.openAnimationActive,
                elapsedSeconds: this.openAnimationElapsedSeconds,
                durationSeconds: PANEL_OPEN_ANIMATION_SECONDS,
                panelKind: this.openAnimationKind,
                reason: this.openAnimationReason,
                scale: this.root.scale.x,
                interactionPolicy: 'disabled-until-entry-settles',
            },
            closeAnimation: {
                active: this.closeAnimationActive,
                elapsedSeconds: this.closeAnimationElapsedSeconds,
                durationSeconds: PANEL_CLOSE_ANIMATION_SECONDS,
                reason: this.closeAnimationReason,
                scale: this.root.scale.x,
            },
            controlActivationCount: this.controlActivationCount,
            developerUnlock: {
                clickCount: this.developerUnlockClickCount,
                requiredClicks: XR_DEVELOPER_UNLOCK_CLICK_THRESHOLD,
                clickWindowMs: XR_DEVELOPER_UNLOCK_CLICK_WINDOW_MS,
                requestCount: this.developerUnlockRequestCount,
                scope: 'xr-settings-section-panel-independent',
                badgeProxy: {
                    created: !!this.developerUnlockBadgePrimitive,
                    asset: SETTINGS_DEVELOPER_BADGE_PROXY_TEXTURE_URL,
                    targetId: 'xr-settings-jamos-badge-unlock-proxy',
                    parentName: this.developerUnlockBadgeScopeRoot?.parent?.name ?? null,
                    spawned: !!this.developerUnlockBadgePrimitive,
                    objectVisibleForRaycast: this.developerUnlockBadgeScopeRoot?.visible === true,
                    visuallyRevealed: this.developerUnlockBadgeRevealVisible,
                    revealClick: XR_DEVELOPER_UNLOCK_REVEAL_CLICK,
                    permanentInvisibleByDefault: true,
                    primsVisibilityDependency: false,
                    inputActive: this.developerUnlockBadgePrimitive?.userData?.jamosXRInputActive === true,
                    settingsSectionActive: this.developerUnlockBadgeSectionActive,
                    settingsInteractionActive: this.developerUnlockBadgeSettingsInteractionActive,
                    animationPhase: this.developerUnlockBadgeAnimationPhase,
                    animationScale: this.developerUnlockBadgeScopeRoot?.scale?.x ?? null,
                    localPosition: this.developerUnlockBadgeScopeRoot?.position?.toArray?.() ?? null,
                },
            },
            controlDragUpdateCount: this.controlDragUpdateCount,
            scaleModeChangeCount: this.scaleModeChangeCount,
            lastReason: this.lastReason,
            wrapperHierarchy: [this.root.name, this.placementRoot.name, this.modeScaleRoot.name, this.centeringRoot.name],
            placementAuthority: 'direct-child-of-XROverlayPanelSlot',
            generatedTextActive: false,
            generatedToggleVisualsActive: false,
            legacyGeneratedPanelAssetsActive: false,
            settings: reportPanel('settings'),
            accessibility: reportPanel('accessibility'),
        };
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        globalThis.removeEventListener?.('jamos:xr-hand-pointer-state', this.pointerStateListener);
        this.requestClose('presenter-dispose', false);
        this.unmountPanel('settings', 'presenter-dispose');
        this.unmountPanel('accessibility', 'presenter-dispose');
        this.disposeDeveloperUnlockBadgePrimitive();
        this.root.parent?.remove(this.root);
    }
    startOpenAnimation(kind, record, reason) {
        this.cancelOpenAnimation(`${reason}:replace-entry-animation`, false);
        this.openAnimationActive = true;
        this.openAnimationElapsedSeconds = 0;
        this.openAnimationKind = kind;
        this.openAnimationReason = reason;
        this.root.scale.setScalar(PANEL_CLOSED_SCALE);
        this.root.updateMatrix();
        this.root.userData.jamosXROpenAnimation = {
            phase: 'opening',
            panelKind: kind,
            reason,
            durationSeconds: PANEL_OPEN_ANIMATION_SECONDS,
            interactionPolicy: 'disabled-until-entry-settles',
        };
        this.deactivatePanelInteractionForOpen(kind, record, reason);
        this.lastReason = `${reason}:open-animation-started`;
    }
    updateOpenAnimation(dtSeconds) {
        this.openAnimationElapsedSeconds += dtSeconds;
        const linear = THREE.MathUtils.clamp(this.openAnimationElapsedSeconds / PANEL_OPEN_ANIMATION_SECONDS, 0, 1);
        let nextScale;
        if (linear <= 0.68) {
            const t = THREE.MathUtils.clamp(linear / 0.68, 0, 1);
            const eased = t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
            nextScale = THREE.MathUtils.lerp(PANEL_CLOSED_SCALE, PANEL_OPEN_OVERSHOOT_SCALE, eased);
        }
        else if (linear <= 0.86) {
            const t = THREE.MathUtils.clamp((linear - 0.68) / 0.18, 0, 1);
            const smooth = t * t * (3 - 2 * t);
            nextScale = THREE.MathUtils.lerp(PANEL_OPEN_OVERSHOOT_SCALE, PANEL_OPEN_SETTLE_SCALE, smooth);
        }
        else {
            const t = THREE.MathUtils.clamp((linear - 0.86) / 0.14, 0, 1);
            const smooth = t * t * (3 - 2 * t);
            nextScale = THREE.MathUtils.lerp(PANEL_OPEN_SETTLE_SCALE, 1, smooth);
        }
        this.root.scale.setScalar(Math.max(PANEL_CLOSED_SCALE, nextScale));
        this.root.updateMatrix();
        if (linear < 1)
            return;
        this.finishOpenAnimation(`${this.openAnimationReason}:open-animation-complete`);
    }
    finishOpenAnimation(reason) {
        const kind = this.openAnimationKind;
        this.openAnimationActive = false;
        this.openAnimationElapsedSeconds = PANEL_OPEN_ANIMATION_SECONDS;
        this.openAnimationKind = null;
        this.root.scale.setScalar(1);
        this.root.updateMatrix();
        if (!kind) {
            this.root.userData.jamosXROpenAnimation = null;
            return;
        }
        const record = this.panels[kind];
        const token = this.activeToken;
        if (!record || !token || token.panelKind !== kind || !this.isTokenCurrent(token) || !this.root.visible) {
            this.root.userData.jamosXROpenAnimation = {
                phase: 'cancelled-stale',
                panelKind: kind,
                reason,
                durationSeconds: PANEL_OPEN_ANIMATION_SECONDS,
            };
            this.requestClose(`${reason}:stale-open-completion`, false);
            return;
        }
        this.root.userData.jamosXROpenAnimation = {
            phase: 'open',
            panelKind: kind,
            reason,
            durationSeconds: PANEL_OPEN_ANIMATION_SECONDS,
            interactionPolicy: 'enabled-after-entry-settled',
        };
        this.activatePanelInteractionAfterOpen(kind, record, reason);
        this.lastReason = reason;
    }
    cancelOpenAnimation(reason, preserveCurrentScale) {
        if (!this.openAnimationActive)
            return;
        this.openAnimationActive = false;
        this.openAnimationElapsedSeconds = 0;
        this.openAnimationKind = null;
        this.openAnimationReason = reason;
        if (!preserveCurrentScale) {
            this.root.scale.setScalar(PANEL_CLOSED_SCALE);
            this.root.updateMatrix();
        }
        this.root.userData.jamosXROpenAnimation = {
            phase: 'cancelled',
            reason,
            preservedLiveScale: preserveCurrentScale,
            scale: this.root.scale.x,
        };
    }
    deactivatePanelInteractionForOpen(kind, record, reason) {
        this.root.userData.jamosXRInputActive = false;
        this.detachPanelTargets(record);
        record.scrollPanel?.setActive(false, `${reason}:opening-animation`);
        for (const proxy of record.proxies) {
            if (proxy.userData.jamosXRPrimitiveProxyGroup !== XR_SETTINGS_ACCESSIBILITY_ROW_SCROLL_PROXY_GROUP) {
                proxy.visible = true;
            }
            proxy.userData.jamosXRInputActive = false;
            proxy.userData.ignoreXRRaycast = true;
            proxy.userData.jamosXRHovered = false;
            proxy.userData.jamosXRPressed = false;
            notifyXRInteractionTargetStateChanged(proxy, `${reason}:opening-animation-input-disabled`);
        }
        this.updateScaleActionVisibility(record);
        record.panelRoot.userData.jamosXREntryAnimationPanelKind = kind;
    }
    activatePanelInteractionAfterOpen(kind, record, reason) {
        this.root.userData.jamosXRInputActive = true;
        for (const proxy of record.proxies) {
            if (proxy.userData.jamosXRPrimitiveProxyGroup === XR_SETTINGS_ACCESSIBILITY_ROW_SCROLL_PROXY_GROUP)
                continue;
            proxy.visible = true;
            proxy.userData.jamosXRInputActive = true;
            proxy.userData.ignoreXRRaycast = false;
            notifyXRInteractionTargetStateChanged(proxy, `${reason}:entry-settled-input-enabled`);
        }
        record.scrollPanel?.setActive(true, `${reason}:entry-settled`);
        this.attachPanelTargets(record);
        this.updateScaleActionVisibility(record);
        this.root.updateMatrixWorld(true);
        record.panelRoot.userData.jamosXREntryAnimationPanelKind = kind;
        record.panelRoot.userData.jamosXREntryAnimationSettled = true;
    }
    quiescePanelsForClose(reason) {
        this.resetDeveloperUnlockSequence(`${reason}:panel-closing`);
        for (const kind of ['settings', 'accessibility']) {
            const record = this.panels[kind];
            if (!record)
                continue;
            this.clearPanelHeaderHover(record);
            this.detachPanelTargets(record);
            record.scrollPanel?.setActive(false, `${reason}:close-animation`);
            for (const proxy of record.proxies) {
                proxy.userData.jamosXRInputActive = false;
                proxy.userData.ignoreXRRaycast = true;
                proxy.userData.jamosXRHovered = false;
                proxy.userData.jamosXRPressed = false;
                notifyXRInteractionTargetStateChanged(proxy, `${reason}:close-animation-input-disabled`);
            }
        }
    }
    updateCloseAnimation(dtSeconds) {
        this.closeAnimationElapsedSeconds += dtSeconds;
        const linear = THREE.MathUtils.clamp(this.closeAnimationElapsedSeconds / PANEL_CLOSE_ANIMATION_SECONDS, 0, 1);
        const anticipationEnd = 0.18;
        let nextScale;
        if (linear <= anticipationEnd) {
            const t = linear / anticipationEnd;
            const smooth = t * t * (3 - 2 * t);
            nextScale = THREE.MathUtils.lerp(this.closeAnimationStartScale, this.closeAnimationStartScale * 1.035, smooth);
        }
        else {
            const t = (linear - anticipationEnd) / (1 - anticipationEnd);
            nextScale = THREE.MathUtils.lerp(this.closeAnimationStartScale * 1.035, PANEL_CLOSED_SCALE, t * t * t);
        }
        this.root.scale.setScalar(Math.max(PANEL_CLOSED_SCALE, nextScale));
        this.root.updateMatrix();
        if (linear < 1)
            return;
        this.finishCloseAnimation(`${this.closeAnimationReason}:close-animation-complete`);
    }
    cancelCloseAnimation(reason) {
        if (!this.closeAnimationActive)
            return;
        this.closeAnimationActive = false;
        this.closeAnimationElapsedSeconds = 0;
        this.closeAnimationReason = reason;
        this.root.userData.jamosXRCloseAnimation = null;
    }
    finishCloseAnimation(reason) {
        this.cancelOpenAnimation(`${reason}:close-finalize-cancels-entry`, true);
        this.closeAnimationActive = false;
        this.closeAnimationElapsedSeconds = PANEL_CLOSE_ANIMATION_SECONDS;
        this.root.scale.setScalar(1);
        this.root.updateMatrix();
        this.root.visible = false;
        this.root.userData.jamosXRInputActive = false;
        this.root.userData.jamosXRActivePanelKind = null;
        this.root.userData.jamosXRCloseAnimation = {
            phase: 'closed',
            reason,
            durationSeconds: PANEL_CLOSE_ANIMATION_SECONDS,
        };
        this.hideAllPanels(reason);
        this.lastReason = reason;
    }
    isTokenCurrent(token) {
        return !this.disposed
            && this.activeToken?.requestGeneration === token.requestGeneration
            && this.activeToken.panelKind === token.panelKind
            && this.isRequestCurrent(token);
    }
    applyAuthoredBoundsFit(instance, panelRoot) {
        this.centeringRoot.position.set(0, 0, 0);
        this.placementRoot.scale.setScalar(1);
        this.modeScaleRoot.scale.setScalar(DEFAULT_SCALE_MULTIPLIER);
        this.root.updateWorldMatrix(true, true);
        const bounds = getBoundsRelativeTo(panelRoot, this.centeringRoot) ?? getBoundsRelativeTo(instance, this.centeringRoot);
        if (!bounds)
            return null;
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const scale = Math.min(this.targetWidthMeters / Math.max(0.0001, size.x), this.targetHeightMeters / Math.max(0.0001, size.y));
        this.centeringRoot.position.set(-center.x, -center.y, -center.z);
        this.placementRoot.scale.setScalar(scale);
        this.root.updateWorldMatrix(true, true);
        return {
            scale,
            rawBounds: {
                min: bounds.min.toArray(),
                max: bounds.max.toArray(),
                size: size.toArray(),
                center: center.toArray(),
            },
        };
    }
    ensureScaleControlAnchor(kind, record, maximizingRoot) {
        const existing = record.scaleAction?.slotRoot ?? record.scaleActionCore?.slotRoot ?? null;
        if (existing)
            return existing;
        const authoredParent = maximizingRoot.parent ?? record.closeRoot.parent ?? record.panelRoot;
        if (!authoredParent)
            return null;
        const anchor = new THREE.Group();
        anchor.name = kind === 'settings'
            ? 'XRSettingsPanelScaleControlAnchor'
            : 'XRAccessibilitySettingsPanelScaleControlAnchor';
        anchor.position.copy(maximizingRoot.position);
        anchor.quaternion.copy(maximizingRoot.quaternion);
        anchor.scale.copy(maximizingRoot.scale);
        anchor.userData.jamosXRSemanticRole = `xr-${kind}-panel-scale-control-anchor`;
        anchor.userData.jamosXRTransformAuthority = 'exact-authored-maximize-button-static-transform';
        anchor.userData.jamosXRScaleControlPanelKind = kind;
        anchor.userData.jamosXRStaticScaleControlAnchor = true;
        anchor.userData.jamosXRScaleInheritanceChain = [
            this.modeScaleRoot.name,
            this.centeringRoot.name,
            anchor.name,
        ];
        authoredParent.add(anchor);
        maximizingRoot.removeFromParent();
        anchor.add(maximizingRoot);
        maximizingRoot.position.set(0, 0, 0);
        maximizingRoot.quaternion.identity();
        maximizingRoot.scale.set(1, 1, 1);
        maximizingRoot.updateMatrix();
        anchor.updateMatrixWorld(true);
        return anchor;
    }
    installCoreScaleActionTarget(kind, record) {
        if (record.scaleActionCore || record.scaleAction)
            return false;
        const maximizingRoot = findExactNamedNode(record.instance, MAXIMIZING_SCALE_BUTTON_ROOT_NAME);
        if (!maximizingRoot) {
            this.lastReason = `${kind}-authored-maximize-button-missing-core-panel-remains-functional`;
            return false;
        }
        const scaleControlAnchor = this.ensureScaleControlAnchor(kind, record, maximizingRoot);
        if (!scaleControlAnchor) {
            this.lastReason = `${kind}-scale-control-anchor-create-failed`;
            return false;
        }
        const maximizingProxy = this.createProxyForNode(maximizingRoot, `${kind}-core-maximizing-scale`, 'xr-settings-maximizing-scale-button', 940, 1.16, 0.06);
        if (!maximizingProxy) {
            this.lastReason = `${kind}-core-maximize-proxy-create-failed`;
            return false;
        }
        scaleControlAnchor.attach(maximizingProxy);
        maximizingProxy.name = kind === 'settings'
            ? 'XRSettingsPanelCoreMaximizingScaleProxy'
            : 'XRAccessibilitySettingsPanelCoreMaximizingScaleProxy';
        maximizingProxy.userData.jamosXRScaleControlPanelKind = kind;
        maximizingProxy.userData.jamosXRSemanticAction = `xr.${kind}.panel.maximize`;
        maximizingProxy.userData.jamosXRScaleTargetLifecycle = 'authored-anchor-default-idle-only-click-removes-immediately';
        maximizingProxy.userData.jamosXRStaticScaleControlAnchor = scaleControlAnchor.name;
        maximizingProxy.userData.jamosXRScaleInheritanceAuthority = 'exact-static-scale-control-anchor-descendant-of-mode-scale-root';
        maximizingRoot.userData.jamosXRSemanticRole = `xr-${kind}-panel-maximize-action`;
        maximizingRoot.userData.jamosXRHoverGlowOwnership = 'authored-button-meshes-only';
        maximizingRoot.userData.jamosXRHoverGlowHelperPanelsAllowed = false;
        maximizingRoot.userData.jamosXRHoverGlowRole = 'body';
        enforceScaleControlDepthOcclusion(maximizingRoot, kind, 'maximize');
        this.installScaleProxyDebugVisual(maximizingProxy, SETTINGS_ACCESSIBILITY_MAXIMIZE_PROXY_TEXTURE_URL, `${kind}-core-maximize`);
        const targetId = `xr-${kind}-maximizing-scale`;
        this.registerPanelTarget(record, maximizingProxy, {
            id: targetId,
            kind: `xr-${kind}-panel-maximizing-scale-control`,
            object: maximizingProxy,
            root: maximizingRoot,
            layer: 'XR_UI_TARGETS',
            priority: 940,
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
            hoverTarget: { id: targetId, type: 'button', source: maximizingRoot.name },
            hoverVisual: createAuthoredScaleButtonHoverDescriptor(kind, 'maximize', maximizingRoot),
            activate: () => this.requestScaleMode(kind, 'maximized', `${kind}-panel-core-maximize-scale-button-trigger`),
            onHoverChange: (hovered) => {
                maximizingProxy.userData.jamosXRHovered = !!hovered;
            },
            onPressChange: (pressed) => {
                maximizingProxy.userData.jamosXRPressed = !!pressed;
            },
            getRaycastObjects: () => this.isPanelInteractionActive(kind, record)
                && this.scaleModes[kind] === 'default'
                && maximizingProxy.visible
                && !maximizingProxy.userData.ignoreXRRaycast
                ? [maximizingProxy]
                : [],
        });
        record.scaleActionCore = { panelKind: kind, slotRoot: scaleControlAnchor, maximizingRoot, maximizingProxy };
        record.proxies.push(maximizingProxy);
        this.lastReason = `${kind}-core-maximize-target-registered-before-return-default-accessory`;
        return true;
    }
    installScaleProxyDebugVisual(proxy, textureUrl, id) {
        const geometry = proxy.geometry;
        const parameters = geometry.parameters ?? {};
        const width = Math.max(0.0001, Number(parameters.width) || 0.06);
        const height = Math.max(0.0001, Number(parameters.height) || 0.06);
        const depth = Math.max(0.0001, Number(parameters.depth) || 0.015);
        proxy.userData.jamosXRPrimitiveProxyDebugVisualFactory = () => {
            const texture = this.primitiveProxyTextureLoader.load(textureUrl);
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.flipY = false;
            const material = new THREE.MeshBasicMaterial({
                map: texture,
                transparent: true,
                depthWrite: false,
                depthTest: true,
                alphaTest: 0.025,
                toneMapped: false,
                side: THREE.DoubleSide,
            });
            material.name = `XRSettingsAccessibilityScaleProxyDebugMaterial_${id}`;
            const visual = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
            visual.name = `XRSettingsAccessibilityScaleProxyDebugVisual_${id}`;
            visual.position.set(0, 0, (depth * 0.5) + 0.0005);
            visual.renderOrder = 995;
            visual.frustumCulled = false;
            visual.visible = false;
            visual.userData.jamosXRPrimitiveProxyDebugVisual = true;
            visual.userData.jamosXRPrimitiveProxyDebugTexture = textureUrl;
            visual.userData.jamosXRPrimitiveProxyDebugVisualAuthority = 'XR-Developer-Panel-Prims-only-PNG-not-raycast';
            visual.userData.jamosXRInputActive = false;
            visual.userData.ignoreXRRaycast = true;
            return visual;
        };
        proxy.userData.jamosXRPrimitiveProxyUsesAuthoredTexture = true;
        proxy.userData.jamosXRPrimitiveProxyUsesSelfAuthoredTexture = false;
        proxy.userData.jamosXRPrimitiveProxyTextureReady = true;
        proxy.userData.jamosXRPrimitiveProxyDebugTexture = textureUrl;
        proxy.userData.jamosXRPrimitiveProxyDebugVisualKind = 'rgba-png-plane-child-not-interaction-owner';
        // Keep the PNG developer primitive inside the same authored hierarchy from
        // bind onward. It remains hidden until Show Proxies is enabled and the
        // matching control is the active, raycastable representation.
        const debugVisual = proxy.userData.jamosXRPrimitiveProxyDebugVisualFactory?.(proxy);
        if (debugVisual) {
            proxy.userData.jamosXRPrimitiveProxyDebugVisual = debugVisual;
            proxy.add(debugVisual);
            debugVisual.visible = false;
        }
    }
    ensureDeveloperUnlockBadgePrimitive() {
        if (this.developerUnlockBadgePrimitive)
            return this.developerUnlockBadgePrimitive;
        if (!this.badgeRoot) {
            this.lastReason = 'xr-developer-unlock-badge-root-unavailable';
            return null;
        }
        const texture = this.primitiveProxyTextureLoader.load(SETTINGS_DEVELOPER_BADGE_PROXY_TEXTURE_URL);
        texture.name = 'XRSettingsJamosBadgeUnlockProxyTexture';
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.generateMipmaps = false;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.wrapS = THREE.ClampToEdgeWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        // Permanent Secret Developer XR Access surface: visually absent by default,
        // but the mesh stays alive for controller raycasting. `colorWrite=false`
        // guarantees the zero-alpha surface cannot tint the scene, and normal
        // depth testing is restored for the temporary third-click reveal.
        const visibleMaterial = new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            depthTest: true,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
            side: THREE.DoubleSide,
        });
        visibleMaterial.colorWrite = false;
        visibleMaterial.name = 'XRSettingsJamosBadgeUnlockProxyPermanentMaterial';
        visibleMaterial.userData.jamosXRSecretDeveloperBadgeTexture = SETTINGS_DEVELOPER_BADGE_PROXY_TEXTURE_URL;
        visibleMaterial.userData.jamosXRSecretDeveloperBadgeVisibilityAuthority = 'PASS69.384-permanent-invisible-by-default-third-click-reveal-Prims-independent';
        const scopeRoot = new THREE.Group();
        scopeRoot.name = 'XRSettingsJamosBadgeUnlockProxyScopeRoot';
        scopeRoot.position.set(0, 0, 0);
        scopeRoot.quaternion.identity();
        scopeRoot.scale.setScalar(0);
        // Object visibility must stay true so the invisible geometry remains in the
        // XR raycast hierarchy. Visual invisibility belongs to the material only.
        scopeRoot.visible = true;
        scopeRoot.userData.jamosXRDeveloperUnlockBadgeScope = true;
        scopeRoot.userData.jamosXRDeveloperUnlockBadgeTransformAuthority = 'direct-child-of-XRJamosBadgePresenterRoot-zero-local-transform';
        scopeRoot.userData.jamosXRSecretDeveloperBadgeTroubleshootingMode = false;
        scopeRoot.userData.jamosXRSecretDeveloperBadgePermanentInvisibleProxy = true;
        const primitive = new THREE.Mesh(
            new THREE.PlaneGeometry(XR_DEVELOPER_UNLOCK_BADGE_TARGET_WIDTH_METERS, XR_DEVELOPER_UNLOCK_BADGE_TARGET_HEIGHT_METERS),
            visibleMaterial,
        );
        primitive.name = 'XRSettingsJamosBadgeUnlockProxy';
        primitive.position.set(0, 0, 0);
        primitive.quaternion.identity();
        primitive.scale.set(1, 1, 1);
        // PASS69.384: no always-on-top override. The third-click diagnostic reveal
        // obeys the real depth buffer at the live badge transform instead of drawing
        // over the authored XR Settings panel.
        primitive.renderOrder = 0;
        primitive.frustumCulled = false;
        primitive.visible = true;
        // Deliberately NOT tagged jamosXRPrimitiveProxy: Prims On/Off is unrelated
        // to Secret Developer XR Access spawn, visibility, or controller raycasting.
        primitive.userData.jamosXRSecretDeveloperBadgeProxy = true;
        primitive.userData.jamosXRSecretDeveloperBadgeProxyGroup = XR_DEVELOPER_UNLOCK_BADGE_PROXY_GROUP;
        primitive.userData.jamosXRSecretDeveloperBadgeTextureUrl = SETTINGS_DEVELOPER_BADGE_PROXY_TEXTURE_URL;
        primitive.userData.jamosXRInputActive = false;
        primitive.userData.ignoreXRRaycast = true;
        primitive.userData.jamosXRHoverGlowExclude = true;
        primitive.userData.jamosXRDeveloperUnlockPrimitive = true;
        primitive.userData.jamosXRDeveloperUnlockPrimitiveAuthority = 'PASS69.384-permanent-invisible-JAMOS_XR-live-badge-transform-section-owned-Prims-independent';
        primitive.userData.jamosXRDeveloperUnlockPrimitiveTexture = SETTINGS_DEVELOPER_BADGE_PROXY_TEXTURE_URL;
        primitive.userData.jamosXRDeveloperUnlockRequiredClicks = XR_DEVELOPER_UNLOCK_CLICK_THRESHOLD;
        primitive.userData.jamosXRDeveloperUnlockRevealClick = XR_DEVELOPER_UNLOCK_REVEAL_CLICK;
        primitive.userData.jamosXRDeveloperUnlockScope = 'interactive-while-XR-Settings-section-active-panel-independent';
        primitive.userData.jamosXRDeveloperUnlockPlacement = {
            parent: this.badgeRoot.name || 'XRJamosBadgePresenterRoot',
            localPosition: [0, 0, 0],
            localQuaternion: [0, 0, 0, 1],
            widthMeters: XR_DEVELOPER_UNLOCK_BADGE_TARGET_WIDTH_METERS,
            heightMeters: XR_DEVELOPER_UNLOCK_BADGE_TARGET_HEIGHT_METERS,
        };
        scopeRoot.add(primitive);
        this.badgeRoot.add(scopeRoot);
        this.developerUnlockBadgeScopeRoot = scopeRoot;
        this.developerUnlockBadgePrimitive = primitive;
        this.developerUnlockBadgeTexture = texture;
        this.developerUnlockBadgeVisibleMaterial = visibleMaterial;
        this.developerUnlockBadgeRevealVisible = false;
        this.developerUnlockBadgeAnimationPhase = 'spawned-zero-scale';
        this.developerUnlockBadgeAnimationElapsedSeconds = 0;
        this.developerUnlockBadgeAnimationStartScale = 0;
        attachXRInteractionTarget(primitive, {
            id: 'xr-settings-jamos-badge-unlock-proxy',
            kind: 'xr-settings-jamos-badge-unlock-proxy',
            groupId: XR_DEVELOPER_UNLOCK_BADGE_PROXY_GROUP,
            object: primitive,
            root: primitive,
            layer: 'XR_UI_TARGETS',
            priority: 1200,
            blocksRaycastBehind: true,
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
            hoverTarget: {
                id: 'xr-settings-jamos-badge-unlock-proxy',
                type: 'secret-badge',
                source: SETTINGS_DEVELOPER_BADGE_PROXY_TEXTURE_URL,
            },
            activate: (context) => this.consumeDeveloperUnlockBadgeActivation(context),
            onHoverChange: (hovered) => {
                primitive.userData.jamosXRHovered = !!hovered;
            },
            onPressChange: (pressed) => {
                primitive.userData.jamosXRPressed = !!pressed;
            },
            getRaycastObjects: () => [primitive],
        });
        notifyXRInteractionTargetStateChanged(primitive, 'secret-developer-xr-access-badge-created-invisible-section-owned');
        return primitive;
    }
    setDeveloperUnlockBadgeRevealVisible(visible, reason = 'secret-developer-xr-access-visual-reveal') {
        const material = this.developerUnlockBadgeVisibleMaterial;
        const primitive = this.developerUnlockBadgePrimitive;
        if (!material || !primitive)
            return false;
        const next = !!visible;
        this.developerUnlockBadgeRevealVisible = next;
        material.opacity = next ? 1 : 0;
        material.colorWrite = next;
        material.depthWrite = false;
        material.depthTest = true;
        primitive.renderOrder = 0;
        primitive.userData.jamosXRSecretDeveloperBadgeVisuallyRevealed = next;
        primitive.userData.jamosXRSecretDeveloperBadgeRevealReason = reason;
        material.needsUpdate = true;
        return true;
    }
    setDeveloperUnlockBadgeSettingsInteractionActive(active, reason = 'secret-developer-xr-access-settings-section-interaction') {
        const primitive = this.developerUnlockBadgePrimitive;
        if (!primitive)
            return;
        const next = !!active
            && !this.disposed
            && this.developerUnlockBadgeSectionActive
            && this.developerUnlockBadgeAnimationPhase !== 'unspawning';
        const changed = this.developerUnlockBadgeSettingsInteractionActive !== next
            || primitive.userData.jamosXRInputActive !== next
            || primitive.userData.ignoreXRRaycast === next;
        this.developerUnlockBadgeSettingsInteractionActive = next;
        primitive.userData.jamosXRInputActive = next;
        primitive.userData.ignoreXRRaycast = !next;
        primitive.userData.jamosXRDeveloperUnlockPrimitiveStateReason = reason;
        primitive.userData.jamosXRDeveloperUnlockBadgeSettingsSectionActive = this.developerUnlockBadgeSectionActive;
        if (!next) {
            primitive.userData.jamosXRHovered = false;
            primitive.userData.jamosXRPressed = false;
        }
        this.developerUnlockBadgeScopeRoot?.updateMatrixWorld(true);
        if (changed)
            notifyXRInteractionTargetStateChanged(primitive, reason);
    }
    enterDeveloperUnlockBadgeSettingsSectionScope(reason = 'secret-developer-xr-access-enter-settings-section') {
        this.developerUnlockBadgeSectionActive = true;
        const alreadySpawned = !!this.developerUnlockBadgePrimitive;
        const primitive = this.ensureDeveloperUnlockBadgePrimitive();
        const scopeRoot = this.developerUnlockBadgeScopeRoot;
        if (!primitive || !scopeRoot)
            return false;
        scopeRoot.visible = true;
        // Every section entry settles from the single Developer Mode authority:
        // locked = invisible, unlocked = visible. Click three temporarily moves
        // toward the opposite presentation. The scale animation remains intact.
        this.resetDeveloperUnlockSequence(`${reason}:section-entry`);
        if (!alreadySpawned || this.developerUnlockBadgeAnimationPhase === 'unspawning' || scopeRoot.scale.x < 0.999) {
            this.startDeveloperUnlockBadgeSpawnAnimation(reason);
        }
        else {
            scopeRoot.scale.setScalar(1);
            this.developerUnlockBadgeAnimationPhase = 'idle-spawned-authority-settled';
            this.developerUnlockBadgeAnimationElapsedSeconds = 0;
            this.developerUnlockBadgeAnimationStartScale = 1;
            scopeRoot.updateMatrixWorld(true);
        }
        this.setDeveloperUnlockBadgeSettingsInteractionActive(true, `${reason}:section-interaction-active`);
        this.lastReason = `${reason}:secret-badge-ensured-panel-independent`;
        return true;
    }
    exitDeveloperUnlockBadgeSettingsSectionScope(reason = 'secret-developer-xr-access-exit-settings-section') {
        this.developerUnlockBadgeSectionActive = false;
        this.setDeveloperUnlockBadgeSettingsInteractionActive(false, `${reason}:interaction-disabled-outside-settings-section`);
        this.resetDeveloperUnlockSequence(`${reason}:settings-section-exit`);
        if (!this.developerUnlockBadgePrimitive)
            return;
        let developerModeEnabled = false;
        try {
            developerModeEnabled = this.isDeveloperModeEnabled() === true;
        }
        catch { }
        if (developerModeEnabled) {
            const scopeRoot = this.developerUnlockBadgeScopeRoot;
            if (scopeRoot) {
                scopeRoot.visible = true;
                scopeRoot.scale.setScalar(1);
                scopeRoot.updateMatrixWorld(true);
            }
            this.syncDeveloperUnlockBadgeAuthorityPresentation(`${reason}:persisted-developer-mode-active-visible`);
            this.developerUnlockBadgeAnimationPhase = 'idle-spawned-authority-visible-persisted-developer-mode-active';
            this.developerUnlockBadgeAnimationElapsedSeconds = 0;
            this.developerUnlockBadgeAnimationStartScale = 1;
            this.lastReason = `${reason}:badge-instance-persists-developer-mode-active`;
            return;
        }
        this.startDeveloperUnlockBadgeUnspawnAnimation(`${reason}:developer-mode-not-active`);
    }
    startDeveloperUnlockBadgeSpawnAnimation(reason = 'secret-developer-xr-access-spawn') {
        const scopeRoot = this.developerUnlockBadgeScopeRoot;
        if (!scopeRoot)
            return;
        scopeRoot.visible = true;
        const current = THREE.MathUtils.clamp(Number(scopeRoot.scale.x) || 0, 0, 1);
        this.developerUnlockBadgeAnimationPhase = 'spawning';
        this.developerUnlockBadgeAnimationElapsedSeconds = 0;
        this.developerUnlockBadgeAnimationStartScale = current;
        scopeRoot.userData.jamosXRSecretDeveloperBadgeAnimation = {
            phase: 'spawning',
            reason,
            fromScale: current,
            toScale: 1,
            durationSeconds: XR_DEVELOPER_UNLOCK_BADGE_SPAWN_ANIMATION_SECONDS,
        };
        scopeRoot.updateMatrixWorld(true);
    }
    startDeveloperUnlockBadgeUnspawnAnimation(reason = 'secret-developer-xr-access-unspawn') {
        const scopeRoot = this.developerUnlockBadgeScopeRoot;
        if (!scopeRoot || !this.developerUnlockBadgePrimitive)
            return;
        this.setDeveloperUnlockBadgeSettingsInteractionActive(false, `${reason}:unspawn-input-disabled`);
        const current = THREE.MathUtils.clamp(Number(scopeRoot.scale.x) || 0, 0, 1);
        this.developerUnlockBadgeAnimationPhase = 'unspawning';
        this.developerUnlockBadgeAnimationElapsedSeconds = 0;
        this.developerUnlockBadgeAnimationStartScale = current;
        scopeRoot.visible = true;
        scopeRoot.userData.jamosXRSecretDeveloperBadgeAnimation = {
            phase: 'unspawning',
            reason,
            fromScale: current,
            toScale: 0,
            durationSeconds: XR_DEVELOPER_UNLOCK_BADGE_UNSPAWN_ANIMATION_SECONDS,
        };
        scopeRoot.updateMatrixWorld(true);
    }
    updateDeveloperUnlockBadgeAnimation(dtSeconds) {
        const scopeRoot = this.developerUnlockBadgeScopeRoot;
        if (!scopeRoot)
            return;
        if (this.developerUnlockBadgeAnimationPhase === 'spawning') {
            this.developerUnlockBadgeAnimationElapsedSeconds += dtSeconds;
            const linear = THREE.MathUtils.clamp(this.developerUnlockBadgeAnimationElapsedSeconds / XR_DEVELOPER_UNLOCK_BADGE_SPAWN_ANIMATION_SECONDS, 0, 1);
            const eased = 1 - Math.pow(1 - linear, 3);
            const scale = THREE.MathUtils.lerp(this.developerUnlockBadgeAnimationStartScale, 1, eased);
            scopeRoot.scale.setScalar(scale);
            scopeRoot.visible = true;
            scopeRoot.updateMatrixWorld(true);
            if (linear >= 1) {
                scopeRoot.scale.setScalar(1);
                this.developerUnlockBadgeAnimationPhase = 'idle-spawned-authority-settled';
                scopeRoot.userData.jamosXRSecretDeveloperBadgeAnimation = {
                    phase: 'idle-spawned',
                    scale: 1,
                };
            }
            return;
        }
        if (this.developerUnlockBadgeAnimationPhase !== 'unspawning')
            return;
        this.developerUnlockBadgeAnimationElapsedSeconds += dtSeconds;
        const linear = THREE.MathUtils.clamp(this.developerUnlockBadgeAnimationElapsedSeconds / XR_DEVELOPER_UNLOCK_BADGE_UNSPAWN_ANIMATION_SECONDS, 0, 1);
        const eased = linear * linear * (3 - 2 * linear);
        const scale = THREE.MathUtils.lerp(this.developerUnlockBadgeAnimationStartScale, 0, eased);
        scopeRoot.scale.setScalar(Math.max(0, scale));
        scopeRoot.updateMatrixWorld(true);
        if (linear < 1)
            return;
        scopeRoot.scale.setScalar(0);
        this.disposeDeveloperUnlockBadgePrimitive();
        this.lastReason = 'secret-developer-xr-access-badge-unspawned-and-disposed';
    }
    disposeDeveloperUnlockBadgePrimitive() {
        const primitive = this.developerUnlockBadgePrimitive;
        if (!primitive)
            return;
        try {
            detachXRInteractionTarget(primitive);
        }
        catch { }
        primitive.geometry?.dispose();
        this.developerUnlockBadgeVisibleMaterial?.dispose();
        this.developerUnlockBadgeTexture?.dispose();
        this.developerUnlockBadgeScopeRoot?.parent?.remove(this.developerUnlockBadgeScopeRoot);
        this.developerUnlockBadgePrimitive = null;
        this.developerUnlockBadgeScopeRoot = null;
        this.developerUnlockBadgeVisibleMaterial = null;
        this.developerUnlockBadgeTexture = null;
        this.developerUnlockBadgeRevealVisible = false;
        this.developerUnlockBadgeSettingsInteractionActive = false;
        this.developerUnlockBadgeAnimationPhase = 'absent';
        this.developerUnlockBadgeAnimationElapsedSeconds = 0;
        this.developerUnlockBadgeAnimationStartScale = 0;
    }
    disposeProxyDebugVisual(proxy) {
        const visual = proxy.userData.jamosXRPrimitiveProxyDebugVisual;
        visual?.traverse((object) => {
            const mesh = object;
            if (!mesh.isMesh)
                return;
            mesh.geometry?.dispose();
            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const material of materials) {
                const map = material.map;
                map?.dispose();
                material.dispose();
            }
        });
        visual?.parent?.remove(visual);
        delete proxy.userData.jamosXRPrimitiveProxyDebugVisual;
    }
    alignAccessoryRootToScaleAnchor(instance, accessoryRoot, anchor) {
        if (instance.parent !== anchor)
            anchor.add(instance);
        // The standalone Return Default GLB is a runtime accessory, not part of the
        // authored panel hierarchy. Remount only its authored control root directly
        // beneath the instance wrapper and zero that root at the permanent scale
        // anchor. Its internal button/triangle hierarchy remains intact, while any
        // loader-created scene wrapper can no longer introduce an offset or failed
        // matrix-verification rollback.
        if (accessoryRoot.parent !== instance) {
            accessoryRoot.removeFromParent();
            instance.add(accessoryRoot);
        }
        instance.position.set(0, 0, 0);
        instance.quaternion.identity();
        instance.scale.set(1, 1, 1);
        accessoryRoot.position.set(0, 0, 0);
        accessoryRoot.quaternion.identity();
        accessoryRoot.scale.set(1, 1, 1);
        instance.updateMatrix();
        accessoryRoot.updateMatrix();
        anchor.updateMatrixWorld(true);
        instance.userData.jamosXRStaticScaleControlAnchor = anchor.name;
        instance.userData.jamosXRScaleAccessoryWrapperAlignment = 'direct-authored-control-root-remount-at-anchor';
        accessoryRoot.userData.jamosXRStaticScaleControlAnchor = anchor.name;
        accessoryRoot.userData.jamosXRScaleControlAnchorLocalTransform = 'identity-direct-child-of-accessory-instance-at-anchor';
        accessoryRoot.userData.jamosXRScaleAccessoryAnchorAlignmentVerified = true;
        return true;
    }
    async installScaleActionBindingForRecord(kind, record) {
        if (this.disposed || record.scaleAction || record.scaleActionLoadPending || this.panels[kind] !== record)
            return;
        const core = record.scaleActionCore;
        if (!core) {
            this.lastReason = `${kind}-return-default-accessory-skipped-no-static-maximize-anchor`;
            return;
        }
        record.scaleActionLoadPending = true;
        let returnDefaultButtonInstance = null;
        let installedBinding = null;
        let carriedTransition = null;
        let firstNewRegistration = -1;
        const releaseReturnDefaultInstance = () => {
            if (!returnDefaultButtonInstance)
                return;
            returnDefaultButtonInstance.parent?.remove(returnDefaultButtonInstance);
            sharedJamOSXRAssetRegistry.releaseInstance(returnDefaultButtonInstance);
            returnDefaultButtonInstance = null;
        };
        try {
            const config = PANEL_CONFIG[kind];
            const returnDefaultAssetId = config.returnDefaultScaleButtonAssetId;
            const returnDefaultPrototype = await sharedJamOSXRAssetRegistry.ensure(returnDefaultAssetId);
            if (this.disposed || this.panels[kind] !== record)
                return;
            if (!returnDefaultPrototype) {
                record.scaleAccessoryLoadFailed = true;
                record.scaleAccessoryPrototypeReady = false;
                this.lastReason = `${kind}-return-default-scale-accessory-load-failed-core-panel-remains-functional`;
                return;
            }
            record.scaleAccessoryPrototypeReady = true;
            record.scaleAccessoryLoadFailed = false;
            // Preload may complete at any time, but the runtime Return Default mesh
            // instance and primitive proxy are created only after the panel has fully
            // settled at 3x. This keeps the replacement out of the scene during the
            // entire maximizing animation while still making endpoint spawn immediate.
            const settledMaximized = !record.coreScaleTransition
                && this.scaleModes[kind] === 'maximized'
                && Math.abs(this.modeScaleRoot.scale.x - MAXIMIZED_SCALE_MULTIPLIER) <= SCALE_SETTLE_EPSILON;
            if (!settledMaximized) {
                this.lastReason = `${kind}-return-default-scale-accessory-preloaded-awaiting-3x-settlement`;
                return;
            }
            returnDefaultButtonInstance = sharedJamOSXRAssetRegistry.createInstance(returnDefaultAssetId, {
                name: kind === 'settings'
                    ? 'XRSettingsSectionReturnDefaultScaleButtonInstance'
                    : 'XRAccessibilitySettingsSectionReturnDefaultScaleButtonInstance',
            });
            if (!returnDefaultButtonInstance && returnDefaultPrototype) {
                const fallbackInstance = new THREE.Group();
                fallbackInstance.name = kind === 'settings'
                    ? 'XRSettingsSectionReturnDefaultScaleButtonInstance'
                    : 'XRAccessibilitySettingsSectionReturnDefaultScaleButtonInstance';
                fallbackInstance.userData = {
                    jamosXRAssetId: returnDefaultAssetId,
                    jamosXRAssetKind: 'button',
                    jamosXRVisualOwner: 'XRSettingsAccessibilityAuthoredPresenter',
                    jamosXRLogicOwner: 'XRSettingsAccessibilityAuthoredPresenter',
                    jamosXRSemanticRole: `xr-${kind}-return-default-scale-action`,
                    jamosXRGeneratedFallback: false,
                    jamosXRDormancyState: 'loaded-hidden',
                    jamosXRAuthoredMeshCounterpart: true,
                    jamosXRDirectPrototypeCloneFallback: true,
                };
                const fallbackModel = returnDefaultPrototype.clone(true);
                fallbackModel.name = `${fallbackInstance.name}_Model`;
                fallbackInstance.add(fallbackModel);
                fallbackInstance.visible = false;
                sharedJamOSXRAssetRegistry.registerRuntimeResource(fallbackInstance, returnDefaultAssetId, 'loaded-hidden');
                returnDefaultButtonInstance = fallbackInstance;
            }
            const returnDefaultRoot = returnDefaultButtonInstance
                ? findReturnDefaultAccessoryRoot(returnDefaultButtonInstance, config)
                : null;
            if (!returnDefaultButtonInstance || !returnDefaultRoot) {
                record.scaleAccessoryLoadFailed = true;
                record.scaleAccessoryPrototypeReady = false;
                releaseReturnDefaultInstance();
                this.lastReason = `${kind}-return-default-scale-accessory-create-failed-core-panel-remains-functional`;
                return;
            }
            if (this.disposed || this.panels[kind] !== record) {
                releaseReturnDefaultInstance();
                return;
            }
            returnDefaultButtonInstance.visible = true;
            core.slotRoot.add(returnDefaultButtonInstance);
            const aligned = this.alignAccessoryRootToScaleAnchor(returnDefaultButtonInstance, returnDefaultRoot, core.slotRoot);
            if (!aligned) {
                record.scaleAccessoryLoadFailed = true;
                record.scaleAccessoryPrototypeReady = false;
                releaseReturnDefaultInstance();
                this.lastReason = `${kind}-return-default-scale-accessory-anchor-alignment-failed-core-panel-remains-functional`;
                return;
            }
            preserveReturnDefaultBakedUnlitMaterials(returnDefaultRoot);
            enforceScaleControlDepthOcclusion(returnDefaultRoot, kind, 'return-default');
            returnDefaultRoot.name = config.returnDefaultScaleButtonRuntimeRootName;
            returnDefaultRoot.visible = false;
            core.maximizingRoot.visible = this.scaleModes[kind] === 'default' && !record.coreScaleTransition;
            core.slotRoot.updateMatrixWorld(true);
            carriedTransition = record.coreScaleTransition;
            const binding = this.createScaleActionBinding(kind, core.slotRoot, core.maximizingRoot, core.maximizingProxy, returnDefaultRoot, returnDefaultButtonInstance, carriedTransition);
            // The core Maximize mesh, proxy, and target remain the authority. Only the
            // separate Return Default accessory and its independent proxy are added.
            // This avoids the old retirement/recreation race that could leave the
            // panel maximized with no replacement target.
            record.scaleAction = binding;
            record.scaleActionCore = null;
            installedBinding = binding;
            sharedJamOSXRAssetRegistry.markVisible(returnDefaultButtonInstance, true, `${kind}-return-default-scale-accessory-mounted-at-3x-anchor`);
            forceAccessoryVisibilityPath(returnDefaultRoot, returnDefaultButtonInstance, core.slotRoot);
            binding.returnDefaultRoot.visible = true;
            binding.returnDefaultButtonInstance.visible = true;
            binding.slotRoot.updateMatrixWorld(true);
            firstNewRegistration = record.targetRegistrations.length;
            this.installScaleActionTargets(kind, record);
            if (record.targetsAttached) {
                batchXRInteractionTargetMutation('xr-settings-accessibility-return-default-target-attach', () => {
                    for (const registration of record.targetRegistrations.slice(firstNewRegistration)) {
                        attachXRInteractionTarget(registration.object, registration.target);
                    }
                });
            }
            record.pendingScaleRequest = null;
            if (!carriedTransition) {
                this.applyScaleModeImmediate(kind, record, this.scaleModes[kind], 'return-default-accessory-bound-at-static-anchor');
            }
            else {
                this.modeScaleRoot.scale.setScalar(binding.currentScaleMultiplier);
                binding.maximizingRoot.visible = false;
                binding.returnDefaultRoot.visible = false;
            }
            this.updateScaleActionVisibility(record);
            notifyXRInteractionTargetStateChanged(binding.maximizingProxy, `${kind}-maximize-scale-target-preserved`);
            notifyXRInteractionTargetStateChanged(binding.returnDefaultProxy, `${kind}-return-default-scale-target-ready-at-anchor`);
            this.root.updateMatrixWorld(true);
            record.coreScaleTransition = null;
            this.lastReason = `${kind}-separate-return-default-accessory-bound-to-static-anchor`;
        }
        catch (error) {
            if (installedBinding) {
                // Once the mesh and proxy exist at the anchor, later bookkeeping must
                // never tear them back out. Preserve the visible Return Default pair
                // and retry only the interaction-target attachment best-effort.
                record.scaleAccessoryLoadFailed = false;
                record.scaleAccessoryPrototypeReady = true;
                record.scaleAction = installedBinding;
                record.scaleActionCore = null;
                record.pendingScaleRequest = null;
                record.coreScaleTransition = null;
                if (!record.proxies.includes(installedBinding.returnDefaultProxy)) {
                    record.proxies.push(installedBinding.returnDefaultProxy);
                }
                if (record.targetsAttached && firstNewRegistration >= 0) {
                    for (const registration of record.targetRegistrations.slice(firstNewRegistration)) {
                        try {
                            attachXRInteractionTarget(registration.object, registration.target);
                        }
                        catch {
                            // The mesh/proxy lifecycle remains authoritative even when one
                            // external registry attachment requires a later presenter wake.
                        }
                    }
                }
                this.applyScaleModeImmediate(kind, record, this.scaleModes[kind], `${kind}-return-default-accessory-binding-preserved-after-nonvisual-exception`);
                this.lastReason = `${kind}-return-default-accessory-nonvisual-exception-binding-preserved:${error instanceof Error ? error.message : String(error)}`;
            }
            else {
                record.scaleAccessoryLoadFailed = true;
                record.scaleAccessoryPrototypeReady = false;
                releaseReturnDefaultInstance();
                this.updateScaleActionVisibility(record);
                this.lastReason = `${kind}-return-default-accessory-create-exception-panel-scale-preserved:${error instanceof Error ? error.message : String(error)}`;
            }
        }
        finally {
            if (this.panels[kind] === record) {
                record.scaleActionLoadPending = false;
                if (!record.scaleAction) {
                    record.pendingScaleRequest = null;
                    if (record.scaleAccessoryPrototypeReady && !record.scaleAccessoryLoadFailed) {
                        if (record.scaleActionCore) {
                            record.scaleActionCore.maximizingRoot.visible = this.scaleModes[kind] === 'default'
                                && !record.coreScaleTransition;
                            this.updateScaleActionVisibility(record);
                        }
                        if (this.scaleModes[kind] !== 'maximized') {
                            this.lastReason = `${kind}-return-default-accessory-preloaded-runtime-spawn-endpoint-gated`;
                        }
                    }
                    else {
                        // A Return Default accessory failure is never permission to reverse
                        // a completed or in-progress user-requested maximize transaction.
                        // Keep the panel at its requested scale and preserve the core anchor;
                        // the accessory can be retried without consuming another scale action.
                        if (record.scaleActionCore) {
                            record.scaleActionCore.maximizingRoot.visible = this.scaleModes[kind] === 'default'
                                && !record.coreScaleTransition;
                            this.updateScaleActionVisibility(record);
                        }
                        this.lastReason = this.scaleModes[kind] === 'maximized'
                            ? `${kind}-return-default-accessory-unavailable-panel-remains-maximized-awaiting-retry`
                            : `${kind}-return-default-accessory-unavailable-panel-remains-at-requested-scale`;
                    }
                }
            }
        }
    }
    createScaleActionBinding(kind, slotRoot, maximizingRoot, maximizingProxy, returnDefaultRoot, returnDefaultButtonInstance, carriedTransition = null) {
        const arrowUpper = findExactNamedNode(maximizingRoot, MAXIMIZE_ARROW_UPPER_NAME) ?? new THREE.Object3D();
        const arrowLower = findExactNamedNode(maximizingRoot, MAXIMIZE_ARROW_LOWER_NAME) ?? new THREE.Object3D();
        const triangleUpper = findExactNamedNode(returnDefaultRoot, DEFAULT_TRIANGLE_UPPER_NAME) ?? new THREE.Object3D();
        const triangleLower = findExactNamedNode(returnDefaultRoot, DEFAULT_TRIANGLE_LOWER_NAME) ?? new THREE.Object3D();
        const symbolChoreographyReady = !!(arrowUpper.parent
            && arrowLower.parent
            && triangleUpper.parent
            && triangleLower.parent);
        returnDefaultRoot.userData.jamosXRScaleSymbolChoreographyReady = symbolChoreographyReady;
        if (maximizingProxy.parent !== slotRoot)
            slotRoot.attach(maximizingProxy);
        const returnDefaultProxy = new THREE.Mesh(maximizingProxy.geometry.clone(), getSharedXRInvisibleInteractionMaterial());
        returnDefaultProxy.position.copy(maximizingProxy.position);
        returnDefaultProxy.quaternion.copy(maximizingProxy.quaternion);
        returnDefaultProxy.scale.copy(maximizingProxy.scale);
        returnDefaultProxy.visible = false;
        returnDefaultProxy.userData = {
            ...maximizingProxy.userData,
            jamosXRSemanticRole: 'xr-settings-return-default-scale-button',
            jamosXRInputActive: false,
            ignoreXRRaycast: true,
            jamosXRHovered: false,
            jamosXRPressed: false,
        };
        slotRoot.add(returnDefaultProxy);
        maximizingProxy.name = kind === 'settings'
            ? 'XRSettingsPanelMaximizingScaleProxy'
            : 'XRAccessibilitySettingsPanelMaximizingScaleProxy';
        returnDefaultProxy.name = kind === 'settings'
            ? 'XRSettingsPanelReturnDefaultScaleProxy'
            : 'XRAccessibilitySettingsPanelReturnDefaultScaleProxy';
        maximizingProxy.userData.jamosXRStaticScaleControlAnchor = slotRoot.name;
        returnDefaultProxy.userData.jamosXRStaticScaleControlAnchor = slotRoot.name;
        maximizingProxy.userData.jamosXRScaleProxyPoseAuthority = 'authored-maximize-button-anchor-pose-preserved-for-lifetime';
        returnDefaultProxy.userData.jamosXRScaleProxyPoseAuthority = 'exact-clone-of-maximize-proxy-anchor-local-pose';
        returnDefaultProxy.userData.jamosXRScaleProxyInstantiatedAtAnchor = true;
        this.installScaleProxyDebugVisual(returnDefaultProxy, SETTINGS_ACCESSIBILITY_RETURN_DEFAULT_PROXY_TEXTURE_URL, `${kind}-return-default`);
        slotRoot.userData.jamosXRSemanticRole = `xr-${kind}-panel-scale-control-slot`;
        slotRoot.userData.jamosXRHoverGlowOwnership = 'active-authored-button-meshes-only';
        slotRoot.userData.jamosXRHoverGlowHelperPanelsAllowed = false;
        slotRoot.userData.jamosXRScaleAccessoryArchitecture = 'panel-glb-maximize-plus-separate-return-default-glb';
        maximizingRoot.userData.jamosXRSemanticRole = `xr-${kind}-panel-maximize-action`;
        returnDefaultRoot.userData.jamosXRSemanticRole = `xr-${kind}-panel-return-default-action`;
        maximizingRoot.userData.jamosXRHoverGlowOwnership = 'authored-button-meshes-only';
        returnDefaultRoot.userData.jamosXRHoverGlowOwnership = 'authored-button-meshes-only';
        maximizingRoot.userData.jamosXRHoverGlowHelperPanelsAllowed = false;
        returnDefaultRoot.userData.jamosXRHoverGlowHelperPanelsAllowed = false;
        maximizingRoot.userData.jamosXRHoverGlowRole = 'body';
        returnDefaultRoot.userData.jamosXRHoverGlowRole = 'body';
        for (const proxy of [maximizingProxy, returnDefaultProxy]) {
            proxy.userData.jamosXRScaleControlPanelKind = kind;
            proxy.userData.jamosXRModeScaleRoot = this.modeScaleRoot.name;
            proxy.userData.jamosXRScaleInheritanceAuthority = 'exact-static-scale-control-anchor-descendant-of-mode-scale-root';
            proxy.userData.jamosXRHoverGlowHelperPanelsAllowed = false;
        }
        maximizingProxy.userData.jamosXRSemanticAction = `xr.${kind}.panel.maximize`;
        returnDefaultProxy.userData.jamosXRSemanticAction = `xr.${kind}.panel.return-default`;
        const maximizingFront = findExactNamedNode(maximizingRoot, 'Button Front Cyan Inset') ?? maximizingRoot;
        const fallbackButtonBounds = new THREE.Box3(new THREE.Vector3(-0.5, -0.5, -0.05), new THREE.Vector3(0.5, 0.5, 0.05));
        const pointBounds = (node) => new THREE.Box3(node.position.clone(), node.position.clone());
        const maximizingFrontBounds = getBoundsRelativeTo(maximizingFront, maximizingRoot) ?? fallbackButtonBounds.clone();
        const arrowUpperBounds = getBoundsRelativeTo(arrowUpper, maximizingRoot) ?? pointBounds(arrowUpper);
        const arrowLowerBounds = getBoundsRelativeTo(arrowLower, maximizingRoot) ?? pointBounds(arrowLower);
        const returnFront = findExactNamedNode(returnDefaultRoot, 'Button Front Cyan Inset') ?? returnDefaultRoot;
        const returnFrontBounds = getBoundsRelativeTo(returnFront, returnDefaultRoot) ?? fallbackButtonBounds.clone();
        const triangleUpperBounds = getBoundsRelativeTo(triangleUpper, returnDefaultRoot) ?? pointBounds(triangleUpper);
        const triangleLowerBounds = getBoundsRelativeTo(triangleLower, returnDefaultRoot) ?? pointBounds(triangleLower);
        const maximizingCenter = maximizingFrontBounds.getCenter(new THREE.Vector3());
        const maximizingSize = maximizingFrontBounds.getSize(new THREE.Vector3());
        const maximizingInnerRadius = Math.max(0.0001, Math.min(maximizingSize.x, maximizingSize.y) * 0.5);
        const safeArrowRadius = maximizingInnerRadius * 0.94;
        const desiredArrowTravel = maximizingInnerRadius * 0.075;
        const arrowUpperCenter = arrowUpperBounds.getCenter(new THREE.Vector3());
        const arrowLowerCenter = arrowLowerBounds.getCenter(new THREE.Vector3());
        const arrowUpperDirection = arrowUpperCenter.sub(maximizingCenter).setZ(0).normalize();
        const arrowLowerDirection = arrowLowerCenter.sub(maximizingCenter).setZ(0).normalize();
        if (arrowUpperDirection.lengthSq() < 0.5)
            arrowUpperDirection.set(1, 1, 0).normalize();
        if (arrowLowerDirection.lengthSq() < 0.5)
            arrowLowerDirection.set(-1, -1, 0).normalize();
        const arrowUpperTravel = Math.min(desiredArrowTravel, maximumTravelInsideRadius(arrowUpperBounds, maximizingCenter, arrowUpperDirection, safeArrowRadius));
        const arrowLowerTravel = Math.min(desiredArrowTravel, maximumTravelInsideRadius(arrowLowerBounds, maximizingCenter, arrowLowerDirection, safeArrowRadius));
        const returnCenter = returnFrontBounds.getCenter(new THREE.Vector3());
        const returnSize = returnFrontBounds.getSize(new THREE.Vector3());
        const returnInnerRadius = Math.max(0.0001, Math.min(returnSize.x, returnSize.y) * 0.5);
        const triangleUpperCenter = triangleUpperBounds.getCenter(new THREE.Vector3());
        const triangleLowerCenter = triangleLowerBounds.getCenter(new THREE.Vector3());
        const triangleAxis = triangleLowerCenter.clone().sub(triangleUpperCenter).setZ(0).normalize();
        if (triangleAxis.lengthSq() < 0.5)
            triangleAxis.set(1, -1, 0).normalize();
        const upperProjectionMax = Math.max(...boxCorners(triangleUpperBounds).map((corner) => corner.sub(returnCenter).dot(triangleAxis)));
        const lowerProjectionMin = Math.min(...boxCorners(triangleLowerBounds).map((corner) => corner.sub(returnCenter).dot(triangleAxis)));
        const authoredTriangleGap = Math.max(0, lowerProjectionMin - upperProjectionMax);
        const compactTriangleGap = returnInnerRadius * 0.025;
        const triangleCloseDistance = Math.max(0, (authoredTriangleGap - compactTriangleGap) * 0.5);
        const triangleUpperExpanded = triangleUpper.position.clone();
        const triangleLowerExpanded = triangleLower.position.clone();
        const triangleUpperCompact = triangleUpperExpanded.clone().addScaledVector(triangleAxis, triangleCloseDistance);
        const triangleLowerCompact = triangleLowerExpanded.clone().addScaledVector(triangleAxis, -triangleCloseDistance);
        const mode = carriedTransition?.mode ?? this.scaleModes[kind];
        const phase = carriedTransition?.phase ?? (mode === 'maximized' ? 'maximized-idle' : 'default-idle');
        const activeAction = carriedTransition?.activeAction ?? (mode === 'maximized' ? 'return-default' : 'maximize');
        const currentScaleMultiplier = carriedTransition?.currentScaleMultiplier
            ?? (mode === 'maximized' ? MAXIMIZED_SCALE_MULTIPLIER : DEFAULT_SCALE_MULTIPLIER);
        const binding = {
            panelKind: kind,
            mode,
            phase,
            activeAction,
            slotRoot,
            maximizingRoot,
            returnDefaultRoot,
            returnDefaultButtonInstance,
            maximizingProxy,
            returnDefaultProxy,
            arrowUpper,
            arrowLower,
            arrowUpperBase: arrowUpper.position.clone(),
            arrowLowerBase: arrowLower.position.clone(),
            arrowUpperDirection,
            arrowLowerDirection,
            arrowUpperTravel,
            arrowLowerTravel,
            triangleUpper,
            triangleLower,
            triangleUpperExpanded,
            triangleLowerExpanded,
            triangleUpperCompact,
            triangleLowerCompact,
            maximizingProgress: 0,
            returnDefaultProgress: 0,
            currentScaleMultiplier,
            transitionStartScaleMultiplier: carriedTransition?.transitionStartScaleMultiplier ?? currentScaleMultiplier,
            transitionTargetScaleMultiplier: carriedTransition?.transitionTargetScaleMultiplier ?? currentScaleMultiplier,
            transitionElapsedSeconds: carriedTransition?.transitionElapsedSeconds ?? 0,
            transitionDurationSeconds: carriedTransition?.transitionDurationSeconds ?? 0,
        };
        this.applyMaximizingSymbolProgress(binding, 0);
        this.applyReturnDefaultSymbolProgress(binding, 0);
        maximizingRoot.visible = phase === 'default-idle';
        returnDefaultRoot.visible = phase === 'maximized-idle';
        this.modeScaleRoot.scale.setScalar(binding.currentScaleMultiplier);
        this.modeScaleRoot.updateMatrixWorld(true);
        return binding;
    }
    getDeveloperSettingsCohortEnabled() {
        return this.developerSettingsCohortState === 'enabled';
    }
    getSettingsStructuralRowCount() {
        // PASS69.418: Developer eligibility must never mutate the authored Settings
        // scroll contract. Rows 06/07 are permanent reserved structural slots and
        // Rows 08+ remain the original future-placeholder capacity.
        return Math.max(PANEL_CONFIG.settings.controls.length, XR_SETTINGS_ACCESSIBILITY_ROW_SCROLL_POC_ROW_COUNT);
    }
    isPanelTargetRegistrationEligible(registration) {
        return registration?.developerOnly !== true || this.getDeveloperSettingsCohortEnabled();
    }
    ensureDeveloperReservedSlotOccupancyRecords(record) {
        if (!record || record.developerReservedSlots)
            return record?.developerReservedSlots ?? new Map();
        const slots = new Map();
        for (const control of PANEL_CONFIG.settings.controls) {
            if (control.developerOnly !== true)
                continue;
            const binding = record.controls.get(control.id) ?? null;
            const rowRoot = binding?.node ? (this.resolveDirectRowRoot(binding.node, record.rowContentRoot) ?? binding.node.parent) : null;
            if (!rowRoot)
                continue;
            const rowPanel = rowRoot.children.find((child) => String(child.name || '').endsWith('__RowPanel')) ?? null;
            const occupantRoots = rowRoot.children
                .filter((child) => child !== rowPanel)
                .map((object) => ({ object, authoredVisible: object.visible !== false }));
            slots.set(control.id, {
                controlId: control.id,
                logicalRowIndex: PANEL_CONFIG.settings.controls.findIndex((candidate) => candidate.id === control.id),
                rowRoot,
                rowPanel,
                occupantRoots,
            });
            rowRoot.userData.jamosXRReservedSettingsSlot = true;
            rowRoot.userData.jamosXRReservedSettingsSlotControlId = control.id;
            rowRoot.userData.jamosXRReservedSettingsSlotOccupancyAuthority = 'XRDeveloperModeAuthority';
            if (rowPanel)
                rowPanel.userData.jamosXRReservedSettingsStructuralPanel = true;
        }
        record.developerReservedSlots = slots;
        return slots;
    }
    applyDeveloperReservedSlotOccupancy(record, enabled, reason) {
        const slots = this.ensureDeveloperReservedSlotOccupancyRecords(record);
        for (const slot of slots.values()) {
            for (const occupant of slot.occupantRoots)
                occupant.object.visible = enabled ? occupant.authoredVisible : false;
            slot.rowRoot.userData.jamosXRReservedSettingsSlotOccupied = enabled;
            slot.rowRoot.userData.jamosXRReservedSettingsSlotOccupancyReason = reason;
            slot.rowRoot.userData.jamosXRReservedSettingsSlotPanelPreservedWhileVacant = true;
        }
        return slots;
    }
    setDeveloperSettingsCohortEnabled(enabled, reason = 'developer-mode-authority') {
        const next = enabled === true ? 'enabled' : 'locked';
        if (this.developerSettingsCohortState === next) {
            this.syncDeveloperSettingsCohort(`${reason}:reconcile`);
            return false;
        }
        this.developerSettingsCohortState = next;
        this.syncDeveloperSettingsCohort(reason);
        return true;
    }
    syncDeveloperSettingsCohort(reason = 'developer-settings-cohort-sync') {
        const record = this.panels.settings ?? null;
        const enabled = this.getDeveloperSettingsCohortEnabled();
        this.root.userData.jamosXRDeveloperSettingsCohort = {
            state: this.developerSettingsCohortState,
            authority: 'XRDeveloperModeAuthority-derived-presentation',
            structurePolicy: 'permanent-row-structure-conditional-reserved-slot-occupancy',
            scrollStructureMutation: false,
            reason,
        };
        if (!record)
            return enabled;
        const reservedSlots = this.applyDeveloperReservedSlotOccupancy(record, enabled, reason);
        batchXRInteractionTargetMutation(`xr-settings-developer-cohort-${enabled ? 'mount' : 'unmount'}`, () => {
            for (const registration of record.targetRegistrations) {
                if (registration.developerOnly !== true)
                    continue;
                if (enabled && record.targetsAttached && !registration.attached) {
                    attachXRInteractionTarget(registration.object, registration.target);
                    registration.attached = true;
                }
                else if ((!enabled || !record.targetsAttached) && registration.attached) {
                    detachXRInteractionTarget(registration.object);
                    registration.attached = false;
                }
                registration.object.userData.jamosXRDeveloperSettingsEligible = enabled;
                registration.object.userData.jamosXRDeveloperSettingsCohortState = this.developerSettingsCohortState;
                notifyXRInteractionTargetStateChanged(registration.object, `developer-settings-cohort:${this.developerSettingsCohortState}:${reason}`);
            }
        });
        record.panelRoot.userData.jamosXRDeveloperSettingsCohort = {
            state: this.developerSettingsCohortState,
            structuralRowCount: this.getSettingsStructuralRowCount(),
            reservedLogicalRows: Array.from(reservedSlots.values()).map((slot) => slot.logicalRowIndex + 1),
            futurePlaceholderLogicalRows: Array.from(
                { length: Math.max(0, this.getSettingsStructuralRowCount() - PANEL_CONFIG.settings.controls.length) },
                (_, index) => PANEL_CONFIG.settings.controls.length + index + 1,
            ),
            developerControlIds: PANEL_CONFIG.settings.controls.filter((control) => control.developerOnly === true).map((control) => control.id),
            mountPolicy: 'authority-event-driven-reserved-slot-occupancy-plus-target-registration',
            scrollStructureMutation: false,
            reason,
        };
        return enabled;
    }
    installRowScrollPanel(kind, record) {
        const config = PANEL_CONFIG[kind];
        const scrollPanel = new JamOSXRAuthoredRowScrollPanel({
            kind,
            centeringRoot: this.centeringRoot,
            panelRoot: record.panelRoot,
            viewportRoot: record.viewportRoot,
            rowContentRoot: record.rowContentRoot,
            clipBounds: record.clipBounds,
            panelHitbox: record.panelHitbox,
            controls: config.controls,
            mode: 'finite',
            rowCount: Math.max(config.controls.length, XR_SETTINGS_ACCESSIBILITY_ROW_SCROLL_POC_ROW_COUNT),
            visibleRows: XR_SETTINGS_ACCESSIBILITY_ROW_SCROLL_VISIBLE_ROWS,
            bufferRowsBefore: 1,
            bufferRowsAfter: 1,
            primitiveProxyGroup: XR_SETTINGS_ACCESSIBILITY_ROW_SCROLL_PROXY_GROUP,
            registerTargetsOnlyWhenActive: true,
            onRowActivate: (logicalRowIndex, context) => {
                const control = config.controls[logicalRowIndex] ?? null;
                // Whole-row activation is intentionally toggle-only. Slider values are
                // owned by their exact authored rail proxy so label clicks cannot jump a
                // scale unexpectedly. Reserved Developer/Error slots remain structural
                // rows while locked, but their occupant is not eligible for activation.
                if (control?.developerOnly === true && !this.getDeveloperSettingsCohortEnabled())
                    return;
                if (control?.type === 'toggle')
                    this.activateControl(kind, control.id, context);
            },
            onHoverChange: (logicalRowIndex, hovered, context) => {
                record.panelRoot.userData.jamosXRLastRowScrollHover = { logicalRowIndex, hovered, handedness: context?.handedness ?? 'none' };
                this.setPanelHeaderHover(record, hovered, context);
            },
            onSurfaceHoverChange: (hovered, context) => this.setPanelHeaderHover(record, hovered, context),
        });
        scrollPanel.registerExternalHoverTargetId(`xr-${kind}-authored-panel-surface`);
        record.scrollPanel = scrollPanel;
        scrollPanel.authoredRows.filter((row) => row.root.name.endsWith('_Hand_Pointer')).forEach((row) => {
            const material = row.rowPanel?.material;
            record.handPointerMaterials?.push(...(Array.isArray(material) ? material : [material]).filter(Boolean));
        });
        record.proxies.push(...scrollPanel.getProxies());
    }
    // #region Hand pointer settings using the existing authored row and glyphs
    installHandPointerSettingRows(kind, record) {
        switch (kind) {
            case 'settings': break;
            default: return;
        }
        const sourceToggle = findExactNamedNode(record.instance, PANEL_CONFIG.settings.controls[0].nodeName);
        const sourceRow = this.resolveDirectRowRoot(sourceToggle, record.rowContentRoot);
        const secondToggle = findExactNamedNode(record.instance, PANEL_CONFIG.settings.controls[1].nodeName);
        const secondRow = this.resolveDirectRowRoot(secondToggle, record.rowContentRoot);
        switch (sourceRow == null || secondRow == null) {
            case true: return;
            default: break;
        }
        const sourcePanel = sourceRow.children.find((child) => String(child.name).endsWith('__RowPanel'));
        const secondPanel = secondRow.children.find((child) => String(child.name).endsWith('__RowPanel'));
        const sourceBounds = getBoundsRelativeTo(sourcePanel ?? sourceRow, record.rowContentRoot);
        const secondBounds = getBoundsRelativeTo(secondPanel ?? secondRow, record.rowContentRoot);
        // The shipped GLB bakes row positions into geometry; root translations
        // can all be zero. Derive pitch from the authored surfaces themselves.
        const pitch = secondBounds.getCenter(new THREE.Vector3()).y - sourceBounds.getCenter(new THREE.Vector3()).y;
        PANEL_CONFIG.settings.controls.filter((control) => control.handLabel).forEach((control) => {
            const index = PANEL_CONFIG.settings.controls.indexOf(control);
            const row = sourceRow.clone(true);
            record.handPointerMaterials ??= [];
            row.traverse((node) => {
                switch (node.isMesh === true) {
                    case false: return;
                    default: break;
                }
                const cloneMaterial = (material) => {
                    const clone = material.clone();
                    record.handPointerMaterials.push(clone);
                    return clone;
                };
                node.material = Array.isArray(node.material) ? node.material.map(cloneMaterial) : cloneMaterial(node.material);
            });
            row.name = `XR_settings_panel__Row${String(index + 1).padStart(2, '0')}_Hand_Pointer`;
            row.position.y = sourceRow.position.y + pitch * index;
            record.rowContentRoot.add(row);
            const toggle = findExactNamedNode(row, PANEL_CONFIG.settings.controls[0].nodeName);
            toggle.name = control.nodeName;
            const panel = row.children.find((child) => String(child.name).endsWith('__RowPanel'));
            // Preserve only the authored panel and toggle. The source row may
            // contain a nested authored label, so remove that label explicitly
            // from the clone without touching the original authored row.
            row.children.slice().forEach((child) => {
                const containsToggle = child === toggle || child.getObjectById(toggle.id) != null;
                switch (child === panel || containsToggle) {
                    case true: break;
                    default: row.remove(child);
                }
            });
            removeClonedAuthoredSettingsLabels(row, toggle);
            const bounds = getBoundsRelativeTo(panel ?? toggle, row);
            switch (bounds == null) {
                case true: return;
                default: break;
            }
            const size = bounds.getSize(new THREE.Vector3());
            const center = bounds.getCenter(new THREE.Vector3());
            const labelRevision = record.dynamicSettingsLabelRevision ?? 0;
            void sharedXRDynamicSettingsLabelAuthority.createTextLine(control.handLabel, {
                height: size.y * 0.28,
                maxWidth: size.x * 0.60,
                tracking: size.y * 0.018,
                name: `${row.name}__MeshLabelLine`,
            }).then((line) => {
                switch (this.panels[kind] === record
                    && (record.dynamicSettingsLabelRevision ?? 0) === labelRevision
                    && !this.disposed) {
                    case false: return;
                    default: break;
                }
                const anchor = new THREE.Group();
                anchor.name = `${row.name}__MeshLabel`;
                row.add(anchor);
                anchor.add(line);
                anchor.position.set(bounds.min.x + size.x * 0.35, center.y, bounds.max.z + size.y * 0.02);
            }).catch((error) => { row.userData.jamosXRHandLabelError = String(error?.message ?? error); });
        });
    }
    // #endregion
    prepareScrollContract(kind, record) {
        record.viewportRoot.userData.jamosXRScrollViewportAuthority = 'authored-scroll-ready-viewport';
        record.rowContentRoot.userData.jamosXRScrollContentAuthority = 'authored-row-content-root-only';
        record.rowContentRoot.userData.jamosXRScrollChoreographyAuthority = 'primitive-proxy-drives-authored-row-mesh-track';
        record.clipBounds.userData.jamosXRViewportClipBoundsAuthority = 'authored-clip-bounds-ready';
        record.rowContentRoot.userData.jamosXRScrollOffsetY = 0;
        record.rowContentRoot.userData.jamosXRScrollRangeY = 0;
        record.rowContentRoot.userData.jamosXRScrollUpdatePolicy = 'dirty-only-future-overflow';
        record.rowContentRoot.userData.jamosXRScrollModesSupported = ['finite', 'infinite'];
        record.panelRoot.userData.jamosXRScrollPrepared = true;
        record.panelRoot.userData.jamosXRPanelKind = kind;
        for (const node of [
            record.panelRoot,
            record.viewportRoot,
            record.rowContentRoot,
            record.clipBounds,
            record.panelHitbox,
        ]) {
            node.userData.jamosXRModeScaleRoot = this.modeScaleRoot.name;
            node.userData.jamosXRScaleInheritanceAuthority = 'centering-root-descendant-of-mode-scale-root';
        }
    }
    installInteractionTargets(kind, record) {
        const config = PANEL_CONFIG[kind];
        // The authored exact-bounds panel hitbox owns the low-priority modal surface.
        // It terminates controller rays on the panel without stealing activation from
        // the authored close, toggle, or slider groups layered above it.
        const panelProxy = this.createProxyForNode(record.panelHitbox, `${kind}-panel-surface`, 'xr-settings-accessibility-panel-surface', 100, 1.0, 0.01);
        if (panelProxy) {
            panelProxy.userData.jamosXRSemanticAction = 'xr.settings.panel-surface';
            this.registerPanelTarget(record, panelProxy, {
                id: `xr-${kind}-authored-panel-surface`,
                kind: 'xr-settings-accessibility-panel-surface',
                object: panelProxy,
                root: panelProxy,
                layer: 'XR_UI_TARGETS',
                priority: 100,
                acceptedModalities: ['controller'],
                acceptedInteractionTypes: ['ray-hover'],
                hoverTarget: { id: `xr-${kind}-authored-panel-surface`, type: 'panel-surface', source: config.panelHitboxName },
                hoverVisual: createNoVisualHoverDescriptor(panelProxy, `xr-${kind}-panel-surface-no-visual`),
                onHoverChange: (hovered, context) => {
                    panelProxy.userData.jamosXRHovered = !!hovered;
                    this.setPanelHeaderHover(record, hovered, context);
                },
                getRaycastObjects: () => this.isPanelInteractionActive(kind, record) && panelProxy.visible && !panelProxy.userData.ignoreXRRaycast ? [panelProxy] : [],
            });
            record.proxies.push(panelProxy);
            record.scrollPanel?.registerExternalHoverTargetId(`xr-${kind}-authored-panel-surface`);
        }
        const closeProxy = this.createProxyForNode(record.closeRoot, `${kind}-close`, 'xr-settings-accessibility-close', 1000, 1.35, 0.05);
        if (closeProxy) {
            closeProxy.userData.jamosXRSemanticAction = 'xr.settings.close';
            record.closeFeedback = this.createVisualFeedback(record.closeRoot);
            this.registerPanelTarget(record, closeProxy, {
                id: `xr-${kind}-authored-close`,
                kind: 'xr-settings-accessibility-close',
                object: closeProxy,
                root: record.closeRoot,
                layer: 'XR_UI_TARGETS',
                priority: 1000,
                acceptedModalities: ['controller'],
                acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
                hoverTarget: { id: `xr-${kind}-authored-close`, type: 'button', source: config.closeRootName },
                hoverVisual: {
                    ...createAuthoredRowHoverDescriptor(kind, -1, record.closeRoot),
                    ownershipKey: `xr-${kind}-authored-close`,
                    textStrength: 1.05,
                },
                activate: () => {
                    this.onClose('authored-close-button-trigger');
                },
                onHoverChange: (hovered, context) => {
                    closeProxy.userData.jamosXRHovered = !!hovered;
                    this.setVisualHovered(record.closeFeedback, !!hovered, true);
                    this.setPanelHeaderHover(record, hovered, context);
                },
                onPressChange: (pressed) => {
                    closeProxy.userData.jamosXRPressed = !!pressed;
                    this.setVisualPressed(record.closeFeedback, !!pressed, true);
                },
                getRaycastObjects: () => this.isPanelInteractionActive(kind, record) && closeProxy.visible && !closeProxy.userData.ignoreXRRaycast ? [closeProxy] : [],
            });
            record.proxies.push(closeProxy);
        }
        this.installScaleActionTargets(kind, record);
        for (const control of config.controls) {
            const node = findExactNamedNode(record.instance, control.nodeName);
            if (!node)
                continue;
            const proxy = this.createProxyForNode(node, `${kind}-${control.id}`, `xr-settings-${control.type}`, 850, control.type === 'slider' ? 1.18 : 1.28, control.type === 'slider' ? 0.055 : 0.05);
            if (!proxy)
                continue;
            if (kind === 'settings' && control.id === 'developer-panel') {
                this.installScaleProxyDebugVisual(
                    proxy,
                    SETTINGS_DEVELOPER_PANEL_PROXY_TEXTURE_URL,
                    'settings-developer-panel-toggle',
                );
                proxy.userData.jamosXRPrimitiveProxyDebugVisualAuthority = 'PASS69.375-settings-developer-mode-alternate-lock-unlock-proxy';
            }
            const binding = this.createControlBinding(kind, control, node, proxy);
            if (!binding) {
                proxy.geometry.dispose();
                proxy.parent?.remove(proxy);
                continue;
            }
            record.controls.set(control.id, binding);
            const logicalRowIndex = config.controls.findIndex((candidate) => candidate.id === control.id);
            const rowRoot = this.resolveDirectRowRoot(node, record.rowContentRoot) ?? node;
            rowRoot.userData.jamosXRHoverGlowOwnership = 'authored-row-surface-text-and-control-only';
            rowRoot.userData.jamosXRHoverGlowHelperPanelsAllowed = false;
            proxy.userData.jamosXRControlId = control.id;
            proxy.userData.jamosXRControlType = control.type;
            proxy.userData.jamosXRAuthoredControlNode = control.nodeName;
            proxy.userData.jamosXRSemanticAction = control.type === 'slider'
                ? `xr.${kind}.slider.intent`
                : `xr.${kind}.toggle.intent`;
            this.registerPanelTarget(record, proxy, {
                id: binding.targetId,
                kind: `xr-settings-${control.type}`,
                object: proxy,
                root: rowRoot,
                layer: 'XR_UI_TARGETS',
                priority: 850,
                acceptedModalities: ['controller'],
                acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
                hoverTarget: { id: binding.targetId, type: control.type, source: control.nodeName },
                hoverVisual: createAuthoredControlHoverDescriptor(kind, logicalRowIndex, rowRoot, node),
                activate: (context) => this.activateControl(kind, control.id, context),
                onHoverChange: (hovered, context) => {
                    proxy.userData.jamosXRHovered = !!hovered;
                    this.setVisualHovered(binding.feedback, !!hovered, false);
                    record.scrollPanel?.setControlHover(control.id, !!hovered, context);
                },
                onPressChange: (pressed) => {
                    proxy.userData.jamosXRPressed = !!pressed;
                    this.setVisualPressed(binding.feedback, !!pressed, false);
                    if (!pressed && binding.type === 'slider')
                        this.endSliderDrag(record, binding);
                },
                onPressMove: binding.type === 'slider'
                    ? (context) => this.updateSliderFromContext(kind, record, binding, context, true)
                    : undefined,
                getRaycastObjects: () => this.isPanelInteractionActive(kind, record) && proxy.visible && !proxy.userData.ignoreXRRaycast ? [proxy] : [],
            }, { developerOnly: kind === 'settings' && control.developerOnly === true });
            record.scrollPanel?.registerControlProxy({
                controlId: control.id,
                targetId: binding.targetId,
                proxy,
                authoredNode: node,
            });
            record.proxies.push(proxy);
        }
        if (kind === 'settings')
            this.syncDeveloperSettingsCohort('settings-interaction-targets-installed');
    }
    installScaleActionTargets(kind, record) {
        const binding = record.scaleAction;
        if (!binding)
            return;
        const maximizingTargetId = `xr-${kind}-maximizing-scale`;
        const returnDefaultTargetId = `xr-${kind}-return-default-scale`;
        const hasTarget = (id) => record.targetRegistrations.some((entry) => entry.target.id === id);
        if (!hasTarget(maximizingTargetId)) {
            this.registerPanelTarget(record, binding.maximizingProxy, {
                id: maximizingTargetId,
                kind: `xr-${kind}-panel-maximizing-scale-control`,
                object: binding.maximizingProxy,
                root: binding.maximizingRoot,
                layer: 'XR_UI_TARGETS',
                priority: 940,
                acceptedModalities: ['controller'],
                acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
                hoverTarget: { id: maximizingTargetId, type: 'button', source: binding.maximizingRoot.name },
                hoverVisual: createAuthoredScaleButtonHoverDescriptor(kind, 'maximize', binding.maximizingRoot),
                activate: () => this.requestScaleMode(kind, 'maximized', `${kind}-panel-maximize-scale-button-trigger`),
                onHoverChange: (hovered) => {
                    binding.maximizingProxy.userData.jamosXRHovered = !!hovered;
                },
                onPressChange: (pressed) => {
                    binding.maximizingProxy.userData.jamosXRPressed = !!pressed;
                },
                getRaycastObjects: () => this.isPanelInteractionActive(kind, record)
                    && binding.maximizingProxy.visible
                    && !binding.maximizingProxy.userData.ignoreXRRaycast
                    ? [binding.maximizingProxy]
                    : [],
            });
        }
        if (!hasTarget(returnDefaultTargetId)) {
            this.registerPanelTarget(record, binding.returnDefaultProxy, {
                id: returnDefaultTargetId,
                kind: `xr-${kind}-panel-return-default-scale-control`,
                object: binding.returnDefaultProxy,
                root: binding.returnDefaultRoot,
                layer: 'XR_UI_TARGETS',
                priority: 940,
                acceptedModalities: ['controller'],
                acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
                hoverTarget: { id: returnDefaultTargetId, type: 'button', source: binding.returnDefaultRoot.name },
                hoverVisual: createAuthoredScaleButtonHoverDescriptor(kind, 'return-default', binding.returnDefaultRoot),
                activate: () => this.requestScaleMode(kind, 'default', `${kind}-panel-return-default-scale-button-trigger`),
                onHoverChange: (hovered) => {
                    binding.returnDefaultProxy.userData.jamosXRHovered = !!hovered;
                },
                onPressChange: (pressed) => {
                    binding.returnDefaultProxy.userData.jamosXRPressed = !!pressed;
                },
                getRaycastObjects: () => this.isPanelInteractionActive(kind, record)
                    && binding.returnDefaultProxy.visible
                    && !binding.returnDefaultProxy.userData.ignoreXRRaycast
                    ? [binding.returnDefaultProxy]
                    : [],
            });
        }
        if (!record.proxies.includes(binding.maximizingProxy))
            record.proxies.push(binding.maximizingProxy);
        if (!record.proxies.includes(binding.returnDefaultProxy))
            record.proxies.push(binding.returnDefaultProxy);
    }
    resolveDirectRowRoot(node, rowContentRoot) {
        let cursor = node;
        while (cursor && cursor.parent && cursor.parent !== rowContentRoot)
            cursor = cursor.parent;
        return cursor?.parent === rowContentRoot ? cursor : null;
    }
    createProxyForNode(node, id, semanticRole, priority, expansion, minimumPhysicalSizeMeters) {
        const bounds = getBoundsRelativeTo(node, this.centeringRoot);
        if (!bounds)
            return null;
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const placementScale = Math.max(0.0001, Math.abs(this.placementRoot.scale.x));
        const minimumLocalSize = minimumPhysicalSizeMeters / placementScale;
        size.x = Math.max(minimumLocalSize, size.x * expansion);
        size.y = Math.max(minimumLocalSize, size.y * expansion);
        size.z = Math.max(0.015 / placementScale, size.z * 1.5);
        const proxy = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), getSharedXRInvisibleInteractionMaterial());
        proxy.name = `XRSettingsAccessibilitySolidHitProxy_${id}`;
        proxy.position.copy(center);
        proxy.visible = false;
        proxy.userData.jamosXRHitProxy = true;
        proxy.userData.jamosXRPrimitiveProxy = true;
        proxy.userData.jamosXRHoverGlowExclude = true;
        proxy.userData.jamosXRHoverGlowHelperPanelsAllowed = false;
        proxy.userData.jamosXRPrimitiveProxyGroup = 'settings-accessibility-authored-controls';
        proxy.userData.jamosXRSemanticRole = semanticRole;
        proxy.userData.jamosXRInteractionPriority = priority;
        proxy.userData.jamosXRVisualOwner = 'XRSettingsAccessibilityAuthoredPresenter';
        proxy.userData.jamosXRModeScaleRoot = this.modeScaleRoot.name;
        proxy.userData.jamosXRScaleInheritanceAuthority = proxy.parent?.name?.includes('ScaleControlSlot')
            ? 'exact-scale-control-slot-descendant-of-mode-scale-root'
            : 'centering-root-descendant-of-mode-scale-root';
        proxy.userData.jamosXRInputActive = false;
        proxy.userData.ignoreXRRaycast = true;
        this.centeringRoot.add(proxy);
        return proxy;
    }
    captureToggleMaterialStates(parts) {
        const states = [];
        for (const part of parts) {
            part.traverse((object) => {
                const mesh = object;
                if (!mesh.isMesh || !mesh.material)
                    return;
                const sourceMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
                const clonedMaterials = sourceMaterials.map((source) => {
                    const clone = source.clone();
                    clone.name = `${source.name || 'XRToggleMaterial'}__StateIsolated`;
                    clone.needsUpdate = true;
                    return clone;
                });
                mesh.material = Array.isArray(mesh.material) ? clonedMaterials : clonedMaterials[0];
                for (const material of clonedMaterials) {
                    const candidate = material;
                    states.push({
                        material,
                        authoredColor: candidate.color?.isColor ? candidate.color.clone() : null,
                        authoredEmissive: candidate.emissive?.isColor ? candidate.emissive.clone() : null,
                    });
                }
            });
        }
        return states;
    }
    applyToggleColorState(binding) {
        const apply = (states, offColor) => {
            for (const state of states) {
                const material = state.material;
                if (material.color?.isColor) {
                    material.color.copy(binding.value && state.authoredColor ? state.authoredColor : offColor);
                }
                if (material.emissive?.isColor) {
                    if (binding.value && state.authoredEmissive) {
                        material.emissive.copy(state.authoredEmissive);
                    }
                    else {
                        material.emissive.copy(offColor).multiplyScalar(TOGGLE_OFF_EMISSIVE_SCALE);
                    }
                }
                material.needsUpdate = true;
                material.userData = {
                    ...(material.userData ?? {}),
                    jamosXRToggleVisualState: binding.value ? 'on-authored' : 'off-muted',
                    jamosXRToggleColorAuthority: 'XRSettingsAccessibilityAuthoredPresenter',
                };
            }
        };
        apply(binding.trackMaterialStates, TOGGLE_OFF_TRACK_COLOR);
        apply(binding.thumbMaterialStates, TOGGLE_OFF_THUMB_COLOR);
        binding.node.userData.jamosXRToggleVisualState = binding.value ? 'on-authored' : 'off-muted';
    }
    createControlBinding(kind, control, node, proxy) {
        const feedback = this.createVisualFeedback(node);
        const targetId = `xr-${kind}-${control.id}`;
        if (control.type === 'toggle') {
            const thumbParts = indexedPartNodes(node, [0, 1, 2]);
            const trackParts = indexedPartNodes(node, [3, 4, 5]);
            const thumbBounds = getCombinedBoundsRelativeTo(thumbParts, node);
            const trackBounds = getCombinedBoundsRelativeTo(trackParts, node);
            if (!thumbParts.length || !thumbBounds || !trackBounds)
                return null;
            const thumbCenter = thumbBounds.getCenter(new THREE.Vector3());
            const thumbSize = thumbBounds.getSize(new THREE.Vector3());
            const trackCenter = trackBounds.getCenter(new THREE.Vector3());
            const trackSize = trackBounds.getSize(new THREE.Vector3());
            const travel = Math.max(0, (trackSize.x - thumbSize.x) * 0.5);
            const onOffsetX = trackCenter.x + travel - thumbCenter.x;
            const offOffsetX = trackCenter.x - travel - thumbCenter.x;
            const value = control.initialToggleValue ?? true;
            const thumbMaterialStates = this.captureToggleMaterialStates(thumbParts);
            const trackMaterialStates = this.captureToggleMaterialStates(trackParts);
            const binding = {
                type: control.type,
                spec: control,
                node,
                proxy,
                targetId,
                feedback,
                thumbParts,
                thumbBasePositions: thumbParts.map((part) => part.position.clone()),
                thumbMaterialStates,
                trackMaterialStates,
                value,
                onOffsetX,
                offOffsetX,
                currentOffsetX: value ? onOffsetX : offOffsetX,
                targetOffsetX: value ? onOffsetX : offOffsetX,
            };
            this.applyToggleOffset(binding, binding.currentOffsetX);
            this.applyToggleColorState(binding);
            node.userData.jamosXRPreviewToggleValue = value;
            return binding;
        }
        const knobParts = indexedPartNodes(node, [0, 1]);
        const trackParts = indexedPartNodes(node, [2, 3, 4]);
        const knobBounds = getCombinedBoundsRelativeTo(knobParts, node);
        const trackBounds = getCombinedBoundsRelativeTo(trackParts, node);
        if (!knobParts.length || !knobBounds || !trackBounds)
            return null;
        const knobCenter = knobBounds.getCenter(new THREE.Vector3());
        const knobSize = knobBounds.getSize(new THREE.Vector3());
        const trackCenter = trackBounds.getCenter(new THREE.Vector3());
        const trackSize = trackBounds.getSize(new THREE.Vector3());
        const travel = Math.max(0, (trackSize.x - knobSize.x) * 0.5);
        const minLocalX = trackCenter.x - travel;
        const maxLocalX = trackCenter.x + travel;
        const minOffsetX = minLocalX - knobCenter.x;
        const maxOffsetX = maxLocalX - knobCenter.x;
        const value = THREE.MathUtils.clamp(control.initialSliderValue ?? 0.5, 0, 1);
        const binding = {
            type: control.type,
            spec: control,
            node,
            proxy,
            targetId,
            feedback,
            knobParts,
            knobBasePositions: knobParts.map((part) => part.position.clone()),
            value,
            minLocalX,
            maxLocalX,
            minOffsetX,
            maxOffsetX,
        };
        this.applySliderValue(binding, value);
        node.userData.jamosXRPreviewSliderValue = value;
        return binding;
    }
    createVisualFeedback(node) {
        return {
            node,
            baseScale: node.scale.clone(),
            currentScale: 1,
            targetScale: 1,
            hovered: false,
            pressed: false,
        };
    }
    registerPanelTarget(record, object, target, options = {}) {
        record.targetRegistrations.push({ object, target, developerOnly: options.developerOnly === true, attached: false });
    }
    setPanelHeaderHover(record, hovered, context) {
        const sourceKey = hoverSourceKey(context);
        if (hovered) {
            if (record.headerGlowSources.has(sourceKey))
                return;
            record.headerGlowSources.add(sourceKey);
            defaultXRHoverGlowStateMachine.dispatch({ type: 'hover-enter', target: record.headerGlowTarget, sourceKey });
            return;
        }
        if (!record.headerGlowSources.delete(sourceKey))
            return;
        defaultXRHoverGlowStateMachine.dispatch({ type: 'hover-leave', targetId: record.headerGlowTarget.id, sourceKey });
    }
    clearPanelHeaderHover(record) {
        for (const sourceKey of Array.from(record.headerGlowSources)) {
            defaultXRHoverGlowStateMachine.dispatch({ type: 'hover-leave', targetId: record.headerGlowTarget.id, sourceKey });
        }
        record.headerGlowSources.clear();
    }
    attachPanelTargets(record) {
        if (record.targetsAttached)
            return;
        batchXRInteractionTargetMutation('xr-settings-accessibility-panel-target-attach', () => {
            for (const registration of record.targetRegistrations) {
                if (!this.isPanelTargetRegistrationEligible(registration))
                    continue;
                attachXRInteractionTarget(registration.object, registration.target);
                registration.attached = true;
            }
        });
        record.targetsAttached = true;
    }
    detachPanelTargets(record) {
        if (!record.targetsAttached)
            return;
        batchXRInteractionTargetMutation('xr-settings-accessibility-panel-target-detach', () => {
            for (const registration of record.targetRegistrations) {
                if (registration.attached)
                    detachXRInteractionTarget(registration.object);
                registration.attached = false;
            }
        });
        record.targetsAttached = false;
    }
    isPanelInteractionActive(kind, record) {
        return !this.disposed
            && this.root.visible
            && !this.openAnimationActive
            && !this.closeAnimationActive
            && this.activeKind === kind
            && record.instance.visible
            && record.targetsAttached
            && !!this.activeToken
            && this.activeToken.panelKind === kind
            && this.isTokenCurrent(this.activeToken);
    }
    getActiveRecord() {
        if (!this.root.visible || !this.activeKind || !this.activeToken)
            return null;
        const record = this.panels[this.activeKind] ?? null;
        if (!record || !this.isPanelInteractionActive(this.activeKind, record))
            return null;
        return record;
    }
    getInteractionNowMs(context) {
        const contextTime = Number(context?.timeStamp ?? context?.timestamp ?? context?.nowMs);
        if (Number.isFinite(contextTime))
            return contextTime;
        try {
            return performance.now();
        }
        catch {
            return Date.now();
        }
    }
    getDeveloperUnlockBadgeSettledVisibility() {
        try {
            return this.isDeveloperModeEnabled() === true;
        }
        catch {
            return false;
        }
    }
    syncDeveloperUnlockBadgeAuthorityPresentation(reason = 'developer-mode-authority-sync') {
        const visible = this.getDeveloperUnlockBadgeSettledVisibility();
        this.setDeveloperUnlockBadgeRevealVisible(visible, `${reason}:${visible ? 'developer-mode-on-visible' : 'developer-mode-off-invisible'}`);
        return visible;
    }
    resetDeveloperUnlockSequence(reason = 'reset') {
        this.developerUnlockClickCount = 0;
        this.developerUnlockLastClickAtMs = -Infinity;
        this.syncDeveloperUnlockBadgeAuthorityPresentation(`${reason}:reset-to-authority-settled-state`);
        this.root.userData.jamosXRDeveloperUnlockProgress = {
            count: 0,
            required: XR_DEVELOPER_UNLOCK_CLICK_THRESHOLD,
            revealAt: XR_DEVELOPER_UNLOCK_REVEAL_CLICK,
            reason,
        };
    }
    blockLockedDeveloperControlActivation(kind, controlId) {
        if (kind !== 'settings')
            return false;
        let developerModeEnabled = false;
        try {
            developerModeEnabled = this.isDeveloperModeEnabled() === true;
        }
        catch { }
        if (developerModeEnabled)
            return false;
        if (controlId === 'error-panel') {
            this.lastReason = 'xr-developer-unlock-blocked-error-panel-mirror';
            return true;
        }
        if (controlId === 'developer-panel') {
            this.lastReason = 'xr-developer-unlock-blocked-normal-developer-toggle-while-locked';
            return true;
        }
        return false;
    }
    consumeDeveloperUnlockBadgeActivation(context) {
        const primitive = this.developerUnlockBadgePrimitive;
        const scopeRoot = this.developerUnlockBadgeScopeRoot;
        const settingsSectionActive = !!primitive
            && !!scopeRoot
            && this.developerUnlockBadgeSectionActive
            && scopeRoot.visible === true
            && primitive.userData.jamosXRInputActive === true
            && primitive.userData.ignoreXRRaycast !== true
            && this.developerUnlockBadgeAnimationPhase !== 'unspawning';
        if (!settingsSectionActive) {
            this.lastReason = 'xr-developer-unlock-blocked-outside-active-xr-settings-section';
            return false;
        }
        const nowMs = this.getInteractionNowMs(context);
        if (!Number.isFinite(this.developerUnlockLastClickAtMs)
            || nowMs - this.developerUnlockLastClickAtMs > XR_DEVELOPER_UNLOCK_CLICK_WINDOW_MS
            || nowMs < this.developerUnlockLastClickAtMs) {
            this.resetDeveloperUnlockSequence('secret-developer-xr-access-click-window-expired');
        }
        this.developerUnlockLastClickAtMs = nowMs;
        this.developerUnlockClickCount += 1;
        this.controlActivationCount += 1;
        let developerModeEnabled = false;
        try {
            developerModeEnabled = this.isDeveloperModeEnabled() === true;
        }
        catch { }
        if (this.developerUnlockClickCount === XR_DEVELOPER_UNLOCK_REVEAL_CLICK) {
            this.setDeveloperUnlockBadgeRevealVisible(!developerModeEnabled, developerModeEnabled
                ? 'secret-developer-xr-access-third-valid-click-hide-while-unlocked'
                : 'secret-developer-xr-access-third-valid-click-reveal-while-locked');
        }
        const requestedEnabled = !developerModeEnabled;
        const thresholdReached = this.developerUnlockClickCount >= XR_DEVELOPER_UNLOCK_CLICK_THRESHOLD;
        const detail = {
            panelKind: this.activeKind ?? null,
            controlId: 'jamos-xr-badge-unlock',
            count: this.developerUnlockClickCount,
            required: XR_DEVELOPER_UNLOCK_CLICK_THRESHOLD,
            revealAt: XR_DEVELOPER_UNLOCK_REVEAL_CLICK,
            thresholdReached,
            currentDeveloperModeEnabled: developerModeEnabled,
            requestedEnabled,
            source: 'controller-trigger-jamos-xr-badge-proxy',
            handedness: String(context?.handedness ?? 'none'),
            requestGeneration: this.activeToken?.requestGeneration ?? null,
            settingsPanelOpen: this.activeKind === 'settings' && this.root.visible === true,
            integrationBoundary: requestedEnabled
                ? 'gateway-challenge-can-replace-current-direct-unlock-callback'
                : 'existing-developer-mode-authority-direct-disable',
        };
        this.root.userData.jamosXRDeveloperUnlockProgress = detail;
        primitive.userData.jamosXRDeveloperUnlockProgress = detail;
        if (!thresholdReached) {
            this.lastReason = `xr-developer-unlock-progress-${this.developerUnlockClickCount}-of-${XR_DEVELOPER_UNLOCK_CLICK_THRESHOLD}`;
            return true;
        }
        this.developerUnlockRequestCount += 1;
        let accepted = false;
        try {
            accepted = this.onDeveloperUnlockRequest({ ...detail, count: XR_DEVELOPER_UNLOCK_CLICK_THRESHOLD }) !== false;
        }
        catch (error) {
            this.root.userData.jamosXRDeveloperUnlockRequestError = String(error?.message ?? error);
        }
        // Settle from the single XR Developer Mode authority after click five.
        // Enable requests intercepted by Gateway remain OFF/invisible until a win;
        // direct disable requests become OFF/invisible immediately.
        this.resetDeveloperUnlockSequence('secret-developer-xr-access-five-click-request-complete');
        this.lastReason = accepted
            ? `xr-developer-mode-secret-toggle-request-accepted:${requestedEnabled ? 'on' : 'off'}`
            : `xr-developer-mode-secret-toggle-request-deferred:${requestedEnabled ? 'on' : 'off'}`;
        return true;
    }
    activateControl(kind, controlId, context) {
        const record = this.panels[kind];
        if (!record || !this.isPanelInteractionActive(kind, record))
            return;
        if (this.blockLockedDeveloperControlActivation(kind, controlId))
            return;
        const binding = record.controls.get(controlId);
        if (!binding)
            return;
        if (binding.type === 'toggle') {
            binding.value = !binding.value;
            binding.targetOffsetX = binding.value ? binding.onOffsetX : binding.offOffsetX;
            binding.node.userData.jamosXRPreviewToggleValue = binding.value;
            this.applyToggleColorState(binding);
            this.controlActivationCount += 1;
            this.emitControlIntent(kind, binding, context);
            return;
        }
        if (!context?.worldPoint)
            return;
        record.activeSliderId = binding.spec.id;
        record.activeSliderSourceId = String(context.sourceId ?? context.handedness ?? 'controller');
        binding.node.userData.jamosXRSliderDragActive = true;
        this.controlActivationCount += 1;
        this.updateSliderFromContext(kind, record, binding, context, false);
    }
    updateSliderFromContext(kind, record, binding, context, isDragMove) {
        // Pass 69.155 equivalent was: worldToLocal(context.worldPoint.clone()).
        // Pass 69.211 deliberately reuses scratchWorldPoint to avoid drag churn.
        if (!this.isPanelInteractionActive(kind, record) || !context?.worldPoint)
            return;
        if (record.activeSliderId !== binding.spec.id)
            return;
        const sourceId = String(context.sourceId ?? context.handedness ?? 'controller');
        if (record.activeSliderSourceId && record.activeSliderSourceId !== sourceId)
            return;
        this.scratchWorldPoint.copy(context.worldPoint);
        binding.node.worldToLocal(this.scratchWorldPoint);
        const nextValue = THREE.MathUtils.clamp((this.scratchWorldPoint.x - binding.minLocalX) / Math.max(0.0001, binding.maxLocalX - binding.minLocalX), 0, 1);
        if (Math.abs(nextValue - binding.value) < SLIDER_VALUE_EPSILON && isDragMove)
            return;
        binding.value = nextValue;
        binding.node.userData.jamosXRPreviewSliderValue = nextValue;
        this.applySliderValue(binding, nextValue);
        if (isDragMove)
            this.controlDragUpdateCount += 1;
        this.emitControlIntent(kind, binding, context);
    }
    endSliderDrag(record, binding) {
        if (record.activeSliderId !== binding.spec.id)
            return;
        binding.node.userData.jamosXRSliderDragActive = false;
        record.activeSliderId = null;
        record.activeSliderSourceId = null;
    }
    emitControlIntent(kind, binding, context) {
        const intent = {
            panelKind: kind,
            controlId: binding.spec.id,
            controlType: binding.type,
            authoredNodeName: binding.spec.nodeName,
            normalizedSliderValue: binding.type === 'slider' ? binding.value : null,
            toggleValue: binding.type === 'toggle' ? binding.value : null,
            source: context?.sourceKind === 'hand' ? 'hand-gesture' : 'controller-trigger',
            handedness: String(context?.handedness ?? 'none'),
            requestGeneration: this.activeToken?.requestGeneration ?? null,
        };
        this.root.userData.jamosXRLastControlIntent = intent;
        this.onControlIntent(intent);
    }
    applyToggleOffset(binding, offsetX) {
        for (let i = 0; i < binding.thumbParts.length; i += 1) {
            const part = binding.thumbParts[i];
            const base = binding.thumbBasePositions[i];
            if (!part || !base)
                continue;
            part.position.set(base.x + offsetX, base.y, base.z);
        }
        binding.node.updateMatrixWorld(true);
    }
    applySliderValue(binding, value) {
        const offsetX = THREE.MathUtils.lerp(binding.minOffsetX, binding.maxOffsetX, value);
        for (let i = 0; i < binding.knobParts.length; i += 1) {
            const part = binding.knobParts[i];
            const base = binding.knobBasePositions[i];
            if (!part || !base)
                continue;
            part.position.set(base.x + offsetX, base.y, base.z);
        }
        binding.node.updateMatrixWorld(true);
    }
    requestScaleMode(kind, mode, reason) {
        this.setScaleMode(kind, mode, true, reason);
    }
    beginCoreScaleTransition(kind, record, mode, reason) {
        const existing = record.coreScaleTransition;
        const targetScaleMultiplier = mode === 'maximized'
            ? MAXIMIZED_SCALE_MULTIPLIER
            : DEFAULT_SCALE_MULTIPLIER;
        if (existing && Math.abs(existing.transitionTargetScaleMultiplier - targetScaleMultiplier) <= SCALE_SETTLE_EPSILON) {
            return false;
        }
        if (!existing && this.scaleModes[kind] === mode)
            return false;
        const currentScaleMultiplier = existing?.currentScaleMultiplier
            ?? Math.max(0.0001, Number(this.modeScaleRoot.scale.x) || DEFAULT_SCALE_MULTIPLIER);
        const distance = Math.abs(targetScaleMultiplier - currentScaleMultiplier);
        if (distance <= SCALE_SETTLE_EPSILON) {
            record.coreScaleTransition = null;
            this.applyScaleModeImmediate(kind, record, mode, `${reason}:already-at-target`);
            return true;
        }
        record.pendingScaleRequest = null;
        record.coreScaleTransition = {
            panelKind: kind,
            mode: this.scaleModes[kind],
            phase: mode === 'maximized' ? 'maximizing' : 'restoring-default',
            activeAction: mode === 'maximized' ? 'return-default' : 'maximize',
            currentScaleMultiplier,
            transitionStartScaleMultiplier: currentScaleMultiplier,
            transitionTargetScaleMultiplier: targetScaleMultiplier,
            transitionElapsedSeconds: 0,
            transitionDurationSeconds: FULL_SCALE_TRANSITION_SECONDS
                * distance
                / (MAXIMIZED_SCALE_MULTIPLIER - DEFAULT_SCALE_MULTIPLIER),
            reason,
        };
        if (record.scaleActionCore)
            record.scaleActionCore.maximizingRoot.visible = false;
        this.updateScaleActionVisibility(record);
        this.root.userData.jamosXRScaleTransition = {
            panelKind: kind,
            from: this.scaleModes[kind],
            to: mode,
            stage: record.coreScaleTransition.phase,
            reason,
            accessoryIndependent: true,
        };
        this.emitScaleModeEvent('jamos:xr-settings-scale-mode-changing', kind, mode, reason);
        sharedJamOSXRAssetRegistry.setDormancy(record.instance, 'animating', reason);
        this.lastReason = `${reason}:core-scale-transaction-started-immediately`;
        return true;
    }
    setScaleMode(kind, mode, animate, reason) {
        const record = this.panels[kind];
        if (!record) {
            this.scaleModes[kind] = mode;
            return true;
        }
        const binding = record.scaleAction;
        if (!binding) {
            if (mode === 'maximized' && record.scaleAccessoryLoadFailed) {
                this.lastReason = `${kind}-maximize-rejected-return-default-accessory-unavailable`;
                return false;
            }
            if (!animate || !this.isPanelInteractionActive(kind, record)) {
                this.applyScaleModeImmediate(kind, record, mode, reason);
                return true;
            }
            return this.beginCoreScaleTransition(kind, record, mode, reason);
        }
        const idle = binding.phase === 'default-idle' || binding.phase === 'maximized-idle';
        if (!idle)
            return false;
        if (binding.mode === mode)
            return false;
        if (!animate || !this.isPanelInteractionActive(kind, record)) {
            this.applyScaleModeImmediate(kind, record, mode, reason);
            return true;
        }
        binding.transitionElapsedSeconds = 0;
        binding.transitionStartScaleMultiplier = binding.currentScaleMultiplier;
        binding.transitionTargetScaleMultiplier = mode === 'maximized'
            ? MAXIMIZED_SCALE_MULTIPLIER
            : DEFAULT_SCALE_MULTIPLIER;
        binding.transitionDurationSeconds = FULL_SCALE_TRANSITION_SECONDS
            * Math.max(0.0001, Math.abs(binding.transitionTargetScaleMultiplier - binding.currentScaleMultiplier))
            / (MAXIMIZED_SCALE_MULTIPLIER - DEFAULT_SCALE_MULTIPLIER);
        if (mode === 'maximized') {
            binding.phase = 'maximizing';
            binding.activeAction = 'return-default';
            binding.maximizingProgress = 0;
            this.applyMaximizingSymbolProgress(binding, 0);
            binding.maximizingRoot.visible = false;
            binding.returnDefaultRoot.visible = false;
        }
        else {
            binding.phase = 'restoring-default';
            binding.activeAction = 'maximize';
            binding.returnDefaultProgress = 0;
            this.applyReturnDefaultSymbolProgress(binding, 0);
            binding.returnDefaultRoot.visible = false;
            binding.maximizingRoot.visible = false;
        }
        binding.slotRoot.updateMatrixWorld(true);
        this.updateScaleActionVisibility(record);
        this.root.userData.jamosXRScaleTransition = {
            panelKind: kind,
            from: binding.mode,
            to: mode,
            stage: binding.phase,
            reason,
        };
        this.emitScaleModeEvent('jamos:xr-settings-scale-mode-changing', kind, mode, reason);
        sharedJamOSXRAssetRegistry.setDormancy(record.instance, 'animating', reason);
        this.lastReason = reason;
        return true;
    }
    applyScaleModeImmediate(kind, record, mode, reason) {
        const binding = record.scaleAction;
        if (!binding) {
            record.coreScaleTransition = null;
            record.pendingScaleRequest = null;
            this.scaleModes[kind] = mode;
            if (this.activeKind === kind || !this.root.visible) {
                this.modeScaleRoot.scale.setScalar(mode === 'maximized' ? MAXIMIZED_SCALE_MULTIPLIER : DEFAULT_SCALE_MULTIPLIER);
                this.modeScaleRoot.updateMatrixWorld(true);
            }
            if (record.scaleActionCore) {
                record.scaleActionCore.maximizingRoot.visible = mode === 'default';
            }
            this.updateScaleActionVisibility(record);
            this.root.userData.jamosXRScaleTransition = null;
            this.lastReason = `${reason}:scale-action-not-ready`;
            return;
        }
        record.coreScaleTransition = null;
        record.pendingScaleRequest = null;
        binding.mode = mode;
        binding.phase = mode === 'maximized' ? 'maximized-idle' : 'default-idle';
        binding.activeAction = mode === 'maximized' ? 'return-default' : 'maximize';
        binding.currentScaleMultiplier = mode === 'maximized' ? MAXIMIZED_SCALE_MULTIPLIER : DEFAULT_SCALE_MULTIPLIER;
        binding.transitionStartScaleMultiplier = binding.currentScaleMultiplier;
        binding.transitionTargetScaleMultiplier = binding.currentScaleMultiplier;
        binding.transitionElapsedSeconds = 0;
        binding.transitionDurationSeconds = 0;
        binding.maximizingProgress = 0;
        binding.returnDefaultProgress = 0;
        this.applyMaximizingSymbolProgress(binding, 0);
        this.applyReturnDefaultSymbolProgress(binding, 0);
        binding.maximizingRoot.visible = mode === 'default';
        binding.returnDefaultRoot.visible = mode === 'maximized';
        this.scaleModes[kind] = mode;
        if (this.activeKind === kind || !this.root.visible) {
            this.modeScaleRoot.scale.setScalar(binding.currentScaleMultiplier);
            this.modeScaleRoot.updateMatrixWorld(true);
        }
        binding.slotRoot.updateMatrixWorld(true);
        this.updateScaleActionVisibility(record);
        this.root.userData.jamosXRScaleTransition = null;
        this.lastReason = reason;
    }
    updateScaleAction(record, dtSeconds) {
        const binding = record.scaleAction;
        if (!this.hasScaleActionWork(record))
            return;
        if (!binding) {
            const transition = record.coreScaleTransition;
            if (!transition)
                return;
            transition.transitionElapsedSeconds += dtSeconds;
            const linearProgress = THREE.MathUtils.clamp(transition.transitionElapsedSeconds / Math.max(0.0001, transition.transitionDurationSeconds), 0, 1);
            transition.currentScaleMultiplier = THREE.MathUtils.lerp(transition.transitionStartScaleMultiplier, transition.transitionTargetScaleMultiplier, easeInOutCubic(linearProgress));
            this.modeScaleRoot.scale.setScalar(transition.currentScaleMultiplier);
            this.modeScaleRoot.updateMatrixWorld(true);
            if (linearProgress < 1 - SCALE_SETTLE_EPSILON)
                return;
            const completedMode = transition.phase === 'maximizing'
                ? 'maximized'
                : 'default';
            record.coreScaleTransition = null;
            const kind = transition.panelKind;
            this.scaleModes[kind] = completedMode;
            this.modeScaleRoot.scale.setScalar(completedMode === 'maximized' ? MAXIMIZED_SCALE_MULTIPLIER : DEFAULT_SCALE_MULTIPLIER);
            if (record.scaleActionCore)
                record.scaleActionCore.maximizingRoot.visible = completedMode === 'default';
            this.updateScaleActionVisibility(record);
            this.modeScaleRoot.updateMatrixWorld(true);
            this.scaleModeChangeCount += 1;
            this.root.userData.jamosXRScaleTransition = null;
            this.emitScaleModeEvent('jamos:xr-settings-scale-mode-changed', kind, completedMode, 'core-scale-transition-complete');
            sharedJamOSXRAssetRegistry.setDormancy(record.instance, 'visible-idle', 'core-scale-transition-complete');
            this.lastReason = `${kind}-${completedMode}-core-scale-transition-complete`;
            if (completedMode === 'maximized') {
                void this.installScaleActionBindingForRecord(kind, record);
            }
            return;
        }
        binding.transitionElapsedSeconds += dtSeconds;
        const linearProgress = THREE.MathUtils.clamp(binding.transitionElapsedSeconds / Math.max(0.0001, binding.transitionDurationSeconds), 0, 1);
        const easedProgress = easeInOutCubic(linearProgress);
        binding.currentScaleMultiplier = THREE.MathUtils.lerp(binding.transitionStartScaleMultiplier, binding.transitionTargetScaleMultiplier, easedProgress);
        this.modeScaleRoot.scale.setScalar(binding.currentScaleMultiplier);
        this.modeScaleRoot.updateMatrixWorld(true);
        if (linearProgress < 1 - SCALE_SETTLE_EPSILON)
            return;
        const completedMode = binding.phase === 'maximizing' ? 'maximized' : 'default';
        binding.mode = completedMode;
        binding.phase = completedMode === 'maximized' ? 'maximized-idle' : 'default-idle';
        binding.activeAction = completedMode === 'maximized' ? 'return-default' : 'maximize';
        binding.currentScaleMultiplier = completedMode === 'maximized' ? MAXIMIZED_SCALE_MULTIPLIER : DEFAULT_SCALE_MULTIPLIER;
        binding.transitionStartScaleMultiplier = binding.currentScaleMultiplier;
        binding.transitionTargetScaleMultiplier = binding.currentScaleMultiplier;
        binding.transitionElapsedSeconds = 0;
        binding.transitionDurationSeconds = 0;
        this.modeScaleRoot.scale.setScalar(binding.currentScaleMultiplier);
        binding.maximizingProgress = 0;
        binding.returnDefaultProgress = 0;
        this.applyMaximizingSymbolProgress(binding, 0);
        this.applyReturnDefaultSymbolProgress(binding, 0);
        binding.maximizingRoot.visible = completedMode === 'default';
        binding.returnDefaultRoot.visible = completedMode === 'maximized';
        this.scaleModes[binding.panelKind] = completedMode;
        this.updateScaleActionVisibility(record);
        binding.slotRoot.updateMatrixWorld(true);
        this.modeScaleRoot.updateMatrixWorld(true);
        this.scaleModeChangeCount += 1;
        this.root.userData.jamosXRScaleTransition = null;
        const activeKind = binding.panelKind;
        this.emitScaleModeEvent('jamos:xr-settings-scale-mode-changed', activeKind, completedMode, 'scale-transition-complete');
        sharedJamOSXRAssetRegistry.setDormancy(record.instance, 'visible-idle', 'scale-transition-complete');
        this.lastReason = `${activeKind ?? 'unknown'}-${completedMode}-scale-transition-complete`;
    }
    applyMaximizingSymbolProgress(binding, progress) {
        const t = THREE.MathUtils.clamp(progress, 0, 1);
        binding.arrowUpper.position.copy(binding.arrowUpperBase).addScaledVector(binding.arrowUpperDirection, binding.arrowUpperTravel * t);
        binding.arrowLower.position.copy(binding.arrowLowerBase).addScaledVector(binding.arrowLowerDirection, binding.arrowLowerTravel * t);
        binding.maximizingRoot.updateMatrixWorld(true);
    }
    applyReturnDefaultSymbolProgress(binding, progress) {
        const t = THREE.MathUtils.clamp(progress, 0, 1);
        binding.triangleUpper.position.lerpVectors(binding.triangleUpperCompact, binding.triangleUpperExpanded, t);
        binding.triangleLower.position.lerpVectors(binding.triangleLowerCompact, binding.triangleLowerExpanded, t);
        binding.returnDefaultRoot.updateMatrixWorld(true);
    }
    hasScaleActionWork(record) {
        const phase = record.scaleAction?.phase;
        const corePhase = record.coreScaleTransition?.phase;
        return phase === 'maximizing'
            || phase === 'restoring-default'
            || corePhase === 'maximizing'
            || corePhase === 'restoring-default';
    }
    setScaleProxyInteractive(proxy, interactive, reason) {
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
    updateScaleActionVisibility(record) {
        const binding = record.scaleAction;
        if (!binding) {
            const core = record.scaleActionCore;
            if (!core)
                return;
            const active = this.isPanelInteractionActive(core.panelKind, record);
            const phase = record.coreScaleTransition?.phase
                ?? (this.scaleModes[core.panelKind] === 'maximized' ? 'maximized-idle' : 'default-idle');
            const maximizingInteractive = active
                && phase === 'default-idle'
                && core.maximizingRoot.visible;
            this.setScaleProxyInteractive(core.maximizingProxy, maximizingInteractive, `${core.panelKind}-core-maximizing-scale-proxy-state`);
            core.slotRoot.userData.jamosXRActiveScaleAction = record.coreScaleTransition
                ? 'none-transitioning'
                : (this.scaleModes[core.panelKind] === 'maximized' ? 'return-default-awaiting-accessory' : 'maximize');
            core.slotRoot.userData.jamosXRScalePhase = phase;
            return;
        }
        const active = this.isPanelInteractionActive(binding.panelKind, record);
        const maximizingInteractive = active
            && binding.phase === 'default-idle'
            && binding.maximizingRoot.visible;
        const returnDefaultInteractive = active
            && binding.phase === 'maximized-idle'
            && binding.returnDefaultRoot.visible;
        this.setScaleProxyInteractive(binding.maximizingProxy, maximizingInteractive, `${binding.panelKind}-maximizing-scale-proxy-state`);
        this.setScaleProxyInteractive(binding.returnDefaultProxy, returnDefaultInteractive, `${binding.panelKind}-return-default-scale-proxy-state`);
        binding.slotRoot.userData.jamosXRActiveScaleAction = binding.activeAction;
        binding.slotRoot.userData.jamosXRScalePhase = binding.phase;
    }
    emitScaleModeEvent(eventName, panelKind, mode, reason) {
        try {
            window.dispatchEvent(new CustomEvent(eventName, {
                detail: {
                    panelKind,
                    mode,
                    multiplier: mode === 'maximized' ? MAXIMIZED_SCALE_MULTIPLIER : DEFAULT_SCALE_MULTIPLIER,
                    reason,
                },
            }));
        }
        catch { }
    }
    setVisualHovered(binding, hovered, isClose) {
        if (!binding)
            return;
        binding.hovered = hovered;
        binding.targetScale = binding.pressed
            ? (isClose ? CLOSE_PRESS_SCALE : CONTROL_PRESS_SCALE)
            : hovered
                ? (isClose ? CLOSE_HOVER_SCALE : CONTROL_HOVER_SCALE)
                : 1;
    }
    setVisualPressed(binding, pressed, isClose) {
        if (!binding)
            return;
        binding.pressed = pressed;
        binding.targetScale = pressed
            ? (isClose ? CLOSE_PRESS_SCALE : CONTROL_PRESS_SCALE)
            : binding.hovered
                ? (isClose ? CLOSE_HOVER_SCALE : CONTROL_HOVER_SCALE)
                : 1;
    }
    updateControlAnimations(record, dtSeconds) {
        const updateFeedback = (feedback) => {
            if (!feedback)
                return;
            const next = moveToward(feedback.currentScale, feedback.targetScale, VISUAL_SCALE_SPEED_PER_SECOND * dtSeconds);
            if (next === feedback.currentScale)
                return;
            feedback.currentScale = next;
            feedback.node.scale.set(feedback.baseScale.x * next, feedback.baseScale.y * next, feedback.baseScale.z * next);
            feedback.node.updateMatrixWorld(true);
        };
        updateFeedback(record.closeFeedback);
        for (const binding of record.controls.values()) {
            updateFeedback(binding.feedback);
            if (binding.type !== 'toggle' || binding.currentOffsetX === binding.targetOffsetX)
                continue;
            const distance = Math.max(0.0001, Math.abs(binding.onOffsetX - binding.offOffsetX));
            binding.currentOffsetX = moveToward(binding.currentOffsetX, binding.targetOffsetX, distance * dtSeconds / TOGGLE_TRAVEL_DURATION_SECONDS);
            this.applyToggleOffset(binding, binding.currentOffsetX);
        }
    }
    hasControlAnimationWork(record) {
        const feedbackActive = (feedback) => !!feedback && Math.abs(feedback.currentScale - feedback.targetScale) > 0.0001;
        if (feedbackActive(record.closeFeedback))
            return true;
        for (const binding of record.controls.values()) {
            if (feedbackActive(binding.feedback))
                return true;
            if (binding.type === 'toggle' && Math.abs(binding.currentOffsetX - binding.targetOffsetX) > 0.0001)
                return true;
        }
        return false;
    }
    settlePanelInteraction(record) {
        record.activeSliderId = null;
        record.activeSliderSourceId = null;
        const settleFeedback = (feedback) => {
            if (!feedback)
                return;
            feedback.hovered = false;
            feedback.pressed = false;
            feedback.currentScale = 1;
            feedback.targetScale = 1;
            feedback.node.scale.copy(feedback.baseScale);
            feedback.node.updateMatrixWorld(true);
        };
        settleFeedback(record.closeFeedback);
        for (const binding of record.controls.values()) {
            settleFeedback(binding.feedback);
            binding.node.userData.jamosXRSliderDragActive = false;
            if (binding.type === 'toggle') {
                binding.currentOffsetX = binding.targetOffsetX;
                this.applyToggleOffset(binding, binding.currentOffsetX);
                this.applyToggleColorState(binding);
            }
        }
    }
    showPanel(kind, reason) {
        const record = this.panels[kind];
        if (!record || !this.activeToken || !this.isTokenCurrent(this.activeToken))
            return;
        this.hideAllPanels('show-panel-switch');
        this.activeKind = kind;
        this.centeringRoot.position.set(-record.rawBounds.center[0], -record.rawBounds.center[1], -record.rawBounds.center[2]);
        this.placementRoot.scale.setScalar(record.fittedScale);
        if (record.scaleAction) {
            this.applyScaleModeImmediate(kind, record, this.scaleModes[kind], `${reason}:scale-mode-sync`);
        }
        else {
            this.modeScaleRoot.scale.setScalar(this.scaleModes[kind] === 'maximized' ? MAXIMIZED_SCALE_MULTIPLIER : DEFAULT_SCALE_MULTIPLIER);
            this.modeScaleRoot.updateMatrixWorld(true);
        }
        this.root.updateMatrixWorld(true);
        this.root.visible = true;
        this.root.userData.jamosXRInputActive = false;
        this.root.userData.jamosXRActivePanelKind = kind;
        record.instance.visible = true;
        if (!record.scaleAction && this.scaleModes[kind] === 'maximized') {
            void this.installScaleActionBindingForRecord(kind, record);
        }
        sharedJamOSXRAssetRegistry.setDormancy(record.instance, 'visible-idle', reason);
        sharedXRAuthoredMeshCounterpartRegistry.setVisible(PANEL_CONFIG[kind].counterpartKey, true, reason);
        this.startOpenAnimation(kind, record, reason);
    }
    hideAllPanels(reason) {
        for (const kind of ['settings', 'accessibility']) {
            const record = this.panels[kind];
            if (!record)
                continue;
            this.clearPanelHeaderHover(record);
            this.detachPanelTargets(record);
            record.instance.visible = false;
            record.scrollPanel?.setActive(false, reason);
            for (const proxy of record.proxies) {
                proxy.visible = false;
                proxy.userData.jamosXRInputActive = false;
                proxy.userData.ignoreXRRaycast = true;
            }
            record.pendingScaleRequest = null;
            if (record.coreScaleTransition) {
                this.applyScaleModeImmediate(kind, record, this.scaleModes[kind], `${reason}:cancel-core-scale-transition-to-confirmed-mode`);
            }
            if (record.scaleActionCore) {
                record.scaleActionCore.maximizingRoot.visible = this.scaleModes[kind] === 'default';
            }
            this.settlePanelInteraction(record);
            if (record.scaleAction) {
                this.applyScaleModeImmediate(kind, record, record.scaleAction.mode, `${reason}:cancel-scale-transition-to-confirmed-mode`);
            }
            sharedJamOSXRAssetRegistry.setDormancy(record.instance, 'loaded-hidden', reason);
            sharedXRAuthoredMeshCounterpartRegistry.setVisible(PANEL_CONFIG[kind].counterpartKey, false, reason);
        }
    }
    unmountPanel(kind, reason) {
        const record = this.panels[kind];
        if (!record)
            return;
        record.dynamicSettingsLabelRevision = (record.dynamicSettingsLabelRevision ?? 0) + 1;
        this.clearPanelHeaderHover(record);
        this.detachPanelTargets(record);
        record.scrollPanel?.dispose();
        record.handPointerMaterials?.forEach((material) => material.dispose());
        record.scrollPanel = null;
        for (const proxy of record.proxies) {
            this.disposeProxyDebugVisual(proxy);
            if (!proxy.parent)
                continue;
            detachXRInteractionTarget(proxy);
            proxy.geometry.dispose();
            proxy.parent?.remove(proxy);
        }
        if (record.scaleAction) {
            sharedJamOSXRAssetRegistry.releaseInstance(record.scaleAction.returnDefaultButtonInstance);
        }
        record.scaleActionCore = null;
        sharedJamOSXRAssetRegistry.releaseInstance(record.instance);
        record.instance.parent?.remove(record.instance);
        sharedXRAuthoredMeshCounterpartRegistry.bindRoot(PANEL_CONFIG[kind].counterpartKey, null, 'none');
        delete this.panels[kind];
        if (!this.disposed)
            this.loadState[kind] = 'unloaded';
        this.lastReason = reason;
    }
}
