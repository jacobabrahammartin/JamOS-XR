export class XRProjectDockHoverSignalAuthority {
    subscribers = new Set();
    activeBySource = new Map();
    phaseCommands = Object.freeze({
        enter: (signal) => {
            const active = this.activeBySource.get(signal.sourceKey);
            const unchanged = active?.iconKey === signal.iconKey
                && active.semanticId === signal.semanticId;
            this.enterCommands[unchanged ? "unchanged" : "changed"](signal, active);
        },
        leave: (signal) => {
            const active = this.activeBySource.get(signal.sourceKey);
            const matches = active?.iconKey === signal.iconKey
                && active.semanticId === signal.semanticId;
            this.leaveCommands[matches ? "matched" : "unmatched"](signal);
        },
    });
    enterCommands = Object.freeze({
        unchanged: (_signal, _active) => undefined,
        changed: (signal, active) => {
            active && this.dispatch({ ...active, phase: "leave" });
            this.activeBySource.set(signal.sourceKey, {
                iconKey: signal.iconKey,
                semanticId: signal.semanticId,
                sourceKey: signal.sourceKey,
            });
            this.dispatch(signal);
        },
    });
    leaveCommands = Object.freeze({
        matched: (signal) => {
            this.activeBySource.delete(signal.sourceKey);
            this.dispatch(signal);
        },
        unmatched: (_signal) => undefined,
    });
    subscribe(subscriber) {
        this.subscribers.add(subscriber);
        return () => {
            this.subscribers.delete(subscriber);
        };
    }
    publish(signal) {
        this.phaseCommands[signal.phase](signal);
    }
    resetActiveSources() {
        this.activeBySource.clear();
    }
    clear() {
        this.activeBySource.clear();
        this.subscribers.clear();
    }
    getReport() {
        return Object.freeze({
            subscriberCount: this.subscribers.size,
            activeSourceCount: this.activeBySource.size,
            activeSources: Object.freeze([...this.activeBySource.values()]),
            duplicateSignalsSuppressed: true,
        });
    }
    dispatch(signal) {
        for (const subscriber of this.subscribers)
            subscriber(signal);
    }
}
export default XRProjectDockHoverSignalAuthority;
