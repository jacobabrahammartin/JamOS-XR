"""Regenerate registered, lossless progress/coverage textures from original art.
Usage: python prepare_welcome_maps.py ORIGINAL_TEXTURE_DIR OUTPUT_DIR
Requires numpy and Pillow. Original assets remain untouched.
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image

SRC, OUT = map(Path, sys.argv[1:3])
OUT.mkdir(parents=True, exist_ok=True)
HELLO = ("hello_and_welcome_to_border_stroke_matched.png", "hello_and_welcome_to_inner_fill_matched.png")
LOGO = ("jamos_border_rgba.png", "jamos_fill_rgba.png")

def packed_channels(im, crop, kind, border):
    # Original hue histogram sampled in the same full-image coordinate system.
    stride = 2 if im.width * im.height > 1_500_000 else 1
    x0,y0,x1,y1 = crop
    assert x0 % stride == y0 % stride == 0
    src = np.asarray(im.crop(crop), dtype=np.float64) / 255
    r,g,b,a = src.transpose(2,0,1)
    mx, mn = np.maximum.reduce([r,g,b]), np.minimum.reduce([r,g,b])
    d = mx-mn
    div = np.where(d > 1e-6,d,1)
    hue = np.where(d <= 1e-6,0,np.where(mx==r,(g-b)/div,np.where(mx==g,(b-r)/div+2,(r-g)/div+4))) % 6 * 60
    coverage = a if kind == "hello" else np.where(a <= .001,0,np.where(a < .999,a,mx))
    sampled = coverage[::stride,::stride]
    degrees = hue[::stride,::stride]
    hist = np.bincount(np.minimum(359,degrees.astype(int))[sampled>.02],weights=sampled[sampled>.02],minlength=360)
    eps = hist.sum()*.0005
    assert hist.sum()>0
    best_len,best_start,gap,start = -1,0,0,0
    for i in range(720):
        if hist[i%360]<=eps:
            if gap==0: start=i%360
            gap+=1
        else:
            if gap>best_len: best_len,best_start=gap,start
            gap=0
    start=(best_start+best_len)%360
    arc=max(1,360-min(360,max(0,best_len)))
    prog=np.floor(np.clip((np.where(hue<start,hue+360,hue)-start)/arc,0,1)*255).astype(np.uint8)
    mask=np.where(coverage>.01,np.floor(coverage*255),0).astype(np.uint8)
    prog[mask==0]=0
    if kind=="hello" and border:
        # Authored 1.1 px dilation: only cardinal neighbors are within radius.
        # Exact scan-order tie breaking, no dilation of existing coverage.
        best=np.zeros_like(mask,dtype=float)
        best_progress=np.zeros_like(prog)
        for dy,dx in [(-1,0),(0,-1),(0,1),(1,0)]:
            candidate=np.roll(mask,(-dy,-dx),axis=(0,1))*(.35+.65*(1-1/1.1))
            select=(mask==0)&(candidate>best)
            best[select]=candidate[select]
            shifted=np.roll(prog,(-dy,-dx),axis=(0,1))
            best_progress[select]=shifted[select]
        empty=mask==0
        mask[empty]=np.floor(best[empty]+.5).astype(np.uint8)
        prog[empty]=best_progress[empty]
    return prog,mask

def resample(prog,mask,size):
    # Filter coverage and premultiplied progress independently. Never average
    # hues around their cyclic discontinuity or introduce progress from blank pixels.
    def resize(a):
        return np.asarray(Image.fromarray(a.astype(np.float32)).resize(size,Image.Resampling.BOX))
    if size==(mask.shape[1],mask.shape[0]): return prog,mask
    cov=resize(mask)
    premul=resize(prog.astype(np.float32)*mask)
    progress=np.divide(premul,cov,out=np.zeros_like(cov),where=cov>0)
    return np.clip(np.rint(progress),0,255).astype(np.uint8),np.clip(np.rint(cov),0,255).astype(np.uint8)

for kind, names in [("hello",HELLO),("jamos",LOGO)]:
    images=[Image.open(SRC/name).convert("RGBA") for name in names]
    assert images[0].size==images[1].size
    crop=(0,0,*images[0].size)
    if kind=="hello":
        boxes=[im.getchannel("A").getbbox() for im in images]
        # Shared, even-aligned crop (16 source px margin for the 1.1px dilation).
        crop=(2*((min(b[0] for b in boxes)-16)//2),2*((min(b[1] for b in boxes)-16)//2),
              2*((max(b[2] for b in boxes)+17)//2),2*((max(b[3] for b in boxes)+17)//2))
    w,h=crop[2]-crop[0],crop[3]-crop[1]
    print(kind, crop)
    for idx,im in enumerate(images):
        part="border" if idx==0 else "fill"
        prog,mask=packed_channels(im,crop,kind,idx==0)
        for tier,width in ([("mobile",2048),("desktop",4096)] if kind=="hello" else [("shared",w)]):
            size=(width,round(h*width/w))
            p,a=resample(prog,mask,size)
            # RGB lossless data PNG with no alpha/premultiplication or color profile:
            # R=progress, G=coverage, B=valid-map sentinel (255).
            rgb=np.stack((p,a,np.full_like(a,255)),axis=-1)
            assert a.max()>200 and (a==0).mean()>.15 and a[0,0]==0
            Image.fromarray(rgb,"RGB").save(OUT/f"{kind}-{part}-{tier}.png",optimize=True)
            print(part,tier,size,"coverage",round((a>5).mean(),3))
            if tier=="mobile":
                rgba=np.stack((np.full_like(a,255),np.full_like(a,255),np.full_like(a,255),a),axis=-1)
                Image.fromarray(rgba,"RGBA").save(OUT/f"{kind}-{part}-fallback.png",optimize=True)
