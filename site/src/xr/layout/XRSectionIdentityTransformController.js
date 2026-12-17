import * as THREE from 'three';
import { XR_SECTION_IDENTITY_ELEVATION_METERS } from './XRSectionIdentityElevation.js';
const DEFAULT_ABOUT_ASCENSION_METERS = 0.42;
const DEFAULT_PROJECTS_ASCENSION_METERS = 0.42;
const DEFAULT_PROJECTS_MAX_ASCENSION_METERS = 0.63;
const DEFAULT_DURATION_MS = 320;
const DEFAULT_PROJECTS_DURATION_MS = 320;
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
/** Sole position owner for the XR sectional typing surface and JAM OS badge. */
export class XRSectionIdentityTransformController {
    options;
    stateValue = 'unbound';
    aboutAscensionMetersValue;
    projectsAscensionMetersValue;
    projectsMaxAscensionMetersValue;
    developerYOffsetMetersValue = 0;
    durationMsValue;
    projectsDurationMsValue;
    aboutAscendedWanted = false;
    projectsEntryLiftWanted = false;
    projectsMaxPose = 'regular-projects';
    targets = [];
    frameHandle = null;
    frameScheduler = null;
    frameSchedulerSession = null;
    generation = 0;
    startedAtMs = 0;
    disposed = false;
    lastReason = 'constructed';
    constructor(options) {
        this.options = options;
        this.aboutAscensionMetersValue = Math.max(0, Number(options.aboutAscensionMeters) || DEFAULT_ABOUT_ASCENSION_METERS);
        this.projectsAscensionMetersValue = Math.max(0, Number(options.projectsAscensionMeters) || DEFAULT_PROJECTS_ASCENSION_METERS);
        this.projectsMaxAscensionMetersValue = Math.max(0, Number(options.projectsMaxAscensionMeters) || DEFAULT_PROJECTS_MAX_ASCENSION_METERS);
        this.durationMsValue = Math.max(1, Number(options.durationMs) || DEFAULT_DURATION_MS);
        this.projectsDurationMsValue = Math.max(1, Number(options.projectsDurationMs) || DEFAULT_PROJECTS_DURATION_MS);
    }
    get state() {
        return this.stateValue;
    }
    get composedOffsetMeters() {
        return this.resolveComposedOffsetMeters('section-typing');
    }
    setAboutAscended(ascended, reason = 'set-about-ascended', immediate = false) {
        if (this.disposed)
            return false;
        const next = !!ascended;
        if (next === this.aboutAscendedWanted && !immediate)
            return false;
        this.aboutAscendedWanted = next;
        return this.reconcile(reason, immediate);
    }
    setProjectsEntryLiftWanted(raised, reason = 'set-projects-entry-lift-wanted', immediate = false) {
        if (this.disposed)
            return false;
        const next = !!raised;
        if (next === this.projectsEntryLiftWanted && !immediate)
            return false;
        this.projectsEntryLiftWanted = next;
        return this.reconcile(reason, immediate, false, this.projectsDurationMsValue);
    }
    /** Projects spotlight-maximize channel; intentionally excludes the logo badge. */
    setProjectsMaxPose(pose, reason = 'set-projects-max-pose', immediate = false) {
        if (this.disposed)
            return false;
        const next = pose === 'maximized' ? 'maximized' : 'regular-projects';
        if (next === this.projectsMaxPose && !immediate)
            return false;
        this.projectsMaxPose = next;
        return this.reconcile(reason, immediate, false, this.durationMsValue);
    }
    setAboutAscensionMeters(value, reason = 'set-about-ascension-meters') {
        if (this.disposed)
            return false;
        const next = Math.max(0, Number(value) || 0);
        if (Math.abs(next - this.aboutAscensionMetersValue) <= EPSILON)
            return false;
        this.aboutAscensionMetersValue = next;
        return this.reconcile(reason);
    }
    setProjectsAscensionMeters(value, reason = 'set-projects-ascension-meters') {
        if (this.disposed)
            return false;
        const next = Math.max(0, Number(value) || 0);
        if (Math.abs(next - this.projectsAscensionMetersValue) <= EPSILON)
            return false;
        this.projectsAscensionMetersValue = next;
        return this.reconcile(reason, false, false, this.projectsDurationMsValue);
    }
    setDeveloperYOffsetMeters(value, reason = 'set-section-identity-developer-y') {
        if (this.disposed)
            return false;
        const next = THREE.MathUtils.clamp(Number(value) || 0, -1.2, 1.2);
        if (Math.abs(next - this.developerYOffsetMetersValue) <= EPSILON)
            return false;
        this.developerYOffsetMetersValue = next;
        return this.reconcile(reason);
    }
    adjustDeveloperYOffsetMeters(deltaMeters, reason = 'adjust-section-identity-developer-y') {
        return this.setDeveloperYOffsetMeters(this.developerYOffsetMetersValue + (Number(deltaMeters) || 0), reason);
    }
    setProjectsDurationMs(value, reason = 'set-projects-duration-ms') {
        const next = Math.max(1, Number(value) || DEFAULT_PROJECTS_DURATION_MS);
        if (Math.abs(next - this.projectsDurationMsValue) <= EPSILON)
            return false;
        this.projectsDurationMsValue = next;
        this.lastReason = reason;
        return true;
    }
    setDurationMs(value, reason = 'set-duration-ms') {
        const next = Math.max(1, Number(value) || DEFAULT_DURATION_MS);
        if (Math.abs(next - this.durationMsValue) <= EPSILON)
            return false;
        this.durationMsValue = next;
        this.lastReason = reason;
        return true;
    }
    /** Ensures newly-created roots are enrolled without creating a second pose writer. */
    reconcileTargets(reason = 'reconcile-targets', immediate = true) {
        return this.reconcile(reason, immediate, false);
    }
    refreshBaselines(reason = 'refresh-baselines', immediate = true) {
        if (!this.ensureBound(`${reason}:ensure-bound`, true))
            return false;
        return this.reconcile(reason, immediate, true);
    }
    dispose(reason = 'dispose') {
        if (this.disposed)
            return;
        this.cancel(`${reason}:cancel`);
        this.targets.length = 0;
        this.disposed = true;
        this.stateValue = 'disposed';
        this.lastReason = reason;
    }
    getReport() {
        return {
            authority: 'XRSectionIdentityTransformController',
            architecture: 'single-composite-transform-owner-for-typing-and-badge-position',
            state: this.stateValue,
            aboutAscendedWanted: this.aboutAscendedWanted,
            projectsEntryLiftWanted: this.projectsEntryLiftWanted,
            projectsMaxPose: this.projectsMaxPose,
            staticIdentityElevationMeters: XR_SECTION_IDENTITY_ELEVATION_METERS,
            aboutAscensionMeters: this.aboutAscensionMetersValue,
            projectsAscensionMeters: this.projectsAscensionMetersValue,
            projectsMaxAscensionMeters: this.projectsMaxAscensionMetersValue,
            projectsDurationMs: this.projectsDurationMsValue,
            projectsStateSharedWithAbout: false,
            developerYOffsetMeters: this.developerYOffsetMetersValue,
            composedOffsetMeters: this.composedOffsetMeters,
            compositionFormula: 'resolved-anchor-baseline + static-identity-elevation + about-ascension + projects-entry-ascension + section-typing-only-projects-max-ascension + developer-section-identity-y',
            targetRoles: this.targets.map((target) => target.role),
            targetNames: this.targets.map((target) => target.object.name || target.object.uuid),
            transformWriterCountPerTarget: 1,
            finiteTransitionActive: this.frameHandle != null,
            permanentFrameLoop: false,
            lastReason: this.lastReason,
        };
    }
    reconcile(reason, immediate = false, refreshBaselines = false, transitionDurationMs = this.durationMsValue) {
        if (!this.ensureBound(`${reason}:ensure-bound`, refreshBaselines))
            return false;
        this.recomputeDestinations(refreshBaselines);
        const already = this.targets.every((target) => target.object.position.distanceToSquared(target.destinationPosition) <= EPSILON * EPSILON);
        if (immediate || already) {
            this.cancel(`${reason}:immediate-or-settled`);
            this.applyDestination();
            this.stateValue = this.isSectionAscendedWanted() ? 'raised' : 'lowered';
            this.lastReason = reason;
            return !already || immediate;
        }
        this.beginTransition(reason, transitionDurationMs);
        return true;
    }
    ensureBound(reason, refresh = false) {
        const resolved = this.options.getTargets().filter((target) => !!target?.object);
        if (!resolved.length) {
            this.targets.length = 0;
            this.stateValue = 'unbound';
            this.lastReason = `${reason}:targets-unavailable`;
            return false;
        }
        const needsRebind = refresh
            || resolved.length !== this.targets.length
            || resolved.some((target) => !this.targets.some((bound) => bound.object === target.object && bound.role === target.role));
        if (!needsRebind)
            return true;
        this.targets = resolved.map((target) => {
            const baseline = target.resolveBaselineLocalPosition().clone();
            return {
                ...target,
                baselinePosition: baseline,
                destinationPosition: baseline.clone(),
                transitionStartPosition: target.object.position.clone(),
            };
        });
        this.recomputeDestinations(true);
        this.applyDestination();
        this.stateValue = this.isSectionAscendedWanted() ? 'raised' : 'lowered';
        this.lastReason = `${reason}:bound`;
        return true;
    }
    resolveComposedOffsetMeters(role) {
        const projectsMaxOffset = role === 'section-typing' && this.projectsMaxPose === 'maximized'
            ? this.projectsMaxAscensionMetersValue
            : 0;
        return XR_SECTION_IDENTITY_ELEVATION_METERS
            + (this.aboutAscendedWanted ? this.aboutAscensionMetersValue : 0)
            + (this.projectsEntryLiftWanted ? this.projectsAscensionMetersValue : 0)
            + projectsMaxOffset
            + this.developerYOffsetMetersValue;
    }
    resolveLocalOffset(object, worldMeters) {
        const parentScale = new THREE.Vector3(1, 1, 1);
        object.parent?.getWorldScale(parentScale);
        return worldMeters / Math.max(0.000001, Math.abs(parentScale.y));
    }
    recomputeDestinations(refreshBaselines) {
        for (const target of this.targets) {
            if (refreshBaselines)
                target.baselinePosition.copy(target.resolveBaselineLocalPosition());
            target.destinationPosition.copy(target.baselinePosition);
            const composedOffsetMeters = this.resolveComposedOffsetMeters(target.role);
            target.destinationPosition.y += this.resolveLocalOffset(target.object, composedOffsetMeters);
            Object.assign(target.object.userData, {
                jamosXRTransformAuthority: 'XRSectionIdentityTransformController:typing-and-badge-position-only',
                jamosXRTransformWriterCount: 1,
                jamosXRSectionIdentityRole: target.role,
                jamosXRSectionIdentityBaselineLocalPosition: target.baselinePosition.toArray(),
                jamosXRSectionIdentityDestinationLocalPosition: target.destinationPosition.toArray(),
                jamosXRSectionIdentityStaticElevationMeters: XR_SECTION_IDENTITY_ELEVATION_METERS,
                jamosXRSectionIdentityAboutAscensionMeters: this.aboutAscendedWanted ? this.aboutAscensionMetersValue : 0,
                jamosXRSectionIdentityProjectsAscensionMeters: this.projectsEntryLiftWanted ? this.projectsAscensionMetersValue : 0,
                jamosXRSectionIdentityProjectsEntryLiftWanted: this.projectsEntryLiftWanted,
                jamosXRSectionIdentityProjectsMaxPose: this.projectsMaxPose,
                jamosXRSectionIdentityProjectsMaxAscensionMeters: target.role === 'section-typing' && this.projectsMaxPose === 'maximized'
                    ? this.projectsMaxAscensionMetersValue
                    : 0,
                jamosXRSectionIdentityProjectsStateSharedWithAbout: false,
                jamosXRSectionIdentityDeveloperYOffsetMeters: this.developerYOffsetMetersValue,
                jamosXRSectionIdentityComposedOffsetMeters: composedOffsetMeters,
            });
        }
    }
    beginTransition(reason, transitionDurationMs = this.durationMsValue) {
        this.cancel(`${reason}:replace`);
        const generation = this.generation;
        const raising = this.targets.some((target) => target.destinationPosition.y > target.object.position.y + EPSILON);
        this.stateValue = raising ? 'raising' : 'lowering';
        this.lastReason = reason;
        this.startedAtMs = 0;
        for (const target of this.targets)
            target.transitionStartPosition.copy(target.object.position);
        const duration = transitionDurationMs;
        const frame = (timestamp) => {
            if (this.disposed || generation !== this.generation)
                return;
            const current = Number.isFinite(timestamp) ? timestamp : nowMs();
            if (this.startedAtMs <= 0)
                this.startedAtMs = current;
            const progress = THREE.MathUtils.clamp((current - this.startedAtMs) / duration, 0, 1);
            const eased = easeInOutCubic(progress);
            for (const target of this.targets) {
                target.object.position.lerpVectors(target.transitionStartPosition, target.destinationPosition, eased);
                target.object.userData.jamosXRSectionIdentityTransitionProgress = eased;
                target.object.updateMatrixWorld(true);
            }
            if (progress < 1)
                this.frameHandle = this.schedule(frame);
            else {
                this.frameHandle = null;
                this.frameScheduler = null;
                this.frameSchedulerSession = null;
                this.applyDestination();
                this.stateValue = this.isSectionAscendedWanted() ? 'raised' : 'lowered';
            }
        };
        this.frameHandle = this.schedule(frame);
    }
    isSectionAscendedWanted() {
        return this.aboutAscendedWanted || this.projectsEntryLiftWanted || this.projectsMaxPose === 'maximized';
    }
    applyDestination() {
        for (const target of this.targets) {
            target.object.position.copy(target.destinationPosition);
            target.object.userData.jamosXRSectionIdentityTransitionProgress = 1;
            target.object.updateMatrixWorld(true);
        }
    }
    schedule(callback) {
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
    cancel(reason) {
        this.generation += 1;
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
        this.lastReason = reason;
    }
}
