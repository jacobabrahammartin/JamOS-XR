/**
 * XR-only literal copy. It intentionally duplicates the information shown by
 * the Web Projects black-box previews without importing Web data or Web typing.
 * The black box remains description-only; card titles are not duplicated here.
 */
export const XR_BLACK_BOX_PROJECTS_TEXT_BY_PROJECT = Object.freeze({
    'projects-0-general-project-showreel': 'A fast-cut compilation of recent XR, graphics, and UX work. Captures interaction feel, motion systems, and neon UI polish.',
    'projects-1-arturnia': 'XR vignette exploring touch-based shader painting with dynamic color grading and haptics.',
    'projects-2-cube-vortex-experiments': 'GPU-driven instancing with time-warped fields, volumetric trails, and scene-linked audio reactivity.',
    'projects-3-j-a-m-os-xr': 'Concept XR shell — window manager, radial menus, and neon panels with hover-magnify grid.',
    'projects-4-m-r-roboto': 'Inverse-kinematics robot arm controls with multi-target spline paths and live safety envelopes.',
    'projects-5-ftpxr': 'Full-touchpoint XR locomotion & interaction sandbox: precision grabbing, one-hand & two-hand affordances, and comfort-first movement.',
    'projects-6-comptia-xr': 'Instructional XR modules aligned to CompTIA content: spatial quizzing, guided assembly, and skill validation with analytics.',
    'projects-7-anti-gravity-bowling': 'Physics toy meets XR: magnet lanes, zero-G gutters, and adaptive audio that reacts to velocity fields and impacts.',
    'projects-8-laser-eyes-xr': 'Eye-driven targeting & beam synthesis with safety gating; includes UX for dwell timing and visual feedback on gaze confidence.',
    'projects-9-more': 'Additional case studies and prototypes coming soon.',
});
export class XRBlackBoxProjects3DTextCoordinator {
    runtime;
    presenter;
    current = null;
    prepared = null;
    contentRevision = 0;
    folderOpen = false;
    transferPending = false;
    preparationRevision = 0;
    latestFolderRevision = 0;
    lastPreparationError = null;
    constructor(runtime, presenter) {
        this.runtime = runtime;
        this.presenter = presenter;
    }
    async acceptSettledProject(input) {
        this.current = input;
        this.prepared = null;
        this.transferPending = false;
        this.lastPreparationError = null;
        this.presenter.bindSurface(input.surfaceBinding);
        const text = String(input.text ?? '').trim() || XR_BLACK_BOX_PROJECTS_TEXT_BY_PROJECT[input.projectId];
        if (!text) {
            this.runtime.untypeToIdle('blackbox-missing-project-copy');
            this.lastPreparationError = `Missing XR black-box copy for ${input.projectId}`;
            return null;
        }
        const prepareRevision = ++this.preparationRevision;
        try {
            const presentation = await this.presenter.preparePresentation({
                projectId: input.projectId,
                cardIndex: input.cardIndex,
                contentRevision: ++this.contentRevision,
                text,
            });
            if (prepareRevision !== this.preparationRevision
                || this.current?.compositionRevision !== input.compositionRevision
                || this.current?.projectId !== input.projectId)
                return null;
            this.prepared = presentation;
            if (!this.folderOpen && !this.transferPending)
                this.runtime.transitionTo(presentation);
            return this.presenter.getPreparedWorldCapHeight(input.projectId);
        }
        catch (error) {
            if (prepareRevision !== this.preparationRevision)
                return null;
            this.lastPreparationError = error instanceof Error ? error.message : String(error);
            this.runtime.untypeToIdle('blackbox-preparation-failed');
            return null;
        }
    }
    onFolderOpening(folderRevision) {
        if (folderRevision < this.latestFolderRevision)
            return;
        this.latestFolderRevision = folderRevision;
        this.folderOpen = true;
        this.runtime.untypeToIdle('folder-open-requested');
    }
    onFolderClosed(folderRevision) {
        if (folderRevision < this.latestFolderRevision)
            return;
        this.latestFolderRevision = folderRevision;
        this.folderOpen = false;
        if (!this.current || !this.prepared || this.transferPending)
            return;
        this.runtime.transitionTo(this.prepared);
    }
    onSpotlightTransferStarted(transferRevision) {
        void transferRevision;
        this.transferPending = true;
        this.preparationRevision += 1;
        this.runtime.untypeToIdle('projects-spotlight-transfer-started');
    }
    clear(reason) {
        this.preparationRevision += 1;
        this.current = null;
        this.prepared = null;
        this.folderOpen = false;
        this.transferPending = false;
        this.latestFolderRevision = 0;
        this.lastPreparationError = null;
        this.runtime.clearImmediate();
        this.presenter.clearImmediate();
        void reason;
    }
    getReport() {
        return {
            currentProjectId: this.current?.projectId ?? null,
            currentCardIndex: this.current?.cardIndex ?? null,
            contentRevision: this.contentRevision,
            folderOpen: this.folderOpen,
            transferPending: this.transferPending,
            prepared: !!this.prepared,
            latestFolderRevision: this.latestFolderRevision,
            lastPreparationError: this.lastPreparationError,
            copyEntryCount: Object.keys(XR_BLACK_BOX_PROJECTS_TEXT_BY_PROJECT).length,
            runtime: this.runtime.getReport(),
            presenter: this.presenter.getReport(),
        };
    }
}
