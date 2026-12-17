// @ts-nocheck
// PASS69.426 — deterministic search orchestration for the Spatial Card Rail.
// Pure tagged state + typed event -> next tagged state + explicit effects.
// This module owns no router, no Three.js objects, and no card activation authority.

export const SPATIAL_CARD_SEARCH_TX_KIND = Object.freeze({
    IDLE: "idle",
    ROUTING_PREVIEW: "routing-preview",
    ROUTING_COMMIT: "routing-commit",
    PRESENTING_PREVIEW: "presenting-preview",
    PRESENTING_COMMIT: "presenting-commit",
    SETTLED_PREVIEW: "settled-preview",
    SETTLED_COMMIT: "settled-commit",
    CANCELLED: "cancelled",
});

export const SPATIAL_CARD_SEARCH_TX_EVENT = Object.freeze({
    UNIQUE_ACQUIRED: "unique-acquired",
    UNIQUE_CHANGED: "unique-changed",
    UNIQUE_STABLE: "unique-stable",
    QUERY_AMBIGUOUS: "query-ambiguous",
    QUERY_NO_MATCH: "query-no-match",
    QUERY_EMPTY: "query-empty",
    COMMIT_REQUESTED: "commit-requested",
    ROUTE_READY: "route-ready",
    PRESENTATION_READY: "presentation-ready",
    CANCEL: "cancel",
});

export const SPATIAL_CARD_SEARCH_TX_EFFECT = Object.freeze({
    REQUEST_ROUTE: "request-route",
    FOCUS_INDEX: "focus-index",
    SELECT_INDEX: "select-index",
});

export const SPATIAL_CARD_SEARCH_PRESENTATION_MODE = Object.freeze({
    IMMEDIATE: "immediate",
    MOTION_GATED: "motion-gated",
});

const SPATIAL_CARD_SEARCH_QUERY_EVENTS = new Set([
    SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_ACQUIRED,
    SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_CHANGED,
    SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_STABLE,
    SPATIAL_CARD_SEARCH_TX_EVENT.QUERY_AMBIGUOUS,
    SPATIAL_CARD_SEARCH_TX_EVENT.QUERY_NO_MATCH,
    SPATIAL_CARD_SEARCH_TX_EVENT.QUERY_EMPTY,
]);

function freezeTarget(target) {
    if (!target)
        return null;
    return Object.freeze({
        route: String(target.route ?? ""),
        sectionId: String(target.sectionId ?? target.route ?? ""),
        sectionIndex: Number.isInteger(target.sectionIndex) ? target.sectionIndex : null,
        cardIndex: Number(target.cardIndex),
        entryId: String(target.entryId ?? target.id ?? ""),
    });
}

function makeTargetKey(target) {
    if (!target)
        return "";
    return String(target.targetKey || `${target.route}:${target.entryId ?? target.id ?? "unknown"}:${target.cardIndex}`);
}

function makeIdleState() {
    return Object.freeze({ kind: SPATIAL_CARD_SEARCH_TX_KIND.IDLE, transactionRevision: 0 });
}

function makeCancelledState(previous, event) {
    return Object.freeze({
        kind: SPATIAL_CARD_SEARCH_TX_KIND.CANCELLED,
        transactionRevision: Number(previous?.transactionRevision) || 0,
        queryRevision: Number(event?.queryRevision) || Number(previous?.queryRevision) || 0,
        reason: String(event?.type || "cancel"),
        targetKey: String(previous?.targetKey || ""),
    });
}

function makeEffect(type, state) {
    return Object.freeze({
        type,
        transactionRevision: state.transactionRevision,
        queryRevision: state.queryRevision,
        targetKey: state.targetKey,
        target: state.target,
    });
}

function makeTargetState(kind, transactionRevision, event) {
    const target = freezeTarget(event.target);
    return Object.freeze({
        kind,
        transactionRevision,
        queryRevision: Number(event.queryRevision) || 0,
        targetKey: String(event.targetKey || makeTargetKey(event.target)),
        target,
        presentationMode: event.presentationMode === SPATIAL_CARD_SEARCH_PRESENTATION_MODE.MOTION_GATED
            ? SPATIAL_CARD_SEARCH_PRESENTATION_MODE.MOTION_GATED
            : SPATIAL_CARD_SEARCH_PRESENTATION_MODE.IMMEDIATE,
    });
}

function beginTarget(machine, event, commitIntent = false) {
    const target = freezeTarget(event.target);
    if (!target || !target.route || !target.entryId || !Number.isInteger(target.cardIndex) || target.cardIndex < 0)
        return reject(machine.state, event, "invalid-target");
    const transactionRevision = machine.nextTransactionRevision();
    const sameRoute = String(event.activeRoute ?? "") === target.route;
    const presentationMode = event.presentationMode === SPATIAL_CARD_SEARCH_PRESENTATION_MODE.MOTION_GATED
        ? SPATIAL_CARD_SEARCH_PRESENTATION_MODE.MOTION_GATED
        : SPATIAL_CARD_SEARCH_PRESENTATION_MODE.IMMEDIATE;
    const sameRouteKind = presentationMode === SPATIAL_CARD_SEARCH_PRESENTATION_MODE.MOTION_GATED
        ? (commitIntent ? SPATIAL_CARD_SEARCH_TX_KIND.PRESENTING_COMMIT : SPATIAL_CARD_SEARCH_TX_KIND.PRESENTING_PREVIEW)
        : (commitIntent ? SPATIAL_CARD_SEARCH_TX_KIND.SETTLED_COMMIT : SPATIAL_CARD_SEARCH_TX_KIND.SETTLED_PREVIEW);
    const kind = sameRoute
        ? sameRouteKind
        : (commitIntent ? SPATIAL_CARD_SEARCH_TX_KIND.ROUTING_COMMIT : SPATIAL_CARD_SEARCH_TX_KIND.ROUTING_PREVIEW);
    const nextState = makeTargetState(kind, transactionRevision, { ...event, target, presentationMode });
    const effects = sameRoute
        ? [
            makeEffect(SPATIAL_CARD_SEARCH_TX_EFFECT.FOCUS_INDEX, nextState),
            ...(commitIntent && presentationMode === SPATIAL_CARD_SEARCH_PRESENTATION_MODE.IMMEDIATE
                ? [makeEffect(SPATIAL_CARD_SEARCH_TX_EFFECT.SELECT_INDEX, nextState)]
                : []),
        ]
        : [makeEffect(SPATIAL_CARD_SEARCH_TX_EFFECT.REQUEST_ROUTE, nextState)];
    return accept(nextState, event, effects);
}

function replaceTarget(machine, event) {
    return beginTarget(machine, event, false);
}

function keepStableTarget(machine, event) {
    const state = machine.state;
    if (!state.target || String(event.targetKey || "") !== state.targetKey)
        return reject(state, event, "stable-target-key-mismatch");
    const nextState = Object.freeze({ ...state, queryRevision: Number(event.queryRevision) || state.queryRevision });
    return accept(nextState, event, []);
}

function upgradeToCommit(machine, event) {
    const state = machine.state;
    if (!state.target)
        return reject(state, event, "no-active-target");
    const targetMatches = !event.targetKey || event.targetKey === state.targetKey;
    if (!targetMatches)
        return reject(state, event, "commit-target-mismatch");
    if (state.kind === SPATIAL_CARD_SEARCH_TX_KIND.ROUTING_PREVIEW) {
        const nextState = Object.freeze({ ...state, kind: SPATIAL_CARD_SEARCH_TX_KIND.ROUTING_COMMIT });
        return accept(nextState, event, []);
    }
    if (state.kind === SPATIAL_CARD_SEARCH_TX_KIND.PRESENTING_PREVIEW) {
        const nextState = Object.freeze({ ...state, kind: SPATIAL_CARD_SEARCH_TX_KIND.PRESENTING_COMMIT });
        return accept(nextState, event, []);
    }
    if (state.kind === SPATIAL_CARD_SEARCH_TX_KIND.SETTLED_PREVIEW) {
        const nextState = Object.freeze({ ...state, kind: SPATIAL_CARD_SEARCH_TX_KIND.SETTLED_COMMIT });
        return accept(nextState, event, [makeEffect(SPATIAL_CARD_SEARCH_TX_EFFECT.SELECT_INDEX, nextState)]);
    }
    if (state.kind === SPATIAL_CARD_SEARCH_TX_KIND.ROUTING_COMMIT
        || state.kind === SPATIAL_CARD_SEARCH_TX_KIND.PRESENTING_COMMIT
        || state.kind === SPATIAL_CARD_SEARCH_TX_KIND.SETTLED_COMMIT)
        return accept(state, event, []);
    return reject(state, event, "commit-illegal-state");
}

function acceptRouteReady(machine, event) {
    const state = machine.state;
    const identityMatches = Number(event.transactionRevision) === state.transactionRevision
        && Number(event.queryRevision) === state.queryRevision
        && String(event.targetKey || "") === state.targetKey
        && String(event.route || "") === String(state.target?.route || "");
    if (!identityMatches)
        return reject(state, event, "stale-route-ready");
    const commitIntent = state.kind === SPATIAL_CARD_SEARCH_TX_KIND.ROUTING_COMMIT;
    const presentationMode = state.presentationMode ?? SPATIAL_CARD_SEARCH_PRESENTATION_MODE.IMMEDIATE;
    const nextState = Object.freeze({
        ...state,
        kind: presentationMode === SPATIAL_CARD_SEARCH_PRESENTATION_MODE.MOTION_GATED
            ? (commitIntent ? SPATIAL_CARD_SEARCH_TX_KIND.PRESENTING_COMMIT : SPATIAL_CARD_SEARCH_TX_KIND.PRESENTING_PREVIEW)
            : (commitIntent ? SPATIAL_CARD_SEARCH_TX_KIND.SETTLED_COMMIT : SPATIAL_CARD_SEARCH_TX_KIND.SETTLED_PREVIEW),
    });
    return accept(nextState, event, [
        makeEffect(SPATIAL_CARD_SEARCH_TX_EFFECT.FOCUS_INDEX, nextState),
        ...(commitIntent && presentationMode === SPATIAL_CARD_SEARCH_PRESENTATION_MODE.IMMEDIATE
            ? [makeEffect(SPATIAL_CARD_SEARCH_TX_EFFECT.SELECT_INDEX, nextState)]
            : []),
    ]);
}
function acceptPresentationReady(machine, event) {
    const state = machine.state;
    const identityMatches = Number(event.transactionRevision) === state.transactionRevision
        && Number(event.queryRevision) === state.queryRevision
        && String(event.targetKey || "") === state.targetKey;
    if (!identityMatches)
        return reject(state, event, "stale-presentation-ready");
    const commitIntent = state.kind === SPATIAL_CARD_SEARCH_TX_KIND.PRESENTING_COMMIT;
    const nextState = Object.freeze({
        ...state,
        kind: commitIntent ? SPATIAL_CARD_SEARCH_TX_KIND.SETTLED_COMMIT : SPATIAL_CARD_SEARCH_TX_KIND.SETTLED_PREVIEW,
        presentationMode: SPATIAL_CARD_SEARCH_PRESENTATION_MODE.IMMEDIATE,
    });
    return accept(nextState, event, commitIntent ? [makeEffect(SPATIAL_CARD_SEARCH_TX_EFFECT.SELECT_INDEX, nextState)] : []);
}

function cancelTarget(machine, event) {
    return accept(makeCancelledState(machine.state, event), event, []);
}

function restartFromCancelled(machine, event) {
    return beginTarget(machine, event, false);
}

function accept(nextState, event, effects) {
    return Object.freeze({ accepted: true, eventType: event.type, nextState, effects: Object.freeze(effects.slice()), reason: null });
}

function reject(state, event, reason) {
    return Object.freeze({ accepted: false, eventType: event?.type ?? null, nextState: state, effects: Object.freeze([]), reason });
}

const CANCEL_EVENTS = Object.freeze({
    [SPATIAL_CARD_SEARCH_TX_EVENT.QUERY_AMBIGUOUS]: cancelTarget,
    [SPATIAL_CARD_SEARCH_TX_EVENT.QUERY_NO_MATCH]: cancelTarget,
    [SPATIAL_CARD_SEARCH_TX_EVENT.QUERY_EMPTY]: cancelTarget,
    [SPATIAL_CARD_SEARCH_TX_EVENT.CANCEL]: cancelTarget,
});

export const SPATIAL_CARD_SEARCH_TX_TRANSITIONS = Object.freeze({
    [SPATIAL_CARD_SEARCH_TX_KIND.IDLE]: Object.freeze({
        [SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_ACQUIRED]: (machine, event) => beginTarget(machine, event, false),
        [SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_CHANGED]: (machine, event) => beginTarget(machine, event, false),
        ...CANCEL_EVENTS,
    }),
    [SPATIAL_CARD_SEARCH_TX_KIND.ROUTING_PREVIEW]: Object.freeze({
        [SPATIAL_CARD_SEARCH_TX_EVENT.COMMIT_REQUESTED]: upgradeToCommit,
        [SPATIAL_CARD_SEARCH_TX_EVENT.ROUTE_READY]: acceptRouteReady,
        [SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_CHANGED]: replaceTarget,
        [SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_STABLE]: keepStableTarget,
        ...CANCEL_EVENTS,
    }),
    [SPATIAL_CARD_SEARCH_TX_KIND.ROUTING_COMMIT]: Object.freeze({
        [SPATIAL_CARD_SEARCH_TX_EVENT.COMMIT_REQUESTED]: upgradeToCommit,
        [SPATIAL_CARD_SEARCH_TX_EVENT.ROUTE_READY]: acceptRouteReady,
        [SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_CHANGED]: replaceTarget,
        [SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_STABLE]: keepStableTarget,
        ...CANCEL_EVENTS,
    }),
    [SPATIAL_CARD_SEARCH_TX_KIND.PRESENTING_PREVIEW]: Object.freeze({
        [SPATIAL_CARD_SEARCH_TX_EVENT.COMMIT_REQUESTED]: upgradeToCommit,
        [SPATIAL_CARD_SEARCH_TX_EVENT.PRESENTATION_READY]: acceptPresentationReady,
        [SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_CHANGED]: replaceTarget,
        [SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_STABLE]: keepStableTarget,
        ...CANCEL_EVENTS,
    }),
    [SPATIAL_CARD_SEARCH_TX_KIND.PRESENTING_COMMIT]: Object.freeze({
        [SPATIAL_CARD_SEARCH_TX_EVENT.COMMIT_REQUESTED]: upgradeToCommit,
        [SPATIAL_CARD_SEARCH_TX_EVENT.PRESENTATION_READY]: acceptPresentationReady,
        [SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_CHANGED]: replaceTarget,
        [SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_STABLE]: keepStableTarget,
        ...CANCEL_EVENTS,
    }),
    [SPATIAL_CARD_SEARCH_TX_KIND.SETTLED_PREVIEW]: Object.freeze({
        [SPATIAL_CARD_SEARCH_TX_EVENT.COMMIT_REQUESTED]: upgradeToCommit,
        [SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_CHANGED]: replaceTarget,
        [SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_STABLE]: keepStableTarget,
        ...CANCEL_EVENTS,
    }),
    [SPATIAL_CARD_SEARCH_TX_KIND.SETTLED_COMMIT]: Object.freeze({
        [SPATIAL_CARD_SEARCH_TX_EVENT.COMMIT_REQUESTED]: upgradeToCommit,
        [SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_CHANGED]: replaceTarget,
        [SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_STABLE]: keepStableTarget,
        ...CANCEL_EVENTS,
    }),
    [SPATIAL_CARD_SEARCH_TX_KIND.CANCELLED]: Object.freeze({
        [SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_ACQUIRED]: restartFromCancelled,
        [SPATIAL_CARD_SEARCH_TX_EVENT.UNIQUE_CHANGED]: restartFromCancelled,
        ...CANCEL_EVENTS,
    }),
});

export class SpatialCardRailSearchTransaction {
    constructor() {
        this.transactionSerial = 0;
        this.state = makeIdleState();
    }

    nextTransactionRevision() {
        this.transactionSerial += 1;
        return this.transactionSerial;
    }

    dispatch(event = {}) {
        const eventType = String(event.type || "");
        const typedEvent = Object.freeze({ ...event, type: eventType });
        if (SPATIAL_CARD_SEARCH_QUERY_EVENTS.has(eventType)) {
            const incomingQueryRevision = Number(typedEvent.queryRevision) || 0;
            const activeQueryRevision = Number(this.state.queryRevision) || 0;
            if (activeQueryRevision > 0 && incomingQueryRevision > 0 && incomingQueryRevision < activeQueryRevision)
                return reject(this.state, typedEvent, "stale-query-revision");
        }
        const reducer = SPATIAL_CARD_SEARCH_TX_TRANSITIONS[this.state.kind]?.[eventType];
        if (typeof reducer !== "function")
            return reject(this.state, typedEvent, "illegal-transition");
        const result = reducer(this, typedEvent);
        if (result.accepted)
            this.state = result.nextState;
        return result;
    }

    reset() {
        this.state = makeIdleState();
        return this.state;
    }

    getState() {
        return this.state;
    }

    getRouteExpectation() {
        const state = this.state;
        if (state.kind !== SPATIAL_CARD_SEARCH_TX_KIND.ROUTING_PREVIEW && state.kind !== SPATIAL_CARD_SEARCH_TX_KIND.ROUTING_COMMIT)
            return null;
        return Object.freeze({
            transactionRevision: state.transactionRevision,
            queryRevision: state.queryRevision,
            targetKey: state.targetKey,
            route: state.target.route,
        });
    }
}
