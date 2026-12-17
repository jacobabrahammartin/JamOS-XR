import * as THREE from 'three';
const DEFAULT_TRANSITION_DURATION_MS = 360;
export const XR_MODE_CONTROLS_SPOTLIGHT_SHORT_DESCENT_METERS = 0.07;
export const XR_MODE_CONTROLS_SPOTLIGHT_FORWARD_METERS = 0.12;
export const XR_MODE_CONTROLS_PROJECTS_SPOTLIGHT_FORWARD_METERS = 0.15;
export const XR_MODE_CONTROLS_SPOTLIGHT_FLOOR_TILT_DEGREES = -60.70712918;
export const XR_MODE_CONTROLS_SPOTLIGHT_FLOOR_CLEARANCE_METERS = 0.01;
const SCALE_EVENT_BY_MODE = Object.freeze({
    default: 'spotlight-scale-default',
    maximized: 'spotlight-scale-maximized',
});
const normalizeRouteKey = (value) => String(value || 'home')
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '')
    .replace(/[_\s]+/g, '-');
const isProjectsRouteFamily = (value) => {
    const key = normalizeRouteKey(value);
    return key === 'projects' || key.startsWith('projects/') || key.startsWith('projects-subsection-');
};
const LAYOUT_EVENT_BY_MODE = Object.freeze({
    rail: 'layout-rail-committed',
    grid: 'layout-grid-committed',
});
const POSE_BY_STATE = Object.freeze({
    'rail-default': 'authored-pose',
    'rail-maximized': 'floor-pose',
    'grid-default': 'authored-pose',
    'grid-maximized': 'authored-pose',
});
const TRANSITIONS = Object.freeze({
    'rail-default': Object.freeze({
        'spotlight-scale-default': Object.freeze({ nextState: 'rail-default', command: 'retain-authored-pose' }),
        'spotlight-scale-maximized': Object.freeze({ nextState: 'rail-maximized', command: 'animate-floor-pose' }),
        'layout-rail-committed': Object.freeze({ nextState: 'rail-default', command: 'retain-authored-pose' }),
        'layout-grid-committed': Object.freeze({ nextState: 'grid-default', command: 'retain-authored-pose' }),
    }),
    'rail-maximized': Object.freeze({
        'spotlight-scale-default': Object.freeze({ nextState: 'rail-default', command: 'animate-authored-pose' }),
        'spotlight-scale-maximized': Object.freeze({ nextState: 'rail-maximized', command: 'retain-floor-pose' }),
        'layout-rail-committed': Object.freeze({ nextState: 'rail-maximized', command: 'retain-floor-pose' }),
        'layout-grid-committed': Object.freeze({ nextState: 'grid-maximized', command: 'animate-authored-pose' }),
    }),
    'grid-default': Object.freeze({
        'spotlight-scale-default': Object.freeze({ nextState: 'grid-default', command: 'retain-authored-pose' }),
        'spotlight-scale-maximized': Object.freeze({ nextState: 'grid-maximized', command: 'retain-authored-pose' }),
        'layout-rail-committed': Object.freeze({ nextState: 'rail-default', command: 'retain-authored-pose' }),
        'layout-grid-committed': Object.freeze({ nextState: 'grid-default', command: 'retain-authored-pose' }),
    }),
    'grid-maximized': Object.freeze({
        'spotlight-scale-default': Object.freeze({ nextState: 'grid-default', command: 'retain-authored-pose' }),
        'spotlight-scale-maximized': Object.freeze({ nextState: 'grid-maximized', command: 'retain-authored-pose' }),
        'layout-rail-committed': Object.freeze({ nextState: 'rail-maximized', command: 'animate-floor-pose' }),
        'layout-grid-committed': Object.freeze({ nextState: 'grid-maximized', command: 'retain-authored-pose' }),
    }),
});
const truthKey = (value) => String(Boolean(value));
const finiteNumber = (value, fallback) => Object.freeze({
    false: fallback,
    true: value,
})[truthKey(Number.isFinite(value))];
const clampPositive = (value, fallback) => Math.max(0, finiteNumber(value, fallback));
const easeInOutCubic = (value) => Object.freeze({
    false: 1 - Math.pow(-2 * value + 2, 3) / 2,
    true: 4 * value * value * value,
})[truthKey(value < 0.5)];
const resolveGlobalAnimationFrameSource = () => {
    const request = globalThis.requestAnimationFrame?.bind(globalThis) ?? null;
    const cancel = globalThis.cancelAnimationFrame?.bind(globalThis);
    return Object.freeze({
        false: null,
        true: Object.freeze({
            requestAnimationFrame: request,
            cancelAnimationFrame: cancel,
        }),
    })[truthKey(request)];
};
export class XRModeControlsSpotlightPoseController {
    state = 'rail-default';
    motion = 'settled';
    targetStatus = 'unbound';
    command = 'retain-authored-pose';
    eventType = 'spotlight-scale-default';
    routeKey = 'home';
    sourceRevision = 0;
    revision = 0;
    reason = 'constructed';
    binding = null;
    transitionStartPlacementPosition = new THREE.Vector3();
    transitionStartPivotQuaternion = new THREE.Quaternion();
    transitionDestinationPlacementPosition = new THREE.Vector3();
    transitionDestinationPivotQuaternion = new THREE.Quaternion();
    transitionDurationMs;
    getAnimationFrameSource;
    onPoseChanged;
    onSnapshot;
    commandHandlers;
    targetHandlers;
    transitionGeneration = 0;
    transitionFrame = null;
    transitionFrameSource = null;
    transitionDestinationPose = null;
    gatewayStagePose = 'present';
    constructor(options = {}) {
        this.transitionDurationMs = clampPositive(Number(options.transitionDurationMs ?? DEFAULT_TRANSITION_DURATION_MS), DEFAULT_TRANSITION_DURATION_MS);
        this.getAnimationFrameSource = options.getAnimationFrameSource ?? resolveGlobalAnimationFrameSource;
        this.onPoseChanged = options.onPoseChanged ?? (() => undefined);
        this.onSnapshot = options.onSnapshot ?? (() => undefined);
        this.commandHandlers = Object.freeze({
            'animate-authored-pose': (reason) => this.beginTransition('authored-pose', reason),
            'animate-floor-pose': (reason) => this.beginTransition('floor-pose', reason),
            'retain-authored-pose': (reason) => this.retainPose('authored-pose', reason),
            'retain-floor-pose': (reason) => this.retainPose('floor-pose', reason),
        });
        this.targetHandlers = Object.freeze({
            unbound: () => {
                this.motion = 'settled';
            },
            bound: (pose, reason) => this.beginBoundTransition(pose, reason),
        });
    }
    bindTarget(binding, reason = 'mode-controls-target-bound') {
        this.cancelTransition(`${reason}:replace-target`);
        this.binding = Object.freeze({
            placementRoot: binding.placementRoot,
            pivotRoot: binding.pivotRoot,
            authoredPlacementPosition: binding.authoredPlacementPosition.clone(),
            floorPlacementPosition: binding.floorPlacementPosition.clone(),
            projectsFloorPlacementPosition: (binding.projectsFloorPlacementPosition ?? binding.floorPlacementPosition).clone(),
            gatewayHiddenAuthoredPlacementPosition: binding.gatewayHiddenAuthoredPlacementPosition?.clone?.() ?? binding.authoredPlacementPosition.clone(),
            gatewayHiddenFloorPlacementPosition: binding.gatewayHiddenFloorPlacementPosition?.clone?.() ?? binding.floorPlacementPosition.clone(),
            gatewayHiddenProjectsFloorPlacementPosition: binding.gatewayHiddenProjectsFloorPlacementPosition?.clone?.() ?? binding.projectsFloorPlacementPosition?.clone?.() ?? binding.floorPlacementPosition.clone(),
            authoredPivotQuaternion: binding.authoredPivotQuaternion.clone(),
            floorPivotQuaternion: binding.floorPivotQuaternion.clone(),
            projectsFloorPivotQuaternion: (binding.projectsFloorPivotQuaternion ?? binding.floorPivotQuaternion).clone(),
            shortDescentMeters: clampPositive(binding.shortDescentMeters, XR_MODE_CONTROLS_SPOTLIGHT_SHORT_DESCENT_METERS),
            forwardMeters: clampPositive(binding.forwardMeters, XR_MODE_CONTROLS_SPOTLIGHT_FORWARD_METERS),
            projectsForwardMeters: clampPositive(binding.projectsForwardMeters, XR_MODE_CONTROLS_PROJECTS_SPOTLIGHT_FORWARD_METERS),
            authoredForwardWorld: binding.authoredForwardWorld.clone().normalize(),
            floorTiltDegrees: finiteNumber(binding.floorTiltDegrees, XR_MODE_CONTROLS_SPOTLIGHT_FLOOR_TILT_DEGREES),
            floorWorldY: finiteNumber(binding.floorWorldY, 0),
            floorClearanceMeters: clampPositive(binding.floorClearanceMeters, XR_MODE_CONTROLS_SPOTLIGHT_FLOOR_CLEARANCE_METERS),
            resolvedFloorMinimumWorldY: finiteNumber(binding.resolvedFloorMinimumWorldY, 0),
            requestedDescentMeters: clampPositive(binding.requestedDescentMeters, XR_MODE_CONTROLS_SPOTLIGHT_SHORT_DESCENT_METERS),
            resolvedDescentMeters: clampPositive(binding.resolvedDescentMeters, 0),
            requiredSafetyLiftMeters: clampPositive(binding.requiredSafetyLiftMeters, 0),
            appliedSafetyLiftMeters: clampPositive(binding.appliedSafetyLiftMeters, 0),
            floorPoseValid: binding.floorPoseValid === true,
            fallbackToAuthoredPose: binding.fallbackToAuthoredPose === true,
        });
        this.targetStatus = 'bound';
        this.reason = reason;
        this.revision += 1;
        this.applyStatePoseImmediately(this.state, reason);
        binding.placementRoot.userData.jamosXRModeControlsSpotlightPoseAuthority = 'PASS69.299-XRModeControlsSpotlightPoseController';
        binding.placementRoot.userData.jamosXRModeControlsSpotlightPoseCollectivePlacementRoot = true;
        binding.pivotRoot.userData.jamosXRModeControlsSpotlightPoseAuthoredCenterPivotRoot = true;
        binding.placementRoot.userData.jamosXRModeControlsTransformOwnership = 'translation-only';
        binding.pivotRoot.userData.jamosXRModeControlsTransformOwnership = 'rotation-only';
        binding.placementRoot.userData.jamosXRModeControlsSpotlightPoseIncludesPrimitiveProxyDescendants = true;
        return this.publishSnapshot();
    }
    unbindTarget(reason = 'mode-controls-target-unbound') {
        this.cancelTransition(reason);
        this.binding = null;
        this.targetStatus = 'unbound';
        this.reason = reason;
        this.revision += 1;
        return this.publishSnapshot();
    }
    setGatewaySuppressed(suppressed, reason = 'gateway-stage-suppression') {
        const next = Object.freeze({
            false: 'present',
            true: 'below-floor',
        })[truthKey(suppressed)];
        if (next === this.gatewayStagePose && this.motion === 'settled')
            return false;
        this.gatewayStagePose = next;
        this.reason = reason;
        this.revision += 1;
        this.beginTransition(POSE_BY_STATE[this.state], reason);
        this.publishSnapshot();
        return true;
    }
    acceptScaleSnapshot(snapshot) {
        this.routeKey = normalizeRouteKey(snapshot.routeKey);
        return this.dispatch({
            type: SCALE_EVENT_BY_MODE[snapshot.mode],
            sourceRevision: snapshot.revision,
            reason: `spotlight-scale:${snapshot.reason}`,
        });
    }
    acceptLayoutSnapshot(snapshot) {
        return this.dispatch({
            type: LAYOUT_EVENT_BY_MODE[snapshot.layout],
            sourceRevision: snapshot.revision,
            reason: `layout-presentation:${snapshot.reason}`,
        });
    }
    dispatch(event) {
        const transition = TRANSITIONS[this.state][event.type];
        this.state = transition.nextState;
        this.command = transition.command;
        this.eventType = event.type;
        this.sourceRevision = event.sourceRevision;
        this.reason = event.reason;
        this.revision += 1;
        this.commandHandlers[transition.command](event.reason);
        this.reason = event.reason;
        return this.publishSnapshot();
    }
    getSnapshot() {
        const binding = this.binding;
        return Object.freeze({
            state: this.state,
            resolvedPose: POSE_BY_STATE[this.state],
            motion: this.motion,
            targetStatus: this.targetStatus,
            command: this.command,
            eventType: this.eventType,
            sourceRevision: this.sourceRevision,
            revision: this.revision,
            reason: this.reason,
            transitionDurationMs: this.transitionDurationMs,
            routeKey: this.routeKey,
            projectsRouteActive: isProjectsRouteFamily(this.routeKey),
            shortDescentMeters: binding?.shortDescentMeters ?? XR_MODE_CONTROLS_SPOTLIGHT_SHORT_DESCENT_METERS,
            forwardMeters: binding
                ? (isProjectsRouteFamily(this.routeKey) ? binding.projectsForwardMeters : binding.forwardMeters)
                : (isProjectsRouteFamily(this.routeKey) ? XR_MODE_CONTROLS_PROJECTS_SPOTLIGHT_FORWARD_METERS : XR_MODE_CONTROLS_SPOTLIGHT_FORWARD_METERS),
            defaultForwardMeters: binding?.forwardMeters ?? XR_MODE_CONTROLS_SPOTLIGHT_FORWARD_METERS,
            projectsForwardMeters: binding?.projectsForwardMeters ?? XR_MODE_CONTROLS_PROJECTS_SPOTLIGHT_FORWARD_METERS,
            authoredForwardWorld: binding ? binding.authoredForwardWorld.toArray() : null,
            floorTiltDegrees: binding?.floorTiltDegrees ?? XR_MODE_CONTROLS_SPOTLIGHT_FLOOR_TILT_DEGREES,
            rotationAxis: 'authored-center-local-x',
            floorWorldY: binding?.floorWorldY ?? null,
            floorClearanceMeters: binding?.floorClearanceMeters ?? null,
            resolvedFloorMinimumWorldY: binding?.resolvedFloorMinimumWorldY ?? null,
            requestedDescentMeters: binding?.requestedDescentMeters ?? null,
            resolvedDescentMeters: binding?.resolvedDescentMeters ?? null,
            requiredSafetyLiftMeters: binding?.requiredSafetyLiftMeters ?? null,
            appliedSafetyLiftMeters: binding?.appliedSafetyLiftMeters ?? null,
            floorPoseValid: binding?.floorPoseValid ?? null,
            fallbackToAuthoredPose: binding?.fallbackToAuthoredPose ?? null,
            gatewayStagePose: this.gatewayStagePose,
            gatewayHiddenPlacementAuthority: 'same-single-writer-below-floor-pose-channel-route-aware',
            interactionMatricesRefreshed: binding != null,
        });
    }
    dispose(reason = 'mode-controls-spotlight-pose-dispose') {
        this.cancelTransition(reason);
        this.binding = null;
        this.targetStatus = 'unbound';
        this.motion = 'settled';
        this.reason = reason;
        this.revision += 1;
    }
    publishSnapshot() {
        const snapshot = this.getSnapshot();
        this.onSnapshot(snapshot);
        return snapshot;
    }
    retainPose(pose, reason) {
        const destination = this.resolveDestinationPose(pose);
        const binding = this.binding;
        const settled = Boolean(binding
            && binding.placementRoot.position.distanceToSquared(destination.placementPosition) <= 1e-12
            && 1 - Math.abs(binding.pivotRoot.quaternion.dot(destination.pivotQuaternion)) <= 1e-8);
        const activeTransitionMatchesDestination = this.motion === 'animating'
            && this.transitionDestinationPose === pose
            && this.transitionDestinationPlacementPosition.distanceToSquared(destination.placementPosition) <= 1e-12
            && 1 - Math.abs(this.transitionDestinationPivotQuaternion.dot(destination.pivotQuaternion)) <= 1e-8;
        const dispositions = Object.freeze([
            Object.freeze({
                disposition: 'retain-active-transition',
                accepts: () => activeTransitionMatchesDestination,
            }),
            Object.freeze({
                disposition: 'retain-settled',
                accepts: () => settled,
            }),
            Object.freeze({
                disposition: 'retain-reconcile',
                accepts: () => true,
            }),
        ]);
        const disposition = dispositions.find((candidate) => candidate.accepts())?.disposition ?? 'retain-reconcile';
        const handlers = Object.freeze({
            'retain-active-transition': () => undefined,
            'retain-settled': () => {
                this.cancelTransition(`${reason}:already-settled`);
                this.motion = 'settled';
            },
            'retain-reconcile': () => this.beginTransition(pose, `${reason}:retain-reconcile`),
        });
        handlers[disposition]();
    }
    beginTransition(pose, reason) {
        this.targetHandlers[this.targetStatus](pose, reason);
    }
    beginBoundTransition(pose, reason) {
        const binding = this.binding;
        const destination = this.resolveDestinationPose(pose);
        this.cancelTransition(`${reason}:replace-transition`);
        this.transitionStartPlacementPosition.copy(binding.placementRoot.position);
        this.transitionStartPivotQuaternion.copy(binding.pivotRoot.quaternion);
        this.transitionDestinationPlacementPosition.copy(destination.placementPosition);
        this.transitionDestinationPivotQuaternion.copy(destination.pivotQuaternion);
        this.transitionDestinationPose = pose;
        const frameSource = this.getAnimationFrameSource() ?? resolveGlobalAnimationFrameSource();
        const transitionMode = truthKey(Boolean(frameSource) && this.transitionDurationMs > 0);
        const starters = Object.freeze({
            false: () => this.applyDestinationPose(binding, reason),
            true: () => this.startFiniteTransition(binding, frameSource, reason),
        });
        starters[transitionMode]();
    }
    startFiniteTransition(binding, frameSource, reason) {
        this.motion = 'animating';
        this.transitionFrameSource = frameSource;
        const generation = ++this.transitionGeneration;
        let startedAt = null;
        const frame = (timestamp) => {
            const validity = truthKey(generation === this.transitionGeneration && this.binding === binding);
            const frameActions = Object.freeze({
                false: () => undefined,
                true: () => {
                    const current = finiteNumber(timestamp, Date.now());
                    startedAt = startedAt ?? current;
                    const progress = THREE.MathUtils.clamp((current - startedAt) / this.transitionDurationMs, 0, 1);
                    const eased = easeInOutCubic(progress);
                    binding.placementRoot.position.lerpVectors(this.transitionStartPlacementPosition, this.transitionDestinationPlacementPosition, eased);
                    binding.pivotRoot.quaternion.slerpQuaternions(this.transitionStartPivotQuaternion, this.transitionDestinationPivotQuaternion, eased);
                    binding.placementRoot.updateMatrix();
                    binding.pivotRoot.updateMatrix();
                    binding.placementRoot.updateWorldMatrix(true, true);
                    this.onPoseChanged(binding.placementRoot, binding.pivotRoot, this.getSnapshot());
                    const continuationActions = Object.freeze({
                        false: () => this.settleFiniteTransition(binding, reason),
                        true: () => {
                            this.transitionFrame = frameSource.requestAnimationFrame(frame);
                        },
                    });
                    continuationActions[truthKey(progress < 1)]();
                },
            });
            frameActions[validity]();
        };
        this.transitionFrame = frameSource.requestAnimationFrame(frame);
    }
    settleFiniteTransition(binding, reason) {
        this.transitionFrame = null;
        this.transitionFrameSource = null;
        this.transitionDestinationPose = null;
        this.motion = 'settled';
        binding.placementRoot.position.copy(this.transitionDestinationPlacementPosition);
        binding.pivotRoot.quaternion.copy(this.transitionDestinationPivotQuaternion);
        binding.placementRoot.updateMatrix();
        binding.pivotRoot.updateMatrix();
        binding.placementRoot.updateWorldMatrix(true, true);
        this.reason = `${reason}:settled`;
        this.revision += 1;
        const snapshot = this.publishSnapshot();
        this.onPoseChanged(binding.placementRoot, binding.pivotRoot, snapshot);
    }
    cancelTransition(reason) {
        const frame = this.transitionFrame;
        const source = this.transitionFrameSource;
        const cancellable = truthKey(frame != null && source?.cancelAnimationFrame);
        const cancellationActions = Object.freeze({
            false: () => undefined,
            true: () => source?.cancelAnimationFrame?.(frame),
        });
        cancellationActions[cancellable]();
        this.transitionGeneration += 1;
        this.transitionFrame = null;
        this.transitionFrameSource = null;
        this.transitionDestinationPose = null;
        this.motion = 'settled';
        this.reason = reason;
    }
    applyStatePoseImmediately(state, reason) {
        const targetActions = Object.freeze({
            unbound: () => undefined,
            bound: () => {
                const binding = this.binding;
                const destination = this.resolveDestinationPose(POSE_BY_STATE[state]);
                binding.placementRoot.position.copy(destination.placementPosition);
                binding.pivotRoot.quaternion.copy(destination.pivotQuaternion);
                binding.placementRoot.updateMatrix();
                binding.pivotRoot.updateMatrix();
                binding.placementRoot.updateWorldMatrix(true, true);
                this.motion = 'settled';
                this.reason = `${reason}:immediate-${state}`;
                this.onPoseChanged(binding.placementRoot, binding.pivotRoot, this.getSnapshot());
            },
        });
        targetActions[this.targetStatus]();
    }
    applyDestinationPose(binding, reason) {
        binding.placementRoot.position.copy(this.transitionDestinationPlacementPosition);
        binding.pivotRoot.quaternion.copy(this.transitionDestinationPivotQuaternion);
        binding.placementRoot.updateMatrix();
        binding.pivotRoot.updateMatrix();
        binding.placementRoot.updateWorldMatrix(true, true);
        this.transitionDestinationPose = null;
        this.motion = 'settled';
        this.reason = `${reason}:immediate`;
        this.revision += 1;
        const snapshot = this.publishSnapshot();
        this.onPoseChanged(binding.placementRoot, binding.pivotRoot, snapshot);
    }
    resolveDestinationPose(pose) {
        const binding = this.binding;
        const projectsRoute = isProjectsRouteFamily(this.routeKey);
        const stagePlacements = Object.freeze({
            present: Object.freeze({
                authored: binding.authoredPlacementPosition,
                floor: projectsRoute ? binding.projectsFloorPlacementPosition : binding.floorPlacementPosition,
            }),
            'below-floor': Object.freeze({
                authored: binding.gatewayHiddenAuthoredPlacementPosition,
                floor: projectsRoute ? binding.gatewayHiddenProjectsFloorPlacementPosition : binding.gatewayHiddenFloorPlacementPosition,
            }),
        })[this.gatewayStagePose];
        const floorPivotQuaternion = projectsRoute
            ? binding.projectsFloorPivotQuaternion
            : binding.floorPivotQuaternion;
        const targets = Object.freeze({
            'authored-pose': () => Object.freeze({
                placementPosition: stagePlacements.authored.clone(),
                pivotQuaternion: binding.authoredPivotQuaternion.clone(),
            }),
            'floor-pose': () => Object.freeze({
                placementPosition: stagePlacements.floor.clone(),
                pivotQuaternion: floorPivotQuaternion.clone(),
            }),
        });
        return targets[pose]();
    }
}
