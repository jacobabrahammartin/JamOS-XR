import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { XRDynamicSettingsLabelAuthority } from '../site/src/xr/text/XRDynamicSettingsLabelAuthority.js';

function syntheticGlyph(width, height = 1) {
    const root = new THREE.Group();
    root.add(new THREE.Mesh(
        new THREE.BoxGeometry(width, height, 0.02),
        new THREE.MeshBasicMaterial(),
    ));
    return root;
}

test('dynamic settings labels use measured advances and never overlap glyph bounds', async () => {
    const widths = new Map([
        ['L', 0.34], ['e', 0.19], ['f', 0.15], ['t', 0.12],
        ['h', 0.21], ['a', 0.2], ['n', 0.22], ['d', 0.22],
        ['p', 0.2], ['o', 0.2], ['i', 0.07], ['r', 0.15],
        ['P', 0.31], ['R', 0.28], ['g', 0.2], ['s', 0.17],
        ['A', 0.3], ['b', 0.21], ['u', 0.21], ['c', 0.18],
        ['l', 0.07], ['m', 0.34], ['t', 0.12],
    ]);
    const cache = {
        loadGlyph: async (character) => syntheticGlyph(widths.get(character) ?? 0.2),
    };
    const line = await new XRDynamicSettingsLabelAuthority(cache).createTextLine(
        'About distance gestures',
        { height: 0.1, maxWidth: 0.58, tracking: 0.004 },
    );
    const glyphBounds = line.children.map((glyph) => new THREE.Box3().setFromObject(glyph));
    assert.equal(line.userData.jamosXRLayoutMetrics.glyphCount, line.children.length);
    assert.ok(line.userData.jamosXRLayoutMetrics.fittedWidth <= 0.58 + 0.000001);
    assert.ok(glyphBounds.slice(1).every((bounds, index) => (
        glyphBounds[index].max.x <= bounds.min.x + 0.000001
    )));
});

test('dynamic settings labels preserve character order while fitting long labels', async () => {
    const cache = { loadGlyph: async () => syntheticGlyph(1, 1) };
    const line = await new XRDynamicSettingsLabelAuthority(cache).createTextLine(
        'Left hand pointer',
        { height: 0.2, maxWidth: 0.4 },
    );
    const centers = line.children.map((glyph) => new THREE.Box3().setFromObject(glyph).getCenter(new THREE.Vector3()).x);
    assert.ok(centers.slice(1).every((center, index) => center > centers[index]));
    assert.equal(line.userData.jamosXRText, 'Left hand pointer');
    assert.equal(line.userData.jamosXRLayoutPolicy, 'measured-glyph-bounds-with-single-unit-fit');
});
