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
    // A readable description now reserves more height; media must still expand.
    assert(project.mediaScale>1.1);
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

import {resolveProjectFrontBounds, resolveProjectTechIconOpacity} from "../site/src/projects/ProjectOverlayLayoutResolver.js";
import {HandheldProjectRailGesture} from "../site/src/input/HandheldProjectRailGesture.js";
const inputEvent = (x,y,timeStamp,pointerId=7)=>({clientX:x,clientY:y,timeStamp,pointerId});
const projectHit = {kind:"dock",cardIndex:2,action:"label",iconIndex:3};
test("handheld Projects gestures exclusively claim the intended axis from each semantic surface",()=>{
    const surfaces = [{kind:"card",cardIndex:2},{kind:"video",cardIndex:2},projectHit,
        {kind:"dock",cardIndex:2,action:"folder-toggle"},{kind:"dock",cardIndex:2,action:"folder-close"},
        {kind:"submenu",cardIndex:2,key:"unity"}];
    surfaces.forEach(hit=>{
        const g=new HandheldProjectRailGesture(inputEvent(100,100,0),"portrait",hit,"projects/unity");
        assert.equal(g.move(inputEvent(102,105,16)).kind,"pending");
        assert.equal(g.move(inputEvent(102,130,32)).kind,"claim");
        assert.equal(g.move(inputEvent(100,100,48)).kind,"drag");
        assert.equal(g.matchesTap(hit,"projects/unity"),false);
    });
});
test("landscape gesture preserves horizontal direction and rejects cross-axis taps",()=>{
    const a = new HandheldProjectRailGesture(inputEvent(100,100,0),"landscape",projectHit,"A");
    assert(a.move(inputEvent(70,102,30)).offset>0);
    const b = new HandheldProjectRailGesture(inputEvent(100,100,0),"landscape",projectHit,"A");
    assert.equal(b.move(inputEvent(100,121,30)).kind,"cancelled");
    b.move(inputEvent(100,100,50));
    assert.equal(b.matchesTap(projectHit,"A"),false);
});
test("pointer identity, semantic target and collection epoch reject stale and mismatched taps",()=>{
    const g=new HandheldProjectRailGesture(inputEvent(0,0,0),"portrait",projectHit,"A");
    assert.equal(g.move(inputEvent(0,300,10,8)).kind,"ignore");
    g.move(inputEvent(1,2,50));
    assert(g.matchesTap(projectHit,"A"));
    [{...projectHit,iconIndex:4},{...projectHit,action:"folder-toggle"},{...projectHit,cardIndex:3},{kind:"card",cardIndex:2}].forEach(hit=>assert(!g.matchesTap(hit,"A")));
    assert(!g.matchesTap(projectHit,"B"));
});
test("bounded release is time-based, not event-rate-based; stale velocity and edges are clamped",()=>{
    const make=rate=>{
        const g=new HandheldProjectRailGesture(inputEvent(0,0,0),"portrait",projectHit,"A");
        Array.from({length:rate},(_,n)=>g.move(inputEvent(0,(n+1)*120/rate,(n+1)*100/rate)));
        return g;
    };
    assert.equal(make(6).releaseTarget(3,20),make(12).releaseTarget(3,20));
    assert(make(12).releaseTarget(3,20)<=5);
    assert.equal(make(12).releaseTarget(19,20),19);
    const stopped=make(12);stopped.move(inputEvent(0,120,250));
    assert.equal(stopped.releaseTarget(3,20),3);
});
test("handheld landscape document uses safe projected inner frame at each camera pose",()=>{
    [0,.7,-.7].forEach(cameraY=>[2.2,3.8,7].forEach(cameraZ=>{
        const bounds=resolveProjectFrontBounds({left:-2.2,right:2.2,top:1.05,bottom:-1.05,cameraY,cameraZ,frontZ:.25});
        const p=resolveProjectOverlayLayout({viewportKind:"mobile-landscape",cardWidth:3.6,innerWidth:bounds.width,
            frameTopY:Math.min(.8,bounds.top),frameBottomY:bounds.bottom,dockHeight:.30,videoBaseWidth:3.2,videoBaseHeight:1.8,
            folderBaseWidth:5,folderBaseHeight:.9,folderOpenVisualHeightMultiplier:2});
        assert(p.folderBottomTargetY>=bounds.bottom-1e-9);
        assert(p.folderOpenScale*5<=bounds.width+1e-9);
        assert(p.dockOpenCenterY-.15>p.folderOpenRootY);
        assert(p.videoOpenCenterY-.9*p.videoOpenScale>p.dockOpenCenterY+.15);
        assert(p.videoOpenScale>0);
    }));
});
test("technology overlay lifecycle only suppresses handheld landscape; close restores it",()=>{
    ["opening","opened","closing"].forEach(phase=>{
        assert.equal(resolveProjectTechIconOpacity("mobile-landscape",phase),0);
        ["mobile-portrait","native"].forEach(surface=>assert.equal(resolveProjectTechIconOpacity(surface,phase),1));
    });
    assert.equal(resolveProjectTechIconOpacity("mobile-landscape","closed"),1);
});
test("portrait title clearance bounds long text while allowing short titles",()=>{
    const input={width:4,top:2,bottom:-2,labelHeight:.3,labelInkWidth:4,titleSideReserve:.48};
    const p=resolvePortraitInterior(input);
    assert(p.titleScale*4<=p.innerWidth-.96+1e-9);
    assert(resolvePortraitInterior({...input,labelInkWidth:1}).titleScale>p.titleScale);
});

test("landscape folder uses the dock width and reserves readable height inside safe bounds",()=>{
    // Representative card interior and camera poses, covering regular Rail
    // cards and the closer camera of a maximized project card.
    const base={viewportKind:"mobile-landscape",cardWidth:3.6,dockHeight:.30,
        videoBaseWidth:3.24,videoBaseHeight:1.8225,folderBaseWidth:5,
        folderBaseHeight:.9,folderOpenVisualHeightMultiplier:2};
    [2.2,3.8,7].forEach(cameraZ=>[0,.35,.65].forEach(cameraY=>{
        const frame={left:-2.0,right:2.0,top:.95,bottom:-.95,cameraY,cameraZ};
        const previousBounds=resolveProjectFrontBounds({...frame,frontZ:.25});
        const bounds=resolveProjectFrontBounds({...frame,frontZ:.22,margin:.025});
        const top=Math.min(.8254,bounds.top), oldTop=Math.min(.8254,previousBounds.top);
        const p=resolveProjectOverlayLayout({...base,innerWidth:bounds.width,frameTopY:top,frameBottomY:bounds.bottom});
        const oldGap=Math.max(.018,Math.min(.04,previousBounds.width*.009));
        const oldUsable=oldTop-previousBounds.bottom-base.dockHeight-oldGap*4;
        const oldVideo=Math.min(.30,previousBounds.width/base.videoBaseWidth,oldUsable*.28/base.videoBaseHeight);
        const oldScale=Math.min(base.cardWidth*.22,previousBounds.width/5,(oldUsable-oldVideo*base.videoBaseHeight)/1.8);
        assert(p.folderOpenScale>=oldScale*1.09, "folder must grow both width and height: "+JSON.stringify({p,oldScale}));
        assert(p.videoOpenScale>=oldVideo*.78-1e-9,"retain a proportional video preview above the document");
        assert(p.folderBottomTargetY>=bounds.bottom-1e-9);
        assert(p.folderOpenScale*5<=bounds.width+1e-9);
        assert(p.dockOpenCenterY-.15>p.folderOpenRootY);
        assert(p.videoOpenCenterY-base.videoBaseHeight*p.videoOpenScale/2>p.dockOpenCenterY+.15);
    }));
});

test("compact portrait Projects folders widen without reducing media or changing the maximized endpoint",()=>{
    const base={viewportKind:"mobile-portrait",cardWidth:3.8,frameTopY:1.05,frameBottomY:-1.05,
        dockHeight:.26,folderBaseWidth:5,folderBaseHeight:.9,folderOpenVisualHeightMultiplier:2,
        videoBaseWidth:3.24,videoBaseHeight:1.8225};
    const authored=resolveProjectOverlayLayout(base);
    assert.deepEqual(resolveProjectOverlayLayout({...base,portraitCompactness:0}),authored);
    const compact=resolveProjectOverlayLayout({...base,portraitCompactness:1});
    assert(compact.folderOpenScale>=authored.folderOpenScale*1.15);
    assert(compact.debug.folderOpenVisualHeight>=authored.debug.folderOpenVisualHeight*1.08);
    [1.5,1.8,2.1,2.4,3.2,4.5].forEach(height=>{
        const input={...base,frameTopY:height/2,frameBottomY:-height/2};
        const reference=resolveProjectOverlayLayout(input);
        Array.from({length:21},(_,i)=>i/20).forEach(portraitCompactness=>{
            const p=resolveProjectOverlayLayout({...input,portraitCompactness});
            assert(p.folderOpenScale>=reference.folderOpenScale-1e-9);
            assert(p.debug.folderOpenVisualHeight>=reference.debug.folderOpenVisualHeight-1e-9);
            assert(p.videoOpenScale>=reference.videoOpenScale-1e-9);
            assert(p.folderOpenScale*5<=input.cardWidth*.98+1e-9);
            assert(p.folderAspectY>=.90-1e-9 && p.folderAspectY<=1.8+1e-9);
            assert(p.folderBottomTargetY>=input.frameBottomY-1e-9);
            assert(p.dockOpenCenterY-input.dockHeight/2>p.folderOpenRootY);
            assert(p.videoOpenCenterY-input.videoBaseHeight*p.videoOpenScale/2>p.dockOpenCenterY+input.dockHeight/2);
        });
    });
});

 test("portrait descriptions use one dock-width column independently of height and dock presence",()=>{
    const input={width:4.7,top:1.786,bottom:-1.786,descriptionWidth:4.65,contentWidth:4.6,descriptionHeight:.6};
    const noDock=resolvePortraitInterior(input);
    const dock=resolvePortraitInterior({...input,dockHeight:.08});
    const long=resolvePortraitInterior({...input,descriptionHeight:.9});
    [noDock,dock,long].forEach(layout=>{
        assert(Math.abs(layout.descriptionScale*input.descriptionWidth-input.contentWidth)<1e-8);
        assert(layout.descriptionY-layout.descriptionHeight/2>=layout.bottom);
    });
    assert.equal(noDock.descriptionScale,dock.descriptionScale);
    assert.equal(noDock.descriptionScale,long.descriptionScale);
});
