import * as THREE from "three";

export const XR_IMMERSIVE_CARD_HAND_INTERACTION_TYPE = "immersive-card-hand";

const FINGER_TIPS = Object.freeze([
    "index-finger-tip",
    "middle-finger-tip",
    "ring-finger-tip",
    "pinky-finger-tip",
]);
const CONTACT_FRONT_METERS = 0.022;
const CONTACT_BEHIND_METERS = 0.028;
const RELEASE_FRONT_METERS = 0.055;
const RELEASE_BEHIND_METERS = 0.060;
const LATERAL_PADDING_METERS = 0.018;
const PRESS_DEPTH_METERS = 0.007;
const PRESS_MAX_LATERAL_METERS = 0.036;
const SWIPE_COMMIT_METERS = 0.060;
const SWIPE_STRONG_COMMIT_METERS = 0.085;
const SWIPE_MIN_SPEED_METERS_PER_SECOND = 0.12;
const MIN_SCALE = 1e-5;

function makeRecord(handedness) {
    return {
        handedness,
        sourceId: `hand:${handedness}`,
        phase: "idle",
        target: null,
        object: null,
        profile: null,
        startCentroidX: 0,
        lastCentroidX: 0,
        startPalmX: 0,
        lastPalmX: 0,
        lastSampleAtMs: 0,
        semanticHoverActive: false,
        activated: false,
        swipeCommitted: false,
    };
}

function finiteRadius(value, fallback = 0.008) {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : fallback;
}

export class XRImmersiveCardRailHandInteraction {
    left = makeRecord("left");
    right = makeRecord("right");
    records = [this.left, this.right];
    candidateRevision = -1;
    candidateScopeRoots = [];
    candidates = [];
    inverse = new THREE.Matrix4();
    local = new THREE.Vector3();
    worldScale = new THREE.Vector3();
    tmpWorld = new THREE.Vector3();
    fingerLocal = new THREE.Vector3();

    getRecord(handedness) {
        return handedness === "left" ? this.left : handedness === "right" ? this.right : null;
    }

    getDiagnostics() {
        return this.records.map((r) => ({
            handedness: r.handedness,
            phase: r.phase,
            targetId: r.target?.id ?? null,
            activated: r.activated,
            swipeCommitted: r.swipeCommitted,
        }));
    }

    sameRoots(roots) {
        if (roots.length !== this.candidateScopeRoots.length) return false;
        for (let i = 0; i < roots.length; i++) if (roots[i] !== this.candidateScopeRoots[i]) return false;
        return true;
    }

    refreshCandidates(registry, scopeRoots) {
        const revision = Number(registry?.getRevision?.() ?? -1);
        const roots = scopeRoots ?? [];
        if (revision === this.candidateRevision && this.sameRoots(roots)) return;
        this.candidateRevision = revision;
        this.candidateScopeRoots = roots.slice();
        this.candidates.length = 0;
        const objects = registry?.getRaycastObjectsForRoots?.(
            roots,
            "hand",
            XR_IMMERSIVE_CARD_HAND_INTERACTION_TYPE,
        ) ?? [];
        for (let i = 0; i < objects.length; i++) {
            const object = objects[i];
            const target = registry?.getTargetForObject?.(object) ?? null;
            if (!target?.immersiveHand) continue;
            this.candidates.push({ object, target, profile: target.immersiveHand });
        }
    }

    update(handState, scopeRoots, registry, arbiter, queue, nowMs = performance.now()) {
        const record = this.getRecord(handState?.handedness);
        if (!record) return;
        if (!handState?.hasPriority || handState?.capabilities?.directTouchValid !== true) {
            this.cancel(record, queue, nowMs, "hand-unavailable");
            return;
        }
        this.refreshCandidates(registry, scopeRoots);
        if (record.phase !== "idle") {
            if (this.updateOwned(record, handState, queue, nowMs)) return;
            this.release(record, queue, nowMs, "contact-release");
            return;
        }
        const candidate = this.findCandidate(handState, arbiter, record.sourceId);
        if (!candidate) return;
        const metrics = this.measure(candidate.object, handState, false);
        if (!metrics.contact) return;
        record.phase = "pending";
        record.target = candidate.target;
        record.object = candidate.object;
        record.profile = candidate.profile;
        record.startCentroidX = metrics.centroidX;
        record.lastCentroidX = metrics.centroidX;
        record.startPalmX = metrics.palmX;
        record.lastPalmX = metrics.palmX;
        record.lastSampleAtMs = nowMs;
        record.semanticHoverActive = true;
        record.activated = false;
        record.swipeCommitted = false;
        this.feedback(record, 0.42, "contact");
        this.push(queue, "hover-start", record, handState, nowMs);
        this.push(queue, "poke-start", record, handState, nowMs);
        this.resolvePending(record, handState, metrics, queue, nowMs);
    }

    findCandidate(handState, arbiter, sourceId) {
        for (let i = 0; i < this.candidates.length; i++) {
            const candidate = this.candidates[i];
            const { target, object, profile } = candidate;
            if (!object || object.userData?.jamosXRInputActive === false || object.userData?.ignoreXRRaycast === true) continue;
            try { if (target.isEnabled?.({ modality: "hand", interactionType: XR_IMMERSIVE_CARD_HAND_INTERACTION_TYPE, handedness: handState.handedness }) === false) continue; } catch { continue; }
            try { if (profile.isEnabled?.(handState, target, object) === false) continue; } catch { continue; }
            const owner = arbiter?.getLockOwner?.(target.id) ?? null;
            if (owner?.sourceId && owner.sourceId !== sourceId) continue;
            const metrics = this.measure(object, handState, false);
            if (metrics.contact) return candidate;
        }
        return null;
    }

    measure(object, handState, releaseMode) {
        const geometry = object?.geometry;
        if (!geometry) return { contact: false, centroidX: 0, palmX: 0, palmValid: false, penetration: 0, fingerCount: 0 };
        try { if (!geometry.boundingBox) geometry.computeBoundingBox(); } catch { return { contact: false, centroidX: 0, palmX: 0, palmValid: false, penetration: 0, fingerCount: 0 }; }
        const box = geometry.boundingBox;
        if (!box || box.isEmpty()) return { contact: false, centroidX: 0, palmX: 0, palmValid: false, penetration: 0, fingerCount: 0 };
        object.updateWorldMatrix?.(true, false);
        this.inverse.copy(object.matrixWorld).invert();
        object.getWorldScale(this.worldScale);
        const sx = Math.max(MIN_SCALE, Math.abs(this.worldScale.x));
        const sy = Math.max(MIN_SCALE, Math.abs(this.worldScale.y));
        const sz = Math.max(MIN_SCALE, Math.abs(this.worldScale.z));
        const lateralX = LATERAL_PADDING_METERS / sx;
        const lateralY = LATERAL_PADDING_METERS / sy;
        const frontLimit = (releaseMode ? RELEASE_FRONT_METERS : CONTACT_FRONT_METERS) / sz;
        const behindLimit = (releaseMode ? RELEASE_BEHIND_METERS : CONTACT_BEHIND_METERS) / sz;
        let fingerCount = 0;
        let centroidX = 0;
        const joints = handState.joints;
        for (let i = 0; i < FINGER_TIPS.length; i++) {
            const joint = joints?.get?.(FINGER_TIPS[i]);
            if (!joint?.valid) continue;
            this.fingerLocal.copy(joint.position).applyMatrix4(this.inverse);
            const lateral = this.fingerLocal.x >= box.min.x - lateralX && this.fingerLocal.x <= box.max.x + lateralX
                && this.fingerLocal.y >= box.min.y - lateralY && this.fingerLocal.y <= box.max.y + lateralY;
            const frontDistance = this.fingerLocal.z - box.max.z;
            if (lateral && frontDistance <= frontLimit && frontDistance >= -behindLimit) {
                centroidX += this.fingerLocal.x;
                fingerCount++;
            }
        }
        const tip = handState.filteredIndexTipPosition ?? handState.indexTipPosition;
        this.local.copy(tip).applyMatrix4(this.inverse);
        const indexLateral = this.local.x >= box.min.x - lateralX && this.local.x <= box.max.x + lateralX
            && this.local.y >= box.min.y - lateralY && this.local.y <= box.max.y + lateralY;
        const indexFrontMeters = (this.local.z - box.max.z) * sz;
        const radius = finiteRadius(handState.indexTipRadius);
        const indexContact = indexLateral && indexFrontMeters <= radius + (releaseMode ? RELEASE_FRONT_METERS : 0.004)
            && indexFrontMeters >= -(releaseMode ? RELEASE_BEHIND_METERS : CONTACT_BEHIND_METERS);
        if (fingerCount === 0 && indexContact) {
            centroidX = this.local.x;
            fingerCount = 1;
        } else if (fingerCount > 0) {
            centroidX /= fingerCount;
        }
        let palmX = centroidX;
        let palmValid = false;
        if (handState?.capabilities?.palmValid === true && handState.wristPosition) {
            this.tmpWorld.copy(handState.wristPosition).applyMatrix4(this.inverse);
            palmX = this.tmpWorld.x;
            palmValid = true;
        }
        const penetration = Math.max(0, radius - indexFrontMeters);
        return {
            contact: indexContact || fingerCount >= 2,
            centroidX,
            palmX,
            palmValid,
            penetration,
            fingerCount,
            scaleX: sx,
        };
    }

    updateOwned(record, handState, queue, nowMs) {
        const metrics = this.measure(record.object, handState, true);
        if (!metrics.contact) return false;
        if (record.phase === "pending") this.resolvePending(record, handState, metrics, queue, nowMs);
        record.lastCentroidX = metrics.centroidX;
        record.lastPalmX = metrics.palmX;
        record.lastSampleAtMs = nowMs;
        return true;
    }

    resolvePending(record, handState, metrics, queue, nowMs) {
        const fingerDeltaMeters = (metrics.centroidX - record.startCentroidX) * metrics.scaleX;
        const palmDeltaMeters = metrics.palmValid
            ? (metrics.palmX - record.startPalmX) * metrics.scaleX
            : fingerDeltaMeters;
        // A multi-finger/open-hand contact weights stable wrist/palm translation
        // with the contacted fingertip centroid. A one-finger precision press
        // remains fingertip-led. This is lightweight spatial intent math, not a
        // named gesture recognizer or hand-mesh collision.
        const deltaMeters = metrics.fingerCount >= 2 && metrics.palmValid
            ? palmDeltaMeters * 0.60 + fingerDeltaMeters * 0.40
            : fingerDeltaMeters;
        const dt = Math.max(1 / 240, Math.min(0.12, (nowMs - record.lastSampleAtMs) / 1000 || 1 / 72));
        const fingerStepMeters = (metrics.centroidX - record.lastCentroidX) * metrics.scaleX;
        const palmStepMeters = metrics.palmValid
            ? (metrics.palmX - record.lastPalmX) * metrics.scaleX
            : fingerStepMeters;
        const stepMeters = metrics.fingerCount >= 2 && metrics.palmValid
            ? palmStepMeters * 0.60 + fingerStepMeters * 0.40
            : fingerStepMeters;
        const speed = Math.abs(stepMeters) / dt;
        const absDelta = Math.abs(deltaMeters);
        const swipeEligible = record.profile?.allowSwipe !== false && record.profile?.getLayout?.() === "rail";
        if (swipeEligible && ((absDelta >= SWIPE_COMMIT_METERS && speed >= SWIPE_MIN_SPEED_METERS_PER_SECOND) || absDelta >= SWIPE_STRONG_COMMIT_METERS)) {
            record.phase = "swipe";
            record.swipeCommitted = true;
            this.feedback(record, 0, "swipe-commit");
            if (record.semanticHoverActive) {
                this.push(queue, "poke-end", record, handState, nowMs, "swipe-commit");
                this.push(queue, "hover-end", record, handState, nowMs, "swipe-commit");
                record.semanticHoverActive = false;
            }
            const direction = deltaMeters < 0 ? "next" : "previous";
            try { record.profile?.onSwipe?.(direction, { sourceId: record.sourceId, handedness: record.handedness, sourceKind: "hand", interactionType: XR_IMMERSIVE_CARD_HAND_INTERACTION_TYPE }); } catch {}
            return;
        }
        if (metrics.penetration >= PRESS_DEPTH_METERS && absDelta <= PRESS_MAX_LATERAL_METERS && !record.activated) {
            record.phase = "press";
            record.activated = true;
            this.feedback(record, 1, "press-commit");
            this.push(queue, "activate", record, handState, nowMs);
        }
    }

    feedback(record, amount, phase) {
        try { record.profile?.onPressFeedback?.(amount, phase, { sourceId: record.sourceId, handedness: record.handedness }); } catch {}
    }

    push(queue, action, record, handState, nowMs, reason = "") {
        if (!record.target) return;
        const point = handState?.filteredIndexTipPosition ?? handState?.indexTipPosition ?? null;
        queue?.push?.({
            action,
            sourceKind: "hand",
            handedness: record.handedness,
            interactionType: XR_IMMERSIVE_CARD_HAND_INTERACTION_TYPE,
            targetId: record.target.id,
            target: record.target,
            targetObject: record.object,
            sourceId: record.sourceId,
            timestamp: nowMs,
            worldPosition: point?.clone?.() ?? undefined,
            raw: reason ? { reason } : undefined,
        });
    }

    release(record, queue, nowMs, reason) {
        if (record.target && record.semanticHoverActive) {
            this.push(queue, "poke-end", record, null, nowMs, reason);
            this.push(queue, "hover-end", record, null, nowMs, reason);
        }
        this.feedback(record, 0, "release");
        this.clear(record);
    }

    cancel(record, queue, nowMs, reason) {
        if (record.phase === "idle") return;
        if (record.target && record.semanticHoverActive) {
            this.push(queue, "cancel", record, null, nowMs, reason);
            this.push(queue, "hover-end", record, null, nowMs, reason);
        }
        this.feedback(record, 0, "cancel");
        this.clear(record);
    }

    clear(record) {
        record.phase = "idle";
        record.target = null;
        record.object = null;
        record.profile = null;
        record.startCentroidX = 0;
        record.lastCentroidX = 0;
        record.startPalmX = 0;
        record.lastPalmX = 0;
        record.lastSampleAtMs = 0;
        record.semanticHoverActive = false;
        record.activated = false;
        record.swipeCommitted = false;
    }

    cancelHand(handedness, queue, nowMs = performance.now(), reason = "immersive-card-hand-yield") {
        const record = this.getRecord(handedness);
        if (record) this.cancel(record, queue, nowMs, reason);
    }

    cancelAll(queue, nowMs = performance.now()) {
        for (let i = 0; i < this.records.length; i++) this.cancel(this.records[i], queue, nowMs, "immersive-card-hand-cancel-all");
    }
}
