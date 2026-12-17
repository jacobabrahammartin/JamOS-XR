export class XRSystemGateRegistry {
    handles = new Map();
    focusedBeforeXR = new WeakMap();
    incidentSink = null;
    lastSuppressedBucket = null;
    currentMode = null;
    lastEnableSource = null;
    lastDisableSource = null;
    lastSetModeSource = null;
    enableSerial = 0;
    disableSerial = 0;
    setModeSerial = 0;
    currentGeneration = 0;
    setIncidentSink(sink) {
        this.incidentSink = sink ?? null;
    }
    register(handle) {
        this.handles.set(handle.id, handle);
        this.currentGeneration += 1;
        return () => {
            if (this.handles.delete(handle.id))
                this.currentGeneration += 1;
        };
    }
    registerDomRoot(id, el) {
        if (!el)
            return () => { };
        const snap = this.captureStyleSnapshot(el);
        return this.register({
            id,
            disableForXR: () => this.suspendElementForXR(el, snap),
            enableForWeb: () => this.restoreElementForWeb(el, snap),
        });
    }
    registerDomQuery(id, selector) {
        const snaps = new WeakMap();
        const getNodes = () => Array.from(document.querySelectorAll(selector));
        return this.register({
            id,
            disableForXR: () => {
                for (const el of getNodes()) {
                    if (!snaps.has(el))
                        snaps.set(el, this.captureStyleSnapshot(el));
                    this.suspendElementForXR(el, snaps.get(el));
                }
            },
            enableForWeb: () => {
                for (const el of getNodes()) {
                    const snap = snaps.get(el);
                    if (!snap)
                        continue;
                    this.restoreElementForWeb(el, snap);
                }
            },
        });
    }
    registerCallback(id, disableForXR, enableForWeb) {
        return this.register({ id, disableForXR, enableForWeb });
    }
    setMode(mode, source = 'setMode') {
        const nextBucket = mode === 'xr-vr' || mode === 'xr-ar' ? 'xr' : 'web';
        this.currentMode = mode;
        this.lastSetModeSource = source;
        this.setModeSerial += 1;
        if (this.lastSuppressedBucket === nextBucket)
            return;
        if (nextBucket === 'xr')
            this.disableAllForXR(source + ':setMode');
        else
            this.enableAllForWeb(source + ':setMode');
    }
    disableAllForXR(source = 'disableAllForXR') {
        this.lastDisableSource = source;
        if (this.lastSuppressedBucket === 'xr')
            return;
        this.lastSuppressedBucket = 'xr';
        this.disableSerial += 1;
        this.currentGeneration += 1;
        for (const handle of this.handles.values()) {
            try {
                handle.disableForXR();
            }
            catch (error) {
                console.error(`[XRSystemGateRegistry] disable failed: ${handle.id}`, error);
                this.emitIncident({
                    severity: 'error',
                    category: 'app-reported',
                    message: `XR system gate disable failed: ${handle.id}`,
                    error,
                    raw: { phase: 'disableForXR', handleId: handle.id, source },
                });
            }
        }
    }
    enableAllForWeb(source = 'enableAllForWeb') {
        this.lastEnableSource = source;
        if (this.lastSuppressedBucket === 'web')
            return;
        this.lastSuppressedBucket = 'web';
        this.enableSerial += 1;
        this.currentGeneration += 1;
        for (const handle of this.handles.values()) {
            try {
                handle.enableForWeb();
            }
            catch (error) {
                console.error(`[XRSystemGateRegistry] enable failed: ${handle.id}`, error);
                this.emitIncident({
                    severity: 'error',
                    category: 'app-reported',
                    message: `XR system gate enable failed: ${handle.id}`,
                    error,
                    raw: { phase: 'enableForWeb', handleId: handle.id, source },
                });
            }
        }
    }
    getDiagnosticsSnapshot() {
        const ids = Array.from(this.handles.keys()).sort();
        const staleHandlesDetected = ids.filter((id) => !id || id.trim() !== id);
        const registeredHandleCount = ids.length;
        const currentBucket = this.lastSuppressedBucket;
        return {
            currentMode: this.currentMode,
            currentBucket,
            registeredHandleCount,
            registeredHandleIds: ids,
            enabledHandleCount: currentBucket === 'web' ? registeredHandleCount : 0,
            disabledHandleCount: currentBucket === 'xr' ? registeredHandleCount : 0,
            lastEnableSource: this.lastEnableSource,
            lastDisableSource: this.lastDisableSource,
            lastSetModeSource: this.lastSetModeSource,
            enableSerial: this.enableSerial,
            disableSerial: this.disableSerial,
            setModeSerial: this.setModeSerial,
            currentGeneration: this.currentGeneration,
            expectedState: currentBucket === 'web' ? 'web-enabled' : currentBucket === 'xr' ? 'xr-disabled' : 'unknown',
            staleHandlesDetected,
        };
    }
    emitIncident(incident) {
        try {
            this.incidentSink?.(incident);
        }
        catch { }
    }
    captureStyleSnapshot(el) {
        return {
            display: el.style.display,
            pointerEvents: el.style.pointerEvents,
            visibility: el.style.visibility,
            opacity: el.style.opacity,
            ariaHidden: el.getAttribute("aria-hidden"),
            tabIndexAttr: el.getAttribute("tabindex"),
            inert: !!el.inert,
            domSuspendedAttr: el.getAttribute('data-jamos-dom-suspended'),
        };
    }
    suspendElementForXR(el, _snap) {
        // Intentionally redundant: display:none alone removes the element from
        // layout, the a11y tree, and the tab order. We *also* set inert,
        // aria-hidden, tabindex=-1, pointer-events:none, visibility:hidden, and
        // opacity:0 because (a) some XR adapters partially un-suspend roots
        // (e.g. keeping display: block while hiding visually) and (b) restoring
        // a11y/focus state from a single snapshot is cleaner if every axis was
        // explicitly set. Do not "simplify" this without auditing every caller of
        // registerDomRoot/registerDomQuery for partial-suspension expectations.
        const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        if (active && el.contains(active)) {
            this.focusedBeforeXR.set(el, active);
            try {
                active.blur();
            }
            catch { }
        }
        const isDomShellNode = el.dataset.jamosDomOnly === 'true';
        el.style.pointerEvents = 'none';
        el.setAttribute('aria-hidden', 'true');
        el.setAttribute('tabindex', '-1');
        el.setAttribute('data-jamos-dom-suspended', 'true');
        try {
            el.inert = true;
        }
        catch { }
        if (isDomShellNode)
            return;
        el.style.display = 'none';
        el.style.visibility = 'hidden';
        el.style.opacity = '0';
    }
    restoreElementForWeb(el, snap) {
        el.style.display = snap.display;
        el.style.pointerEvents = snap.pointerEvents;
        el.style.visibility = snap.visibility;
        el.style.opacity = snap.opacity;
        if (snap.ariaHidden == null)
            el.removeAttribute('aria-hidden');
        else
            el.setAttribute('aria-hidden', snap.ariaHidden);
        if (snap.tabIndexAttr == null)
            el.removeAttribute('tabindex');
        else
            el.setAttribute('tabindex', snap.tabIndexAttr);
        if (snap.domSuspendedAttr == null)
            el.removeAttribute('data-jamos-dom-suspended');
        else
            el.setAttribute('data-jamos-dom-suspended', snap.domSuspendedAttr);
        try {
            el.inert = snap.inert;
        }
        catch { }
        const priorFocus = this.focusedBeforeXR.get(el) ?? null;
        if (priorFocus && el.contains(priorFocus)) {
            try {
                priorFocus.focus({ preventScroll: true });
            }
            catch { }
        }
        this.focusedBeforeXR.delete(el);
    }
}
