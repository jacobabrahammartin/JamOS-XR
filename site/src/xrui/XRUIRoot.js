// @ts-nocheck
import * as THREE from "three";
export class XRUIRoot {
    root = new THREE.Group();
    utilityRoot = new THREE.Group();
    contentRoot = new THREE.Group();
    profile = {
        utilityLeft: -0.72,
        utilityForward: -1.35,
        utilityHeight: 1.45,
        contentForward: -1.85,
        contentHeight: 0.15,
    };
    utilityPinned = null;
    constructor() {
        this.root.name = "XRUIRoot";
        this.utilityRoot.name = "XRUIRootUtility";
        this.contentRoot.name = "XRUIRootContent";
        this.root.add(this.contentRoot, this.utilityRoot);
        this.applyProfile();
    }
    getStagingProfile() {
        return { ...this.profile };
    }
    setStagingProfile(profile) {
        this.profile = { ...this.profile, ...profile };
        this.applyProfile();
    }
    clearUtilityPin() {
        this.utilityPinned = null;
        this.applyProfile();
    }
    setUtilityPinnedPosition(position) {
        this.utilityPinned = position.clone();
        this.utilityRoot.position.copy(this.utilityPinned);
    }
    getInteractiveRoots() {
        // Pass 44 Bug 4 fix: return only the two meaningful subtree roots instead
        // of traversing the entire scene graph and pushing every visible descendant.
        // The previous implementation walked all of `this.root` and added every
        // visible Object3D as an independent root, which created O(targets x nodes)
        // ancestor checks per frame in XRInteractionTargetRegistry.getRaycastObjectsForRoots
        // and amplified root-filtering noise.
        // The contentRoot and utilityRoot subtrees together cover everything that
        // was previously listed; isObjectWithinRoots() walks ancestors so any
        // descendant of these roots will still be considered an in-root target.
        const roots = [];
        if (this.contentRoot.visible)
            roots.push(this.contentRoot);
        if (this.utilityRoot.visible)
            roots.push(this.utilityRoot);
        return roots;
    }
    applyProfile() {
        const utilityForward = Number.isFinite(this.profile.utilityForward)
            ? -Math.abs(Number(this.profile.utilityForward))
            : -1.35;
        const contentForward = Number.isFinite(this.profile.contentForward)
            ? -Math.abs(Number(this.profile.contentForward))
            : -1.85;
        if (!this.utilityPinned) {
            this.utilityRoot.position.set(this.profile.utilityLeft, this.profile.utilityHeight, utilityForward);
        }
        this.contentRoot.position.set(0, this.profile.contentHeight, contentForward);
    }
    dispose() {
        this.root.traverse((object) => {
            const mesh = object;
            mesh.geometry?.dispose?.();
            const material = mesh.material;
            if (Array.isArray(material))
                material.forEach((m) => m.dispose?.());
            else
                material?.dispose?.();
        });
        this.root.clear();
    }
}
