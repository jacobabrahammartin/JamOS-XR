export const XR_PRESENTER_IDS = [
    'jamos-badge-presenter',
    'ownership-readmodel-presenter',
    'agent-brain-runtime',
    'stage-presenter',
    'rail-presenter',
    'spatial-keyboard-presenter',
    'about-arc-presenter',
    'spotlight-presenter',
    'spatial-video-modal-presenter',
    'controls-media-presenter',
    'panels-storage-presenter',
    'authored-overlay-presenter-sync',
    'system-overview-presenter',
    'guidance-presenter',
    'asset-warmup-runtime',
];
const DORMANT_ACTIVITY = Object.freeze({ kind: 'dormant' });
const MAX_EVENT_HISTORY = 96;
function sanitizeIntervalMs(value) {
    if (!Number.isFinite(value))
        return 0;
    return Math.max(0, value);
}
function activityEquals(a, b) {
    if (a.kind !== b.kind)
        return false;
    if (a.kind === 'dormant' && b.kind === 'dormant')
        return true;
    if (a.kind === 'frame-work' && b.kind === 'frame-work')
        return a.owner === b.owner;
    if (a.kind === 'cadenced-work' && b.kind === 'cadenced-work') {
        return a.owner === b.owner && a.intervalMs === b.intervalMs;
    }
    return false;
}
function normalizeActivity(activity) {
    if (activity.kind === 'dormant')
        return DORMANT_ACTIVITY;
    if (activity.kind === 'frame-work') {
        return Object.freeze({ kind: 'frame-work', owner: String(activity.owner || 'unspecified-owner') });
    }
    return Object.freeze({
        kind: 'cadenced-work',
        owner: String(activity.owner || 'unspecified-owner'),
        intervalMs: sanitizeIntervalMs(activity.intervalMs),
    });
}
function createLaneState() {
    return {
        activity: DORMANT_ACTIVITY,
        requestedRevision: 0,
        consumedRevision: 0,
        wakeCount: 0,
        runCount: 0,
        eventRunCount: 0,
        frameWorkRunCount: 0,
        cadencedRunCount: 0,
        lastWakeAt: -Infinity,
        lastRunAt: -Infinity,
        lastWakeSource: null,
        lastWakeReason: 'never',
        lastRunCause: null,
    };
}
export class XRPresenterWakeRegistry {
    lanes = new Map();
    eventHistory = [];
    revision = 0;
    openWakeBatch = null;
    wakeBatchToken = 0;
    wakeBatchCount = 0;
    coalescedWakeRequestCount = 0;
    constructor() {
        for (const presenter of XR_PRESENTER_IDS)
            this.lanes.set(presenter, createLaneState());
    }
    wake(request) {
        if (request.presenters.length === 0)
            return this.revision;
        const timestampMs = Number.isFinite(request.timestampMs) ? Number(request.timestampMs) : this.nowMs();
        const presenters = Array.from(new Set(request.presenters));
        let batch = this.openWakeBatch;
        const batchAlreadyConsumed = !!batch && presenters.some((presenter) => {
            const lane = this.requireLane(presenter);
            return lane.consumedRevision >= batch.revision;
        });
        if (batchAlreadyConsumed) {
            this.closeOpenWakeBatch(batch.token);
            batch = null;
        }
        if (!batch) {
            const revision = ++this.revision;
            const event = {
                revision,
                timestampMs,
                source: request.source,
                reason: request.reason,
                presenters: [],
                sources: [],
                reasons: [],
                requestCount: 0,
            };
            batch = { revision, event, token: ++this.wakeBatchToken };
            this.openWakeBatch = batch;
            this.eventHistory.push(event);
            this.wakeBatchCount += 1;
            if (this.eventHistory.length > MAX_EVENT_HISTORY) {
                this.eventHistory.splice(0, this.eventHistory.length - MAX_EVENT_HISTORY);
            }
            const token = batch.token;
            try {
                queueMicrotask(() => this.closeOpenWakeBatch(token));
            }
            catch {
                Promise.resolve().then(() => this.closeOpenWakeBatch(token));
            }
        }
        else {
            this.coalescedWakeRequestCount += 1;
        }
        const revision = batch.revision;
        batch.event.requestCount += 1;
        if (!batch.event.sources.includes(request.source))
            batch.event.sources.push(request.source);
        if (!batch.event.reasons.includes(request.reason))
            batch.event.reasons.push(request.reason);
        batch.event.source = batch.event.sources[0] ?? request.source;
        batch.event.reason = batch.event.reasons.join(' | ');
        for (const presenter of presenters) {
            const lane = this.requireLane(presenter);
            lane.requestedRevision = revision;
            lane.wakeCount += 1;
            lane.lastWakeAt = timestampMs;
            lane.lastWakeSource = request.source;
            lane.lastWakeReason = request.reason;
            if (!batch.event.presenters.includes(presenter))
                batch.event.presenters.push(presenter);
        }
        return revision;
    }
    setActivity(request) {
        const lane = this.requireLane(request.presenter);
        const activity = normalizeActivity(request.activity);
        if (activityEquals(lane.activity, activity))
            return false;
        lane.activity = activity;
        this.wake({
            presenters: [request.presenter],
            source: request.source,
            reason: `${request.reason}:activity-${activity.kind}`,
            timestampMs: request.timestampMs,
        });
        return true;
    }
    wakeOnce(presenter, source, reason, timestampMs) {
        return this.wake({ presenters: [presenter], source, reason, timestampMs });
    }
    wakeFrameWork(presenter, owner, source, reason, timestampMs) {
        const changed = this.setActivity({
            presenter,
            activity: { kind: 'frame-work', owner },
            source,
            reason,
            timestampMs,
        });
        // PASS69.125 (C-06): frame-work is acquired once per owner. An unchanged
        // re-assertion is a pure no-op — the lane already runs every frame, so the
        // previous wakeOnce fallback only manufactured event-history allocations
        // on every movement frame of a drag.
        void changed;
    }
    wakeCadencedWork(presenter, owner, intervalMs, source, reason, timestampMs) {
        const changed = this.setActivity({
            presenter,
            activity: { kind: 'cadenced-work', owner, intervalMs },
            source,
            reason,
            timestampMs,
        });
        if (!changed)
            this.wakeOnce(presenter, source, reason, timestampMs);
    }
    sleep(presenter, source, reason, timestampMs) {
        this.setActivity({
            presenter,
            activity: DORMANT_ACTIVITY,
            source,
            reason,
            timestampMs,
        });
    }
    takeRun(presenter, timestampMs) {
        const lane = this.requireLane(presenter);
        const now = Number.isFinite(timestampMs) ? timestampMs : this.nowMs();
        if (lane.requestedRevision > lane.consumedRevision) {
            lane.consumedRevision = lane.requestedRevision;
            this.recordRun(lane, now, 'wake-event');
            return 'wake-event';
        }
        if (lane.activity.kind === 'frame-work') {
            this.recordRun(lane, now, 'frame-work');
            return 'frame-work';
        }
        if (lane.activity.kind === 'cadenced-work') {
            const intervalMs = lane.activity.intervalMs;
            if (intervalMs <= 0 || now - lane.lastRunAt >= intervalMs) {
                this.recordRun(lane, now, 'cadenced-work');
                return 'cadenced-work';
            }
        }
        return null;
    }
    getActivity(presenter) {
        return this.requireLane(presenter).activity;
    }
    hasPendingWake(presenter) {
        const lane = this.requireLane(presenter);
        return lane.requestedRevision > lane.consumedRevision;
    }
    getDiagnostics() {
        const presenters = {};
        for (const presenter of XR_PRESENTER_IDS) {
            const lane = this.requireLane(presenter);
            presenters[presenter] = {
                activity: { ...lane.activity },
                pendingWake: lane.requestedRevision > lane.consumedRevision,
                requestedRevision: lane.requestedRevision,
                consumedRevision: lane.consumedRevision,
                wakeCount: lane.wakeCount,
                runCount: lane.runCount,
                eventRunCount: lane.eventRunCount,
                frameWorkRunCount: lane.frameWorkRunCount,
                cadencedRunCount: lane.cadencedRunCount,
                lastWakeAt: Number.isFinite(lane.lastWakeAt) ? lane.lastWakeAt : null,
                lastRunAt: Number.isFinite(lane.lastRunAt) ? lane.lastRunAt : null,
                lastWakeSource: lane.lastWakeSource,
                lastWakeReason: lane.lastWakeReason,
                lastRunCause: lane.lastRunCause,
            };
        }
        return {
            pass: '69.123',
            architecture: 'event-sourced-presenter-wake-registry',
            revision: this.revision,
            wakeBatchOpen: this.openWakeBatch != null,
            wakeBatchCount: this.wakeBatchCount,
            coalescedWakeRequestCount: this.coalescedWakeRequestCount,
            presenterCount: XR_PRESENTER_IDS.length,
            activePresenters: XR_PRESENTER_IDS.filter((presenter) => this.requireLane(presenter).activity.kind !== 'dormant'),
            pendingPresenters: XR_PRESENTER_IDS.filter((presenter) => this.hasPendingWake(presenter)),
            presenters,
            recentEvents: this.eventHistory.map((event) => ({
                revision: event.revision,
                timestampMs: event.timestampMs,
                source: event.source,
                reason: event.reason,
                sources: event.sources.slice(),
                reasons: event.reasons.slice(),
                requestCount: event.requestCount,
                presenters: event.presenters.slice(),
            })),
        };
    }
    closeOpenWakeBatch(token) {
        if (!this.openWakeBatch || this.openWakeBatch.token !== token)
            return;
        this.openWakeBatch = null;
    }
    recordRun(lane, timestampMs, cause) {
        lane.runCount += 1;
        lane.lastRunAt = timestampMs;
        lane.lastRunCause = cause;
        if (cause === 'wake-event')
            lane.eventRunCount += 1;
        else if (cause === 'frame-work')
            lane.frameWorkRunCount += 1;
        else
            lane.cadencedRunCount += 1;
    }
    requireLane(presenter) {
        const lane = this.lanes.get(presenter);
        if (!lane)
            throw new Error(`[PASS69.123][XRPresenterWakeRegistry] Unknown presenter lane: ${presenter}`);
        return lane;
    }
    nowMs() {
        try {
            return performance.now();
        }
        catch {
            return Date.now();
        }
    }
}
export const sharedXRPresenterWakeRegistry = new XRPresenterWakeRegistry();
