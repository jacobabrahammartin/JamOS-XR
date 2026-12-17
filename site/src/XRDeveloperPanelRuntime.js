import { XR_IMMERSIVE_RAIL_SPACING_BASELINE } from './XRLayoutRuntime.js';
const EMPTY_INPUT = {
    leftControllerConnected: false,
    rightControllerConnected: false,
    handsActive: false,
    headPointerActive: false,
    dominantInputSource: 'unknown',
    pinchDetected: false,
    triggerPressed: false,
    squeezePressed: false,
    auxPressed: false,
    hoveredTargetId: null,
    activeSemanticTargetId: null,
};
const EMPTY_SEMANTIC = {
    hoveredSemanticTarget: null,
    pressedSemanticTarget: null,
    source: 'unknown',
    targetType: null,
    route: null,
    lastActionFired: null,
    blockedReason: null,
};
const EMPTY_LAYOUT = {
    profile: 'base',
    source: 'base',
    railScale: 1,
    railSpacing: XR_IMMERSIVE_RAIL_SPACING_BASELINE,
    normalRailCardScale: 1,
    projectsDockScale: 1 / 2,
    projectsPosterScreenDepth: 0.084,
    railVisualDamping: 2.35,
    railConstraintDamping: 4.2,
    gridScale: 1,
    gridGapX: 0,
    gridGapY: 0,
    isImmersiveXR: false,
    isXRBrowserWeb: false,
};
const EMPTY_BACKDROP = {
    visible: true,
    followStage: true,
    opacity: 1,
    y: 0,
    depth: 0,
};
const EMPTY_PANEL_STATE = {
    anchorState: 'controllerAnchored',
    visibilityState: 'collapsed',
    controllerIndex: null,
    updatedAt: 0,
};
const EMPTY_CONTEXT = {
    route: null,
    mode: null,
    phase: 'unknown',
    inputSource: null,
    hoveredTargetId: null,
    activeSemanticTargetId: null,
    hoveredSemanticTarget: null,
    pressedSemanticTarget: null,
};
function shallowMerge(base, patch) {
    return { ...base, ...(patch ?? {}) };
}
function serializeIncidentValue(value, depth = 0, seen) {
    if (value == null)
        return value;
    const valueType = typeof value;
    if (valueType === 'string' || valueType === 'number' || valueType === 'boolean')
        return value;
    if (valueType === 'bigint')
        return String(value);
    if (valueType === 'symbol')
        return String(value);
    if (valueType === 'function')
        return `[Function ${value.name || 'anonymous'}]`;
    if (value instanceof Error) {
        return {
            name: value.name || 'Error',
            message: value.message || 'Unknown error',
            stack: typeof value.stack === 'string' ? value.stack : null,
        };
    }
    if (value instanceof Date)
        return value.toISOString();
    if (depth >= 4) {
        if (Array.isArray(value))
            return `[Array(${value.length})]`;
        const ctor = value.constructor?.name;
        return `[Object ${ctor || 'Object'}]`;
    }
    if (typeof value === 'object') {
        const objectValue = value;
        const localSeen = seen ?? new WeakSet();
        if (localSeen.has(objectValue))
            return '[Circular]';
        localSeen.add(objectValue);
        if (Array.isArray(value)) {
            return value.slice(0, 24).map((entry) => serializeIncidentValue(entry, depth + 1, localSeen));
        }
        if (value instanceof Map) {
            return {
                type: 'Map',
                entries: Array.from(value.entries()).slice(0, 24).map(([k, v]) => ([
                    serializeIncidentValue(k, depth + 1, localSeen),
                    serializeIncidentValue(v, depth + 1, localSeen),
                ])),
            };
        }
        if (value instanceof Set) {
            return {
                type: 'Set',
                values: Array.from(value.values()).slice(0, 24).map((entry) => serializeIncidentValue(entry, depth + 1, localSeen)),
            };
        }
        const maybeEvent = value;
        if (typeof maybeEvent.type === 'string' && typeof maybeEvent.constructor?.name === 'string' && /Event$/i.test(maybeEvent.constructor.name)) {
            return {
                type: maybeEvent.type,
                eventClass: maybeEvent.constructor.name,
            };
        }
        const maybeElement = value;
        if (typeof maybeElement.tagName === 'string') {
            return {
                tagName: maybeElement.tagName,
                id: typeof maybeElement.id === 'string' ? maybeElement.id : '',
                className: typeof maybeElement.className === 'string' ? maybeElement.className : '',
            };
        }
        const out = {};
        for (const key of Object.keys(value).slice(0, 24)) {
            try {
                out[key] = serializeIncidentValue(value[key], depth + 1, localSeen);
            }
            catch {
                out[key] = '[Unserializable]';
            }
        }
        return out;
    }
    try {
        return String(value);
    }
    catch {
        return '[Unserializable]';
    }
}
function safeStructuredCloneLike(value) {
    return serializeIncidentValue(value);
}
function toErrorShape(value) {
    if (value instanceof Error) {
        return {
            message: value.message || value.name || 'Unknown error',
            stack: typeof value.stack === 'string' ? value.stack : null,
        };
    }
    if (typeof value === 'string')
        return { message: value, stack: null };
    try {
        return { message: JSON.stringify(value), stack: null };
    }
    catch {
        return { message: String(value), stack: null };
    }
}
function formatDateTime(ts) {
    return new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
    }).format(new Date(ts));
}
function isBenignXRControllerModelWarning(category, message) {
    if (category !== 'app-reported')
        return false;
    const text = message.toLowerCase();
    return text.includes('could not find menu_pressed_min in the model')
        || text.includes('could not find menu_pressed_max in the model')
        || text.includes('could not find thumbstick_pressed_min in the model')
        || text.includes('could not find thumbstick_pressed_max in the model');
}
export class XRDeveloperPanelRuntime {
    maxIncidents;
    dedupeWindowMs;
    now;
    sessionId = 0;
    sessionPhase = 'unknown';
    inputSnapshot = { ...EMPTY_INPUT };
    semanticSnapshot = { ...EMPTY_SEMANTIC };
    layoutSnapshot = { ...EMPTY_LAYOUT };
    backdropSnapshot = { ...EMPTY_BACKDROP };
    incidentContext = { ...EMPTY_CONTEXT };
    incidents = [];
    commands = {};
    panelStates = {
        developer: { ...EMPTY_PANEL_STATE },
        error: { ...EMPTY_PANEL_STATE },
    };
    constructor(options = {}) {
        this.maxIncidents = Math.max(16, options.maxIncidents ?? 240);
        this.dedupeWindowMs = Math.max(250, options.dedupeWindowMs ?? 1500);
        this.now = options.now ?? (() => Date.now());
    }
    beginSession(phase = 'entry') {
        this.sessionId += 1;
        this.sessionPhase = phase;
        this.incidents = [];
        this.incidentContext = {
            ...this.incidentContext,
            phase,
        };
    }
    getSessionId() {
        return this.sessionId;
    }
    setSessionPhase(phase) {
        this.sessionPhase = phase;
        this.incidentContext = {
            ...this.incidentContext,
            phase,
        };
        return this.sessionPhase;
    }
    getSessionPhase() {
        return this.sessionPhase;
    }
    setPanelLifecycleState(panel, patch) {
        const previous = this.panelStates[panel] ?? { ...EMPTY_PANEL_STATE };
        const next = {
            ...previous,
            ...patch,
            updatedAt: this.now(),
        };
        this.panelStates[panel] = next;
        return this.getPanelLifecycleState(panel);
    }
    getPanelLifecycleState(panel) {
        const state = this.panelStates[panel] ?? EMPTY_PANEL_STATE;
        return { ...state };
    }
    getAllPanelLifecycleStates() {
        return {
            developer: this.getPanelLifecycleState('developer'),
            error: this.getPanelLifecycleState('error'),
        };
    }
    resetPanelLifecycleStates() {
        this.panelStates.developer = { ...EMPTY_PANEL_STATE, updatedAt: this.now() };
        this.panelStates.error = { ...EMPTY_PANEL_STATE, updatedAt: this.now() };
    }
    setLayoutReadModel(snapshot) {
        this.layoutSnapshot = shallowMerge(this.layoutSnapshot, snapshot);
        return this.getLayoutReadModel();
    }
    getLayoutReadModel() {
        return { ...this.layoutSnapshot };
    }
    setBackdropReadModel(snapshot) {
        this.backdropSnapshot = shallowMerge(this.backdropSnapshot, snapshot);
        return this.getBackdropReadModel();
    }
    getBackdropReadModel() {
        return { ...this.backdropSnapshot };
    }
    registerCommands(commands) {
        this.commands = {
            ...this.commands,
            ...commands,
        };
        return this.getCommands();
    }
    getCommands() {
        return { ...this.commands };
    }
    updateInputDiagnostics(patch) {
        this.inputSnapshot = shallowMerge(this.inputSnapshot, patch);
        this.syncIncidentContextFromSnapshots();
        return this.getInputDiagnostics();
    }
    getInputDiagnostics() {
        return { ...this.inputSnapshot };
    }
    updateSemanticInspector(patch) {
        this.semanticSnapshot = shallowMerge(this.semanticSnapshot, patch);
        this.syncIncidentContextFromSnapshots();
        return this.getSemanticInspector();
    }
    getSemanticInspector() {
        return { ...this.semanticSnapshot };
    }
    updateIncidentContext(patch) {
        this.incidentContext = shallowMerge(this.incidentContext, patch);
        return this.getIncidentContext();
    }
    getIncidentContext() {
        return { ...this.incidentContext };
    }
    reportIncident(input) {
        const now = this.now();
        const errorShape = toErrorShape(input.error ?? input.message ?? 'Unknown incident');
        const context = shallowMerge(this.incidentContext, input.context);
        const phase = input.phase ?? context.phase ?? this.sessionPhase ?? 'unknown';
        const message = input.message ?? errorShape.message;
        const benignControllerModelWarning = isBenignXRControllerModelWarning(input.category, message);
        const incidentState = benignControllerModelWarning ? 'recovered' : (input.state ?? 'active');
        const incidentSeverity = benignControllerModelWarning ? 'info' : input.severity;
        const dedupeKey = `${this.sessionId}|${input.category}|${message}|${input.fileName ?? ''}|${input.lineNumber ?? ''}|${phase}`;
        const existing = this.incidents.find((entry) => {
            const sameKey = `${entry.sessionId}|${entry.category}|${entry.message}|${entry.fileName ?? ''}|${entry.lineNumber ?? ''}|${entry.phase}` === dedupeKey;
            return sameKey && now - entry.lastSeenAt <= this.dedupeWindowMs;
        });
        if (existing) {
            existing.occurrenceCount += 1;
            existing.lastSeenAt = now;
            existing.state = incidentState;
            existing.severity = incidentSeverity;
            existing.raw = safeStructuredCloneLike(input.raw ?? existing.raw);
            if (errorShape.stack && !existing.stack)
                existing.stack = errorShape.stack;
            return { ...existing, raw: safeStructuredCloneLike(existing.raw) };
        }
        const record = {
            id: `xr-incident-${this.sessionId}-${now}-${Math.random().toString(36).slice(2, 8)}`,
            sessionId: this.sessionId,
            timestamp: now,
            severity: incidentSeverity,
            category: input.category,
            state: incidentState,
            message,
            stack: errorShape.stack,
            fileName: input.fileName ?? null,
            lineNumber: input.lineNumber ?? null,
            columnNumber: input.columnNumber ?? null,
            route: context.route,
            mode: context.mode,
            phase,
            inputSource: context.inputSource,
            hoveredTargetId: context.hoveredTargetId,
            activeSemanticTargetId: context.activeSemanticTargetId,
            hoveredSemanticTarget: context.hoveredSemanticTarget,
            pressedSemanticTarget: context.pressedSemanticTarget,
            raw: safeStructuredCloneLike(input.raw ?? input.error ?? input.message ?? null),
            occurrenceCount: 1,
            lastSeenAt: now,
        };
        this.incidents.unshift(record);
        if (this.incidents.length > this.maxIncidents) {
            this.incidents.length = this.maxIncidents;
        }
        return { ...record, raw: safeStructuredCloneLike(record.raw) };
    }
    reportSuccess(message, context, raw) {
        return this.reportIncident({
            severity: 'info',
            category: 'semantic',
            message,
            state: 'recovered',
            context,
            raw,
        });
    }
    markRecovered(match) {
        const now = this.now();
        for (const incident of this.incidents) {
            if (incident.state === 'active' && match(incident)) {
                incident.state = 'recovered';
                incident.lastSeenAt = now;
            }
        }
    }
    clearRecovered() {
        this.incidents = this.incidents.filter((entry) => entry.state !== 'recovered');
    }
    clearAll() {
        this.incidents = [];
    }
    getIncidentSnapshot() {
        const all = this.incidents.map((entry) => ({ ...entry, raw: safeStructuredCloneLike(entry.raw) }));
        const active = all.filter((entry) => entry.state === 'active');
        const recovered = all.filter((entry) => entry.state === 'recovered');
        const sessionHistory = all.filter((entry) => entry.sessionId === this.sessionId);
        return { active, recovered, sessionHistory, all };
    }
    exportIncidentsAsText(mode = 'active') {
        const snapshot = this.getIncidentSnapshot();
        const rows = (mode === 'active' ? snapshot.active : snapshot.sessionHistory).map((entry) => {
            const header = `[${formatDateTime(entry.timestamp)}] ${entry.severity.toUpperCase()} | ${entry.category.toUpperCase()} | ${entry.message}`;
            const lines = [
                header,
                `State: ${entry.state}`,
                `Route: ${entry.route ?? 'n/a'}`,
                `Mode: ${entry.mode ?? 'n/a'}`,
                `Phase: ${entry.phase}`,
                `Input Source: ${entry.inputSource ?? 'n/a'}`,
                `Hovered Target: ${entry.hoveredTargetId ?? 'n/a'}`,
                `Active Semantic Target: ${entry.activeSemanticTargetId ?? 'n/a'}`,
                `Hovered Semantic: ${entry.hoveredSemanticTarget ?? 'n/a'}`,
                `Pressed Semantic: ${entry.pressedSemanticTarget ?? 'n/a'}`,
                `File: ${entry.fileName ?? 'n/a'}`,
                `Line: ${entry.lineNumber ?? 'n/a'}  Column: ${entry.columnNumber ?? 'n/a'}`,
                `Occurrences: ${entry.occurrenceCount}`,
            ];
            if (entry.stack)
                lines.push('Stack:', entry.stack);
            return lines.join('\n');
        });
        return [
            `XR Developer Panel Incident Export`,
            `Session: ${this.sessionId}`,
            `Generated: ${formatDateTime(this.now())}`,
            `View: ${mode === 'active' ? 'Active incidents' : 'Current session incidents'}`,
            '',
            ...(rows.length ? rows : ['No incidents available.']),
        ].join('\n\n');
    }
    exportIncidentsAsJson(mode = 'all') {
        const snapshot = this.getIncidentSnapshot();
        const incidents = mode === 'active' ? snapshot.active : snapshot.sessionHistory;
        return JSON.stringify({
            sessionId: this.sessionId,
            generatedAt: this.now(),
            generatedAtText: formatDateTime(this.now()),
            mode,
            incidents,
        }, null, 2);
    }
    createPanelFacade() {
        return {
            getCommands: () => this.getCommands(),
            getInputDiagnostics: () => this.getInputDiagnostics(),
            getSemanticInspector: () => this.getSemanticInspector(),
            getLayoutReadModel: () => this.getLayoutReadModel(),
            getBackdropReadModel: () => this.getBackdropReadModel(),
            getIncidents: () => this.getIncidentSnapshot(),
            getPanelLifecycleStates: () => this.getAllPanelLifecycleStates(),
            clearRecovered: () => this.clearRecovered(),
            clearAll: () => this.clearAll(),
            exportActiveText: () => this.exportIncidentsAsText('active'),
            exportSessionText: () => this.exportIncidentsAsText('all'),
            exportSessionJson: () => this.exportIncidentsAsJson('all'),
        };
    }
    syncIncidentContextFromSnapshots() {
        this.incidentContext = {
            ...this.incidentContext,
            phase: this.sessionPhase,
            inputSource: this.inputSnapshot.dominantInputSource,
            hoveredTargetId: this.inputSnapshot.hoveredTargetId,
            activeSemanticTargetId: this.inputSnapshot.activeSemanticTargetId,
            hoveredSemanticTarget: this.semanticSnapshot.hoveredSemanticTarget,
            pressedSemanticTarget: this.semanticSnapshot.pressedSemanticTarget,
            route: this.semanticSnapshot.route ?? this.incidentContext.route,
        };
    }
}
