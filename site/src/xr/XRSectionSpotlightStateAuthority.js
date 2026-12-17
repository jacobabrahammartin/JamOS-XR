function normalizeKey(value) {
    const key = String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
    if (!key)
        throw new Error('[PASS69.148][SpotlightPublication] Empty semantic key');
    return key;
}
function nowMs() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}
const INITIAL_STATE = Object.freeze({
    revision: 0,
    active: false,
    routeKey: '',
    sectionKey: '',
    index: -1,
    cardCount: 0,
    itemId: null,
    itemLabel: null,
    layout: 'rail',
    railOwnerId: 'none',
    source: 'uninitialized',
    changedAtMs: 0,
    key: 'inactive|uninitialized',
});
export class XRSectionSpotlightStateAuthority {
    state = INITIAL_STATE;
    listeners = new Set();
    getSnapshot() {
        return this.state;
    }
    getRevision() {
        return this.state.revision;
    }
    subscribe(listener) {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    }
    publish(input, reason = 'spotlight-settled') {
        const routeKey = normalizeKey(input.routeKey);
        const sectionKey = normalizeKey(input.sectionKey);
        if (!Number.isInteger(input.cardCount) || input.cardCount <= 0) {
            throw new Error(`[PASS69.148][SpotlightPublication] Invalid card count: ${String(input.cardCount)}`);
        }
        if (!Number.isInteger(input.index) || input.index < 0 || input.index >= input.cardCount) {
            throw new Error(`[PASS69.148][SpotlightPublication] Invalid settled index ${String(input.index)} for ${input.cardCount} cards`);
        }
        const itemId = String(input.itemId).trim();
        const itemLabel = String(input.itemLabel).trim();
        const layout = String(input.layout).trim();
        const railOwnerId = String(input.railOwnerId).trim();
        if (!itemId || !itemLabel || !layout || !railOwnerId) {
            throw new Error('[PASS69.148][SpotlightPublication] Missing settled publication identity');
        }
        const source = String(input.source || reason).trim() || reason;
        const stateKey = ['active', routeKey, sectionKey, input.index, input.cardCount, itemId, layout, railOwnerId].join('|');
        if (stateKey === this.state.key)
            return this.state;
        const previous = this.state;
        this.state = Object.freeze({
            revision: previous.revision + 1,
            active: true,
            routeKey,
            sectionKey,
            index: input.index,
            cardCount: input.cardCount,
            itemId,
            itemLabel,
            layout,
            railOwnerId,
            source,
            changedAtMs: nowMs(),
            key: stateKey,
        });
        for (const listener of this.listeners) {
            try {
                listener(this.state, previous);
            }
            catch { }
        }
        try {
            const w = globalThis;
            w.__JAMOS_XR_SECTION_SPOTLIGHT_STATE__ = this.state;
            w.dispatchEvent?.(new CustomEvent('jamos:xr-section-spotlight-state', { detail: this.state }));
        }
        catch { }
        return this.state;
    }
    clear(reason = 'clear-spotlight-state') {
        if (!this.state.active)
            return this.state;
        const previous = this.state;
        this.state = Object.freeze({
            ...INITIAL_STATE,
            revision: previous.revision + 1,
            source: reason,
            changedAtMs: nowMs(),
        });
        for (const listener of this.listeners) {
            try {
                listener(this.state, previous);
            }
            catch { }
        }
        return this.state;
    }
}
export const sharedXRSectionSpotlightStateAuthority = new XRSectionSpotlightStateAuthority();
