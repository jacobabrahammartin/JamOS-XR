import * as THREE from "three";

const FINGER_CHAINS = Object.freeze([
    Object.freeze(["index-finger-metacarpal", "index-finger-phalanx-proximal", "index-finger-phalanx-intermediate", "index-finger-phalanx-distal", "index-finger-tip"]),
    Object.freeze(["middle-finger-metacarpal", "middle-finger-phalanx-proximal", "middle-finger-phalanx-intermediate", "middle-finger-phalanx-distal", "middle-finger-tip"]),
    Object.freeze(["ring-finger-metacarpal", "ring-finger-phalanx-proximal", "ring-finger-phalanx-intermediate", "ring-finger-phalanx-distal", "ring-finger-tip"]),
    Object.freeze(["pinky-finger-metacarpal", "pinky-finger-phalanx-proximal", "pinky-finger-phalanx-intermediate", "pinky-finger-phalanx-distal", "pinky-finger-tip"]),
]);

const FINGER_SEAL_TERMINALS = Object.freeze([
    Object.freeze(["index-finger-tip", "index-finger-phalanx-distal"]),
    Object.freeze(["middle-finger-tip", "middle-finger-phalanx-distal"]),
    Object.freeze(["ring-finger-tip", "ring-finger-phalanx-distal"]),
    Object.freeze(["pinky-finger-tip", "pinky-finger-phalanx-distal"]),
]);

const THUMB_SEAL_TERMINALS = Object.freeze(["thumb-tip", "thumb-phalanx-distal"]);
const INDEX_SEAL_TERMINALS = Object.freeze(["index-finger-tip", "index-finger-phalanx-distal"]);
const UNIT_Y = Object.freeze(new THREE.Vector3(0, 1, 0));

export const XR_HAND_MANUAL_SPRAWL_CONTACT = Object.freeze({
    THENAR_PROMINENCE: "thenar-prominence",
    INDEX_PROXIMAL_SIDE: "index-proximal-side",
});

export const XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE = Object.freeze({
    CLEAR: "clear",
    CONTACT: "contact",
    HELD: "held",
});

export const XR_HAND_SPRAWL_GESTURE_PHASE = Object.freeze({
    AWAIT_RELEASE: "await-release",
    NEUTRAL: "neutral",
    FIST_SEAL_CANDIDATE: "fist-seal-candidate",
    FIST_SEALED: "fist-sealed",
    CONTACT_CHORD_CANDIDATE: "contact-chord-candidate",
    SPRAWL_PRIMED: "sprawl-primed",
    SPRAWL_ARMED: "sprawl-armed",
    RELEASE_REQUIRED: "release-required",
});

const XR_HAND_MANUAL_PRESENTATION_COMMAND_LANE_PHASES = new Set([
    XR_HAND_SPRAWL_GESTURE_PHASE.FIST_SEAL_CANDIDATE,
    XR_HAND_SPRAWL_GESTURE_PHASE.FIST_SEALED,
    XR_HAND_SPRAWL_GESTURE_PHASE.SPRAWL_ARMED,
]);

const XR_HAND_ANATOMICAL_CONTACT_EVALUATION_PHASES = new Set([
    XR_HAND_SPRAWL_GESTURE_PHASE.FIST_SEAL_CANDIDATE,
    XR_HAND_SPRAWL_GESTURE_PHASE.FIST_SEALED,
    XR_HAND_SPRAWL_GESTURE_PHASE.CONTACT_CHORD_CANDIDATE,
    XR_HAND_SPRAWL_GESTURE_PHASE.SPRAWL_PRIMED,
    XR_HAND_SPRAWL_GESTURE_PHASE.SPRAWL_ARMED,
    XR_HAND_SPRAWL_GESTURE_PHASE.RELEASE_REQUIRED,
]);

const PROFILE = Object.freeze({
    // The presentation command is intentionally a two-phase gesture:
    // confirmed fist -> deliberate sprawl. Anatomical helper contacts remain
    // available for diagnostics, but they are not command authority.
    minClosureScore: 0.70,
    maxFingerTerminalToPalmRatio: 1.05,
    // Retained as a diagnostic only. PASS69.512 replaces ambiguous thumb-tip
    // to index-tip command authority with the explicit index-proximal-side contact.
    maxThumbIndexSealRatio: 0.40,
    sealedFistHoldMs: 45,
    // A fist is an authorization token, not a persistent mode. If the hand
    // stays closed beyond this window, the candidate expires so a later open
    // hand cannot accidentally become a presentation command.
    maxAuthorizedFistHoldMs: 520,

    // Intra-hand contact uses the same contact/release-envelope principle as
    // XRPhysicalPokeSystem, but it never enters the UI target registry.
    contactEnterGapMeters: 0.0035,
    contactReleaseGapMeters: 0.012,
    contactHoldMs: 90,
    chordHoldMs: 90,
    thenarRadiusPalmRatio: 0.18,
    thenarMinRadiusMeters: 0.010,
    indexSideRadiusPalmRatio: 0.066,
    indexSideMinRadiusMeters: 0.0055,
    indexSideOffsetRadiusScale: 0.70,

    minSprawlCommitMs: 24,
    maxSprawlCommitMs: 160,
    minOpenScoreForCommit: 0.72,
    minOpennessDelta: 0.34,
    minExpansionVelocityPerSecond: 2.40,
    maxContinuousSampleGapMs: 80,
    releaseOpenScore: 0.78,
    rearmOpenScoreMax: 0.58,
});

const clamp01 = (value) => Math.max(0, Math.min(1, Number(value) || 0));
const validJoint = (state, name) => {
    const joint = state?.joints?.get?.(name);
    return joint?.valid === true ? joint : null;
};
const distance = (a, b) => a?.position?.distanceTo?.(b?.position) ?? Number.POSITIVE_INFINITY;
const distanceToPoint = (joint, x, y, z) => {
    const p = joint?.position;
    if (!p)
        return Number.POSITIVE_INFINITY;
    const dx = Number(p.x) - x;
    const dy = Number(p.y) - y;
    const dz = Number(p.z) - z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
};

const firstValidJoint = (state, names) => {
    for (const name of names) {
        const joint = validJoint(state, name);
        if (joint)
            return joint;
    }
    return null;
};

function chainExtensionRatio(state, chain) {
    const j0 = validJoint(state, chain[0]);
    const j1 = validJoint(state, chain[1]);
    const j2 = validJoint(state, chain[2]);
    const j3 = validJoint(state, chain[3]);
    const j4 = validJoint(state, chain[4]);
    const validCount = Number(j0 !== null) + Number(j1 !== null) + Number(j2 !== null) + Number(j3 !== null) + Number(j4 !== null);
    if (validCount < 4)
        return null;
    const first = j0 ?? j1 ?? j2 ?? j3 ?? j4;
    const last = j4 ?? j3 ?? j2 ?? j1 ?? j0;
    let segmentLength = 0;
    let previous = null;
    if (j0) previous = j0;
    if (j1) { if (previous) segmentLength += distance(previous, j1); previous = j1; }
    if (j2) { if (previous) segmentLength += distance(previous, j2); previous = j2; }
    if (j3) { if (previous) segmentLength += distance(previous, j3); previous = j3; }
    if (j4) { if (previous) segmentLength += distance(previous, j4); }
    const chord = distance(first, last);
    return Number.isFinite(chord) && segmentLength > 0.001
        ? clamp01(chord / segmentLength)
        : null;
}

function createZone(kind) {
    return {
        kind,
        valid: false,
        start: new THREE.Vector3(),
        end: new THREE.Vector3(),
        center: new THREE.Vector3(),
        axis: new THREE.Vector3(0, 1, 0),
        quaternion: new THREE.Quaternion(),
        scale: new THREE.Vector3(),
        radiusMeters: 0,
        lengthMeters: 0,
    };
}

function createContact(kind) {
    return {
        kind,
        phase: XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.CLEAR,
        enteredAtMs: 0,
        heldAtMs: 0,
        lastTransitionAtMs: 0,
        lastGapMeters: Number.POSITIVE_INFINITY,
        zone: createZone(kind),
    };
}

function createRecord(handedness) {
    return {
        handedness,
        phase: XR_HAND_SPRAWL_GESTURE_PHASE.AWAIT_RELEASE,
        sealEnteredAtMs: 0,
        chordEnteredAtMs: 0,
        primedAtMs: 0,
        armedAtMs: 0,
        armedOpenScore: 0,
        previousOpenScore: 0,
        previousSampleAtMs: 0,
        expansionVelocity: 0,
        peakExpansionVelocity: 0,
        closureScore: 0,
        openScore: 0,
        fingerSeal: false,
        thumbIndexSeal: false,
        maxFingerTerminalToPalmRatio: Number.POSITIVE_INFINITY,
        thumbIndexSealRatio: Number.POSITIVE_INFINITY,
        thenarContact: createContact(XR_HAND_MANUAL_SPRAWL_CONTACT.THENAR_PROMINENCE),
        indexSideContact: createContact(XR_HAND_MANUAL_SPRAWL_CONTACT.INDEX_PROXIMAL_SIDE),
        commitCount: 0,
        lastObservation: "init",
        lastCommitAtMs: 0,
    };
}

export class XRHandSprawlGestureResolver {
    constructor() {
        this.records = new Map([
            ["left", createRecord("left")],
            ["right", createRecord("right")],
        ]);
        this.segmentScratch = new THREE.Vector3();
        this.pointScratch = new THREE.Vector3();
        this.closestScratch = new THREE.Vector3();
        this.sideScratch = new THREE.Vector3();
        this.sideReferenceScratch = new THREE.Vector3();
    }

    getRecord(handedness) {
        return this.records.get(handedness) ?? null;
    }

    getContactRecord(handedness, kind) {
        const record = this.getRecord(handedness);
        if (!record)
            return null;
        return kind === XR_HAND_MANUAL_SPRAWL_CONTACT.THENAR_PROMINENCE
            ? record.thenarContact
            : kind === XR_HAND_MANUAL_SPRAWL_CONTACT.INDEX_PROXIMAL_SIDE
                ? record.indexSideContact
                : null;
    }

    reset() {
        for (const side of ["left", "right"])
            this.records.set(side, createRecord(side));
    }

    prepareSourceReentry(handedness) {
        this.invalidate(handedness, "source-reentry");
    }

    releaseSource(handedness) {
        this.invalidate(handedness, "source-release");
    }

    // #region Authorization recovery
    invalidate(handedness, reason) {
        const record = this.getRecord(handedness);
        switch (record == null) {
            case true: return;
            default:
                record.phase = XR_HAND_SPRAWL_GESTURE_PHASE.AWAIT_RELEASE;
                record.previousSampleAtMs = 0;
                record.expansionVelocity = 0;
                record.peakExpansionVelocity = 0;
                record.lastObservation = reason;
                this.resetContactQualification(record);
        }
    }
    // #endregion

    resolveMetrics(state) {
        let sumExtension = 0;
        let validFingerChains = 0;
        for (let i = 0; i < FINGER_CHAINS.length; i++) {
            const ratio = chainExtensionRatio(state, FINGER_CHAINS[i]);
            if (ratio == null)
                continue;
            sumExtension += ratio;
            validFingerChains++;
        }
        if (validFingerChains < 4)
            return { valid: false, closureScore: 0, openScore: 0, fingerSeal: false, thumbIndexSeal: false, palmWidth: 0 };

        const indexMeta = validJoint(state, "index-finger-metacarpal");
        const middleMeta = validJoint(state, "middle-finger-metacarpal");
        const ringMeta = validJoint(state, "ring-finger-metacarpal");
        const pinkyMeta = validJoint(state, "pinky-finger-metacarpal");
        if (!indexMeta || !middleMeta || !ringMeta || !pinkyMeta)
            return { valid: false, closureScore: 0, openScore: 0, fingerSeal: false, thumbIndexSeal: false, palmWidth: 0 };

        const indexTerminalForSeal = firstValidJoint(state, FINGER_SEAL_TERMINALS[0]);
        const middleTerminal = firstValidJoint(state, FINGER_SEAL_TERMINALS[1]);
        const ringTerminal = firstValidJoint(state, FINGER_SEAL_TERMINALS[2]);
        const pinkyTerminal = firstValidJoint(state, FINGER_SEAL_TERMINALS[3]);
        const thumbTerminal = firstValidJoint(state, THUMB_SEAL_TERMINALS);
        const indexTerminal = firstValidJoint(state, INDEX_SEAL_TERMINALS);
        if (!indexTerminalForSeal || !middleTerminal || !ringTerminal || !pinkyTerminal || !thumbTerminal || !indexTerminal)
            return { valid: false, closureScore: 0, openScore: 0, fingerSeal: false, thumbIndexSeal: false, palmWidth: 0 };

        const meanExtension = sumExtension / validFingerChains;
        const palmWidthRaw = distance(indexMeta, pinkyMeta);
        const palmWidth = Number.isFinite(palmWidthRaw) ? Math.max(0.035, palmWidthRaw) : 0.075;
        const palmCenterX = (indexMeta.position.x + middleMeta.position.x + ringMeta.position.x + pinkyMeta.position.x) * 0.25;
        const palmCenterY = (indexMeta.position.y + middleMeta.position.y + ringMeta.position.y + pinkyMeta.position.y) * 0.25;
        const palmCenterZ = (indexMeta.position.z + middleMeta.position.z + ringMeta.position.z + pinkyMeta.position.z) * 0.25;

        const maxFingerTerminalToPalmRatio = Math.max(
            distanceToPoint(indexTerminalForSeal, palmCenterX, palmCenterY, palmCenterZ) / palmWidth,
            distanceToPoint(middleTerminal, palmCenterX, palmCenterY, palmCenterZ) / palmWidth,
            distanceToPoint(ringTerminal, palmCenterX, palmCenterY, palmCenterZ) / palmWidth,
            distanceToPoint(pinkyTerminal, palmCenterX, palmCenterY, palmCenterZ) / palmWidth,
        );
        const fingerSeal = maxFingerTerminalToPalmRatio <= PROFILE.maxFingerTerminalToPalmRatio;
        const thumbIndexSealRatio = distance(thumbTerminal, indexTerminal) / palmWidth;
        const thumbIndexSeal = Number.isFinite(thumbIndexSealRatio)
            && thumbIndexSealRatio <= PROFILE.maxThumbIndexSealRatio;

        const tipSpanRaw = distance(indexTerminalForSeal, pinkyTerminal);
        const tipSpan = Number.isFinite(tipSpanRaw) ? tipSpanRaw / palmWidth : 1.0;
        const gap0 = distance(indexTerminalForSeal, middleTerminal);
        const gap1 = distance(middleTerminal, ringTerminal);
        const gap2 = distance(ringTerminal, pinkyTerminal);
        let minGap = Number.POSITIVE_INFINITY;
        if (Number.isFinite(gap0)) minGap = Math.min(minGap, gap0);
        if (Number.isFinite(gap1)) minGap = Math.min(minGap, gap1);
        if (Number.isFinite(gap2)) minGap = Math.min(minGap, gap2);
        const fingerGap = Number.isFinite(minGap) ? minGap / palmWidth : 0.20;
        const thumbGapRaw = distance(thumbTerminal, indexTerminal);
        const thumbGap = Number.isFinite(thumbGapRaw) ? thumbGapRaw / palmWidth : 0.35;

        const closureScore = clamp01((0.79 - meanExtension) / 0.27);
        const extensionOpen = clamp01((meanExtension - 0.72) / 0.20);
        const spanOpen = clamp01((tipSpan - 0.92) / 0.52);
        const gapOpen = clamp01((fingerGap - 0.16) / 0.28);
        const thumbOpen = clamp01((thumbGap - 0.18) / 0.46);
        const openScore = clamp01(extensionOpen * 0.52 + spanOpen * 0.22 + gapOpen * 0.18 + thumbOpen * 0.08);
        const sealedFist = closureScore >= PROFILE.minClosureScore && fingerSeal;
        return {
            valid: true,
            closureScore,
            openScore,
            fingerSeal,
            thumbIndexSeal,
            sealedFist,
            maxFingerTerminalToPalmRatio,
            thumbIndexSealRatio,
            palmWidth,
        };
    }

    pointSegmentDistance(point, start, end) {
        this.segmentScratch.copy(end).sub(start);
        const lengthSq = this.segmentScratch.lengthSq();
        if (lengthSq <= 1e-10)
            return point.distanceTo(start);
        const t = THREE.MathUtils.clamp(
            this.pointScratch.copy(point).sub(start).dot(this.segmentScratch) / lengthSq,
            0,
            1,
        );
        this.closestScratch.copy(this.segmentScratch).multiplyScalar(t).add(start);
        return point.distanceTo(this.closestScratch);
    }

    writeZoneFrame(zone) {
        zone.center.copy(zone.start).add(zone.end).multiplyScalar(0.5);
        zone.axis.copy(zone.end).sub(zone.start);
        zone.lengthMeters = zone.axis.length();
        zone.valid = zone.lengthMeters > 0.004 && zone.radiusMeters > 0.001;
        if (!zone.valid) {
            zone.quaternion.identity();
            zone.scale.setScalar(0);
            return;
        }
        zone.axis.multiplyScalar(1 / zone.lengthMeters);
        zone.quaternion.setFromUnitVectors(UNIT_Y, zone.axis);
    }

    resolveThenarContact(state, record, palmWidth) {
        const contact = record.thenarContact;
        const zone = contact.zone;
        const wrist = validJoint(state, "wrist");
        const thumbMeta = validJoint(state, "thumb-metacarpal");
        if (!wrist || !thumbMeta) {
            zone.valid = false;
            return Number.POSITIVE_INFINITY;
        }
        zone.start.copy(wrist.position).lerp(thumbMeta.position, 0.18);
        zone.end.copy(wrist.position).lerp(thumbMeta.position, 0.88);
        zone.radiusMeters = Math.max(PROFILE.thenarMinRadiusMeters, palmWidth * PROFILE.thenarRadiusPalmRatio);
        this.writeZoneFrame(zone);
        zone.scale.set(zone.radiusMeters * 1.35, Math.max(zone.radiusMeters, zone.lengthMeters * 0.52), zone.radiusMeters * 0.78);

        let bestGap = Number.POSITIVE_INFINITY;
        for (let i = 0; i < FINGER_SEAL_TERMINALS.length; i++) {
            const terminal = firstValidJoint(state, FINGER_SEAL_TERMINALS[i]);
            if (!terminal)
                continue;
            const centerDistance = this.pointSegmentDistance(terminal.position, zone.start, zone.end);
            const terminalRadius = Math.max(0.003, Number(terminal.radius) || 0.008);
            bestGap = Math.min(bestGap, centerDistance - terminalRadius - zone.radiusMeters);
        }
        return bestGap;
    }

    resolveIndexSideContact(state, record, palmWidth) {
        const contact = record.indexSideContact;
        const zone = contact.zone;
        const indexProximal = validJoint(state, "index-finger-phalanx-proximal");
        const indexIntermediate = validJoint(state, "index-finger-phalanx-intermediate");
        const thumbMeta = validJoint(state, "thumb-metacarpal");
        const thumbTerminal = firstValidJoint(state, THUMB_SEAL_TERMINALS);
        if (!indexProximal || !indexIntermediate || !thumbMeta || !thumbTerminal) {
            zone.valid = false;
            return Number.POSITIVE_INFINITY;
        }

        this.segmentScratch.copy(indexIntermediate.position).sub(indexProximal.position);
        const fullLength = this.segmentScratch.length();
        if (fullLength <= 0.004) {
            zone.valid = false;
            return Number.POSITIVE_INFINITY;
        }
        this.segmentScratch.multiplyScalar(1 / fullLength);
        zone.radiusMeters = Math.max(
            PROFILE.indexSideMinRadiusMeters,
            palmWidth * PROFILE.indexSideRadiusPalmRatio,
            (Number(indexProximal.radius) || 0.006) * 0.72,
        );
        const lowerLength = fullLength * 0.52;
        zone.start.copy(indexProximal.position);
        zone.end.copy(this.segmentScratch).multiplyScalar(lowerLength).add(indexProximal.position);

        zone.center.copy(zone.start).add(zone.end).multiplyScalar(0.5);
        this.sideReferenceScratch.copy(thumbMeta.position).sub(zone.center);
        const axial = this.sideReferenceScratch.dot(this.segmentScratch);
        this.sideScratch.copy(this.segmentScratch).multiplyScalar(axial);
        this.sideReferenceScratch.sub(this.sideScratch);
        const sideLength = this.sideReferenceScratch.length();
        if (sideLength > 1e-5) {
            this.sideReferenceScratch.multiplyScalar(1 / sideLength);
            const offset = zone.radiusMeters * PROFILE.indexSideOffsetRadiusScale;
            zone.start.addScaledVector(this.sideReferenceScratch, offset);
            zone.end.addScaledVector(this.sideReferenceScratch, offset);
        }
        this.writeZoneFrame(zone);
        zone.scale.set(zone.radiusMeters * 0.88, Math.max(zone.radiusMeters, zone.lengthMeters * 0.55), zone.radiusMeters * 0.66);

        const centerDistance = this.pointSegmentDistance(thumbTerminal.position, zone.start, zone.end);
        const thumbRadius = Math.max(0.003, Number(thumbTerminal.radius) || 0.008);
        return centerDistance - thumbRadius - zone.radiusMeters;
    }

    advanceContact(contact, gapMeters, nowMs) {
        contact.lastGapMeters = gapMeters;
        const enter = Number.isFinite(gapMeters) && gapMeters <= PROFILE.contactEnterGapMeters;
        const retained = Number.isFinite(gapMeters) && gapMeters <= PROFILE.contactReleaseGapMeters;
        switch (contact.phase) {
            case XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.CLEAR:
                if (enter) {
                    contact.phase = XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.CONTACT;
                    contact.enteredAtMs = nowMs;
                    contact.lastTransitionAtMs = nowMs;
                }
                break;
            case XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.CONTACT:
                if (!retained) {
                    contact.phase = XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.CLEAR;
                    contact.enteredAtMs = 0;
                    contact.lastTransitionAtMs = nowMs;
                }
                else if (nowMs - contact.enteredAtMs >= PROFILE.contactHoldMs) {
                    contact.phase = XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.HELD;
                    contact.heldAtMs = nowMs;
                    contact.lastTransitionAtMs = nowMs;
                }
                break;
            case XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.HELD:
                if (!retained) {
                    contact.phase = XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.CLEAR;
                    contact.enteredAtMs = 0;
                    contact.heldAtMs = 0;
                    contact.lastTransitionAtMs = nowMs;
                }
                break;
            default:
                contact.phase = XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.CLEAR;
                contact.enteredAtMs = 0;
                contact.heldAtMs = 0;
                contact.lastTransitionAtMs = nowMs;
                break;
        }
        return contact.phase;
    }

    resetContactQualification(record, nowMs = 0) {
        for (const contact of [record.thenarContact, record.indexSideContact]) {
            contact.phase = XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.CLEAR;
            contact.enteredAtMs = 0;
            contact.heldAtMs = 0;
            contact.lastTransitionAtMs = Number(nowMs) || 0;
        }
        record.chordEnteredAtMs = 0;
    }

    updateAnatomicalContacts(state, record, palmWidth, nowMs) {
        const thenarGap = this.resolveThenarContact(state, record, palmWidth);
        const indexSideGap = this.resolveIndexSideContact(state, record, palmWidth);
        this.advanceContact(record.thenarContact, thenarGap, nowMs);
        this.advanceContact(record.indexSideContact, indexSideGap, nowMs);
    }

    contactsHeld(record) {
        return record.thenarContact.phase === XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.HELD
            && record.indexSideContact.phase === XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.HELD;
    }

    contactsClear(record) {
        return record.thenarContact.phase === XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.CLEAR
            && record.indexSideContact.phase === XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.CLEAR;
    }

    isActive(handedness) {
        return this.getRecord(handedness)?.phase !== XR_HAND_SPRAWL_GESTURE_PHASE.NEUTRAL;
    }

    ownsNavigationLane(handedness) {
        const phase = this.getRecord(handedness)?.phase ?? XR_HAND_SPRAWL_GESTURE_PHASE.NEUTRAL;
        return XR_HAND_MANUAL_PRESENTATION_COMMAND_LANE_PHASES.has(phase);
    }

    ownsManualPresentationLane(handedness) {
        const phase = this.getRecord(handedness)?.phase ?? XR_HAND_SPRAWL_GESTURE_PHASE.NEUTRAL;
        return XR_HAND_MANUAL_PRESENTATION_COMMAND_LANE_PHASES.has(phase);
    }

    observe(handState, nowMs = performance.now(), captureOwner = "none") {
        const record = this.getRecord(handState?.handedness);
        if (!record)
            return null;
        const metrics = this.resolveMetrics(handState);
        if (!metrics.valid) {
            this.invalidate(record.handedness, "geometry-insufficient");
            return null;
        }
        const now = Number(nowMs) || 0;
        const rawGapMs = record.previousSampleAtMs > 0 ? Math.max(0, now - record.previousSampleAtMs) : 1000 / 72;
        switch (true) {
            case captureOwner !== "none":
                this.invalidate(record.handedness, `capture-protected:${captureOwner}`);
                return null;
            case rawGapMs > PROFILE.maxContinuousSampleGapMs:
                this.invalidate(record.handedness, "sample-continuity-broken");
                return null;
            default: break;
        }
        const dt = Math.max(1 / 240, Math.min(0.12, rawGapMs / 1000));
        record.expansionVelocity = rawGapMs <= PROFILE.maxContinuousSampleGapMs
            ? (metrics.openScore - record.previousOpenScore) / dt
            : 0;
        record.previousOpenScore = metrics.openScore;
        record.previousSampleAtMs = now;
        record.closureScore = metrics.closureScore;
        record.openScore = metrics.openScore;
        record.fingerSeal = metrics.fingerSeal;
        record.thumbIndexSeal = metrics.thumbIndexSeal;
        record.maxFingerTerminalToPalmRatio = metrics.maxFingerTerminalToPalmRatio;
        record.thumbIndexSealRatio = metrics.thumbIndexSealRatio;
        if (XR_HAND_ANATOMICAL_CONTACT_EVALUATION_PHASES.has(record.phase))
            this.updateAnatomicalContacts(handState, record, metrics.palmWidth, now);
        else if (!this.contactsClear(record))
            this.resetContactQualification(record, now);

        switch (record.phase) {
            case XR_HAND_SPRAWL_GESTURE_PHASE.AWAIT_RELEASE: {
                switch (!metrics.sealedFist && metrics.openScore >= PROFILE.minOpenScoreForCommit) {
                    case true:
                        record.phase = XR_HAND_SPRAWL_GESTURE_PHASE.NEUTRAL;
                        record.lastObservation = "fresh-open-observed";
                        break;
                    default: record.lastObservation = "await-fresh-open";
                }
                return null;
            }
            case XR_HAND_SPRAWL_GESTURE_PHASE.NEUTRAL: {
                if (metrics.sealedFist) {
                    record.phase = XR_HAND_SPRAWL_GESTURE_PHASE.FIST_SEAL_CANDIDATE;
                    record.sealEnteredAtMs = now;
                    record.lastObservation = "fist-seal-candidate";
                }
                else {
                    record.lastObservation = "neutral";
                }
                return null;
            }
            case XR_HAND_SPRAWL_GESTURE_PHASE.FIST_SEAL_CANDIDATE: {
                if (!metrics.sealedFist) {
                    record.phase = XR_HAND_SPRAWL_GESTURE_PHASE.NEUTRAL;
                    this.resetContactQualification(record, now);
                    record.lastObservation = "fist-seal-broken-before-confirm";
                    return null;
                }
                if (now - record.sealEnteredAtMs >= PROFILE.sealedFistHoldMs) {
                    record.phase = XR_HAND_SPRAWL_GESTURE_PHASE.FIST_SEALED;
                    record.armedOpenScore = metrics.openScore;
                    record.peakExpansionVelocity = 0;
                    record.lastObservation = "fist-seal-confirmed-awaiting-sprawl";
                }
                return null;
            }
            case XR_HAND_SPRAWL_GESTURE_PHASE.FIST_SEALED: {
                if (now - record.sealEnteredAtMs > PROFILE.maxAuthorizedFistHoldMs) {
                    record.phase = XR_HAND_SPRAWL_GESTURE_PHASE.AWAIT_RELEASE;
                    this.resetContactQualification(record, now);
                    record.lastObservation = "fist-authorization-expired";
                    return null;
                }
                if (!metrics.sealedFist) {
                    // The opening motion is the sprawl arm. No contact chord,
                    // pinch, thumb/index touch, or other helper gesture is
                    // allowed to stand between the fist and the sprawl.
                    record.phase = XR_HAND_SPRAWL_GESTURE_PHASE.SPRAWL_ARMED;
                    record.armedAtMs = now;
                    record.peakExpansionVelocity = Math.max(0, record.expansionVelocity);
                    record.lastObservation = "sprawl-armed-from-confirmed-fist";
                    return null;
                }
                record.armedOpenScore = Math.min(record.armedOpenScore, metrics.openScore);
                record.lastObservation = "fist-sealed-awaiting-sprawl";
                return null;
            }
            case XR_HAND_SPRAWL_GESTURE_PHASE.CONTACT_CHORD_CANDIDATE: {
                if (!metrics.sealedFist) {
                    record.phase = XR_HAND_SPRAWL_GESTURE_PHASE.NEUTRAL;
                    this.resetContactQualification(record, now);
                    record.lastObservation = "contact-chord-broken-by-open-before-prime";
                    return null;
                }
                if (!this.contactsHeld(record)) {
                    record.phase = XR_HAND_SPRAWL_GESTURE_PHASE.FIST_SEALED;
                    record.chordEnteredAtMs = 0;
                    record.lastObservation = "contact-chord-released-before-prime";
                    return null;
                }
                if (now - record.chordEnteredAtMs >= PROFILE.chordHoldMs) {
                    record.phase = XR_HAND_SPRAWL_GESTURE_PHASE.SPRAWL_PRIMED;
                    record.primedAtMs = now;
                    record.armedOpenScore = Math.min(record.armedOpenScore, metrics.openScore);
                    record.peakExpansionVelocity = 0;
                    record.lastObservation = "manual-sprawl-primed";
                }
                return null;
            }
            case XR_HAND_SPRAWL_GESTURE_PHASE.SPRAWL_PRIMED: {
                if (metrics.sealedFist) {
                    record.armedOpenScore = Math.min(record.armedOpenScore, metrics.openScore);
                    record.lastObservation = "manual-sprawl-primed-hold";
                    return null;
                }
                record.phase = XR_HAND_SPRAWL_GESTURE_PHASE.SPRAWL_ARMED;
                record.armedAtMs = now;
                record.peakExpansionVelocity = Math.max(0, record.expansionVelocity);
                record.lastObservation = "sprawl-armed-from-anatomical-contact-chord";
                return null;
            }
            case XR_HAND_SPRAWL_GESTURE_PHASE.SPRAWL_ARMED: {
                const elapsed = now - record.armedAtMs;
                record.peakExpansionVelocity = Math.max(record.peakExpansionVelocity, record.expansionVelocity);
                const opennessDelta = metrics.openScore - record.armedOpenScore;
                const fastCommit = elapsed >= PROFILE.minSprawlCommitMs
                    && elapsed <= PROFILE.maxSprawlCommitMs
                    && metrics.openScore >= PROFILE.minOpenScoreForCommit
                    && opennessDelta >= PROFILE.minOpennessDelta
                    && record.peakExpansionVelocity >= PROFILE.minExpansionVelocityPerSecond;
                if (fastCommit) {
                    record.phase = XR_HAND_SPRAWL_GESTURE_PHASE.RELEASE_REQUIRED;
                    record.commitCount++;
                    record.lastCommitAtMs = now;
                    record.lastObservation = "fist-sprawl-commit";
                    return Object.freeze({ type: "manual-fist-sprawl-commit", handedness: record.handedness, atMs: now });
                }
                const openedTooSlowly = metrics.openScore >= PROFILE.releaseOpenScore
                    && record.peakExpansionVelocity < PROFILE.minExpansionVelocityPerSecond;
                if (elapsed > PROFILE.maxSprawlCommitMs || openedTooSlowly) {
                    record.phase = XR_HAND_SPRAWL_GESTURE_PHASE.AWAIT_RELEASE;
                    this.resetContactQualification(record, now);
                    record.lastObservation = "slow-or-expired-sprawl-cancel";
                }
                else {
                    record.lastObservation = "sprawl-armed-awaiting-fast-open";
                }
                return null;
            }
            case XR_HAND_SPRAWL_GESTURE_PHASE.RELEASE_REQUIRED: {
                // A committed open hand is usable immediately. The next closed
                // fist begins a NEW qualification, without an extra neutral hold.
                if (metrics.sealedFist) {
                    record.phase = XR_HAND_SPRAWL_GESTURE_PHASE.FIST_SEAL_CANDIDATE;
                    record.sealEnteredAtMs = now;
                    record.lastObservation = "fresh-fist-after-commit";
                }
                else {
                    record.lastObservation = "release-required";
                }
                return null;
            }
            default:
                Object.assign(record, createRecord(record.handedness), { lastObservation: "unknown-phase-reset" });
                return null;
        }
    }

    getDiagnostics() {
        return ["left", "right"].map((handedness) => {
            const record = this.getRecord(handedness);
            const thenar = record?.thenarContact;
            const indexSide = record?.indexSideContact;
            return {
                handedness,
                phase: record?.phase,
                reservation: this.ownsManualPresentationLane(handedness) ? "reserved" : "available",
                closureScore: record?.closureScore ?? 0,
                openScore: record?.openScore ?? 0,
                fingerSeal: record?.fingerSeal === true,
                thumbIndexSeal: record?.thumbIndexSeal === true,
                maxFingerTerminalToPalmRatio: record?.maxFingerTerminalToPalmRatio ?? Number.POSITIVE_INFINITY,
                thumbIndexSealRatio: record?.thumbIndexSealRatio ?? Number.POSITIVE_INFINITY,
                thenarContactPhase: thenar?.phase ?? XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.CLEAR,
                thenarContactGapMeters: thenar?.lastGapMeters ?? Number.POSITIVE_INFINITY,
                indexSideContactPhase: indexSide?.phase ?? XR_HAND_MANUAL_SPRAWL_CONTACT_PHASE.CLEAR,
                indexSideContactGapMeters: indexSide?.lastGapMeters ?? Number.POSITIVE_INFINITY,
                chordEnteredAtMs: record?.chordEnteredAtMs ?? 0,
                primedAtMs: record?.primedAtMs ?? 0,
                expansionVelocity: record?.expansionVelocity ?? 0,
                peakExpansionVelocity: record?.peakExpansionVelocity ?? 0,
                armedAtMs: record?.armedAtMs ?? 0,
                commitCount: record?.commitCount ?? 0,
                lastObservation: record?.lastObservation,
                lastCommitAtMs: record?.lastCommitAtMs ?? 0,
            };
        });
    }
}
