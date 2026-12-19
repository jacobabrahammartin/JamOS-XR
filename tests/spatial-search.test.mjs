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
