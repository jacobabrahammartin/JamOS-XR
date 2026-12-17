// PASS69.427 — deterministic Spatial Card Rail presentation transaction machine.
// This module owns presentation syntax only. It does not import Three.js, router,
// search matching, semantic focus, or Immersive Card Rail authorities.

export const SPATIAL_RAIL_MOTION_KIND = Object.freeze({
    STEADY: "steady",
    NAV_STACKING: "nav-stacking",
    NAV_AWAITING_ROUTE: "nav-awaiting-route",
    NAV_UNSTACKING: "nav-unstacking",
    SEARCH_CONVERGING: "search-converging",
    SEARCH_HOLD: "search-hold",
    SEARCH_NO_MATCH: "search-no-match",
    SEARCH_AWAITING_ROUTE: "search-awaiting-route",
    SEARCH_UNSTACKING: "search-unstacking",
    SEARCH_SETTLED: "search-settled",
});

export const SPATIAL_RAIL_MOTION_EVENT = Object.freeze({
    NAVIGATION_REQUESTED: "navigation-requested",
    ANIMATION_COMPLETE: "animation-complete",
    ROUTE_READY: "route-ready",
    QUERY_AMBIGUOUS: "query-ambiguous",
    QUERY_NO_MATCH: "query-no-match",
    QUERY_EMPTY: "query-empty",
    UNIQUE_ACQUIRED: "unique-acquired",
    UNIQUE_CHANGED: "unique-changed",
    UNIQUE_STABLE: "unique-stable",
    CANCEL: "cancel",
});

export const SPATIAL_RAIL_MOTION_EFFECT = Object.freeze({
    REQUEST_ROUTE: "request-route",
    SEARCH_RESULT_PRESENTED: "search-result-presented",
});

const SPATIAL_RAIL_QUERY_EVENTS = new Set([
    SPATIAL_RAIL_MOTION_EVENT.QUERY_AMBIGUOUS,
    SPATIAL_RAIL_MOTION_EVENT.QUERY_NO_MATCH,
    SPATIAL_RAIL_MOTION_EVENT.QUERY_EMPTY,
    SPATIAL_RAIL_MOTION_EVENT.UNIQUE_ACQUIRED,
    SPATIAL_RAIL_MOTION_EVENT.UNIQUE_CHANGED,
    SPATIAL_RAIL_MOTION_EVENT.UNIQUE_STABLE,
]);

function freezeTarget(target) {
    if (!target)
        return null;
    return Object.freeze({
        route: String(target.route ?? ""),
        sectionId: String(target.sectionId ?? target.route ?? ""),
        sectionIndex: Number.isInteger(target.sectionIndex) ? target.sectionIndex : null,
        cardIndex: Number.isInteger(target.cardIndex) ? target.cardIndex : Math.round(Number(target.cardIndex) || 0),
        entryId: String(target.entryId ?? target.id ?? ""),
    });
}

function accept(nextState, event, effects = []) {
    return Object.freeze({ accepted: true, eventType: event.type, nextState, effects: Object.freeze(effects.slice()), reason: null });
}
function reject(state, event, reason) {
    return Object.freeze({ accepted: false, eventType: event?.type ?? null, nextState: state, effects: Object.freeze([]), reason });
}
function steady(revision = 0) {
    return Object.freeze({ kind: SPATIAL_RAIL_MOTION_KIND.STEADY, revision });
}
function nextRevision(machine) {
    machine.revisionSerial += 1;
    return machine.revisionSerial;
}
function navRequest(machine, event) {
    const targetRoute = String(event.targetRoute ?? "");
    if (!targetRoute)
        return reject(machine.state, event, "missing-route");
    const revision = nextRevision(machine);
    return accept(Object.freeze({
        kind: SPATIAL_RAIL_MOTION_KIND.NAV_STACKING,
        revision,
        sourceRoute: String(event.activeRoute ?? ""),
        targetRoute,
        source: String(event.source ?? "spatial-navigation"),
        itemIndex: Number.isInteger(event.itemIndex) ? event.itemIndex : -1,
    }), event);
}
function motionRevisionMatches(state, event) {
    return Number(event?.revision) === Number(state?.revision);
}
function navStackComplete(machine, event) {
    const state = machine.state;
    if (!motionRevisionMatches(state, event))
        return reject(state, event, "stale-animation-complete");
    const nextState = Object.freeze({ ...state, kind: SPATIAL_RAIL_MOTION_KIND.NAV_AWAITING_ROUTE });
    return accept(nextState, event, [Object.freeze({
        type: SPATIAL_RAIL_MOTION_EFFECT.REQUEST_ROUTE,
        revision: state.revision,
        targetRoute: state.targetRoute,
        source: state.source,
        itemIndex: state.itemIndex,
    })]);
}
function navRouteReady(machine, event) {
    const state = machine.state;
    if (!motionRevisionMatches(state, event))
        return reject(state, event, "stale-route-ready");
    if (String(event.route ?? "") !== state.targetRoute)
        return reject(state, event, "route-mismatch");
    return accept(Object.freeze({ ...state, kind: SPATIAL_RAIL_MOTION_KIND.NAV_UNSTACKING }), event);
}
function motionCompleteToSteady(machine, event) {
    const state = machine.state;
    if (!motionRevisionMatches(state, event))
        return reject(state, event, "stale-animation-complete");
    return accept(steady(state.revision), event);
}
function searchUnstackComplete(machine, event) {
    const state = machine.state;
    if (!motionRevisionMatches(state, event))
        return reject(state, event, "stale-animation-complete");
    if (state.purpose === "unique-result") {
        const nextState = Object.freeze({ ...state, kind: SPATIAL_RAIL_MOTION_KIND.SEARCH_SETTLED });
        return accept(nextState, event, [Object.freeze({
            type: SPATIAL_RAIL_MOTION_EFFECT.SEARCH_RESULT_PRESENTED,
            revision: state.revision,
            transactionRevision: Number(state.searchTransactionRevision) || 0,
            queryRevision: state.queryRevision,
            targetKey: state.targetKey,
            target: state.target,
        })]);
    }
    return accept(steady(state.revision), event);
}
function unresolvedSearch(machine, event, holdKind) {
    const revision = nextRevision(machine);
    return accept(Object.freeze({
        kind: SPATIAL_RAIL_MOTION_KIND.SEARCH_CONVERGING,
        revision,
        queryRevision: Number(event.queryRevision) || 0,
        holdKind,
    }), event);
}
function searchConvergeComplete(machine, event) {
    const state = machine.state;
    if (!motionRevisionMatches(state, event))
        return reject(state, event, "stale-animation-complete");
    const holdKind = state.holdKind === SPATIAL_RAIL_MOTION_KIND.SEARCH_NO_MATCH
        ? SPATIAL_RAIL_MOTION_KIND.SEARCH_NO_MATCH
        : SPATIAL_RAIL_MOTION_KIND.SEARCH_HOLD;
    return accept(Object.freeze({ ...state, kind: holdKind }), event);
}
function keepConvergingResolution(machine, event, holdKind) {
    const state = machine.state;
    return accept(Object.freeze({
        ...state,
        queryRevision: Number(event.queryRevision) || state.queryRevision,
        holdKind,
    }), event);
}
function holdUnresolved(machine, event, kind) {
    const state = machine.state;
    return accept(Object.freeze({
        ...state,
        kind,
        queryRevision: Number(event.queryRevision) || state.queryRevision,
        holdKind: kind,
    }), event);
}
function beginUnique(machine, event) {
    const target = freezeTarget(event.target);
    if (!target || !target.route || !target.entryId || target.cardIndex < 0)
        return reject(machine.state, event, "invalid-target");
    const revision = nextRevision(machine);
    const sameRoute = String(event.activeRoute ?? "") === target.route;
    return accept(Object.freeze({
        kind: sameRoute ? SPATIAL_RAIL_MOTION_KIND.SEARCH_UNSTACKING : SPATIAL_RAIL_MOTION_KIND.SEARCH_AWAITING_ROUTE,
        revision,
        queryRevision: Number(event.queryRevision) || 0,
        targetKey: String(event.targetKey ?? ""),
        target,
        searchTransactionRevision: Number(event.searchTransactionRevision) || 0,
        purpose: "unique-result",
    }), event);
}
function keepUnique(machine, event) {
    const state = machine.state;
    if (state.targetKey && event.targetKey && String(event.targetKey) !== state.targetKey)
        return reject(state, event, "stable-target-mismatch");
    const incomingSearchRevision = Number(event.searchTransactionRevision) || 0;
    if (Number(state.searchTransactionRevision) > 0
        && incomingSearchRevision > 0
        && incomingSearchRevision !== Number(state.searchTransactionRevision))
        return reject(state, event, "search-transaction-mismatch");
    return accept(Object.freeze({
        ...state,
        queryRevision: Number(event.queryRevision) || state.queryRevision || 0,
        searchTransactionRevision: incomingSearchRevision || Number(state.searchTransactionRevision) || 0,
    }), event);
}
function searchRouteReady(machine, event) {
    const state = machine.state;
    if (!motionRevisionMatches(state, event))
        return reject(state, event, "stale-route-ready");
    if (Number(state.searchTransactionRevision) > 0
        && Number(event.searchTransactionRevision) !== Number(state.searchTransactionRevision))
        return reject(state, event, "search-transaction-mismatch");
    if (String(event.route ?? "") !== String(state.target?.route ?? ""))
        return reject(state, event, "route-mismatch");
    return accept(Object.freeze({ ...state, kind: SPATIAL_RAIL_MOTION_KIND.SEARCH_UNSTACKING }), event);
}
function restoreCurrent(machine, event) {
    const target = freezeTarget({
        route: String(event.activeRoute ?? ""),
        sectionId: String(event.activeRoute ?? ""),
        cardIndex: Number.isInteger(event.restoreIndex) ? event.restoreIndex : 0,
        entryId: String(event.restoreEntryId ?? "restore-current"),
    });
    const revision = nextRevision(machine);
    return accept(Object.freeze({
        kind: SPATIAL_RAIL_MOTION_KIND.SEARCH_UNSTACKING,
        revision,
        queryRevision: Number(event.queryRevision) || 0,
        targetKey: "",
        target,
        purpose: "restore-current",
    }), event);
}
function cancelToSteady(machine, event) {
    return accept(steady(nextRevision(machine)), event);
}

const SEARCH_UNRESOLVED_TRANSITIONS = Object.freeze({
    [SPATIAL_RAIL_MOTION_EVENT.QUERY_AMBIGUOUS]: (m, e) => unresolvedSearch(m, e, SPATIAL_RAIL_MOTION_KIND.SEARCH_HOLD),
    [SPATIAL_RAIL_MOTION_EVENT.QUERY_NO_MATCH]: (m, e) => unresolvedSearch(m, e, SPATIAL_RAIL_MOTION_KIND.SEARCH_NO_MATCH),
    [SPATIAL_RAIL_MOTION_EVENT.UNIQUE_ACQUIRED]: beginUnique,
    [SPATIAL_RAIL_MOTION_EVENT.UNIQUE_CHANGED]: beginUnique,
    [SPATIAL_RAIL_MOTION_EVENT.UNIQUE_STABLE]: keepUnique,
    [SPATIAL_RAIL_MOTION_EVENT.QUERY_EMPTY]: restoreCurrent,
    [SPATIAL_RAIL_MOTION_EVENT.NAVIGATION_REQUESTED]: navRequest,
    [SPATIAL_RAIL_MOTION_EVENT.CANCEL]: cancelToSteady,
});

export const SPATIAL_RAIL_MOTION_TRANSITIONS = Object.freeze({
    [SPATIAL_RAIL_MOTION_KIND.STEADY]: Object.freeze({
        [SPATIAL_RAIL_MOTION_EVENT.NAVIGATION_REQUESTED]: navRequest,
        [SPATIAL_RAIL_MOTION_EVENT.QUERY_AMBIGUOUS]: (m, e) => unresolvedSearch(m, e, SPATIAL_RAIL_MOTION_KIND.SEARCH_HOLD),
        [SPATIAL_RAIL_MOTION_EVENT.QUERY_NO_MATCH]: (m, e) => unresolvedSearch(m, e, SPATIAL_RAIL_MOTION_KIND.SEARCH_NO_MATCH),
        [SPATIAL_RAIL_MOTION_EVENT.UNIQUE_ACQUIRED]: beginUnique,
        [SPATIAL_RAIL_MOTION_EVENT.UNIQUE_CHANGED]: beginUnique,
        [SPATIAL_RAIL_MOTION_EVENT.UNIQUE_STABLE]: keepUnique,
        [SPATIAL_RAIL_MOTION_EVENT.QUERY_EMPTY]: (m, e) => accept(m.state, e),
        [SPATIAL_RAIL_MOTION_EVENT.CANCEL]: (m, e) => accept(m.state, e),
    }),
    [SPATIAL_RAIL_MOTION_KIND.NAV_STACKING]: Object.freeze({
        [SPATIAL_RAIL_MOTION_EVENT.ANIMATION_COMPLETE]: navStackComplete,
        [SPATIAL_RAIL_MOTION_EVENT.NAVIGATION_REQUESTED]: navRequest,
        [SPATIAL_RAIL_MOTION_EVENT.CANCEL]: cancelToSteady,
    }),
    [SPATIAL_RAIL_MOTION_KIND.NAV_AWAITING_ROUTE]: Object.freeze({
        [SPATIAL_RAIL_MOTION_EVENT.ROUTE_READY]: navRouteReady,
        [SPATIAL_RAIL_MOTION_EVENT.NAVIGATION_REQUESTED]: navRequest,
        [SPATIAL_RAIL_MOTION_EVENT.CANCEL]: cancelToSteady,
    }),
    [SPATIAL_RAIL_MOTION_KIND.NAV_UNSTACKING]: Object.freeze({
        [SPATIAL_RAIL_MOTION_EVENT.ANIMATION_COMPLETE]: motionCompleteToSteady,
        [SPATIAL_RAIL_MOTION_EVENT.NAVIGATION_REQUESTED]: navRequest,
        [SPATIAL_RAIL_MOTION_EVENT.CANCEL]: cancelToSteady,
    }),
    [SPATIAL_RAIL_MOTION_KIND.SEARCH_CONVERGING]: Object.freeze({
        [SPATIAL_RAIL_MOTION_EVENT.ANIMATION_COMPLETE]: searchConvergeComplete,
        ...SEARCH_UNRESOLVED_TRANSITIONS,
        [SPATIAL_RAIL_MOTION_EVENT.QUERY_AMBIGUOUS]: (m, e) => keepConvergingResolution(m, e, SPATIAL_RAIL_MOTION_KIND.SEARCH_HOLD),
        [SPATIAL_RAIL_MOTION_EVENT.QUERY_NO_MATCH]: (m, e) => keepConvergingResolution(m, e, SPATIAL_RAIL_MOTION_KIND.SEARCH_NO_MATCH),
    }),
    [SPATIAL_RAIL_MOTION_KIND.SEARCH_HOLD]: Object.freeze({
        ...SEARCH_UNRESOLVED_TRANSITIONS,
        [SPATIAL_RAIL_MOTION_EVENT.QUERY_AMBIGUOUS]: (m, e) => holdUnresolved(m, e, SPATIAL_RAIL_MOTION_KIND.SEARCH_HOLD),
        [SPATIAL_RAIL_MOTION_EVENT.QUERY_NO_MATCH]: (m, e) => holdUnresolved(m, e, SPATIAL_RAIL_MOTION_KIND.SEARCH_NO_MATCH),
    }),
    [SPATIAL_RAIL_MOTION_KIND.SEARCH_NO_MATCH]: Object.freeze({
        ...SEARCH_UNRESOLVED_TRANSITIONS,
        [SPATIAL_RAIL_MOTION_EVENT.QUERY_AMBIGUOUS]: (m, e) => holdUnresolved(m, e, SPATIAL_RAIL_MOTION_KIND.SEARCH_HOLD),
        [SPATIAL_RAIL_MOTION_EVENT.QUERY_NO_MATCH]: (m, e) => holdUnresolved(m, e, SPATIAL_RAIL_MOTION_KIND.SEARCH_NO_MATCH),
    }),
    [SPATIAL_RAIL_MOTION_KIND.SEARCH_AWAITING_ROUTE]: Object.freeze({
        [SPATIAL_RAIL_MOTION_EVENT.ROUTE_READY]: searchRouteReady,
        ...SEARCH_UNRESOLVED_TRANSITIONS,
    }),
    [SPATIAL_RAIL_MOTION_KIND.SEARCH_UNSTACKING]: Object.freeze({
        [SPATIAL_RAIL_MOTION_EVENT.ANIMATION_COMPLETE]: searchUnstackComplete,
        ...SEARCH_UNRESOLVED_TRANSITIONS,
    }),
    [SPATIAL_RAIL_MOTION_KIND.SEARCH_SETTLED]: Object.freeze({ ...SEARCH_UNRESOLVED_TRANSITIONS }),
});

export class SpatialCardRailMotionMachine {
    constructor() {
        this.revisionSerial = 0;
        this.state = steady(0);
    }
    canDispatch(eventType) {
        return typeof SPATIAL_RAIL_MOTION_TRANSITIONS[this.state.kind]?.[String(eventType ?? "")] === "function";
    }
    dispatch(event = {}) {
        const typedEvent = Object.freeze({ ...event, type: String(event.type ?? "") });
        if (SPATIAL_RAIL_QUERY_EVENTS.has(typedEvent.type)) {
            const incomingQueryRevision = Number(typedEvent.queryRevision) || 0;
            const activeQueryRevision = Number(this.state.queryRevision) || 0;
            if (activeQueryRevision > 0 && incomingQueryRevision > 0 && incomingQueryRevision < activeQueryRevision)
                return reject(this.state, typedEvent, "stale-query-revision");
        }
        const reducer = SPATIAL_RAIL_MOTION_TRANSITIONS[this.state.kind]?.[typedEvent.type];
        if (typeof reducer !== "function")
            return reject(this.state, typedEvent, "illegal-transition");
        const result = reducer(this, typedEvent);
        if (result.accepted)
            this.state = result.nextState;
        return result;
    }
    getState() { return this.state; }
    getRouteExpectation() {
        const state = this.state;
        if (state.kind === SPATIAL_RAIL_MOTION_KIND.NAV_AWAITING_ROUTE) {
            return Object.freeze({
                kind: state.kind,
                revision: state.revision,
                route: state.targetRoute,
                searchTransactionRevision: 0,
            });
        }
        if (state.kind === SPATIAL_RAIL_MOTION_KIND.SEARCH_AWAITING_ROUTE) {
            return Object.freeze({
                kind: state.kind,
                revision: state.revision,
                route: state.target?.route ?? "",
                searchTransactionRevision: Number(state.searchTransactionRevision) || 0,
                queryRevision: Number(state.queryRevision) || 0,
                targetKey: String(state.targetKey ?? ""),
            });
        }
        return null;
    }
    isNavigationOwned() {
        return stateIsNavigationOwned(this.state);
    }
    reset() {
        this.state = steady(nextRevision(this));
        return this.state;
    }
}

function stateIsNavigationOwned(state) {
    return state?.kind === SPATIAL_RAIL_MOTION_KIND.NAV_STACKING
        || state?.kind === SPATIAL_RAIL_MOTION_KIND.NAV_AWAITING_ROUTE
        || state?.kind === SPATIAL_RAIL_MOTION_KIND.NAV_UNSTACKING;
}
