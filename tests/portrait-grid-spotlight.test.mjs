import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePortraitGridSpotlightBand } from '../site/src/web/portrait/PortraitGridSpotlight.js';

const viewport = { left: 0, top: 0, width: 747, height: 1450 };
const frame = { x: 96, y: 447, w: 554, h: 423 };
const next = { x: 96, y: 966, w: 554, h: 423 };
test('the screenshot gap owns the glow, rather than the next card title', () => {
    const band = resolvePortraitGridSpotlightBand({ frame, next, viewport });
    assert.equal(band.y, 918);
    assert(band.y - band.height / 2 > 870);
    assert(band.y + band.height / 2 < 966);
});
test('Y and scale extremes remain inside the gap and repeated updates are stable', () => {
    [-3, -.3, 0, 1.28, 3].forEach(offsetY => [.25, .66, 1, 3].forEach(scale => {
        const input = { frame, next, viewport, offsetY, scale, pixelsPerUnit: 180 };
        const band = resolvePortraitGridSpotlightBand(input);
        assert(band.height > 0);
        assert(band.y - band.height / 2 >= 870);
        assert(band.y + band.height / 2 <= 966);
        Array.from({ length: 120 }, () => assert.deepEqual(resolvePortraitGridSpotlightBand(input), band));
    }));
});
test('spacing and scrolling move the band with the actual visible edges', () => {
    const band = resolvePortraitGridSpotlightBand({ frame, next: { ...next, y: 1066 }, viewport });
    assert.equal(band.y, 968);
    const shifted = resolvePortraitGridSpotlightBand({ frame: { ...frame, y: 347 }, next: { ...next, y: 866 }, viewport });
    assert.equal(shifted.y, 818);
});
test('the last card reuses the preceding gap and overlapping cards have no glow over text', () => {
    const last = resolvePortraitGridSpotlightBand({ frame: { ...next, y: 600 }, previous: { ...frame, y: 81 }, viewport });
    assert.equal(last.y, 1071);
    const overlapping = resolvePortraitGridSpotlightBand({ frame, next: { ...next, y: 800 }, viewport });
    assert.equal(overlapping.height, 0);
});
