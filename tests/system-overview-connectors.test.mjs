import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {writeReadoutConnector,resolveAnimatedLabelEdge} from "../site/src/web/system-overview/SystemOverviewConnectors.js";

test("readout lines start at their box border and terminate exactly on their associated anchor",()=>{
    [[160,100],[40,100],[100,160],[100,40],[180,160],[20,40]].forEach(([x,y])=>{
        const out=new Float64Array(4);
        assert.equal(writeReadoutConnector(out,100,100,20,10,x,y),out);
        assert.ok(Math.abs(out[0]-100)<=20+1e-9);
        assert.ok(Math.abs(out[1]-100)<=10+1e-9);
        assert.ok(Math.abs(Math.max(Math.abs(out[0]-100)/20,Math.abs(out[1]-100)/10)-1)<1e-9);
        assert.equal(out[2],x); assert.equal(out[3],y);
    });
});
test("resize and orientation reuse the connector storage without retaining stale endpoints",()=>{
    const out=new Float64Array(4);
    writeReadoutConnector(out,100,50,20,10,150,120);
    const before=Array.from(out);
    writeReadoutConnector(out,50,100,10,20,120,150);
    assert.notDeepEqual(Array.from(out),before);
    assert.deepEqual(Array.from(out).slice(2),[120,150]);
    writeReadoutConnector(out,100,50,20,10,150,120);
    assert.deepEqual(Array.from(out),before);
});
test("coincident anchors and zero-size initial labels produce finite coordinates",()=>{
    const out=new Float64Array(4);
    writeReadoutConnector(out,0,0,0,0,0,0);
    assert.deepEqual(Array.from(out),[0,0,0,0]);
    writeReadoutConnector(out,0,0,0,0,2,3);
    assert.ok(Array.from(out).every(Number.isFinite));
});
test("card screen-rail SVG does not apply the label-edge offset twice",()=>{
    const src=readFileSync(new URL("../site/src/CardStackStorage.js",import.meta.url),"utf8");
    const block=src.split("// Screen-rail label: constant NDC X")[1];
    const expression=block.match(/const edgeX = ([\s\S]*?);/)[1];
    const resolve=Function("x0","x2","pillW","inset","dir","return "+expression);
    const cfg={overviewRailFraction:.25,connectorStartFromPillEdge:true};
    assert.equal(resolve.call({cfg},160,240,80,8,1),160);
    cfg.overviewRailFraction=undefined;
    assert.equal(resolve.call({cfg},160,240,80,8,1),192);
});


test("connector edges follow the label translation and scale during existing entry and exit animations",()=>{
    assert.equal(resolveAnimatedLabelEdge(100,80,1,16,.84),149.6);
    assert.equal(resolveAnimatedLabelEdge(100,80,-1,14,.84),80.4);
    assert.equal(resolveAnimatedLabelEdge(100,80,1,0,1),140);
    assert.equal(resolveAnimatedLabelEdge(100,80,-1,0,1),60);
});
