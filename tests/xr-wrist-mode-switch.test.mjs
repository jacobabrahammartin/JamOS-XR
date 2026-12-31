import test from 'node:test';
import assert from 'node:assert/strict';
import { JamOSXRAdapter } from '../site/src/JamOSXRAdapter.js';

test('wrist AR/VR selection performs one serialized immersive handoff', async () => {
    const calls = [];
    const adapter = Object.create(JamOSXRAdapter.prototype);
    Object.assign(adapter, {
        opts: { modeGate: { getMode: () => 'xr-vr' } },
        sessionManager: { isActive: () => true },
        exit: async () => calls.push('exit'),
        enter: async (mode) => calls.push(`enter:${mode}`),
        reportPanelIncident: () => calls.push('incident'),
        wristModeTransitionPromise: null,
    });

    const first = adapter.handleWristModeSelection({ requestedMode: 'ar' });
    const second = adapter.handleWristModeSelection({ requestedMode: 'ar' });
    assert.equal(first, second);
    assert.equal(await first, true);
    assert.deepEqual(calls, ['exit', 'enter:ar']);
    assert.equal(adapter.wristModeTransitionPromise, null);
});

test('wrist selection does not restart the current mode or an ended session', async () => {
    const calls = [];
    const adapter = Object.create(JamOSXRAdapter.prototype);
    Object.assign(adapter, {
        opts: { modeGate: { getMode: () => 'xr-vr' } },
        sessionManager: { isActive: () => true },
        exit: async () => calls.push('exit'),
        enter: async (mode) => calls.push(`enter:${mode}`),
        wristModeTransitionPromise: null,
    });

    assert.equal(await adapter.handleWristModeSelection({ requestedMode: 'vr' }), false);
    adapter.sessionManager.isActive = () => false;
    assert.equal(await adapter.handleWristModeSelection({ requestedMode: 'ar' }), false);
    assert.deepEqual(calls, []);
});
