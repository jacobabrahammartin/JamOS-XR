import { XRGeneratedTextRuntimeAuthority } from './XRGeneratedTextRuntimeAuthority.js';
import { XRSectionalDirective3DTextCoordinator, } from './XRSectionalDirective3DTextCoordinator.js';
import { XRSectionalDirectiveAuthoredGLBPresenter, } from './XRSectionalDirectiveAuthoredGLBPresenter.js';
const VALID_SECTIONS = new Set(['home', 'about', 'projects', 'skills', 'contact', 'settings']);
/** Session-scoped JAM OS composition facade. It never owns WebXR entry or exit. */
export class XRSectionalDirective3DTextSystem {
    presenter;
    runtime;
    coordinator;
    playlistEvents;
    sessionActive = false;
    sessionRevision = 0;
    listenersInstalled = false;
    coordinatorStarted = false;
    pendingSection = null;
    pendingPresentationState = 'section-visible';
    postBootHomeEntryGateState = 'not-applicable';
    playlistOwnsSectionalText = false;
    externalPresentationSuppressionOwners = new Set();
    playlistPresentationUnsubscribe = null;
    activationRevision = 0;
    preparationError = null;
    constructor(options = {}) {
        this.presenter = new XRSectionalDirectiveAuthoredGLBPresenter(options.presenter);
        this.runtime = new XRGeneratedTextRuntimeAuthority({
            typingDelayMs: options.typingDelayMs ?? 45,
            untypingDelayMs: options.untypingDelayMs ?? 24,
        });
        this.coordinator = new XRSectionalDirective3DTextCoordinator(this.runtime, this.presenter, {
            typingDelayMs: options.typingDelayMs ?? 45,
            untypingDelayMs: options.untypingDelayMs ?? 24,
            postBootHomeRevealDelayMs: options.postBootHomeRevealDelayMs ?? 480,
            postBootHomeHoldMs: options.postBootHomeHoldMs ?? 3_000,
            onInitialHomeTypingComplete: options.onInitialHomeTypingComplete,
        });
        this.playlistEvents = options.playlistEvents ?? null;
    }
    onSectionExit = (event) => {
        if (!this.sessionActive)
            return;
        const detail = event.detail;
        const from = this.normalizeSection(this.readDetailValue(detail, 'from'));
        const to = this.normalizeSection(this.readDetailValue(detail, 'to'));
        if (!to) {
            this.coordinator.recordInvalidEvent();
            return;
        }
        this.pendingSection = to;
        this.invalidatePostBootHomeGateWhenLeavingHome(to);
        if (this.coordinatorStarted)
            this.coordinator.exitToSection(from, to);
    };
    onSectionEnter = (event) => {
        if (!this.sessionActive)
            return;
        const detail = event.detail;
        const section = this.normalizeSection(this.readDetailValue(detail, 'section') ?? this.readDetailValue(detail, 'id'));
        if (!section) {
            this.coordinator.recordInvalidEvent();
            return;
        }
        this.pendingSection = section;
        this.invalidatePostBootHomeGateWhenLeavingHome(section);
        if (this.coordinatorStarted)
            this.coordinator.confirmSectionEntry(section);
    };
    onXRSessionPhaseChange = (event) => {
        if (!this.sessionActive)
            return;
        const phase = String(this.readDetailValue(event.detail, 'phase') ?? '').trim();
        if (phase !== 'immersed')
            return;
        if (this.postBootHomeEntryGateState !== 'awaiting-immersed')
            return;
        this.postBootHomeEntryGateState = 'immersed';
        if (this.coordinatorStarted) {
            this.coordinator.confirmImmersiveEntryComplete('jamos:xr-session-phase-change:immersed');
        }
    };
    onPlaylistPresentation = (event) => {
        if (!this.sessionActive)
            return;
        switch (event.phase) {
            case 'opening':
            case 'expanded':
                this.playlistOwnsSectionalText = true;
                this.pendingPresentationState = 'invisible-untype';
                if (this.postBootHomeEntryGateState === 'awaiting-immersed') {
                    this.postBootHomeEntryGateState = 'not-applicable';
                }
                if (this.coordinatorStarted) {
                    this.coordinator.requestInvisibleUntype(`playlist:${event.phase}:${event.reason}`);
                }
                return;
            case 'closing':
            case 'collapsed':
            case 'inactive':
                // Retained/route-reset collapsed events are common during Home entry.
                // They may restore sectional text only after this playlist actually
                // hid it in the current immersive session. A temporary external
                // owner (for example the Gateway transition) may still require the
                // authored section identity to remain untyped.
                if (!this.playlistOwnsSectionalText)
                    return;
                this.playlistOwnsSectionalText = false;
                if (this.externalPresentationSuppressionOwners.size > 0) {
                    this.pendingPresentationState = 'invisible-untype';
                    return;
                }
                this.pendingPresentationState = 'section-visible';
                if (this.coordinatorStarted) {
                    this.coordinator.requestSectionVisible(`playlist:${event.phase}:${event.reason}`);
                }
                return;
        }
    };
    prepareFromExplicitXRIntent() {
        return this.presenter.prepare().catch((error) => {
            this.preparationError = error instanceof Error ? error.message : String(error);
            throw error;
        });
    }
    bindAnchor(anchor) {
        this.presenter.bindAnchor(anchor);
        this.tryActivatePreparedSession();
    }
    /**
     * Temporarily removes the authored section identity using the existing
     * character untyping authority. Ownership is event-driven; there is no
     * permanent frame work while a presentation owner is inactive.
     */
    acquirePresentationSuppression(owner, reason = 'external-presentation-suppression') {
        const ownerKey = String(owner ?? '').trim();
        if (!ownerKey || !this.sessionActive)
            return false;
        const alreadyOwned = this.externalPresentationSuppressionOwners.has(ownerKey);
        this.externalPresentationSuppressionOwners.add(ownerKey);
        this.pendingPresentationState = 'invisible-untype';
        if (this.postBootHomeEntryGateState === 'awaiting-immersed')
            this.postBootHomeEntryGateState = 'not-applicable';
        if (this.coordinatorStarted && !alreadyOwned)
            this.coordinator.requestInvisibleUntype(`${ownerKey}:${reason}`);
        return true;
    }
    /** Restores the authored section identity when no presentation owner remains. */
    releasePresentationSuppression(owner, reason = 'external-presentation-restored') {
        const ownerKey = String(owner ?? '').trim();
        if (!ownerKey)
            return false;
        const released = this.externalPresentationSuppressionOwners.delete(ownerKey);
        if (!released || !this.sessionActive)
            return released;
        if (this.externalPresentationSuppressionOwners.size > 0 || this.playlistOwnsSectionalText) {
            this.pendingPresentationState = 'invisible-untype';
            return released;
        }
        this.pendingPresentationState = 'section-visible';
        if (this.coordinatorStarted)
            this.coordinator.requestSectionVisible(`${ownerKey}:${reason}`);
        return released;
    }
    /** Transform root enrolled by XRSectionIdentityTransformController. */
    getTransformRoot() {
        return this.presenter.surfaceRoot;
    }
    beginImmersiveSession(input) {
        const initialSection = this.normalizeSection(input.initialSection);
        if (!initialSection)
            return;
        this.sessionActive = true;
        this.sessionRevision = input.sessionRevision;
        this.pendingSection = initialSection;
        this.pendingPresentationState = 'section-visible';
        this.playlistOwnsSectionalText = false;
        this.externalPresentationSuppressionOwners.clear();
        this.postBootHomeEntryGateState = initialSection === 'home' ? 'awaiting-immersed' : 'not-applicable';
        this.coordinatorStarted = false;
        this.activationRevision += 1;
        this.installListeners();
        // The authored GLB is prepared from explicit XR intent. Home deliberately
        // remains untyped until the existing session phase reports `immersed`.
        this.tryActivatePreparedSession();
        const activationRevision = this.activationRevision;
        void this.prepareFromExplicitXRIntent()
            .then(() => {
            if (activationRevision !== this.activationRevision)
                return;
            this.tryActivatePreparedSession();
        })
            .catch(() => {
            // Asset failure remains isolated from XR entry/session ownership.
        });
    }
    endImmersiveSession() {
        this.activationRevision += 1;
        this.removeListeners();
        this.sessionActive = false;
        this.pendingSection = null;
        this.pendingPresentationState = 'section-visible';
        this.playlistOwnsSectionalText = false;
        this.externalPresentationSuppressionOwners.clear();
        this.postBootHomeEntryGateState = 'not-applicable';
        if (this.coordinatorStarted)
            this.coordinator.endSession();
        else
            this.presenter.hideAll();
        this.coordinatorStarted = false;
    }
    /**
     * Visible authored sectional text only. The invisible support plane stays
     * outside playlist depth calculations so canonical Z is derived from the
     * actual 3D glyph composition.
     */
    getDepthLayerReferenceRoot() {
        return this.presenter.authoredPhraseHost;
    }
    getReport() {
        const playlistPresentationSubscription = this.playlistEvents
            ? this.playlistPresentationUnsubscribe
                ? 'installed'
                : 'session-inactive'
            : 'not-configured';
        return {
            sessionActive: this.sessionActive,
            sessionRevision: this.sessionRevision,
            listenersInstalled: this.listenersInstalled,
            pendingSection: this.pendingSection,
            pendingPresentationState: this.pendingPresentationState,
            postBootHomeEntryGateState: this.postBootHomeEntryGateState,
            playlistOwnsSectionalText: this.playlistOwnsSectionalText,
            externalPresentationSuppressionOwners: [...this.externalPresentationSuppressionOwners],
            playlistPresentationSubscription,
            preparationError: this.preparationError,
            presenter: this.presenter.getReport(),
            coordinator: this.coordinator.getReport(),
        };
    }
    tryActivatePreparedSession() {
        if (!this.sessionActive
            || this.coordinatorStarted
            || !this.presenter.isPrepared
            || !this.presenter.isAnchorBound
            || !this.pendingSection)
            return;
        const entryMode = this.postBootHomeEntryGateState === 'not-applicable' ? 'normal-section' : 'post-boot-home';
        this.coordinatorStarted = true;
        this.coordinator.beginSession(this.pendingSection, this.sessionRevision, this.pendingPresentationState, entryMode);
        if (this.postBootHomeEntryGateState === 'immersed') {
            this.coordinator.confirmImmersiveEntryComplete('prepared-after-xr-session-immersed');
        }
    }
    installListeners() {
        if (this.listenersInstalled)
            return;
        window.addEventListener('jamos:section-exit', this.onSectionExit);
        window.addEventListener('jamos:section-enter', this.onSectionEnter);
        window.addEventListener('jamos:xr-session-phase-change', this.onXRSessionPhaseChange);
        this.playlistPresentationUnsubscribe = this.playlistEvents?.on('presentation-state-changed', this.onPlaylistPresentation) ?? null;
        this.listenersInstalled = true;
    }
    removeListeners() {
        if (!this.listenersInstalled)
            return;
        window.removeEventListener('jamos:section-exit', this.onSectionExit);
        window.removeEventListener('jamos:section-enter', this.onSectionEnter);
        window.removeEventListener('jamos:xr-session-phase-change', this.onXRSessionPhaseChange);
        this.playlistPresentationUnsubscribe?.();
        this.playlistPresentationUnsubscribe = null;
        this.listenersInstalled = false;
    }
    invalidatePostBootHomeGateWhenLeavingHome(section) {
        if (section === 'home')
            return;
        if (this.postBootHomeEntryGateState === 'not-applicable')
            return;
        this.postBootHomeEntryGateState = 'not-applicable';
    }
    normalizeSection(value) {
        const normalized = String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const key = normalized === 'about-me' ? 'about' : normalized;
        return VALID_SECTIONS.has(key) ? key : null;
    }
    readDetailValue(detail, key) {
        if (!detail || typeof detail !== 'object')
            return undefined;
        return detail[key];
    }
}
