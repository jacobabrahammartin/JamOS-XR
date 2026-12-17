import * as THREE from "three";
import { resolveDeveloperInvertedArcPanelYaw } from "./XRDeveloperPanelArcMath.js";
import { formatPanelHingeClassification, resolvePanelHingeTopology } from "./XRPanelHingeTopology.js";

const DEG_TO_RAD = Math.PI / 180;
const TRANSITION_EPSILON = 1e-6;
const PROFILE_IDS = Object.freeze(['folded', 'arc']);

function isSupportedProfile(profileId) {
    return PROFILE_IDS.includes(profileId);
}

function clamp01(value) {
    return Math.max(0, Math.min(1, Number(value) || 0));
}

function smootherStep01(value) {
    const t = clamp01(value);
    return t * t * t * (t * ((t * 6) - 15) + 10);
}

function copyEnvelope(envelope) {
    const width = Math.max(1e-4, Number(envelope?.width) || 0);
    const height = Math.max(1e-4, Number(envelope?.height) || 0);
    const depth = Math.max(1e-5, Number(envelope?.depth) || 0.018);
    return Object.freeze({ width, height, depth });
}

function disableRaycast(object) {
    object.raycast = () => undefined;
    object.userData.jamosXRNonInteractiveDebug = true;
    return object;
}

/**
 * Center-outward Y-axis hinge choreographer for ordered XR developer panels.
 *
 * Runtime ownership is intentionally narrow:
 * - source panels own their authored visual/content/interaction structure;
 * - this rig owns only post-spawn hinge hierarchy and rotation;
 * - topology, gap positions, arc targets, and local hinge deltas are solved
 *   outside the active transition path;
 * - active transition work is scalar hinge.rotation.y writes only.
 */
export class XRDeveloperPanelHingeRig {
    hostRoot;
    sources = [];
    topology = null;

    profileId = 'arc';
    stepAnglesDeg = Object.freeze([20, 45, 65, 80]);
    arcRadius = 2.25;
    arcCurvature = 1;
    transitionDuration = 0.72;

    state = Object.freeze({ kind: 'unbound' });

    hingeNodes = [];
    virtualCenterRoot = null;
    centerRoot = null;
    terminalNodes = {
        left: new THREE.Group(),
        right: new THREE.Group(),
    };

    flatPanelPoses = [];
    hingeHostPositions = [];
    terminalHostPositions = {
        left: new THREE.Vector3(),
        right: new THREE.Vector3(),
    };
    profileTargetCache = new Map();

    debugMode = 'hidden';
    debugMarkerRoots = [];
    terminalDebugRoots = [];
    spineLines = [];
    sharedDebugSphereGeometry = null;
    sharedDebugAxisGeometry = null;
    sharedDebugHingeMaterial = null;
    sharedDebugAxisMaterial = null;
    sharedDebugSpineMaterial = null;

    onPoseSettled = null;

    constructor(opts) {
        if (!opts?.hostRoot)
            throw new Error('XRDeveloperPanelHingeRig requires a hostRoot');

        this.hostRoot = opts.hostRoot;
        this.profileId = isSupportedProfile(opts.profileId) ? opts.profileId : 'arc';

        if (Array.isArray(opts.stepAnglesDeg) && opts.stepAnglesDeg.length > 0) {
            this.stepAnglesDeg = Object.freeze(opts.stepAnglesDeg.map((angle) => Number(angle) || 0));
        }

        this.arcRadius = Math.max(0.25, Number(opts.arcRadius) || this.arcRadius);
        this.arcCurvature = clamp01(opts.arcCurvature ?? this.arcCurvature);
        this.transitionDuration = Math.max(0.08, Number(opts.transitionDuration) || this.transitionDuration);
        this.onPoseSettled = typeof opts.onPoseSettled === 'function' ? opts.onPoseSettled : null;

        this.terminalNodes.left.name = 'XRDeveloperHinge_LeftTerminal';
        this.terminalNodes.right.name = 'XRDeveloperHinge_RightTerminal';

        this.setSources(opts.sources ?? []);
    }

    setSources(sources) {
        if (this.state.kind === 'disposed')
            return false;

        if (this.state.kind !== 'unbound')
            this.releaseToHostFlat();

        const ordered = Array.from(sources ?? [])
            .map((entry, index) => Object.freeze({
                group: entry?.group,
                order: Number.isFinite(entry?.order) ? Number(entry.order) : index,
                envelope: copyEnvelope(entry?.envelope),
            }))
            .filter((entry) => entry.group && entry.group.isObject3D)
            .sort((a, b) => a.order - b.order);

        if (ordered.length < 1 || ordered.length > 9)
            throw new RangeError(`XR developer hinge rig requires 1..9 panel sources; received ${ordered.length}`);

        this.sources = ordered;
        this.topology = resolvePanelHingeTopology(ordered.length);
        this.rebuildStructuralNodes();
        return true;
    }

    rebuildStructuralNodes() {
        this.detachStructuralNodes();

        for (const line of this.spineLines)
            line.geometry.dispose();
        this.spineLines.length = 0;

        for (const hinge of this.hingeNodes)
            hinge.clear();
        this.hingeNodes.length = 0;
        this.debugMarkerRoots.length = 0;

        this.terminalNodes.left.clear();
        this.terminalNodes.right.clear();
        this.terminalDebugRoots.length = 0;

        this.virtualCenterRoot?.clear();
        this.virtualCenterRoot = this.topology.centerKind === 'single-panel' ? new THREE.Group() : null;
        if (this.virtualCenterRoot)
            this.virtualCenterRoot.name = 'XRDeveloperHinge_VirtualCenterApex';

        this.ensureSharedDebugResources();
        const maxHeight = this.sources.reduce((value, source) => Math.max(value, source.envelope.height), 0.96);

        for (let hingeIndex = 0; hingeIndex < this.topology.hingeCount; hingeIndex += 1) {
            const hinge = new THREE.Group();
            hinge.name = `XRDeveloperHinge_H${hingeIndex}`;
            hinge.userData.jamosXRDeveloperHingeIndex = hingeIndex;
            hinge.userData.jamosXRDeveloperHingeRole = this.topology.hinges[hingeIndex].role.kind;

            const markerRoot = this.createHingeDebugMarker(maxHeight);
            hinge.add(markerRoot);
            this.hingeNodes.push(hinge);
            this.debugMarkerRoots.push(markerRoot);
        }

        for (const side of ['left', 'right']) {
            const marker = this.createTerminalDebugMarker(side);
            this.terminalNodes[side].add(marker);
            this.terminalDebugRoots.push(marker);
        }

        for (let panelIndex = 0; panelIndex < this.topology.panelCount; panelIndex += 1) {
            const positions = new Float32Array(6);
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            const line = disableRaycast(new THREE.Line(geometry, this.sharedDebugSpineMaterial));
            line.name = `XRDeveloperHinge_SpineSegment_P${panelIndex}`;
            line.frustumCulled = false;
            line.renderOrder = 9900;
            this.spineLines.push(line);
        }

        this.applyDebugVisibility();
    }

    ensureSharedDebugResources() {
        if (this.sharedDebugSphereGeometry)
            return;

        // The About ArcSpine already proved lightweight shared node spheres are
        // suitable for XR. This dedicated hinge system uses the same principle,
        // but its pivot and terminal orbs are intentionally white.
        this.sharedDebugSphereGeometry = new THREE.SphereGeometry(0.014, 12, 10);
        this.sharedDebugAxisGeometry = new THREE.CylinderGeometry(0.003, 0.003, 1, 8, 1, false);

        this.sharedDebugHingeMaterial = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.98,
            depthWrite: false,
            depthTest: false,
            toneMapped: false,
        });

        this.sharedDebugAxisMaterial = new THREE.MeshBasicMaterial({
            color: 0xff9500,
            transparent: true,
            opacity: 0.94,
            depthWrite: false,
            depthTest: false,
            toneMapped: false,
        });

        this.sharedDebugSpineMaterial = new THREE.LineBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.76,
            depthWrite: false,
            depthTest: false,
            toneMapped: false,
        });
    }

    createHingeDebugMarker(maxHeight) {
        const root = new THREE.Group();
        root.name = 'XRDeveloperHinge_DebugMarker';
        root.userData.jamosXRNonInteractiveDebug = true;

        const axis = disableRaycast(new THREE.Mesh(this.sharedDebugAxisGeometry, this.sharedDebugAxisMaterial));
        axis.name = 'XRDeveloperHinge_DebugAxisY';
        axis.scale.y = Math.max(0.2, maxHeight * 1.08);
        axis.renderOrder = 9901;
        axis.frustumCulled = false;

        const orb = disableRaycast(new THREE.Mesh(this.sharedDebugSphereGeometry, this.sharedDebugHingeMaterial));
        orb.name = 'XRDeveloperHinge_DebugPivotOrb_WHITE';
        orb.renderOrder = 9902;
        orb.frustumCulled = false;

        root.add(axis, orb);
        return root;
    }

    createTerminalDebugMarker(side) {
        const root = new THREE.Group();
        root.name = `XRDeveloperHinge_DebugTerminal_${side}`;
        root.userData.jamosXRNonInteractiveDebug = true;

        const orb = disableRaycast(new THREE.Mesh(this.sharedDebugSphereGeometry, this.sharedDebugHingeMaterial));
        orb.name = `XRDeveloperHinge_DebugTerminalOrb_WHITE_${side}`;
        orb.scale.setScalar(1.15);
        orb.renderOrder = 9902;
        orb.frustumCulled = false;
        root.add(orb);
        return root;
    }

    acquireFromFlatPose() {
        if (this.state.kind === 'disposed')
            return false;
        if (!this.topology || this.sources.length !== this.topology.panelCount)
            return false;

        if (this.state.kind !== 'unbound')
            this.releaseToHostFlat();

        this.detachStructuralNodes();

        this.flatPanelPoses = this.sources.map((source) => Object.freeze({
            position: source.group.position.clone(),
            quaternion: source.group.quaternion.clone(),
            scale: source.group.scale.clone(),
        }));

        this.hingeHostPositions = this.resolveHingeHostPositions();
        this.resolveTerminalHostPositions();
        this.profileTargetCache.clear();

        const centerHostPosition = this.resolveCenterHostPosition();
        this.centerRoot = this.topology.centerKind === 'center-pair'
            ? this.hingeNodes[this.topology.centerLeft]
            : this.virtualCenterRoot;

        if (!this.centerRoot)
            return false;

        this.centerRoot.position.copy(centerHostPosition);
        this.centerRoot.quaternion.identity();
        this.centerRoot.scale.set(1, 1, 1);
        this.hostRoot.add(this.centerRoot);

        for (let panelIndex = this.topology.centerLeft; panelIndex <= this.topology.centerRight; panelIndex += 1)
            this.attachPanelToOwner(panelIndex, this.centerRoot, centerHostPosition);

        let leftParent = this.centerRoot;
        let leftParentHostPosition = centerHostPosition;
        for (let panelIndex = this.topology.centerLeft - 1; panelIndex >= 0; panelIndex -= 1) {
            const panel = this.topology.panels[panelIndex];
            const hinge = this.hingeNodes[panel.hingeIndex];
            const hingeHostPosition = this.hingeHostPositions[panel.hingeIndex];
            this.attachHingeToOwner(hinge, hingeHostPosition, leftParent, leftParentHostPosition);
            this.attachPanelToOwner(panelIndex, hinge, hingeHostPosition);
            leftParent = hinge;
            leftParentHostPosition = hingeHostPosition;
        }

        let rightParent = this.centerRoot;
        let rightParentHostPosition = centerHostPosition;
        for (let panelIndex = this.topology.centerRight + 1; panelIndex < this.topology.panelCount; panelIndex += 1) {
            const panel = this.topology.panels[panelIndex];
            const hinge = this.hingeNodes[panel.hingeIndex];
            const hingeHostPosition = this.hingeHostPositions[panel.hingeIndex];
            this.attachHingeToOwner(hinge, hingeHostPosition, rightParent, rightParentHostPosition);
            this.attachPanelToOwner(panelIndex, hinge, hingeHostPosition);
            rightParent = hinge;
            rightParentHostPosition = hingeHostPosition;
        }

        const leftOwner = this.topology.panelCount === 1 ? this.centerRoot : this.hingeNodes[0];
        const rightOwner = this.topology.panelCount === 1 ? this.centerRoot : this.hingeNodes[this.topology.hingeCount - 1];
        const leftOwnerHostPosition = this.topology.panelCount === 1 ? centerHostPosition : this.hingeHostPositions[0];
        const rightOwnerHostPosition = this.topology.panelCount === 1 ? centerHostPosition : this.hingeHostPositions[this.topology.hingeCount - 1];

        this.attachTerminal(this.terminalNodes.left, this.terminalHostPositions.left, leftOwner, leftOwnerHostPosition);
        this.attachTerminal(this.terminalNodes.right, this.terminalHostPositions.right, rightOwner, rightOwnerHostPosition);
        this.configureSpineSegments(centerHostPosition);

        this.applyExactHingeAngles(new Float64Array(this.topology.hingeCount));
        this.hostRoot.updateMatrixWorld(true);
        this.state = Object.freeze({ kind: 'flat' });
        this.applyDebugVisibility();
        return true;
    }

    resolveHingeHostPositions() {
        const positions = new Array(this.topology.hingeCount);

        for (let gapIndex = 0; gapIndex < this.topology.hingeCount; gapIndex += 1) {
            const leftPose = this.flatPanelPoses[gapIndex];
            const rightPose = this.flatPanelPoses[gapIndex + 1];
            const leftEnvelope = this.sources[gapIndex].envelope;
            const rightEnvelope = this.sources[gapIndex + 1].envelope;

            const leftFacingX = leftPose.position.x + (leftEnvelope.width * 0.5);
            const rightFacingX = rightPose.position.x - (rightEnvelope.width * 0.5);

            positions[gapIndex] = new THREE.Vector3(
                (leftFacingX + rightFacingX) * 0.5,
                (leftPose.position.y + rightPose.position.y) * 0.5,
                (leftPose.position.z + rightPose.position.z) * 0.5,
            );
        }

        return positions;
    }

    resolveTerminalHostPositions() {
        const leftPose = this.flatPanelPoses[0];
        const rightIndex = this.topology.panelCount - 1;
        const rightPose = this.flatPanelPoses[rightIndex];

        this.terminalHostPositions.left.set(
            leftPose.position.x - (this.sources[0].envelope.width * 0.5),
            leftPose.position.y,
            leftPose.position.z,
        );

        this.terminalHostPositions.right.set(
            rightPose.position.x + (this.sources[rightIndex].envelope.width * 0.5),
            rightPose.position.y,
            rightPose.position.z,
        );
    }

    resolveCenterHostPosition() {
        if (this.topology.centerKind === 'center-pair')
            return this.hingeHostPositions[this.topology.centerLeft].clone();
        return this.flatPanelPoses[this.topology.centerLeft].position.clone();
    }

    attachHingeToOwner(hinge, hingeHostPosition, owner, ownerHostPosition) {
        hinge.parent?.remove(hinge);
        hinge.position.copy(hingeHostPosition).sub(ownerHostPosition);
        hinge.quaternion.identity();
        hinge.scale.set(1, 1, 1);
        owner.add(hinge);
    }

    attachPanelToOwner(panelIndex, owner, ownerHostPosition) {
        const source = this.sources[panelIndex];
        const pose = this.flatPanelPoses[panelIndex];
        source.group.parent?.remove(source.group);
        owner.add(source.group);
        source.group.position.copy(pose.position).sub(ownerHostPosition);
        source.group.quaternion.copy(pose.quaternion);
        source.group.scale.copy(pose.scale);
    }

    attachTerminal(terminal, terminalHostPosition, owner, ownerHostPosition) {
        terminal.parent?.remove(terminal);
        terminal.position.copy(terminalHostPosition).sub(ownerHostPosition);
        terminal.quaternion.identity();
        terminal.scale.set(1, 1, 1);
        owner.add(terminal);
    }

    configureSpineSegments(centerHostPosition) {
        const stationHostPosition = (kind, index) => {
            if (kind === 'hinge')
                return this.hingeHostPositions[index];
            if (kind === 'left-terminal')
                return this.terminalHostPositions.left;
            return this.terminalHostPositions.right;
        };

        for (let panelIndex = 0; panelIndex < this.topology.panelCount; panelIndex += 1) {
            const panel = this.topology.panels[panelIndex];
            const line = this.spineLines[panelIndex];
            line.parent?.remove(line);

            const owner = panel.side === 'center' ? this.centerRoot : this.hingeNodes[panel.hingeIndex];
            const ownerHostPosition = panel.side === 'center'
                ? centerHostPosition
                : this.hingeHostPositions[panel.hingeIndex];

            const leftStation = panelIndex === 0
                ? stationHostPosition('left-terminal', 0)
                : stationHostPosition('hinge', panelIndex - 1);
            const rightStation = panelIndex === this.topology.panelCount - 1
                ? stationHostPosition('right-terminal', 0)
                : stationHostPosition('hinge', panelIndex);

            const positions = line.geometry.getAttribute('position');
            positions.setXYZ(0,
                leftStation.x - ownerHostPosition.x,
                leftStation.y - ownerHostPosition.y,
                leftStation.z - ownerHostPosition.z + 0.002,
            );
            positions.setXYZ(1,
                rightStation.x - ownerHostPosition.x,
                rightStation.y - ownerHostPosition.y,
                rightStation.z - ownerHostPosition.z + 0.002,
            );
            positions.needsUpdate = true;
            line.geometry.computeBoundingSphere();
            owner.add(line);
        }
    }

    resolveProfileTargets(profileId = this.profileId) {
        const id = isSupportedProfile(profileId) ? profileId : this.profileId;
        const cached = this.profileTargetCache.get(id);
        if (cached)
            return cached;
        if (!this.topology || this.flatPanelPoses.length !== this.topology.panelCount)
            return null;

        const absolutePanelYaw = new Float64Array(this.topology.panelCount);

        if (id === 'folded') {
            for (const panel of this.topology.panels) {
                if (panel.side === 'center')
                    continue;
                const angleDeg = this.stepAnglesDeg[panel.stepIndex - 1];
                if (!Number.isFinite(angleDeg))
                    throw new RangeError(`Missing folded hinge angle for step ${panel.stepIndex}`);
                absolutePanelYaw[panel.panelIndex] = angleDeg * DEG_TO_RAD * (panel.side === 'left' ? 1 : -1);
            }
        }
        else {
            const leftApexX = this.flatPanelPoses[this.topology.centerLeft].position.x;
            const rightApexX = this.flatPanelPoses[this.topology.centerRight].position.x;

            for (const panel of this.topology.panels) {
                if (panel.side === 'center')
                    continue;

                const panelCenterX = this.flatPanelPoses[panel.panelIndex].position.x;
                const signedDistanceFromApexCenter = panel.side === 'left'
                    ? panelCenterX - leftApexX
                    : panelCenterX - rightApexX;

                absolutePanelYaw[panel.panelIndex] = resolveDeveloperInvertedArcPanelYaw(
                    signedDistanceFromApexCenter,
                    this.arcRadius,
                    this.arcCurvature,
                );
            }
        }

        const hingeTargets = new Float64Array(this.topology.hingeCount);
        for (const panel of this.topology.panels) {
            if (panel.side === 'center')
                continue;
            hingeTargets[panel.hingeIndex] = absolutePanelYaw[panel.panelIndex]
                - absolutePanelYaw[panel.inwardNeighborIndex];
        }

        const resolved = Object.freeze({
            profileId: id,
            absolutePanelYaw,
            hingeTargets,
        });
        this.profileTargetCache.set(id, resolved);
        return resolved;
    }

    setProfile(profileId, animate = true) {
        if (!isSupportedProfile(profileId))
            return false;

        this.profileId = profileId;

        if (animate && (this.state.kind === 'settled' || this.state.kind === 'transition'))
            return this.fanOut(profileId);

        return true;
    }

    setArcProfile({ radius = this.arcRadius, curvature = this.arcCurvature } = {}) {
        this.arcRadius = Math.max(0.25, Number(radius) || this.arcRadius);
        this.arcCurvature = clamp01(curvature);
        this.profileTargetCache.delete('arc');
        return true;
    }

    setFoldedStepAngles(stepAnglesDeg) {
        if (!Array.isArray(stepAnglesDeg) || stepAnglesDeg.length < this.topology.maxStep)
            return false;
        this.stepAnglesDeg = Object.freeze(stepAnglesDeg.map((angle) => Number(angle) || 0));
        this.profileTargetCache.delete('folded');
        return true;
    }

    fanOut(profileId = this.profileId) {
        if (this.state.kind === 'unbound' || this.state.kind === 'disposed')
            return false;

        const resolved = this.resolveProfileTargets(profileId);
        if (!resolved)
            return false;

        this.profileId = resolved.profileId;
        return this.beginTransition(resolved.profileId, resolved.hingeTargets);
    }

    flatten() {
        if (this.state.kind === 'unbound' || this.state.kind === 'disposed')
            return false;
        return this.beginTransition('flat', new Float64Array(this.topology.hingeCount));
    }

    snapFlat() {
        if (this.state.kind === 'disposed')
            return false;

        this.applyExactHingeAngles(new Float64Array(this.hingeNodes.length));
        if (this.state.kind !== 'unbound')
            this.state = Object.freeze({ kind: 'flat' });
        return true;
    }

    beginTransition(destination, targets) {
        const count = this.hingeNodes.length;
        const from = new Float64Array(count);
        let maxDelta = 0;

        for (let hingeIndex = 0; hingeIndex < count; hingeIndex += 1) {
            const current = this.hingeNodes[hingeIndex].rotation.y;
            from[hingeIndex] = current;
            maxDelta = Math.max(maxDelta, Math.abs(targets[hingeIndex] - current));
        }

        if (maxDelta <= TRANSITION_EPSILON) {
            this.applyExactHingeAngles(targets);
            this.state = destination === 'flat'
                ? Object.freeze({ kind: 'flat' })
                : Object.freeze({ kind: 'settled', pose: destination });
            this.onPoseSettled?.(destination);
            return true;
        }

        this.state = {
            kind: 'transition',
            destination,
            elapsed: 0,
            duration: this.transitionDuration,
            from,
            to: Float64Array.from(targets),
        };
        return true;
    }

    update(dt) {
        if (this.state.kind !== 'transition')
            return null;

        const transition = this.state;
        transition.elapsed = Math.min(
            transition.duration,
            transition.elapsed + Math.max(0, Number(dt) || 0),
        );

        const progress = transition.duration <= 0 ? 1 : transition.elapsed / transition.duration;
        const eased = smootherStep01(progress);

        for (let hingeIndex = 0; hingeIndex < this.hingeNodes.length; hingeIndex += 1) {
            this.hingeNodes[hingeIndex].rotation.y = transition.from[hingeIndex]
                + ((transition.to[hingeIndex] - transition.from[hingeIndex]) * eased);
        }

        if (transition.elapsed < transition.duration)
            return null;

        this.applyExactHingeAngles(transition.to);
        this.state = transition.destination === 'flat'
            ? Object.freeze({ kind: 'flat' })
            : Object.freeze({ kind: 'settled', pose: transition.destination });
        this.onPoseSettled?.(transition.destination);
        return transition.destination;
    }

    applyExactHingeAngles(angles) {
        for (let hingeIndex = 0; hingeIndex < this.hingeNodes.length; hingeIndex += 1)
            this.hingeNodes[hingeIndex].rotation.y = Number(angles[hingeIndex]) || 0;
    }

    hasActiveFrameWork() {
        return this.state.kind === 'transition';
    }

    releaseToHostFlat() {
        if (this.state.kind === 'disposed')
            return false;

        if (this.state.kind === 'unbound') {
            this.snapFlat();
            return true;
        }

        this.snapFlat();

        for (let panelIndex = 0; panelIndex < this.sources.length; panelIndex += 1) {
            const source = this.sources[panelIndex];
            const pose = this.flatPanelPoses[panelIndex];
            source.group.parent?.remove(source.group);
            this.hostRoot.add(source.group);
            source.group.position.copy(pose.position);
            source.group.quaternion.copy(pose.quaternion);
            source.group.scale.copy(pose.scale);
        }

        this.detachStructuralNodes();
        this.hostRoot.updateMatrixWorld(true);
        this.state = Object.freeze({ kind: 'unbound' });
        return true;
    }

    detachStructuralNodes() {
        for (const line of this.spineLines)
            line.parent?.remove(line);
        for (const terminal of Object.values(this.terminalNodes))
            terminal.parent?.remove(terminal);
        for (const hinge of this.hingeNodes)
            hinge.parent?.remove(hinge);
        this.virtualCenterRoot?.parent?.remove(this.virtualCenterRoot);
        this.centerRoot = null;
    }

    setDebugVisible(visible) {
        this.debugMode = visible ? 'visible' : 'hidden';
        this.applyDebugVisibility();
    }

    applyDebugVisibility() {
        const visible = this.debugMode === 'visible';
        for (const marker of this.debugMarkerRoots)
            marker.visible = visible;
        for (const marker of this.terminalDebugRoots)
            marker.visible = visible;
        for (const line of this.spineLines)
            line.visible = visible;
    }

    getSnapshot() {
        const profileTargets = this.state.kind === 'unbound' || this.state.kind === 'disposed'
            ? null
            : this.resolveProfileTargets(this.profileId);

        return Object.freeze({
            state: this.state.kind,
            pose: this.state.pose ?? (this.state.kind === 'flat' ? 'flat' : null),
            profileId: this.profileId,
            panelCount: this.topology?.panelCount ?? 0,
            hingeCount: this.topology?.hingeCount ?? 0,
            centerLeft: this.topology?.centerLeft ?? null,
            centerRight: this.topology?.centerRight ?? null,
            classification: this.topology ? formatPanelHingeClassification(this.topology) : '',
            debugMode: this.debugMode,
            hingeAngles: Object.freeze(this.hingeNodes.map((hinge) => hinge.rotation.y)),
            targetPanelYaw: profileTargets
                ? Object.freeze(Array.from(profileTargets.absolutePanelYaw))
                : Object.freeze([]),
            targetHingeAngles: profileTargets
                ? Object.freeze(Array.from(profileTargets.hingeTargets))
                : Object.freeze([]),
        });
    }

    dispose() {
        if (this.state.kind === 'disposed')
            return;

        this.releaseToHostFlat();

        for (const line of this.spineLines) {
            line.parent?.remove(line);
            line.geometry.dispose();
        }
        this.spineLines.length = 0;

        for (const hinge of this.hingeNodes)
            hinge.clear();
        this.hingeNodes.length = 0;

        this.terminalNodes.left.clear();
        this.terminalNodes.right.clear();
        this.virtualCenterRoot?.clear();

        this.sharedDebugSphereGeometry?.dispose();
        this.sharedDebugAxisGeometry?.dispose();
        this.sharedDebugHingeMaterial?.dispose();
        this.sharedDebugAxisMaterial?.dispose();
        this.sharedDebugSpineMaterial?.dispose();

        this.profileTargetCache.clear();
        this.sources.length = 0;
        this.flatPanelPoses.length = 0;
        this.hingeHostPositions.length = 0;
        this.state = Object.freeze({ kind: 'disposed' });
    }
}
