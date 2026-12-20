"""Chromium layout, input, lifecycle and raw WebGL shader verification.
Requires Playwright and Chromium; no application runtime dependency additions.
Run: python tests/browser-video-glass-pass15.py
"""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from tempfile import TemporaryDirectory
from threading import Thread
from contextlib import contextmanager
from playwright.sync_api import sync_playwright
import json
import re
import os

ROOT = Path(__file__).resolve().parents[1]
MODAL = (ROOT / 'site/src/VideoModalSystem.js').read_text()
MARKUP = re.search(r'this\.dockContainer\.innerHTML = `([\s\S]*?)`;', MODAL).group(1)
BASE_FRAGMENT = re.search(r'const fragment = /\* glsl \*/ `([\s\S]*?)`;', (ROOT / 'site/src/RoundedVideoMaterial.js').read_text()).group(1)

FIXTURE = r'''<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><link rel="stylesheet" href="/site/assets/index.css"><style>html,body{width:100%;height:100%;margin:0;overflow:hidden;background:#01070b}#app{background:linear-gradient(180deg,#a6cde1 50%,#8193a1 50%)}</style></head>
<body><canvas id="app"></canvas><div id="jam-video-dock" style="display:flex">__MARKUP__</div>
<script type="module">
import { JamOSVideoGlassController } from '/site/src/web/video/JamOSVideoGlassController.js';
import { createGlassFragment } from '/site/src/web/video/JamOSGlass.js';
const dock=document.querySelector('#jam-video-dock'), canvas=document.querySelector('#app');
const material={amount:0,bounds:null,writes:0,measures:0,setGlassAmount(n){this.amount=n;this.writes++},setGlassDock(b){this.bounds=b;this.measures++}};
const ctrl=new JamOSVideoGlassController(dock,material,canvas);
const aspect=Number(new URLSearchParams(location.search).get('aspect'))||16/9;
function project(){
 const w=innerWidth,h=innerHeight,videoW=.96*Math.min(w,h*aspect),videoH=videoW/aspect;
 const wf=Number((videoW/w).toFixed(6)),hf=Number((videoH/h).toFixed(6));
 dock.style.setProperty('--video-width',(100*wf)+'%');dock.style.setProperty('--video-height',(100*hf)+'%');
 ctrl.setProjection(wf,hf);
}
project();addEventListener('resize',project);ctrl.setPresentation('visible');
function tick(now){ctrl.update(now);requestAnimationFrame(tick)}requestAnimationFrame(tick);
document.querySelector('#vc-time').textContent='0:13 / 5:25';
const seek=document.querySelector('#vc-seek');
seek.value=4;
seek.style.setProperty('--vc-progress','4%');
seek.addEventListener('input',()=>seek.style.setProperty('--vc-progress',seek.value+'%'));
window.fixture={ctrl,material,dock,aspect,project};
const baseFragment=__FRAGMENT__;
window.compileAndRead = () => {
 const c=document.createElement('canvas');c.width=128;c.height=72;
 const gl=c.getContext('webgl',{antialias:false,preserveDrawingBuffer:true});
 if(!gl)throw Error('WebGL unavailable');
 if(!gl.getExtension('OES_standard_derivatives'))throw Error('Missing derivatives');
 const vertex='attribute vec2 position; varying vec2 vUv; void main(){vUv=(position+1.0)*0.5;gl_Position=vec4(position,0.,1.);}';
 const compile=(type,source)=>{const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));return shader};
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
 const data=new Uint8Array(128*72*4);
 for(let y=0;y<72;y++)for(let x=0;x<128;x++){const i=(y*128+x)*4;data.set([x*2,y*3,(x+y)%2?190:80,255],i)}
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,128,72,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 const read=(x,y)=>{const p=new Uint8Array(4);gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);return Array.from(p)};
 const draw=(fragment,amount)=>{
  const p=gl.createProgram();gl.attachShader(p,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,'#extension GL_OES_standard_derivatives : enable\n'+fragment));gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  gl.useProgram(p);const pos=gl.getAttribLocation(p,'position');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
  const loc=n=>gl.getUniformLocation(p,n);gl.uniform1i(loc('map'),0);gl.uniform1f(loc('aspect'),128/72);
  gl.uniform1f(loc('radius'),.02);gl.uniform1f(loc('blur'),0);gl.uniform2f(loc('resolution'),128,72);
  gl.uniform4f(loc('bgColor'),0,0,0,0);gl.uniform1f(loc('opacity'),1);
  gl.uniform1f(loc('jamosGlassAmount'),amount);gl.uniform4f(loc('jamosGlassRect'),.05,.06,.9,.28);gl.uniform1f(loc('jamosGlassRadius'),.09);
  gl.viewport(0,0,128,72);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  return {outside:read(64,50),inside:read(64,14),rim:read(12,12),error:gl.getError()};
 };
 const base=draw(baseFragment,0);
 return {base,compact0:draw(createGlassFragment(baseFragment,'compact'),0),compact1:draw(createGlassFragment(baseFragment,'compact'),1),optical0:draw(createGlassFragment(baseFragment,'optical'),0),optical1:draw(createGlassFragment(baseFragment,'optical'),1)};
};
</script></body></html>'''.replace('__MARKUP__',MARKUP).replace('__FRAGMENT__',json.dumps(BASE_FRAGMENT))

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

@contextmanager
def server():
    with TemporaryDirectory() as work:
        root=Path(work)
        (root/'site').symlink_to(ROOT/'site',target_is_directory=True)
        (root/'fixture.html').write_text(FIXTURE)
        http=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=work))
        thread=Thread(target=http.serve_forever,daemon=True);thread.start()
        try: yield f'http://127.0.0.1:{http.server_port}/fixture.html'
        finally: http.shutdown();http.server_close()

CASES=[
    (1366,768,16/9,False),(1920,1080,16/9,False),(740,306,16/9,True),
    (854,415,16/9,True),(360,740,16/9,True),(412,915,16/9,True),
    (740,306,9/16,True),(360,740,21/9,True),(320,180,16/9,True),
]
GEOMETRY='''()=>{const f=window.fixture,rect=n=>n.getBoundingClientRect().toJSON(),w=.96*Math.min(innerWidth,innerHeight*f.aspect),h=w/f.aspect;
 const b=rect(f.dock.querySelector('.video-controls-bar')),d=rect(f.dock);
 return{bar:b,dock:d,video:{left:(innerWidth-w)/2,right:(innerWidth+w)/2,top:(innerHeight-h)/2,bottom:(innerHeight+h)/2},controls:[...f.dock.querySelector('.video-controls-bar').children].map(e=>({id:e.id,...rect(e)})),bounds:f.material.bounds,measures:f.material.measures,amount:f.material.amount,state:f.dock.dataset.glassState}}'''
def check_layout(geo):
    b,d,v=geo['bar'],geo['dock'],geo['video']
    assert abs(b['width']-d['width'])<1,geo
    assert b['left']>=v['left']-.5 and b['right']<=v['right']+.5 and b['top']>=v['top']-.5 and b['bottom']<=v['bottom']+.5,geo
    for c in geo['controls']:
        assert c['left']>=b['left']-.5 and c['right']<=b['right']+.5 and c['top']>=b['top']-.5 and c['bottom']<=b['bottom']+.5,geo
    for i,c in enumerate(geo['controls']):
        for d in geo['controls'][i+1:]:
            overlap=min(c['right'],d['right'])-max(c['left'],d['left'])
            vertical=min(c['bottom'],d['bottom'])-max(c['top'],d['top'])
            assert overlap<=.5 or vertical<=.5,(c,d,geo)
    seek=next(c for c in geo['controls'] if c['id']=='vc-seek')
    assert seek['width']>min(100,b['width']*.6),geo
    uv=geo['bounds']
    assert 0<=uv['x']<1 and 0<=uv['y']<1 and uv['x']+uv['width']<=1.00001 and uv['y']+uv['height']<=1.00001,geo
    assert abs(uv['width']*(v['right']-v['left'])-b['width'])<1,geo

with server() as base, sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,
        args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for index,(width,height,aspect,touch) in enumerate(CASES):
        page=browser.new_page(viewport={'width':width,'height':height},is_mobile=touch,has_touch=touch)
        errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
        page.goto(f'{base}?aspect={aspect}')
        page.wait_for_function("window.fixture?.material.bounds?.width>0")
        check_layout(page.evaluate(GEOMETRY))
        before=page.evaluate(GEOMETRY)
        page.locator('#vc-glass').click()
        page.wait_for_function("fixture.dock.dataset.glassState==='to-glass' && fixture.material.amount > .05")
        mid=page.evaluate(GEOMETRY)
        assert mid['controls']==before['controls'],(before,mid)
        page.locator('#vc-glass').click()
        page.wait_for_function("fixture.dock.dataset.glassState==='classic'")
        assert page.evaluate("fixture.material.amount")==0
        page.locator('#vc-glass').click()
        page.wait_for_function("fixture.dock.dataset.glassState==='glass'")
        after=page.evaluate(GEOMETRY)
        assert after['amount']==1 and after['controls']==before['controls'],after
        assert page.locator('#vc-glass').get_attribute('aria-pressed')=='true'
        seek=page.locator('#vc-seek');seek.focus();seek.press('End')
        assert seek.input_value()=='100'
        seek.press('Home');assert seek.input_value()=='0'
        page.evaluate("fixture.ctrl.setPresentation('hidden')")
        assert page.evaluate('fixture.material.amount')==0
        page.evaluate("fixture.ctrl.setPresentation('visible')")
        assert page.evaluate('fixture.material.amount')==1
        # Actual orientation/viewport change without recreating the controller.
        if touch and width>height:
            page.set_viewport_size({'width':height,'height':width})
            page.wait_for_function("fixture.material.measures>"+str(after['measures']))
            check_layout(page.evaluate(GEOMETRY))
        if index==0:
            samples=page.evaluate("compileAndRead()")
            for k in ['compact0','optical0']:
                assert samples[k]==samples['base'],samples
            for k in ['compact1','optical1']:
                assert samples[k]['outside']==samples['base']['outside'] and samples[k]['inside']!=samples['base']['inside'] and samples[k]['error']==0,samples
            print('PASS both real GLSL programs: compile/link, original classic pixels, unaffected outside-dock pixels, transformed inside pixels',flush=True)
        assert not errors,errors
        print(f'PASS {width}x{height}, aspect={aspect:.3f}: projected dock, no overlap, seek input, reversible glass and restoration',flush=True)
        page.close()
    page=browser.new_page(viewport={'width':740,'height':306},has_touch=True,is_mobile=True,reduced_motion='reduce')
    page.goto(base);page.wait_for_function("window.fixture?.material.bounds?.width>0")
    page.locator('#vc-glass').click()
    assert page.evaluate("fixture.dock.dataset.glassState")== 'glass'
    page.locator('#vc-glass').click()
    assert page.evaluate("fixture.dock.dataset.glassState")== 'classic'
    print('PASS reduced-motion immediate completion',flush=True)
    page.close();browser.close()
