import test from 'node:test';
import assert from 'node:assert/strict';
import {
    XR_HAND_CONTROLLER_PRESENTATION_MODE,
    resolveXRHandControllerCoexistence,
} from '../site/src/xr/hands/XRHandControllerCoexistencePolicy.js';

test('tracked hands remain visible while a held controller owns interaction', () => {
    const state = resolveXRHandControllerCoexistence({
        handPresent: true,
        handPoseReady: true,
        controllerPresent: true,
        controllerPoseReady: true,
        ownerKind: 'controller',
    });

    assert.equal(state.mode, XR_HAND_CONTROLLER_PRESENTATION_MODE.CONTROLLER_GRASP);
    assert.equal(state.handVisible, true);
    assert.equal(state.controllerVisible, true);
    assert.equal(state.handInteractionActive, false);
    assert.equal(state.controllerInteractionActive, true);
    assert.equal(state.duplicateInteractionPrevented, true);
});

test('released controller yields semantic ownership to a current tracked hand', () => {
    const state = resolveXRHandControllerCoexistence({
        handPresent: true,
        handPoseReady: true,
        controllerPresent: true,
        controllerPoseReady: true,
        ownerKind: 'hand',
    });

    assert.equal(state.mode, XR_HAND_CONTROLLER_PRESENTATION_MODE.FREE_HAND);
    assert.equal(state.handVisible, true);
    assert.equal(state.controllerVisible, false);
    assert.equal(state.handInteractionActive, true);
    assert.equal(state.controllerInteractionActive, false);
});

test('incomplete hand pose never creates a visible or interactive hand', () => {
    const state = resolveXRHandControllerCoexistence({
        handPresent: true,
        handPoseReady: false,
        controllerPresent: false,
        controllerPoseReady: false,
        ownerKind: 'hand',
    });

    assert.equal(state.mode, XR_HAND_CONTROLLER_PRESENTATION_MODE.NONE);
    assert.equal(state.handVisible, false);
    assert.equal(state.handInteractionActive, false);
    assert.equal(state.interactionOwner, null);
});
