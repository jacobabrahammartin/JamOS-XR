/**
 * Event-driven About ascension orchestrator. It owns only the section state and
 * delegates transforms to each domain's sole transform authority.
 */
export class XRFrontStageAscensionAuthority {
    options;
    stateValue = 'lowered';
    aboutWanted = false;
    disposed = false;
    transitionCount = 0;
    duplicateEventCount = 0;
    lastRevision = -1;
    lastReason = 'constructed';
    eventTarget;
    onLifecycleEvent = (event) => {
        this.handleLifecycleDetail(event.detail);
    };
    constructor(options) {
        this.options = options;
        this.eventTarget = options.eventTarget === undefined
            ? (typeof window !== 'undefined' ? window : null)
            : options.eventTarget;
        this.eventTarget?.addEventListener('jamos:xr-section-lifecycle', this.onLifecycleEvent);
        const active = String(options.getActiveSectionKey?.() ?? '');
        if (active)
            this.setAboutWanted(active === 'about', 'constructor-active-section', true);
    }
    get state() {
        return this.stateValue;
    }
    handleLifecycleDetail(detail) {
        if (this.disposed || !detail?.descriptor)
            return false;
        if (detail.revision < this.lastRevision)
            return false;
        this.lastRevision = Math.max(this.lastRevision, detail.revision);
        const sectionKey = String(detail.descriptor.sectionKey || detail.descriptor.route || '');
        if (detail.phase === 'active') {
            return this.setAboutWanted(sectionKey === 'about', `${detail.reason}:active:${sectionKey}`);
        }
        if ((detail.phase === 'deactivating' || detail.phase === 'disposed') && sectionKey === 'about') {
            return this.setAboutWanted(false, `${detail.reason}:${detail.phase}:about`);
        }
        return false;
    }
    setAboutWanted(ascended, reason = 'set-about-wanted', immediate = false) {
        if (this.disposed)
            return false;
        const next = !!ascended;
        if (next === this.aboutWanted && !immediate) {
            this.duplicateEventCount += 1;
            return false;
        }
        this.aboutWanted = next;
        this.stateValue = next ? 'raising' : 'lowering';
        this.transitionCount += 1;
        this.lastReason = reason;
        this.options.setMediaChromeAboutAscended(next, `${reason}:media-chrome`, immediate);
        this.options.setSectionIdentityAboutAscended(next, `${reason}:section-identity`, immediate);
        this.stateValue = next ? 'raised' : 'lowered';
        return true;
    }
    dispose(reason = 'dispose') {
        if (this.disposed)
            return;
        this.setAboutWanted(false, `${reason}:lower`, true);
        this.eventTarget?.removeEventListener('jamos:xr-section-lifecycle', this.onLifecycleEvent);
        this.disposed = true;
        this.stateValue = 'disposed';
        this.lastReason = reason;
    }
    getReport() {
        return {
            authority: 'XRFrontStageAscensionAuthority',
            architecture: 'event-driven-state-only-orchestrator-no-direct-transform-writes',
            state: this.stateValue,
            aboutWanted: this.aboutWanted,
            transitionCount: this.transitionCount,
            duplicateEventCount: this.duplicateEventCount,
            lastRevision: this.lastRevision,
            lastReason: this.lastReason,
            directObjectTransformWrites: 0,
            permanentFrameLoop: false,
            delegates: ['XRMP3PlaylistElevationController', 'XRSectionIdentityTransformController'],
        };
    }
}
