const DEFAULT_OPEN_DURATION_MS = 340;
const DEFAULT_CLOSE_DURATION_MS = 280;
const DEFAULT_ALTERNATIVE_DEMAGNIFY_DURATION_MS = 340;
const DEFAULT_ALTERNATIVE_COLLAPSE_DURATION_MS = 280;
const DEFAULT_ALTERNATIVE_COLLAPSED_MAGNIFICATION_MULTIPLIER = 1;
const RUNTIME_COLLAPSED_MAGNIFICATION_MULTIPLIER = 0.06;
const RUNTIME_EXPANDED_MAGNIFICATION_MULTIPLIER = 2;
function clamp(value, min, max) {
    const finite = Number(value);
    return Math.min(max, Math.max(min, Number.isFinite(finite) ? finite : min));
}
function clamp01(value) {
    return clamp(value, 0, 1);
}
function lerp(start, end, progress) {
    return start + (end - start) * clamp01(progress);
}
function easeOutCubic(value) {
    const t = clamp01(value);
    return 1 - Math.pow(1 - t, 3);
}
function easeInOutCubic(value) {
    const t = clamp01(value);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
export class XRSpatialPlaylistAnimationController {
    modeValue;
    openDurationMs;
    defaultCloseDurationMs;
    alternativeDemagnifyDurationMs;
    alternativeCollapseDurationMs;
    alternativeCollapsedScaleProgress;
    lastDirection = 'settled';
    lastSample = null;
    lastReason = 'constructed';
    constructor(options = {}) {
        this.modeValue = options.initialMode === 'alternative' ? 'alternative' : 'default';
        this.openDurationMs = Math.max(1, Number(options.openDurationMs) || DEFAULT_OPEN_DURATION_MS);
        this.defaultCloseDurationMs = Math.max(1, Number(options.defaultCloseDurationMs) || DEFAULT_CLOSE_DURATION_MS);
        this.alternativeDemagnifyDurationMs = Math.max(1, Number(options.alternativeDemagnifyDurationMs) || DEFAULT_ALTERNATIVE_DEMAGNIFY_DURATION_MS);
        this.alternativeCollapseDurationMs = Math.max(1, Number(options.alternativeCollapseDurationMs) || DEFAULT_ALTERNATIVE_COLLAPSE_DURATION_MS);
        const alternativeCollapsedMultiplier = clamp(Number(options.alternativeCollapsedMagnificationMultiplier)
            || DEFAULT_ALTERNATIVE_COLLAPSED_MAGNIFICATION_MULTIPLIER, RUNTIME_COLLAPSED_MAGNIFICATION_MULTIPLIER, RUNTIME_EXPANDED_MAGNIFICATION_MULTIPLIER);
        this.alternativeCollapsedScaleProgress = clamp01((alternativeCollapsedMultiplier - RUNTIME_COLLAPSED_MAGNIFICATION_MULTIPLIER)
            / (RUNTIME_EXPANDED_MAGNIFICATION_MULTIPLIER - RUNTIME_COLLAPSED_MAGNIFICATION_MULTIPLIER));
    }
    get mode() {
        return this.modeValue;
    }
    setMode(mode, reason = 'set-mode') {
        const next = mode === 'alternative' ? 'alternative' : 'default';
        if (next === this.modeValue)
            return false;
        this.modeValue = next;
        this.lastReason = reason;
        return true;
    }
    getDurationMs(direction, openness = 1) {
        const amount = clamp01(direction === 'opening' ? 1 - openness : openness);
        if (direction === 'opening')
            return Math.max(1, this.openDurationMs * amount);
        const total = this.modeValue === 'alternative'
            ? this.alternativeDemagnifyDurationMs + this.alternativeCollapseDurationMs
            : this.defaultCloseDurationMs;
        return Math.max(1, total * amount);
    }
    sample(input) {
        const openness = clamp01(input.openness);
        const direction = input.direction ?? 'settled';
        const transitionProgress = clamp01(input.transitionProgress ?? (direction === 'closing' ? 1 - openness : openness));
        const transitionStartOpenness = clamp01(input.transitionStartOpenness ?? (direction === 'opening' ? openness : 1));
        let scaleProgress = easeInOutCubic(openness);
        let revealProgress = easeOutCubic(openness);
        let opacityProgress = revealProgress;
        let rowRevealProgress = openness;
        let positionProgress = easeInOutCubic(openness);
        if (this.modeValue === 'alternative') {
            // The extracted master choreography begins from the authored baseline
            // magnification (1x), rather than the default runtime's near-zero 0.06x
            // magnification. The expanded endpoint remains exactly 2x.
            scaleProgress = lerp(this.alternativeCollapsedScaleProgress, 1, easeInOutCubic(openness));
        }
        if (this.modeValue === 'alternative' && direction === 'closing') {
            const total = this.alternativeDemagnifyDurationMs + this.alternativeCollapseDurationMs;
            const demagnifySplit = this.alternativeDemagnifyDurationMs / Math.max(1, total);
            const demagnifyT = clamp01(transitionProgress / Math.max(0.0001, demagnifySplit));
            const collapseT = clamp01((transitionProgress - demagnifySplit) / Math.max(0.0001, 1 - demagnifySplit));
            const startScaleProgress = lerp(this.alternativeCollapsedScaleProgress, 1, easeInOutCubic(transitionStartOpenness));
            const revealOpenness = transitionProgress <= demagnifySplit
                ? transitionStartOpenness
                : lerp(transitionStartOpenness, 0, collapseT);
            // Extracted-master choreography: magnification settles first; the authored
            // accordion, row opacity, and canonical Y/Z travel collapse afterwards.
            // transitionStartOpenness keeps reversals continuous if close is requested
            // while the opening transition is still in flight.
            scaleProgress = lerp(startScaleProgress, this.alternativeCollapsedScaleProgress, easeInOutCubic(demagnifyT));
            revealProgress = easeOutCubic(revealOpenness);
            opacityProgress = revealProgress;
            rowRevealProgress = revealOpenness;
            positionProgress = easeInOutCubic(revealOpenness);
        }
        const sample = {
            mode: this.modeValue,
            direction,
            scaleProgress: clamp01(scaleProgress),
            revealProgress: clamp01(revealProgress),
            opacityProgress: clamp01(opacityProgress),
            rowRevealProgress: clamp01(rowRevealProgress),
            positionProgress: clamp01(positionProgress),
            transitionProgress,
        };
        this.lastDirection = direction;
        this.lastSample = sample;
        this.lastReason = input.reason ?? this.lastReason;
        return sample;
    }
    getSnapshot() {
        return {
            authority: 'XRSpatialPlaylistAnimationController:subordinate-choreography-only',
            mode: this.modeValue,
            lastDirection: this.lastDirection,
            lastReason: this.lastReason,
            durationsMs: {
                open: this.openDurationMs,
                defaultClose: this.defaultCloseDurationMs,
                alternativeDemagnify: this.alternativeDemagnifyDurationMs,
                alternativeCollapse: this.alternativeCollapseDurationMs,
                alternativeCloseTotal: this.alternativeDemagnifyDurationMs + this.alternativeCollapseDurationMs,
            },
            alternativeCollapsedScaleProgress: Number(this.alternativeCollapsedScaleProgress.toFixed(6)),
            alternativeCollapsedMagnificationMultiplier: DEFAULT_ALTERNATIVE_COLLAPSED_MAGNIFICATION_MULTIPLIER,
            lastSample: this.lastSample ? { ...this.lastSample } : null,
            ownsPlaylistState: false,
            ownsVisibility: false,
            ownsHierarchy: false,
            ownsHandle: false,
            ownsCanonicalPose: false,
            ownsScrolling: false,
            ownsInput: false,
        };
    }
}
