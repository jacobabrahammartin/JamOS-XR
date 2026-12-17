import * as THREE from 'three';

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
        [EVENT.IMMERSIVE_REQUESTED]: Object.freeze({ state: STATE.IMMERSIVE_SETTLED, effect: 'retain-immersive' }),
        [EVENT.SPATIAL_REQUESTED]: Object.freeze({ state: STATE.SPATIAL_ENTERING, effect: 'animate-spatial' }),
    }),
    [STATE.SPATIAL_ENTERING]: Object.freeze({
        [EVENT.IMMERSIVE_REQUESTED]: Object.freeze({ state: STATE.SPATIAL_EXITING, effect: 'animate-immersive' }),
        [EVENT.SPATIAL_REQUESTED]: Object.freeze({ state: STATE.SPATIAL_ENTERING, effect: 'retain-transition' }),
        [EVENT.ANIMATION_COMPLETE]: Object.freeze({ state: STATE.SPATIAL_SETTLED, effect: 'settle-spatial' }),
    }),
    [STATE.SPATIAL_SETTLED]: Object.freeze({
        [EVENT.IMMERSIVE_REQUESTED]: Object.freeze({ state: STATE.SPATIAL_EXITING, effect: 'animate-immersive' }),
        [EVENT.SPATIAL_REQUESTED]: Object.freeze({ state: STATE.SPATIAL_SETTLED, effect: 'retain-spatial' }),
    }),
    [STATE.SPATIAL_EXITING]: Object.freeze({
        [EVENT.IMMERSIVE_REQUESTED]: Object.freeze({ state: STATE.SPATIAL_EXITING, effect: 'retain-transition' }),
        [EVENT.SPATIAL_REQUESTED]: Object.freeze({ state: STATE.SPATIAL_ENTERING, effect: 'animate-spatial' }),
        [EVENT.ANIMATION_COMPLETE]: Object.freeze({ state: STATE.IMMERSIVE_SETTLED, effect: 'settle-immersive' }),
    }),
});

const normalizeOwner = (owner) => owner === OWNER.SPATIAL ? OWNER.SPATIAL : OWNER.IMMERSIVE;
const easeInOutCubic = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/**
 * PASS69.430 finite presentation-only controller.
 *
 * It never hides/destroys the authored mode-control cohort. Instead it moves a
 * stable carrier above that cohort below the floor while Spatial owns rail
 * presentation. Existing 3D meshes, original primitive hit proxies, and their
 * Developer-Prims PNG children therefore remain permanently aligned.
 */
export class XRSpatialPresenterRetirementController {
    constructor(options = {}) {
        this.durationMs = Math.max(1, Number(options.durationMs) || 420);
        this.getAnimationFrameSource = options.getAnimationFrameSource ?? (() => null);
        this.onSnapshot = options.onSnapshot ?? (() => undefined);
        this.state = STATE.IMMERSIVE_SETTLED;
        this.owner = OWNER.IMMERSIVE;
        this.revision = 0;
        this.reason = 'constructed';
        this.target = null;
        this.frameHandle = null;
        this.frameSource = null;
        this.transitionRevision = 0;
        this.transitionStartedAt = 0;
        this.transitionFrom = new THREE.Vector3();
        this.transitionTo = new THREE.Vector3();
    }

    bindTarget(root, spatialParkPosition, reason = 'bind-target') {
        this.cancelFrame();
        this.target = Object.freeze({
            root,
            immersivePosition: new THREE.Vector3(0, 0, 0),
            spatialPosition: spatialParkPosition.clone(),
        });
        this.reason = reason;
        this.revision += 1;
        root.userData.jamosXRSpatialPresenterRetirementAuthority = 'PASS69.430-XRSpatialPresenterRetirementController';
        root.userData.jamosXRSpatialPresenterRetirementKeepsChildrenVisibleAndRegistered = true;
        root.userData.jamosXRSpatialPresenterRetirementOriginalProxyAlignmentPreserved = true;
        this.applyOwnerPoseImmediately(this.owner);
        return this.publishSnapshot();
    }

    setOwner(owner, reason = 'presenter-owner-change') {
        const nextOwner = normalizeOwner(owner);
        this.owner = nextOwner;
        this.reason = reason;
        const event = nextOwner === OWNER.SPATIAL ? EVENT.SPATIAL_REQUESTED : EVENT.IMMERSIVE_REQUESTED;
        const transition = TRANSITIONS[this.state]?.[event];
        if (!transition)
            return this.publishSnapshot();
        this.state = transition.state;
        this.revision += 1;
        const effects = Object.freeze({
            'animate-spatial': () => this.beginTransition(this.target?.spatialPosition, `${reason}:spatial`),
            'animate-immersive': () => this.beginTransition(this.target?.immersivePosition, `${reason}:immersive`),
            'settle-spatial': () => this.applyPosition(this.target?.spatialPosition),
            'settle-immersive': () => this.applyPosition(this.target?.immersivePosition),
            'retain-immersive': () => this.applyPosition(this.target?.immersivePosition),
            'retain-spatial': () => this.applyPosition(this.target?.spatialPosition),
            'retain-transition': () => undefined,
        });
        effects[transition.effect]?.();
        return this.publishSnapshot();
    }

    applyOwnerPoseImmediately(owner = this.owner) {
        this.cancelFrame();
        if (!this.target)
            return;
        const spatial = normalizeOwner(owner) === OWNER.SPATIAL;
        this.state = spatial ? STATE.SPATIAL_SETTLED : STATE.IMMERSIVE_SETTLED;
        this.applyPosition(spatial ? this.target.spatialPosition : this.target.immersivePosition);
    }

    beginTransition(destination, reason) {
        if (!this.target || !destination)
            return;
        const root = this.target.root;
        this.cancelFrame();
        this.transitionRevision += 1;
        const revision = this.transitionRevision;
        this.transitionStartedAt = performance.now();
        this.transitionFrom.copy(root.position);
        this.transitionTo.copy(destination);
        const source = this.getAnimationFrameSource?.() ?? globalThis;
        const request = source?.requestAnimationFrame?.bind(source) ?? globalThis.requestAnimationFrame?.bind(globalThis) ?? null;
        if (!request) {
            this.applyPosition(destination);
            this.finishTransition(revision, `${reason}:no-frame-source`);
            return;
        }
        this.frameSource = source;
        const sample = (time) => {
            if (revision !== this.transitionRevision)
                return;
            const now = Number.isFinite(time) ? time : performance.now();
            const raw = Math.min(1, Math.max(0, (now - this.transitionStartedAt) / this.durationMs));
            const eased = easeInOutCubic(raw);
            root.position.lerpVectors(this.transitionFrom, this.transitionTo, eased);
            root.updateMatrixWorld(true);
            if (raw >= 1) {
                this.frameHandle = null;
                this.frameSource = null;
                this.finishTransition(revision, reason);
                return;
            }
            this.frameHandle = request(sample);
        };
        this.frameHandle = request(sample);
    }

    finishTransition(revision, reason) {
        if (revision !== this.transitionRevision)
            return;
        const transition = TRANSITIONS[this.state]?.[EVENT.ANIMATION_COMPLETE];
        if (!transition)
            return;
        this.state = transition.state;
        this.reason = reason;
        this.revision += 1;
        if (transition.effect === 'settle-spatial')
            this.applyPosition(this.target?.spatialPosition);
        else if (transition.effect === 'settle-immersive')
            this.applyPosition(this.target?.immersivePosition);
        this.publishSnapshot();
    }

    applyPosition(position) {
        if (!this.target?.root || !position)
            return;
        this.target.root.position.copy(position);
        this.target.root.updateMatrixWorld(true);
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
            bound: !!this.target,
            moving: this.state === STATE.SPATIAL_ENTERING || this.state === STATE.SPATIAL_EXITING,
            position: this.target?.root?.position?.toArray?.() ?? null,
        });
    }

    publishSnapshot() {
        const snapshot = this.getSnapshot();
        try { this.onSnapshot(snapshot); } catch { }
        return snapshot;
    }

    dispose() {
        this.cancelFrame();
        this.target = null;
    }
}

export const XR_SPATIAL_PRESENTER_RETIREMENT_OWNER = OWNER;
export const XR_SPATIAL_PRESENTER_RETIREMENT_STATE = STATE;
