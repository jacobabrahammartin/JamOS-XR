import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGlassTransition, reverseGlassTransition, resolveGlassAmount, glassPhase,
    resolveVideoDockUv, createGlassFragment, GLASS_DURATION_MS } from '../site/src/web/video/JamOSGlass.js';
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Classic opening, the entire 800 ms material timeline and settled Glass', () => {
    const classic = createGlassTransition();
    const transition = reverseGlassTransition(classic, 100);
    assert.equal(transition.duration, GLASS_DURATION_MS);
    assert.equal(glassPhase(transition, 100), 'to-glass');
    assert.equal(resolveGlassAmount(transition, 100), 0);
    assert.equal(resolveGlassAmount(transition, 500), .5);
    assert.equal(resolveGlassAmount(transition, 900), 1);
    assert.equal(glassPhase(transition, 900), 'glass');
    assert.equal(resolveGlassAmount(transition, 10000), 1);
});
test('Reverse in both directions without any discontinuity or overshoot', () => {
    const forward = reverseGlassTransition(createGlassTransition(), 0);
    const reverse = reverseGlassTransition(forward, 320);
    assert.equal(reverse.from, resolveGlassAmount(forward, 320));
    assert.equal(resolveGlassAmount(reverse, 320), reverse.from);
    assert.equal(glassPhase(reverse, 320), 'to-classic');
    const next = reverseGlassTransition(reverse, 400);
    assert.equal(next.from, resolveGlassAmount(reverse, 400));
    assert.equal(resolveGlassAmount(next, 400), next.from);
    assert.ok(resolveGlassAmount(next, 450) > next.from);
    assert.equal(resolveGlassAmount(next, 2000), 1);
    const back = reverseGlassTransition(next, 2000);
    assert.equal(back.duration, 800);
    assert.equal(resolveGlassAmount(back, 2400), .5);
    assert.equal(resolveGlassAmount(back, 2800), 0);
});
test('Reduced motion reaches target immediately and can reverse immediately', () => {
    const forward = reverseGlassTransition(createGlassTransition(), 100, 0);
    assert.equal(resolveGlassAmount(forward, 100), 1);
    assert.equal(glassPhase(forward, 100), 'glass');
    const reverse = reverseGlassTransition(forward, 100, 0);
    assert.equal(resolveGlassAmount(reverse, 100), 0);
    assert.equal(glassPhase(reverse, 100), 'classic');
});
test('Transition is time-based, deterministic at irregular host cadences', () => {
    const forward = reverseGlassTransition(createGlassTransition(), 42);
    const times = [42, 45, 83, 124, 223, 375, 520, 841, 842, 900];
    const values = times.map(now=>resolveGlassAmount(forward,now));
    assert.ok(values.every((n,i)=>i===0 || n>=values[i-1]));
    assert.equal(values.at(-1),1);
    assert.deepEqual(values,times.map(now=>resolveGlassAmount(forward,now)));
});
const modes = [
    [1366,768,16/9], [1920,1080,16/9], [740,306,16/9], [854,415,16/9],
    [360,740,16/9], [412,915,16/9], [740,306,9/16], [360,740,21/9], [320,180,16/9],
];
modes.forEach(([width,height,aspect]) => test(`Projected dock UV fits ${width}x${height} ${aspect.toFixed(3)}`, () => {
    const videoWidth = .96 * Math.min(width,height*aspect);
    const videoHeight = videoWidth/aspect;
    const left=(width-videoWidth)*.5, bottom=(height+videoHeight)*.5;
    const dock={left:left+8,right:left+videoWidth-8,top:bottom-60,bottom:bottom-8};
    const uv=resolveVideoDockUv({left:0,top:0,width,height},dock,{width:videoWidth/width,height:videoHeight/height},26);
    assert.ok(uv.x>=0 && uv.y>=0 && uv.x+uv.width<=1 && uv.y+uv.height<=1);
    assert.ok(Math.abs(uv.x*videoWidth+left-dock.left)<1e-7);
    assert.ok(Math.abs(bottom-uv.y*videoHeight-dock.bottom)<1e-7);
    assert.ok(Math.abs(uv.width*videoWidth-(dock.right-dock.left))<1e-7);
    assert.ok(Math.abs(uv.height*videoHeight-(dock.bottom-dock.top))<1e-7);
    assert.ok(uv.radius<=uv.height*.5);
}));
test('Dock UV clips invalid/outside projections to valid bounds', () => {
    const uv=resolveVideoDockUv({left:20,top:40,width:500,height:400},
        {left:-100,right:700,top:-100,bottom:700},{width:.8,height:.8},26);
    assert.deepEqual([uv.x,uv.y,uv.width,uv.height],[0,0,1,1]);
});
test('Optical and compact shader variants retain original mask, video texture and opacity contract', () => {
    const source=read('../site/src/RoundedVideoMaterial.js').match(/const fragment = \/\* glsl \*\/ `([\s\S]*?)`;/)[1];
    const compact=createGlassFragment(source,'compact'), optical=createGlassFragment(source,'optical');
    [compact,optical].forEach(shader=>{
        assert.match(shader,/uniform float jamosGlassAmount/);
        assert.match(shader,/texture2D\(map, glassUv/);
        assert.match(shader,/vec4 finalColor = mix\(bgColor, texColor, maskAlpha\)/);
        assert.match(shader,/finalColor\.a = texColor\.a \* maskAlpha \* opacity/);
    });
    assert.doesNotMatch(compact,/glassSoft/);
    assert.match(optical,/glassSoft/);
    assert.doesNotMatch(source,/jamosGlassAmount/);
});
test('Video modal applies the variant only to its existing modal mesh and uses existing host frame', () => {
    const modal = read('../site/src/VideoModalSystem.js');
    const controller = read('../site/src/web/video/JamOSVideoGlassController.js');
    assert.match(modal,/this\.modalMat = new JamOSGlassVideoMaterial/);
    assert.match(modal,/this\.glassController\?\.update\(now\)/);
    assert.match(modal,/this\.glassController\?\.setPresentation\(enabled \? "visible" : "hidden"\)/);
    assert.match(modal,/this\.glassController\?\.dispose\(\)/);
    assert.doesNotMatch(controller,/requestAnimationFrame|setInterval|setTimeout/);
    assert.match(controller,/this\.revision !== this\.measuredRevision/);
});
