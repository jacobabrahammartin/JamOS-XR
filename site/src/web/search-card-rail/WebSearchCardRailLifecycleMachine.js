// @ts-check
// PASS69.456 — finite Search Card Rail lifecycle. No RAF, dt, recurring timer,
// frame counter or per-frame progress sampling. CSS owns interpolation.

export const WEB_SEARCH_RAIL_LIFECYCLE = Object.freeze({
    CLOSED: 'closed',
    OPENING: 'opening',
    READY: 'ready',
    CLOSING: 'closing',
});

export const WEB_SEARCH_RAIL_EVENT = Object.freeze({
    OPEN: 'open',
    OPEN_COMPLETE: 'open-complete',
    CLOSE: 'close',
    CLOSE_COMPLETE: 'close-complete',
});

export const WEB_SEARCH_RAIL_EFFECT = Object.freeze({
    MOUNT: 'mount',
    ACTIVATE: 'activate',
    BEGIN_CLOSE: 'begin-close',
    UNMOUNT: 'unmount',
});

function accepted(state, event, effects) {
    return Object.freeze({ accepted: true, state, event, effects: Object.freeze(effects.slice()) });
}
function rejected(state, event) {
    return Object.freeze({ accepted: false, state, event, effects: Object.freeze([]) });
}

const TRANSITIONS = Object.freeze({
    [WEB_SEARCH_RAIL_LIFECYCLE.CLOSED]: Object.freeze({
        [WEB_SEARCH_RAIL_EVENT.OPEN]: () => accepted(WEB_SEARCH_RAIL_LIFECYCLE.OPENING, WEB_SEARCH_RAIL_EVENT.OPEN, [WEB_SEARCH_RAIL_EFFECT.MOUNT, WEB_SEARCH_RAIL_EFFECT.ACTIVATE]),
    }),
    [WEB_SEARCH_RAIL_LIFECYCLE.OPENING]: Object.freeze({
        [WEB_SEARCH_RAIL_EVENT.OPEN_COMPLETE]: () => accepted(WEB_SEARCH_RAIL_LIFECYCLE.READY, WEB_SEARCH_RAIL_EVENT.OPEN_COMPLETE, []),
        [WEB_SEARCH_RAIL_EVENT.CLOSE]: () => accepted(WEB_SEARCH_RAIL_LIFECYCLE.CLOSING, WEB_SEARCH_RAIL_EVENT.CLOSE, [WEB_SEARCH_RAIL_EFFECT.BEGIN_CLOSE]),
    }),
    [WEB_SEARCH_RAIL_LIFECYCLE.READY]: Object.freeze({
        [WEB_SEARCH_RAIL_EVENT.CLOSE]: () => accepted(WEB_SEARCH_RAIL_LIFECYCLE.CLOSING, WEB_SEARCH_RAIL_EVENT.CLOSE, [WEB_SEARCH_RAIL_EFFECT.BEGIN_CLOSE]),
    }),
    [WEB_SEARCH_RAIL_LIFECYCLE.CLOSING]: Object.freeze({
        [WEB_SEARCH_RAIL_EVENT.CLOSE_COMPLETE]: () => accepted(WEB_SEARCH_RAIL_LIFECYCLE.CLOSED, WEB_SEARCH_RAIL_EVENT.CLOSE_COMPLETE, [WEB_SEARCH_RAIL_EFFECT.UNMOUNT]),
        [WEB_SEARCH_RAIL_EVENT.OPEN]: () => accepted(WEB_SEARCH_RAIL_LIFECYCLE.OPENING, WEB_SEARCH_RAIL_EVENT.OPEN, [WEB_SEARCH_RAIL_EFFECT.ACTIVATE]),
    }),
});

export class WebSearchCardRailLifecycleMachine {
    constructor() {
        this.state = WEB_SEARCH_RAIL_LIFECYCLE.CLOSED;
    }

    dispatch(type) {
        const reducer = TRANSITIONS[this.state]?.[String(type || '')];
        const result = typeof reducer === 'function' ? reducer() : rejected(this.state, String(type || ''));
        if (result.accepted)
            this.state = result.state;
        return result;
    }

    getState() {
        return this.state;
    }
}
