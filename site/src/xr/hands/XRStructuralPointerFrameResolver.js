import * as THREE from "three";

export const XR_STRUCTURAL_POINTER_PHASE = Object.freeze({
    UNAVAILABLE: "unavailable",
    INDEX_POINTING: "index-pointing",
    PINCH_TRANSITION: "pinch-transition",
    PINCH_STRUCTURAL: "pinch-structural",
});

// PASS69.484 — ARK structural pinch support. The production interaction uses
// analytical geometry only. The debug pill/line/spheres are optional developer
// visualization of the same persistent data and never participate in raycasts.
const PINCH_APPROACH_START_METERS = 0.055;
const PINCH_CONTACT_METERS = 0.025;
const PILLAR_RADIUS_SCALE = 1.75;
const INDEX_STABILITY_RADIUS_SCALE = 1.12;
const WEB_ARC_BEND_SCALE = 0.42;
const WEB_ARC_MAX_BEND_METERS = 0.018;
const PILLAR_RADIUS_PADDING_METERS = 0.0025;
const PILLAR_MIN_RADIUS_METERS = 0.010;
const PILLAR_MIN_LENGTH_METERS = 0.035;
const PILLAR_MAX_LENGTH_METERS = 0.125;
const PILLAR_LENGTH_BASE_METERS = 0.020;
const PILLAR_LENGTH_FROM_PINCH_SPAN = 1.35;
const ARC_BEND_AGREEMENT_SCALE = 0.55;
const ARC_BEND_MAX_RADIUS_SCALE = 0.90;
const PATH_SEGMENTS = 12;
const EPSILON_SQ = 1e-10;

function clamp01(value) {
    return THREE.MathUtils.clamp(Number.isFinite(value) ? value : 0, 0, 1);
}

function smooth01(value) {
    const t = clamp01(value);
    return t * t * (3 - 2 * t);
}

function createRecord(handedness) {
    return {
        handedness,
        phase: XR_STRUCTURAL_POINTER_PHASE.UNAVAILABLE,
        pinchInfluence: 0,
        pinchSpan: Number.POSITIVE_INFINITY,
        pillarRadius: PILLAR_MIN_RADIUS_METERS,
        pillarLength: PILLAR_MIN_LENGTH_METERS,
        radialError: 0,
        structuralAgreement: 0,
        confidence: 0,
        arcBend: 0,
        pathT: 0.5,
        structuralRoot: new THREE.Vector3(),
        indexStabilityRadius: PILLAR_MIN_RADIUS_METERS,
        thumbBase: new THREE.Vector3(),
        indexBase: new THREE.Vector3(),
        webAnchor: new THREE.Vector3(),
        webArcMidpoint: new THREE.Vector3(),
        webProjectedCenter: new THREE.Vector3(),
        webEmitterCandidate: new THREE.Vector3(),
        claspAxis: new THREE.Vector3(),
        claspAlignedPoint: new THREE.Vector3(),
        axisStart: new THREE.Vector3(),
        axisEnd: new THREE.Vector3(),
        axisDirection: new THREE.Vector3(0, 0, -1),
        rawPinchCenter: new THREE.Vector3(),
        structuralCenter: new THREE.Vector3(),
        projectedCenter: new THREE.Vector3(),
        resolvedEmitter: new THREE.Vector3(),
        finalEmitter: new THREE.Vector3(),
        finalDirection: new THREE.Vector3(0, 0, -1),
        bendVector: new THREE.Vector3(),
        pathPoints: Array.from({ length: PATH_SEGMENTS + 1 }, () => new THREE.Vector3()),
        webPathPoints: Array.from({ length: PATH_SEGMENTS + 1 }, () => new THREE.Vector3()),
        lastUpdateAtMs: 0,
    };
}

/**
 * Structural pointer-frame resolver (design/dev name: ARK Pillar).
 *
 * This layer deliberately does NOT replace normal index pointing. It derives a
 * stable thumb/index-web corridor plus an adaptive pinch midpoint and publishes
 * a resolved emitter that can gain authority only as thumb/index converge.
 *
 * The centerline follows the proven ArcSpine pattern rather than importing the
 * About presenter: fixed normalized t samples, a line that can be perfectly
 * straight or smoothly bowed, and a resolved point that slides on that path.
 */
export class XRStructuralPointerFrameResolver {
    constructor({ scene } = {}) {
        this.scene = scene ?? null;
        this.left = createRecord("left");
        this.right = createRecord("right");
        this.records = [this.left, this.right];

        this.metaToProx = new THREE.Vector3();
        this.proxToIntermediate = new THREE.Vector3();
        this.baseDirection = new THREE.Vector3();
        this.rawToStart = new THREE.Vector3();
        this.straightProjection = new THREE.Vector3();
        this.perpendicularOffset = new THREE.Vector3();
        this.segment = new THREE.Vector3();
        this.pointToSegment = new THREE.Vector3();
        this.closestScratch = new THREE.Vector3();
        this.bestClosest = new THREE.Vector3();
        this.webChord = new THREE.Vector3();
        this.webChordMid = new THREE.Vector3();
        this.webBendVector = new THREE.Vector3();
        this.webClosestScratch = new THREE.Vector3();
        this.webBestClosest = new THREE.Vector3();
        this.debugAxis = new THREE.Vector3();
        this.debugMid = new THREE.Vector3();
        this.debugQuaternion = new THREE.Quaternion();
        this.debugYAxis = new THREE.Vector3(0, 1, 0);

        this.debugVisible = false;
        this.visuals = new Map();
    }

    getState(handedness) {
        return handedness === "left" ? this.left : handedness === "right" ? this.right : null;
    }

    setDebugVisible(visible) {
        this.debugVisible = visible === true;
        if (this.debugVisible && this.visuals.size === 0)
            this.createDebugVisuals();
        for (const record of this.records)
            this.syncDebugVisual(record);
    }

    getDiagnostics() {
        return this.records.map((record) => ({
            handedness: record.handedness,
            phase: record.phase,
            pinchInfluence: record.pinchInfluence,
            pinchSpan: record.pinchSpan,
            pillarRadius: record.pillarRadius,
            pillarLength: record.pillarLength,
            radialError: record.radialError,
            structuralAgreement: record.structuralAgreement,
            confidence: record.confidence,
            arcBend: record.arcBend,
            pathT: record.pathT,
            indexStabilityRadius: record.indexStabilityRadius,
            structuralRoot: record.structuralRoot.toArray(),
            webArcMidpoint: record.webArcMidpoint.toArray(),
        }));
    }

    syncResolvedAim(handedness, aimState) {
        const record = this.getState(handedness);
        if (!record || !aimState || aimState.phase === "unavailable")
            return;
        if (aimState.origin?.isVector3)
            record.finalEmitter.copy(aimState.origin);
        if (aimState.resolvedDirection?.isVector3)
            record.finalDirection.copy(aimState.resolvedDirection);
        this.syncDebugVisual(record);
    }

    suspend(handedness, nowMs = performance.now()) {
        const record = this.getState(handedness);
        if (!record)
            return null;
        this.markUnavailable(record, nowMs);
        return record;
    }

    resolve(handState, pointerState, nowMs = performance.now()) {
        const record = this.getState(handState?.handedness);
        if (!record)
            return null;

        if (!handState?.hasPriority || pointerState?.phase === "retracted") {
            this.markUnavailable(record, nowMs);
            return record;
        }

        const joints = handState?.joints;
        const thumbMetacarpal = joints?.get?.("thumb-metacarpal");
        const thumbProximal = joints?.get?.("thumb-phalanx-proximal");
        const thumbTip = joints?.get?.("thumb-tip");
        const indexMetacarpal = joints?.get?.("index-finger-metacarpal");
        const indexProximal = joints?.get?.("index-finger-phalanx-proximal");
        const indexIntermediate = joints?.get?.("index-finger-phalanx-intermediate");
        const indexTip = joints?.get?.("index-finger-tip");

        if (!thumbMetacarpal?.valid || !thumbProximal?.valid || !thumbTip?.valid
            || !indexMetacarpal?.valid || !indexProximal?.valid
            || !indexIntermediate?.valid || !indexTip?.valid) {
            this.markUnavailable(record, nowMs);
            return record;
        }

        this.proxToIntermediate.copy(indexIntermediate.position).sub(indexProximal.position);
        this.metaToProx.copy(indexProximal.position).sub(indexMetacarpal.position);
        const proximalLength = this.proxToIntermediate.length();
        const metacarpalLength = this.metaToProx.length();
        if (proximalLength * proximalLength < EPSILON_SQ || metacarpalLength * metacarpalLength < EPSILON_SQ) {
            this.markUnavailable(record, nowMs);
            return record;
        }
        this.proxToIntermediate.multiplyScalar(1 / proximalLength);
        this.metaToProx.multiplyScalar(1 / metacarpalLength);
        this.baseDirection.copy(this.proxToIntermediate).multiplyScalar(0.76)
            .addScaledVector(this.metaToProx, 0.24);
        if (this.baseDirection.lengthSq() < EPSILON_SQ) {
            this.markUnavailable(record, nowMs);
            return record;
        }
        this.baseDirection.normalize();
        record.axisDirection.copy(this.baseDirection);

        // PASS69.485 — root the structural ray at the index-base/MCP region.
        // The base is deliberately skeletal and stable; the visible emitter may
        // move along this ray, but the pointer body no longer originates at a tip.
        record.structuralRoot.copy(indexMetacarpal.position).lerp(indexProximal.position, 0.24);
        record.indexBase.copy(record.structuralRoot);
        record.thumbBase.copy(thumbMetacarpal.position).lerp(thumbProximal.position, 0.28);
        record.webAnchor.copy(record.structuralRoot);
        record.axisStart.copy(record.structuralRoot);

        record.rawPinchCenter.copy(thumbTip.position).add(indexTip.position).multiplyScalar(0.5);
        record.pinchSpan = thumbTip.position.distanceTo(indexTip.position);
        record.pinchInfluence = smooth01(
            (PINCH_APPROACH_START_METERS - record.pinchSpan)
            / (PINCH_APPROACH_START_METERS - PINCH_CONTACT_METERS),
        );

        const indexRadius = Math.max(0.001, Number(indexProximal.radius) || 0.008);
        const thumbRadius = Math.max(0.001, Number(thumbProximal.radius) || 0.008);
        record.pillarRadius = Math.max(
            PILLAR_MIN_RADIUS_METERS,
            Math.max(indexRadius, thumbRadius) * PILLAR_RADIUS_SCALE + PILLAR_RADIUS_PADDING_METERS,
        );
        record.indexStabilityRadius = Math.max(
            PILLAR_MIN_RADIUS_METERS,
            indexRadius * INDEX_STABILITY_RADIUS_SCALE + PILLAR_RADIUS_PADDING_METERS,
        );

        // A second anatomical arc spans thumb base -> index base. It is the stable
        // web reference requested for pinch-origin support. No mesh/webbing search.
        this.buildWebPath(record);
        this.resolveClosestPointOnWeb(record, record.rawPinchCenter);

        // The web anchor defines a stable infinite structural line. Project the
        // live pinch midpoint onto that line, then CENTER the ARK pill around the
        // projection. The pill expands/contracts from the actual thumb-index span,
        // so the emitter sphere stays near the middle instead of riding an endpoint.
        this.rawToStart.copy(record.rawPinchCenter).sub(record.webAnchor);
        const axialDistance = this.rawToStart.dot(record.axisDirection);
        record.structuralCenter.copy(record.webAnchor).addScaledVector(record.axisDirection, axialDistance);
        record.pillarLength = THREE.MathUtils.clamp(
            PILLAR_LENGTH_BASE_METERS + record.pinchSpan * PILLAR_LENGTH_FROM_PINCH_SPAN,
            PILLAR_MIN_LENGTH_METERS,
            PILLAR_MAX_LENGTH_METERS,
        );
        record.axisStart.copy(record.structuralCenter).addScaledVector(record.axisDirection, -record.pillarLength * 0.5);
        record.axisEnd.copy(record.structuralCenter).addScaledVector(record.axisDirection, record.pillarLength * 0.5);

        // Straight-axis disagreement determines how much the ArcSpine-style
        // centerline may bow toward the live pinch aperture. If fingertips disagree
        // strongly with stable structure, the path straightens around the same center.
        this.straightProjection.copy(record.structuralCenter);
        this.perpendicularOffset.copy(record.rawPinchCenter).sub(this.straightProjection);
        const straightRadialError = this.perpendicularOffset.length();
        const agreementStart = record.pillarRadius * 0.35;
        const agreementEnd = record.pillarRadius * 1.35;
        record.structuralAgreement = 1 - smooth01(
            (straightRadialError - agreementStart) / Math.max(1e-5, agreementEnd - agreementStart),
        );

        const bendLimit = record.pillarRadius * ARC_BEND_MAX_RADIUS_SCALE;
        const bendLength = Math.min(straightRadialError, bendLimit)
            * ARC_BEND_AGREEMENT_SCALE
            * record.structuralAgreement
            * record.pinchInfluence;
        if (straightRadialError > 1e-5)
            record.bendVector.copy(this.perpendicularOffset).multiplyScalar(bendLength / straightRadialError);
        else
            record.bendVector.set(0, 0, 0);
        record.arcBend = bendLength;

        this.buildPath(record);
        this.resolveClosestPoint(record, record.rawPinchCenter);

        // Thumb-base -> clasp is the live pinch-origin spine. The web midpoint is
        // stable anatomical support; the clasp center is adaptive. Their blend is
        // bounded by pinch progression and structural agreement, then published as
        // an emitter candidate. XRIndexAimResolver projects it onto the final
        // index-base structural ray so it cannot create a second steering axis.
        record.claspAxis.copy(record.rawPinchCenter).sub(record.thumbBase);
        const claspLength = record.claspAxis.length();
        if (claspLength > 1e-5) {
            record.claspAxis.multiplyScalar(1 / claspLength);
            const claspT = THREE.MathUtils.lerp(0.58, 0.96, record.pinchInfluence);
            record.claspAlignedPoint.copy(record.thumbBase).addScaledVector(record.claspAxis, claspLength * claspT);
        }
        else {
            record.claspAlignedPoint.copy(record.webArcMidpoint);
        }
        const webAgreement = 1 - smooth01(
            record.webProjectedCenter.distanceTo(record.rawPinchCenter)
            / Math.max(record.pillarRadius * 1.65, 1e-5),
        );
        const adaptiveWebInfluence = clamp01(
            record.pinchInfluence * (0.72 + webAgreement * 0.28),
        );
        record.webEmitterCandidate.copy(record.webArcMidpoint)
            .lerp(record.claspAlignedPoint, adaptiveWebInfluence);
        record.resolvedEmitter.copy(record.projectedCenter)
            .lerp(record.webEmitterCandidate, record.pinchInfluence);
        record.finalEmitter.copy(record.resolvedEmitter);

        // Confidence says whether the adaptive aperture agrees with the stable
        // skeletal corridor. The final active emitter is still projected onto the
        // one structural ray downstream; this candidate never becomes a second ray.
        const radialAgreement = 1 - smooth01(
            (record.radialError - record.pillarRadius * 0.35)
            / Math.max(1e-5, record.pillarRadius * 1.25),
        );
        record.confidence = clamp01(
            0.48
            + record.structuralAgreement * 0.28
            + radialAgreement * 0.24,
        );

        if (record.pinchInfluence <= 0.015)
            record.phase = XR_STRUCTURAL_POINTER_PHASE.INDEX_POINTING;
        else if (handState.pinch || record.pinchInfluence >= 0.92)
            record.phase = XR_STRUCTURAL_POINTER_PHASE.PINCH_STRUCTURAL;
        else
            record.phase = XR_STRUCTURAL_POINTER_PHASE.PINCH_TRANSITION;

        record.lastUpdateAtMs = nowMs;
        this.syncDebugVisual(record);
        return record;
    }

    buildWebPath(record) {
        const points = record.webPathPoints;
        this.webChord.copy(record.indexBase).sub(record.thumbBase);
        const chordLength = this.webChord.length();
        if (chordLength < 1e-5) {
            for (const point of points)
                point.copy(record.thumbBase);
            record.webArcMidpoint.copy(record.thumbBase);
            return;
        }
        this.webChord.multiplyScalar(1 / chordLength);
        this.webChordMid.copy(record.thumbBase).add(record.indexBase).multiplyScalar(0.5);
        this.webBendVector.copy(record.rawPinchCenter).sub(this.webChordMid);
        this.webBendVector.addScaledVector(this.webChord, -this.webBendVector.dot(this.webChord));
        const rawBendLength = this.webBendVector.length();
        const bendLength = Math.min(WEB_ARC_MAX_BEND_METERS, rawBendLength * WEB_ARC_BEND_SCALE);
        if (rawBendLength > 1e-5)
            this.webBendVector.multiplyScalar(bendLength / rawBendLength);
        else
            this.webBendVector.set(0, 0, 0);

        for (let i = 0; i <= PATH_SEGMENTS; i++) {
            const t = i / PATH_SEGMENTS;
            const bow = Math.sin(Math.PI * t);
            points[i].copy(record.thumbBase)
                .lerp(record.indexBase, t)
                .addScaledVector(this.webBendVector, bow);
        }
        record.webArcMidpoint.copy(points[Math.floor(PATH_SEGMENTS * 0.5)]);
    }

    resolveClosestPointOnWeb(record, point) {
        let bestDistanceSq = Number.POSITIVE_INFINITY;
        const points = record.webPathPoints;
        for (let i = 0; i < PATH_SEGMENTS; i++) {
            const a = points[i];
            const b = points[i + 1];
            this.segment.copy(b).sub(a);
            const segmentLengthSq = this.segment.lengthSq();
            if (segmentLengthSq < EPSILON_SQ)
                continue;
            this.pointToSegment.copy(point).sub(a);
            const localT = THREE.MathUtils.clamp(this.pointToSegment.dot(this.segment) / segmentLengthSq, 0, 1);
            this.webClosestScratch.copy(a).addScaledVector(this.segment, localT);
            const distanceSq = this.webClosestScratch.distanceToSquared(point);
            if (distanceSq < bestDistanceSq) {
                bestDistanceSq = distanceSq;
                this.webBestClosest.copy(this.webClosestScratch);
            }
        }
        record.webProjectedCenter.copy(this.webBestClosest);
    }

    buildPath(record) {
        const points = record.pathPoints;
        for (let i = 0; i <= PATH_SEGMENTS; i++) {
            const t = i / PATH_SEGMENTS;
            const bow = Math.sin(Math.PI * t);
            points[i].copy(record.axisStart)
                .addScaledVector(record.axisDirection, record.pillarLength * t)
                .addScaledVector(record.bendVector, bow);
        }
    }

    resolveClosestPoint(record, point) {
        let bestDistanceSq = Number.POSITIVE_INFINITY;
        let bestT = 0.5;
        const points = record.pathPoints;
        for (let i = 0; i < PATH_SEGMENTS; i++) {
            const a = points[i];
            const b = points[i + 1];
            this.segment.copy(b).sub(a);
            const segmentLengthSq = this.segment.lengthSq();
            if (segmentLengthSq < EPSILON_SQ)
                continue;
            this.pointToSegment.copy(point).sub(a);
            const localT = THREE.MathUtils.clamp(this.pointToSegment.dot(this.segment) / segmentLengthSq, 0, 1);
            this.closestScratch.copy(a).addScaledVector(this.segment, localT);
            const distanceSq = this.closestScratch.distanceToSquared(point);
            if (distanceSq < bestDistanceSq) {
                bestDistanceSq = distanceSq;
                this.bestClosest.copy(this.closestScratch);
                bestT = (i + localT) / PATH_SEGMENTS;
            }
        }
        record.projectedCenter.copy(this.bestClosest);
        record.resolvedEmitter.copy(this.bestClosest);
        record.radialError = Math.sqrt(Math.max(0, bestDistanceSq));
        record.pathT = bestT;
    }

    markUnavailable(record, nowMs) {
        record.phase = XR_STRUCTURAL_POINTER_PHASE.UNAVAILABLE;
        record.pinchInfluence = 0;
        record.pinchSpan = Number.POSITIVE_INFINITY;
        record.radialError = 0;
        record.structuralAgreement = 0;
        record.confidence = 0;
        record.arcBend = 0;
        record.pathT = 0.5;
        record.finalEmitter.set(0, 0, 0);
        record.finalDirection.set(0, 0, -1);
        record.lastUpdateAtMs = nowMs;
        this.syncDebugVisual(record);
    }

    createDebugVisuals() {
        if (!this.scene)
            return;
        for (const side of ["left", "right"]) {
            const root = new THREE.Group();
            root.name = `XRArkStructuralDebug_${side}`;
            root.visible = false;
            root.userData.ignoreXRRaycast = true;
            root.userData.jamosXRInputActive = false;

            const linePositions = new Float32Array((PATH_SEGMENTS + 1) * 3);
            const lineGeometry = new THREE.BufferGeometry();
            lineGeometry.setAttribute("position", new THREE.BufferAttribute(linePositions, 3));
            const line = new THREE.Line(lineGeometry, new THREE.LineBasicMaterial({
                color: 0x4fb9ff,
                transparent: true,
                opacity: 0.85,
                depthTest: false,
                depthWrite: false,
                toneMapped: false,
            }));
            line.frustumCulled = false;
            line.renderOrder = 24010;
            line.raycast = () => {};

            // Debug-only analytical pill shell: cylinder + endcaps. Production
            // interaction never reads these meshes.
            const shell = new THREE.Group();
            const shellMaterial = new THREE.MeshBasicMaterial({
                color: 0x63ff9d,
                transparent: true,
                opacity: 0.12,
                depthTest: false,
                depthWrite: false,
                side: THREE.DoubleSide,
                toneMapped: false,
            });
            const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12, 1, true), shellMaterial);
            const capGeometry = new THREE.SphereGeometry(1, 10, 6);
            const capA = new THREE.Mesh(capGeometry, shellMaterial);
            const capB = new THREE.Mesh(capGeometry, shellMaterial);
            cylinder.raycast = () => {};
            capA.raycast = () => {};
            capB.raycast = () => {};
            shell.add(cylinder, capA, capB);

            const webPositions = new Float32Array((PATH_SEGMENTS + 1) * 3);
            const webGeometry = new THREE.BufferGeometry();
            webGeometry.setAttribute("position", new THREE.BufferAttribute(webPositions, 3));
            const webLine = new THREE.Line(webGeometry, new THREE.LineBasicMaterial({
                color: 0x33ffd7, transparent: true, opacity: 0.86, depthTest: false, depthWrite: false, toneMapped: false,
            }));
            webLine.frustumCulled = false;
            webLine.renderOrder = 24011;
            webLine.raycast = () => {};

            const webMidpoint = new THREE.Mesh(
                new THREE.SphereGeometry(0.007, 12, 8),
                new THREE.MeshBasicMaterial({ color: 0x33ffd7, depthTest: false, depthWrite: false, toneMapped: false }),
            );
            webMidpoint.raycast = () => {};

            const indexAnchor = new THREE.Mesh(
                new THREE.SphereGeometry(1, 12, 8),
                new THREE.MeshBasicMaterial({ color: 0x63ff9d, transparent: true, opacity: 0.32, depthTest: false, depthWrite: false, toneMapped: false }),
            );
            indexAnchor.raycast = () => {};

            const emitter = new THREE.Mesh(
                new THREE.SphereGeometry(0.006, 12, 8),
                new THREE.MeshBasicMaterial({ color: 0xff9f2f, depthTest: false, depthWrite: false, toneMapped: false }),
            );
            emitter.raycast = () => {};
            const rawMidpoint = new THREE.Mesh(
                new THREE.SphereGeometry(0.0035, 10, 6),
                new THREE.MeshBasicMaterial({ color: 0xfff06a, depthTest: false, depthWrite: false, toneMapped: false }),
            );
            rawMidpoint.raycast = () => {};

            root.add(shell, line, webLine, webMidpoint, indexAnchor, emitter, rawMidpoint);
            this.scene.add(root);
            this.visuals.set(side, { root, shell, cylinder, capA, capB, line, linePositions, webLine, webPositions, webMidpoint, indexAnchor, emitter, rawMidpoint });
        }
    }

    syncDebugVisual(record) {
        const visual = this.visuals.get(record.handedness);
        if (!visual)
            return;
        const visible = this.debugVisible && record.phase !== XR_STRUCTURAL_POINTER_PHASE.UNAVAILABLE;
        visual.root.visible = visible;
        if (!visible)
            return;

        const points = record.pathPoints;
        for (let i = 0; i <= PATH_SEGMENTS; i++) {
            const i3 = i * 3;
            visual.linePositions[i3] = points[i].x;
            visual.linePositions[i3 + 1] = points[i].y;
            visual.linePositions[i3 + 2] = points[i].z;
        }
        visual.line.geometry.getAttribute("position").needsUpdate = true;
        visual.line.geometry.computeBoundingSphere();

        const webPoints = record.webPathPoints;
        for (let i = 0; i <= PATH_SEGMENTS; i++) {
            const i3 = i * 3;
            visual.webPositions[i3] = webPoints[i].x;
            visual.webPositions[i3 + 1] = webPoints[i].y;
            visual.webPositions[i3 + 2] = webPoints[i].z;
        }
        visual.webLine.geometry.getAttribute("position").needsUpdate = true;
        visual.webLine.geometry.computeBoundingSphere();
        visual.webMidpoint.position.copy(record.webArcMidpoint);
        visual.indexAnchor.position.copy(record.structuralRoot);
        visual.indexAnchor.scale.setScalar(record.indexStabilityRadius);

        visual.emitter.position.copy(record.finalEmitter);
        visual.rawMidpoint.position.copy(record.rawPinchCenter);

        this.debugAxis.copy(record.axisEnd).sub(record.axisStart);
        const length = this.debugAxis.length();
        if (length > 1e-5) {
            this.debugAxis.multiplyScalar(1 / length);
            this.debugMid.copy(record.axisStart).add(record.axisEnd).multiplyScalar(0.5);
            this.debugQuaternion.setFromUnitVectors(this.debugYAxis, this.debugAxis);
            visual.shell.position.copy(this.debugMid);
            visual.shell.quaternion.copy(this.debugQuaternion);
            visual.cylinder.scale.set(record.pillarRadius, length, record.pillarRadius);
            visual.cylinder.position.set(0, 0, 0);
            visual.capA.position.set(0, -length * 0.5, 0);
            visual.capB.position.set(0, length * 0.5, 0);
            visual.capA.scale.setScalar(record.pillarRadius);
            visual.capB.scale.setScalar(record.pillarRadius);
        }
    }

    reset() {
        for (const record of this.records)
            this.markUnavailable(record, 0);
    }

    dispose() {
        for (const visual of this.visuals.values()) {
            visual.root.removeFromParent?.();
            visual.line.geometry?.dispose?.();
            visual.line.material?.dispose?.();
            visual.webLine.geometry?.dispose?.();
            visual.webLine.material?.dispose?.();
            visual.webMidpoint.geometry?.dispose?.();
            visual.webMidpoint.material?.dispose?.();
            visual.indexAnchor.geometry?.dispose?.();
            visual.indexAnchor.material?.dispose?.();
            visual.cylinder.geometry?.dispose?.();
            visual.cylinder.material?.dispose?.();
            visual.capA.geometry?.dispose?.();
            visual.emitter.geometry?.dispose?.();
            visual.emitter.material?.dispose?.();
            visual.rawMidpoint.geometry?.dispose?.();
            visual.rawMidpoint.material?.dispose?.();
        }
        this.visuals.clear();
    }
}
