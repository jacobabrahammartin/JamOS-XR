import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { XRSettingsAccessibilityAuthoredPresenter as Presenter } from '../site/src/xr/presenters/XRSettingsAccessibilityAuthoredPresenter.js';
import { sharedXRMeshTypefaceGlyphCache as glyphs } from '../site/src/xr/text/XRMeshTypefaceGlyphCache.js';
import { XRImmersiveHandRuntimeAuthority as Runtime } from '../site/src/xr/hands/XRImmersiveHandRuntimeAuthority.js';
import { XRHandPointerLifecycleAuthority as Lifecycle } from '../site/src/xr/hands/XRHandPointerLifecycleAuthority.js';
import { XR_HAND_DISTANCE_POINTER_POLICY as policy } from '../site/src/xr/hands/XRHandDistancePointerPolicy.js';

test('new native settings rows reuse shipped GLB geometry and remain in authored scroll order', async () => {
    globalThis.ProgressEvent ??= class extends Event { constructor(type, options) { super(type); Object.assign(this, options); } };
    const bytes = await readFile(new URL('../site/assets/xr/settings/XR_settings_panel_scroll_ready.glb', import.meta.url));
    const length = bytes.readUInt32LE(12), gltf = JSON.parse(bytes.subarray(20, 20 + length));
    // Headless test retains real authored geometry and hierarchy, omitting image decoding only.
    gltf.materials = gltf.materials.map(() => ({ pbrMetallicRoughness: { baseColorFactor: [1,1,1,1] } }));
    delete gltf.images; delete gltf.textures;
    gltf.buffers[0].uri = 'data:application/octet-stream;base64,' + bytes.subarray(28 + length).toString('base64');
    const instance = (await new GLTFLoader().parseAsync(JSON.stringify(gltf), '')).scene;
    const rowContentRoot = instance.getObjectByName('RowContentRoot');
    const record = { instance, rowContentRoot }, presenter = Object.create(Presenter.prototype);
    presenter.panels = { settings: record }; presenter.disposed = false;
    const original = glyphs.loadGlyph;
    glyphs.loadGlyph = async (character) => {
        const group = new THREE.Group();
        group.add(new THREE.Mesh(new THREE.BoxGeometry(character === 'i' ? .08 : .2, .1, .01), new THREE.MeshBasicMaterial()));
        return group;
    };
    try {
        presenter.installHandPointerSettingRows('settings', record);
        await new Promise((resolve) => setTimeout(resolve, 0));
    }
    finally { glyphs.loadGlyph = original; }
    assert.equal(rowContentRoot.children.length, 11);
    const centers = rowContentRoot.children.map(row => new THREE.Box3().setFromObject(row).getCenter(new THREE.Vector3()).y);
    assert.ok(centers.slice(1).every((center, i) => center < centers[i]));
    const labels = rowContentRoot.children.slice(7).map((row) => row.getObjectByName(`${row.name}__MeshLabelLine`)?.userData.jamosXRText);
    assert.deepEqual(labels, ['Left hand pointer', 'Right hand pointer', 'Pinch rail gestures', 'About distance gestures']);
    assert.equal(rowContentRoot.children[7].children.some(node => node.name.endsWith('__MeshLabel')), true);
    assert.equal(rowContentRoot.children[7].getObjectByName('XR_settings_panel__Row01_Tutorial_Mode__LabelText'), undefined);
    const firstMaterial = rowContentRoot.children[0].getObjectByName('XR_settings_panel__Row01_Tutorial_Mode__Toggle').children[0].material;
    const newMaterial = rowContentRoot.children[7].getObjectByName('XR_settings_panel__Row08_Left_Pointer__Toggle').children[0].material;
    assert.notEqual(newMaterial, firstMaterial);
});

test('native settings respect controller and committed capture ownership', () => {
    const r = Object.create(Runtime.prototype); let owner = 'controller', capture = 'none';
    Object.assign(r, { running: true, pointerLifecycle: new Lifecycle(), handDistancePointerPolicy: policy,
        input: { sourceRegistry: { getLane: () => ({ ownerKind: owner }) } },
        isManualPresentationGestureLaneOwned: () => false, getEstablishedHandCaptureOwner: () => capture,
        publishPointerSettingsState() {}, handRay: { cancelAll() {} }, events: [] });
    const intent = { panelKind: 'settings', controlType: 'toggle', controlId: 'left-hand-pointer', toggleValue: true };
    r.applyPointerSettingsIntent(intent); assert.equal(r.pointerLifecycle.left.phase, 'retracted');
    owner = 'hand'; capture = 'physical-grab'; r.applyPointerSettingsIntent(intent);
    assert.equal(r.pointerLifecycle.left.phase, 'retracted');
    capture = 'none'; r.applyPointerSettingsIntent(intent); assert.equal(r.pointerLifecycle.left.phase, 'extending');
    r.applyPointerSettingsIntent({ ...intent, controlId: 'hand-telekinesis' });
    assert.equal(r.handDistancePointerPolicy.pinchTelekinesisRayEnabled, true);
    assert.equal(r.handDistancePointerPolicy.aboutArcDistanceRayEnabled, false);
    assert.equal(policy.pinchTelekinesisRayEnabled, false);
    r.pointerLifecycle.updateTransition(r.pointerLifecycle.left, performance.now() + 300);
    capture = 'distance-selection';
    r.handRay.getRecord = () => ({ phase: 'selected', targetId: 'xr-settings-left-hand-pointer' });
    r.applyPointerSettingsIntent({ ...intent, handedness: 'left', toggleValue: false });
    assert.equal(r.pointerLifecycle.left.phase, 'retracting');
});
