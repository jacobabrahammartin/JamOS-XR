import * as THREE from 'three';
import { XRWristGeometryAuthority } from './XRWristGeometryAuthority.js';
import { createXRWristGeneratedGlassMaterial } from './XRWristMaterials.js';
import { XRWristMaterializationSkin } from './XRWristMaterializationSkin.js';
import { XRWristGeneratedControlLayer } from './XRWristGeneratedControlLayer.js';
import { XRWristButtonVisuals } from './XRWristButtonVisuals.js';
import { XRWristPresenter } from './XRWristPresenter.js';
import { XRWristPresentationMachine, XR_WRIST_PHASE } from './XRWristPresentationMachine.js';
import { XRWristEventChannel, XR_WRIST_EVENT } from './XRWristEvents.js';

export const XR_WRIST_CANONICAL_READY_STATE = Object.freeze({
    UNPREPARED: 'unprepared',
    PREPARING: 'preparing',
    READY: 'ready',
    FAILED: 'failed',
    DISPOSED: 'disposed',
});

export const XR_WRIST_CANONICAL_PENDING_COMMAND = Object.freeze({
    NONE: 'none',
    MATERIALIZE_LEFT: 'materialize-left',
    MATERIALIZE_RIGHT: 'materialize-right',
});

function normalizeMode(mode) {
    return mode === 'ar' || mode === 'xr-ar'
        ? 'ar'
        : mode === 'vr' || mode === 'xr-vr'
            ? 'vr'
            : null;
}

function pendingMaterializeCommand(handedness) {
    return handedness === 'left'
        ? XR_WRIST_CANONICAL_PENDING_COMMAND.MATERIALIZE_LEFT
        : XR_WRIST_CANONICAL_PENDING_COMMAND.MATERIALIZE_RIGHT;
}

function handednessFromPendingCommand(command) {
    return command === XR_WRIST_CANONICAL_PENDING_COMMAND.MATERIALIZE_LEFT
        ? 'left'
        : command === XR_WRIST_CANONICAL_PENDING_COMMAND.MATERIALIZE_RIGHT
            ? 'right'
            : null;
}

function clamp01(value) {
    return THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
}

// PASS69.519 — presentation-only restoration of the actual PASS69.496.2
// canonical JAM OS wrist controller. This class deliberately does NOT sample
// WebXR, resolve wrist pose, own summon gestures, or own XR session switching.
// Those responsibilities remain with the current surface-proxy/ownership and
// application session authorities.
export class XRWristCanonical4962Presentation {
    constructor({ onModeSelected = null, getCurrentMode = null } = {}) {
        this.onModeSelected = typeof onModeSelected === 'function' ? onModeSelected : null;
        this.getCurrentMode = typeof getCurrentMode === 'function' ? getCurrentMode : () => null;
        this.root = new THREE.Group();
        this.root.name = 'XRWristCanonical4962PresentationRoot';
        this.root.visible = false;
        this.root.userData = {
            ...(this.root.userData ?? {}),
            jamosXRWristCanonical4962Presentation: true,
            jamosXRInputPresentation: true,
            jamosXRSpatialAtmosphereExempt: true,
        };

        this.geometryAuthority = new XRWristGeometryAuthority();
        this.generatedGlassMaterial = createXRWristGeneratedGlassMaterial();
        this.presenter = new XRWristPresenter();
        this.skin = new XRWristMaterializationSkin({
            geometryAuthority: this.geometryAuthority,
            material: this.generatedGlassMaterial,
        });
        this.controls = new XRWristGeneratedControlLayer({
            geometryAuthority: this.geometryAuthority,
            material: this.generatedGlassMaterial,
        });
        this.events = new XRWristEventChannel();
        this.buttons = new XRWristButtonVisuals({
            mount: this.controls.getButtonMount('east'),
            geometryAuthority: this.geometryAuthority,
            eventChannel: this.events,
        });
        this.machine = new XRWristPresentationMachine();
        this.root.add(this.presenter.root, this.skin.root, this.controls.root);

        this.readyState = XR_WRIST_CANONICAL_READY_STATE.UNPREPARED;
        this.pendingCommand = XR_WRIST_CANONICAL_PENDING_COMMAND.NONE;
        this.preparePromise = null;
        this.prepareRevision = 0;
        this.lastAppliedPresentationPhase = null;
        this.currentMode = null;
        this.boundHandedness = null;

        this.unsubscribeEvents = this.events.subscribe((event) => {
            if (event?.type !== XR_WRIST_EVENT.MODE_SELECTED)
                return;
            this.onModeSelected?.(event);
        });
        this.unsubscribeMachine = this.machine.subscribe((current, previous) => {
            this.events.emit({
                type: XR_WRIST_EVENT.PHASE_CHANGED,
                previousPhase: previous?.phase ?? null,
                phase: current.phase,
                handedness: current.handedness,
                reason: current.reason,
            });
            if (current.phase === XR_WRIST_PHASE.PRESENTED || current.phase === XR_WRIST_PHASE.DORMANT) {
                this.events.emit({
                    type: XR_WRIST_EVENT.READY_CHANGED,
                    ready: current.phase === XR_WRIST_PHASE.PRESENTED,
                    handedness: current.handedness,
                });
            }
        });
        this.applyPresentation(this.machine.getSnapshot(0));
    }

    prepare() {
        if (this.readyState === XR_WRIST_CANONICAL_READY_STATE.READY)
            return Promise.resolve(true);
        if (this.readyState === XR_WRIST_CANONICAL_READY_STATE.DISPOSED)
            return Promise.resolve(false);
        if (this.preparePromise)
            return this.preparePromise;

        const revision = ++this.prepareRevision;
        this.readyState = XR_WRIST_CANONICAL_READY_STATE.PREPARING;
        const snapshot = this.geometryAuthority.getSnapshot();
        this.preparePromise = Promise.all([
            this.presenter.prepare(snapshot),
            this.buttons.prepare(),
        ]).then(([presenterInstance, buttonsReady]) => {
            if (revision !== this.prepareRevision || this.readyState === XR_WRIST_CANONICAL_READY_STATE.DISPOSED)
                return false;
            const ready = !!presenterInstance && buttonsReady === true;
            this.readyState = ready
                ? XR_WRIST_CANONICAL_READY_STATE.READY
                : XR_WRIST_CANONICAL_READY_STATE.FAILED;
            if (!ready)
                return false;
            this.syncCurrentMode();
            const pendingHand = handednessFromPendingCommand(this.pendingCommand);
            this.pendingCommand = XR_WRIST_CANONICAL_PENDING_COMMAND.NONE;
            if (pendingHand)
                this.machine.requestMaterialize(pendingHand, performance.now(), 'prepared-pending-materialize');
            return true;
        }).catch(() => {
            if (revision === this.prepareRevision && this.readyState !== XR_WRIST_CANONICAL_READY_STATE.DISPOSED)
                this.readyState = XR_WRIST_CANONICAL_READY_STATE.FAILED;
            return false;
        }).finally(() => {
            if (revision === this.prepareRevision)
                this.preparePromise = null;
        });
        return this.preparePromise;
    }

    setBoundHandedness(handedness) {
        this.boundHandedness = handedness === 'left' ? 'left' : handedness === 'right' ? 'right' : null;
        this.root.userData.jamosXRWristBoundHandedness = this.boundHandedness;
        this.buttons.setBoundHandedness?.(this.boundHandedness);
    }

    setHostAvailable(available) {
        this.buttons.setHostAvailable?.(available === true);
    }

    syncCurrentMode() {
        const next = normalizeMode(this.getCurrentMode?.());
        if (next === this.currentMode)
            return this.currentMode;
        this.currentMode = next;
        this.buttons.setCurrentMode(next);
        this.root.userData.jamosXRWristCurrentImmersiveMode = next;
        return next;
    }

    requestMaterialize(handedness, nowMs = performance.now()) {
        const hand = handedness === 'left' ? 'left' : 'right';
        this.setBoundHandedness(hand);
        if (this.readyState !== XR_WRIST_CANONICAL_READY_STATE.READY) {
            this.pendingCommand = pendingMaterializeCommand(hand);
            void this.prepare();
            return true;
        }
        this.syncCurrentMode();
        return this.machine.requestMaterialize(hand, nowMs, 'canonical-4962-materialize-request');
    }

    requestDismiss(nowMs = performance.now()) {
        this.pendingCommand = XR_WRIST_CANONICAL_PENDING_COMMAND.NONE;
        return this.machine.requestDismiss(nowMs, 'canonical-4962-dismiss-request');
    }

    update(nowMs = performance.now()) {
        const now = Number(nowMs) || performance.now();
        this.syncCurrentMode();
        if (this.machine.hasActiveTransition())
            this.machine.advance(now);
        const current = this.machine.getSnapshot(now);
        if (current.transitionActive || current.phase !== this.lastAppliedPresentationPhase) {
            this.applyPresentation(current);
            this.lastAppliedPresentationPhase = current.phase;
        }
        this.buttons.update(now);
        this.root.visible = current.phase !== XR_WRIST_PHASE.DORMANT;
        return current;
    }

    applyPresentation(state) {
        const p = clamp01(state?.progress);
        switch (state?.phase) {
            case XR_WRIST_PHASE.DORMANT:
                this.buttons.setAvailability('locked');
                this.presenter.relinquishPresentation();
                this.skin.setVisible(false);
                this.skin.setProgress(0);
                this.controls.setVisible(false);
                this.controls.setProgress(0);
                this.buttons.setVisible(false);
                this.buttons.setBootStage('dormant', 0);
                break;
            case XR_WRIST_PHASE.RING_MATERIALIZING:
                this.buttons.setAvailability('locked');
                this.presenter.relinquishPresentation();
                this.skin.setVisible(true);
                this.skin.setProgress(p);
                this.controls.setVisible(false);
                this.buttons.setVisible(false);
                this.buttons.setBootStage('dormant', 0);
                break;
            case XR_WRIST_PHASE.RING_SETTLING:
                this.buttons.setAvailability('locked');
                this.skin.setVisible(true);
                this.skin.setProgress(1);
                this.presenter.setPresentationAlpha(p);
                this.controls.setVisible(false);
                this.buttons.setVisible(false);
                this.buttons.setBootStage('dormant', 0);
                break;
            case XR_WRIST_PHASE.CONTROLS_MATERIALIZING:
                this.buttons.setAvailability('locked');
                this.presenter.acquirePresentation();
                this.skin.setVisible(false);
                this.controls.setVisible(true);
                this.controls.setProgress(p);
                this.buttons.setVisible(false);
                this.buttons.setBootStage('dormant', 0);
                break;
            case XR_WRIST_PHASE.INTERFILLS_BOOTING:
                this.buttons.setAvailability('locked');
                this.presenter.acquirePresentation();
                this.skin.setVisible(false);
                this.controls.setVisible(true);
                this.controls.setProgress(1);
                this.buttons.setVisible(true);
                this.buttons.setBootStage('interfill', p);
                break;
            case XR_WRIST_PHASE.BORDERS_WRITING:
                this.buttons.setAvailability('locked');
                this.presenter.acquirePresentation();
                this.skin.setVisible(false);
                this.controls.setVisible(true);
                this.controls.setProgress(1);
                this.buttons.setVisible(true);
                this.buttons.setBootStage('border', p);
                break;
            case XR_WRIST_PHASE.PRESENTED:
                this.presenter.acquirePresentation();
                this.skin.setVisible(false);
                this.controls.setVisible(true);
                this.controls.setProgress(1);
                this.buttons.setVisible(true);
                this.buttons.setBootStage('ready', 1);
                this.buttons.setAvailability('ready');
                break;
            case XR_WRIST_PHASE.CONTROLS_DEMATERIALIZING:
                this.buttons.setAvailability('locked');
                this.presenter.acquirePresentation();
                this.skin.setVisible(false);
                this.controls.setVisible(true);
                this.controls.setProgress(1 - p);
                this.buttons.setVisible(true);
                this.buttons.setDismissProgress(p);
                break;
            case XR_WRIST_PHASE.RING_DEMATERIALIZING:
                this.buttons.setAvailability('locked');
                this.presenter.setPresentationAlpha(Math.max(0, 1 - p * 2));
                this.controls.setVisible(false);
                this.buttons.setVisible(false);
                this.buttons.setBootStage('dormant', 0);
                this.skin.setVisible(true);
                this.skin.setProgress(1 - p);
                break;
        }
    }

    reset(nowMs = performance.now(), reason = 'reset') {
        this.pendingCommand = XR_WRIST_CANONICAL_PENDING_COMMAND.NONE;
        this.machine.reset(nowMs, reason);
        this.lastAppliedPresentationPhase = null;
        this.applyPresentation(this.machine.getSnapshot(nowMs));
        this.root.visible = false;
        return this.machine.getSnapshot(nowMs);
    }

    isDormant() {
        return this.machine.getSnapshot().phase === XR_WRIST_PHASE.DORMANT;
    }

    isPresented() {
        return this.machine.getSnapshot().phase === XR_WRIST_PHASE.PRESENTED;
    }

    getPhase() {
        return this.machine.getSnapshot().phase;
    }

    getDiagnostics() {
        return Object.freeze({
            readyState: this.readyState,
            pendingCommand: this.pendingCommand,
            boundHandedness: this.boundHandedness,
            currentMode: this.currentMode,
            phase: this.getPhase(),
            buttons: this.buttons.getDebugSnapshot?.() ?? null,
            canonicalSource: 'PASS69.496.2',
            functionalSurfaceModalities: Object.freeze(['controller', 'hand']),
            functionalSurfaceInteractionTypes: Object.freeze(['ray-hover', 'trigger-press', 'direct-poke']),
            oldPoseResolverRestored: false,
            oldSummonGestureRestored: false,
        });
    }

    dispose() {
        ++this.prepareRevision;
        this.readyState = XR_WRIST_CANONICAL_READY_STATE.DISPOSED;
        this.pendingCommand = XR_WRIST_CANONICAL_PENDING_COMMAND.NONE;
        this.unsubscribeEvents?.();
        this.unsubscribeEvents = null;
        this.unsubscribeMachine?.();
        this.unsubscribeMachine = null;
        this.buttons.dispose();
        this.controls.dispose();
        this.skin.dispose();
        this.presenter.dispose();
        this.generatedGlassMaterial.dispose();
        this.root.removeFromParent();
    }
}
