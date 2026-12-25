import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JamOSViewportCoordinator, VIEWPORT_PHASE as P, VIEWPORT_POLICY as S, createViewportSnapshot, resolveNativeOrientation } from '../site/src/web/viewport/JamOSViewportCoordinator.js';
import { resolveAboutLayout } from '../site/src/web/about/JamOSAboutLayout.js';

const handset = (w, h, changes = {}) => ({
    innerWidth: w, innerHeight: h, canvasWidth: w, canvasHeight: h,
    nativeOrientation: w > h ? 'landscape' : 'portrait', policy: S.HANDHELD_LANDSCAPE,
    pixelRatio: 2.75, presentation: 'windowed', ...changes,
});
const landscape = handset(805,333);
const portrait = handset(412,720);

// Deterministic frame/timer simulation. Retained callbacks can be deliberately
// delivered after cancellation to test the revision fence independently of RAF.
function harness(initial = landscape, validate = () => true) {
    let input = initial, nextId = 0;
    const frames = new Map(), timers = new Map(), retired = new Map();
    const applied = [], presented = [], invalidated = [], states = [];
    const cancel = (map, id) => { retired.set(id,map.get(id)); map.delete(id); };
    const coordinator = new JamOSViewportCoordinator({
        read: () => createViewportSnapshot(input),
        apply: (snapshot, meta) => applied.push({ snapshot, meta }),
        present: (cover, snapshot) => presented.push({ cover, snapshot }),
        validate, invalidate: revision => invalidated.push(revision),
        publish: report => states.push(report),
        requestFrame: fn => (frames.set(++nextId, fn),nextId),
        cancelFrame: id => cancel(frames,id),
        setTimer: fn => (timers.set(++nextId, fn),nextId),
        clearTimer: id => cancel(timers,id),
    });
    const flush = map => { const pending = [...map.values()]; map.clear(); pending.forEach(fn => fn()); };
    const frame = () => flush(frames);
    const timer = () => flush(timers);
    const settle = () => { Array.from({length:8},()=>{ timer(); frame(); }); };
    const change = (data, reason = 'resize') => { input = data; coordinator.notify(reason); };
    return { coordinator, frames, timers, retired, applied, presented, invalidated, states, frame, timer, settle, change,
        sample: data => { input = data; }, start: () => { coordinator.notify('initial'); settle(); } };
}

test('snapshots are immutable, use the untransformed CSS canvas and preserve DPR separately', () => {
    const s = createViewportSnapshot(handset(805,333,{canvasWidth:804, canvasHeight:332,pixelRatio:3}));
    assert.ok(Object.isFrozen(s));
    assert.deepEqual([s.width,s.height,s.top,s.bottom,s.pixelRatio],[804,332,0,332,3]);
    assert.equal(s.orientation,'landscape');
    assert.ok(s.ready);
});
test('native orientation resolves type before legacy angle; absent native data uses aspect', () => {
    assert.equal(resolveNativeOrientation('landscape-secondary',0),'landscape');
    assert.equal(resolveNativeOrientation('portrait-primary',90),'portrait');
    assert.equal(resolveNativeOrientation(undefined,-90),'landscape');
    assert.equal(resolveNativeOrientation(undefined,180),'portrait');
    assert.equal(resolveNativeOrientation(undefined,undefined),'unknown');
    assert.ok(createViewportSnapshot(handset(805,333,{nativeOrientation:'unknown'})).ready);
});
test('physical portrait cannot be unblocked by an IME-shortened landscape-shaped viewport', () => {
    const s = createViewportSnapshot(handset(412,260,{nativeOrientation:'portrait'}));
    assert.ok(s.blocked);
    assert.ok(!s.ready);
});
test('disagreement between CSS canvas, inner viewport and native orientation stays covered', () => {
    [handset(805,333,{canvasWidth:412,canvasHeight:720}),
     handset(412,720,{canvasWidth:805,canvasHeight:333,nativeOrientation:'landscape'}),
     handset(805,333,{nativeOrientation:'portrait'}),
     handset(412,412,{nativeOrientation:'landscape'})].map(createViewportSnapshot).forEach(s => {
        assert.ok(s.blocked);
        assert.ok(!s.ready);
    });
});
test('unsupported portrait boot never applies portrait scene geometry or schedules polling', () => {
    const h = harness(portrait); h.start();
    assert.equal(h.coordinator.phase,P.PORTRAIT_BLOCKED);
    assert.equal(h.coordinator.cover,'portrait');
    assert.equal(h.applied.length,0);
    assert.equal(h.frames.size+h.timers.size,0);
});
test('orientation-only notification reproduces and fixes the original missing-window-resize race', () => {
    const h = harness(portrait); h.start(); h.change(landscape,'screen-orientation');
    assert.equal(h.coordinator.cover,'restoring');
    h.frame();
    assert.equal(h.applied.length,0);
    h.frame();
    assert.equal(h.applied.length,0);
    assert.equal(h.coordinator.cover,'restoring');
    h.timer();
    assert.equal(h.applied.length,1);
    assert.equal(h.coordinator.phase,P.VALIDATING);
    assert.equal(h.coordinator.committed,null);
    assert.equal(h.coordinator.cover,'restoring');
    h.frame();
    assert.equal(h.coordinator.phase,P.STABLE);
    assert.equal(h.coordinator.cover,'hidden');
    assert.equal(h.coordinator.committed.height,333);
});
test('canvas ResizeObserver alone can complete recovery when resize is absent', () => {
    const h = harness(portrait); h.start();
    h.change(handset(805,333,{canvasWidth:412,canvasHeight:720}),'orientation');
    assert.equal(h.coordinator.phase,P.SETTLING);
    assert.equal(h.coordinator.cover,'restoring');
    h.change(landscape,'canvas-box'); h.settle();
    assert.equal(h.coordinator.phase,P.STABLE);
    assert.equal(h.coordinator.committed.width,805);
    assert.equal(h.applied.length,1);
});
test('orientationchange arriving before geometry is safe and final visual-viewport event is sufficient', () => {
    const h = harness(portrait); h.start();
    h.change(portrait,'orientation');
    h.change(handset(805,333,{nativeOrientation:'portrait'}),'visual-viewport');
    assert.notEqual(h.coordinator.cover,'hidden');
    h.change(landscape,'visual-viewport'); h.settle();
    assert.equal(h.coordinator.phase,P.STABLE);
    assert.equal(h.applied.length,1);
});
test('rapid rotation cancels a queued transaction even when its old callback executes', () => {
    const h = harness(); h.start(); h.change(portrait,'orientation');
    h.change(landscape,'orientation'); const obsolete = [...h.frames.keys()][0];
    h.change(portrait,'orientation'); h.change(handset(854,415),'orientation');
    const newest = [...h.frames.keys()][0];
    h.retired.get(obsolete)?.();
    assert.ok(h.frames.has(newest));
    h.settle();
    assert.deepEqual(h.applied.map(a=>a.snapshot.height),[333,415]);
    assert.equal(h.coordinator.cover,'hidden');
});
test('portrait interruption after apply but before validation never exposes the rejected landscape revision', () => {
    const h = harness(portrait); h.start(); h.change(landscape,'screen-orientation');
    h.frame(); h.frame(); h.timer();
    assert.equal(h.coordinator.phase,P.VALIDATING);
    const obsolete = [...h.frames.keys()][0];
    h.change(portrait,'orientation');
    h.retired.get(obsolete)?.();
    assert.equal(h.coordinator.cover,'portrait');
    assert.equal(h.coordinator.committed,null);
    h.change(handset(854,415),'screen-orientation'); h.settle();
    assert.equal(h.coordinator.committed.height,415);
});
test('re-sampling catches dimensions changing without another event', () => {
    const h = harness(portrait); h.start(); h.change(landscape,'orientation');
    h.frame(); h.sample(handset(854,415)); h.settle();
    assert.equal(h.applied.length,1);
    assert.equal(h.coordinator.committed.height,415);
});
test('covered recovery waits out a burst of unstable geometry and settles without further events', () => {
    const h = harness(portrait);
    h.start();
    h.change(landscape, 'orientation');
    Array.from({ length: 12 }, (_, index) => {
        h.sample(handset(806 + index, 333));
        h.frame();
    });
    assert.equal(h.coordinator.phase, P.RECOVERING);
    assert.equal(h.coordinator.cover, 'restoring');
    assert.equal(h.applied.length, 0);
    assert.equal(h.frames.size, 0);
    assert.equal(h.timers.size, 1);

    h.sample(handset(805, 333, { canvasHeight: 900 }));
    h.timer();
    assert.equal(h.frames.size, 0);
    assert.equal(h.timers.size, 1);
    h.sample(landscape);
    h.timer();
    h.frame();
    h.frame();
    assert.equal(h.coordinator.cover, 'restoring');
    h.timer();
    assert.equal(h.coordinator.phase, P.VALIDATING);
    h.frame();
    assert.equal(h.coordinator.phase, P.STABLE);
    assert.equal(h.coordinator.cover, 'hidden');
    assert.deepEqual(h.applied.map(({ snapshot }) => snapshot.height), [333]);
    assert.equal(h.frames.size + h.timers.size, 0);
});
test('a return to portrait stops recovery and fences a canceled retry', () => {
    const h = harness(portrait);
    h.start();
    h.change(handset(805, 333, { canvasHeight: 900 }), 'orientation');
    Array.from({ length: 12 }, h.frame);
    const retry = [...h.timers.keys()][0];
    assert.equal(h.coordinator.phase, P.RECOVERING);
    h.change(portrait, 'orientation');
    h.retired.get(retry)?.();
    assert.equal(h.coordinator.cover, 'portrait');
    assert.equal(h.applied.length, 0);
    assert.equal(h.frames.size + h.timers.size, 0);
});
test('visual viewport keyboard/pinch-only events and duplicates do not rebuild scene', () => {
    const h = harness(); h.start();
    Array.from({length:10},()=>h.change(landscape,'visual-viewport')); h.settle();
    assert.equal(h.applied.length,1);
    assert.equal(h.frames.size+h.timers.size,0);
});
test('ordinary browser chrome resize burst retains one trailing apply, old timers cannot schedule frames', () => {
    const h = harness(); h.start();
    h.change(handset(805,340)); const obsolete = [...h.timers.keys()][0];
    [346,355,360,377].forEach(height=>h.change(handset(805,height)));
    h.retired.get(obsolete)?.();
    assert.equal(h.frames.size,0);
    assert.equal(h.timers.size,1);
    h.settle(); assert.deepEqual(h.applied.map(a=>a.snapshot.height),[333,377]);
});
test('fullscreen enter/exit with equal layout dimensions is still a distinct presentation revision', () => {
    const h = harness(); h.start();
    h.change({...landscape,presentation:'fullscreen'},'fullscreen'); h.settle();
    h.change(landscape,'fullscreen'); h.settle();
    assert.deepEqual(h.applied.map(a=>a.snapshot.presentation),['windowed','fullscreen','windowed']);
    assert.ok(h.presented.some(p=>p.cover==='restoring'));
    assert.equal(h.coordinator.cover,'hidden');
});
test('landscape-primary to secondary refreshes even without a size change (safe-area ownership)', () => {
    const h = harness({...landscape,nativeType:'landscape-primary',angle:90}); h.start();
    h.change({...landscape,nativeType:'landscape-secondary',angle:270},'screen-orientation');
    h.settle(); assert.equal(h.applied.length,2);
});
test('desktop and Quest portrait-shaped panels retain their unrestricted existing policy', () => {
    [S.DESKTOP,S.XR_BROWSER].forEach(policy=>{
        const h = harness({...portrait,policy}); h.start();
        assert.equal(h.coordinator.phase,P.STABLE);
        assert.equal(h.coordinator.cover,'hidden');
        assert.equal(h.applied[0].snapshot.height,720);
    });
});
test('immersive takeover cancels pending browser commits and browser exit resumes', () => {
    const h = harness(); h.start(); h.change(handset(805,350));
    h.change({...portrait,policy:S.IMMERSIVE},'xr-session'); h.settle();
    assert.equal(h.coordinator.phase,P.SUSPENDED);
    assert.equal(h.applied.length,1);
    h.change(landscape,'immersive-exit'); h.settle();
    assert.equal(h.coordinator.phase,P.STABLE);
    assert.equal(h.applied.length,2);
});
test('resume with previously missed orientation/viewport signal reconciles even if size is unchanged', () => {
    const h = harness(); h.start();
    h.change(landscape,'resume'); h.settle();
    h.change(handset(854,415),'pageshow'); h.settle();
    assert.equal(h.applied.length,3);
    assert.equal(h.coordinator.committed.height,415);
});
test('zero-size transient is bounded and retried by a real signal, not by perpetual polling', () => {
    const h = harness(handset(0,0,{nativeOrientation:'unknown'})); h.coordinator.notify('initial');
    Array.from({length:20},h.frame);
    assert.equal(h.coordinator.phase,P.FAILED);
    assert.equal(h.frames.size,0);
    assert.equal(h.applied.length,0);
    h.change(landscape,'canvas-box'); h.settle();
    assert.equal(h.coordinator.phase,P.STABLE);
});
test('validation never reveals unvalidated state and retries are bounded', () => {
    let valid = false;
    const h = harness(portrait,()=>valid); h.start(); h.change(landscape,'orientation');
    h.settle();
    assert.equal(h.coordinator.phase,P.FAILED);
    assert.equal(h.coordinator.cover,'restoring');
    assert.equal(h.coordinator.committed,null);
    assert.equal(h.frames.size,0);
    valid=true; h.change(landscape,'canvas-box'); h.settle();
    assert.equal(h.coordinator.phase,P.STABLE);
    assert.equal(h.coordinator.cover,'hidden');
});
test('About band geometry after repeated rotation is identical to a direct landscape load', () => {
    const h = harness(); h.start();
    const bands = (s,mode) => resolveAboutLayout({width:s.width,height:s.height,headerBottom:70,hudTop:s.height-64,
        mobile:true,fullscreen:s.presentation==='fullscreen',mode,badgeWidth:mode==='grid'?112:132,searchHeight:30});
    const expected = ['rail','grid'].map(mode=>bands(h.coordinator.committed,mode));
    Array.from({length:10},()=>{h.change(portrait,'orientation');h.change(landscape,'orientation');h.settle();});
    assert.deepEqual(['rail','grid'].map(mode=>bands(h.coordinator.committed,mode)),expected);
});

// Execute the actual production dependency-ordered adapter with instrumented
// systems. This catches out-of-order integration and verifies no state reset.
const main = readFileSync(new URL('../site/src/main.js',import.meta.url),'utf8');
const peekFrameAdapter = main.slice(main.indexOf('function releaseWebSearchPeekFrameForViewport('),main.indexOf('function applyWebViewportGeometry('));
const adapter = main.slice(main.indexOf('function applyWebViewportGeometry('),main.indexOf('function validateWebViewport('));
const anchorAdapter = main.slice(main.indexOf('function commitWebCardAnchor('),main.indexOf('function getRailBaselineY('));
const sourceHarness = mode => {
    const order = [], scrollState={targetRow:2,targetWorldY:-5,currentWorldY:-7};
    const rail={object3d:{position:{y:-7}},getZenithExpandedIndex:()=>-1,setGridOffsetY(){}};
    const ctx=vm.createContext({document:{documentElement:{dataset:{}}}, VIEWPORT_POLICY:S, isPortraitWebViewport:()=>false, order,scrollState,rail,layout:mode,route:'about',isMobile:true,
        isAboutWebLayoutActive:()=>true,applyXRBrowserWebViewportStability:()=>order.push('surface'),
        invalidateRendererRectCache:()=>{},_cachedMp3SlidePx:0,_cachedPlaylistSlidePx:0,_cachedLayoutSlidePx:0,_cachedBackSlidePx:0,
        camera:{aspect:0,updateProjectionMatrix(){order.push('camera')}},xrReferenceCamera:{updateProjectionMatrix(){}},
        renderer:{getPixelRatio:()=>1.25,getSize(v){Object.assign(v,{x:412,y:720})},setSize(){order.push('renderer')},domElement:{}},
        viewportRendererSize:{},computeAdaptivePixelRatio:()=>1.25,composer:{setSize(){order.push('composer')}},
        syncTTSOrbOverlayCanvasBounds(){},window:{},bloom:{resolution:{set(){}}},
        skillsBackdrop:null,sectionVisuals:null,applyResponsiveHudLayout:()=>order.push('hud'),
        applyXRBrowserWebShellFit(){},syncAboutWebOwnership(){order.push('zenith-profile')},
        timelineUI:{handleViewportChange(){order.push('timeline')},fitAboutTimelineCards(){order.push('timeline-fit')}},
        applyTimeline3DResponsiveLayout(){},getGridOffsetForState:()=>.11,committedWebAnchor:null,
        computeRowBounds(){order.push('grid');scrollState.targetWorldY=2.3},
        usesBrowserVerticalLayout:()=>true,solveWebFrameY:()=> (order.push('rail'),{rootY:1.8}),
        applyBadgeStyle:()=>order.push('badge'),badgeDock:{animateToRoute(){order.push('dock')}},webBadgeFramePlayer:{syncOverlayNow(){}},
        webSearchCardRail:{syncActivatorAnchor(){order.push('search')},isOpen:()=>true,syncWorkspaceGeometry(){order.push('keyboard')}},
        settingsUI:{updateCursorVisibility(){}}, webSearchPeekAppliedY:0, webSearchPeekOffsetY:0,
        webSearchPeekScale:1, webSearchPeekBaseScale:null, webSearchInterfacePeek:false,
    });
    vm.runInContext(anchorAdapter+peekFrameAdapter+adapter+'\napplyWebViewportGeometry({width:805,height:333},{covered:true})',ctx);
    return {order,rail,scrollState,ctx};
};
['rail','grid'].forEach(mode=>test(`actual adapter: ${mode} synchronizes projection, HUD, timeline, card and search in dependency order`,()=>{
    const {order,rail,scrollState,ctx}=sourceHarness(mode);
    assert.deepEqual(order.slice(0,9),['surface','camera','renderer','composer','hud','zenith-profile','timeline',mode,'badge']);
    assert.ok(order.indexOf('search')>order.indexOf('dock'));
    assert.equal(rail.object3d.position.y,scrollState.targetWorldY);
    assert.equal(scrollState.currentWorldY,scrollState.targetWorldY);
    assert.equal(scrollState.targetRow,2);
    assert.equal(ctx.route,'about');
    assert.equal(ctx.camera.aspect,805/333);
}));
test('all orientation sources rendezvous at one coordinator and deferred work is revision fenced',()=>{
    assert.match(main,/observeViewport\("orientation"\)/);
    assert.match(main,/observeViewport\("screen-orientation"\)/);
    assert.match(main,/observeViewport\("visual-viewport"\)/);
    assert.match(main,/observeViewport\("fullscreen"\)/);
    assert.match(main,/new ResizeObserver\(observeViewport\("canvas-box"\)\)/);
    assert.match(main,/generation === webPresentationGeneration && viewportWorkIsCurrent\(revision\)/);
    assert.match(main,/webPresentationWorkIsCurrent\(work\) && this\.fitMobileTimelineCardsIfNeeded\(\)/);
    assert.doesNotMatch(main,/this\.boundScheduleCheck|_viewportResizeDebounceT/);
});
test('only hidden orientation recovery disables layout geometry transitions; search still owns the IME viewport',()=>{
    const css=readFileSync(new URL('../site/assets/index.css',import.meta.url),'utf8');
    const search=readFileSync(new URL('../site/src/web/search-card-rail/JamOSWebSearchCardRail.js',import.meta.url),'utf8');
    assert.match(css,/html\[data-jamos-viewport-rebase\] :is\(#timeline-ui, #badge-gif, #jamos-search-card-rail-open\)/);
    assert.match(main,/report\.cover !== "hidden" && \[VIEWPORT_PHASE.COMMITTING, VIEWPORT_PHASE.VALIDATING\]/);
    assert.match(search,/const geometry = this\.getLayoutViewport\(\)/);
    assert.match(search,/const visual = window\.visualViewport/);
    assert.match(main,/getLayoutViewport: getWebLayoutViewport/);
});

test('native orientation disagreement is sampled until silently settled without another event', () => {
    const h=harness(portrait); h.start();
    h.change(handset(805,333,{nativeOrientation:'portrait'}),'orientation');
    h.frame(); h.sample(landscape); h.settle();
    assert.equal(h.applied.length,1);
    assert.equal(h.coordinator.phase,P.STABLE);
    assert.equal(h.coordinator.cover,'hidden');
});

test('handheld startup bounds use the visible window while the canvas remains taller', () => {
    const snapshot = createViewportSnapshot(handset(805, 333, { canvasHeight: 555 }));
    assert.equal(snapshot.height, 555);
    assert.deepEqual(snapshot.startup, { width: 805, height: 333, left: 0, right: 805, top: 0, bottom: 333 });
});

test('startup accepts coherent toolbar geometry and rejects stale portrait or pinch measurements', () => {
    const input = handset(805, 333, { canvasHeight: 555 });
    const baseline = createViewportSnapshot(input);
    const toolbar = createViewportSnapshot({ ...input, startupVisualViewport: { width: 805, height: 265, offsetTop: 12, scale: 1 } });
    assert.notEqual(toolbar.key, baseline.key);
    assert.equal(toolbar.startup.top, 12);
    assert.equal(toolbar.startup.bottom, 277);
    const stale = createViewportSnapshot({ ...input, startupVisualViewport: { width: 383, height: 720, offsetTop: 120, scale: 1 } });
    const pinch = createViewportSnapshot({ ...input, startupVisualViewport: { width: 805, height: 265, offsetTop: 12, scale: 2 } });
    assert.deepEqual(stale.startup, baseline.startup);
    assert.deepEqual(pinch.startup, baseline.startup);
    assert.equal(stale.key, baseline.key);
    assert.equal(pinch.key, baseline.key);
});

test('forty interrupted rotations never commit an obsolete quiet-window callback', () => {
    const h = harness();
    h.start();
    Array.from({length:40}, (_, index) => {
        h.change(portrait, 'orientation');
        h.change(handset(805, 333 + index), 'orientation');
        h.frame(); h.frame();
        const obsolete = [...h.timers.keys()][0];
        assert.equal(h.applied.length, 1);
        h.change(portrait, 'orientation');
        h.retired.get(obsolete)?.();
        assert.equal(h.applied.length, 1);
        assert.equal(h.coordinator.cover, 'portrait');
    });
    h.change(landscape, 'orientation');
    h.settle();
    assert.equal(h.coordinator.cover, 'hidden');
    assert.deepEqual(h.applied.map(a => a.snapshot.height), [333, 333]);
});

test('a silent late geometry change restarts confirmation before revealing landscape', () => {
    const h = harness(portrait); h.start();
    h.change(landscape,'orientation');
    h.frame(); h.frame();
    h.sample(handset(805, 400));
    h.timer();
    assert.equal(h.applied.length,0);
    assert.equal(h.coordinator.cover,'restoring');
    h.settle();
    assert.equal(h.coordinator.committed.height,400);
    assert.equal(h.applied.length,1);
});
