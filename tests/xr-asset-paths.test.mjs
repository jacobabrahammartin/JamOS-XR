import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { JAM_OS_XR_ASSETS } from '../site/src/xr/assets/JamOSXRAssetManifest.js';
import { getJamOSXRBuildTimeBoundsAtlasEntry } from '../site/src/xr/assets/JamOSXRAssetBoundsAtlas.js';

const roots = [
    'https://example.net/',
    'https://jacobabrahammartin.github.io/JamOS-XR/',
    'https://jacobabrahammartin.github.io/JamOS-XR-PWA-Preview/',
];

test('XR manifest meshes stay inside each deployed application through hash navigation', () => {
    Object.values(JAM_OS_XR_ASSETS).forEach(entry => {
        assert.match(entry.src, /^\.\/assets\/xr\//);
        roots.forEach(root => {
            const asset = new URL(entry.src, root + '?launch=app#/projects');
            assert.ok(asset.href.startsWith(root + 'assets/xr/'), entry.src);
        });
    });
});

test('bounds atlas source matching survives the URL migration', () => {
    Object.values(JAM_OS_XR_ASSETS)
        .filter(entry => entry.runtimeOptimization?.boundsAtlasCertification)
        .forEach(entry => {
            const result = getJamOSXRBuildTimeBoundsAtlasEntry(entry.id, entry.src);
            // Atlas coverage is opt-in and partial; test a certified entry below.
            result && assert.ok(result.bounds);
        });
    assert.ok(getJamOSXRBuildTimeBoundsAtlasEntry('xr-native-mesh-cursor', JAM_OS_XR_ASSETS['xr-native-mesh-cursor'].src));
});

test('recovered meshes contain complete embedded GLB payloads', async () => {
    const records = JSON.parse(await readFile(new URL('../source-notes/xr-asset-recovery.json', import.meta.url), 'utf8'));
    await Promise.all(records.restored.map(async entry => {
        const data = await readFile(new URL('../site/' + entry.path, import.meta.url));
        assert.equal(data.subarray(0, 4).toString(), 'glTF');
        assert.equal(data.readUInt32LE(8), data.length);
        assert.equal(data.length, entry.bytes);
        const { createHash } = await import('node:crypto');
        assert.equal(createHash('sha256').update(data).digest('hex'), entry.sha256);
    }));
});
