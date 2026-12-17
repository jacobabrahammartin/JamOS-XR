import { XRGeneratedTextRuntimeAuthority } from '../../text/XRGeneratedTextRuntimeAuthority.js';
import { XRBlackBoxProjectsGeneratedTextPresenter } from './XRBlackBoxProjectsGeneratedTextPresenter.js';
import { XRBlackBoxProjects3DTextCoordinator } from './XRBlackBoxProjects3DTextCoordinator.js';
export class XRBlackBoxProjects3DTextSystem {
    runtime = new XRGeneratedTextRuntimeAuthority({ typingDelayMs: 18, untypingDelayMs: 9 });
    presenter;
    coordinator;
    sessionActive = false;
    sessionRevision = 0;
    constructor(glyphCache) {
        this.presenter = new XRBlackBoxProjectsGeneratedTextPresenter(glyphCache);
        this.coordinator = new XRBlackBoxProjects3DTextCoordinator(this.runtime, this.presenter);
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
            this.beginSession(Math.max(1, input.spotlightRevision));
        return this.coordinator.acceptSettledProject(input);
    }
    notifyFolderOpening(revision) { this.coordinator.onFolderOpening(revision); }
    notifyFolderClosed(revision) { this.coordinator.onFolderClosed(revision); }
    notifySpotlightTransferStarted(revision) { this.coordinator.onSpotlightTransferStarted(revision); }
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
