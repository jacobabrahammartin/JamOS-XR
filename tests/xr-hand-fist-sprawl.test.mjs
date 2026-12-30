import test from 'node:test';
import assert from 'node:assert/strict';
import { XRHandSprawlGestureResolver, XR_HAND_SPRAWL_GESTURE_PHASE as Phase } from '../site/src/xr/hands/XRHandSprawlGestureResolver.js';
import { XRImmersiveHandRuntimeAuthority as Runtime } from '../site/src/xr/hands/XRImmersiveHandRuntimeAuthority.js';
import { XRHandRayPointerSystem } from '../site/src/xr/hands/XRHandRayPointerSystem.js';
import { XRPhysicalPokeSystem } from '../site/src/xr/hands/XRPhysicalPokeSystem.js';
import { XRHandGrabDragSystem } from '../site/src/xr/hands/XRHandGrabDragSystem.js';
import { XRImmersiveCardRailHandInteraction } from '../site/src/xr/hands/XRImmersiveCardRailHandInteraction.js';
import { XRHandPointerLifecycleAuthority } from '../site/src/xr/hands/XRHandPointerLifecycleAuthority.js';
import { XRHandConfirmGestureResolver } from '../site/src/xr/hands/XRHandConfirmGestureResolver.js';
import { XR_HAND_DISTANCE_POINTER_POLICY } from '../site/src/xr/hands/XRHandDistancePointerPolicy.js';

function harness() {
    const resolver = new XRHandSprawlGestureResolver();
    resolver.resolveMetrics = (hand) => ({ valid: hand.valid !== false, sealedFist: hand.fist, openScore: hand.open,
        closureScore: hand.fist ? 1 : 0, fingerSeal: hand.fist, palmWidth: 0.08 });
    resolver.updateAnatomicalContacts = () => {};
    const sample = (at, fist = false, open = fist ? 0.05 : 0.95, owner = 'none', side = 'left', valid = true) =>
        resolver.observe({ handedness: side, fist, open, valid }, at, owner);
    return { resolver, sample };
}

test('fist reservation releases immediately after one sprawl; rapid second sequence works', () => {
    const { resolver: r, sample: s } = harness();
    s(10); s(30, true);
    assert.equal(r.ownsManualPresentationLane('left'), true);
    s(80, true); assert.equal(r.getRecord('left').phase, Phase.FIST_SEALED);
    s(95, false, .3); assert.equal(s(125)?.type, 'manual-fist-sprawl-commit');
    assert.equal(r.ownsManualPresentationLane('left'), false);
    assert.equal(r.ownsNavigationLane('left'), false);
    [140, 170, 200].forEach(t => assert.equal(s(t), null));
    assert.equal(r.getRecord('left').commitCount, 1);
    s(220, true); s(270, true); s(285, false, .3);
    assert.equal(s(315)?.type, 'manual-fist-sprawl-commit');
    assert.equal(r.getRecord('left').commitCount, 2);
});

test('continuously held expired fist cannot reauthorize until opening is observed', () => {
    const { resolver: r, sample: s } = harness(); s(10); s(30, true); s(80, true);
    [140, 200, 260, 320, 380, 440, 500, 560, 620, 680].forEach(t => s(t, true));
    assert.equal(r.getRecord('left').phase, Phase.AWAIT_RELEASE);
    s(700); s(730); assert.equal(r.getRecord('left').commitCount, 0);
});

test('sample interruption invalidates authorization instead of bridging it', () => {
    const { resolver: r, sample: s } = harness(); s(10); s(30, true); s(80, true); s(200, false, .3);
    assert.equal(r.getRecord('left').lastObservation, 'sample-continuity-broken');
    assert.equal(s(230), null); assert.equal(r.getRecord('left').commitCount, 0);
    assert.equal(r.ownsManualPresentationLane('left'), false);
});

test('captured grip release cannot become a delayed visibility toggle', () => {
    const { resolver: r, sample: s } = harness();
    s(10); s(30, true, .05, 'physical-grab'); s(80, true, .05, 'physical-grab');
    s(95, false, .3); s(125);
    assert.equal(r.getRecord('left').commitCount, 0);
    assert.equal(r.getRecord('left').phase, Phase.NEUTRAL);
});

test('incomplete geometry and source replacement require fresh opening and preserve diagnostics', () => {
    const { resolver: r, sample: s } = harness();
    s(10); s(30, true); s(80, true); s(95, false, .3); s(125);
    s(140, true); s(190, true); s(200, true, .05, 'none', 'left', false);
    s(220, true); s(270, true); s(285); s(315);
    assert.equal(r.getRecord('left').commitCount, 1);
    r.prepareSourceReentry('left');
    assert.equal(r.getRecord('left').phase, Phase.AWAIT_RELEASE);
    assert.equal(r.getRecord('left').commitCount, 1);
});

test('left reservation leaves right-hand qualification independent', () => {
    const { resolver: r, sample: s } = harness(); s(10); s(30, true); s(80, true);
    s(10, false, .95, 'none', 'right');
    assert.equal(r.ownsManualPresentationLane('right'), false);
    assert.equal(r.ownsManualPresentationLane('left'), true);
});

function runtimeHarness() {
    const r = Object.create(Runtime.prototype);
    Object.assign(r, { handRay: new XRHandRayPointerSystem(), poke: new XRPhysicalPokeSystem(),
        handGrab: new XRHandGrabDragSystem(), immersiveCards: new XRImmersiveCardRailHandInteraction(),
        events: [], indexAim: { suspend() {} }, structuralPointerFrame: { suspend() {} },
        pointerLifecycle: { forcePolicyRetract() {} }, arbiter: { releaseSource() {} } });
    return r;
}

test('reservation cancellation discards pending tap-on-release without activating', () => {
    const r = runtimeHarness(), target = { id: 'key', object: {}, activate() {}, directSurfaceScroll: { activateOnTap: true } };
    Object.assign(r.poke.getRecord('left'), { target, targetId: 'key', phase: 'contact', surfaceTapArmed: true });
    Object.assign(r.handRay.getRecord('left'), { target, targetId: 'key', phase: 'pending' });
    r.releaseCompetingHandInteractionsForManualPresentation('left', 100, 'reservation');
    assert.equal(r.poke.getRecord('left').phase, 'idle'); assert.equal(r.handRay.getRecord('left').phase, 'idle');
    assert.equal(r.events.some(e => e.action === 'activate'), false);
});

test('committed grab, press and card swipe are protected from visibility acquisition', () => {
    const r = runtimeHarness();
    Object.assign(r.handGrab.getRecord('left'), { phase: 'grabbed', targetId: 'drag', target: {} });
    assert.equal(r.getEstablishedHandCaptureOwner('left'), 'physical-grab');
    r.releaseCompetingHandInteractionsForManualPresentation('left', 100, 'reservation');
    assert.equal(r.handGrab.getRecord('left').phase, 'grabbed'); assert.equal(r.events.length, 0);
    r.handGrab.getRecord('left').phase = 'idle'; r.poke.getRecord('left').phase = 'pressed';
    assert.equal(r.getEstablishedHandCaptureOwner('left'), 'physical-press-or-scroll');
    r.poke.getRecord('left').phase = 'idle'; r.immersiveCards.getRecord('left').swipeCommitted = true;
    assert.equal(r.getEstablishedHandCaptureOwner('left'), 'card-committed');
});

test('full runtime frame blocks new interactions while reserved and restores them after commit', () => {
    const r = runtimeHarness(), { resolver } = harness(), commits = [], updates = [];
    const hand = { handedness: 'left', sourcePresent: true, sourceRef: {}, validJoints: 25, hasPriority: true,
        pinch: false, capabilities: { pinchValid: true }, fist: false, open: .95 };
    const sourceRegistry = { getLane: () => ({ ownerKind: 'hand', ownerEpoch: 1 }), observeHandState() {}, noteActivity() {} };
    Object.assign(r, {
        running: true, session: {}, renderer: { xr: { getReferenceSpace: () => ({}) } },
        removeAppliedFeedback() {}, augmentTargetsIfNeeded() {}, collectHandSources: () => [],
        sampler: { update() {}, getStates: () => [hand] }, handSprawlGesture: resolver,
        input: { sourceRegistry, reconcilePerSideOwnership() {}, getControllerStates: () => [], getInteractionScopeRoots: () => [] },
        reconcileControllerPhysicalPresentation() {}, handSessionPresentationPhase: 'active',
        handLaneBySide: new Map([['left', { active: false, interactionArmed: false, manualPresentationCommandPhase: 'dormant', ownerEpoch: -1, transitionCount: 0 }]]),
        handPresentation: { observeModality() {}, consumeSprawlCommit(event) { event && commits.push(event); } },
        handSurfaceProxyRig: { observeCurrentSample() {}, consumeActivationEvents() {} }, surfaceProxyEvents: [],
        wristControlPresenter: { reconcile() {} }, holographicHands: { update() {} }, limbMotion: { update() {} },
        gestures: { reconcileAuthoritativeMode() {}, consumeModeDeactivated: () => false, getRailObject: () => null },
        limbNavigationGestures: { update() {} }, gestureHandsScratch: [],
        pointerLifecycle: new XRHandPointerLifecycleAuthority(), confirmGesture: new XRHandConfirmGestureResolver(),
        handDistancePointerPolicy: XR_HAND_DISTANCE_POINTER_POLICY,
        updateManualSprawlContactDebugHand() {}, publishPointerSettingsState() {},
    });
    r.handGrab.update = () => { updates.push('grab'); };
    r.poke.update = () => { updates.push('poke'); };
    r.immersiveCards.update = () => { updates.push('card'); };
    const frame = (time, fist, open) => { hand.fist = fist; hand.open = open; r.update({}, 1/72, time); };
    frame(10, false, .95); updates.length = 0;
    frame(30, true, .05); frame(80, true, .05); frame(95, false, .3);
    assert.deepEqual(updates, []);
    frame(125, false, .95); assert.equal(commits.length, 1);
    frame(140, false, .95); assert.deepEqual(updates, ['grab', 'poke', 'card']);
    assert.equal(r.getHandLane('left').interactionArmed, true);
});
