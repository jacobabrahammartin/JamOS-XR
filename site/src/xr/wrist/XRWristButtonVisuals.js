import * as THREE from 'three';
import {
    attachXRInteractionTarget,
    detachXRInteractionTarget,
    notifyXRInteractionTargetStateChanged,
} from '../../XRInteractionTargets.js';
import { sharedJamOSXRAssetRegistry } from '../assets/JamOSXRAssetRegistry.js';
import {
    createXRWristButtonBorderMaterial,
    createXRWristButtonInterfillMaterial,
} from './XRWristMaterials.js';
import { XR_WRIST_EVENT } from './XRWristEvents.js';

const EMPTY_OBJECTS = Object.freeze([]);
const SELECTION_ACK_DURATION_MS = 340;
const FUNCTIONAL_SURFACE_DEPTH_METERS = 0.006;
const FUNCTIONAL_SURFACE_PADDING_METERS = 0.0025;
const FUNCTIONAL_SURFACE_FRONT_CLEARANCE_METERS = 0.001;
const XR_WRIST_BUTTON_CONTENT_ROTATION_Z = Object.freeze({
    left: Math.PI,
    right: 0,
});
const CONTROL_SPECS = Object.freeze([
    Object.freeze({
        mode: 'ar',
        interfillAssetId: 'xr-wrist-ar-interfill',
        borderAssetId: 'xr-wrist-ar-border-stroke',
        color: 0x00f0ff,
        ySign: 1,
    }),
    Object.freeze({
        mode: 'vr',
        interfillAssetId: 'xr-wrist-vr-interfill',
        borderAssetId: 'xr-wrist-vr-border-stroke',
        color: 0x5298ff,
        ySign: -1,
    }),
]);

function clamp01(value) {
    return THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
}

function collectMeshes(root) {
    const meshes = [];
    root?.traverse?.((object) => {
        if (object?.isMesh)
            meshes.push(object);
    });
    return meshes;
}

function replaceMeshMaterial(root, material, renderOrder) {
    root?.traverse?.((object) => {
        if (!object?.isMesh)
            return;
        object.material = material;
        object.frustumCulled = false;
        object.renderOrder = renderOrder;
    });
}

function localBoundsFor(root) {
    root.updateWorldMatrix(true, true);
    const inverseRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const localMatrix = new THREE.Matrix4();
    const bounds = new THREE.Box3();
    const meshBox = new THREE.Box3();
    let hasBounds = false;
    root.traverse((object) => {
        if (!object?.isMesh || !object.geometry)
            return;
        object.geometry.computeBoundingBox?.();
        if (!object.geometry.boundingBox)
            return;
        object.updateWorldMatrix(true, false);
        localMatrix.multiplyMatrices(inverseRoot, object.matrixWorld);
        meshBox.copy(object.geometry.boundingBox).applyMatrix4(localMatrix);
        bounds.union(meshBox);
        hasBounds = true;
    });
    return hasBounds ? bounds : null;
}

function normalizedScaleForWidth(root, targetWidth) {
    const bounds = localBoundsFor(root);
    if (!bounds)
        return 1;
    const size = bounds.getSize(new THREE.Vector3());
    const width = Math.max(1e-6, Math.abs(size.x));
    return targetWidth / width;
}

function boundsRelativeTo(root, object) {
    root.updateWorldMatrix(true, true);
    object.updateWorldMatrix(true, true);
    const inverseRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const localMatrix = new THREE.Matrix4();
    const bounds = new THREE.Box3();
    const meshBox = new THREE.Box3();
    let hasBounds = false;
    object.traverse((mesh) => {
        if (!mesh?.isMesh || !mesh.geometry)
            return;
        mesh.geometry.computeBoundingBox?.();
        if (!mesh.geometry.boundingBox)
            return;
        mesh.updateWorldMatrix(true, false);
        localMatrix.multiplyMatrices(inverseRoot, mesh.matrixWorld);
        meshBox.copy(mesh.geometry.boundingBox).applyMatrix4(localMatrix);
        bounds.union(meshBox);
        hasBounds = true;
    });
    return hasBounds ? bounds : null;
}

function createFunctionalSurface(mode) {
    const material = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        colorWrite: false,
        depthWrite: false,
        depthTest: false,
        stencilWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
    mesh.name = `XRWrist_${String(mode).toUpperCase()}_FunctionalSurface`;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.userData = {
        ...(mesh.userData ?? {}),
        jamosXRInputOnlyHitTarget: true,
        jamosXRNoRenderedPixels: true,
        jamosXRHitProxy: true,
        nonVisualInteractionProxy: true,
        jamosXRWristFunctionalSurface: true,
        jamosXRWristMode: mode,
        jamosXRInputActive: false,
        ignoreXRRaycast: true,
    };
    return mesh;
}

function hierarchyVisible(object) {
    let cursor = object;
    while (cursor) {
        if (cursor.visible === false)
            return false;
        cursor = cursor.parent;
    }
    return true;
}

function writeVisualUniforms(record, { interfillProgress, borderProgress, ready }) {
    record.interfillMaterial.uniforms.uProgress.value = clamp01(interfillProgress);
    record.borderMaterial.uniforms.uProgress.value = clamp01(borderProgress);
    const readyValue = ready ? 1 : 0;
    record.interfillMaterial.uniforms.uReady.value = readyValue;
    record.borderMaterial.uniforms.uReady.value = readyValue;
}

export class XRWristButtonVisuals {
    constructor({ mount, geometryAuthority, eventChannel }) {
        this.mount = mount;
        this.geometryAuthority = geometryAuthority;
        this.eventChannel = eventChannel;
        this.root = new THREE.Group();
        this.root.name = 'XRWristEastCardinalARVRControls';
        this.root.visible = false;
        this.root.userData.jamosXRWristControlCarrier = 'east-cardinal-generated-glass-pill';
        this.mount.add(this.root);
        this.records = new Map();
        this.availability = 'locked';
        this.currentMode = null;
        this.boundHandedness = null;
        this.hostAvailable = false;
        this.activeSelectionRecords = new Set();
        this.loadRevision = 0;
        this.snapshot = this.geometryAuthority.getSnapshot();
        this.unsubscribeGeometry = this.geometryAuthority.subscribe((snapshot) => {
            this.snapshot = snapshot;
            this.layout();
        });
    }

    async prepare() {
        if (this.records.size === CONTROL_SPECS.length)
            return true;
        const revision = ++this.loadRevision;
        await Promise.all(CONTROL_SPECS.flatMap((spec) => [
            sharedJamOSXRAssetRegistry.ensure(spec.interfillAssetId),
            sharedJamOSXRAssetRegistry.ensure(spec.borderAssetId),
        ]));
        if (revision !== this.loadRevision)
            return false;
        this.clearRecords();
        for (const spec of CONTROL_SPECS) {
            const controlRoot = new THREE.Group();
            controlRoot.name = `XRWristModeControl_${spec.mode.toUpperCase()}`;
            controlRoot.userData.jamosXRWristMode = spec.mode;
            controlRoot.userData.jamosXRWristSemanticOwner = 'interfill';
            const interfill = sharedJamOSXRAssetRegistry.createInstance(spec.interfillAssetId, {
                name: `XRWrist_${spec.mode.toUpperCase()}_Interfill`,
                renderOrder: 50,
            });
            const border = sharedJamOSXRAssetRegistry.createInstance(spec.borderAssetId, {
                name: `XRWrist_${spec.mode.toUpperCase()}_BorderStroke`,
                renderOrder: 51,
            });
            if (!interfill || !border) {
                if (interfill)
                    sharedJamOSXRAssetRegistry.releaseInstance(interfill);
                if (border)
                    sharedJamOSXRAssetRegistry.releaseInstance(border);
                continue;
            }
            const interfillMaterial = createXRWristButtonInterfillMaterial(spec.color);
            const borderMaterial = createXRWristButtonBorderMaterial();
            replaceMeshMaterial(interfill, interfillMaterial, 50);
            replaceMeshMaterial(border, borderMaterial, 51);
            interfill.visible = true;
            border.visible = true;
            interfill.userData.jamosXRWristSemanticRole = `${spec.mode}-mode-selectable-interfill`;
            border.userData.jamosXRWristSemanticRole = `${spec.mode}-mode-border-write-visual-only`;
            const functionalSurface = createFunctionalSurface(spec.mode);
            controlRoot.add(interfill, border, functionalSurface);
            this.root.add(controlRoot);
            const record = {
                spec,
                root: controlRoot,
                interfill,
                border,
                interfillMeshes: collectMeshes(interfill),
                borderMeshes: collectMeshes(border),
                functionalSurface,
                interfillMaterial,
                borderMaterial,
                targetObject: null,
                interactionState: 'idle',
                selectionStartedAtMs: null,
            };
            this.records.set(spec.mode, record);
            this.applyCurrentModeVisual(record);
            this.attachInteraction(record);
        }
        this.layout();
        this.setBootStage('dormant', 0);
        this.setAvailability('locked');
        return this.records.size === CONTROL_SPECS.length;
    }

    layout() {
        const snapshot = this.snapshot;
        if (!snapshot)
            return;
        const p = snapshot.profile;
        for (const record of this.records.values()) {
            record.root.position.set(0, record.spec.ySign * p.buttonPairOffset, p.buttonSurfaceBias);
            // PASS69.520 — wearer-readable content orientation is authored per
            // wrist. The modern bilateral wrist root already supplies the right-hand
            // pose, so reapplying the left-hand half-turn on RIGHT inverted the buttons.
            const contentRotationZ = XR_WRIST_BUTTON_CONTENT_ROTATION_Z[this.boundHandedness] ?? Math.PI;
            record.root.rotation.set(0, 0, contentRotationZ);
            record.root.scale.setScalar(1);
            const interfillScale = normalizedScaleForWidth(record.interfill, p.buttonVisualWidth);
            const borderScale = normalizedScaleForWidth(record.border, p.buttonVisualWidth);
            record.interfill.scale.setScalar(interfillScale);
            record.border.scale.setScalar(borderScale);
            record.interfill.updateMatrixWorld(true);
            record.border.updateMatrixWorld(true);

            // One invisible functional surface owns both controller-ray and hand
            // direct-touch interaction. Fit it to the actual interfill footprint;
            // decorative GLB submeshes never own selection geometry.
            const bounds = boundsRelativeTo(record.root, record.interfill);
            if (bounds) {
                const size = bounds.getSize(new THREE.Vector3());
                const center = bounds.getCenter(new THREE.Vector3());
                record.functionalSurface.position.set(
                    center.x,
                    center.y,
                    bounds.max.z + FUNCTIONAL_SURFACE_FRONT_CLEARANCE_METERS + FUNCTIONAL_SURFACE_DEPTH_METERS * 0.5,
                );
                record.functionalSurface.quaternion.identity();
                record.functionalSurface.scale.set(
                    Math.max(0.004, size.x + FUNCTIONAL_SURFACE_PADDING_METERS * 2),
                    Math.max(0.004, size.y + FUNCTIONAL_SURFACE_PADDING_METERS * 2),
                    FUNCTIONAL_SURFACE_DEPTH_METERS,
                );
                record.functionalSurface.updateMatrix();
                record.functionalSurface.updateMatrixWorld(true);
            }
        }
    }

    setBoundHandedness(handedness) {
        const next = handedness === 'left' ? 'left' : handedness === 'right' ? 'right' : null;
        if (this.boundHandedness === next)
            return next;
        this.boundHandedness = next;
        this.root.userData.jamosXRWristBoundHandedness = next;
        this.layout();
        return next;
    }

    setHostAvailable(available) {
        const next = available === true;
        if (this.hostAvailable === next)
            return next;
        this.hostAvailable = next;
        this.syncInteractionAvailability('host-availability');
        return next;
    }

    setCurrentMode(mode) {
        this.currentMode = mode === 'ar' ? 'ar' : mode === 'vr' ? 'vr' : null;
        for (const record of this.records.values())
            this.applyCurrentModeVisual(record);
    }

    applyCurrentModeVisual(record) {
        const current = record.spec.mode === this.currentMode ? 1 : 0;
        record.interfillMaterial.uniforms.uCurrentMode.value = current;
        record.borderMaterial.uniforms.uCurrentMode.value = current;
        record.root.userData.jamosXRWristCurrentImmersiveMode = current === 1;
    }

    attachInteraction(record) {
        const targetObject = record.functionalSurface;
        if (!targetObject)
            return;
        record.targetObject = targetObject;
        targetObject.userData.jamosXRInputActive = false;
        targetObject.userData.ignoreXRRaycast = true;
        attachXRInteractionTarget(targetObject, {
            id: `xr-wrist-mode-${record.spec.mode}`,
            kind: 'xr-wrist-mode-button',
            object: targetObject,
            root: record.root,
            layer: 'XR_UI_TARGETS',
            priority: 188,
            blocksRaycastBehind: true,
            acceptedModalities: ['controller', 'hand'],
            acceptedInteractionTypes: ['ray-hover', 'trigger-press', 'direct-poke'],
            hoverTarget: {
                id: `xr-wrist-mode-${record.spec.mode}`,
                type: 'xr-wrist-mode-button',
                source: 'XRWristButtonVisuals',
                payload: { mode: record.spec.mode },
            },
            directPoke: {
                regionRoot: record.root,
                proximityMeters: 0.045,
                contactPaddingMeters: 0.003,
                pressDepthMeters: 0.004,
                releaseMeters: 0.020,
                behindReleaseMeters: 0.035,
                lateralPaddingMeters: 0.004,
                minApproachSpeedMetersPerSecond: 0.006,
                priority: 188,
            },
            isEnabled: () => this.isInteractionSurfaceActive(record),
            activate: (context = {}) => {
                if (!this.isInteractionSurfaceActive(record))
                    return;
                const nowMs = performance.now();
                this.beginSelectionAcknowledgement(record, nowMs);
                const requestedMode = record.spec.mode;
                const currentMode = this.currentMode;
                this.eventChannel.emit({
                    type: XR_WRIST_EVENT.MODE_SELECTED,
                    mode: requestedMode,
                    requestedMode,
                    currentMode,
                    wristHandedness: this.boundHandedness,
                    sourceKind: context?.sourceKind ?? null,
                    interactionType: context?.interactionType ?? null,
                    pressingHandedness: context?.handedness ?? null,
                    selectionDisposition: requestedMode === currentMode ? 'current-mode-acknowledge' : 'transition-candidate',
                    source: 'xr-wrist-mode-functional-surface',
                });
            },
            onHoverChange: (hovered) => {
                record.interactionState = hovered ? 'hover' : 'idle';
                record.interfillMaterial.uniforms.uHover.value = hovered ? 1 : 0;
                record.borderMaterial.uniforms.uHover.value = hovered ? 1 : 0;
            },
            onPressChange: (pressed) => {
                record.interactionState = pressed ? 'pressed' : (record.interfillMaterial.uniforms.uHover.value > 0.5 ? 'hover' : 'idle');
                record.interfillMaterial.uniforms.uPress.value = pressed ? 1 : 0;
                record.borderMaterial.uniforms.uPress.value = pressed ? 1 : 0;
            },
            getRaycastObjects: () => this.isInteractionSurfaceActive(record) ? [targetObject] : EMPTY_OBJECTS,
        });
    }

    isInteractionSurfaceActive(record) {
        return this.availability === 'ready'
            && this.hostAvailable
            && this.root.visible
            && hierarchyVisible(record?.root)
            && record?.targetObject?.userData?.jamosXRInputActive === true
            && record?.targetObject?.visible === true;
    }

    syncInteractionAvailability(reason = 'sync') {
        const presentationVisible = this.root.visible && hierarchyVisible(this.root);
        const active = this.availability === 'ready' && this.hostAvailable && presentationVisible;
        for (const record of this.records.values()) {
            const target = record.targetObject;
            if (!target)
                continue;
            const changed = target.visible !== active
                || target.userData.jamosXRInputActive !== active
                || target.userData.ignoreXRRaycast === active;
            target.visible = active;
            target.userData.jamosXRInputActive = active;
            target.userData.ignoreXRRaycast = !active;
            if (changed)
                notifyXRInteractionTargetStateChanged(target, `xr-wrist-functional-surface:${reason}:${active ? 'active' : 'inactive'}`);
        }
        return active;
    }

    beginSelectionAcknowledgement(record, nowMs) {
        record.selectionStartedAtMs = Number(nowMs) || performance.now();
        record.interfillMaterial.uniforms.uSelectionPulse.value = 1;
        record.borderMaterial.uniforms.uSelectionPulse.value = 1;
        this.activeSelectionRecords.add(record);
    }

    update(nowMs = performance.now()) {
        if (this.activeSelectionRecords.size === 0)
            return false;
        const now = Number(nowMs) || performance.now();
        for (const record of Array.from(this.activeSelectionRecords)) {
            const elapsed = Math.max(0, now - Number(record.selectionStartedAtMs ?? now));
            const t = clamp01(elapsed / SELECTION_ACK_DURATION_MS);
            const pulse = (1 - t) * (1 - t);
            record.interfillMaterial.uniforms.uSelectionPulse.value = pulse;
            record.borderMaterial.uniforms.uSelectionPulse.value = pulse;
            if (t >= 1) {
                record.selectionStartedAtMs = null;
                this.activeSelectionRecords.delete(record);
            }
        }
        return this.activeSelectionRecords.size > 0;
    }

    setBootStage(stage, value = 1) {
        const p = clamp01(value);
        let interfillProgress = 0;
        let borderProgress = 0;
        let ready = false;
        switch (stage) {
            case 'interfill':
                interfillProgress = p;
                break;
            case 'border':
                interfillProgress = 1;
                borderProgress = p;
                break;
            case 'ready':
                interfillProgress = 1;
                borderProgress = 1;
                ready = true;
                break;
            case 'dormant':
            default:
                break;
        }
        for (const record of this.records.values())
            writeVisualUniforms(record, { interfillProgress, borderProgress, ready });
    }

    setDismissProgress(value) {
        const p = clamp01(value);
        const borderProgress = 1 - clamp01(p / 0.48);
        const interfillProgress = 1 - clamp01((p - 0.16) / 0.84);
        for (const record of this.records.values())
            writeVisualUniforms(record, { interfillProgress, borderProgress, ready: false });
    }

    setVisible(visible) {
        const next = !!visible;
        if (this.root.visible === next)
            return;
        this.root.visible = next;
        this.syncInteractionAvailability('presentation-visible');
    }

    setAvailability(availability) {
        const next = availability === 'ready' ? 'ready' : 'locked';
        if (this.availability === next)
            return;
        this.availability = next;
        this.syncInteractionAvailability(`availability:${next}`);
    }

    getDebugSnapshot() {
        return Object.freeze({
            availability: this.availability,
            currentMode: this.currentMode,
            boundHandedness: this.boundHandedness,
            hostAvailable: this.hostAvailable,
            modes: Object.freeze(Array.from(this.records.values(), (record) => Object.freeze({
                mode: record.spec.mode,
                interactionState: record.interactionState,
                current: record.spec.mode === this.currentMode,
                interfillProgress: record.interfillMaterial.uniforms.uProgress.value,
                borderProgress: record.borderMaterial.uniforms.uProgress.value,
                ready: record.interfillMaterial.uniforms.uReady.value === 1,
                functionalSurfaceActive: this.isInteractionSurfaceActive(record),
            }))),
        });
    }

    clearRecords() {
        this.activeSelectionRecords.clear();
        for (const record of this.records.values()) {
            if (record.targetObject)
                detachXRInteractionTarget(record.targetObject);
            sharedJamOSXRAssetRegistry.releaseInstance(record.interfill);
            sharedJamOSXRAssetRegistry.releaseInstance(record.border);
            record.root.removeFromParent();
            record.functionalSurface?.geometry?.dispose?.();
            record.functionalSurface?.material?.dispose?.();
            record.interfillMaterial.dispose();
            record.borderMaterial.dispose();
        }
        this.records.clear();
    }

    dispose() {
        ++this.loadRevision;
        this.setAvailability('locked');
        this.unsubscribeGeometry?.();
        this.unsubscribeGeometry = null;
        this.clearRecords();
        this.root.removeFromParent();
    }
}
