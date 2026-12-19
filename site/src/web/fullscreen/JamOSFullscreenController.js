// Pass 09 — browser-owned document fullscreen, separate from video Zenith.
// No render loop, no synthetic fullscreen, no search or scene state mutation.

// #region Motion and presentation
export const FULLSCREEN_MOTION = Object.freeze({
    mobile: Object.freeze({ enter: 520, exit: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }),
    desktop: Object.freeze({ enter: 560, exit: 480, easing: 'cubic-bezier(0.18, 0.88, 0.24, 1)' }),
});

export function resolveFullscreenMotion(previous, next, entering, mobile) {
    const profile = FULLSCREEN_MOTION[mobile ? 'mobile' : 'desktop'];
    const ratioX = previous.width / Math.max(1, next.width);
    const ratioY = previous.height / Math.max(1, next.height);
    // A presentation scale, not a new viewport authority. Bound it when a
    // browser also changes orientation or reports zero-sized transient bounds.
    const scaleX = Math.max(.70, Math.min(1.30, ratioX));
    const scaleY = Math.max(.70, Math.min(1.30, ratioY));
    const unchanged = Math.abs(scaleX - 1) < .005 && Math.abs(scaleY - 1) < .005;
    const fallback = entering ? .96 : 1.04;
    return Object.freeze({
        duration: entering ? profile.enter : profile.exit,
        easing: profile.easing,
        scaleX: unchanged ? fallback : scaleX,
        scaleY: unchanged ? fallback : scaleY,
    });
}

const SVG_EXPAND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/></svg>';
const SVG_MINIMIZE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4"/></svg>';
export const FULLSCREEN_REVEAL_MS = 3500;
const EDGE_SWIPE_PX = 12;
const REQUEST_STATE = Object.freeze({ IDLE: 'idle', ENTERING: 'entering', EXITING: 'exiting' });
const viewport = win => ({ width: win.innerWidth, height: win.innerHeight });
const button = (className, label, html) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = className;
    el.setAttribute('aria-label', label);
    el.innerHTML = html;
    return el;
};
// #endregion

export class JamOSFullscreenController {
    constructor() {
        this.events = new AbortController();
        this.requestState = REQUEST_STATE.IDLE;
        this.requestEpoch = 0;
        this.fullscreen = document.fullscreenElement === document.documentElement;
        this.lastViewport = viewport(window);
        this.requestViewport = null;
        this.animation = null;
        this.retractTimer = null;
        this.edgeGesture = null;
        this.build();
        this.install();
        this.syncState();
    }

    // #region Global control
    build() {
        this.host = document.createElement('div');
        this.host.id = 'jamos-fullscreen-control';
        this.host.dataset.jamosFullscreenControl = '';
        this.host.dataset.jamosDomOnly = 'true';
        this.host.dataset.expanded = 'false';
        this.host.setAttribute('role', 'group');
        this.host.setAttribute('aria-label', 'Portfolio fullscreen');
        const clip = document.createElement('div');
        clip.className = 'jamos-fullscreen-clip';
        const slide = document.createElement('div');
        slide.className = 'jamos-fullscreen-slide';
        this.action = button('jamos-fullscreen-action', 'Enter portfolio fullscreen', SVG_EXPAND);
        this.action.id = 'jamos-fullscreen-action';
        // A transparent edge target, not a visible button or extra toolbar.
        this.edge = button('jamos-fullscreen-edge', 'Reveal fullscreen control', '');
        this.edge.setAttribute('aria-controls', this.action.id);
        this.edge.setAttribute('aria-expanded', 'false');
        this.status = document.createElement('div');
        this.status.className = 'jamos-fullscreen-status';
        this.status.setAttribute('role', 'status');
        this.status.setAttribute('aria-live', 'polite');
        this.status.hidden = true;
        slide.append(this.action);
        clip.append(slide);
        this.host.append(clip, this.edge, this.status);
        document.body.append(this.host);
    }

    install() {
        const signal = this.events.signal;
        this.edge.addEventListener('pointermove', event => {
            // A real pointer movement reveals; a stationary cursor must not
            // reopen the control when its timeout changes hit testing.
            if (event.pointerType === 'mouse' && this.host.dataset.expanded !== 'true') this.setExpanded(true);
        }, { signal });
        this.edge.addEventListener('pointerdown', event => {
            if (event.pointerType === 'mouse') return;
            this.edgeGesture = { id: event.pointerId, startY: event.clientY };
            this.edge.setPointerCapture?.(event.pointerId);
        }, { signal });
        this.edge.addEventListener('pointerup', event => {
            const gesture = this.edgeGesture;
            this.edgeGesture = null;
            if (gesture?.id === event.pointerId && event.clientY - gesture.startY >= EDGE_SWIPE_PX)
                this.setExpanded(true);
        }, { signal });
        this.edge.addEventListener('pointercancel', () => { this.edgeGesture = null; }, { signal });
        this.edge.addEventListener('click', () => this.setExpanded(true), { signal });
        this.edge.addEventListener('focus', event => {
            if (event.relatedTarget !== this.action && this.edge.matches(':focus-visible')) {
                this.setExpanded(true);
                this.action.focus({ preventScroll: true });
            }
        }, { signal });
        this.action.addEventListener('click', () => this.toggleFullscreen(), { signal });
        // Do not bubble the utility's pointer events into scene/card handlers.
        ['pointerdown', 'pointerup', 'click', 'dblclick', 'touchstart', 'touchend'].forEach(type =>
            this.host.addEventListener(type, event => event.stopPropagation(), { signal }));
        document.addEventListener('fullscreenchange', () => this.handleFullscreenChange(), { signal });
        document.addEventListener('fullscreenerror', () => {
            if (this.requestState !== REQUEST_STATE.IDLE)
                this.failRequest('native-fullscreen-error');
        }, { signal });
        window.addEventListener('resize', () => {
            // Keep the last settled source size, not intermediate resize events
            // from an in-flight native request.
            if (this.requestState === REQUEST_STATE.IDLE &&
                this.fullscreen === (document.fullscreenElement === document.documentElement))
                this.lastViewport = viewport(window);
        }, { signal, passive: true });
        window.addEventListener('jamos:search-workspace-ownership', event => this.attachToWorkspace(event.detail?.root), { signal });
        // Covers late module initialization without keeping a DOM observer alive.
        const search = document.getElementById('jamos-web-search-card-rail');
        this.attachToWorkspace(search && !search.hidden && !search.inert ? search : null);
    }

    attachToWorkspace(root) {
        // Move the one live control inside the active aria-modal dialog, not a
        // duplicate outside its focus boundary. Move it out before closing/inert.
        const parent = root?.isConnected ? root : document.body;
        if (this.host.parentElement !== parent) {
            this.setExpanded(false);
            parent.append(this.host);
        }
        this.host.dataset.workspace = parent === document.body ? 'portfolio' : 'search';
    }

    setExpanded(expanded) {
        this.host.dataset.expanded = String(expanded);
        this.edge.setAttribute('aria-expanded', String(expanded));
        this.edge.tabIndex = expanded ? -1 : 0;
        this.status.hidden = true;
        if (!expanded && document.activeElement === this.action)
            this.edge.focus({ preventScroll: true });
        this.syncState();
        this.armRetraction();
    }

    cancelRetraction() {
        if (this.retractTimer != null) window.clearTimeout(this.retractTimer);
        this.retractTimer = null;
    }

    armRetraction() {
        // One finite inactivity timer, independent of the renderer and any
        // in-flight native fullscreen transaction.
        this.cancelRetraction();
        if (this.host.dataset.expanded !== 'true' || this.requestState !== REQUEST_STATE.IDLE) return;
        this.retractTimer = window.setTimeout(() => {
            this.retractTimer = null;
            if (this.requestState === REQUEST_STATE.IDLE) this.setExpanded(false);
        }, FULLSCREEN_REVEAL_MS);
    }

    syncState() {
        const busy = this.requestState !== REQUEST_STATE.IDLE;
        const expanded = this.host.dataset.expanded === 'true';
        this.action.disabled = busy || !expanded;
        this.action.tabIndex = expanded ? 0 : -1;
        this.action.innerHTML = this.fullscreen ? SVG_MINIMIZE : SVG_EXPAND;
        const label = this.fullscreen ? 'Exit portfolio fullscreen' : 'Enter portfolio fullscreen';
        this.action.setAttribute('aria-label', label);
        this.action.setAttribute('aria-pressed', String(this.fullscreen));
        this.action.title = label;
        this.host.dataset.fullscreen = String(this.fullscreen);
        this.host.dataset.request = this.requestState;
    }

    failRequest(reason = 'request-denied') {
        this.requestEpoch += 1;
        this.requestState = REQUEST_STATE.IDLE;
        this.requestViewport = null;
        this.syncState();
        this.host.dataset.failure = reason;
        this.status.textContent = 'This browser did not allow fullscreen. Open JamOS directly in a supported browser.';
        this.status.hidden = false;
        this.armRetraction();
    }
    // #endregion

    // #region Native fullscreen transaction
    toggleFullscreen() {
        if (this.requestState !== REQUEST_STATE.IDLE) return;
        const root = document.documentElement;
        const active = document.fullscreenElement;
        const exiting = active === root;
        // Only native fullscreen is accepted. In embedded/restricted hosts
        // report failure rather than simulating browser-chrome removal.
        if (!exiting && (!document.fullscreenEnabled || typeof root.requestFullscreen !== 'function')) {
            this.failRequest('fullscreen-disabled-or-unsupported');
            return;
        }
        if (active && !exiting) {
            this.status.textContent = 'Exit the other fullscreen element first.';
            this.status.hidden = false;
            this.armRetraction();
            return;
        }
        this.cancelRetraction();
        this.requestViewport = viewport(window);
        const epoch = ++this.requestEpoch;
        this.requestState = exiting ? REQUEST_STATE.EXITING : REQUEST_STATE.ENTERING;
        delete this.host.dataset.failure;
        try {
            // Must execute synchronously in the trusted click handler.
            const completion = exiting ? document.exitFullscreen() : root.requestFullscreen({ navigationUI: 'hide' });
            this.syncState();
            Promise.resolve(completion).then(() => {
                // fullscreenchange is authoritative; reconcile implementations
                // which resolve before delivering the event.
                if (epoch !== this.requestEpoch) return;
                this.handleFullscreenChange();
                if (this.requestState !== REQUEST_STATE.IDLE) this.failRequest('native-state-not-confirmed');
            }).catch(error => {
                if (epoch === this.requestEpoch && this.requestState !== REQUEST_STATE.IDLE) this.failRequest(error?.name || 'request-denied');
            });
        } catch (error) {
            this.failRequest(error?.name || 'request-denied');
        }
    }

    handleFullscreenChange() {
        const next = document.fullscreenElement === document.documentElement;
        if (next === this.fullscreen) return;
        const previousViewport = this.requestViewport ?? this.lastViewport;
        this.fullscreen = next;
        this.requestEpoch += 1;
        this.requestState = REQUEST_STATE.IDLE;
        this.requestViewport = null;
        this.lastViewport = viewport(window);
        this.status.hidden = true;
        this.setExpanded(false);
        this.animatePresentation(previousViewport, this.lastViewport, next);
    }

    animatePresentation(previous, next, entering) {
        this.animation?.cancel();
        this.animation = null;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
            typeof document.body.animate !== 'function') return;
        const mobile = window.matchMedia('(pointer: coarse)').matches || next.width < 900;
        const motion = resolveFullscreenMotion(previous, next, entering, mobile);
        // Native browser chrome cannot be animated by a webpage. Animate only
        // the live document presentation after the browser confirms the change.
        // No cloning, screenshots, renderer reinitialization or persistent
        // transforms. WAAPI's finite animation releases the containing block.
        const animation = document.body.animate([
            { scale: `${motion.scaleX} ${motion.scaleY}`, clipPath: 'inset(0 round 8px)' },
            { scale: '1 1', clipPath: 'inset(0 round 0px)' },
        ], { duration: motion.duration, easing: motion.easing, fill: 'none' });
        this.animation = animation;
        animation.finished.then(() => {
            if (this.animation === animation) this.animation = null;
        }).catch(() => undefined);
    }

    dispose() {
        this.cancelRetraction();
        this.events.abort();
        this.animation?.cancel();
        this.host.remove();
    }
    // #endregion
}

// Loaded by index.html before the main scene module. No interference with
// individual video maximize or the XR session lifecycle.
if (typeof document !== 'undefined' && !document.getElementById('jamos-fullscreen-control')) {
    new JamOSFullscreenController();
}
