import assert from "node:assert/strict";
import fs from "node:fs";
import { computeWelcomeWordmarkFitPlane as fit } from "../site/src/WelcomeWordmarkLayout.js";

// Coverage bounds measured directly from the committed prepared border maps
// at the renderer's alpha > 5 threshold; legacy source alpha bounds also kept.
const sources = [
    { name: "mobile 2048x126", w: 2048, h: 126, box: [6, 6, 2041, 121] },
    { name: "desktop 4096x252", w: 4096, h: 252, box: [11, 13, 4082, 242] },
    { name: "legacy 6250x6250", w: 6250, h: 6250, box: [176, 2986, 6086, 3320] },
];
const layouts = [
    { name: "Note 9 landscape", w: 650, h: 36, x: 10, y: 6, scale: 1 },
    { name: "compact browser", w: 520, h: 24, x: 10, y: 6, scale: 1 },
    { name: "portrait", w: 310, h: 55, x: 10, y: 6, scale: 1 },
    { name: "desktop", w: 960, h: 150, x: 16, y: 8, scale: 1 },
    { name: "authored downscale", w: 650, h: 36, x: 10, y: 6, scale: .85 },
    { name: "clamped overscale", w: 650, h: 36, x: 10, y: 6, scale: 1.2 },
];
const near = (actual, expected, label) => assert(Math.abs(actual - expected) < 1e-8, label + ": " + actual + " != " + expected);
for (const source of sources) {
    const [x0, y0, x1, y1] = source.box;
    const bounds = { width: (x1-x0)/source.w, height: (y1-y0)/source.h };
    const authoredAspect = (x1-x0)/(y1-y0);
    for (const v of layouts) {
        const label = source.name + " / " + v.name;
        const result = fit(v.w, v.h, bounds, source.w, source.h, v.x, v.y, v.scale);
        near(result.contentW/result.contentH, authoredAspect, label + " glyph aspect");
        near(result.planeW/result.planeH, source.w/source.h, label + " plane aspect");
        near(result.planeW*bounds.width, result.contentW, label + " registered width");
        near(result.planeH*bounds.height, result.contentH, label + " registered height");
        assert(result.contentW <= v.w-2*v.x+1e-8, label + " horizontal safe area");
        assert(result.contentH <= v.h-2*v.y+1e-8, label + " vertical safe area");
        const oldAspect = bounds.width/bounds.height;
        if (source.w === source.h) near(result.contentW/result.contentH, oldAspect, label + " square compatibility");
        else assert(authoredAspect > oldAspect*15, label + " detects previous compression");
    }
    const measured = fit(650,36,bounds,source.w,source.h,10,6,1);
    console.log(source.name + ": " + measured.contentW.toFixed(1) + " x " + measured.contentH.toFixed(1) + " CSS px at landscape reference size; aspect " + authoredAspect.toFixed(3));
}

// Assert the live render path gives the pure fitting function its actual
// selected texture tier rather than assuming the source or screen is square.
const renderer = fs.readFileSync(new URL("../site/src/HelloAndWelcomeLogoZenithFX.js", import.meta.url), "utf8");
assert(renderer.includes("bounds, this.packedBorder.w, this.packedBorder.h"));
assert(renderer.includes("const base = this.computeContentFitPlane("));
assert(renderer.includes("this.border.mesh.scale.set(borderPlaneW, -borderPlaneH, 1)"));
assert(renderer.includes("this.fill.mesh.scale.set(fillPlaneW, -fillPlaneH, 1)"));
console.log("PASS: 18 tier/layout combinations, registered mesh and content aspect, safe areas, legacy square compatibility.");
