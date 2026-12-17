export const XR_FRONT_STAGE_CONTINUITY_STATE = Object.freeze({
    INACTIVE: 'inactive',
    ACTIVE: 'active',
    SUSPENDED: 'suspended',
});

export const XR_FRONT_STAGE_CONTINUITY_EVENT = Object.freeze({
    SESSION_BEGIN: 'session-begin',
    SESSION_END: 'session-end',
    VISIBILITY_SUSPENDED: 'visibility-suspended',
    VISIBILITY_RESUMED: 'visibility-resumed',
    REFERENCE_SPACE_RESET: 'reference-space-reset',
});

export const XR_FRONT_STAGE_CONTINUITY_EFFECT = Object.freeze({
    VALIDATE_STATIONARY_SPATIAL_ANCHOR: 'validate-stationary-spatial-anchor',
    RESTORE_STATIONARY_SPATIAL_ANCHOR: 'restore-stationary-spatial-anchor',
    PRESERVE_NONSTATIONARY_SPATIAL_POSE: 'preserve-nonstationary-spatial-pose',
});

function normalizeSessionRevision(value) {
    return Math.max(0, Math.trunc(Number.isFinite(value) ? value : 0));
}

function normalizeResetRevision(value) {
    return Math.max(0, Math.trunc(Number.isFinite(value) ? value : 0));
}

function normalizeSpatialPoseState(value) {
    if (value === 'grabbed' || value === 'undocked')
        return value;
    return 'stationary';
}

function freezeState(state) {
    return Object.freeze({
        kind: state.kind,
        sessionRevision: normalizeSessionRevision(state.sessionRevision),
        continuityRevision: Math.max(0, Math.trunc(state.continuityRevision ?? 0)),
        lastReferenceSpaceResetRevision: normalizeResetRevision(state.lastReferenceSpaceResetRevision),
    });
}

function accepted(nextState, effects = []) {
    return Object.freeze({
        accepted: true,
        nextState: freezeState(nextState),
        effects: Object.freeze(effects.map((effect) => Object.freeze({ ...effect }))),
        reason: 'accepted',
    });
}

function rejected(state, reason) {
    return Object.freeze({
        accepted: false,
        nextState: state,
        effects: Object.freeze([]),
        reason,
    });
}

function poseEffect(kind, event, reason) {
    return {
        kind,
        sessionRevision: normalizeSessionRevision(event.sessionRevision),
        continuityRevision: Math.max(0, Math.trunc(event.continuityRevision ?? 0)),
        referenceSpaceResetRevision: normalizeResetRevision(event.referenceSpaceResetRevision),
        reason: String(reason || event.reason || event.kind || 'xr-front-stage-continuity'),
    };
}

export function createXRFrontStageContinuityState() {
    return freezeState({
        kind: XR_FRONT_STAGE_CONTINUITY_STATE.INACTIVE,
        sessionRevision: 0,
        continuityRevision: 0,
        lastReferenceSpaceResetRevision: 0,
    });
}

export function reduceXRFrontStageContinuity(state, event) {
    const current = state ?? createXRFrontStageContinuityState();
    const kind = String(event?.kind ?? '');
    const eventSessionRevision = normalizeSessionRevision(event?.sessionRevision);

    if (kind === XR_FRONT_STAGE_CONTINUITY_EVENT.SESSION_BEGIN) {
        if (eventSessionRevision < current.sessionRevision)
            return rejected(current, 'stale-session-begin');
        return accepted({
            kind: XR_FRONT_STAGE_CONTINUITY_STATE.ACTIVE,
            sessionRevision: eventSessionRevision,
            continuityRevision: current.continuityRevision + 1,
            lastReferenceSpaceResetRevision: 0,
        });
    }

    if (kind === XR_FRONT_STAGE_CONTINUITY_EVENT.SESSION_END) {
        if (current.kind === XR_FRONT_STAGE_CONTINUITY_STATE.INACTIVE)
            return rejected(current, 'already-inactive');
        if (eventSessionRevision !== current.sessionRevision)
            return rejected(current, 'stale-session-end');
        return accepted({
            kind: XR_FRONT_STAGE_CONTINUITY_STATE.INACTIVE,
            sessionRevision: current.sessionRevision,
            continuityRevision: current.continuityRevision + 1,
            lastReferenceSpaceResetRevision: current.lastReferenceSpaceResetRevision,
        });
    }

    if (current.kind === XR_FRONT_STAGE_CONTINUITY_STATE.INACTIVE)
        return rejected(current, 'inactive-session');
    if (eventSessionRevision !== current.sessionRevision)
        return rejected(current, 'stale-session-revision');

    const spatialPoseState = normalizeSpatialPoseState(event?.spatialPoseState);
    const nonstationary = spatialPoseState !== 'stationary';
    const nextRevision = current.continuityRevision + 1;

    if (kind === XR_FRONT_STAGE_CONTINUITY_EVENT.VISIBILITY_SUSPENDED) {
        return accepted({
            ...current,
            kind: XR_FRONT_STAGE_CONTINUITY_STATE.SUSPENDED,
            continuityRevision: nextRevision,
        });
    }

    if (kind === XR_FRONT_STAGE_CONTINUITY_EVENT.VISIBILITY_RESUMED) {
        return accepted({
            ...current,
            kind: XR_FRONT_STAGE_CONTINUITY_STATE.ACTIVE,
            continuityRevision: nextRevision,
        }, [
            poseEffect(
                nonstationary
                    ? XR_FRONT_STAGE_CONTINUITY_EFFECT.PRESERVE_NONSTATIONARY_SPATIAL_POSE
                    : XR_FRONT_STAGE_CONTINUITY_EFFECT.VALIDATE_STATIONARY_SPATIAL_ANCHOR,
                { ...event, continuityRevision: nextRevision },
                event?.reason ?? 'visibility-resumed',
            ),
        ]);
    }

    if (kind === XR_FRONT_STAGE_CONTINUITY_EVENT.REFERENCE_SPACE_RESET) {
        const resetRevision = normalizeResetRevision(event?.referenceSpaceResetRevision);
        if (resetRevision <= current.lastReferenceSpaceResetRevision)
            return rejected(current, 'stale-reference-space-reset');
        return accepted({
            ...current,
            continuityRevision: nextRevision,
            lastReferenceSpaceResetRevision: resetRevision,
        }, [
            poseEffect(
                nonstationary
                    ? XR_FRONT_STAGE_CONTINUITY_EFFECT.PRESERVE_NONSTATIONARY_SPATIAL_POSE
                    : XR_FRONT_STAGE_CONTINUITY_EFFECT.RESTORE_STATIONARY_SPATIAL_ANCHOR,
                { ...event, continuityRevision: nextRevision },
                event?.reason ?? 'reference-space-reset',
            ),
        ]);
    }

    return rejected(current, 'unsupported-event');
}
