import * as THREE from 'three';
const DEFAULT_PLAYLIST_ELEVATION_METERS = 0.63;
const PLAYLIST_OPEN_ASCENSION_USER_CORRECTION_METERS = 0.25;
const DEFAULT_ABOUT_ASCENSION_METERS = 0.42;
const DEFAULT_PROJECTS_ASCENSION_METERS = 0.42;
const DEFAULT_GATEWAY_ASCENSION_METERS = 1.18;
const DEFAULT_DURATION_MS = 320;
const DEFAULT_PROJECTS_DURATION_MS = 320;
const DEFAULT_PLAYLIST_OPEN_PITCH_DEGREES = 45;
const DEFAULT_PLAYLIST_OPEN_TRAJECTORY_ANGLE_DEGREES = 75;
const X_AXIS = new THREE.Vector3(1, 0, 0);
const EPSILON = 1e-6;
function nowMs() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}
function easeInOutCubic(value) {
    const t = THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
/**
 * Composite transform owner for Media Chrome only:
 *
 *   authored baseline
 * + playlist-open elevation
 * + About-section ascension
 * + Projects-entry ascension (separate state channel)
 * + developer Media Chrome adjustment
 * = final MP3-player and playlist-handle pose
 *
 * The playlist rows/body subtree is never enrolled. XRSpatialPlaylistUIRuntime
 * remains its sole transform/layout authority.
 */
export class XRMP3PlaylistElevationController {
    options;
    stateValue = 'unbound';
    playlistElevationMetersValue;
    aboutAscensionMetersValue;
    projectsAscensionMetersValue;
    gatewayAscensionMetersValue;
    developerYOffsetMetersValue = 0;
    durationMsValue;
    projectsDurationMsValue;
    playlistOpenPitchRadiansValue;
    playlistOpenTrajectoryAngleRadiansValue;
    playlistOpenWanted = false;
    projectsMaxPose = 'regular-projects';
    aboutAscendedWanted = false;
    projectsEntryLiftWanted = false;
    gatewayAscendedWanted = false;
    targets = [];
    /**
     * Finite motion cohort used only while Media Chrome is moving. The playlist
     * handle root (and therefore its line, chevron, and hit-proxy children) is
     * temporarily attached to the MP3 player so it inherits the exact MP3 world
     * transform. The Playlist Body / rows component is never enrolled.
     */
    motionCohort = null;
    motionCohortAttachCount = 0;
    motionCohortRestoreCount = 0;
    frameHandle = null;
    frameScheduler = null;
    frameSchedulerSession = null;
    transitionGeneration = 0;
    transitionStartedAtMs = 0;
    transitionReason = 'constructed';
    disposed = false;
    lastPresentationPhase = 'collapsed';
    lastBoundNodeNames = [];
    playlistHandleDestinationWorldBox = null;
    unsubscribePresentation;
    constructor(options) {
        this.options = options;
        this.playlistElevationMetersValue = Math.max(0, Number(options.elevationMeters) || DEFAULT_PLAYLIST_ELEVATION_METERS);
        this.aboutAscensionMetersValue = Math.max(0, Number(options.aboutAscensionMeters) || DEFAULT_ABOUT_ASCENSION_METERS);
        this.projectsAscensionMetersValue = Math.max(0, Number(options.projectsAscensionMeters) || DEFAULT_PROJECTS_ASCENSION_METERS);
        this.gatewayAscensionMetersValue = Math.max(0, Number(options.gatewayAscensionMeters) || DEFAULT_GATEWAY_ASCENSION_METERS);
        this.durationMsValue = Math.max(1, Number(options.durationMs) || DEFAULT_DURATION_MS);
        this.projectsDurationMsValue = Math.max(1, Number(options.projectsDurationMs) || DEFAULT_PROJECTS_DURATION_MS);
        const configuredPitchDegrees = Number(options.playlistOpenPitchDegrees);
        this.playlistOpenPitchRadiansValue = THREE.MathUtils.degToRad(Number.isFinite(configuredPitchDegrees) ? configuredPitchDegrees : DEFAULT_PLAYLIST_OPEN_PITCH_DEGREES);
        const configuredTrajectoryAngleDegrees = Number(options.playlistOpenTrajectoryAngleDegrees);
        this.playlistOpenTrajectoryAngleRadiansValue = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(Number.isFinite(configuredTrajectoryAngleDegrees)
            ? configuredTrajectoryAngleDegrees
            : DEFAULT_PLAYLIST_OPEN_TRAJECTORY_ANGLE_DEGREES, 1, 90));
        this.unsubscribePresentation = options.events.on('presentation-state-changed', (event) => {
            this.onPresentationStateChanged(event);
        });
    }
    get state() {
        return this.stateValue;
    }
    /** Backward-compatible alias for the playlist-open elevation. */
    get elevationMeters() {
        return this.playlistElevationMetersValue;
    }
    get composedOffsetMeters() {
        return this.resolveComposedOffsetMeters();
    }
    /** Backward-compatible playlist-open tuning entry point. */
    setElevationMeters(value, reason = 'set-playlist-elevation-meters') {
        return this.setPlaylistElevationMeters(value, reason);
    }
    setPlaylistElevationMeters(value, reason = 'set-playlist-elevation-meters') {
        if (this.disposed)
            return false;
        const next = Math.max(0, Number(value) || 0);
        if (Math.abs(next - this.playlistElevationMetersValue) <= EPSILON)
            return false;
        this.playlistElevationMetersValue = next;
        return this.reconcileComposition(reason);
    }
    setAboutAscensionMeters(value, reason = 'set-about-ascension-meters') {
        if (this.disposed)
            return false;
        const next = Math.max(0, Number(value) || 0);
        if (Math.abs(next - this.aboutAscensionMetersValue) <= EPSILON)
            return false;
        this.aboutAscensionMetersValue = next;
        return this.reconcileComposition(reason);
    }
    setProjectsAscensionMeters(value, reason = 'set-projects-ascension-meters') {
        if (this.disposed)
            return false;
        const next = Math.max(0, Number(value) || 0);
        if (Math.abs(next - this.projectsAscensionMetersValue) <= EPSILON)
            return false;
        this.projectsAscensionMetersValue = next;
        return this.reconcileComposition(reason, false, this.projectsDurationMsValue);
    }
    setDeveloperYOffsetMeters(value, reason = 'set-media-chrome-developer-y') {
        if (this.disposed)
            return false;
        const next = THREE.MathUtils.clamp(Number(value) || 0, -1.2, 1.2);
        if (Math.abs(next - this.developerYOffsetMetersValue) <= EPSILON)
            return false;
        this.developerYOffsetMetersValue = next;
        return this.reconcileComposition(reason);
    }
    adjustDeveloperYOffsetMeters(deltaMeters, reason = 'adjust-media-chrome-developer-y') {
        return this.setDeveloperYOffsetMeters(this.developerYOffsetMetersValue + (Number(deltaMeters) || 0), reason);
    }
    setProjectsDurationMs(value, reason = 'set-projects-duration-ms') {
        if (this.disposed)
            return false;
        const next = Math.max(1, Number(value) || DEFAULT_PROJECTS_DURATION_MS);
        if (Math.abs(next - this.projectsDurationMsValue) <= EPSILON)
            return false;
        this.projectsDurationMsValue = next;
        this.transitionReason = reason;
        return true;
    }
    setDurationMs(value, reason = 'set-duration-ms') {
        if (this.disposed)
            return false;
        const next = Math.max(1, Number(value) || DEFAULT_DURATION_MS);
        if (Math.abs(next - this.durationMsValue) <= EPSILON)
            return false;
        this.durationMsValue = next;
        this.transitionReason = reason;
        return true;
    }
    /** Backward-compatible alias: this controls playlist-open state only. */
    setRaised(raised, reason = 'set-playlist-open-raised', immediate = false) {
        return this.setPlaylistOpenRaised(raised, reason, immediate);
    }
    setPlaylistOpenRaised(raised, reason = 'set-playlist-open-raised', immediate = false) {
        if (this.disposed)
            return false;
        const next = !!raised;
        if (next === this.playlistOpenWanted && !immediate)
            return false;
        this.playlistOpenWanted = next;
        return this.reconcileComposition(reason, immediate);
    }
    setAboutAscended(ascended, reason = 'set-about-ascended', immediate = false) {
        if (this.disposed)
            return false;
        const next = !!ascended;
        if (next === this.aboutAscendedWanted && !immediate)
            return false;
        this.aboutAscendedWanted = next;
        return this.reconcileComposition(reason, immediate);
    }
    setProjectsEntryLiftWanted(raised, reason = 'set-projects-entry-lift-wanted', immediate = false) {
        if (this.disposed)
            return false;
        const next = !!raised;
        if (next === this.projectsEntryLiftWanted && !immediate)
            return false;
        this.projectsEntryLiftWanted = next;
        return this.reconcileComposition(reason, immediate, this.projectsDurationMsValue);
    }
    setGatewayAscended(ascended, reason = 'set-gateway-ascended', immediate = false) {
        if (this.disposed)
            return false;
        const next = !!ascended;
        if (next === this.gatewayAscendedWanted && !immediate)
            return false;
        this.gatewayAscendedWanted = next;
        return this.reconcileComposition(reason, immediate, this.durationMsValue);
    }
    /**
     * Adds or releases the Projects spotlight-maximize claim over the existing
     * playlist-ready pose. The playlist presentation remains an independent
     * claimant, so opening while already maximized performs no duplicate motion.
     */
    setProjectsMaxPose(pose, reason = 'set-projects-max-pose', immediate = false) {
        if (this.disposed)
            return false;
        const next = pose === 'playlist-ready' ? 'playlist-ready' : 'regular-projects';
        if (next === this.projectsMaxPose && !immediate)
            return false;
        this.projectsMaxPose = next;
        return this.reconcileComposition(reason, immediate, this.durationMsValue);
    }
    raise(reason = 'public-raise') {
        return this.setPlaylistOpenRaised(true, reason);
    }
    lower(reason = 'public-lower') {
        return this.setPlaylistOpenRaised(false, reason);
    }
    settleLowered(reason = 'settle-lowered') {
        this.playlistOpenWanted = false;
        this.projectsMaxPose = 'regular-projects';
        this.aboutAscendedWanted = false;
        this.projectsEntryLiftWanted = false;
        this.gatewayAscendedWanted = false;
        return this.reconcileComposition(reason, true);
    }
    /**
     * Re-samples authored baselines without absorbing any active additive state.
     * This is the only supported baseline refresh path.
     */
    refreshBaseline(reason = 'refresh-baseline') {
        if (this.disposed || !this.ensureBound(`${reason}:ensure-bound`))
            return false;
        for (const target of this.targets) {
            const localOffset = this.resolveLocalOffset(target.object, this.resolveComposedOffsetMeters());
            target.baselinePosition.copy(target.object.position);
            target.baselinePosition.y -= localOffset;
            target.baselinePosition.z -= this.resolveLocalDepthOffset(target.object, this.resolvePlaylistOpenForwardMeters());
            target.baselineQuaternion.copy(this.resolveAuthoredBaselineQuaternion(target.object));
        }
        this.writeOwnershipMetadata(reason);
        return this.reconcileComposition(reason, true);
    }
    /**
     * Shared playlist-ready pose specification. Projects max-ascend and playlist
     * opening consume this same endpoint rather than duplicating tuned values.
     */
    getPlaylistReadyPoseSpec() {
        const tangent = Math.tan(this.playlistOpenTrajectoryAngleRadiansValue);
        const forwardMeters = Number.isFinite(tangent) && Math.abs(tangent) > EPSILON
            ? this.playlistElevationMetersValue / tangent
            : 0;
        return Object.freeze({
            elevationMeters: this.playlistElevationMetersValue,
            forwardMeters,
            pitchDegrees: THREE.MathUtils.radToDeg(this.playlistOpenPitchRadiansValue),
            trajectoryAngleDegrees: THREE.MathUtils.radToDeg(this.playlistOpenTrajectoryAngleRadiansValue),
            durationMs: this.durationMsValue,
        });
    }
    /** Event-time destination bounds for the authored playlist-handler visual. */
    getPlaylistHandleDestinationWorldBox() {
        return this.playlistHandleDestinationWorldBox?.clone() ?? null;
    }
    dispose(reason = 'dispose') {
        if (this.disposed)
            return;
        this.cancelTransition(`${reason}:cancel`);
        try {
            this.unsubscribePresentation();
        }
        catch { }
        this.targets.length = 0;
        this.lastBoundNodeNames.length = 0;
        this.playlistHandleDestinationWorldBox = null;
        this.disposed = true;
        this.stateValue = 'disposed';
        this.transitionReason = reason;
    }
    getReport() {
        return {
            authority: 'XRMP3PlaylistElevationController',
            architecture: 'composite-media-chrome-transform-owner',
            state: this.stateValue,
            lastPresentationPhase: this.lastPresentationPhase,
            playlistOpenWanted: this.playlistOpenWanted,
            projectsMaxPose: this.projectsMaxPose,
            effectivePlaylistReadyPose: this.resolvePlaylistReadyPose(),
            aboutAscendedWanted: this.aboutAscendedWanted,
            projectsEntryLiftWanted: this.projectsEntryLiftWanted,
            gatewayAscendedWanted: this.gatewayAscendedWanted,
            playlistOpenElevationMeters: this.playlistElevationMetersValue,
            playlistOpenAscensionUserCorrectionMeters: PLAYLIST_OPEN_ASCENSION_USER_CORRECTION_METERS,
            aboutAscensionMeters: this.aboutAscensionMetersValue,
            projectsAscensionMeters: this.projectsAscensionMetersValue,
            gatewayAscensionMeters: this.gatewayAscensionMetersValue,
            projectsDurationMs: this.projectsDurationMsValue,
            projectsStateSharedWithAbout: false,
            developerYOffsetMeters: this.developerYOffsetMetersValue,
            composedOffsetMeters: this.resolveComposedOffsetMeters(),
            compositionFormula: 'baseline + shared-playlist-ready-diagonal(y+z) claimed-by-playlist-or-projects-max + about-ascension-y + projects-entry-ascension-y + gateway-stage-ascension-y + developer-media-chrome-y',
            playlistOpenPitchDegrees: THREE.MathUtils.radToDeg(this.playlistOpenPitchRadiansValue),
            playlistOpenTrajectoryAngleDegrees: THREE.MathUtils.radToDeg(this.playlistOpenTrajectoryAngleRadiansValue),
            playlistOpenForwardMeters: this.resolvePlaylistOpenForwardMeters(),
            playlistReadyPoseSpec: this.getPlaylistReadyPoseSpec(),
            playlistHandleDestinationWorldBox: this.playlistHandleDestinationWorldBox
                ? { min: this.playlistHandleDestinationWorldBox.min.toArray(), max: this.playlistHandleDestinationWorldBox.max.toArray() }
                : null,
            playlistOpenTrajectoryPlane: 'world-y-plus-forward-z',
            playlistOpenTrajectoryDirection: 'positive-z-toward-viewer',
            playlistOpenTrajectoryFormula: 'vertical-rise / tan(angle-above-horizontal)',
            playlistCloseRetracesTrajectory: true,
            playlistOpenRotationAxis: 'local-x',
            playlistOpenRotationDirection: 'positive-x-top-edge-toward-viewer',
            rotationCompositionFormula: 'authored-baseline-quaternion * local-x-playlist-open-pitch',
            rotationDrivenByPlaylistPresentationEvent: true,
            rotationSharesAscensionProgress: true,
            playlistCloseRestoresAuthoredRotation: true,
            durationMs: this.durationMsValue,
            finiteTransitionActive: this.frameHandle != null,
            motionCohortActive: this.motionCohort != null,
            handlerTemporarilyParentedToMP3: this.motionCohort?.playlistHandle.parent === this.motionCohort?.mp3Player,
            temporaryParentingOnlyDuringFiniteMotion: true,
            motionCohortAttachCount: this.motionCohortAttachCount,
            motionCohortRestoreCount: this.motionCohortRestoreCount,
            motionCohortModel: 'playlist-handle-root-attaches-to-mp3-only-while-media-chrome-moves',
            scheduler: this.frameScheduler,
            lastReason: this.transitionReason,
            targetRoles: this.targets.map((target) => target.role),
            targetNames: [...this.lastBoundNodeNames],
            transformWriterCountPerTarget: 1,
            movesMP3PlayerRoot: this.targets.some((target) => target.role === 'mp3-player'),
            movesPlaylistHandleRoot: this.targets.some((target) => target.role === 'playlist-handle'),
            mediaChromeDeveloperAdjustmentMovesPlaylistHandle: this.targets.some((target) => target.role === 'playlist-handle'),
            playlistHandleCoupledToMP3ChromeOffset: true,
            playlistHandleMovementModel: 'temporary-child-of-mp3-during-finite-motion-then-restored-world-pose',
            playlistHandleChildrenMoveWithHandleRoot: true,
            playlistHandleOriginalParentRestoredAfterMotion: this.motionCohort == null,
            movesPlaylistIndependentAssemblyRoot: false,
            movesRowsComponentRootDirectly: false,
            rowsComponentMovement: 'none-XRSpatialPlaylistUIRuntime-retains-current-canonical-yz',
            ownsPlaylistOpenCloseState: false,
            ownsPlaylistCanonicalDestination: false,
            ownsMP3Playback: false,
            permanentFrameLoop: false,
        };
    }
    onPresentationStateChanged(event) {
        if (this.disposed)
            return;
        this.lastPresentationPhase = event.phase;
        if (event.phase === 'inactive') {
            this.setPlaylistOpenRaised(false, `${event.reason}:session-inactive`, true);
            return;
        }
        this.setPlaylistOpenRaised(event.raisedWanted, `${event.reason}:presentation-event`);
    }
    reconcileComposition(reason, immediate = false, transitionDurationMs = this.durationMsValue) {
        // A new state request may arrive while the previous finite transition is
        // active. Restore the handler to its authored parent at its current world
        // pose before recomputing the next destination; never let ensureBound()
        // mistake our temporary MP3 parenting for an authored hierarchy change.
        if (this.frameHandle != null || this.motionCohort) {
            this.cancelTransition(`${reason}:capture-current-pose`);
        }
        if (!this.ensureBound(`${reason}:ensure-bound`)) {
            this.transitionReason = `${reason}:nodes-unavailable`;
            return false;
        }
        this.recomputeDestinations();
        const destinationOffset = this.resolveComposedOffsetMeters();
        const destinationRaised = Math.abs(destinationOffset) > EPSILON;
        const alreadyAtDestination = this.targets.every((target) => target.object.position.distanceToSquared(target.destinationPosition) <= EPSILON * EPSILON);
        if (immediate || alreadyAtDestination) {
            this.cancelTransition(`${reason}:immediate-or-settled`);
            this.applyDestinationPose();
            this.stateValue = destinationRaised ? 'raised' : 'lowered';
            this.transitionReason = reason;
            return !alreadyAtDestination || immediate;
        }
        this.beginTransition(destinationRaised, reason, transitionDurationMs);
        return true;
    }
    ensureBound(reason) {
        let nodes;
        try {
            nodes = this.options.getMediaNodes();
        }
        catch {
            this.transitionReason = `${reason}:node-provider-error`;
            return false;
        }
        const mp3Player = nodes?.mp3Player ?? null;
        const playlistHandle = nodes?.playlistHandle ?? null;
        if (!mp3Player || !playlistHandle || !mp3Player.parent || !playlistHandle.parent) {
            this.targets.length = 0;
            this.lastBoundNodeNames.length = 0;
            this.stateValue = 'unbound';
            this.transitionReason = `${reason}:missing-mp3-or-handle-root`;
            return false;
        }
        const stillBound = this.targets.length === 2
            && this.targets.some((target) => target.role === 'mp3-player' && target.object === mp3Player && target.parentUuid === (mp3Player.parent?.uuid ?? null))
            && this.targets.some((target) => target.role === 'playlist-handle' && target.object === playlistHandle && target.parentUuid === (playlistHandle.parent?.uuid ?? null));
        if (stillBound)
            return true;
        // Rebinding must not absorb the currently active Media Chrome offset. The
        // handle is visually coupled to the MP3 player, so it receives the exact
        // same composed world-Y delta while remaining outside the Playlist Body
        // transform owner.
        this.targets = [
            this.createTarget('mp3-player', mp3Player),
            this.createTarget('playlist-handle', playlistHandle),
        ];
        this.lastBoundNodeNames = this.targets.map((target) => target.object.name || target.object.uuid);
        this.recomputeDestinations();
        this.applyDestinationPose();
        this.stateValue = Math.abs(this.resolveComposedOffsetMeters()) > EPSILON ? 'raised' : 'lowered';
        this.transitionReason = `${reason}:bound`;
        this.writeOwnershipMetadata(reason);
        return true;
    }
    createTarget(role, object) {
        const existingOwnedOffset = object.userData?.jamosXRTransformAuthority === 'XRMP3PlaylistElevationController:composite-media-chrome-only'
            ? Number(object.userData?.jamosXRMediaChromeComposedOffsetMeters ?? 0)
            : 0;
        const baselinePosition = object.position.clone();
        baselinePosition.y -= this.resolveLocalOffset(object, Number.isFinite(existingOwnedOffset) ? existingOwnedOffset : 0);
        const existingForwardMeters = object.userData?.jamosXRTransformAuthority === 'XRMP3PlaylistElevationController:composite-media-chrome-only'
            ? Number(object.userData?.jamosXRMediaChromePlaylistOpenForwardMeters ?? 0)
            : 0;
        baselinePosition.z -= this.resolveLocalDepthOffset(object, Number.isFinite(existingForwardMeters) ? existingForwardMeters : 0);
        const baselineQuaternion = this.resolveAuthoredBaselineQuaternion(object);
        return {
            role,
            object,
            parentUuid: object.parent?.uuid ?? null,
            baselinePosition,
            transitionStartPosition: object.position.clone(),
            destinationPosition: object.position.clone(),
            baselineQuaternion,
            transitionStartQuaternion: object.quaternion.clone(),
            destinationQuaternion: object.quaternion.clone(),
        };
    }
    resolveAuthoredBaselineQuaternion(object) {
        const stored = object.userData?.jamosXRMediaChromeBaselineQuaternion;
        if (Array.isArray(stored) && stored.length === 4 && stored.every((value) => Number.isFinite(Number(value)))) {
            return new THREE.Quaternion(Number(stored[0]), Number(stored[1]), Number(stored[2]), Number(stored[3])).normalize();
        }
        const baseline = object.quaternion.clone();
        const appliedPitchDegrees = object.userData?.jamosXRTransformAuthority === 'XRMP3PlaylistElevationController:composite-media-chrome-only'
            ? Number(object.userData?.jamosXRMediaChromePlaylistOpenPitchDegrees ?? 0)
            : 0;
        const appliedPitchRadians = THREE.MathUtils.degToRad(Number.isFinite(appliedPitchDegrees) ? appliedPitchDegrees : 0);
        if (Math.abs(appliedPitchRadians) > EPSILON) {
            const inverseOpenPitch = new THREE.Quaternion().setFromAxisAngle(X_AXIS, -appliedPitchRadians);
            baseline.multiply(inverseOpenPitch).normalize();
        }
        return baseline;
    }
    resolvePlaylistReadyPose() {
        const playlistClaim = this.playlistOpenWanted
            ? 'playlist-open'
            : 'playlist-closed';
        const poseByClaim = Object.freeze({
            'playlist-closed': Object.freeze({
                'regular-projects': 'authored',
                'playlist-ready': 'playlist-ready',
            }),
            'playlist-open': Object.freeze({
                'regular-projects': 'playlist-ready',
                'playlist-ready': 'playlist-ready',
            }),
        });
        return poseByClaim[playlistClaim][this.projectsMaxPose];
    }
    resolvePlaylistOpenPitchQuaternion() {
        const pitch = this.resolvePlaylistReadyPose() === 'playlist-ready' ? this.playlistOpenPitchRadiansValue : 0;
        return new THREE.Quaternion().setFromAxisAngle(X_AXIS, pitch);
    }
    resolvePlaylistOpenForwardMeters() {
        if (this.resolvePlaylistReadyPose() !== 'playlist-ready')
            return 0;
        const tangent = Math.tan(this.playlistOpenTrajectoryAngleRadiansValue);
        if (!Number.isFinite(tangent) || Math.abs(tangent) <= EPSILON)
            return 0;
        return this.playlistElevationMetersValue / tangent;
    }
    resolveComposedOffsetMeters() {
        return (this.resolvePlaylistReadyPose() === 'playlist-ready' ? this.playlistElevationMetersValue : 0)
            + (this.aboutAscendedWanted ? this.aboutAscensionMetersValue : 0)
            + (this.projectsEntryLiftWanted ? this.projectsAscensionMetersValue : 0)
            + (this.gatewayAscendedWanted ? this.gatewayAscensionMetersValue : 0)
            + this.developerYOffsetMetersValue;
    }
    resolveLocalDepthOffset(object, worldMeters) {
        const parentScale = new THREE.Vector3(1, 1, 1);
        object.parent?.getWorldScale(parentScale);
        return worldMeters / Math.max(0.000001, Math.abs(parentScale.z));
    }
    resolveLocalOffset(object, worldMeters) {
        const parentScale = new THREE.Vector3(1, 1, 1);
        object.parent?.getWorldScale(parentScale);
        return worldMeters / Math.max(0.000001, Math.abs(parentScale.y));
    }
    recomputeDestinations() {
        const worldOffset = this.resolveComposedOffsetMeters();
        const playlistOpenForwardMeters = this.resolvePlaylistOpenForwardMeters();
        const openPitch = this.resolvePlaylistOpenPitchQuaternion();
        for (const target of this.targets) {
            target.destinationPosition.copy(target.baselinePosition);
            target.destinationPosition.y += this.resolveLocalOffset(target.object, worldOffset);
            target.destinationPosition.z += this.resolveLocalDepthOffset(target.object, playlistOpenForwardMeters);
            target.destinationQuaternion.copy(target.baselineQuaternion).multiply(openPitch).normalize();
        }
        const handleTarget = this.targets.find((target) => target.role === 'playlist-handle') ?? null;
        this.playlistHandleDestinationWorldBox = handleTarget
            ? this.measureRenderableDestinationWorldBox(handleTarget)
            : null;
        this.writeOwnershipMetadata(this.transitionReason);
    }
    measureRenderableDestinationWorldBox(target) {
        const Box3Constructor = THREE.Box3;
        if (typeof Box3Constructor !== 'function')
            return null;
        const object = target.object;
        const savedPosition = object.position.clone();
        const savedQuaternion = object.quaternion.clone();
        const measured = new Box3Constructor().makeEmpty();
        object.position.copy(target.destinationPosition);
        object.quaternion.copy(target.destinationQuaternion);
        object.updateWorldMatrix(true, true);
        object.traverse((candidate) => {
            const mesh = candidate;
            if (!mesh.isMesh || mesh.visible === false)
                return;
            if (mesh.userData?.jamosXRHitProxy || mesh.userData?.jamosXRPrimitiveProxy || mesh.userData?.ignoreXRRaycast)
                return;
            const geometry = mesh.geometry;
            if (!geometry)
                return;
            if (!geometry.boundingBox)
                geometry.computeBoundingBox();
            const box = geometry.boundingBox?.clone();
            if (!box || box.isEmpty())
                return;
            measured.union(box.applyMatrix4(mesh.matrixWorld));
        });
        object.position.copy(savedPosition);
        object.quaternion.copy(savedQuaternion);
        object.updateWorldMatrix(true, true);
        return measured.isEmpty() ? null : measured;
    }
    writeOwnershipMetadata(reason) {
        const worldOffset = this.resolveComposedOffsetMeters();
        const playlistOpenForwardMeters = this.resolvePlaylistOpenForwardMeters();
        for (const target of this.targets) {
            Object.assign(target.object.userData, {
                jamosXRTransformAuthority: 'XRMP3PlaylistElevationController:composite-media-chrome-only',
                jamosXRTransformWriterCount: 1,
                jamosXRElevationRole: target.role,
                jamosXRMediaChromeCoupledRole: target.role === 'playlist-handle' ? 'dependent-under-mp3-media-chrome' : 'primary-mp3-media-chrome',
                jamosXRMediaChromeDeveloperAdjustmentApplies: true,
                jamosXRMediaChromeBaselineLocalPosition: target.baselinePosition.toArray(),
                jamosXRMediaChromeDestinationLocalPosition: target.destinationPosition.toArray(),
                jamosXRMediaChromeBaselineQuaternion: target.baselineQuaternion.toArray(),
                jamosXRMediaChromeDestinationQuaternion: target.destinationQuaternion.toArray(),
                jamosXRMediaChromePlaylistOpenPitchDegrees: this.resolvePlaylistReadyPose() === 'playlist-ready'
                    ? THREE.MathUtils.radToDeg(this.playlistOpenPitchRadiansValue)
                    : 0,
                jamosXRMediaChromePlaylistOpenRotationAxis: 'local-x',
                jamosXRMediaChromePlaylistOpenRotationDirection: 'positive-x-top-edge-toward-viewer',
                jamosXRMediaChromePlaylistOpenMeters: this.resolvePlaylistReadyPose() === 'playlist-ready' ? this.playlistElevationMetersValue : 0,
                jamosXRMediaChromeProjectsMaxPose: this.projectsMaxPose,
                jamosXRMediaChromeEffectivePlaylistReadyPose: this.resolvePlaylistReadyPose(),
                jamosXRMediaChromePlaylistOpenTrajectoryAngleDegrees: THREE.MathUtils.radToDeg(this.playlistOpenTrajectoryAngleRadiansValue),
                jamosXRMediaChromePlaylistOpenForwardMeters: playlistOpenForwardMeters,
                jamosXRMediaChromePlaylistOpenTrajectoryDirection: 'positive-z-toward-viewer',
                jamosXRMediaChromeAboutAscensionMeters: this.aboutAscendedWanted ? this.aboutAscensionMetersValue : 0,
                jamosXRMediaChromeProjectsAscensionMeters: this.projectsEntryLiftWanted ? this.projectsAscensionMetersValue : 0,
                jamosXRMediaChromeProjectsEntryLiftWanted: this.projectsEntryLiftWanted,
                jamosXRMediaChromeProjectsStateSharedWithAbout: false,
                jamosXRMediaChromeDeveloperYOffsetMeters: this.developerYOffsetMetersValue,
                jamosXRMediaChromeComposedOffsetMeters: worldOffset,
                jamosXRMediaChromeCompositionReason: reason,
            });
        }
    }
    beginTransition(destinationRaised, reason, transitionDurationMs = this.durationMsValue) {
        this.cancelTransition(`${reason}:replace`);
        const generation = this.transitionGeneration;
        this.stateValue = destinationRaised ? 'raising' : 'lowering';
        this.transitionReason = reason;
        this.transitionStartedAtMs = 0;
        for (const target of this.targets) {
            target.transitionStartPosition.copy(target.object.position);
            target.transitionStartQuaternion.copy(target.object.quaternion);
        }
        const primary = this.getTarget('mp3-player');
        const cohortStarted = this.beginMotionCohort(`${reason}:begin-motion-cohort`);
        const motionTargets = cohortStarted && primary ? [primary] : this.targets;
        const maximumRemainingRatio = motionTargets.reduce((max, target) => {
            const fullDistance = target.baselinePosition.distanceTo(target.destinationPosition);
            const remaining = target.object.position.distanceTo(target.destinationPosition);
            const positionRatio = fullDistance > EPSILON ? remaining / fullDistance : remaining > EPSILON ? 1 : 0;
            const fullAngle = target.baselineQuaternion.angleTo(target.destinationQuaternion);
            const remainingAngle = target.object.quaternion.angleTo(target.destinationQuaternion);
            const rotationRatio = fullAngle > EPSILON ? remainingAngle / fullAngle : remainingAngle > EPSILON ? 1 : 0;
            return Math.max(max, positionRatio, rotationRatio);
        }, 0);
        const duration = Math.max(1, transitionDurationMs * Math.max(0.15, maximumRemainingRatio));
        const frame = (timestamp) => {
            if (this.disposed || generation !== this.transitionGeneration)
                return;
            const current = Number.isFinite(timestamp) ? timestamp : nowMs();
            if (this.transitionStartedAtMs <= 0)
                this.transitionStartedAtMs = current;
            const progress = THREE.MathUtils.clamp((current - this.transitionStartedAtMs) / duration, 0, 1);
            const eased = easeInOutCubic(progress);
            for (const target of motionTargets) {
                target.object.position.lerpVectors(target.transitionStartPosition, target.destinationPosition, eased);
                target.object.quaternion.slerpQuaternions(target.transitionStartQuaternion, target.destinationQuaternion, eased);
                target.object.userData.jamosXRMediaChromeTransitionProgress = eased;
                target.object.userData.jamosXRMediaChromeRotationTransitionProgress = eased;
                target.object.updateMatrixWorld(true);
            }
            const handle = this.getTarget('playlist-handle');
            if (cohortStarted && handle) {
                handle.object.userData.jamosXRMediaChromeTransitionProgress = eased;
                handle.object.updateMatrixWorld(true);
            }
            if (progress < 1) {
                this.frameHandle = this.scheduleFrame(frame);
            }
            else {
                this.frameHandle = null;
                this.frameScheduler = null;
                this.frameSchedulerSession = null;
                this.applyDestinationPose(`${reason}:complete`);
                this.stateValue = Math.abs(this.resolveComposedOffsetMeters()) > EPSILON ? 'raised' : 'lowered';
            }
        };
        this.frameHandle = this.scheduleFrame(frame);
    }
    applyDestinationPose(reason = 'apply-destination-pose') {
        const primary = this.getTarget('mp3-player');
        const cohortAlreadyActive = this.motionCohort != null;
        const cohortStarted = cohortAlreadyActive || this.beginMotionCohort(`${reason}:temporary-parent`);
        if (cohortStarted && primary) {
            primary.object.position.copy(primary.destinationPosition);
            primary.object.quaternion.copy(primary.destinationQuaternion);
            primary.object.userData.jamosXRMediaChromeTransitionProgress = 1;
            primary.object.userData.jamosXRMediaChromeRotationTransitionProgress = 1;
            primary.object.updateMatrixWorld(true);
            const handle = this.getTarget('playlist-handle');
            if (handle) {
                handle.object.userData.jamosXRMediaChromeTransitionProgress = 1;
                handle.object.updateMatrixWorld(true);
            }
            this.endMotionCohort(`${reason}:restore-authored-parent`);
            return;
        }
        // Defensive fallback only. Normal operation always uses the temporary MP3
        // cohort so the handler inherits the exact same world-space motion.
        for (const target of this.targets) {
            target.object.position.copy(target.destinationPosition);
            target.object.quaternion.copy(target.destinationQuaternion);
            target.object.userData.jamosXRMediaChromeTransitionProgress = 1;
            target.object.userData.jamosXRMediaChromeRotationTransitionProgress = 1;
            target.object.updateMatrixWorld(true);
        }
    }
    getTarget(role) {
        return this.targets.find((target) => target.role === role) ?? null;
    }
    beginMotionCohort(reason) {
        if (this.motionCohort)
            return true;
        const mp3Target = this.getTarget('mp3-player');
        const handleTarget = this.getTarget('playlist-handle');
        const mp3Player = mp3Target?.object ?? null;
        const playlistHandle = handleTarget?.object ?? null;
        const originalParent = playlistHandle?.parent ?? null;
        if (!mp3Player || !playlistHandle || !originalParent || mp3Player === playlistHandle)
            return false;
        // Attaching an ancestor below its own descendant would create a cycle.
        for (let cursor = mp3Player; cursor; cursor = cursor.parent) {
            if (cursor === playlistHandle)
                return false;
        }
        const originalSiblingIndex = originalParent.children.indexOf(playlistHandle);
        mp3Player.updateWorldMatrix(true, true);
        playlistHandle.updateWorldMatrix(true, true);
        mp3Player.attach(playlistHandle);
        playlistHandle.updateWorldMatrix(true, true);
        this.motionCohort = {
            mp3Player,
            playlistHandle,
            playlistHandleOriginalParent: originalParent,
            playlistHandleOriginalSiblingIndex: originalSiblingIndex,
            reason,
        };
        this.motionCohortAttachCount += 1;
        Object.assign(playlistHandle.userData, {
            jamosXRMediaChromeTemporaryParentAuthority: 'XRMP3PlaylistElevationController',
            jamosXRMediaChromeTemporaryParentRole: 'playlist-handle-root-and-children-only',
            jamosXRMediaChromeTemporaryParentName: mp3Player.name || mp3Player.uuid,
            jamosXRMediaChromeTemporaryParentReason: reason,
            jamosXRMediaChromeRowsComponentEnrolled: false,
        });
        return playlistHandle.parent === mp3Player;
    }
    endMotionCohort(reason) {
        const cohort = this.motionCohort;
        if (!cohort)
            return;
        const { playlistHandle, playlistHandleOriginalParent, playlistHandleOriginalSiblingIndex } = cohort;
        try {
            playlistHandle.updateWorldMatrix(true, true);
            playlistHandleOriginalParent.updateWorldMatrix(true, true);
            playlistHandleOriginalParent.attach(playlistHandle);
            const currentIndex = playlistHandleOriginalParent.children.indexOf(playlistHandle);
            if (currentIndex >= 0 && playlistHandleOriginalSiblingIndex >= 0 && currentIndex !== playlistHandleOriginalSiblingIndex) {
                playlistHandleOriginalParent.children.splice(currentIndex, 1);
                playlistHandleOriginalParent.children.splice(Math.min(playlistHandleOriginalSiblingIndex, playlistHandleOriginalParent.children.length), 0, playlistHandle);
            }
            playlistHandle.updateWorldMatrix(true, true);
            this.motionCohortRestoreCount += 1;
            Object.assign(playlistHandle.userData, {
                jamosXRMediaChromeTemporaryParentAuthority: null,
                jamosXRMediaChromeTemporaryParentRole: 'restored-authored-parent-after-finite-motion',
                jamosXRMediaChromeTemporaryParentReason: reason,
                jamosXRMediaChromeRestoredParentName: playlistHandleOriginalParent.name || playlistHandleOriginalParent.uuid,
                jamosXRMediaChromeRowsComponentEnrolled: false,
            });
        }
        finally {
            this.motionCohort = null;
        }
    }
    scheduleFrame(callback) {
        const session = this.options.getXRSession?.() ?? null;
        if (session && typeof session.requestAnimationFrame === 'function') {
            this.frameScheduler = 'xr-session';
            this.frameSchedulerSession = session;
            return session.requestAnimationFrame(callback);
        }
        if (typeof globalThis.requestAnimationFrame === 'function') {
            this.frameScheduler = 'window';
            this.frameSchedulerSession = null;
            return globalThis.requestAnimationFrame(callback);
        }
        this.frameScheduler = 'timeout';
        this.frameSchedulerSession = null;
        return setTimeout(() => callback(nowMs()), 16);
    }
    cancelTransition(reason) {
        this.transitionGeneration += 1;
        if (this.frameHandle != null) {
            if (this.frameScheduler === 'xr-session' && this.frameSchedulerSession) {
                try {
                    this.frameSchedulerSession.cancelAnimationFrame(this.frameHandle);
                }
                catch { }
            }
            else if (this.frameScheduler === 'window' && typeof globalThis.cancelAnimationFrame === 'function') {
                globalThis.cancelAnimationFrame(this.frameHandle);
            }
            else if (this.frameScheduler === 'timeout') {
                clearTimeout(this.frameHandle);
            }
        }
        this.frameHandle = null;
        this.frameScheduler = null;
        this.frameSchedulerSession = null;
        this.endMotionCohort(`${reason}:restore-handler-parent`);
        this.transitionReason = reason;
    }
}
