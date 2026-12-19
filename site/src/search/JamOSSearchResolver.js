// @ts-check
// PASS69.456 — Web/shared search resolver adapted from the proven Spatial Card
// Rail resolver. Pure query -> immutable resolution/event; no renderer ownership.

export const JAMOS_SEARCH_STATUS = Object.freeze({
    EMPTY: 'empty',
    AMBIGUOUS: 'ambiguous',
    UNIQUE: 'unique',
    NO_MATCH: 'no-match',
});

export const JAMOS_SEARCH_EVENT = Object.freeze({
    QUERY_EMPTY: 'query-empty',
    QUERY_AMBIGUOUS: 'query-ambiguous',
    QUERY_NO_MATCH: 'query-no-match',
    UNIQUE_ACQUIRED: 'unique-acquired',
    UNIQUE_CHANGED: 'unique-changed',
    UNIQUE_STABLE: 'unique-stable',
});

export function normalizeJamOSSearchText(value) {
    return String(value ?? '')
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/\./g, '')
        .replace(/[’']/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .replace(/\s+/g, ' ');
}

function freezeSource(source) {
    return Object.freeze({
        kind: String(source?.kind || 'unknown'),
        sessionId: Number.isInteger(source?.sessionId) ? source.sessionId : null,
        attemptId: Number.isInteger(source?.attemptId) ? source.attemptId : null,
    });
}

function targetKeyForEntry(entry) {
    return entry ? `${entry.route}:${entry.id}:${entry.cardIndex}` : '';
}

function makeSnapshot({ queryRevision, rawQuery, normalizedQuery, status, matches, entry = null, source }) {
    return Object.freeze({
        queryRevision,
        query: rawQuery,
        normalizedQuery,
        status,
        matches: Object.freeze(matches.slice()),
        entry: entry || undefined,
        targetKey: status === JAMOS_SEARCH_STATUS.UNIQUE ? targetKeyForEntry(entry) : '',
        source: freezeSource(source),
    });
}

export function classifyJamOSSearchEvent(previousSnapshot, nextSnapshot) {
    const classifiers = Object.freeze({
        [JAMOS_SEARCH_STATUS.EMPTY]: () => JAMOS_SEARCH_EVENT.QUERY_EMPTY,
        [JAMOS_SEARCH_STATUS.AMBIGUOUS]: () => JAMOS_SEARCH_EVENT.QUERY_AMBIGUOUS,
        [JAMOS_SEARCH_STATUS.NO_MATCH]: () => JAMOS_SEARCH_EVENT.QUERY_NO_MATCH,
        [JAMOS_SEARCH_STATUS.UNIQUE]: () => previousSnapshot?.status !== JAMOS_SEARCH_STATUS.UNIQUE
            ? JAMOS_SEARCH_EVENT.UNIQUE_ACQUIRED
            : (previousSnapshot.targetKey === nextSnapshot.targetKey
                ? JAMOS_SEARCH_EVENT.UNIQUE_STABLE
                : JAMOS_SEARCH_EVENT.UNIQUE_CHANGED),
    });
    return classifiers[nextSnapshot.status]?.() ?? JAMOS_SEARCH_EVENT.QUERY_EMPTY;
}

export class JamOSSearchResolver {
    constructor(entries = [], options = {}) {
        this.minimumPrefixLength = Math.max(1, Math.round(Number(options.minimumPrefixLength) || 2));
        this.entries = [];
        this.queryRevision = 0;
        this.currentResolution = makeSnapshot({
            queryRevision: 0,
            rawQuery: '',
            normalizedQuery: '',
            status: JAMOS_SEARCH_STATUS.EMPTY,
            matches: [],
            source: { kind: 'constructor' },
        });
        this.setEntries(entries);
    }

    setEntries(entries = []) {
        this.entries = entries
            .filter((entry) => entry && entry.id && entry.title && entry.route && Number.isInteger(entry.cardIndex))
            .map((entry) => Object.freeze({
                ...entry,
                normalizedTitle: entry.normalizedTitle || normalizeJamOSSearchText(entry.title),
                // Alternative names are opt-in for section destinations only.
                // Individual card title matching stays exactly as before.
                normalizedAliases: Object.freeze(entry.kind === 'section'
                    ? Array.from(new Set((entry.aliases ?? []).map(normalizeJamOSSearchText).filter(Boolean)))
                    : []),
            }));
        return this.reset({ source: { kind: 'entries' } });
    }

    reset(options = {}) {
        const previous = this.currentResolution;
        const next = makeSnapshot({
            queryRevision: ++this.queryRevision,
            rawQuery: '',
            normalizedQuery: '',
            status: JAMOS_SEARCH_STATUS.EMPTY,
            matches: [],
            source: options.source ?? { kind: 'reset' },
        });
        const event = Object.freeze({
            type: classifyJamOSSearchEvent(previous, next),
            queryRevision: next.queryRevision,
            targetKey: next.targetKey,
            snapshot: next,
            previousSnapshot: previous,
            source: next.source,
        });
        this.currentResolution = next;
        return Object.freeze({ resolution: next, snapshot: next, event });
    }

    resolve(query, options = {}) {
        const previous = this.currentResolution;
        const rawQuery = String(query ?? '');
        const normalizedQuery = normalizeJamOSSearchText(rawQuery);
        let status = JAMOS_SEARCH_STATUS.EMPTY;
        let matches = [];
        let entry = null;

        if (normalizedQuery) {
            matches = this.entries.filter((candidate) =>
                candidate.normalizedTitle.startsWith(normalizedQuery)
                || candidate.normalizedAliases.some(alias => alias.startsWith(normalizedQuery)));
            status = matches.length === 0
                ? JAMOS_SEARCH_STATUS.NO_MATCH
                : (normalizedQuery.length < this.minimumPrefixLength || matches.length > 1)
                    ? JAMOS_SEARCH_STATUS.AMBIGUOUS
                    : JAMOS_SEARCH_STATUS.UNIQUE;
            entry = status === JAMOS_SEARCH_STATUS.UNIQUE ? matches[0] : null;
        }

        const next = makeSnapshot({
            queryRevision: ++this.queryRevision,
            rawQuery,
            normalizedQuery,
            status,
            matches,
            entry,
            source: options.source ?? { kind: 'keyboard' },
        });
        const event = Object.freeze({
            type: classifyJamOSSearchEvent(previous, next),
            queryRevision: next.queryRevision,
            targetKey: next.targetKey,
            target: entry ? Object.freeze({
                route: entry.route,
                sectionId: entry.sectionId,
                sectionIndex: entry.sectionIndex,
                cardIndex: entry.cardIndex,
                entryId: entry.id,
            }) : null,
            snapshot: next,
            previousSnapshot: previous,
            source: next.source,
        });
        this.currentResolution = next;
        return Object.freeze({ resolution: next, snapshot: next, event });
    }

    getCurrentResolution() {
        return this.currentResolution;
    }

    getCurrentUniqueEntry() {
        return this.currentResolution.status === JAMOS_SEARCH_STATUS.UNIQUE
            ? this.currentResolution.entry
            : null;
    }
}

