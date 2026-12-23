import * as THREE from 'three';
import { attachXRInteractionTarget, detachXRInteractionTarget, notifyXRInteractionTargetStateChanged } from '../../XRInteractionTargets.js';
import { SPATIAL_KEYBOARD_METRICS } from '../spatial-keyboard/SpatialCardRailKeyboardLayout.js';
import { XR_SPATIAL_FOREGROUND_DEPTH_CONTRACT, applyXRSpatialForegroundDepthContract } from '../spatial-rail/XRSpatialForegroundDepthContract.js';

const OWNER = Object.freeze({
    IMMERSIVE: 'immersive-default',
    SPATIAL: 'spatial-alternate',
});

const STATE = Object.freeze({
    IMMERSIVE_SETTLED: 'immersive-settled',
    SPATIAL_ENTERING: 'spatial-entering',
    SPATIAL_SETTLED: 'spatial-settled',
    SPATIAL_EXITING: 'spatial-exiting',
});

const EVENT = Object.freeze({
    IMMERSIVE_REQUESTED: 'immersive-requested',
    SPATIAL_REQUESTED: 'spatial-requested',
    ANIMATION_COMPLETE: 'animation-complete',
});

const TRANSITIONS = Object.freeze({
    [STATE.IMMERSIVE_SETTLED]: Object.freeze({
        [EVENT.IMMERSIVE_REQUESTED]: Object.freeze({ state: STATE.IMMERSIVE_SETTLED, effect: 'retain-hidden' }),
        [EVENT.SPATIAL_REQUESTED]: Object.freeze({ state: STATE.SPATIAL_ENTERING, effect: 'enter-spatial' }),
    }),
    [STATE.SPATIAL_ENTERING]: Object.freeze({
        [EVENT.IMMERSIVE_REQUESTED]: Object.freeze({ state: STATE.SPATIAL_EXITING, effect: 'exit-spatial' }),
        [EVENT.SPATIAL_REQUESTED]: Object.freeze({ state: STATE.SPATIAL_ENTERING, effect: 'retain-transition' }),
        [EVENT.ANIMATION_COMPLETE]: Object.freeze({ state: STATE.SPATIAL_SETTLED, effect: 'settle-spatial' }),
    }),
    [STATE.SPATIAL_SETTLED]: Object.freeze({
        [EVENT.IMMERSIVE_REQUESTED]: Object.freeze({ state: STATE.SPATIAL_EXITING, effect: 'exit-spatial' }),
        [EVENT.SPATIAL_REQUESTED]: Object.freeze({ state: STATE.SPATIAL_SETTLED, effect: 'retain-spatial' }),
    }),
    [STATE.SPATIAL_EXITING]: Object.freeze({
        [EVENT.IMMERSIVE_REQUESTED]: Object.freeze({ state: STATE.SPATIAL_EXITING, effect: 'retain-transition' }),
        [EVENT.SPATIAL_REQUESTED]: Object.freeze({ state: STATE.SPATIAL_ENTERING, effect: 'enter-spatial' }),
        [EVENT.ANIMATION_COMPLETE]: Object.freeze({ state: STATE.IMMERSIVE_SETTLED, effect: 'settle-hidden' }),
    }),
});

const ASSETS = Object.freeze({
    switchGrid: Object.freeze({ url: './assets/xr/primitives/bottom-navigation/switch_to_grid_button_proxy_visible_alpha_crop.png', aspect: 998 / 223 }),
    switchRail: Object.freeze({ url: './assets/xr/primitives/bottom-navigation/switch_to_rail_button_proxy_visible_alpha_crop.png', aspect: 971 / 243 }),
    immersiveRail: Object.freeze({ url: './assets/xr/primitives/bottom-navigation/immersive_rail_proxy_visible_alpha_crop.png', aspect: 769 / 757 }),
    spatialRail: Object.freeze({ url: './assets/xr/primitives/bottom-navigation/xr_spatial_rail_proxy_visible_alpha_crop.png', aspect: 1791 / 1670 }),
});

const LAYOUT = Object.freeze({
    // PASS69.436: coordinates remain local to SpatialCardRailXR (not railRoot),
    // but the final chrome plane is resolved from the actual Search field pose.
    // This keeps Search -> mode controls -> Back as one coherent vertical XR
    // composition instead of leaving the projected controls ~17 cm closer to
    // the viewer than Search.
    fallbackTopY: 1.515,
    fallbackChromeZ: -1.045,
    topGapBelowSearch: 0.020,
    backOffsetBelowSearchCenter: 0.458,
    selectorWidth: 0.078,
    selectorGapFromCenter: 0.190,
    switchWidth: 0.250,
    backWidth: 0.182,
    spawnZOffset: -0.30,
    spawnScale: 0.74,
    settledScale: 1.0,
    durationMs: 430,
    chromeRenderOrder: XR_SPATIAL_FOREGROUND_DEPTH_CONTRACT.renderOrder,
});

const _REFERENCE_WORLD = new THREE.Vector3();
const _REFERENCE_LOCAL = new THREE.Vector3();
const _FALLBACK_OFFSET = new THREE.Vector3();

const normalizeOwner = (owner) => owner === OWNER.SPATIAL ? OWNER.SPATIAL : OWNER.IMMERSIVE;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInCubic = (t) => t * t * t;

function loadProjectionTexture(id) {
    const profile = ASSETS[id];
    const texture = new THREE.TextureLoader().load(profile.url);
    texture.name = `XRSpatialProjectionTexture_${id}`;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    return texture;
}

function makeTexturedPlane(id, width, prepared = null) {
    const profile = ASSETS[id];
    const height = width / profile.aspect;
    const texture = prepared?.texture ?? loadProjectionTexture(id);
    const geometry = prepared?.geometry ?? new THREE.PlaneGeometry(width, height);
    const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 1,
        alphaTest: 0.025,
        depthWrite: true,
        depthTest: true,
        toneMapped: false,
        side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `XRSpatialBottomProjection_${id}`;
    mesh.frustumCulled = false;
    applyXRSpatialForegroundDepthContract(mesh, `spatial-bottom-control-${id}`);
    mesh.userData.jamosXRSpatialProjection = true;
    mesh.userData.jamosXRSpatialProjectionControlId = id;
    mesh.userData.jamosXRSpatialProjectionTexture = profile.url;
    mesh.userData.jamosXRSpatialProjectionAspect = profile.aspect;
    mesh.userData.jamosXRSpatialProjectionAuthority = 'PASS69.430-spatial-presenter-only-projection';
    mesh.userData.jamosXRDeveloperPrimsVisibilityAuthority = false;
    return mesh;
}

function makeSpatialBackArrowPlane(width) {
    // The authored Immersive Back mesh + its original Back primitive remain
    // married below the floor. Spatial uses the mockup-authored symbolic arrow
    // projection so the presentation mode is visually distinguishable without
    // creating a second navigation authority.
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 224;
    const ctx = canvas.getContext('2d');
    const roundRect = (x, y, w, h, r) => {
        const rr = Math.min(r, w * 0.5, h * 0.5);
        ctx.beginPath();
        ctx.moveTo(x + rr, y);
        ctx.arcTo(x + w, y, x + w, y + h, rr);
        ctx.arcTo(x + w, y + h, x, y + h, rr);
        ctx.arcTo(x, y + h, x, y, rr);
        ctx.arcTo(x, y, x + w, y, rr);
        ctx.closePath();
    };
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.shadowColor = 'rgba(0, 234, 255, 0.72)';
    ctx.shadowBlur = 22;
    roundRect(24, 30, 464, 164, 78);
    ctx.fillStyle = 'rgba(2, 19, 42, 0.82)';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(0, 234, 255, 0.98)';
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 18;
    ctx.strokeStyle = 'rgba(199, 252, 255, 1.0)';
    ctx.shadowColor = 'rgba(0, 234, 255, 0.88)';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(306, 112);
    ctx.lineTo(218, 112);
    ctx.moveTo(218, 112);
    ctx.lineTo(258, 72);
    ctx.moveTo(218, 112);
    ctx.lineTo(258, 152);
    ctx.stroke();
    ctx.restore();
    const texture = new THREE.CanvasTexture(canvas);
    texture.name = 'XRSpatialProjectionTexture_backArrow';
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 1,
        alphaTest: 0.02,
        depthWrite: true,
        depthTest: true,
        toneMapped: false,
        side: THREE.DoubleSide,
    });
    const height = width * (224 / 512);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.name = 'XRSpatialBottomProjection_back';
    mesh.frustumCulled = false;
    applyXRSpatialForegroundDepthContract(mesh, 'spatial-bottom-control-back');
    mesh.userData.jamosXRSpatialProjection = true;
    mesh.userData.jamosXRSpatialProjectionControlId = 'back';
    mesh.userData.jamosXRSpatialProjectionTexture = 'procedural-mockup-arrow-canvas';
    mesh.userData.jamosXRSpatialProjectionAuthority = 'PASS69.430-spatial-presenter-only-projection';
    mesh.userData.jamosXROriginalImmersiveBackProxyMoved = false;
    return mesh;
}

export class XRSpatialBottomControlProjection {
    constructor(parent, actions = {}) {
        this.actions = actions;
        this.root = new THREE.Group();
        this.root.name = 'XRSpatialBottomControlProjectionRoot';
        this.root.visible = false;
        this.root.position.set(0, 0, LAYOUT.spawnZOffset);
        this.root.scale.setScalar(LAYOUT.spawnScale);
        this.root.userData.jamosXRPlacementAuthority = 'PASS69.430-SpatialCardRailXR-local-projection-composition';
        this.root.userData.jamosXRDeveloperPrimsIndependent = true;
        this.root.userData.jamosXRReturnBeaconDependency = false;
        this.root.userData.jamosXRGridRoutingAuthority = 'capability-gated-spatial-grid-with-immersive-fallback';
        parent.add(this.root);

        this.controls = new Map();
        this.state = STATE.IMMERSIVE_SETTLED;
        this.owner = OWNER.IMMERSIVE;
        this.revision = 0;
        this.backAvailability = 'unavailable';
        this.layoutMode = 'rail';
        this.reason = 'constructed';
        this.chromeReferenceObject = null;
        this.chromePlaneZ = LAYOUT.fallbackChromeZ;
        this.chromeTopY = LAYOUT.fallbackTopY;
        this.chromeBackY = LAYOUT.fallbackTopY - LAYOUT.backOffsetBelowSearchCenter;
        this.frameHandle = null;
        this.frameSource = null;
        this.transitionRevision = 0;
        this.transitionStartedAt = 0;
        this.startZ = LAYOUT.spawnZOffset;
        this.endZ = LAYOUT.spawnZOffset;
        this.startScale = LAYOUT.spawnScale;
        this.endScale = LAYOUT.spawnScale;
        this.layoutToggleAssets = new Map([
            ['switchGrid', {
                texture: loadProjectionTexture('switchGrid'),
                geometry: new THREE.PlaneGeometry(LAYOUT.switchWidth, LAYOUT.switchWidth / ASSETS.switchGrid.aspect),
            }],
            ['switchRail', {
                texture: loadProjectionTexture('switchRail'),
                geometry: new THREE.PlaneGeometry(LAYOUT.switchWidth, LAYOUT.switchWidth / ASSETS.switchRail.aspect),
            }],
        ]);

        this.buildControls();
        this.syncControlAvailability('constructed');
    }

    buildControls() {
        const immersive = makeTexturedPlane('immersiveRail', LAYOUT.selectorWidth);
        immersive.position.set(-LAYOUT.selectorGapFromCenter, this.chromeTopY, this.chromePlaneZ);
        const grid = makeTexturedPlane('switchGrid', LAYOUT.switchWidth, this.layoutToggleAssets.get('switchGrid'));
        grid.position.set(0, this.chromeTopY, this.chromePlaneZ);
        const spatial = makeTexturedPlane('spatialRail', LAYOUT.selectorWidth);
        spatial.position.set(LAYOUT.selectorGapFromCenter, this.chromeTopY, this.chromePlaneZ);
        const back = makeSpatialBackArrowPlane(LAYOUT.backWidth);
        back.position.set(0, this.chromeBackY, this.chromePlaneZ);
        this.root.add(immersive, grid, spatial, back);

        this.registerControl('immersiveRail', immersive, () => this.actions.activateImmersiveRail?.(), 0.78);
        this.registerControl('switchGrid', grid, () => this.activateLayoutToggle(), 1.0);
        this.registerControl('spatialRail', spatial, () => this.actions.activateSpatialRail?.(), 1.0);
        this.registerControl('back', back, () => this.actions.goBack?.(), 1.0);

        // Secondary presenter distinction only; the rail itself remains the main
        // identifier. Spatial selector receives a subtle settled emphasis.
        spatial.scale.setScalar(1.035);
        immersive.material.opacity = 0.78;
    }

    registerControl(id, mesh, activate, baseOpacity) {
        const record = { id, mesh, activate, baseOpacity, hovered: false };
        this.controls.set(id, record);
        attachXRInteractionTarget(mesh, {
            id: `xr-spatial-bottom-control-projection-${id}`,
            kind: 'xr-mesh-control',
            object: mesh,
            root: mesh,
            layer: 'spatial-bottom-controls:projection',
            priority: 44,
            blocksRaycastBehind: true,
            acceptedModalities: ['controller', 'screen', 'unknown'],
            acceptedInteractionTypes: ['ray-hover', 'trigger-press', 'screen'],
            activate: () => {
                if (!this.isControlInteractable(id))
                    return;
                activate();
            },
            onHoverChange: (hovered) => {
                record.hovered = !!hovered;
                this.applyControlVisual(record);
            },
            getRaycastObjects: () => this.isControlInteractable(id) ? [mesh] : [],
            userData: {
                id,
                semanticAction: id === 'back' ? 'xr.navigation.back'
                    : id === 'switchGrid' ? 'xr.layout.toggle-spatial'
                        : id === 'immersiveRail' ? 'xr.presenter.immersiveRail'
                            : 'xr.presenter.spatialRail',
                owner: 'XRSpatialBottomControlProjection',
                presentationOnlyDuplicate: true,
                semanticAuthority: 'existing-main-command-authorities',
            },
        });
    }

    setChromeReferenceObject(object, reason = 'search-reference') {
        this.chromeReferenceObject = object ?? null;
        this.reason = reason;
        this.syncChromePlane(reason);
        this.revision += 1;
        return this.publishSnapshot();
    }

    resolveChromeReferenceLocal() {
        const reference = this.chromeReferenceObject;
        const parent = this.root.parent;
        if (reference && parent) {
            try {
                parent.updateWorldMatrix?.(true, false);
                reference.updateWorldMatrix?.(true, false);
                reference.getWorldPosition(_REFERENCE_WORLD);
                _REFERENCE_LOCAL.copy(_REFERENCE_WORLD);
                parent.worldToLocal(_REFERENCE_LOCAL);
                return _REFERENCE_LOCAL;
            }
            catch { }
        }
        // Fallback is derived from the same rail/search transform vocabulary as
        // the keyboard. Ignore railRoot scale because the keyboard applies exact
        // inverse-scale compensation to preserve authored Search size/offset.
        const railRoot = parent?.railRoot;
        if (railRoot) {
            try {
                railRoot.updateMatrix?.();
                _FALLBACK_OFFSET.set(0, SPATIAL_KEYBOARD_METRICS.searchY, SPATIAL_KEYBOARD_METRICS.searchZ);
                _FALLBACK_OFFSET.applyQuaternion(railRoot.quaternion);
                _REFERENCE_LOCAL.copy(railRoot.position).add(_FALLBACK_OFFSET);
                return _REFERENCE_LOCAL;
            }
            catch { }
        }
        _REFERENCE_LOCAL.set(0, 1.635, LAYOUT.fallbackChromeZ);
        return _REFERENCE_LOCAL;
    }

    syncChromePlane(reason = 'chrome-plane-sync') {
        const reference = this.resolveChromeReferenceLocal();
        const selectorHeight = Math.max(
            LAYOUT.selectorWidth / ASSETS.immersiveRail.aspect,
            LAYOUT.selectorWidth / ASSETS.spatialRail.aspect,
        );
        const switchHeight = Math.max(
            LAYOUT.switchWidth / ASSETS.switchGrid.aspect,
            LAYOUT.switchWidth / ASSETS.switchRail.aspect,
        );
        const topRowHeight = Math.max(selectorHeight, switchHeight);
        this.chromePlaneZ = Number.isFinite(reference.z) ? reference.z : LAYOUT.fallbackChromeZ;
        this.chromeTopY = Number.isFinite(reference.y)
            ? reference.y - (SPATIAL_KEYBOARD_METRICS.searchHeight * 0.5) - (topRowHeight * 0.5) - LAYOUT.topGapBelowSearch
            : LAYOUT.fallbackTopY;
        this.chromeBackY = Number.isFinite(reference.y)
            ? reference.y - LAYOUT.backOffsetBelowSearchCenter
            : LAYOUT.fallbackTopY - LAYOUT.backOffsetBelowSearchCenter;

        const immersive = this.controls.get('immersiveRail')?.mesh;
        const grid = this.controls.get('switchGrid')?.mesh;
        const spatial = this.controls.get('spatialRail')?.mesh;
        const back = this.controls.get('back')?.mesh;
        immersive?.position.set(-LAYOUT.selectorGapFromCenter, this.chromeTopY, this.chromePlaneZ);
        grid?.position.set(0, this.chromeTopY, this.chromePlaneZ);
        spatial?.position.set(LAYOUT.selectorGapFromCenter, this.chromeTopY, this.chromePlaneZ);
        back?.position.set(0, this.chromeBackY, this.chromePlaneZ);
        for (const record of this.controls.values()) {
            const mesh = record.mesh;
            applyXRSpatialForegroundDepthContract(mesh, `spatial-bottom-control-${record.id}`);
            mesh.userData.jamosXRSpatialChromePlaneZ = this.chromePlaneZ;
            mesh.userData.jamosXRSpatialChromePlaneAuthority = 'PASS69.436-search-referenced-shared-depth-plane';
            mesh.userData.jamosXRSpatialChromeDepthPolicy = 'late-spatial-foreground-plus-depth-test-and-depth-write-real-surface-occlusion';
            mesh.userData.jamosXRSpatialChromeRaySurfacePolicy = 'visible-plane-is-registered-blocking-ray-surface';
        }
        this.root.userData.jamosXRSpatialChromePlaneReason = reason;
        this.root.userData.jamosXRSpatialChromePlaneZ = this.chromePlaneZ;
        this.root.updateMatrixWorld(true);
        return Object.freeze({ z: this.chromePlaneZ, topY: this.chromeTopY, backY: this.chromeBackY });
    }

    setLayoutMode(mode, reason = 'layout-mode') {
        const next = mode === 'grid' ? 'grid' : 'rail';
        if (this.layoutMode === next)
            return this.publishSnapshot();
        this.layoutMode = next;
        this.reason = reason;
        const record = this.controls.get('switchGrid');
        const mesh = record?.mesh;
        const assetId = next === 'grid' ? 'switchRail' : 'switchGrid';
        const prepared = this.layoutToggleAssets.get(assetId);
        if (mesh?.material && prepared) {
            const profile = ASSETS[assetId];
            mesh.material.map = prepared.texture;
            mesh.material.needsUpdate = true;
            mesh.geometry = prepared.geometry;
            mesh.userData.jamosXRSpatialProjectionTexture = profile.url;
            mesh.userData.jamosXRSpatialProjectionAspect = profile.aspect;
            mesh.userData.jamosXRSpatialProjectionLayoutAction = next === 'grid' ? 'switch-to-rail' : 'switch-to-grid';
            mesh.userData.jamosXRSpatialProjectionTexturePolicy = 'PASS69.433-preloaded-cached-layout-toggle-textures-authored-aspect-preserved';
        }
        this.revision += 1;
        return this.publishSnapshot();
    }

    activateLayoutToggle() {
        if (this.layoutMode === 'grid')
            this.actions.activateRailLayout?.();
        else
            this.actions.activateGridLayout?.();
    }

    setOwner(owner, reason = 'presenter-owner-change') {
        const nextOwner = normalizeOwner(owner);
        this.owner = nextOwner;
        this.reason = reason;
        const event = nextOwner === OWNER.SPATIAL ? EVENT.SPATIAL_REQUESTED : EVENT.IMMERSIVE_REQUESTED;
        const transition = TRANSITIONS[this.state]?.[event];
        if (!transition)
            return this.getSnapshot();
        this.state = transition.state;
        this.revision += 1;
        if (transition.effect === 'enter-spatial')
            this.beginTransition('spatial', `${reason}:enter`);
        else if (transition.effect === 'exit-spatial')
            this.beginTransition('immersive', `${reason}:exit`);
        else if (transition.effect === 'retain-hidden' || transition.effect === 'settle-hidden')
            this.applyHiddenPose();
        else if (transition.effect === 'retain-spatial' || transition.effect === 'settle-spatial')
            this.applySpatialPose();
        this.syncControlAvailability(reason);
        return this.publishSnapshot();
    }

    setBackAvailable(available, reason = 'back-availability') {
        this.backAvailability = available ? 'available' : 'unavailable';
        this.reason = reason;
        this.syncControlAvailability(reason);
        return this.publishSnapshot();
    }

    isControlInteractable(id) {
        if (this.state !== STATE.SPATIAL_SETTLED)
            return false;
        if (id === 'back' && this.backAvailability !== 'available')
            return false;
        return true;
    }

    syncControlAvailability(reason = 'control-availability') {
        const back = this.controls.get('back')?.mesh;
        if (back)
            back.visible = this.backAvailability === 'available';
        for (const record of this.controls.values()) {
            record.mesh.userData.jamosXRSpatialProjectionInteractable = this.isControlInteractable(record.id);
            notifyXRInteractionTargetStateChanged(record.mesh, `PASS69.430:${reason}:${this.state}`);
        }
    }

    applyControlVisual(record) {
        const spatialActiveSelector = record.id === 'spatialRail';
        const defaultScale = spatialActiveSelector ? 1.035 : 1.0;
        record.mesh.scale.setScalar(record.hovered ? defaultScale * 1.055 : defaultScale);
        record.mesh.material.opacity = record.hovered ? 1.0 : record.baseOpacity;
    }

    beginTransition(destination, reason) {
        this.cancelFrame();
        const entering = destination === 'spatial';
        if (entering) {
            this.syncChromePlane(`${reason}:chrome-sync`);
            this.root.visible = true;
        }
        this.transitionRevision += 1;
        const revision = this.transitionRevision;
        this.transitionStartedAt = performance.now();
        this.startZ = this.root.position.z;
        this.startScale = this.root.scale.x;
        this.endZ = entering ? 0 : LAYOUT.spawnZOffset;
        this.endScale = entering ? LAYOUT.settledScale : LAYOUT.spawnScale;
        this.syncControlAvailability(`${reason}:start`);
        const source = this.actions.getAnimationFrameSource?.() ?? globalThis;
        const request = source?.requestAnimationFrame?.bind(source) ?? globalThis.requestAnimationFrame?.bind(globalThis) ?? null;
        if (!request) {
            this.finishTransition(revision, destination, `${reason}:no-frame-source`);
            return;
        }
        this.frameSource = source;
        const sample = (time) => {
            if (revision !== this.transitionRevision)
                return;
            const now = Number.isFinite(time) ? time : performance.now();
            const raw = Math.min(1, Math.max(0, (now - this.transitionStartedAt) / LAYOUT.durationMs));
            const eased = entering ? easeOutCubic(raw) : easeInCubic(raw);
            const z = THREE.MathUtils.lerp(this.startZ, this.endZ, eased);
            const scale = THREE.MathUtils.lerp(this.startScale, this.endScale, eased);
            this.root.position.z = z;
            this.root.scale.setScalar(scale);
            this.root.updateMatrixWorld(true);
            if (raw >= 1) {
                this.frameHandle = null;
                this.frameSource = null;
                this.finishTransition(revision, destination, reason);
                return;
            }
            this.frameHandle = request(sample);
        };
        this.frameHandle = request(sample);
    }

    finishTransition(revision, destination, reason) {
        if (revision !== this.transitionRevision)
            return;
        const transition = TRANSITIONS[this.state]?.[EVENT.ANIMATION_COMPLETE];
        if (!transition)
            return;
        this.state = transition.state;
        this.reason = reason;
        this.revision += 1;
        if (destination === 'spatial')
            this.applySpatialPose();
        else
            this.applyHiddenPose();
        this.syncControlAvailability(`${reason}:complete`);
        this.publishSnapshot();
    }

    applySpatialPose() {
        this.cancelFrame();
        this.syncChromePlane('apply-spatial-pose');
        this.root.visible = true;
        this.root.position.z = 0;
        this.root.scale.setScalar(LAYOUT.settledScale);
        this.root.updateMatrixWorld(true);
    }

    applyHiddenPose() {
        this.cancelFrame();
        this.root.position.z = LAYOUT.spawnZOffset;
        this.root.scale.setScalar(LAYOUT.spawnScale);
        this.root.visible = false;
        this.root.updateMatrixWorld(true);
    }

    cancelFrame() {
        this.transitionRevision += 1;
        if (this.frameHandle != null) {
            const cancel = this.frameSource?.cancelAnimationFrame?.bind(this.frameSource)
                ?? globalThis.cancelAnimationFrame?.bind(globalThis)
                ?? null;
            try { cancel?.(this.frameHandle); } catch { }
        }
        this.frameHandle = null;
        this.frameSource = null;
    }

    getSnapshot() {
        return Object.freeze({
            state: this.state,
            owner: this.owner,
            revision: this.revision,
            reason: this.reason,
            backAvailability: this.backAvailability,
            layoutMode: this.layoutMode,
            layoutToggleAction: this.layoutMode === 'grid' ? 'switch-to-rail' : 'switch-to-grid',
            rootVisible: this.root.visible,
            rootPosition: this.root.position.toArray(),
            rootScale: this.root.scale.x,
            chromePlaneZ: this.chromePlaneZ,
            chromeTopY: this.chromeTopY,
            chromeBackY: this.chromeBackY,
            chromeRenderOrder: LAYOUT.chromeRenderOrder,
            chromeDepthPolicy: 'late-spatial-foreground-depthTest=true-depthWrite=true-visible-plane-ray-occluder',
            gridRoutingAuthority: 'capability-gated-spatial-grid-with-immersive-fallback',
            developerPrimsAuthority: 'independent-original-system-unchanged',
        });
    }

    publishSnapshot() {
        const snapshot = this.getSnapshot();
        this.root.userData.jamosXRSpatialBottomControlProjectionSnapshot = snapshot;
        try { this.actions.onSnapshot?.(snapshot); } catch { }
        return snapshot;
    }

    dispose() {
        this.cancelFrame();
        for (const { id, mesh } of this.controls.values()) {
            detachXRInteractionTarget(mesh);
            if (id !== 'switchGrid') {
                try { mesh.geometry?.dispose?.(); } catch { }
                try { mesh.material?.map?.dispose?.(); } catch { }
            }
            try { mesh.material?.dispose?.(); } catch { }
        }
        for (const prepared of this.layoutToggleAssets.values()) {
            try { prepared.geometry?.dispose?.(); } catch { }
            try { prepared.texture?.dispose?.(); } catch { }
        }
        this.layoutToggleAssets.clear();
        this.controls.clear();
        this.root.parent?.remove(this.root);
    }
}

export const XR_SPATIAL_BOTTOM_CONTROL_LAYOUT = LAYOUT;
