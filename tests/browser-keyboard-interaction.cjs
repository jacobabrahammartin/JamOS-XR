// Real Chromium touch acceptance. No application dependencies are added.
// JAMOS_CHROMIUM=/path/to/chrome JAMOS_THREE_ROOT=/path/to/three node tests/browser-keyboard-interaction.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const THREE_ROOT = process.env.JAMOS_THREE_ROOT;
const fixture = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/site/assets/web/search-card-rail.css"><script type="importmap">{"imports":{"three":"/__three/build/three.module.js"}}</script>
<style>body{margin:0;background:#03111e}#outside{position:fixed;left:12px;top:200px;width:100px;height:40px}#preferences{position:fixed;inset:0;overflow:auto;background:#123;z-index:2147483647;display:none}</style></head><body>
<button id="outside">Outside</button><div id="preferences"></div><input id="welcome" maxlength="30" hidden>
<script type="module">
import {JamOSWebSearchCardRail} from '/site/src/web/search-card-rail/JamOSWebSearchCardRail.js';
import {mountKeyboardPreferences} from '/site/src/web/keyboard/JamOSKeyboardPreferencesUI.js?v=keyboard-trail-surface-2';
import {JamOSCursor} from '/site/src/CursorSystem.js';
import {MouseWaterRippleEffect} from '/site/src/MouseWaterRippleEffect.js';
window.cursor = new JamOSCursor({skin:{enabled:false},boot:{startInteractive:true,startVisible:true}});
window.water = new MouseWaterRippleEffect();
window.rail = new JamOSWebSearchCardRail();
mountKeyboardPreferences(document.getElementById('preferences'));
rail.open();
window.outsideClicks=0;document.getElementById('outside').onclick=()=>outsideClicks++;
</script></body></html>`;

async function main() {
    assert.ok(THREE_ROOT, 'Set JAMOS_THREE_ROOT to a Three.js 0.160.1 package for the browser fixture');
    const server = http.createServer((req, res) => {
        const name = decodeURIComponent(new URL(req.url, 'http://local').pathname);
        if (name === '/fixture') { res.setHeader('Content-Type', 'text/html'); res.end(fixture); return; }
        const file = name.startsWith('/__three/') ? path.join(THREE_ROOT, name.slice(9)) : path.join(ROOT, name);
        try {
            res.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'application/octet-stream');
            res.end(fs.readFileSync(file));
        } catch { res.writeHead(404); res.end(); }
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const url = `http://127.0.0.1:${server.address().port}/fixture`;
    const browser = await chromium.launch({ executablePath: process.env.JAMOS_CHROMIUM,
        args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    try {
        for (const viewport of [{width:412,height:915},{width:805,height:393},{width:1280,height:800}]
            .filter(({width})=>!process.env.JAMOS_TEST_VIEWPORT || Number(process.env.JAMOS_TEST_VIEWPORT)===width)) {
            const page = await browser.newPage({ viewport, hasTouch:true, isMobile:viewport.width<1000 });
            const errors=[]; page.on('pageerror', error=>errors.push(error.message));
            await page.goto(url);
            await page.waitForFunction(()=>window.rail?.getDiagnostics().lifecycle==='ready');
            await page.evaluate(()=>Promise.allSettled(rail.keyboard.getAnimations({subtree:true}).map(animation=>animation.finished)));
            assert.equal(await page.evaluate(()=>rail.getDiagnostics().keyboardSwipeEnabled),true,
                'A fresh keyboard profile starts with swipe typing available');
            // Exercise the real Settings binding, including its versioned singleton.
            await page.evaluate(()=>document.getElementById('preferences').style.display='block');
            await page.locator('.jamos-keyboard-preferences-accordion > summary').click();
            await page.locator('[data-keyboard-setting="swipeEnabled"]').uncheck();
            assert.equal(await page.evaluate(()=>rail.getDiagnostics().keyboardSwipeEnabled),false);
            await page.locator('[data-keyboard-setting="swipeEnabled"]').check();
            await page.evaluate(()=>document.getElementById('preferences').style.display='none');
            assert.equal(await page.evaluate(()=>rail.getDiagnostics().keyboardSwipeEnabled),true);
            const trailBounds=()=>page.evaluate(()=>{
                const keyboard=rail.keyboard.getBoundingClientRect();
                const trail=rail.keyboard.querySelector('.jamos-keyboard-liquid-trail').getBoundingClientRect();
                return {width:Math.abs(keyboard.width-trail.width),height:Math.abs(keyboard.height-trail.height),
                    left:Math.abs(keyboard.left-trail.left),top:Math.abs(keyboard.top-trail.top)};
            });
            const initialBounds=await trailBounds();
            assert.ok(Object.values(initialBounds).every(delta=>delta<1),
                `Trail surface must fill the keyboard: ${JSON.stringify(initialBounds)}`);
            const cdp=await page.context().newCDPSession(page);
            const send=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{...p,id:1}]:[]});
            const centers=()=>page.evaluate(()=>Object.fromEntries([...rail.keyboard.querySelectorAll('.jamos-search-key')]
                .filter(el=>el.getClientRects().length && /^Key[A-Z]$/.test(el.dataset.code))
                .map(el=>{const r=el.getBoundingClientRect();return [el.dataset.value,{x:r.x+r.width/2,y:r.y+r.height/2}]})));
            const baseline=()=>page.evaluate(()=>({click:water.clickWriteIndex,drag:water.dragWriteIndex,cursorRipples:cursor.ripples.length,history:cursor.history.length}));
            async function swipe(options={}) {
                await page.evaluate(options=>{
                    rail.setKeyboardText('',0);
                    rail.keyboardPreferences.update({trailMaterial:options.hidden?'none':'water'});
                    cursor.setVisible(!options.cursorOff);
                    if(options.fallback)rail.keyboard.setPointerCapture=()=>{throw Error('test capture fallback')};
                    else delete rail.keyboard.setPointerCapture;
                    if(options.forceUnknown){
                        const unknown=()=>({word:null,confidence:0,disposition:'unknown',candidates:[]});
                        rail.swipeDecoder.decode=unknown;
                        rail.swipeDecoder.decodeComposition=unknown;
                    } else {
                        delete rail.swipeDecoder.decode;
                        delete rail.swipeDecoder.decodeComposition;
                    }
                },options);
                const letters=await centers(), before=await baseline();
                await send('touchStart',letters.h);
                // Early trail feedback precedes the 12px word-classification threshold.
                await send('touchMove',{x:letters.h.x+5,y:letters.h.y});
                const early=await page.evaluate(()=>rail.getDiagnostics().keyboardTrail);
                assert.equal(early.state,options.hidden?'idle':'drawing',JSON.stringify(await page.evaluate(()=>({report:rail.getDiagnostics(),rect:rail.keyboard.getBoundingClientRect().toJSON(),inert:rail.root.inert})),null,2));
                let previous={x:letters.h.x+5,y:letters.h.y};
                for(const letter of 'ello') {
                    const end=letters[letter];
                    for(let step=1;step<=6;step++)await send('touchMove',{x:previous.x+(end.x-previous.x)*step/6,y:previous.y+(end.y-previous.y)*step/6});
                    previous=end;
                }
                await page.waitForTimeout(70);
                const during=await page.evaluate(()=>({report:rail.getDiagnostics(),opacity:Number(getComputedStyle(rail.keyboard.querySelector('.jamos-keyboard-liquid-trail')).opacity),points:rail.keyboard.querySelector('polyline').points.numberOfItems}));
                assert.equal(during.report.keyboardInteraction.active,'word');
                if(!options.hidden){
                    assert.ok(during.opacity>.9);assert.ok(during.points>2);
                    const bounds=await trailBounds();
                    assert.ok(Object.values(bounds).every(delta=>delta<1),
                        `Visible swipe trail must fill the keyboard: ${JSON.stringify(bounds)}`);
                }
                const after=await baseline();
                assert.equal(after.click,before.click,'keyboard contacts cannot emit global water ripples');
                assert.equal(after.drag,before.drag,'keyboard motion cannot emit global water trails');
                assert.ok(after.cursorRipples<=before.cursorRipples,'keyboard motion cannot create cursor ripples');
                await send('touchEnd');
                const expectedText=options.forceUnknown?'helo ':'hello ';
                assert.equal(await page.evaluate(()=>rail.getKeyboardTextSnapshot().value),expectedText,JSON.stringify(await page.evaluate(()=>rail.getDiagnostics()),null,2));
                assert.equal(await page.evaluate(()=>rail.getDiagnostics().keyboardSwipeResult),'committed');
                assert.equal(await page.evaluate(()=>rail.keyboardPointerGestures.size),0);
            }
            await swipe();
            await swipe({forceUnknown:true});
            await swipe({cursorOff:true});
            await swipe({hidden:true});
            await swipe({fallback:true});
            assert.ok(await page.evaluate(()=>rail.getDiagnostics().keyboardInteraction.captureFallbacks)>0);
            // Non-Peek and restored Peek keep identical typing ownership.
            await page.evaluate(()=>rail.setInterfacePeek(false));
            await swipe();
            await page.evaluate(()=>rail.setInterfacePeek(true));
            const outsidePoint=await page.evaluate(()=>{
                const top=rail.header?.getBoundingClientRect?.().bottom ?? rail.root.querySelector('.jamos-search-header').getBoundingClientRect().bottom;
                const bottom=rail.keyboard.getBoundingClientRect().top;
                const button=document.getElementById('outside');
                const y=(top+bottom)/2;
                button.style.top=`${y-12}px`;button.style.height='24px';
                return {x:62,y};
            });
            assert.equal(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.id,outsidePoint),'outside');
            // Leaving the keyboard never transfers an acquired gesture to global effects.
            const letters=await centers(), before=await baseline();
            await send('touchStart',letters.h);await send('touchMove',outsidePoint);
            assert.equal((await baseline()).drag,before.drag);
            await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
            assert.equal(await page.evaluate(()=>rail.keyboardPointerGestures.size),0,
                JSON.stringify(await page.evaluate(point=>({interaction:rail.getDiagnostics().keyboardInteraction,
                    capture:rail.keyboard.hasPointerCapture(1),hit:document.elementFromPoint(point.x,point.y)?.id}),outsidePoint),null,2));
            // An ordinary outside contact remains functional while the keyboard is open.
            await send('touchStart',outsidePoint);await send('touchEnd');
            assert.equal(await page.evaluate(()=>outsideClicks),1);
            assert.notEqual((await baseline()).click,before.click);
            // Tap typing, close cleanup and reopening remain usable.
            await page.evaluate(()=>rail.setKeyboardText('',0));
            await send('touchStart',letters.h);await send('touchEnd');
            assert.equal(await page.evaluate(()=>rail.getKeyboardTextSnapshot().value),'h');
            await page.evaluate(()=>rail.close('browser-test'));
            await page.waitForFunction(()=>rail.getDiagnostics().lifecycle==='closed');
            await page.evaluate(()=>rail.open('browser-test'));
            await page.waitForFunction(()=>rail.getDiagnostics().lifecycle==='ready');
            await page.evaluate(()=>Promise.allSettled(rail.keyboard.getAnimations({subtree:true}).map(animation=>animation.finished)));
            await swipe();
            assert.deepEqual(errors,[]);
            console.log(`PASS ${viewport.width}x${viewport.height}: trail, word entry, cursor off, hidden trail, capture fallback, Peek/Non-Peek, outside input, cancellation, tap and reopen`);
            await page.close();
        }
    } finally { await browser.close(); server.close(); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
