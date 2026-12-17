export const SPATIAL_CARD_SEARCH_STATUS = Object.freeze({
    EMPTY: "empty",
    AMBIGUOUS: "ambiguous",
    UNIQUE: "unique",
    NO_MATCH: "no-match",
});

export const SPATIAL_CARD_SEARCH_EVENT = Object.freeze({
    QUERY_EMPTY: "query-empty",
    QUERY_AMBIGUOUS: "query-ambiguous",
    QUERY_NO_MATCH: "query-no-match",
    UNIQUE_ACQUIRED: "unique-acquired",
    UNIQUE_CHANGED: "unique-changed",
    UNIQUE_STABLE: "unique-stable",
});

export function normalizeSpatialCardSearchText(value) {
    return String(value ?? "")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\./g, "")
        .replace(/[’']/g, "")
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
        .replace(/\s+/g, " ");
}

function freezeSource(source) {
    const kind = String(source?.kind || "unknown");
    return Object.freeze({
        kind,
        sessionId: Number.isInteger(source?.sessionId) ? source.sessionId : null,
        attemptId: Number.isInteger(source?.attemptId) ? source.attemptId : null,
    });
}

function targetKeyForEntry(entry) {
    if (!entry)
        return "";
    return `${entry.route}:${entry.id}:${entry.cardIndex}`;
}

function makeSnapshot({ queryRevision, rawQuery, normalizedQuery, status, matches, entry = null, source }) {
    return Object.freeze({
        queryRevision,
        query: rawQuery,
        normalizedQuery,
        status,
        matches: Object.freeze(matches.slice()),
        entry: entry || undefined,
        targetKey: status === SPATIAL_CARD_SEARCH_STATUS.UNIQUE ? targetKeyForEntry(entry) : "",
        source: freezeSource(source),
    });
}

export function classifySpatialCardSearchEvent(previousSnapshot, nextSnapshot) {
    switch (nextSnapshot.status) {
        case SPATIAL_CARD_SEARCH_STATUS.EMPTY:
            return SPATIAL_CARD_SEARCH_EVENT.QUERY_EMPTY;
        case SPATIAL_CARD_SEARCH_STATUS.AMBIGUOUS:
            return SPATIAL_CARD_SEARCH_EVENT.QUERY_AMBIGUOUS;
        case SPATIAL_CARD_SEARCH_STATUS.NO_MATCH:
            return SPATIAL_CARD_SEARCH_EVENT.QUERY_NO_MATCH;
        case SPATIAL_CARD_SEARCH_STATUS.UNIQUE:
            if (previousSnapshot?.status !== SPATIAL_CARD_SEARCH_STATUS.UNIQUE)
                return SPATIAL_CARD_SEARCH_EVENT.UNIQUE_ACQUIRED;
            return previousSnapshot.targetKey === nextSnapshot.targetKey
                ? SPATIAL_CARD_SEARCH_EVENT.UNIQUE_STABLE
                : SPATIAL_CARD_SEARCH_EVENT.UNIQUE_CHANGED;
        default:
            return SPATIAL_CARD_SEARCH_EVENT.QUERY_EMPTY;
    }
}

export class SpatialCardRailSearchResolver {
    constructor(entries = [], options = {}) {
        this.minimumPrefixLength = Math.max(1, Math.round(Number(options.minimumPrefixLength) || 2));
        this.entries = [];
        this.queryRevision = 0;
        this.currentResolution = makeSnapshot({
            queryRevision: 0,
            rawQuery: "",
            normalizedQuery: "",
            status: SPATIAL_CARD_SEARCH_STATUS.EMPTY,
            matches: [],
            source: { kind: "constructor" },
        });
        this.setEntries(entries);
    }

    setEntries(entries = []) {
        this.entries = entries
            .filter((entry) => entry && entry.id && entry.title && entry.route && Number.isInteger(entry.cardIndex))
            .map((entry) => Object.freeze({
                ...entry,
                normalizedTitle: entry.normalizedTitle || normalizeSpatialCardSearchText(entry.title),
            }));
        return this.reset({ source: { kind: "entries" } });
    }

    reset(options = {}) {
        const previous = this.currentResolution;
        const next = makeSnapshot({
            queryRevision: ++this.queryRevision,
            rawQuery: "",
            normalizedQuery: "",
            status: SPATIAL_CARD_SEARCH_STATUS.EMPTY,
            matches: [],
            source: options.source ?? { kind: "reset" },
        });
        const event = Object.freeze({
            type: classifySpatialCardSearchEvent(previous, next),
            queryRevision: next.queryRevision,
            targetKey: next.targetKey,
            snapshot: next,
            previousSnapshot: previous,
            source: next.source,
        });
        this.currentResolution = next;
        return { resolution: next, snapshot: next, event };
    }

    resolve(query, options = {}) {
        const previous = this.currentResolution;
        const rawQuery = String(query ?? "");
        const normalizedQuery = normalizeSpatialCardSearchText(rawQuery);
        let status = SPATIAL_CARD_SEARCH_STATUS.EMPTY;
        let matches = [];
        let entry = null;

        if (normalizedQuery) {
            matches = this.entries.filter((candidate) => candidate.normalizedTitle.startsWith(normalizedQuery));
            if (matches.length === 0)
                status = SPATIAL_CARD_SEARCH_STATUS.NO_MATCH;
            else if (normalizedQuery.length < this.minimumPrefixLength || matches.length > 1)
                status = SPATIAL_CARD_SEARCH_STATUS.AMBIGUOUS;
            else {
                status = SPATIAL_CARD_SEARCH_STATUS.UNIQUE;
                entry = matches[0];
            }
        }

        const next = makeSnapshot({
            queryRevision: ++this.queryRevision,
            rawQuery,
            normalizedQuery,
            status,
            matches,
            entry,
            source: options.source ?? { kind: "keyboard" },
        });
        const event = Object.freeze({
            type: classifySpatialCardSearchEvent(previous, next),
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
        return { resolution: next, snapshot: next, event };
    }

    getCurrentResolution() {
        return this.currentResolution;
    }

    getCurrentUniqueEntry() {
        return this.currentResolution.status === SPATIAL_CARD_SEARCH_STATUS.UNIQUE
            ? this.currentResolution.entry
            : null;
    }
}
