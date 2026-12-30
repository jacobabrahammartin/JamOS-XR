import test from 'node:test';
import assert from 'node:assert/strict';
import {
    XRHandPresentationAuthority,
    XR_HAND_PRESENTATION_COMMAND,
    XR_HAND_PRESENTATION_EVENT,
    XR_HAND_PRESENTATION_PHASE,
    XR_HAND_ENTRY_MATERIALIZATION_POLICY,
} from '../site/src/xr/hands/XRHandPresentationAuthority.js';
import { XRHandMaterializationEffect } from '../site/src/xr/hands/XRHandMaterializationEffect.js';
import { XRHandDematerializationEffect } from '../site/src/xr/hands/XRHandDematerializationEffect.js';
import { XRImmersiveHandRuntimeAuthority } from '../site/src/xr/hands/XRImmersiveHandRuntimeAuthority.js';

test('real runtime startup completes attachment and leaves both hands ready for tracked entry', () => {
    const { authority } = createAuthority();
    const runtime = Object.create(XRImmersiveHandRuntimeAuthority.prototype);
    const calls = [];
    const resettable = () => ({ reset() {} });
    Object.assign(runtime, {
        indexAim: resettable(), structuralPointerFrame: resettable(), pointerLifecycle: resettable(),
        confirmGesture: resettable(), handSprawlGesture: resettable(), handSurfaceProxyRig: resettable(),
        limbMotion: resettable(), wristControlPresenter: { dematerialize() {} },
        handPresentation: authority, entryMaterializationPolicy: 'scene-entry',
        handDistancePointerPolicy: { enabled: true },
        sampler: { reset() {}, attachSession(session) { calls.push(session); } },
        holographicHands: { start() {}, beginSession() {}, setSourceSuppressed() {} },
        controllerPhysicalStateBySide: new Map(), handSessionPresentationPhase: 'inactive',
        handLaneBySide: new Map(['left', 'right'].map(handedness => [handedness, { handedness }])),
        augmentTargetsIfNeeded(force) { calls.push(force); },
    });
    const session = {};
    assert.doesNotThrow(() => runtime.start(session));
    assert.equal(runtime.session, session);
    assert.equal(runtime.running, true);
    assert.equal(runtime.handSessionPresentationPhase, 'active');
    assert.deepEqual(calls, [session, true]);
    for (const side of ['left', 'right']) {
        assert.equal(authority.getRecord(side).phase, 'dematerialized');
        authority.observeModality(liveHand(side), { ownerKind: 'hand', handPresent: true }, 1000);
        const sample = authority.writeRenderSample(side, 1050, {});
        assert.equal(sample.phase, 'materializing');
        assert.equal(sample.visibility, 'visible');
        assert(sample.materialization > 0 && sample.materialization < 1);
    }
    authority.dispose();
});

class EventTargetHarness {
    constructor() {
        this.listeners = new Map();
        this.CustomEvent = class {
            constructor(type, init = {}) {
                this.type = type;
                this.detail = init.detail;
            }
        };
    }

    addEventListener(type, listener) {
        const listeners = this.listeners.get(type) ?? new Set();
        listeners.add(listener);
        this.listeners.set(type, listeners);
    }

    removeEventListener(type, listener) {
        this.listeners.get(type)?.delete(listener);
    }

    dispatchEvent(event) {
        for (const listener of this.listeners.get(event.type) ?? [])
            listener(event);
        return true;
    }
}

function createAuthority(target = new EventTargetHarness()) {
    const authority = new XRHandPresentationAuthority({
        eventTarget: target,
        materializationEffect: new XRHandMaterializationEffect({ durationMs: 100 }),
        dematerializationEffect: new XRHandDematerializationEffect({ durationMs: 100 }),
    });
    authority.reset(0);
    return { authority, target };
}

function liveHand(handedness, validJoints = 25) {
    return {
        handedness,
        sourcePresent: true,
        validJoints,
        phase: 'tracked',
    };
}

test('session entry waits for a live hand pose and materializes each side exactly once', () => {
    const { authority } = createAuthority();
    const leftLane = { ownerKind: 'hand', handPresent: true };
    const rightControllerLane = { ownerKind: 'controller', controllerPresent: true };

    authority.observeModality(liveHand('left', 0), leftLane, 10);
    authority.observeModality(liveHand('right', 0), rightControllerLane, 10);
    assert.equal(authority.getRecord('left').phase, XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED);
    assert.equal(authority.getRecord('right').phase, XR_HAND_PRESENTATION_PHASE.DEMATERIALIZED);

    authority.observeModality(liveHand('left'), leftLane, 20);
    authority.observeModality(liveHand('right'), rightControllerLane, 20);
    assert.equal(authority.getRecord('left').phase, XR_HAND_PRESENTATION_PHASE.MATERIALIZING);
    assert.equal(authority.getRecord('right').phase, XR_HAND_PRESENTATION_PHASE.MATERIALIZING);
    assert.equal(authority.getRecord('left').commandCount, 1);
    assert.equal(authority.getRecord('right').commandCount, 1);

    authority.observeModality(liveHand('left'), leftLane, 30);
    authority.observeModality(liveHand('right'), rightControllerLane, 30);
    assert.equal(authority.getRecord('left').commandCount, 1);
    assert.equal(authority.getRecord('right').commandCount, 1);
});

test('external commands and state snapshots use the same presentation authority', () => {
    const { authority, target } = createAuthority();
    const states = [];
    const results = [];
    target.addEventListener(XR_HAND_PRESENTATION_EVENT.STATE_CHANGED, (event) => states.push(event.detail));
    target.addEventListener(XR_HAND_PRESENTATION_EVENT.COMMAND_RESULT, (event) => results.push(event.detail));

    target.dispatchEvent(new target.CustomEvent(XR_HAND_PRESENTATION_EVENT.COMMAND_REQUEST, {
        detail: { command: XR_HAND_PRESENTATION_COMMAND.MATERIALIZE, handedness: 'both', requestId: 'entry-script' },
    }));
    assert.equal(authority.getRecord('left').phase, XR_HAND_PRESENTATION_PHASE.MATERIALIZING);
    assert.equal(authority.getRecord('right').phase, XR_HAND_PRESENTATION_PHASE.MATERIALIZING);
    assert.equal(results.at(-1).accepted, true);
    assert.equal(results.at(-1).requestId, 'entry-script');

    target.dispatchEvent(new target.CustomEvent(XR_HAND_PRESENTATION_EVENT.STATE_REQUEST, {
        detail: { handedness: 'left', requestId: 'diagnostics' },
    }));
    assert.equal(states.at(-1).handedness, 'left');
    assert.equal(states.at(-1).requestId, 'diagnostics');
    assert.equal(states.at(-1).presentationState, XR_HAND_PRESENTATION_PHASE.MATERIALIZING);

    target.dispatchEvent(new target.CustomEvent(XR_HAND_PRESENTATION_EVENT.COMMAND_REQUEST, {
        detail: { command: XR_HAND_PRESENTATION_COMMAND.DEMATERIALIZE, handedness: 'left' },
    }));
    assert.equal(authority.getRecord('left').phase, XR_HAND_PRESENTATION_PHASE.DEMATERIALIZING);
    assert.equal(authority.getRecord('right').phase, XR_HAND_PRESENTATION_PHASE.MATERIALIZING);
});

test('AR/VR handoff adopts the current hand without replaying the scene-entry animation', () => {
    const { authority } = createAuthority();
    authority.setEntryMaterializationPolicy(XR_HAND_ENTRY_MATERIALIZATION_POLICY.HANDOFF_CONTINUITY);
    authority.reset(0);
    authority.observeModality(liveHand('left'), { ownerKind: 'hand', handPresent: true }, 24);
    const record = authority.getRecord('left');
    assert.equal(record.phase, XR_HAND_PRESENTATION_PHASE.MATERIALIZED);
    assert.equal(record.lastCause, 'automatic-handoff-continuity');
    assert.equal(record.commandCount, 1);
});
