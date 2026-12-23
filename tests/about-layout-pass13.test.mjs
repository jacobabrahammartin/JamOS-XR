import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    usesAboutWebLayout, resolveAboutLayout, fitAboutTimelineScale, fitAboutProjectedCard,
} from '../site/src/web/about/JamOSAboutLayout.js';
const main = readFileSync(new URL('../site/src/main.js', import.meta.url), 'utf8');
const rail = readFileSync(new URL('../site/src/CardRail.js', import.meta.url), 'utf8');
const search = readFileSync(new URL('../site/src/web/search-card-rail/JamOSWebSearchCardRail.js', import.meta.url), 'utf8');
const input = (width, height, mode, fullscreen = false, mobile = true) => ({
    width, height, mode, fullscreen, mobile,
    headerBottom: mobile ? 70 : 85,
    hudTop: height - (mobile ? 64 : 90),
    badgeWidth: mobile ? mode === 'rail' ? 132 : 112 : 230,
    searchHeight: mobile ? 30 : 38,
});
// Reference camera: authored 45-degree FOV, z=5; padded card 3.6*1.52 x 2*1.63,
// UV inset mirrors CardRail. Grid projection includes all three column centers.
function projector(bands, mode, authoredScale = 1, depth = 5, gridColumns = 3) {
    const k = bands.height / (2 * Math.tan(Math.PI / 8) * depth);
    const paddedW = 3.6 * 1.52;
    const paddedH = 2 * 1.63;
    const inset = 0.8 * 0.18 * 1024 * 1.2 + 10;
    const uvY = inset / 1024;
    const uvX = inset / Math.round(1024 * paddedW / paddedH);
    return (f, y) => {
        const sc = f * authoredScale * (mode === 'grid' ? .88 : 1);
        const h = paddedH * (1 - 2 * uvY) * sc * k;
        const w = paddedW * (1 - 2 * uvX) * sc * k;
        const center = bands.height / 2 - (y - 1) * k;
        const stride = Math.max(3 * f, Math.min(paddedW * sc + .12, w / k + .22 * f));
        const extra = mode === 'grid' && bands.sideSearch ? (gridColumns - 1) * stride * k : 0;
        return { top: center - h / 2, bottom: center + h / 2, width: w + extra };
    };
}
test('ownership is exclusively About on flat web, including both fullscreen states', () => {
    for (const route of ['home','about','projects','skills','contact','settings']) {
        for (const immersive of [false,true]) for (const xrBrowser of [false,true]) {
            assert.equal(usesAboutWebLayout({route,immersive,xrBrowser}), route === 'about' && !immersive && !xrBrowser);
        }
    }
});
for (const [name,w,h,full,mobile] of [
    ['Note9 browser landscape',805,333,false,true],
    ['Note9 fullscreen landscape',854,415,true,true],
    ['compact older phone landscape',640,300,false,true],
    ['wide phone landscape',960,425,false,true],
    ['tablet landscape',1024,600,true,true],
    ['desktop window',1280,720,false,false],
    ['desktop native fullscreen',1920,1080,true,false],
    ['phone portrait',360,740,false,true],
]) {
    for (const mode of ['rail','grid']) test(`${name}: ${mode} respects all allocated bands and frame limits`, () => {
        const bands = resolveAboutLayout(input(w,h,mode,full,mobile));
        assert.ok(bands.feasible);
        assert.ok(bands.timelineTop >= (mobile ? 70 : 85));
        assert.ok(bands.timelineBottom < bands.identityTop);
        assert.ok(bands.badgeVisibleTop >= bands.identityTop - .01);
        assert.ok(bands.badgeVisibleBottom <= bands.identityBottom + .01);
        assert.ok(bands.identityBottom < bands.cardTop);
        assert.ok(bands.cardBottom < h - (mobile ? 64 : 90));
        for (const scale of [.55,1,1.45]) {
            const projection = projector(bands,mode,scale);
            const result = fitAboutProjectedCard({bands, rootY: .3, project: projection});
            assert.ok(result, `missing fit: ${scale}`);
            assert.ok(result.factor <= bands.maxFactor + .001);
            assert.ok(result.frameTop >= bands.cardTop - .2 - 1e-6);
            assert.ok(Math.abs(result.frameBottom - bands.cardBottom) <= .5);
            assert.ok(result.width <= bands.maxCardWidth + .2 + 1e-6);
            const repeated = fitAboutProjectedCard({bands, rootY: result.rootY, project:projection});
            assert.ok(Math.abs(repeated.factor - result.factor) < .002);
        }
    });
}
test('timeline asymmetric fit contains both lanes and retains spine/scroll geometry', () => {
    for (const height of [50,72,110,160,200]) {
        const work = 60, education = 93, hover = 1.1;
        const result = fitAboutTimelineScale({height,workExtent:work,educationExtent:education,hoverScale:hover});
        assert.ok(result.scale > 0 && result.scale <= .78);
        assert.ok(result.spineShift < 0);
        const center = height / 2 + result.spineShift;
        assert.ok(center - work * result.scale * hover >= 3 - 1e-6);
        assert.ok(center + education * result.scale * hover <= height - 3 + 1e-6);
    }
});
test('invalid geometry fails explicitly instead of emitting NaN or a runaway loop', () => {
    assert.equal(resolveAboutLayout(input(0,300,'rail')),null);
    const bands = resolveAboutLayout(input(805,333,'rail'));
    assert.equal(fitAboutProjectedCard({bands,rootY:0,project:()=>({top:NaN,bottom:NaN,width:NaN})}),null);
    assert.equal(fitAboutProjectedCard({bands,rootY:0,project:()=>({top:10,bottom:20,width:30})}),null);
});
test('normal card scale is transient; shared settings, other routes and XR retain authored scale', () => {
    assert.match(rail,/setScale\(v\) \{ this\.#opts\.scale = v; \}/);
    assert.match(rail,/return this\._runtimeMode === "web" \? this\._aboutWebPresentationFactor : 1/);
    assert.match(rail,/if \(next !== "web"\) \{ this\.setAboutWebPresentationFactor\(1\); this\.setPortraitProfile\(null\); \}/);
    assert.match(main,/delete document\.documentElement\.dataset\.jamosAboutWebLayout;\s*rail\?\.setAboutWebPresentationFactor\?\.\(1\)/);
    assert.match(rail,/const inversePresentation = 1 \/ \(this\._portraitProfile\?\.factor \?\? this\.getAboutWebPresentationFactor\(\)\)/);
    assert.match(rail,/target\.z = -o\.depthStep \* Math\.pow\(Math\.abs\(t\), o\.depthPow\)/);
});
test('About projects against real camera and existing row stride, not hardcoded world-Y', () => {
    assert.match(main,/if \(about\) return solveAboutWebFrameY\(mode, row, viewport, dimensions, uv\)/);
    assert.match(main,/rail\.getGridStrideX\(factor\)/);
    assert.match(main,/fitAboutProjectedCard\(\{ bands, rootY: y, project \}\)/);
    assert.match(main,/const projected = isAboutWebLayoutActive\(\) \? solveWebFrameY\("rail"\) : null/);
    assert.match(main,/const projected = layout === "grid" \? solveWebFrameY\("grid", scrollState\.targetRow\) : null/);
});
test('timeline retains authored fold timing, year toggles, and scoped horizontal scrolling', () => {
    assert.match(main,/stations2025\.forEach\(el => el\.classList\.remove\("collapsed"\)\)/);
    assert.match(main,/\}, 150\); \/\/ Small delay to let container appear first/);
    assert.match(main,/stations\.forEach\(el => \{ el\.classList\.toggle\("collapsed"\); \}\)/);
    assert.match(main,/overflow-x: auto;/);
    assert.match(main,/if \(rail && !aboutEntry && !usesBrowserVerticalLayout\(\)\)/);
    assert.match(main,/if \(rail && !wasAboutProfile && !usesBrowserVerticalLayout\(\)\)/);
    assert.match(main,/this\.inner\.style\.transform = `translateY\(\$\{spineShift\.toFixed\(2\)\}px\)`/);
});
test('native fullscreen, accessibility, search close, and zenith restore share bounded layout reconciliation', () => {
    assert.match(main,/document\.addEventListener\("fullscreenchange", observeViewport\("fullscreen"\)\)/);
    assert.match(main,/if \(isAboutWebLayoutActive\(\)\) requestWebPresentation\(\)/);
    assert.match(main,/window\.addEventListener\("jamos:search-workspace-ownership", \(event\) =>/);
    assert.match(main,/window\.addEventListener\("jamxr:a11y",/);
    assert.match(search,/const compactLandscape = aboutLandscape \|\|/);
});
