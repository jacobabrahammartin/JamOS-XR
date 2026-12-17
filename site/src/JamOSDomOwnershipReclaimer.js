const DEFAULT_BLOCKER_SELECTORS = [
    '.jamos-tutorial-root',
    '.jamos-tutorial-tooltip',
    '.jamos-section-tutorial-root',
    '.jamos-operating-instructions-overlay',
    '.jamos-system-overview-overlay',
    '[data-jamos-dom-suspended="true"]',
];
export class JamOSDomOwnershipReclaimer {
    enterCallbacks = [];
    restoreCallbacks = [];
    snapshot = null;
    registerEnterCleanup(fn) {
        this.enterCallbacks.push(fn);
        return () => this.remove(this.enterCallbacks, fn);
    }
    registerRestoreCleanup(fn) {
        this.restoreCallbacks.push(fn);
        return () => this.remove(this.restoreCallbacks, fn);
    }
    reclaimForImmersive(mode) {
        this.snapshot = { mode, suspendedAt: performance.now() };
        this.setDocumentOwnership(mode, true);
        this.scrubKnownBlockers(true);
        for (const fn of this.enterCallbacks.slice())
            this.safe(fn, mode);
    }
    restoreAfterImmersive(mode) {
        if (this.snapshot)
            this.snapshot.restoredAt = performance.now();
        this.setDocumentOwnership(mode, false);
        this.scrubKnownBlockers(false);
        for (const fn of this.restoreCallbacks.slice())
            this.safe(fn, mode);
    }
    getSnapshot() {
        return this.snapshot ? { ...this.snapshot } : null;
    }
    remove(list, fn) {
        const idx = list.indexOf(fn);
        if (idx >= 0)
            list.splice(idx, 1);
    }
    safe(fn, mode) {
        try {
            fn(mode);
        }
        catch { }
    }
    setDocumentOwnership(mode, immersive) {
        try {
            document.documentElement.dataset.jamosDomOwner = immersive ? 'immersive' : String(mode || 'web');
        }
        catch { }
        try {
            document.body.dataset.jamosDomOwner = immersive ? 'immersive' : String(mode || 'web');
        }
        catch { }
        try {
            document.body.classList.toggle('jamos-immersive-dom-suspended', immersive);
        }
        catch { }
    }
    scrubKnownBlockers(immersive) {
        for (const selector of DEFAULT_BLOCKER_SELECTORS) {
            let nodes = [];
            try {
                nodes = Array.from(document.querySelectorAll(selector));
            }
            catch { }
            for (const node of nodes) {
                try {
                    if (immersive) {
                        node.setAttribute('data-jamos-dom-reclaimer-suspended', 'true');
                        if (!node.hasAttribute('data-jamos-dom-reclaimer-prev-pointer-events')) {
                            node.setAttribute('data-jamos-dom-reclaimer-prev-pointer-events', node.style.pointerEvents || '');
                        }
                        if (!node.hasAttribute('data-jamos-dom-reclaimer-prev-display')) {
                            node.setAttribute('data-jamos-dom-reclaimer-prev-display', node.style.display || '');
                        }
                        node.setAttribute('aria-hidden', 'true');
                        node.style.pointerEvents = 'none';
                        if (node.matches('.jamos-tutorial-root, .jamos-section-tutorial-root'))
                            node.style.display = 'none';
                        try {
                            node.inert = true;
                        }
                        catch { }
                    }
                    else if (node.getAttribute('data-jamos-dom-reclaimer-suspended') === 'true') {
                        const prevPointerEvents = node.getAttribute('data-jamos-dom-reclaimer-prev-pointer-events') ?? '';
                        const prevDisplay = node.getAttribute('data-jamos-dom-reclaimer-prev-display') ?? '';
                        node.removeAttribute('data-jamos-dom-reclaimer-suspended');
                        node.removeAttribute('data-jamos-dom-reclaimer-prev-pointer-events');
                        node.removeAttribute('data-jamos-dom-reclaimer-prev-display');
                        node.removeAttribute('aria-hidden');
                        node.style.pointerEvents = prevPointerEvents;
                        node.style.display = prevDisplay;
                        try {
                            node.inert = false;
                        }
                        catch { }
                    }
                }
                catch { }
            }
        }
    }
}
export const jamOSDomOwnershipReclaimer = new JamOSDomOwnershipReclaimer();
