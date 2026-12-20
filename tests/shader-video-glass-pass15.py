"""Compile and render the actual two shader variants in Mesa/OpenGL ES.
Uses standard-library ctypes, Node and system EGL/GLES (software or hardware).
"""
import ctypes as C
from pathlib import Path
import json
import os
import subprocess

ROOT=Path(__file__).resolve().parents[1]
os.environ.setdefault('EGL_PLATFORM','surfaceless')
os.environ.setdefault('LIBGL_ALWAYS_SOFTWARE','1')
egl=C.CDLL('libEGL.so.1'); gl=C.CDLL('libGLESv2.so.2')
P=C.c_void_p; I=C.c_int; U=C.c_uint; F=C.c_float; B=C.c_ubyte
def bind(lib,name,restype,*args):
    fn=getattr(lib,name);fn.restype=restype;fn.argtypes=list(args);return fn
display=bind(egl,'eglGetDisplay',P,P)(None)
init=bind(egl,'eglInitialize',U,P,C.POINTER(I),C.POINTER(I))
major,minor=I(),I(); assert init(display,C.byref(major),C.byref(minor))
assert bind(egl,'eglBindAPI',U,U)(0x30A0)
attrs=(I*13)(0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3033,1,0x3040,4,0x3038)
config=P(); count=I(); assert bind(egl,'eglChooseConfig',U,P,C.POINTER(I),C.POINTER(P),I,C.POINTER(I))(display,attrs,C.byref(config),1,C.byref(count)) and count.value
surface=bind(egl,'eglCreatePbufferSurface',P,P,P,C.POINTER(I))(display,config,(I*5)(0x3057,128,0x3056,72,0x3038))
ctx=bind(egl,'eglCreateContext',P,P,P,P,C.POINTER(I))(display,config,None,(I*3)(0x3098,2,0x3038))
assert ctx and surface and bind(egl,'eglMakeCurrent',U,P,P,P,P)(display,surface,surface,ctx)
def g(name,ret,*args): return bind(gl,name,ret,*args)
def get_string(key):return g('glGetString',C.c_char_p,U)(key).decode()
print('Shader validation renderer:',get_string(0x1F01))
assert 'GL_OES_standard_derivatives' in get_string(0x1F03)

script="""import { readFileSync } from 'node:fs';
import { createGlassFragment } from './site/src/web/video/JamOSGlass.js';
const s=readFileSync('./site/src/RoundedVideoMaterial.js','utf8').split('const fragment = /* glsl */ `')[1].split('`;')[0];
console.log(JSON.stringify({base:s,compact:createGlassFragment(s,'compact'),optical:createGlassFragment(s,'optical')}));"""
shaders=json.loads(subprocess.check_output(['node','--input-type=module','-e',script],cwd=ROOT,text=True))
vsrc='attribute vec2 position; varying vec2 vUv;void main(){vUv=(position+1.0)*0.5;gl_Position=vec4(position,0.,1.);}'
def compile_shader(typ,src):
    shader=g('glCreateShader',U,U)(typ)
    raw=src.encode(); ptr=C.c_char_p(raw); length=I(len(raw))
    g('glShaderSource',None,U,I,C.POINTER(C.c_char_p),C.POINTER(I))(shader,1,C.byref(ptr),C.byref(length))
    g('glCompileShader',None,U)(shader); status=I()
    g('glGetShaderiv',None,U,U,C.POINTER(I))(shader,0x8B81,C.byref(status))
    log=C.create_string_buffer(8192)
    g('glGetShaderInfoLog',None,U,I,C.POINTER(I),P)(shader,len(log),None,log)
    assert status.value,log.value.decode()
    return shader
vertex=compile_shader(0x8B31,vsrc)
def program(fragment):
    frag=compile_shader(0x8B30,'#extension GL_OES_standard_derivatives : enable\n'+fragment)
    p=g('glCreateProgram',U)()
    g('glAttachShader',None,U,U)(p,vertex);g('glAttachShader',None,U,U)(p,frag);g('glLinkProgram',None,U)(p);status=I()
    g('glGetProgramiv',None,U,U,C.POINTER(I))(p,0x8B82,C.byref(status))
    log=C.create_string_buffer(8192);g('glGetProgramInfoLog',None,U,I,C.POINTER(I),P)(p,len(log),None,log)
    assert status.value,log.value.decode();return p
data=(B*(128*72*4))(*[ch for y in range(72) for x in range(128) for ch in (x*2,y*3,190 if (x+y)%2 else 80,255)])
texture=U();g('glGenTextures',None,I,C.POINTER(U))(1,C.byref(texture));g('glBindTexture',None,U,U)(0x0DE1,texture)
g('glTexImage2D',None,U,I,I,I,I,I,U,U,P)(0x0DE1,0,0x1908,128,72,0,0x1908,0x1401,data)
for k,v in [(0x2801,0x2601),(0x2800,0x2601),(0x2802,0x812F),(0x2803,0x812F)]:g('glTexParameteri',None,U,U,I)(0x0DE1,k,v)
verts=(F*8)(-1,-1,1,-1,-1,1,1,1)
def draw(p,amount):
    g('glUseProgram',None,U)(p)
    loc=lambda name:g('glGetUniformLocation',I,U,C.c_char_p)(p,name.encode())
    pos=g('glGetAttribLocation',I,U,C.c_char_p)(p,b'position')
    g('glEnableVertexAttribArray',None,U)(pos)
    g('glVertexAttribPointer',None,U,I,U,B,I,P)(pos,2,0x1406,0,0,verts)
    g('glUniform1i',None,I,I)(loc('map'),0)
    for name,v in [('aspect',128/72),('radius',.02),('blur',0),('opacity',1),('jamosGlassAmount',amount),('jamosGlassRadius',.09)]:g('glUniform1f',None,I,F)(loc(name),v)
    g('glUniform2f',None,I,F,F)(loc('resolution'),128,72)
    g('glUniform4f',None,I,F,F,F,F)(loc('bgColor'),0,0,0,0)
    g('glUniform4f',None,I,F,F,F,F)(loc('jamosGlassRect'),.05,.06,.9,.28)
    g('glViewport',None,I,I,I,I)(0,0,128,72);g('glClearColor',None,F,F,F,F)(0,0,0,0);g('glClear',None,U)(0x4000)
    g('glDrawArrays',None,U,I,I)(5,0,4)
    pixels=(B*(128*72*4))()
    g('glReadPixels',None,I,I,I,I,U,U,P)(0,0,128,72,0x1908,0x1401,pixels)
    assert g('glGetError',U)()==0
    return bytes(pixels)
base=draw(program(shaders['base']),0)
for profile in ['compact','optical']:
    p=program(shaders[profile])
    classic=draw(p,0); glass=draw(p,1); mid=draw(p,.5)
    assert classic==base,profile
    def region(frame,x,y):return frame[(y*128+x)*4:(y*128+x+1)*4]
    # A large untouched region outside the dock must be byte-for-byte identical.
    assert glass[30*128*4:]==base[30*128*4:],profile
    assert mid[30*128*4:]==base[30*128*4:],profile
    assert region(base,64,14)!=region(glass,64,14)
    assert region(base,64,14)!=region(mid,64,14)!=region(glass,64,14)
    print(f'PASS {profile}: compile/link; classic identical; full outside region identical; optical pixels evolve inside.')
assert bind(egl,'eglDestroyContext',U,P,P)(display,ctx)
assert bind(egl,'eglDestroySurface',U,P,P)(display,surface)
bind(egl,'eglTerminate',U,P)(display)
