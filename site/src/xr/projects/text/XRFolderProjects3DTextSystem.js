import { XRGeneratedTextRuntimeAuthority } from '../../text/XRGeneratedTextRuntimeAuthority.js';
import { XRFolderProjectsGeneratedTextPresenter } from './XRFolderProjectsGeneratedTextPresenter.js';
import { XRFolderProjects3DTextCoordinator } from './XRFolderProjects3DTextCoordinator.js';
export class XRFolderProjects3DTextSystem {
    runtime = new XRGeneratedTextRuntimeAuthority({ typingDelayMs: 12, untypingDelayMs: 3 });
    presenter;
    coordinator;
    sessionActive = false;
    sessionRevision = 0;
    constructor(glyphCache, options = {}) {
        this.presenter = new XRFolderProjectsGeneratedTextPresenter(glyphCache, options);
        this.coordinator = new XRFolderProjects3DTextCoordinator(this.runtime, this.presenter);
    }
    beginSession(sessionRevision) {
        if (this.sessionActive && this.sessionRevision === sessionRevision)
            return;
        this.sessionActive = true;
        this.sessionRevision = sessionRevision;
        this.runtime.beginSession(sessionRevision);
    }
    bindSettledProject(input) {
        if (!this.sessionActive)
            this.beginSession(Math.max(1, input.compositionRevision));
        void this.coordinator.acceptSettledProject(input).catch(() => {
            // Folder generated text is optional presentation work. A local surface or
            // glyph failure must never escape into the settled-card accessory lifecycle.
        });
    }
    notifyFolderOpened(revision) { this.coordinator.onFolderOpened(revision); }
    notifyFolderClosing(revision) { this.coordinator.onFolderClosing(revision); }
    notifySpotlightTransferStarted(revision) { this.coordinator.onSpotlightTransferStarted(revision); }
    requestBodyPageStep(direction) { return this.coordinator.requestBodyPageStep(direction); }
    update(deltaSeconds) { return this.coordinator.update(deltaSeconds); }
    hasActiveFrameWork() { return this.coordinator.hasActiveFrameWork(); }
    clear(reason) { this.coordinator.clear(reason); }
    endSession(reason) {
        this.coordinator.clear(reason);
        this.runtime.endSession();
        this.presenter.unbind();
        this.sessionActive = false;
        this.sessionRevision += 1;
    }
    dispose() { this.endSession('dispose'); this.presenter.dispose(); }
    getReport() { return { sessionActive: this.sessionActive, sessionRevision: this.sessionRevision, coordinator: this.coordinator.getReport() }; }
}
