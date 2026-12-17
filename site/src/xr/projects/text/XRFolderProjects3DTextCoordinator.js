/**
 * XR-only literal folder copy. Header, body, and footer are separate authored
 * regions so long-form body copy can never shrink the header or footer glyphs.
 */
export const XR_FOLDER_PROJECTS_COPY_BY_PROJECT = Object.freeze({
    'projects-0-general-project-showreel': {
        header: ['Project Showreel'],
        body: [
            'A fast-paced visual compilation demonstrating core competencies in XR development.',
            '- Advanced Unity Shader Graph implementations including volumetric lighting and holographic projection effects.',
            '- Cross-platform spatial UI systems scaling from mobile AR (iOS/Android) to high-end VR (Quest 3/Vision Pro).',
            '- Performance-critical optimization techniques: occlusion culling, texture atlasing, and batching strategies.',
        ],
        footerLink: 'View Full Breakdown',
    },
    'projects-1-arturnia': {
        header: ['Arturnia', 'Retro UI / Game'],
        body: [
            'A stylized retro-futuristic flight simulator blending 80s wireframe aesthetics with modern physics.',
            '- Engineered a custom CRT emulation pipeline with chromatic aberration, scanline jitter, and phosphor persistence.',
            '- Developed a diegetic cockpit UI system where all instrumentation exists as physical 3D objects in the scene.',
            '- Implemented a custom vector-based font rendering engine to ensure text remains crisp at any viewing angle.',
        ],
        footerLink: 'Source Code',
    },
    'projects-2-cube-vortex-experiments': {
        header: ['Cube Vortex', 'VFX Experiment'],
        body: [
            'A massive-scale particle simulation pushing the boundaries of WebGL and WebXR performance.',
            '- Simulates 50,000+ physics-reactive cubes utilizing GPU hardware instancing and compute shaders for position updates.',
            '- Features complex velocity field calculations that react to user hand-tracking data with sub-millisecond latency.',
            '- Optimized with dynamic frustum culling and Level of Detail (LOD) systems to maintain stable 90Hz on mobile chipsets.',
        ],
        footerLink: 'Live Demo',
    },
    'projects-3-j-a-m-os-xr': {
        header: ['J.A.M. OS XR', 'Operating System'],
        body: [
            'The architectural foundation for a next-generation spatial computing workspace.',
            '- Features a robust window management system supporting 6DoF spatial anchoring and fluid window resizing.',
            "- Implements an intelligent multi-tasking layout engine that procedurally adapts content to the user's physical environment.",
            '- Utilizes a custom gesture recognition neural network for intuitive "Minority Report" style air-gesture controls.',
        ],
        footerLink: 'Documentation',
    },
    'projects-4-m-r-roboto': {
        header: ['M.R. Roboto', 'AI Companion'],
        body: [
            'An LLM-powered dashboard assistant providing contextual help and companionship.',
            '- Features context-aware voice command recognition for hands-free system control and query resolution.',
            "- Performs real-time sentiment analysis on user input to adjust the avatar's facial expressions and tone dynamically.",
            '- Integrated directly into the OS shell for seamless access to system documentation, scheduling, and tools.',
        ],
    },
    'projects-5-ftpxr': {
        header: ['FTPXR', 'Network Tool'],
        body: [
            'A spatial file transfer client that transforms data management into a tactile experience.',
            '- Visualizes remote server directories as interactive, physical floating filing cabinets in 3D space.',
            '- Supports intuitive drag-and-drop file management between local and remote systems using hand tracking.',
            '- Implements secure SSH tunneling and SFTP protocols for encrypted, enterprise-grade data transfer within VR.',
        ],
    },
    'projects-6-comptia-xr': {
        header: ['CompTIA XR', 'Certification'],
        body: [
            'An interactive immersive learning module designed for IT certification training.',
            '- Visualizes complex network topologies and signal flows in 3D space to aid in conceptual understanding.',
            '- Simulates PC hardware assembly with physics-based component slotting, validation, and error reporting.',
            '- Provides real-time quiz feedback and detailed progress tracking via a spatial learning management system (LMS).',
        ],
    },
    'projects-7-anti-gravity-bowling': {
        header: ['Anti-Gravity Bowling', 'VR Physics'],
        body: [
            'A non-Euclidean physics playground that reimagines classic arcade mechanics.',
            '- Features dynamic gravity wells and black holes that warp ball trajectories in real-time based on player input.',
            '- Built upon a custom deterministic physics solver tailored for orbital mechanics and elastic collision stability.',
            '- Includes robust networked multiplayer support via Photon PUN2 for synchronized, chaotic competitive play.',
        ],
    },
    'projects-8-laser-eyes-xr': {
        header: ['Laser Eyes XR', 'AR Prototype'],
        body: [
            'An Augmented Reality combat prototype focusing on high-precision gaze interaction.',
            '- Integrates eye-tracking raycasts to trigger interactions and targeting systems with millisecond accuracy.',
            '- Features real-time mesh destruction and particle collision systems overlaid seamlessly onto the real world.',
            '- Utilizes the Depth API for real-time occlusion, allowing virtual lasers to hide behind physical furniture.',
        ],
    },
});
// Compatibility export for inherited PASS69.162/163 checks. The runtime uses the
// structured copy above; this projection is not used for fitting.
export const XR_FOLDER_PROJECTS_TEXT_BY_PROJECT = Object.freeze(Object.fromEntries(Object.entries(XR_FOLDER_PROJECTS_COPY_BY_PROJECT).map(([projectId, copy]) => [
    projectId,
    [...copy.header, '', ...copy.body, ...(copy.footerLink ? ['', copy.footerLink] : [])].join('\n'),
])));
export class XRFolderProjects3DTextCoordinator {
    runtime;
    presenter;
    current = null;
    prepared = null;
    contentRevision = 0;
    folderOpen = false;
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
        this.lastPreparationError = null;
        const prepareRevision = ++this.preparationRevision;
        try {
            this.presenter.bindSurface(input.surfaceBinding);
            const copy = input.copy ?? XR_FOLDER_PROJECTS_COPY_BY_PROJECT[input.projectId];
            if (!copy) {
                this.runtime.untypeToIdle('folder-project-has-no-copy');
                return;
            }
            const presentation = await this.presenter.preparePresentation({
                projectId: input.projectId,
                cardIndex: input.cardIndex,
                contentRevision: ++this.contentRevision,
                copy,
                referenceWorldCapHeight: input.referenceWorldCapHeight,
            });
            if (prepareRevision !== this.preparationRevision
                || this.current?.compositionRevision !== input.compositionRevision
                || this.current?.projectId !== input.projectId)
                return;
            this.prepared = presentation;
            if (this.folderOpen)
                this.runtime.transitionTo(presentation);
        }
        catch (error) {
            if (prepareRevision !== this.preparationRevision)
                return;
            this.lastPreparationError = error instanceof Error ? error.message : String(error);
            this.runtime.untypeToIdle('folder-preparation-failed');
        }
    }
    onFolderOpened(folderRevision) {
        if (folderRevision < this.latestFolderRevision)
            return;
        this.latestFolderRevision = folderRevision;
        this.folderOpen = true;
        if (this.prepared)
            this.runtime.transitionTo(this.prepared);
    }
    onFolderClosing(folderRevision) {
        if (folderRevision < this.latestFolderRevision)
            return;
        this.latestFolderRevision = folderRevision;
        this.folderOpen = false;
        this.presenter.resetBodyPaging('folder-close-requested');
        this.runtime.clearImmediate();
    }
    onSpotlightTransferStarted(transferRevision) {
        void transferRevision;
        this.folderOpen = false;
        this.preparationRevision += 1;
        this.presenter.resetBodyPaging('projects-spotlight-transfer-started');
        this.runtime.clearImmediate();
    }
    requestBodyPageStep(direction) {
        if (!this.folderOpen)
            return false;
        return this.presenter.requestBodyPageStep(direction);
    }
    update(deltaSeconds) {
        return this.presenter.update(deltaSeconds);
    }
    hasActiveFrameWork() {
        return this.presenter.hasActiveFrameWork();
    }
    clear(reason) {
        this.preparationRevision += 1;
        this.current = null;
        this.prepared = null;
        this.folderOpen = false;
        this.latestFolderRevision = 0;
        this.lastPreparationError = null;
        this.runtime.clearImmediate();
        this.presenter.resetBodyPaging(reason);
        this.presenter.clearImmediate();
    }
    getReport() {
        return {
            currentProjectId: this.current?.projectId ?? null,
            currentCardIndex: this.current?.cardIndex ?? null,
            contentRevision: this.contentRevision,
            folderOpen: this.folderOpen,
            prepared: !!this.prepared,
            latestFolderRevision: this.latestFolderRevision,
            lastPreparationError: this.lastPreparationError,
            copyEntryCount: Object.keys(XR_FOLDER_PROJECTS_COPY_BY_PROJECT).length,
            activeFrameWork: this.hasActiveFrameWork(),
            runtime: this.runtime.getReport(),
            presenter: this.presenter.getReport(),
        };
    }
}
