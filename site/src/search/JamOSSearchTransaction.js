// @ts-check
// PASS69.456 — deterministic Jam OS search transaction.
// Adapted from SpatialCardRailSearchTransaction: tagged state + typed event ->
// next tagged state + explicit effects. No router, DOM, Three.js or card ownership.

export const JAMOS_SEARCH_TX_KIND = Object.freeze({
    IDLE: 'idle',
    ROUTING_PREVIEW: 'routing-preview',
    ROUTING_COMMIT: 'routing-commit',
    SETTLED_PREVIEW: 'settled-preview',
    SETTLED_COMMIT: 'settled-commit',
    CANCELLED: 'cancelled',
});

export const JAMOS_SEARCH_TX_EVENT = Object.freeze({
    UNIQUE_ACQUIRED: 'unique-acquired',
    UNIQUE_CHANGED: 'unique-changed',
    UNIQUE_STABLE: 'unique-stable',
    QUERY_AMBIGUOUS: 'query-ambiguous',
    QUERY_NO_MATCH: 'query-no-match',
    QUERY_EMPTY: 'query-empty',
    COMMIT_REQUESTED: 'commit-requested',
    ENTRY_ACTIVATED: 'entry-activated',
    ROUTE_READY: 'route-ready',
    CANCEL: 'cancel',
});

export const JAMOS_SEARCH_SELECTION_DISPOSITION = Object.freeze({
    RETAIN_SEARCH: 'retain-search',
    CLOSE_SEARCH: 'close-search',
});

export const JAMOS_SEARCH_TX_EFFECT = Object.freeze({
    REQUEST_ROUTE: 'request-route',
    FOCUS_INDEX: 'focus-index',
    SELECT_INDEX: 'select-index',
});

const QUERY_EVENTS = new Set([
    JAMOS_SEARCH_TX_EVENT.UNIQUE_ACQUIRED,
    JAMOS_SEARCH_TX_EVENT.UNIQUE_CHANGED,
    JAMOS_SEARCH_TX_EVENT.UNIQUE_STABLE,
    JAMOS_SEARCH_TX_EVENT.QUERY_AMBIGUOUS,
    JAMOS_SEARCH_TX_EVENT.QUERY_NO_MATCH,
    JAMOS_SEARCH_TX_EVENT.QUERY_EMPTY,
]);

function freezeTarget(target) {
    return target ? Object.freeze({
        route: String(target.route ?? ''),
        sectionId: String(target.sectionId ?? target.route ?? ''),
        sectionIndex: Number.isInteger(target.sectionIndex) ? target.sectionIndex : null,
        cardIndex: Number(target.cardIndex),
        entryId: String(target.entryId ?? target.id ?? ''),
    }) : null;
}

function makeIdleState() {
    return Object.freeze({ kind: JAMOS_SEARCH_TX_KIND.IDLE, transactionRevision: 0 });
}

function makeEffect(type, state) {
    return Object.freeze({
        type,
        transactionRevision: state.transactionRevision,
        queryRevision: state.queryRevision,
        targetKey: state.targetKey,
        target: state.target,
        disposition: state.disposition,
    });
}

function accept(nextState, event, effects = []) {
    return Object.freeze({ accepted: true, eventType: event.type, nextState, effects: Object.freeze(effects.slice()), reason: null });
}

function reject(state, event, reason) {
    return Object.freeze({ accepted: false, eventType: event?.type ?? null, nextState: state, effects: Object.freeze([]), reason });
}

function makeTargetState(kind, revision, event) {
    const target = freezeTarget(event.target);
    return Object.freeze({
        kind,
        transactionRevision: revision,
        queryRevision: Number(event.queryRevision) || 0,
        targetKey: String(event.targetKey || `${target?.route}:${target?.entryId}:${target?.cardIndex}`),
        target,
        disposition: event.disposition === JAMOS_SEARCH_SELECTION_DISPOSITION.RETAIN_SEARCH
            ? JAMOS_SEARCH_SELECTION_DISPOSITION.RETAIN_SEARCH
            : JAMOS_SEARCH_SELECTION_DISPOSITION.CLOSE_SEARCH,
    });
}

function beginTarget(machine, event, commitIntent = false) {
    const target = freezeTarget(event.target);
    if (!target || !target.route || !target.entryId || !Number.isInteger(target.cardIndex) || target.cardIndex < 0)
        return reject(machine.state, event, 'invalid-target');
    const revision = machine.nextTransactionRevision();
    const sameRoute = String(event.activeRoute ?? '') === target.route;
    const kind = sameRoute
        ? (commitIntent ? JAMOS_SEARCH_TX_KIND.SETTLED_COMMIT : JAMOS_SEARCH_TX_KIND.SETTLED_PREVIEW)
        : (commitIntent ? JAMOS_SEARCH_TX_KIND.ROUTING_COMMIT : JAMOS_SEARCH_TX_KIND.ROUTING_PREVIEW);
    const state = makeTargetState(kind, revision, { ...event, target });
    const effects = sameRoute
        ? [makeEffect(JAMOS_SEARCH_TX_EFFECT.FOCUS_INDEX, state), ...(commitIntent ? [makeEffect(JAMOS_SEARCH_TX_EFFECT.SELECT_INDEX, state)] : [])]
        : [makeEffect(JAMOS_SEARCH_TX_EFFECT.REQUEST_ROUTE, state)];
    return accept(state, event, effects);
}

function replaceTarget(machine, event) {
    return beginTarget(machine, event, false);
}

function keepStableTarget(machine, event) {
    const state = machine.state;
    if (!state.target || String(event.targetKey || '') !== state.targetKey)
        return reject(state, event, 'stable-target-key-mismatch');
    return accept(Object.freeze({ ...state, queryRevision: Number(event.queryRevision) || state.queryRevision }), event);
}

function upgradeToCommit(machine, event) {
    const state = machine.state;
    if (!state.target)
        return reject(state, event, 'no-active-target');
    if (event.targetKey && event.targetKey !== state.targetKey)
        return reject(state, event, 'commit-target-mismatch');
    const handlers = Object.freeze({
        [JAMOS_SEARCH_TX_KIND.ROUTING_PREVIEW]: () => accept(Object.freeze({ ...state, kind: JAMOS_SEARCH_TX_KIND.ROUTING_COMMIT }), event),
        [JAMOS_SEARCH_TX_KIND.SETTLED_PREVIEW]: () => {
            const next = Object.freeze({ ...state, kind: JAMOS_SEARCH_TX_KIND.SETTLED_COMMIT });
            return accept(next, event, [makeEffect(JAMOS_SEARCH_TX_EFFECT.SELECT_INDEX, next)]);
        },
        [JAMOS_SEARCH_TX_KIND.ROUTING_COMMIT]: () => accept(state, event),
        [JAMOS_SEARCH_TX_KIND.SETTLED_COMMIT]: () => accept(state, event),
    });
    return handlers[state.kind]?.() ?? reject(state, event, 'commit-illegal-state');
}

function acceptRouteReady(machine, event) {
    const state = machine.state;
    const identityMatches = Number(event.transactionRevision) === state.transactionRevision
        && Number(event.queryRevision) === state.queryRevision
        && String(event.targetKey || '') === state.targetKey
        && String(event.route || '') === String(state.target?.route || '');
    if (!identityMatches)
        return reject(state, event, 'stale-route-ready');
    const commitIntent = state.kind === JAMOS_SEARCH_TX_KIND.ROUTING_COMMIT;
    const next = Object.freeze({ ...state, kind: commitIntent ? JAMOS_SEARCH_TX_KIND.SETTLED_COMMIT : JAMOS_SEARCH_TX_KIND.SETTLED_PREVIEW });
    return accept(next, event, [
        makeEffect(JAMOS_SEARCH_TX_EFFECT.FOCUS_INDEX, next),
        ...(commitIntent ? [makeEffect(JAMOS_SEARCH_TX_EFFECT.SELECT_INDEX, next)] : []),
    ]);
}

function cancelTarget(machine, event) {
    return accept(Object.freeze({
        kind: JAMOS_SEARCH_TX_KIND.CANCELLED,
        transactionRevision: Number(machine.state?.transactionRevision) || 0,
        queryRevision: Number(event?.queryRevision) || Number(machine.state?.queryRevision) || 0,
        targetKey: String(machine.state?.targetKey || ''),
        reason: String(event?.type || 'cancel'),
    }), event);
}

const CANCEL_EVENTS = Object.freeze({
    [JAMOS_SEARCH_TX_EVENT.QUERY_AMBIGUOUS]: cancelTarget,
    [JAMOS_SEARCH_TX_EVENT.QUERY_NO_MATCH]: cancelTarget,
    [JAMOS_SEARCH_TX_EVENT.QUERY_EMPTY]: cancelTarget,
    [JAMOS_SEARCH_TX_EVENT.CANCEL]: cancelTarget,
});

export const JAMOS_SEARCH_TX_TRANSITIONS = Object.freeze({
    [JAMOS_SEARCH_TX_KIND.IDLE]: Object.freeze({
        [JAMOS_SEARCH_TX_EVENT.UNIQUE_ACQUIRED]: (machine, event) => beginTarget(machine, event, false),
        [JAMOS_SEARCH_TX_EVENT.UNIQUE_CHANGED]: (machine, event) => beginTarget(machine, event, false),
        ...CANCEL_EVENTS,
    }),
    [JAMOS_SEARCH_TX_KIND.ROUTING_PREVIEW]: Object.freeze({
        [JAMOS_SEARCH_TX_EVENT.COMMIT_REQUESTED]: upgradeToCommit,
        [JAMOS_SEARCH_TX_EVENT.ROUTE_READY]: acceptRouteReady,
        [JAMOS_SEARCH_TX_EVENT.UNIQUE_CHANGED]: replaceTarget,
        [JAMOS_SEARCH_TX_EVENT.UNIQUE_STABLE]: keepStableTarget,
        ...CANCEL_EVENTS,
    }),
    [JAMOS_SEARCH_TX_KIND.ROUTING_COMMIT]: Object.freeze({
        [JAMOS_SEARCH_TX_EVENT.COMMIT_REQUESTED]: upgradeToCommit,
        [JAMOS_SEARCH_TX_EVENT.ROUTE_READY]: acceptRouteReady,
        [JAMOS_SEARCH_TX_EVENT.UNIQUE_CHANGED]: replaceTarget,
        [JAMOS_SEARCH_TX_EVENT.UNIQUE_STABLE]: keepStableTarget,
        ...CANCEL_EVENTS,
    }),
    [JAMOS_SEARCH_TX_KIND.SETTLED_PREVIEW]: Object.freeze({
        [JAMOS_SEARCH_TX_EVENT.COMMIT_REQUESTED]: upgradeToCommit,
        [JAMOS_SEARCH_TX_EVENT.UNIQUE_CHANGED]: replaceTarget,
        [JAMOS_SEARCH_TX_EVENT.UNIQUE_STABLE]: keepStableTarget,
        ...CANCEL_EVENTS,
    }),
    [JAMOS_SEARCH_TX_KIND.SETTLED_COMMIT]: Object.freeze({
        [JAMOS_SEARCH_TX_EVENT.COMMIT_REQUESTED]: upgradeToCommit,
        [JAMOS_SEARCH_TX_EVENT.UNIQUE_CHANGED]: replaceTarget,
        [JAMOS_SEARCH_TX_EVENT.UNIQUE_STABLE]: keepStableTarget,
        ...CANCEL_EVENTS,
    }),
    [JAMOS_SEARCH_TX_KIND.CANCELLED]: Object.freeze({
        [JAMOS_SEARCH_TX_EVENT.UNIQUE_ACQUIRED]: (machine, event) => beginTarget(machine, event, false),
        [JAMOS_SEARCH_TX_EVENT.UNIQUE_CHANGED]: (machine, event) => beginTarget(machine, event, false),
        ...CANCEL_EVENTS,
    }),
});

export class JamOSSearchTransaction {
    constructor() {
        this.transactionSerial = 0;
        this.state = makeIdleState();
    }

    nextTransactionRevision() {
        this.transactionSerial += 1;
        return this.transactionSerial;
    }

    dispatch(event = {}) {
        const typedEvent = Object.freeze({ ...event, type: String(event.type || '') });
        if (QUERY_EVENTS.has(typedEvent.type)) {
            const incoming = Number(typedEvent.queryRevision) || 0;
            const active = Number(this.state.queryRevision) || 0;
            if (active > 0 && incoming > 0 && incoming < active)
                return reject(this.state, typedEvent, 'stale-query-revision');
        }
        // An exact result activation is one atomic transaction (not a text preview
        // followed by a second, potentially re-entrant commit). Latest activation wins.
        const reducer = typedEvent.type === JAMOS_SEARCH_TX_EVENT.ENTRY_ACTIVATED
            ? (machine, nextEvent) => beginTarget(machine, nextEvent, true)
            : JAMOS_SEARCH_TX_TRANSITIONS[this.state.kind]?.[typedEvent.type];
        if (typeof reducer !== 'function')
            return reject(this.state, typedEvent, 'illegal-transition');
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
        return (state.kind === JAMOS_SEARCH_TX_KIND.ROUTING_PREVIEW || state.kind === JAMOS_SEARCH_TX_KIND.ROUTING_COMMIT)
            ? Object.freeze({
                transactionRevision: state.transactionRevision,
                queryRevision: state.queryRevision,
                targetKey: state.targetKey,
                route: state.target.route,
            })
            : null;
    }
}
