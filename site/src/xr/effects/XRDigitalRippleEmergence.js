import * as THREE from 'three';
import { sharedJamOSXRAssetRegistry } from '../assets/JamOSXRAssetRegistry.js';
import { sharedXRAuthoredMeshCounterpartRegistry } from '../assets/XRAuthoredMeshCounterpartRegistry.js';
import { enforceXRFrontStageDepthTestInvariant } from '../surfaces/XRFrontStagePanelAuthority.js';
import { XRFiniteEventKeyframeScheduler } from '../transitions/XRFiniteEventKeyframeScheduler.js';
const ASSET_ID = 'xr-system-overview-digital-ripple-grid';
const COUNTERPART_ID = 'system-overview-digital-ripple-grid';
const AUTHORED_GRID_ROOT = 'Circle ripple wire grid';
const TIME_WRAP_SECONDS = 4096;
const NO_EFFECTS = Object.freeze([]);
const NOOP = () => undefined;
const TRANSITION_PROGRESS = Object.freeze([0, 0.08, 0.18, 0.31, 0.46, 0.62, 0.77, 0.90, 1]);
const VISIBILITY_BY_MODE = Object.freeze({ shown: true, hidden: false });
const assignVisibility = (target, mode) => {
    Object.assign(target ?? {}, { visible: VISIBILITY_BY_MODE[mode] });
};
class EventChannel {
    listeners = new Set();
    subscribe(listener) {
        this.listeners.add(listener);
        return Object.freeze({ unsubscribe: () => { void this.listeners.delete(listener); } });
    }
    publish(event) {
        this.listeners.forEach((listener) => listener(event));
    }
    clear() {
        this.listeners.clear();
    }
}
const DEFAULT_MOTION = Object.freeze({
    amplitude: 0.065,
    spatialFrequency: 18,
    temporalFrequency: 1.05,
    secondaryMix: 0.22,
    secondaryRate: 0.38,
});
const DEFAULT_PALETTE = Object.freeze({
    color: 0x40efff,
    baseIntensity: 0.92,
    crestIntensity: 1.42,
    opacity: 0.78,
});
const DEFAULT_SPHERE = Object.freeze({
    radius: 0.16,
    startHeight: 1.1,
    gravity: -3.5,
    restitution: 0.72,
});
const DEFAULT_TRANSFORM = Object.freeze({
    position: Object.freeze([0, 0, 0]),
    rotation: Object.freeze([0, 0, 0]),
    scale: 1,
});
const VERTEX_SHADER = /* glsl */ `
precision highp float;
attribute vec4 color;
uniform float uTime;
uniform vec2 uEllipseRadii;
uniform float uAmplitude;
uniform float uSpatialFrequency;
uniform float uTemporalFrequency;
uniform float uSecondaryMix;
uniform float uSecondaryRate;
uniform float uEmergence;
varying vec4 vVertexColor;
varying float vCrest;
varying float vEdge;
void main() {
  vec2 ellipse = position.xy / uEllipseRadii;
  float radial = length(ellipse);
  float edge = 1.0 - smoothstep(1.0, 1.16, radial);
  float primaryPhase = radial * uSpatialFrequency - uTime * uTemporalFrequency;
  float secondaryPhase = radial * uSpatialFrequency * 1.618 + uTime * uTemporalFrequency * uSecondaryRate;
  float primary = sin(primaryPhase);
  float secondary = sin(secondaryPhase) * uSecondaryMix;
  vec3 transformed = position;
  transformed.z += (primary + secondary) * uAmplitude * edge * uEmergence;
  vVertexColor = color;
  vCrest = 0.5 + 0.5 * primary;
  vEdge = edge;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
}
`;
const FRAGMENT_SHADER = /* glsl */ `
precision highp float;
uniform vec3 uColor;
uniform float uBaseIntensity;
uniform float uCrestIntensity;
uniform float uOpacity;
uniform float uEmergence;
varying vec4 vVertexColor;
varying float vCrest;
varying float vEdge;
void main() {
  float crest = pow(vCrest, 3.0);
  float intensity = uBaseIntensity + crest * uCrestIntensity;
  vec3 authoredTint = mix(vec3(1.0), vVertexColor.rgb, 0.32);
  vec3 radiance = uColor * authoredTint * intensity * mix(0.82, 1.0, vEdge);
  gl_FragColor = vec4(radiance, uOpacity * uEmergence * max(0.24, vVertexColor.a));
}
`;
const transition = (next, effects = NO_EFFECTS, notification = 'emit') => Object.freeze({ next, effects, notification });
const TRANSITIONS = Object.freeze({
    dormant: Object.freeze({ request: transition('loading', ['load-asset']), hide: transition('dormant', NO_EFFECTS, 'silent'), dispose: transition('disposed', ['dispose']) }),
    loading: Object.freeze({ 'asset-ready': transition('emerging', ['mount-asset', 'begin-emergence']), 'asset-failed': transition('failed', ['record-fault']), hide: transition('loading-hidden', ['hide']), dispose: transition('disposed', ['dispose']) }),
    'loading-hidden': Object.freeze({ request: transition('loading'), 'asset-ready': transition('ready-hidden', ['mount-asset', 'hide']), 'asset-failed': transition('failed', ['record-fault']), hide: transition('loading-hidden', NO_EFFECTS, 'silent'), dispose: transition('disposed', ['dispose']) }),
    emerging: Object.freeze({ 'emergence-step': transition('emerging', ['apply-emergence-step'], 'silent'), 'emergence-complete': transition('rippling', ['activate-ripple']), retire: transition('retiring', ['begin-retirement']), request: transition('emerging', NO_EFFECTS, 'silent'), hide: transition('ready-hidden', ['hide']), dispose: transition('disposed', ['dispose']) }),
    rippling: Object.freeze({ frame: transition('rippling', ['advance-ripple'], 'silent'), retire: transition('retiring', ['begin-retirement']), request: transition('rippling', NO_EFFECTS, 'silent'), hide: transition('ready-hidden', ['hide']), dispose: transition('disposed', ['dispose']) }),
    retiring: Object.freeze({ 'retirement-step': transition('retiring', ['apply-retirement-step'], 'silent'), 'retirement-complete': transition('ready-hidden', ['complete-retirement']), request: transition('emerging', ['begin-emergence']), hide: transition('ready-hidden', ['hide']), dispose: transition('disposed', ['dispose']) }),
    'ready-hidden': Object.freeze({ request: transition('emerging', ['begin-emergence']), retire: transition('ready-hidden', NO_EFFECTS, 'silent'), hide: transition('ready-hidden', NO_EFFECTS, 'silent'), dispose: transition('disposed', ['dispose']) }),
    failed: Object.freeze({ request: transition('loading', ['load-asset']), hide: transition('failed', NO_EFFECTS, 'silent'), dispose: transition('disposed', ['dispose']) }),
    disposed: Object.freeze({ 'asset-ready': transition('disposed', ['release-orphan'], 'silent'), hide: transition('disposed', NO_EFFECTS, 'silent'), retire: transition('disposed', NO_EFFECTS, 'silent'), dispose: transition('disposed', NO_EFFECTS, 'silent') }),
});
function easeOutCubic(value) {
    const t = THREE.MathUtils.clamp(value, 0, 1);
    return 1 - Math.pow(1 - t, 3);
}
function requireValue(value, message) {
    return value ?? (() => { throw new Error(message); })();
}
function runtimeSeconds() {
    return (typeof performance === 'undefined' ? Date.now() : performance.now()) * 0.001;
}
export class XRDigitalRippleEmergence {
    root = new THREE.Group();
    emergenceRoot = new THREE.Group();
    mode;
    emergenceDurationSeconds;
    emergenceOffsetZ;
    motion;
    palette;
    sphereProfile;
    onFrameActivityChange;
    events = new EventChannel();
    timers = new XRFiniteEventKeyframeScheduler();
    uniforms;
    material;
    sphereModeInstallers;
    sphereFrameHandlers;
    phase = 'dormant';
    frameActivity = 'idle';
    instance = null;
    sphere = null;
    sphereVelocity = 0;
    transitionProgress = 0;
    retirementStartProgress = 1;
    rippleEpochSeconds = 0;
    lastReason = 'constructed-dormant';
    constructor(options) {
        this.mode = options.mode;
        this.emergenceDurationSeconds = Math.max(0.08, options.emergenceDurationSeconds ?? 0.72);
        this.emergenceOffsetZ = Math.min(-0.05, options.emergenceOffsetZ ?? -0.44);
        this.motion = Object.freeze({ ...DEFAULT_MOTION, ...options.motion });
        this.palette = Object.freeze({ ...DEFAULT_PALETTE, ...options.palette });
        this.sphereProfile = Object.freeze({ ...DEFAULT_SPHERE, ...options.sphere });
        this.onFrameActivityChange = options.onFrameActivityChange ?? NOOP;
        this.root.name = 'XRDigitalRippleEmergenceRoot';
        this.emergenceRoot.name = 'XRDigitalRippleEmergenceMotionRoot';
        this.root.visible = false;
        this.root.userData.jamosXRSemanticRole = 'system-overview-digital-ripple';
        this.root.userData.jamosXRVisualOwner = 'XRDigitalRippleEmergence';
        this.root.userData.jamosXRLogicOwner = 'XRDigitalRippleEmergence';
        this.root.userData.jamosXRAssetId = ASSET_ID;
        this.root.userData.jamosXRSphereMode = this.mode;
        this.root.add(this.emergenceRoot);
        options.parent.add(this.root);
        const transform = Object.freeze({ ...DEFAULT_TRANSFORM, ...options.transform });
        this.root.position.fromArray(transform.position);
        this.root.rotation.set(transform.rotation[0], transform.rotation[1], transform.rotation[2], 'XYZ');
        this.root.scale.setScalar(transform.scale);
        this.uniforms = {
            uTime: { value: 0 },
            uEllipseRadii: { value: new THREE.Vector2(4.0, 2.261) },
            uAmplitude: { value: this.motion.amplitude },
            uSpatialFrequency: { value: this.motion.spatialFrequency },
            uTemporalFrequency: { value: this.motion.temporalFrequency },
            uSecondaryMix: { value: this.motion.secondaryMix },
            uSecondaryRate: { value: this.motion.secondaryRate },
            uColor: { value: new THREE.Color(this.palette.color) },
            uBaseIntensity: { value: this.palette.baseIntensity },
            uCrestIntensity: { value: this.palette.crestIntensity },
            uOpacity: { value: this.palette.opacity },
            uEmergence: { value: 0 },
        };
        this.material = new THREE.ShaderMaterial({
            name: 'XRDigitalRippleGridMaterial',
            uniforms: this.uniforms,
            vertexShader: VERTEX_SHADER,
            fragmentShader: FRAGMENT_SHADER,
            side: THREE.DoubleSide,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            vertexColors: true,
        });
        this.sphereModeInstallers = Object.freeze({
            'sphere-independent': NOOP,
            'sphere-required': (gridRoot) => this.installInvisibleSphere(gridRoot),
        });
        this.sphereFrameHandlers = Object.freeze({
            'sphere-independent': NOOP,
            'sphere-required': (sample) => this.advanceInvisibleSphere(sample),
        });
    }
    requestStart() {
        this.dispatch({ type: 'request' });
    }
    requestRetire(reason = 'host-requested-reverse-emergence') {
        this.dispatch({ type: 'retire', reason });
    }
    publishFrame(sample) {
        this.dispatch({ type: 'frame', sample });
    }
    suspendForHostLifecycle(reason = 'host-hidden') {
        this.dispatch({ type: 'hide', reason });
    }
    subscribe(listener) {
        return this.events.subscribe(listener);
    }
    snapshot() {
        return Object.freeze({ state: this.stateLabel(), mode: this.mode, frameActivity: this.frameActivity, root: this.root, instance: this.instance, sphere: this.sphere });
    }
    getDiagnostics() {
        return Object.freeze({
            assetId: ASSET_ID,
            state: this.stateLabel(),
            mode: this.mode,
            frameActivity: this.frameActivity,
            instanceReady: this.instance !== null,
            sphereReady: this.sphere !== null,
            emergenceDurationSeconds: this.emergenceDurationSeconds,
            transitionProgress: this.transitionProgress,
            rippleTime: this.uniforms.uTime.value,
            scheduledTransitionEvents: this.timers.getScheduledCount(),
            lastReason: this.lastReason,
            emergencePolicy: 'finite-timeout-events-no-xr-frame-work',
            tranquilRipplePolicy: 'one-host-time-uniform-event-only-while-presented',
        });
    }
    dispose() {
        this.dispatch({ type: 'dispose' });
    }
    effectHandlers = Object.freeze({
        'load-asset': () => {
            void sharedJamOSXRAssetRegistry.ensure(ASSET_ID)
                .then((prototype) => requireValue(prototype, `[XRDigitalRippleEmergence] ${ASSET_ID} failed to load.`))
                .then(() => requireValue(sharedJamOSXRAssetRegistry.createInstance(ASSET_ID, { name: 'XRDigitalRippleGridInstance' }), `[XRDigitalRippleEmergence] ${ASSET_ID} failed to instantiate.`))
                .then((instance) => this.dispatch({ type: 'asset-ready', instance }))
                .catch((error) => this.dispatch({ type: 'asset-failed', error }));
        },
        'mount-asset': (event) => {
            const instance = event.instance;
            this.instance = instance;
            this.emergenceRoot.add(instance);
            const gridRoot = requireValue(instance.getObjectByName(AUTHORED_GRID_ROOT), `[XRDigitalRippleEmergence] Missing authored root "${AUTHORED_GRID_ROOT}".`);
            instance.traverse((node) => {
                const mesh = node;
                const visitors = Object.freeze({
                    Mesh: () => { mesh.material = this.material; mesh.castShadow = false; mesh.receiveShadow = false; },
                    SkinnedMesh: () => { mesh.material = this.material; mesh.castShadow = false; mesh.receiveShadow = false; },
                    InstancedMesh: () => { mesh.material = this.material; mesh.castShadow = false; mesh.receiveShadow = false; },
                });
                (visitors[node.type] ?? NOOP)();
            });
            this.sphereModeInstallers[this.mode](gridRoot);
            instance.visible = true;
            enforceXRFrontStageDepthTestInvariant(instance, 'xr-system-overview-flat-panel', 'digital-ripple-instance-mounted');
            sharedXRAuthoredMeshCounterpartRegistry.bindRoot(COUNTERPART_ID, this.root, 'authored');
            sharedXRAuthoredMeshCounterpartRegistry.setVisible(COUNTERPART_ID, false, 'digital-ripple-mounted-hidden');
            this.events.publish({ type: 'asset-ready', root: this.root });
        },
        'begin-emergence': () => {
            this.timers.cancel();
            this.transitionProgress = 0;
            this.rippleEpochSeconds = runtimeSeconds();
            this.emergenceRoot.position.set(0, 0, this.emergenceOffsetZ);
            this.emergenceRoot.scale.setScalar(0.82);
            this.uniforms.uEmergence.value = 0;
            this.uniforms.uTime.value = 0;
            this.root.visible = true;
            assignVisibility(this.instance, 'shown');
            this.resetInvisibleSphere();
            this.setFrameActivity('idle', 'xr-digital-ripple-emergence-event-sequence');
            sharedJamOSXRAssetRegistry.setDormancy(this.instance, 'animating', 'xr-digital-ripple-emergence-start');
            sharedXRAuthoredMeshCounterpartRegistry.setVisible(COUNTERPART_ID, true, 'xr-digital-ripple-emergence-start');
            this.lastReason = 'xr-digital-ripple-emergence-started';
            this.events.publish({ type: 'emergence-started', root: this.root });
            TRANSITION_PROGRESS.forEach((progress) => this.timers.scheduleEvent(progress * this.emergenceDurationSeconds * 1000, () => this.dispatch({ type: 'emergence-step', progress })));
            this.timers.scheduleEvent(this.emergenceDurationSeconds * 1000 + 1, () => this.dispatch({ type: 'emergence-complete' }));
        },
        'apply-emergence-step': (event) => {
            const progress = THREE.MathUtils.clamp(event.progress, 0, 1);
            const eased = easeOutCubic(progress);
            this.transitionProgress = progress;
            this.emergenceRoot.position.z = THREE.MathUtils.lerp(this.emergenceOffsetZ, 0, eased);
            this.emergenceRoot.scale.setScalar(THREE.MathUtils.lerp(0.82, 1, eased));
            this.uniforms.uEmergence.value = THREE.MathUtils.smoothstep(progress, 0.04, 0.78);
        },
        'activate-ripple': () => {
            this.timers.cancel();
            this.transitionProgress = 1;
            this.rippleEpochSeconds = runtimeSeconds();
            this.emergenceRoot.position.set(0, 0, 0);
            this.emergenceRoot.scale.setScalar(1);
            this.uniforms.uEmergence.value = 1;
            sharedJamOSXRAssetRegistry.setDormancy(this.instance, 'visible-active', 'xr-digital-ripple-tranquil-continuous');
            this.setFrameActivity('continuous', 'xr-digital-ripple-tranquil-continuous');
            this.lastReason = 'xr-digital-ripple-tranquil-continuous';
            this.events.publish({ type: 'rippling-started', root: this.root });
        },
        'advance-ripple': (event) => {
            const sample = event.sample;
            this.uniforms.uTime.value = (sample.timeSeconds - this.rippleEpochSeconds + TIME_WRAP_SECONDS) % TIME_WRAP_SECONDS;
            this.sphereFrameHandlers[this.mode](sample);
        },
        'begin-retirement': (event) => {
            const reason = event.reason;
            this.timers.cancel();
            this.retirementStartProgress = this.transitionProgress;
            this.setFrameActivity('idle', `${reason}:ripple-time-unsubscribed-before-reverse`);
            this.lastReason = reason;
            sharedJamOSXRAssetRegistry.setDormancy(this.instance, 'animating', reason);
            this.events.publish({ type: 'retirement-started', root: this.root, reason });
            TRANSITION_PROGRESS.forEach((progress) => this.timers.scheduleEvent(progress * this.emergenceDurationSeconds * 1000, () => this.dispatch({ type: 'retirement-step', progress, reason })));
            this.timers.scheduleEvent(this.emergenceDurationSeconds * 1000 + 1, () => this.dispatch({ type: 'retirement-complete', reason }));
        },
        'apply-retirement-step': (event) => {
            const progress = THREE.MathUtils.clamp(event.progress, 0, 1);
            const openProgress = this.retirementStartProgress * (1 - progress);
            const eased = easeOutCubic(openProgress);
            this.transitionProgress = openProgress;
            this.emergenceRoot.position.z = THREE.MathUtils.lerp(this.emergenceOffsetZ, 0, eased);
            this.emergenceRoot.scale.setScalar(THREE.MathUtils.lerp(0.82, 1, eased));
            this.uniforms.uEmergence.value = THREE.MathUtils.smoothstep(openProgress, 0.04, 0.78);
        },
        'complete-retirement': (event) => {
            const reason = event.reason;
            this.timers.cancel();
            this.transitionProgress = 0;
            this.root.visible = false;
            assignVisibility(this.instance, 'hidden');
            this.emergenceRoot.position.set(0, 0, this.emergenceOffsetZ);
            this.emergenceRoot.scale.setScalar(0.82);
            this.uniforms.uEmergence.value = 0;
            this.resetInvisibleSphere();
            sharedJamOSXRAssetRegistry.setDormancy(this.instance, this.instance ? 'loaded-hidden' : 'unloaded', reason);
            sharedXRAuthoredMeshCounterpartRegistry.setVisible(COUNTERPART_ID, false, reason);
            this.setFrameActivity('idle', reason);
            this.lastReason = reason;
            this.events.publish({ type: 'retired', root: this.root, reason });
        },
        hide: (event) => {
            const reason = event.reason;
            this.timers.cancel();
            this.transitionProgress = 0;
            this.root.visible = false;
            assignVisibility(this.instance, 'hidden');
            this.emergenceRoot.position.set(0, 0, this.emergenceOffsetZ);
            this.emergenceRoot.scale.setScalar(0.82);
            this.uniforms.uEmergence.value = 0;
            this.resetInvisibleSphere();
            sharedJamOSXRAssetRegistry.setDormancy(this.instance, this.instance ? 'loaded-hidden' : 'unloaded', reason);
            sharedXRAuthoredMeshCounterpartRegistry.setVisible(COUNTERPART_ID, false, reason);
            this.setFrameActivity('idle', reason);
            this.lastReason = reason;
        },
        'record-fault': (event) => {
            const error = event.error;
            this.timers.cancel();
            this.setFrameActivity('idle', 'xr-digital-ripple-failed');
            this.lastReason = 'xr-digital-ripple-asset-failed';
            this.events.publish({ type: 'fault', error });
        },
        'release-current': () => {
            this.timers.cancel();
            sharedXRAuthoredMeshCounterpartRegistry.setVisible(COUNTERPART_ID, false, 'xr-digital-ripple-mount-failed');
            sharedXRAuthoredMeshCounterpartRegistry.bindRoot(COUNTERPART_ID, null, 'none');
            sharedJamOSXRAssetRegistry.releaseInstance(this.instance);
            this.instance?.removeFromParent();
            this.sphere?.geometry.dispose();
            this.sphere?.material?.dispose();
            this.instance = null;
            this.sphere = null;
            this.root.visible = false;
        },
        'release-orphan': (event) => {
            sharedJamOSXRAssetRegistry.releaseInstance(event.instance);
        },
        dispose: () => {
            this.timers.cancel();
            this.setFrameActivity('idle', 'xr-digital-ripple-disposed');
            sharedXRAuthoredMeshCounterpartRegistry.setVisible(COUNTERPART_ID, false, 'xr-digital-ripple-disposed');
            sharedXRAuthoredMeshCounterpartRegistry.bindRoot(COUNTERPART_ID, null, 'none');
            sharedJamOSXRAssetRegistry.releaseInstance(this.instance);
            this.instance?.removeFromParent();
            this.root.removeFromParent();
            this.sphere?.geometry.dispose();
            this.sphere?.material?.dispose();
            this.material.dispose();
            this.instance = null;
            this.sphere = null;
            this.events.publish({ type: 'disposed' });
            this.events.clear();
            this.lastReason = 'disposed';
        },
    });
    dispatch(event) {
        const previousPhase = this.phase;
        const selected = TRANSITIONS[previousPhase][event.type] ?? transition(previousPhase, NO_EFFECTS, 'silent');
        const previous = `${previousPhase}:${this.mode}`;
        this.phase = selected.next;
        const current = this.stateLabel();
        const notifications = Object.freeze({
            emit: () => this.events.publish({ type: 'state-changed', previous, current, command: event.type }),
            silent: NOOP,
        });
        notifications[selected.notification]();
        selected.effects.forEach((effect) => this.effectHandlers[effect](event));
    }
    stateLabel() {
        return `${this.phase}:${this.mode}`;
    }
    setFrameActivity(activity, reason) {
        this.frameActivity = activity;
        this.onFrameActivityChange(activity, reason);
    }
    installInvisibleSphere(gridRoot) {
        const sphereMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
        const sphere = new THREE.Mesh(new THREE.SphereGeometry(this.sphereProfile.radius, 20, 12), sphereMaterial);
        sphere.name = 'XRDigitalRippleInvisiblePhysicsSphere';
        sphere.userData.jamosXRSemanticRole = 'digital-ripple-invisible-physics-sphere';
        sphere.userData.jamosXRAlphaInvisiblePhysicsActive = true;
        gridRoot.add(sphere);
        this.sphere = sphere;
        this.resetInvisibleSphere();
    }
    resetInvisibleSphere() {
        this.sphereVelocity = 0;
        this.sphere?.position.set(0, 0, this.sphereProfile.startHeight);
    }
    advanceInvisibleSphere(sample) {
        const sphere = requireValue(this.sphere, '[XRDigitalRippleEmergence] sphere-required mode has no sphere.');
        const dt = THREE.MathUtils.clamp(Number.isFinite(sample.deltaSeconds) ? sample.deltaSeconds : 0, 0, 0.1);
        this.sphereVelocity += this.sphereProfile.gravity * dt;
        const nextZ = sphere.position.z + this.sphereVelocity * dt;
        const contactIndex = Number(nextZ <= this.sphereProfile.radius);
        const actions = [
            () => { sphere.position.z = nextZ; },
            () => {
                sphere.position.z = this.sphereProfile.radius;
                this.sphereVelocity = Math.abs(this.sphereVelocity) * this.sphereProfile.restitution;
                this.events.publish({ type: 'sphere-contact', sphere, localPoint: new THREE.Vector3(sphere.position.x, sphere.position.y, 0) });
            },
        ];
        actions[contactIndex]();
        sphere.rotation.x += dt * 1.2;
        sphere.rotation.y += dt * 0.86;
    }
}
export class XRDigitalRippleEmergenceSpawner {
    parent;
    constructor(parent) {
        this.parent = parent;
    }
    spawn(options) {
        return new XRDigitalRippleEmergence({ ...options, parent: this.parent });
    }
    requestSpawn(options) {
        const instance = this.spawn(options);
        instance.requestStart();
        return instance;
    }
}
