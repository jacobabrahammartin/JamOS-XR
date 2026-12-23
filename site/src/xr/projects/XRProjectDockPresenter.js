import * as THREE from "three";
import { attachXRInteractionTarget, detachXRInteractionTarget, notifyXRInteractionTargetStateChanged, XR_INTERACTION_LAYER, } from "../../XRInteractionTargets.js";
import { publishJamOSXRSemanticSoundEvent } from "../audio/JamOSXRSemanticSoundEvents.js";
import { defaultXRHoverGlowStateMachine } from "../interaction/XRHoverGlowStateMachine.js";
import { XRProjectDockLabelPresenter } from "./XRProjectDockLabelPresenter.js";
import { defaultXRCursorHoverGlassEffect } from "../input/XRCursorHoverGlassEffect.js";
import { XRNativeMeshGlowChannel, } from "./XRProjectDockNativeGlowAuthority.js";
import { XRProjectDockHoverSignalAuthority, } from "./XRProjectDockHoverSignalAuthority.js";
import { XRProjectDockDepthPresentationAuthority } from "./XRProjectDockDepthPresentationAuthority.js";
import { XRHoverInteractionCapture } from "../interaction/XRHoverInteractionCapture.js";
export const XR_PROJECTS_DOCK_ASSET_ROOT_NAME = "XR_PROJECTS_ICON_DOCK_ASSET_ROOT";
export const XR_PROJECTS_DOCK_ROOT_NAME = "XR_PROJECTS_ICON_DOCK_ROOT";
export const XR_PROJECTS_DOCK_FOLDER_ICON_ROOT_NAME = "XR_PROJECT_FOLDER_DOCK_ICON_ROOT";
export const XR_PROJECTS_DOCK_FOLDER_ICON_TRIGGER_NAME = "XR_PROJECT_FOLDER_DOCK_ICON_TRIGGER";
function isSideDockIconBinding(entry) {
    return entry.semanticId !== "project-folder";
}
const DOCK_TARGET_GROUP = "XR_PROJECTS_SECTION_GLB_DOCK";
const INVISIBLE_HIT_MATERIAL = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
    colorWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
});
/**
 * XR-only dock interaction policy. Each authored icon keeps a stable dock-local
 * primitive proxy while its visible 3D root independently magnifies, lifts, and
 * receives dock-owned native-material radiance from the shared hover signal.
 */
const ICON_PRIMARY_HOVER_SCALE = 1.85;
const ICON_NEIGHBOR_HOVER_SCALE = 1.20;
const ICON_PRIMARY_LIFT_Y = 0.16;
const ICON_PRIMARY_LIFT_Z = 0.08;
const ICON_NEIGHBOR_LIFT_Y = 0.045;
const ICON_NEIGHBOR_LIFT_Z = 0.02;
const ICON_HOVER_ENTER_SPEED = 18;
const ICON_HOVER_EXIT_SPEED = 14;
const ICON_HOVER_SETTLE_EPSILON = 0.0015;
const ICON_HOVER_CAPTURE_MIN_HOLD_MS = 180;
const ICON_HOVER_CAPTURE_RELEASE_GRACE_MS = 120;
const DOCK_FRONT_Z_BIAS = 0.028;
const DOCK_RENDER_ORDER_BASE = 2200;
const DOCK_SIDE_ICON_TARGET_PRIORITY = 132;
const DOCK_FOLDER_TARGET_PRIORITY = 133;
const DOCK_ICON_NATIVE_GLOW_PROFILE = Object.freeze({
    strength: 1.85,
    radianceMode: "post-tone-map-additive",
    enterSpeed: 18,
    exitSpeed: 22,
    settleEpsilon: 0.003,
    ownershipKey: "xr-projects-dock-icon-native-glow",
});
const DOCK_SCALE_STEP_MULTIPLIER = 1.10;
// XR-only authored dock default: exactly one half of the prior 1.0 runtime multiplier.
const DOCK_SCALE_DEFAULT = 1 / 2;
const DOCK_SCALE_MIN = 1 / 14;
const DOCK_SCALE_MAX = 2.50;
const DOCK_ICON_DEFINITIONS = Object.freeze([
    Object.freeze({
        role: "skills",
        semanticId: "vr-interaction-framework",
        label: "VR Interaction Framework",
        rootName: " v r i f parent",
        proxyTextureUrl: "./assets/xr/primitives/projects-dock/skills/vrif.png",
        sourceKeys: ["vrif.png", "VRIFLogo.png"],
    }),
    Object.freeze({
        role: "skills",
        semanticId: "xr-interaction-toolkit",
        label: "XR Interaction Toolkit",
        rootName: "xrit parent",
        proxyTextureUrl: "./assets/xr/primitives/projects-dock/skills/xrit.png",
        sourceKeys: ["xrit.png", "XRITLogo.png"],
    }),
    Object.freeze({
        role: "skills",
        semanticId: "unity",
        label: "Unity",
        rootName: "unity parent",
        proxyTextureUrl: "./assets/xr/primitives/projects-dock/skills/unity.png",
        sourceKeys: ["unity.png", "UnityLogo.png"],
    }),
    Object.freeze({
        role: "skills",
        semanticId: "three-js",
        label: "Three.js",
        rootName: "three js parent",
        proxyTextureUrl: "./assets/xr/primitives/projects-dock/skills/TreeJS.png",
        sourceKeys: ["TreeJS.png", "TreeJSLogo.png", "threejs.png"],
    }),
    Object.freeze({
        role: "skills",
        semanticId: "canva",
        label: "Canva",
        rootName: "canva parent",
        proxyTextureUrl: "./assets/xr/primitives/projects-dock/skills/canva.png",
        sourceKeys: ["canva.png", "CanvaLogo.png"],
    }),
    Object.freeze({
        role: "skills",
        semanticId: "blender",
        label: "Blender",
        rootName: "blender parent",
        proxyTextureUrl: "./assets/xr/primitives/projects-dock/skills/blender.png",
        sourceKeys: ["blender.png", "BlenderLogo.png"],
    }),
    Object.freeze({
        role: "skills",
        semanticId: "c-sharp",
        label: "C#",
        rootName: "c sharp parent",
        proxyTextureUrl: "./assets/xr/primitives/projects-dock/skills/C_sharp.png",
        sourceKeys: ["C_sharp.png", "c_sharp.png", "CSharpLogo.png"],
    }),
    Object.freeze({
        role: "skills",
        semanticId: "figma",
        label: "Figma",
        rootName: "figma parent",
        proxyTextureUrl: "./assets/xr/primitives/projects-dock/skills/figma.png",
        sourceKeys: ["figma.png", "FigmaLogo.png"],
    }),
    Object.freeze({
        role: "skills",
        semanticId: "nomad-sculpt",
        label: "Nomad Sculpt",
        rootName: "nomad sculpt parent",
        proxyTextureUrl: "./assets/xr/primitives/projects-dock/skills/nomad_sculpt.png",
        sourceKeys: ["nomad_sculpt.png", "NomadSculptLogo.png"],
    }),
    Object.freeze({
        role: "skills",
        semanticId: "procreate",
        label: "Procreate",
        rootName: "procreate parent",
        proxyTextureUrl: "./assets/xr/primitives/projects-dock/skills/procreate.png",
        sourceKeys: ["procreate.png", "ProcreateLogo.png"],
    }),
    Object.freeze({
        role: "skills",
        semanticId: "meta-building-blocks",
        label: "Meta Building Blocks",
        rootName: "meta building blocks parent",
        proxyTextureUrl: "./assets/xr/primitives/projects-dock/skills/meta_building_blocks.png",
        sourceKeys: ["meta_building_blocks.png", "Meta Building BlocksLogo.png"],
    }),
    Object.freeze({
        role: "affiliations",
        semanticId: "xr-bootcamp",
        label: "XR Bootcamp",
        rootName: "XR boot camp parent",
        proxyTextureUrl: "./assets/xr/primitives/projects-dock/affiliations/xr_bootcamp.png",
        sourceKeys: ["xr_bootcamp.png"],
    }),
    Object.freeze({
        role: "affiliations",
        semanticId: "collaborative-project",
        label: "Collaborative Project",
        rootName: "collaborative icon parent",
        proxyTextureUrl: "./assets/xr/primitives/projects-dock/affiliations/collaborative_project.png",
        sourceKeys: ["collaborative_project.png"],
    }),
    Object.freeze({
        role: "affiliations",
        semanticId: "solo-developer",
        label: "Solo Developer",
        rootName: "solo developer parent",
        proxyTextureUrl: "./assets/xr/primitives/projects-dock/affiliations/solo_project.png",
        sourceKeys: ["solo_project.png"],
    }),
]);
const DOCK_PROXY_TEXTURE_LOADER = new THREE.TextureLoader();
const DOCK_PROXY_DEBUG_MATERIALS = new Map();
function nowMs() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}
function normalizeDockIconSourceKey(value) {
    const raw = String(value ?? "").trim();
    const basename = raw.split(/[\\/]/).pop() ?? raw;
    try {
        return decodeURIComponent(basename).toLowerCase();
    }
    catch {
        return basename.toLowerCase();
    }
}
function resolveRequestedSemanticIds(role, requested) {
    const normalized = new Set((requested ?? []).map(normalizeDockIconSourceKey));
    const resolved = new Set();
    for (const definition of DOCK_ICON_DEFINITIONS) {
        if (definition.role !== role)
            continue;
        if (definition.sourceKeys.some((sourceKey) => normalized.has(normalizeDockIconSourceKey(sourceKey)))) {
            resolved.add(definition.semanticId);
        }
    }
    return resolved;
}
function hasRenderableMesh(root) {
    if (!root)
        return false;
    let found = false;
    root.traverse((obj) => {
        if (found)
            return;
        const mesh = obj;
        if (mesh.isMesh)
            found = true;
    });
    return found;
}
function captureLocalPose(object) {
    return {
        position: object.position.clone(),
        quaternion: object.quaternion.clone(),
        scale: object.scale.clone(),
    };
}
function applyLocalPose(object, pose) {
    object.position.copy(pose.position);
    object.quaternion.copy(pose.quaternion);
    object.scale.copy(pose.scale);
}
function createExpandedIconAnchor(visual, basePose, role, semanticId) {
    const parent = visual.parent;
    if (!parent)
        return null;
    const anchor = new THREE.Object3D();
    anchor.name = `XRProjectsDockExpandedIconAnchor_${role}_${semanticId}`;
    anchor.position.copy(basePose.position);
    anchor.quaternion.copy(basePose.quaternion);
    anchor.scale.copy(basePose.scale);
    anchor.position.y += ICON_PRIMARY_LIFT_Y;
    anchor.position.z += ICON_PRIMARY_LIFT_Z;
    anchor.visible = false;
    anchor.userData.jamosXRProjectsDockExpandedIconAnchor = true;
    anchor.userData.jamosXRProjectsDockExpandedIconAnchorPolicy = "visual-motion-anchor-with-stationary-interaction-proxy";
    anchor.userData.jamosXRProjectsDockExpandedIconSemanticId = semanticId;
    parent.add(anchor);
    anchor.updateMatrix();
    anchor.updateMatrixWorld(true);
    return anchor;
}
function computeDockLocalAnchorDelta(visual, anchor, dockRoot) {
    if (!anchor)
        return new THREE.Vector3(0, ICON_PRIMARY_LIFT_Y, ICON_PRIMARY_LIFT_Z);
    const visualOrigin = getDockLocalOrigin(visual, dockRoot);
    const anchorOrigin = getDockLocalOrigin(anchor, dockRoot);
    return anchorOrigin.sub(visualOrigin);
}
function convertReferenceLocalDeltaToParentLocal(referenceRoot, targetParent, delta) {
    if (!targetParent)
        return delta.clone();
    referenceRoot.updateWorldMatrix(true, false);
    targetParent.updateWorldMatrix(true, false);
    const originWorld = referenceRoot.localToWorld(new THREE.Vector3());
    const deltaWorld = referenceRoot.localToWorld(delta.clone());
    const originLocal = targetParent.worldToLocal(originWorld);
    const deltaLocal = targetParent.worldToLocal(deltaWorld);
    return deltaLocal.sub(originLocal);
}
function computeLocalBox(target, relativeTo) {
    target.updateWorldMatrix(true, true);
    relativeTo.updateWorldMatrix(true, false);
    const worldBox = new THREE.Box3().setFromObject(target);
    if (worldBox.isEmpty())
        return null;
    const inv = new THREE.Matrix4().copy(relativeTo.matrixWorld).invert();
    const localBox = new THREE.Box3();
    const p = new THREE.Vector3();
    for (const x of [worldBox.min.x, worldBox.max.x]) {
        for (const y of [worldBox.min.y, worldBox.max.y]) {
            for (const z of [worldBox.min.z, worldBox.max.z]) {
                localBox.expandByPoint(p.set(x, y, z).applyMatrix4(inv));
            }
        }
    }
    return localBox.isEmpty() ? null : localBox;
}
function createOrUpdateHitProxy(proxy, target, parent, name, profile = "icon") {
    const mesh = proxy ?? new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), INVISIBLE_HIT_MATERIAL);
    mesh.name = name;
    mesh.visible = true;
    mesh.frustumCulled = false;
    mesh.layers.set(XR_INTERACTION_LAYER);
    mesh.userData.jamosXRPrimitiveProxy = true;
    mesh.userData.jamosXRInputActive = true;
    mesh.userData.ignoreXRRaycast = false;
    mesh.userData.jamosXRProjectsDockIconProxy = true;
    mesh.userData.jamosXRProjectsDockIconProxyAuthority = "PASS69.143-XRProjectDockPresenter-broad-dock-region";
    const box = computeLocalBox(target, parent);
    const center = new THREE.Vector3(0, 0, 0.02);
    const size = new THREE.Vector3(0.22, 0.2, 0.08);
    if (box) {
        box.getCenter(center);
        box.getSize(size);
    }
    if (profile === "dock-region") {
        size.x = THREE.MathUtils.clamp(size.x * 1.04, 0.6, 12);
        size.y = THREE.MathUtils.clamp(size.y * 1.24, 0.28, 2.5);
        size.z = THREE.MathUtils.clamp(size.z * 1.25, 0.08, 0.9);
    }
    else {
        size.x = THREE.MathUtils.clamp(size.x * 1.18, 0.30, 2.7);
        size.y = THREE.MathUtils.clamp(size.y * 1.22, 0.26, 2.4);
        size.z = THREE.MathUtils.clamp(size.z * 1.30, 0.08, 0.65);
    }
    center.z += Math.max(0.015, size.z * 0.22);
    if (mesh.parent !== parent)
        parent.add(mesh);
    mesh.position.copy(center);
    mesh.quaternion.identity();
    mesh.scale.copy(size);
    return mesh;
}
function findUniqueAuthoredDescendant(root, authoredName) {
    // GLTFLoader sanitizes authored node names for PropertyBinding compatibility
    // (notably, spaces become underscores). The folder branch already uses
    // underscore-safe names, while the side icon roots are authored with spaces.
    // Resolve both forms so the runtime hierarchy, not the raw GLB JSON spelling,
    // is the authority.
    const runtimeName = THREE.PropertyBinding.sanitizeNodeName(authoredName);
    let found = null;
    let count = 0;
    root.traverse((object) => {
        if (object.name !== authoredName && object.name !== runtimeName)
            return;
        count += 1;
        if (!found)
            found = object;
    });
    return count === 1 ? found : null;
}
function getDockLocalCenterX(target, dockRoot) {
    const box = computeLocalBox(target, dockRoot);
    if (!box)
        return target.position.x;
    return box.getCenter(new THREE.Vector3()).x;
}
function getDockLocalOrigin(target, dockRoot) {
    target.updateWorldMatrix(true, false);
    dockRoot.updateWorldMatrix(true, false);
    return dockRoot.worldToLocal(target.localToWorld(new THREE.Vector3()));
}
function getDockProxyDebugMaterial(textureUrl) {
    const cached = DOCK_PROXY_DEBUG_MATERIALS.get(textureUrl);
    if (cached)
        return cached;
    const texture = DOCK_PROXY_TEXTURE_LOADER.load(textureUrl);
    texture.name = `XRProjectsDockPrimitiveProxyTexture_${textureUrl.split("/").pop() ?? "icon"}`;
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
        toneMapped: false,
        side: THREE.DoubleSide,
    });
    material.name = `XRProjectsDockPrimitiveProxyDebug_${textureUrl.split("/").pop() ?? "icon"}`;
    material.userData.jamosXRPrimitiveProxyDebugTexture = textureUrl;
    material.userData.jamosXRPrimitiveProxyDebugTextureAuthority = "XR Developer Panel Prims only";
    DOCK_PROXY_DEBUG_MATERIALS.set(textureUrl, material);
    return material;
}
function configureDockProxyAuthoredTexture(proxy, textureUrl, semanticId) {
    // The authored PNG plane is the interaction owner itself. In normal XR it
    // keeps the invisible hit material; XR Developer Panel -> Prims swaps the
    // same plane to the authored PNG material. No duplicate child proxy exists.
    proxy.userData.jamosXRPrimitiveProxyUsesAuthoredTexture = true;
    proxy.userData.jamosXRPrimitiveProxyUsesSelfAuthoredTexture = true;
    proxy.userData.jamosXRPrimitiveProxyVisibilityExternallyOwned = true;
    proxy.userData.jamosXRPrimitiveProxyTextureReady = true;
    proxy.userData.jamosXRPrimitiveProxyTextureUrl = textureUrl;
    proxy.userData.jamosXRPrimitiveProxyVisibleMaterialFactory = () => getDockProxyDebugMaterial(textureUrl);
    proxy.userData.jamosXRPrimitiveProxyDebugVisibilityChanged = (debugRequested, active, object) => {
        // Layer 7 keeps the plane in the XR interaction raycast lane. Layer 0 is
        // enabled only while Prims is actively presenting the authored PNG, so the
        // same live proxy can be seen by the headset camera without becoming a
        // permanent rendered surface.
        object.layers.enable(XR_INTERACTION_LAYER);
        if (debugRequested && active)
            object.layers.enable(0);
        else
            object.layers.disable(0);
    };
    proxy.userData.jamosXRPrimitiveProxyDebugVisualKind = "authored-rgba-png-plane-is-live-interaction-owner";
    proxy.userData.jamosXRPrimitiveProxyDebugVisualForSemanticId = semanticId;
}
function createSideIconFrontPlaneProxy(target, parent, name, interactionFrontZ) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), INVISIBLE_HIT_MATERIAL);
    mesh.name = name;
    mesh.visible = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = 21010;
    mesh.layers.set(XR_INTERACTION_LAYER);
    mesh.userData.jamosXRPrimitiveProxy = true;
    mesh.userData.jamosXRInputActive = true;
    mesh.userData.ignoreXRRaycast = false;
    mesh.userData.jamosXRProjectsDockIconProxy = true;
    mesh.userData.jamosXRProjectsDockIconProxyAuthority = "XRProjectDockPresenter-authored-front-plane-live-proxy";
    const box = computeLocalBox(target, parent);
    const center = box?.getCenter(new THREE.Vector3()) ?? target.position.clone();
    const size = box?.getSize(new THREE.Vector3()) ?? new THREE.Vector3(0.30, 0.30, 0.02);
    const width = THREE.MathUtils.clamp(size.x * 1.24, 0.34, 2.7);
    const height = THREE.MathUtils.clamp(size.y * 1.28, 0.30, 2.4);
    if (mesh.parent !== parent)
        parent.add(mesh);
    mesh.position.set(center.x, center.y, interactionFrontZ);
    mesh.quaternion.identity();
    mesh.scale.set(width, height, 1);
    mesh.userData.jamosXRProjectsDockProxyFrontZ = interactionFrontZ;
    mesh.userData.jamosXRProjectsDockProxySize = [width, height, 0];
    mesh.userData.jamosXRProjectsDockProxySourceBounds = box
        ? {
            min: box.min.toArray(),
            max: box.max.toArray(),
        }
        : null;
    return mesh;
}
function collectDockIcons(dockRoot, folderVisual, folderHitSource) {
    const icons = [];
    if (hasRenderableMesh(folderVisual) && hasRenderableMesh(folderHitSource)) {
        folderVisual.userData.jamosXRProjectsDockIconSemanticRole = "folder";
        folderVisual.userData.jamosXRProjectsDockIconSemanticId = "project-folder";
        folderVisual.userData.jamosXRProjectsDockIconLabel = "Project Folder";
        folderHitSource.userData.jamosXRProjectsDockIconSemanticRole = "folder-trigger";
        icons.push({
            role: "folder",
            semanticId: "project-folder",
            label: "Project Folder",
            visual: folderVisual,
            hitSource: folderHitSource,
            selectable: true,
            proxyTextureUrl: null,
        });
    }
    const resolvedRuntimeNames = [];
    const missingAuthoredNames = [];
    for (const definition of DOCK_ICON_DEFINITIONS) {
        const expectedRuntimeName = THREE.PropertyBinding.sanitizeNodeName(definition.rootName);
        const visual = findUniqueAuthoredDescendant(dockRoot, definition.rootName);
        if (!visual || !hasRenderableMesh(visual)) {
            missingAuthoredNames.push({
                authoredName: definition.rootName,
                expectedRuntimeName,
                semanticId: definition.semanticId,
            });
            continue;
        }
        resolvedRuntimeNames.push({
            authoredName: definition.rootName,
            runtimeName: visual.name,
            semanticId: definition.semanticId,
        });
        visual.userData.jamosXRProjectsDockIconSemanticRole = definition.role;
        visual.userData.jamosXRProjectsDockIconSemanticId = definition.semanticId;
        visual.userData.jamosXRProjectsDockIconLabel = definition.label;
        icons.push({
            role: definition.role,
            semanticId: definition.semanticId,
            label: definition.label,
            visual,
            hitSource: visual,
            selectable: false,
            proxyTextureUrl: definition.proxyTextureUrl,
        });
    }
    dockRoot.userData.jamosXRProjectsDockRuntimeHierarchyResolution = {
        authority: "GLTFLoader-runtime-sanitized-authored-node-resolution",
        expectedSideIconCount: DOCK_ICON_DEFINITIONS.length,
        resolvedSideIconCount: resolvedRuntimeNames.length,
        resolvedRuntimeNames,
        missingAuthoredNames,
        complete: missingAuthoredNames.length === 0,
    };
    icons.sort((a, b) => getDockLocalCenterX(a.visual, dockRoot) - getDockLocalCenterX(b.visual, dockRoot));
    return icons;
}
export class XRProjectDockPresenter {
    id;
    folderPresenter;
    requestFiniteFrameWork;
    requestFolderOpen;
    dockRoot = null;
    folderDocRoot = null;
    cardRoot = null;
    projectsHandLayerState = null;
    dockBasePose = null;
    authoredDockPoses = new WeakMap();
    dockScaleMultiplier = DOCK_SCALE_DEFAULT;
    presentedElevatorProgress = 0;
    dockElevatedLocalDelta = new THREE.Vector3();
    dockFrontLocalDelta = new THREE.Vector3();
    dockElevatedYOffset = 0.36;
    activeCardIndex = null;
    activeProjectId = null;
    boundKey = "";
    iconBindings = new Map();
    hoveredIconKeys = new Set();
    hoverSequenceByKey = new Map();
    hoverSequence = 0;
    activeHoveredIconKey = null;
    dockHoverProxy = null;
    dockHoverTargetId = "";
    folderHandBlockerProxy = null;
    folderHandBlockerTargetId = "";
    unsubscribeFolderHandLayerLifecycle = () => undefined;
    dockHovered = false;
    folderIconHovered = false;
    folderIconPressed = false;
    dockInteractionFrontZ = 0;
    hoverSignals = new XRProjectDockHoverSignalAuthority();
    depthAuthority;
    unsubscribeMagnificationSignals;
    unsubscribeIconGlowSignals;
    unsubscribeDepthSignals;
    labelPresenter;
    hoverCapture;
    iconHoverCommands = Object.freeze({
        folder: (entry, hovered) => {
            this.setIconHovered(entry.key, hovered);
        },
        "side-icon": (entry, hovered) => {
            this.publishSideIconHover(entry, hovered);
        },
    });
    cursorGlassActive = false;
    cursorGlassOwnerId;
    constructor(options) {
        this.id = options.id ?? "XRProjectDockPresenter";
        this.cursorGlassOwnerId = `${this.id}:side-icon-hover`;
        this.folderPresenter = options.folderPresenter;
        this.requestFiniteFrameWork = options.requestFiniteFrameWork;
        this.requestFolderOpen = options.requestFolderOpen;
        this.depthAuthority = new XRProjectDockDepthPresentationAuthority((reason) => this.requestFiniteFrameWork(reason));
        this.labelPresenter = new XRProjectDockLabelPresenter((reason) => this.requestFiniteFrameWork(reason), this.hoverSignals, this.depthAuthority);
        this.hoverCapture = new XRHoverInteractionCapture({
            id: `${this.id}:side-icon-hover-capture`,
            minimumHoldMs: ICON_HOVER_CAPTURE_MIN_HOLD_MS,
            releaseGraceMs: ICON_HOVER_CAPTURE_RELEASE_GRACE_MS,
            requestFiniteFrameWork: (reason) => this.requestFiniteFrameWork(reason),
        });
        this.unsubscribeMagnificationSignals = this.hoverSignals.subscribe((signal) => this.consumeMagnificationSignal(signal));
        this.unsubscribeIconGlowSignals = this.hoverSignals.subscribe((signal) => this.consumeIconGlowSignal(signal));
        this.unsubscribeDepthSignals = this.hoverSignals.subscribe((signal) => this.depthAuthority.presentHover({
            phase: signal.phase,
            sourceKey: `icon:${signal.iconKey}`,
        }));
        this.unsubscribeFolderHandLayerLifecycle = this.folderPresenter.subscribeLifecycle?.((event) => {
            this.syncFolderHandBlocker(`folder-lifecycle:${event?.type ?? "unknown"}`);
        }) ?? (() => undefined);
    }
    bindToSpotlitCard(binding) {
        const cardIndex = Math.max(0, Math.round(binding.cardIndex));
        const iconVisuals = collectDockIcons(binding.dockRoot, binding.folderIconRoot, binding.folderIconTrigger);
        const iconPolicy = binding.iconPolicy ?? "all-authored";
        const requestedSkillIds = resolveRequestedSemanticIds("skills", binding.requestedSkills);
        const requestedAffiliationIds = resolveRequestedSemanticIds("affiliations", binding.requestedAffiliations);
        const eligibilitySignature = iconPolicy === "all-authored"
            ? "all-authored"
            : `${Array.from(requestedSkillIds).sort().join(",")}|${Array.from(requestedAffiliationIds).sort().join(",")}`;
        const nextKey = `${cardIndex}:${binding.folderDocRoot.uuid}:${binding.dockRoot.uuid}:${binding.folderIconRoot.uuid}:${binding.folderIconTrigger.uuid}:${eligibilitySignature}`;
        if (nextKey === this.boundKey && this.iconBindings.size === iconVisuals.length && this.dockHoverProxy) {
            this.depthAuthority.presentSharedMediaSurface(binding.mediaSurface ?? null, `${binding.reason}:shared-media-reaffirm`);
            this.applyComposedDockPose();
            this.ensureTargetsActive(`${binding.reason}:reaffirm`);
            return true;
        }
        this.unregister("rebind");
        this.depthAuthority.presentSharedMediaSurface(binding.mediaSurface ?? null, `${binding.reason}:shared-media-bind`);
        this.dockRoot = binding.dockRoot;
        this.folderDocRoot = binding.folderDocRoot;
        this.cardRoot = binding.cardRoot;
        this.projectsHandLayerState = {
            authority: "PASS69.475-XRProjectDockPresenter-layered-hand-ownership",
            cardIndex,
            projectId: binding.projectId ?? null,
            isFolderFrontmost: () => this.isProjectsFolderFrontmost(),
            isActiveCard: () => this.activeCardIndex === cardIndex && this.cardRoot === binding.cardRoot,
        };
        binding.cardRoot.userData.jamosXRProjectsHandLayerState = this.projectsHandLayerState;
        this.activeCardIndex = cardIndex;
        this.activeProjectId = binding.projectId ?? null;
        this.boundKey = nextKey;
        if (iconVisuals.length < 1)
            return false;
        const previouslyCapturedAuthoredPose = this.authoredDockPoses.get(binding.dockRoot) ?? null;
        const authoredPose = previouslyCapturedAuthoredPose ?? captureLocalPose(binding.dockRoot);
        if (!previouslyCapturedAuthoredPose) {
            this.authoredDockPoses.set(binding.dockRoot, {
                position: authoredPose.position.clone(),
                quaternion: authoredPose.quaternion.clone(),
                scale: authoredPose.scale.clone(),
            });
        }
        this.dockBasePose = {
            position: authoredPose.position.clone(),
            quaternion: authoredPose.quaternion.clone(),
            scale: authoredPose.scale.clone(),
        };
        this.presentedElevatorProgress = 0;
        this.refreshCardSpaceMotionDeltas();
        this.applyComposedDockPose();
        let ancestry = binding.dockRoot;
        while (ancestry) {
            ancestry.visible = true;
            if (ancestry === binding.folderDocRoot)
                break;
            ancestry = ancestry.parent;
        }
        binding.dockRoot.traverse((object) => {
            object.visible = true;
            const mesh = object;
            if (!mesh.isMesh)
                return;
            mesh.renderOrder = Math.max(mesh.renderOrder, DOCK_RENDER_ORDER_BASE);
        });
        // Side icons sit flatter than the folder in the authored GLB. Their old
        // bounds-centered boxes could remain behind the Projects media/card
        // occlusion plane, so the ray never reached them. Put every exact side
        // proxy on one stable dock-front plane just beyond the authored folder.
        const dockBounds = computeLocalBox(binding.dockRoot, binding.dockRoot);
        const folderBounds = computeLocalBox(binding.folderIconRoot, binding.dockRoot);
        this.dockInteractionFrontZ = Math.max(dockBounds?.max.z ?? 0, folderBounds?.max.z ?? 0, 0.24) + 0.065;
        this.dockHoverProxy = createOrUpdateHitProxy(null, binding.dockRoot, binding.dockRoot, `XRProjectDockPresenter_DockHoverRegion_${cardIndex}`, "dock-region");
        this.dockHoverProxy.userData.jamosXRProjectsDockBroadHoverRegion = true;
        this.dockHoverProxy.userData.jamosXRProjectsDockIconProxy = false;
        this.dockHoverTargetId = `${this.id}:dock-hover-region:${cardIndex}:${binding.projectId ?? "project"}`;
        const broadTarget = {
            id: this.dockHoverTargetId,
            kind: "xr-projects-section-dock-hover-region",
            object: this.dockHoverProxy,
            root: binding.folderDocRoot,
            layer: DOCK_TARGET_GROUP,
            priority: 102,
            acceptedModalities: ["controller"],
            acceptedInteractionTypes: ["ray-hover"],
            handRayProject: {
                layer: "dock-hover-region",
                cardIndex,
                isEnabled: () => this.isProjectsHandLayerAllowed("dock-hover-region"),
            },
            hoverTarget: {
                id: `${this.id}:hover:dock-region:${cardIndex}`,
                type: "xr-projects-section-dock-hover-region",
                source: this.id,
                payload: { cardIndex, projectId: binding.projectId ?? null },
            },
            onHoverChange: (hovered) => this.setDockHovered(!!hovered, "dock-hover-region-target"),
            getRaycastObjects: () => this.dockHoverProxy?.visible
                && this.dockHoverProxy.userData.jamosXRInputActive !== false
                ? [this.dockHoverProxy]
                : [],
            userData: {
                groupId: DOCK_TARGET_GROUP,
                cardIndex,
                projectId: binding.projectId ?? null,
                action: "xr.projects.dock.hover",
                authority: "PASS69.143-XRProjectDockPresenter-owned-dock-hover-lane",
            },
        };
        attachXRInteractionTarget(this.dockHoverProxy, broadTarget);
        const folderPresentationRoot = binding.folderRoot?.isObject3D ? binding.folderRoot : null;
        if (folderPresentationRoot?.isObject3D) {
            const blockerBounds = computeLocalBox(folderPresentationRoot, folderPresentationRoot);
            this.folderHandBlockerProxy = createOrUpdateHitProxy(
                null,
                folderPresentationRoot,
                folderPresentationRoot,
                `XRProjectDockPresenter_FolderFrontmostHandBlocker_${cardIndex}`,
            );
            if (blockerBounds) {
                const blockerCenter = blockerBounds.getCenter(new THREE.Vector3());
                const blockerSize = blockerBounds.getSize(new THREE.Vector3());
                this.folderHandBlockerProxy.position.copy(blockerCenter);
                this.folderHandBlockerProxy.scale.set(
                    Math.max(0.001, blockerSize.x),
                    Math.max(0.001, blockerSize.y),
                    Math.max(0.001, blockerSize.z),
                );
            }
            this.folderHandBlockerProxy.userData.jamosXRPrimitiveProxy = false;
            this.folderHandBlockerProxy.userData.jamosXRProjectsDockIconProxy = false;
            this.folderHandBlockerProxy.userData.jamosXRProjectsFolderFrontmostHandBlocker = true;
            this.folderHandBlockerProxy.userData.jamosXRProjectsFolderFrontmostHandBlockerAuthority =
                "PASS69.475-hand-ray-only-authored-folder-occlusion";
            this.folderHandBlockerTargetId = `${this.id}:folder-frontmost-hand-blocker:${cardIndex}:${binding.projectId ?? "project"}`;
            attachXRInteractionTarget(this.folderHandBlockerProxy, {
                id: this.folderHandBlockerTargetId,
                kind: "xr-projects-folder-frontmost-hand-blocker",
                object: this.folderHandBlockerProxy,
                root: folderPresentationRoot,
                layer: DOCK_TARGET_GROUP,
                priority: 1000,
                blocksRaycastBehind: true,
                acceptedModalities: ["hand"],
                acceptedInteractionTypes: ["hand-ray"],
                handRayProject: {
                    layer: "folder-frontmost-blocker",
                    cardIndex,
                    projectId: binding.projectId ?? null,
                    blockOnly: true,
                    isEnabled: () => this.isProjectsFolderFrontmost(),
                },
                getRaycastObjects: () => [this.folderHandBlockerProxy],
                userData: {
                    groupId: DOCK_TARGET_GROUP,
                    cardIndex,
                    projectId: binding.projectId ?? null,
                    action: "xr.projects.folder.frontmost-hand-occlusion-only",
                    handOnly: true,
                    presentationOnly: true,
                    authority: "PASS69.475-XRProjectDockPresenter-folder-frontmost-hand-blocker",
                },
            });
            this.syncFolderHandBlocker(`${binding.reason}:folder-hand-blocker-bind`);
        }
        for (let orderIndex = 0; orderIndex < iconVisuals.length; orderIndex += 1) {
            const icon = iconVisuals[orderIndex];
            const key = `${icon.role}:${icon.semanticId}:${icon.visual.uuid}`;
            const eligible = icon.role === "folder"
                || iconPolicy === "all-authored"
                || (icon.role === "skills" && requestedSkillIds.has(icon.semanticId))
                || (icon.role === "affiliations" && requestedAffiliationIds.has(icon.semanticId));
            const baseVisible = icon.visual.visible;
            icon.visual.visible = eligible;
            icon.visual.userData.jamosXRProjectsDockIconEligible = eligible;
            icon.visual.userData.jamosXRProjectsDockIconPolicy = iconPolicy;
            const proxy = icon.role === "folder"
                ? createOrUpdateHitProxy(null, icon.visual, binding.dockRoot, `XRProjectDockPresenter_folder_StableProxy_${cardIndex}`)
                : createSideIconFrontPlaneProxy(icon.hitSource, binding.dockRoot, `XRProjectDockPresenter_${icon.role}_${icon.semanticId}_StableProxy_${cardIndex}`, this.dockInteractionFrontZ);
            proxy.userData.jamosXRProjectsDockIconRole = icon.role;
            proxy.userData.jamosXRProjectsDockIconSemanticId = icon.semanticId;
            proxy.userData.jamosXRProjectsDockIconLabel = icon.label;
            proxy.userData.jamosXRProjectsDockIconSelectable = icon.selectable;
            proxy.userData.jamosXRProjectsDockIconStableWhileVisualScales = true;
            proxy.userData.jamosXRInputActive = eligible;
            proxy.userData.ignoreXRRaycast = !eligible;
            proxy.visible = eligible;
            if (icon.role === "folder") {
                proxy.userData.jamosXRProjectsDockIconSolidFill = true;
                proxy.userData.jamosXRProjectsDockIconProxyAuthority = "XR-projects-dock-stable-folder-proxy-independent-of-visual-scale";
            }
            else if (icon.proxyTextureUrl) {
                configureDockProxyAuthoredTexture(proxy, icon.proxyTextureUrl, icon.semanticId);
            }
            const targetId = `${this.id}:${icon.role}:${icon.semanticId}:${cardIndex}:${binding.projectId ?? "project"}`;
            const iconRestBounds = computeLocalBox(icon.visual, binding.dockRoot);
            const iconRestPivot = getDockLocalOrigin(icon.visual, binding.dockRoot);
            const iconPivotZ = iconRestPivot.z;
            const iconRestFrontZ = iconRestBounds?.max.z ?? iconPivotZ;
            const primaryHoverFrontBeforeClearanceZ = iconPivotZ
                + (iconRestFrontZ - iconPivotZ) * ICON_PRIMARY_HOVER_SCALE
                + ICON_PRIMARY_LIFT_Z;
            const primaryFrontClearanceZ = icon.role === "folder"
                ? 0
                : Math.max(0, this.dockInteractionFrontZ - primaryHoverFrontBeforeClearanceZ);
            const basePose = captureLocalPose(icon.visual);
            const expandedAnchor = createExpandedIconAnchor(icon.visual, basePose, icon.role, icon.semanticId);
            const expandedLocalDelta = expandedAnchor
                ? expandedAnchor.position.clone().sub(basePose.position)
                : new THREE.Vector3(0, ICON_PRIMARY_LIFT_Y, ICON_PRIMARY_LIFT_Z);
            const expandedDockDelta = computeDockLocalAnchorDelta(icon.visual, expandedAnchor, binding.dockRoot);
            const iconBinding = {
                role: icon.role,
                key,
                semanticId: icon.semanticId,
                label: icon.label,
                visual: icon.visual,
                hitSource: icon.hitSource,
                selectable: icon.selectable,
                eligible,
                baseVisible,
                basePose,
                expandedAnchor,
                expandedLocalDelta,
                expandedDockDelta,
                proxy,
                targetId,
                orderIndex,
                currentScale: 1,
                targetScale: 1,
                currentLiftY: 0,
                targetLiftY: 0,
                currentLiftZ: 0,
                targetLiftZ: 0,
                currentFrontClearanceZ: 0,
                targetFrontClearanceZ: 0,
                iconRestBounds: iconRestBounds?.clone() ?? null,
                iconRestPivot: iconRestPivot.clone(),
                iconRestFrontZ,
                primaryHoverFrontBeforeClearanceZ,
                primaryFrontClearanceZ,
                nativeGlow: icon.role === "folder"
                    ? null
                    : new XRNativeMeshGlowChannel(icon.visual, {
                        ...DOCK_ICON_NATIVE_GLOW_PROFILE,
                        ownershipKey: `${DOCK_ICON_NATIVE_GLOW_PROFILE.ownershipKey}:${icon.semanticId}`,
                    }, this.requestFiniteFrameWork),
                releaseDepth: () => undefined,
            };
            iconBinding.releaseDepth = this.depthAuthority.registerRoot(`icon:${key}`, icon.visual);
            this.iconBindings.set(key, iconBinding);
            const exactTarget = {
                id: targetId,
                kind: icon.role === "folder"
                    ? "xr-projects-section-dock-folder-command"
                    : `xr-projects-section-dock-${icon.role}-icon`,
                object: proxy,
                root: binding.folderDocRoot,
                layer: DOCK_TARGET_GROUP,
                priority: icon.role === "folder" ? DOCK_FOLDER_TARGET_PRIORITY : DOCK_SIDE_ICON_TARGET_PRIORITY,
                blocksRaycastBehind: true,
                acceptedModalities: ["controller"],
                acceptedInteractionTypes: ["ray-hover", "trigger-press"],
                handRayProject: {
                    layer: icon.role === "folder" ? "folder-command" : "dock-icon",
                    cardIndex,
                    projectId: binding.projectId ?? null,
                    semanticId: icon.semanticId,
                    isEnabled: () => this.isProjectsHandLayerAllowed(icon.role === "folder" ? "folder-command" : "dock-icon"),
                },
                hoverVisual: icon.role === "folder"
                    ? {
                        root: icon.visual,
                        profile: "selection-icon",
                        ownershipKey: `xr-projects-dock-folder:${icon.visual.uuid}`,
                        preserveSourceChroma: true,
                        retainCompiledBindingsWhenIdle: true,
                        bodyStrength: 1.48,
                        rimStrength: 0.36,
                        maxRimMeshes: 18,
                        modeScope: "immersive-card-rail",
                    }
                    : undefined,
                hoverTarget: {
                    id: `${this.id}:hover:${icon.role}:${icon.semanticId}:${cardIndex}`,
                    type: icon.role === "folder"
                        ? "xr-projects-section-dock-folder-command"
                        : `xr-projects-section-dock-${icon.role}-icon`,
                    source: this.id,
                    payload: {
                        cardIndex,
                        projectId: binding.projectId ?? null,
                        role: icon.role,
                        semanticId: icon.semanticId,
                        label: icon.label,
                        selectable: icon.selectable,
                    },
                },
                activate: icon.selectable ? (context) => this.activateFolderCommand(context) : undefined,
                onHoverChange: (hovered) => this.presentIconHover(iconBinding, hovered === true),
                getRaycastObjects: () => this.isInteractionLaneActive(iconBinding) ? [proxy] : [],
                userData: {
                    groupId: DOCK_TARGET_GROUP,
                    cardIndex,
                    projectId: binding.projectId ?? null,
                    role: icon.role,
                    semanticId: icon.semanticId,
                    label: icon.label,
                    action: icon.role === "folder" ? "xr.projects.folder.explicit-command" : "xr.projects.dock.icon.hover",
                    selectable: icon.selectable,
                    eligible,
                    iconPolicy,
                    independentOfDockHover: true,
                    independentOfMediaHover: true,
                    xrOnly: true,
                    futureLabelReady: true,
                    authority: "XRProjectDockPresenter-event-driven-magnification-native-glow-depth",
                },
            };
            attachXRInteractionTarget(proxy, exactTarget);
        }
        this.labelPresenter.bindDock(binding.dockRoot, Array.from(this.iconBindings.values())
            .filter(isSideDockIconBinding)
            .map((entry) => ({
            key: entry.key,
            semanticId: entry.semanticId,
            label: entry.label,
            role: entry.role,
            visual: entry.visual,
            eligible: entry.eligible,
            maxHoverScale: ICON_PRIMARY_HOVER_SCALE,
            expandedDockDelta: entry.expandedDockDelta.clone(),
            restDockBounds: entry.iconRestBounds?.clone() ?? null,
            restDockPivot: entry.iconRestPivot.clone(),
        })));
        this.dockHovered = false;
        this.folderIconHovered = false;
        this.folderIconPressed = false;
        this.activeHoveredIconKey = null;
        this.ensureTargetsActive(`${binding.reason}:bind`);
        binding.folderDocRoot.userData.jamosXRProjectsDockPresenter = {
            authority: "XRProjectDockPresenter-XR-only-single-hover-magnification-native-glow",
            cardIndex,
            projectId: binding.projectId ?? null,
            dockRoot: binding.dockRoot.name,
            broadHoverRegion: this.dockHoverProxy.name,
            exactFolderIconRoot: binding.folderIconRoot.name,
            exactFolderIconTrigger: binding.folderIconTrigger.name,
            exactTriggerAlwaysEligibleWhileBound: true,
            exactTriggerSurface: "stable-dock-local-proxy-independent-of-icon-animation",
            sharedMediaHoverState: false,
            iconCount: this.iconBindings.size,
            eligibleIconCount: Array.from(this.iconBindings.values()).filter((entry) => entry.eligible).length,
            iconPolicy,
            requestedSkills: Array.from(requestedSkillIds),
            requestedAffiliations: Array.from(requestedAffiliationIds),
            hoverScalePolicy: { primary: ICON_PRIMARY_HOVER_SCALE, neighbor: ICON_NEIGHBOR_HOVER_SCALE },
            expandedIconAnchorPolicy: "explicit-sibling-anchor-under-label-with-stationary-hit-proxy",
            hoverCapture: this.hoverCapture.getReport(),
            glowPolicy: "native-visible-material-radiance-side-icons; proven-folder-glow-preserved",
            boundAt: nowMs(),
            reason: binding.reason,
            scaleMultiplier: Number(this.dockScaleMultiplier.toFixed(5)),
            scalePolicy: "PASS69.327-authored-base-times-runtime-multiplier-no-rebind-compounding",
        };
        return true;
    }
    presentElevatorProgress(progress) {
        this.presentedElevatorProgress = Math.max(0, Math.min(1, Number(progress) || 0));
        this.applyComposedDockPose();
    }
    hasActiveFrameWork() {
        if (this.hoverCapture.hasActiveFrameWork())
            return true;
        if (this.labelPresenter.hasActiveFrameWork())
            return true;
        for (const entry of this.iconBindings.values()) {
            if (entry.nativeGlow?.hasActiveFrameWork())
                return true;
            if (Math.abs(entry.currentScale - entry.targetScale) > ICON_HOVER_SETTLE_EPSILON)
                return true;
            if (Math.abs(entry.currentLiftY - entry.targetLiftY) > ICON_HOVER_SETTLE_EPSILON)
                return true;
            if (Math.abs(entry.currentLiftZ - entry.targetLiftZ) > ICON_HOVER_SETTLE_EPSILON)
                return true;
            if (Math.abs(entry.currentFrontClearanceZ - entry.targetFrontClearanceZ) > ICON_HOVER_SETTLE_EPSILON)
                return true;
        }
        return false;
    }
    update(dt) {
        const safeDt = THREE.MathUtils.clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
        let active = this.hoverCapture.update();
        for (const entry of this.iconBindings.values()) {
            const movingTowardEmphasis = entry.targetScale > entry.currentScale
                || entry.targetLiftY > entry.currentLiftY
                || entry.targetLiftZ > entry.currentLiftZ
                || entry.targetFrontClearanceZ > entry.currentFrontClearanceZ;
            const speed = movingTowardEmphasis ? ICON_HOVER_ENTER_SPEED : ICON_HOVER_EXIT_SPEED;
            const alpha = 1 - Math.exp(-speed * safeDt);
            entry.currentScale = THREE.MathUtils.lerp(entry.currentScale, entry.targetScale, alpha);
            entry.currentLiftY = THREE.MathUtils.lerp(entry.currentLiftY, entry.targetLiftY, alpha);
            entry.currentLiftZ = THREE.MathUtils.lerp(entry.currentLiftZ, entry.targetLiftZ, alpha);
            entry.currentFrontClearanceZ = THREE.MathUtils.lerp(entry.currentFrontClearanceZ, entry.targetFrontClearanceZ, alpha);
            if (Math.abs(entry.currentScale - entry.targetScale) <= ICON_HOVER_SETTLE_EPSILON)
                entry.currentScale = entry.targetScale;
            if (Math.abs(entry.currentLiftY - entry.targetLiftY) <= ICON_HOVER_SETTLE_EPSILON)
                entry.currentLiftY = entry.targetLiftY;
            if (Math.abs(entry.currentLiftZ - entry.targetLiftZ) <= ICON_HOVER_SETTLE_EPSILON)
                entry.currentLiftZ = entry.targetLiftZ;
            if (Math.abs(entry.currentFrontClearanceZ - entry.targetFrontClearanceZ) <= ICON_HOVER_SETTLE_EPSILON)
                entry.currentFrontClearanceZ = entry.targetFrontClearanceZ;
            applyLocalPose(entry.visual, entry.basePose);
            entry.visual.scale.multiplyScalar(entry.currentScale);
            entry.visual.position.y += entry.currentLiftY;
            entry.visual.position.z += entry.currentLiftZ + entry.currentFrontClearanceZ;
            entry.visual.userData.jamosXRProjectsDockIconMagnification = Number(entry.currentScale.toFixed(4));
            // Preserve the working label depth contract: labels follow only the
            // established authored hover lift. The added front-clearance correction
            // belongs exclusively to the icon mesh so label Z presentation is unchanged.
            entry.visual.userData.jamosXRProjectsDockIconLift = [
                Number(entry.currentLiftY.toFixed(4)),
                Number(entry.currentLiftZ.toFixed(4)),
            ];
            entry.visual.userData.jamosXRProjectsDockIconFrontClearanceZ = Number(entry.currentFrontClearanceZ.toFixed(4));
            entry.visual.userData.jamosXRProjectsDockIconEffectiveLiftZ = Number((entry.currentLiftZ + entry.currentFrontClearanceZ).toFixed(4));
            entry.visual.updateMatrix();
            active = (entry.nativeGlow?.update(safeDt) ?? false) || active;
            if (Math.abs(entry.currentScale - entry.targetScale) > ICON_HOVER_SETTLE_EPSILON
                || Math.abs(entry.currentLiftY - entry.targetLiftY) > ICON_HOVER_SETTLE_EPSILON
                || Math.abs(entry.currentLiftZ - entry.targetLiftZ) > ICON_HOVER_SETTLE_EPSILON
                || Math.abs(entry.currentFrontClearanceZ - entry.targetFrontClearanceZ) > ICON_HOVER_SETTLE_EPSILON) {
                active = true;
            }
        }
        const labelActive = this.labelPresenter.update(safeDt);
        return active || labelActive;
    }
    getScaleMultiplier() {
        return this.dockScaleMultiplier;
    }
    setScaleMultiplier(value, reason = "set-projects-dock-scale") {
        const finiteValue = Number.isFinite(value) ? value : DOCK_SCALE_DEFAULT;
        const next = THREE.MathUtils.clamp(finiteValue, DOCK_SCALE_MIN, DOCK_SCALE_MAX);
        if (Math.abs(next - this.dockScaleMultiplier) <= 1e-6)
            return this.dockScaleMultiplier;
        this.dockScaleMultiplier = next;
        this.applyComposedDockPose();
        if (this.dockRoot) {
            this.dockRoot.userData.jamosXRProjectsDockScaleMultiplier = Number(next.toFixed(5));
            this.dockRoot.userData.jamosXRProjectsDockScaleReason = reason;
            this.dockRoot.userData.jamosXRProjectsDockScalePolicy = "authored-base-times-runtime-multiplier-all-dock-descendants-folder-independent";
        }
        this.requestFiniteFrameWork(`projects-dock-scale:${reason}`);
        return this.dockScaleMultiplier;
    }
    adjustScale(direction, reason = "adjust-projects-dock-scale") {
        const multiplier = direction > 0 ? DOCK_SCALE_STEP_MULTIPLIER : 1 / DOCK_SCALE_STEP_MULTIPLIER;
        return this.setScaleMultiplier(this.dockScaleMultiplier * multiplier, `${reason}:${direction > 0 ? "up" : "down"}`);
    }
    setElevatedYOffset(offset, reason = "dock-elevated-offset") {
        const next = Number(offset);
        if (!Number.isFinite(next))
            return;
        this.dockElevatedYOffset = Math.max(0.08, Math.min(1.5, next));
        this.refreshCardSpaceMotionDeltas();
        if (this.dockRoot) {
            this.dockRoot.userData.jamosXRProjectsDockPresenterElevatedYOffset = Number(this.dockElevatedYOffset.toFixed(5));
            this.dockRoot.userData.jamosXRProjectsDockPresenterElevatedYOffsetReason = reason;
            this.applyComposedDockPose();
        }
    }
    /** The broad dock region and exact folder trigger are resolved independently. */
    pick(raycaster) {
        if (!this.dockHoverProxy || this.activeCardIndex == null)
            return null;
        const overDock = raycaster.intersectObject(this.dockHoverProxy, false).length > 0;
        this.setDockHovered(overDock, "semantic-pick-dock-region");
        let selectedFolder = false;
        for (const entry of this.iconBindings.values()) {
            const hit = entry.eligible && this.isInteractionLaneActive(entry)
                && raycaster.intersectObject(entry.proxy, false).length > 0;
            this.presentIconHover(entry, hit);
            if (hit && entry.selectable)
                selectedFolder = true;
        }
        return selectedFolder ? this.activeCardIndex : null;
    }
    presentVideoPresentationPhase(phase, reason) {
        this.depthAuthority.presentVideoPhase(phase, reason);
    }
    presentIconHover(entry, hovered) {
        if (entry.role === "folder") {
            this.iconHoverCommands.folder(entry, hovered);
            return;
        }
        this.hoverCapture.present(entry.key, hovered, (capturedHovered) => {
            this.iconHoverCommands["side-icon"](entry, capturedHovered);
        });
    }
    publishSideIconHover(entry, hovered) {
        if (entry.semanticId === "project-folder")
            return;
        this.hoverSignals.publish({
            iconKey: entry.key,
            semanticId: entry.semanticId,
            phase: hovered ? "enter" : "leave",
            sourceKey: `controller-icon:${entry.key}`,
        });
    }
    consumeMagnificationSignal(signal) {
        this.setIconHovered(signal.iconKey, signal.phase === "enter");
    }
    consumeIconGlowSignal(signal) {
        const channel = this.iconBindings.get(signal.iconKey)?.nativeGlow ?? null;
        channel?.presentLevel(signal.phase === "enter" ? 1 : 0, `hover:${signal.phase}:${signal.semanticId}`);
    }
    setExternalDockHover(hovered, reason = "external-dock-hover") {
        this.setDockHovered(hovered, reason);
    }
    setDockHovered(hovered, reason) {
        const next = !!hovered;
        if (this.dockHovered === next)
            return;
        this.dockHovered = next;
        this.depthAuthority.presentHover({
            phase: next ? "enter" : "leave",
            sourceKey: "dock-region",
        });
        publishJamOSXRSemanticSoundEvent(next ? 'dock-elevated-committed' : 'dock-retracted-committed', `XRProjectDockPresenter:${reason}`, `xr-project-dock:${this.activeCardIndex ?? 'none'}:${next ? 'elevated' : 'retracted'}`);
        if (this.folderDocRoot) {
            this.folderDocRoot.userData.jamosXRProjectsDockHovered = next;
            this.folderDocRoot.userData.jamosXRProjectsDockHoverReason = reason;
        }
    }
    setIconHovered(key, hovered) {
        const entry = this.iconBindings.get(key);
        if (!entry || !entry.eligible || !this.isInteractionLaneActive(entry))
            return;
        const hadHover = this.hoveredIconKeys.has(key);
        if (hadHover === hovered)
            return;
        if (hovered) {
            this.hoveredIconKeys.add(key);
            this.hoverSequence += 1;
            this.hoverSequenceByKey.set(key, this.hoverSequence);
            publishJamOSXRSemanticSoundEvent('dock-icon-focus-committed', `XRProjectDockPresenter:${entry.role}:${entry.semanticId}`, `xr-project-dock-icon:${this.activeCardIndex ?? 'none'}:${entry.role}:${entry.semanticId}`);
        }
        else {
            this.hoveredIconKeys.delete(key);
            this.hoverSequenceByKey.delete(key);
        }
        this.resolveActiveHoveredIcon(`${hovered ? "enter" : "leave"}:${entry.semanticId}`);
    }
    resolveActiveHoveredIcon(reason) {
        let nextKey = null;
        let latestSequence = -1;
        for (const key of this.hoveredIconKeys) {
            const sequence = this.hoverSequenceByKey.get(key) ?? -1;
            const entry = this.iconBindings.get(key);
            if (sequence > latestSequence && entry?.eligible) {
                nextKey = key;
                latestSequence = sequence;
            }
        }
        const changed = nextKey !== this.activeHoveredIconKey;
        this.activeHoveredIconKey = nextKey;
        const activeEntry = nextKey ? this.iconBindings.get(nextKey) ?? null : null;
        const sideIconActive = activeEntry?.role === "skills" || activeEntry?.role === "affiliations";
        this.setCursorGlassActive(sideIconActive, reason);
        const activeIndex = activeEntry?.orderIndex ?? -1000;
        for (const entry of this.iconBindings.values()) {
            const distance = activeEntry ? Math.abs(entry.orderIndex - activeIndex) : Number.POSITIVE_INFINITY;
            const primary = activeEntry?.key === entry.key;
            const neighbor = !primary && distance === 1;
            entry.targetScale = primary ? ICON_PRIMARY_HOVER_SCALE : neighbor ? ICON_NEIGHBOR_HOVER_SCALE : 1;
            entry.targetLiftY = primary ? entry.expandedLocalDelta.y : neighbor ? ICON_NEIGHBOR_LIFT_Y : 0;
            entry.targetLiftZ = primary ? entry.expandedLocalDelta.z : neighbor ? ICON_NEIGHBOR_LIFT_Z : 0;
            entry.targetFrontClearanceZ = primary ? entry.primaryFrontClearanceZ : 0;
            entry.visual.userData.jamosXRProjectsDockIconHovered = primary;
            entry.visual.userData.jamosXRProjectsDockIconNeighborEmphasis = neighbor;
        }
        this.folderIconHovered = activeEntry?.role === "folder";
        if (this.folderDocRoot) {
            this.folderDocRoot.userData.jamosXRProjectsDockActiveHover = activeEntry
                ? {
                    key: activeEntry.key,
                    role: activeEntry.role,
                    semanticId: activeEntry.semanticId,
                    label: activeEntry.label,
                    orderIndex: activeEntry.orderIndex,
                    reason,
                }
                : null;
        }
        if (changed || this.hasActiveFrameWork()) {
            this.requestFiniteFrameWork(`projects-dock-icon-magnification:${reason}`);
        }
    }
    setCursorGlassActive(active, reason) {
        const next = !!active;
        if (this.cursorGlassActive === next) {
            if (!next)
                defaultXRCursorHoverGlassEffect.deactivate(this.cursorGlassOwnerId, `projects-dock:${reason}:defensive-release`);
            return;
        }
        this.cursorGlassActive = next;
        if (next) {
            defaultXRCursorHoverGlassEffect.activate(this.cursorGlassOwnerId, `projects-dock:${reason}`);
        }
        else {
            defaultXRCursorHoverGlassEffect.deactivate(this.cursorGlassOwnerId, `projects-dock:${reason}`);
        }
        if (this.folderDocRoot) {
            this.folderDocRoot.userData.jamosXRProjectsDockCursorGlassActive = next;
            this.folderDocRoot.userData.jamosXRProjectsDockCursorGlassReason = reason;
        }
    }
    activateFolderCommand(context) {
        if (this.activeCardIndex == null)
            return;
        let command;
        let commandApplied;
        if (this.folderPresenter.requestedEndpoint === "closed") {
            command = "open";
            commandApplied = this.requestFolderOpen?.(context) ?? this.folderPresenter.open();
        }
        else {
            command = "close";
            commandApplied = this.folderPresenter.close();
        }
        if (this.folderDocRoot) {
            this.folderDocRoot.userData.jamosXRProjectsFolderCommandInputType = context?.interactionType ?? "trigger-press";
            this.folderDocRoot.userData.jamosXRProjectsFolderCommand = command;
            this.folderDocRoot.userData.jamosXRProjectsFolderCommandApplied = commandApplied;
            this.folderDocRoot.userData.jamosXRProjectsFolderCommandAt = nowMs();
        }
        if (!commandApplied)
            return;
        this.folderIconPressed = true;
        if (this.folderDocRoot)
            this.folderDocRoot.userData.jamosXRProjectsFolderIconPressed = true;
        this.requestFiniteFrameWork(`projects-folder-${command}:card-${this.activeCardIndex}:project-${this.activeProjectId ?? "unknown"}`);
        queueMicrotask(() => {
            this.folderIconPressed = false;
            if (this.folderDocRoot)
                this.folderDocRoot.userData.jamosXRProjectsFolderIconPressed = false;
        });
    }
    unregister(reason = "unregister") {
        this.setCursorGlassActive(false, `${reason}:unregister`);
        this.hoverCapture.reset({ emitLeave: false });
        this.hoverSignals.resetActiveSources();
        this.depthAuthority.clearHoverSources(`${reason}:unregister`);
        this.dockHovered = false;
        if (this.dockRoot && this.dockBasePose) {
            try {
                applyLocalPose(this.dockRoot, this.dockBasePose);
            }
            catch { }
        }
        if (this.folderDocRoot) {
            this.folderDocRoot.userData.jamosXRProjectsDockHovered = false;
            this.folderDocRoot.userData.jamosXRProjectsDockHoverReason = `${reason}:silent-unregister`;
        }
        defaultXRHoverGlowStateMachine.clearTargetIds(Array.from(this.iconBindings.values(), (entry) => entry.targetId), `${reason}:dock-icon-glow-clear`);
        this.labelPresenter.unregister(`${reason}:dock-labels`);
        this.hoveredIconKeys.clear();
        this.hoverSequenceByKey.clear();
        this.hoverSequence = 0;
        this.activeHoveredIconKey = null;
        for (const entry of this.iconBindings.values()) {
            try {
                applyLocalPose(entry.visual, entry.basePose);
            }
            catch { }
            entry.releaseDepth();
            entry.nativeGlow?.dispose();
            entry.visual.visible = entry.baseVisible;
            try {
                entry.expandedAnchor?.parent?.remove(entry.expandedAnchor);
            }
            catch { }
            try {
                detachXRInteractionTarget(entry.proxy);
            }
            catch { }
            try {
                entry.proxy.parent?.remove(entry.proxy);
            }
            catch { }
            try {
                entry.proxy.geometry?.dispose?.();
            }
            catch { }
            notifyXRInteractionTargetStateChanged(entry.proxy, `${reason}:dock-exact-trigger-unregister`);
        }
        this.iconBindings.clear();
        if (this.folderHandBlockerProxy) {
            try {
                detachXRInteractionTarget(this.folderHandBlockerProxy);
            }
            catch { }
            try {
                this.folderHandBlockerProxy.parent?.remove(this.folderHandBlockerProxy);
            }
            catch { }
            try {
                this.folderHandBlockerProxy.geometry?.dispose?.();
            }
            catch { }
            notifyXRInteractionTargetStateChanged(this.folderHandBlockerProxy, `${reason}:folder-frontmost-hand-blocker-unregister`);
        }
        this.folderHandBlockerProxy = null;
        this.folderHandBlockerTargetId = "";
        if (this.dockHoverProxy) {
            try {
                detachXRInteractionTarget(this.dockHoverProxy);
            }
            catch { }
            try {
                this.dockHoverProxy.parent?.remove(this.dockHoverProxy);
            }
            catch { }
            try {
                this.dockHoverProxy.geometry?.dispose?.();
            }
            catch { }
            notifyXRInteractionTargetStateChanged(this.dockHoverProxy, `${reason}:dock-hover-region-unregister`);
        }
        this.dockHoverProxy = null;
        this.dockHoverTargetId = "";
        this.dockHovered = false;
        this.folderIconHovered = false;
        this.folderIconPressed = false;
        this.activeHoveredIconKey = null;
        this.cursorGlassActive = false;
        if (this.cardRoot?.userData?.jamosXRProjectsHandLayerState === this.projectsHandLayerState)
            delete this.cardRoot.userData.jamosXRProjectsHandLayerState;
        this.projectsHandLayerState = null;
        this.dockRoot = null;
        this.folderDocRoot = null;
        this.cardRoot = null;
        this.dockBasePose = null;
        this.presentedElevatorProgress = 0;
        this.dockElevatedLocalDelta.set(0, 0, 0);
        this.dockFrontLocalDelta.set(0, 0, 0);
        this.dockInteractionFrontZ = 0;
        this.activeCardIndex = null;
        this.activeProjectId = null;
        this.depthAuthority.presentSharedMediaSurface(null, `${reason}:shared-media-release`);
        this.boundKey = "";
    }
    dispose() {
        this.unregister("dispose");
        this.unsubscribeMagnificationSignals();
        this.unsubscribeIconGlowSignals();
        this.unsubscribeDepthSignals();
        this.unsubscribeFolderHandLayerLifecycle();
        this.labelPresenter.dispose("dock-presenter-dispose");
        this.hoverSignals.clear();
        this.depthAuthority.dispose("dock-presenter-dispose");
    }
    getHoverVisualRoot(cardIndex) {
        if (this.activeCardIndex !== Math.max(0, Math.round(cardIndex)))
            return null;
        const folder = Array.from(this.iconBindings.values()).find((entry) => entry.role === "folder") ?? null;
        return folder?.visual ?? null;
    }
    getReport() {
        const exactFolder = Array.from(this.iconBindings.values()).find((entry) => entry.role === "folder") ?? null;
        return {
            role: "XRProjectDockPresenter",
            bound: this.iconBindings.size > 0,
            activeCardIndex: this.activeCardIndex,
            activeProjectId: this.activeProjectId,
            dockRoot: this.dockRoot?.name ?? null,
            exactFolderIconRoot: exactFolder?.visual.name ?? null,
            exactFolderIconTrigger: exactFolder?.hitSource.name ?? null,
            folderDocRoot: this.folderDocRoot?.name ?? null,
            dockHovered: this.dockHovered,
            folderIconHovered: this.folderIconHovered,
            folderIconPressed: this.folderIconPressed,
            broadHoverProxy: this.dockHoverProxy?.name ?? null,
            runtimeHierarchyResolution: this.dockRoot?.userData.jamosXRProjectsDockRuntimeHierarchyResolution ?? null,
            iconRaycastArmed: this.iconBindings.size,
            sideIconRaycastArmed: Array.from(this.iconBindings.values()).filter((entry) => entry.role !== "folder").length,
            activeHoveredIconKey: this.activeHoveredIconKey,
            cursorGlassActive: this.cursorGlassActive,
            hoveredIconKeys: Array.from(this.hoveredIconKeys),
            hoverCapture: this.hoverCapture.getReport(),
            labelPresenter: this.labelPresenter.getReport(),
            magnificationPolicy: {
                primaryScale: ICON_PRIMARY_HOVER_SCALE,
                neighborScale: ICON_NEIGHBOR_HOVER_SCALE,
                primaryLiftY: ICON_PRIMARY_LIFT_Y,
                primaryLiftZ: ICON_PRIMARY_LIFT_Z,
                hoveredIconFrontPlaneZ: Number(this.dockInteractionFrontZ.toFixed(5)),
                iconOnlyFrontClearance: true,
                labelLiftContractPreserved: true,
                stableProxyWhileVisualScales: true,
                expandedAnchorDriven: true,
                expandedAnchorPolicy: "visual-only-sibling-anchor; interaction-proxy-never-follows-animation",
                depthOwnership: "event-driven-dock-depth-authority",
                hoverScaleDoesNotControlDepth: true,
            },
            hoverSignalAuthority: this.hoverSignals.getReport(),
            depthPresentation: this.depthAuthority.getReport(),
            glowTargetPolicy: "native-visible-material-radiance-side-icons; proven-folder-glow-preserved",
            iconNativeGlow: Array.from(this.iconBindings.values())
                .filter((entry) => entry.nativeGlow != null)
                .map((entry) => ({
                semanticId: entry.semanticId,
                glow: entry.nativeGlow?.getReport() ?? null,
                restFrontZ: Number(entry.iconRestFrontZ.toFixed(5)),
                hoverFrontBeforeClearanceZ: Number(entry.primaryHoverFrontBeforeClearanceZ.toFixed(5)),
                primaryFrontClearanceZ: Number(entry.primaryFrontClearanceZ.toFixed(5)),
                hoverFrontAfterClearanceZ: Number((entry.primaryHoverFrontBeforeClearanceZ + entry.primaryFrontClearanceZ).toFixed(5)),
                effectivePrimaryLiftZ: Number((ICON_PRIMARY_LIFT_Z + entry.primaryFrontClearanceZ).toFixed(5)),
            })),
            iconSemantics: Array.from(this.iconBindings.values())
                .sort((a, b) => a.orderIndex - b.orderIndex)
                .map((entry) => ({
                role: entry.role,
                semanticId: entry.semanticId,
                label: entry.label,
                orderIndex: entry.orderIndex,
                eligible: entry.eligible,
                expandedAnchor: entry.expandedAnchor?.name ?? null,
                expandedLocalDelta: entry.expandedLocalDelta.toArray().map((value) => Number(value.toFixed(5))),
                expandedDockDelta: entry.expandedDockDelta.toArray().map((value) => Number(value.toFixed(5))),
            })),
            folderTriggerArmed: !!exactFolder,
            folderTriggerIndependentOfDockHover: true,
            folderTriggerIndependentOfMediaHover: true,
            folderFrontmostHandBlocker: this.folderHandBlockerProxy?.name ?? null,
            folderFrontmostHandBlockerActive: this.folderHandBlockerProxy?.userData?.jamosXRProjectsFolderFrontmostHandBlockerActive === true,
            projectsHandLayerState: this.projectsHandLayerState?.authority ?? null,
            persistentVisibleWhileFolderOpen: this.dockRoot?.visible ?? false,
            elevatedYOffset: Number(this.dockElevatedYOffset.toFixed(5)),
            scaleMultiplier: Number(this.dockScaleMultiplier.toFixed(5)),
            scaleStepMultiplier: DOCK_SCALE_STEP_MULTIPLIER,
            scaleBounds: [DOCK_SCALE_MIN, DOCK_SCALE_MAX],
            scaleComposedWithElevatorProgress: Number(this.presentedElevatorProgress.toFixed(5)),
            frontZBias: DOCK_FRONT_Z_BIAS,
            exactIconInteractionFrontZ: Number(this.dockInteractionFrontZ.toFixed(5)),
            sideProxyKind: "authored-PNG-plane-is-live-interaction-owner",
            sideProxyOcclusionPolicy: "front-of-authored-dock-and-blocks-underlying-media-ray",
            cardSpaceMotion: !!this.cardRoot,
            renderOrderBase: DOCK_RENDER_ORDER_BASE,
            folderSolidHitSurfaceParent: exactFolder?.proxy.parent?.name ?? null,
            folderSolidHitSurfaceSize: exactFolder
                ? [
                    Number(exactFolder.proxy.scale.x.toFixed(5)),
                    Number(exactFolder.proxy.scale.y.toFixed(5)),
                    Number(exactFolder.proxy.scale.z.toFixed(5)),
                ]
                : null,
            policy: "xr-only-event-driven-icon-magnification-native-material-glow-and-visual-depth",
        };
    }
    applyComposedDockPose() {
        if (!this.dockRoot || !this.dockBasePose)
            return;
        applyLocalPose(this.dockRoot, this.dockBasePose);
        this.dockRoot.scale.copy(this.dockBasePose.scale).multiplyScalar(this.dockScaleMultiplier);
        this.dockRoot.position.addScaledVector(this.dockElevatedLocalDelta, this.presentedElevatorProgress);
        this.dockRoot.position.add(this.dockFrontLocalDelta);
        this.dockRoot.userData.jamosXRProjectsDockScaleMultiplier = Number(this.dockScaleMultiplier.toFixed(5));
        this.dockRoot.userData.jamosXRProjectsDockElevatorProgress = Number(this.presentedElevatorProgress.toFixed(5));
        this.dockRoot.userData.jamosXRProjectsDockTransformAuthority = "PASS69.327-XRProjectDockPresenter-composed-authored-scale-elevator-front-bias";
        this.dockRoot.updateMatrix();
        this.dockRoot.updateMatrixWorld(true);
    }
    ensureTargetsActive(reason) {
        if (this.dockHoverProxy) {
            this.dockHoverProxy.visible = true;
            this.dockHoverProxy.userData.jamosXRInputActive = true;
            this.dockHoverProxy.userData.ignoreXRRaycast = false;
            notifyXRInteractionTargetStateChanged(this.dockHoverProxy, `${reason}:dock-hover-region-active`);
        }
        for (const entry of this.iconBindings.values()) {
            entry.visual.visible = entry.eligible;
            entry.proxy.visible = entry.eligible;
            entry.proxy.userData.jamosXRInputActive = entry.eligible;
            entry.proxy.userData.ignoreXRRaycast = !entry.eligible;
            notifyXRInteractionTargetStateChanged(entry.proxy, `${reason}:dock-icon-proxy-active`);
        }
    }
    syncFolderHandBlocker(reason = "folder-hand-layer-sync") {
        const proxy = this.folderHandBlockerProxy;
        if (!proxy)
            return;
        const active = this.isProjectsFolderFrontmost();
        proxy.visible = true;
        proxy.userData.jamosXRInputActive = active;
        proxy.userData.ignoreXRRaycast = !active;
        proxy.userData.jamosXRProjectsFolderFrontmostHandBlockerActive = active;
        notifyXRInteractionTargetStateChanged(proxy, `${reason}:${active ? "active" : "inactive"}`);
        this.requestFiniteFrameWork?.(`projects-folder-hand-layer:${active ? "frontmost" : "released"}`);
    }
    isProjectsFolderFrontmost() {
        const endpoint = this.folderPresenter?.requestedEndpoint ?? "closed";
        const progress = Number(this.folderPresenter?.progress) || 0;
        return endpoint !== "closed" || progress > 0.0005;
    }
    isProjectsHandLayerAllowed(layer) {
        if (this.activeCardIndex == null || !this.cardRoot || !this.dockRoot || !this.folderDocRoot)
            return false;
        if (layer === "folder-command")
            return true;
        return !this.isProjectsFolderFrontmost();
    }
    isInteractionLaneActive(entry) {
        return entry.eligible
            && this.activeCardIndex != null
            && this.dockRoot != null
            && this.folderDocRoot != null
            && this.dockRoot.visible
            && this.folderDocRoot.visible
            && entry.proxy.visible
            && entry.proxy.userData.jamosXRInputActive !== false
            && entry.proxy.userData.ignoreXRRaycast !== true;
    }
    refreshCardSpaceMotionDeltas() {
        if (!this.dockRoot || !this.cardRoot) {
            this.dockElevatedLocalDelta.set(0, this.dockElevatedYOffset, 0);
            this.dockFrontLocalDelta.set(0, 0, DOCK_FRONT_Z_BIAS);
            return;
        }
        this.dockElevatedLocalDelta.copy(convertReferenceLocalDeltaToParentLocal(this.cardRoot, this.dockRoot.parent, new THREE.Vector3(0, this.dockElevatedYOffset, 0)));
        this.dockFrontLocalDelta.copy(convertReferenceLocalDeltaToParentLocal(this.cardRoot, this.dockRoot.parent, new THREE.Vector3(0, 0, DOCK_FRONT_Z_BIAS)));
    }
}
export default XRProjectDockPresenter;
