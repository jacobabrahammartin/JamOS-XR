export const XR_RESOURCE_ADMISSION_LANE = Object.freeze({
    SESSION_CRITICAL: 'session-critical',
    NEXT_PRESENTATION: 'next-presentation',
    DORMANT_PREWARM: 'dormant-prewarm',
    SUSPENDED: 'suspended',
});

export const XR_RESOURCE_ADMISSION_STAGE = Object.freeze({
    NETWORK_FETCH: 'network-fetch',
    DECODE_PARSE: 'decode-parse',
    SCENE_BUILD: 'scene-build',
    TEXTURE_UPLOAD: 'texture-upload',
    SHADER_COMPILE: 'shader-compile',
});

const LANE_PRIORITY = Object.freeze([
    XR_RESOURCE_ADMISSION_LANE.SESSION_CRITICAL,
    XR_RESOURCE_ADMISSION_LANE.NEXT_PRESENTATION,
    XR_RESOURCE_ADMISSION_LANE.DORMANT_PREWARM,
    XR_RESOURCE_ADMISSION_LANE.SUSPENDED,
]);

const STAGE_ORDER = Object.freeze([
    XR_RESOURCE_ADMISSION_STAGE.NETWORK_FETCH,
    XR_RESOURCE_ADMISSION_STAGE.DECODE_PARSE,
    XR_RESOURCE_ADMISSION_STAGE.SCENE_BUILD,
    XR_RESOURCE_ADMISSION_STAGE.TEXTURE_UPLOAD,
    XR_RESOURCE_ADMISSION_STAGE.SHADER_COMPILE,
]);

const DEFAULT_START_BUDGETS = Object.freeze({
    [XR_RESOURCE_ADMISSION_LANE.SESSION_CRITICAL]: Object.freeze({
        [XR_RESOURCE_ADMISSION_STAGE.NETWORK_FETCH]: 4,
        [XR_RESOURCE_ADMISSION_STAGE.DECODE_PARSE]: 2,
        [XR_RESOURCE_ADMISSION_STAGE.SCENE_BUILD]: 1,
        [XR_RESOURCE_ADMISSION_STAGE.TEXTURE_UPLOAD]: 4,
        [XR_RESOURCE_ADMISSION_STAGE.SHADER_COMPILE]: 1,
    }),
    [XR_RESOURCE_ADMISSION_LANE.NEXT_PRESENTATION]: Object.freeze({
        [XR_RESOURCE_ADMISSION_STAGE.NETWORK_FETCH]: 4,
        [XR_RESOURCE_ADMISSION_STAGE.DECODE_PARSE]: 1,
        [XR_RESOURCE_ADMISSION_STAGE.SCENE_BUILD]: 1,
        [XR_RESOURCE_ADMISSION_STAGE.TEXTURE_UPLOAD]: 3,
        [XR_RESOURCE_ADMISSION_STAGE.SHADER_COMPILE]: 1,
    }),
    [XR_RESOURCE_ADMISSION_LANE.DORMANT_PREWARM]: Object.freeze({
        [XR_RESOURCE_ADMISSION_STAGE.NETWORK_FETCH]: 2,
        [XR_RESOURCE_ADMISSION_STAGE.DECODE_PARSE]: 1,
        [XR_RESOURCE_ADMISSION_STAGE.SCENE_BUILD]: 1,
        [XR_RESOURCE_ADMISSION_STAGE.TEXTURE_UPLOAD]: 2,
        [XR_RESOURCE_ADMISSION_STAGE.SHADER_COMPILE]: 1,
    }),
    [XR_RESOURCE_ADMISSION_LANE.SUSPENDED]: Object.freeze({
        [XR_RESOURCE_ADMISSION_STAGE.NETWORK_FETCH]: 0,
        [XR_RESOURCE_ADMISSION_STAGE.DECODE_PARSE]: 0,
        [XR_RESOURCE_ADMISSION_STAGE.SCENE_BUILD]: 0,
        [XR_RESOURCE_ADMISSION_STAGE.TEXTURE_UPLOAD]: 0,
        [XR_RESOURCE_ADMISSION_STAGE.SHADER_COMPILE]: 0,
    }),
});

const DEFAULT_MAX_IN_FLIGHT = Object.freeze({
    [XR_RESOURCE_ADMISSION_STAGE.NETWORK_FETCH]: 4,
    [XR_RESOURCE_ADMISSION_STAGE.DECODE_PARSE]: 1,
    [XR_RESOURCE_ADMISSION_STAGE.SCENE_BUILD]: 1,
    [XR_RESOURCE_ADMISSION_STAGE.TEXTURE_UPLOAD]: 0,
    [XR_RESOURCE_ADMISSION_STAGE.SHADER_COMPILE]: 1,
});

const TERMINAL_TASK_STATES = new Set(['settled', 'failed', 'cancelled']);
const MAX_HISTORY = 96;
const MAX_RETAINED_BATCHES = 64;

function isKnownLane(value) {
    return LANE_PRIORITY.includes(value);
}

function isKnownStage(value) {
    return STAGE_ORDER.includes(value);
}

function nowMs() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}

function safeCall(callback, ...args) {
    try {
        return callback?.(...args);
    }
    catch {
        return undefined;
    }
}

function terminal(state) {
    return TERMINAL_TASK_STATES.has(state);
}

function cloneStageCounters() {
    const counters = {};
    for (const stage of STAGE_ORDER) {
        counters[stage] = { total: 0, queued: 0, running: 0, settled: 0, failed: 0, cancelled: 0 };
    }
    return counters;
}

export class XRResourceAdmissionAuthority {
    batches = new Map();
    tasks = [];
    sequence = 0;
    revision = 0;
    history = [];
    inFlightByStage = new Map();
    wakeState = false;
    constructor(options = {}) {
        this.onRunnableWork = typeof options.onRunnableWork === 'function' ? options.onRunnableWork : () => {};
        this.onNoRunnableWork = typeof options.onNoRunnableWork === 'function' ? options.onNoRunnableWork : () => {};
        this.startBudgets = options.startBudgets ?? DEFAULT_START_BUDGETS;
        this.maxInFlight = options.maxInFlight ?? DEFAULT_MAX_IN_FLIGHT;
        for (const stage of STAGE_ORDER)
            this.inFlightByStage.set(stage, 0);
    }
    submitGPUWarmup(spec) {
        const textures = Array.from(new Set((spec.textures ?? []).filter(Boolean)));
        const compileTargets = Array.from(new Set((spec.compileTargets ?? []).filter(Boolean)));
        const tasks = [];
        let ordinal = 0;
        for (const texture of textures) {
            tasks.push({
                id: `${spec.batchId}:texture:${ordinal++}`,
                stage: XR_RESOURCE_ADMISSION_STAGE.TEXTURE_UPLOAD,
                kind: 'texture-upload',
                resource: texture,
            });
        }
        ordinal = 0;
        for (const target of compileTargets) {
            tasks.push({
                id: `${spec.batchId}:compile:${ordinal++}`,
                stage: XR_RESOURCE_ADMISSION_STAGE.SHADER_COMPILE,
                kind: 'shader-compile',
                target,
            });
        }
        return this.submitBatch({ ...spec, tasks, strictStageOrder: true });
    }
    submitBatch(spec) {
        const batchId = String(spec.batchId || '').trim();
        if (!batchId)
            throw new Error('[PASS69.509][XRResourceAdmissionAuthority] batchId is required.');
        const existing = this.batches.get(batchId);
        if (existing)
            return this.getBatchStatus(batchId);
        const lane = isKnownLane(spec.lane) ? spec.lane : XR_RESOURCE_ADMISSION_LANE.DORMANT_PREWARM;
        const batch = {
            id: batchId,
            lane,
            reason: String(spec.reason ?? 'unspecified'),
            strictStageOrder: spec.strictStageOrder !== false,
            state: 'queued',
            submittedAt: nowMs(),
            settledAt: null,
            cancelledAt: null,
            onSettled: typeof spec.onSettled === 'function' ? spec.onSettled : null,
            metadata: spec.metadata ?? null,
            taskIds: [],
        };
        this.batches.set(batchId, batch);
        for (const descriptor of spec.tasks ?? []) {
            const stage = descriptor?.stage;
            if (!isKnownStage(stage))
                throw new Error(`[PASS69.509][XRResourceAdmissionAuthority] Unknown stage: ${String(stage)}`);
            const task = {
                id: String(descriptor.id || `${batchId}:task:${batch.taskIds.length}`),
                batchId,
                lane,
                stage,
                kind: String(descriptor.kind ?? 'generic'),
                resource: descriptor.resource ?? null,
                target: descriptor.target ?? null,
                run: typeof descriptor.run === 'function' ? descriptor.run : null,
                state: 'queued',
                sequence: ++this.sequence,
                startedAt: null,
                settledAt: null,
                error: null,
            };
            batch.taskIds.push(task.id);
            this.tasks.push(task);
        }
        this.revision += 1;
        this.recordHistory('batch-submitted', batchId, `${lane}:${batch.reason}`);
        this.pruneTerminalBatches();
        if (batch.taskIds.length === 0)
            this.settleBatch(batch, 'empty-batch');
        this.reconcileWakeState(`submit:${batchId}`);
        return this.getBatchStatus(batchId);
    }
    setBatchLane(batchId, lane, reason = 'lane-change') {
        if (!isKnownLane(lane))
            throw new Error(`[PASS69.509][XRResourceAdmissionAuthority] Unknown lane: ${String(lane)}`);
        const batch = this.batches.get(batchId);
        if (!batch || batch.state === 'settled' || batch.state === 'cancelled')
            return false;
        if (batch.lane === lane)
            return false;
        batch.lane = lane;
        for (const task of this.tasks) {
            if (task.batchId === batchId && !terminal(task.state))
                task.lane = lane;
        }
        this.revision += 1;
        this.recordHistory('batch-lane-changed', batchId, `${lane}:${reason}`);
        this.reconcileWakeState(`lane:${batchId}:${lane}`);
        return true;
    }
    cancelBatch(batchId, reason = 'cancelled') {
        const batch = this.batches.get(batchId);
        if (!batch || batch.state === 'settled' || batch.state === 'cancelled')
            return false;
        batch.state = 'cancelled';
        batch.cancelledAt = nowMs();
        for (const task of this.tasks) {
            if (task.batchId !== batchId || terminal(task.state) || task.state === 'running')
                continue;
            task.state = 'cancelled';
            task.settledAt = batch.cancelledAt;
        }
        this.revision += 1;
        this.recordHistory('batch-cancelled', batchId, reason);
        this.pruneTerminalBatches();
        this.reconcileWakeState(`cancel:${batchId}`);
        return true;
    }
    getBatchStatus(batchId) {
        const batch = this.batches.get(batchId);
        if (!batch)
            return null;
        const stages = cloneStageCounters();
        let total = 0;
        let terminalCount = 0;
        for (const task of this.tasks) {
            if (task.batchId !== batchId)
                continue;
            total += 1;
            stages[task.stage].total += 1;
            stages[task.stage][task.state] += 1;
            if (terminal(task.state))
                terminalCount += 1;
        }
        return Object.freeze({
            id: batch.id,
            lane: batch.lane,
            reason: batch.reason,
            state: batch.state,
            total,
            terminal: terminalCount,
            pending: Math.max(0, total - terminalCount),
            submittedAt: batch.submittedAt,
            settledAt: batch.settledAt,
            cancelledAt: batch.cancelledAt,
            stages,
            metadata: batch.metadata,
        });
    }
    hasPendingWork() {
        return this.tasks.some((task) => !terminal(task.state));
    }
    hasRunnableWork() {
        return this.findHighestRunnableLane() != null;
    }
    pump(context = {}) {
        const lane = this.findHighestRunnableLane();
        if (!lane) {
            this.reconcileWakeState('pump:no-runnable-work');
            return Object.freeze({ kind: this.hasPendingWork() ? 'waiting-async' : 'idle', lane: null, started: 0 });
        }
        let started = 0;
        const byStage = {};
        for (const stage of STAGE_ORDER) {
            const budget = Math.max(0, Number(this.startBudgets?.[lane]?.[stage] ?? 0));
            if (budget <= 0)
                continue;
            let stageStarted = 0;
            while (stageStarted < budget) {
                const task = this.findRunnableTask(lane, stage);
                if (!task)
                    break;
                if (!this.canStartStage(stage))
                    break;
                this.startTask(task, context);
                stageStarted += 1;
                started += 1;
            }
            if (stageStarted > 0)
                byStage[stage] = stageStarted;
        }
        this.reconcileWakeState(`pump:${lane}:started-${started}`);
        return Object.freeze({
            kind: started > 0 ? 'active' : (this.hasPendingWork() ? 'waiting-async' : 'idle'),
            lane,
            started,
            byStage: Object.freeze({ ...byStage }),
            runnableAfterPump: this.hasRunnableWork(),
        });
    }
    getDiagnostics() {
        const laneCounts = {};
        for (const lane of LANE_PRIORITY) {
            laneCounts[lane] = { queued: 0, running: 0, terminal: 0 };
        }
        for (const task of this.tasks) {
            const bucket = laneCounts[task.lane];
            if (!bucket)
                continue;
            if (task.state === 'queued')
                bucket.queued += 1;
            else if (task.state === 'running')
                bucket.running += 1;
            else
                bucket.terminal += 1;
        }
        return {
            pass: '69.509',
            architecture: 'typed-resource-admission-authority-event-woken-no-private-frame-loop',
            revision: this.revision,
            wakeState: this.wakeState,
            pendingWork: this.hasPendingWork(),
            runnableWork: this.hasRunnableWork(),
            lanes: laneCounts,
            inFlightByStage: Object.fromEntries(this.inFlightByStage.entries()),
            batches: Array.from(this.batches.keys()).slice(-32).map((id) => this.getBatchStatus(id)),
            recentEvents: this.history.slice(),
            policy: {
                lanePriority: LANE_PRIORITY.slice(),
                stageOrder: STAGE_ORDER.slice(),
                startBudgets: this.startBudgets,
                maxInFlight: this.maxInFlight,
                semanticAuthority: false,
            },
        };
    }
    findHighestRunnableLane() {
        for (const lane of LANE_PRIORITY) {
            if (lane === XR_RESOURCE_ADMISSION_LANE.SUSPENDED)
                continue;
            const lanePending = this.tasks.some((task) => task.lane === lane && !terminal(task.state));
            if (!lanePending)
                continue;
            for (const stage of STAGE_ORDER) {
                if (this.canStartStage(stage) && this.findRunnableTask(lane, stage))
                    return lane;
            }
            // A higher-priority lane with async/in-flight work blocks lower lanes.
            // This prevents dormant prewarm from competing with a destination that
            // is already admitted and waiting on shader/decode completion.
            return null;
        }
        return null;
    }
    findRunnableTask(lane, stage) {
        let winner = null;
        for (const task of this.tasks) {
            if (task.state !== 'queued' || task.lane !== lane || task.stage !== stage)
                continue;
            const batch = this.batches.get(task.batchId);
            if (!batch || batch.state === 'cancelled' || batch.state === 'settled')
                continue;
            if (batch.strictStageOrder && !this.areEarlierStagesTerminal(batch.id, stage))
                continue;
            if (!winner || task.sequence < winner.sequence)
                winner = task;
        }
        return winner;
    }
    areEarlierStagesTerminal(batchId, stage) {
        const stageIndex = STAGE_ORDER.indexOf(stage);
        if (stageIndex <= 0)
            return true;
        const earlier = new Set(STAGE_ORDER.slice(0, stageIndex));
        for (const task of this.tasks) {
            if (task.batchId === batchId && earlier.has(task.stage) && !terminal(task.state))
                return false;
        }
        return true;
    }
    canStartStage(stage) {
        const limit = Number(this.maxInFlight?.[stage] ?? 0);
        if (limit <= 0)
            return true;
        return Number(this.inFlightByStage.get(stage) ?? 0) < limit;
    }
    startTask(task, context) {
        task.state = 'running';
        task.startedAt = nowMs();
        const stageLimit = Number(this.maxInFlight?.[task.stage] ?? 0);
        if (stageLimit > 0)
            this.inFlightByStage.set(task.stage, Number(this.inFlightByStage.get(task.stage) ?? 0) + 1);
        let result;
        try {
            result = this.executeTask(task, context);
        }
        catch (error) {
            this.completeTask(task, 'failed', error);
            return;
        }
        if (result && typeof result.then === 'function') {
            result.then(
                () => this.completeTask(task, 'settled', null),
                (error) => this.completeTask(task, 'failed', error),
            );
            return;
        }
        this.completeTask(task, 'settled', null);
    }
    executeTask(task, context) {
        if (task.kind === 'texture-upload') {
            const renderer = context.renderer;
            if (!renderer || typeof renderer.initTexture !== 'function')
                throw new Error('renderer.initTexture unavailable for texture admission task');
            return renderer.initTexture(task.resource);
        }
        if (task.kind === 'shader-compile') {
            const renderer = context.renderer;
            const camera = context.camera;
            if (!renderer || !camera)
                throw new Error('renderer/camera unavailable for shader admission task');
            if (typeof renderer.compileAsync === 'function')
                return renderer.compileAsync(task.target, camera, context.scene ?? null);
            if (typeof renderer.compile === 'function')
                return renderer.compile(task.target, camera, context.scene ?? null);
            return undefined;
        }
        if (!task.run)
            return undefined;
        return task.run(context);
    }
    completeTask(task, state, error) {
        if (task.state !== 'running')
            return;
        const stageLimit = Number(this.maxInFlight?.[task.stage] ?? 0);
        if (stageLimit > 0) {
            this.inFlightByStage.set(task.stage, Math.max(0, Number(this.inFlightByStage.get(task.stage) ?? 0) - 1));
        }
        task.state = state;
        task.settledAt = nowMs();
        task.error = error ? String(error?.message ?? error) : null;
        const batch = this.batches.get(task.batchId);
        if (batch && batch.state !== 'cancelled' && this.isBatchTerminal(batch.id))
            this.settleBatch(batch, state === 'failed' ? 'completed-with-task-error' : 'completed');
        this.revision += 1;
        this.reconcileWakeState(`task:${task.id}:${state}`);
    }
    isBatchTerminal(batchId) {
        for (const task of this.tasks) {
            if (task.batchId === batchId && !terminal(task.state))
                return false;
        }
        return true;
    }
    settleBatch(batch, reason) {
        if (batch.state === 'settled' || batch.state === 'cancelled')
            return;
        batch.state = 'settled';
        batch.settledAt = nowMs();
        this.recordHistory('batch-settled', batch.id, reason);
        const snapshot = this.getBatchStatus(batch.id);
        safeCall(batch.onSettled, snapshot, reason);
        this.pruneTerminalBatches();
    }
    pruneTerminalBatches() {
        if (this.batches.size <= MAX_RETAINED_BATCHES)
            return;
        const removable = [];
        for (const [id, batch] of this.batches) {
            if (batch.state === 'settled' || batch.state === 'cancelled')
                removable.push(id);
            if (this.batches.size - removable.length <= MAX_RETAINED_BATCHES)
                break;
        }
        if (removable.length === 0)
            return;
        const removed = new Set(removable);
        for (const id of removable)
            this.batches.delete(id);
        this.tasks = this.tasks.filter((task) => !removed.has(task.batchId));
    }
    reconcileWakeState(reason) {
        const runnable = this.hasRunnableWork();
        if (runnable === this.wakeState)
            return;
        this.wakeState = runnable;
        if (runnable)
            safeCall(this.onRunnableWork, reason);
        else
            safeCall(this.onNoRunnableWork, reason);
    }
    recordHistory(type, batchId, reason) {
        this.history.push({ type, batchId, reason, at: nowMs() });
        if (this.history.length > MAX_HISTORY)
            this.history.splice(0, this.history.length - MAX_HISTORY);
    }
}
