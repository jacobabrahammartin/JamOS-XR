import * as THREE from 'three';
import { setXRBakedUIRootOpacity } from '../assets/JamOSXRBakedUILuminanceAuthority.js';
import { XRFiniteEventKeyframeScheduler } from './XRFiniteEventKeyframeScheduler.js';
const NOOP = () => undefined;
const ENTER_PROFILE = Object.freeze([
    Object.freeze({ at: 0.00, depth: 1.00, scale: 0.680, opacity: 0.00, bloom: 0.00, spread: 1.00 }),
    Object.freeze({ at: 0.05, depth: 0.98, scale: 0.694, opacity: 0.01, bloom: 0.12, spread: 1.00 }),
    Object.freeze({ at: 0.11, depth: 0.92, scale: 0.724, opacity: 0.035, bloom: 0.30, spread: 0.96 }),
    Object.freeze({ at: 0.18, depth: 0.82, scale: 0.766, opacity: 0.09, bloom: 0.52, spread: 0.88 }),
    Object.freeze({ at: 0.27, depth: 0.69, scale: 0.818, opacity: 0.18, bloom: 0.72, spread: 0.77 }),
    Object.freeze({ at: 0.37, depth: 0.54, scale: 0.872, opacity: 0.32, bloom: 0.66, spread: 0.63 }),
    Object.freeze({ at: 0.48, depth: 0.39, scale: 0.920, opacity: 0.49, bloom: 0.53, spread: 0.48 }),
    Object.freeze({ at: 0.59, depth: 0.26, scale: 0.957, opacity: 0.66, bloom: 0.39, spread: 0.34 }),
    Object.freeze({ at: 0.70, depth: 0.15, scale: 0.984, opacity: 0.81, bloom: 0.27, spread: 0.23 }),
    Object.freeze({ at: 0.80, depth: 0.07, scale: 1.002, opacity: 0.92, bloom: 0.17, spread: 0.14 }),
    Object.freeze({ at: 0.89, depth: -0.030, scale: 1.018, opacity: 0.985, bloom: 0.10, spread: 0.08 }),
    Object.freeze({ at: 0.95, depth: -0.012, scale: 1.007, opacity: 1.00, bloom: 0.04, spread: 0.03 }),
    Object.freeze({ at: 1.00, depth: 0.00, scale: 1.000, opacity: 1.00, bloom: 0.00, spread: 0.00 }),
]);
const EXIT_PROFILE = Object.freeze([
    Object.freeze({ at: 0.00, depth: 0.00, scale: 1.000, opacity: 1.00, bloom: 0.00, spread: 0.00 }),
    Object.freeze({ at: 0.05, depth: -0.012, scale: 1.007, opacity: 1.00, bloom: 0.04, spread: 0.03 }),
    Object.freeze({ at: 0.11, depth: -0.030, scale: 1.018, opacity: 0.985, bloom: 0.10, spread: 0.08 }),
    Object.freeze({ at: 0.20, depth: 0.07, scale: 1.002, opacity: 0.92, bloom: 0.17, spread: 0.14 }),
    Object.freeze({ at: 0.30, depth: 0.15, scale: 0.984, opacity: 0.81, bloom: 0.27, spread: 0.23 }),
    Object.freeze({ at: 0.41, depth: 0.26, scale: 0.957, opacity: 0.66, bloom: 0.39, spread: 0.34 }),
    Object.freeze({ at: 0.52, depth: 0.39, scale: 0.920, opacity: 0.49, bloom: 0.53, spread: 0.48 }),
    Object.freeze({ at: 0.63, depth: 0.54, scale: 0.872, opacity: 0.32, bloom: 0.66, spread: 0.63 }),
    Object.freeze({ at: 0.73, depth: 0.69, scale: 0.818, opacity: 0.18, bloom: 0.72, spread: 0.77 }),
    Object.freeze({ at: 0.82, depth: 0.82, scale: 0.766, opacity: 0.09, bloom: 0.52, spread: 0.88 }),
    Object.freeze({ at: 0.89, depth: 0.92, scale: 0.724, opacity: 0.035, bloom: 0.30, spread: 0.96 }),
    Object.freeze({ at: 0.95, depth: 0.98, scale: 0.694, opacity: 0.01, bloom: 0.12, spread: 1.00 }),
    Object.freeze({ at: 1.00, depth: 1.00, scale: 0.680, opacity: 0.00, bloom: 0.00, spread: 1.00 }),
]);
class XRSystemOverviewBlurAfterimages {
    source;
    spreadDistance;
    materialA = new THREE.MeshBasicMaterial({
        color: 0x7cecff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        toneMapped: false,
        fog: false,
    });
    materialB = this.materialA.clone();
    ghostA;
    ghostB;
    sourcePosition = new THREE.Vector3();
    sourceScale = new THREE.Vector3();
    spreadAxisA = new THREE.Vector3(1, 0.42, -0.18).normalize();
    spreadAxisB = new THREE.Vector3(-0.76, -0.56, 0.22).normalize();
    constructor(source, spreadDistance) {
        this.source = source;
        this.spreadDistance = spreadDistance;
        this.materialA.name = 'XRSystemOverviewPS2BlurAfterimageA';
        this.materialB.name = 'XRSystemOverviewPS2BlurAfterimageB';
        this.ghostA = this.createGhost('XRSystemOverviewPS2BlurGhostA', this.materialA);
        this.ghostB = this.createGhost('XRSystemOverviewPS2BlurGhostB', this.materialB);
    }
    attach() {
        this.source.parent?.add(this.ghostA, this.ghostB);
    }
    apply(bloom, spread) {
        this.sourcePosition.copy(this.source.position);
        this.sourceScale.copy(this.source.scale);
        const distance = this.spreadDistance * spread;
        this.materialA.opacity = bloom * 0.84;
        this.materialB.opacity = bloom * 0.58;
        this.ghostA.position.copy(this.sourcePosition).addScaledVector(this.spreadAxisA, distance);
        this.ghostB.position.copy(this.sourcePosition).addScaledVector(this.spreadAxisB, distance * 0.82);
        this.ghostA.quaternion.copy(this.source.quaternion);
        this.ghostB.quaternion.copy(this.source.quaternion);
        this.ghostA.scale.copy(this.sourceScale).multiplyScalar(1 + spread * 0.032);
        this.ghostB.scale.copy(this.sourceScale).multiplyScalar(1 - spread * 0.021);
    }
    detach() {
        this.ghostA.removeFromParent();
        this.ghostB.removeFromParent();
        this.materialA.opacity = 0;
        this.materialB.opacity = 0;
    }
    dispose() {
        this.detach();
        this.materialA.dispose();
        this.materialB.dispose();
    }
    createGhost(name, material) {
        const ghost = this.source.clone(true);
        ghost.name = name;
        ghost.renderOrder = 10_250;
        ghost.userData.jamosXRSemanticRole = 'system-overview-transient-depth-blur-afterimage';
        ghost.userData.jamosXRInputActive = false;
        ghost.userData.ignoreXRRaycast = true;
        const meshVisitors = Object.freeze({
            Mesh: (node) => {
                const mesh = node;
                mesh.material = material;
                mesh.renderOrder = 10_250;
                mesh.frustumCulled = false;
            },
            SkinnedMesh: (node) => {
                const mesh = node;
                mesh.material = material;
                mesh.renderOrder = 10_250;
                mesh.frustumCulled = false;
            },
            InstancedMesh: (node) => {
                const mesh = node;
                mesh.material = material;
                mesh.renderOrder = 10_250;
                mesh.frustumCulled = false;
            },
        });
        ghost.traverse((node) => (meshVisitors[node.type] ?? NOOP)(node));
        return ghost;
    }
}
/**
 * Event-only finite panel depth/blur transition.
 *
 * It never subscribes to XR frames and never owns RAF. Nine timeout events are
 * scheduled for entry or exit, then every transient afterimage is detached.
 */
export class XRSystemOverviewPanelDepthBlurTransition {
    options;
    timers = new XRFiniteEventKeyframeScheduler();
    afterimages;
    onEvent;
    depthOffsetMeters;
    enterDurationMs;
    exitDurationMs;
    basePosition = new THREE.Vector3();
    baseScale = new THREE.Vector3();
    phase = 'dormant';
    lastReason = 'constructed-dormant';
    scheduledEventCount = 0;
    completedTransitionCount = 0;
    constructor(options) {
        this.options = options;
        this.depthOffsetMeters = Math.min(-0.18, options.depthOffsetMeters ?? -1.05);
        this.enterDurationMs = Math.max(420, options.enterDurationMs ?? 920);
        this.exitDurationMs = Math.max(360, options.exitDurationMs ?? 780);
        this.onEvent = options.onEvent ?? NOOP;
        this.afterimages = new XRSystemOverviewBlurAfterimages(options.visualRoot, 0.115);
        this.rebase();
    }
    rebase() {
        this.basePosition.copy(this.options.motionRoot.position);
        this.baseScale.copy(this.options.motionRoot.scale);
    }
    requestEnter(reason = 'system-overview-panel-enter') {
        const commands = Object.freeze({
            dormant: () => this.begin({ direction: 'enter', reason, frames: ENTER_PROFILE, durationMs: this.enterDurationMs, complete: () => this.finishEnter(reason) }),
            entering: NOOP,
            presented: () => this.onEvent({ type: 'settled', phase: 'presented', direction: 'enter', reason }),
            exiting: () => this.begin({ direction: 'enter', reason, frames: ENTER_PROFILE, durationMs: this.enterDurationMs, complete: () => this.finishEnter(reason) }),
            disposed: NOOP,
        });
        commands[this.phase]();
    }
    requestExit(reason = 'system-overview-panel-exit') {
        const commands = Object.freeze({
            dormant: () => this.onEvent({ type: 'settled', phase: 'dormant', direction: 'exit', reason }),
            entering: () => this.begin({ direction: 'exit', reason, frames: EXIT_PROFILE, durationMs: this.exitDurationMs, complete: () => this.finishExit(reason) }),
            presented: () => this.begin({ direction: 'exit', reason, frames: EXIT_PROFILE, durationMs: this.exitDurationMs, complete: () => this.finishExit(reason) }),
            exiting: NOOP,
            disposed: NOOP,
        });
        commands[this.phase]();
    }
    snapDormant(reason = 'system-overview-panel-snap-dormant') {
        this.timers.cancel();
        this.afterimages.detach();
        this.applyFrame(EXIT_PROFILE[EXIT_PROFILE.length - 1]);
        this.phase = 'dormant';
        this.lastReason = reason;
    }
    snapPresented(reason = 'system-overview-panel-snap-presented') {
        this.timers.cancel();
        this.afterimages.detach();
        this.applyFrame(ENTER_PROFILE[ENTER_PROFILE.length - 1]);
        this.phase = 'presented';
        this.lastReason = reason;
    }
    getDiagnostics() {
        return Object.freeze({
            phase: this.phase,
            lastReason: this.lastReason,
            depthOffsetMeters: this.depthOffsetMeters,
            enterDurationMs: this.enterDurationMs,
            exitDurationMs: this.exitDurationMs,
            scheduledEventCount: this.scheduledEventCount,
            completedTransitionCount: this.completedTransitionCount,
            updatePolicy: 'finite-timeout-events-only-no-xr-frame-subscription-no-raf-no-idle-work',
            blurPolicy: 'two-temporary-high-separation-additive-afterimages-detached-at-rest',
            visibilityProfile: 'high-contrast-ps2-depth-focus-v2',
            fullPanelOpacityAnimation: 'central-unlit-panel-and-flat-icon-compositions',
        });
    }
    dispose() {
        this.timers.cancel();
        this.afterimages.dispose();
        this.phase = 'disposed';
        this.lastReason = 'disposed';
    }
    begin(transition) {
        this.timers.cancel();
        this.rebase();
        this.afterimages.attach();
        this.phase = transition.direction === 'enter' ? 'entering' : 'exiting';
        this.lastReason = transition.reason;
        this.onEvent({ type: 'phase-changed', phase: this.phase, direction: transition.direction, reason: transition.reason });
        this.applyFrame(transition.frames[0]);
        transition.frames.slice(1).forEach((frame) => {
            this.scheduledEventCount += 1;
            this.timers.scheduleEvent(frame.at * transition.durationMs, () => this.applyFrame(frame));
        });
        this.scheduledEventCount += 1;
        this.timers.scheduleEvent(transition.durationMs + 1, transition.complete);
    }
    applyFrame(frame) {
        this.options.motionRoot.position.copy(this.basePosition);
        this.options.motionRoot.position.z = this.basePosition.z + this.depthOffsetMeters * frame.depth;
        this.options.motionRoot.scale.set(this.baseScale.x * frame.scale, this.baseScale.y * frame.scale, this.baseScale.z * frame.scale);
        setXRBakedUIRootOpacity(this.options.visualRoot, frame.opacity);
        this.afterimages.apply(frame.bloom, frame.spread);
    }
    finishEnter(reason) {
        this.applyFrame(ENTER_PROFILE[ENTER_PROFILE.length - 1]);
        this.afterimages.detach();
        this.phase = 'presented';
        this.lastReason = reason;
        this.completedTransitionCount += 1;
        this.onEvent({ type: 'settled', phase: this.phase, direction: 'enter', reason });
    }
    finishExit(reason) {
        this.applyFrame(EXIT_PROFILE[EXIT_PROFILE.length - 1]);
        this.afterimages.detach();
        this.phase = 'dormant';
        this.lastReason = reason;
        this.completedTransitionCount += 1;
        this.onEvent({ type: 'settled', phase: this.phase, direction: 'exit', reason });
    }
}
