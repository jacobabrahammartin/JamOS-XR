import * as THREE from 'three';
import { attachXRInteractionTarget, batchXRInteractionTargetMutation, detachXRInteractionTarget, notifyXRInteractionTargetStateChanged, } from '../../XRInteractionTargets.js';
import { getSharedXRInvisibleInteractionMaterial } from '../assets/JamOSXRBakedUILuminanceAuthority.js';
import { XRRowScrollStateMachine } from './XRRowScrollStateMachine.js';
const DEFAULT_GROUP_ID = 'settings-accessibility-row-scroll';
const ROW_PROXY_PRIORITY = 520;
const VIEWPORT_PROXY_PRIORITY = 130;
const ROW_HIGHLIGHT_SCALAR = 1.32;
const ROW_HIGHLIGHT_ADD = 0.055;
const ROW_INDEX_PATTERN = /__Row(\d{2})_/;
const VIEWPORT_MASK_AUTHORITY_NAME_FRAGMENTS = [
    '__PanelFrame__SegmentedRowsPanel_ROOT__InnerBlueRim_1',
    'SegmentedRowsPanel_ROOT__InnerBlueRim',
    'InnerBlueRim_1',
    'InnerBlueRim',
    'ViewportClipBounds',
];
const VIEWPORT_MASK_EPSILON = 0.0005;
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
function collectMeshes(root) {
    if (!root)
        return [];
    const meshes = [];
    root.traverse((node) => {
        const mesh = node;
        if (mesh.isMesh)
            meshes.push(mesh);
    });
    return meshes;
}
function cloneObjectWithMaterialInstances(source, name) {
    const clone = source.clone(true);
    clone.name = name;
    clone.traverse((node) => {
        const mesh = node;
        if (!mesh.isMesh)
            return;
        if (Array.isArray(mesh.material))
            mesh.material = mesh.material.map((material) => material.clone());
        else if (mesh.material)
            mesh.material = mesh.material.clone();
        mesh.userData.jamosXRAuthoredScrollClone = true;
        mesh.userData.jamosXRInputActive = false;
        mesh.userData.ignoreXRRaycast = true;
    });
    return clone;
}
function copyWorldTransformIntoParentSpace(source, clone, parent) {
    source.updateWorldMatrix(true, false);
    parent.updateWorldMatrix(true, false);
    const localMatrix = new THREE.Matrix4().multiplyMatrices(new THREE.Matrix4().copy(parent.matrixWorld).invert(), source.matrixWorld);
    localMatrix.decompose(clone.position, clone.quaternion, clone.scale);
}
function makeMaterialSlots(root) {
    const slots = [];
    for (const mesh of collectMeshes(root)) {
        const material = mesh.material;
        const materials = Array.isArray(material) ? material : [material];
        for (let i = 0; i < materials.length; i++) {
            const entry = materials[i];
            slots.push({ mesh, materialIndex: i, baseColor: entry?.color?.clone?.() ?? null });
        }
    }
    return slots;
}
function materialAt(slot) {
    const material = slot.mesh.material;
    if (Array.isArray(material))
        return material[slot.materialIndex] ?? null;
    return slot.materialIndex === 0 ? material : null;
}
function setHighlight(slots, highlighted) {
    for (const slot of slots) {
        const material = materialAt(slot);
        if (!material?.color || !slot.baseColor)
            continue;
        if (highlighted) {
            material.color.copy(slot.baseColor).multiplyScalar(ROW_HIGHLIGHT_SCALAR);
            material.color.r = Math.min(1, material.color.r + ROW_HIGHLIGHT_ADD);
            material.color.g = Math.min(1, material.color.g + ROW_HIGHLIGHT_ADD);
            material.color.b = Math.min(1, material.color.b + ROW_HIGHLIGHT_ADD);
        }
        else {
            material.color.copy(slot.baseColor);
        }
        material.needsUpdate = true;
    }
}
function cloneMaterialsOnRowPanel(mesh) {
    if (!mesh)
        return;
    if (Array.isArray(mesh.material))
        mesh.material = mesh.material.map((material) => material.clone());
    else if (mesh.material)
        mesh.material = mesh.material.clone();
}
function parseRowIndexFromName(name) {
    const match = name.match(ROW_INDEX_PATTERN);
    if (!match)
        return null;
    const index = Number.parseInt(match[1] ?? '', 10);
    return Number.isFinite(index) ? index - 1 : null;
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
        // The row panel and control use their authored materials only. The sole
        // additive geometry allowed here is a character-shaped halo around the
        // authored 3D label text; no broad helper panel, contour, front plane, or
        // body shell may be created.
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
function markAuthoredRowGlowRoles(root, rowPanel) {
    root.traverse((node) => {
        const name = String(node.name || '');
        if (node === rowPanel || /__(Toggle|Slider)(?:__|$)/i.test(name)) {
            node.userData.jamosXRHoverGlowRole = 'body';
            return;
        }
        if (/__LabelText(?:__|$)/i.test(name) || /__Letter_/i.test(name)) {
            node.userData.jamosXRHoverGlowRole = 'text';
        }
    });
    root.userData.jamosXRHoverGlowOwnership = 'authored-row-surface-text-and-control-only';
    root.userData.jamosXRHoverGlowHelperPanelsAllowed = false;
}
function resolveSourceId(controller) {
    return String(controller.id ?? `${controller.handedness ?? 'controller'}:${controller.index ?? 'none'}`);
}
function findViewportMaskAuthority(panelRoot, clipBounds) {
    for (const fragment of VIEWPORT_MASK_AUTHORITY_NAME_FRAGMENTS) {
        let match = null;
        panelRoot.traverse((node) => {
            if (!match && String(node.name).includes(fragment))
                match = node;
        });
        if (match)
            return match;
    }
    return clipBounds;
}
export class JamOSXRAuthoredRowScrollPanel {
    kind;
    centeringRoot;
    panelRoot;
    viewportRoot;
    rowContentRoot;
    clipBounds;
    controls;
    primitiveProxyGroup;
    registerTargetsOnlyWhenActive;
    onRowActivate;
    onHoverChange;
    onSurfaceHoverChange;
    stateMachine;
    authoredRows = [];
    blankRows = [];
    dividerRails = [];
    rowProxies = [];
    controlProxies = new Map();
    targetIds = new Set();
    hoveredLogicalRowsBySource = new Map();
    proxies = [];
    targetRegistrations = [];
    hiddenOriginalDividerRails = [];
    viewportProxy;
    viewportMaskAuthority;
    viewportMaskBounds = new THREE.Box3();
    viewportMaskSize = new THREE.Vector3();
    viewportMaskCenter = new THREE.Vector3();
    rowPanelBoundsSize = new THREE.Vector3(0.5, 0.08, 0.02);
    rowPanelBaseCenter = new THREE.Vector3();
    clipMinMax = { minX: -Infinity, maxX: Infinity, minY: -Infinity, maxY: Infinity };
    rowPitch = 0.1;
    rowTopY = 0;
    lastRenderState = null;
    active = false;
    targetsAttached = false;
    disposed = false;
    constructor(options) {
        this.kind = options.kind;
        this.centeringRoot = options.centeringRoot;
        this.panelRoot = options.panelRoot;
        this.viewportRoot = options.viewportRoot;
        this.rowContentRoot = options.rowContentRoot;
        this.clipBounds = options.clipBounds;
        this.viewportMaskAuthority = findViewportMaskAuthority(options.panelRoot, options.clipBounds);
        this.controls = options.controls;
        this.primitiveProxyGroup = options.primitiveProxyGroup ?? DEFAULT_GROUP_ID;
        this.registerTargetsOnlyWhenActive = options.registerTargetsOnlyWhenActive ?? false;
        this.onRowActivate = options.onRowActivate ?? (() => { });
        this.onHoverChange = options.onHoverChange ?? (() => { });
        this.onSurfaceHoverChange = options.onSurfaceHoverChange ?? (() => { });
        this.stateMachine = new XRRowScrollStateMachine({
            mode: options.mode,
            rowCount: options.rowCount,
            visibleRows: options.visibleRows,
            bufferRowsBefore: options.bufferRowsBefore ?? 1,
            bufferRowsAfter: options.bufferRowsAfter ?? 1,
        });
        this.panelRoot.userData.jamosXRAuthoredRowScrollAuthority = 'JamOSXRAuthoredRowScrollPanel';
        this.viewportRoot.userData.jamosXRScrollViewportAuthority = this.viewportRoot.userData.jamosXRScrollViewportAuthority ?? 'authored-scroll-ready-viewport';
        this.rowContentRoot.userData.jamosXRScrollContentAuthority = 'authored-row-content-choreography-track';
        this.clipBounds.userData.jamosXRViewportClipBoundsAuthority = 'authored-clip-bounds-row-scroll-mask';
        this.viewportMaskAuthority.userData.jamosXRViewportMaskAuthority = 'authored-scroll-support-mesh-bounds';
        this.discoverAuthoredRows();
        this.captureClipBounds();
        this.createBlankRowPanelPool();
        this.createDividerRailPool();
        this.createRowProxyPool();
        this.viewportProxy = this.createViewportProxy(options.panelHitbox);
        if (!this.registerTargetsOnlyWhenActive)
            this.attachTargets();
        this.syncVisuals(performance.now(), true);
    }
    getProxies() {
        return this.proxies.slice();
    }
    registerExternalHoverTargetId(targetId) {
        if (targetId)
            this.targetIds.add(targetId);
    }
    registerControlProxy(registration) {
        const logicalIndex = this.controls.findIndex((control) => control.id === registration.controlId);
        this.controlProxies.set(registration.controlId, { ...registration, logicalIndex, currentVisible: true });
        this.registerExternalHoverTargetId(registration.targetId);
        registration.proxy.userData.jamosXRScrollLinkedRowIndex = logicalIndex;
        registration.proxy.userData.jamosXRPrimitiveProxyGroup = this.primitiveProxyGroup;
        this.syncVisuals(performance.now(), true);
    }
    setControlHover(controlId, hovered, context) {
        const control = this.controlProxies.get(controlId);
        this.setLogicalHover(control?.logicalIndex ?? null, hovered, context);
    }
    setActive(active, reason = 'set-active') {
        if (this.disposed)
            return;
        if (active && this.registerTargetsOnlyWhenActive)
            this.attachTargets();
        this.active = active;
        for (const proxy of this.proxies) {
            proxy.userData.jamosXRInputActive = active && proxy.userData.jamosXRScrollClipVisible !== false;
            proxy.userData.ignoreXRRaycast = !active || proxy.userData.jamosXRScrollClipVisible === false;
            if (!active)
                proxy.visible = false;
            notifyXRInteractionTargetStateChanged(proxy, `row-scroll-${reason}`);
        }
        if (!active) {
            this.onSurfaceHoverChange(false, undefined);
            for (const [sourceId, logical] of Array.from(this.hoveredLogicalRowsBySource.entries())) {
                this.hoveredLogicalRowsBySource.delete(sourceId);
                this.onHoverChange(logical, false, undefined);
            }
            this.applyHighlights();
            if (this.registerTargetsOnlyWhenActive)
                this.detachTargets();
        }
        else {
            this.syncVisuals(performance.now(), true);
        }
    }
    claimDirectionalInput(controllers, nowMs) {
        if (!this.active || this.disposed)
            return { kind: 'passed', reason: 'inactive' };
        this.syncVisuals(nowMs, false);
        for (const controller of controllers ?? []) {
            if (!controller?.connected)
                continue;
            const targetId = controller.lastTargetId ?? null;
            if (!targetId || !this.targetIds.has(targetId))
                continue;
            const rawY = Number(controller.rawThumbstickY);
            const axisY = Number.isFinite(rawY) && Math.abs(rawY) > 0.0001
                ? rawY
                : Number(controller.thumbstickY) || 0;
            const result = this.stateMachine.applyAxis(resolveSourceId(controller), axisY, nowMs);
            this.syncVisuals(nowMs, result.kind !== 'passed');
            if (result.kind !== 'passed')
                return result;
        }
        return { kind: 'passed', reason: 'no-hovered-controller-axis' };
    }
    update(nowMs) {
        if (!this.active || this.disposed)
            return;
        const wasAnimating = this.stateMachine.hasActiveFrameWork();
        this.stateMachine.update(nowMs);
        if (wasAnimating || this.stateMachine.hasActiveFrameWork())
            this.syncVisuals(nowMs, false);
    }
    hasActiveFrameWork() {
        return this.active && this.stateMachine.hasActiveFrameWork();
    }
    getDiagnostics(nowMs = performance.now()) {
        return {
            kind: this.kind,
            active: this.active,
            targetsAttached: this.targetsAttached,
            registerTargetsOnlyWhenActive: this.registerTargetsOnlyWhenActive,
            primitiveProxyGroup: this.primitiveProxyGroup,
            authoredRows: this.authoredRows.length,
            blankRowPanels: this.blankRows.length,
            dividerRails: this.dividerRails.length,
            rowProxies: this.rowProxies.length,
            targetIds: this.targetIds.size,
            hoveredSources: this.hoveredLogicalRowsBySource.size,
            rowPitch: this.rowPitch,
            rowTopY: this.rowTopY,
            viewportMaskAuthority: this.viewportMaskAuthority.name,
            clipMinX: this.clipMinMax.minX,
            clipMaxX: this.clipMinMax.maxX,
            clipMinY: this.clipMinMax.minY,
            clipMaxY: this.clipMinMax.maxY,
            state: this.stateMachine.getDiagnostics(nowMs),
        };
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.setActive(false, 'dispose');
        this.detachTargets();
        for (const proxy of this.proxies) {
            proxy.geometry.dispose();
            proxy.parent?.remove(proxy);
        }
        for (const blank of this.blankRows)
            blank.mesh.parent?.remove(blank.mesh);
        for (const rail of this.dividerRails)
            rail.mesh.parent?.remove(rail.mesh);
        for (const original of this.hiddenOriginalDividerRails)
            original.visible = true;
        this.proxies.length = 0;
        this.blankRows.length = 0;
        this.dividerRails.length = 0;
        this.rowProxies.length = 0;
        this.targetIds.clear();
    }
    discoverAuthoredRows() {
        const rows = [];
        for (const child of this.rowContentRoot.children) {
            const logicalIndex = parseRowIndexFromName(child.name);
            if (logicalIndex == null)
                continue;
            let rowPanel = null;
            child.traverse((node) => {
                const mesh = node;
                if (!rowPanel && mesh.isMesh && String(mesh.name).endsWith('__RowPanel'))
                    rowPanel = mesh;
            });
            cloneMaterialsOnRowPanel(rowPanel);
            const bounds = getBoundsRelativeTo(rowPanel ?? child, this.centeringRoot);
            const center = bounds?.getCenter(new THREE.Vector3()) ?? child.position.clone();
            const size = bounds?.getSize(new THREE.Vector3()) ?? this.rowPanelBoundsSize.clone();
            markAuthoredRowGlowRoles(child, rowPanel);
            rows.push({
                logicalIndex,
                root: child,
                rowPanel,
                baseRootY: child.position.y,
                basePanelCenter: center,
                currentVisible: child.visible,
                highlighted: false,
                materialSlots: makeMaterialSlots(rowPanel),
            });
            if (size.x > this.rowPanelBoundsSize.x)
                this.rowPanelBoundsSize.x = size.x;
            if (size.y > this.rowPanelBoundsSize.y)
                this.rowPanelBoundsSize.y = size.y;
            if (size.z > this.rowPanelBoundsSize.z)
                this.rowPanelBoundsSize.z = size.z;
        }
        rows.sort((a, b) => a.logicalIndex - b.logicalIndex);
        this.authoredRows.push(...rows);
        if (rows.length > 0) {
            const sortedByY = rows.slice().sort((a, b) => b.basePanelCenter.y - a.basePanelCenter.y);
            this.rowTopY = sortedByY[0]?.basePanelCenter.y ?? 0;
            this.rowPanelBaseCenter.copy(sortedByY[0]?.basePanelCenter ?? new THREE.Vector3());
            if (sortedByY.length > 1) {
                const gaps = [];
                for (let i = 1; i < sortedByY.length; i++)
                    gaps.push(Math.abs(sortedByY[i - 1].basePanelCenter.y - sortedByY[i].basePanelCenter.y));
                gaps.sort((a, b) => a - b);
                this.rowPitch = Math.max(0.0001, gaps[Math.floor(gaps.length / 2)] ?? this.rowPanelBoundsSize.y);
            }
            else {
                this.rowPitch = Math.max(0.0001, this.rowPanelBoundsSize.y * 1.12);
            }
        }
    }
    captureClipBounds() {
        const bounds = getBoundsRelativeTo(this.viewportMaskAuthority, this.centeringRoot)
            ?? getBoundsRelativeTo(this.clipBounds, this.centeringRoot);
        if (!bounds) {
            this.clipMinMax.minX = this.rowPanelBaseCenter.x - (this.rowPanelBoundsSize.x * 0.5);
            this.clipMinMax.maxX = this.rowPanelBaseCenter.x + (this.rowPanelBoundsSize.x * 0.5);
            this.clipMinMax.minY = this.rowTopY - (this.rowPitch * 7.5);
            this.clipMinMax.maxY = this.rowTopY + (this.rowPitch * 0.5);
            this.viewportMaskBounds.min.set(this.clipMinMax.minX, this.clipMinMax.minY, -Infinity);
            this.viewportMaskBounds.max.set(this.clipMinMax.maxX, this.clipMinMax.maxY, Infinity);
            this.viewportMaskSize.set(this.rowPanelBoundsSize.x, this.rowPitch * 7, Infinity);
            this.viewportMaskCenter.set(this.rowPanelBaseCenter.x, (this.clipMinMax.minY + this.clipMinMax.maxY) * 0.5, this.rowPanelBaseCenter.z);
            return;
        }
        this.viewportMaskBounds.copy(bounds);
        this.viewportMaskBounds.getSize(this.viewportMaskSize);
        this.viewportMaskBounds.getCenter(this.viewportMaskCenter);
        this.clipMinMax.minX = bounds.min.x;
        this.clipMinMax.maxX = bounds.max.x;
        this.clipMinMax.minY = bounds.min.y;
        this.clipMinMax.maxY = bounds.max.y;
    }
    createBlankRowPanelPool() {
        const sourcePanel = this.authoredRows.find((row) => row.rowPanel)?.rowPanel ?? null;
        if (!sourcePanel)
            return;
        const count = Math.max(2, this.stateMachine.getRenderState(performance.now()).visibleRows + 2);
        for (let i = 0; i < count; i++) {
            const clone = cloneObjectWithMaterialInstances(sourcePanel, `Clone__RowPanel_${this.kind}_${i + 1}`);
            this.centeringRoot.add(clone);
            copyWorldTransformIntoParentSpace(sourcePanel, clone, this.centeringRoot);
            const sourceBounds = getBoundsRelativeTo(sourcePanel, this.centeringRoot);
            const sourceCenter = sourceBounds?.getCenter(new THREE.Vector3()) ?? this.rowPanelBaseCenter.clone();
            this.blankRows.push({
                logicalIndex: null,
                mesh: clone,
                baseCenter: sourceCenter.clone(),
                basePosition: clone.position.clone(),
                currentVisible: false,
                highlighted: false,
                materialSlots: makeMaterialSlots(clone),
            });
            clone.visible = false;
        }
    }
    createDividerRailPool() {
        const originals = [];
        this.panelRoot.traverse((node) => {
            if (String(node.name).includes('__DividerRowRail_'))
                originals.push(node);
        });
        for (const node of originals) {
            node.visible = false;
            this.hiddenOriginalDividerRails.push(node);
        }
        const source = originals[0] ?? null;
        if (!source)
            return;
        const count = Math.max(1, this.stateMachine.getRenderState(performance.now()).visibleRows + 2);
        const sourceBounds = getBoundsRelativeTo(source, this.centeringRoot);
        const sourceCenter = sourceBounds?.getCenter(new THREE.Vector3()) ?? this.rowPanelBaseCenter.clone();
        for (let i = 0; i < count; i++) {
            const clone = cloneObjectWithMaterialInstances(source, `Clone__DividerRowRail_${this.kind}_${i + 1}`);
            this.centeringRoot.add(clone);
            copyWorldTransformIntoParentSpace(source, clone, this.centeringRoot);
            clone.visible = false;
            this.dividerRails.push({
                logicalBoundary: null,
                mesh: clone,
                baseCenter: sourceCenter.clone(),
                basePosition: clone.position.clone(),
                currentVisible: false,
            });
        }
    }
    createRowProxyPool() {
        const renderState = this.stateMachine.getRenderState(performance.now());
        const physicalCount = renderState.visibleRows + renderState.bufferRowsBefore + renderState.bufferRowsAfter;
        const size = this.rowPanelBoundsSize.clone();
        size.x = Math.max(0.02, size.x);
        size.y = Math.max(0.02, Math.min(this.rowPitch * 0.92, size.y * 1.08));
        size.z = Math.max(0.02, size.z * 2.0);
        for (let i = 0; i < physicalCount; i++) {
            const proxy = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), getSharedXRInvisibleInteractionMaterial());
            const targetId = `xr-${this.kind}-row-scroll-slot-${i}`;
            proxy.name = `XRRowScrollPrimitiveProxy_${this.kind}_${i}`;
            proxy.visible = false;
            proxy.userData.jamosXRHitProxy = true;
            proxy.userData.jamosXRPrimitiveProxy = true;
            proxy.userData.jamosXRPrimitiveProxyGroup = this.primitiveProxyGroup;
            proxy.userData.jamosXRSemanticRole = 'xr-settings-accessibility-row-scroll-row';
            proxy.userData.jamosXRInteractionPriority = ROW_PROXY_PRIORITY;
            proxy.userData.jamosXRVisualOwner = 'JamOSXRAuthoredRowScrollPanel';
            proxy.userData.jamosXRModeScaleRoot = this.centeringRoot.parent?.name ?? 'XRSettingsAccessibilityModeScaleRoot';
            proxy.userData.jamosXRScaleInheritanceAuthority = 'centering-root-descendant-of-mode-scale-root';
            proxy.userData.jamosXRInputActive = false;
            proxy.userData.ignoreXRRaycast = true;
            proxy.userData.jamosXRScrollClipVisible = false;
            this.centeringRoot.add(proxy);
            this.proxies.push(proxy);
            this.targetIds.add(targetId);
            const target = {
                id: targetId,
                kind: 'xr-settings-accessibility-row-scroll-row',
                object: proxy,
                // The explicit proxy root prevents the central glow system from
                // inferring centeringRoot as a panel-wide visual actor before a real
                // authored row is bound below.
                root: proxy,
                layer: 'XR_UI_TARGETS',
                priority: ROW_PROXY_PRIORITY,
                acceptedModalities: ['controller'],
                acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
                hoverTarget: { id: targetId, type: 'row', source: proxy.name },
                hoverVisual: createNoVisualHoverDescriptor(proxy, `xr-settings-row-proxy-dormant:${this.kind}:${i}`),
                activate: (context) => {
                    const logicalIndex = Number(proxy.userData.jamosXRScrollLogicalRowIndex);
                    if (Number.isFinite(logicalIndex))
                        this.onRowActivate(logicalIndex, context);
                },
                onHoverChange: (hovered, context) => {
                    proxy.userData.jamosXRHovered = !!hovered;
                    const logicalIndex = Number(proxy.userData.jamosXRScrollLogicalRowIndex);
                    this.setLogicalHover(Number.isFinite(logicalIndex) ? logicalIndex : null, hovered, context);
                },
                onPressChange: (pressed) => { proxy.userData.jamosXRPressed = !!pressed; },
                handRayScroll: {
                    axis: 'y',
                    root: this.centeringRoot,
                    stepMeters: Math.max(0.025, this.rowPitch * 0.55),
                    step: (direction, context) => {
                        const nowMs = Number(context?.timestamp) || performance.now();
                        const moved = this.stateMachine.step(direction, nowMs);
                        if (moved)
                            this.syncVisuals(nowMs, true);
                        return moved;
                    },
                },
                getRaycastObjects: () => proxy.visible && !proxy.userData.ignoreXRRaycast ? [proxy] : [],
            };
            this.rowProxies.push({ slotIndex: i, logicalIndex: null, proxy, target, currentVisible: false });
            this.registerTarget(proxy, target);
        }
    }
    createViewportProxy(panelHitbox) {
        const bounds = getBoundsRelativeTo(this.viewportMaskAuthority, this.centeringRoot)
            ?? getBoundsRelativeTo(this.clipBounds, this.centeringRoot)
            ?? getBoundsRelativeTo(panelHitbox, this.centeringRoot);
        if (!bounds)
            return null;
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        size.z = Math.max(0.025, size.z * 1.5);
        const proxy = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), getSharedXRInvisibleInteractionMaterial());
        const targetId = `xr-${this.kind}-row-scroll-viewport`;
        proxy.name = `XRRowScrollViewportPrimitiveProxy_${this.kind}`;
        proxy.position.copy(center);
        proxy.visible = false;
        proxy.userData.jamosXRHitProxy = true;
        proxy.userData.jamosXRPrimitiveProxy = true;
        proxy.userData.jamosXRPrimitiveProxyGroup = this.primitiveProxyGroup;
        proxy.userData.jamosXRSemanticRole = 'xr-settings-accessibility-row-scroll-viewport';
        proxy.userData.jamosXRInteractionPriority = VIEWPORT_PROXY_PRIORITY;
        proxy.userData.jamosXRVisualOwner = 'JamOSXRAuthoredRowScrollPanel';
        proxy.userData.jamosXRModeScaleRoot = this.centeringRoot.parent?.name ?? 'XRSettingsAccessibilityModeScaleRoot';
        proxy.userData.jamosXRScaleInheritanceAuthority = 'centering-root-descendant-of-mode-scale-root';
        proxy.userData.jamosXRInputActive = false;
        proxy.userData.ignoreXRRaycast = true;
        proxy.userData.jamosXRScrollClipVisible = true;
        this.centeringRoot.add(proxy);
        this.proxies.push(proxy);
        this.targetIds.add(targetId);
        this.registerTarget(proxy, {
            id: targetId,
            kind: 'xr-settings-accessibility-row-scroll-viewport',
            object: proxy,
            root: proxy,
            layer: 'XR_UI_TARGETS',
            priority: VIEWPORT_PROXY_PRIORITY,
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: ['ray-hover'],
            hoverTarget: { id: targetId, type: 'scroll-viewport', source: this.clipBounds.name },
            hoverVisual: createNoVisualHoverDescriptor(proxy, `xr-settings-scroll-viewport-no-visual:${this.kind}`),
            onHoverChange: (hovered, context) => {
                proxy.userData.jamosXRHovered = !!hovered;
                this.onSurfaceHoverChange(!!hovered, context);
                this.setLogicalHover(null, hovered, context);
            },
            handRayScroll: {
                axis: 'y',
                root: this.centeringRoot,
                stepMeters: Math.max(0.025, this.rowPitch * 0.55),
                step: (direction, context) => {
                    const nowMs = Number(context?.timestamp) || performance.now();
                    const moved = this.stateMachine.step(direction, nowMs);
                    if (moved)
                        this.syncVisuals(nowMs, true);
                    return moved;
                },
            },
            getRaycastObjects: () => proxy.visible && !proxy.userData.ignoreXRRaycast ? [proxy] : [],
        });
        return proxy;
    }
    registerTarget(object, target) {
        this.targetRegistrations.push({ object, target });
        if (!this.registerTargetsOnlyWhenActive || this.active) {
            attachXRInteractionTarget(object, target);
            this.targetsAttached = true;
        }
    }
    attachTargets() {
        if (this.targetsAttached || this.disposed)
            return;
        batchXRInteractionTargetMutation(`xr-row-scroll-${this.kind}-target-attach`, () => {
            for (const registration of this.targetRegistrations) {
                attachXRInteractionTarget(registration.object, registration.target);
            }
        });
        this.targetsAttached = true;
    }
    detachTargets() {
        if (!this.targetsAttached)
            return;
        batchXRInteractionTargetMutation(`xr-row-scroll-${this.kind}-target-detach`, () => {
            for (const registration of this.targetRegistrations) {
                detachXRInteractionTarget(registration.object);
            }
        });
        this.targetsAttached = false;
    }
    syncVisuals(nowMs, force) {
        const renderState = this.stateMachine.getRenderState(nowMs);
        this.lastRenderState = renderState;
        this.syncAuthoredRows(renderState, force);
        this.syncBlankRows(renderState, force);
        this.syncDividerRails(renderState, force);
        this.syncRowProxies(renderState, force);
        this.syncControlProxies(force);
        this.applyHighlights();
        this.rowContentRoot.userData.jamosXRScrollOffsetY = renderState.continuousOffsetRows * this.rowPitch;
        this.rowContentRoot.userData.jamosXRScrollRangeY = renderState.maxFirstVisibleRow * this.rowPitch;
        this.rowContentRoot.userData.jamosXRScrollMode = renderState.mode;
        this.rowContentRoot.userData.jamosXRScrollRowCount = renderState.rowCount;
        this.rowContentRoot.userData.jamosXRScrollVisibleRows = renderState.visibleRows;
    }
    syncAuthoredRows(renderState, force) {
        for (const row of this.authoredRows) {
            const slot = this.slotForLogicalIndex(row.logicalIndex, renderState);
            const y = this.yForSlot(slot);
            row.root.position.y = row.baseRootY + (y - row.basePanelCenter.y);
            const visible = this.isRowSlotVisible(slot, renderState)
                && this.isFiniteLogicalIndexVisible(row.logicalIndex, renderState)
                && this.isObjectWithinViewportMask(row.rowPanel ?? row.root);
            row.root.userData.jamosXRScrollClipVisible = visible;
            if (force || row.currentVisible !== visible) {
                row.currentVisible = visible;
                row.root.visible = visible;
            }
        }
    }
    syncBlankRows(renderState, force) {
        const blankLogicalRows = this.collectVisibleBlankLogicalRows(renderState);
        for (let i = 0; i < this.blankRows.length; i++) {
            const blank = this.blankRows[i];
            const logicalIndex = blankLogicalRows[i] ?? null;
            blank.logicalIndex = logicalIndex;
            let visible = logicalIndex != null;
            if (logicalIndex != null) {
                const slot = this.slotForLogicalIndex(logicalIndex, renderState);
                const y = this.yForSlot(slot);
                blank.mesh.position.copy(blank.basePosition);
                blank.mesh.position.y = blank.basePosition.y + (y - blank.baseCenter.y);
                visible = visible && this.isObjectWithinViewportMask(blank.mesh);
            }
            blank.mesh.userData.jamosXRScrollClipVisible = visible;
            if (force || blank.currentVisible !== visible) {
                blank.currentVisible = visible;
                blank.mesh.visible = visible;
            }
        }
    }
    syncDividerRails(renderState, force) {
        const firstBoundary = Math.floor(renderState.continuousOffsetRows) - renderState.bufferRowsBefore;
        for (let i = 0; i < this.dividerRails.length; i++) {
            const boundary = firstBoundary + i;
            const rail = this.dividerRails[i];
            rail.logicalBoundary = boundary;
            let visible = this.isBoundaryVisible(boundary, renderState);
            const slotA = this.slotForLogicalIndex(boundary, renderState);
            const slotB = this.slotForLogicalIndex(boundary + 1, renderState);
            const y = (this.yForSlot(slotA) + this.yForSlot(slotB)) * 0.5;
            rail.mesh.position.copy(rail.basePosition);
            rail.mesh.position.y = rail.basePosition.y + (y - rail.baseCenter.y);
            visible = visible && this.isObjectWithinViewportMask(rail.mesh);
            rail.mesh.userData.jamosXRScrollClipVisible = visible;
            if (force || rail.currentVisible !== visible) {
                rail.currentVisible = visible;
                rail.mesh.visible = visible;
            }
        }
    }
    syncRowProxies(renderState, force) {
        const firstLogical = Math.floor(renderState.continuousOffsetRows) - renderState.bufferRowsBefore;
        for (let i = 0; i < this.rowProxies.length; i++) {
            const record = this.rowProxies[i];
            const logicalIndex = firstLogical + i;
            const slot = this.slotForLogicalIndex(logicalIndex, renderState);
            record.proxy.position.copy(this.rowPanelBaseCenter);
            record.proxy.position.y = this.yForSlot(slot);
            const visible = this.isRowSlotVisible(slot, renderState)
                && this.isFiniteLogicalIndexVisible(logicalIndex, renderState)
                && this.isObjectWithinViewportMask(record.proxy);
            const nextLogicalIndex = visible ? this.normalizeLogicalIndex(logicalIndex, renderState) : null;
            if (record.logicalIndex !== nextLogicalIndex) {
                record.logicalIndex = nextLogicalIndex;
                const authoredRow = nextLogicalIndex == null
                    ? null
                    : this.authoredRows.find((row) => row.logicalIndex === nextLogicalIndex) ?? null;
                record.target.root = authoredRow?.root ?? record.proxy;
                record.target.hoverVisual = authoredRow
                    ? createAuthoredRowHoverDescriptor(this.kind, nextLogicalIndex, authoredRow.root)
                    : createNoVisualHoverDescriptor(record.proxy, `xr-settings-row-proxy-unbound:${this.kind}:${record.slotIndex}`);
                record.proxy.userData.jamosXRHoverVisualRootName = authoredRow?.root.name ?? null;
                record.proxy.userData.jamosXRHoverGlowHelperPanelsAllowed = false;
            }
            record.proxy.userData.jamosXRScrollLogicalRowIndex = record.logicalIndex;
            record.proxy.userData.jamosXRScrollSlotIndex = record.slotIndex;
            record.proxy.userData.jamosXRScrollClipVisible = visible;
            if (force || record.currentVisible !== visible) {
                record.currentVisible = visible;
                record.proxy.visible = visible;
                record.proxy.userData.jamosXRInputActive = this.active && visible;
                record.proxy.userData.ignoreXRRaycast = !this.active || !visible;
                notifyXRInteractionTargetStateChanged(record.proxy, 'row-scroll-proxy-clip-state');
            }
        }
        if (this.viewportProxy) {
            const visible = this.active;
            this.viewportProxy.visible = visible;
            this.viewportProxy.userData.jamosXRInputActive = visible;
            this.viewportProxy.userData.ignoreXRRaycast = !visible;
            if (force)
                notifyXRInteractionTargetStateChanged(this.viewportProxy, 'row-scroll-viewport-state');
        }
    }
    syncControlProxies(force) {
        for (const record of this.controlProxies.values()) {
            if (!record.authoredNode.parent)
                continue;
            const bounds = getBoundsRelativeTo(record.authoredNode, this.centeringRoot);
            const visible = !!bounds
                && record.logicalIndex != null
                && this.isLogicalCurrentlyVisible(record.logicalIndex)
                && this.isBoundsWithinViewportMask(bounds);
            record.authoredNode.userData.jamosXRScrollClipVisible = visible;
            if (bounds) {
                const center = bounds.getCenter(new THREE.Vector3());
                record.proxy.position.copy(center);
            }
            if (force || record.currentVisible !== visible) {
                record.currentVisible = visible;
                record.proxy.visible = visible;
                record.proxy.userData.jamosXRInputActive = this.active && visible;
                record.proxy.userData.ignoreXRRaycast = !this.active || !visible;
                notifyXRInteractionTargetStateChanged(record.proxy, 'row-scroll-control-proxy-clip-state');
            }
        }
    }
    collectVisibleBlankLogicalRows(renderState) {
        const rows = [];
        const authored = new Set(this.authoredRows.map((row) => row.logicalIndex));
        const first = Math.floor(renderState.continuousOffsetRows) - renderState.bufferRowsBefore;
        const last = Math.ceil(renderState.continuousOffsetRows) + renderState.visibleRows + renderState.bufferRowsAfter;
        for (let logical = first; logical <= last; logical++) {
            if (!this.isFiniteLogicalIndexVisible(logical, renderState))
                continue;
            const normalized = this.normalizeLogicalIndex(logical, renderState);
            if (authored.has(normalized))
                continue;
            const slot = this.slotForLogicalIndex(logical, renderState);
            if (this.isRowSlotVisible(slot, renderState) && this.isSlotWithinViewportMask(slot))
                rows.push(normalized);
        }
        return rows;
    }
    applyHighlights() {
        const hovered = new Set(this.hoveredLogicalRowsBySource.values());
        for (const row of this.authoredRows) {
            const highlighted = row.currentVisible && hovered.has(row.logicalIndex);
            if (row.highlighted !== highlighted) {
                row.highlighted = highlighted;
                setHighlight(row.materialSlots, highlighted);
            }
        }
        for (const blank of this.blankRows) {
            const highlighted = blank.currentVisible && blank.logicalIndex != null && hovered.has(blank.logicalIndex);
            if (blank.highlighted !== highlighted) {
                blank.highlighted = highlighted;
                setHighlight(blank.materialSlots, highlighted);
            }
        }
    }
    setLogicalHover(logicalIndex, hovered, context) {
        const sourceId = String(context?.sourceId ?? `${context?.sourceKind ?? 'controller'}:${context?.handedness ?? 'none'}:${context?.controllerIndex ?? 'none'}`);
        const prior = this.hoveredLogicalRowsBySource.get(sourceId);
        if (prior != null && (!hovered || prior !== logicalIndex)) {
            this.hoveredLogicalRowsBySource.delete(sourceId);
            this.onHoverChange(prior, false, context);
        }
        if (hovered && logicalIndex != null) {
            this.hoveredLogicalRowsBySource.set(sourceId, logicalIndex);
            this.onHoverChange(logicalIndex, true, context);
        }
        this.applyHighlights();
    }
    isLogicalCurrentlyVisible(logicalIndex) {
        const renderState = this.lastRenderState ?? this.stateMachine.getRenderState(performance.now());
        const slot = this.slotForLogicalIndex(logicalIndex, renderState);
        return this.isRowSlotVisible(slot, renderState)
            && this.isFiniteLogicalIndexVisible(logicalIndex, renderState)
            && this.isSlotWithinViewportMask(slot);
    }
    isFiniteLogicalIndexVisible(logicalIndex, renderState) {
        if (renderState.mode === 'infinite')
            return renderState.rowCount > 0;
        return logicalIndex >= 0 && logicalIndex < renderState.rowCount;
    }
    normalizeLogicalIndex(logicalIndex, renderState) {
        if (renderState.mode === 'finite' || renderState.rowCount <= 0)
            return logicalIndex;
        return ((logicalIndex % renderState.rowCount) + renderState.rowCount) % renderState.rowCount;
    }
    isRowSlotVisible(slot, _renderState) {
        return this.isSlotWithinViewportMask(slot);
    }
    isBoundaryVisible(boundary, renderState) {
        if (renderState.mode === 'finite' && (boundary < 0 || boundary >= renderState.rowCount - 1))
            return false;
        const slot = this.slotForLogicalIndex(boundary, renderState) + 0.5;
        return this.isSlotWithinViewportMask(slot);
    }
    isSlotWithinViewportMask(slot) {
        const y = this.yForSlot(slot);
        const halfRowHeight = Math.max(0.0001, Math.min(this.rowPitch * 0.5, this.rowPanelBoundsSize.y * 0.55));
        const halfRowWidth = Math.max(0.0001, this.rowPanelBoundsSize.x * 0.5);
        const x = this.rowPanelBaseCenter.x;
        return x - halfRowWidth >= this.clipMinMax.minX - VIEWPORT_MASK_EPSILON
            && x + halfRowWidth <= this.clipMinMax.maxX + VIEWPORT_MASK_EPSILON
            && y - halfRowHeight >= this.clipMinMax.minY - VIEWPORT_MASK_EPSILON
            && y + halfRowHeight <= this.clipMinMax.maxY + VIEWPORT_MASK_EPSILON;
    }
    isObjectWithinViewportMask(object) {
        const bounds = object ? getBoundsRelativeTo(object, this.centeringRoot) : null;
        return !!bounds && this.isBoundsWithinViewportMask(bounds);
    }
    isBoundsWithinViewportMask(bounds) {
        return bounds.min.x >= this.clipMinMax.minX - VIEWPORT_MASK_EPSILON
            && bounds.max.x <= this.clipMinMax.maxX + VIEWPORT_MASK_EPSILON
            && bounds.min.y >= this.clipMinMax.minY - VIEWPORT_MASK_EPSILON
            && bounds.max.y <= this.clipMinMax.maxY + VIEWPORT_MASK_EPSILON;
    }
    slotForLogicalIndex(logicalIndex, renderState) {
        return logicalIndex - renderState.continuousOffsetRows;
    }
    yForSlot(slot) {
        return this.rowTopY - (slot * this.rowPitch);
    }
}
