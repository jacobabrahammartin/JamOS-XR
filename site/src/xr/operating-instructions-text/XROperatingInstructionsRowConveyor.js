import * as THREE from 'three';
import { attachXRInteractionTarget, batchXRInteractionTargetMutation, detachXRInteractionTarget, notifyXRInteractionTargetStateChanged, } from '../../XRInteractionTargets.js';
let nextConveyorId = 1;
function runtimeNow() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
}
function easeInOutCubic(value) {
    const t = THREE.MathUtils.clamp(value, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
/**
 * Stationary invisible carrier plus a single Y-moving row-content authority.
 * Row lines and their left/center/right points are the primitive proxy map.
 */
export class XROperatingInstructionsRowConveyor {
    carrierRoot = new THREE.Group();
    contentRoot = new THREE.Group();
    id = nextConveyorId++;
    options;
    lineGeometry = new THREE.BoxGeometry(1, 1, 1);
    pointGeometry = new THREE.SphereGeometry(1, 12, 8);
    carrierGeometry = new THREE.BoxGeometry(1, 1, 1);
    invisibleMaterial;
    carrierMaterial;
    lineMaterial;
    leftMaterial;
    centerMaterial;
    rightMaterial;
    rowRecords = new Map();
    sourceStates = new Map();
    binding = null;
    document = null;
    carrierMesh = null;
    carrierTarget = null;
    materializedCount = 0;
    topRowIndex = 0;
    currentOffsetY = 0;
    animationStartOffsetY = 0;
    animationTargetOffsetY = 0;
    animationStartedAtMs = 0;
    animationActive = false;
    interactionActive = false;
    targetsAttached = false;
    disposed = false;
    lastReason = 'constructed-unbound';
    constructor(options = {}) {
        this.options = {
            visibleRowCount: Math.max(2, Math.floor(options.visibleRowCount ?? 8)),
            growByRows: Math.max(1, Math.floor(options.growByRows ?? 2)),
            aheadThresholdRows: Math.max(1, Math.floor(options.aheadThresholdRows ?? 2)),
            lineThicknessRatio: THREE.MathUtils.clamp(options.lineThicknessRatio ?? 0.018, 0.004, 0.08),
            pointRadiusRatio: THREE.MathUtils.clamp(options.pointRadiusRatio ?? 0.085, 0.02, 0.2),
            proxyDepth: Math.max(0.001, options.proxyDepth ?? 0.012),
            initialRepeatDelayMs: Math.max(80, options.initialRepeatDelayMs ?? 180),
            repeatIntervalMs: Math.max(80, options.repeatIntervalMs ?? 170),
            scrollDurationMs: Math.max(180, options.scrollDurationMs ?? 360),
            engageThreshold: THREE.MathUtils.clamp(options.engageThreshold ?? 0.16, 0.05, 0.8),
            releaseThreshold: THREE.MathUtils.clamp(options.releaseThreshold ?? 0.08, 0.01, 0.7),
            debugVisuals: options.debugVisuals ?? false,
            targetPriority: Math.round(options.targetPriority ?? 50),
            requestFrame: options.requestFrame,
            onRowMaterialized: options.onRowMaterialized,
            onScrollSettled: options.onScrollSettled,
        };
        this.carrierRoot.name = 'XROperatingInstructionsInvisibleCarrierPanelRoot';
        this.carrierRoot.userData.jamosXROperatingInstructionsCarrierPanel = true;
        this.carrierRoot.userData.jamosXRTransformAuthority = 'stationary-text-panel-local-carrier';
        this.contentRoot.name = 'XROperatingInstructionsRowConveyorContentRoot';
        this.contentRoot.userData.jamosXROperatingInstructionsRowConveyorContent = true;
        this.contentRoot.userData.jamosXRTransformAuthority = 'XROperatingInstructionsRowConveyor-position-y-only';
        this.carrierRoot.add(this.contentRoot);
        this.invisibleMaterial = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0,
            colorWrite: false,
            depthTest: false,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        this.carrierMaterial = this.createDebugMaterial(0xff7a00, 'carrier');
        this.lineMaterial = this.createDebugMaterial(0x55bde8, 'line');
        this.leftMaterial = this.createDebugMaterial(0x1f6f3b, 'left');
        this.centerMaterial = this.createDebugMaterial(0x5b2fc2, 'center');
        this.rightMaterial = this.createDebugMaterial(0xd91f6b, 'right');
    }
    bind(binding, document) {
        this.assertActive('bind');
        this.unbind('rebind');
        this.binding = binding;
        this.document = document;
        binding.textPanel.add(this.carrierRoot);
        this.carrierRoot.position.set(0, 0, 0);
        this.carrierRoot.quaternion.identity();
        this.carrierRoot.scale.set(1, 1, 1);
        this.contentRoot.position.set(0, 0, 0);
        this.createCarrierProxy();
        this.materializeThrough(Math.min(document.rows.length - 1, this.options.visibleRowCount - 1));
        this.resetImmediate(0, 'bind-reset');
        this.updateVisibility();
        this.lastReason = 'bound-manual-default';
    }
    setInteractionActive(active, reason = 'interaction-state') {
        if (this.disposed || this.interactionActive === active)
            return;
        this.interactionActive = active;
        if (active)
            this.attachTargets(reason);
        else
            this.detachTargets(reason);
        if (this.carrierMesh)
            notifyXRInteractionTargetStateChanged(this.carrierMesh, reason);
        for (const record of this.rowRecords.values())
            notifyXRInteractionTargetStateChanged(record.unit.lineMesh, reason);
    }
    ensureAhead(rowIndex) {
        const document = this.document;
        if (!document || document.rows.length === 0)
            return;
        const remaining = this.materializedCount - 1 - rowIndex;
        if (remaining > this.options.aheadThresholdRows)
            return;
        this.materializeThrough(Math.min(document.rows.length - 1, this.materializedCount + this.options.growByRows - 1));
    }
    materializeThrough(rowIndex) {
        const document = this.document;
        if (!document)
            return;
        const target = THREE.MathUtils.clamp(Math.floor(rowIndex), -1, document.rows.length - 1);
        while (this.materializedCount <= target) {
            const layout = document.rows[this.materializedCount];
            if (!layout)
                break;
            const record = this.createRowRecord(layout);
            this.rowRecords.set(layout.rowIndex, record);
            this.materializedCount += 1;
            this.options.onRowMaterialized?.(layout.rowIndex, record.unit);
            if (this.targetsAttached)
                attachXRInteractionTarget(record.unit.lineMesh, record.target);
        }
        this.updateVisibility();
    }
    isRowVisible(rowIndex) {
        const unit = this.rowRecords.get(rowIndex)?.unit;
        return unit?.root.visible === true;
    }
    getRowUnit(rowIndex) {
        return this.rowRecords.get(rowIndex)?.unit ?? null;
    }
    applyAxis(sourceId, axisY, nowMs = runtimeNow()) {
        this.update(nowMs);
        const id = String(sourceId || 'unknown-source');
        const axis = Number.isFinite(axisY) ? axisY : 0;
        const magnitude = Math.abs(axis);
        let source = this.sourceStates.get(id);
        if (!source) {
            source = { engagedDirection: 0, nextRepeatAtMs: 0, neutralSinceLastEngagement: true };
            this.sourceStates.set(id, source);
        }
        if (magnitude <= this.options.releaseThreshold) {
            source.engagedDirection = 0;
            source.nextRepeatAtMs = 0;
            source.neutralSinceLastEngagement = true;
            return { kind: 'passed', reason: 'axis-neutral', sourceId: id };
        }
        if (magnitude < this.options.engageThreshold) {
            return { kind: 'passed', reason: 'axis-below-engage-threshold', sourceId: id };
        }
        const direction = axis > 0 ? 1 : -1;
        const changedDirection = source.engagedDirection !== 0 && source.engagedDirection !== direction;
        const fresh = source.engagedDirection === 0 || source.neutralSinceLastEngagement || changedDirection;
        source.engagedDirection = direction;
        source.neutralSinceLastEngagement = false;
        if (this.animationActive && !fresh) {
            return { kind: 'scroll-queued', reason: 'conveyor-animation-active', sourceId: id, direction, rowIndex: this.topRowIndex };
        }
        if (!fresh && nowMs < source.nextRepeatAtMs) {
            return { kind: 'consumed', reason: 'repeat-delay-holding', sourceId: id, direction, rowIndex: this.topRowIndex };
        }
        const moved = this.step(direction, nowMs, `axis:${id}:${direction}`);
        source.nextRepeatAtMs = nowMs + (fresh ? this.options.initialRepeatDelayMs : this.options.repeatIntervalMs);
        return moved
            ? { kind: 'scroll-requested', reason: fresh ? 'initial-axis-frame' : 'repeat-axis-frame', sourceId: id, direction, rowIndex: this.topRowIndex }
            : { kind: 'consumed', reason: 'finite-edge-or-empty', sourceId: id, direction, rowIndex: this.topRowIndex };
    }
    step(direction, nowMs = runtimeNow(), reason = 'manual-row-step') {
        const document = this.document;
        if (!document || document.rows.length === 0)
            return false;
        const maxTop = Math.max(0, document.rows.length - document.carrierFrame.visibleRowCount);
        const nextTop = THREE.MathUtils.clamp(this.topRowIndex + direction, 0, maxTop);
        if (nextTop === this.topRowIndex)
            return false;
        this.ensureAhead(nextTop + document.carrierFrame.visibleRowCount - 1);
        this.topRowIndex = nextTop;
        this.animationStartOffsetY = this.currentOffsetY;
        this.animationTargetOffsetY = nextTop * document.carrierFrame.linePitch;
        this.animationStartedAtMs = nowMs;
        this.animationActive = true;
        this.lastReason = reason;
        this.requestFrame('row-conveyor-scroll-start');
        return true;
    }
    update(nowMs = runtimeNow()) {
        if (!this.animationActive)
            return false;
        const progress = THREE.MathUtils.clamp((nowMs - this.animationStartedAtMs) / this.options.scrollDurationMs, 0, 1);
        this.currentOffsetY = THREE.MathUtils.lerp(this.animationStartOffsetY, this.animationTargetOffsetY, easeInOutCubic(progress));
        this.contentRoot.position.y = this.currentOffsetY;
        this.contentRoot.updateMatrix();
        this.updateVisibility();
        if (progress < 1) {
            this.requestFrame('row-conveyor-scroll-active');
            return true;
        }
        this.currentOffsetY = this.animationTargetOffsetY;
        this.contentRoot.position.y = this.currentOffsetY;
        this.animationActive = false;
        this.updateVisibility();
        this.options.onScrollSettled?.(this.topRowIndex);
        return true;
    }
    resetImmediate(topRowIndex = 0, reason = 'reset') {
        const document = this.document;
        const maxTop = document ? Math.max(0, document.rows.length - document.carrierFrame.visibleRowCount) : 0;
        this.topRowIndex = THREE.MathUtils.clamp(Math.floor(topRowIndex), 0, maxTop);
        this.currentOffsetY = document ? this.topRowIndex * document.carrierFrame.linePitch : 0;
        this.animationStartOffsetY = this.currentOffsetY;
        this.animationTargetOffsetY = this.currentOffsetY;
        this.animationActive = false;
        this.contentRoot.position.y = this.currentOffsetY;
        this.updateVisibility();
        this.lastReason = reason;
    }
    ownsTargetId(targetId) {
        if (!targetId)
            return false;
        if (this.carrierTarget?.id === targetId)
            return true;
        for (const record of this.rowRecords.values())
            if (record.target.id === targetId)
                return true;
        return false;
    }
    hasActiveFrameWork() {
        return this.animationActive;
    }
    getTopRowIndex() {
        return this.topRowIndex;
    }
    getVisibleRange() {
        let first = Number.POSITIVE_INFINITY;
        let last = -1;
        for (const [rowIndex, record] of this.rowRecords) {
            if (!record.unit.root.visible)
                continue;
            first = Math.min(first, rowIndex);
            last = Math.max(last, rowIndex);
        }
        return { first: Number.isFinite(first) ? first : -1, last };
    }
    getReport() {
        const visible = this.getVisibleRange();
        return {
            owner: 'XROperatingInstructionsRowConveyor',
            architecture: 'stationary-invisible-carrier-plus-moving-horizontal-row-lines-and-points',
            bound: !!this.binding && !!this.document,
            interactionActive: this.interactionActive,
            targetsAttached: this.targetsAttached,
            debugVisuals: this.options.debugVisuals,
            visibleRowCount: this.document?.carrierFrame.visibleRowCount ?? this.options.visibleRowCount,
            materializedRowCount: this.materializedCount,
            logicalRowCount: this.document?.rows.length ?? 0,
            growByRows: this.options.growByRows,
            topRowIndex: this.topRowIndex,
            firstVisibleRowIndex: visible.first,
            lastVisibleRowIndex: visible.last,
            currentOffsetY: this.currentOffsetY,
            targetOffsetY: this.animationTargetOffsetY,
            isAnimating: this.animationActive,
            carrierTargetId: this.carrierTarget?.id ?? null,
            rowTargetCount: this.rowRecords.size,
            lastReason: this.lastReason,
        };
    }
    unbind(reason = 'unbind') {
        this.detachTargets(reason);
        this.interactionActive = false;
        this.animationActive = false;
        this.sourceStates.clear();
        for (const record of this.rowRecords.values())
            record.unit.root.removeFromParent();
        this.rowRecords.clear();
        this.carrierMesh?.removeFromParent();
        this.carrierMesh = null;
        this.carrierTarget = null;
        this.materializedCount = 0;
        this.topRowIndex = 0;
        this.currentOffsetY = 0;
        this.contentRoot.position.set(0, 0, 0);
        this.carrierRoot.removeFromParent();
        this.binding = null;
        this.document = null;
        this.lastReason = reason;
    }
    dispose() {
        if (this.disposed)
            return;
        this.unbind('dispose');
        this.lineGeometry.dispose();
        this.pointGeometry.dispose();
        this.carrierGeometry.dispose();
        this.invisibleMaterial.dispose();
        this.carrierMaterial.dispose();
        this.lineMaterial.dispose();
        this.leftMaterial.dispose();
        this.centerMaterial.dispose();
        this.rightMaterial.dispose();
        this.disposed = true;
    }
    createCarrierProxy() {
        const document = this.document;
        if (!document)
            return;
        const frame = document.carrierFrame;
        const mesh = new THREE.Mesh(this.carrierGeometry, this.options.debugVisuals ? this.carrierMaterial : this.invisibleMaterial);
        mesh.name = 'XROperatingInstructionsExactAspectInvisibleCarrierPanel';
        mesh.position.set(frame.centerX, frame.centerY, frame.surfaceZ + this.options.proxyDepth * 0.25);
        mesh.scale.set(frame.width, frame.height, this.options.proxyDepth * 0.5);
        mesh.visible = true;
        mesh.renderOrder = 205;
        mesh.userData.jamosXRPrimitiveProxy = true;
        mesh.userData.jamosXRPrimitiveProxyGroup = 'xr-operating-instructions-row-conveyor';
        mesh.userData.jamosXROperatingInstructionsCarrierProxy = true;
        this.carrierRoot.add(mesh);
        const target = {
            id: `xr-operating-instructions-conveyor-${this.id}-carrier`,
            kind: 'operating-instructions-carrier-panel',
            object: mesh,
            root: this.carrierRoot,
            layer: 'xr-overlay',
            priority: this.options.targetPriority,
            blocksRaycastBehind: true,
            acceptedModalities: ['controller', 'hand'],
            acceptedInteractionTypes: ['ray-hover', 'trigger-press', 'hand-ray-pinch'],
            hoverTarget: {
                id: `xr-operating-instructions-conveyor-${this.id}-carrier-hover`,
                type: 'operating-instructions-carrier-panel',
                source: 'XROperatingInstructionsRowConveyor',
            },
            handRayScroll: {
                axis: 'y',
                root: this.carrierRoot,
                stepMeters: Math.max(0.025, (Number(this.document?.carrierFrame?.linePitch) || 0.05) * 0.55),
                step: (direction, context) => this.step(direction, Number(context?.timestamp) || runtimeNow(), `hand-ray:${context?.sourceId ?? 'hand'}:${direction}`),
            },
            getRaycastObjects: () => this.interactionActive ? [mesh] : [],
            userData: {
                primitiveProxy: true,
                primitiveProxyGroup: 'xr-operating-instructions-row-conveyor',
                owner: 'XROperatingInstructionsRowConveyor',
            },
        };
        this.carrierMesh = mesh;
        this.carrierTarget = target;
    }
    createRowRecord(layout) {
        const document = this.document;
        if (!document)
            throw new Error('[XROperatingInstructionsRowConveyor] cannot create row without document');
        const frame = document.carrierFrame;
        const root = new THREE.Group();
        root.name = `XROperatingInstructionsConveyorRow_${String(layout.rowIndex).padStart(3, '0')}`;
        root.position.set(0, layout.lineY, frame.surfaceZ);
        root.userData.jamosXROperatingInstructionsConveyorRow = true;
        root.userData.jamosXROperatingInstructionsLogicalRowIndex = layout.rowIndex;
        const width = Math.max(0.001, layout.rightX - layout.leftX);
        const thickness = Math.max(0.0003, frame.linePitch * this.options.lineThicknessRatio);
        const radius = Math.max(0.0008, frame.linePitch * this.options.pointRadiusRatio);
        const lineMesh = new THREE.Mesh(this.lineGeometry, this.options.debugVisuals ? this.lineMaterial : this.invisibleMaterial);
        lineMesh.name = `${root.name}_HorizontalLineProxy`;
        lineMesh.position.set(layout.centerX, 0, 0);
        lineMesh.scale.set(width, thickness, this.options.proxyDepth);
        const leftPoint = new THREE.Mesh(this.pointGeometry, this.options.debugVisuals ? this.leftMaterial : this.invisibleMaterial);
        leftPoint.name = `${root.name}_LeftPointProxy`;
        leftPoint.position.set(layout.leftX, 0, this.options.proxyDepth * 0.15);
        leftPoint.scale.setScalar(radius);
        const centerPoint = new THREE.Mesh(this.pointGeometry, this.options.debugVisuals ? this.centerMaterial : this.invisibleMaterial);
        centerPoint.name = `${root.name}_CenterPointProxy`;
        centerPoint.position.set(layout.centerX, 0, this.options.proxyDepth * 0.15);
        centerPoint.scale.setScalar(radius);
        const rightPoint = new THREE.Mesh(this.pointGeometry, this.options.debugVisuals ? this.rightMaterial : this.invisibleMaterial);
        rightPoint.name = `${root.name}_RightPointProxy`;
        rightPoint.position.set(layout.rightX, 0, this.options.proxyDepth * 0.15);
        rightPoint.scale.setScalar(radius);
        for (const proxy of [lineMesh, leftPoint, centerPoint, rightPoint]) {
            proxy.visible = true;
            proxy.renderOrder = 206;
            proxy.userData.jamosXRPrimitiveProxy = true;
            proxy.userData.jamosXRPrimitiveProxyGroup = 'xr-operating-instructions-row-conveyor';
            proxy.userData.jamosXROperatingInstructionsRowIndex = layout.rowIndex;
        }
        const glyphMount = new THREE.Group();
        glyphMount.name = `${root.name}_GlyphMount`;
        glyphMount.userData.jamosXROperatingInstructionsGlyphMount = true;
        root.add(lineMesh, leftPoint, centerPoint, rightPoint, glyphMount);
        this.contentRoot.add(root);
        const targetId = `xr-operating-instructions-conveyor-${this.id}-row-${layout.rowIndex}`;
        const unit = {
            logicalRowIndex: layout.rowIndex,
            root,
            glyphMount,
            lineMesh,
            leftPoint,
            centerPoint,
            rightPoint,
            targetId,
        };
        const target = {
            id: targetId,
            kind: 'operating-instructions-conveyor-row',
            object: lineMesh,
            root: this.carrierRoot,
            layer: 'xr-overlay',
            priority: this.options.targetPriority + 1,
            blocksRaycastBehind: false,
            acceptedModalities: ['controller', 'hand'],
            acceptedInteractionTypes: ['ray-hover', 'trigger-press', 'hand-ray-pinch'],
            hoverTarget: {
                id: `${targetId}-hover`,
                type: 'operating-instructions-conveyor-row',
                source: 'XROperatingInstructionsRowConveyor',
            },
            handRayScroll: {
                axis: 'y',
                root: this.carrierRoot,
                stepMeters: Math.max(0.025, (Number(this.document?.carrierFrame?.linePitch) || 0.05) * 0.55),
                step: (direction, context) => this.step(direction, Number(context?.timestamp) || runtimeNow(), `hand-ray:${context?.sourceId ?? 'hand'}:${direction}`),
            },
            getRaycastObjects: () => this.interactionActive && root.visible
                ? [lineMesh, leftPoint, centerPoint, rightPoint]
                : [],
            userData: {
                primitiveProxy: true,
                primitiveProxyGroup: 'xr-operating-instructions-row-conveyor',
                rowIndex: layout.rowIndex,
                owner: 'XROperatingInstructionsRowConveyor',
            },
        };
        return { unit, target };
    }
    updateVisibility() {
        const document = this.document;
        if (!document)
            return;
        const frame = document.carrierFrame;
        for (const [rowIndex, record] of this.rowRecords) {
            const layout = document.rows[rowIndex];
            const movedLineY = layout.lineY + this.currentOffsetY;
            const visible = movedLineY <= frame.maxY && movedLineY >= frame.minY;
            if (record.unit.root.visible !== visible) {
                record.unit.root.visible = visible;
                notifyXRInteractionTargetStateChanged(record.unit.lineMesh, 'row-conveyor-visibility-change');
            }
        }
    }
    attachTargets(reason) {
        if (this.targetsAttached)
            return;
        batchXRInteractionTargetMutation(`operating-instructions-conveyor-attach:${reason}`, () => {
            if (this.carrierMesh && this.carrierTarget)
                attachXRInteractionTarget(this.carrierMesh, this.carrierTarget);
            for (const record of this.rowRecords.values())
                attachXRInteractionTarget(record.unit.lineMesh, record.target);
        });
        this.targetsAttached = true;
    }
    detachTargets(reason) {
        if (!this.targetsAttached)
            return;
        batchXRInteractionTargetMutation(`operating-instructions-conveyor-detach:${reason}`, () => {
            if (this.carrierMesh)
                detachXRInteractionTarget(this.carrierMesh);
            for (const record of this.rowRecords.values())
                detachXRInteractionTarget(record.unit.lineMesh);
        });
        this.targetsAttached = false;
    }
    createDebugMaterial(color, role) {
        const material = this.options.debugVisuals
            ? new THREE.MeshBasicMaterial({ color, depthTest: true, depthWrite: false, toneMapped: false })
            : this.invisibleMaterial.clone();
        material.name = `XROperatingInstructionsConveyor_${role}_ProxyMaterial`;
        material.userData.jamosXRRuntimeOwnership = 'operating-instructions-row-conveyor-private';
        return material;
    }
    requestFrame(reason) {
        this.options.requestFrame?.(reason);
    }
    assertActive(operation) {
        if (this.disposed)
            throw new Error(`[XROperatingInstructionsRowConveyor] ${operation} called after dispose`);
    }
}
