export class JamOSCore {
    listeners = new Set();
    state = {
        mode: "web",
        route: "home",
        activeCardIndex: null,
        hoveredTarget: null,
        overlayId: null,
    };
    getState() { return this.state; }
    onChange(listener) {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }
    setMode(mode) {
        if (mode === this.state.mode)
            return;
        this.state = { ...this.state, mode };
        this.emit('jamos:core-mode', { mode });
        this.notify();
    }
    setRoute(route) {
        const next = String(route || 'home').trim().replace(/^#\/?/, '') || 'home';
        if (next === this.state.route)
            return;
        this.state = { ...this.state, route: next };
        this.emit('jamos:core-route', { route: next });
        this.notify();
    }
    setActiveCardIndex(index) {
        const normalized = Number.isFinite(index) ? Math.max(0, Math.floor(index)) : null;
        if (normalized === this.state.activeCardIndex)
            return;
        this.state = { ...this.state, activeCardIndex: normalized };
        this.emit('jamos:core-active-card', { index: normalized });
        this.notify();
    }
    setHoveredTarget(target) {
        const prev = this.state.hoveredTarget;
        const same = prev?.id === target?.id && prev?.type === target?.type && prev?.source === target?.source;
        if (same)
            return;
        this.state = { ...this.state, hoveredTarget: target };
        this.emit('jamos:core-hover', { target });
        this.notify();
    }
    activateTarget(target) {
        if (!target)
            return;
        this.emit('jamos:core-activate', { target });
    }
    openOverlay(id) {
        const next = id ? String(id) : null;
        if (next === this.state.overlayId)
            return;
        this.state = { ...this.state, overlayId: next };
        this.emit('jamos:core-overlay', { id: next, open: !!next });
        this.notify();
    }
    notify() {
        for (const listener of this.listeners) {
            try {
                listener(this.state);
            }
            catch (error) {
                console.error('[JamOSCore] listener failed', error);
            }
        }
    }
    emit(name, detail) {
        try {
            window.dispatchEvent(new CustomEvent(name, { detail }));
        }
        catch { }
    }
}
