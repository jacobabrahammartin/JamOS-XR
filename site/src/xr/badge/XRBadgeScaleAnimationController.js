import * as THREE from 'three';
export const XR_BADGE_SCALE_REQUEST_EVENT = 'jamos:xr-badge-scale-request';
export const XR_BADGE_SCALE_STATE_EVENT = 'jamos:xr-badge-scale-state';
export const XR_BADGE_BLUR_REQUEST_EVENT = 'jamos:xr-badge-blur-request';
export const XR_BADGE_BLUR_STATE_EVENT = 'jamos:xr-badge-blur-state';
function nowMs() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}
function easeInOutCubic(value) {
    return value < 0.5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2;
}
function isScaleRequestDetail(value) {
    if (!value || typeof value !== 'object')
        return false;
    const target = value.target;
    return target === 'default' || target === 'half';
}
function isBlurRequestDetail(value) {
    if (!value || typeof value !== 'object')
        return false;
    const target = value.target;
    return target === 'visible' || target === 'hidden';
}
/**
 * Two independent finite animation state machines for the XR badge.
 * Scale owns only the scale pivot. Blur-fade owns only the blur pivot and its
 * badge materials. Neither controller polls navigation or playlist state.
 */
export class XRBadgeScaleAnimationController {
    target;
    blurTarget;
    getXRSession;
    defaultScale;
    halfScale;
    durationMs;
    blurDurationMs;
    unsubscribePlaylistPresentation;
    stateValue = 'default';
    requestedTarget = 'default';
    frameHandle = null;
    frameScheduler = null;
    frameSchedulerSession = null;
    transitionGeneration = 0;
    blurStateValue = 'visible';
    requestedBlurTarget = 'visible';
    blurVisibility = 1;
    blurStrength = 0;
    blurFrameHandle = null;
    blurFrameScheduler = null;
    blurFrameSchedulerSession = null;
    blurTransitionGeneration = 0;
    materialSnapshots = new Map();
    blurEchoRoot = null;
    blurEchoes = [];
    onRequestBound = (event) => this.onRequest(event);
    onBlurRequestBound = (event) => this.onBlurRequest(event);
    onLifecycleBound = (event) => this.onLifecycle(event);
    constructor(options) {
        this.target = options.target;
        this.blurTarget = options.blurTarget ?? options.target;
        this.getXRSession = options.getXRSession ?? (() => null);
        this.defaultScale = Math.max(0.001, Number(options.defaultScale) || 1);
        this.halfScale = Math.max(0.001, Number(options.halfScale) || this.defaultScale * 0.5);
        this.durationMs = Math.max(1, Number(options.durationMs) || 320);
        this.blurDurationMs = Math.max(1, Number(options.blurDurationMs) || 420);
        this.target.scale.setScalar(this.defaultScale);
        this.blurTarget.visible = true;
        this.target.userData.jamosXRBadgeScaleAuthority = 'XRBadgeScaleAnimationController';
        this.target.userData.jamosXRBadgeScaleDefault = this.defaultScale;
        this.target.userData.jamosXRBadgeScaleHalf = this.halfScale;
        this.blurTarget.userData.jamosXRBadgeBlurAuthority = 'XRBadgeScaleAnimationController';
        this.blurTarget.userData.jamosXRBadgeBlurStyle = 'ps2-boot-soft-focus-echo';
        window.addEventListener(XR_BADGE_SCALE_REQUEST_EVENT, this.onRequestBound);
        window.addEventListener(XR_BADGE_BLUR_REQUEST_EVENT, this.onBlurRequestBound);
        window.addEventListener('jamos:xr-section-lifecycle', this.onLifecycleBound);
        this.unsubscribePlaylistPresentation = options.playlistEvents?.on('presentation-state-changed', (event) => this.onPlaylistPresentation(event)) ?? null;
        this.publishState('constructor-default');
        this.publishBlurState('constructor-visible');
        if (options.initialScaleTarget === 'half') {
            this.request('half', 'constructor-active-section-reconcile');
        }
    }
    get state() { return this.stateValue; }
    get blurState() { return this.blurStateValue; }
    scaleToHalf(reason = 'public-scale-to-half') { return this.request('half', reason); }
    scaleToDefault(reason = 'public-scale-to-default') { return this.request('default', reason); }
    blurFadeOut(reason = 'public-blur-fade-out') { return this.requestBlur('hidden', reason); }
    blurFadeIn(reason = 'public-blur-fade-in') { return this.requestBlur('visible', reason); }
    request(target, reason = 'public-request') {
        if (this.stateValue === 'disposed')
            return false;
        const destination = target === 'half' ? this.halfScale : this.defaultScale;
        if (this.requestedTarget === target) {
            if (this.frameHandle != null)
                return false;
            if (Math.abs(this.target.scale.x - destination) <= 1e-6)
                return false;
        }
        this.requestedTarget = target;
        this.beginTransition(destination, target, reason);
        return true;
    }
    requestBlur(target, reason = 'public-blur-request') {
        if (this.blurStateValue === 'disposed')
            return false;
        const destination = target === 'hidden' ? 0 : 1;
        if (this.requestedBlurTarget === target) {
            if (this.blurFrameHandle != null)
                return false;
            if (Math.abs(this.blurVisibility - destination) <= 1e-6)
                return false;
        }
        this.requestedBlurTarget = target;
        this.beginBlurTransition(destination, target, reason);
        return true;
    }
    settleDefault(reason = 'settle-default') {
        if (this.stateValue === 'disposed')
            return;
        this.cancelTransition(`${reason}:cancel`);
        this.requestedTarget = 'default';
        this.target.scale.setScalar(this.defaultScale);
        this.target.updateMatrixWorld(true);
        this.stateValue = 'default';
        this.publishState(reason);
    }
    settleBlurVisible(reason = 'settle-blur-visible') {
        if (this.blurStateValue === 'disposed')
            return;
        this.cancelBlurTransition(`${reason}:cancel`);
        this.requestedBlurTarget = 'visible';
        this.blurVisibility = 1;
        this.blurStrength = 0;
        this.blurTarget.visible = true;
        this.restoreSourceMaterials();
        this.disposeBlurEchoes();
        this.blurStateValue = 'visible';
        this.publishBlurState(reason);
    }
    dispose(reason = 'dispose') {
        if (this.stateValue === 'disposed' && this.blurStateValue === 'disposed')
            return;
        this.cancelTransition(`${reason}:cancel-scale`);
        this.cancelBlurTransition(`${reason}:cancel-blur`);
        window.removeEventListener(XR_BADGE_SCALE_REQUEST_EVENT, this.onRequestBound);
        window.removeEventListener(XR_BADGE_BLUR_REQUEST_EVENT, this.onBlurRequestBound);
        window.removeEventListener('jamos:xr-section-lifecycle', this.onLifecycleBound);
        this.unsubscribePlaylistPresentation?.();
        this.restoreSourceMaterials();
        this.disposeBlurEchoes();
        this.stateValue = 'disposed';
        this.blurStateValue = 'disposed';
        this.publishState(reason);
        this.publishBlurState(reason);
    }
    getReport() {
        return {
            authority: 'XRBadgeScaleAnimationController',
            scale: {
                state: this.stateValue,
                requestedTarget: this.requestedTarget,
                currentScale: this.target.scale.x,
                defaultScale: this.defaultScale,
                halfScale: this.halfScale,
                durationMs: this.durationMs,
                finiteTransitionActive: this.frameHandle != null,
                scheduler: this.frameScheduler,
            },
            blur: {
                state: this.blurStateValue,
                requestedTarget: this.requestedBlurTarget,
                visibility: this.blurVisibility,
                blurStrength: this.blurStrength,
                durationMs: this.blurDurationMs,
                finiteTransitionActive: this.blurFrameHandle != null,
                scheduler: this.blurFrameScheduler,
                style: 'ps2-boot-soft-focus-echo',
                materialProgramInvalidationPolicy: 'topology-at-setup-value-only-per-frame',
                perFrameMaterialNeedsUpdateWrites: 0,
            },
            permanentFrameLoop: false,
            navigationAuthorityModified: false,
            playlistAuthorityModified: false,
        };
    }
    onRequest(event) {
        const detail = event.detail;
        if (isScaleRequestDetail(detail))
            this.request(detail.target, String(detail.reason ?? 'event-request'));
    }
    onBlurRequest(event) {
        const detail = event.detail;
        if (isBlurRequestDetail(detail))
            this.requestBlur(detail.target, String(detail.reason ?? 'event-request'));
    }
    onLifecycle(event) {
        const detail = event.detail;
        if (!detail || (detail.phase !== 'prepared' && detail.phase !== 'active'))
            return;
        this.request(detail.descriptor.isProjectsDomain ? 'half' : 'default', `section-prepared:${detail.descriptor.sectionKey}:${detail.reason}`);
    }
    onPlaylistPresentation(event) {
        if (event.phase === 'opening' || event.phase === 'expanded') {
            this.requestBlur('hidden', `playlist:${event.phase}:${event.reason}`);
            return;
        }
        if (event.phase === 'closing' || event.phase === 'collapsed' || event.phase === 'inactive') {
            this.requestBlur('visible', `playlist:${event.phase}:${event.reason}`);
        }
    }
    beginTransition(destination, target, reason) {
        this.cancelTransition(`${reason}:replace`);
        const generation = this.transitionGeneration;
        const startScale = this.target.scale.x;
        const fullDistance = Math.abs(this.defaultScale - this.halfScale);
        const remainingRatio = fullDistance > 1e-6 ? Math.abs(destination - startScale) / fullDistance : 0;
        const duration = Math.max(1, this.durationMs * Math.max(0.15, remainingRatio));
        let startedAt = -1;
        this.stateValue = target === 'half' ? 'scaling-down' : 'scaling-up';
        this.publishState(reason);
        const frame = (timestamp) => {
            if (generation !== this.transitionGeneration || this.stateValue === 'disposed')
                return;
            const current = Number.isFinite(timestamp) ? timestamp : nowMs();
            if (startedAt < 0)
                startedAt = current;
            const progress = THREE.MathUtils.clamp((current - startedAt) / duration, 0, 1);
            this.target.scale.setScalar(THREE.MathUtils.lerp(startScale, destination, easeInOutCubic(progress)));
            this.target.updateMatrixWorld(true);
            if (progress < 1) {
                this.frameHandle = this.scheduleScaleFrame(frame);
                return;
            }
            this.frameHandle = null;
            this.frameScheduler = null;
            this.frameSchedulerSession = null;
            this.target.scale.setScalar(destination);
            this.target.updateMatrixWorld(true);
            this.stateValue = target === 'half' ? 'half' : 'default';
            this.publishState(`${reason}:complete`);
        };
        this.frameHandle = this.scheduleScaleFrame(frame);
    }
    beginBlurTransition(destination, target, reason) {
        this.cancelBlurTransition(`${reason}:replace`);
        this.captureSourceMaterials();
        this.buildBlurEchoes();
        const generation = this.blurTransitionGeneration;
        const startVisibility = this.blurVisibility;
        const remainingRatio = Math.abs(destination - startVisibility);
        const duration = Math.max(1, this.blurDurationMs * Math.max(0.18, remainingRatio));
        let startedAt = -1;
        this.blurTarget.visible = true;
        this.blurStateValue = target === 'hidden' ? 'blurring-out' : 'blurring-in';
        this.publishBlurState(reason);
        const frame = (timestamp) => {
            if (generation !== this.blurTransitionGeneration || this.blurStateValue === 'disposed')
                return;
            const current = Number.isFinite(timestamp) ? timestamp : nowMs();
            if (startedAt < 0)
                startedAt = current;
            const progress = THREE.MathUtils.clamp((current - startedAt) / duration, 0, 1);
            const eased = easeInOutCubic(progress);
            this.blurVisibility = THREE.MathUtils.lerp(startVisibility, destination, eased);
            this.blurStrength = Math.sin(Math.PI * progress);
            this.applyBlurFrame(this.blurVisibility, this.blurStrength);
            if (progress < 1) {
                this.blurFrameHandle = this.scheduleBlurFrame(frame);
                return;
            }
            this.blurFrameHandle = null;
            this.blurFrameScheduler = null;
            this.blurFrameSchedulerSession = null;
            this.blurVisibility = destination;
            this.blurStrength = 0;
            if (target === 'hidden') {
                this.applySourceOpacity(0);
                this.blurTarget.visible = false;
                this.blurStateValue = 'hidden';
            }
            else {
                this.blurTarget.visible = true;
                this.restoreSourceMaterials();
                this.blurStateValue = 'visible';
            }
            this.disposeBlurEchoes();
            this.publishBlurState(`${reason}:complete`);
        };
        this.blurFrameHandle = this.scheduleBlurFrame(frame);
    }
    captureSourceMaterials() {
        this.blurTarget.traverse((object) => {
            if (object.userData?.jamosXRBadgeBlurEcho === true)
                return;
            const mesh = object;
            const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
            for (const material of materials) {
                if (this.materialSnapshots.has(material))
                    continue;
                const opacity = 'opacity' in material ? Number(material.opacity) : 1;
                const transparent = 'transparent' in material ? !!material.transparent : false;
                const depthWrite = 'depthWrite' in material ? !!material.depthWrite : true;
                this.materialSnapshots.set(material, { opacity, transparent, depthWrite });
            }
        });
    }
    applySourceOpacity(visibility) {
        const clamped = THREE.MathUtils.clamp(visibility, 0, 1);
        for (const [material, snapshot] of this.materialSnapshots) {
            if ('transparent' in material)
                material.transparent = clamped < 0.999 || snapshot.transparent;
            if ('opacity' in material)
                material.opacity = snapshot.opacity * clamped;
            if ('depthWrite' in material)
                material.depthWrite = clamped >= 0.999 ? snapshot.depthWrite : false;
            // PASS69.509 renderer-state firewall: opacity/transparent/depthWrite
            // are live render values here. Do not invalidate the material program
            // on every blur-animation frame.
        }
    }
    restoreSourceMaterials() {
        for (const [material, snapshot] of this.materialSnapshots) {
            if ('opacity' in material)
                material.opacity = snapshot.opacity;
            if ('transparent' in material)
                material.transparent = snapshot.transparent;
            if ('depthWrite' in material)
                material.depthWrite = snapshot.depthWrite;
        }
        this.materialSnapshots.clear();
    }
    buildBlurEchoes() {
        this.disposeBlurEchoes();
        const sourceChildren = this.blurTarget.children.filter((child) => child.userData?.jamosXRBadgeBlurEcho !== true);
        if (!sourceChildren.length)
            return;
        const root = new THREE.Group();
        root.name = 'XRJamosBadgePS2BlurEchoRoot';
        root.userData.jamosXRBadgeBlurEcho = true;
        root.renderOrder = this.blurTarget.renderOrder - 1;
        this.blurTarget.add(root);
        this.blurEchoRoot = root;
        const specs = [
            { weight: 0.18, expansion: 0.028, zOffset: -0.004 },
            { weight: 0.12, expansion: 0.052, zOffset: -0.008 },
            { weight: 0.07, expansion: 0.082, zOffset: -0.014 },
        ];
        for (const spec of specs) {
            const echoRoot = new THREE.Group();
            echoRoot.userData.jamosXRBadgeBlurEcho = true;
            const materials = [];
            for (const sourceChild of sourceChildren) {
                const clone = sourceChild.clone(true);
                clone.traverse((object) => {
                    object.userData = { ...(object.userData ?? {}), jamosXRBadgeBlurEcho: true };
                    const mesh = object;
                    if (!mesh.material)
                        return;
                    if (Array.isArray(mesh.material)) {
                        mesh.material = mesh.material.map((material) => {
                            const cloned = material.clone();
                            cloned.transparent = true;
                            cloned.depthWrite = false;
                            cloned.opacity = 0;
                            materials.push(cloned);
                            return cloned;
                        });
                    }
                    else {
                        const cloned = mesh.material.clone();
                        cloned.transparent = true;
                        cloned.depthWrite = false;
                        cloned.opacity = 0;
                        mesh.material = cloned;
                        materials.push(cloned);
                    }
                });
                echoRoot.add(clone);
            }
            root.add(echoRoot);
            this.blurEchoes.push({ root: echoRoot, materials, ...spec });
        }
    }
    applyBlurFrame(visibility, strength) {
        this.applySourceOpacity(visibility);
        for (const echo of this.blurEchoes) {
            const expansion = 1 + echo.expansion * strength;
            echo.root.scale.set(expansion, expansion, 1);
            echo.root.position.z = echo.zOffset * strength;
            for (const material of echo.materials) {
                material.opacity = echo.weight * strength * (0.35 + 0.65 * visibility);
            }
        }
        this.blurTarget.updateMatrixWorld(true);
    }
    disposeBlurEchoes() {
        if (this.blurEchoRoot)
            this.blurTarget.remove(this.blurEchoRoot);
        for (const echo of this.blurEchoes) {
            for (const material of echo.materials)
                material.dispose();
        }
        this.blurEchoes = [];
        this.blurEchoRoot = null;
    }
    scheduleScaleFrame(callback) {
        const scheduled = this.scheduleFrame(callback);
        this.frameScheduler = scheduled.scheduler;
        this.frameSchedulerSession = scheduled.session;
        return scheduled.handle;
    }
    scheduleBlurFrame(callback) {
        const scheduled = this.scheduleFrame(callback);
        this.blurFrameScheduler = scheduled.scheduler;
        this.blurFrameSchedulerSession = scheduled.session;
        return scheduled.handle;
    }
    scheduleFrame(callback) {
        const session = this.getXRSession();
        if (session && typeof session.requestAnimationFrame === 'function') {
            return { handle: session.requestAnimationFrame(callback), scheduler: 'xr-session', session };
        }
        if (typeof globalThis.requestAnimationFrame === 'function') {
            return { handle: globalThis.requestAnimationFrame(callback), scheduler: 'window', session: null };
        }
        return {
            handle: setTimeout(() => callback(nowMs()), 16),
            scheduler: 'timeout',
            session: null,
        };
    }
    cancelTransition(reason) {
        this.transitionGeneration += 1;
        this.cancelScheduledFrame(this.frameHandle, this.frameScheduler, this.frameSchedulerSession);
        this.frameHandle = null;
        this.frameScheduler = null;
        this.frameSchedulerSession = null;
        this.target.userData.jamosXRBadgeScaleLastCancelReason = reason;
    }
    cancelBlurTransition(reason) {
        this.blurTransitionGeneration += 1;
        this.cancelScheduledFrame(this.blurFrameHandle, this.blurFrameScheduler, this.blurFrameSchedulerSession);
        this.blurFrameHandle = null;
        this.blurFrameScheduler = null;
        this.blurFrameSchedulerSession = null;
        this.blurTarget.userData.jamosXRBadgeBlurLastCancelReason = reason;
    }
    cancelScheduledFrame(handle, scheduler, session) {
        if (handle == null)
            return;
        if (scheduler === 'xr-session' && session) {
            try {
                session.cancelAnimationFrame(handle);
            }
            catch { }
        }
        else if (scheduler === 'window' && typeof globalThis.cancelAnimationFrame === 'function') {
            globalThis.cancelAnimationFrame(handle);
        }
        else if (scheduler === 'timeout') {
            clearTimeout(handle);
        }
    }
    publishState(reason) {
        const detail = Object.freeze({
            state: this.stateValue,
            target: this.requestedTarget,
            scale: this.target.scale.x,
            reason,
            timestampMs: nowMs(),
        });
        this.target.userData.jamosXRBadgeScaleState = detail.state;
        this.target.userData.jamosXRBadgeScaleTarget = detail.target;
        this.target.userData.jamosXRBadgeScaleValue = detail.scale;
        try {
            window.dispatchEvent(new CustomEvent(XR_BADGE_SCALE_STATE_EVENT, { detail }));
        }
        catch { }
    }
    publishBlurState(reason) {
        const detail = Object.freeze({
            state: this.blurStateValue,
            target: this.requestedBlurTarget,
            visibility: this.blurVisibility,
            blurStrength: this.blurStrength,
            reason,
            timestampMs: nowMs(),
        });
        this.blurTarget.userData.jamosXRBadgeBlurState = detail.state;
        this.blurTarget.userData.jamosXRBadgeBlurTarget = detail.target;
        this.blurTarget.userData.jamosXRBadgeBlurVisibility = detail.visibility;
        this.blurTarget.userData.jamosXRBadgeBlurStrength = detail.blurStrength;
        try {
            window.dispatchEvent(new CustomEvent(XR_BADGE_BLUR_STATE_EVENT, { detail }));
        }
        catch { }
    }
}
export function requestXRBadgeScale(target, reason = 'api-request') {
    const detail = Object.freeze({ target, reason });
    window.dispatchEvent(new CustomEvent(XR_BADGE_SCALE_REQUEST_EVENT, { detail }));
}
export function requestXRBadgeBlur(target, reason = 'api-request') {
    const detail = Object.freeze({ target, reason });
    window.dispatchEvent(new CustomEvent(XR_BADGE_BLUR_REQUEST_EVENT, { detail }));
}
