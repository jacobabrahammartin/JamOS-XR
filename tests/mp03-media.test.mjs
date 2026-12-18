import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOSTED_MEDIA_SNAPSHOT } from '../site/src/JamOSHostedMediaSnapshot.js';
import * as A from '../site/src/JamOSWebMediaAuthority.js';
const valid = HOSTED_MEDIA_SNAPSHOT.filter(e=>['web','shared'].includes(e.scope));
assert.equal(valid.length, 35);
assert.equal(valid.filter(e=>e.kind==='video').length,23);
assert.equal(valid.filter(e=>e.kind==='audio').length,12);
const urls = new Set();
for (const e of valid) {
  const route = A.getWebHostedMediaRoute(e.localPath,e.kind);
  assert.equal(route.id,e.id);
  assert.equal(route.scope,e.scope);
  assert.equal(A.getWebHostedMediaRoute('./'+encodeURI(e.localPath), e.kind),route);
  assert.equal(A.getWebHostedMediaRoute('/'+e.localPath,e.kind),route);
  assert.equal(A.getWebHostedMediaRoute(route.local,e.kind),route);
  assert.equal(A.getWebHostedMediaRoute(route.url,e.kind),route);
  assert.equal(A.getWebHostedMediaRoute(e.localPath,e.kind==='video'?'audio':'video'),null);
  assert.match(route.url,/^https:\/\/jacobabrahammartin\.github\.io\/JAMosMedia(?:Audio|Video)\//);
  urls.add(route.url);
}
assert.equal(urls.size,35);
for (const path of ['audio/data-overdraw.mp3','audio/megabyte-meditation.mp3','audio/x68000.mp3','audio/bg-loop.mp3','system_sounds/click.mp3','media_proxy/jam_os_dev_boot_tone.mp3','src/xr/gateway/runtime-assets/audio/tetris-gateway-background.mp3','https://other.example/audio/start.mp3','audio/../audio/start.mp3','audio%2fstart.mp3','audio/start.mp3?junk=1']) assert.equal(A.getWebHostedMediaRoute(path,'audio'),null,path);
for (const path of ['videos/jamos_proxy_project_video.mp4','media_proxy/jamos_proxy_entry.mp4','projects_subdirs/ux/99/video.mp4','boxart/Arturnia.png','doc_icons/unity.png']) assert.equal(A.getWebHostedMediaRoute(path,'video'),null,path);
assert.notEqual(A.getWebHostedMediaRoute('projects_subdirs/unity/1/video.mp4','video').url,A.getWebHostedMediaRoute('projects_subdirs/ux/1/video.mp4','video').url);
assert.equal(A.findWebHostedVideoRoute('videos/jamos_proxy_project_video.mp4',['projects_subdirs/ux/1/video.mp4']).id,'ux-design-portfolio');
assert.equal(A.findWebHostedVideoRoute('videos/jamos_proxy_project_video.mp4',['projects_subdirs/ux/99/video.mp4']),null);
class Video extends EventTarget {
  paused = false; currentTime = 10; duration = 100; loadCount=0; played=0;
  load(){this.loadCount++} play(){this.played++;return Promise.resolve()}
}
const v = new Video(), r=A.getWebHostedMediaRoute('videos/Arturnia.mp4','video');
const binding=A.bindWebHostedVideo(v,r);
assert.equal(binding.phase,'hosted');assert.equal(v.src,r.url);assert.equal(v.crossOrigin,'anonymous');
assert.equal(A.hasActiveWebHostedVideoBinding(v),true);
assert.equal(A.recoverWebHostedVideo(v),true);assert.equal(v.src,r.local);assert.equal(binding.phase,'local');assert.equal(v.loadCount,1);
v.dispatchEvent(new Event('loadedmetadata'));assert.equal(v.currentTime,10);assert.equal(v.played,1);
assert.equal(A.recoverWebHostedVideo(v),false);assert.equal(binding.phase,'exhausted');assert.equal(A.hasActiveWebHostedVideoBinding(v),false);
assert.equal(A.getWebMediaPreferredUrl(r),r.local);
A.releaseWebHostedVideo(v);assert.equal(A.recoverWebHostedVideo(v),false);
const main=readFileSync(new URL('../site/src/main.js',import.meta.url),'utf8');
const rail=readFileSync(new URL('../site/src/CardRail.js',import.meta.url),'utf8');
assert.match(main,/owner !== 'browser' \|\| !localTrack/);
assert.match(main,/this\.immersiveAudio\.src = firstSrc/);
assert.match(main,/resolveSystemSoundSource\(\{ realSrc: s\?\.bootTone/);
assert.match(rail,/!hasRealVideo && candidatesV\.length/);
assert.match(rail,/recoverWebHostedVideo\(vid\)/);
console.log('MP03: 35 unique exact paths, source scope, protected paths, proxy fallback, video retry, immutable identities, and Web/XR transport boundaries passed.');
// Isolate a second module instance to test catalog refresh and explicit local-only.
globalThis.window={location:{href:'https://example.test/?media=local'}};
const L=await import('../site/src/JamOSWebMediaAuthority.js?local-only');
assert.equal(L.getWebMediaPreferredUrl(L.getWebHostedMediaRoute('audio/start.mp3','audio')),L.getWebHostedMediaRoute('audio/start.mp3','audio').local);
assert.equal(await L.refreshWebHostedMediaCatalog(),false);
globalThis.window={location:{href:'https://example.test/'}};
globalThis.fetch=async()=>({ok:true,json:async()=>({schemaVersion:1,entries:[{...HOSTED_MEDIA_SNAPSHOT[0],scope:'xr'}]})});
const R=await import('../site/src/JamOSWebMediaAuthority.js?refresh');
assert.equal(await R.refreshWebHostedMediaCatalog(),true);
assert.equal(window.__JAMOS_WEB_HOSTED_MEDIA_REPORT__().activeEntries,35);
globalThis.fetch=async()=>{throw Error('offline')};
const F=await import('../site/src/JamOSWebMediaAuthority.js?offline');
assert.equal(await F.refreshWebHostedMediaCatalog(),false);
assert.equal(window.__JAMOS_WEB_HOSTED_MEDIA_REPORT__().activeEntries,35);
console.log('MP03: local-only override, incomplete catalog retention, and offline snapshot recovery passed.');
// Exercise the actual edited MusicManager methods in isolation, not a duplicate
// implementation. No DOM/WebXR dependency is required for transport selection.
const classText=main.slice(main.indexOf('class MusicManager {'),main.indexOf('const music = new MusicManager('));
class FakeAudio extends EventTarget { src=''; currentTime=0; preload=''; paused=true; error=null; loop=false; load(){} pause(){this.paused=true} }
const globals={Audio:FakeAudio,AC:null,DEFAULT_PLAYLIST:[],window:{location:{href:new URL('../site/',import.meta.url).href}},getWebHostedMediaRoute:A.getWebHostedMediaRoute,getWebMediaPreferredUrl:A.getWebMediaPreferredUrl,markWebHostedMediaFailed:A.markWebHostedMediaFailed};
const songIdText=main.slice(main.indexOf('function resolveMusicTrackSongId('),main.indexOf('function normalizeMusicTrackCatalog('));
const M=new Function(...Object.keys(globals),songIdText+'\n'+classText+'\nreturn MusicManager;')(...Object.values(globals));
const m=new M(()=>true,()=>1);
m.playlist=[{songId:'start',title:'Start',src:'./audio/start.mp3'}];
m.currentIndex=0;m.desiredPlaying=true;
const route=A.getWebHostedMediaRoute('audio/start.mp3','audio');
assert.equal(m.getTransportTrack('browser').src,route.url);
assert.equal(m.getTransportTrack('immersive').src,'./audio/start.mp3');
assert.equal(m.getPlaybackTrack().src,'./audio/start.mp3');
m.audio.src=route.url; m.audio.currentTime=12;
let resumed=0;m.resumeForOwner=owner=>{assert.equal(owner,'browser');resumed++};
assert.equal(m.recoverBrowserHostedTrack('browser',0,route.url),true);
assert.equal(m.audio.src,route.local);assert.equal(m.currentIndex,0);assert.equal(resumed,1);
assert.equal(m.getTransportTrack('browser').src,route.local);
assert.equal(m.getTransportTrack('immersive').src,'./audio/start.mp3');
assert.equal(m.recoverBrowserHostedTrack('browser',0,route.url),false);
assert.equal(m.recoverBrowserHostedTrack('immersive',0,route.url),false);
console.log('MP03: actual MusicManager owner-specific source, same-track fallback and duplicate recovery guards passed.');
