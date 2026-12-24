import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createViewportSnapshot, JamOSViewportCoordinator, VIEWPORT_POLICY } from "../site/src/web/viewport/JamOSViewportCoordinator.js";
import { isPortraitWebViewport, resolvePortraitCardProfile, resolvePortraitRailY,
    resolvePortraitVisibility, resolvePortraitWelcome, remapGridFocus, resolvePortraitRailDepth, resolvePortraitRailSpacing } from "../site/src/web/portrait/JamOSPortraitLayout.js";

const mobile = VIEWPORT_POLICY.HANDHELD_LANDSCAPE;
const snapshot = (width, height, nativeOrientation, overrides = {}) => createViewportSnapshot({
    innerWidth: width, innerHeight: height, canvasWidth: width, canvasHeight: height,
    nativeOrientation, policy: mobile, allowPortrait: true, ...overrides,
});
test("only the handheld browser/PWA authority activates portrait, not aspect ratio", () => {
    const p = snapshot(360, 720, "portrait");
    assert(p.ready && !p.blocked && !p.settledPortrait && isPortraitWebViewport(p));
    [VIEWPORT_POLICY.DESKTOP, VIEWPORT_POLICY.XR_BROWSER, VIEWPORT_POLICY.IMMERSIVE].forEach(policy => {
        assert.equal(isPortraitWebViewport(snapshot(360, 720, "portrait", { policy })), false);
    });
    assert(snapshot(360, 720, "portrait", {allowPortrait: false}).blocked);
    assert(snapshot(360, 720, "landscape").ready);
    assert.equal(snapshot(360, 720, "portrait", {canvasWidth: 720, canvasHeight: 360}).orientation, "landscape");
    const visible = snapshot(360, 720, "portrait", {startupVisualViewport: {width:360,height:630,offsetTop:20,scale:1}});
    assert.equal(visible.startup.height, 630);
    assert.equal(visible.startup.top, 20);
    const ime = snapshot(360, 720, "portrait", {startupVisualViewport: {width:360,height:310,offsetTop:0,scale:1}});
    assert.equal(ime.startup.height,720);
});
test("interrupted orientations fence stale work without a rotate cover", () => {
    let current = snapshot(360,720,"portrait");
    let id = 0;
    const frames = new Map(), timers = new Map(), applied = [], covers = [];
    const coordinator = new JamOSViewportCoordinator({
        read: () => current, apply: s => applied.push(s.key), validate: () => "valid",
        present: cover => covers.push(cover), requestFrame: fn => (frames.set(++id,fn),id),
        cancelFrame: id => frames.delete(id), setTimer: fn => (timers.set(++id,fn),id),
        clearTimer: id => timers.delete(id)
    });
    const flush = () => Array.from({length: 20}, () => {
        const batch = [...frames.values(), ...timers.values()];
        frames.clear(); timers.clear(); batch.forEach(fn => fn());
    });
    coordinator.notify("initial"); flush();
    assert.equal(coordinator.report.phase, "stable");
    for (let i = 0; i < 40; i++) {
        current = snapshot(720,360,"landscape");
        coordinator.notify("screen-orientation");
        const stale = [...frames.values(), ...timers.values()];
        current = snapshot(360,720,"portrait", {presentationGeneration:i+1});
        coordinator.notify("screen-orientation");
        stale.forEach(fn => fn()); flush();
        assert.equal(coordinator.report.committed.key,current.key);
        assert.equal(coordinator.report.phase,"stable");
    }
    current = snapshot(720,360,"landscape"); coordinator.notify("screen-orientation"); flush();
    assert.equal(coordinator.report.committed.key,current.key);
    assert(covers.every(cover => cover === "hidden"));
    assert.equal(applied.length,82);
});
test("grid uses exactly one centered column, fitted frame and non-overlapping vertical stride", () => {
    [320,360,412,480].forEach(width => [480,640,800,960].forEach(height => {
        const profile = resolvePortraitCardProfile({
            width,height,top:190,bottom:height-50,pixelsPerUnit:height/6.5,
            authoredScale:1,gridScale:.88,frameWidth:4.7,frameHeight:2.6,
            mode:"grid",cameraY:1,cameraDistance:5
        });
        assert(profile.frameTop >= 190-.01);
        assert(profile.frameBottom <= height-50);
        assert(profile.factor * .88 * 4.7 * profile.pixelsPerUnit <= width*.90+.01);
        const frameHeight = profile.frameBottom-profile.frameTop;
        assert(profile.gridStride*profile.pixelsPerUnit > frameHeight);
    }));
    assert.deepEqual(remapGridFocus(4,8,1),{index:4,row:4});
    assert.deepEqual(remapGridFocus(4,8,3),{index:4,row:1});
});
test("rail preserves the authored depth distances, all home cards, and advances toward the upper vanishing point", () => {
    const p = resolvePortraitCardProfile({
        width:360,height:720,top:190,bottom:665,pixelsPerUnit:110,
        authoredScale:1,gridScale:.88,frameWidth:4.7,frameHeight:2.6,
        mode:"rail",cameraY:1,cameraDistance:5,visibleCount:7
    });
    const centers = Array.from({length:7},(_,i) => {
        const z = -1.2 * Math.pow(i,1.4);
        const y = resolvePortraitRailY(p,i,z,2.56)+p.centerY;
        assert(resolvePortraitVisibility(i,7,"home"));
        return p.viewportHeight*.5-(y-p.cameraY)*p.pixelsPerUnit*p.cameraDistance/(p.cameraDistance-z);
    });
    centers.slice(1).forEach((y,i) => assert(y < centers[i] && y >= p.top));
    assert(Math.abs(centers[0]-p.centerPx)<1e-8);
    assert(!resolvePortraitVisibility(5,20,"projects"));
});
test("portrait Rail deepens only the handheld stack while preserving the focus plane", () => {
    assert.equal(resolvePortraitRailDepth(0), 0);
    assert.equal(resolvePortraitRailDepth(-1.2), -9.6);
    assert.equal(resolvePortraitRailSpacing(2.2), 13.200000000000001);
});
test("portrait welcome dimensions preserve two-line fit and safe controls", () => {
    [320,360,412,480].forEach(width => {
        const {layout,ripple} = resolvePortraitWelcome({width,height:720});
        assert(parseInt(layout.helloWidthCss)<=width);
        assert(layout.helloHeightPx>width/4);
        assert(layout.controlsMaxWidthPx<=width);
        assert(ripple.visibleWidth<=width);
    });
});
test("the exact spectrum maps retain loader bounds and registered tier dimensions", () => {
    for (const [tier,w,h] of [["mobile",1536,448],["fallback",768,224]]) {
        for (const part of ["border","fill"]) {
            const bytes=readFileSync(new URL(`../site/textures/welcome-v111/hello-${part}-portrait-${tier}.png`,import.meta.url));
            assert.equal(bytes.readUInt32BE(16),w); assert.equal(bytes.readUInt32BE(20),h);
            assert.equal(bytes[25],2); // RGB transport, alpha reconstructed by existing decoder.
        }
    }
});
