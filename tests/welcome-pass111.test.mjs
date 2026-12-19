import assert from "node:assert/strict";
import fs from "node:fs";
import { createWelcomeOrbEntrance, sampleWelcomeOrbEntrance, welcomePresentationDelta } from "../site/src/WelcomeOrbEntrance.js";
const timeline = createWelcomeOrbEntrance({gravity:-35,floorHeight:0,startHeight:25,bounce:.25},45);
assert.equal(sampleWelcomeOrbEntrance(timeline,0).phase,"revealing");
assert.equal(sampleWelcomeOrbEntrance(timeline,.599).y,25);
assert.equal(sampleWelcomeOrbEntrance(timeline,.6).phase,"falling");
assert(sampleWelcomeOrbEntrance(timeline,1).y < 25);
assert(Math.abs(timeline.fallDuration - Math.sqrt(47.6/35)) < 1e-9);
assert.equal(sampleWelcomeOrbEntrance(timeline,timeline.impactAt).phase,"impact");
assert(Math.abs(sampleWelcomeOrbEntrance(timeline,timeline.impactAt).y-1.2)<1e-9);
assert(sampleWelcomeOrbEntrance(timeline,timeline.impactAt+.2).y>1.2);
assert(Math.abs(sampleWelcomeOrbEntrance(timeline,timeline.completeAt).y-1.2)<1e-9);
assert.equal(sampleWelcomeOrbEntrance(timeline,timeline.completeAt).phase,"settled");
assert.equal(welcomePresentationDelta(null,1234),0);
assert.equal(welcomePresentationDelta(100,5100),.1);
assert.equal(welcomePresentationDelta(100,90),0);
for(const fps of [10,20,30,60,120]) {
 let time=0,impacts=0,completions=0,phase="revealing";
 for(let frame=0;frame<fps*8;frame++){
   time+=1/fps;
   const next=sampleWelcomeOrbEntrance(timeline,time).phase;
   if(phase==="falling"&&next==="impact")impacts++;
   if(phase!=="settled"&&next==="settled")completions++;
   phase=next;
 }
 assert.equal(impacts,1);assert.equal(completions,1);
}
const files = Object.fromEntries(["main","HelloAndWelcomeLogoZenithFX","JamosLogoZenithFX","DigitalRippleScene","WelcomeWordmarkAssets"].map(name=>[name,fs.readFileSync(new URL("../site/src/"+name+".js",import.meta.url),"utf8")]));
assert(files.main.includes('preparedTier: wordmarkTier'));
assert(files.main.includes('preparedTier: "shared"'));
assert(files.main.includes('prepareWelcomeWordmark("hello", wordmarkTier)'));
assert(files.main.includes('viewport.top + viewport.height - 4 - safeH / 2 - slot.top'));
assert(files.main.includes('ripple.onEntranceComplete = () => completeRipple("orb-impact-and-primary-wave-complete")'));
assert(files.main.includes('hello-border-fallback.png'));
assert(files.WelcomeWordmarkAssets.includes('readRenderTargetPixels'));
assert(files.WelcomeWordmarkAssets.includes('renderer.capabilities.maxTextureSize'));
assert(files.HelloAndWelcomeLogoZenithFX.includes('if (p.b < 0.5) discard'));
assert(files.JamosLogoZenithFX.includes('if (p.b < 0.5) discard'));
assert(!files.DigitalRippleScene.includes('this.clock.getElapsedTime'));
assert(!files.DigitalRippleScene.includes('this.camera.position.multiplyScalar(1.65)'));
console.log("PASS: authored reveal, fall, bounce, impact and primary wave; 10–120 FPS; independent framing and texture GPU validation contracts");
