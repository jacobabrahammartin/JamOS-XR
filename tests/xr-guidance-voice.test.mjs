import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { XRVoiceSessionCoordinator } from '../site/src/xr/voice/XRVoiceSessionCoordinator.js';

function loadClass(file, name, extras = {}) {
    const source = readFileSync(new URL('../site/src/' + file, import.meta.url), 'utf8')
        .replace(/^import .*;\n/gm, '').replace('export class ' + name, 'class ' + name);
    const context = vm.createContext({ THREE: { Group: class { add() {} }, Vector3: class {}, Quaternion: class {}, Raycaster: class {} }, ...extras });
    return vm.runInContext(source + '\n' + name, context);
}

test('tutorial buttons and voice advance use one narrated step transition; retirement is silent', () => {
    const steps = [], completed = [], dismissed = [];
    const Manager = loadClass('XRSectionTutorialManager.js', 'XRSectionTutorialManager', {
        SpatialSectionTutorialGuide: class {
            constructor(options) { this.options = options; }
            setStep(step) { this.step = step; }
        },
    });
    const manager = new Manager({ onStep: step => steps.push(step.id), onComplete: () => completed.push(1), onDismiss: () => dismissed.push(1) });
    manager.registerSection('home', [{ id: 'one' }, { id: 'two' }]);
    manager.start('home');
    manager.guide.options.onEvent({ type: 'primary' });
    assert.deepEqual(steps, ['one', 'two']);
    manager.next();
    manager.next();
    assert.equal(completed.length, 1);
    manager.start('home');
    manager.finish(false);
    assert.equal(completed.length, 1);
    manager.start('home');
    manager.dismissCurrent();
    assert.equal(dismissed.length, 1);
    assert.equal(completed.length, 1);
});

test('autonomous progression waits for narration; stale completion cannot advance a new step', async () => {
    const Runtime = loadClass('XRGuidanceRuntime.js', 'XRGuidanceRuntime');
    const runtime = Object.create(Runtime.prototype);
    const pending = [], focused = [];
    Object.assign(runtime, {
        options: { onFocusCard: index => focused.push(index) },
        speechRevision: 0, agentActive: true, ttsMuted: false,
        ttsTransport: { getSnapshot: () => ({ hasSpeechSynthesis: true, hasUtteranceConstructor: true }) },
        ttsOrb: { speak: () => new Promise(resolve => pending.push(resolve)) },
    });
    runtime.presentAgentStep({ title: 'First', body: 'First description', cardIndex: 0 });
    assert.equal(runtime.agentDwell.ready, false);
    runtime.presentAgentStep({ title: 'Second', body: 'Second description', cardIndex: 1 });
    pending[0](true);
    await Promise.resolve();
    assert.equal(runtime.agentDwell.ready, false);
    pending[1](true);
    await Promise.resolve();
    assert.equal(runtime.agentDwell.ready, true);
    assert.deepEqual(focused, [0, 1]);
    runtime.presentAgentStep({ title: 'Third', body: 'Third description' });
    pending[2](false);
    await Promise.resolve();
    assert.equal(runtime.agentDwell.ready, false, 'cancel is not tour completion');
    runtime.ttsMuted = true;
    runtime.presentAgentStep({ title: 'Silent', body: 'Read this visually' });
    assert.equal(runtime.agentDwell.ready, true);
    assert(runtime.agentDwell.remaining >= 3);
});

test('XR tutorial, autonomous and independent accessibility retain distinct speech permissions', async () => {
    const utterances = [];
    const coordinator = new XRVoiceSessionCoordinator({ scope: {
        navigator: { language: 'en-US' },
        SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
        speechSynthesis: { cancel() {}, speak: utterance => utterances.push(utterance) },
    } });
    coordinator.beginSession({ kind: 'ar', environmentMode: 'tutorial' });
    const tutorial = coordinator.speak('tutorial', 'Tutorial');
    coordinator.setAccessibilityMode(false);
    coordinator.setVoiceAssistanceEnabled(false);
    assert.equal(coordinator.outputTransport.state, 'speaking');
    assert.equal(await coordinator.speak('agent', 'Unauthorized'), false);
    coordinator.setEnvironmentMode('automated');
    assert.equal(await tutorial, false);
    const agent = coordinator.speak('agent', 'Agent');
    assert.equal(utterances.at(-1).text, 'Agent');
    coordinator.setAccessibilityMode(true);
    coordinator.setVoiceAssistanceEnabled(true);
    const accessibility = coordinator.speak('accessibility', 'Focused card');
    assert.equal(await agent, false);
    coordinator.setEnvironmentMode('off');
    assert.equal(coordinator.outputTransport.state, 'speaking', 'environment Off preserves independent accessibility speech');
    coordinator.handleVisibilityState('hidden');
    assert.equal(await accessibility, false);
    assert.equal(await coordinator.speak('accessibility', 'Hidden'), false);
    coordinator.handleVisibilityState('visible');
    const visible = coordinator.speak('accessibility', 'Visible');
    coordinator.endSession();
    assert.equal(await visible, false);
    assert.equal(await coordinator.speak('system', 'Outside XR'), false);
    coordinator.dispose();
});

test('spoken commands wait for microphone release and reject a retired AR/VR session', () => {
    const commands = [];
    const coordinator = new XRVoiceSessionCoordinator({ scope: {}, onCommand: command => commands.push(command.type) });
    coordinator.beginSession({ kind: 'ar', environmentMode: 'tutorial' });
    const revision = coordinator.sessionRevision;
    coordinator.input.onFinal('repeat that');
    assert.equal(commands.length, 0);
    coordinator.input.onAfterEnd({ outcome: 'final', finalTranscript: 'repeat that', meta: { sessionRevision: revision } });
    assert.equal(commands.length, 1);
    coordinator.endSession();
    coordinator.beginSession({ kind: 'vr', environmentMode: 'automated' });
    coordinator.input.onAfterEnd({ outcome: 'final', finalTranscript: 'next', meta: { sessionRevision: revision } });
    assert.equal(commands.length, 1);
    coordinator.dispose();
});
