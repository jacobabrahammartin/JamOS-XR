import test from "node:test";
import assert from "node:assert/strict";
import {resolveSystemOverviewLayout,resolveOverviewSpacing} from "../site/src/web/system-overview/SystemOverviewLayout.js";

test("handheld rotation and same-orientation size changes produce deterministic independent layouts", () => {
    const dimensions = [[360,640],[412,800],[640,360],[800,412],[360,620],[360,640]];
    const results = dimensions.map(([width,height]) => resolveSystemOverviewLayout({width,height,surface:"handheld"}));
    assert.deepEqual(results.map(r=>r.profile),["portrait","portrait","landscape","landscape","portrait","portrait"]);
    assert.deepEqual(results[0],results[5]);
    assert.notEqual(results[0].key,results[4].key);
    assert.equal(resolveSystemOverviewLayout({width:400,height:800}).profile,"desktop");
});
test("label rails and donut windows remain inside their own pane at baseline phone and desktop sizes", () => {
    [[344,560],[396,680],[720,320],[1280,700],[1920,900]].forEach(([width,height])=>{
        const r=resolveSystemOverviewLayout({width,height,surface:"handheld"});
        [[r.domRail,r.labelWidth],[r.cardRail,r.cardWidth]].forEach(([x,width])=>{
            assert.ok(x*r.pane-width/2 >= 0);
            assert.ok(x*r.pane+width/2 <= r.pane);
        });
        r.donutSlots.forEach(([x,y],i)=>{
            const width=i<2 ? r.donutWidth : r.donutSmallWidth;
            assert.ok(x*r.pane-width/2 >= 0);
            assert.ok(x*r.pane+width/2 <= r.pane);
            assert.ok(y>0 && y<1);
        });
        assert.equal(r.donutSlots.length,6);
        assert.equal(r.overscan,0);
    });
});


test("card camera inverse is refreshed after projection offsets, before label unprojection", async () => {
    const {readFileSync}=await import("node:fs");
    const code=readFileSync(new URL("../site/src/CardStackStorage.js",import.meta.url),"utf8");
    const body=code.split("    applyProjectionShift() {")[1].split("\n    }")[0];
    const elements=Array(16).fill(0);
    let inverted=0;
    const inverse={copy(matrix){assert.equal(matrix.elements[8],-.5);assert.equal(matrix.elements[9],-.25);return this;},invert(){inverted++;return this;}};
    const host={cfg:{frameNdcX:.5,frameNdcY:.25},_projBase8:0,_projBase9:0,camera:{projectionMatrix:{elements},projectionMatrixInverse:inverse}};
    Function(body).call(host);
    assert.equal(inverted,1);
});


test("twelve label rows reserve the heading band and remain within body height",()=>{
    [210,260,450,560].forEach(bodyHeight=>{
        const p=resolveSystemOverviewLayout({width:380,height:740,bodyHeight,surface:"handheld"});
        assert.ok(p.top>=40);
        assert.ok(p.top+12*p.row<=bodyHeight-p.bottom+.001);
        assert.ok(p.cardRail-p.cardWidth/p.pane/2>=0);
    });
});
test("portrait layer spacing restores original targets and in-flight progress after rotation",()=>{
    const initial={positions:[.14,.07,0],targets:[.56,.28,0],starts:[0,0,0]};
    const portrait=resolveOverviewSpacing({...initial,previousGap:.28,nextGap:2});
    const restored=resolveOverviewSpacing({...portrait,starts:initial.starts,previousGap:2,nextGap:.28});
    restored.positions.forEach((x,i)=>assert.ok(Math.abs(x-initial.positions[i])<1e-9));
    restored.targets.forEach((x,i)=>assert.ok(Math.abs(x-initial.targets[i])<1e-9));
    assert.equal(portrait.positions[0]/portrait.targets[0],.25);
});
test("portrait DOM label slots leave the central model band free",()=>{
    const p=resolveSystemOverviewLayout({width:380,height:740,surface:"handheld"});
    assert.ok(p.domSlots.slice(0,3).every(y=>y<=.30));
    assert.ok(p.domSlots.slice(3).every(y=>y>=.73));
    assert.ok(p.cardGap>1);
    assert.ok(p.domViewWidth>.8);
});


test("portrait captions and camera restore full landscape presentation after rotation", async()=>{
    const {readFileSync}=await import("node:fs");
    const code=readFileSync(new URL("../site/src/CardStackStorage.js",import.meta.url),"utf8");
    const body=code.split("    applyOverviewPresentation(layout) {")[1].split("\n    applyOverviewSpacing")[0].replace(/\n    }\s*$/,"");
    const vector=(x,y,z)=>({x,y,z,clone(){return vector(this.x,this.y,this.z);},set(x,y,z){Object.assign(this,{x,y,z});return this;},normalize(){return this;},copy(v){return this.set(v.x,v.y,v.z);}});
    const field={textContent:"Full layer name"};
    const el={dataset:{layerLabel:"Full layer name"},querySelector:()=>field};
    const h={camera:{fov:34,far:100},_baseCamDir:vector(0,.28,1),cfg:{},phase:"shown",
        labelTW:[{full:"Full layer name",t:2,cps:40}],labelEls:[el],specs:[{label:"Full layer name"}]};
    const apply=Function("layout",body);
    apply.call(h,{profile:"portrait",cardCaptions:["Current\ntarget"]});
    assert.equal(h.camera.fov,14);assert.equal(h.camera.far,1000);
    assert.equal(field.textContent,"Current\ntarget");
    assert.equal(el.dataset.layerLabel,"Full layer name");
    apply.call(h,{profile:"landscape",cardCaptions:null});
    assert.equal(h.camera.fov,34);assert.equal(h.camera.far,100);
    assert.equal(h._baseCamDir.y,.28);
    assert.equal(field.textContent,"Full layer name");
});
