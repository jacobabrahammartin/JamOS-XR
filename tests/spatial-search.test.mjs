import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveSearchDepthArch} from '../site/src/web/search-card-rail/WebSearchCardRailPoseResolver.js';
import {resolveFullscreenMotion,FULLSCREEN_MOTION} from '../site/src/web/fullscreen/JamOSFullscreenController.js';

test('concave depth has symmetric edges and center recessed, without X or Y edits', () => {
    const poses = resolveSearchDepthArch([10,130,250,370,490], 500);
    assert.equal(poses[0].z, 0);
    assert.equal(poses[4].z, 0);
    assert.ok(poses[2].z < poses[1].z && poses[1].z < poses[0].z);
    assert.equal(poses[1].z, poses[3].z);
    assert.equal(poses[0].yawDeg, -poses[4].yawDeg);
    assert.deepEqual(Object.keys(poses[0]), ['z','yawDeg']);
});

test('grid rows share one depth field by physical column, partial row retains column alignment', () => {
    const poses = resolveSearchDepthArch([60,180,300,60,180,300,60], 360);
    assert.deepEqual(poses.slice(0,3), poses.slice(3,6));
    assert.deepEqual(poses[0], poses[6]);
});

test('single column and mobile limits remain safe', () => {
    assert.deepEqual(resolveSearchDepthArch([], 320), []);
    assert.deepEqual(resolveSearchDepthArch([160,160], 320).map(({z}) => z), [0,0]);
    const mobile = resolveSearchDepthArch([0,300,600], 600, true);
    assert.equal(mobile[1].z,-32);
    assert.equal(mobile[0].yawDeg,10);
});

test('fullscreen motion uses existing Zenith timing and bounded geometry', () => {
    const a={width:800,height:330}, b={width:800,height:400};
    assert.equal(resolveFullscreenMotion(a,b,true,true).duration,FULLSCREEN_MOTION.mobile.enter);
    assert.equal(resolveFullscreenMotion(b,a,false,true).duration,FULLSCREEN_MOTION.mobile.exit);
    assert.equal(resolveFullscreenMotion(a,b,true,false).duration,560);
    assert.equal(resolveFullscreenMotion(b,a,false,false).duration,480);
    assert.equal(resolveFullscreenMotion(a,b,true,false).scaleY,.825);
    assert.ok(resolveFullscreenMotion(a,a,true,false).scaleX < 1);
});

test('inverted edges retain safe front plane after yaw, without changing X or Y', () => {
    const width=240;
    const poses=resolveSearchDepthArch([0,250,500], 1000,false,width);
    assert.ok(poses[0].z<0);
    assert.ok(poses[1].z<poses[0].z);
    for(const pose of poses) {
        const nearestCorner=pose.z+width*.5*Math.abs(Math.sin(pose.yawDeg*Math.PI/180));
        assert.ok(nearestCorner<=1e-8);
    }
});

test('trusted fullscreen entry requests the document root with hide-chrome option before UI mutation, then exits natively', async () => {
    const {JamOSFullscreenController}=await import('../site/src/web/fullscreen/JamOSFullscreenController.js');
    const actions=[];
    const root=Object.assign({}, {requestFullscreen(options) {
        actions.push(['native-enter', options]);
        document.fullscreenElement=root;
        return Promise.resolve();
    }});
    globalThis.window={innerWidth:800,innerHeight:400};
    globalThis.document={documentElement:root,fullscreenEnabled:true,fullscreenElement:null,exitFullscreen() {
        actions.push(['native-exit']);
        document.fullscreenElement=null;
        return Promise.resolve();
    }};
    try {
        const controller=Object.assign(Object.create(JamOSFullscreenController.prototype),{
            requestState:'idle',requestEpoch:0,fullscreen:false,lastViewport:{width:800,height:400},
            host:{dataset:{}},status:{hidden:true},
            syncState(){actions.push(['ui-sync']);},
            setExpanded(value){actions.push(['expanded',value]);},
            animatePresentation(_a,_b,entering){actions.push(['motion',entering]);}
        });
        controller.toggleFullscreen();
        assert.deepEqual(actions[0],['native-enter',{navigationUI:'hide'}]);
        await Promise.resolve();
        assert.equal(controller.fullscreen,true);
        assert.ok(actions.some(a=>a[0]==='motion'&&a[1]===true));
        controller.toggleFullscreen();
        await Promise.resolve();
        assert.equal(controller.fullscreen,false);
        assert.ok(actions.some(a=>a[0]==='native-exit'));
        assert.ok(actions.some(a=>a[0]==='motion'&&a[1]===false));
    } finally {
        delete globalThis.document;
        delete globalThis.window;
    }
});

test('fullscreen edge reveal has one cancellable 3.5 second timer and suspends while native request is active', async () => {
    const {JamOSFullscreenController,FULLSCREEN_REVEAL_MS}=await import('../site/src/web/fullscreen/JamOSFullscreenController.js');
    const pending=new Map(); let id=0; let collapsed=0;
    globalThis.window={
        setTimeout(callback,delay){assert.equal(delay,FULLSCREEN_REVEAL_MS);pending.set(++id,callback);return id;},
        clearTimeout(timer){pending.delete(timer);}
    };
    try {
        const controller=Object.assign(Object.create(JamOSFullscreenController.prototype),{
            requestState:'idle',retractTimer:null,host:{dataset:{expanded:'true'}},
            setExpanded(expanded){this.host.dataset.expanded=String(expanded);if(!expanded)collapsed++;}
        });
        controller.armRetraction();
        assert.equal(pending.size,1);
        controller.armRetraction();
        assert.equal(pending.size,1);
        const [key,callback]=pending.entries().next().value;
        pending.delete(key);
        callback();
        assert.equal(collapsed,1);
        assert.equal(controller.retractTimer,null);
        controller.host.dataset.expanded='true';
        controller.armRetraction();
        assert.equal(pending.size,1);
        controller.requestState='entering';
        controller.armRetraction();
        assert.equal(pending.size,0);
        controller.requestState='idle';
        controller.armRetraction();
        assert.equal(pending.size,1);
        controller.cancelRetraction();
        assert.equal(pending.size,0);
        assert.equal(FULLSCREEN_REVEAL_MS,3500);
    } finally {
        delete globalThis.window;
    }
});

test('one fullscreen control follows search ownership and returns to the document independently of route or welcome', async () => {
    const {JamOSFullscreenController}=await import('../site/src/web/fullscreen/JamOSFullscreenController.js');
    const host={dataset:{},parentElement:null};
    const body={append(el){el.parentElement=this;}};
    const search={isConnected:true,append(el){el.parentElement=this;}};
    const detached={isConnected:false};
    const moves=[];
    globalThis.document={body};
    try {
        const controller=Object.assign(Object.create(JamOSFullscreenController.prototype),{
            host,setExpanded(value){moves.push(value);}
        });
        controller.attachToWorkspace(null);
        assert.equal(host.parentElement,body);
        assert.equal(host.dataset.workspace,'portfolio');
        controller.attachToWorkspace(search);
        assert.equal(host.parentElement,search);
        assert.equal(host.dataset.workspace,'search');
        controller.attachToWorkspace(search);
        assert.equal(moves.length,2);
        controller.attachToWorkspace(detached);
        assert.equal(host.parentElement,body);
        assert.equal(host.dataset.workspace,'portfolio');
        assert.deepEqual(moves,[false,false,false]);
    } finally {
        delete globalThis.document;
    }
});
