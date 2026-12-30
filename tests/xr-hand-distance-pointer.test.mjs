import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { XRHandPointerLifecycleAuthority as Lifecycle } from '../site/src/xr/hands/XRHandPointerLifecycleAuthority.js';
import { XRHandConfirmGestureResolver as Confirm } from '../site/src/xr/hands/XRHandConfirmGestureResolver.js';
import { XRHandRayPointerSystem as Ray } from '../site/src/xr/hands/XRHandRayPointerSystem.js';

function handFixture() {
    const joints = new Map();
    const add = (name, x, y) => joints.set(name, { valid: true, radius: .008, position: new THREE.Vector3(x, y, 0) });
    add('index-finger-phalanx-proximal', 0, 0); add('index-finger-phalanx-intermediate', 0, .025);
    add('index-finger-phalanx-distal', 0, .045); add('index-finger-tip', 0, .065);
    add('thumb-tip', .07, .0045); add('middle-finger-tip', .05, .065);
    return { handedness: 'left', hasPriority: true, joints, capabilities: { pinchValid: true }, pinch: false };
}

test('ring requires separation, stable hold and release for exactly one extension', () => {
    const p = new Lifecycle(), h = handFixture(), thumb = h.joints.get('thumb-tip');
    p.update(h, false, 10); thumb.position.x = .018; p.update(h, false, 20);
    [60, 100, 140].forEach(t => p.update(h, false, t));
    assert.equal(p.left.togglePhase, 'qualified'); assert.equal(p.left.phase, 'retracted');
    thumb.position.x = .07; p.update(h, false, 160);
    assert.equal(p.left.phase, 'extending'); assert.equal(p.left.toggleCount, 1);
    [210, 260, 310, 360, 410].forEach(t => p.update(h, false, t));
    assert.equal(p.left.phase, 'extended'); assert.equal(p.left.toggleCount, 1);
});

test('short contact, capture, source reentry and sample gaps cannot activate ring', () => {
    const p = new Lifecycle(), h = handFixture(), thumb = h.joints.get('thumb-tip');
    p.update(h, false, 10); thumb.position.x = .018; p.update(h, false, 20);
    thumb.position.x = .07; p.update(h, false, 60); assert.equal(p.left.toggleCount, 0);
    p.update(h, false, 80); thumb.position.x = .018;
    [100, 140, 180, 220].forEach(t => p.update(h, true, t));
    thumb.position.x = .07; p.update(h, false, 240); assert.equal(p.left.toggleCount, 0);
    thumb.position.x = .018; p.update(h, false, 260); p.update(h, false, 400);
    thumb.position.x = .07; p.update(h, false, 420); assert.equal(p.left.toggleCount, 0);
    p.prepareSourceReentry('left'); thumb.position.x = .018;
    [440, 480, 520, 560].forEach(t => p.update(h, false, t)); assert.equal(p.left.toggleCount, 0);
});

test('controller takeover retracts, blocks extension and never auto-restores', () => {
    const p = new Lifecycle(); p.requestVisibility('left', 'extended', 10); p.forceControllerRetract('left', 50);
    assert.equal(p.requestVisibility('left', 'extended', 60), null);
    p.updateTransition(p.left, 130); p.clearControllerBlock('left'); assert.equal(p.left.phase, 'retracted');
});

test('thumb-middle confirmation needs fresh separation after eligibility loss', () => {
    const c = new Confirm(), h = handFixture(), middle = h.joints.get('middle-finger-tip'), thumb = h.joints.get('thumb-tip');
    const update = (phase = 'extended') => c.update(h, { phase }, { phase: 'pointing' }, 100);
    update(); thumb.position.copy(middle.position); assert.equal(update().justConfirmed, true);
    assert.equal(update().justConfirmed, false); update('retracted'); assert.equal(update().justConfirmed, false);
    thumb.position.x += .07; update(); thumb.position.copy(middle.position); assert.equal(update().justConfirmed, true);
});

function rayHarness() {
    const system = new Ray({ scene: new THREE.Scene() }), hand = handFixture();
    const a = { id: 'a', object: new THREE.Group(), activate() {}, handRayScroll: { step() {} } };
    const b = { id: 'b', object: new THREE.Group(), activate() {} };
    const registry = { candidate: a, getTargetById(id) { return [a, b].find(t => t.id === id); },
        raycastRegisteredTargets(_r, _roots, out) { out.length = 0; const target = this.candidate;
            target && out.push({ target, object: target.object, point: new THREE.Vector3(0, 0, -1) }); } };
    const queue = [], aim = { handedness: 'left', phase: 'pointing', origin: new THREE.Vector3(), rawDirection: new THREE.Vector3(0, 0, -1), resolvedDirection: new THREE.Vector3(0, 0, -1) };
    const update = t => system.update(hand, aim, { phase: 'extended' }, null, [], registry, null, queue, 1/72, t);
    return { system, hand, a, b, registry, queue, update };
}

test('pending pinch keeps original target when ray crosses another key', () => {
    const h = rayHarness(); h.update(10); h.update(60);
    h.hand.pinch = true; h.hand.pinchJustStarted = true; h.update(80); assert.equal(h.system.left.phase, 'pending');
    h.hand.pinchJustStarted = false; h.registry.candidate = h.b; h.update(110); assert.equal(h.system.left.targetId, 'a');
    h.hand.pinch = false; h.hand.pinchJustReleased = true; h.update(120);
    assert.deepEqual(h.queue.filter(e => e.action === 'activate').map(e => e.targetId), ['a']);
});

test('tracking failure cancels pinch without release activation', () => {
    const h = rayHarness(); h.update(10); h.update(60); h.hand.pinch = true; h.hand.pinchJustStarted = true; h.update(80);
    h.hand.pinchJustStarted = false; h.hand.capabilities.pinchValid = false; h.update(100);
    h.hand.capabilities.pinchValid = true; h.hand.pinch = false; h.hand.pinchJustReleased = true; h.update(120);
    assert.equal(h.queue.some(e => e.action === 'activate'), false);
});

test('single-frame pinch jitter does not activate and a deliberate hold activates once', () => {
    const h = rayHarness(); h.a.handRayScroll = null; h.update(10); h.update(60);
    h.hand.pinch = true; h.hand.pinchJustStarted = true; h.update(80);
    h.hand.pinchJustStarted = false; h.hand.pinch = false; h.hand.pinchJustReleased = true; h.update(94);
    assert.equal(h.queue.some(e => e.action === 'activate'), false);
    h.hand.pinchJustReleased = false; h.update(110);
    h.hand.pinch = true; h.hand.pinchJustStarted = true; h.update(130);
    h.hand.pinchJustStarted = false; h.update(160); h.update(180);
    assert.equal(h.queue.filter(e => e.action === 'activate').length, 1);
});

test('searching beam is visible and targeting strengthens feedback', () => {
    const h = rayHarness(); h.registry.candidate = null; h.update(10); const visual = h.system.visuals.get('left');
    assert.equal(visual.root.visible, true); assert.equal(visual.line.visible, true);
    const opacity = visual.line.material.opacity; h.registry.candidate = h.a; h.update(30);
    assert.ok(visual.line.material.opacity > opacity);
});

test('optional telekinesis rejects a jitter pinch and commits a qualified press once', () => {
    const setup = () => {
        const h = rayHarness();
        h.a.handRayTelekinesis = { ownsPinch: () => true, isEnabled: () => true, getSpaceRoot: () => h.a.object };
        h.update(10); h.update(60); h.hand.pinch = true; h.hand.pinchJustStarted = true; h.update(80);
        assert.equal(h.system.left.captureKind, 'telekinesis');
        h.hand.pinchJustStarted = false;
        return h;
    };
    const jitter = setup(); jitter.hand.pinch = false; jitter.hand.pinchJustReleased = true; jitter.update(94);
    assert.equal(jitter.queue.some(e => e.action === 'activate'), false);
    const hold = setup(); hold.update(110); hold.hand.pinch = false; hold.hand.pinchJustReleased = true; hold.update(130);
    assert.equal(hold.queue.filter(e => e.action === 'activate').length, 1);
});

test('changing an optional gesture policy preserves an unrelated general selection', () => {
    const h = rayHarness(); h.a.handRayScroll = null; h.update(10); h.update(60);
    h.hand.pinch = true; h.hand.pinchJustStarted = true; h.update(80); h.hand.pinchJustStarted = false; h.update(110);
    assert.equal(h.system.left.phase, 'selected');
    h.system.cancelPolicyLane('aboutArcDistanceRayEnabled', null, h.queue, 120);
    assert.equal(h.system.left.phase, 'selected');
    h.system.cancelPolicyLane('pinchTelekinesisRayEnabled', null, h.queue, 130);
    assert.equal(h.system.left.phase, 'selected');
});
