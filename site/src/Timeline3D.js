/*──────────────────────────────────────────────────────────────────────────────
  Timeline3D.ts • Visual Twin of 2D Timeline
  - FIXED: Direction Flip (Left-to-Right layout matches HTML).
  - FIXED: Anchoring (Starts at 0, no centering offset).
  - PHYSICS: Dynamic slide behavior.
  - FEATURE: 'nudgeX' propagates (shifts timeline stream).
  - FEATURE: 'connectorHeight' for configurable vertical line length.
  - ANIMATION: 2025 Auto-Expands on entry.
  - SAFETY: Texture memory management & Dynamic Card Sizing.
──────────────────────────────────────────────────────────────────────────────*/
import * as THREE from "three";
// ─── Class Definition ────────────────────────────────────────────────────────
export class Timeline3D {
    group;
    enabled = false;
    scene;
    data;
    railPoseRef;
    worldOffset;
    scale;
    spacing;
    yearGap;
    connectorHeight;
    palette;
    entries = [];
    yearMarkers = [];
    yearMap = new Map();
    clickables = [];
    layoutElements = [];
    activeIndex = 0;
    followRail = true;
    // Active card outline (cyan emissive border) for readability
    activeOutline = null;
    activeOutlineEntryIndex = -1;
    a11yImitationOutline = null;
    // ★ Timeout reference for auto-animation
    introTimeout = null;
    hideDebounceTimeout = null;
    introShowToken = 0;
    hasShownOnce = false;
    introYear = "2025";
    hideDebounceMs = 120;
    tuning = {
        activeLerpSpeed: 8,
        cardZPop: 0.15,
        curveRadius: 3.8,
        curveLerpSpeed: 8,
        cardScaleBase: 0.95,
        cardScaleAdd: 0.05,
        nodeEmissiveBase: 0.1,
        nodeEmissiveAdd: 0.6,
        glowOpacityBase: 0.1,
        glowOpacityAdd: 0.4,
        layoutSmoothness: 0.1
    };
    spineMesh = null;
    // ★ Arch ⇔ Flat System (XR Core Parity with CardRail)
    // 0 = flat (grid), 1 = fully arched (rail)
    curvatureCurrent = 0.0;
    curvatureTarget = 0.0;
    // Spine: 50-segment procedural line so it can physically bend with curvature
    spineSegments = 50;
    spinePositions = null;
    constructor(opts) {
        // Expose the live Timeline instance for A11Y/Agent bridges.
        try {
            window.__JAMOS_TIMELINE3D__ = this;
        }
        catch { }
        this.scene = opts.scene;
        this.data = opts.data;
        this.railPoseRef = opts.railPoseRef;
        this.worldOffset = opts.worldOffset ?? new THREE.Vector3(0, 1.05, 0);
        this.scale = opts.scale ?? 0.62;
        this.spacing = opts.spacing ?? 1.8;
        this.yearGap = opts.yearGap ?? 1.2;
        this.connectorHeight = opts.connectorHeight ?? 1.0;
        this.palette = {
            neon: new THREE.Color(opts.palette?.neon ?? "#78c8ff"),
            stroke: new THREE.Color(opts.palette?.stroke ?? "#1e6aa8"),
            rail: new THREE.Color(opts.palette?.rail ?? "#061A2A"),
            dark: new THREE.Color(opts.palette?.dark ?? "#000000"),
        };
        this.group = new THREE.Group();
        this.group.name = "Timeline3D";
        this.group.scale.setScalar(this.scale);
        this.#build();
        this.disableFrustumCulling();
        this.hide(true);
        this.scene.add(this.group);
        // ★ TIMELINE3D_A11Y_IMITATION_HOVER (workaround)
        // Intercept agent timeline fake-hover and render an Accessibility-look outline natively in 3D.
        try {
            window.addEventListener("jamos:fake-timeline-hover", (ev) => {
                const d = ev?.detail ?? {};
                if (d.clear) {
                    this.hideA11yImitationOutline();
                    return;
                }
                const idxRawAny = (d.entryIndex ?? d.index);
                const idx = Number.isFinite(idxRawAny) ? Math.floor(idxRawAny) : -1;
                const year = (typeof d.year === "string" ? String(d.year).trim() : "");
                if (year) {
                    this.attachA11yImitationOutline("year", year);
                }
                else if (idx >= 0) {
                    this.attachA11yImitationOutline("entry", idx);
                }
                else {
                    this.hideA11yImitationOutline();
                }
            });
        }
        catch { }
        // Hide the native imitation outline when the agent turns off.
        try {
            window.addEventListener("jamos:agent-mode-change", (ev) => {
                const active = !!ev?.detail?.active;
                if (!active)
                    this.hideA11yImitationOutline();
            });
        }
        catch { }
        // Hide immediately if Accessibility Mode is toggled off.
        try {
            window.addEventListener("jamos:a11y-enabled-change", (ev) => {
                const enabled = !!ev?.detail?.enabled;
                if (!enabled)
                    this.hideA11yImitationOutline();
            });
        }
        catch { }
    }
    // ... (Interaction Methods)
    pick(raycaster) {
        if (!this.enabled || !this.group.visible)
            return false;
        const intersects = raycaster.intersectObjects(this.clickables, false);
        if (intersects.length > 0) {
            let obj = intersects[0].object;
            while (obj && obj !== this.group) {
                if (obj.name.startsWith("YearMarker_")) {
                    const year = obj.name.replace("YearMarker_", "");
                    this.toggleYear(year);
                    try {
                        window.dispatchEvent(new CustomEvent("jamos:timeline-node-select", { detail: { type: "year", id: year, year } }));
                    }
                    catch { }
                    return true;
                }
                if (obj.name === "Timeline3D_Card") {
                    const entryGroup = obj.parent?.parent;
                    if (entryGroup && entryGroup.name.startsWith("Timeline3D_Entry_")) {
                        const idx = parseInt(entryGroup.name.replace("Timeline3D_Entry_", ""));
                        if (this.entries[idx]) {
                            this.entries[idx].clickPulse = 1.0;
                            try {
                                const item = this.entries[idx]?.item;
                                window.dispatchEvent(new CustomEvent("jamos:timeline-node-select", { detail: { type: "entry", id: String(idx), index: idx, year: item?.year, title: item?.title } }));
                            }
                            catch { }
                            return true;
                        }
                    }
                    return true;
                }
                obj = obj.parent;
            }
        }
        return false;
    }
    toggleYear(year) {
        const state = this.yearMap.get(year);
        if (state) {
            state.expanded = !state.expanded;
            state.marker.setActive(state.expanded);
        }
    }
    disableFrustumCulling(root = this.group) {
        try {
            root.traverse((o) => {
                o.frustumCulled = false;
            });
        }
        catch { }
    }
    clearIntroTimeout() {
        if (this.introTimeout) {
            clearTimeout(this.introTimeout);
            this.introTimeout = null;
        }
    }
    clearHideDebounce() {
        if (this.hideDebounceTimeout) {
            clearTimeout(this.hideDebounceTimeout);
            this.hideDebounceTimeout = null;
        }
    }
    resetIntroYearState() {
        const introState = this.yearMap.get(this.introYear);
        if (!introState)
            return;
        introState.expanded = false;
        introState.marker.setActive(false);
        for (const e of introState.entries) {
            e.visibleT = 0;
            e.t = 0;
            e.cardGroup.visible = false;
            e.connector.visible = false;
            e.cardGroup.position.z = 0;
        }
    }
    scheduleIntroExpand(delayMs = 32) {
        this.clearIntroTimeout();
        const token = this.introShowToken;
        this.introTimeout = window.setTimeout(() => {
            this.introTimeout = null;
            if (token !== this.introShowToken)
                return;
            if (!this.enabled || !this.group.visible)
                return;
            const introState = this.yearMap.get(this.introYear);
            if (!introState)
                return;
            // Do NOT auto-expand a year while the autonomous agent is running.
            if (!window.__AUTO_AGENT_ACTIVE__ && !introState.expanded) {
                introState.expanded = true;
                introState.marker.setActive(true);
            }
        }, delayMs);
    }
    setEnabled(v) { if (v)
        this.show();
    else
        this.hide(); }
    show(instant = false) {
        const wasVisible = this.enabled && this.group.visible;
        this.introShowToken += 1;
        this.clearHideDebounce();
        this.clearIntroTimeout();
        this.enabled = true;
        this.group.visible = true;
        this.disableFrustumCulling();
        if (!wasVisible) {
            this.resetIntroYearState();
            this.scheduleIntroExpand(32);
        }
        try {
            this.group.updateMatrixWorld(true);
        }
        catch { }
        if (instant || !this.hasShownOnce) {
            window.requestAnimationFrame(() => {
                if (!this.enabled || !this.group.visible)
                    return;
                this.disableFrustumCulling();
                try {
                    this.group.updateMatrixWorld(true);
                }
                catch { }
            });
            window.setTimeout(() => {
                if (!this.enabled || !this.group.visible)
                    return;
                this.disableFrustumCulling();
                try {
                    this.group.updateMatrixWorld(true);
                }
                catch { }
            }, 80);
        }
        this.hasShownOnce = true;
    }
    hide(instant = false) {
        this.introShowToken += 1;
        this.clearIntroTimeout();
        try {
            window.dispatchEvent(new CustomEvent("jamos:fake-timeline-hover", { detail: { clear: true } }));
        }
        catch { }
        if (instant) {
            this.clearHideDebounce();
            this.enabled = false;
            this.group.visible = false;
            return;
        }
        this.clearHideDebounce();
        const token = this.introShowToken;
        this.hideDebounceTimeout = window.setTimeout(() => {
            this.hideDebounceTimeout = null;
            if (token !== this.introShowToken)
                return;
            this.enabled = false;
            this.group.visible = false;
        }, this.hideDebounceMs);
    }
    setActiveEntry(i) {
        const next = THREE.MathUtils.clamp(i, 0, Math.max(0, this.entries.length - 1));
        if (next === this.activeIndex)
            return;
        this.activeIndex = next;
        this.attachActiveOutlineToEntry(this.activeIndex);
        // Agent automation: mirror the active entry with an orange A11Y border stroke.
        // (AccessibilityManager listens for this and draws the overlay even if A11Y mode is OFF.)
        if (window.__AUTO_AGENT_ACTIVE__) {
            try {
                const cam = window.__JAMOS_CAMERA__ || null;
                const rect = (typeof this.getEntryPageRect === "function") ? (this.getEntryPageRect(this.activeIndex, cam) ?? null) : null;
                window.dispatchEvent(new CustomEvent("jamos:fake-timeline-hover", { detail: { entryIndex: this.activeIndex, rect } }));
            }
            catch { }
        }
    }
    ensureActiveOutline() {
        if (this.activeOutline)
            return;
        const g = new THREE.Group();
        g.name = "Timeline3D_ActiveOutline";
        // Unit rectangle centered at origin; scaled per-card.
        const pts = [
            new THREE.Vector3(-0.5, -0.5, 0),
            new THREE.Vector3(0.5, -0.5, 0),
            new THREE.Vector3(0.5, 0.5, 0),
            new THREE.Vector3(-0.5, 0.5, 0),
            new THREE.Vector3(-0.5, -0.5, 0),
        ];
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const matInner = new THREE.LineBasicMaterial({ color: this.palette.neon, transparent: true, opacity: 0.9 });
        matInner.blending = THREE.AdditiveBlending;
        const inner = new THREE.Line(geo, matInner);
        inner.name = "Timeline3D_ActiveOutlineInner";
        g.add(inner);
        const matOuter = new THREE.LineBasicMaterial({ color: this.palette.neon, transparent: true, opacity: 0.45 });
        matOuter.blending = THREE.AdditiveBlending;
        const outer = new THREE.Line(geo, matOuter);
        outer.name = "Timeline3D_ActiveOutlineOuter";
        outer.scale.set(1.06, 1.12, 1);
        g.add(outer);
        g.visible = false;
        this.activeOutline = g;
    }
    ensureA11yImitationOutline() {
        if (this.a11yImitationOutline)
            return;
        const g = new THREE.Group();
        g.name = "Timeline3D_A11yImitationOutline";
        const pts = [
            new THREE.Vector3(-0.5, -0.5, 0),
            new THREE.Vector3(0.5, -0.5, 0),
            new THREE.Vector3(0.5, 0.5, 0),
            new THREE.Vector3(-0.5, 0.5, 0),
            new THREE.Vector3(-0.5, -0.5, 0),
        ];
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const inner = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffae00, transparent: true, opacity: 1.0 }));
        inner.name = "A11yImitationInner";
        inner.renderOrder = 9993;
        g.add(inner);
        const outer = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffae00, transparent: true, opacity: 0.45 }));
        outer.name = "A11yImitationOuter";
        outer.renderOrder = 9992;
        g.add(outer);
        g.visible = false;
        this.a11yImitationOutline = g;
    }
    hideA11yImitationOutline() {
        if (!this.a11yImitationOutline)
            return;
        this.a11yImitationOutline.visible = false;
    }
    isA11yEnabledForTimelineImitation() {
        try {
            if (!!window.__A11Y_ENABLED__)
                return true;
            const b = document.body;
            const de = document.documentElement;
            return !!(b?.classList?.contains("a11y-on") ||
                b?.classList?.contains("a11y-enabled") ||
                de?.classList?.contains("a11y-on") ||
                de?.classList?.contains("a11y-enabled"));
        }
        catch {
            return !!window.__A11Y_ENABLED__;
        }
    }
    attachA11yImitationOutline(type, id) {
        if (!this.isA11yEnabledForTimelineImitation()) {
            this.hideA11yImitationOutline();
            return;
        }
        this.ensureA11yImitationOutline();
        const outline = this.a11yImitationOutline;
        if (!outline)
            return;
        if (type === "entry") {
            const idx = typeof id === "number" ? id : Math.floor(Number(id));
            if (!Number.isFinite(idx) || idx < 0 || idx >= this.entries.length) {
                this.hideA11yImitationOutline();
                return;
            }
            const e = this.entries[idx];
            if (!e?.cardGroup || !e?.card) {
                this.hideA11yImitationOutline();
                return;
            }
            if (outline.parent !== e.cardGroup) {
                try {
                    outline.parent?.remove(outline);
                }
                catch { }
                e.cardGroup.add(outline);
            }
            let w = 1.65;
            let h = 0.90;
            try {
                const p = e.card.geometry?.parameters;
                if (p && Number.isFinite(p.width))
                    w = Number(p.width);
                if (p && Number.isFinite(p.height))
                    h = Number(p.height);
            }
            catch { }
            const padW = w * 1.065;
            const padH = h * 1.13;
            outline.position.set(0, 0, 0.028);
            outline.scale.set(padW, padH, 1);
            const outer = outline.getObjectByName("A11yImitationOuter");
            if (outer)
                outer.scale.set(1.04, 1.06, 1);
            outline.visible = true;
            return;
        }
        const year = String(id);
        const state = this.yearMap.get(year);
        if (!state?.marker?.group) {
            this.hideA11yImitationOutline();
            return;
        }
        if (outline.parent !== state.marker.group) {
            try {
                outline.parent?.remove(outline);
            }
            catch { }
            state.marker.group.add(outline);
        }
        const w = 0.58;
        const h = 0.24;
        const padW = w * 1.18;
        const padH = h * 1.38;
        outline.position.set(0, 0, 0.028);
        outline.scale.set(padW, padH, 1);
        const outer = outline.getObjectByName("A11yImitationOuter");
        if (outer)
            outer.scale.set(1.10, 1.22, 1);
        outline.visible = true;
    }
    attachActiveOutlineToEntry(entryIndex) {
        this.ensureActiveOutline();
        if (!this.activeOutline)
            return;
        // Avoid redundant re-parent/scale work if already attached to this entry.
        if (this.activeOutlineEntryIndex === entryIndex && this.activeOutline.visible)
            return;
        const e = this.entries[entryIndex];
        if (!e || !e.cardGroup || !e.card) {
            this.activeOutline.visible = false;
            this.activeOutlineEntryIndex = -1;
            return;
        }
        // Re-parent to current cardGroup so it follows perfectly.
        if (this.activeOutline.parent !== e.cardGroup) {
            try {
                this.activeOutline.parent?.remove(this.activeOutline);
            }
            catch { }
            e.cardGroup.add(this.activeOutline);
        }
        // Determine card plane size.
        let w = 1.65;
        let h = 0.9;
        try {
            const p = e.card.geometry?.parameters;
            if (p && Number.isFinite(p.width))
                w = p.width;
            if (p && Number.isFinite(p.height))
                h = p.height;
        }
        catch { }
        // Slightly bigger than the card.
        const padW = w * 1.04;
        const padH = h * 1.10;
        this.activeOutline.position.set(0, 0, 0.012);
        this.activeOutline.scale.set(padW, padH, 1);
        this.activeOutline.visible = true;
        this.activeOutlineEntryIndex = entryIndex;
    }
    // ★ Public: Match CardRail mode (rail=arched, grid=flat)
    setLayoutMode(mode) {
        this.curvatureTarget = (mode === "rail") ? 1.0 : 0.0;
    }
    // ... (Setters/Getters)
    getEntryCount() { return this.entries.length; }
    getActiveIndex() { return this.activeIndex; }
    getActiveYearLabel() {
        const e = this.entries[this.activeIndex];
        const item = e?.item ?? e;
        const y = item?.year ??
            item?.yearLabel ??
            item?.group ??
            item?.pill ??
            item?.date ??
            e?.year ??
            null;
        return y ? String(y) : null;
    }
    getActiveSpeechText() {
        const e = this.entries[this.activeIndex];
        if (!e)
            return null;
        // Support both shapes:
        // - New: entry = { item: { year,title,meta,bullets }, ... }
        // - Old: entry = { year,title,meta,bullets, ... }
        const item = e?.item ?? e;
        const year = this.getActiveYearLabel();
        const title = String(item?.title ?? item?.label ?? e?.title ?? e?.label ?? "").trim();
        const meta = String(item?.meta ?? e?.meta ?? "").trim();
        const bullets = Array.isArray(item?.bullets ?? e?.bullets)
            ? (item?.bullets ?? e?.bullets).map((b) => String(b ?? "").trim()).filter(Boolean)
            : [];
        const rest = [title, meta, bullets.join(". ")].filter(Boolean);
        if (year && rest.length > 0) {
            // IMPORTANT: Use a dash delimiter so AutonomousJamOSAgent.stripLeadingYear() can remove the year cleanly.
            const txt = `${String(year).trim()} — ${rest.join(". ")}`.replace(/\s+/g, " ").trim();
            return txt || null;
        }
        const txt = [year, ...rest].filter(Boolean).join(". ").replace(/\s+/g, " ").trim();
        return txt || null;
    }
    getWorldOffset() { return this.worldOffset; }
    setWorldOffset(x, y, z) { this.worldOffset.set(x, y, z); }
    getScale() { return this.scale; }
    setScale(v) { this.scale = Math.max(0.001, v); this.group.scale.setScalar(this.scale); }
    getSpacing() { return this.spacing; }
    setSpacing(v) { this.spacing = Math.max(0.001, v); }
    getYearGap() { return this.yearGap; }
    setYearGap(v) { this.yearGap = Math.max(0, v); }
    getFollowRail() { return this.followRail; }
    setFollowRail(v) { this.followRail = v; }
    getPalette() { return this.palette; }
    setPalette(p) {
        if (p.neon)
            this.palette.neon.set(p.neon);
        if (p.stroke)
            this.palette.stroke.set(p.stroke);
        if (p.rail)
            this.palette.rail.set(p.rail);
        if (p.dark)
            this.palette.dark.set(p.dark);
        this.rebuild();
    }
    getTuning() { return { ...this.tuning }; }
    setTuning(partial) { this.tuning = { ...this.tuning, ...partial }; }
    rebuild() {
        this.#clearBuilt();
        this.#build();
        this.disableFrustumCulling();
    }
    update(dt = 0.016) {
        // Pass 52 completion: pause active presenter computation when DOM
        // presentation ownership has been suspended (xr-vr / xr-ar). Without
        // this guard the DOM Timeline3D's outline pulse / drag tween / opacity
        // animation continued to run while ImmersiveCardRailXR/ArcSpine owned
        // the visible About presenter, wasting CPU and risking state drift.
        try {
            const probe = window.__jamosPass51?.isDOMPresenterPaused;
            if (typeof probe === 'function' && probe('dom-timeline-overlay'))
                return;
        }
        catch { }
        if (this.a11yImitationOutline?.visible && !window.__A11Y_ENABLED__) {
            this.hideA11yImitationOutline();
        }
        // Active outline pulse (subtle) for the currently read card
        if (this.activeOutline && this.activeOutline.visible) {
            const tt = performance.now() * 0.001;
            const pulse = 0.6 + 0.4 * Math.sin(tt * 3.0);
            for (const child of this.activeOutline.children) {
                const line = child;
                const mat = line.material;
                if (mat && typeof mat.opacity === "number") {
                    const base = (child.name.includes("Outer")) ? 0.35 : 0.75;
                    mat.opacity = base * pulse;
                    mat.needsUpdate = true;
                }
            }
        }
        if (this.followRail) {
            this.group.position.set(this.railPoseRef.x + this.worldOffset.x, this.railPoseRef.y + this.worldOffset.y, this.railPoseRef.z + this.worldOffset.z);
        }
        if (!this.enabled)
            return;
        // Smooth curvature transitions (rail ⇔ grid)
        const curveLerp = 1.0 - Math.exp(-this.tuning.curveLerpSpeed * dt);
        this.curvatureCurrent = THREE.MathUtils.lerp(this.curvatureCurrent, this.curvatureTarget, curveLerp);
        for (const state of this.yearMap.values()) {
            state.marker.update(dt);
        }
        // --- DYNAMIC LAYOUT ENGINE (Synchronized Stream) ---
        let currentX = 0;
        const layoutLerp = this.tuning.layoutSmoothness * (dt * 60);
        for (let i = 0, l = this.layoutElements.length; i < l; i++) {
            const el = this.layoutElements[i];
            let width = 0;
            if (el.type === 'marker') {
                width = this.yearGap;
            }
            else {
                const isExpanded = el.yearState ? el.yearState.expanded : true;
                width = isExpanded ? this.spacing : 0.05;
            }
            currentX += el.nudgeX;
            el.currentX = THREE.MathUtils.lerp(el.currentX, currentX, layoutLerp);
            // ★ Arch projection (matches CardRail cylinder math)
            // Linear stream X → curved cylinder (x,z) when curvature > 0.
            const linearX = el.currentX;
            const baseZ = (el.type === "marker") ? 0.05 : 0.0; // markers keep their slight lift
            if (this.curvatureCurrent > 0.0001) {
                const r = this.tuning.curveRadius;
                const a = linearX / Math.max(0.0001, r);
                const arcX = r * Math.sin(a);
                const arcZ = -r * (1.0 - Math.cos(a)); // negative Z pushes away from user (into scene)
                el.group.position.x = THREE.MathUtils.lerp(linearX, arcX, this.curvatureCurrent);
                el.group.position.z = baseZ + (arcZ * this.curvatureCurrent);
            }
            else {
                el.group.position.x = linearX;
                el.group.position.z = baseZ;
            }
            currentX += width;
        }
        if (this.spineMesh && this.spinePositions) {
            // Update spine points along the same stream as layoutElements.
            const segs = this.spineSegments;
            const r = this.tuning.curveRadius;
            for (let s = 0; s < segs; s++) {
                const t = (segs <= 1) ? 0 : (s / (segs - 1));
                const linearX = currentX * t;
                let x = linearX;
                let z = 0;
                if (this.curvatureCurrent > 0.0001) {
                    const a = linearX / Math.max(0.0001, r);
                    const arcX = r * Math.sin(a);
                    const arcZ = -r * (1.0 - Math.cos(a));
                    x = THREE.MathUtils.lerp(linearX, arcX, this.curvatureCurrent);
                    z = arcZ * this.curvatureCurrent;
                }
                const i3 = s * 3;
                this.spinePositions[i3 + 0] = x;
                this.spinePositions[i3 + 1] = 0;
                this.spinePositions[i3 + 2] = z;
            }
            const geo = this.spineMesh.geometry;
            const posAttr = geo.getAttribute("position");
            posAttr.needsUpdate = true;
            geo.computeBoundingSphere();
        }
        const activeLerp = dt * this.tuning.activeLerpSpeed;
        const visLerp = dt * 6.0;
        for (let i = 0, l = this.entries.length; i < l; i++) {
            const e = this.entries[i];
            const isActive = i === this.activeIndex;
            const isExpanded = e.yearState ? e.yearState.expanded : true;
            const targetVisible = isExpanded ? 1.0 : 0.0;
            e.visibleT = THREE.MathUtils.lerp(e.visibleT, targetVisible, visLerp);
            e.t = THREE.MathUtils.lerp(e.t, isActive ? 1 : 0, activeLerp);
            e.clickPulse = THREE.MathUtils.damp(e.clickPulse, 0, 15, dt);
            if (e.visibleT > 0.001 || targetVisible > 0.001) {
                e.connector.scale.y = Math.max(0.001, e.visibleT);
                e.connector.visible = true;
                e.cardGroup.position.y = e.baseY * e.visibleT;
                const scaleBase = this.tuning.cardScaleBase + e.t * this.tuning.cardScaleAdd;
                const clickScale = e.clickPulse * 0.05;
                const expansionScale = THREE.MathUtils.smoothstep(e.visibleT, 0.0, 0.7);
                const finalScale = (scaleBase - clickScale) * expansionScale;
                e.cardGroup.scale.setScalar(finalScale);
                e.cardGroup.position.z = e.t * this.tuning.cardZPop;
                const mat = e.node.material;
                const pulseEmissive = e.clickPulse * 2.0;
                mat.emissiveIntensity = this.tuning.nodeEmissiveBase + e.t * this.tuning.nodeEmissiveAdd + pulseEmissive;
                e.cardGroup.visible = true;
            }
            else {
                if (e.cardGroup.visible)
                    e.cardGroup.visible = false;
                if (e.connector.visible)
                    e.connector.visible = false;
            }
        }
    }
    // #region Build Logic
    #build() {
        this.clickables = [];
        this.yearMap.clear();
        this.layoutElements = [];
        let currentYear = null;
        let sideToggle = true;
        this.data.forEach((item, i) => {
            // Year Marker
            if (item.year !== currentYear) {
                currentYear = item.year;
                const ym = new YearMarker3D(item.year, this.palette);
                ym.group.position.set(0, 0, 0.05);
                this.group.add(ym.group);
                this.yearMarkers.push(ym);
                this.clickables.push(ym.getClickable());
                this.layoutElements.push({
                    type: 'marker',
                    group: ym.group,
                    year: item.year,
                    baseWidth: this.yearGap,
                    currentX: 0,
                    nudgeX: 0
                });
                this.yearMap.set(item.year, {
                    year: item.year,
                    expanded: false,
                    marker: ym,
                    entries: []
                });
                ym.setActive(false);
            }
            const cachedYearState = this.yearMap.get(item.year);
            const entryRoot = new THREE.Group();
            entryRoot.name = `Timeline3D_Entry_${i}`;
            entryRoot.position.set(0, 0, 0);
            this.group.add(entryRoot);
            const node = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 16), new THREE.MeshStandardMaterial({
                color: this.palette.dark,
                emissive: this.palette.stroke,
                emissiveIntensity: 0.5,
                roughness: 0.4
            }));
            node.scale.z = 0.5;
            entryRoot.add(node);
            const side = item.side ?? (sideToggle ? "top" : "bottom");
            sideToggle = !sideToggle;
            const dirY = side === "top" ? 1 : -1;
            const height = this.connectorHeight;
            const lineGeo = new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(0, 0, 0),
                new THREE.Vector3(0, height * dirY, 0)
            ]);
            const connector = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({
                color: this.palette.stroke,
                transparent: true, opacity: 0.6
            }));
            entryRoot.add(connector);
            const cardGroup = new THREE.Group();
            entryRoot.add(cardGroup);
            // ★ UPDATED: Returns 'height' so we can position nicely
            const { card, h: cardHeight } = makeCardMesh(item);
            card.name = "Timeline3D_Card";
            card.position.set(0, side === "top" ? height - (cardHeight / 2) : -height + (cardHeight / 2), 0);
            cardGroup.add(card);
            this.clickables.push(card);
            const entry = {
                item: item,
                entry: entryRoot,
                node,
                connector,
                cardGroup,
                card,
                baseY: height * dirY,
                t: 0,
                visibleT: 0.0, // Start invisible (collapsed)
                year: item.year,
                clickPulse: 0,
                yearState: cachedYearState
            };
            this.entries.push(entry);
            this.yearMap.get(item.year)?.entries.push(entry);
            this.layoutElements.push({
                type: 'entry',
                group: entryRoot,
                year: item.year,
                baseWidth: this.spacing,
                currentX: 0,
                nudgeX: item.nudgeX ?? 0,
                yearState: cachedYearState
            });
        });
        // ────────────────────────────────────────────────────────────
        // Procedural Spine (50 segments) — physically bends with curvature
        // ────────────────────────────────────────────────────────────
        this.spinePositions = new Float32Array(this.spineSegments * 3);
        const spineGeo = new THREE.BufferGeometry();
        spineGeo.setAttribute("position", new THREE.BufferAttribute(this.spinePositions, 3));
        this.spineMesh = new THREE.Line(spineGeo, new THREE.LineBasicMaterial({
            color: this.palette.dark
        }));
        const spineStroke = new THREE.Line(spineGeo, new THREE.LineBasicMaterial({
            color: this.palette.stroke, transparent: true, opacity: 0.5
        }));
        this.spineMesh.add(spineStroke);
        this.group.add(this.spineMesh);
        this.disableFrustumCulling();
    }
    #clearBuilt() {
        const children = [...this.group.children];
        for (const c of children) {
            this.group.remove(c);
            this.#disposeObject3D(c);
        }
        this.entries = [];
        this.yearMarkers = [];
        this.spineMesh = null;
        this.clickables = [];
        this.yearMap.clear();
        this.layoutElements = [];
    }
    #disposeObject3D(root) {
        root.traverse((o) => {
            if (o.geometry)
                o.geometry.dispose();
            if (o.material) {
                const mats = Array.isArray(o.material) ? o.material : [o.material];
                mats.forEach((m) => { if (m.map)
                    m.map.dispose(); m.dispose?.(); });
            }
        });
    }
    // #endregion
    // #region --- Agent Control API (Zenith) ---
    // These methods provide a stable, versioned surface for the AutonomousJamOSAgent.
    // They intentionally do not expose internal structures.
    _agentYearOrder = ["2025", "2024", "2022", "2018"];
    _agentScrollBaseX = null;
    _agentScrollRangeX = 0;
    /** Optional: override the agent's narrative year order. */
    setAgentYearOrder(order) {
        if (Array.isArray(order) && order.length > 0)
            this._agentYearOrder = [...order];
    }
    /** Returns the number of timeline "pills" the agent should consider. */
    getPillCount() {
        const ordered = this._agentYearOrder.filter((y) => this.yearMap.has(y));
        return ordered.length > 0 ? ordered.length : this.yearMap.size;
    }
    /** Ensures a pill is expanded (idempotent). */
    async expandPill(index) {
        const year = this.getYearByAgentIndex(index);
        if (!year)
            return;
        const state = this.yearMap.get(year);
        if (!state)
            return;
        if (!state.expanded)
            this.toggleYear(year);
        // Allow any internal tweening/mesh updates to settle before the agent continues.
        await new Promise((r) => setTimeout(r, 450));
    }
    /** Ensures a pill is collapsed (idempotent). */
    async collapsePill(index) {
        const year = this.getYearByAgentIndex(index);
        if (!year)
            return;
        const state = this.yearMap.get(year);
        if (!state)
            return;
        if (state.expanded)
            this.toggleYear(year);
        await new Promise((r) => setTimeout(r, 450));
    }
    /** Agent helper: indices of entries for a given year, in render order. */
    getEntryIndicesForYear(year) {
        const y = String(year ?? "");
        if (!y)
            return [];
        const out = [];
        for (let i = 0; i < this.entries.length; i++) {
            const e = this.entries[i];
            if (String(e?.year ?? "") === y)
                out.push(i);
        }
        return out;
    }
    /** Agent helper: move the active cursor to the first entry of a year (if any). */
    setActiveToYearStart(year) {
        const idxs = this.getEntryIndicesForYear(year);
        if (idxs.length > 0)
            this.setActiveEntry(idxs[0]);
    }
    getActiveEntryIndex() {
        return this.activeIndex;
    }
    setActiveEntryIndex(index) {
        this.setActiveEntry(index);
    }
    /** Collapses all expanded pills. */
    async closeAllPills() {
        // Prefer agent order if present, otherwise close whatever exists.
        const years = this._agentYearOrder.filter((y) => this.yearMap.has(y));
        const list = years.length > 0 ? years : Array.from(this.yearMap.keys());
        for (const y of list) {
            const st = this.yearMap.get(y);
            if (st?.expanded)
                this.toggleYear(y);
        }
        await new Promise((r) => setTimeout(r, 650));
    }
    /** Smoothly pans the whole timeline horizontally (0..1). */
    setScrollProgress(progress) {
        if (!this.group)
            return;
        if (this._agentScrollBaseX === null)
            this._agentScrollBaseX = this.group.position.x;
        const p = Math.max(0, Math.min(1, progress));
        const offset = -this._agentScrollRangeX * p;
        this.group.position.x = (this._agentScrollBaseX ?? 0) + offset;
    }
    /** Call after build() to compute agent scroll range. Safe to call multiple times. */
    rebuildAgentScrollBounds() {
        const xs = Array.from(this.yearMap.values())
            .map((s) => s.mesh?.position?.x)
            .filter((v) => typeof v === "number");
        if (xs.length < 2) {
            this._agentScrollRangeX = 0;
            return;
        }
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        this._agentScrollRangeX = Math.max(0, maxX - minX);
    }
    getYearByAgentIndex(index) {
        if (!Number.isFinite(index))
            return null;
        const ordered = this._agentYearOrder.filter((y) => this.yearMap.has(y));
        const list = ordered.length > 0 ? ordered : Array.from(this.yearMap.keys());
        const i = Math.max(0, Math.min(list.length - 1, Math.floor(index)));
        return list[i] ?? null;
    }
    // --------------------------------------------------------------------------
    // Agent/controller compatibility aliases
    // --------------------------------------------------------------------------
    /** Maps a pill index (agent index) to its year label. */
    getYearForPillIndex(pillIndex) {
        return this.getYearByAgentIndex(pillIndex);
    }
    /** Back-compat alias used by older controller glue. */
    getIndicesForYear(year) {
        return this.getEntryIndicesForYear(year);
    }
    // #endregion
    // ---------------------------------------------------------------------------
    // Accessibility (A11Y): Orange border-stroke hover for Timeline cards + year pills
    // ---------------------------------------------------------------------------
    _a11yLastId = null;
    _a11yTmpV = Array.from({ length: 8 }, () => new THREE.Vector3());
    _a11yTmpNdc = new THREE.Vector3();
    _a11yGetCanvasRect() {
        const c = document.querySelector("canvas");
        return c?.getBoundingClientRect?.() || new DOMRect(0, 0, window.innerWidth, window.innerHeight);
    }
    _a11yProjectToPage(camera, world, canvasRect) {
        this._a11yTmpNdc.copy(world).project(camera);
        return {
            x: canvasRect.left + (this._a11yTmpNdc.x * 0.5 + 0.5) * canvasRect.width,
            y: canvasRect.top + (-this._a11yTmpNdc.y * 0.5 + 0.5) * canvasRect.height,
        };
    }
    _a11yMeshToPageRect(mesh, camera, canvasRect, padPx = 6) {
        const m = mesh;
        const g = m.geometry;
        if (!g)
            return null;
        if (!g.boundingBox) {
            try {
                g.computeBoundingBox?.();
            }
            catch { }
        }
        const bb = g.boundingBox;
        if (!bb)
            return null;
        const min = bb.min;
        const max = bb.max;
        const v = this._a11yTmpV;
        v[0].set(min.x, min.y, min.z);
        v[1].set(max.x, min.y, min.z);
        v[2].set(max.x, max.y, min.z);
        v[3].set(min.x, max.y, min.z);
        v[4].set(min.x, min.y, max.z);
        v[5].set(max.x, min.y, max.z);
        v[6].set(max.x, max.y, max.z);
        v[7].set(min.x, max.y, max.z);
        for (let i = 0; i < 8; i++)
            v[i].applyMatrix4(mesh.matrixWorld);
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (let i = 0; i < 8; i++) {
            const s = this._a11yProjectToPage(camera, v[i], canvasRect);
            minX = Math.min(minX, s.x);
            minY = Math.min(minY, s.y);
            maxX = Math.max(maxX, s.x);
            maxY = Math.max(maxY, s.y);
        }
        if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY))
            return null;
        return {
            x: minX - padPx,
            y: minY - padPx,
            w: Math.max(1, (maxX - minX) + padPx * 2),
            h: Math.max(1, (maxY - minY) + padPx * 2),
        };
    }
    _a11yDispatch(action, detail) {
        try {
            window.dispatchEvent(new CustomEvent("a11y:manual-hover", { detail: { action, ...detail } }));
        }
        catch { }
    }
    _a11yLeave() {
        if (!this._a11yLastId)
            return;
        this._a11yDispatch("leave", { id: this._a11yLastId, context: "timeline", slot: "timelineHover" });
        this._a11yLastId = null;
    }
    getEntryPageRect(entryIndex, camera) {
        const idx = Math.floor(entryIndex);
        const entry = this.entries[idx];
        if (!entry || !entry.card)
            return null;
        try {
            entry.card.updateWorldMatrix(true, false);
        }
        catch { }
        try {
            camera.updateMatrixWorld?.(true);
        }
        catch { }
        const canvasRect = this._a11yGetCanvasRect();
        return this._a11yMeshToPageRect(entry.card, camera, canvasRect, 6);
    }
    getNodePageRect(index, camera) {
        return this.getEntryPageRect(index, camera);
    }
    getYearPageRect(year, camera) {
        const y = String(year ?? "").trim();
        if (!y)
            return null;
        const st = this.yearMap.get(y);
        const badge = st?.marker?.getClickable?.();
        if (!badge)
            return null;
        try {
            badge.updateWorldMatrix(true, false);
        }
        catch { }
        try {
            camera.updateMatrixWorld?.(true);
        }
        catch { }
        const canvasRect = this._a11yGetCanvasRect();
        return this._a11yMeshToPageRect(badge, camera, canvasRect, 6);
    }
    updateA11yHover(raycaster) {
        if (window.__AUTO_AGENT_ACTIVE__) {
            this._a11yLeave();
            return;
        }
        if (!window.__A11Y_ENABLED__) {
            this._a11yLeave();
            return;
        }
        const cam = raycaster.camera;
        if (!cam) {
            this._a11yLeave();
            return;
        }
        if (!this.clickables || this.clickables.length === 0) {
            this._a11yLeave();
            return;
        }
        const hits = raycaster.intersectObjects(this.clickables, true);
        if (!hits.length) {
            this._a11yLeave();
            return;
        }
        let obj = hits[0].object;
        let type = "";
        let entryIndex = -1;
        let yearStr = "";
        let label = "";
        while (obj) {
            const ud = obj.userData;
            const t = String(ud?.__timelineType ?? "").toLowerCase();
            if (t === "entry") {
                type = "entry";
                entryIndex = Number.isFinite(ud?.__timelineEntryIndex) ? Math.floor(ud.__timelineEntryIndex) : -1;
                label = String(ud?.__timelineLabel ?? "Timeline Item");
                break;
            }
            if (t === "year") {
                type = "year";
                yearStr = String(ud?.__timelineYear ?? ud?.__timelineLabel ?? "").trim();
                label = yearStr || String(ud?.__timelineLabel ?? "Year");
                break;
            }
            if (obj.parent === this.group)
                break;
            obj = obj.parent;
        }
        if (!type) {
            this._a11yLeave();
            return;
        }
        let targetMesh = null;
        if (type === "entry" && entryIndex >= 0)
            targetMesh = this.entries?.[entryIndex]?.card ?? null;
        if (type === "year" && yearStr)
            targetMesh = this.yearMap.get(yearStr)?.marker?.getClickable?.() ?? null;
        if (!targetMesh)
            targetMesh = hits[0].object;
        const canvasRect = this._a11yGetCanvasRect();
        try {
            targetMesh.updateWorldMatrix(true, false);
        }
        catch { }
        const rect = this._a11yMeshToPageRect(targetMesh, cam, canvasRect, 6);
        if (!rect) {
            this._a11yLeave();
            return;
        }
        const id = (type === "entry") ? `timeline:entry:${entryIndex}` : `timeline:year:${yearStr}`;
        const action = (this._a11yLastId === id) ? "move" : "enter";
        this._a11yLastId = id;
        this._a11yDispatch(action, {
            id,
            text: label,
            rect,
            shape: "rect",
            context: "timeline",
            slot: "timelineHover",
            priority: 215,
        });
    }
}
// ─── Shared Geometry / Texture Helpers ───────────────────────────────────────
// #region YearMarker3D
class YearMarker3D {
    group;
    badge;
    targetScale = 1.0;
    constructor(year, palette) {
        this.group = new THREE.Group();
        this.group.name = `YearMarker_${year}`;
        const tex = makeYearBadgeTexture(year);
        tex.colorSpace = THREE.SRGBColorSpace;
        const w = 0.55;
        const h = 0.22;
        this.badge = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({
            map: tex,
            transparent: true,
            color: 0xffffff
        }));
        this.badge.position.z = 0.01;
        this.group.add(this.badge);
        const bg = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, h * 0.8), new THREE.MeshBasicMaterial({ color: palette.rail }));
        this.group.add(bg);
    }
    getClickable() { return this.badge; }
    setActive(isActive) {
        this.targetScale = isActive ? 1.0 : 0.85;
        this.badge.material.opacity = isActive ? 1.0 : 0.5;
    }
    setPalette(_c) { }
    update(dt) {
        const s = THREE.MathUtils.lerp(this.group.scale.x, this.targetScale, dt * 5);
        this.group.scale.setScalar(s);
    }
}
// #endregion
// #region Texture Generators (Updated for Safety & Dynamic Size)
function makeCardMesh(item) {
    // 1. Generate Texture with Dynamic Height
    const tex = makeCardTexture(item);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        roughness: 0.4,
        metalness: 0.1,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.15
    });
    // 2. Calculate Geometry Aspect Ratio from Texture Dimensions
    const img = tex.image;
    // Fallback if image is missing (safety)
    const texW = img ? img.width : 512;
    const texH = img ? img.height : 220;
    // Base width in 3D units is 1.65 (from your original code)
    const baseW = 1.65;
    const aspect = texH / texW;
    const baseH = baseW * aspect;
    const geo = new THREE.PlaneGeometry(baseW, baseH);
    const card = new THREE.Mesh(geo, mat);
    return { card, h: baseH };
}
function makeCardTexture(item) {
    const w = 512;
    const pad = 24;
    const titleFontH = 32;
    const metaFontH = 28;
    const lineH = 24; // Bullet line height
    // 1. Calculate Required Height (Dynamic Sizing)
    // We need a dummy context to measure text
    const dummyC = document.createElement("canvas");
    const dummyG = dummyC.getContext("2d");
    let contentH = pad + 10; // Top padding
    // Title Height
    dummyG.font = "800 26px ui-sans-serif, system-ui, sans-serif";
    const titleLines = measureTextLines(dummyG, item.title, w - (pad * 2));
    contentH += titleLines * titleFontH + 4;
    // Meta Height
    contentH += metaFontH;
    // Bullets Height
    dummyG.font = "400 16px ui-sans-serif, system-ui, sans-serif";
    (item.bullets || []).slice(0, 4).forEach(b => {
        const bLines = measureTextLines(dummyG, b, w - (pad * 2) - 15);
        contentH += bLines * lineH;
    });
    contentH += pad; // Bottom padding
    // Enforce min height so short cards don't look weird
    const h = Math.max(220, contentH);
    // 2. Draw Real Canvas
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    // Safety Check: Never upload 0x0
    if (c.width === 0)
        c.width = 1;
    if (c.height === 0)
        c.height = 1;
    roundRect(g, 2, 2, w - 4, h - 4, 12);
    g.fillStyle = "#0b2136";
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = "#1e6aa8";
    g.stroke();
    let cursorY = pad + 10;
    g.textAlign = "left";
    g.textBaseline = "top";
    g.fillStyle = "#e6f2ff";
    g.font = "800 26px ui-sans-serif, system-ui, sans-serif";
    wrapText(g, item.title, pad, cursorY, w - (pad * 2), titleFontH, 3);
    cursorY += titleLines * titleFontH + 4;
    g.fillStyle = "#9ec8ff";
    g.font = "600 18px ui-sans-serif, system-ui, sans-serif";
    const orgText = item.meta.toUpperCase();
    g.fillText(orgText, pad, cursorY);
    cursorY += metaFontH;
    g.fillStyle = "rgba(230, 242, 255, 0.85)";
    g.font = "400 16px ui-sans-serif, system-ui, sans-serif";
    (item.bullets || []).slice(0, 4).forEach((b) => {
        g.fillText("•", pad, cursorY);
        // Actually draw the wrapped text now
        const linesDrawn = wrapText(g, b, pad + 15, cursorY, w - (pad * 2) - 15, lineH, 3);
        cursorY += linesDrawn * lineH;
    });
    const tex = new THREE.CanvasTexture(c);
    // Important texture settings
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
}
function makeYearBadgeTexture(year) {
    const w = 128;
    const h = 64;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    if (c.width === 0)
        c.width = 1; // Safety
    if (c.height === 0)
        c.height = 1;
    roundRect(g, 4, 4, w - 8, h - 8, 24);
    g.fillStyle = "#000000";
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = "#ffffff";
    g.stroke();
    g.fillStyle = "#ffffff";
    g.font = "800 32px ui-sans-serif, system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(year, w / 2, h / 2 + 2);
    return new THREE.CanvasTexture(c);
}
function roundRect(ctx, x, y, w, h, r) {
    if (w < 2 * r)
        r = w / 2;
    if (h < 2 * r)
        r = h / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
}
// Returns number of lines drawn
function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
    const words = (text || "").split(" ");
    let line = "";
    let lines = 1;
    for (let i = 0; i < words.length; i++) {
        const test = line + words[i] + " ";
        if (ctx.measureText(test).width > maxW && i > 0) {
            ctx.fillText(line.trim(), x, y);
            line = words[i] + " ";
            y += lineH;
            lines++;
            if (lines > maxLines) {
                // Draw what we have and stop
                // ctx.fillText(line.trim() + "...", x, y); // Optional ellipsis
                return maxLines;
            }
        }
        else {
            line = test;
        }
    }
    ctx.fillText(line.trim(), x, y);
    return lines;
}
// Helper to calculate height without drawing
function measureTextLines(ctx, text, maxW) {
    const words = (text || "").split(" ");
    let line = "";
    let lines = 1;
    for (let i = 0; i < words.length; i++) {
        const test = line + words[i] + " ";
        if (ctx.measureText(test).width > maxW && i > 0) {
            line = words[i] + " ";
            lines++;
        }
        else {
            line = test;
        }
    }
    return lines;
}
// #endregion
