import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import { JamOSWebSearchCardRail as Rail } from '../site/src/web/search-card-rail/JamOSWebSearchCardRail.js';
import { WebSearchCardRailLifecycleMachine as Machine, WEB_SEARCH_RAIL_EVENT as E,
    WEB_SEARCH_RAIL_EFFECT as F } from '../site/src/web/search-card-rail/WebSearchCardRailLifecycleMachine.js';

const proto = Rail.prototype;

function closeView(peek) {
    const lifecycle = new Machine();
    lifecycle.dispatch(E.OPEN);
    lifecycle.dispatch(E.OPEN_COMPLETE);
    const calls = [];
    const root = {
        dataset: { interfacePeek: String(peek) }, classList: { add() {}, remove() {} },
        setAttribute() {}, hidden: false,
    };
    const view = Object.assign(Object.create(proto), {
        lifecycle, root, interfacePeek: peek, preferredInterfacePeek: peek,
        welcomeTarget: null, closeReason: '', controller: { dispatch: () => calls.push('cancel') },
        voice: { cancel() {} }, searchInput: { blur() {} },
        cancelResultMotion() {}, clearPressedKeys() {}, armLifecycleCompletion() {},
        cancelLifecycleCompletion() {}, onPresentationReleaseStart() { calls.push('restore'); },
        onPresentationReleased() { calls.push('release'); },
        releaseWelcomeContext() {}, activator: { focus() {} }, returnFocus: null,
        controlsHandle: { hidden: !peek }, peekButton: { setAttribute() {}, title: '' },
        setControlsExpanded(value) { calls.push(`controls:${value}`); },
        onInterfacePeekChange(value) { calls.push(`peek:${value}`); },
        updateResultSelectionVisuals() {}, syncWheelShift() {}, syncPeekChrome() {},
    });
    return { view, lifecycle, calls, root };
}

test('close holds Peek geometry until the keyboard is hidden, then restores it on next open', () => {
    const oldDocument = globalThis.document, oldWindow = globalThis.window;
    const classes = new Set(['jamos-search-card-rail-active', 'jamos-search-interface-peek']);
    globalThis.document = { body: { classList: {
        toggle: (name, value) => value ? classes.add(name) : classes.delete(name),
        remove: (...names) => names.forEach(name => classes.delete(name)),
    } } };
    globalThis.window = { dispatchEvent() {} };
    try {
        const {view, lifecycle, calls, root} = closeView(true);
        lifecycle.dispatch(E.CLOSE);
        view.applyLifecycleEffects([F.BEGIN_CLOSE], 'close-control');
        assert.equal(view.interfacePeek, true);
        assert.equal(root.dataset.interfacePeek, 'true');
        assert.equal(view.preferredInterfacePeek, true);
        assert(classes.has('jamos-search-interface-peek'));
        assert(!calls.some(call => call.startsWith('controls:')));

        lifecycle.dispatch(E.CLOSE_COMPLETE);
        view.applyLifecycleEffects([F.UNMOUNT], 'close-control');
        assert.equal(root.hidden, true);
        assert.equal(view.interfacePeek, false);
        assert.equal(view.preferredInterfacePeek, true);
        assert(!classes.has('jamos-search-interface-peek'));
        assert(calls.indexOf('peek:false') < calls.indexOf('restore'));
        lifecycle.dispatch(E.OPEN);
        view.setInterfacePeek(view.preferredInterfacePeek);
        assert.equal(view.interfacePeek, true);
    } finally {
        globalThis.document = oldDocument; globalThis.window = oldWindow;
    }
});

test('Non-Peek exit never enters Peek, and opening retains Non-Peek', () => {
    const oldDocument = globalThis.document, oldWindow = globalThis.window;
    globalThis.document = { body: { classList: { remove() {} } } };
    globalThis.window = { dispatchEvent() {} };
    try {
        const {view, lifecycle, calls} = closeView(false);
        lifecycle.dispatch(E.CLOSE);
        view.applyLifecycleEffects([F.BEGIN_CLOSE], 'close-control');
        lifecycle.dispatch(E.CLOSE_COMPLETE);
        view.applyLifecycleEffects([F.UNMOUNT], 'close-control');
        assert.equal(view.preferredInterfacePeek, false);
        assert(!calls.some(call => call.startsWith('peek:')));
        lifecycle.dispatch(E.OPEN);
        view.setInterfacePeek(view.preferredInterfacePeek);
        assert.equal(view.interfacePeek, false);
    } finally {
        globalThis.document = oldDocument; globalThis.window = oldWindow;
    }
});

test('Back in Peek navigates a parent without closing; root Back closes', () => {
    const calls = [];
    const view = Object.assign(Object.create(proto), {
        manualSectionRoute: null, controller: { getQuery: () => '' }, interfacePeek: true,
        onNavigateBack: () => { calls.push('parent'); return true; },
        onSound: () => calls.push('sound'), close: () => calls.push('close'),
    });
    view.backFromManualSection();
    assert.deepEqual(calls, ['parent', 'sound']);
    view.onNavigateBack = () => false;
    view.backFromManualSection();
    assert.deepEqual(calls, ['parent', 'sound', 'close']);
    view.controller.getQuery = () => 'projects';
    view.onNavigateBack = () => { throw Error('typed search must keep its existing Back path'); };
    view.backFromManualSection();
    assert.deepEqual(calls, ['parent', 'sound', 'close', 'close']);
});

test('close and query-clear controls are distinct and the clear control sits inside the field', () => {
    const source = fs.readFileSync(new URL('../site/src/web/search-card-rail/JamOSWebSearchCardRail.js', import.meta.url), 'utf8');
    const css = fs.readFileSync(new URL('../site/assets/web/search-card-rail.css', import.meta.url), 'utf8');
    assert.match(source, /inputField\.append\(this\.searchInput, this\.clearQueryButton\)/);
    assert.match(source, /this\.closeButton\.addEventListener\('click', \(\) => this\.close\('close-control'\)\)/);
    assert.match(source, /this\.clearQueryButton\.hidden = !this\.searchInput\.value/);
    assert.match(css, /\.jamos-search-input-clear span\s*\{[^}]*border-radius: 50%/s);
});

test('XR spatial keyboard exposes a dedicated animated close target', () => {
    const source = fs.readFileSync(new URL('../site/src/xr/spatial-keyboard/SpatialCardRailKeyboardXR.js', import.meta.url), 'utf8');
    const layout = fs.readFileSync(new URL('../site/src/xr/spatial-keyboard/SpatialCardRailKeyboardLayout.js', import.meta.url), 'utf8');
    assert.match(source, /SpatialCardRailKeyboardCloseHit/);
    assert.match(source, /id: "spatial-card-rail-keyboard-close"/);
    assert.match(source, /this\.dismiss\(\);/);
    assert.match(source, /this\.options\.onDismiss\?\.\("keyboard-close-control"\)/);
    assert.match(layout, /keyboardCloseInteractionPriority: 965/);
});
