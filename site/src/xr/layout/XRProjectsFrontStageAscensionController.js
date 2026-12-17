const MEDIA_CHROME_MAX_POSE = Object.freeze({
    default: 'regular-projects',
    maximized: 'playlist-ready',
});
const PLAYLIST_COMPONENT_MAX_POSE = Object.freeze({
    default: 'regular-projects',
    maximized: 'maximized-clearance',
});
const SECTION_IDENTITY_MAX_POSE = Object.freeze({
    default: 'regular-projects',
    maximized: 'maximized',
});
const normalizeSectionKey = (value) => String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '')
    .replace(/[_\s]+/g, '-');
const isProjectsSectionFamily = (value) => {
    const key = normalizeSectionKey(value);
    return key === 'projects'
        || key.startsWith('projects/')
        || key.startsWith('projects-subsection-');
};
/**
 * Projects-only front-stage ascension state machine.
 *
 * It delegates all transforms to the existing Media Chrome and section-identity
 * authorities. Spotlight maximize is a second semantic pose channel: Media
 * Chrome reuses the existing playlist-ready diagonal/pitch, while only the
 * sectional typing target receives the matching additional vertical rise.
 */
export class XRProjectsFrontStageAscensionController {
    options;
    stateValue = 'lowered';
    projectsWanted = false;
    spotlightScalePose = 'default';
    appliedSpotlightScalePose = 'default';
    disposed = false;
    transitionCount = 0;
    duplicateEventCount = 0;
    lastRevision = -1;
    lastScaleRevision = -1;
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
        const active = normalizeSectionKey(options.getActiveSectionKey?.());
        if (active)
            this.setProjectsWanted(isProjectsSectionFamily(active), 'constructor-active-section', true);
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
        const sectionKey = normalizeSectionKey(detail.descriptor.sectionKey);
        if (detail.phase === 'active') {
            return this.setProjectsWanted(isProjectsSectionFamily(sectionKey), `${detail.reason}:active:${sectionKey}`);
        }
        if ((detail.phase === 'deactivating' || detail.phase === 'disposed') && isProjectsSectionFamily(sectionKey)) {
            return this.setProjectsWanted(false, `${detail.reason}:${detail.phase}:projects`);
        }
        return false;
    }
    /** Accepts the rail's existing immutable maximize/default snapshots. */
    acceptSpotlightScaleSnapshot(snapshot) {
        if (this.disposed)
            return false;
        if (snapshot.revision < this.lastScaleRevision)
            return false;
        this.lastScaleRevision = Math.max(this.lastScaleRevision, snapshot.revision);
        const routePose = isProjectsSectionFamily(snapshot.routeKey)
            && snapshot.mode === 'maximized'
            ? 'maximized'
            : 'default';
        const changed = routePose !== this.spotlightScalePose;
        this.spotlightScalePose = routePose;
        const immediate = !snapshot.animationActive
            && (snapshot.stage === 'context-synced' || snapshot.stage === 'retained');
        const applied = this.reconcileSpotlightScalePose(`${snapshot.reason}:projects-spotlight-scale:${snapshot.stage}`, immediate);
        if (!changed && !applied)
            this.duplicateEventCount += 1;
        return changed || applied;
    }
    setProjectsWanted(raised, reason = 'set-projects-wanted', immediate = false) {
        if (this.disposed)
            return false;
        const next = !!raised;
        if (!next) {
            this.options.requestPlaylistProjectsRouteExitReset?.(`${reason}:playlist-route-exit-reset`, immediate);
        }
        if (next === this.projectsWanted && !immediate) {
            this.duplicateEventCount += 1;
            return false;
        }
        this.projectsWanted = next;
        this.stateValue = next ? 'raising' : 'lowering';
        this.transitionCount += 1;
        this.lastReason = reason;
        this.options.setMediaChromeProjectsEntryLiftWanted(next, `${reason}:media-chrome`, immediate);
        this.options.setSectionIdentityProjectsEntryLiftWanted(next, `${reason}:section-identity`, immediate);
        this.reconcileSpotlightScalePose(`${reason}:spotlight-max-pose`, immediate);
        this.stateValue = next ? 'raised' : 'lowered';
        return true;
    }
    dispose(reason = 'dispose') {
        if (this.disposed)
            return;
        this.spotlightScalePose = 'default';
        this.setProjectsWanted(false, `${reason}:lower`, true);
        this.eventTarget?.removeEventListener('jamos:xr-section-lifecycle', this.onLifecycleEvent);
        this.disposed = true;
        this.stateValue = 'disposed';
        this.lastReason = reason;
    }
    getReport() {
        return {
            authority: 'XRProjectsFrontStageAscensionController',
            architecture: 'projects-only-event-driven-state-machine-no-direct-transform-writes',
            state: this.stateValue,
            projectsWanted: this.projectsWanted,
            spotlightScalePose: this.spotlightScalePose,
            appliedSpotlightScalePose: this.appliedSpotlightScalePose,
            mediaChromeMaxPose: MEDIA_CHROME_MAX_POSE[this.appliedSpotlightScalePose],
            sectionIdentityMaxPose: SECTION_IDENTITY_MAX_POSE[this.appliedSpotlightScalePose],
            playlistComponentMaxPose: PLAYLIST_COMPONENT_MAX_POSE[this.appliedSpotlightScalePose],
            maxPosePolicy: 'projects-maximized-reuses-existing-playlist-ready-media-chrome-pose-and-section-typing-only-rise',
            exactSectionPredicate: "projects route family: projects | projects/* | projects-subsection-*",
            aboutStateShared: false,
            aboutRoutePredicateRead: false,
            transitionCount: this.transitionCount,
            duplicateEventCount: this.duplicateEventCount,
            lastRevision: this.lastRevision,
            lastScaleRevision: this.lastScaleRevision,
            lastReason: this.lastReason,
            directObjectTransformWrites: 0,
            permanentFrameLoop: false,
            delegates: ['XRMP3PlaylistElevationController', 'XRSectionIdentityTransformController', 'XRSpatialPlaylistUIRuntime'],
        };
    }
    reconcileSpotlightScalePose(reason, immediate = false) {
        const effectivePose = this.projectsWanted
            ? this.spotlightScalePose
            : 'default';
        if (effectivePose === this.appliedSpotlightScalePose && !immediate)
            return false;
        this.appliedSpotlightScalePose = effectivePose;
        this.options.setMediaChromeProjectsMaxPose?.(MEDIA_CHROME_MAX_POSE[effectivePose], `${reason}:media-chrome`, immediate);
        this.options.setSectionIdentityProjectsMaxPose?.(SECTION_IDENTITY_MAX_POSE[effectivePose], `${reason}:section-typing`, immediate);
        // Media Chrome is deliberately reconciled first so its event-time handler
        // destination bounds are available to the playlist component clearance pass.
        this.options.setPlaylistComponentProjectsStagePose?.(PLAYLIST_COMPONENT_MAX_POSE[effectivePose], `${reason}:playlist-component`, immediate);
        this.transitionCount += 1;
        this.lastReason = reason;
        return true;
    }
}
