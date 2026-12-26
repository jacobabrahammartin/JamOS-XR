import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JamOSInteractionSurface } from '../site/src/input/JamOSInteractionSurface.js';
import { JamOSKeyboardPointerSession } from '../site/src/web/keyboard/JamOSKeyboardPointerSession.js';
import { JamOSKeyboardGestureRouter } from '../site/src/web/keyboard/JamOSKeyboardGestureRouter.js';

const surface = { dataset: { jamosInteractionSurface: 'keyboard' } };
const pointer = (pointerId, path = [], overrides = {}) => ({ pointerId,
    composedPath: () => path, clientX: 20, clientY: 20, timeStamp: 1,
    pressure: .5, button: 0, pointerType: 'touch', preventDefault() {}, ...overrides });

test('keyboard and application contacts coexist and retain origin while crossing surfaces', () => {
    const ownership = new JamOSInteractionSurface();
    ownership.begin(pointer(1, [surface]));
    ownership.begin(pointer(2));
    assert.equal(ownership.ownsKeyboard(pointer(1)), true);
    assert.equal(ownership.ownsKeyboard(pointer(2, [surface])), false);
    assert.equal(ownership.ownsKeyboard(pointer(3, [surface])), true, 'hover uses current surface');
    ownership.dispose();
});

test('terminal propagation retains ownership after the contact map is released', async () => {
    const ownership = new JamOSInteractionSurface();
    ownership.begin(pointer(4, [surface]));
    const end = pointer(4);
    ownership.end(end);
    await Promise.resolve();
    assert.equal(ownership.contacts.size, 0);
    assert.equal(ownership.ownsKeyboard(end), true);
    ownership.dispose();
});

test('a reused pointer cannot be deleted by the previous terminal cleanup', async () => {
    const ownership = new JamOSInteractionSurface();
    ownership.begin(pointer(8));
    ownership.end(pointer(8));
    ownership.begin(pointer(8, [surface]));
    await Promise.resolve();
    assert.equal(ownership.ownsKeyboard(pointer(8)), true);
    ownership.dispose();
});

function fixture(capture = 'unavailable') {
    const view = new EventTarget();
    const document = new EventTarget();
    document.defaultView = view;
    document.visibilityState = 'visible';
    const root = new EventTarget();
    root.ownerDocument = document;
    const key = { dataset: { code: 'KeyH', action: 'append' }, closest() { return this; } };
    root.contains = value => value === key;
    root.setPointerCapture = () => { if (capture === 'unavailable') throw Error('capture unavailable'); };
    root.hasPointerCapture = () => capture === 'available';
    root.releasePointerCapture = () => {};
    const router = new JamOSKeyboardGestureRouter();
    const results = [], endings = [];
    const sessions = new Map();
    const controller = new JamOSKeyboardPointerSession(root, {
        sessions, router, available: () => true,
        begin: (event, key) => router.begin(event, key, { swipeEnabled: true }),
        contact() {}, move() {}, end: session => endings.push(session.status),
        finish: outcome => results.push(outcome),
    });
    return { root, key, controller, results, endings, sessions, view };
}

test('capture failure retains a complete stroke through window tracking', () => {
    const f = fixture();
    f.controller.begin(pointer(5, [], { target: f.key }));
    f.controller.move(pointer(5, [], { clientX: 120 }));
    f.controller.finish(pointer(5, [], { clientX: 150 }));
    assert.equal(f.results[0].kind, 'word');
    assert.equal(f.results[0].points.at(-1).x, 150);
    assert.equal(f.controller.report().captureFallbacks, 1);
    assert.equal(f.sessions.size, 0);
    f.controller.dispose();
});

test('an unrelated pointer release does not clear the typing contact or its trail', () => {
    const f = fixture();
    f.controller.begin(pointer(5, [], { target: f.key }));
    f.controller.finish(pointer(6));
    assert.equal(f.controller.active.pointerId, 5);
    assert.equal(f.endings.length, 0);
    f.controller.dispose();
});

test('capture loss cancels once; delayed release cannot commit a partial word', () => {
    const f = fixture('available');
    f.controller.begin(pointer(5, [], { target: f.key }));
    f.controller.move(pointer(5, [], { clientX: 120 }));
    f.controller.captureLost(pointer(5, [], { target: f.root }));
    f.controller.finish(pointer(5));
    assert.equal(f.results.length, 0);
    assert.equal(f.endings.length, 1);
    assert.equal(f.controller.report().last.reason, 'lostpointercapture');
    f.controller.dispose();
});

test('window blur cancels the contact and disposed controllers stop observing events', () => {
    const f = fixture();
    f.controller.begin(pointer(5, [], { target: f.key }));
    f.view.dispatchEvent(new Event('blur'));
    assert.equal(f.controller.report().last.reason, 'window-blur');
    assert.equal(f.sessions.size, 0);
    f.controller.dispose();
    f.view.dispatchEvent(new Event('blur'));
    assert.equal(f.controller.report().cancelled, 1);
});
