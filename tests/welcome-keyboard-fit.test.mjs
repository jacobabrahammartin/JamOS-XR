import test from 'node:test';
import assert from 'node:assert/strict';
import { JamOSWebSearchCardRail } from '../site/src/web/search-card-rail/JamOSWebSearchCardRail.js';

function fixture({ orientation = 'landscape', top = 112, fieldHeight = 30, controlsHeight = 68 } = {}) {
    const properties = new Map();
    const field = { offsetTop: 0, offsetHeight: fieldHeight };
    const controls = { dataset: {}, style: {
        setProperty: (key, value) => properties.set(key, value),
        getPropertyValue: key => properties.get(key) ?? '',
    }, getBoundingClientRect: () => ({ top, bottom: top + controlsHeight }) };
    const host = Object.assign(Object.create(JamOSWebSearchCardRail.prototype), {
        welcomeTarget: { closest: selector => selector === '.boot-controls-wrap' ? controls : field },
        root: { hidden: false, dataset: { orientation } },
        keyboard: { offsetHeight: 140 }, welcomeSystemKey: { offsetHeight: 24 }, inputMode: 'jamos',
    });
    globalThis.window = { innerHeight: 333, visualViewport: { offsetTop: 0, height: 333 } };
    return { host, controls, properties };
}

test('landscape leaves the field still when it already clears the keyboard', () => {
    const { host, controls, properties } = fixture();
    host.fitWelcomeInputAboveKeyboard();
    assert.equal(controls.dataset.welcomeKeyboardFit, 'input');
    assert.equal(properties.get('--welcome-input-shift'), '0px');
});

test('landscape moves only as far as the field needs, independently of button height', () => {
    const { host, properties } = fixture({ top: 145, controlsHeight: 140 });
    host.fitWelcomeInputAboveKeyboard();
    assert.equal(properties.get('--welcome-input-shift'), '-26px');
    host.fitWelcomeInputAboveKeyboard();
    assert.equal(properties.get('--welcome-input-shift'), '-26px');
    window.visualViewport.height = 400;
    host.fitWelcomeInputAboveKeyboard();
    assert.equal(properties.get('--welcome-input-shift'), '0px');
});

test('landscape uses the visible viewport offset and native keyboard geometry', () => {
    const { host, properties } = fixture({ top: 145 });
    host.inputMode = 'system';
    window.visualViewport = { height: 210, offsetTop: 10 };
    host.fitWelcomeInputAboveKeyboard();
    assert.equal(properties.get('--welcome-input-shift'), '0px');
    window.visualViewport.height = 190;
    host.fitWelcomeInputAboveKeyboard();
    assert.equal(properties.get('--welcome-input-shift'), '-19px');
});

test('portrait retains the existing complete-controls fit policy', () => {
    const { host, controls, properties } = fixture({ orientation: 'portrait' });
    host.fitWelcomeInputAboveKeyboard();
    assert.equal(controls.dataset.welcomeKeyboardFit, 'controls');
    assert.equal(properties.get('--welcome-input-shift'), '-31px');
});
