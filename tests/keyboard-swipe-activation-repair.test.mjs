import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { JamOSSwipeDecoder } from '../site/src/web/keyboard/JamOSSwipeDecoder.js';
import { JamOSKeyboardGestureRouter } from '../site/src/web/keyboard/JamOSKeyboardGestureRouter.js';
import { JamOSKeyboardPreferenceStore } from '../site/src/web/keyboard/JamOSKeyboardPreferences.js';

// #region PWA Preview swipe activation and mobile gesture regression fixtures
function geometry() {
    const positions = new Map();
    ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].forEach((row, r) =>
        [...row].forEach((letter, c) =>
            positions.set(letter, { x: 35 * c + 14 * r, y: 42 + r * 42 })));
    // One unusually close physical pair must not control all tolerances.
    positions.set('p', { x: positions.get('o').x + 8, y: positions.get('o').y });
    return positions;
}

function gesture(word, centers, deviation = 0) {
    const path = [...word.replace(/(.)\1+/g, '$1')].map((letter, index) => {
        const center = centers.get(letter);
        return {
            x: center.x + Math.sin(index * 7 + 3) * deviation,
            y: center.y + Math.cos(index * 3 + 1) * deviation,
        };
    });
    const result = [];
    path.forEach((end, i) => {
        if (i) for (let fraction = 1; fraction < 5; fraction++) {
            const start = path[i - 1];
            result.push({
                x: start.x + (end.x - start.x) * fraction / 5,
                y: start.y + (end.y - start.y) * fraction / 5,
            });
        }
        result.push(end);
    });
    return result;
}

function pointer(x, y = 0, overrides = {}) {
    return { pointerId: 17, clientX: x, clientY: y, pressure: .5,
        timeStamp: x, ...overrides };
}

function key(code = 'KeyH') {
    return { dataset: { code, action: 'append' } };
}
// #endregion

// #region Setting propagation and touch ownership
test('enabling swipe updates the shared preference snapshot independently of suggestions', () => {
    const store = new JamOSKeyboardPreferenceStore();
    const observed = [];
    const unsubscribe = store.subscribe(preferences => observed.push({
        swipe: preferences.swipeEnabled,
        suggestions: preferences.visibleSuggestions,
        appearance: preferences.appearance,
    }));
    store.update({ swipeEnabled: true, visibleSuggestions: false, appearance: 'original' });
    assert.deepEqual(observed.at(-1), { swipe: true, suggestions: false, appearance: 'original' });
    unsubscribe();
});

test('the active keyboard owns touch gestures across hinges without disabling Settings scroll', () => {
    const css = readFileSync(new URL('../site/assets/web/search-card-rail.css', import.meta.url), 'utf8');
    assert.match(css, /\.jamos-search-keyboard\[data-swipe-enabled="true"\]\s*\{\s*touch-action:\s*none;/);
    assert.doesNotMatch(css, /(?:body|html)\[data-swipe-enabled="true"\]\s*\{\s*touch-action:\s*none;/);
});

test('letter gestures become swipes only when enabled; disabled restores original cancellation', () => {
    const router = new JamOSKeyboardGestureRouter();
    const enabled = router.begin(pointer(0), key(), { swipeEnabled: true });
    router.move(enabled, pointer(60));
    assert.equal(router.finish(enabled, pointer(85)).kind, 'word');
    const disabled = router.begin(pointer(0), key(), { swipeEnabled: false });
    router.move(disabled, pointer(60));
    assert.equal(router.finish(disabled, pointer(85)).kind, 'cancelled');
});

test('coalesced input includes the event endpoint and long paths retain their middle', () => {
    const router = new JamOSKeyboardGestureRouter();
    const session = router.begin(pointer(0), key(), { swipeEnabled: true });
    for (let i = 1; i <= 350; i++) {
        const x = 3 * i;
        router.move(session, pointer(x, Math.sin(i / 16) * 15, {
            getCoalescedEvents: () => [pointer(x - 1, Math.sin(i / 16) * 15)],
        }));
    }
    const result = router.finish(session, pointer(1050, 1, { getCoalescedEvents: () => [] }));
    assert.equal(result.kind, 'word');
    assert.ok(result.points.length <= 160);
    assert.equal(result.points[0].x, 0);
    assert.equal(result.points.at(-1).x, 1050);
    assert.ok(result.points[Math.floor(result.points.length / 2)].x > 200);
});

test('a rapid swipe ending at pointerup keeps its endpoint without move events', () => {
    const router = new JamOSKeyboardGestureRouter();
    const session = router.begin(pointer(0), key(), { swipeEnabled: true });
    const result = router.finish(session, pointer(50, 13));
    assert.equal(result.kind, 'word');
    assert.equal(result.points.at(-1).x, 50);
});
// #endregion

// #region Non-ideal hand-drawn gesture decoding
test('closely spaced keys no longer reject all off-center finger swipes', () => {
    const centers = geometry();
    const decoder = new JamOSSwipeDecoder();
    decoder.updateGeometry(centers);
    for (const deviation of [8, 12, 16]) {
        for (const word of ['hello', 'world', 'water', 'liquid', 'keyboard', 'developer', 'jamos']) {
            const result = decoder.decode(gesture(word, centers, deviation));
            assert.equal(result.word, word, word + ', contact deviation=' + deviation);
        }
    }
});

test('word decoding is independent of visible suggestions and hybrid input', () => {
    const centers = geometry();
    const decoder = new JamOSSwipeDecoder();
    decoder.updateGeometry(centers);
    const result = decoder.decode(gesture('hello', centers, 9));
    assert.equal(result.word, 'hello');
    assert.ok(result.confidence > 0);
});
// #endregion
