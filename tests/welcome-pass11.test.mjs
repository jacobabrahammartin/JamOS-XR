import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JamOSWebSearchCardRail } from '../site/src/web/search-card-rail/JamOSWebSearchCardRail.js';
import { WebSearchCardRailLifecycleMachine, WEB_SEARCH_RAIL_EVENT } from '../site/src/web/search-card-rail/WebSearchCardRailLifecycleMachine.js';
import { JAMOS_SEARCH_INPUT_EVENT as INPUT } from '../site/src/search/JamOSSearchController.js';
const root = new URL('../site/', import.meta.url);
const read = path=>fs.readFileSync(new URL(path, root),'utf8');
const main=read('src/main.js'), ripple=read('src/DigitalRippleScene.js');
const hello=read('src/HelloAndWelcomeLogoZenithFX.js'), jamos=read('src/JamosLogoZenithFX.js');
const keyboard=read('src/web/search-card-rail/JamOSWebSearchCardRail.js'), css=read('assets/web/search-card-rail.css');
class MockInput {
 constructor(){this.value='';this.isConnected=true;this.disabled=false;this.maxLength=20;this.events=[];}
 setSelectionRange(a,b){this.selectionStart=a;this.selectionEnd=b;}
 dispatchEvent(e){this.events.push(e.type);}
}
globalThis.HTMLInputElement=MockInput;
const input = new MockInput();
const rail=Object.create(JamOSWebSearchCardRail.prototype);
rail.welcomeTarget=null;
rail.lifecycle=new WebSearchCardRailLifecycleMachine();
rail.root={dataset:{},setAttribute(){}};
rail.welcomeSystemKey={hidden:true};
let transactionEffects=[];
rail.applyLifecycleEffects=(effects,reason)=>transactionEffects.push({effects,reason});
rail.controller={dispatch(){throw Error('Welcome triggered search');}};
rail.canOpen=()=>true;
assert.equal(rail.openForName(input).accepted,true);
assert.equal(rail.root.dataset.context,'welcome');
assert.deepEqual(transactionEffects[0].effects,['mount','activate']);
assert.equal(rail.open('search').accepted,false);
rail.lifecycle.dispatch(WEB_SEARCH_RAIL_EVENT.OPEN_COMPLETE);
for(const value of ['J','a','m'])rail.dispatchManualInput({type:INPUT.APPEND,value});
assert.equal(input.value,'Jam');
rail.dispatchManualInput({type:INPUT.BACKSPACE});
rail.dispatchManualInput({type:INPUT.APPEND,value:'cob'});
assert.equal(input.value,'Jacob');
rail.moveWelcomeCaret(-1);
rail.dispatchManualInput({type:INPUT.APPEND,value:'!'});
assert.equal(input.value,'Jaco!b');
rail.dispatchManualInput({type:INPUT.APPEND,value:'x'.repeat(30)});
assert.equal(input.value,'Jaco!b');
assert.equal(rail.closeWelcomeKeyboard('confirm').accepted,true);
assert.equal(rail.lifecycle.getState(),'closing');
assert.deepEqual(transactionEffects.at(-1).effects,['begin-close']);
rail.lifecycle.dispatch(WEB_SEARCH_RAIL_EVENT.CLOSE_COMPLETE);
assert.equal(rail.lifecycle.getState(),'closed');
assert.equal(rail.openForName({...input}).accepted,false);
// Presentation contracts: no autofocus; cue uses actual impact completion.
const reveal=main.slice(main.indexOf('const revealControls = ()'),main.indexOf('const startPostTitleSequence = ()'));
assert(!reveal.includes('input.focus()'));
assert(reveal.includes('ripple.onEntranceComplete'));
assert(reveal.includes('revealControls();'));
assert(main.includes('welcomeEntranceState !== "input-ready"'));
assert(main.includes('hello-load-timeout')&&main.includes('helloEntranceCompleted'));
assert(main.includes('jamos-load-timeout')&&main.includes('jamosEntranceCompleted'));
assert(main.includes('hello-webgl-context-lost')&&main.includes('jamos-webgl-context-lost'));
assert(ripple.includes("this.entranceState = sample.phase"));
assert(ripple.includes('createWelcomeOrbEntrance(CONFIG.physics, CONFIG.grid.radius)'));
assert(read('src/WelcomeOrbEntrance.js').includes('poolRadius / 25'));
assert(ripple.includes('fitEntrance'));
for(const fx of [hello,jamos]){
 assert(fx.includes('No usable wordmark texture'));
 assert(fx.includes('Wordmark image has no visible coverage'));
 assert(!fx.includes('new Uint8Array([0, 0, 0, 0])'));
 assert(fx.includes('return img;'));
}
assert(hello.includes('computeWelcomeWordmarkFitPlane('));
assert(hello.includes('bounds, this.packedBorder.w, this.packedBorder.h'));
assert(read('src/WelcomeWordmarkLayout.js').includes('Math.min(Math.max(0.01, scale), availW / contentW, availH / contentH)'));
assert(css.includes('.jamos-web-search-card-rail[data-context="welcome"]'));
assert(css.includes('.jamos-search-header, .jamos-search-rail-controls, .jamos-search-rail-viewport'));
assert(keyboard.includes('if (!this.welcomeTarget) this.onPresentationAcquire(reason)'));
assert(keyboard.includes('this.root.classList.add(\'is-deployed\')'));
console.log('PASS welcome name input, caret/backspace/limit, lifecycle, search isolation, source contracts');
