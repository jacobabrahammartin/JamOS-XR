// XRPanelAnchorPyramid.ts
//
// Scene-owned inverted glass pyramid anchor indicators for the XR developer
// panels. These markers are passive visual feedback only: they are not input
// targets, panels, DOM overlays, or ownership systems.
import * as THREE from 'three';
const PYRAMID_HEIGHT = 0.28;
const PYRAMID_RADIUS = 0.095;
const HIDDEN_BELOW_FLOOR = 0.06;
const EMERGE_SPEED = 2.2;
const RETREAT_SPEED = 3.0;
const BASE_GAP = -0.01;
const BOTTOM_EDGE_OFFSET = {
    developer: -0.48 + BASE_GAP,
    error: -0.58 + BASE_GAP,
};
const TINT_COLOR = {
    developer: 0xaad8ff,
    error: 0xffb8b8,
};
const PEAK_OPACITY = {
    developer: 0.40,
    error: 0.40,
};
const PANEL_KINDS = ['developer', 'error'];
export class XRPanelAnchorPyramid {
    scene;
    entries;
    worldPos = new THREE.Vector3();
    floorY = 0;
    constructor(scene) {
        this.scene = scene;
        this.entries = {
            developer: this.buildEntry('developer'),
            error: this.buildEntry('error'),
        };
    }
    setFloorY(y) {
        if (!Number.isFinite(y))
            return;
        this.floorY = y;
        for (const kind of PANEL_KINDS) {
            const entry = this.entries[kind];
            if (entry.state === 'hidden') {
                const hiddenY = this.hiddenCenterY();
                entry.mesh.position.y = hiddenY;
                entry.edges.position.y = hiddenY;
            }
        }
    }
    /**
     * Start the assigned marker at the same moment its XR panel is spawned.
     * Every new panel-open cycle restarts the authored floor-to-panel rise.
     */
    onPanelSpawn(kind, panelGroup) {
        this.updateAnchorTarget(kind, panelGroup);
        const entry = this.entries[kind];
        entry.t = 0;
        entry.state = 'emerging';
        entry.mesh.visible = true;
        entry.edges.visible = true;
        entry.material.opacity = 0;
        entry.edgeMaterial.opacity = 0;
        const hiddenY = this.hiddenCenterY();
        entry.mesh.position.y = hiddenY;
        entry.edges.position.y = hiddenY;
    }
    onDetachedFromController(kind, panelGroup) {
        this.updateAnchorTarget(kind, panelGroup);
        const entry = this.entries[kind];
        entry.mesh.visible = true;
        entry.edges.visible = true;
        if (entry.state === 'hidden' || entry.state === 'retreating') {
            entry.state = 'emerging';
        }
    }
    onWorldAnchored(kind, panelGroup) {
        this.onDetachedFromController(kind, panelGroup);
    }
    updateAnchorTarget(kind, panelGroup) {
        const entry = this.entries[kind];
        panelGroup.updateMatrixWorld(true);
        panelGroup.getWorldPosition(this.worldPos);
        entry.anchorX = this.worldPos.x;
        entry.anchorY = this.worldPos.y + BOTTOM_EDGE_OFFSET[kind];
        entry.anchorZ = this.worldPos.z;
        entry.mesh.position.x = entry.anchorX;
        entry.mesh.position.z = entry.anchorZ;
        entry.edges.position.x = entry.anchorX;
        entry.edges.position.z = entry.anchorZ;
    }
    /** Hide the assigned marker when its panel closes. */
    onPanelClosed(kind) {
        const entry = this.entries[kind];
        if (entry.state === 'hidden')
            return;
        entry.state = 'retreating';
    }
    /** Compatibility alias for older call sites; panel closure owns hiding. */
    onControllerAnchored(kind) {
        this.onPanelClosed(kind);
    }
    hideAllImmediate() {
        for (const kind of PANEL_KINDS)
            this.hideEntryImmediately(this.entries[kind]);
    }
    update(dt) {
        const safeDt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
        for (const kind of PANEL_KINDS) {
            this.tickEntry(this.entries[kind], safeDt);
        }
    }
    dispose() {
        for (const kind of PANEL_KINDS) {
            const entry = this.entries[kind];
            this.scene.remove(entry.mesh);
            this.scene.remove(entry.edges);
            entry.mesh.geometry.dispose();
            entry.edges.geometry.dispose();
            entry.material.dispose();
            entry.edgeMaterial.dispose();
        }
    }
    buildEntry(kind) {
        const geometry = new THREE.ConeGeometry(PYRAMID_RADIUS, PYRAMID_HEIGHT, 4, 1, false);
        geometry.rotateZ(Math.PI);
        geometry.rotateY(Math.PI / 4);
        const material = new THREE.MeshBasicMaterial({
            color: TINT_COLOR[kind],
            transparent: true,
            opacity: 0,
            side: THREE.FrontSide,
            depthTest: true,
            depthWrite: false,
            toneMapped: false,
            fog: false,
        });
        material.userData.jamosXRMaterialAuthority = 'unlit-ui-effect';
        material.userData.jamosXRSpatialAtmosphereExempt = true;
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = `XRPanelAnchorPyramid_${kind}`;
        mesh.userData.jamosXRSpatialAtmosphereExempt = true;
        mesh.renderOrder = 11;
        mesh.visible = false;
        mesh.raycast = XRPanelAnchorPyramid.ignoreRaycast;
        const edgeGeometry = new THREE.EdgesGeometry(geometry);
        const edgeMaterial = new THREE.LineBasicMaterial({
            color: TINT_COLOR[kind],
            transparent: true,
            opacity: 0,
            depthWrite: false,
        });
        edgeMaterial.userData.jamosXRSpatialAtmosphereExempt = true;
        const edges = new THREE.LineSegments(edgeGeometry, edgeMaterial);
        edges.name = `XRPanelAnchorPyramidEdges_${kind}`;
        edges.userData.jamosXRSpatialAtmosphereExempt = true;
        edges.renderOrder = 12;
        edges.visible = false;
        edges.raycast = XRPanelAnchorPyramid.ignoreRaycast;
        const startY = this.hiddenCenterY();
        mesh.position.set(0, startY, 0);
        edges.position.set(0, startY, 0);
        this.scene.add(mesh);
        this.scene.add(edges);
        return {
            mesh,
            material,
            edges,
            edgeMaterial,
            t: 0,
            state: 'hidden',
            anchorX: 0,
            anchorY: 0,
            anchorZ: 0,
            peakOpacity: PEAK_OPACITY[kind],
        };
    }
    tickEntry(entry, dt) {
        if (entry.state === 'emerging') {
            entry.t = Math.min(1, entry.t + dt * EMERGE_SPEED);
            if (entry.t >= 1)
                entry.state = 'visible';
        }
        else if (entry.state === 'retreating') {
            entry.t = Math.max(0, entry.t - dt * RETREAT_SPEED);
            if (entry.t <= 0) {
                this.hideEntryImmediately(entry);
                return;
            }
        }
        else if (entry.state === 'hidden') {
            return;
        }
        const ease = this.easeOutCubic(entry.t);
        const centerY = THREE.MathUtils.lerp(this.hiddenCenterY(), this.emergedCenterY(entry.anchorY), ease);
        entry.mesh.position.y = centerY;
        entry.edges.position.y = centerY;
        const opacity = ease * entry.peakOpacity;
        entry.material.opacity = opacity;
        entry.edgeMaterial.opacity = Math.min(1, opacity * 2.2);
    }
    hideEntryImmediately(entry) {
        entry.t = 0;
        entry.state = 'hidden';
        entry.mesh.visible = false;
        entry.edges.visible = false;
        entry.material.opacity = 0;
        entry.edgeMaterial.opacity = 0;
        const hiddenY = this.hiddenCenterY();
        entry.mesh.position.y = hiddenY;
        entry.edges.position.y = hiddenY;
    }
    emergedCenterY(anchorY) {
        return anchorY - PYRAMID_HEIGHT / 2;
    }
    hiddenCenterY() {
        return this.floorY - PYRAMID_HEIGHT / 2 - HIDDEN_BELOW_FLOOR;
    }
    easeOutCubic(t) {
        return 1 - Math.pow(1 - t, 3);
    }
    static ignoreRaycast() {
        // Passive marker only; intentionally excluded from raycast hit tests.
    }
}
