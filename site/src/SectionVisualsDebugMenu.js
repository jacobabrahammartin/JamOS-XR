import { SECTION_VISUALS_LIST } from "./SectionVisualsSystem.js";
function isTypingTarget(ev) {
    const t = ev.target;
    if (!t)
        return false;
    const tag = t.tagName?.toLowerCase();
    return tag === "input" || tag === "textarea" || tag === "select" || t.isContentEditable;
}
function colorToHexString(c) {
    if (!c)
        return "#ffffff";
    if (typeof c === "string")
        return c;
    if (c.isColor && typeof c.getHexString === "function")
        return "#" + c.getHexString();
    return "#ffffff";
}
export function createSectionVisualsDebugMenu(opts) {
    const { system, mount, getSectionStructure } = opts;
    let isOpen = true;
    let isVisible = false; // Hidden by default
    // Initial state based on "home"
    const initialCfg = system.getSectionConfig("home");
    const state = {
        activeRoute: "home",
        enabled: initialCfg.enabled ?? true,
        visualType: initialCfg.visualType,
        primaryColor: colorToHexString(initialCfg.primaryColor),
        secondaryColor: colorToHexString(initialCfg.secondaryColor),
        distortion: initialCfg.distortion,
        speed: initialCfg.speed,
        opacity: initialCfg.opacity,
        noiseScale: initialCfg.noiseScale ?? 1.0,
        scanlines: initialCfg.scanlines ?? 0.0,
        fillStrength: initialCfg.fillStrength ?? 0.0,
        posX: system.root.position.x,
        posY: system.root.position.y,
        posZ: system.root.position.z,
        scale: system.root.scale.x,
    };
    // ─────────────────────────────────────────────────────────────
    // DOM Creation
    // ─────────────────────────────────────────────────────────────
    const container = document.createElement("div");
    container.id = "section-visuals-debug-panel";
    container.classList.add("cursor-debug-panel");
    Object.assign(container.style, {
        position: "fixed",
        top: "100px",
        left: "20px",
        width: "340px", // Slightly wider for card labels
        backgroundColor: "rgba(5, 7, 18, 0.96)",
        backdropFilter: "blur(16px)",
        border: "1px solid rgba(255, 68, 136, 0.35)",
        borderRadius: "8px",
        color: "#ffccff",
        fontFamily: '"Consolas", "Monaco", monospace',
        fontSize: "11px",
        zIndex: "100000",
        display: "none", // Hidden by default
        flexDirection: "column",
        boxShadow: "0 12px 40px rgba(0,0,0,0.8)",
        userSelect: "none",
        transition: "opacity 0.3s ease",
    });
    const header = document.createElement("div");
    Object.assign(header.style, {
        padding: "10px",
        borderBottom: "1px solid rgba(255, 68, 136, 0.15)",
        cursor: "move",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        background: "rgba(255, 68, 136, 0.05)",
        borderRadius: "8px 8px 0 0",
        touchAction: "none",
    });
    header.innerHTML = `
    <span style="color: #ff4488; font-weight: 700; letter-spacing: 1px;">VISUALS_MGR</span>
    <div style="display:flex; gap:8px; align-items:center;">
      <span style="opacity:0.5; font-size:9px;">[SHIFT+H]</span>
      <button id="visuals-toggle" style="background:none; border:none; color:#ff4488; cursor:pointer; font-size:12px; font-weight:bold;">▼</button>
    </div>
  `;
    container.appendChild(header);
    const content = document.createElement("div");
    Object.assign(content.style, {
        padding: "12px",
        display: "flex",
        flexDirection: "column",
        maxHeight: "80vh",
        overflowY: "auto",
    });
    container.appendChild(content);
    // ─────────────────────────────────────────────────────────────
    // Interaction Logic
    // ─────────────────────────────────────────────────────────────
    const toggleBtn = header.querySelector("#visuals-toggle");
    const setOpen = (open) => {
        isOpen = open;
        content.style.display = isOpen ? "flex" : "none";
        toggleBtn.innerText = isOpen ? "▼" : "▲";
    };
    toggleBtn.onclick = () => setOpen(!isOpen);
    const onKey = (e) => {
        if (isTypingTarget(e))
            return;
        if (e.shiftKey && e.key.toLowerCase() === "h") {
            isVisible = !isVisible;
            container.style.display = isVisible ? "flex" : "none";
        }
    };
    window.addEventListener("keydown", onKey);
    let dragging = false;
    let dragOX = 0;
    let dragOY = 0;
    const onPointerMove = (e) => {
        if (!dragging)
            return;
        container.style.left = `${e.clientX - dragOX}px`;
        container.style.top = `${e.clientY - dragOY}px`;
        container.style.right = "auto";
    };
    const onPointerUp = () => {
        dragging = false;
        document.removeEventListener("pointermove", onPointerMove);
        document.removeEventListener("pointerup", onPointerUp);
    };
    header.addEventListener("pointerdown", (e) => {
        if (typeof e.button === "number" && e.button !== 0)
            return;
        dragging = true;
        const r = container.getBoundingClientRect();
        dragOX = e.clientX - r.left;
        dragOY = e.clientY - r.top;
        document.addEventListener("pointermove", onPointerMove);
        document.addEventListener("pointerup", onPointerUp);
    });
    // ─────────────────────────────────────────────────────────────
    // UI Helpers
    // ─────────────────────────────────────────────────────────────
    const inputs = [];
    function refreshAllInputs() {
        inputs.forEach((fn) => fn());
    }
    // Reuse same object to avoid GC pressure during drag events
    const _updatePayload = {
        enabled: true,
        visualType: "gifStarfield",
        primaryColor: "",
        secondaryColor: "",
        distortion: 0,
        speed: 0,
        opacity: 0,
        noiseScale: 1,
        scanlines: 0,
        fillStrength: 0
    };
    // Push current `state` params to the `state.activeRoute`
    function pushUpdate() {
        _updatePayload.enabled = state.enabled;
        _updatePayload.visualType = state.visualType;
        _updatePayload.primaryColor = state.primaryColor;
        _updatePayload.secondaryColor = state.secondaryColor;
        _updatePayload.distortion = state.distortion;
        _updatePayload.speed = state.speed;
        _updatePayload.opacity = state.opacity;
        _updatePayload.noiseScale = state.noiseScale;
        _updatePayload.scanlines = state.scanlines;
        _updatePayload.fillStrength = state.fillStrength;
        system.updateSectionConfig(state.activeRoute, _updatePayload);
        system.root.position.set(state.posX, state.posY, state.posZ);
        system.root.scale.setScalar(state.scale);
    }
    // Pull params from a config object into `state` (for the Detailed Editor)
    function updateUIFromConfig(cfg) {
        state.enabled = cfg.enabled ?? true;
        state.visualType = cfg.visualType;
        state.primaryColor = colorToHexString(cfg.primaryColor);
        state.secondaryColor = colorToHexString(cfg.secondaryColor);
        state.distortion = cfg.distortion;
        state.speed = cfg.speed;
        state.opacity = cfg.opacity;
        state.noiseScale = cfg.noiseScale ?? 1.0;
        state.scanlines = cfg.scanlines ?? 0.0;
        state.fillStrength = cfg.fillStrength ?? 0.0;
        refreshAllInputs();
    }
    function createSectionHeader(txt) {
        const d = document.createElement("div");
        d.innerHTML = `<div style="color: #aa5588; margin: 12px 0 6px 0; text-transform: uppercase; font-size: 10px; font-weight: 700; border-bottom: 1px solid #442233; padding-bottom: 3px;">${txt}</div>`;
        content.appendChild(d);
    }
    function createRow(p) {
        const d = document.createElement("div");
        Object.assign(d.style, { display: "flex", gap: "8px", marginBottom: "6px", alignItems: "center" });
        p.appendChild(d);
        return d;
    }
    function createSelect(p, options, getter, cb, labelText) {
        const row = createRow(p);
        if (labelText) {
            const l = document.createElement("label");
            l.innerText = labelText;
            Object.assign(l.style, { flex: "0 0 80px", color: "#ffbadd" });
            row.appendChild(l);
        }
        const s = document.createElement("select");
        Object.assign(s.style, { flex: "1", background: "rgba(0,0,0,0.5)", color: "#fff", border: "1px solid #444", borderRadius: "4px", padding: "2px 4px", fontSize: "10px", height: "22px" });
        options.forEach((o) => {
            const op = document.createElement("option");
            op.value = o;
            op.innerText = o;
            s.appendChild(op);
        });
        s.onchange = (e) => cb(e.target.value);
        const update = () => {
            s.value = getter();
        };
        update();
        inputs.push(update);
        row.appendChild(s);
        return s;
    }
    function createCheckbox(p, lbl, getter, cb) {
        const row = createRow(p);
        const l = document.createElement("label");
        l.innerText = lbl;
        Object.assign(l.style, { flex: "0 0 80px", color: "#ffbadd" });
        const wrap = document.createElement("div");
        Object.assign(wrap.style, { flex: "1", display: "flex", alignItems: "center", gap: "8px" });
        const i = document.createElement("input");
        i.type = "checkbox";
        Object.assign(i.style, { width: "14px", height: "14px", accentColor: "#ff4488", cursor: "pointer" });
        const txt = document.createElement("span");
        Object.assign(txt.style, { fontSize: "10px", opacity: 0.85 });
        i.onchange = () => {
            const v = i.checked;
            txt.innerText = v ? "ON" : "OFF";
            cb(v);
        };
        const update = () => {
            const v = getter();
            i.checked = v;
            txt.innerText = v ? "ON" : "OFF";
        };
        update();
        inputs.push(update);
        wrap.appendChild(i);
        wrap.appendChild(txt);
        row.appendChild(l);
        row.appendChild(wrap);
    }
    function createColorInput(p, lbl, getter, cb) {
        const row = createRow(p);
        const l = document.createElement("label");
        l.innerText = lbl;
        Object.assign(l.style, { flex: "0 0 80px", color: "#ffbadd" });
        const i = document.createElement("input");
        i.type = "color";
        Object.assign(i.style, { flex: "1", border: "none", height: "22px", cursor: "pointer", background: "none" });
        i.oninput = (e) => cb(e.target.value);
        const update = () => {
            i.value = getter();
        };
        update();
        inputs.push(update);
        row.appendChild(l);
        row.appendChild(i);
    }
    function createNumberInput(p, lbl, getter, cb) {
        const row = createRow(p);
        const l = document.createElement("label");
        l.innerText = lbl;
        Object.assign(l.style, { flex: "0 0 80px", color: "#ffbadd" });
        const i = document.createElement("input");
        i.type = "number";
        Object.assign(i.style, { flex: "1", background: "rgba(0,0,0,0.5)", border: "1px solid #333", color: "white", fontSize: "10px", padding: "2px", borderRadius: "4px", height: "20px" });
        i.step = "0.1";
        i.onchange = (e) => cb(parseFloat(e.target.value));
        const update = () => {
            i.value = String(Number(getter()).toFixed(2));
        };
        update();
        inputs.push(update);
        row.appendChild(l);
        row.appendChild(i);
    }
    function createSlider(p, lbl, min, max, getter, cb) {
        const row = createRow(p);
        const label = document.createElement("label");
        label.innerText = lbl;
        Object.assign(label.style, { flex: "0 0 80px", color: "#ffbadd" });
        const i = document.createElement("input");
        i.type = "range";
        i.min = String(min);
        i.max = String(max);
        i.step = "0.01";
        Object.assign(i.style, { flex: "1", accentColor: "#ff4488", height: "6px", cursor: "pointer" });
        const valSpan = document.createElement("span");
        Object.assign(valSpan.style, { width: "42px", textAlign: "right", color: "#fff", fontSize: "10px" });
        i.oninput = (e) => {
            const v = parseFloat(e.target.value);
            valSpan.innerText = v.toFixed(2);
            cb(v);
        };
        const update = () => {
            const v = getter();
            i.value = String(v);
            valSpan.innerText = v.toFixed(2);
        };
        update();
        inputs.push(update);
        row.appendChild(label);
        row.appendChild(i);
        row.appendChild(valSpan);
    }
    // ─────────────────────────────────────────────────────────────
    // BUILD: Main Section Assign
    // ─────────────────────────────────────────────────────────────
    createSectionHeader("Quick Assign (Sections)");
    const structure = getSectionStructure();
    const mainKeys = ["home", "about", "projects", "contact", "skills", "settings"];
    mainKeys.forEach((key) => {
        const row = createRow(content);
        // /Label
        const lbl = document.createElement("div");
        lbl.innerText = key.toUpperCase();
        Object.assign(lbl.style, { flex: "0 0 60px", fontSize: "9px", color: "#ffccff", fontWeight: "bold" });
        row.appendChild(lbl);
        // Toggle
        const enWrap = document.createElement("div");
        Object.assign(enWrap.style, { flex: "0 0 60px", display: "flex", alignItems: "center", gap: "6px" });
        const en = document.createElement("input");
        en.type = "checkbox";
        en.checked = system.getSectionConfig(key).enabled ?? true;
        Object.assign(en.style, { width: "14px", height: "14px", accentColor: "#ff4488", cursor: "pointer" });
        const enTxt = document.createElement("span");
        enTxt.innerText = en.checked ? "ON" : "OFF";
        Object.assign(enTxt.style, { fontSize: "9px", opacity: 0.8 });
        en.onchange = () => {
            const existing = system.getSectionConfig(key);
            system.updateSectionConfig(key, {
                ...existing,
                enabled: en.checked,
            });
            enTxt.innerText = en.checked ? "ON" : "OFF";
            // If we are currently editing this section, update the detailed view
            if (state.activeRoute === key) {
                state.enabled = en.checked;
                refreshAllInputs();
            }
        };
        enWrap.appendChild(en);
        enWrap.appendChild(enTxt);
        row.appendChild(enWrap);
        // Dropdown
        const currentCfg = system.getSectionConfig(key);
        const sel = document.createElement("select");
        Object.assign(sel.style, { flex: "1", background: "rgba(0,0,0,0.5)", color: "#fff", border: "1px solid #444", borderRadius: "4px", padding: "2px", fontSize: "10px", height: "22px" });
        SECTION_VISUALS_LIST.forEach((opt) => {
            const op = document.createElement("option");
            op.value = opt;
            op.innerText = opt;
            if (opt === currentCfg.visualType)
                op.selected = true;
            sel.appendChild(op);
        });
        sel.onchange = (e) => {
            const val = e.target.value;
            const existing = system.getSectionConfig(key);
            system.updateSectionConfig(key, {
                ...existing,
                visualType: val,
            });
            if (state.activeRoute === key) {
                state.visualType = val;
                refreshAllInputs();
            }
        };
        row.appendChild(sel);
    });
    // ─────────────────────────────────────────────────────────────
    // BUILD: Individual Card Assign (Expanded!)
    // ─────────────────────────────────────────────────────────────
    // Iterate through EVERY card in the structure and make a row for it.
    Object.entries(structure).forEach(([section, cards]) => {
        if (!cards || cards.length === 0)
            return;
        createSectionHeader(`${section.toUpperCase()} ITEMS`);
        cards.forEach((cardId) => {
            const route = `${section}:${cardId}`; // e.g. "about:Who I Am"
            const row = createRow(content);
            // Label (Card Name) - truncated slightly for space
            const lbl = document.createElement("div");
            lbl.innerText = cardId;
            lbl.title = cardId; // Tooltip for full name
            Object.assign(lbl.style, {
                flex: "0 0 80px",
                fontSize: "9px",
                color: "#ffccff",
                opacity: "0.7",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                cursor: "help"
            });
            row.appendChild(lbl);
            // Toggle
            const enWrap = document.createElement("div");
            Object.assign(enWrap.style, { flex: "0 0 60px", display: "flex", alignItems: "center", gap: "6px" });
            const en = document.createElement("input");
            en.type = "checkbox";
            // Note: getSectionConfig handles fallback, so this will show Parent status if Child undefined.
            // But creating a checkbox creates an override instantly.
            const currentCfg = system.getSectionConfig(route);
            en.checked = currentCfg.enabled ?? true;
            Object.assign(en.style, { width: "14px", height: "14px", accentColor: "#ff4488", cursor: "pointer" });
            const enTxt = document.createElement("span");
            enTxt.innerText = en.checked ? "ON" : "OFF";
            Object.assign(enTxt.style, { fontSize: "9px", opacity: 0.8 });
            en.onchange = () => {
                // Fetch fresh config (could be fallback or existing override)
                const existing = system.getSectionConfig(route);
                // Force an update to THIS specific route
                system.updateSectionConfig(route, {
                    ...existing,
                    enabled: en.checked
                });
                enTxt.innerText = en.checked ? "ON" : "OFF";
                // If detailed editor is focused on this card, update it
                if (state.activeRoute === route) {
                    state.enabled = en.checked;
                    refreshAllInputs();
                }
            };
            enWrap.appendChild(en);
            enWrap.appendChild(enTxt);
            row.appendChild(enWrap);
            // Dropdown
            const sel = document.createElement("select");
            Object.assign(sel.style, { flex: "1", background: "rgba(0,0,0,0.5)", color: "#fff", border: "1px solid #444", borderRadius: "4px", padding: "2px", fontSize: "10px", height: "22px" });
            SECTION_VISUALS_LIST.forEach((opt) => {
                const op = document.createElement("option");
                op.value = opt;
                op.innerText = opt;
                if (opt === currentCfg.visualType)
                    op.selected = true;
                sel.appendChild(op);
            });
            sel.onchange = (e) => {
                const val = e.target.value;
                const existing = system.getSectionConfig(route);
                system.updateSectionConfig(route, {
                    ...existing,
                    visualType: val
                });
                if (state.activeRoute === route) {
                    state.visualType = val;
                    refreshAllInputs();
                }
                // Auto-switch Detailed Editor to this item so user can tweak params immediately
                // This is a nice UX touch for "expanding" into details
                state.activeRoute = route;
                updateUIFromConfig(system.getSectionConfig(route));
                // Note: system.setRoute usually moves the camera/focus, 
                // we might NOT want to force navigation here, just config editing.
                // So we update the Detailed Editor dropdown only.
                refreshAllInputs(); // Will update the Target select at the bottom
            };
            row.appendChild(sel);
        });
    });
    // ─────────────────────────────────────────────────────────────
    // BUILD: Detailed Editor
    // ─────────────────────────────────────────────────────────────
    createSectionHeader("Detailed Editor (Fine Tune)");
    // Construct all routes for the dropdown
    const allRoutes = [...mainKeys];
    Object.entries(structure).forEach(([section, cards]) => {
        if (cards && cards.length > 0) {
            cards.forEach((c) => allRoutes.push(`${section}:${c}`));
        }
    });
    createSelect(content, allRoutes, () => state.activeRoute, (v) => {
        state.activeRoute = v;
        const cfg = system.getSectionConfig(v);
        updateUIFromConfig(cfg);
        // Optional: Navigate system to visualize changes?
        // system.setRoute(v); 
    }, "Target");
    createCheckbox(content, "Enabled", () => state.enabled, (v) => { state.enabled = v; pushUpdate(); });
    createSelect(content, SECTION_VISUALS_LIST, () => state.visualType, (v) => { state.visualType = v; pushUpdate(); }, "Type");
    createColorInput(content, "Primary", () => state.primaryColor, (v) => { state.primaryColor = v; pushUpdate(); });
    createColorInput(content, "Secondary", () => state.secondaryColor, (v) => { state.secondaryColor = v; pushUpdate(); });
    createSectionHeader("Parameters");
    createSlider(content, "Distortion", 0, 2, () => state.distortion, (v) => { state.distortion = v; pushUpdate(); });
    createSlider(content, "Speed", 0, 3, () => state.speed, (v) => { state.speed = v; pushUpdate(); });
    createSlider(content, "Opacity", 0, 1, () => state.opacity, (v) => { state.opacity = v; pushUpdate(); });
    createSlider(content, "Noise", 0.1, 10, () => state.noiseScale, (v) => { state.noiseScale = v; pushUpdate(); });
    createSlider(content, "Scanlines", 0, 1, () => state.scanlines, (v) => { state.scanlines = v; pushUpdate(); });
    createSlider(content, "Fill Str", 0, 1, () => state.fillStrength, (v) => { state.fillStrength = v; pushUpdate(); });
    createSectionHeader("Global Transform");
    createNumberInput(content, "Pos X", () => state.posX, (v) => { state.posX = v; pushUpdate(); });
    createNumberInput(content, "Pos Y", () => state.posY, (v) => { state.posY = v; pushUpdate(); });
    createNumberInput(content, "Pos Z", () => state.posZ, (v) => { state.posZ = v; pushUpdate(); });
    createSlider(content, "Scale", 0.1, 5.0, () => state.scale, (v) => { state.scale = v; pushUpdate(); });
    const btn = document.createElement("button");
    btn.innerText = "📋 COPY CONFIG (JSON)";
    Object.assign(btn.style, {
        width: "100%",
        marginTop: "12px",
        padding: "8px",
        borderRadius: "4px",
        background: "rgba(255, 68, 136, 0.1)",
        border: "1px solid #ff4488",
        color: "#ff4488",
        cursor: "pointer",
        fontWeight: "bold",
        fontSize: "10px",
    });
    btn.onclick = () => {
        const cfg = system.getSectionConfig(state.activeRoute);
        const cleanCfg = {
            ...cfg,
            enabled: cfg.enabled ?? true,
            primaryColor: colorToHexString(cfg.primaryColor),
            secondaryColor: colorToHexString(cfg.secondaryColor),
        };
        const json = JSON.stringify(cleanCfg, null, 2);
        navigator.clipboard.writeText(json);
        console.log(`[SectionVisuals] Config for '${state.activeRoute}':\n${json}`);
    };
    content.appendChild(btn);
    mount.appendChild(container);
    // 3. API Return
    return {
        dispose() {
            window.removeEventListener("keydown", onKey);
            document.removeEventListener("pointermove", onPointerMove);
            document.removeEventListener("pointerup", onPointerUp);
            container.remove();
        },
        setVisible: (visible) => {
            isVisible = visible;
            container.style.display = visible ? "flex" : "none";
        },
        setPosition: (x, y) => {
            container.style.left = `${x}px`;
            container.style.top = `${y}px`;
            container.style.right = "auto";
            container.style.bottom = "auto";
        }
    };
}
