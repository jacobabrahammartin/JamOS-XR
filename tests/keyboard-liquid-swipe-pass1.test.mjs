import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JamOSKeyboardGestureRouter } from '../site/src/web/keyboard/JamOSKeyboardGestureRouter.js';
import { JamOSSwipeDecoder, resampleGesture, bandedGestureDistance } from '../site/src/web/keyboard/JamOSSwipeDecoder.js';
import { DEFAULT_KEYBOARD_PREFERENCES, normalizeKeyboardPreferences } from '../site/src/web/keyboard/JamOSKeyboardPreferences.js';

// #region Synthetic, deterministic gesture fixtures
function qwertyGeometry() {
    const rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
    const points = new Map();
    rows.forEach((letters, row) => [...letters].forEach((letter, i) =>
        points.set(letter, { x: 42 * i + row * 19, y: 42 + row * 45 })));
    return points;
}

function stroke(word, geometry) {
    const letters = [...word.replace(/(.)\1+/g, '$1')].map(ch => geometry.get(ch));
    const points = [];
    letters.forEach((current, i) => {
        if (i) for (let j = 1; j < 8; j++) {
            const last = letters[i - 1], t = j / 8;
            points.push({ x: last.x + (current.x - last.x) * t, y: last.y + (current.y - last.y) * t });
        }
        points.push(current);
    });
    return points;
}

function fakePointer(x, y, pointerId = 7) {
    return { clientX: x, clientY: y, pointerId, timeStamp: 1234, pressure: .5 };
}

function fakeKey(code, action = 'append') { return { dataset: { code, action } }; }
// #endregion

test('original keyboard remains the safe default and saved false survives normalization', () => {
    assert.equal(DEFAULT_KEYBOARD_PREFERENCES.appearance, 'original');
    assert.equal(DEFAULT_KEYBOARD_PREFERENCES.swipeEnabled, false);
    const saved = normalizeKeyboardPreferences({ appearance: 'glass', swipeEnabled: false, volume: 0, trailMaterial: 'water' });
    assert.equal(saved.appearance, 'glass');
    assert.equal(saved.swipeEnabled, false);
    assert.equal(saved.volume, 0);
    assert.equal(normalizeKeyboardPreferences({ appearance: 'not-real' }).appearance, 'original');
});

test('tap is preserved; swipe is classified only when explicitly enabled', () => {
    const router = new JamOSKeyboardGestureRouter();
    const prefs = { swipeEnabled: true, escShortcutsEnabled: true, spacebarScrubEnabled: true, backspaceGestureEnabled: true };
    const tap = router.begin(fakePointer(10, 10), fakeKey('KeyH'), prefs);
    assert.equal(router.finish(tap, fakePointer(13, 13)).kind, 'tap');
    const glide = router.begin(fakePointer(10, 10), fakeKey('KeyH'), prefs);
    router.move(glide, fakePointer(55, 20));
    assert.equal(router.finish(glide, fakePointer(80, 20)).kind, 'word');
    const disabled = router.begin(fakePointer(10, 10), fakeKey('KeyH'), { ...prefs, swipeEnabled: false });
    assert.equal(router.finish(disabled, fakePointer(100, 10)).kind, 'cancelled');
});

test('ESC, spacebar and backspace gesture ownership is isolated', () => {
    const router = new JamOSKeyboardGestureRouter();
    const prefs = { swipeEnabled: true, escShortcutsEnabled: true, spacebarScrubEnabled: true, backspaceGestureEnabled: true };
    assert.equal(router.finish(router.begin(fakePointer(5, 5), fakeKey('Escape'), prefs), fakePointer(65, 5)).kind, 'shortcut');
    assert.equal(router.finish(router.begin(fakePointer(5, 5), fakeKey('Backspace'), prefs), fakePointer(-35, 5)).kind, 'delete');
    assert.equal(router.finish(router.begin(fakePointer(5, 5), fakeKey('Space'), prefs, { welcomeCaretAvailable: true }), fakePointer(70, 5)).kind, 'scrub');
    assert.equal(router.finish(router.begin(fakePointer(5, 5), fakeKey('Space'), prefs), fakePointer(70, 5)).kind, 'cancelled');
});

test('decoder recognizes representative words with hidden suggestions and the actual layout geometry', () => {
    const geometry = qwertyGeometry();
    const decoder = new JamOSSwipeDecoder();
    decoder.updateGeometry(geometry);
    for (const word of ['hello','world','water','liquid','keyboard','developer','development','jamos','swipe','typing']) {
        const decoded = decoder.decode(stroke(word, geometry));
        assert.equal(decoded.word, word, `Swipe for ${word} was not ranked first`);
        assert.ok(decoded.confidence > 0);
    }
    assert.equal(decoder.decode(stroke('elop', geometry), { prefix: 'dev' }).word, 'develop');
    assert.equal(decoder.decode([], {}).disposition, 'unknown');
});

test('path resampling and bounded DTW are deterministic', () => {
    const points = [{ x: 0, y: 0 }, { x: 12, y: 12 }, { x: 40, y: 17 }];
    const a = resampleGesture(points);
    assert.equal(a.length, 28);
    assert.equal(bandedGestureDistance(a, a, 32), 0);
});
// #endregion
