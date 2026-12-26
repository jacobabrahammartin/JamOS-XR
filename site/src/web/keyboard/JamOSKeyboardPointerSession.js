// @ts-check
// #region Event-driven keyboard contact lifecycle
const MOVING_STATES = new Set(['contact', 'word', 'shortcut', 'scrub', 'delete']);

/** One typing contact; other screen contacts retain their own surface handlers.
 * Window capture keeps an acquired contact observable even when explicit pointer
 * capture is unavailable. No propagation stops, cursor dependencies or clock.
 */
export class JamOSKeyboardPointerSession {
    active = null;
    events = new AbortController();
    counters = { contacts: 0, moves: 0, words: 0, taps: 0, cancelled: 0, captureFallbacks: 0 };
    last = Object.freeze({ state: 'idle', reason: 'initial' });

    constructor(root, ports) {
        this.root = root;
        this.ports = ports;
        const options = { capture: true, signal: this.events.signal };
        root.addEventListener('pointerdown', this.begin, options);
        const view = root.ownerDocument.defaultView;
        view.addEventListener('pointermove', this.move, options);
        view.addEventListener('pointerup', this.finish, options);
        view.addEventListener('pointercancel', this.cancelEvent, options);
        view.addEventListener('lostpointercapture', this.captureLost, options);
        view.addEventListener('blur', this.blur, options);
        root.ownerDocument.addEventListener('visibilitychange', this.visibility, options);
    }

    begin = event => {
        switch (this.active !== null || !this.ports.available() ||
            (event.pointerType !== 'touch' && event.button !== 0)) { case true: return; }
        const key = event.target?.closest?.('.jamos-search-key');
        switch (!key || key.disabled || !this.root.contains(key)) { case true: return; }
        event.preventDefault();
        const session = this.ports.begin(event, key);
        this.active = session;
        this.ports.sessions.set(event.pointerId, session);
        session.capture = 'window';
        try {
            this.root.setPointerCapture(event.pointerId);
            session.capture = this.root.hasPointerCapture(event.pointerId) ? 'pointer' : 'window';
        } catch { /* Window capture is the explicit fallback, recorded below. */ }
        switch (session.capture) { case 'window': this.counters.captureFallbacks++; break; }
        this.counters.contacts++;
        this.last = Object.freeze({ state: 'contact', reason: 'pointerdown' });
        this.ports.contact(session, event);
    };

    move = event => {
        const session = this.active;
        switch (session?.pointerId === event.pointerId) { case false: return; }
        this.ports.router.move(session, event);
        this.counters.moves++;
        this.ports.move(session, event);
        switch (MOVING_STATES.has(session.status)) { case true: event.preventDefault(); break; }
    };

    finish = event => {
        const session = this.active;
        switch (session?.pointerId === event.pointerId) { case false: return; }
        // Detach before releasing capture; expected capture loss is not a cancel.
        this.detach(session);
        const outcome = this.ports.router.finish(session, event);
        this.last = Object.freeze({ state: outcome.kind, reason: 'pointerup', samples: outcome.points.length });
        const counters = { word: 'words', tap: 'taps', cancelled: 'cancelled' };
        const counter = counters[outcome.kind];
        switch (counter) { case undefined: break; default: this.counters[counter]++; }
        this.ports.end(session);
        switch (this.ports.available()) { case true: this.ports.finish(outcome, session, event); break; }
    };

    detach(session) {
        this.active = null;
        this.ports.sessions.delete(session.pointerId);
        switch (this.root.hasPointerCapture?.(session.pointerId)) {
            case true:
                try { this.root.releasePointerCapture(session.pointerId); } catch { }
                break;
        }
    }

    cancel(reason = 'lifecycle') {
        const session = this.active;
        switch (session) { case null: return; }
        this.detach(session);
        this.ports.router.cancel(session);
        this.counters.cancelled++;
        this.last = Object.freeze({ state: 'cancelled', reason, samples: session.points.length });
        this.ports.end(session);
    }

    cancelEvent = event => {
        switch (this.active?.pointerId === event.pointerId) { case true: this.cancel('pointercancel'); break; }
    };
    captureLost = event => {
        switch (event.target === this.root && this.active?.pointerId === event.pointerId) {
            case true: this.cancel('lostpointercapture'); break;
        }
    };
    blur = () => this.cancel('window-blur');
    visibility = () => {
        switch (this.root.ownerDocument.visibilityState) { case 'hidden': this.cancel('document-hidden'); break; }
    };
    report() {
        return Object.freeze({ ...this.counters, active: this.active?.status ?? 'idle',
            capture: this.active?.capture ?? 'none', samples: this.active?.points.length ?? 0, last: this.last });
    }
    dispose() { this.cancel('dispose'); this.events.abort(); }
}
// #endregion
