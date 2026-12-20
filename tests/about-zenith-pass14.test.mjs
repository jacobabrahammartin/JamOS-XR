import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveAboutZenithProfile, resolveAboutZenithBounds, fitAboutZenithScale,
    resolveAboutZenithScale, roundedAboutFrameContour, buildAboutTimelineClip } from '../site/src/web/about/JamOSAboutZenith.js';

const configurations = [
    ['desktop',1280,720,'windowed'], ['desktop',1920,1080,'fullscreen'],
    ['mobile',805,333,'windowed'], ['mobile',854,415,'fullscreen'],
    ['mobile',360,740,'windowed'], ['mobile',412,915,'fullscreen'],
    ['mobile',1024,450,'fullscreen'], ['desktop',740,500,'windowed'],
];

const project = (center, d, scale, b) => ({
    x: ((center.x + d.x*scale)/(center.w + d.w*scale)+1)*b.width/2,
    y: (1-(center.y + d.y*scale)/(center.w+d.w*scale))*b.height/2
});
configurations.flatMap(([device,width,height,presentation]) => ['rail','grid'].map(layout =>
    test(`${device} ${width}x${height} ${presentation} ${layout}: fits projected corners and custom resize`, () => {
        const profile = resolveAboutZenithProfile({device,width,height,presentation});
        assert.ok(profile.startsWith(device));
        const insets = {left: 18, right: 9, top: 5, bottom: 15};
        const b = resolveAboutZenithBounds({profile,width,height,layout,insets});
        assert.ok(b.left >= 18 && b.right <= width-9 && b.bottom <= height-15);
        // Two card orientations and distances: perspective changes W across
        // the authored frame, not merely a symmetric screen-space rectangle.
        [5, 8].forEach(w => {
            const center = {x: (2*b.cx/width-1)*w, y: (1-2*b.cy/height)*w, w};
            const corners = [-1,1].flatMap(x => [-1,1].map(y => ({
                x: x*1.8*height/width, y: y*.86, w: .12*x+.17*y
            })));
            const max = fitAboutZenithScale({center,directions:corners,bounds:b});
            assert.ok(Number.isFinite(max) && max > 0);
            [1,1.1,1.24,2.5,100].forEach(custom => {
                const scale = resolveAboutZenithScale(max,b.fraction,custom);
                assert.ok(scale <= max);
                corners.map(d=>project(center,d,scale,b)).forEach(p=>{
                    assert.ok(p.x >= b.left - .01 && p.x <= b.right+.01);
                    assert.ok(p.y >= b.top - .01 && p.y <= b.bottom+.01);
                });
            });
            // Deterministic: independent of prior animated scale.
            assert.equal(fitAboutZenithScale({center,directions:corners,bounds:b}),max);
        });
    })
));
test('wide mobile fullscreen never becomes desktop; narrow desktop never becomes mobile',()=>{
    assert.equal(resolveAboutZenithProfile({device:'mobile',width:1440,height:600,presentation:'fullscreen'}),'mobile-landscape-fullscreen');
    assert.equal(resolveAboutZenithProfile({device:'desktop',width:600,height:800,presentation:'windowed'}),'desktop-windowed');
});
test('fit scale follows viewport rather than minimum legacy scale multiplier',()=>{
    const width=805,height=333;
    const b=resolveAboutZenithBounds({profile:'mobile-landscape-windowed',width,height,layout:'rail'});
    const center={x:0,y:0,w:5};
    const directions=[-1,1].flatMap(x=>[-1,1].map(y=>({x:x*2,y:y*4,w:0})));
    const max=fitAboutZenithScale({center,directions,bounds:b});
    assert.ok(max<1.5);
    assert.ok(resolveAboutZenithScale(max,b.fraction,10)<=max);
});
test('projected rounded frame uses the existing UV inset and preserves rounded corners',()=>{
    const points=roundedAboutFrameContour({width:4,height:2,uv:{u0:.1,u1:.9,v0:.1,v1:.9},cornerRel:.15});
    assert.equal(points.length,36);
    assert.ok(Math.abs(Math.max(...points.map(p=>p.x))-1.6)<1e-8);
    assert.ok(Math.abs(Math.max(...points.map(p=>p.y))-.8)<1e-8);
    assert.ok(points.every(p=>!(Math.abs(p.x)>1.59 && Math.abs(p.y)>.79)));
});
test('timeline clips only when the projected silhouette intersects its viewport',()=>{
    const pts=[{x:100,y:20},{x:250,y:20},{x:250,y:110},{x:100,y:110}];
    assert.match(buildAboutTimelineClip(pts,600,90),/^path\(evenodd, "M/);
    assert.match(buildAboutTimelineClip(pts,600,90),/M100 20 L250 20 L250 110 L100 110 Z/);
    assert.equal(buildAboutTimelineClip(pts.map(p=>({...p,y:p.y+100})),600,90),'');
    assert.equal(buildAboutTimelineClip([],600,90),'');
    assert.notEqual(buildAboutTimelineClip(pts,600,90),buildAboutTimelineClip(pts.map(p=>({...p,x:p.x+1})),600,90));
});
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const main=read('site/src/main.js'), rail=read('site/src/CardRail.js');
const css=read('site/assets/web/about-zenith.css');
test('About scope uses authoritative handheld classification and native fullscreen state',()=>{
    assert.match(main,/device: shouldUseHandheldMobileViewportUi\(\) \? "mobile" : "desktop"/);
    assert.match(main,/presentation: document\.fullscreenElement === document\.documentElement \? "fullscreen" : "windowed"/);
    assert.match(main,/rail\?\.setAboutZenithProfile\?\.\(profile, active \? getAboutZenithInsets\(\) : null\)/);
    assert.match(rail,/next !== "web" && this\.setAboutZenithProfile\(null\)/);
});
test('existing Zenith transform interpolation and scale settings remain authoritative',()=>{
    assert.match(rail,/return this\.#computeAboutZenithTarget\(i, baseTarget, cam\)/);
    assert.match(rail,/target\.y = THREE\.MathUtils\.lerp\(target\.y, zt\.pos\.y, zenithT\)/);
    assert.match(rail,/g\.scale\.setScalar\(damp\(g\.scale\.x, target\.scale, speed, dt\)\)/);
    assert.match(rail,/previous\?\.key === key && previous\.matrix\.equals\(matrix\)/);
    assert.match(rail,/this\._aboutZenithMaskIndex === i && zenithTarget === 0/);
});
test('timeline retains scroll/year state, mask uses existing frame host and releases',()=>{
    assert.match(main,/if \(isAboutWebLayoutActive\(\) \|\| !__isAboutRouteActive\(\)/);
    assert.match(main,/__syncTimelineVisibilityReliably\(\);\s+syncAboutZenithCompositing\(\)/);
    assert.match(main,/pose === aboutZenithLastPose && now >= aboutZenithLayoutSettleUntil/);
    assert.match(main,/root\.style\.clipPath = cssClip/);
    assert.match(main,/aboutZenithClip && applyAboutZenithClip\(""\)/);
    const compositor=main.slice(main.indexOf('function syncAboutZenithCompositing()'), main.indexOf('function solveAboutWebFrameY'));
    assert.doesNotMatch(compositor,/closeAllYears|scrollLeft\s*=|requestAnimationFrame|setTimeout/);
    assert.doesNotMatch(css,/timeline-ui|fullscreen-control/);
});
test('device-specific existing expanders retain their controls and exclude each other only on About',()=>{
    const mobile=read('site/src/MobileZenithExpander.js'), desktop=read('site/src/DesktopZenithExpander.js');
    assert.match(mobile,/aboutDevice === "mobile"/);
    assert.match(desktop,/aboutDevice === "desktop"/);
    assert.match(mobile,/getAboutZenithResizeCap\(\)/);
    assert.match(main,/aboutZenithGroup\.position\.y \+= aboutZenithRootY - rail\.object3d\.position\.y/);
});
