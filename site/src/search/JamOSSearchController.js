// @ts-check
// PASS69.456 — authoritative query/input controller for the Web Search Card Rail.
// All modalities dispatch semantic input into one query state.

import { JamOSSearchResolver } from './JamOSSearchResolver.js?v=section-search-7';
import { JamOSSearchTransaction, JAMOS_SEARCH_TX_EVENT } from './JamOSSearchTransaction.js';

export const JAMOS_SEARCH_INPUT_EVENT = Object.freeze({
    APPEND: 'append',
    BACKSPACE: 'backspace',
    CLEAR: 'clear',
    REPLACE: 'replace',
    COMMIT: 'commit',
    CANCEL: 'cancel',
});

// Keep user-perceived characters intact, including composed Unicode text.
const GRAPHEME_SEGMENTER = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
function removeLastCharacter(query) {
    if (!query)
        return query;
    if (!GRAPHEME_SEGMENTER)
        return Array.from(query).slice(0, -1).join('');
    const segment = GRAPHEME_SEGMENTER.segment(query).containing(query.length - 1);
    return query.slice(0, segment?.index ?? query.length - 1);
}
const QUERY_REDUCERS = Object.freeze({
    [JAMOS_SEARCH_INPUT_EVENT.APPEND]: (query, event) => `${query}${String(event.value ?? '')}`,
    [JAMOS_SEARCH_INPUT_EVENT.BACKSPACE]: (query) => removeLastCharacter(query),
    [JAMOS_SEARCH_INPUT_EVENT.CLEAR]: () => '',
    [JAMOS_SEARCH_INPUT_EVENT.REPLACE]: (_query, event) => String(event.value ?? ''),
});

export class JamOSSearchController {
    constructor(entries = [], options = {}) {
        this.query = '';
        this.resolver = new JamOSSearchResolver(entries, { minimumPrefixLength: options.minimumPrefixLength ?? 2 });
        this.transaction = new JamOSSearchTransaction();
        this.getActiveRoute = options.getActiveRoute ?? (() => 'home');
        this.onResolution = options.onResolution ?? (() => undefined);
        this.onEffects = options.onEffects ?? (() => undefined);
    }

    setEntries(entries = []) {
        this.resolver.setEntries(entries);
        this.query = '';
        this.transaction.reset();
        return this.resolveCurrent({ kind: 'entries' });
    }

    dispatch(event = {}) {
        const type = String(event.type || '');
        const reducer = QUERY_REDUCERS[type];
        if (typeof reducer === 'function') {
            this.query = reducer(this.query, event);
            return this.resolveCurrent(event.source ?? { kind: 'semantic-input' });
        }
        const actions = Object.freeze({
            [JAMOS_SEARCH_INPUT_EVENT.COMMIT]: () => this.commit(),
            [JAMOS_SEARCH_INPUT_EVENT.CANCEL]: () => this.cancel(),
        });
        return actions[type]?.() ?? Object.freeze({ accepted: false, reason: 'unknown-input-event' });
    }

    resolveCurrent(source = { kind: 'semantic-input' }) {
        const resolved = this.resolver.resolve(this.query, { source });
        const transactionResult = this.transaction.dispatch({
            ...resolved.event,
            activeRoute: this.getActiveRoute(),
        });
        if (transactionResult.accepted && transactionResult.effects.length)
            this.onEffects(transactionResult.effects);
        this.onResolution(resolved);
        return Object.freeze({ ...resolved, transaction: transactionResult });
    }

    commit() {
        const current = this.resolver.getCurrentResolution();
        const entry = this.resolver.getCurrentUniqueEntry();
        const state = this.transaction.getState();
        if (!entry || !current.targetKey)
            return Object.freeze({ accepted: false, reason: 'no-unique-target' });
        const result = this.transaction.dispatch({
            type: JAMOS_SEARCH_TX_EVENT.COMMIT_REQUESTED,
            queryRevision: current.queryRevision,
            targetKey: current.targetKey,
            target: {
                route: entry.route,
                sectionId: entry.sectionId,
                sectionIndex: entry.sectionIndex,
                cardIndex: entry.cardIndex,
                entryId: entry.id,
            },
            activeRoute: this.getActiveRoute(),
            transactionRevision: state.transactionRevision,
        });
        if (result.accepted && result.effects.length)
            this.onEffects(result.effects);
        return result;
    }

    commitEntry(entry) {
        if (!entry || !entry.route || !Number.isInteger(entry.cardIndex))
            return Object.freeze({ accepted: false, reason: 'missing-entry' });
        // Result-card selection is already a fully resolved semantic intent. Do not
        // round-trip through text matching (landing cards and duplicate titles are
        // intentionally legal). Seed the exact target identity, then upgrade it to
        // commit through the same transaction authority used by typed search.
        const current = this.resolver.getCurrentResolution();
        const targetKey = `${entry.route}:${entry.id}:${entry.cardIndex}`;
        const target = Object.freeze({
            route: entry.route,
            sectionId: entry.sectionId ?? entry.route,
            sectionIndex: entry.sectionIndex,
            cardIndex: entry.cardIndex,
            entryId: entry.id,
        });
        const preview = this.transaction.dispatch({
            type: JAMOS_SEARCH_TX_EVENT.UNIQUE_CHANGED,
            queryRevision: current.queryRevision,
            targetKey,
            target,
            activeRoute: this.getActiveRoute(),
        });
        if (preview.accepted && preview.effects.length)
            this.onEffects(preview.effects);
        if (!preview.accepted)
            return preview;
        const state = this.transaction.getState();
        const commit = this.transaction.dispatch({
            type: JAMOS_SEARCH_TX_EVENT.COMMIT_REQUESTED,
            queryRevision: current.queryRevision,
            targetKey,
            target,
            activeRoute: this.getActiveRoute(),
            transactionRevision: state.transactionRevision,
        });
        if (commit.accepted && commit.effects.length)
            this.onEffects(commit.effects);
        return commit;
    }

    notifyRouteReady(route) {
        const expectation = this.transaction.getRouteExpectation();
        if (!expectation || String(expectation.route) !== String(route))
            return Object.freeze({ accepted: false, reason: 'no-route-expectation' });
        const result = this.transaction.dispatch({
            type: JAMOS_SEARCH_TX_EVENT.ROUTE_READY,
            transactionRevision: expectation.transactionRevision,
            queryRevision: expectation.queryRevision,
            targetKey: expectation.targetKey,
            route,
        });
        if (result.accepted && result.effects.length)
            this.onEffects(result.effects);
        return result;
    }

    cancel() {
        const current = this.resolver.getCurrentResolution();
        const result = this.transaction.dispatch({
            type: JAMOS_SEARCH_TX_EVENT.CANCEL,
            queryRevision: current.queryRevision,
            targetKey: current.targetKey,
        });
        this.transaction.reset();
        return result;
    }

    reset(source = { kind: 'reset' }) {
        this.query = '';
        this.transaction.reset();
        const resolved = this.resolver.reset({ source });
        this.onResolution(resolved);
        return resolved;
    }

    getQuery() {
        return this.query;
    }

    getResolution() {
        return this.resolver.getCurrentResolution();
    }
}

