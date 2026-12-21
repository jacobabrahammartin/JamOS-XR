import assert from "node:assert/strict";
import fs from "node:fs";
import { resolveWelcomeHeaderPlacement as place } from "../site/src/WelcomeHeaderLayout.js";
import { computeWelcomeWordmarkFitPlane as fit } from "../site/src/WelcomeWordmarkLayout.js";

const cases = [
    { label: "reported Note 9 landscape", top: 0, center: 55, width: 650, height: 36, title: 48, gap: 8, padX: 10, padY: 6 },
    { label: "compact landscape browser", top: 0, center: 41, width: 520, height: 28, title: 48, gap: 8, padX: 10, padY: 6 },
    { label: "wide fullscreen landscape", top: 0, center: 80, width: 660, height: 46, title: 48, gap: 8, padX: 10, padY: 6 },
    { label: "portrait", top: 0, center: 180, width: 310, height: 70, title: 48, gap: 8, padX: 10, padY: 6 },
    { label: "visual viewport offset", top: 24, center: 79, width: 650, height: 36, title: 72, gap: 8, padX: 10, padY: 6 },
    { label: "desktop", top: 0, center: 185, width: 960, height: 150, title: 55, gap: 10, padX: 16, padY: 8 },
    { label: "small viewport title headroom", top: 10, center: 40, width: 960, height: 62, title: 30, gap: 10, padX: 16, padY: 8 },
];
const sources = [
    { w: 2048, h: 126, dx: 2035, dy: 115 },
    { w: 4096, h: 252, dx: 4071, dy: 229 },
    { w: 6250, h: 6250, dx: 5910, dy: 334 },
];
const near = (a,b,message) => assert(Math.abs(a-b)<1e-8,message+": "+a+" vs "+b);
for (const c of cases) {
    for (const a of sources) {
        const result = place({
            viewportTop: c.top, slotCenterY: c.center,
            slotWidth: c.width, slotHeight: c.height, artworkAspect: a.dx/a.dy,
            padX:c.padX,padY:c.padY,preferredTitleTop:c.title,gapPx:c.gap,safeInsetPx:4,
        });
        const f = fit(c.width,c.height,{width:a.dx/a.w,height:a.dy/a.h},a.w,a.h,c.padX,c.padY,1);
        near(result.wordmarkHeight,f.contentH,c.label+" preserved glyph height");
        near(result.titleTop-result.wordmarkBottom,c.gap,c.label+" gap");
        near(c.center+result.wordmarkOffsetY,(result.wordmarkTop+result.wordmarkBottom)/2,c.label+" host position");
        assert(result.wordmarkTop>=c.top+4-1e-8,c.label+" safe viewport edge");
        assert(result.titleTop>=c.title,c.label+" title never moves upwards");
        if(c.title>=c.top+4+f.contentH+c.gap) near(result.titleTop,c.title,c.label+" title unchanged when there is room");
    }
}
const main=fs.readFileSync(new URL("../site/src/main.js",import.meta.url),"utf8");
assert(main.includes('helloHeaderContent.style.top = `${placement.wordmarkOffsetY}px`'));
assert(main.includes('titleEl.dataset.jamosWelcomeHeader = "active"'));
assert(main.includes('delete titleEl.dataset.jamosWelcomeHeader'));
assert(main.includes('titleEl.style.removeProperty("--jamos-welcome-title-top")'));
assert(main.includes('alignWelcomeHeader(layout, handheld, viewport);'));
assert(main.includes('welcomeAspects.hello = (bounds.width * border.w) / (bounds.height * border.h)'));
console.log("PASS: 21 registered header configurations, preserved aspect and dimensions, safe title spacing, scoped boot ownership.");
