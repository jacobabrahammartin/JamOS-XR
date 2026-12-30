import test from 'node:test';
import assert from 'node:assert/strict';
import { XRVoiceOutputTransport } from '../site/src/xr/voice/XRVoiceOutputTransport.js';

class FakeUtterance {
    constructor(text) {
        this.text = text;
        this.listeners = new Map();
    }

    addEventListener(type, handler) {
        this.listeners.set(type, handler);
    }

    finish() {
        this.onend?.();
        this.listeners.get('end')?.();
    }
}

function makeHarness() {
    const calls = [];
    const synth = {
        speaking: false,
        pending: false,
        speak(utterance) {
            calls.push(utterance);
            this.speaking = true;
        },
        cancel() {
            this.speaking = false;
        },
    };
    return { calls, synth };
}

test('XR output marks utterances for isolation from web speech hooks', async () => {
    const harness = makeHarness();
    const transport = new XRVoiceOutputTransport({
        scope: { speechSynthesis: harness.synth, SpeechSynthesisUtterance: FakeUtterance },
        authorize: () => true,
    });

    const completion = transport.speak({ owner: 'tutorial', text: 'XR tutorial' });
    assert.equal(harness.calls.length, 1);
    assert.equal(harness.calls[0].__jamosSpeechAuthority, 'xr-native-voice-output');
    assert.equal(transport.getSnapshot().authority, 'xr-native-voice-output');

    harness.calls[0].finish();
    assert.equal(await completion, true);
    assert.equal(transport.getSnapshot().state, 'idle');
});

test('XR output cancels the active utterance at the immersive boundary', async () => {
    const harness = makeHarness();
    const transport = new XRVoiceOutputTransport({
        scope: { speechSynthesis: harness.synth, SpeechSynthesisUtterance: FakeUtterance },
        authorize: () => true,
    });

    const completion = transport.speak({ owner: 'accessibility', text: 'Current card' });
    assert.equal(transport.getSnapshot().state, 'speaking');
    transport.stop('xr-session-ended');
    assert.equal(await completion, false);
    assert.equal(transport.getSnapshot().state, 'idle');
    assert.equal(transport.getSnapshot().lastStopReason, 'xr-session-ended');
});
