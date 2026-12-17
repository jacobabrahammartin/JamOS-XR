/*──────────────────────────────────────────────────────────────────────────────
  JamOSXRPerformanceHotPath.ts — Pass 69.16 XR runtime hot-path diagnostics

  Purpose
  -------
  Identify WHERE remaining Quest 3 choppiness comes from (draw vs raycast vs
  CardRail update vs background vs diagnostics vs allocation churn) WITHOUT
  adding meaningful per-frame cost itself.

  Design constraints (from the pass brief):
    - Per-frame path does ONLY integer increments + a couple of float compares.
    - NO object/string/array allocation per frame.
    - NO report object built per frame — the report is assembled lazily, only
      when window.__JAMOS_XR_PERFORMANCE_HOT_PATH_REPORT__() is called.
    - Frame dt histogram buckets are plain counters.

  Usage (main.ts):
    const xrPerf = new JamOSXRPerformanceHotPath({ ...context getters });
    xrPerf.installDiagnostics();
    // once per XR frame, as the FIRST thing in tickXR:
    xrPerf.beginFrame(dt);
    // increment counters from the relevant systems (all O(1)):
    xrPerf.count.tickXRCalls++; etc.
──────────────────────────────────────────────────────────────────────────────*/
function makeCounters() {
    return {
        xrAdapterUpdates: 0,
        tickXRCalls: 0,
        raycastCalls: 0,
        raycastTargets: 0,
        raycastIntersections: 0,
        immersiveCardRailUpdates: 0,
        spatialCardRailUpdates: 0,
        xrBackgroundUpdates: 0,
        xrControlsUpdates: 0,
        xrPanelUpdates: 0,
        xrGuidanceUpdates: 0,
        reusedIntersectionArrays: 0,
        reusedScratchVectors: 0,
        dirtySkippedLayouts: 0,
        dirtySkippedMaterials: 0,
        dirtySkippedHitTargetRebuilds: 0,
        perFrameSceneTraversalDetected: 0,
        perFrameMaterialCreationDetected: 0,
        perFrameGeometryCreationDetected: 0,
        perFrameDomQueryDetected: 0,
        perFrameConsoleLoggingDetected: 0,
    };
}
const EXCESSIVE_RAYCAST_TARGETS = 64; // warn threshold for hit-set size
const FRAME_BUDGET_MS = 16.7;
export class JamOSXRPerformanceHotPath {
    count = makeCounters();
    ctx;
    enabled = false;
    // frame timing (all primitives, no allocation)
    xrFrames = 0;
    dtSumMs = 0;
    maxDtMs = 0;
    lastFrameDtMs = 0;
    framesOver16 = 0;
    framesOver22 = 0;
    framesOver33 = 0;
    constructor(ctx = {}) {
        this.ctx = ctx;
    }
    isEnabled() {
        return this.enabled;
    }
    setEnabled(enabled) {
        this.enabled = !!enabled;
        return this.enabled;
    }
    /** Call once per XR frame, FIRST, with the frame dt in seconds. O(1). */
    beginFrame(dtSeconds) {
        if (!this.enabled)
            return;
        const ms = dtSeconds * 1000;
        this.xrFrames++;
        this.lastFrameDtMs = ms;
        this.dtSumMs += ms;
        if (ms > this.maxDtMs)
            this.maxDtMs = ms;
        if (ms > 16.7)
            this.framesOver16++;
        if (ms > 22.2)
            this.framesOver22++;
        if (ms > 33.3)
            this.framesOver33++;
    }
    /** Record the active raycast target/intersection counts for this frame. O(1). */
    noteRaycast(targets, intersections) {
        if (!this.enabled)
            return;
        this.count.raycastCalls++;
        this.count.raycastTargets = targets | 0;
        this.count.raycastIntersections = intersections | 0;
    }
    reset() {
        this.xrFrames = 0;
        this.dtSumMs = 0;
        this.maxDtMs = 0;
        this.lastFrameDtMs = 0;
        this.framesOver16 = 0;
        this.framesOver22 = 0;
        this.framesOver33 = 0;
        const c = this.count;
        for (const k of Object.keys(c))
            c[k] = 0;
    }
    /** Lazy — only called when the diagnostic window function is invoked. */
    buildReport() {
        const avgDt = this.xrFrames > 0 ? this.dtSumMs / this.xrFrames : 0;
        const c = this.count;
        return {
            activeRenderAuthority: this.safe(() => this.ctx.getActiveRenderAuthority?.()) ?? "unknown",
            xrSessionPhase: this.safe(() => this.ctx.getXRSessionPhase?.()) ?? "unknown",
            rendererPresenting: !!this.safe(() => this.ctx.isRendererPresenting?.()),
            activeImmersiveSessionKind: this.safe(() => this.ctx.getActiveImmersiveSessionKind?.()) ?? null,
            developerFinalizationEnabled: !!this.safe(() => this.ctx.isDeveloperFinalizationEnabled?.()),
            diagnosticsEnabled: this.enabled,
            frameCounters: {
                xrFrames: this.xrFrames,
                avgDt: Number(avgDt.toFixed(3)),
                maxDt: Number(this.maxDtMs.toFixed(3)),
                framesOver16ms: this.framesOver16,
                framesOver22ms: this.framesOver22,
                framesOver33ms: this.framesOver33,
                lastFrameDt: Number(this.lastFrameDtMs.toFixed(3)),
            },
            updateCounters: {
                xrAdapterUpdates: c.xrAdapterUpdates,
                tickXRCalls: c.tickXRCalls,
                raycastCalls: c.raycastCalls,
                raycastTargets: c.raycastTargets,
                raycastIntersections: c.raycastIntersections,
                immersiveCardRailUpdates: c.immersiveCardRailUpdates,
                spatialCardRailUpdates: c.spatialCardRailUpdates,
                xrBackgroundUpdates: c.xrBackgroundUpdates,
                xrControlsUpdates: c.xrControlsUpdates,
                xrPanelUpdates: c.xrPanelUpdates,
                xrGuidanceUpdates: c.xrGuidanceUpdates,
            },
            allocationAvoidance: {
                reusedIntersectionArrays: c.reusedIntersectionArrays,
                reusedScratchVectors: c.reusedScratchVectors,
                dirtySkippedLayouts: c.dirtySkippedLayouts,
                dirtySkippedMaterials: c.dirtySkippedMaterials,
                dirtySkippedHitTargetRebuilds: c.dirtySkippedHitTargetRebuilds,
            },
            hotPathWarnings: {
                perFrameSceneTraversalDetected: c.perFrameSceneTraversalDetected > 0,
                perFrameMaterialCreationDetected: c.perFrameMaterialCreationDetected > 0,
                perFrameGeometryCreationDetected: c.perFrameGeometryCreationDetected > 0,
                perFrameDomQueryDetected: c.perFrameDomQueryDetected > 0,
                perFrameConsoleLoggingDetected: c.perFrameConsoleLoggingDetected > 0,
                excessiveRaycastTargets: c.raycastTargets > EXCESSIVE_RAYCAST_TARGETS,
                excessiveFrameDt: this.maxDtMs > FRAME_BUDGET_MS * 1.5,
            },
        };
    }
    installDiagnostics() {
        try {
            window.__JAMOS_XR_PERFORMANCE_HOT_PATH_REPORT__ = () => this.buildReport();
            window.__JAMOS_XR_PERFORMANCE_HOT_PATH_RESET__ = () => { this.reset(); return true; };
            window.__JAMOS_XR_PERFORMANCE_HOT_PATH_ENABLE__ = () => this.setEnabled(true);
            window.__JAMOS_XR_PERFORMANCE_HOT_PATH_DISABLE__ = () => this.setEnabled(false);
        }
        catch {
            /* window unavailable — best effort */
        }
    }
    safe(fn) {
        try {
            return fn();
        }
        catch {
            return undefined;
        }
    }
}
