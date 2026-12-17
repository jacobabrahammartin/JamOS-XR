/*──────────────────────────────────────────────────────────────────────────────
  SystemPerformanceMonitor.ts
  Header "System Performance" widget for System Overview.

  - Glassy, subtle wide pill that sits top-center in the System Overview header.
  - Visualizes performance as 4 vertical "equalizer" bars laid out left → right.
  - Metrics (each bar is a different color):
      1) FPS (higher = taller)
      2) Frame time (lower ms = taller)
      3) Memory headroom (lower heap usage = taller, Chromium only)
      4) Jank headroom (fewer long tasks/sec = taller, if supported)

  PERF NOTES
  - Uses requestAnimationFrame for sampling but throttles DOM writes (default ~140ms).
  - Uses transform: scaleY for bar updates (compositor-friendly, avoids layout).
──────────────────────────────────────────────────────────────────────────────*/
const PASS66_PERFORMANCE_OWNER = 'dom-system-performance-monitor';
function pass66PerformancePaused() { try {
    return window.__jamosPass51?.isDOMPresenterPaused?.(PASS66_PERFORMANCE_OWNER) === true || window.__jamosBrowserAnimationGate?.isOwnerPaused?.(PASS66_PERFORMANCE_OWNER) === true || window.__jamosPass51?.isDOMPresenterPaused?.('dom-system-overview-overlay') === true;
}
catch { } return false; }
function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
}
function nowMs() {
    try {
        return (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    }
    catch { }
    return Date.now();
}
function ensureStyles() {
    const id = "system-overview-performance-styles";
    if (document.getElementById(id))
        return;
    const el = document.createElement("style");
    el.id = id;
    el.textContent = `
/* System Performance widget (top-center header pill) */
#system-overview-screen .so-perf{
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: clamp(360px, 42vw, 640px);
  height: 44px;
  box-sizing: border-box;
  padding: 8px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255,255,255,0.14);
  background: rgba(0,0,0,0.22);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  gap: 12px;
  pointer-events: none;
  box-shadow: 0 0 32px rgba(0,0,0,0.28);
}

#system-overview-screen .so-perf-title{
  font: 900 11px/1 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
  letter-spacing: 0.42px;
  text-transform: uppercase;
  color: rgba(255,255,255,0.82);
  white-space: nowrap;
}

/* Equalizer: vertical bars laid out left→right */
#system-overview-screen .so-perf-eq{
  flex: 1;
  height: 22px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 6px;
  min-width: 160px;
}

#system-overview-screen .so-perf-vbar{
  /* NOTE: This is the *small* per-metric pill only (not the outer container pill).
     Styled to feel like Windows Aero / macOS glass with specular highlights. */
  --so-perf-c: rgba(255,255,255,0.55); /* base fill color */
  --so-perf-g: rgba(255,255,255,0.18); /* glow */
  width: 10px;
  height: 100%;
  border-radius: 999px;
  position: relative;
  overflow: hidden;
  background: rgba(255,255,255,0.05);
  backdrop-filter: blur(6px) saturate(1.25);
  -webkit-backdrop-filter: blur(6px) saturate(1.25);
  box-shadow:
    0 8px 18px rgba(0,0,0,0.26),
    inset 0 0 0 1px rgba(255,255,255,0.16),
    inset 0 1px 0 rgba(255,255,255,0.22),
    inset 0 -1px 0 rgba(0,0,0,0.38);
}

#system-overview-screen .so-perf-vbar::before{
  content:"";
  position:absolute;
  left:-10%;
  right:-10%;
  top:-25%;
  height:65%;
  background: linear-gradient(180deg, rgba(255,255,255,0.42), rgba(255,255,255,0.0));
  opacity:0.55;
  pointer-events:none;
}

#system-overview-screen .so-perf-vbar::after{
  content:"";
  position:absolute;
  left:0;
  right:0;
  top:0;
  bottom:0;
  background:
    linear-gradient(90deg, rgba(255,255,255,0.18), rgba(255,255,255,0.0) 32%, rgba(255,255,255,0.10)),
    radial-gradient(70% 40% at 50% 15%, rgba(255,255,255,0.22), rgba(255,255,255,0.0) 70%);
  opacity:0.35;
  pointer-events:none;
}

#system-overview-screen .so-perf-vfill{
  position:absolute;
  left:0;
  right:0;
  bottom:0;
  top:0;
  transform: scaleY(0.5);
  transform-origin: 50% 100%;
  will-change: transform;
  transition: transform 160ms linear;
  border-radius: 999px;
  opacity: 0.92;
  background:
    linear-gradient(180deg, rgba(255,255,255,0.55), rgba(255,255,255,0.06) 40%, rgba(0,0,0,0.16)),
    var(--so-perf-c);
  box-shadow:
    0 0 14px var(--so-perf-g),
    inset 0 0 0 1px rgba(255,255,255,0.22);
  filter: saturate(1.15);
}

#system-overview-screen .so-perf-vfill::before{
  content:"";
  position:absolute;
  left:22%;
  right:22%;
  top:8%;
  height:46%;
  border-radius: 999px;
  background: linear-gradient(180deg, rgba(255,255,255,0.55), rgba(255,255,255,0.0));
  opacity:0.55;
  pointer-events:none;
}

/* per-metric colors */
#system-overview-screen .so-perf-vbar-fps{ --so-perf-c: rgba(70, 255, 170, 0.76); --so-perf-g: rgba(70, 255, 170, 0.30); }
#system-overview-screen .so-perf-vbar-frame{ --so-perf-c: rgba(90, 210, 255, 0.78); --so-perf-g: rgba(90, 210, 255, 0.30); }
#system-overview-screen .so-perf-vbar-mem{ --so-perf-c: rgba(200, 120, 255, 0.74); --so-perf-g: rgba(200, 120, 255, 0.28); }
#system-overview-screen .so-perf-vbar-jank{ --so-perf-c: rgba(255, 200, 90, 0.78); --so-perf-g: rgba(255, 200, 90, 0.30); }

#system-overview-screen .so-perf-metrics{
  font: 800 11px/1 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
  letter-spacing: 0.22px;
  color: rgba(255,255,255,0.74);
  white-space: nowrap;
  text-shadow: 0 0 18px rgba(60,180,255,0.18);

  /* Prevent bar jitter caused by metric text width changing. */
  flex: 0 0 190px;
  min-width: 190px;
  text-align: right;
  font-variant-numeric: tabular-nums lining-nums;
  font-feature-settings: "tnum" 1, "lnum" 1;
}

@media (max-width: 720px){
  #system-overview-screen .so-perf{ display:none; }
}
`;
    document.head.appendChild(el);
}
export class SystemPerformanceMonitor {
    cfg;
    root = null;
    fillFps = null;
    fillFrame = null;
    fillMem = null;
    fillJank = null;
    metrics = null;
    raf = null;
    pass66DomPresenterPaused = false;
    obs = null;
    lastNow = 0;
    uiLast = 0;
    fpsEma = 60;
    frameMsEma = 16.7;
    memRatioEma = 0.35; // used / limit (if available)
    longTaskRateEma = 0; // longtasks/sec (if available)
    longTaskCount = 0;
    longTaskWindowStart = 0;
    lastBarFps = -1;
    lastBarFrame = -1;
    lastBarMem = -1;
    lastBarJank = -1;
    constructor(cfg) {
        this.cfg = {
            title: cfg?.title ?? "System Performance",
            uiUpdateIntervalMs: cfg?.uiUpdateIntervalMs ?? 140,
            targetFps: cfg?.targetFps ?? 60,
            targetFrameMs: cfg?.targetFrameMs ?? 16.7,
            worstFrameMs: cfg?.worstFrameMs ?? 55,
            maxLongTaskRate: cfg?.maxLongTaskRate ?? 6,
        };
    }
    mount(headerEl, beforeEl) {
        ensureStyles();
        if (this.root) {
            try {
                if (this.root.parentElement !== headerEl)
                    headerEl.appendChild(this.root);
            }
            catch { }
            return;
        }
        const perf = document.createElement("div");
        perf.className = "so-perf";
        perf.setAttribute("aria-hidden", "true");
        perf.innerHTML = `
      <div class="so-perf-title"></div>
      <div class="so-perf-eq" role="presentation" aria-hidden="true">
        <div class="so-perf-vbar so-perf-vbar-fps"><div class="so-perf-vfill so-perf-vfill-fps"></div></div>
        <div class="so-perf-vbar so-perf-vbar-frame"><div class="so-perf-vfill so-perf-vfill-frame"></div></div>
        <div class="so-perf-vbar so-perf-vbar-mem"><div class="so-perf-vfill so-perf-vfill-mem"></div></div>
        <div class="so-perf-vbar so-perf-vbar-jank"><div class="so-perf-vfill so-perf-vfill-jank"></div></div>
      </div>
      <div class="so-perf-metrics"></div>
    `;
        const title = perf.querySelector(".so-perf-title");
        if (title)
            title.textContent = this.cfg.title;
        this.root = perf;
        this.fillFps = perf.querySelector(".so-perf-vfill-fps");
        this.fillFrame = perf.querySelector(".so-perf-vfill-frame");
        this.fillMem = perf.querySelector(".so-perf-vfill-mem");
        this.fillJank = perf.querySelector(".so-perf-vfill-jank");
        this.metrics = perf.querySelector(".so-perf-metrics");
        try {
            if (beforeEl && beforeEl.parentElement === headerEl)
                headerEl.insertBefore(perf, beforeEl);
            else
                headerEl.appendChild(perf);
        }
        catch {
            try {
                headerEl.appendChild(perf);
            }
            catch { }
        }
    }
    start() {
        if (this.pass66DomPresenterPaused || pass66PerformancePaused())
            return;
        if (this.raf !== null)
            return;
        if (!this.root)
            return;
        const n = nowMs();
        this.lastNow = n;
        this.uiLast = 0;
        this.longTaskCount = 0;
        this.longTaskWindowStart = n;
        // Long Task observer (not available everywhere). Safe no-op when unsupported.
        try {
            if (typeof PerformanceObserver !== "undefined") {
                this.obs = new PerformanceObserver((list) => {
                    try {
                        this.longTaskCount += (list.getEntries()?.length ?? 0);
                    }
                    catch { }
                });
                this.obs.observe({ entryTypes: ["longtask"] });
            }
        }
        catch {
            try {
                this.obs?.disconnect();
            }
            catch { }
            this.obs = null;
        }
        this.tick();
    }
    releaseBrowserPresenterForImmersive(reason = 'immersive-entry') { this.pass66DomPresenterPaused = true; this.stop(); try {
        this.root?.setAttribute('data-jamos-pass66-paused', 'true');
    }
    catch { } ; try {
        console.debug('[DOMPresenterPause] SystemPerformanceMonitor canceled RAF', { reason });
    }
    catch { } }
    resumeBrowserPresenterAfterImmersive(reason = 'immersive-exit') { this.pass66DomPresenterPaused = false; try {
        this.root?.removeAttribute('data-jamos-pass66-paused');
    }
    catch { } ; if (this.root && !this.raf && !pass66PerformancePaused())
        this.start(); try {
        console.debug('[DOMPresenterPause] SystemPerformanceMonitor resumed browser presenter', { reason });
    }
    catch { } }
    stop() {
        if (this.raf !== null) {
            try {
                cancelAnimationFrame(this.raf);
            }
            catch { }
            this.raf = null;
        }
        if (this.obs) {
            try {
                this.obs.disconnect();
            }
            catch { }
            this.obs = null;
        }
    }
    destroy() {
        this.stop();
        try {
            this.root?.remove();
        }
        catch { }
        this.root = null;
        this.fillFps = null;
        this.fillFrame = null;
        this.fillMem = null;
        this.fillJank = null;
        this.metrics = null;
    }
    tick = () => {
        if (this.pass66DomPresenterPaused || pass66PerformancePaused()) {
            this.raf = null;
            return;
        }
        this.raf = requestAnimationFrame(this.tick);
        // If the tab is hidden, don’t accumulate bogus dt spikes.
        try {
            if (typeof document !== "undefined" && document.visibilityState === "hidden") {
                this.lastNow = nowMs();
                return;
            }
        }
        catch { }
        const n = nowMs();
        const dt = Math.max(0.001, n - this.lastNow);
        this.lastNow = n;
        // EMA smoothing keeps it noticeable but subtle (no twitchy UI).
        const aFast = 0.12;
        const aSlow = 0.08;
        const fps = 1000 / dt;
        this.fpsEma = this.fpsEma * (1 - aFast) + fps * aFast;
        this.frameMsEma = this.frameMsEma * (1 - aFast) + dt * aFast;
        // Long tasks/sec in a ~1s rolling window (smoothed).
        const winDt = n - this.longTaskWindowStart;
        if (winDt >= 1000) {
            const rate = this.longTaskCount / Math.max(0.001, winDt / 1000);
            this.longTaskCount = 0;
            this.longTaskWindowStart = n;
            this.longTaskRateEma = this.longTaskRateEma * (1 - aSlow) + rate * aSlow;
        }
        else {
            this.longTaskRateEma *= (1 - aSlow * 0.25);
        }
        // JS heap (Chromium). If missing, keep a stable default.
        try {
            const mem = performance?.memory;
            const used = Number(mem?.usedJSHeapSize ?? 0);
            const limit = Number(mem?.jsHeapSizeLimit ?? 0);
            if (used > 0 && limit > 0) {
                const ratio = used / Math.max(1, limit);
                this.memRatioEma = this.memRatioEma * (1 - aSlow) + ratio * aSlow;
            }
        }
        catch { }
        // Reduce DOM writes.
        if (n - this.uiLast < this.cfg.uiUpdateIntervalMs)
            return;
        this.uiLast = n;
        this.updateUI();
    };
    updateUI() {
        const quantize = (v01) => {
            // Quantize + deadzone prevents visible micro-twitch while values update.
            // 0.005 step stays smooth with the CSS transition.
            const v = clamp01(v01);
            return Math.round(v * 200) / 200;
        };
        const setBar = (el, v01, last) => {
            if (!el)
                return last;
            const q = quantize(v01);
            if (last < 0 || Math.abs(q - last) >= 0.005) {
                el.style.transform = `scaleY(${q})`;
                return q;
            }
            return last;
        };
        // Normalize:
        // - FPS: targetFps is "full"
        // - Frame: targetFrameMs is "full"; worstFrameMs ~ empty
        // - Mem: show headroom (lower usage = taller)
        // - Jank: show headroom (lower longtask rate = taller)
        const fpsN = this.fpsEma / Math.max(1, this.cfg.targetFps);
        const frameSpan = Math.max(0.001, this.cfg.worstFrameMs - this.cfg.targetFrameMs);
        const frameN = 1 - ((this.frameMsEma - this.cfg.targetFrameMs) / frameSpan);
        const memHeadroomN = 1 - this.memRatioEma;
        const jankHeadroomN = 1 - (this.longTaskRateEma / Math.max(0.001, this.cfg.maxLongTaskRate));
        this.lastBarFps = setBar(this.fillFps, fpsN, this.lastBarFps);
        this.lastBarFrame = setBar(this.fillFrame, frameN, this.lastBarFrame);
        this.lastBarMem = setBar(this.fillMem, memHeadroomN, this.lastBarMem);
        this.lastBarJank = setBar(this.fillJank, jankHeadroomN, this.lastBarJank);
        if (this.metrics) {
            const fpsTxt = Math.round(this.fpsEma);
            const msTxt = Math.round(this.frameMsEma);
            let memTxt = " · — MB";
            try {
                const mem = performance?.memory;
                const used = Number(mem?.usedJSHeapSize ?? 0);
                const mb = used > 0 ? (used / (1024 * 1024)) : 0;
                if (mb > 0)
                    memTxt = ` · ${Math.round(mb)} MB`;
            }
            catch { }
            this.metrics.textContent = `${fpsTxt} FPS · ${msTxt} ms${memTxt}`;
        }
    }
}
