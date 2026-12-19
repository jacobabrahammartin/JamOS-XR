// @ts-check
// PASS69.456 — shared Jam OS search index authority.
// The Search Card Rail consumes immutable SECTIONS metadata; it does not create
// a parallel navigation database. Developer Tools is intentionally never indexed.

export const JAMOS_SEARCH_ROUTES = Object.freeze(['about', 'projects', 'skills', 'contact', 'settings']);
export const JAMOS_SEARCH_ENTRY_KIND = Object.freeze({ CARD: 'card', SECTION: 'section' });
export const JAMOS_SEARCH_EXCLUDED_LABELS = Object.freeze(new Set(['developer tools']));

function slug(value, fallback) {
    const out = String(value ?? '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return out || fallback;
}

export function isJamOSSearchEligibleItem(item) {
    if (!item || item.hidden === true || item.proxy === true || item?.payload?.proxy === true || item.searchable === false)
        return false;
    const title = String(item.label ?? '').trim();
    if (!title)
        return false;
    return !JAMOS_SEARCH_EXCLUDED_LABELS.has(title.toLowerCase());
}

export function buildJamOSSearchCardIndex(sections, routes = JAMOS_SEARCH_ROUTES) {
    const entries = [];
    for (let sectionIndex = 0; sectionIndex < routes.length; sectionIndex += 1) {
        const route = routes[sectionIndex];
        const sourceItems = Array.isArray(sections?.[route]?.items) ? sections[route].items : [];
        // Preserve displayed card indices exactly. Search filtering must never
        // compact later card indices, because the browser CardRail owns them.
        const displayedItems = sourceItems.filter((item) => item?.hidden !== true);
        for (let cardIndex = 0; cardIndex < displayedItems.length; cardIndex += 1) {
            const item = displayedItems[cardIndex];
            if (!isJamOSSearchEligibleItem(item))
                continue;
            const title = String(item.label ?? '').trim();
            entries.push(Object.freeze({
                id: `${route}-${cardIndex}-${slug(title, `item-${cardIndex}`)}`,
                kind: JAMOS_SEARCH_ENTRY_KIND.CARD,
                title,
                subTitle: String(item.sub ?? item.section ?? '').trim(),
                description: String(item.desc ?? '').trim(),
                route,
                sectionId: route,
                sectionTitle: String(sections?.[route]?.title ?? route),
                sectionIndex,
                cardIndex,
                item,
            }));
        }
    }
    return Object.freeze(entries);
}

// #region Searchable section destinations
// A section is a navigation destination, not a duplicate of its first card.
// Its target reuses the first eligible displayed card index, just as the
// original landing miniatures did. Card indices never get renumbered.
const SECTION_ALIASES = Object.freeze({
    projects: Object.freeze(['project section']),
    skills: Object.freeze(['skill section']),
    settings: Object.freeze(['system configuration', 'system configuration section']),
});

function makeSectionEntry(entry) {
    const title = entry.sectionTitle || entry.title;
    const names = [title, entry.route, ...(SECTION_ALIASES[entry.route] ?? [])];
    return Object.freeze({
        ...entry,
        id: `landing-${entry.route}`,
        kind: JAMOS_SEARCH_ENTRY_KIND.SECTION,
        title,
        subTitle: entry.title,
        aliases: Object.freeze(Array.from(new Set([...names, ...names.filter(name => !/ section$/i.test(name)).map(name => `${name} section`)]))),
        landing: true,
    });
}

export function buildJamOSSearchLandingEntries(entries) {
    const firstByRoute = new Map();
    for (const entry of entries ?? []) {
        if (entry.kind === JAMOS_SEARCH_ENTRY_KIND.SECTION)
            continue;
        if (!firstByRoute.has(entry.route))
            firstByRoute.set(entry.route, entry);
    }
    return Object.freeze(JAMOS_SEARCH_ROUTES
        .map((route) => firstByRoute.get(route))
        .filter(Boolean)
        .map(makeSectionEntry));
}

export function buildJamOSSearchSectionIndex(sections, cardEntries = buildJamOSSearchCardIndex(sections)) {
    const destinations = buildJamOSSearchLandingEntries(cardEntries);
    // Home is itself searchable, without indexing the Home navigation cards
    // as duplicate content results or changing the five default landing cards.
    const homeAnchor = buildJamOSSearchCardIndex(sections, ['home'])[0];
    const home = homeAnchor ? Object.freeze({ ...makeSectionEntry(homeAnchor), sectionIndex: null, landing: false }) : null;
    return Object.freeze([...destinations, ...[home].filter(Boolean)]);
}
// #endregion
