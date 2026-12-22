import test from "node:test";
import assert from "node:assert/strict";
import {createViewportSnapshot, JamOSViewportCoordinator, VIEWPORT_POLICY} from "../site/src/web/viewport/JamOSViewportCoordinator.js";
import {resolvePortraitCardProfile, resolvePortraitRailY, resolvePortraitZenithFrame,
    resolvePortraitInterior, resolvePortraitFrameBands, PORTRAIT_RAIL_COMPOSITION} from "../site/src/web/portrait/JamOSPortraitLayout.js";
import {resolveProjectOverlayLayout} from "../site/src/projects/ProjectOverlayLayoutResolver.js";
import {fitAboutZenithScale} from "../site/src/web/about/JamOSAboutZenith.js";
const snapshot=(w,h,native="portrait",extra={})=>createViewportSnapshot({
    innerWidth:w,innerHeight:h,canvasWidth:w,canvasHeight:h,nativeOrientation:native,
    policy:VIEWPORT_POLICY.HANDHELD_LANDSCAPE,allowPortrait:true,...extra});
function host() {
    let current=snapshot(412,720), id=0;
    const frames=new Map(),timers=new Map(),applied=[];
    const c=new JamOSViewportCoordinator({read:()=>current,apply:s=>applied.push(s),validate:()=>true,present:()=>{},
        requestFrame:cb=>(frames.set(++id,cb),id),cancelFrame:id=>frames.delete(id),
        setTimer:cb=>(timers.set(++id,cb),id),clearTimer:id=>timers.delete(id)});
    const flush=()=>Array.from({length:20},()=>{
        const batch=[...frames.values(),...timers.values()];frames.clear();timers.clear();batch.forEach(fn=>fn());
    });
    const change=(s,reason="resize")=>{current=s;c.notify(reason);};
    c.notify("initial");flush();
    return {c,frames,timers,applied,flush,change};
}
test("landscape pixels adopt landscape projection immediately despite stale native metadata",()=>{
    const h=host(), target=snapshot(805,333);
    h.change(target);
    assert.equal(h.c.geometry,target);
    assert.equal(h.applied.at(-1),target);
    h.flush();
    assert.equal(h.c.phase,"stable");assert.equal(h.c.committed,target);
});
test("superseding validation preserves the geometry already written to camera/renderer",()=>{
    const h=host(), landscape=snapshot(805,333);
    h.change(landscape);
    assert.equal(h.c.phase,"validating");
    const retired=[...h.frames.values()];
    h.change(snapshot(805,340),"canvas-box");
    assert.equal(h.c.geometry.width,805);assert.equal(h.c.geometry.height,340);
    retired.forEach(cb=>cb());h.flush();
    assert.equal(h.c.committed.height,340);
});
test("render-box preflight handles canvas changes ahead of inner/native metrics",()=>{
    const h=host();
    h.change(snapshot(412,720,"portrait",{canvasWidth:805,canvasHeight:333}),"render-box");
    assert.equal(h.c.geometry.width,805);assert.equal(h.c.geometry.height,333);
    assert.equal(h.c.geometry.orientation,"landscape");
});
test("editing resize preserves handheld composition but uses actual render box",()=>{
    const previousGeometry=snapshot(412,720);
    const edit=snapshot(412,260,"portrait",{inputViewport:"editing",previousGeometry});
    assert.equal(edit.height,260);assert.equal(edit.orientation,"portrait");assert(edit.ready);
    const rotated=snapshot(805,333,"portrait",{inputViewport:"editing",previousGeometry});
    assert.equal(rotated.orientation,"landscape");
});
const profile=(width=360,height=720,mode="rail",railFocusAnchor)=>resolvePortraitCardProfile({
    width,height,top:190,bottom:height-50,pixelsPerUnit:height/6.5,frameWidth:4.7,
    frameHeight:2.6,authoredScale:1,gridScale:.88,mode,cameraY:1,cameraDistance:5,railFocusAnchor});
test("developer Rail center option raises focus without changing scale, depth or Grid",()=>{
    assert.equal(PORTRAIT_RAIL_COMPOSITION.focusAnchor,"center");
    const lower=profile(360,720,"rail","lower"),center=profile(360,720,"rail","center");
    assert(center.centerPx<lower.centerPx);assert.equal(center.factor,lower.factor);
    assert.equal(center.gridStride,lower.gridStride);
    assert(center.frameTop>=center.top);assert(center.frameBottom<=center.bottom);
    assert.deepEqual(profile(360,720,"grid","lower"),profile(360,720,"grid","center"));
    assert.equal(resolvePortraitRailY(center,0,0,2.2),0);
});
test("portrait Zenith fits exact projective bounds independently of incoming group scale",()=>{
    [320,360,412,480].forEach(w=>[640,720,960].forEach(h=>{
        const bounds=resolvePortraitZenithFrame(profile(w,h),4.7,2.6);
        assert(bounds.left>0 && bounds.right<w);
        const center={x:0,y:0,z:0,w:1};
        const directions=[-1,1].flatMap(x=>[-1,1].map(y=>({x:x*.4,y:y*.4,z:0,w:0})));
        const max=fitAboutZenithScale({center,directions,bounds:{...bounds,top:12,bottom:h-12}});
        assert(max>0);assert(max*.4<=1-bounds.left*2/w);
    }));
});
test("portrait folders stay top-rooted inside the available space, native media aspect preserved",()=>{
    [2.5,3.6,4.7].forEach(width=>[1,2,4].forEach(height=>{
        const input={viewportKind:"mobile-portrait",cardWidth:width,
            frameTopY:height/2,frameBottomY:-height/2,videoBaseWidth:3.2,
            videoBaseHeight:1.8,folderBaseHeight:.9,folderBaseWidth:5,folderOpenVisualHeightMultiplier:2,dockHeight:.08};
        const p=resolveProjectOverlayLayout(input);
        assert(p.folderBottomTargetY>=input.frameBottomY-1e-8);
        assert(p.videoOpenCenterY+1.8*p.videoOpenScale/2<=input.frameTopY);
        assert(3.2*p.videoOpenScale<=width);
    }));
});
test("portrait interior reserves title, badges, description and dock around proportional media",()=>{
    const p=resolvePortraitInterior({width:4.7,top:3,bottom:-3,labelHeight:.25,
        subtitleHeight:.2,iconCount:6,mediaWidth:3.2,mediaHeight:1.8,descriptionHeight:.4,dockHeight:.08});
    assert(p.titleY>p.subtitleY && p.subtitleY>p.iconsY);
    assert(p.mediaY+1.8*p.mediaScale/2<=p.mediaTop+1e-8);
    assert(p.mediaY-1.8*p.mediaScale/2>=p.mediaBottom-1e-8);
    assert(p.descriptionY<p.dockY && p.dockY<p.mediaBottom);
});

test("unchanged CSS box can immediately reconcile real camera or renderer drift",()=>{
    const h=host();
    const before=h.applied.length;
    h.c.notify("render-geometry-drift");
    assert.equal(h.applied.length,before+1);
    h.flush(); assert.equal(h.c.phase,"stable");
});

test("centered cascade exposes strictly separated card edges with authored scale and depth",()=>{
    const p=resolvePortraitCardProfile({width:360,height:720,top:190,bottom:670,
        pixelsPerUnit:104,frameWidth:4.7,frameHeight:2.6,authoredScale:1,gridScale:.88,
        mode:"rail",cameraY:1,cameraDistance:6,visibleCount:5});
    const edges=Array.from({length:5},(_,i)=>{
        const depth=-.8*Math.pow(i,1.4);
        const scale=Math.max(.45,1-.23*i);
        const pixels=p.pixelsPerUnit*p.cameraDistance/(p.cameraDistance-depth);
        const y=resolvePortraitRailY(p,i,depth,2.56,scale)+p.centerY;
        return p.viewportHeight*.5-(y-p.cameraY)*pixels-p.cardHeight*.5*scale*pixels/p.pixelsPerUnit;
    });
    assert(Math.abs(p.centerPx-360)<1);
    edges.slice(1).forEach((edge,i)=>assert(edges[i]-edge>=8));
    assert(Math.abs(edges.at(-1)-p.top)<1e-8);
});

test("portrait media expands independently and empty optional bands do not consume space",()=>{
    const input={width:4.7,top:1.786,bottom:-1.786,labelHeight:.4,mediaWidth:2.8,mediaHeight:1.575};
    const plain=resolvePortraitInterior(input);
    const project=resolvePortraitInterior({...input,subtitleHeight:.2,iconCount:6,iconSize:.26,
        descriptionHeight:.6,dockHeight:.08});
    assert(plain.mediaScale>1.4);
    assert(project.mediaScale>1.2);
    assert(project.mediaScale*2.8<=project.innerWidth+1e-8);
    assert(project.mediaY-1.575*project.mediaScale/2>=project.mediaBottom-1e-8);
    assert(project.mediaY+1.575*project.mediaScale/2<=project.mediaTop+1e-8);
});

test("portrait frame bands preserve the authored edge thickness with invariant visible bounds",()=>{
    [1,1.12,1.8,2.4,3.2].forEach(frameY=>{
        const {source,target}=resolvePortraitFrameBands(.06,.17,frameY);
        assert.equal(source[1],target[1]); assert.equal(source[4],target[4]);
        assert(Math.abs((target[2]-target[1])*frameY-(source[2]-source[1]))<1e-9);
        assert(target.every((value,i)=>i===0||value>target[i-1]));
        assert.equal(target[0],0); assert.equal(target.at(-1),1);
    });
});
test("portrait project layout gives the dock a readable band and yields the description band to the folder",()=>{
    [3.2,3.8,4.6].forEach(width=>[2.6,3.8,5.5].forEach(height=>{
        const p=resolvePortraitInterior({width,top:height/2,bottom:-height/2,iconCount:6,
            labelHeight:.24,descriptionHeight:.34,mediaWidth:3.24,mediaHeight:1.8225,dockHeight:.08});
        assert(p.dockHeight>.08);
        const open=resolveProjectOverlayLayout({viewportKind:"mobile-portrait",cardWidth:p.innerWidth,
            frameTopY:p.mediaTop,frameBottomY:p.bottom+p.gap,dockHeight:p.dockHeight,
            folderBaseWidth:5,folderBaseHeight:.9,folderOpenVisualHeightMultiplier:2,
            videoBaseWidth:3.24,videoBaseHeight:1.8225});
        assert(open.folderBottomTargetY>=p.bottom+p.gap-1e-9);
        assert(open.videoOpenCenterY-1.8225*open.videoOpenScale/2>open.dockOpenCenterY+p.dockHeight/2);
        assert(open.dockOpenCenterY-p.dockHeight/2>open.folderOpenRootY);
        assert(open.folderOpenScale*5<=p.innerWidth);
    }));
});

test("portrait titles retain an independent, larger, ink-width-bounded size", async () => {
    const {PORTRAIT_CARD_TITLE_SCALE} = await import("../site/src/web/portrait/JamOSPortraitLayout.js");
    const input = {width:4.7,top:2.2,bottom:-2.2,labelHeight:.4,labelInkWidth:1.6,
        mediaWidth:3.2,mediaHeight:1.8,descriptionHeight:.7,descriptionWidth:4.3,dockHeight:.08};
    const p=resolvePortraitInterior(input);
    assert.equal(p.titleScale,PORTRAIT_CARD_TITLE_SCALE);
    assert(p.titleScale>1 && p.descriptionScale>0);
    assert(p.titleY + input.labelHeight*.25*p.titleScale < input.top);
    const long=resolvePortraitInterior({...input,labelInkWidth:4.5});
    assert(long.titleScale*4.5<=long.innerWidth+1e-9);
    assert(p.mediaY-1.8*p.mediaScale/2>=p.mediaBottom-1e-9);
});
test("portrait folder uses spare vertical space while preserving native media and bounded root",()=>{
    const input = {viewportKind:"mobile-portrait",cardWidth:4.2,frameTopY:2.2,frameBottomY:-2.2,
        videoBaseWidth:3.2,videoBaseHeight:1.8,folderBaseWidth:5,folderBaseHeight:.9,dockHeight:.26};
    const p=resolveProjectOverlayLayout(input);
    assert(p.folderAspectY>1 && p.folderAspectY<=1.8);
    assert(p.folderBottomTargetY>=input.frameBottomY);
    assert.equal(p.debug.folderOpenVisualHeight,1.8*p.folderOpenScale*p.folderAspectY);
    const nativeFolderH=1.8*p.folderOpenScale;
    const nativeVideoHeight=Math.min(input.cardWidth*.94/input.videoBaseWidth*input.videoBaseHeight,
        input.frameTopY-input.frameBottomY-input.dockHeight-input.cardWidth*.015*4-nativeFolderH);
    assert(p.videoOpenScale*input.videoBaseHeight>=nativeVideoHeight*.8-1e-9);
    const native=resolveProjectOverlayLayout({...input,viewportKind:"mobile"});
    assert.equal(native.folderAspectY,undefined);
});
test("only center dock icon toggles, all side icons retain label actions, background is inert",async()=>{
    const {resolveProjectDockAction:action,matchesProjectDockPress:matches,resolveNativeProjectDockDensity:density}
        = await import("../site/src/projects/ProjectOverlayLayoutResolver.js");
    assert.equal(action({iconIndex:0,sideIcon:false}),"folder-toggle");
    Array.from({length:16},(_,i)=>i+1).forEach(iconIndex=>assert.equal(action({iconIndex,sideIcon:true}),"label"));
    assert.equal(action({standaloneCenter:true}),"folder-toggle");
    assert.equal(action({}),"none");
    assert.equal(action({folderSurface:true,standaloneCenter:true}),"none");
    assert.equal(action({folderSurface:true,folderControl:"folder:close"}),"folder-close");
    const hit={kind:"dock",cardIndex:2,action:"label",iconIndex:3};
    const start={startedOnKind:"dock",startedOnCardIndex:2,startedDockAction:"label",startedDockIconIndex:3};
    assert(matches(start,hit));
    assert(!matches(start,{...hit,iconIndex:4}));
    assert(!matches(start,{...hit,action:"folder-toggle"}));
    assert(!matches(start,{...hit,kind:"card"}));
    assert(!matches({...start,startedOnCardIndex:3},hit));
    assert.equal(density("mobile","web"),2.5);
    assert.equal(density("desktop","web"),1);
    assert.equal(density("xr-browser-web","web"),1);
    assert.equal(density("mobile","xr-vr"),1);
});
