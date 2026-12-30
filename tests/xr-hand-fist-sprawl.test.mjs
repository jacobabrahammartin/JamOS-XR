import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../site/src/xr/hands/XRHandSprawlGestureResolver.js', import.meta.url), 'utf8');
const presentation = await readFile(new URL('../site/src/xr/hands/XRHandPresentationAuthority.js', import.meta.url), 'utf8');

test('fist then sprawl is the only authored presentation command sequence', () => {
    assert.match(source, /sealedFistHoldMs:\s*45/);
    assert.match(source, /maxAuthorizedFistHoldMs:\s*520/);
    assert.match(source, /minSprawlCommitMs:\s*24/);
    assert.match(source, /maxSprawlCommitMs:\s*160/);
    assert.match(source, /minExpansionVelocityPerSecond:\s*2\.40/);
    assert.match(source, /record\.phase = XR_HAND_SPRAWL_GESTURE_PHASE\.SPRAWL_ARMED;/);
    assert.match(source, /type: "manual-fist-sprawl-commit"/);
    assert.match(source, /record\.phase = XR_HAND_SPRAWL_GESTURE_PHASE\.RELEASE_REQUIRED;/);
    assert.doesNotMatch(source, /if \(this\.contactsHeld\(record\)\)/);
    assert.doesNotMatch(source, /contact-chord-fast-sprawl-commit/);
});

test('presentation command lane is latched once and requires a fresh fist', () => {
    assert.match(source, /XR_HAND_SPRAWL_GESTURE_PHASE\.SPRAWL_ARMED,\s*\n\s*XR_HAND_SPRAWL_GESTURE_PHASE\.RELEASE_REQUIRED/);
    assert.match(source, /case XR_HAND_SPRAWL_GESTURE_PHASE\.RELEASE_REQUIRED:/);
    assert.match(source, /metrics\.openScore <= PROFILE\.rearmOpenScoreMax/);
    assert.match(source, /record\.lastObservation = "fist-authorization-expired"/);
    assert.match(presentation, /manual-fist-sprawl-commit/);
    assert.match(presentation, /toggleManualVisibility\(event\?\.handedness, nowMs, "manual-fist-sprawl"\)/);
});

