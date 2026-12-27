import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JamOSSwipeDecoder, resolveKeyboardGestureLiteral, resolveKeyboardCompositionLiteral } from '../site/src/web/keyboard/JamOSSwipeDecoder.js';
import { JamOSWebSearchCardRail as Rail } from '../site/src/web/search-card-rail/JamOSWebSearchCardRail.js';

// #region Deterministic physical-layout and ordered gesture fixtures
function geometry() {
    const positions = new Map();
    ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].forEach((row, y) =>
        [...row].forEach((letter, x) =>
            positions.set(letter, { x: x * 42 + y * 19, y: 42 + y * 45 })));
    return positions;
}

function stroke(word, positions) {
    const anchors = [...word.replace(/(.)\1+/g, '$1')].map(c => positions.get(c));
    const points = [];
    anchors.forEach((point, i) => {
        if (i) for (let step = 1; step < 8; step++)
            points.push({
                x: anchors[i-1].x + (point.x - anchors[i-1].x) * step / 8,
                y: anchors[i-1].y + (point.y - anchors[i-1].y) * step / 8,
            });
        points.push(point);
    });
    return points;
}

const tap = text => ({ kind: 'tap', text });
const swipe = (word, positions) => ({ kind: 'swipe', points: stroke(word, positions) });
// #endregion

// #region Offline multi-stroke geometry regression
test('offline decoder combines taps and strokes in either order', () => {
    const positions = geometry();
    const decoder = new JamOSSwipeDecoder();
    decoder.updateGeometry(positions);
    const cases = [
        { word: 'develop', segments: [tap('dev'), swipe('elop', positions)] },
        { word: 'develop', segments: [tap('d'), swipe('ev', positions), tap('e'), swipe('lop', positions)] },
        { word: 'hello', segments: [swipe('he', positions), tap('l'), swipe('lo', positions)] },
        { word: 'development', segments: [tap('de'), swipe('velo', positions), tap('p'), swipe('ment', positions)] },
        { word: 'develop', segments: [tap('dev'), swipe('velop', positions)] },
    ];
    for (const item of cases) {
        const result = decoder.decodeComposition(item.segments);
        assert.equal(result.word, item.word, 'Bad composition: ' + item.word);
        assert.ok(result.confidence > 0);
        assert.equal(result.candidates[0].word, item.word);
    }
});

test('invalid or unsupported compositions never fabricate words', () => {
    const positions = geometry();
    const decoder = new JamOSSwipeDecoder();
    decoder.updateGeometry(positions);
    for (const segments of [
        [], [tap('hello')], [tap('@@'), swipe('he', positions)],
        [tap('xyzxyz'), swipe('he', positions)],
        [swipe('he', positions), { kind: 'unknown' }],
        [tap('d'), { kind: 'swipe', points: [] }],
    ]) assert.equal(decoder.decodeComposition(segments).word, null);
});

test('single-stroke decoder keeps its established path unchanged', () => {
    const positions = geometry();
    const decoder = new JamOSSwipeDecoder();
    decoder.updateGeometry(positions);
    for (const word of ['hello','world','water','liquid','keyboard','developer','jamos']) {
        assert.equal(decoder.decode(stroke(word, positions)).word, word);
    }
    assert.equal(decoder.decode(stroke('elop', positions), { prefix: 'dev' }).word, 'develop');
});

test('an inconclusive word still emits the physical key path as literal input', () => {
    const positions = geometry();
    const points = stroke('qz', positions);
    assert.equal(resolveKeyboardGestureLiteral(points, positions), 'qz');
    assert.equal(resolveKeyboardCompositionLiteral([
        tap('a'), swipe('qz', positions),
    ], positions), 'aqz');
});

test('a straight glide keeps only its destination keys', () => {
    const positions = geometry();
    const points = Array.from({ length: 20 }, (_, index) => ({
        x: positions.get('q').x + (positions.get('p').x - positions.get('q').x) * index / 19,
        y: positions.get('q').y,
    }));
    assert.equal(resolveKeyboardGestureLiteral(points, positions), 'qp');
});
// #endregion

// #region Real browser keyboard composition ownership
test('tap continuation requires identical text, caret and target context', () => {
    const view = Object.create(Rail.prototype);
    view.keyboardPreferences = { getSnapshot: () => ({ swipeEnabled: true, hybridEnabled: true }) };
    const first = { value: 'hello', caret: 5, context: 'search' };
    view.keyboardWordComposition = {
        value: 'hello', context: 'search', end: 5, start: 0,
        segments: [swipe('hello', geometry())], pending: false,
    };
    view.getKeyboardTextSnapshot = () => ({ value: 'hellos', caret: 6, context: 'search' });
    view.recordKeyboardCompositionTap('s', first);
    assert.equal(view.keyboardWordComposition.segments.length, 2);
    assert.equal(view.keyboardWordComposition.segments[1].text, 's');
    assert.equal(view.keyboardWordComposition.value, 'hellos');

    view.recordKeyboardCompositionTap('x', { value: 'different', caret: 9, context: 'search' });
    assert.equal(view.keyboardWordComposition, null, 'Foreign input must invalidate the composition');

    view.keyboardWordComposition = {
        value: 'hello', context: 'search', end: 5, start: 0,
        segments: [swipe('hello', geometry())], pending: true,
    };
    view.recordKeyboardCompositionTap('x', { value: 'hello', caret: 5, context: 'welcome' });
    assert.equal(view.keyboardWordComposition, null, 'Welcome/search contexts must never be mixed');
});

test('an unresolved stroke plus tap and another stroke commits one complete word', () => {
    const positions = geometry();
    const state = { value: '', caret: 0, context: 'search' };
    const prefs = {
        swipeEnabled: true, hybridEnabled: true, automaticSpacing: true,
        contextualRecognition: true, visibleSuggestions: false,
    };
    const results = [];
    const view = Object.create(Rail.prototype);
    Object.assign(view, {
        keyboardPreferences: { getSnapshot: () => prefs },
        keyboard: { querySelectorAll: () => [] },
        keyboardWordComposition: null,
        swipeDecoder: {
            updateGeometry: () => undefined,
            decode: () => ({ word: null, candidates: [] }),
            decodeComposition: segments => {
                results.push(segments.map(s => s.kind));
                return { word: 'hello', disposition: 'confident', candidates: [{word:'hello'}] };
            },
        },
        getKeyboardTextSnapshot: () => ({ ...state }),
        setKeyboardText: (value, caret) => { state.value = value; state.caret = caret; },
        transitionModifier: () => undefined,
        onSound: () => undefined,
        clearKeyboardCandidates: () => undefined,
        showKeyboardCandidates: () => undefined,
        showKeyboardNextWordPredictions: () => undefined,
    });
    const first = { textSnapshot: { ...state } };
    view.commitKeyboardSwipe(stroke('he', positions), first);
    assert.equal(state.value, '', 'Unknown strokes must not invent or commit text');
    assert.equal(view.keyboardWordComposition.pending, true);

    state.value = 'l'; state.caret = 1;
    view.recordKeyboardCompositionTap('l', { value: '', caret: 0, context: 'search' });
    assert.equal(view.keyboardWordComposition.segments.length, 2);
    const next = { textSnapshot: { ...state } };
    view.commitKeyboardSwipe(stroke('lo', positions), next);
    assert.equal(state.value, 'hello ');
    assert.equal(state.caret, 6);
    assert.deepEqual(results, [['swipe','tap','swipe']]);
    assert.equal(view.keyboardWordComposition, null, 'Spacing ends the composition');
});

test('a stale target revision cannot receive a completed swipe', () => {
    let called = 0;
    const view = Object.create(Rail.prototype);
    view.keyboardPreferences = { getSnapshot: () => ({ swipeEnabled: true, hybridEnabled: true }) };
    view.getKeyboardTextSnapshot = () => ({ value: 'changed', caret: 7, context: 'search' });
    view.setKeyboardText = () => { called++; };
    view.commitKeyboardSwipe([{x:0,y:0},{x:30,y:30}], {
        textSnapshot: { value: 'old', caret: 3, context: 'search' },
    });
    assert.equal(called, 0);
});
test('a completed swipe can continue with taps and another stroke when spacing is off', () => {
    const positions = geometry();
    const state = { value: '', caret: 0, context: 'search' };
    const prefs = {
        swipeEnabled: true, hybridEnabled: true, automaticSpacing: false,
        contextualRecognition: true, visibleSuggestions: false,
    };
    const recorded = [];
    const view = Object.create(Rail.prototype);
    Object.assign(view, {
        keyboardPreferences: { getSnapshot: () => prefs },
        keyboard: { querySelectorAll: () => [] },
        keyboardWordComposition: null,
        swipeDecoder: {
            updateGeometry: () => undefined,
            decode: () => ({word:'hello', candidates:[{word:'hello'}]}),
            decodeComposition: segments => {
                recorded.push(segments.map(s => s.kind));
                return {word:'hellosworld', disposition:'confident', candidates:[{word:'hellosworld'}]};
            },
        },
        getKeyboardTextSnapshot: () => ({ ...state }),
        setKeyboardText: (value, caret) => {state.value=value;state.caret=caret},
        transitionModifier: () => undefined,
        onSound: () => undefined,
        clearKeyboardCandidates: () => undefined,
        showKeyboardCandidates: () => undefined,
        showKeyboardNextWordPredictions: () => undefined,
    });
    view.commitKeyboardSwipe(stroke('hello',positions), {textSnapshot:{...state}});
    assert.equal(state.value, 'hello');
    assert.equal(view.keyboardWordComposition.segments[0].kind, 'swipe');

    const previous = {...state};
    state.value='hellos';state.caret=6;
    view.recordKeyboardCompositionTap('s', previous);
    assert.deepEqual(view.keyboardWordComposition.segments.map(s=>s.kind), ['swipe','tap']);
    view.commitKeyboardSwipe(stroke('world',positions), {textSnapshot:{...state}});
    assert.equal(state.value,'hellosworld');
    assert.deepEqual(recorded,[['swipe','tap','swipe']]);
});

// #endregion
