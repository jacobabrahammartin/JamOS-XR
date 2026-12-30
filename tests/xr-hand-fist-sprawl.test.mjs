import test from 'node:test';
import assert from 'node:assert/strict';
import {
    XRHandSprawlGestureResolver,
    XR_HAND_SPRAWL_GESTURE_PHASE,
} from '../site/src/xr/hands/XRHandSprawlGestureResolver.js';

const metrics = ({ sealedFist, openScore }) => ({
    valid: true,
    sealedFist,
    closureScore: sealedFist ? 0.92 : 0.08,
    openScore,
    fingerSeal: sealedFist,
    thumbIndexSeal: sealedFist,
    maxFingerTerminalToPalmRatio: sealedFist ? 0.82 : 1.8,
    thumbIndexSealRatio: sealedFist ? 0.2 : 0.8,
    palmWidth: 0.08,
});

function resolverFor(metricsSequence) {
    const resolver = new XRHandSprawlGestureResolver();
    const samples = [...metricsSequence];
    resolver.resolveMetrics = () => samples.shift() ?? metrics({ sealedFist: false, openScore: 0.9 });
    resolver.updateAnatomicalContacts = () => {};
    return resolver;
}

test('fist then sprawl commits exactly once without the old contact chord', () => {
    const resolver = resolverFor([
        metrics({ sealedFist: true, openScore: 0.08 }),
        metrics({ sealedFist: true, openScore: 0.08 }),
        metrics({ sealedFist: false, openScore: 0.90 }),
        metrics({ sealedFist: false, openScore: 0.90 }),
        metrics({ sealedFist: false, openScore: 0.90 }),
    ]);
    const hand = { handedness: 'left' };

    assert.equal(resolver.observe(hand, 0), null);
    assert.equal(resolver.observe(hand, 50), null);
    assert.equal(resolver.getRecord('left').phase, XR_HAND_SPRAWL_GESTURE_PHASE.FIST_SEALED);
    assert.equal(resolver.ownsManualPresentationLane('left'), false);

    assert.equal(resolver.observe(hand, 60), null);
    assert.equal(resolver.getRecord('left').phase, XR_HAND_SPRAWL_GESTURE_PHASE.SPRAWL_ARMED);
    assert.equal(resolver.ownsManualPresentationLane('left'), true);

    const commit = resolver.observe(hand, 100);
    assert.equal(commit?.type, 'manual-fist-sprawl-commit');
    assert.equal(resolver.getRecord('left').commitCount, 1);
    assert.equal(resolver.getRecord('left').phase, XR_HAND_SPRAWL_GESTURE_PHASE.RELEASE_REQUIRED);

    assert.equal(resolver.observe(hand, 120), null);
    assert.equal(resolver.getRecord('left').commitCount, 1);
});

test('a fresh fist is required before a second fist-sprawl command', () => {
    const resolver = resolverFor([
        metrics({ sealedFist: true, openScore: 0.08 }),
        metrics({ sealedFist: true, openScore: 0.08 }),
        metrics({ sealedFist: false, openScore: 0.90 }),
        metrics({ sealedFist: false, openScore: 0.90 }),
        metrics({ sealedFist: false, openScore: 0.90 }),
        metrics({ sealedFist: true, openScore: 0.08 }),
    ]);
    const hand = { handedness: 'right' };

    resolver.observe(hand, 0);
    resolver.observe(hand, 50);
    resolver.observe(hand, 60);
    assert.equal(resolver.observe(hand, 100)?.type, 'manual-fist-sprawl-commit');

    // Opening or holding the hand cannot retrigger the command.
    assert.equal(resolver.observe(hand, 120), null);
    assert.equal(resolver.getRecord('right').phase, XR_HAND_SPRAWL_GESTURE_PHASE.RELEASE_REQUIRED);

    // Closing the hand rearms the state machine for a future fist -> sprawl.
    resolver.observe(hand, 180);
    assert.equal(resolver.getRecord('right').phase, XR_HAND_SPRAWL_GESTURE_PHASE.NEUTRAL);
    assert.equal(resolver.getRecord('right').commitCount, 1);
});

test('a fist held too long expires instead of authorizing a later casual opening', () => {
    const resolver = resolverFor([
        metrics({ sealedFist: true, openScore: 0.08 }),
        metrics({ sealedFist: true, openScore: 0.08 }),
        metrics({ sealedFist: true, openScore: 0.08 }),
        metrics({ sealedFist: false, openScore: 0.90 }),
    ]);
    const hand = { handedness: 'left' };

    resolver.observe(hand, 0);
    resolver.observe(hand, 50);
    assert.equal(resolver.getRecord('left').phase, XR_HAND_SPRAWL_GESTURE_PHASE.FIST_SEALED);
    assert.equal(resolver.observe(hand, 600), null);
    assert.equal(resolver.getRecord('left').phase, XR_HAND_SPRAWL_GESTURE_PHASE.NEUTRAL);
    assert.equal(resolver.getRecord('left').lastObservation, 'fist-authorization-expired');
});

