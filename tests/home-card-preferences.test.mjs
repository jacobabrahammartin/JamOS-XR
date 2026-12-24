import test from 'node:test';
import assert from 'node:assert/strict';
import { HomeCardPreferenceStore, defaultHomeCardPreferences, normalizeHomeCardPreferences, homeCardPreset, resolveHomeGraphicMotion, resolveHomeGraphicBounds, resolveHomeCardIdentity } from '../site/src/home/HomeCardPreferences.js';
import { gearPiecePose } from '../site/src/home/HomeCardGearGeometry.js';

test('only an unsaved Projects choice defaults to Enhanced; explicit choices and selector changes survive restore', () => {
    const store = new HomeCardPreferenceStore();
    assert.deepEqual(store.getSnapshot().cards, {about:'original',projects:'enhanced',skills:'original',contact:'original',settings:'original'});
    store.restore({version:1,cards:{about:'enhanced'}});
    assert.equal(store.getSnapshot().cards.projects,'enhanced');
    store.restore({version:1,cards:{projects:'original'}});
    assert.equal(store.getSnapshot().cards.projects,'original');
    store.setCard('projects','enhanced');
    assert.equal(store.getSnapshot().cards.projects,'enhanced');
    store.setCard('projects','original');
    assert.equal(store.getSnapshot().cards.projects,'original');
});

test('saved preferences restore independently without accepting extra cards or unknown values', () => {
    const snapshot = normalizeHomeCardPreferences({ version:1,cards:{about:'enhanced',skills:'unknown',more:'enhanced'},motion:'static',portraitPalette:'spectrum' });
    assert.equal(snapshot.cards.about,'enhanced');
    assert.equal(snapshot.cards.skills,'original');
    assert.equal(snapshot.cards.more,undefined);
    assert.equal(snapshot.motion,'static');
    assert.equal(snapshot.portraitPalette,'spectrum');
    assert.ok(Object.isFrozen(snapshot.cards));
    assert.deepEqual(normalizeHomeCardPreferences({version:99}),defaultHomeCardPreferences());
});
test('prototype property names and malformed payloads cannot become presentation states', () => {
    [null,0,'bad',[],{version:1,cards:{about:'constructor'},motion:'toString',portraitPalette:'__proto__'}].forEach(input => {
        const value=normalizeHomeCardPreferences(input);
        assert.equal(value.cards.about,'original');
        assert.equal(value.motion,'focus-driven');
        assert.equal(value.portraitPalette,'cyan');
    });
});
test('presets derive from card choices, update atomically, and reset original presentation', () => {
    const store=new HomeCardPreferenceStore();
    let notifications=0;
    const unbind=store.subscribe(()=>notifications++);
    store.setPreset('enhanced');
    assert.equal(homeCardPreset(store.getSnapshot()),'enhanced');
    assert.equal(notifications,1);
    store.setCard('about','original');
    assert.equal(homeCardPreset(store.getSnapshot()),'custom');
    store.setCard('more','enhanced');
    assert.equal(notifications,2);
    store.setPreset('custom');
    assert.equal(notifications,2);
    store.reset();
    assert.equal(homeCardPreset(store.getSnapshot()),'original');
    unbind();store.setMotion('static');
    assert.equal(notifications,3);
});
test('system and accessibility reduced motion override a saved animation choice', () => {
    const store=new HomeCardPreferenceStore();store.setMotion('animated');
    assert.equal(resolveHomeGraphicMotion(store.getSnapshot(),'system',true),'static');
    assert.equal(resolveHomeGraphicMotion(store.getSnapshot(),'static',false),'static');
    assert.equal(resolveHomeGraphicMotion(store.getSnapshot(),'system',false),'animated');
});
test('browser and immersive wrapper metadata resolve the same Home identity without assigning More an enhancement', () => {
    assert.equal(resolveHomeCardIdentity({homeCardId:'skills'}),'skills');
    assert.equal(resolveHomeCardIdentity({userData:{payload:{item:{homeCardId:'skills'}}}}),'skills');
    assert.equal(resolveHomeCardIdentity({payload:{item:{homeCardId:'contact'}}}),'contact');
    assert.equal(resolveHomeCardIdentity({homeCardId:'more'}),null);
    assert.equal(resolveHomeCardIdentity({label:'Settings'}),null);
});
test('graphic bounds stay below typography across aspect profiles', () => {
    [[2.6,1.65,.25],[2.6,3.6,.8],[1.8,1.2,.18]].forEach(([w,h,bottom])=>{
        const bounds=resolveHomeGraphicBounds(w,h,bottom);
        assert.ok(bounds.centerY+bounds.height/2<bottom);
        assert.ok(bounds.width<w);
        assert.ok(bounds.centerY-bounds.height/2>=-h*.5);
    });
});
test('all assembled piece transforms reproduce the shared master plane exactly without drift', () => {
    Array.from({length:4},(_,i)=>i).forEach(i=>{
        const pose=gearPiecePose(i,1);
        assert.ok(Math.abs(pose.x)<1e-15);
        assert.ok(Math.abs(pose.y)<1e-15);
        assert.ok(Math.abs(pose.z)<1e-15);
        assert.equal(pose.angle,0);
        const reuse={};
        Array.from({length:10000},(_,step)=>{gearPiecePose(i,(step%101)/100,reuse)});
        gearPiecePose(i,1,reuse);
        assert.deepEqual(reuse,pose);
    });
});
test('forward and reverse gear evaluations agree and remain finite at every sampled progress', () => {
    Array.from({length:4},(_,i)=>i).forEach(i=>{
        const forward=Array.from({length:1001},(_,n)=>gearPiecePose(i,n/1000));
        const reverse=Array.from({length:1001},(_,n)=>gearPiecePose(i,(1000-n)/1000)).reverse();
        assert.deepEqual(forward,reverse);
        forward.forEach(pose=>Object.values(pose).forEach(value=>assert.ok(Number.isFinite(value))));
    });
});

test('immersive host supplies its own focus and closes the visual lane outside Home', async () => {
    const {readFileSync}=await import('node:fs');
    const source=readFileSync(new URL('../site/src/xr/ImmersiveCardRailXR.js',import.meta.url),'utf8');
    const body=source.match(/    updateHomeCardGraphics\(dt\) \{([\s\S]*?)\n    \}\n    hasActiveFrameWork/)[1];
    const update=new Function('resolveHomeGraphicBounds',`return function(dt){${body}}`)(resolveHomeGraphicBounds);
    const calls=[];
    const slot={bounds:{},root:{position:{}},setBounds:(...args)=>calls.push(['bounds',...args]),update:(...args)=>calls.push(['update',...args])};
    const host={cards:[{index:2,homeVisual:slot,root:{visible:true},title:{position:{y:.46},geometry:{parameters:{height:.3}},scale:{y:1}}}],
        currentSectionId:'home',object3d:{visible:true},frameWidth:()=>5.4,frameHeight:()=>3.2,getVisualSpotlightAmount:()=>.63,getCardCurrentOpacity:()=>1};
    update.call(host,.016);
    assert.deepEqual(calls.at(-1),['update',.016,.63,'visible','active']);
    host.currentSectionId='projects';update.call(host,.016);
    assert.equal(calls.at(-1).at(-1),'inactive');
    host.currentSectionId='home';host.object3d.visible=false;update.call(host,.016);
    assert.equal(calls.at(-1).at(-1),'inactive');
});
