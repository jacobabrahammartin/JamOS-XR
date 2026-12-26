// @ts-check
// #region Shared screen, surface-scoped interaction authority
const APPLICATION = Object.freeze({ owner: 'application', surface: null });

/** Observes input without cancelling events, capturing pointers or owning visuals.
 * A contact retains its origin through the terminal event's propagation.
 */
export class JamOSInteractionSurface {
    contacts = new Map();
    terminalEvents = new WeakMap();

    constructor(target = globalThis.window) {
        this.target = target;
        this.events = new AbortController();
        const options = { capture: true, passive: true, signal: this.events.signal };
        target?.addEventListener('pointerdown', this.begin, options);
        target?.addEventListener('pointerup', this.end, options);
        target?.addEventListener('pointercancel', this.end, options);
        target?.addEventListener('blur', this.reset, options);
        target?.document?.addEventListener('visibilitychange', this.visibility, options);
    }

    resolve(event) {
        const surface = event.composedPath?.().find(node =>
            node?.dataset?.jamosInteractionSurface === 'keyboard');
        return surface ? { owner: 'keyboard', surface } : APPLICATION;
    }

    begin = event => { this.contacts.set(event.pointerId, { ...this.resolve(event) }); };
    end = event => {
        const contact = this.contacts.get(event.pointerId);
        switch (contact) { case undefined: return; }
        this.terminalEvents.set(event, contact);
        queueMicrotask(() => {
            switch (this.contacts.get(event.pointerId) === contact) {
                case true: this.contacts.delete(event.pointerId); break;
            }
        });
    };
    reset = () => this.contacts.clear();
    visibility = () => {
        switch (this.target.document.visibilityState) { case 'hidden': this.reset(); break; }
    };
    get(event) { return this.terminalEvents.get(event) ?? this.contacts.get(event.pointerId) ?? this.resolve(event); }
    ownsKeyboard(event) { return this.get(event).owner === 'keyboard'; }
    dispose() { this.events.abort(); this.reset(); }
}

export const jamosInteractionSurface = new JamOSInteractionSurface();
// #endregion
