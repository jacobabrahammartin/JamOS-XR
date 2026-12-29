import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { XRExperienceModeSessionAuthority } from '../site/src/xr/XRExperienceModeSessionAuthority.js';

const homeProof = sessionRevision => ({
    sessionRevision, kind: 'literal-home', reason: 'test-final-character-visible', settledAt: performance.now(),
    completionMarker: 'literal-home-final-e-visible', literalWord: 'HOME', finalCharacter: 'E',
    finalCharacterName: 'E_mesh', finalCharacterIndex: 3,
    visibleCharacterCount: 4, totalCharacterCount: 4, finalCharacterVisible: true,
});
function preparedPresenter() {
    return {
        root: { visible: false }, disposed: 0,
        isPrepared: () => true,
        isInteractionReady: () => true,
        isPresented() { return this.root.visible; },
        setInteractionSuspended() {},
        commitPresentation() { this.root.visible = true; return true; },
        complete() { this.root.visible = false; },
        dispose() { this.root.visible = false; this.disposed++; },
    };
}

test('environmental chooser presents once after HOME and stays consumed across AR/VR re-entry', async () => {
    const authority = new XRExperienceModeSessionAuthority();
    const presenter = preparedPresenter();
    let prepareCount = 0;
    authority.configure({ afterHomeDelayMs: 0, createAndPreparePresenter: async () => { prepareCount++; return presenter; } });
    assert(authority.beginSession(1, 'enter-ar').accepted);
    assert.equal(prepareCount, 0);
    assert(authority.recordLiteralHomeSettled(homeProof(1)).accepted);
    assert.equal(authority.recordLiteralHomeSettled(homeProof(1)).accepted, false);
    await delay(15);
    assert.equal(authority.getState().kind, 'presented');
    assert.equal(prepareCount, 1);
    assert.equal(authority.getDiagnostics().counters.presentationCommitCount, 1);
    assert(authority.completeSelection('selected-off').accepted);
    authority.endSession(1, 'leave-ar');
    assert.equal(presenter.root.visible, false);
    assert.equal(authority.beginSession(2, 'enter-vr').accepted, false);
    assert.equal(authority.beginSession(3, 'return-ar').accepted, false);
    assert.equal(prepareCount, 1);
});

test('ending XR during panel preparation discards the stale panel without an AR/VR overlap', async () => {
    const authority = new XRExperienceModeSessionAuthority();
    const presenter = preparedPresenter();
    let finishPreparation;
    authority.configure({ afterHomeDelayMs: 0,
        createAndPreparePresenter: () => new Promise(resolve => { finishPreparation = resolve; }) });
    authority.beginSession(1, 'enter-vr');
    authority.recordLiteralHomeSettled(homeProof(1));
    await delay(15);
    assert.equal(authority.getState().kind, 'preparing');
    authority.endSession(1, 'leave-vr');
    assert.equal(authority.beginSession(2, 'enter-ar').accepted, false);
    finishPreparation(presenter);
    await delay(0);
    assert.equal(presenter.disposed, 1);
    assert.equal(presenter.root.visible, false);
    assert.equal(authority.getState().kind, 'outside-session');
});
