function isTypingTarget(ev) {
    const t = ev.target;
    if (!t)
        return false;
    const tag = t.tagName?.toLowerCase();
    return tag === "input" || tag === "textarea" || tag === "select" || t.isContentEditable;
}
export class Timeline3DDebugPanel {
    timeline;
    container;
    content;
    backdropEl = null;
    cssStyleTag = null;
    keyHandler;
    pointerMoveHandler;
    pointerUpHandler;
    dragging = false;
    dragStartX = 0;
    dragStartY = 0;
    state = {
        show3D: false, show2D: true, spacing: 2.05, yearGap: 1.15,
        offsetX: 0, offsetY: 0, offsetZ: 0, scale: 0.62, followRail: true,
        activeLerpSpeed: 8, cardZPop: 0.22,
        cssHeight: 300, cssTop: 72, cssOpacity: 1.0, cssScale: 1.0, cssTransX: 0, cssTransY: 0, cssZIndex: 10004,
        t2dStationWidth: 160, t2dYearGap: 50,
        neon: "#00E6FF", stroke: "#4FB6FF", rail: "#061A2A",
    };
    constructor(timeline, backdropId = "timeline-ui") {
        this.timeline = timeline;
        this.syncFromInstance();
        this.backdropEl = document.getElementById(backdropId);
        if (this.backdropEl) {
            this.syncFromDom();
            this.state.show2D = this.backdropEl.style.display !== "none";
            this.injectCssHelpers();
            this.updateCssHelpers();
        }
        this.state.show3D = this.timeline.enabled;
        // UI Container
        this.container = document.createElement("div");
        this.container.classList.add("t3d-debug-container");
        this.container.id = "timeline-debug-panel";
        this.container.classList.add("cursor-debug-panel");
        Object.assign(this.container.style, {
            position: "fixed",
            top: "120px",
            // Changed from right-aligned to left-based positioning support
            right: "auto",
            left: "700px", // Default roughly where it was
            width: "320px",
            backgroundColor: "rgba(5, 12, 22, 0.96)",
            backdropFilter: "blur(16px)",
            border: "1px solid rgba(79, 182, 255, 0.35)",
            boxShadow: "0 12px 40px rgba(0,0,0,0.8)",
            borderRadius: "8px",
            color: "#bfe9ff",
            fontFamily: '"Consolas", "Monaco", monospace',
            fontSize: "11px",
            zIndex: "99997",
            display: "none", // Hidden by default
            flexDirection: "column",
            userSelect: "none",
            // 1. Smooth Transition
            transition: "left 0.6s cubic-bezier(0.16, 1, 0.3, 1), top 0.6s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease",
        });
        const header = document.createElement("div");
        Object.assign(header.style, {
            padding: "10px",
            cursor: "move",
            borderBottom: "1px solid rgba(79, 182, 255, 0.15)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            background: "rgba(79, 182, 255, 0.05)",
            borderRadius: "8px 8px 0 0",
            touchAction: "none",
        });
        header.innerHTML = `
      <span style="color: #4FB6FF; font-weight: 700; letter-spacing: 1px;">TIMELINE CONTROLS</span>
      <div style="display:flex; gap:8px; align-items:center;">
        <span style="opacity:0.5; font-size:9px;">[SHIFT+T]</span>
        <button id="t3d-toggle" style="background:none; border:none; color:#4FB6FF; cursor:pointer;">▼</button>
      </div>
    `;
        this.container.appendChild(header);
        this.content = document.createElement("div");
        Object.assign(this.content.style, { padding: "12px", display: "block", maxHeight: "70vh", overflowY: "auto" });
        this.container.appendChild(this.content);
        this.buildGui();
        this.setupInteractions(header);
        this.keyHandler = (e) => {
            if (isTypingTarget(e))
                return;
            if (e.shiftKey && e.key.toLowerCase() === "t") {
                const current = this.container.style.display;
                this.container.style.display = current === "none" ? "flex" : "none";
            }
        };
        window.addEventListener("keydown", this.keyHandler);
        document.body.appendChild(this.container);
        this.pointerMoveHandler = (e) => this.onPointerMove(e);
        this.pointerUpHandler = (e) => this.onPointerUp(e);
    }
    // 2. New Public API methods
    setVisible(visible) {
        this.container.style.display = visible ? "flex" : "none";
    }
    setPosition(x, y) {
        this.container.style.left = `${x}px`;
        this.container.style.top = `${y}px`;
        this.container.style.right = 'auto';
        this.container.style.bottom = 'auto';
    }
    injectCssHelpers() { if (this.cssStyleTag)
        return; this.cssStyleTag = document.createElement("style"); this.cssStyleTag.textContent = `.tl-station { width: var(--t2d-station-width, 160px) !important; } .tl-year-marker { width: var(--t2d-year-gap, 50px) !important; }`; document.head.appendChild(this.cssStyleTag); }
    updateCssHelpers() { if (!this.backdropEl)
        return; this.backdropEl.style.setProperty("--t2d-station-width", `${this.state.t2dStationWidth}px`); this.backdropEl.style.setProperty("--t2d-year-gap", `${this.state.t2dYearGap}px`); }
    syncFromInstance() { const off = this.timeline.getWorldOffset(); this.state.offsetX = off.x; this.state.offsetY = off.y; this.state.offsetZ = off.z; this.state.scale = this.timeline.getScale(); this.state.spacing = this.timeline.getSpacing(); this.state.yearGap = this.timeline.getYearGap(); this.state.followRail = this.timeline.getFollowRail(); const pal = this.timeline.getPalette(); this.state.neon = "#" + pal.neon.getHexString(); this.state.stroke = "#" + pal.stroke.getHexString(); this.state.rail = "#" + pal.rail.getHexString(); }
    syncFromDom() { if (!this.backdropEl)
        return; const s = window.getComputedStyle(this.backdropEl); this.state.cssHeight = parseFloat(s.height) || 300; this.state.cssTop = parseFloat(s.top) || 72; this.state.cssOpacity = parseFloat(s.opacity) || 1.0; const z = parseInt(s.zIndex || ""); this.state.cssZIndex = Number.isFinite(z) ? z : 10004; }
    updateCssTransform() { if (!this.backdropEl)
        return; this.backdropEl.style.transform = `translate(${this.state.cssTransX}px, ${this.state.cssTransY}px) scale(${this.state.cssScale})`; }
    toggle3D(visible) { this.state.show3D = visible; this.timeline.setEnabled(visible); }
    toggle2D(visible) { this.state.show2D = visible; if (this.backdropEl) {
        this.backdropEl.style.display = visible ? "block" : "none";
    } }
    buildGui() {
        this.createSection("Independent Visibility");
        this.createCheckbox("Show 3D Timeline", this.state.show3D, (v) => this.toggle3D(v));
        this.createCheckbox("Show 2D HTML", this.state.show2D, (v) => this.toggle2D(v));
        this.createSection("3D Structure");
        this.createSlider("Spacing", 0.5, 5.0, 0.05, this.state.spacing, (v) => { this.timeline.setSpacing(v); this.timeline.rebuild(); });
        this.createSlider("Year Gap", 0.0, 3.0, 0.05, this.state.yearGap, (v) => { this.timeline.setYearGap(v); this.timeline.rebuild(); });
        this.createSection("3D World Transform");
        this.createCheckbox("Follow Rail Position", this.state.followRail, (v) => this.timeline.setFollowRail(v));
        const updateOff = () => this.timeline.setWorldOffset(this.state.offsetX, this.state.offsetY, this.state.offsetZ);
        this.createSlider("Offset X", -3, 3, 0.05, this.state.offsetX, (v) => { this.state.offsetX = v; updateOff(); });
        this.createSlider("Offset Y", -3, 3, 0.05, this.state.offsetY, (v) => { this.state.offsetY = v; updateOff(); });
        this.createSlider("Offset Z", -3, 3, 0.05, this.state.offsetZ, (v) => { this.state.offsetZ = v; updateOff(); });
        this.createSlider("Scale", 0.1, 2.0, 0.01, this.state.scale, (v) => this.timeline.setScale(v));
        this.createSection("3D Animation Feel");
        const updateTuning = (key, val) => this.timeline.setTuning({ [key]: val });
        this.createSlider("Lerp Speed", 1, 20, 0.5, this.state.activeLerpSpeed, (v) => updateTuning("activeLerpSpeed", v));
        this.createSlider("Pop Z", 0, 1, 0.01, this.state.cardZPop, (v) => updateTuning("cardZPop", v));
        this.createSection("3D Colors");
        this.createColorPicker("Neon", this.state.neon, (v) => this.timeline.setPalette({ neon: v }));
        this.createColorPicker("Stroke", this.state.stroke, (v) => this.timeline.setPalette({ stroke: v }));
        this.createColorPicker("Rail", this.state.rail, (v) => this.timeline.setPalette({ rail: v }));
        if (this.backdropEl) {
            this.createSection("2D HTML Adjustments");
            // CHANGED: Min range is now -500 to allow moving UI up offscreen if needed
            this.createSlider("Top (px)", -500, 1000, 1, this.state.cssTop, (v) => { this.state.cssTop = v; this.backdropEl.style.top = `${v}px`; });
            this.createSlider("Opacity", 0, 1, 0.01, this.state.cssOpacity, (v) => { this.state.cssOpacity = v; this.backdropEl.style.opacity = String(v); });
            this.createSlider("Scale", 0.5, 2.0, 0.01, this.state.cssScale, (v) => { this.state.cssScale = v; this.updateCssTransform(); });
            this.createSlider("Z-Index", 0, 200000, 1, this.state.cssZIndex, (v) => { this.state.cssZIndex = v; this.backdropEl.style.zIndex = String(v); });
            this.createSlider("Station Width", 50, 400, 5, this.state.t2dStationWidth, (v) => { this.state.t2dStationWidth = v; this.updateCssHelpers(); });
            this.createSlider("Year Gap", 20, 200, 2, this.state.t2dYearGap, (v) => { this.state.t2dYearGap = v; this.updateCssHelpers(); });
            this.updateCssHelpers();
        }
    }
    createSection(title) { const el = document.createElement("div"); el.innerHTML = `<div style="color: #6a8ea8; margin: 16px 0 6px 0; text-transform: uppercase; font-size: 10px; font-weight: 700; border-bottom: 1px solid #1e3a50; padding-bottom: 3px;">${title}</div>`; this.content.appendChild(el); }
    createRow() { const el = document.createElement("div"); Object.assign(el.style, { display: "flex", alignItems: "center", marginBottom: "6px", gap: "8px" }); this.content.appendChild(el); return el; }
    createSlider(label, min, max, step, val, onChange) { const row = this.createRow(); const lbl = document.createElement("label"); lbl.innerText = label; Object.assign(lbl.style, { flex: "0 0 92px", color: "#9ec8ff" }); const range = document.createElement("input"); range.type = "range"; range.min = String(min); range.max = String(max); range.step = String(step); range.value = String(val); Object.assign(range.style, { flex: "1", cursor: "pointer", accentColor: "#4FB6FF", height: "6px" }); const disp = document.createElement("span"); Object.assign(disp.style, { width: "42px", textAlign: "right", color: "#fff", fontSize: "10px" }); disp.innerText = val.toFixed(step < 0.1 ? 2 : 1); range.oninput = (e) => { const v = parseFloat(e.target.value); disp.innerText = v.toFixed(step < 0.1 ? 2 : 1); onChange(v); }; row.appendChild(lbl); row.appendChild(range); row.appendChild(disp); }
    createCheckbox(label, val, onChange) { const row = this.createRow(); const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = val; Object.assign(cb.style, { marginRight: "8px", cursor: "pointer", accentColor: "#4FB6FF" }); cb.onchange = (e) => onChange(e.target.checked); const lbl = document.createElement("span"); lbl.innerText = label; Object.assign(lbl.style, { color: "#9ec8ff" }); row.appendChild(cb); row.appendChild(lbl); return cb; }
    createColorPicker(label, val, onChange) { const row = this.createRow(); const lbl = document.createElement("label"); lbl.innerText = label; Object.assign(lbl.style, { flex: "0 0 92px", color: "#9ec8ff" }); const input = document.createElement("input"); input.type = "color"; input.value = val; Object.assign(input.style, { flex: "1", height: "20px", border: "none", background: "none", cursor: "pointer" }); input.oninput = (e) => onChange(e.target.value); row.appendChild(lbl); row.appendChild(input); }
    setupInteractions(header) {
        let isOpen = true;
        const btn = header.querySelector("#t3d-toggle");
        btn.onclick = () => { isOpen = !isOpen; this.content.style.display = isOpen ? "block" : "none"; btn.innerText = isOpen ? "▼" : "▲"; };
        header.addEventListener("pointerdown", (e) => { if (typeof e.button === "number" && e.button !== 0)
            return; this.dragging = true; const r = this.container.getBoundingClientRect(); this.dragStartX = e.clientX - r.left; this.dragStartY = e.clientY - r.top; try {
            e.currentTarget.setPointerCapture(e.pointerId);
        }
        catch { } document.addEventListener("pointermove", this.pointerMoveHandler); document.addEventListener("pointerup", this.pointerUpHandler); });
    }
    onPointerMove(e) { if (!this.dragging)
        return; this.container.style.left = `${e.clientX - this.dragStartX}px`; this.container.style.top = `${e.clientY - this.dragStartY}px`; this.container.style.right = "auto"; }
    onPointerUp(_e) { this.dragging = false; document.removeEventListener("pointermove", this.pointerMoveHandler); document.removeEventListener("pointerup", this.pointerUpHandler); }
    dispose() {
        window.removeEventListener("keydown", this.keyHandler);
        document.removeEventListener("pointermove", this.pointerMoveHandler);
        document.removeEventListener("pointerup", this.pointerUpHandler);
        if (this.cssStyleTag?.parentNode)
            this.cssStyleTag.parentNode.removeChild(this.cssStyleTag);
        this.cssStyleTag = null;
        if (this.container?.parentNode)
            this.container.parentNode.removeChild(this.container);
    }
}
