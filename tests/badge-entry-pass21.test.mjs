import test from 'node:test';
import assert from 'node:assert/strict';
import { JamOSWebGifBadgeRuntime } from '../site/src/badge/JamOSWebGifBadgeRuntime.js';

function createBadge() {
    const img = new EventTarget();
    const writes = [];
    const attributes = new Map();
    Object.assign(img, {
        dataset: {}, style: { setProperty() {} }, complete: true, naturalWidth: 0,
        setAttribute(name, value) { attributes.set(name, value); writes.push(value); },
        getAttribute(name) { return attributes.get(name) ?? null; },
        removeAttribute(name) { attributes.delete(name); writes.push(null); },
    });
    const runtime = new JamOSWebGifBadgeRuntime({
        animatedGifUrl: 'badge.gif', staticFirstFrameUrl: 'first-frame.svg',
    });
    runtime.mount(img);
    return { runtime, img, writes };
}

test('entry authorizes one image request and layout changes preserve the running GIF', () => {
    const { runtime, img, writes } = createBadge();
    runtime.setMode('xr-browser-web', 'startup-classification');
    runtime.setMode('web', 'bios-layout');
    assert.deepEqual(writes, []);
    runtime.activate();
    runtime.activate();
    runtime.setMode('web', 'portrait-recovery');
    runtime.setMode('xr-browser-web', 'same-browser-surface');
    assert.equal(img.dataset.jamosBadgeImage, 'waiting');
    img.naturalWidth = 320;
    img.dispatchEvent(new Event('load'));
    assert.equal(img.dataset.jamosBadgeImage, 'ready');
    assert.deepEqual(writes, ['badge.gif']);
});

test('the real image error selects one fallback and failed fallbacks remain hidden', () => {
    const { runtime, img, writes } = createBadge();
    runtime.activate();
    img.dispatchEvent(new Event('error'));
    img.dispatchEvent(new Event('error'));
    runtime.setMode('web', 'layout-sync');
    assert.deepEqual(writes, ['badge.gif', 'first-frame.svg']);
    assert.equal(img.dataset.jamosBadgeImage, 'failed');
});

test('immersive mode stops the GIF and a browser ownership change resumes it once', () => {
    const { runtime, img, writes } = createBadge();
    runtime.setMode('xr-vr');
    runtime.activate();
    runtime.setMode('xr-ar');
    assert.equal(img.getAttribute('src'), null);
    runtime.setMode('web');
    runtime.setMode('web');
    runtime.setMode('xr-vr');
    runtime.setMode('xr-ar');
    runtime.setMode('xr-browser-web');
    assert.deepEqual(writes, [null, 'badge.gif', null, 'badge.gif']);
    assert.equal(runtime.getReport().presentation, 'browser');
});
