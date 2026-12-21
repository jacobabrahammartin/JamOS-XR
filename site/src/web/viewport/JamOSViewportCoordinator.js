// #region Immutable layout geometry and presentation policy
export const VIEWPORT_PHASE = Object.freeze({
    STABLE: 'stable',
    PORTRAIT_BLOCKED: 'portrait-blocked',
    SETTLING: 'settling',
    COMMITTING: 'committing',
    VALIDATING: 'validating',
    RECOVERING: 'recovering',
    SUSPENDED: 'suspended',
    FAILED: 'failed',
});
export const VIEWPORT_POLICY = Object.freeze({
    HANDHELD_LANDSCAPE: 'handheld-landscape',
    DESKTOP: 'desktop',
    XR_BROWSER: 'xr-browser',
    IMMERSIVE: 'immersive',
});

const positive = value => Number.isFinite(value) && value > 0;
const dimension = value => positive(value) ? Math.round(value) : 0;
const aspectOrientation = (w, h) => !positive(w) || !positive(h) ? 'unknown'
    : w > h ? 'landscape' : h > w ? 'portrait' : 'square';

export function resolveNativeOrientation(type, legacyAngle) {
    const prefix = String(type ?? '').split('-')[0];
    return prefix === 'portrait' || prefix === 'landscape' ? prefix
        : Number.isFinite(legacyAngle) ? Math.abs(legacyAngle) % 180 === 90 ? 'landscape' : 'portrait'
        : 'unknown';
}

/** CSS canvas size is independent of drawing-buffer pixels and WAAPI transforms.
 * VisualViewport is deliberately not the camera viewport (IME/pinch zoom).
 */
export function createViewportSnapshot({
    innerWidth, innerHeight, canvasWidth, canvasHeight, pixelRatio,
    nativeOrientation = 'unknown', nativeType = '', angle = 0,
    policy = VIEWPORT_POLICY.DESKTOP, presentation = 'windowed', presentationGeneration = 0,
    startupVisualViewport = null, allowPortrait = false,
    previousGeometry = null, inputViewport = "scene",
}) {
    const width = dimension(positive(canvasWidth) ? canvasWidth : innerWidth);
    const height = dimension(positive(canvasHeight) ? canvasHeight : innerHeight);
    const innerW = dimension(innerWidth), innerH = dimension(innerHeight);
    const boxOrientation = aspectOrientation(width, height);
    const innerOrientation = aspectOrientation(innerW, innerH);
    const valid = positive(width) && positive(height) && positive(innerW) && positive(innerH);
    const handheld = policy === VIEWPORT_POLICY.HANDHELD_LANDSCAPE;
    const portraitEnabled = handheld && allowPortrait;
    // The canvas box, not possibly delayed native orientation metadata, owns
    // the pixels being presented. A same-width editing resize is not rotation.
    const editingAxis = inputViewport === "editing" && previousGeometry?.allowPortrait
        && Math.abs(width - previousGeometry.width) <= 2 ? previousGeometry.orientation : null;
    const orientation = portraitEnabled
        ? editingAxis ?? (boxOrientation === "square" ? previousGeometry?.orientation ?? (nativeOrientation === "unknown" ? "portrait" : nativeOrientation) : boxOrientation)
        : boxOrientation;
    const blocked = handheld && !portraitEnabled && (nativeOrientation === 'portrait' || (valid && (orientation !== 'landscape' || innerOrientation !== 'landscape')));
    const settledPortrait = handheld && !portraitEnabled && orientation === 'portrait' && innerOrientation === 'portrait' && nativeOrientation !== 'landscape';
    const ready = valid && (!handheld || portraitEnabled
        || (orientation === 'landscape' && innerOrientation === 'landscape' && nativeOrientation !== 'portrait'));
    const ratio = positive(pixelRatio) ? pixelRatio : 1;
    const visual = handheld && startupVisualViewport;
    const visualWidth = dimension(visual?.width);
    const visualHeight = dimension(visual?.height);
    const reportedTop = Math.max(0, Math.round(Number(visual?.offsetTop) || 0));
    const coherent = (portraitEnabled ? visualWidth > 0 && aspectOrientation(visualWidth, visualHeight) === orientation : visualWidth > visualHeight) && visualHeight > 0 && Math.abs(visualWidth - innerW) <= 2
        && Math.abs(visual?.scale - 1) <= .01 && reportedTop < Math.min(height, innerH);
    const visibleTop = coherent ? reportedTop : 0;
    const visibleBottom = Math.min(height, innerH, coherent ? visibleTop + visualHeight : Infinity);
    const startup = visibleBottom > visibleTop && handheld ? Object.freeze({
        width: Math.min(width, innerW), height: visibleBottom - visibleTop,
        left: 0, right: Math.min(width, innerW), top: visibleTop, bottom: visibleBottom,
    }) : null;
    const key = [width, height, innerW, innerH, ratio, policy, portraitEnabled, orientation, presentation, presentationGeneration,
        startup?.top ?? 0, startup?.bottom ?? 0,
        handheld ? nativeOrientation : '', handheld ? nativeType : '', handheld ? angle : 0].join('|');
    return Object.freeze({
        width, height, top: 0, left: 0, right: width, bottom: height,
        innerWidth: innerW, innerHeight: innerH, pixelRatio: ratio, orientation, boxOrientation,
        nativeOrientation, policy, allowPortrait: portraitEnabled, presentation, presentationGeneration, startup, key, blocked, settledPortrait, ready,
    });
}
// #endregion

// #region Single finite transaction scheduler
// Ordinary resizes retain their trailing debounce. Only an unresolved,
// covered handheld transition can request recovery without a browser event.
const STABLE_SAMPLES = 2;
const MAX_SETTLE_SAMPLES = 12;
const MAX_VALIDATION_ATTEMPTS = 3;
const RESIZE_QUIET_MS = 150;
const COVERED_RECOVERY_MS = 250;
const forcedReasons = new Set(['initial', 'pageshow', 'resume', 'immersive-exit', 'boot-complete', 'presentation', 'geometry-recovery', 'render-geometry-drift']);
const transitionReasons = new Set(['orientation', 'screen-orientation', 'fullscreen']);

export class JamOSViewportCoordinator {
    constructor({ read, apply, validate, present, invalidate = () => {}, publish = () => {},
        requestFrame, cancelFrame, setTimer, clearTimer }) {
        Object.assign(this, { read, apply, validate, present, invalidate, publish,
            requestFrame, cancelFrame, setTimer, clearTimer });
        this.phase = VIEWPORT_PHASE.SUSPENDED;
        this.revision = 0;
        this.committed = null;
        this.candidate = null;
        this.applying = null;
        this.applied = null;
        this.frame = null;
        this.timer = null;
        this.cover = 'hidden';
        this.samples = 0;
        this.matches = 0;
        this.reason = 'initial';
        this.error = null;
        this.recoveryRevision = null;
        this.validationAttempts = 0;
        this.confirmedKey = null;
    }

    get geometry() { return this.applying ?? this.applied ?? this.committed; }
    get report() {
        return Object.freeze({ phase: this.phase, revision: this.revision, reason: this.reason,
            cover: this.cover, committed: this.committed, applied: this.geometry, pending: this.candidate, error: this.error });
    }

    status(phase, cover = this.cover) {
        this.phase = phase;
        this.cover = cover;
        this.present(cover, this.candidate ?? this.committed);
        this.publish(this.report);
    }
    cancel() {
        this.frame !== null && this.cancelFrame(this.frame);
        this.timer !== null && this.clearTimer(this.timer);
        this.frame = this.timer = null;
    }
    fresh(snapshot, reason) {
        this.cancel();
        this.revision += 1;
        this.reason = reason;
        this.candidate = snapshot;
        this.confirmedKey = null;
        // A superseded validation does not undo the camera/renderer write.
        // Preserve the last applied geometry until a newer transaction writes it.
        this.applied = snapshot.allowPortrait ? this.applied : null;
        this.matches = this.samples = this.validationAttempts = 0;
        this.error = null;
        this.invalidate(this.revision);
        return this.revision;
    }

    notify(reason = 'resize') {
        const snapshot = this.read();
        const action = snapshot.policy === VIEWPORT_POLICY.IMMERSIVE ? 'suspend'
            : snapshot.settledPortrait ? 'block'
            : this.phase === VIEWPORT_PHASE.STABLE && snapshot.key === this.committed?.key && !forcedReasons.has(reason) && !transitionReasons.has(reason) ? 'ignore'
            : (this.phase === VIEWPORT_PHASE.SETTLING || this.phase === VIEWPORT_PHASE.RECOVERING)
                && snapshot.key === this.candidate?.key && !forcedReasons.has(reason) && !transitionReasons.has(reason) ? 'ignore'
            : this.phase === VIEWPORT_PHASE.VALIDATING && snapshot.key === this.candidate?.key && !forcedReasons.has(reason) ? 'ignore'
            : 'settle';
        return ({
            suspend: () => {
                this.phase !== VIEWPORT_PHASE.SUSPENDED && this.fresh(snapshot, reason);
                this.status(VIEWPORT_PHASE.SUSPENDED, 'hidden');
            },
            block: () => {
                (this.phase !== VIEWPORT_PHASE.PORTRAIT_BLOCKED || snapshot.key !== this.candidate?.key)
                    && this.fresh(snapshot, reason);
                this.status(VIEWPORT_PHASE.PORTRAIT_BLOCKED, snapshot.nativeOrientation === 'landscape' ? 'restoring' : 'portrait');
            },
            ignore: () => undefined,
            settle: () => this.begin(snapshot, reason),
        })[action]();
    }

    begin(snapshot, reason) {
        const live = this.geometry;
        const immediate = snapshot.allowPortrait && snapshot.ready && live
            && (reason === "render-geometry-drift" || live.width !== snapshot.width || live.height !== snapshot.height
                || live.orientation !== snapshot.orientation || live.pixelRatio !== snapshot.pixelRatio);
        const covered = this.cover !== 'hidden' || snapshot.blocked ||
            (snapshot.policy === VIEWPORT_POLICY.HANDHELD_LANDSCAPE && !snapshot.allowPortrait && transitionReasons.has(reason));
        const urgent = covered || transitionReasons.has(reason) || forcedReasons.has(reason);
        const revision = this.fresh(snapshot, reason);
        // Do not expose an old drawing buffer while a new CSS box is painted.
        // Initial boot still uses the established deferred initialization path.
        switch (immediate ? "apply" : "settle") {
            case "apply":
                this.cover = 'hidden';
                return this.commit(revision, snapshot);
            default:
                this.status(VIEWPORT_PHASE.SETTLING, covered ? 'restoring' : 'hidden');
        }
        const sample = () => this.queueSample(revision);
        urgent ? sample() : (this.timer = this.setTimer(() => {
            revision === this.revision && (this.timer = null, sample());
        }, RESIZE_QUIET_MS));
    }

    queueSample(revision) {
        this.frame = this.requestFrame(() => {
            revision === this.revision && (this.frame = null, this.sample(revision));
        });
    }

    sample(revision) {
        const next = this.read();
        const needsConfirmation = this.cover !== 'hidden' && !next.allowPortrait && next.policy === VIEWPORT_POLICY.HANDHELD_LANDSCAPE
            && this.confirmedKey !== next.key;
        const action = next.policy === VIEWPORT_POLICY.IMMERSIVE || next.settledPortrait ? 'notify'
            : next.key !== this.candidate?.key ? 'replace'
            : next.ready && this.matches + 1 >= STABLE_SAMPLES ? (needsConfirmation ? 'confirm' : 'commit')
            : this.samples + 1 >= MAX_SETTLE_SAMPLES ? 'wait'
            : 'continue';
        return ({
            notify: () => this.notify(this.reason),
            replace: () => this.replaceCandidate(next),
            commit: () => this.commit(revision, next),
            confirm: () => this.confirm(revision, next),
            wait: () => this.pauseSampling(revision, next),
            continue: () => {
                this.samples += 1;
                this.matches = next.ready ? this.matches + 1 : 0;
                this.queueSample(revision);
            },
        })[action]();
    }

    confirm(revision, snapshot) {
        this.timer = this.setTimer(() => {
            revision === this.revision && this.confirmCurrentCandidate(revision, snapshot);
        }, RESIZE_QUIET_MS);
    }

    confirmCurrentCandidate(revision, snapshot) {
        this.timer = null;
        const current = this.read();
        switch (current.key) {
            case snapshot.key:
                this.confirmedKey = current.key;
                return this.sample(revision);
            default:
                return this.replaceCandidate(current);
        }
    }

    replaceCandidate(next) {
        // A browser can update native orientation/box metrics without another
        // notification. Bound sampling across these intermediate candidates.
        const live = this.geometry;
        const changed = next.allowPortrait && next.ready && live
            && (live.width !== next.width || live.height !== next.height || live.orientation !== next.orientation);
        switch (changed) {
            case true: return this.begin(next, this.reason);
        }
        const samples = this.samples + 1;
        const revision = this.fresh(next, this.reason);
        this.samples = samples;
        this.status(VIEWPORT_PHASE.SETTLING, next.blocked || this.cover !== 'hidden' ? 'restoring' : 'hidden');
        return samples >= MAX_SETTLE_SAMPLES
            ? this.pauseSampling(revision, next)
            : this.queueSample(revision);
    }

    pauseSampling(revision, snapshot) {
        switch (snapshot.policy === VIEWPORT_POLICY.HANDHELD_LANDSCAPE && (this.cover !== 'hidden' || snapshot.allowPortrait)) {
            case true:
                this.status(VIEWPORT_PHASE.RECOVERING, snapshot.allowPortrait ? 'hidden' : 'restoring');
                return this.queueCoveredRecovery(revision);
            default:
                this.error = 'geometry-not-settled';
                return this.status(VIEWPORT_PHASE.FAILED);
        }
    }

    queueCoveredRecovery(revision) {
        this.timer = this.setTimer(() => {
            revision === this.revision && this.checkCoveredRecovery(revision);
        }, COVERED_RECOVERY_MS);
    }

    checkCoveredRecovery(revision) {
        this.timer = null;
        const snapshot = this.read();
        const resume = snapshot.policy !== VIEWPORT_POLICY.HANDHELD_LANDSCAPE
            || snapshot.settledPortrait || snapshot.ready;
        return resume ? this.notify('geometry-recovery') : this.queueCoveredRecovery(revision);
    }

    commit(revision, snapshot) {
        this.applying = snapshot;
        this.status(VIEWPORT_PHASE.COMMITTING);
        try {
            this.apply(snapshot, { revision, covered: this.cover !== 'hidden' });
        } catch (error) {
            this.applying = null;
            this.error = String(error?.message ?? error);
            return this.status(VIEWPORT_PHASE.FAILED);
        }
        this.applying = null;
        // The next paint must still represent precisely the applied revision.
        // Keep the applied snapshot available to route solvers until validation.
        this.applied = snapshot;
        this.status(VIEWPORT_PHASE.VALIDATING);
        this.queueValidation(revision, snapshot);
    }

    queueValidation(revision, snapshot) {
        this.frame = this.requestFrame(() => {
            revision === this.revision && (this.frame = null, this.finish(revision, snapshot));
        });
    }

    finish(revision, snapshot) {
        const current = this.read();
        const changed = current.key !== snapshot.key || current.blocked || !current.ready;
        try {
            const result = changed ? 'viewport-changed' : this.validate(snapshot, revision);
            switch (result) {
                case 'viewport-changed':
                    return this.notify('validation-change');
                case true:
                case 'valid':
                    this.committed = snapshot;
                    this.applied = this.candidate = null;
                    return this.status(VIEWPORT_PHASE.STABLE, 'hidden');
                default:
                    return this.recover(revision, snapshot, result);
            }
        } catch (error) {
            this.error = String(error?.message ?? error);
            return this.status(VIEWPORT_PHASE.FAILED);
        }
    }

    recover(revision, snapshot, result) {
        this.validationAttempts += 1;
        const action = this.validationAttempts < MAX_VALIDATION_ATTEMPTS ? 'sample' : 'resolve';
        switch (action) {
            case 'sample':
                return this.queueValidation(revision, snapshot);
            default:
                return this.resolveValidationFailure(revision, snapshot, result);
        }
    }

    resolveValidationFailure(revision, snapshot, result) {
        const failure = typeof result === 'string' ? result : 'layout-validation-failed';
        const canReapply = typeof result === 'string' && this.recoveryRevision !== revision;
        switch (canReapply) {
            case true:
                this.recoveryRevision = revision;
                this.validationAttempts = 0;
                return this.commit(revision, snapshot);
            default:
                this.error = failure;
                return this.status(VIEWPORT_PHASE.FAILED);
        }
    }

    dispose() {
        this.cancel();
        this.revision += 1;
        this.status(VIEWPORT_PHASE.SUSPENDED, 'hidden');
    }
}
// #endregion
