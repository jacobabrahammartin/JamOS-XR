import { SKILLS_SYSTEM_VISUALS } from "./SkillsBackdropSystem.js";
const ALL_VISUALS = SKILLS_SYSTEM_VISUALS;
const LAYER_MODES = ["world", "background", "overlay"];
let uidCounter = 0;
function getUid(prefix) {
    return `debug-ui-${prefix}-${uidCounter++}`;
}
function isTypingTarget(ev) {
    const t = ev.target;
    if (!t)
        return false;
    const tag = t.tagName?.toLowerCase();
    return tag === "input" || tag === "textarea" || tag === "select" || t.isContentEditable;
}
export function createSkillsBackdropDebugMenu(opts) {
    const { system, mount } = opts;
    let isOpen = true; // Default state for the accordion content
    let rafId = null;
    let lastTime = performance.now();
    let frameCount = 0;
    // -- STATE --
    const state = {
        liveUpdate: false,
        visualId: "field",
        colA: "#001133",
        colB: "#00ffff",
        speed: 1.0,
        distortion: 0.5,
        intensity: 1.0,
        posX: 0,
        posY: 0,
        posZ: -12,
        rotY: 0,
        scale: 1.0,
        reducedMotion: false,
        layerMode: "world",
    };
    // -- CONTAINER --
    const container = document.createElement("div");
    container.id = "skills-debug-panel";
    container.classList.add("cursor-debug-panel");
    Object.assign(container.style, {
        position: "fixed",
        top: "10px",
        left: "350px", // Changed default to fit new layout
        width: "340px",
        backgroundColor: "rgba(5, 12, 22, 0.96)",
        backdropFilter: "blur(16px)",
        border: "1px solid rgba(64, 255, 200, 0.25)",
        boxShadow: "0 12px 40px rgba(0,0,0,0.8)",
        borderRadius: "8px",
        color: "#d0d0d0",
        fontFamily: '"Consolas", "Monaco", monospace',
        fontSize: "11px",
        zIndex: "99998",
        display: "none", // Hidden by default, controlled by main.ts
        flexDirection: "column",
        userSelect: "none",
        // 2. Add Smooth Transition
        transition: "left 0.6s cubic-bezier(0.16, 1, 0.3, 1), top 0.6s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease",
    });
    const header = document.createElement("div");
    Object.assign(header.style, {
        padding: "12px",
        cursor: "move",
        borderBottom: "1px solid rgba(255,255,255,0.1)",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        background: "rgba(255,255,255,0.03)",
        borderRadius: "8px 8px 0 0",
        touchAction: "none",
    });
    header.innerHTML = `
    <span style="color: #40ffc8; font-weight: 700; letter-spacing: 1px;">SKILLS_DEBUG</span>
    <div style="display:flex; gap:10px; align-items:center;">
        <span style="opacity:0.5; font-size:9px;">[SHIFT+V]</span>
        <span id="debug-fps" style="color: #666; font-size: 10px;">-- FPS</span>
        <button id="skills-toggle" style="background:none; border:none; color:#40ffc8; cursor:pointer; font-weight:bold;">▼</button>
    </div>
  `;
    container.appendChild(header);
    const content = document.createElement("div");
    Object.assign(content.style, {
        padding: "14px",
        display: isOpen ? "block" : "none",
        maxHeight: "85vh",
        overflowY: "auto",
    });
    container.appendChild(content);
    // -- UI helpers --
    const createSection = (title) => {
        const el = document.createElement("div");
        el.innerHTML = `<div style="color: #888; margin: 16px 0 8px 0; text-transform: uppercase; font-size: 10px; letter-spacing: 1px; font-weight: 800; border-bottom: 1px solid #333; padding-bottom: 4px;">${title}</div>`;
        content.appendChild(el);
        return el;
    };
    const createRow = (parent) => {
        const el = document.createElement("div");
        Object.assign(el.style, { display: "flex", alignItems: "center", marginBottom: "8px", gap: "8px" });
        parent.appendChild(el);
        return el;
    };
    const createSelect = (parent, label, options, value, onChange) => {
        const id = getUid("select");
        const row = createRow(parent);
        const lbl = document.createElement("label");
        lbl.setAttribute("for", id);
        lbl.innerText = label;
        Object.assign(lbl.style, { flex: "0 0 90px", color: "#aaa" });
        row.appendChild(lbl);
        const sel = document.createElement("select");
        sel.id = id;
        Object.assign(sel.style, { flex: "1", background: "#0a0a0a", color: "#40ffc8", border: "1px solid #333", padding: "4px", fontSize: "11px", borderRadius: "4px" });
        options.forEach((opt) => { const o = document.createElement("option"); o.value = opt; o.innerText = opt; if (opt === value)
            o.selected = true; sel.appendChild(o); });
        sel.onchange = (e) => onChange(e.target.value);
        row.appendChild(sel);
        return sel;
    };
    const createSlider = (parent, label, min, max, step, value, onChange) => {
        const id = getUid("slider");
        const row = createRow(parent);
        const lbl = document.createElement("label");
        lbl.setAttribute("for", id);
        lbl.innerText = label;
        Object.assign(lbl.style, { flex: "0 0 90px", color: "#aaa" });
        row.appendChild(lbl);
        const range = document.createElement("input");
        range.type = "range";
        range.id = id;
        range.min = String(min);
        range.max = String(max);
        range.step = String(step);
        range.value = String(value);
        Object.assign(range.style, { flex: "1", cursor: "pointer", accentColor: "#40ffc8" });
        const valDisplay = document.createElement("span");
        Object.assign(valDisplay.style, { width: "42px", textAlign: "right", color: "#fff", fontSize: "10px" });
        valDisplay.innerText = value.toFixed(step < 0.1 ? 2 : 1);
        range.oninput = (e) => { const v = parseFloat(e.target.value); valDisplay.innerText = v.toFixed(step < 0.1 ? 2 : 1); onChange(v); };
        row.appendChild(range);
        row.appendChild(valDisplay);
        return range;
    };
    const createCheckbox = (parent, label, value, onChange) => {
        const id = getUid("check");
        const row = createRow(parent);
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.id = id;
        cb.checked = value;
        Object.assign(cb.style, { marginRight: "8px", cursor: "pointer", accentColor: "#40ffc8" });
        cb.onchange = (e) => onChange(e.target.checked);
        const lbl = document.createElement("label");
        lbl.setAttribute("for", id);
        lbl.innerText = label;
        lbl.style.cursor = "pointer";
        row.appendChild(cb);
        row.appendChild(lbl);
        return cb;
    };
    const createColorPicker = (parent, label, value, onChange) => {
        const id = getUid("color");
        const row = createRow(parent);
        const lbl = document.createElement("label");
        lbl.setAttribute("for", id);
        lbl.innerText = label;
        Object.assign(lbl.style, { flex: "0 0 90px", color: "#aaa" });
        row.appendChild(lbl);
        const input = document.createElement("input");
        input.type = "color";
        input.id = id;
        input.value = value;
        Object.assign(input.style, { flex: "1", height: "24px", cursor: "pointer", border: "none", background: "none" });
        input.oninput = (e) => onChange(e.target.value);
        row.appendChild(input);
    };
    const createButton = (parent, label, onClick) => {
        const btn = document.createElement("button");
        btn.innerText = label;
        Object.assign(btn.style, { background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", padding: "8px", borderRadius: "4px", cursor: "pointer", fontSize: "10px", flex: "1", margin: "0 2px" });
        btn.onclick = onClick;
        parent.appendChild(btn);
    };
    // -- UI Sections --
    const secVisuals = createSection("Visual Controller");
    createCheckbox(secVisuals, "Force Override", state.liveUpdate, (v) => { state.liveUpdate = v; system.setDebugVisual(v ? state.visualId : null); });
    const selVisual = createSelect(secVisuals, "Visual Type", ALL_VISUALS, state.visualId, (v) => { state.visualId = v; if (state.liveUpdate)
        system.setDebugVisual(state.visualId); });
    const secParams = createSection("Appearance");
    createSlider(secParams, "Speed", 0, 5, 0.1, state.speed, (v) => { state.speed = v; system.setVisualParams({ speed: v }); });
    createSlider(secParams, "Distortion", 0, 3, 0.1, state.distortion, (v) => { state.distortion = v; system.setVisualParams({ distortion: v }); });
    createColorPicker(secParams, "Primary", state.colA, (v) => { state.colA = v; system.setVisualParams({ primaryColor: v }); });
    createColorPicker(secParams, "Secondary", state.colB, (v) => { state.colB = v; system.setVisualParams({ secondaryColor: v }); });
    const secLayers = createSection("Transform & Layering");
    createSelect(secLayers, "Compositing", LAYER_MODES, state.layerMode, (v) => { state.layerMode = v; system.setLayerMode(state.layerMode); });
    createSlider(secLayers, "Pos X", -30, 30, 0.5, state.posX, (v) => { state.posX = v; system.root.position.x = v; });
    createSlider(secLayers, "Pos Y", -20, 20, 0.5, state.posY, (v) => { state.posY = v; system.root.position.y = v; });
    createSlider(secLayers, "Pos Z", -50, 10, 1, state.posZ, (v) => { state.posZ = v; system.setZOffset(v); });
    createSlider(secLayers, "Rotation Y", -3.14, 3.14, 0.01, state.rotY, (v) => { state.rotY = v; system.root.rotation.y = v; });
    createSlider(secLayers, "Scale", 0.1, 5.0, 0.1, state.scale, (v) => { state.scale = v; system.root.scale.setScalar(v); });
    const secGlobal = createSection("Global Settings");
    createSlider(secGlobal, "Intensity", 0, 3, 0.1, state.intensity, (v) => { state.intensity = v; system.setAccessibility({ reducedMotion: state.reducedMotion, intensity: v }); });
    createCheckbox(secGlobal, "Reduced Motion", state.reducedMotion, (v) => { state.reducedMotion = v; system.setAccessibility({ reducedMotion: v, intensity: state.intensity }); });
    const secJson = createSection("Configuration");
    const txtJson = document.createElement("textarea");
    Object.assign(txtJson.style, { width: "100%", height: "70px", background: "#080808", border: "1px solid #333", color: "#40ffc8", fontSize: "9px", marginBottom: "8px", fontFamily: "monospace" });
    txtJson.value = opts.initialPresetJson || JSON.stringify({ visualId: state.visualId, layerMode: state.layerMode, posZ: state.posZ }, null, 2);
    secJson.appendChild(txtJson);
    const ioRow = createRow(secJson);
    createButton(ioRow, "COPY CONFIG", () => { const data = { ...state }; data.liveUpdate = undefined; txtJson.value = JSON.stringify(data, null, 2); navigator.clipboard.writeText(txtJson.value); });
    createButton(ioRow, "APPLY CONFIG", () => {
        try {
            const data = JSON.parse(txtJson.value);
            if (data.visualId) {
                state.visualId = data.visualId;
                selVisual.value = state.visualId;
            }
            if (data.layerMode) {
                state.layerMode = data.layerMode;
                system.setLayerMode(state.layerMode);
            }
            if (typeof data.posX === "number") {
                state.posX = data.posX;
                system.root.position.x = data.posX;
            }
            if (typeof data.posY === "number") {
                state.posY = data.posY;
                system.root.position.y = data.posY;
            }
            if (typeof data.posZ === "number") {
                state.posZ = data.posZ;
                system.setZOffset(data.posZ);
            }
            if (typeof data.rotY === "number") {
                state.rotY = data.rotY;
                system.root.rotation.y = data.rotY;
            }
            if (typeof data.scale === "number") {
                state.scale = data.scale;
                system.root.scale.setScalar(data.scale);
            }
            if (typeof data.speed === "number") {
                state.speed = data.speed;
                system.setVisualParams({ speed: data.speed });
            }
            if (typeof data.distortion === "number") {
                state.distortion = data.distortion;
                system.setVisualParams({ distortion: data.distortion });
            }
            if (typeof data.colA === "string") {
                state.colA = data.colA;
                system.setVisualParams({ primaryColor: data.colA });
            }
            if (typeof data.colB === "string") {
                state.colB = data.colB;
                system.setVisualParams({ secondaryColor: data.colB });
            }
            if (state.liveUpdate)
                system.setDebugVisual(state.visualId);
        }
        catch {
            txtJson.value = "JSON Error";
        }
    });
    // FPS Loop
    const updateLoop = () => {
        rafId = requestAnimationFrame(updateLoop);
        const now = performance.now();
        frameCount++;
        if (now - lastTime >= 1000) {
            const fps = frameCount;
            frameCount = 0;
            lastTime = now;
            const el = header.querySelector("#debug-fps");
            if (el)
                el.innerText = `${fps} FPS`;
        }
    };
    const toggleBtn = header.querySelector("#skills-toggle");
    const setOpen = (open) => {
        isOpen = open;
        content.style.display = isOpen ? "block" : "none";
        toggleBtn.innerText = isOpen ? "▼" : "▲";
    };
    toggleBtn.onclick = () => setOpen(!isOpen);
    setOpen(isOpen);
    // Hotkeys
    const onKey = (e) => {
        if (isTypingTarget(e))
            return;
        if (e.shiftKey && e.key.toLowerCase() === "v") {
            const currentDisplay = container.style.display;
            container.style.display = currentDisplay === "none" ? "flex" : "none";
        }
        if (e.key === "`" || e.key === "F10") {
            setOpen(!isOpen);
        }
    };
    // Dragging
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
    const onPointerUp = () => { dragging = false; document.removeEventListener("pointermove", onPointerMove); document.removeEventListener("pointerup", onPointerUp); };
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
    mount.appendChild(container);
    window.addEventListener("keydown", onKey);
    updateLoop();
    // 3. API Return
    return {
        dispose: () => {
            if (rafId)
                cancelAnimationFrame(rafId);
            window.removeEventListener("keydown", onKey);
            document.removeEventListener("pointermove", onPointerMove);
            document.removeEventListener("pointerup", onPointerUp);
            container.remove();
        },
        setVisible: (visible) => {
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
