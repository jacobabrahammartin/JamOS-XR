import test from 'node:test';
import assert from 'node:assert/strict';
import { JamOSVoiceSearchSession, VOICE_STATE as S } from '../site/src/web/search-card-rail/JamOSVoiceSearchSession.js';

function harness(overrides = {}) {
    const instances = [], states = [], texts = [], timers = new Map();
    let serial = 0;
    class Recognition {
        constructor() { instances.push(this); this.starts = this.stops = this.aborts = 0; }
        start() { this.starts++; }
        stop() { this.stops++; }
        abort() { this.aborts++; }
        emit(event, data = {}) { this['on' + event]?.(data); }
    }
    const session = new JamOSVoiceSearchSession({
        getRecognition: () => Recognition, isSecure: () => true, getLanguage: () => 'en-US',
        onState: state => states.push(state), onTranscript: text => texts.push(text),
        schedule: (fn, ms) => { timers.set(++serial, { fn, ms }); return serial; },
        unschedule: id => timers.delete(id),
        ...overrides,
    });
    const last = () => instances.at(-1);
    const expire = () => { assert.equal(timers.size, 1); const { fn } = timers.values().next().value; fn(); };
    return { session, instances, states, texts, timers, last, expire };
}
const result = (text, isFinal = true) => Object.assign([{ transcript: text }], { isFinal });

test('permission request, confirmed listening, interim feedback, final search, natural end', () => {
    const h = harness();
    h.session.toggle();
    const r = h.last();
    assert.equal(r.starts, 1);
    assert.equal(h.session.state, S.REQUESTING);
    assert.equal(r.lang, 'en-US');
    assert.equal(r.continuous, false);
    r.emit('start');
    assert.equal(h.session.state, S.LISTENING);
    r.emit('result', { results: [result('Art', false)] });
    assert.deepEqual(h.texts, []);
    assert.match(h.states.at(-1).message, /Hearing: Art/);
    r.emit('result', { results: [result('Arturnia')] });
    assert.deepEqual(h.texts, ['Arturnia']);
    r.emit('result', { results: [result('Arturnia')] });
    assert.deepEqual(h.texts, ['Arturnia']);
    r.emit('end');
    assert.equal(h.session.state, S.COMPLETE);
    assert.equal(h.timers.size, 0);
});

test('permission denied, service blocked, network, hardware and no speech persist after end', () => {
    for (const code of ['not-allowed', 'service-not-allowed', 'network', 'audio-capture', 'no-speech', 'language-not-supported']) {
        const h = harness(); h.session.start();
        const r = h.last(), staleEnd = r.onend;
        r.emit('error', { error: code }); staleEnd();
        assert.equal(h.session.state, S.ERROR);
        assert.equal(h.session.error, code);
        assert.equal(h.states.at(-1).fallback, true);
        assert.equal(r.aborts, 1);
        assert.equal(h.timers.size, 0);
    }
});

test('unsupported browser and constructor/start failure surface fallback', () => {
    const unsupported = harness({ getRecognition: () => undefined });
    unsupported.session.start();
    assert.equal(unsupported.session.state, S.UNSUPPORTED);
    assert.equal(unsupported.states.at(-1).fallback, true);
    const insecure = harness({ isSecure: () => false });
    insecure.session.start(); assert.equal(insecure.session.error, 'insecure-context');
    const blocked = harness({ getRecognition: () => class { start() { throw Object.assign(new Error(), { name: 'NotAllowedError' }); } abort() {} } });
    blocked.session.start(); assert.equal(blocked.session.error, 'not-allowed');
    const broken = harness({ getRecognition: () => class { constructor() { throw new Error('unsupported implementation'); } } });
    broken.session.start(); assert.equal(broken.session.error, 'start-failed');
});

test('stop drains final result, cancel isolates late events and new session', () => {
    const h = harness();
    h.session.start(); const first = h.last(); first.emit('start');
    h.session.toggle(); assert.equal(first.stops, 1); assert.equal(h.session.state, S.PROCESSING);
    first.emit('result', { results: [result('Skills', false)] });
    assert.equal(h.session.state, S.PROCESSING);
    first.emit('result', { results: [result('Skills')] }); first.emit('end');
    assert.deepEqual(h.texts, ['Skills']);
    h.session.start(); const second = h.last(); const staleResult = second.onresult, staleEnd = second.onend;
    h.session.cancel(); assert.equal(second.aborts, 1);
    h.session.start(); const third = h.last();
    staleResult({ results: [result('stale')] }); staleEnd();
    assert.deepEqual(h.texts, ['Skills']);
    assert.equal(h.session.state, S.REQUESTING);
    assert.notEqual(second, third);
    h.session.cancel(); assert.equal(h.timers.size, 0);
});

test('bounded start/listen/processing timeout; final result survives missing end', () => {
    const h = harness();
    h.session.start(); h.expire(); assert.equal(h.session.error, 'start-timeout');
    h.session.start(); h.last().emit('start'); h.expire(); assert.equal(h.session.error, 'listen-timeout');
    h.session.start(); h.last().emit('start'); h.session.stop(); h.expire(); assert.equal(h.session.error, 'finish-timeout');
    h.session.start(); h.last().emit('result', { results: [result('Projects')] }); h.expire();
    assert.deepEqual(h.texts, ['Projects']); assert.equal(h.session.state, S.COMPLETE);
    assert.equal(h.timers.size, 0);
});

test('natural empty end does not erase existing search', () => {
    const h = harness(); h.session.start(); h.last().emit('start'); h.last().emit('end');
    assert.equal(h.session.error, 'no-result'); assert.deepEqual(h.texts, []);
    h.session.start(); h.last().emit('nomatch'); assert.equal(h.session.error, 'no-result');
});
