export class XRAccessibilitySessionAuthority {
    sessionCounter = 0;
    revision = 0;
    listeners = new Set();
    state = Object.freeze({
        kind: 'outside-session',
        sessionId: 0,
        revision: 0,
        changedAt: 0,
        reason: 'initial-state',
    });
    beginSession(reason) {
        const sessionId = ++this.sessionCounter;
        this.state = this.createState({
            kind: 'inactive',
            sessionId,
            reason,
        });
        this.publishState();
        return Object.freeze({ kind: 'session-began', state: this.state });
    }
    toggle(source, reason) {
        if (this.state.kind === 'outside-session') {
            return Object.freeze({ kind: 'ignored-outside-session', state: this.state });
        }
        if (this.state.kind === 'active') {
            this.state = this.createState({
                kind: 'inactive',
                sessionId: this.state.sessionId,
                reason,
            });
            this.publishState();
            return Object.freeze({ kind: 'toggled-inactive', state: this.state });
        }
        this.state = this.createState({
            kind: 'active',
            sessionId: this.state.sessionId,
            reason,
            source,
        });
        this.publishState();
        return Object.freeze({ kind: 'toggled-active', state: this.state });
    }
    endSession(reason) {
        this.state = this.createState({
            kind: 'outside-session',
            sessionId: this.state.sessionId,
            reason,
        });
        this.publishState();
        return Object.freeze({ kind: 'session-ended', state: this.state });
    }
    subscribe(listener) {
        if (typeof listener !== 'function')
            return () => undefined;
        this.listeners.add(listener);
        try { listener(this.state); } catch { }
        return () => {
            this.listeners.delete(listener);
        };
    }
    publishState() {
        for (const listener of this.listeners) {
            try { listener(this.state); } catch { }
        }
    }
    isActive() {
        return this.state.kind === 'active';
    }
    getState() {
        return this.state;
    }
    getDiagnostics() {
        return Object.freeze({
            contract: 'explicit-session-event-toggle-no-frame-polling',
            state: this.state,
            active: this.isActive(),
            sessionCounter: this.sessionCounter,
            revision: this.revision,
            subscriberCount: this.listeners.size,
        });
    }
    createState(value) {
        this.revision += 1;
        return Object.freeze({
            ...value,
            revision: this.revision,
            changedAt: performance.now(),
        });
    }
}
export const sharedXRAccessibilitySessionAuthority = new XRAccessibilitySessionAuthority();
