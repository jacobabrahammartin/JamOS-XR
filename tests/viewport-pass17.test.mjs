import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { JamOSViewportCoordinator, VIEWPORT_POLICY, createViewportSnapshot } from '../site/src/web/viewport/JamOSViewportCoordinator.js';

function makeRuntime(validate = () => 'valid') {
    let input = { width: 805, height: 333, nativeOrientation: 'landscape', generation: 0 };
    let frameId = 0;
    const frames = new Map();
    const applied = [];
    const read = () => createViewportSnapshot({
        innerWidth: input.width, innerHeight: input.height,
        canvasWidth: input.width, canvasHeight: input.height,
        nativeOrientation: input.nativeOrientation,
        policy: VIEWPORT_POLICY.HANDHELD_LANDSCAPE,
        presentationGeneration: input.generation,
    });
    const coordinator = new JamOSViewportCoordinator({
        read, validate, apply: snapshot => applied.push(snapshot.presentationGeneration),
        present: () => {}, requestFrame: task => (frames.set(++frameId, task), frameId),
        cancelFrame: id => frames.delete(id), setTimer: task => task(), clearTimer: () => {},
    });
    const frame = () => {
        const tasks = [...frames.values()];
        frames.clear();
        tasks.forEach(task => task());
    };
    const settle = () => Array.from({ length: 12 }, frame);
    const notify = (next, reason) => {
        input = { ...input, ...next };
        coordinator.notify(reason);
    };
    return { coordinator, applied, frame, frames, notify, settle };
}

const portrait = { width: 383, height: 720, nativeOrientation: 'portrait' };
const landscape = { width: 805, height: 333, nativeOrientation: 'landscape' };
test('a card collection change invalidates landscape geometry before its cover is released', () => {
    const runtime = makeRuntime();
    runtime.notify({ ...portrait, generation: 1 }, 'initial');
    runtime.notify(landscape, 'orientation');
    runtime.frame();
    runtime.frame();
    const staleValidation = [...runtime.frames.values()][0];
    assert.equal(runtime.coordinator.report.phase, 'validating');
    runtime.notify({ generation: 2 }, 'presentation');
    staleValidation();
    assert.equal(runtime.coordinator.report.cover, 'restoring');
    runtime.settle();
    assert.equal(runtime.coordinator.report.committed.presentationGeneration, 2);
    assert.equal(runtime.coordinator.report.cover, 'hidden');
    assert.deepEqual(runtime.applied, [1, 2]);
});

test('same-size layout changes reconcile and a return visit supersedes pending work', () => {
    const runtime = makeRuntime();
    runtime.notify({}, 'initial');
    runtime.settle();
    runtime.notify({ generation: 1 }, 'presentation');
    const obsolete = [...runtime.frames.values()][0];
    runtime.notify({ generation: 2 }, 'presentation');
    obsolete();
    runtime.settle();
    assert.deepEqual(runtime.applied, [0, 2]);
    assert.equal(runtime.coordinator.report.committed.presentationGeneration, 2);
    assert.equal(runtime.coordinator.report.cover, 'hidden');
});

test('navigation in portrait applies only the latest destination on landscape return', () => {
    const runtime = makeRuntime();
    runtime.notify(portrait, 'initial');
    runtime.notify({ generation: 1 }, 'presentation');
    runtime.notify({ generation: 2 }, 'presentation');
    runtime.settle();
    assert.deepEqual(runtime.applied, []);
    assert.equal(runtime.coordinator.report.cover, 'portrait');
    runtime.notify(landscape, 'orientation');
    runtime.settle();
    assert.deepEqual(runtime.applied, [2]);
    assert.equal(runtime.coordinator.report.cover, 'hidden');
});

test('reapplying an unchanged viewport is bounded and exposes the failed invariant', () => {
    const runtime = makeRuntime(() => 'card-projection-mismatch');
    runtime.notify(portrait, 'initial');
    runtime.notify(landscape, 'orientation');
    runtime.settle();
    assert.deepEqual(runtime.applied, [0, 0]);
    assert.equal(runtime.coordinator.report.error, 'card-projection-mismatch');
    assert.equal(runtime.coordinator.report.cover, 'restoring');
    assert.equal(runtime.frames.size, 0);
});

const main = readFileSync(new URL('../site/src/main.js', import.meta.url), 'utf8');
const slice = (start, end) => main.slice(main.indexOf(start), main.indexOf(end));
const placementSource = slice('function readWebCardPlacement(', 'function validateWebViewport(');
const projectsSource = slice('function syncBrowserProjectsPath(', 'function updateBackVisibility()');
const syncSource = slice('function onBrowserCardContentChange(', 'function syncBrowserProjectsPath(');

test('Projects Grid → folder Rail → Projects Grid restores the current collection and More row', () => {
    const calls = [];
    const rail = {
        gridCols: 3, length: 10, mode: 'grid', sub: null,
        getActiveProjectsSubdirKey() { return this.sub; },
        enterProjectsSubdirectory(sub) { this.sub = sub; this.mode = 'rail'; this.length = 4; ctx.onBrowserCardContentChange('rail', 0); },
        exitProjectsSubdirectory(options) {
            this.sub = null; this.mode = 'grid'; this.length = 10;
            ctx.onBrowserCardContentChange('grid', options.restoreMoreIndex ? 9 : 0);
        },
    };
    const ctx = vm.createContext({
        rail, layout: 'grid', scrollState: { targetRow: 3 }, lastGridItemCount: 10,
        usesBrowserVerticalLayout: () => true,
        setLayout(mode) { ctx.layout = mode; calls.push(mode); },
        requestWebPresentation() { calls.push('reconcile'); },
        videoModalSystem: null, __syncRailInputLock() {}, webSearchCardRail: null, webSearchPendingRestore: null,
    });
    vm.runInContext(syncSource + projectsSource + '\nsyncBrowserProjectsPath("unity")', ctx);
    assert.deepEqual([ctx.layout, rail.mode, ctx.scrollState.targetRow, ctx.lastGridItemCount], ['rail', 'rail', 0, 4]);
    vm.runInContext('syncBrowserProjectsPath("ux")', ctx);
    assert.equal(rail.sub, 'ux');
    vm.runInContext('syncBrowserProjectsPath(null)', ctx);
    assert.deepEqual([ctx.layout, rail.mode, ctx.scrollState.targetRow, ctx.lastGridItemCount], ['grid', 'grid', 3, 10]);
    assert.equal(calls.at(-1), 'reconcile');
});

function readPlacement({ rootY = 1.2, bottom = 280, pose = 'settled', cardLayout = 'rail', key = 'committed', peekShift = 0, search = null } = {}) {
    const scrollState = { targetRow: 0, currentWorldY: rootY - peekShift, targetWorldY: rootY - peekShift };
    const rail = {
        layout: cardLayout, object3d: { position: { y: rootY } },
        getWebBrowsingPoseState: () => pose,
        getCardFramePageRect: () => ({ rect: { x: 20, y: bottom - 110, w: 300, h: 110 } }),
    };
    return vm.runInNewContext(placementSource + '\nreadWebCardPlacement({ key: "committed", height: 333 })', {
        committedWebAnchor: { key, row: 0, rootY: 1.2, frame: { frameBottom: 280 } },
        rail, scrollState, layout: 'rail', router: { path: 'projects' }, camera: {}, getWebLayoutCardIndex: () => 0,
        badgeImg: { style: { top: '52px', width: '132px' } }, badgeDock: { systemOverviewActive: false },
        document: { getElementById: () => ({ textContent: 'Switch to Grid' }) }, webSearchCardRail: search,
        webSearchPeekAppliedY: peekShift, webSearchPeekScale: 1,
        WEB_BADGE_ALPHA_TOP: .40, WEB_BADGE_ALPHA_BOTTOM: .576,
    });
}

test('visual invariants reject finite displacements and detect unfamiliar card lists', () => {
    assert.equal(readPlacement().result, 'valid');
    assert.equal(readPlacement({ rootY: -40 }).result, 'card-root-mismatch');
    assert.equal(readPlacement({ bottom: 480 }).result, 'card-projection-mismatch');
    assert.equal(readPlacement({ cardLayout: 'grid' }).result, 'layout-mode-disagreement');
    assert.equal(readPlacement({ key: 'previous' }).result, 'card-anchor-superseded');
});

test('current viewport recovery permits intentional Zenith and unfinished entrance poses', () => {
    assert.equal(readPlacement({ bottom: 380, pose: 'zenith' }).result, 'valid');
    assert.equal(readPlacement({ bottom: 380, pose: 'animating' }).result, 'valid');
});

test('temporary Peek offset does not contaminate the committed rail root', () => {
    const peek = { rootY: 41.2, peekShift: 40, search: { isOpen: () => true } };
    assert.equal(readPlacement({ ...peek, bottom: 280 }).result, 'valid');
    assert.equal(readPlacement({ ...peek, bottom: 430 }).result, 'card-projection-mismatch');
});

test('viewport rebase releases the presentation frame without losing the authored scale', () => {
    const source = main.slice(main.indexOf('function releaseWebSearchPeekFrameForViewport('),
        main.indexOf('function applyWebViewportGeometry('));
    const rail = { object3d: { position: { y: 5 }, scale: { x: .5, copy(other) { this.x = other.x; }, clone() { return { x: this.x }; } } } };
    const context = vm.createContext({ rail, webSearchPeekAppliedY: 4, webSearchPeekOffsetY: 4,
        webSearchPeekScale: .5, webSearchPeekBaseScale: { x: 1 }, webSearchInterfacePeek: true });
    vm.runInContext(source + '\nreleaseWebSearchPeekFrameForViewport()', context);
    assert.equal(rail.object3d.position.y, 1);
    assert.equal(rail.object3d.scale.x, 1);
    assert.equal(context.webSearchPeekAppliedY, 0);
    assert.equal(context.webSearchPeekBaseScale.x, 1);
});
