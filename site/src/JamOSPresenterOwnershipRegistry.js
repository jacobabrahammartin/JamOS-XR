/**
 * Pass 49 — Presenter Ownership Registry, DOM Suspension Controller,
 * and section/shell ownership diagnostics.
 *
 * This registry is intentionally presentation-agnostic. It records which
 * presenter should be visible/input-active for a runtime mode and suspends
 * DOM presenters that must not own immersive AR/VR. Pass 49 strengthens the
 * Pass 48 registry by tracking multiple DOM elements per presenter id and by
 * adding explicit shell / section-exclusive / overlay transition metadata.
 */
const PASS48_DEFAULT_DOM_OPTIONS = {
    hideDisplay: true,
    blockPointerEvents: true,
    inert: true,
    ariaHide: true,
};
const PASS48_DOM_PRESENTER_ALLOW_MATRIX = {
    'dom-cardrail-glass-wrapper': ['web', 'xr-browser-web'],
    'dom-cardrail': ['web', 'xr-browser-web'],
    'dom-typewriter-title': ['web', 'xr-browser-web'],
    'dom-timeline-overlay': ['web', 'xr-browser-web'],
    'dom-timeline3d-group': ['web', 'xr-browser-web'],
    'dom-section-visuals-css': ['web', 'xr-browser-web'],
    'dom-skills-backdrop-css': ['web', 'xr-browser-web'],
    'dom-video-modal-system': ['web', 'xr-browser-web'],
    'dom-playlist-ui': ['web', 'xr-browser-web'],
    'dom-media-player': ['web', 'xr-browser-web'],
    'dom-back-btn': ['web', 'xr-browser-web'],
    'dom-layout-toggle': ['web', 'xr-browser-web'],
    'dom-a11y-btn': ['web', 'xr-browser-web'],
    'dom-ops-btn': ['web', 'xr-browser-web'],
    'dom-settings-overlay': ['web', 'xr-browser-web'],
    'dom-accessibility-overlay': ['web', 'xr-browser-web'],
    'dom-system-overview-overlay': ['web', 'xr-browser-web'],
    'dom-operating-instructions': ['web', 'xr-browser-web'],
    'dom-section-tutorial': ['web', 'xr-browser-web'],
    'dom-mobile-zenith-expander': ['web', 'xr-browser-web'],
    'dom-desktop-zenith-expander': ['web', 'xr-browser-web'],
    'dom-jamos-folder': ['web', 'xr-browser-web'],
    'dom-jamos-dock': ['web', 'xr-browser-web'],
    'dom-tts-orb-overlay': ['web', 'xr-browser-web'],
    'dom-cursor-system': ['web', 'xr-browser-web'],
    'dom-mouse-water-ripple': ['web', 'xr-browser-web'],
    'dom-css2d-renderer': ['web', 'xr-browser-web'],
    'dom-system-performance-monitor': ['web', 'xr-browser-web'],
    'dom-help-overlay': ['web', 'xr-browser-web'],
    'dom-ops-banner': ['web', 'xr-browser-web'],
    'asset-hidden-video-texture': ['web', 'xr-browser-web', 'xr-vr', 'xr-ar'],
    'asset-offscreen-text-canvas': ['web', 'xr-browser-web', 'xr-vr', 'xr-ar'],
    'asset-loader': ['web', 'xr-browser-web', 'xr-vr', 'xr-ar'],
    'shared-semantic-event-bridge': ['web', 'xr-browser-web', 'xr-vr', 'xr-ar'],
};
const PASS48_SECTION_OWNERSHIP = {
    home: {
        'web': 'dom-cardrail',
        'xr-browser-web': 'dom-cardrail',
        'xr-vr': 'xr-immersive-card-rail',
        'xr-ar': 'xr-immersive-card-rail',
    },
    about: {
        'web': 'dom-timeline-overlay',
        'xr-browser-web': 'dom-timeline-overlay',
        'xr-vr': 'xr-arc-spine',
        'xr-ar': 'xr-arc-spine',
    },
    projects: {
        'web': 'dom-cardrail',
        'xr-browser-web': 'dom-cardrail',
        'xr-vr': 'xr-immersive-card-rail',
        'xr-ar': 'xr-immersive-card-rail',
    },
    skills: {
        'web': 'dom-skills-backdrop',
        'xr-browser-web': 'dom-cardrail',
        'xr-vr': 'xr-immersive-card-rail',
        'xr-ar': 'xr-immersive-card-rail',
    },
    contact: {
        'web': 'dom-cardrail',
        'xr-browser-web': 'dom-cardrail',
        'xr-vr': 'xr-immersive-card-rail',
        'xr-ar': 'xr-immersive-card-rail',
    },
    settings: {
        'web': 'dom-settings-overlay',
        'xr-browser-web': 'dom-settings-overlay',
        'xr-vr': 'xr-immersive-card-rail',
        'xr-ar': 'xr-immersive-card-rail',
    },
    overlay: {},
    global: {},
};
class Pass49Logger {
    lastByKey = new Map();
    minIntervalMs = 750;
    log(tag, payload) {
        const sig = JSON.stringify(payload);
        const key = tag;
        const now = (typeof performance !== 'undefined' && typeof performance.now === 'function')
            ? performance.now()
            : Date.now();
        const prev = this.lastByKey.get(key);
        if (prev && prev.sig === sig && now - prev.t < this.minIntervalMs)
            return;
        this.lastByKey.set(key, { sig, t: now });
        try {
            console.debug(tag, payload);
        }
        catch { }
    }
}
const pass49Logger = new Pass49Logger();
export class JamOSPresenterOwnershipRegistry {
    presenters = new Map();
    suspended = new Map();
    suspendableRegistry = new Map();
    suspendableKeysByName = new Map();
    elementIds = new WeakMap();
    currentMode = 'web';
    currentRoute = 'home';
    elIdCounter = 0;
    getMode() { return this.currentMode; }
    getRoute() { return this.currentRoute; }
    registerPresenter(rec) {
        const now = this.now();
        const prev = this.presenters.get(rec.id);
        this.presenters.set(rec.id, { ...(prev ?? {}), ...rec, lastUpdatedAt: now });
    }
    updatePresenter(id, partial, reasonHint) {
        const prev = this.presenters.get(id);
        if (!prev)
            return;
        const next = { ...prev, ...partial, lastUpdatedAt: this.now() };
        if (typeof partial.visible === 'boolean' && partial.visible && reasonHint)
            next.lastActivatedReason = reasonHint;
        if (typeof partial.visible === 'boolean' && !partial.visible && reasonHint)
            next.lastSuspendedReason = reasonHint;
        if (partial.transitionState === 'active' && reasonHint)
            next.lastActivatedReason = reasonHint;
        if ((partial.transitionState === 'inactive' || partial.transitionState === 'suspended' || partial.transitionState === 'exiting') && reasonHint)
            next.lastSuspendedReason = reasonHint;
        this.presenters.set(id, next);
    }
    setPresenterTransition(id, state, reason) {
        this.updatePresenter(id, { transitionState: state }, reason);
    }
    getPresenter(id) {
        return this.presenters.get(id) ?? null;
    }
    listPresenters() {
        return Array.from(this.presenters.values());
    }
    listVisiblePresentersForSection(section) {
        return this.listPresenters().filter((p) => p.section === section && p.visible);
    }
    registerDOMSuspendable(name, el, options = {}) {
        if (!el)
            return;
        const merged = { ...PASS48_DEFAULT_DOM_OPTIONS, ...options };
        const key = this.suspendKey(name, el);
        this.suspendableRegistry.set(key, { name, key, el, options: merged });
        let keys = this.suspendableKeysByName.get(name);
        if (!keys) {
            keys = new Set();
            this.suspendableKeysByName.set(name, keys);
        }
        keys.add(key);
    }
    unregisterDOMSuspendable(name, el) {
        if (el) {
            const key = this.suspendKey(name, el);
            try {
                this.resumeDOMPresenter(name, el, 'unregister');
            }
            catch { }
            this.suspendableRegistry.delete(key);
            this.suspendableKeysByName.get(name)?.delete(key);
            return;
        }
        const keys = Array.from(this.suspendableKeysByName.get(name) ?? []);
        for (const key of keys) {
            const rec = this.suspendableRegistry.get(key);
            if (!rec)
                continue;
            try {
                this.resumeDOMPresenter(name, rec.el, 'unregister');
            }
            catch { }
            this.suspendableRegistry.delete(key);
        }
        this.suspendableKeysByName.delete(name);
    }
    applyDOMOwnershipForRuntimeMode(mode, route, reason) {
        const prevMode = this.currentMode;
        this.currentMode = mode;
        this.currentRoute = String(route || 'home');
        let suspendedCount = 0;
        let resumedCount = 0;
        let evaluatedCount = 0;
        for (const rec of Array.from(this.suspendableRegistry.values())) {
            evaluatedCount++;
            const allowed = this.isDOMPresenterAllowedInMode(rec.name, mode, this.currentRoute);
            const live = this.suspended.get(rec.key);
            if (!allowed && !live) {
                if (this.suspendDOMPresenter(rec.name, rec.el, reason, rec.options))
                    suspendedCount++;
            }
            else if (allowed && live) {
                if (this.resumeDOMPresenter(rec.name, rec.el, reason))
                    resumedCount++;
            }
        }
        const visiblePresenters = this.listPresenters()
            .filter((p) => p.visible)
            .map((p) => ({ id: p.id, section: p.section, kind: p.presenterKind ?? 'section-exclusive', modeOwner: p.modeOwner, transitionState: p.transitionState ?? 'active' }));
        const shellOwner = mode === 'xr-vr' || mode === 'xr-ar'
            ? 'shell:xr-immersive'
            : mode === 'xr-browser-web'
                ? 'shell:xr-browser-web'
                : 'shell:web';
        pass49Logger.log('[Pass48][Ownership]', {
            reason,
            prevMode,
            mode,
            route: this.currentRoute,
            evaluatedCount,
            suspendedCount,
            resumedCount,
            visiblePresenters,
        });
        pass49Logger.log('[Pass49][ShellOwnership]', {
            reason,
            prevMode,
            mode,
            route: this.currentRoute,
            shellOwner,
            domShellSuspended: mode === 'xr-vr' || mode === 'xr-ar',
            registeredDomElementCount: this.suspendableRegistry.size,
            suspendedElementCount: this.suspended.size,
        });
    }
    isDOMPresenterAllowedInMode(name, mode, _route) {
        const allow = PASS48_DOM_PRESENTER_ALLOW_MATRIX[name];
        if (!allow)
            return mode === 'web' || mode === 'xr-browser-web';
        return allow.includes(mode);
    }
    hideWebPresenterDuringImmersive(name, selectorOrRef, reason = 'hideWebPresenterDuringImmersive') {
        if (this.currentMode !== 'xr-vr' && this.currentMode !== 'xr-ar')
            return;
        const els = [];
        if (typeof selectorOrRef === 'string') {
            try {
                els.push(...Array.from(document.querySelectorAll(selectorOrRef)));
            }
            catch { }
        }
        else if (selectorOrRef instanceof HTMLElement) {
            els.push(selectorOrRef);
        }
        for (const el of els) {
            this.registerDOMSuspendable(name, el);
            this.suspendDOMPresenter(name, el, reason);
        }
    }
    suspendDOMPresenter(name, el, reason, optsOverride) {
        if (!el)
            return false;
        const key = this.suspendKey(name, el);
        if (this.suspended.has(key))
            return false;
        const baseOpts = this.suspendableRegistry.get(key)?.options ?? PASS48_DEFAULT_DOM_OPTIONS;
        const opts = { ...baseOpts, ...(optsOverride ?? {}) };
        const prevDisplay = el.style.display || '';
        const prevPointerEvents = el.style.pointerEvents || '';
        const prevAriaHidden = el.getAttribute('aria-hidden');
        const prevInert = el.inert === true;
        try {
            if (opts.hideDisplay)
                el.style.display = 'none';
            if (opts.blockPointerEvents)
                el.style.pointerEvents = 'none';
            if (opts.ariaHide)
                el.setAttribute('aria-hidden', 'true');
            if (opts.inert) {
                try {
                    el.inert = true;
                }
                catch { }
            }
            el.setAttribute('data-jamos-pass48-suspended', 'true');
            el.setAttribute('data-jamos-pass49-owner', 'dom-suspended-by-immersive');
        }
        catch { }
        this.suspended.set(key, { name, el, prevDisplay, prevPointerEvents, prevAriaHidden, prevInert, options: opts, reason, suspendedAt: this.now() });
        pass49Logger.log('[Pass48][DOMSuspension]', { action: 'suspend', name, reason, mode: this.currentMode, route: this.currentRoute });
        return true;
    }
    resumeDOMPresenter(name, el, reason) {
        if (!el)
            return false;
        const key = this.suspendKey(name, el);
        const live = this.suspended.get(key);
        if (!live)
            return false;
        try {
            if (live.options.hideDisplay)
                el.style.display = live.prevDisplay;
            if (live.options.blockPointerEvents)
                el.style.pointerEvents = live.prevPointerEvents;
            if (live.options.ariaHide) {
                if (live.prevAriaHidden === null)
                    el.removeAttribute('aria-hidden');
                else
                    el.setAttribute('aria-hidden', live.prevAriaHidden);
            }
            if (live.options.inert) {
                try {
                    el.inert = live.prevInert;
                }
                catch { }
            }
            el.removeAttribute('data-jamos-pass48-suspended');
            el.removeAttribute('data-jamos-pass49-owner');
        }
        catch { }
        this.suspended.delete(key);
        pass49Logger.log('[Pass48][DOMSuspension]', { action: 'resume', name, reason, mode: this.currentMode, route: this.currentRoute });
        return true;
    }
    runDuplicatePresenterDiagnostics(reason) {
        const section = this.currentRoute;
        const owners = this.listVisiblePresentersForSection(section);
        if (owners.length <= 1)
            return;
        const expected = PASS48_SECTION_OWNERSHIP[section]?.[this.currentMode] ?? null;
        const payload = {
            reason,
            mode: this.currentMode,
            section,
            expectedOwner: expected,
            visiblePresenters: owners.map((p) => ({
                id: p.id,
                kind: p.presenterKind ?? 'section-exclusive',
                visible: p.visible,
                inputActive: p.inputActive,
                modeOwner: p.modeOwner,
                transitionState: p.transitionState ?? 'active',
                lastActivatedReason: p.lastActivatedReason,
            })),
        };
        pass49Logger.log('[Pass48][DuplicatePresenter]', payload);
        pass49Logger.log('[Pass49][DuplicateActivePresenter]', payload);
    }
    logRouteActivation(reason, info) {
        pass49Logger.log('[Pass48][RouteActivation]', { reason, mode: this.currentMode, route: this.currentRoute, ...info });
        pass49Logger.log('[Pass49][RouteCleanup]', { reason, mode: this.currentMode, route: this.currentRoute, ...info });
    }
    logAboutOwnership(reason, info) {
        pass49Logger.log('[Pass48][AboutOwnership]', { reason, mode: this.currentMode, route: this.currentRoute, ...info });
        pass49Logger.log('[Pass49][AboutExit]', { reason, mode: this.currentMode, route: this.currentRoute, ...info });
    }
    logPass49(tag, info) {
        pass49Logger.log(`[Pass49][${tag}]`, { mode: this.currentMode, route: this.currentRoute, ...info });
    }
    getDOMDiagnostics() {
        const countsByName = {};
        for (const rec of this.suspendableRegistry.values())
            countsByName[rec.name] = (countsByName[rec.name] ?? 0) + 1;
        return {
            mode: this.currentMode,
            route: this.currentRoute,
            registeredDomElementCount: this.suspendableRegistry.size,
            suspendedElementCount: this.suspended.size,
            countsByName,
            suspended: Array.from(this.suspended.values()).map((x) => ({ name: x.name, reason: x.reason })),
        };
    }
    suspendKey(name, el) {
        let elId = this.elementIds.get(el);
        if (!elId) {
            const attr = el.getAttribute('data-jamos-pass49-elid') || el.getAttribute('data-jamos-pass48-elid');
            elId = attr || 'el_' + (++this.elIdCounter);
            this.elementIds.set(el, elId);
            try {
                el.setAttribute('data-jamos-pass49-elid', elId);
            }
            catch { }
        }
        return name + '::' + elId;
    }
    now() {
        try {
            return performance.now();
        }
        catch {
            return Date.now();
        }
    }
}
export const jamOSPresenterOwnership = new JamOSPresenterOwnershipRegistry();
