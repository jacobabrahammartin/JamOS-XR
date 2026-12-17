import * as THREE from "three";
import { XRDirectTouchRegionTransformAtlas } from "./XRDirectTouchRegionTransformAtlas.js";

export const XR_HAND_DIRECT_POKE_INTERACTION_TYPE = "direct-poke";

const DEFAULT_PROXIMITY_METERS = 0.035;
const DEFAULT_CONTACT_PADDING_METERS = 0.0025;
const DEFAULT_PRESS_DEPTH_METERS = 0.005;
const DEFAULT_RELEASE_METERS = 0.018;
const DEFAULT_BEHIND_RELEASE_METERS = 0.035;
const DEFAULT_LATERAL_PADDING_METERS = 0.006;
const DEFAULT_MIN_APPROACH_SPEED_METERS_PER_SECOND = 0.012;
const DEFAULT_REGION_RADIUS_METERS = 0.5;
const PRIORITY_SCORE_SCALE = 1000;
const MIN_SCALE = 1e-5;
const DEFAULT_SURFACE_SCROLL_COMMIT_METERS = 0.012;
const SURFACE_SCROLL_FINGER_TIPS = Object.freeze([
    "index-finger-tip",
    "middle-finger-tip",
    "ring-finger-tip",
    "pinky-finger-tip",
]);

function createHandRecord(handedness) {
    return {
        handedness,
        sourceId: `hand:${handedness}`,
        phase: "idle",
        targetId: null,
        target: null,
        object: null,
        contactFromFront: false,
        activatedThisContact: false,
        semanticHoverActive: false,
        surfaceScrollCaptured: false,
        surfaceScrollStartY: 0,
        surfaceScrollLastY: 0,
        surfaceScrollStartPalmY: 0,
        surfaceScrollLastPalmY: 0,
        surfaceScrollLastSampleAtMs: 0,
        surfaceTapArmed: false,
        lastPressMovePosition: new THREE.Vector3(),
        lastPressMoveValid: false,
        lastTransitionAtMs: 0,
    };
}

function sameRoots(a, b) {
    const aa = a ?? [];
    const bb = b ?? [];
    if (aa.length !== bb.length)
        return false;
    for (let i = 0; i < aa.length; i++) {
        if (aa[i] !== bb[i])
            return false;
    }
    return true;
}

function finitePositive(value, fallback) {
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? number : fallback;
}

export class XRPhysicalPokeSystem {
    enabled = true;
    left = createHandRecord("left");
    right = createHandRecord("right");
    records = [this.left, this.right];
    candidateRevision = -1;
    candidateScopeRoots = [];
    candidates = [];
    regions = [];
    regionByRoot = new Map();
    regionTransformAtlas = new XRDirectTouchRegionTransformAtlas();
    targetOwners = new Map();
    inverseMatrix = new THREE.Matrix4();
    localTip = new THREE.Vector3();
    regionWorldScale = new THREE.Vector3();
    frontNormal = new THREE.Vector3();
    fingerLocal = new THREE.Vector3();
    palmLocal = new THREE.Vector3();
    bestTarget = null;
    bestObject = null;
    bestProfile = null;
    bestDistanceSq = Number.POSITIVE_INFINITY;
    bestFrontDistanceMeters = Number.POSITIVE_INFINITY;
    bestContact = false;
    bestPress = false;
    bestContactFromFront = false;
    evalDistanceSq = Number.POSITIVE_INFINITY;
    evalFrontDistanceMeters = Number.POSITIVE_INFINITY;
    evalContact = false;
    evalPress = false;
    evalWithinRelease = false;
    evalContactFromFront = false;
    evalInwardSpeed = 0;

    getRecord(handedness) {
        return handedness === "left" ? this.left : handedness === "right" ? this.right : null;
    }

    getDiagnostics() {
        const hands = [];
        let active = false;
        for (let i = 0; i < this.records.length; i++) {
            const record = this.records[i];
            if (record.phase !== "idle")
                active = true;
            hands.push({
                handedness: record.handedness,
                phase: record.phase,
                targetId: record.targetId,
                contactFromFront: record.contactFromFront,
                activatedThisContact: record.activatedThisContact,
                surfaceScrollCaptured: record.surfaceScrollCaptured,
            });
        }
        return {
            enabled: this.enabled,
            active,
            candidateCount: this.candidates.length,
            broadPhaseRegionCount: this.regions.length,
            regionTransformAtlas: this.regionTransformAtlas.getDiagnostics(),
            hands,
        };
    }

    update(handState, scopeRoots, registry, arbiter, queue, now = performance.now(), transformFrameId = now) {
        const record = this.getRecord(handState?.handedness);
        if (!record)
            return null;

        if (!this.enabled
            || !handState?.hasPriority
            || handState?.capabilities?.directTouchValid !== true) {
            this.cancelRecord(record, queue, now, "hand-direct-touch-unavailable", arbiter);
            return null;
        }

        this.refreshCandidates(registry, scopeRoots);
        this.regionTransformAtlas.beginFrame(transformFrameId);
        if (!this.candidates.length) {
            this.cancelRecord(record, queue, now, "no-direct-poke-targets", arbiter);
            return null;
        }

        const tip = handState.filteredIndexTipPosition ?? handState.indexTipPosition;
        if (!tip) {
            this.cancelRecord(record, queue, now, "missing-index-tip", arbiter);
            return null;
        }
        const tipRadius = finitePositive(handState.indexTipRadius, 0.008);

        // A contact owns its target until the release envelope is crossed. This
        // prevents neighboring keyboard keys or adjacent card surfaces from
        // stealing the finger while the user is physically pressing one target.
        if (record.target && record.object && (record.phase === "contact" || record.phase === "pressed" || record.phase === "scroll")) {
            const profile = record.target.directPoke ?? {};
            const eligible = this.isTargetEligible(record.target, record.object, profile, handState, arbiter, record.sourceId);
            if (eligible && this.evaluateCandidate(record.object, profile, handState, tip, tipRadius, true, transformFrameId)) {
                if (this.evalWithinRelease) {
                    this.advanceOwnedContact(record, profile, handState, queue, now, arbiter);
                    return record.target;
                }
            }
            if (record.target?.directSurfaceScroll?.activateOnTap === true
                && !record.surfaceScrollCaptured
                && record.surfaceTapArmed
                && !record.activatedThisContact
                && typeof record.target?.activate === "function") {
                this.activateContact(record, handState, queue, now);
            }
            this.endContact(record, queue, now, "contact-release-envelope-crossed", arbiter);
        }

        this.findBestCandidate(handState, tip, tipRadius, arbiter, transformFrameId);
        if (!this.bestTarget || !this.bestObject) {
            this.endHover(record, queue, now, "no-proximity-target", arbiter);
            return null;
        }

        if (record.targetId !== this.bestTarget.id) {
            this.endHover(record, queue, now, "proximity-target-changed", arbiter);
            this.beginHover(record, this.bestTarget, this.bestObject, queue, handState, now);
        }

        if (this.bestContact) {
            this.beginContact(record, handState, queue, now, this.bestContactFromFront);
            if (record.target?.directSurfaceScroll) {
                record.surfaceTapArmed = record.surfaceTapArmed || (this.bestPress && record.contactFromFront);
                this.advanceOwnedContact(record, this.bestProfile ?? {}, handState, queue, now, arbiter);
            }
            else if (this.bestPress)
                this.activateContact(record, handState, queue, now);
        }
        return record.target;
    }

    refreshCandidates(registry, scopeRoots) {
        const revision = Number(registry?.getRevision?.() ?? -1);
        const roots = scopeRoots ?? [];
        if (revision === this.candidateRevision && sameRoots(roots, this.candidateScopeRoots))
            return;

        this.candidateRevision = revision;
        this.candidateScopeRoots = roots.slice();
        this.candidates.length = 0;
        this.regions.length = 0;
        this.regionByRoot.clear();

        const objects = registry?.getRaycastObjectsForRoots?.(
            roots,
            "hand",
            XR_HAND_DIRECT_POKE_INTERACTION_TYPE,
        ) ?? [];

        for (let i = 0; i < objects.length; i++) {
            const object = objects[i];
            const target = registry?.getTargetForObject?.(object) ?? null;
            const profile = target?.directPoke ?? null;
            if (!target || !profile)
                continue;
            const regionRoot = profile.regionRoot?.isObject3D
                ? profile.regionRoot
                : target.root?.isObject3D
                    ? target.root
                    : object;
            let regionIndex = this.regionByRoot.get(regionRoot);
            if (regionIndex == null) {
                regionIndex = this.regions.length;
                this.regionByRoot.set(regionRoot, regionIndex);
                this.regions.push({
                    root: regionRoot,
                    radiusMeters: finitePositive(profile.regionRadiusMeters, DEFAULT_REGION_RADIUS_METERS),
                    active: false,
                });
            }
            else {
                const region = this.regions[regionIndex];
                region.radiusMeters = Math.max(
                    region.radiusMeters,
                    finitePositive(profile.regionRadiusMeters, DEFAULT_REGION_RADIUS_METERS),
                );
            }
            this.candidates.push({ object, target, profile, regionIndex });
        }
    }

    updateBroadPhaseRegions(tip, tipRadius, transformFrameId) {
        for (let i = 0; i < this.regions.length; i++) {
            const region = this.regions[i];
            const root = region.root;
            if (!root || root.visible === false) {
                region.active = false;
                continue;
            }
            // PASS69.509 — region-root world transforms are shared across the two
            // independent hand lanes for this XR transform frame. The atlas only
            // answers broad-phase proximity; exact per-hand target/contact logic
            // below remains authoritative and unchanged.
            region.active = this.regionTransformAtlas.isRegionNearTip(
                root,
                region.radiusMeters,
                tip,
                tipRadius,
                DEFAULT_PROXIMITY_METERS,
                transformFrameId,
            );
        }
    }

    findBestCandidate(handState, tip, tipRadius, arbiter, transformFrameId) {
        this.bestTarget = null;
        this.bestObject = null;
        this.bestProfile = null;
        this.bestDistanceSq = Number.POSITIVE_INFINITY;
        this.bestFrontDistanceMeters = Number.POSITIVE_INFINITY;
        this.bestContact = false;
        this.bestPress = false;
        this.bestContactFromFront = false;

        this.updateBroadPhaseRegions(tip, tipRadius, transformFrameId);
        let bestScore = -Infinity;
        const sourceId = `hand:${handState.handedness}`;
        for (let i = 0; i < this.candidates.length; i++) {
            const candidate = this.candidates[i];
            if (!this.regions[candidate.regionIndex]?.active)
                continue;
            const { target, object, profile } = candidate;
            if (!this.isTargetEligible(target, object, profile, handState, arbiter, sourceId))
                continue;
            try {
                if (typeof profile.isCandidate === "function" && profile.isCandidate(handState, target, object) === false)
                    continue;
            }
            catch {
                continue;
            }
            if (!this.evaluateCandidate(object, profile, handState, tip, tipRadius, false, transformFrameId))
                continue;
            const proximityMeters = finitePositive(profile.proximityMeters, DEFAULT_PROXIMITY_METERS) + tipRadius;
            if (this.evalDistanceSq > proximityMeters * proximityMeters)
                continue;
            const directPriority = Number(profile.priority);
            const scorePriority = Number.isFinite(directPriority) ? directPriority : (Number(target.priority) || 0);
            const score = scorePriority * PRIORITY_SCORE_SCALE - this.evalDistanceSq;
            if (score <= bestScore)
                continue;
            bestScore = score;
            this.bestTarget = target;
            this.bestObject = object;
            this.bestProfile = profile;
            this.bestDistanceSq = this.evalDistanceSq;
            this.bestFrontDistanceMeters = this.evalFrontDistanceMeters;
            this.bestContact = this.evalContact;
            this.bestPress = this.evalPress;
            this.bestContactFromFront = this.evalContactFromFront;
        }
    }

    isTargetEligible(target, object, profile, handState, arbiter, sourceId) {
        if (!target || !object)
            return false;
        // PASS69.469 — developer proxy visibility is presentation-only. A designated
        // private interaction proxy may stay semantically touchable while its debug
        // visual is hidden. Ordinary unavailable/hidden surfaces still reject touch.
        if (object.visible === false && profile?.allowHiddenInteractionProxy !== true)
            return false;
        if (object.userData?.ignoreXRRaycast === true || object.userData?.jamosXRInputActive === false)
            return false;
        try {
            if (typeof target.isEnabled === "function" && target.isEnabled({
                modality: "hand",
                interactionType: XR_HAND_DIRECT_POKE_INTERACTION_TYPE,
                handedness: handState?.handedness ?? "none",
            }) === false)
                return false;
        }
        catch {
            return false;
        }
        try {
            if (typeof profile.isEnabled === "function" && profile.isEnabled(handState, target, object) === false)
                return false;
        }
        catch {
            return false;
        }
        const localOwner = this.targetOwners.get(target.id);
        if (localOwner && localOwner !== sourceId)
            return false;
        const arbiterOwner = arbiter?.getLockOwner?.(target.id) ?? null;
        if (arbiterOwner?.sourceId && arbiterOwner.sourceId !== sourceId)
            return false;
        return true;
    }

    evaluateCandidate(object, profile, handState, tip, tipRadius, releaseMode, transformFrameId) {
        const geometry = object?.geometry;
        if (!geometry)
            return false;
        try {
            if (!geometry.boundingBox)
                geometry.computeBoundingBox();
        }
        catch {
            return false;
        }
        const box = geometry.boundingBox;
        if (!box || box.isEmpty())
            return false;

        // PASS69.509 — reuse the same current-frame target transform sample that
        // the region atlas exposes to both hands. If the atlas cannot certify the
        // sample, immediately fall back to the previous direct world-matrix path.
        const transformSample = this.regionTransformAtlas.sample(object, transformFrameId);
        let elements;
        let sx;
        let sy;
        let sz;
        if (transformSample) {
            elements = object.matrixWorld.elements;
            sx = transformSample.scaleX;
            sy = transformSample.scaleY;
            sz = transformSample.scaleZ;
        }
        else {
            object.updateWorldMatrix?.(true, false);
            elements = object.matrixWorld.elements;
            sx = Math.hypot(elements[0], elements[1], elements[2]);
            sy = Math.hypot(elements[4], elements[5], elements[6]);
            sz = Math.hypot(elements[8], elements[9], elements[10]);
        }
        const minScale = Math.max(MIN_SCALE, Math.min(sx || 1, sy || 1, sz || 1));
        const zScale = Math.max(MIN_SCALE, sz || 1);

        this.inverseMatrix.copy(object.matrixWorld).invert();
        this.localTip.copy(tip).applyMatrix4(this.inverseMatrix);

        const dx = this.localTip.x < box.min.x ? box.min.x - this.localTip.x
            : this.localTip.x > box.max.x ? this.localTip.x - box.max.x
                : 0;
        const dy = this.localTip.y < box.min.y ? box.min.y - this.localTip.y
            : this.localTip.y > box.max.y ? this.localTip.y - box.max.y
                : 0;
        const dz = this.localTip.z < box.min.z ? box.min.z - this.localTip.z
            : this.localTip.z > box.max.z ? this.localTip.z - box.max.z
                : 0;
        this.evalDistanceSq = (dx * dx + dy * dy + dz * dz) * minScale * minScale;

        const lateralPaddingLocal = (tipRadius + finitePositive(profile.lateralPaddingMeters, DEFAULT_LATERAL_PADDING_METERS)) / minScale;
        const lateralInside = this.localTip.x >= box.min.x - lateralPaddingLocal
            && this.localTip.x <= box.max.x + lateralPaddingLocal
            && this.localTip.y >= box.min.y - lateralPaddingLocal
            && this.localTip.y <= box.max.y + lateralPaddingLocal;

        const frontDistanceLocal = this.localTip.z - box.max.z;
        this.evalFrontDistanceMeters = frontDistanceLocal * zScale;
        this.frontNormal.set(elements[8], elements[9], elements[10]);
        if (this.frontNormal.lengthSq() > 1e-10)
            this.frontNormal.normalize();
        else
            this.frontNormal.set(0, 0, 1);
        this.evalInwardSpeed = -(handState?.velocity?.dot?.(this.frontNormal) ?? 0);

        const contactPadding = finitePositive(profile.contactPaddingMeters, DEFAULT_CONTACT_PADDING_METERS);
        const pressDepth = finitePositive(profile.pressDepthMeters, DEFAULT_PRESS_DEPTH_METERS);
        const releaseMeters = finitePositive(profile.releaseMeters, DEFAULT_RELEASE_METERS);
        const behindReleaseMeters = finitePositive(profile.behindReleaseMeters, DEFAULT_BEHIND_RELEASE_METERS);
        const contactFrontLimit = tipRadius + contactPadding;
        const releaseFrontLimit = tipRadius + releaseMeters;
        const behindContactLimit = Math.max(tipRadius + pressDepth * 2.5, 0.018);
        const behindReleaseLimit = tipRadius + behindReleaseMeters;

        // Initial acquisition must occur from the visible/front side of the
        // surface. Once contact owns the target, the wider release envelope may
        // extend behind the plane so natural fingertip penetration does not drop
        // capture. This prevents a newly reacquired/teleported hand behind a UI
        // plane from manufacturing a press.
        const frontEntryTolerance = Math.max(contactPadding, 0.006);
        this.evalContactFromFront = lateralInside && this.evalFrontDistanceMeters >= -frontEntryTolerance;
        this.evalContact = lateralInside
            && this.evalFrontDistanceMeters <= contactFrontLimit
            && this.evalFrontDistanceMeters >= -behindContactLimit;
        const minimumApproachSpeed = finitePositive(profile.minApproachSpeedMetersPerSecond, DEFAULT_MIN_APPROACH_SPEED_METERS_PER_SECOND);
        const surfacePenetration = tipRadius - this.evalFrontDistanceMeters;
        this.evalPress = this.evalContact
            && this.evalContactFromFront
            && surfacePenetration >= pressDepth
            && (this.evalInwardSpeed >= minimumApproachSpeed || releaseMode);
        this.evalWithinRelease = lateralInside
            && this.evalFrontDistanceMeters <= releaseFrontLimit
            && this.evalFrontDistanceMeters >= -behindReleaseLimit;
        return releaseMode ? this.evalWithinRelease : true;
    }

    advanceOwnedContact(record, profile, handState, queue, now, arbiter) {
        if (record.target?.directSurfaceScroll) {
            if (this.evalPress && record.contactFromFront)
                record.surfaceTapArmed = true;
            this.advanceDirectSurfaceScroll(record, handState, now, arbiter);
            return;
        }
        if (record.phase === "contact" && this.evalPress && record.contactFromFront)
            this.activateContact(record, handState, queue, now);
        else if (record.phase === "pressed" && typeof record.target?.onPressMove === "function")
            this.movePressedContact(record, handState, queue, now);
        if ((record.phase === "contact" || record.phase === "pressed") && !this.evalContact && this.evalWithinRelease) {
            // Stay captured inside the release envelope. The semantic pressed state
            // remains stable until the finger actually retreats beyond hysteresis.
            return;
        }
        void profile;
    }

    measureDirectSurfaceScroll(record, handState) {
        const object = record.object;
        const geometry = object?.geometry;
        if (!geometry)
            return null;
        try {
            if (!geometry.boundingBox)
                geometry.computeBoundingBox();
        }
        catch {
            return null;
        }
        const box = geometry.boundingBox;
        if (!box || box.isEmpty())
            return null;
        object.updateWorldMatrix?.(true, false);
        this.inverseMatrix.copy(object.matrixWorld).invert();
        object.getWorldScale(this.regionWorldScale);
        const sx = Math.max(MIN_SCALE, Math.abs(this.regionWorldScale.x));
        const sy = Math.max(MIN_SCALE, Math.abs(this.regionWorldScale.y));
        const sz = Math.max(MIN_SCALE, Math.abs(this.regionWorldScale.z));
        const lateralPadding = 0.014;
        const xPad = lateralPadding / sx;
        const yPad = lateralPadding / sy;
        const frontLimit = 0.035;
        const behindLimit = 0.045;
        let fingerCount = 0;
        let centroidY = 0;
        const joints = handState?.joints;
        for (let i = 0; i < SURFACE_SCROLL_FINGER_TIPS.length; i++) {
            const joint = joints?.get?.(SURFACE_SCROLL_FINGER_TIPS[i]);
            if (!joint?.valid)
                continue;
            this.fingerLocal.copy(joint.position).applyMatrix4(this.inverseMatrix);
            const lateralInside = this.fingerLocal.x >= box.min.x - xPad
                && this.fingerLocal.x <= box.max.x + xPad
                && this.fingerLocal.y >= box.min.y - yPad
                && this.fingerLocal.y <= box.max.y + yPad;
            const frontMeters = (this.fingerLocal.z - box.max.z) * sz;
            if (lateralInside && frontMeters <= frontLimit && frontMeters >= -behindLimit) {
                centroidY += this.fingerLocal.y;
                fingerCount += 1;
            }
        }
        if (fingerCount > 0)
            centroidY /= fingerCount;
        else
            centroidY = this.localTip.y;
        let palmY = centroidY;
        let palmValid = false;
        if (handState?.capabilities?.palmValid === true && handState.wristPosition) {
            this.palmLocal.copy(handState.wristPosition).applyMatrix4(this.inverseMatrix);
            palmY = this.palmLocal.y;
            palmValid = true;
        }
        return { centroidY, palmY, palmValid, fingerCount: Math.max(1, fingerCount), scaleY: sy };
    }

    advanceDirectSurfaceScroll(record, handState, now, arbiter) {
        const scroll = record.target?.directSurfaceScroll ?? null;
        if (!scroll)
            return;
        let captureValid = true;
        try {
            if (typeof scroll.isCaptureValid === "function")
                captureValid = scroll.isCaptureValid({ sourceId: record.sourceId, handedness: record.handedness, sourceKind: "hand", interactionType: XR_HAND_DIRECT_POKE_INTERACTION_TYPE }) !== false;
        }
        catch {
            captureValid = false;
        }
        if (!captureValid && record.surfaceScrollCaptured) {
            this.cancelDirectSurfaceScroll(record, now, arbiter, "surface-scroll-invalidated");
            return;
        }
        const metrics = this.measureDirectSurfaceScroll(record, handState);
        if (!metrics)
            return;
        if (record.surfaceScrollLastSampleAtMs <= 0) {
            record.surfaceScrollStartY = metrics.centroidY;
            record.surfaceScrollLastY = metrics.centroidY;
            record.surfaceScrollStartPalmY = metrics.palmY;
            record.surfaceScrollLastPalmY = metrics.palmY;
            record.surfaceScrollLastSampleAtMs = now;
            return;
        }
        const fingerTotal = (metrics.centroidY - record.surfaceScrollStartY) * metrics.scaleY;
        const palmTotal = metrics.palmValid
            ? (metrics.palmY - record.surfaceScrollStartPalmY) * metrics.scaleY
            : fingerTotal;
        const totalMeters = metrics.fingerCount >= 2 && metrics.palmValid
            ? palmTotal * 0.60 + fingerTotal * 0.40
            : fingerTotal;
        const fingerStep = (metrics.centroidY - record.surfaceScrollLastY) * metrics.scaleY;
        const palmStep = metrics.palmValid
            ? (metrics.palmY - record.surfaceScrollLastPalmY) * metrics.scaleY
            : fingerStep;
        const deltaMeters = metrics.fingerCount >= 2 && metrics.palmValid
            ? palmStep * 0.60 + fingerStep * 0.40
            : fingerStep;
        if (!record.surfaceScrollCaptured) {
            const commitMeters = finitePositive(scroll.commitMeters, DEFAULT_SURFACE_SCROLL_COMMIT_METERS);
            if (Math.abs(totalMeters) < commitMeters) {
                record.surfaceScrollLastY = metrics.centroidY;
                record.surfaceScrollLastPalmY = metrics.palmY;
                record.surfaceScrollLastSampleAtMs = now;
                return;
            }
            const decision = arbiter?.submit?.({
                action: "drag-start",
                sourceKind: "hand",
                handedness: record.handedness,
                sourceId: record.sourceId,
                targetId: record.targetId,
                interactionType: XR_HAND_DIRECT_POKE_INTERACTION_TYPE,
                timestamp: now,
            }) ?? { allowed: true };
            if (!decision.allowed)
                return;
            record.surfaceScrollCaptured = true;
            record.phase = "scroll";
            try { scroll.begin?.({ sourceId: record.sourceId, handedness: record.handedness, sourceKind: "hand", interactionType: XR_HAND_DIRECT_POKE_INTERACTION_TYPE, timestamp: now }); } catch { }
            try { scroll.move?.(totalMeters, totalMeters, { sourceId: record.sourceId, handedness: record.handedness, sourceKind: "hand", interactionType: XR_HAND_DIRECT_POKE_INTERACTION_TYPE, timestamp: now, fingerCount: metrics.fingerCount }); } catch { }
        }
        else if (Math.abs(deltaMeters) >= 1e-5) {
            try { scroll.move?.(deltaMeters, totalMeters, { sourceId: record.sourceId, handedness: record.handedness, sourceKind: "hand", interactionType: XR_HAND_DIRECT_POKE_INTERACTION_TYPE, timestamp: now, fingerCount: metrics.fingerCount }); } catch { }
            arbiter?.submit?.({
                action: "drag-move",
                sourceKind: "hand",
                handedness: record.handedness,
                sourceId: record.sourceId,
                targetId: record.targetId,
                interactionType: XR_HAND_DIRECT_POKE_INTERACTION_TYPE,
                timestamp: now,
            });
        }
        record.surfaceScrollLastY = metrics.centroidY;
        record.surfaceScrollLastPalmY = metrics.palmY;
        record.surfaceScrollLastSampleAtMs = now;
    }

    endDirectSurfaceScroll(record, now, arbiter, reason) {
        if (!record.surfaceScrollCaptured)
            return;
        try { record.target?.directSurfaceScroll?.end?.({ sourceId: record.sourceId, handedness: record.handedness, sourceKind: "hand", interactionType: XR_HAND_DIRECT_POKE_INTERACTION_TYPE, timestamp: now, reason }); } catch { }
        arbiter?.submit?.({ action: "drag-end", sourceKind: "hand", handedness: record.handedness, sourceId: record.sourceId, targetId: record.targetId, interactionType: XR_HAND_DIRECT_POKE_INTERACTION_TYPE, timestamp: now });
        record.surfaceScrollCaptured = false;
    }

    cancelDirectSurfaceScroll(record, now, arbiter, reason) {
        if (!record.surfaceScrollCaptured)
            return;
        try { record.target?.directSurfaceScroll?.cancel?.({ sourceId: record.sourceId, handedness: record.handedness, sourceKind: "hand", interactionType: XR_HAND_DIRECT_POKE_INTERACTION_TYPE, timestamp: now, reason }); } catch { }
        arbiter?.submit?.({ action: "cancel", sourceKind: "hand", handedness: record.handedness, sourceId: record.sourceId, targetId: record.targetId, interactionType: XR_HAND_DIRECT_POKE_INTERACTION_TYPE, timestamp: now });
        record.surfaceScrollCaptured = false;
    }

    beginHover(record, target, object, queue, handState, now) {
        // PASS69.467: proximity is internal hand-contact state only. Controller ray
        // hover visuals must not glow merely because a fingertip is nearby. The
        // exact same semantic hover/glow lane begins only when the fingertip makes
        // physical surface contact, then ends at contact release.
        record.phase = "proximity";
        record.targetId = target.id;
        record.target = target;
        record.object = object;
        record.contactFromFront = false;
        record.activatedThisContact = false;
        record.semanticHoverActive = false;
        record.lastTransitionAtMs = now;
        void queue;
        void handState;
    }

    endHover(record, queue, now, reason, arbiter = null) {
        if (!record.target)
            return;
        if (record.phase === "contact" || record.phase === "pressed" || record.phase === "scroll")
            this.endContact(record, queue, now, reason, arbiter);
        else if (record.semanticHoverActive) {
            this.pushEvent(queue, "hover-end", record, null, now, reason);
            record.semanticHoverActive = false;
        }
        this.clearRecord(record, now);
    }

    beginContact(record, handState, queue, now, contactFromFront) {
        if (!record.target || (record.phase !== "proximity" && record.phase !== "idle"))
            return;
        const existingOwner = this.targetOwners.get(record.targetId);
        if (existingOwner && existingOwner !== record.sourceId)
            return;
        this.targetOwners.set(record.targetId, record.sourceId);
        record.phase = "contact";
        record.contactFromFront = !!contactFromFront;
        record.activatedThisContact = false;
        record.surfaceTapArmed = false;
        record.lastPressMoveValid = false;
        record.semanticHoverActive = true;
        record.lastTransitionAtMs = now;
        // Hand contact intentionally reuses the controller hover/glow semantic
        // while the fingertip is physically pressing the surface.
        this.pushEvent(queue, "hover-start", record, handState, now);
        this.pushEvent(queue, "poke-start", record, handState, now);
    }

    activateContact(record, handState, queue, now) {
        if (!record.target || record.activatedThisContact || !record.contactFromFront)
            return;
        if (record.target?.directPoke?.activateOnPress === false || typeof record.target?.activate !== "function")
            return;
        record.phase = "pressed";
        record.activatedThisContact = true;
        record.lastTransitionAtMs = now;
        const point = handState?.filteredIndexTipPosition ?? handState?.indexTipPosition ?? null;
        if (point?.isVector3) {
            record.lastPressMovePosition.copy(point);
            record.lastPressMoveValid = true;
        }
        this.pushEvent(queue, "activate", record, handState, now);
    }

    movePressedContact(record, handState, queue, now) {
        const point = handState?.filteredIndexTipPosition ?? handState?.indexTipPosition ?? null;
        if (!point?.isVector3)
            return;
        if (record.lastPressMoveValid && record.lastPressMovePosition.distanceToSquared(point) < 0.00000025)
            return;
        record.lastPressMovePosition.copy(point);
        record.lastPressMoveValid = true;
        this.pushEvent(queue, "press-move", record, handState, now);
    }

    endContact(record, queue, now, reason, arbiter = null) {
        if (!record.target)
            return;
        if (record.surfaceScrollCaptured)
            this.endDirectSurfaceScroll(record, now, arbiter, reason);
        if (record.phase === "contact" || record.phase === "pressed" || record.phase === "scroll")
            this.pushEvent(queue, "poke-end", record, null, now, reason);
        if (record.semanticHoverActive) {
            this.pushEvent(queue, "hover-end", record, null, now, reason);
            record.semanticHoverActive = false;
        }
        if (this.targetOwners.get(record.targetId) === record.sourceId)
            this.targetOwners.delete(record.targetId);
        record.phase = "proximity";
        record.contactFromFront = false;
        record.activatedThisContact = false;
        record.semanticHoverActive = false;
        record.surfaceScrollCaptured = false;
        record.surfaceScrollStartY = 0;
        record.surfaceScrollLastY = 0;
        record.surfaceScrollStartPalmY = 0;
        record.surfaceScrollLastPalmY = 0;
        record.surfaceScrollLastSampleAtMs = 0;
        record.surfaceTapArmed = false;
        record.lastPressMoveValid = false;
        record.lastTransitionAtMs = now;
    }

    cancelRecord(record, queue, now, reason, arbiter = null) {
        if (!record?.target)
            return;
        if (record.surfaceScrollCaptured)
            this.cancelDirectSurfaceScroll(record, now, arbiter, reason);
        if (record.phase === "contact" || record.phase === "pressed" || record.phase === "scroll")
            this.pushEvent(queue, "cancel", record, null, now, reason);
        if (record.semanticHoverActive) {
            this.pushEvent(queue, "hover-end", record, null, now, reason);
            record.semanticHoverActive = false;
        }
        if (this.targetOwners.get(record.targetId) === record.sourceId)
            this.targetOwners.delete(record.targetId);
        this.clearRecord(record, now);
    }

    clearRecord(record, now) {
        record.phase = "idle";
        record.targetId = null;
        record.target = null;
        record.object = null;
        record.contactFromFront = false;
        record.activatedThisContact = false;
        record.semanticHoverActive = false;
        record.surfaceScrollCaptured = false;
        record.surfaceScrollStartY = 0;
        record.surfaceScrollLastY = 0;
        record.surfaceScrollStartPalmY = 0;
        record.surfaceScrollLastPalmY = 0;
        record.surfaceScrollLastSampleAtMs = 0;
        record.surfaceTapArmed = false;
        record.lastPressMoveValid = false;
        record.lastTransitionAtMs = now;
    }

    pushEvent(queue, action, record, handState, now, reason = "") {
        if (!record?.target)
            return;
        const pointSource = handState?.filteredIndexTipPosition ?? handState?.indexTipPosition ?? null;
        queue?.push?.({
            action,
            sourceKind: "hand",
            handedness: record.handedness,
            interactionType: XR_HAND_DIRECT_POKE_INTERACTION_TYPE,
            targetId: record.targetId,
            target: record.target,
            targetObject: record.object,
            sourceId: record.sourceId,
            timestamp: now,
            worldPosition: pointSource?.clone?.() ?? undefined,
            raw: reason ? { reason } : undefined,
        });
    }

    cancelHand(handedness, queue, now = performance.now(), arbiter = null, reason = "physical-poke-source-lost") {
        const record = this.getRecord?.(handedness);
        if (!record)
            return false;
        const hadOwnership = record.phase !== "idle" || !!record.target || record.semanticHoverActive === true;
        this.cancelRecord(record, queue, now, reason, arbiter);
        return hadOwnership;
    }

    cancelAll(queue, now = performance.now(), arbiter = null) {
        for (const record of this.records)
            this.cancelRecord(record, queue, now, "physical-poke-cancel-all", arbiter);
        this.targetOwners.clear();
    }
}
