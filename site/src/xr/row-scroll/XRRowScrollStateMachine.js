import { MathUtils } from 'three';
import { publishJamOSXRSemanticSoundEvent } from '../audio/JamOSXRSemanticSoundEvents.js';
const DEFAULT_INITIAL_REPEAT_DELAY_MS = 110;
const DEFAULT_REPEAT_INTERVAL_MS = 150;
const DEFAULT_ANIMATION_DURATION_MS = 165;
const DEFAULT_ENGAGE_THRESHOLD = 0.14;
const DEFAULT_RELEASE_THRESHOLD = 0.08;
function clampWholeRow(value, min, max) {
    return MathUtils.clamp(Math.round(value), min, max);
}
export class XRRowScrollStateMachine {
    mode;
    rowCount;
    visibleRows;
    bufferRowsBefore;
    bufferRowsAfter;
    initialRepeatDelayMs;
    repeatIntervalMs;
    animationDurationMs;
    engageThreshold;
    releaseThreshold;
    firstVisibleRow = 0;
    animationStartRow = 0;
    animationTargetRow = 0;
    animationStartedAtMs = 0;
    animationActive = false;
    sourceStates = new Map();
    constructor(options) {
        this.mode = options.mode;
        this.rowCount = Math.max(0, Math.floor(options.rowCount));
        this.visibleRows = Math.max(1, Math.floor(options.visibleRows));
        this.bufferRowsBefore = Math.max(0, Math.floor(options.bufferRowsBefore ?? 1));
        this.bufferRowsAfter = Math.max(0, Math.floor(options.bufferRowsAfter ?? 1));
        this.initialRepeatDelayMs = Math.max(0, options.initialRepeatDelayMs ?? DEFAULT_INITIAL_REPEAT_DELAY_MS);
        this.repeatIntervalMs = Math.max(1, options.repeatIntervalMs ?? DEFAULT_REPEAT_INTERVAL_MS);
        this.animationDurationMs = Math.max(1, options.animationDurationMs ?? DEFAULT_ANIMATION_DURATION_MS);
        this.engageThreshold = MathUtils.clamp(options.engageThreshold ?? DEFAULT_ENGAGE_THRESHOLD, 0.01, 0.95);
        this.releaseThreshold = MathUtils.clamp(options.releaseThreshold ?? DEFAULT_RELEASE_THRESHOLD, 0, this.engageThreshold);
        this.firstVisibleRow = this.clampFirstVisibleRow(0);
        this.animationStartRow = this.firstVisibleRow;
        this.animationTargetRow = this.firstVisibleRow;
    }
    configure(options) {
        if (options.mode)
            this.mode = options.mode;
        if (options.rowCount != null)
            this.rowCount = Math.max(0, Math.floor(options.rowCount));
        if (options.visibleRows != null)
            this.visibleRows = Math.max(1, Math.floor(options.visibleRows));
        if (options.bufferRowsBefore != null)
            this.bufferRowsBefore = Math.max(0, Math.floor(options.bufferRowsBefore));
        if (options.bufferRowsAfter != null)
            this.bufferRowsAfter = Math.max(0, Math.floor(options.bufferRowsAfter));
        this.firstVisibleRow = this.clampFirstVisibleRow(this.firstVisibleRow);
        this.animationStartRow = this.clampFirstVisibleRow(this.animationStartRow);
        this.animationTargetRow = this.clampFirstVisibleRow(this.animationTargetRow);
    }
    resetSource(sourceId) {
        this.sourceStates.delete(sourceId);
    }
    update(nowMs) {
        if (!this.animationActive)
            return false;
        const progress = this.getAnimationProgress(nowMs);
        if (progress < 1)
            return true;
        this.firstVisibleRow = this.normalizeFirstVisibleRow(this.animationTargetRow);
        this.animationStartRow = this.firstVisibleRow;
        this.animationTargetRow = this.firstVisibleRow;
        this.animationActive = false;
        return true;
    }
    applyAxis(sourceId, axisY, nowMs) {
        this.update(nowMs);
        const axis = Number.isFinite(axisY) ? axisY : 0;
        const magnitude = Math.abs(axis);
        let source = this.sourceStates.get(sourceId);
        if (!source) {
            source = { engagedDirection: 0, nextRepeatAtMs: 0, neutralSinceLastEngagement: true };
            this.sourceStates.set(sourceId, source);
        }
        if (magnitude <= this.releaseThreshold) {
            source.engagedDirection = 0;
            source.nextRepeatAtMs = 0;
            source.neutralSinceLastEngagement = true;
            return { kind: 'passed', reason: 'axis-neutral', sourceId };
        }
        if (magnitude < this.engageThreshold) {
            return { kind: 'passed', reason: 'axis-below-engage-threshold', sourceId };
        }
        const direction = axis > 0 ? 1 : -1;
        const changedDirection = source.engagedDirection !== 0 && source.engagedDirection !== direction;
        const freshEngagement = source.engagedDirection === 0 || source.neutralSinceLastEngagement || changedDirection;
        source.engagedDirection = direction;
        source.neutralSinceLastEngagement = false;
        if (this.animationActive && !freshEngagement) {
            return { kind: 'scroll-queued', reason: 'row-animation-active', sourceId, direction };
        }
        if (!freshEngagement && nowMs < source.nextRepeatAtMs) {
            return { kind: 'consumed', reason: 'repeat-delay-holding', sourceId, direction };
        }
        const moved = this.step(direction, nowMs);
        source.nextRepeatAtMs = nowMs + (freshEngagement ? this.initialRepeatDelayMs : this.repeatIntervalMs);
        if (moved) {
            publishJamOSXRSemanticSoundEvent('row-step-committed', `XRRowScrollStateMachine:${sourceId}:${direction}`, `xr-row-step:${sourceId}:${direction}:${Math.round(nowMs)}`);
        }
        return moved
            ? { kind: 'scroll-requested', reason: freshEngagement ? 'initial-axis-frame' : 'repeat-axis-frame', sourceId, direction }
            : { kind: 'consumed', reason: 'finite-edge-or-empty', sourceId, direction };
    }
    step(direction, nowMs) {
        this.update(nowMs);
        const current = this.animationActive ? this.animationTargetRow : this.firstVisibleRow;
        const next = this.normalizeFirstVisibleRow(current + direction);
        if (next === current && this.mode === 'finite')
            return false;
        this.animationStartRow = current;
        this.animationTargetRow = next;
        this.animationStartedAtMs = nowMs;
        this.animationActive = true;
        return true;
    }
    getRenderState(nowMs) {
        this.update(nowMs);
        const progress = this.getAnimationProgress(nowMs);
        const eased = progress <= 0 ? 0 : progress >= 1 ? 1 : 1 - Math.pow(1 - progress, 3);
        const continuousOffsetRows = this.animationActive
            ? MathUtils.lerp(this.animationStartRow, this.animationTargetRow, eased)
            : this.firstVisibleRow;
        return {
            mode: this.mode,
            rowCount: this.rowCount,
            visibleRows: this.visibleRows,
            bufferRowsBefore: this.bufferRowsBefore,
            bufferRowsAfter: this.bufferRowsAfter,
            firstVisibleRow: this.firstVisibleRow,
            continuousOffsetRows,
            isAnimating: this.animationActive,
            minFirstVisibleRow: 0,
            maxFirstVisibleRow: this.getMaxFirstVisibleRow(),
        };
    }
    hasActiveFrameWork() {
        return this.animationActive;
    }
    getDiagnostics(nowMs) {
        return {
            ...this.getRenderState(nowMs),
            sourceCount: this.sourceStates.size,
            engageThreshold: this.engageThreshold,
            releaseThreshold: this.releaseThreshold,
            initialRepeatDelayMs: this.initialRepeatDelayMs,
            repeatIntervalMs: this.repeatIntervalMs,
            animationDurationMs: this.animationDurationMs,
        };
    }
    getAnimationProgress(nowMs) {
        if (!this.animationActive)
            return 1;
        return MathUtils.clamp((nowMs - this.animationStartedAtMs) / this.animationDurationMs, 0, 1);
    }
    getMaxFirstVisibleRow() {
        if (this.mode === 'infinite')
            return Number.POSITIVE_INFINITY;
        return Math.max(0, this.rowCount - this.visibleRows);
    }
    clampFirstVisibleRow(value) {
        if (this.mode === 'infinite')
            return this.normalizeFirstVisibleRow(value);
        return clampWholeRow(value, 0, this.getMaxFirstVisibleRow());
    }
    normalizeFirstVisibleRow(value) {
        const rounded = Math.round(value);
        if (this.mode === 'finite')
            return clampWholeRow(rounded, 0, this.getMaxFirstVisibleRow());
        if (this.rowCount <= 0)
            return 0;
        return ((rounded % this.rowCount) + this.rowCount) % this.rowCount;
    }
}
