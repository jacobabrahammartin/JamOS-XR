/* Minimal TargetCoordinator (drop-in) */
import { JamOSLocator } from "./JamOSLocator.js";
function n() { return (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now(); }
function clone(v) { return JSON.parse(JSON.stringify(v)); }
export class TargetCoordinator {
    manualTarget = null;
    agentFakeTarget = null;
    speechTargetManual = null;
    speechTargetAgent = null;
    agentEnabled = false;
    fakeEpoch = 0;
    speechEpoch = 0;
    abortController = null;
    debug = false;
    constructor(opts) {
        this.debug = !!opts?.debug;
        JamOSLocator.provide("targetCoordinator", this);
    }
    bind() {
        this.abortController?.abort();
        this.abortController = new AbortController();
        this.on("a11y:manual-hover", this.handleManualHover);
        this.on("jamos:fake-card-hover", this.handleFakeCardHover);
        this.on("jamos:fake-timeline-hover", this.handleFakeTimelineHover);
        this.on("jamos:tts-vis", this.handleManualTTS);
        this.on("jamos:tts-vis-agent", this.handleAgentTTS);
        this.on("jamos:agent-mode-change", this.handleAgentModeChange);
    }
    dispose() {
        this.abortController?.abort();
        this.abortController = null;
        JamOSLocator.remove("targetCoordinator");
    }
    setDebug(v) { this.debug = !!v; }
    on(type, fn) {
        const w = (e) => { try {
            fn.call(this, e);
        }
        catch (err) {
            console.error("[TargetCoordinator]", type, err);
        } };
        window.addEventListener(type, w, { signal: this.abortController?.signal });
    }
    detail(e) { return (e?.detail ?? {}); }
    int(v) { const x = Number(v); return Number.isFinite(x) ? Math.floor(x) : null; }
    emit(reason) {
        const visual = this.getResolvedVisualTarget();
        const orb = this.getResolvedOrbTarget();
        try {
            window.dispatchEvent(new CustomEvent("jamos:target-coordinator-update", {
                detail: { visualTarget: visual, orbTarget: orb, reason, epochs: { fake: this.fakeEpoch, speech: this.speechEpoch } }
            }));
        }
        catch { }
        if (this.debug || window.__JAMOS_DEBUG_TARGETS__)
            console.log("[TargetCoordinator]", reason, { visual, orb });
    }
    getResolvedVisualTarget() {
        return clone(this.manualTarget?.active ? this.manualTarget :
            this.agentFakeTarget?.active ? this.agentFakeTarget :
                this.speechTargetManual?.active ? this.speechTargetManual :
                    this.speechTargetAgent?.active ? this.speechTargetAgent : null);
    }
    getResolvedOrbTarget() { return this.getResolvedVisualTarget(); }
    normalizeTTS(d, source) {
        const cardIndex = this.int(d.cardIndex ?? d.index ?? d.centeredCardIndex);
        const entryIndex = this.int(d.entryIndex);
        const year = d.year;
        if (entryIndex != null)
            return { kind: "timeline-entry", source, active: true, ts: n(), entryIndex, slot: "timelineHover" };
        if (year != null && String(year).trim())
            return { kind: "timeline-year-pill", source, active: true, ts: n(), year, slot: "timelineHover" };
        if (cardIndex != null)
            return { kind: "card", source, active: true, ts: n(), cardIndex, slot: "manualHover" };
        return null;
    }
    handleManualHover = (e) => {
        const d = this.detail(e);
        const action = String(d.action ?? "").toLowerCase();
        if (d.clear || d.active === false || d.dehover || action === "leave") {
            const slot = String(d.slot ?? "");
            if (!slot || !this.manualTarget || this.manualTarget.slot === slot)
                this.manualTarget = null;
            this.emit("manual-clear");
            return;
        }
        const cardIndex = this.int(d.cardIndex ?? d.index);
        const entryIndex = this.int(d.entryIndex);
        const year = d.year;
        const slot = String(d.slot ?? "");
        if (slot === "timelineHover" && entryIndex != null)
            this.manualTarget = { kind: "timeline-entry", source: "manual-a11y", active: true, ts: n(), entryIndex, slot };
        else if (slot === "timelineHover" && year != null && String(year).trim())
            this.manualTarget = { kind: "timeline-year-pill", source: "manual-a11y", active: true, ts: n(), year, slot };
        else if (cardIndex != null)
            this.manualTarget = { kind: "card", source: "manual-a11y", active: true, ts: n(), cardIndex, slot: slot || "manualHover" };
        else if (entryIndex != null)
            this.manualTarget = { kind: "timeline-entry", source: "manual-a11y", active: true, ts: n(), entryIndex, slot: "timelineHover" };
        else if (year != null && String(year).trim())
            this.manualTarget = { kind: "timeline-year-pill", source: "manual-a11y", active: true, ts: n(), year, slot: "timelineHover" };
        else
            return;
        this.emit("manual-update");
    };
    handleFakeCardHover = (e) => {
        const d = this.detail(e);
        const idx = this.int(d.cardIndex ?? d.index);
        this.fakeEpoch++;
        if (d.clear || d.dehover || idx == null || idx < 0) {
            this.agentFakeTarget = null;
            this.emit("fake-card-clear");
            return;
        }
        this.agentFakeTarget = { kind: "card", source: "agent-fake-hover", active: true, ts: n(), epoch: this.fakeEpoch, cardIndex: idx };
        this.emit("fake-card-update");
    };
    handleFakeTimelineHover = (e) => {
        const d = this.detail(e);
        this.fakeEpoch++;
        if (d.clear || d.dehover) {
            this.agentFakeTarget = null;
            this.emit("fake-timeline-clear");
            return;
        }
        const entryIndex = this.int(d.entryIndex ?? d.index);
        const year = d.year;
        if (entryIndex != null && entryIndex >= 0)
            this.agentFakeTarget = { kind: "timeline-entry", source: "agent-fake-hover", active: true, ts: n(), epoch: this.fakeEpoch, entryIndex, slot: "timelineHover" };
        else if (year != null && String(year).trim())
            this.agentFakeTarget = { kind: "timeline-year-pill", source: "agent-fake-hover", active: true, ts: n(), epoch: this.fakeEpoch, year, slot: "timelineHover" };
        else
            return;
        this.emit("fake-timeline-update");
    };
    handleManualTTS = (e) => {
        const d = this.detail(e);
        const phase = String(d.action ?? d.type ?? d.phase ?? "").toLowerCase();
        if (["end", "stop", "cancel", "pause"].includes(phase)) {
            this.speechTargetManual = null;
            this.emit("tts-manual-end");
            return;
        }
        if (["start", "boundary", "word", "mark", "speak", "resume", ""].includes(phase)) {
            const t = this.normalizeTTS(d, "tts-manual");
            if (t) {
                this.speechTargetManual = t;
                this.emit("tts-manual-update");
            }
        }
    };
    handleAgentTTS = (e) => {
        const d = this.detail(e);
        const phase = String(d.action ?? d.type ?? d.phase ?? "").toLowerCase();
        const incomingEpoch = this.int(d.epoch);
        if (incomingEpoch != null && incomingEpoch < this.speechEpoch)
            return;
        if (incomingEpoch != null)
            this.speechEpoch = incomingEpoch;
        if (phase === "start" && incomingEpoch == null)
            this.speechEpoch++;
        if (["end", "stop", "cancel", "pause"].includes(phase)) {
            this.speechTargetAgent = null;
            this.emit("tts-agent-end");
            return;
        }
        const t = this.normalizeTTS(d, "tts-agent");
        if (t) {
            t.epoch = this.speechEpoch;
            this.speechTargetAgent = t;
            this.emit("tts-agent-update");
        }
    };
    handleAgentModeChange = (e) => {
        const d = this.detail(e);
        const enabled = !!(d.enabled ?? d.active ?? d.isActive);
        const was = this.agentEnabled;
        this.agentEnabled = enabled;
        if (was && !enabled) {
            this.fakeEpoch++;
            this.speechEpoch++;
            this.agentFakeTarget = null;
            this.speechTargetAgent = null;
        }
        this.emit("agent-mode-change");
    };
}
export function getJamOSTargetCoordinator(opts) {
    // Pass 'true' to silence the warning, because it is perfectly normal 
    // for this to be missing on the very first boot check.
    let inst = JamOSLocator.get("targetCoordinator", true);
    if (!inst) {
        inst = new TargetCoordinator(opts);
        inst.bind();
    }
    else if (typeof opts?.debug === "boolean") {
        inst.setDebug(opts.debug);
    }
    return inst;
}
