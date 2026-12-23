import * as THREE from "three";
import { createGLTFLoader } from "../../gltf/createGLTFLoader.js";
import { XR_PROJECT_DOCK_LABEL_ASSETS, XR_PROJECT_DOCK_SEMANTIC_IDS, getXRProjectDockLabelAsset, } from "./XRProjectDockLabelAssetManifest.js";
import { XRNativeMeshGlowChannel, } from "./XRProjectDockNativeGlowAuthority.js";
const LABEL_FRAME_URL = "./assets/xr/projects-dock/labels/XRIconDockLabel.glb";
const LABEL_DWELL_MS = 400;
const LABEL_PREVIOUS_BASE_SCALE = 0.22;
const LABEL_BASE_SCALE = LABEL_PREVIOUS_BASE_SCALE * 2;
const LABEL_HIDDEN_SCALE_FACTOR = 0.85;
const LABEL_ICON_CLEARANCE_Y = 0.05;
const LABEL_FORWARD_Z = 0.16;
const LABEL_HIDDEN_DROP_Y = 0.045;
const LABEL_ENTER_SPEED = 18;
const LABEL_EXIT_SPEED = 22;
const LABEL_SETTLE_EPSILON = 0.003;
const LABEL_RENDER_ORDER = 2440;
const LABEL_TEXT_MAX_WIDTH = 3.45;
const LABEL_TEXT_MAX_HEIGHT = 0.60;
const LABEL_TEXT_FRONT_Z = 0.085;
const LABEL_COMPONENT_NAMES = Object.freeze({
    borderStroke: "Border_Stroke",
    innerFill: "Inner_Fill_Panel",
});
const LABEL_GLOW_PROFILES = Object.freeze({
    borderStroke: Object.freeze({
        strength: 1.65,
        radianceMode: "pre-tone-map-multiply",
        enterSpeed: 18,
        exitSpeed: 22,
        settleEpsilon: 0.003,
        ownershipKey: "xr-project-dock-label-border-stroke",
    }),
    innerFill: Object.freeze({
        strength: 0.42,
        radianceMode: "pre-tone-map-multiply",
        enterSpeed: 16,
        exitSpeed: 20,
        settleEpsilon: 0.003,
        ownershipKey: "xr-project-dock-label-inner-fill",
    }),
    text: Object.freeze({
        strength: 1.9,
        radianceMode: "pre-tone-map-multiply",
        enterSpeed: 19,
        exitSpeed: 23,
        settleEpsilon: 0.003,
        ownershipKey: "xr-project-dock-label-text",
    }),
});
const GLOW_LEVEL_BY_PHASE = Object.freeze({
    enter: 1,
    leave: 0,
});
function nowMs() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}
function computeLocalBox(target, relativeTo) {
    target.updateWorldMatrix(true, true);
    relativeTo.updateWorldMatrix(true, false);
    const worldBox = new THREE.Box3().setFromObject(target);
    if (worldBox.isEmpty())
        return null;
    const inv = new THREE.Matrix4().copy(relativeTo.matrixWorld).invert();
    const localBox = new THREE.Box3();
    const point = new THREE.Vector3();
    for (const x of [worldBox.min.x, worldBox.max.x]) {
        for (const y of [worldBox.min.y, worldBox.max.y]) {
            for (const z of [worldBox.min.z, worldBox.max.z]) {
                localBox.expandByPoint(point.set(x, y, z).applyMatrix4(inv));
            }
        }
    }
    return localBox.isEmpty() ? null : localBox;
}
function computeHoverClearedLabelBasePosition(iconVisual, dockRoot, labelRoot, maxHoverScale, expandedDockDelta = null, restDockBounds = null, restDockPivot = null) {
    const fallbackPoint = restDockPivot?.clone?.() ?? iconVisual.position.clone();
    const iconBox = restDockBounds?.clone?.()
        ?? computeLocalBox(iconVisual, dockRoot)
        ?? new THREE.Box3(fallbackPoint.clone(), fallbackPoint.clone());
    let iconPivot = restDockPivot?.clone?.() ?? null;
    if (!iconPivot) {
        iconVisual.updateWorldMatrix(true, false);
        dockRoot.updateWorldMatrix(true, false);
        iconPivot = dockRoot.worldToLocal(iconVisual.localToWorld(new THREE.Vector3()));
    }
    const hoveredTopY = iconPivot.y
        + (iconBox.max.y - iconPivot.y) * maxHoverScale;
    const labelLocalBox = computeLocalBox(labelRoot, labelRoot);
    const labelHalfHeight = (labelLocalBox?.getSize(new THREE.Vector3()).y ?? 1)
        * LABEL_BASE_SCALE
        * 0.5;
    const iconCenter = iconBox.getCenter(new THREE.Vector3());
    const basePosition = new THREE.Vector3(iconCenter.x, hoveredTopY + LABEL_ICON_CLEARANCE_Y + labelHalfHeight, iconBox.max.z + LABEL_FORWARD_Z);
    if (expandedDockDelta)
        basePosition.add(expandedDockDelta);
    return basePosition;
}
function findUniqueNamedDescendant(root, authoredName) {
    const runtimeName = THREE.PropertyBinding.sanitizeNodeName(authoredName);
    const matches = [];
    root.traverse((object) => {
        if (object.name === authoredName || object.name === runtimeName)
            matches.push(object);
    });
    return matches.length === 1 ? matches[0] : null;
}
function prepareOpacityVisual(root) {
    const opacityBindings = [];
    root.traverse((object) => {
        object.frustumCulled = false;
        object.renderOrder = Math.max(object.renderOrder, LABEL_RENDER_ORDER);
        object.userData.jamosXRProjectsDockLabelVisual = true;
        object.userData.jamosXRProjectsDockLabelOverlay = true;
        object.userData.jamosXRInputActive = false;
        object.userData.ignoreXRRaycast = true;
        const mesh = object;
        if (!mesh.isMesh)
            return;
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of materials) {
            const baseOpacity = Number.isFinite(material.opacity) ? material.opacity : 1;
            material.transparent = true;
            material.opacity = 0;
            material.depthTest = true;
            material.depthWrite = false;
            material.toneMapped = false;
            material.userData.jamosXRProjectsDockLabelBaseOpacity = baseOpacity;
            material.userData.jamosXRProjectsDockLabelToneMapped = false;
            material.needsUpdate = true;
            opacityBindings.push({ material, baseOpacity });
        }
    });
    return opacityBindings;
}
function setOpacity(bindings, opacity) {
    const clamped = THREE.MathUtils.clamp(opacity, 0, 1);
    for (const binding of bindings) {
        binding.material.opacity = binding.baseOpacity * clamped;
    }
}
function centerObjectAtOrigin(object) {
    object.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(object);
    if (box.isEmpty())
        return;
    const center = box.getCenter(new THREE.Vector3());
    object.position.sub(center);
    object.updateMatrix();
}
function fitTextInsideLabel(textRoot) {
    textRoot.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(textRoot);
    if (box.isEmpty())
        return;
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = Math.min(LABEL_TEXT_MAX_WIDTH / Math.max(1e-6, size.x), LABEL_TEXT_MAX_HEIGHT / Math.max(1e-6, size.y));
    textRoot.scale.multiplyScalar(scale);
    textRoot.position.set(-center.x * scale, -center.y * scale, LABEL_TEXT_FRONT_Z - center.z * scale);
    textRoot.updateMatrix();
}
function presentGlowLevel(channels, level, reason) {
    channels.borderStroke.presentLevel(level, `${reason}:border-stroke`);
    channels.innerFill.presentLevel(level, `${reason}:inner-fill`);
    channels.text.presentLevel(level, `${reason}:text`);
}
function updateGlowChannels(channels, dt) {
    const border = channels.borderStroke.update(dt);
    const fill = channels.innerFill.update(dt);
    const text = channels.text.update(dt);
    return border || fill || text;
}
function hasGlowFrameWork(channels) {
    return channels.borderStroke.hasActiveFrameWork()
        || channels.innerFill.hasActiveFrameWork()
        || channels.text.hasActiveFrameWork();
}
function disposeGlowChannels(channels) {
    channels.borderStroke.dispose();
    channels.innerFill.dispose();
    channels.text.dispose();
}
export class XRProjectDockLabelPresenter {
    loader = createGLTFLoader();
    requestFiniteFrameWork;
    depthAuthority;
    unsubscribeHoverSignals;
    framePrototypePromise = null;
    textPrototypePromises = new Map();
    labels = new Map();
    loadFailures = new Map();
    hoveredIconKeys = new Set();
    dockRoot = null;
    generation = 0;
    pendingIconKey = null;
    pendingStartedAt = 0;
    activeIconKey = null;
    constructor(requestFiniteFrameWork, hoverSignals, depthAuthority) {
        this.requestFiniteFrameWork = requestFiniteFrameWork;
        this.depthAuthority = depthAuthority;
        this.unsubscribeHoverSignals = hoverSignals.subscribe((signal) => this.consumeHoverSignal(signal));
    }
    bindDock(dockRoot, icons) {
        this.unregister("rebind");
        this.dockRoot = dockRoot;
        const generation = ++this.generation;
        for (const icon of icons) {
            if (!icon.eligible || icon.role === "folder")
                continue;
            void this.createLabelForIcon(icon, generation);
        }
    }
    hasActiveFrameWork() {
        if (this.pendingIconKey && this.activeIconKey !== this.pendingIconKey)
            return true;
        for (const label of this.labels.values()) {
            if (Math.abs(label.opacity - label.targetOpacity) > LABEL_SETTLE_EPSILON)
                return true;
            if (hasGlowFrameWork(label.glowChannels))
                return true;
        }
        return false;
    }
    update(dt) {
        if (this.pendingIconKey && this.activeIconKey !== this.pendingIconKey) {
            if (nowMs() - this.pendingStartedAt >= LABEL_DWELL_MS) {
                const pending = this.labels.get(this.pendingIconKey) ?? null;
                this.activeIconKey = pending ? this.pendingIconKey : null;
                for (const label of this.labels.values()) {
                    label.targetOpacity = label.iconKey === this.activeIconKey ? 1 : 0;
                }
            }
        }
        const safeDt = THREE.MathUtils.clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
        let active = false;
        for (const label of this.labels.values()) {
            const speed = label.targetOpacity > label.opacity ? LABEL_ENTER_SPEED : LABEL_EXIT_SPEED;
            const alpha = 1 - Math.exp(-speed * safeDt);
            label.opacity = THREE.MathUtils.lerp(label.opacity, label.targetOpacity, alpha);
            if (Math.abs(label.opacity - label.targetOpacity) <= LABEL_SETTLE_EPSILON) {
                label.opacity = label.targetOpacity;
            }
            else {
                active = true;
            }
            label.root.position.set(label.basePosition.x, label.basePosition.y - (1 - label.opacity) * LABEL_HIDDEN_DROP_Y, label.basePosition.z);
            const easedVisibility = THREE.MathUtils.smoothstep(label.opacity, 0, 1);
            const independentScale = LABEL_BASE_SCALE * THREE.MathUtils.lerp(LABEL_HIDDEN_SCALE_FACTOR, 1, easedVisibility);
            label.root.scale.setScalar(independentScale);
            label.root.visible = label.opacity > 0.002;
            setOpacity(label.opacityBindings, label.opacity);
            label.root.userData.jamosXRProjectsDockLabelOpacity = Number(label.opacity.toFixed(4));
            label.root.userData.jamosXRProjectsDockLabelActive = label.iconKey === this.activeIconKey;
            label.root.userData.jamosXRProjectsDockLabelScale = Number(label.root.scale.x.toFixed(4));
            label.root.updateMatrix();
            active = updateGlowChannels(label.glowChannels, safeDt) || active;
        }
        return active || this.hasActiveFrameWork();
    }
    unregister(reason = "unregister") {
        this.generation += 1;
        for (const label of this.labels.values()) {
            label.releaseDepth();
            disposeGlowChannels(label.glowChannels);
            try {
                label.root.parent?.remove(label.root);
            }
            catch {
                // The presenter owns the label root; detached roots are already released.
            }
            label.root.userData.jamosXRProjectsDockLabelUnregisterReason = reason;
        }
        this.labels.clear();
        this.hoveredIconKeys.clear();
        this.dockRoot = null;
        this.pendingIconKey = null;
        this.pendingStartedAt = 0;
        this.activeIconKey = null;
    }
    dispose(reason = "dispose") {
        this.unregister(reason);
        this.unsubscribeHoverSignals();
    }
    getReport() {
        return {
            role: "XRProjectDockLabelPresenter",
            dockBound: this.dockRoot != null,
            labelCount: this.labels.size,
            pendingIconKey: this.pendingIconKey,
            activeIconKey: this.activeIconKey,
            dwellMs: LABEL_DWELL_MS,
            labelScalePolicy: "independent-dock-local-0.85-to-1.0-entrance-at-twice-previous-size; frame-and-text-scale-together",
            labelBaseScale: LABEL_BASE_SCALE,
            labelIconClearanceY: LABEL_ICON_CLEARANCE_Y,
            labelPlacementPolicy: "expanded-icon-anchor-plus-hover-max-bounds-and-fixed-clearance",
            overlayPolicy: "event-driven-dock-depth-authority; front-on-dock-hover; authored-depth-under-video-ownership",
            availableTextAssets: [...XR_PROJECT_DOCK_SEMANTIC_IDS],
            loadFailures: Object.freeze(Object.fromEntries(this.loadFailures)),
            glowPolicy: {
                borderStroke: LABEL_GLOW_PROFILES.borderStroke.strength,
                innerFill: LABEL_GLOW_PROFILES.innerFill.strength,
                text: LABEL_GLOW_PROFILES.text.strength,
                helperPanels: false,
            },
            labels: Array.from(this.labels.values()).map((entry) => ({
                iconKey: entry.iconKey,
                semanticId: entry.semanticId,
                label: entry.label,
                hasTextAsset: XR_PROJECT_DOCK_LABEL_ASSETS[entry.semanticId] != null,
                opacity: Number(entry.opacity.toFixed(4)),
                glow: {
                    borderStroke: entry.glowChannels.borderStroke.getReport(),
                    innerFill: entry.glowChannels.innerFill.getReport(),
                    text: entry.glowChannels.text.getReport(),
                },
            })),
        };
    }
    hoverPresentationCommands = Object.freeze({
        enter: (signal) => this.presentHoverEnter(signal),
        leave: (signal) => this.presentHoverLeave(signal),
    });
    consumeHoverSignal(signal) {
        const level = GLOW_LEVEL_BY_PHASE[signal.phase];
        const label = this.labels.get(signal.iconKey);
        label && presentGlowLevel(label.glowChannels, level, `hover:${signal.phase}:${signal.semanticId}`);
        this.hoverPresentationCommands[signal.phase](signal);
        this.requestFiniteFrameWork(`projects-dock-label-hover:${signal.phase}:${signal.semanticId}`);
    }
    presentHoverEnter(signal) {
        this.hoveredIconKeys.add(signal.iconKey);
        this.pendingIconKey = signal.iconKey;
        this.pendingStartedAt = nowMs();
        for (const label of this.labels.values())
            label.targetOpacity = 0;
    }
    presentHoverLeave(signal) {
        this.hoveredIconKeys.delete(signal.iconKey);
        const pendingMatches = this.pendingIconKey === signal.iconKey;
        const activeMatches = this.activeIconKey === signal.iconKey;
        this.pendingIconKey = pendingMatches ? null : this.pendingIconKey;
        this.activeIconKey = activeMatches ? null : this.activeIconKey;
        const label = this.labels.get(signal.iconKey);
        if (label)
            label.targetOpacity = 0;
    }
    getFramePrototype() {
        const cached = this.framePrototypePromise;
        if (cached)
            return cached;
        const promise = this.loader.loadAsync(LABEL_FRAME_URL)
            .then((gltf) => {
            this.loadFailures.delete("label-frame");
            return gltf.scene ?? null;
        })
            .catch((error) => {
            this.loadFailures.set("label-frame", String(error));
            return null;
        });
        this.framePrototypePromise = promise;
        return promise;
    }
    getTextPrototype(semanticId) {
        const cached = this.textPrototypePromises.get(semanticId);
        if (cached)
            return cached;
        const url = getXRProjectDockLabelAsset(semanticId).url;
        const promise = this.loader.loadAsync(url)
            .then((gltf) => {
            this.loadFailures.delete(semanticId);
            return gltf.scene ?? null;
        })
            .catch((error) => {
            this.loadFailures.set(semanticId, String(error));
            return null;
        });
        this.textPrototypePromises.set(semanticId, promise);
        return promise;
    }
    async createLabelForIcon(icon, generation) {
        const [framePrototype, textPrototype] = await Promise.all([
            this.getFramePrototype(),
            this.getTextPrototype(icon.semanticId),
        ]);
        if (!framePrototype || !textPrototype) {
            if (generation === this.generation && this.pendingIconKey === icon.key) {
                this.pendingIconKey = null;
            }
            return;
        }
        if (generation !== this.generation || !this.dockRoot)
            return;
        const root = new THREE.Group();
        root.name = `XRProjectsDockLabel_${icon.role}_${icon.semanticId}`;
        root.visible = false;
        root.frustumCulled = false;
        root.scale.setScalar(LABEL_BASE_SCALE * LABEL_HIDDEN_SCALE_FACTOR);
        root.userData.jamosXRProjectsDockLabel = true;
        root.userData.jamosXRProjectsDockLabelSemanticId = icon.semanticId;
        root.userData.jamosXRProjectsDockLabelText = icon.label;
        root.userData.jamosXRProjectsDockLabelRole = icon.role;
        root.userData.jamosXRProjectsDockLabelXRNativeOnly = true;
        root.userData.jamosXRProjectsDockLabelIndependentFromIconMagnification = true;
        root.userData.jamosXRProjectsDockLabelFinalScale = LABEL_BASE_SCALE;
        root.userData.jamosXRProjectsDockLabelPreviousScale = LABEL_PREVIOUS_BASE_SCALE;
        root.userData.jamosXRProjectsDockLabelTextScalesWithFrame = true;
        root.userData.jamosXRProjectsDockLabelGlowHelperPanels = false;
        root.userData.jamosXRProjectsDockLabelStackingPolicy =
            "expanded-icon-anchor-plus-hover-max-bounds-plus-fixed-clearance";
        root.userData.jamosXRProjectsDockLabelMaxHoverScale = icon.maxHoverScale;
        root.userData.jamosXRProjectsDockLabelClearanceY = LABEL_ICON_CLEARANCE_Y;
        root.userData.jamosXRProjectsDockLabelExpandedAnchorDelta = icon.expandedDockDelta?.toArray?.() ?? [0, 0, 0];
        const frame = framePrototype.clone(true);
        frame.name = `XRProjectsDockLabelFrame_${icon.semanticId}`;
        centerObjectAtOrigin(frame);
        root.add(frame);
        const borderStroke = findUniqueNamedDescendant(frame, LABEL_COMPONENT_NAMES.borderStroke);
        const innerFill = findUniqueNamedDescendant(frame, LABEL_COMPONENT_NAMES.innerFill);
        if (!borderStroke || !innerFill) {
            this.loadFailures.set(`label-components:${icon.semanticId}`, `Expected exactly one ${LABEL_COMPONENT_NAMES.borderStroke} and one ${LABEL_COMPONENT_NAMES.innerFill}.`);
            return;
        }
        this.loadFailures.delete(`label-components:${icon.semanticId}`);
        const textRoot = textPrototype.clone(true);
        textRoot.name = `XRProjectsDockLabelText_${icon.semanticId}`;
        fitTextInsideLabel(textRoot);
        textRoot.userData.jamosXRProjectsDockLabelTextAsset = true;
        textRoot.userData.jamosXRHoverGlowRole = "text";
        root.add(textRoot);
        root.userData.jamosXRProjectsDockLabelHasAuthoredText = true;
        const glowChannels = Object.freeze({
            borderStroke: new XRNativeMeshGlowChannel(borderStroke, {
                ...LABEL_GLOW_PROFILES.borderStroke,
                ownershipKey: `${LABEL_GLOW_PROFILES.borderStroke.ownershipKey}:${icon.semanticId}`,
            }, this.requestFiniteFrameWork),
            innerFill: new XRNativeMeshGlowChannel(innerFill, {
                ...LABEL_GLOW_PROFILES.innerFill,
                ownershipKey: `${LABEL_GLOW_PROFILES.innerFill.ownershipKey}:${icon.semanticId}`,
            }, this.requestFiniteFrameWork),
            text: new XRNativeMeshGlowChannel(textRoot, {
                ...LABEL_GLOW_PROFILES.text,
                ownershipKey: `${LABEL_GLOW_PROFILES.text.ownershipKey}:${icon.semanticId}`,
            }, this.requestFiniteFrameWork),
        });
        const opacityBindings = prepareOpacityVisual(root);
        const expandedDockDelta = icon.expandedDockDelta?.clone?.() ?? new THREE.Vector3();
        const basePosition = computeHoverClearedLabelBasePosition(
            icon.visual,
            this.dockRoot,
            root,
            icon.maxHoverScale,
            expandedDockDelta,
            icon.restDockBounds,
            icon.restDockPivot,
        );
        root.position.copy(basePosition).add(new THREE.Vector3(0, -LABEL_HIDDEN_DROP_Y, 0));
        this.dockRoot.add(root);
        const releaseDepth = this.depthAuthority.registerRoot(`label:${icon.key}`, root);
        const hoveredLevel = this.hoveredIconKeys.has(icon.key) ? 1 : 0;
        glowChannels.borderStroke.setLevelImmediate(hoveredLevel);
        glowChannels.innerFill.setLevelImmediate(hoveredLevel);
        glowChannels.text.setLevelImmediate(hoveredLevel);
        this.labels.set(icon.key, {
            iconKey: icon.key,
            semanticId: icon.semanticId,
            label: icon.label,
            iconVisual: icon.visual,
            root,
            basePosition,
            expandedDockDelta,
            opacityBindings,
            glowChannels,
            releaseDepth,
            opacity: 0,
            targetOpacity: 0,
        });
        if (this.pendingIconKey === icon.key && nowMs() - this.pendingStartedAt >= LABEL_DWELL_MS) {
            this.activeIconKey = icon.key;
            const label = this.labels.get(icon.key);
            if (label)
                label.targetOpacity = 1;
        }
        this.requestFiniteFrameWork(`projects-dock-label-ready:${icon.semanticId}`);
    }
}
export default XRProjectDockLabelPresenter;
