import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { XRHolographicHandRenderer } from '../site/src/xr/hands/XRHolographicHandRenderer.js';
import { XRControllerHandGraspSolver } from '../site/src/xr/hands/XRControllerHandGraspSolver.js';
import { XR_HAND_JOINTS, XR_HAND_VISUAL_RIG_STATE } from '../site/src/xr/hands/XRHandJointSampler.js';

test('holographic renderer withholds an entry whose side is absent from the current cohort', () => {
    const renderer = new XRHolographicHandRenderer({ scene: null, presentationAuthority: null });
    const root = new THREE.Object3D();
    root.visible = true;
    const authorization = {
        state: XR_HAND_VISUAL_RIG_STATE.COMPLETE_CURRENT,
        sourceEpoch: 8,
        poseEpoch: 22,
        disposition: 'present',
    };
    const entry = {
        side: 'left',
        root,
        presentationSample: { poseEpoch: 22 },
        visualAuthorization: authorization,
        voxelPresenter: { update() {} },
    };
    renderer.started = true;
    renderer.entries.set('left', entry);

    renderer.update([], [], 1200);

    assert.equal(root.visible, false);
    assert.equal(entry.lastPoseSource, 'withheld-missing-current-hand');
    assert.equal(authorization.state, XR_HAND_VISUAL_RIG_STATE.LOST);
    assert.equal(authorization.disposition, 'withhold');
});

test('complete live XRHand joints remain the controller-held visual authority', () => {
    const solver = new XRControllerHandGraspSolver();
    const state = solver.getState('left');
    state.heldPresentation.active = true;

    const root = new THREE.Object3D();
    const jointParent = new THREE.Object3D();
    root.add(jointParent);
    const boneByJointName = new Map();
    const joints = new Map();
    for (let i = 0; i < XR_HAND_JOINTS.length; i++) {
        const name = XR_HAND_JOINTS[i];
        const bone = new THREE.Bone();
        bone.name = name;
        bone.position.set(i * 0.001, 0, 0);
        jointParent.add(bone);
        boneByJointName.set(name, bone);
        joints.set(name, {
            valid: true,
            position: new THREE.Vector3(i * 0.001, 1, -0.4),
            quaternion: new THREE.Quaternion(),
        });
    }
    const handState = {
        sourcePresent: true,
        validJoints: XR_HAND_JOINTS.length,
        visualRigState: XR_HAND_VISUAL_RIG_STATE.COMPLETE_CURRENT,
        joints,
    };
    const entry = { side: 'left', root, jointParent, boneByJointName };
    let rootedPoseAttempted = false;
    solver.applyControllerRootedTrackedPose = () => {
        rootedPoseAttempted = true;
        return true;
    };

    assert.equal(solver.commitTrackedVisualPose(entry, handState, {}, 1 / 72), true);
    assert.equal(rootedPoseAttempted, false);
    assert.equal(state.lastPoseSource, 'live');
});
