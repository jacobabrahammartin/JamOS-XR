"""Exercise real CardRail, GLB/shaders, preferences and media in Chromium.
No application dependencies are added. Requires Playwright and Chromium.
"""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import json
import os
import sys

ROOT=Path(__file__).resolve().parents[1]
FIXTURE='''<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/site/assets/index.css"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/examples/jsm/":"/node_modules/three/examples/jsm/"}}</script><style>body{margin:0;background:#02070c}canvas{display:block}aside{position:fixed;right:8px;top:8px;max-height:95vh;width:290px;overflow:auto;font:14px sans-serif;color:white}nav{position:fixed;bottom:10px;left:10px}nav button{padding:12px}</style></head><body><aside></aside><nav></nav><script type="module">
import * as THREE from 'three';
import { CardRail } from '/site/src/CardRail.js';
import { SECTIONS } from '/site/src/sections.js';
import { railOpts } from '/site/src/Settings.js';
import { homeCardPreferences as store } from '/site/src/home/HomeCardPreferences.js';
import { resolvePortraitCardProfile } from '/site/src/web/portrait/JamOSPortraitLayout.js';
import { mountHomeCardGraphicsPreferences } from '/site/src/home/HomeCardGraphicsPreferencesUI.js';
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(1);document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#02070c');
const camera=new THREE.PerspectiveCamera(40,innerWidth/innerHeight,.01,100);camera.position.set(0,0,9);
store.setPreset('original');
const rail=new CardRail(SECTIONS.home.items,{...railOpts,cardWidth:3.6,cardHeight:2,frameScaleX:1.52,frameScaleY:1.63,scale:1,tiltDeg:0});scene.add(rail.object3d);
mountHomeCardGraphicsPreferences(document.querySelector('aside'));
SECTIONS.home.items.forEach((item,i)=>{const b=document.createElement('button');b.textContent=item.label;b.onclick=()=>rail.setIndex(i);document.querySelector('nav').append(b)});
let last=performance.now();function tick(now){const dt=Math.min(.05,(now-last)/1000);last=now;rail.update(dt,'home');renderer.render(scene,camera);requestAnimationFrame(tick)}requestAnimationFrame(tick);
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()});
window.fixture={rail,store,scene,camera,renderer,portrait:()=>rail.setPortraitProfile(resolvePortraitCardProfile({width:innerWidth,height:innerHeight,top:130,bottom:innerHeight-80,pixelsPerUnit:innerHeight/(2*9*Math.tan(40*Math.PI/360)),frameWidth:3.6*1.52,frameHeight:2*1.63,authoredScale:1,gridScale:.88,mode:rail.layout,cameraY:0,cameraDistance:9}), 'home'),report:()=>rail.getHomeGraphicsReport(),video:()=>Array.from(scene.children[0].children).flatMap(g=>g.children).find(n=>n.userData?.homeCardGraphic==='projects')};
</script></body></html>'''
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def copyfile(self,source,outputfile):
        try:super().copyfile(source,outputfile)
        except (BrokenPipeError,ConnectionResetError):pass
    def do_GET(self):
        if self.path.split('?')[0]=='/fixture.html':
            b=FIXTURE.encode();self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
        else:super().do_GET()

http=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT)))
thread=Thread(target=http.serve_forever,daemon=True);thread.start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--ignore-gpu-blocklist'])
        page=browser.new_page(viewport={'width':1366,'height':768},device_scale_factor=1)
        errors=[]; requests=[]
        page.on('pageerror',lambda e:(errors.append(str(e)),print(str(e),file=sys.stderr)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' and ('Shader Error' in m.text or 'VALIDATE_STATUS' in m.text) else None)
        page.on('request',lambda r:requests.append(r.url) if '/assets/home-card-graphics/' in r.url else None)
        page.goto(f'http://127.0.0.1:{http.server_port}/fixture.html')
        page.wait_for_function('window.fixture?.report().length===5')
        page.wait_for_timeout(200)
        assert not requests,requests
        page.locator('[data-home-graphic-control="preset"]').select_option('enhanced')
        reports=[]
        for index,name in enumerate(['about','projects','skills','contact','settings']):
            page.evaluate('(i)=>fixture.rail.setIndex(i)',index)
            page.wait_for_function('(id)=>fixture.report().find(x=>x.id===id)?.state==="ready"',arg=name,timeout=30000)
            page.wait_for_function('(id)=>fixture.report().find(x=>x.id===id)?.focus>.999',arg=name,timeout=30000)
            reports.append(page.evaluate('()=>fixture.report()'))
            page.screenshot(path=str(ROOT.parent/f'home-{name}.png'))
        masks=page.evaluate('''()=>{
            const root=fixture.scene.getObjectByName('HomeCardGraphic_settings');const layers=[];
            root.traverse(node=>{const image=node.material?.uniforms?.uMask?.value?.image; image&&layers.push(image.getContext('2d').getImageData(0,0,1536,1536).data)});
            let samples=0,errors=0;for(let y=180;y<1350;y+=7)for(let x=180;x<1350;x+=7){const r=Math.hypot(x-768,y-768);if(r<610&&Math.abs(r-116)>3){const a=layers.reduce((n,p)=>n+p[(y*1536+x)*4+3],0);samples++;Math.abs(a-255)>3&&errors++}}
            return{layers:layers.length,samples,errors};
        }''')
        assert masks['layers']==5 and masks['errors']==0,masks
        page.locator('[data-home-graphic-control="motion"]').select_option('static')
        page.wait_for_timeout(150)
        assert all(x['motion']=='static' for x in page.evaluate('()=>fixture.report()'))
        before=page.evaluate('()=>fixture.report().map(x=>x.animationTime)')
        page.wait_for_timeout(120)
        after=page.evaluate('()=>fixture.report().map(x=>x.animationTime)')
        assert before==after,(before,after)
        page.emulate_media(reduced_motion='reduce')
        page.locator('[data-home-graphic-control="motion"]').select_option('animated')
        page.wait_for_timeout(100)
        assert all(x['motion']=='static' for x in page.evaluate('()=>fixture.report()'))
        page.emulate_media(reduced_motion='no-preference')
        page.locator('[data-home-graphic-control="preset"]').select_option('original')
        assert all(x['state']=='original' and x['ownedResources']==0 for x in page.evaluate('()=>fixture.report()'))
        # Interrupt in-flight loads; late callbacks must not reattach a visual.
        page.evaluate('()=>{fixture.store.setPreset("enhanced"); fixture.rail.update(.016,"home");fixture.store.setPreset("original")}')
        page.wait_for_timeout(1000)
        assert all(x['state']=='original' and x['ownedResources']==0 for x in page.evaluate('()=>fixture.report()'))
        page.locator('[data-home-graphic-control="settings"]').select_option('enhanced')
        page.wait_for_function('()=>fixture.report().find(x=>x.id==="settings")?.state==="ready"')
        page.set_viewport_size({'width':412,'height':915})
        page.evaluate('''()=>fixture.portrait()''')
        page.wait_for_timeout(300)
        page.screenshot(path=str(ROOT.parent/'home-settings-portrait.png'))
        page.evaluate('()=>fixture.rail.setLayout("grid")')
        page.wait_for_timeout(500)
        page.evaluate('()=>{fixture.rail.setLayout("rail");fixture.rail.setIndex(4)}')
        page.wait_for_function('()=>fixture.report().find(x=>x.id==="settings")?.focus>.999')
        page.evaluate('()=>{fixture.rail.activateHomeGraphic(4);fixture.rail.transitionTo([{label:"OS Settings"}],"rail")}')
        assert page.evaluate('()=>!!fixture.rail._homeExitFeedback')
        page.wait_for_function('()=>!fixture.rail._homeExitFeedback')
        assert not errors,errors
        print(json.dumps({'result':'passed','checks':['original requests zero enhancement assets','five real graphics loaded','actual GLB and GLSL rendered','static mode','system reduced motion','disabled resources released','late load rejection','portrait resize','grid transition'],'asset_requests':len(requests),'reports':reports[-1],'errors':errors},indent=2))
        browser.close()
finally:http.shutdown();http.server_close()
