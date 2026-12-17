const DEFAULT_TRANSITION_DURATION_MS = 360;
const MIN_RETARGET_DURATION_MS = 72;
const SCALE_EPSILON = 0.000001;
const normalizeRouteKey = (value) => String(value || 'home')
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '')
    .replace(/[_\s]+/g, '-');
const clamp01 = (value) => Math.max(0, Math.min(1, Number(value) || 0));
const easeInOutCubic = (value) => {
    const t = clamp01(value);
    return t < 0.5
        ? 4 * t * t * t
        : 1 - (Math.pow(-2 * t + 2, 3) / 2);
};
export function isXRSpotlightScaleEligibleRoute(routeKey) {
    const normalized = normalizeRouteKey(routeKey);
    if (!normalized || normalized === 'home' || normalized.startsWith('home/'))
        return false;
    if (normalized === 'about' || normalized === 'about-me' || normalized === 'aboutme' || normalized.startsWith('about/'))
        return false;
    // PASS69.370 — Projects and every Projects subsection are restored to the
    // shared whole-card scale authority. Project video/poster scale remains an
    // independent presentation channel and is compensated separately.
    return true;
}
/**
 * PASS69.295 finite spotlight-scale presentation authority.
 *
 * Commands select one immutable endpoint. update() advances the visible scalar
 * only while a transition is active; callers use resolveScaleMultiplier() to
 * compose that scalar with the current spotlight weighting. There is no timer,
 * permanent frame loop, per-card state, or direct endpoint write in a button
 * handler. A reversal begins from the currently rendered scalar.
 */
export class XRSpotlightScaleModeController {
    mode = 'default';
    phase = 'default';
    stage = 'retained';
    routeKey = 'home';
    spotlightIndex = null;
    cardCount = 0;
    revision = 0;
    lastReason = 'constructed';
    maximizedScaleMultiplier;
    baseTransitionDurationMs;
    currentScaleMultiplier = 1;
    targetScaleMultiplier = 1;
    transitionStartScaleMultiplier = 1;
    transitionElapsedSeconds = 0;
    transitionDurationSeconds = 0;
    transitionProgress = 1;
    animationActive = false;
    transitionReason = 'constructed';
    snapshotListeners = new Set();
    constructor(maximizedScaleMultiplier = 2, transitionDurationMs = DEFAULT_TRANSITION_DURATION_MS) {
        this.maximizedScaleMultiplier = Number.isFinite(maximizedScaleMultiplier)
            ? Math.max(1, maximizedScaleMultiplier)
            : 2;
        this.baseTransitionDurationMs = Number.isFinite(transitionDurationMs)
            ? Math.max(MIN_RETARGET_DURATION_MS, transitionDurationMs)
            : DEFAULT_TRANSITION_DURATION_MS;
    }
    normalizeContext(context) {
        const routeKey = normalizeRouteKey(context.routeKey);
        const cardCount = Math.max(0, Math.round(Number(context.cardCount) || 0));
        const rawIndex = context.spotlightIndex;
        const spotlightIndex = rawIndex == null || !Number.isFinite(rawIndex) || cardCount <= 0
            ? null
            : Math.max(0, Math.min(cardCount - 1, Math.round(rawIndex)));
        return {
            routeKey,
            spotlightIndex,
            cardCount,
            eligible: isXRSpotlightScaleEligibleRoute(routeKey),
        };
    }
    applyContextFields(context) {
        const normalized = this.normalizeContext(context);
        const changed = normalized.routeKey !== this.routeKey
            || normalized.spotlightIndex !== this.spotlightIndex
            || normalized.cardCount !== this.cardCount;
        this.routeKey = normalized.routeKey;
        this.spotlightIndex = normalized.spotlightIndex;
        this.cardCount = normalized.cardCount;
        return changed;
    }
    endpointForMode(mode) {
        return mode === 'maximized' ? this.maximizedScaleMultiplier : 1;
    }
    settledPhaseForMode(mode) {
        return mode === 'maximized' ? 'maximized' : 'default';
    }
    transitionPhaseForMode(mode) {
        return mode === 'maximized' ? 'maximizing' : 'restoring-default';
    }
    publish(snapshot = this.getSnapshot()) {
        this.snapshotListeners.forEach((listener) => listener(snapshot));
        return snapshot;
    }
    beginTransition(mode, reason) {
        const target = this.endpointForMode(mode);
        const distance = Math.abs(target - this.currentScaleMultiplier);
        this.mode = mode;
        this.targetScaleMultiplier = target;
        this.transitionStartScaleMultiplier = this.currentScaleMultiplier;
        this.transitionElapsedSeconds = 0;
        this.transitionProgress = 0;
        this.transitionReason = reason;
        this.lastReason = reason;
        if (distance <= SCALE_EPSILON) {
            this.currentScaleMultiplier = target;
            this.phase = this.settledPhaseForMode(mode);
            this.stage = 'transition-settled';
            this.animationActive = false;
            this.transitionDurationSeconds = 0;
            this.transitionProgress = 1;
            this.revision += 1;
            return this.publish();
        }
        const fullDistance = Math.max(SCALE_EPSILON, this.maximizedScaleMultiplier - 1);
        const distanceRatio = clamp01(distance / fullDistance);
        const durationMs = Math.max(MIN_RETARGET_DURATION_MS, this.baseTransitionDurationMs * distanceRatio);
        this.transitionDurationSeconds = durationMs / 1000;
        this.phase = this.transitionPhaseForMode(mode);
        this.stage = 'transition-started';
        this.animationActive = true;
        this.revision += 1;
        return this.publish();
    }
    subscribe(listener) {
        this.snapshotListeners.add(listener);
        listener(this.getSnapshot());
        return () => {
            this.snapshotListeners.delete(listener);
        };
    }
    syncContext(context, reason = 'context-sync') {
        const contextChanged = this.applyContextFields(context);
        const eligible = isXRSpotlightScaleEligibleRoute(this.routeKey);
        if (!eligible && (this.mode !== 'default' || this.targetScaleMultiplier !== 1)) {
            return this.beginTransition('default', `${reason}:ineligible-route-default`);
        }
        this.lastReason = reason;
        this.stage = contextChanged ? 'context-synced' : 'retained';
        if (contextChanged)
            this.revision += 1;
        return this.publish();
    }
    setMode(mode, context, reason = 'mode-change') {
        const contextChanged = this.applyContextFields(context);
        const requested = mode === 'maximized' ? 'maximized' : 'default';
        const nextMode = isXRSpotlightScaleEligibleRoute(this.routeKey) ? requested : 'default';
        const target = this.endpointForMode(nextMode);
        if (nextMode === this.mode && Math.abs(this.targetScaleMultiplier - target) <= SCALE_EPSILON) {
            this.lastReason = reason;
            this.stage = contextChanged ? 'context-synced' : 'retained';
            if (contextChanged)
                this.revision += 1;
            return this.publish();
        }
        return this.beginTransition(nextMode, reason);
    }
    /**
     * Advances only an active finite scale transition. Returns true when the
     * visible multiplier changed on this call. Settlement publishes one final
     * snapshot; intermediate frames intentionally do not fan out state events.
     */
    update(deltaSeconds) {
        if (!this.animationActive)
            return false;
        const safeDelta = Math.max(0, Math.min(0.1, Number(deltaSeconds) || 0));
        if (safeDelta <= 0)
            return false;
        const previous = this.currentScaleMultiplier;
        this.transitionElapsedSeconds += safeDelta;
        const duration = Math.max(SCALE_EPSILON, this.transitionDurationSeconds);
        this.transitionProgress = clamp01(this.transitionElapsedSeconds / duration);
        const eased = easeInOutCubic(this.transitionProgress);
        this.currentScaleMultiplier = this.transitionStartScaleMultiplier
            + ((this.targetScaleMultiplier - this.transitionStartScaleMultiplier) * eased);
        if (this.transitionProgress >= 1) {
            this.currentScaleMultiplier = this.targetScaleMultiplier;
            this.phase = this.settledPhaseForMode(this.mode);
            this.stage = 'transition-settled';
            this.animationActive = false;
            this.transitionProgress = 1;
            this.lastReason = `${this.transitionReason}:settled`;
            this.revision += 1;
            this.publish();
        }
        return Math.abs(previous - this.currentScaleMultiplier) > SCALE_EPSILON;
    }
    hasActiveAnimation() {
        return this.animationActive;
    }
    getMode() {
        return this.mode;
    }
    getCurrentScaleMultiplier() {
        return this.currentScaleMultiplier;
    }
    getMaximizedScaleMultiplier() {
        return this.maximizedScaleMultiplier;
    }
    getPhase() {
        return this.phase;
    }
    isMaximized() {
        return this.mode === 'maximized' && isXRSpotlightScaleEligibleRoute(this.routeKey);
    }
    resolveScaleMultiplier(spotlightAmount) {
        const amount = clamp01(spotlightAmount);
        return 1 + ((this.currentScaleMultiplier - 1) * amount);
    }
    getSnapshot() {
        return Object.freeze({
            mode: this.mode,
            phase: this.phase,
            stage: this.stage,
            routeKey: this.routeKey,
            spotlightIndex: this.spotlightIndex,
            cardCount: this.cardCount,
            eligible: isXRSpotlightScaleEligibleRoute(this.routeKey),
            maximizedScaleMultiplier: this.maximizedScaleMultiplier,
            currentScaleMultiplier: this.currentScaleMultiplier,
            targetScaleMultiplier: this.targetScaleMultiplier,
            transitionStartScaleMultiplier: this.transitionStartScaleMultiplier,
            transitionDurationMs: Math.round(this.transitionDurationSeconds * 1000),
            transitionProgress: this.transitionProgress,
            animationActive: this.animationActive,
            revision: this.revision,
            reason: this.lastReason,
        });
    }
}
