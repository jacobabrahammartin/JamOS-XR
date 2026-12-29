import * as THREE from 'three';
import {
    XR_HAND_SURFACE_PROXY_KIND,
    XR_SURFACE_PROXY_STATE,
} from './XRHandSurfaceProxyRig.js';
import { XRWristCanonical4962Presentation } from '../wrist/XRWristCanonical4962Presentation.js';

// PASS69.519 — one wrist runtime, one active presentation implementation.
// Both post-496.2 experiments are preserved in source but intentionally not
// imported/instantiated by the production wrist path.
export const XR_WRIST_PRESENTER_KIND = Object.freeze({
    JAMOS_CANONICAL_4962: 'jamos-canonical-4962',
    JAMOS_RECONSTRUCTED_516: 'jamos-reconstructed-516',
    SURFACE_PALETTE_515: 'surface-palette-515',
});

export const ACTIVE_XR_WRIST_PRESENTER_KIND = XR_WRIST_PRESENTER_KIND.JAMOS_CANONICAL_4962;

export const XR_WRIST_CONTROL_PRESENTATION_STATE = Object.freeze({
    DEMATERIALIZED: 'dematerialized',
    MATERIALIZING_LEFT: 'materializing-left',
    MATERIALIZED_LEFT: 'materialized-left',
    TRANSFERRING_LEFT_TO_RIGHT: 'transferring-left-to-right',
    MATERIALIZING_RIGHT: 'materializing-right',
    MATERIALIZED_RIGHT: 'materialized-right',
    TRANSFERRING_RIGHT_TO_LEFT: 'transferring-right-to-left',
});

export const XR_WRIST_HOST_STATE = Object.freeze({
    UNAVAILABLE: 'unavailable',
    LEFT_HAND_CURRENT: 'left-hand-current',
    RIGHT_HAND_CURRENT: 'right-hand-current',
});

const SIDES = Object.freeze(['left', 'right']);

// The PASS69.496.2 XRWristPoseResolver used a wrist-center root whose local Z
// followed wrist->middle-metacarpal, local X followed index->pinky, and local Y
// completed the right-handed basis. XRHandSurfaceProxyRig's side root uses +Y
// for the same longitudinal axis. These positive-scale authored poses rotate the
// canonical 496.2 ring into that modern nonvisual wrist-center frame without
// restoring the historical world-space pose resolver.
export const XR_WRIST_PRESENTATION_POSE = Object.freeze({
    left: Object.freeze({
        position: Object.freeze([0, -0.014, 0]),
        quaternion: Object.freeze([-0.7071067811865475, 0, 0, 0.7071067811865476]),
        scale: Object.freeze([1, 1, 1]),
    }),
    right: Object.freeze({
        position: Object.freeze([0, -0.014, 0]),
        quaternion: Object.freeze([0, 0.7071067811865475, 0.7071067811865476, 0]),
        scale: Object.freeze([1, 1, 1]),
    }),
});

const ACTIVATION_EVENT = Object.freeze({
    left: 'activate-left',
    right: 'activate-right',
});

const ACTIVATION_TRANSITIONS = Object.freeze({
    [XR_WRIST_CONTROL_PRESENTATION_STATE.DEMATERIALIZED]: Object.freeze({
        [ACTIVATION_EVENT.left]: XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZING_LEFT,
        [ACTIVATION_EVENT.right]: XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZING_RIGHT,
    }),
    [XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZING_LEFT]: Object.freeze({
        [ACTIVATION_EVENT.right]: XR_WRIST_CONTROL_PRESENTATION_STATE.TRANSFERRING_LEFT_TO_RIGHT,
    }),
    [XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZED_LEFT]: Object.freeze({
        [ACTIVATION_EVENT.right]: XR_WRIST_CONTROL_PRESENTATION_STATE.TRANSFERRING_LEFT_TO_RIGHT,
    }),
    [XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZING_RIGHT]: Object.freeze({
        [ACTIVATION_EVENT.left]: XR_WRIST_CONTROL_PRESENTATION_STATE.TRANSFERRING_RIGHT_TO_LEFT,
    }),
    [XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZED_RIGHT]: Object.freeze({
        [ACTIVATION_EVENT.left]: XR_WRIST_CONTROL_PRESENTATION_STATE.TRANSFERRING_RIGHT_TO_LEFT,
    }),
    [XR_WRIST_CONTROL_PRESENTATION_STATE.TRANSFERRING_LEFT_TO_RIGHT]: Object.freeze({}),
    [XR_WRIST_CONTROL_PRESENTATION_STATE.TRANSFERRING_RIGHT_TO_LEFT]: Object.freeze({}),
});

const STATE_SIDE = Object.freeze({
    [XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZING_LEFT]: 'left',
    [XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZED_LEFT]: 'left',
    [XR_WRIST_CONTROL_PRESENTATION_STATE.TRANSFERRING_LEFT_TO_RIGHT]: 'left',
    [XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZING_RIGHT]: 'right',
    [XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZED_RIGHT]: 'right',
    [XR_WRIST_CONTROL_PRESENTATION_STATE.TRANSFERRING_RIGHT_TO_LEFT]: 'right',
});

const MATERIALIZED_STATE = Object.freeze({
    left: XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZED_LEFT,
    right: XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZED_RIGHT,
});

const MATERIALIZING_STATE = Object.freeze({
    left: XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZING_LEFT,
    right: XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZING_RIGHT,
});

function buildPresenterRoot() {
    const root = new THREE.Group();
    root.name = 'JamOSXRWristControlPresenter';
    root.visible = false;
    root.userData = {
        ...(root.userData ?? {}),
        jamosXRWristControlPresenter: true,
        jamosXRInputPresentation: true,
        jamosXRSpatialAtmosphereExempt: true,
        jamosXRWristPresenterKind: ACTIVE_XR_WRIST_PRESENTER_KIND,
    };
    return root;
}

export class XRWristControlPresenter {
    constructor({ scene, surfaceProxyRig, onModeSelected = null, getCurrentMode = null } = {}) {
        this.scene = scene ?? null;
        this.surfaceProxyRig = surfaceProxyRig ?? null;
        this.onModeSelected = typeof onModeSelected === 'function' ? onModeSelected : null;
        this.getCurrentMode = typeof getCurrentMode === 'function' ? getCurrentMode : () => null;
        this.root = buildPresenterRoot();
        this.scene?.add?.(this.root);
        this.state = XR_WRIST_CONTROL_PRESENTATION_STATE.DEMATERIALIZED;
        this.stateEnteredAtMs = 0;
        this.boundHandedness = null;
        this.anchorAvailability = XR_SURFACE_PROXY_STATE.UNRESOLVED;
        this.hostState = XR_WRIST_HOST_STATE.UNAVAILABLE;

        this.presentation = new XRWristCanonical4962Presentation({
            getCurrentMode: () => this.getCurrentMode?.(),
            onModeSelected: (detail) => this.onModeSelected?.(detail),
        });
        this.root.add(this.presentation.root);
        void this.presentation.prepare();
    }

    requestWrist(handedness, nowMs = performance.now()) {
        if (!SIDES.includes(handedness) || !this.isHostAvailable(handedness))
            return this.state;
        const event = ACTIVATION_EVENT[handedness];
        const next = ACTIVATION_TRANSITIONS[this.state]?.[event] ?? null;
        if (!next)
            return this.state;

        if (this.state === XR_WRIST_CONTROL_PRESENTATION_STATE.DEMATERIALIZED) {
            if (!this.bindToWrist(handedness))
                return this.state;
            this.presentation.requestMaterialize(handedness, nowMs);
        }
        this.enterState(next, nowMs, `wrist-activation:${handedness}`);
        return this.state;
    }

    enterState(nextState, nowMs, reason = 'state-transition') {
        if (!nextState || this.state === nextState)
            return this.state;
        this.state = nextState;
        this.stateEnteredAtMs = Number(nowMs) || 0;
        this.root.userData.jamosXRWristControlStateReason = String(reason);
        return this.state;
    }

    isHostAvailable(handedness) {
        const sideRig = this.surfaceProxyRig?.getSideRig?.(handedness) ?? null;
        const wristState = this.surfaceProxyRig?.getProxyState?.(
            handedness,
            XR_HAND_SURFACE_PROXY_KIND.INNER_WRIST,
        ) ?? XR_SURFACE_PROXY_STATE.UNRESOLVED;
        return !!sideRig?.root
            && sideRig.root.visible === true
            && wristState === XR_SURFACE_PROXY_STATE.CURRENT;
    }

    bindToWrist(handedness) {
        const sideRig = this.surfaceProxyRig?.getSideRig?.(handedness) ?? null;
        const anchor = sideRig?.root ?? null;
        if (!anchor || !this.isHostAvailable(handedness))
            return false;

        // The canonical ring is centered on the nonvisual wrist root. The inner-
        // wrist functional press surface still owns summon activation, but the ring
        // itself must encircle the wrist center rather than sit on the surface patch.
        anchor.add(this.root);
        this.boundHandedness = handedness;
        this.hostState = handedness === 'left'
            ? XR_WRIST_HOST_STATE.LEFT_HAND_CURRENT
            : XR_WRIST_HOST_STATE.RIGHT_HAND_CURRENT;
        const pose = XR_WRIST_PRESENTATION_POSE[handedness];
        this.root.position.fromArray(pose.position);
        this.root.quaternion.fromArray(pose.quaternion).normalize();
        this.root.scale.fromArray(pose.scale);
        this.presentation.setBoundHandedness?.(handedness);
        this.presentation.setHostAvailable?.(true);
        this.root.updateMatrix();
        this.root.updateMatrixWorld(true);
        return true;
    }

    reconcile(nowMs = performance.now()) {
        const now = Number(nowMs) || performance.now();
        const currentSide = STATE_SIDE[this.state] ?? this.boundHandedness;
        this.anchorAvailability = currentSide
            ? this.surfaceProxyRig?.getProxyState?.(
                currentSide,
                XR_HAND_SURFACE_PROXY_KIND.INNER_WRIST,
            ) ?? XR_SURFACE_PROXY_STATE.UNRESOLVED
            : XR_SURFACE_PROXY_STATE.UNRESOLVED;

        this.presentation.update(now);

        // PASS69.520 — a wrist UI may exist only while its bound limb is a
        // current hand-owned anatomical host. Controller takeover or source loss
        // withdraws the presenter; it may finish its dismissal while hidden, then
        // detaches so no stale world-space wrist can survive the ownership handoff.
        if (currentSide && this.anchorAvailability !== XR_SURFACE_PROXY_STATE.CURRENT) {
            this.hostState = XR_WRIST_HOST_STATE.UNAVAILABLE;
            this.presentation.setHostAvailable?.(false);
            this.root.visible = false;
            if (!this.presentation.isDormant())
                this.presentation.requestDismiss(now);
            if (this.presentation.isDormant()) {
                this.enterState(
                    XR_WRIST_CONTROL_PRESENTATION_STATE.DEMATERIALIZED,
                    now,
                    `wrist-host-unavailable:${currentSide}:${this.anchorAvailability}`,
                );
                this.boundHandedness = null;
                this.root.removeFromParent?.();
                this.scene?.add?.(this.root);
            }
            return this.state;
        }

        switch (this.state) {
            case XR_WRIST_CONTROL_PRESENTATION_STATE.DEMATERIALIZED:
                this.syncVisibility();
                return this.state;

            case XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZING_LEFT:
            case XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZING_RIGHT: {
                const side = STATE_SIDE[this.state];
                if (this.presentation.isPresented())
                    this.enterState(MATERIALIZED_STATE[side], now, `canonical-4962-presented:${side}`);
                this.syncVisibility();
                return this.state;
            }

            case XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZED_LEFT:
            case XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZED_RIGHT:
                if (this.presentation.isDormant()) {
                    this.enterState(XR_WRIST_CONTROL_PRESENTATION_STATE.DEMATERIALIZED, now, 'canonical-presentation-returned-dormant');
                    this.boundHandedness = null;
                    this.hostState = XR_WRIST_HOST_STATE.UNAVAILABLE;
                }
                this.syncVisibility();
                return this.state;

            case XR_WRIST_CONTROL_PRESENTATION_STATE.TRANSFERRING_LEFT_TO_RIGHT:
            case XR_WRIST_CONTROL_PRESENTATION_STATE.TRANSFERRING_RIGHT_TO_LEFT: {
                const target = this.state === XR_WRIST_CONTROL_PRESENTATION_STATE.TRANSFERRING_LEFT_TO_RIGHT
                    ? 'right'
                    : 'left';
                if (this.presentation.isPresented())
                    this.presentation.requestDismiss(now);
                if (this.presentation.isDormant()) {
                    this.root.visible = false;
                    if (!this.bindToWrist(target)) {
                        this.syncVisibility();
                        return this.state;
                    }
                    this.presentation.requestMaterialize(target, now);
                    this.enterState(MATERIALIZING_STATE[target], now, `canonical-4962-transfer-rebound-invisible:${target}`);
                }
                this.syncVisibility();
                return this.state;
            }

            default:
                this.dematerialize(now);
                return this.state;
        }
    }

    syncVisibility() {
        const hasCurrentAnchor = this.anchorAvailability === XR_SURFACE_PROXY_STATE.CURRENT;
        this.root.visible = hasCurrentAnchor && !this.presentation.isDormant();
    }

    isInteractive() {
        return this.anchorAvailability === XR_SURFACE_PROXY_STATE.CURRENT
            && this.presentation.isPresented()
            && (this.state === XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZED_LEFT
                || this.state === XR_WRIST_CONTROL_PRESENTATION_STATE.MATERIALIZED_RIGHT);
    }

    dematerialize(nowMs = performance.now()) {
        this.presentation.reset(nowMs, 'explicit-dematerialize');
        this.enterState(XR_WRIST_CONTROL_PRESENTATION_STATE.DEMATERIALIZED, nowMs, 'explicit-dematerialize');
        this.root.visible = false;
        this.boundHandedness = null;
        this.hostState = XR_WRIST_HOST_STATE.UNAVAILABLE;
        this.presentation.setHostAvailable?.(false);
        this.root.removeFromParent?.();
        this.scene?.add?.(this.root);
    }

    getDiagnostics() {
        return {
            state: this.state,
            stateEnteredAtMs: this.stateEnteredAtMs,
            boundHandedness: this.boundHandedness,
            anchorAvailability: this.anchorAvailability,
            hostState: this.hostState,
            interactive: this.isInteractive(),
            activePresenterKind: ACTIVE_XR_WRIST_PRESENTER_KIND,
            dormantPresenterKinds: Object.freeze([
                XR_WRIST_PRESENTER_KIND.JAMOS_RECONSTRUCTED_516,
                XR_WRIST_PRESENTER_KIND.SURFACE_PALETTE_515,
            ]),
            canonicalPresentation: this.presentation.getDiagnostics?.() ?? null,
        };
    }

    dispose() {
        this.presentation.dispose?.();
        this.root.removeFromParent?.();
        this.root.clear?.();
    }
}
