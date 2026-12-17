import * as THREE from 'three';
import { XR_CONTROLLER_LOCATOR_VISUAL_STATE } from './XRControllerWireframeVFXAuthority.js';
import {
    XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION,
    XR_CONTROLLER_ENTRY_RUNTIME_HANDOFF_EVENT,
} from './XRControllerEntryPresentationAuthority.js';

export const XR_CONTROLLER_SEARCH_PHASE = Object.freeze({
    IDLE: 'idle',
    OPEN_HAND_READY: 'open-hand-ready',
    PALM_VERTICAL_ARMED: 'palm-vertical-armed',
    SEARCHING: 'searching',
});

export const XR_CONTROLLER_LOCATOR_PHASE = Object.freeze({
    UNAVAILABLE: 'unavailable',
    HELD: 'held',
    LOCATABLE: 'locatable',
    SEARCH_REVEALED: 'search-revealed',
    PROXIMITY_REVEALED: 'proximity-revealed',
    FOUND: 'found',
    REACQUIRING: 'reacquiring',
});

export const XR_CONTROLLER_LOCATOR_EVENT = Object.freeze({
    HELD_OBSERVED: 'held-observed',
    RELEASE_COMMITTED: 'release-committed',
    POSE_LOSS_LOCATABLE: 'pose-loss-locatable',
    SEARCH_STARTED: 'search-started',
    SEARCH_ENDED_OUTSIDE: 'search-ended-outside',
    SEARCH_ENDED_PROXIMITY: 'search-ended-proximity',
    SEARCH_FOUND: 'search-found',
    PROXIMITY_ENTERED: 'proximity-entered',
    PROXIMITY_FOUND: 'proximity-found',
    PROXIMITY_EXITED: 'proximity-exited',
    PICKUP_STARTED: 'pickup-started',
    PICKUP_CANCELLED: 'pickup-cancelled',
    POINT_UNAVAILABLE: 'point-unavailable',
});

const XR_CONTROLLER_LOCATOR_POINT_PHASE = Object.freeze({
    UNAVAILABLE: 'unavailable',
    CURRENT: 'current',
    RETAINED: 'retained',
});

const XR_CONTROLLER_ENTRY_RELEASE_ACTION_BY_POINT_PHASE = Object.freeze({
    [XR_CONTROLLER_LOCATOR_POINT_PHASE.CURRENT]: 'commitReleasedControllerEntryRuntimeHandoffAtCurrentPoint',
});

const XR_CONTROLLER_RELATIONSHIP_HISTORY = Object.freeze({
    UNPROVEN: 'unproven',
    HELD_ESTABLISHED: 'held-established',
});

const XR_CONTROLLER_ENTRY_HANDOFF_STATUS = Object.freeze({
    NONE: 'none',
    AWAITING_CURRENT_POINT: 'awaiting-current-point',
    COMMITTED: 'committed',
});

const XR_CONTROLLER_ENTRY_HANDOFF_ACTION_BY_DISPOSITION = Object.freeze({
    [XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION.UNRESOLVED]: 'deferControllerEntryRuntimeHandoff',
    [XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION.HELD_OBSERVED]: 'commitHeldControllerEntryRuntimeHandoff',
    [XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION.RELEASED_OBSERVED]: 'commitReleasedControllerEntryRuntimeHandoff',
});

const XR_CONTROLLER_ENTRY_POINT_TRANSITION_ACTION = Object.freeze({
    [`${XR_CONTROLLER_LOCATOR_POINT_PHASE.UNAVAILABLE}->${XR_CONTROLLER_LOCATOR_POINT_PHASE.CURRENT}`]: 'reconcilePendingControllerEntryRuntimeHandoffAtCurrentPoint',
    [`${XR_CONTROLLER_LOCATOR_POINT_PHASE.RETAINED}->${XR_CONTROLLER_LOCATOR_POINT_PHASE.CURRENT}`]: 'reconcilePendingControllerEntryRuntimeHandoffAtCurrentPoint',
});

const XR_CONTROLLER_ENTRY_STATUS_ACTION_AT_CURRENT_POINT = Object.freeze({
    [XR_CONTROLLER_ENTRY_HANDOFF_STATUS.AWAITING_CURRENT_POINT]: 'reconcileControllerEntryRuntimeHandoff',
});

const XR_CONTROLLER_ENTRY_EVENT_ACTION_BY_SESSION_PHASE = Object.freeze({
    active: 'stageControllerEntryRuntimeHandoffFromEvent',
});

export const XR_CONTROLLER_PROXIMITY_PHASE = Object.freeze({
    DORMANT: 'dormant',
    MOVEMENT_ELIGIBLE: 'movement-eligible',
    REVEALED: 'revealed',
    FOUND: 'found',
});

const XR_CONTROLLER_LOCATOR_TRANSITIONS = Object.freeze({
    [XR_CONTROLLER_LOCATOR_PHASE.UNAVAILABLE]: Object.freeze({
        [XR_CONTROLLER_LOCATOR_EVENT.HELD_OBSERVED]: XR_CONTROLLER_LOCATOR_PHASE.HELD,
        [XR_CONTROLLER_LOCATOR_EVENT.RELEASE_COMMITTED]: XR_CONTROLLER_LOCATOR_PHASE.LOCATABLE,
    }),
    [XR_CONTROLLER_LOCATOR_PHASE.HELD]: Object.freeze({
        [XR_CONTROLLER_LOCATOR_EVENT.RELEASE_COMMITTED]: XR_CONTROLLER_LOCATOR_PHASE.LOCATABLE,
    }),
    [XR_CONTROLLER_LOCATOR_PHASE.LOCATABLE]: Object.freeze({
        [XR_CONTROLLER_LOCATOR_EVENT.HELD_OBSERVED]: XR_CONTROLLER_LOCATOR_PHASE.HELD,
        [XR_CONTROLLER_LOCATOR_EVENT.SEARCH_STARTED]: XR_CONTROLLER_LOCATOR_PHASE.SEARCH_REVEALED,
        [XR_CONTROLLER_LOCATOR_EVENT.SEARCH_FOUND]: XR_CONTROLLER_LOCATOR_PHASE.FOUND,
        [XR_CONTROLLER_LOCATOR_EVENT.PROXIMITY_ENTERED]: XR_CONTROLLER_LOCATOR_PHASE.PROXIMITY_REVEALED,
        [XR_CONTROLLER_LOCATOR_EVENT.PROXIMITY_FOUND]: XR_CONTROLLER_LOCATOR_PHASE.FOUND,
        [XR_CONTROLLER_LOCATOR_EVENT.PICKUP_STARTED]: XR_CONTROLLER_LOCATOR_PHASE.REACQUIRING,
        [XR_CONTROLLER_LOCATOR_EVENT.POINT_UNAVAILABLE]: XR_CONTROLLER_LOCATOR_PHASE.UNAVAILABLE,
    }),
    [XR_CONTROLLER_LOCATOR_PHASE.SEARCH_REVEALED]: Object.freeze({
        [XR_CONTROLLER_LOCATOR_EVENT.HELD_OBSERVED]: XR_CONTROLLER_LOCATOR_PHASE.HELD,
        [XR_CONTROLLER_LOCATOR_EVENT.SEARCH_FOUND]: XR_CONTROLLER_LOCATOR_PHASE.FOUND,
        [XR_CONTROLLER_LOCATOR_EVENT.PROXIMITY_FOUND]: XR_CONTROLLER_LOCATOR_PHASE.FOUND,
        [XR_CONTROLLER_LOCATOR_EVENT.SEARCH_ENDED_OUTSIDE]: XR_CONTROLLER_LOCATOR_PHASE.LOCATABLE,
        [XR_CONTROLLER_LOCATOR_EVENT.SEARCH_ENDED_PROXIMITY]: XR_CONTROLLER_LOCATOR_PHASE.PROXIMITY_REVEALED,
        [XR_CONTROLLER_LOCATOR_EVENT.PICKUP_STARTED]: XR_CONTROLLER_LOCATOR_PHASE.REACQUIRING,
        [XR_CONTROLLER_LOCATOR_EVENT.POINT_UNAVAILABLE]: XR_CONTROLLER_LOCATOR_PHASE.UNAVAILABLE,
    }),
    [XR_CONTROLLER_LOCATOR_PHASE.PROXIMITY_REVEALED]: Object.freeze({
        [XR_CONTROLLER_LOCATOR_EVENT.HELD_OBSERVED]: XR_CONTROLLER_LOCATOR_PHASE.HELD,
        [XR_CONTROLLER_LOCATOR_EVENT.SEARCH_STARTED]: XR_CONTROLLER_LOCATOR_PHASE.SEARCH_REVEALED,
        [XR_CONTROLLER_LOCATOR_EVENT.SEARCH_FOUND]: XR_CONTROLLER_LOCATOR_PHASE.FOUND,
        [XR_CONTROLLER_LOCATOR_EVENT.PROXIMITY_FOUND]: XR_CONTROLLER_LOCATOR_PHASE.FOUND,
        [XR_CONTROLLER_LOCATOR_EVENT.PROXIMITY_EXITED]: XR_CONTROLLER_LOCATOR_PHASE.LOCATABLE,
        [XR_CONTROLLER_LOCATOR_EVENT.PICKUP_STARTED]: XR_CONTROLLER_LOCATOR_PHASE.REACQUIRING,
        [XR_CONTROLLER_LOCATOR_EVENT.POINT_UNAVAILABLE]: XR_CONTROLLER_LOCATOR_PHASE.UNAVAILABLE,
    }),
    [XR_CONTROLLER_LOCATOR_PHASE.FOUND]: Object.freeze({
        [XR_CONTROLLER_LOCATOR_EVENT.HELD_OBSERVED]: XR_CONTROLLER_LOCATOR_PHASE.HELD,
        [XR_CONTROLLER_LOCATOR_EVENT.PICKUP_STARTED]: XR_CONTROLLER_LOCATOR_PHASE.REACQUIRING,
    }),
    [XR_CONTROLLER_LOCATOR_PHASE.REACQUIRING]: Object.freeze({
        [XR_CONTROLLER_LOCATOR_EVENT.HELD_OBSERVED]: XR_CONTROLLER_LOCATOR_PHASE.HELD,
        [XR_CONTROLLER_LOCATOR_EVENT.PICKUP_CANCELLED]: XR_CONTROLLER_LOCATOR_PHASE.FOUND,
    }),
});

const XR_CONTROLLER_LOCATOR_VISUAL_BY_PHASE = Object.freeze({
    [XR_CONTROLLER_LOCATOR_PHASE.UNAVAILABLE]: XR_CONTROLLER_LOCATOR_VISUAL_STATE.OFF,
    [XR_CONTROLLER_LOCATOR_PHASE.HELD]: XR_CONTROLLER_LOCATOR_VISUAL_STATE.OFF,
    [XR_CONTROLLER_LOCATOR_PHASE.LOCATABLE]: XR_CONTROLLER_LOCATOR_VISUAL_STATE.OFF,
    [XR_CONTROLLER_LOCATOR_PHASE.SEARCH_REVEALED]: XR_CONTROLLER_LOCATOR_VISUAL_STATE.SEARCH_PULSE,
    [XR_CONTROLLER_LOCATOR_PHASE.PROXIMITY_REVEALED]: XR_CONTROLLER_LOCATOR_VISUAL_STATE.PROXIMITY_PULSE,
    [XR_CONTROLLER_LOCATOR_PHASE.FOUND]: XR_CONTROLLER_LOCATOR_VISUAL_STATE.FOUND_GLOW,
    [XR_CONTROLLER_LOCATOR_PHASE.REACQUIRING]: XR_CONTROLLER_LOCATOR_VISUAL_STATE.FOUND_GLOW,
});

const XR_CONTROLLER_PROXIMITY_PHASE_BY_EVENT = Object.freeze({
    [XR_CONTROLLER_LOCATOR_EVENT.PROXIMITY_FOUND]: XR_CONTROLLER_PROXIMITY_PHASE.FOUND,
    [XR_CONTROLLER_LOCATOR_EVENT.PROXIMITY_ENTERED]: XR_CONTROLLER_PROXIMITY_PHASE.REVEALED,
    [XR_CONTROLLER_LOCATOR_EVENT.PROXIMITY_EXITED]: XR_CONTROLLER_PROXIMITY_PHASE.DORMANT,
});

const SEARCH_GESTURE_PROFILE = Object.freeze({
    minValidFingerChains: 3,
    minMeanExtensionRatio: 0.78,
    minTipSpanPalmWidths: 0.94,
    minThumbGapPalmWidths: 0.20,
    minFingerUpDot: 0.60,
    maxPalmNormalUpAbsDot: 0.38,
    verticalHoldMs: 220,
    releaseGraceMs: 150,
});

const SEARCH_RIPPLE_PROFILE = Object.freeze({
    durationSeconds: 1.35,
    maxRadiusMeters: 2.60,
    softnessMeters: 0.13,
    strength: 0.86,
    anisotropy: 0.24,
    hitCrestThreshold: 0.10,
    priority: 3,
});

const FOUND_RIPPLE_PROFILE = Object.freeze({
    durationSeconds: 0.90,
    maxRadiusMeters: 0.52,
    softnessMeters: 0.075,
    strength: 0.80,
    anisotropy: 0.08,
    verticalOffsetMeters: 0.075,
    priority: 2,
});

const PROXIMITY_PROFILE = Object.freeze({
    movementProbeMeters: 0.12,
    revealMeters: 0.90,
    foundMeters: 0.48,
    exitMeters: 1.08,
});

const FINGER_CHAINS = Object.freeze([
    Object.freeze(['index-finger-metacarpal', 'index-finger-phalanx-proximal', 'index-finger-phalanx-intermediate', 'index-finger-phalanx-distal', 'index-finger-tip']),
    Object.freeze(['middle-finger-metacarpal', 'middle-finger-phalanx-proximal', 'middle-finger-phalanx-intermediate', 'middle-finger-phalanx-distal', 'middle-finger-tip']),
    Object.freeze(['ring-finger-metacarpal', 'ring-finger-phalanx-proximal', 'ring-finger-phalanx-intermediate', 'ring-finger-phalanx-distal', 'ring-finger-tip']),
    Object.freeze(['pinky-finger-metacarpal', 'pinky-finger-phalanx-proximal', 'pinky-finger-phalanx-intermediate', 'pinky-finger-phalanx-distal', 'pinky-finger-tip']),
]);

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const EPSILON_SQ = 1e-8;

function clamp01(value) {
    return THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
}

function validJoint(state, name) {
    const joint = state?.joints?.get?.(name);
    return joint?.valid === true ? joint : null;
}

function distance(a, b) {
    return a?.position?.distanceTo?.(b.position) ?? Number.POSITIVE_INFINITY;
}

function chainExtensionRatio(state, chain) {
    const j0 = validJoint(state, chain[0]);
    const j1 = validJoint(state, chain[1]);
    const j2 = validJoint(state, chain[2]);
    const j3 = validJoint(state, chain[3]);
    const j4 = validJoint(state, chain[4]);
    if (!j0 || !j1 || !j2 || !j3 || !j4)
        return null;
    const pathLength = distance(j0, j1)
        + distance(j1, j2)
        + distance(j2, j3)
        + distance(j3, j4);
    const chord = distance(j0, j4);
    return Number.isFinite(chord) && pathLength > 0.001
        ? clamp01(chord / pathLength)
        : null;
}

function createControllerRecord(controllerIndex, handedness) {
    return {
        controllerIndex,
        handedness,
        phase: XR_CONTROLLER_LOCATOR_PHASE.UNAVAILABLE,
        pointPhase: XR_CONTROLLER_LOCATOR_POINT_PHASE.UNAVAILABLE,
        locatorPoint: new THREE.Vector3(),
        relationshipHistory: XR_CONTROLLER_RELATIONSHIP_HISTORY.UNPROVEN,
        lastPhysicalState: 'unknown',
        entryHandoffDisposition: XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION.UNRESOLVED,
        entryHandoffStatus: XR_CONTROLLER_ENTRY_HANDOFF_STATUS.NONE,
        entryHandoffSerial: 0,
        proximityPhase: XR_CONTROLLER_PROXIMITY_PHASE.DORMANT,
        phaseEnteredAtMs: 0,
        foundEpoch: 0,
        lastReason: 'created',
    };
}

function createHandObservation(handedness) {
    return {
        handedness,
        openQualified: false,
        verticalQualified: false,
        palmCenter: new THREE.Vector3(),
        fingerAxis: new THREE.Vector3(0, 1, 0),
        palmNormal: new THREE.Vector3(0, 0, -1),
        validFingerChains: 0,
        meanExtensionRatio: 0,
    };
}

function createSearchState(handedness) {
    return {
        handedness,
        phase: XR_CONTROLLER_SEARCH_PHASE.IDLE,
        phaseEnteredAtMs: 0,
        lastVerticalQualifiedAtMs: Number.NEGATIVE_INFINITY,
        sourceId: '',
        lastReason: 'created',
    };
}

/**
 * PASS69.507 — state-normalized semantic controller locator coordinator.
 *
 * This authority creates no meshes, performs no scene traversal, raycasts no
 * targets, and never owns a hand/controller interaction lane. It observes the
 * canonical hand/controller snapshots, drives the existing wireframe/ripple
 * presenters, and treats the already-retained controller pose as an invisible
 * mathematical locator point.
 */
export class XRControllerLocatorAuthority {
    constructor({
        input,
        rippleEffect,
        camera,
        getHandStates = () => [],
        getControllerPhysicalState = () => 'unknown',
        isManualPresentationGestureLaneOwned = () => false,
        eventTarget = typeof window !== 'undefined' ? window : null,
    }) {
        this.input = input;
        this.rippleEffect = rippleEffect;
        this.camera = camera;
        this.getHandStates = getHandStates;
        this.getControllerPhysicalState = getControllerPhysicalState;
        this.isManualPresentationGestureLaneOwned = isManualPresentationGestureLaneOwned;
        this.eventTarget = eventTarget;
        this.onControllerEntryRuntimeHandoff = (event) => this.consumeControllerEntryRuntimeHandoff(event);
        this.eventTarget?.addEventListener?.(XR_CONTROLLER_ENTRY_RUNTIME_HANDOFF_EVENT, this.onControllerEntryRuntimeHandoff);

        this.controllers = [
            createControllerRecord(0, 'left'),
            createControllerRecord(1, 'right'),
        ];
        this.handObservations = new Map([
            ['left', createHandObservation('left')],
            ['right', createHandObservation('right')],
        ]);
        this.searches = new Map([
            ['left', createSearchState('left')],
            ['right', createSearchState('right')],
        ]);
        this.sessionPhase = 'inactive';
        this.lastViewerProbePosition = new THREE.Vector3();
        this.viewerPosition = new THREE.Vector3();
        this.viewerProbePhase = 'uninitialized';
        this.searchFieldSample = {
            displacement: new THREE.Vector3(),
            energy: 0,
            pressure: 0,
            slope: 0,
            dimple: 0,
            crest: 0,
            echo: 0,
            pre: 0,
            boundary: 0,
            directional: 0,
            radial: 0,
            reseal: 0,
        };
        this.foundRippleOrigin = new THREE.Vector3();
        this.tmpViewerSegment = new THREE.Vector3();
        this.tmpViewerToPoint = new THREE.Vector3();
        this.tmpViewerClosestPoint = new THREE.Vector3();
        this.tmpPalmAcross = new THREE.Vector3();
        this.tmpFingerAxis = new THREE.Vector3();
        this.tmpPalmNormal = new THREE.Vector3();
        this.diagnostics = {
            pass: 'PASS69.510-controller-entry-runtime-handoff',
            lastReason: 'created',
            searchHits: 0,
            proximityHits: 0,
        };
    }

    start(nowMs = performance.now()) {
        this.sessionPhase = 'active';
        this.reset(nowMs, 'session-start');
    }

    stop(nowMs = performance.now(), reason = 'session-stop') {
        this.cancelAllSearchRipples();
        for (const record of this.controllers) {
            this.input?.setControllerLocatorVisualState?.(
                record.controllerIndex,
                XR_CONTROLLER_LOCATOR_VISUAL_STATE.OFF,
                nowMs,
            );
        }
        this.sessionPhase = 'inactive';
        this.reset(nowMs, reason);
    }

    reset(nowMs = performance.now(), reason = 'reset') {
        this.cancelAllSearchRipples();
        for (const search of this.searches.values()) {
            search.phase = XR_CONTROLLER_SEARCH_PHASE.IDLE;
            search.phaseEnteredAtMs = Number(nowMs) || 0;
            search.lastVerticalQualifiedAtMs = Number.NEGATIVE_INFINITY;
            search.sourceId = '';
            search.lastReason = reason;
        }
        this.viewerProbePhase = 'uninitialized';
        for (const record of this.controllers) {
            record.phase = XR_CONTROLLER_LOCATOR_PHASE.UNAVAILABLE;
            record.pointPhase = XR_CONTROLLER_LOCATOR_POINT_PHASE.UNAVAILABLE;
            record.locatorPoint.set(0, 0, 0);
            record.relationshipHistory = XR_CONTROLLER_RELATIONSHIP_HISTORY.UNPROVEN;
            record.lastPhysicalState = 'unknown';
            record.entryHandoffDisposition = XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION.UNRESOLVED;
            record.entryHandoffStatus = XR_CONTROLLER_ENTRY_HANDOFF_STATUS.NONE;
            record.entryHandoffSerial = 0;
            record.proximityPhase = XR_CONTROLLER_PROXIMITY_PHASE.DORMANT;
            record.phaseEnteredAtMs = Number(nowMs) || 0;
            record.foundEpoch = 0;
            record.lastReason = reason;
        }
        this.diagnostics.lastReason = reason;
    }

    setControllerPhase(record, nextPhase, reason, nowMs) {
        if (!record || record.phase === nextPhase)
            return false;
        record.phase = nextPhase;
        record.phaseEnteredAtMs = Number(nowMs) || 0;
        record.lastReason = reason;
        return true;
    }

    applyControllerPhasePresentation(record, nowMs, transition = null) {
        const visualState = XR_CONTROLLER_LOCATOR_VISUAL_BY_PHASE[record?.phase]
            ?? XR_CONTROLLER_LOCATOR_VISUAL_STATE.OFF;
        this.input?.setControllerLocatorVisualState?.(
            record?.controllerIndex,
            visualState,
            nowMs,
            Object.freeze({
                locatorPhase: record?.phase ?? XR_CONTROLLER_LOCATOR_PHASE.UNAVAILABLE,
                previousLocatorPhase: transition?.previousPhase ?? null,
                event: transition?.event ?? null,
                reason: transition?.reason ?? record?.lastReason ?? 'locator-presentation',
            }),
        );
    }

    dispatchControllerEvent(record, event, nowMs, detail = null) {
        if (!record)
            return false;
        const nextPhase = XR_CONTROLLER_LOCATOR_TRANSITIONS[record.phase]?.[event];
        if (!nextPhase)
            return false;
        const previousPhase = record.phase;
        const transitionReason = String(detail?.reason ?? event);
        this.setControllerPhase(record, nextPhase, transitionReason, nowMs);
        this.applyControllerPhasePresentation(record, nowMs, {
            previousPhase,
            event,
            reason: transitionReason,
        });
        if (nextPhase === XR_CONTROLLER_LOCATOR_PHASE.FOUND
            && previousPhase !== XR_CONTROLLER_LOCATOR_PHASE.FOUND) {
            record.foundEpoch += 1;
            const sourceKind = detail?.sourceKind === 'proximity' ? 'proximity' : 'search';
            if (sourceKind === 'search') {
                const search = this.getSearchState(record.handedness);
                if (search?.phase === XR_CONTROLLER_SEARCH_PHASE.SEARCHING)
                    this.setSearchPhase(record.handedness, XR_CONTROLLER_SEARCH_PHASE.IDLE, 'associated-controller-found', nowMs);
            }
            this.emitFoundRipple(record, nowMs * 0.001, sourceKind);
            if (sourceKind === 'search')
                this.diagnostics.searchHits += 1;
            else
                this.diagnostics.proximityHits += 1;
        }
        if (nextPhase === XR_CONTROLLER_LOCATOR_PHASE.HELD) {
            record.proximityPhase = XR_CONTROLLER_PROXIMITY_PHASE.DORMANT;
            const search = this.getSearchState(record.handedness);
            if (search?.phase !== XR_CONTROLLER_SEARCH_PHASE.IDLE)
                this.setSearchPhase(record.handedness, XR_CONTROLLER_SEARCH_PHASE.IDLE, 'associated-controller-held', nowMs);
        }
        return true;
    }

    setSearchPhase(handedness, nextPhase, reason, nowMs) {
        const search = this.getSearchState(handedness);
        if (!search || search.phase === nextPhase)
            return false;
        const previousPhase = search.phase;
        const previousSourceId = search.sourceId;
        search.phase = nextPhase;
        search.phaseEnteredAtMs = Number(nowMs) || 0;
        search.lastReason = reason;
        search.sourceId = nextPhase === XR_CONTROLLER_SEARCH_PHASE.SEARCHING
            ? `controller-locator-search:${handedness}`
            : '';

        if (previousPhase === XR_CONTROLLER_SEARCH_PHASE.SEARCHING
            && nextPhase !== XR_CONTROLLER_SEARCH_PHASE.SEARCHING) {
            if (previousSourceId)
                this.rippleEffect?.cancelSource?.(previousSourceId, 'controller-locator-search-ended');
            this.reconcileSearchRevealAfterExit(handedness, nowMs);
        }

        if (nextPhase === XR_CONTROLLER_SEARCH_PHASE.SEARCHING) {
            search.lastVerticalQualifiedAtMs = Number(nowMs) || 0;
            this.revealSearchCandidateForHand(handedness, nowMs);
            this.ensureSearchRipple(search, nowMs * 0.001);
        }
        return true;
    }

    getControllerRecord(controllerIndex) {
        return this.controllers[controllerIndex] ?? null;
    }

    getHandObservation(handedness) {
        return this.handObservations.get(handedness) ?? null;
    }

    getSearchState(handedness) {
        return this.searches.get(handedness) ?? null;
    }

    getControllerRecordForHand(handedness) {
        return this.controllers.find((record) => record.handedness === handedness) ?? null;
    }

    hasLocatableControllerForHand(handedness) {
        const record = this.getControllerRecordForHand(handedness);
        if (!record)
            return false;
        if (record.phase === XR_CONTROLLER_LOCATOR_PHASE.LOCATABLE)
            return record.pointPhase === XR_CONTROLLER_LOCATOR_POINT_PHASE.CURRENT;
        if (record.phase === XR_CONTROLLER_LOCATOR_PHASE.PROXIMITY_REVEALED
            || record.phase === XR_CONTROLLER_LOCATOR_PHASE.SEARCH_REVEALED)
            return record.pointPhase !== XR_CONTROLLER_LOCATOR_POINT_PHASE.UNAVAILABLE;
        return false;
    }

    isRecordSpatiallyEligible(record) {
        if (!record)
            return false;
        if (record.phase === XR_CONTROLLER_LOCATOR_PHASE.LOCATABLE)
            return record.pointPhase === XR_CONTROLLER_LOCATOR_POINT_PHASE.CURRENT;
        if (record.phase === XR_CONTROLLER_LOCATOR_PHASE.PROXIMITY_REVEALED
            || record.phase === XR_CONTROLLER_LOCATOR_PHASE.SEARCH_REVEALED)
            return record.pointPhase !== XR_CONTROLLER_LOCATOR_POINT_PHASE.UNAVAILABLE;
        return false;
    }

    consumeControllerEntryRuntimeHandoff(event) {
        const action = XR_CONTROLLER_ENTRY_EVENT_ACTION_BY_SESSION_PHASE[this.sessionPhase];
        return this[action]?.(event) ?? false;
    }

    stageControllerEntryRuntimeHandoffFromEvent(event) {
        const detail = event?.detail ?? null;
        const record = this.controllers[Number(detail?.controllerIndex)] ?? null;
        return this.stageControllerEntryRuntimeHandoff(
            record,
            detail,
            Number(detail?.completedAtMs) || performance.now(),
        );
    }

    stageControllerEntryRuntimeHandoff(record, detail, nowMs) {
        if (!record)
            return false;
        record.entryHandoffDisposition = detail?.physicalDisposition
            ?? XR_CONTROLLER_ENTRY_PHYSICAL_DISPOSITION.UNRESOLVED;
        record.entryHandoffSerial = Number(detail?.entrySerial) || 0;
        record.entryHandoffStatus = XR_CONTROLLER_ENTRY_HANDOFF_STATUS.AWAITING_CURRENT_POINT;
        return this.reconcileControllerEntryRuntimeHandoff(record, nowMs);
    }

    reconcileControllerEntryRuntimeHandoff(record, nowMs) {
        const action = XR_CONTROLLER_ENTRY_HANDOFF_ACTION_BY_DISPOSITION[record?.entryHandoffDisposition];
        return this[action]?.(record, nowMs) ?? false;
    }

    deferControllerEntryRuntimeHandoff() {
        return false;
    }

    reconcilePendingControllerEntryRuntimeHandoffAtCurrentPoint(record, nowMs) {
        const action = XR_CONTROLLER_ENTRY_STATUS_ACTION_AT_CURRENT_POINT[record?.entryHandoffStatus];
        return this[action]?.(record, nowMs) ?? false;
    }

    commitHeldControllerEntryRuntimeHandoff(record, nowMs) {
        record.relationshipHistory = XR_CONTROLLER_RELATIONSHIP_HISTORY.HELD_ESTABLISHED;
        const committed = this.dispatchControllerEvent(
            record,
            XR_CONTROLLER_LOCATOR_EVENT.HELD_OBSERVED,
            nowMs,
            { reason: 'entry-handoff-held-observed' },
        );
        record.entryHandoffStatus = committed
            ? XR_CONTROLLER_ENTRY_HANDOFF_STATUS.COMMITTED
            : record.entryHandoffStatus;
        return committed;
    }

    commitReleasedControllerEntryRuntimeHandoff(record, nowMs) {
        const action = XR_CONTROLLER_ENTRY_RELEASE_ACTION_BY_POINT_PHASE[record?.pointPhase];
        return this[action]?.(record, nowMs) ?? false;
    }

    commitReleasedControllerEntryRuntimeHandoffAtCurrentPoint(record, nowMs) {
        const committed = this.dispatchControllerEvent(
            record,
            XR_CONTROLLER_LOCATOR_EVENT.RELEASE_COMMITTED,
            nowMs,
            { reason: 'entry-handoff-release-committed-current-point' },
        );
        record.entryHandoffStatus = committed
            ? XR_CONTROLLER_ENTRY_HANDOFF_STATUS.COMMITTED
            : record.entryHandoffStatus;
        return committed;
    }

    observeControllerRecords(nowMs) {
        const states = this.input?.getControllerStates?.() ?? [];
        for (let i = 0; i < this.controllers.length; i++) {
            const record = this.controllers[i];
            const controller = states[i] ?? null;
            if (controller?.handedness === 'left' || controller?.handedness === 'right')
                record.handedness = controller.handedness;

            const previousPointPhase = record.pointPhase;
            if (controller?.gripPosePhase === 'tracked'
                && controller?.gripPosePosition?.isVector3 === true) {
                record.locatorPoint.copy(controller.gripPosePosition);
                record.pointPhase = XR_CONTROLLER_LOCATOR_POINT_PHASE.CURRENT;
            }
            else if (record.pointPhase === XR_CONTROLLER_LOCATOR_POINT_PHASE.CURRENT) {
                record.pointPhase = XR_CONTROLLER_LOCATOR_POINT_PHASE.RETAINED;
            }

            const pointTransitionAction = XR_CONTROLLER_ENTRY_POINT_TRANSITION_ACTION[`${previousPointPhase}->${record.pointPhase}`];
            this[pointTransitionAction]?.(record, nowMs);

            const physicalState = String(this.getControllerPhysicalState(record.handedness) ?? 'unknown');
            const previousPhysicalState = record.lastPhysicalState;
            record.lastPhysicalState = physicalState;

            const physicalEvent = this.resolveControllerPhysicalEvent(record, controller, physicalState, previousPhysicalState);
            if (physicalEvent)
                this.dispatchControllerEvent(record, physicalEvent.event, nowMs, physicalEvent.detail);

            if (record.pointPhase === XR_CONTROLLER_LOCATOR_POINT_PHASE.UNAVAILABLE)
                this.dispatchControllerEvent(record, XR_CONTROLLER_LOCATOR_EVENT.POINT_UNAVAILABLE, nowMs, { reason: 'locator-point-unavailable' });
        }
    }

    resolveControllerPhysicalEvent(record, controller, physicalState, previousPhysicalState) {
        const phase = record?.phase;
        const handlers = {
            held: () => {
                record.relationshipHistory = XR_CONTROLLER_RELATIONSHIP_HISTORY.HELD_ESTABLISHED;
                return {
                    event: XR_CONTROLLER_LOCATOR_EVENT.HELD_OBSERVED,
                    detail: { reason: 'physical-held' },
                };
            },
            'pickup-candidate': () => ({
                event: XR_CONTROLLER_LOCATOR_EVENT.PICKUP_STARTED,
                detail: { reason: 'physical-pickup-started' },
            }),
            released: () => {
                if (phase === XR_CONTROLLER_LOCATOR_PHASE.REACQUIRING) {
                    return {
                        event: XR_CONTROLLER_LOCATOR_EVENT.PICKUP_CANCELLED,
                        detail: { reason: 'physical-pickup-cancelled' },
                    };
                }
                const releaseEdge = record.relationshipHistory === XR_CONTROLLER_RELATIONSHIP_HISTORY.HELD_ESTABLISHED
                    && record.pointPhase === XR_CONTROLLER_LOCATOR_POINT_PHASE.CURRENT
                    && (previousPhysicalState === 'held'
                        || previousPhysicalState === 'release-candidate'
                        || phase === XR_CONTROLLER_LOCATOR_PHASE.HELD
                        || phase === XR_CONTROLLER_LOCATOR_PHASE.UNAVAILABLE);
                return releaseEdge
                    ? {
                        event: XR_CONTROLLER_LOCATOR_EVENT.RELEASE_COMMITTED,
                        detail: { reason: 'physical-release-committed-current-point' },
                    }
                    : null;
            },
            unknown: () => null,
            'release-candidate': () => null,
        };
        return handlers[physicalState]?.() ?? null;
    }

    resolveOpenHand(handState, observation) {
        observation.openQualified = false;
        observation.verticalQualified = false;
        observation.validFingerChains = 0;
        observation.meanExtensionRatio = 0;
        if (handState?.sourcePresent !== true
            || Number(handState?.validJoints ?? 0) <= 0
            || handState?.capabilities?.palmValid !== true
            || handState?.pinch === true)
            return observation;

        let extensionSum = 0;
        let validChains = 0;
        for (const chain of FINGER_CHAINS) {
            const ratio = chainExtensionRatio(handState, chain);
            if (ratio === null)
                continue;
            extensionSum += ratio;
            validChains += 1;
        }
        observation.validFingerChains = validChains;
        observation.meanExtensionRatio = validChains > 0 ? extensionSum / validChains : 0;

        const wrist = validJoint(handState, 'wrist');
        const indexMeta = validJoint(handState, 'index-finger-metacarpal');
        const middleMeta = validJoint(handState, 'middle-finger-metacarpal');
        const pinkyMeta = validJoint(handState, 'pinky-finger-metacarpal');
        const indexTip = validJoint(handState, 'index-finger-tip');
        const pinkyTip = validJoint(handState, 'pinky-finger-tip');
        const thumbTip = validJoint(handState, 'thumb-tip');
        if (!wrist || !indexMeta || !middleMeta || !pinkyMeta || !indexTip || !pinkyTip || !thumbTip)
            return observation;

        const palmWidth = Math.max(0.035, distance(indexMeta, pinkyMeta));
        const tipSpan = distance(indexTip, pinkyTip) / palmWidth;
        const thumbGap = distance(thumbTip, indexTip) / palmWidth;
        observation.openQualified = validChains >= SEARCH_GESTURE_PROFILE.minValidFingerChains
            && observation.meanExtensionRatio >= SEARCH_GESTURE_PROFILE.minMeanExtensionRatio
            && tipSpan >= SEARCH_GESTURE_PROFILE.minTipSpanPalmWidths
            && thumbGap >= SEARCH_GESTURE_PROFILE.minThumbGapPalmWidths;
        if (!observation.openQualified)
            return observation;

        observation.palmCenter.copy(wrist.position)
            .add(indexMeta.position)
            .add(middleMeta.position)
            .add(pinkyMeta.position)
            .multiplyScalar(0.25);
        observation.fingerAxis.copy(middleMeta.position).sub(wrist.position);
        observation.palmNormal.copy(indexMeta.position).sub(pinkyMeta.position);
        if (observation.fingerAxis.lengthSq() <= EPSILON_SQ || observation.palmNormal.lengthSq() <= EPSILON_SQ)
            return observation;
        observation.fingerAxis.normalize();
        observation.palmNormal.normalize();
        if (handState?.handedness === 'left')
            observation.palmNormal.multiplyScalar(-1);
        this.tmpPalmNormal.crossVectors(observation.palmNormal, observation.fingerAxis);
        if (this.tmpPalmNormal.lengthSq() <= EPSILON_SQ)
            return observation;
        observation.palmNormal.copy(this.tmpPalmNormal).normalize();

        const fingersUp = observation.fingerAxis.dot(WORLD_UP) >= SEARCH_GESTURE_PROFILE.minFingerUpDot;
        const palmPlaneVertical = Math.abs(observation.palmNormal.dot(WORLD_UP))
            <= SEARCH_GESTURE_PROFILE.maxPalmNormalUpAbsDot;
        observation.verticalQualified = fingersUp && palmPlaneVertical;
        return observation;
    }

    clearHandObservations() {
        for (const observation of this.handObservations.values()) {
            observation.openQualified = false;
            observation.verticalQualified = false;
        }
    }

    hasSearchRecognitionWork() {
        for (const search of this.searches.values()) {
            if (search.phase !== XR_CONTROLLER_SEARCH_PHASE.IDLE)
                return true;
            if (this.hasLocatableControllerForHand(search.handedness))
                return true;
        }
        return false;
    }

    observeHands() {
        const hands = this.getHandStates?.() ?? [];
        this.clearHandObservations();
        for (let i = 0; i < hands.length; i++) {
            const hand = hands[i];
            const handedness = hand?.handedness;
            const search = this.getSearchState(handedness);
            const sideNeedsSearchRecognition = search?.phase !== XR_CONTROLLER_SEARCH_PHASE.IDLE
                || this.hasLocatableControllerForHand(handedness);
            if (!sideNeedsSearchRecognition
                || this.isManualPresentationGestureLaneOwned?.(handedness) === true)
                continue;
            const observation = this.getHandObservation(handedness);
            if (observation)
                this.resolveOpenHand(hand, observation);
        }
    }

    updateSearchGestureForHand(search, nowMs) {
        if (!search)
            return;
        const handedness = search.handedness;
        if (this.isManualPresentationGestureLaneOwned?.(handedness) === true) {
            if (search.phase !== XR_CONTROLLER_SEARCH_PHASE.IDLE)
                this.setSearchPhase(handedness, XR_CONTROLLER_SEARCH_PHASE.IDLE, 'manual-presentation-command-owns-hand', nowMs);
            return;
        }
        if (!this.hasLocatableControllerForHand(handedness)) {
            if (search.phase !== XR_CONTROLLER_SEARCH_PHASE.IDLE)
                this.setSearchPhase(handedness, XR_CONTROLLER_SEARCH_PHASE.IDLE, 'no-locatable-controller-for-hand', nowMs);
            return;
        }
        const hand = this.getHandObservation(handedness);
        switch (search.phase) {
            case XR_CONTROLLER_SEARCH_PHASE.IDLE:
                if (hand?.openQualified === true)
                    this.setSearchPhase(handedness, XR_CONTROLLER_SEARCH_PHASE.OPEN_HAND_READY, 'open-hand-observed', nowMs);
                return;
            case XR_CONTROLLER_SEARCH_PHASE.OPEN_HAND_READY:
                if (!hand?.openQualified) {
                    this.setSearchPhase(handedness, XR_CONTROLLER_SEARCH_PHASE.IDLE, 'open-hand-cancelled', nowMs);
                    return;
                }
                if (hand.verticalQualified)
                    this.setSearchPhase(handedness, XR_CONTROLLER_SEARCH_PHASE.PALM_VERTICAL_ARMED, 'vertical-palm-observed', nowMs);
                return;
            case XR_CONTROLLER_SEARCH_PHASE.PALM_VERTICAL_ARMED:
                if (!hand?.openQualified) {
                    this.setSearchPhase(handedness, XR_CONTROLLER_SEARCH_PHASE.IDLE, 'armed-hand-lost', nowMs);
                    return;
                }
                if (!hand.verticalQualified) {
                    this.setSearchPhase(handedness, XR_CONTROLLER_SEARCH_PHASE.OPEN_HAND_READY, 'vertical-palm-cancelled', nowMs);
                    return;
                }
                if ((nowMs - search.phaseEnteredAtMs) >= SEARCH_GESTURE_PROFILE.verticalHoldMs)
                    this.setSearchPhase(handedness, XR_CONTROLLER_SEARCH_PHASE.SEARCHING, 'vertical-palm-search-committed', nowMs);
                return;
            case XR_CONTROLLER_SEARCH_PHASE.SEARCHING:
                if (hand?.verticalQualified === true) {
                    search.lastVerticalQualifiedAtMs = nowMs;
                    this.retargetSearchRipple(search, hand);
                    this.ensureSearchRipple(search, nowMs * 0.001);
                    return;
                }
                if ((nowMs - search.lastVerticalQualifiedAtMs) > SEARCH_GESTURE_PROFILE.releaseGraceMs) {
                    const next = hand?.openQualified === true
                        ? XR_CONTROLLER_SEARCH_PHASE.OPEN_HAND_READY
                        : XR_CONTROLLER_SEARCH_PHASE.IDLE;
                    this.setSearchPhase(handedness, next, 'search-gesture-released', nowMs);
                }
                return;
        }
    }

    updateSearchGesture(nowMs) {
        for (const search of this.searches.values())
            this.updateSearchGestureForHand(search, nowMs);
    }

    revealSearchCandidateForHand(handedness, nowMs) {
        const record = this.getControllerRecordForHand(handedness);
        if (!record
            || record.phase === XR_CONTROLLER_LOCATOR_PHASE.HELD
            || record.phase === XR_CONTROLLER_LOCATOR_PHASE.UNAVAILABLE
            || record.phase === XR_CONTROLLER_LOCATOR_PHASE.FOUND
            || record.phase === XR_CONTROLLER_LOCATOR_PHASE.REACQUIRING
            || record.pointPhase !== XR_CONTROLLER_LOCATOR_POINT_PHASE.CURRENT)
            return false;
        return this.dispatchControllerEvent(record, XR_CONTROLLER_LOCATOR_EVENT.SEARCH_STARTED, nowMs, {
            reason: `search-started:${handedness}`,
        });
    }

    reconcileSearchRevealAfterExit(handedness, nowMs) {
        const record = this.getControllerRecordForHand(handedness);
        if (!record || record.phase !== XR_CONTROLLER_LOCATOR_PHASE.SEARCH_REVEALED)
            return false;
        const event = record.proximityPhase === XR_CONTROLLER_PROXIMITY_PHASE.REVEALED
            ? XR_CONTROLLER_LOCATOR_EVENT.SEARCH_ENDED_PROXIMITY
            : XR_CONTROLLER_LOCATOR_EVENT.SEARCH_ENDED_OUTSIDE;
        return this.dispatchControllerEvent(record, event, nowMs, { reason: event });
    }

    ensureSearchRipple(search, nowSeconds) {
        if (search?.phase !== XR_CONTROLLER_SEARCH_PHASE.SEARCHING || !search.sourceId)
            return false;
        const hand = this.getHandObservation(search.handedness);
        if (!hand?.verticalQualified)
            return false;
        if (this.rippleEffect?.hasActiveSource?.(search.sourceId, nowSeconds) === true)
            return true;
        return this.rippleEffect?.emit?.({
            origin: hand.palmCenter,
            direction: hand.fingerAxis,
            sourceKind: 'controller-locator-search',
            sourceId: search.sourceId,
            duration: SEARCH_RIPPLE_PROFILE.durationSeconds,
            maxRadius: SEARCH_RIPPLE_PROFILE.maxRadiusMeters,
            softness: SEARCH_RIPPLE_PROFILE.softnessMeters,
            strength: SEARCH_RIPPLE_PROFILE.strength,
            anisotropy: SEARCH_RIPPLE_PROFILE.anisotropy,
            priority: SEARCH_RIPPLE_PROFILE.priority,
            bypassInterval: true,
            reason: `vertical-palm-controller-search:${search.handedness}`,
            phase: 'controller-locator:search-wave',
            startedAt: nowSeconds,
        }) === true;
    }

    retargetSearchRipple(search, hand) {
        if (!search?.sourceId)
            return false;
        return this.rippleEffect?.retargetSource?.(search.sourceId, hand.palmCenter, hand.fingerAxis) === true;
    }

    cancelSearchRipple(search, reason = 'controller-locator-reset') {
        if (!search?.sourceId)
            return false;
        return this.rippleEffect?.cancelSource?.(search.sourceId, reason) === true;
    }

    cancelAllSearchRipples(reason = 'controller-locator-reset') {
        let changed = false;
        for (const search of this.searches.values())
            changed = this.cancelSearchRipple(search, reason) || changed;
        return changed;
    }

    updateSearchHits(nowMs) {
        const nowSeconds = nowMs * 0.001;
        for (const search of this.searches.values()) {
            if (search.phase !== XR_CONTROLLER_SEARCH_PHASE.SEARCHING || !search.sourceId)
                continue;
            const record = this.getControllerRecordForHand(search.handedness);
            if (!record
                || record.phase !== XR_CONTROLLER_LOCATOR_PHASE.SEARCH_REVEALED
                || record.pointPhase === XR_CONTROLLER_LOCATOR_POINT_PHASE.UNAVAILABLE)
                continue;
            const sample = this.rippleEffect?.sampleSourceFieldAt?.(
                search.sourceId,
                record.locatorPoint,
                this.searchFieldSample,
                nowSeconds,
            );
            if (Number(sample?.crest ?? 0) >= SEARCH_RIPPLE_PROFILE.hitCrestThreshold) {
                this.dispatchControllerEvent(record, XR_CONTROLLER_LOCATOR_EVENT.SEARCH_FOUND, nowMs, {
                    reason: 'search-wave-intersection',
                    sourceKind: 'search',
                });
            }
        }
    }

    updateProximity(nowMs) {
        let hasCandidate = false;
        for (const record of this.controllers) {
            const eligible = this.isRecordSpatiallyEligible(record);
            if (eligible) {
                hasCandidate = true;
                break;
            }
        }
        if (!hasCandidate) {
            this.viewerProbePhase = 'uninitialized';
            return;
        }
        if (!this.camera?.getWorldPosition)
            return;

        this.camera.getWorldPosition(this.viewerPosition);
        if (this.viewerProbePhase === 'uninitialized') {
            this.lastViewerProbePosition.copy(this.viewerPosition);
            this.viewerProbePhase = 'armed';
            return;
        }

        const movementThresholdSq = PROXIMITY_PROFILE.movementProbeMeters * PROXIMITY_PROFILE.movementProbeMeters;
        if (this.viewerPosition.distanceToSquared(this.lastViewerProbePosition) < movementThresholdSq)
            return;

        const revealSq = PROXIMITY_PROFILE.revealMeters * PROXIMITY_PROFILE.revealMeters;
        const foundSq = PROXIMITY_PROFILE.foundMeters * PROXIMITY_PROFILE.foundMeters;
        const exitSq = PROXIMITY_PROFILE.exitMeters * PROXIMITY_PROFILE.exitMeters;

        for (const record of this.controllers) {
            const eligible = this.isRecordSpatiallyEligible(record);
            if (!eligible)
                continue;
            record.proximityPhase = XR_CONTROLLER_PROXIMITY_PHASE.MOVEMENT_ELIGIBLE;
            const sweptDistanceSq = this.distancePointToViewerMovementSegmentSquared(record.locatorPoint);
            const currentDistanceSq = this.viewerPosition.distanceToSquared(record.locatorPoint);
            const observationEvent = sweptDistanceSq <= foundSq
                ? XR_CONTROLLER_LOCATOR_EVENT.PROXIMITY_FOUND
                : sweptDistanceSq <= revealSq
                    ? XR_CONTROLLER_LOCATOR_EVENT.PROXIMITY_ENTERED
                    : currentDistanceSq >= exitSq
                        ? XR_CONTROLLER_LOCATOR_EVENT.PROXIMITY_EXITED
                        : null;
            this.commitProximityObservation(record, observationEvent, nowMs);
        }

        this.lastViewerProbePosition.copy(this.viewerPosition);
    }

    distancePointToViewerMovementSegmentSquared(point) {
        this.tmpViewerSegment.subVectors(this.viewerPosition, this.lastViewerProbePosition);
        const segmentLengthSq = this.tmpViewerSegment.lengthSq();
        if (segmentLengthSq <= EPSILON_SQ)
            return point.distanceToSquared(this.viewerPosition);
        this.tmpViewerToPoint.subVectors(point, this.lastViewerProbePosition);
        const t = THREE.MathUtils.clamp(
            this.tmpViewerToPoint.dot(this.tmpViewerSegment) / segmentLengthSq,
            0,
            1,
        );
        this.tmpViewerClosestPoint.copy(this.lastViewerProbePosition).addScaledVector(this.tmpViewerSegment, t);
        return point.distanceToSquared(this.tmpViewerClosestPoint);
    }

    commitProximityObservation(record, event, nowMs) {
        const nextProximityPhase = XR_CONTROLLER_PROXIMITY_PHASE_BY_EVENT[event];
        if (!nextProximityPhase)
            return false;
        record.proximityPhase = nextProximityPhase;
        return this.dispatchControllerEvent(
            record,
            event,
            nowMs,
            {
                reason: event === XR_CONTROLLER_LOCATOR_EVENT.PROXIMITY_FOUND
                    ? 'passive-proximity-found'
                    : event === XR_CONTROLLER_LOCATOR_EVENT.PROXIMITY_ENTERED
                        ? 'passive-proximity-reveal'
                        : 'passive-proximity-exit',
                sourceKind: 'proximity',
            },
        );
    }

    emitFoundRipple(record, nowSeconds, sourceKind) {
        if (record.pointPhase === XR_CONTROLLER_LOCATOR_POINT_PHASE.UNAVAILABLE)
            return false;
        this.foundRippleOrigin.copy(record.locatorPoint);
        this.foundRippleOrigin.y -= FOUND_RIPPLE_PROFILE.verticalOffsetMeters;
        return this.rippleEffect?.emit?.({
            origin: this.foundRippleOrigin,
            direction: WORLD_UP,
            sourceKind: 'controller-locator-found',
            sourceId: `controller-locator-found:${record.controllerIndex}`,
            duration: FOUND_RIPPLE_PROFILE.durationSeconds,
            maxRadius: FOUND_RIPPLE_PROFILE.maxRadiusMeters,
            softness: FOUND_RIPPLE_PROFILE.softnessMeters,
            strength: FOUND_RIPPLE_PROFILE.strength,
            anisotropy: FOUND_RIPPLE_PROFILE.anisotropy,
            priority: FOUND_RIPPLE_PROFILE.priority,
            bypassInterval: true,
            reason: `controller-location-found:${sourceKind}`,
            phase: 'controller-locator:found-location-ripple',
            startedAt: nowSeconds,
        }) === true;
    }

    update(nowMs = performance.now()) {
        if (this.sessionPhase !== 'active')
            return false;
        this.observeControllerRecords(nowMs);
        if (this.hasSearchRecognitionWork())
            this.observeHands();
        this.updateSearchGesture(nowMs);
        this.updateProximity(nowMs);
        this.updateSearchHits(nowMs);
        return this.hasActiveWork();
    }

    hasActiveWork() {
        for (const search of this.searches.values()) {
            if (search.phase !== XR_CONTROLLER_SEARCH_PHASE.IDLE)
                return true;
        }
        for (const record of this.controllers) {
            if (record.phase === XR_CONTROLLER_LOCATOR_PHASE.PROXIMITY_REVEALED
                || record.phase === XR_CONTROLLER_LOCATOR_PHASE.SEARCH_REVEALED
                || record.phase === XR_CONTROLLER_LOCATOR_PHASE.FOUND
                || record.phase === XR_CONTROLLER_LOCATOR_PHASE.REACQUIRING)
                return true;
        }
        return false;
    }

    getDiagnostics() {
        return Object.freeze({
            pass: this.diagnostics.pass,
            sessionPhase: this.sessionPhase,
            searches: Object.freeze({
                left: Object.freeze({ ...this.getSearchState('left') }),
                right: Object.freeze({ ...this.getSearchState('right') }),
            }),
            controllers: Object.freeze(this.controllers.map((record) => Object.freeze({
                controllerIndex: record.controllerIndex,
                handedness: record.handedness,
                phase: record.phase,
                pointPhase: record.pointPhase,
                relationshipHistory: record.relationshipHistory,
                lastPhysicalState: record.lastPhysicalState,
                entryHandoffDisposition: record.entryHandoffDisposition,
                entryHandoffStatus: record.entryHandoffStatus,
                entryHandoffSerial: record.entryHandoffSerial,
                proximityPhase: record.proximityPhase,
                foundEpoch: record.foundEpoch,
                lastReason: record.lastReason,
                locatorPoint: Object.freeze(record.locatorPoint.toArray()),
            }))),
            searchHits: this.diagnostics.searchHits,
            proximityHits: this.diagnostics.proximityHits,
            lastReason: this.diagnostics.lastReason,
        });
    }

    dispose() {
        this.eventTarget?.removeEventListener?.(XR_CONTROLLER_ENTRY_RUNTIME_HANDOFF_EVENT, this.onControllerEntryRuntimeHandoff);
        this.stop(performance.now(), 'dispose');
        this.sessionPhase = 'disposed';
    }
}
