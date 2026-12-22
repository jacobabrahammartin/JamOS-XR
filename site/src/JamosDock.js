/*──────────────────────────────────────────────────────────────────────────────
 JamosDock.ts • JamOS Dock Helper (Three.js + TypeScript)
 
 OPTIMIZED EDITION:
 - CACHING: Geometry, Texture, and Material pooling.
 - MEMORY: Reusable vectors/quaternions to zero-out GC pressure.
 - PERFORMANCE: Batch event handling and optimized uniform updates.
 - CLEANUP: Strict disposal patterns.
──────────────────────────────────────────────────────────────────────────────*/
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { JamOSSystemSounds } from "./JamOSSystemSounds.js";
// #region --- 0. GLOBAL OPTIMIZATION CACHE ---
// OPTIMIZATION: Reusable vectors to prevent garbage collection spikes in the render loop
const _VEC3 = new THREE.Vector3();
const _VEC2 = new THREE.Vector2();
// OPTIMIZATION: Centralized Resource Management
class DockResources {
    static loader = new THREE.TextureLoader();
    static emptyTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, THREE.RGBAFormat);
    // Cache storage
    static geoCache = new Map();
    static texCache = new Map();
    static {
        this.emptyTex.needsUpdate = true;
    }
    static getTexture(path) {
        if (!this.texCache.has(path)) {
            const tex = this.loader.load(path);
            tex.colorSpace = THREE.SRGBColorSpace;
            this.texCache.set(path, tex);
        }
        return this.texCache.get(path);
    }
    static getBoxGeometry(width, height, depth, radius) {
        // Round keys to 4 decimal places to increase cache hit rate
        const key = `box_${width.toFixed(4)}_${height.toFixed(4)}_${depth.toFixed(4)}_${radius.toFixed(4)}`;
        if (!this.geoCache.has(key)) {
            const geo = new RoundedBoxGeometry(width, height, depth, 16, radius);
            this.geoCache.set(key, geo);
        }
        return this.geoCache.get(key);
    }
    static getPlaneGeometry(size) {
        const key = `plane_${size.toFixed(4)}`;
        if (!this.geoCache.has(key)) {
            const geo = new THREE.PlaneGeometry(size, size);
            this.geoCache.set(key, geo);
        }
        return this.geoCache.get(key);
    }
    // OPTIMIZATION: Global Cleanup
    static dispose() {
        this.geoCache.forEach(g => g.dispose());
        this.texCache.forEach(t => t.dispose());
        this.emptyTex.dispose();
        this.geoCache.clear();
        this.texCache.clear();
    }
}
// OPTIMIZATION: Single Global Event Listener
// Instead of 100 listeners for 100 docks, we have 1 listener dispatching to a map.
const _DOCK_REGISTRY = new Set();
if (typeof window !== "undefined") {
    window.addEventListener("jamos-dock-update", (e) => {
        const detail = e.detail;
        if (!detail || typeof detail.index !== "number")
            return;
        // Batch update relevant docks
        for (const dock of _DOCK_REGISTRY) {
            if (dock.userData.cardIndex === detail.index) {
                dock.setFocused(!!detail.isFocused);
            }
        }
    });
    // Keep dock folder-open state in sync with JamOSFolder events (drives persistent open highlight)
    window.addEventListener("jamos:folder-open", () => {
        _DOCK_REGISTRY.forEach((d) => { try {
            d.setFolderOpenState?.(true);
        }
        catch { } });
    });
    window.addEventListener("jamos:folder-close", () => {
        _DOCK_REGISTRY.forEach((d) => { try {
            d.setFolderOpenState?.(false);
        }
        catch { } });
    });
}
// #endregion
// #region --- 1. SHADER LIBRARY ---
const COMMON_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const FRAG_GLASS = `
  uniform sampler2D uMap;
  uniform vec2 uResolution;        
  uniform float uBlur;              
  uniform float uSaturation;        
  uniform float uHoverIntensity;   
  uniform float uOpacity;          
  uniform float uTime;
  uniform vec3 uGlowColor;

  varying vec2 vUv;

  vec4 blur(sampler2D image, vec2 uv, vec2 resolution, float intensity) {
      vec4 color = vec4(0.0);
      float spread = intensity * 3.0; 
      vec2 off = vec2(1.2) / resolution * spread;
      color += texture2D(image, uv + vec2(-off.x, -off.y)) * 0.0625;
      color += texture2D(image, uv + vec2(0.0, -off.y))    * 0.125;
      color += texture2D(image, uv + vec2(off.x, -off.y))  * 0.0625;
      color += texture2D(image, uv + vec2(-off.x, 0.0))    * 0.125;
      color += texture2D(image, uv + vec2(0.0, 0.0))       * 0.25;  
      color += texture2D(image, uv + vec2(off.x, 0.0))     * 0.125;
      color += texture2D(image, uv + vec2(-off.x, off.y))  * 0.0625;
      color += texture2D(image, uv + vec2(0.0, off.y))     * 0.125;
      color += texture2D(image, uv + vec2(off.x, off.y))   * 0.0625;
      return color;
  }

  vec3 adjustSaturation(vec3 color, float adjustment) {
      const vec3 lumCoeff = vec3(0.2125, 0.7154, 0.0721);
      vec3 intensity = vec3(dot(color, lumCoeff));
      return mix(intensity, color, adjustment);
  }

  void main() {
    vec4 base = blur(uMap, vUv, uResolution, uBlur);
    if (base.a < 0.01) discard;
    
    vec3 rgb = adjustSaturation(base.rgb, uSaturation);
    
    float offset = 1.0 / uResolution.x;
    float aC = base.a;
    float aL = texture2D(uMap, vUv + vec2(-offset, 0.0)).a;
    float aT = texture2D(uMap, vUv + vec2(0.0, offset)).a;
    float edge = max(0.0, (aC - aL) + (aC - aT));

    float pulse = (sin(uTime * 4.0) * 0.5 + 0.5) * uHoverIntensity;
    rgb += vec3(1.0) * edge * (0.5 + uBlur); 
    rgb += uGlowColor * pulse * 0.4;              

    gl_FragColor = vec4(rgb, base.a * uOpacity);
  }
`;
const FRAG_HOLO = `
  uniform sampler2D uMap;
  uniform float uHoverIntensity;
  uniform float uOpacity;
  uniform float uTime;
  uniform vec3 uGlowColor;
  uniform float uScanlineStrength; 

  varying vec2 vUv;

  void main() {
    vec4 base = texture2D(uMap, vUv);
    if (base.a < 0.01) discard;

    float lum = dot(base.rgb, vec3(0.299, 0.587, 0.114));
    vec3 tinted = uGlowColor * lum * 2.0;

    float scanline = sin(vUv.y * 80.0 + uTime * 10.0) * 0.5 + 0.5;
    tinted *= mix(1.0, 0.5 + scanline * 0.5, uScanlineStrength);

    float glitch = sin(uTime * 50.0) * uHoverIntensity * 0.1;
    tinted += glitch;

    gl_FragColor = vec4(tinted, base.a * uOpacity);
  }
`;
const FRAG_SOLID = `
  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uHoverIntensity;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vec4 base = texture2D(uMap, vUv);
    if (base.a < 0.01) discard;
    
    float pulse = (sin(uTime * 6.0) * 0.5 + 0.5) * uHoverIntensity;
    vec3 final = base.rgb + (vec3(0.2) * pulse);

    gl_FragColor = vec4(final, base.a * uOpacity);
  }
`;
const PATH_ROOT = new URL("../doc_icons/", import.meta.url).href;
const PATH_LEFT = PATH_ROOT + "left_utilized_skills/";
const PATH_RIGHT = PATH_ROOT + "right_development_environments/";
const _a11yTmpV0 = new THREE.Vector3();
const _a11yTmpV1 = new THREE.Vector3();
const _a11yTmpV2 = new THREE.Vector3();
const _a11yTmpV3 = new THREE.Vector3();
const _a11yTmpV4 = new THREE.Vector3();
const _a11yTmpV5 = new THREE.Vector3();
const _a11yTmpV6 = new THREE.Vector3();
const _a11yTmpV7 = new THREE.Vector3();
function _a11yGetCanvasRect() {
    const c = document.querySelector("canvas");
    return c?.getBoundingClientRect?.() || new DOMRect(0, 0, window.innerWidth, window.innerHeight);
}
function _a11yProjectPointToPage(camera, pWorld, canvasRect, out) {
    const ndc = _a11yTmpV0.copy(pWorld).project(camera);
    out.x = canvasRect.left + (ndc.x * 0.5 + 0.5) * canvasRect.width;
    out.y = canvasRect.top + (-ndc.y * 0.5 + 0.5) * canvasRect.height;
}
function _a11yProjectPlaneMeshToPageRect(mesh, camera, canvasRect, padPx = 6) {
    const g = mesh.geometry;
    // Prefer a real bounding box so icons built from ShapeGeometry/ExtrudeGeometry/etc
    // still get a correct screen footprint (prevents the "thin line" highlight).
    if (!g.boundingBox) {
        try {
            g.computeBoundingBox?.();
        }
        catch { }
    }
    const bb = g.boundingBox;
    // Fallback: plane parameters (kept for safety)
    const pw = Math.max(0.0001, Number(g?.parameters?.width ?? 0.1));
    const ph = Math.max(0.0001, Number(g?.parameters?.height ?? 0.1));
    let min = bb?.min;
    let max = bb?.max;
    // If bounding box is missing/invalid, synthesize from parameters.
    if (!min || !max) {
        _a11yTmpV0.set(-pw * 0.5, -ph * 0.5, 0);
        _a11yTmpV1.set(pw * 0.5, -ph * 0.5, 0);
        _a11yTmpV2.set(pw * 0.5, ph * 0.5, 0);
        _a11yTmpV3.set(-pw * 0.5, ph * 0.5, 0);
        _a11yTmpV4.copy(_a11yTmpV0);
        _a11yTmpV5.copy(_a11yTmpV1);
        _a11yTmpV6.copy(_a11yTmpV2);
        _a11yTmpV7.copy(_a11yTmpV3);
    }
    else {
        // 8 corners of the local-space bounding box
        _a11yTmpV0.set(min.x, min.y, min.z);
        _a11yTmpV1.set(max.x, min.y, min.z);
        _a11yTmpV2.set(max.x, max.y, min.z);
        _a11yTmpV3.set(min.x, max.y, min.z);
        _a11yTmpV4.set(min.x, min.y, max.z);
        _a11yTmpV5.set(max.x, min.y, max.z);
        _a11yTmpV6.set(max.x, max.y, max.z);
        _a11yTmpV7.set(min.x, max.y, max.z);
    }
    // Transform to world space
    mesh.localToWorld(_a11yTmpV0);
    mesh.localToWorld(_a11yTmpV1);
    mesh.localToWorld(_a11yTmpV2);
    mesh.localToWorld(_a11yTmpV3);
    mesh.localToWorld(_a11yTmpV4);
    mesh.localToWorld(_a11yTmpV5);
    mesh.localToWorld(_a11yTmpV6);
    mesh.localToWorld(_a11yTmpV7);
    const p0 = { x: 0, y: 0 }, p1 = { x: 0, y: 0 }, p2 = { x: 0, y: 0 }, p3 = { x: 0, y: 0 };
    const p4 = { x: 0, y: 0 }, p5 = { x: 0, y: 0 }, p6 = { x: 0, y: 0 }, p7 = { x: 0, y: 0 };
    _a11yProjectPointToPage(camera, _a11yTmpV0, canvasRect, p0);
    _a11yProjectPointToPage(camera, _a11yTmpV1, canvasRect, p1);
    _a11yProjectPointToPage(camera, _a11yTmpV2, canvasRect, p2);
    _a11yProjectPointToPage(camera, _a11yTmpV3, canvasRect, p3);
    _a11yProjectPointToPage(camera, _a11yTmpV4, canvasRect, p4);
    _a11yProjectPointToPage(camera, _a11yTmpV5, canvasRect, p5);
    _a11yProjectPointToPage(camera, _a11yTmpV6, canvasRect, p6);
    _a11yProjectPointToPage(camera, _a11yTmpV7, canvasRect, p7);
    const minX = Math.min(p0.x, p1.x, p2.x, p3.x, p4.x, p5.x, p6.x, p7.x) - padPx;
    const minY = Math.min(p0.y, p1.y, p2.y, p3.y, p4.y, p5.y, p6.y, p7.y) - padPx;
    const maxX = Math.max(p0.x, p1.x, p2.x, p3.x, p4.x, p5.x, p6.x, p7.x) + padPx;
    const maxY = Math.max(p0.y, p1.y, p2.y, p3.y, p4.y, p5.y, p6.y, p7.y) + padPx;
    return { x: minX, y: minY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY) };
}
function _a11yCleanLabel(id) {
    const base = String(id ?? "").replace(/\.[a-z0-9]+$/i, "");
    return base.replace(/[_\-]+/g, " ").trim() || "Icon";
}
function _a11yDispatch(action, detail) {
    try {
        window.dispatchEvent(new CustomEvent("a11y:manual-hover", { detail: { action, ...detail } }));
    }
    catch { }
}
function _dockHoverUsesCursorIndicator() {
    const w = window;
    const retroSkin = !!w.__JAMOS_CURSOR_RETRO_SKIN__;
    const autoAgentActive = !!w.__AUTO_AGENT_ACTIVE__;
    return !(retroSkin || autoAgentActive);
}
// #endregion
// -----------------------------------------------------------------------------
// Agent helpers
// Known dock label tokens that should stay ALL CAPS (so AgentTTS spells them as fast letters).
const _FORCE_UPPER_TOKENS = new Set([
    "xr", "vr", "ar", "mr", "os", "ui", "ux", "it",
    "api", "sdk", "gpu", "cpu", "tts", "llm", "fps", "vfx", "sfx",
    // JamOS-specific
    "vrif", "xrit",
]);
// -----------------------------------------------------------------------------
const _cleanDockLabel = (id) => {
    const base = String(id ?? "")
        .replace(/\.(png|jpg|jpeg|webp|svg)$/i, "")
        .replace(/[_\-]+/g, " ")
        .trim();
    const parts = base.split(" ").filter(Boolean);
    if (!parts.length)
        return "";
    // Light title-case for readability, but preserve certain tokens as ALL CAPS
    // so AgentTTS will spell them as fast letters (VRIF, XRIT, API, GPU, etc.).
    return parts
        .map((w) => {
        const raw = String(w ?? "");
        if (!raw)
            return raw;
        const lower = raw.toLowerCase();
        if (_FORCE_UPPER_TOKENS.has(lower))
            return lower.toUpperCase();
        if (raw.length <= 2)
            return raw.toUpperCase();
        return raw[0].toUpperCase() + raw.slice(1);
    })
        .join(" ");
};
// #region --- 4. FACTORY ---
export function createAndAttachJamosDock(parentMesh, config = {}) {
    const defaults = {
        skin: "aeroglass",
        widthScale: 0.98, collapsedWidthScale: 0.25,
        dockHeight: 0.15, dockDepth: 0.005, expandSpeed: 8,
        centerIcon: "folder_icon.png",
        iconSize: 0.09, iconGap: 0.02,
        leftIcons: ["blender.png", "C_sharp.png", "canva.png", "unity.png", "vrif.png"],
        rightIcons: ["collaborative_project.png", "solo_project.png", "xr_bootcamp.png"],
        positionY: 0, positionZ: 0.002,
        cardIndex: -1,
        dockBodyHitMode: "iconsOnlyWhenFocused"
    };
    const s = { ...defaults, ...config };
    const STENCIL_REF = 1;
    // --- SKIN FACTORY LOGIC ---
    const getSkinDef = (skin) => {
        switch (skin) {
            case "clean_clay":
                return {
                    dockMat: new THREE.MeshPhysicalMaterial({
                        color: 0xffffff, roughness: 0.2, metalness: 0.1, transmission: 0.0,
                        clearcoat: 1.0, clearcoatRoughness: 0.1, transparent: true, opacity: 1.0
                    }),
                    iconShader: { vertex: COMMON_VERTEX, fragment: FRAG_SOLID },
                    glowColor: new THREE.Vector3(1, 1, 1), baseOpacity: 0.2, baseBlur: 0.0
                };
            case "cyber_neon":
                return {
                    dockMat: new THREE.MeshStandardMaterial({
                        color: 0x050505, roughness: 0.2, metalness: 0.9,
                        emissive: 0x00ffff, emissiveIntensity: 0.2, transparent: true, opacity: 0.9
                    }),
                    iconShader: { vertex: COMMON_VERTEX, fragment: FRAG_HOLO },
                    glowColor: new THREE.Vector3(0, 1, 1), baseOpacity: 0.15, baseBlur: 0.0
                };
            case "holo_projector":
                return {
                    dockMat: new THREE.MeshBasicMaterial({
                        color: 0x0033ff, wireframe: true, transparent: true, opacity: 0.3
                    }),
                    iconShader: { vertex: COMMON_VERTEX, fragment: FRAG_HOLO },
                    glowColor: new THREE.Vector3(0.2, 0.5, 1.0), baseOpacity: 0.3, baseBlur: 0.0
                };
            case "retro_pipboy":
                return {
                    dockMat: new THREE.MeshStandardMaterial({
                        color: 0x002200, roughness: 0.8, metalness: 0.2,
                        emissive: 0x00ff00, emissiveIntensity: 0.1, transparent: true, opacity: 0.95
                    }),
                    iconShader: { vertex: COMMON_VERTEX, fragment: FRAG_HOLO },
                    glowColor: new THREE.Vector3(0.1, 1.0, 0.2), baseOpacity: 0.2, baseBlur: 0.0
                };
            case "royal_gold":
                return {
                    dockMat: new THREE.MeshPhysicalMaterial({
                        color: 0xffaa00, roughness: 0.1, metalness: 1.0,
                        clearcoat: 0.5, transparent: true, opacity: 1.0
                    }),
                    iconShader: { vertex: COMMON_VERTEX, fragment: FRAG_SOLID },
                    glowColor: new THREE.Vector3(1, 0.8, 0), baseOpacity: 0.2, baseBlur: 0.0
                };
            case "aeroglass":
            default:
                return {
                    // Production palette:
                    // Keep the dock as a frosted overlay, but restore the intended cyan/blue look.
                    // transmission remains disabled on purpose so the dock never reveals card media behind it.
                    dockMat: new THREE.MeshPhysicalMaterial({
                        color: 0x87d8ff,
                        emissive: 0x0b3552,
                        emissiveIntensity: 0.22,
                        roughness: 0.16,
                        metalness: 0.08,
                        transmission: 0.0,
                        thickness: 0.0,
                        ior: 1.02,
                        reflectivity: 0.58,
                        clearcoat: 1.0,
                        clearcoatRoughness: 0.08,
                        transparent: true,
                        opacity: 0.9,
                        side: THREE.FrontSide
                    }),
                    iconShader: { vertex: COMMON_VERTEX, fragment: FRAG_GLASS },
                    glowColor: new THREE.Vector3(0.16, 0.78, 1.0), baseOpacity: 0.42, baseBlur: 0.46
                };
        }
    };
    const activeSkin = getSkinDef(s.skin);
    // 1. Geometry Calculation (Cached)
    const parentDims = resolveParentLocalDimensions(parentMesh, s);
    const parentWidth = s.parentWidth ?? parentDims.width;
    const fullWidth = parentWidth * s.widthScale;
    const actualHeight = s.dockHeight;
    const actualDepth = s.dockDepth;
    const maxSafeIconSize = actualHeight * 0.85;
    const sideIconSize = Math.min(s.iconSize, maxSafeIconSize);
    const centerIconSize = s.iconSize * 1.15;
    const finalRadius = clamp(s.radius ?? (actualHeight / 2), 0, Math.max(0, Math.min(fullWidth, actualHeight) * 0.5));
    // OPTIMIZATION: Retrieve geometry from cache
    const geometry = DockResources.getBoxGeometry(fullWidth, actualHeight, actualDepth, finalRadius);
    attachInteropParameters(geometry, { ...s, width: fullWidth, height: actualHeight, depth: actualDepth, radius: finalRadius });
    // 2. Apply Dock Material
    const dockMat = activeSkin.dockMat;
    dockMat.stencilWrite = true;
    dockMat.stencilFunc = THREE.AlwaysStencilFunc;
    dockMat.stencilRef = STENCIL_REF;
    dockMat.stencilZPass = THREE.ReplaceStencilOp;
    // UI layering: the dock is an overlay element. It must never be hidden by card media.
    // We rely on renderOrder for paint order, and disable depth interactions for robustness.
    try {
        dockMat.transparent = true;
        dockMat.depthWrite = false;
        dockMat.depthTest = false;
    }
    catch { }
    const dockMesh = new THREE.Mesh(geometry, dockMat);
    dockMesh.name = "JamosDock_" + s.skin;
    dockMesh.renderOrder = 0;
    dockMesh.position.set(0, s.positionY, s.positionZ);
    dockMesh.userData.cardIndex = s.cardIndex; // Store for event lookups
    // 3. Invisible Anchor Group
    const staticIconGroup = new THREE.Group();
    staticIconGroup.matrixAutoUpdate = false;
    const tooltip = new TooltipLabel(s.skin);
    staticIconGroup.add(tooltip);
    // 4. Build Icons
    const allIconData = [];
    // Agent + folder-open state
    let _folderOpen = false;
    let _agentHoverIndex = -1;
    let _hoveredIconIndex = -1;
    let _hoveredIconId = null;
    let labelSelection = null;
    // Cached center icon (used for persistent "folder open" ring)
    let _centerIconData = null;
    // Accessibility: optional overlay that sits above the center folder icon in A11Y mode.
    const A11Y_FOLDER_OVERLAY_ICON = "folder_icon_a11_overlay_dock_highlight.png";
    let _centerA11yOverlayMesh = null;
    // Tracks the last dock renderOrder we synced into icon/tooltip meshes.
    let _lastRenderOrderBase = -2147483648;
    dockMesh.getIconCount = () => allIconData.length;
    dockMesh.getIconLabelAt = (index) => {
        const d = allIconData[index];
        return d ? _cleanDockLabel(d.id) : null;
    };
    dockMesh.setAgentHoverIndex = (index) => { _agentHoverIndex = Math.floor(index); };
    dockMesh.clearAgentHover = () => { _agentHoverIndex = -1; };
    // Deterministic spatial helpers (used by AutonomousJamOSAgent to partition LEFT vs RIGHT correctly)
    // Return the actual local hit position, including responsive presentation.
    dockMesh.getIconXAt = (index) => {
        const d = allIconData[index];
        if (!d)
            return null;
        const x = d.mesh.position.x;
        return (typeof x === "number" && Number.isFinite(x)) ? x : null;
    };
    // Deterministic folder (center) icon index.
    // 1) Prefer exact filename match to s.centerIcon.
    // 2) Fallback to smallest |baseX| (closest to center).
    dockMesh.getFolderIconIndex = () => {
        if (!allIconData.length)
            return null;
        const centerId = String(s.centerIcon ?? "").trim().toLowerCase();
        if (centerId) {
            for (let i = 0; i < allIconData.length; i++) {
                const id = String(allIconData[i]?.id ?? "").trim().toLowerCase();
                if (id && id === centerId)
                    return i;
            }
        }
        let best = 0;
        let bestAbs = Infinity;
        for (let i = 0; i < allIconData.length; i++) {
            const x = allIconData[i]?.baseX;
            if (typeof x !== "number" || !Number.isFinite(x))
                continue;
            const ax = Math.abs(x);
            if (ax < bestAbs) {
                bestAbs = ax;
                best = i;
            }
        }
        return best;
    };
    dockMesh.getHoveredIconIndex = () => {
        return (_hoveredIconIndex >= 0 && _hoveredIconIndex < allIconData.length) ? _hoveredIconIndex : null;
    };
    dockMesh.getHoveredIconId = () => {
        return _hoveredIconId;
    };
    dockMesh.isFolderIconHovered = () => {
        const folderIndex = dockMesh.getFolderIconIndex?.();
        return typeof folderIndex === 'number' && folderIndex >= 0 && _hoveredIconIndex === folderIndex;
    };
    const createIconMesh = (filename, xPos, isSide, folderPath, sizeOverride) => {
        const size = sizeOverride ?? sideIconSize;
        // OPTIMIZATION: Retrieve plane geometry from cache
        const geo = DockResources.getPlaneGeometry(size);
        const uniforms = {
            uMap: { value: DockResources.emptyTex }, // Use shared empty texture initially
            uResolution: { value: _VEC2.clone().set(128, 128) }, // Cloned but initialized
            uBlur: { value: activeSkin.baseBlur },
            uSaturation: { value: isSide ? 0.4 : 0.8 },
            uHoverIntensity: { value: 0.0 },
            uOpacity: { value: isSide ? 0.0 : activeSkin.baseOpacity },
            uTime: { value: 0.0 },
            uGlowColor: { value: activeSkin.glowColor },
            uScanlineStrength: { value: 0.8 }
        };
        const mat = new THREE.ShaderMaterial({
            vertexShader: activeSkin.iconShader.vertex,
            fragmentShader: activeSkin.iconShader.fragment,
            uniforms: uniforms,
            transparent: true, depthWrite: false, depthTest: false,
            stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: STENCIL_REF
        });
        // OPTIMIZATION: Lazy Texture Loading via Central Loader
        if (filename) {
            const tex = DockResources.getTexture(folderPath + filename);
            // We can just assign the texture immediately; the central loader handles deduplication
            mat.uniforms.uMap.value = tex;
            if (tex.image) {
                mat.uniforms.uResolution.value.set(tex.image.width, tex.image.height);
            }
        }
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(xPos, 0, 0.02);
        mesh.renderOrder = (dockMesh.renderOrder ?? 0) + 1;
        mesh.visible = true;
        // OPTIMIZATION: Static Matrix
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        staticIconGroup.add(mesh);
        const distRatio = Math.abs(xPos) / (fullWidth * 0.45);
        const threshold = Math.max(0.1, distRatio);
        mesh.userData.__jamosDockIconIndex = allIconData.length;
        mesh.userData.__jamosDockSideIcon = isSide;
        allIconData.push({
            id: filename, mesh: mesh, baseX: xPos, hoverTimer: 0, isHovered: false,
            isSideIcon: isSide, distFromCenter: distRatio, spawnThreshold: threshold
        });
        if (!isSide)
            _centerIconData = allIconData[allIconData.length - 1];
    };
    if (s.centerIcon)
        createIconMesh(s.centerIcon, 0, false, PATH_ROOT, centerIconSize);
    // A11Y: build a transparent overlay plane that can be faded in on hover/open.
    // This renders ABOVE the folder icon (slightly closer to camera) and uses an orange outline asset.
    try {
        const tex = DockResources.getTexture(PATH_ROOT + A11Y_FOLDER_OVERLAY_ICON);
        const geo = DockResources.getPlaneGeometry(centerIconSize * 1.08);
        const mat = new THREE.MeshBasicMaterial({
            map: tex,
            transparent: true,
            opacity: 0.0,
            depthWrite: false,
            depthTest: false,
            stencilWrite: true,
            stencilFunc: THREE.EqualStencilFunc,
            stencilRef: STENCIL_REF
        });
        const m = new THREE.Mesh(geo, mat);
        m.position.set(0, 0, 0.0215);
        m.renderOrder = (dockMesh.renderOrder ?? 0) + 20;
        m.visible = false;
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        staticIconGroup.add(m);
        _centerA11yOverlayMesh = m;
    }
    catch {
        _centerA11yOverlayMesh = null;
    }
    const buildSideIcons = (list, dir) => {
        if (list.length === 0)
            return;
        const clusterWidth = list.length * sideIconSize + (list.length - 1) * s.iconGap;
        const sideCenter = dir * (fullWidth * 0.25);
        let startX = sideCenter - (clusterWidth / 2) + (sideIconSize / 2);
        list.forEach(file => {
            createIconMesh(file, startX, true, dir === -1 ? PATH_LEFT : PATH_RIGHT);
            startX += sideIconSize + s.iconGap;
        });
    };
    buildSideIcons(s.leftIcons, -1);
    buildSideIcons(s.rightIcons, 1);
    // #region Handheld presentation — authored geometry and hit meshes remain shared
    const syncIconAnchor = () => {
        staticIconGroup.position.copy(dockMesh.position);
        staticIconGroup.quaternion.copy(dockMesh.quaternion);
        staticIconGroup.updateMatrix();
    };
    let presentationDensity = 1;
    const sideClusters = [-1, 1].map(sign => allIconData.filter(d => d.isSideIcon && Math.sign(d.baseX) === sign));
    dockMesh.setCardPresentationDensity = density => {
        const next = Math.max(.01, density);
        syncIconAnchor();
        switch (Math.abs(next - presentationDensity) < .0001) { case true: return; }
        presentationDensity = next;
        dockMesh.scale.y = next;
        const blend = clamp((next - 1) / 1.5, 0, 1);
        const centerScale = Math.min(next, fullWidth * .15 / centerIconSize);
        sideClusters.forEach(cluster => {
            const step = fullWidth * .36 / Math.max(1, cluster.length);
            cluster.forEach((data, index) => {
                const center = Math.sign(data.baseX) * fullWidth * .27;
                const x = center + (index - (cluster.length - 1) / 2) * step;
                const scale = Math.min(next, step * .8 / sideIconSize);
                data.mesh.position.x = THREE.MathUtils.lerp(data.baseX, x, blend);
                data.mesh.scale.setScalar(scale);
                data.mesh.updateMatrix();
            });
        });
        [_centerIconData?.mesh, _centerA11yOverlayMesh].filter(Boolean).forEach(mesh => {
            mesh.scale.setScalar(centerScale);
            mesh.updateMatrix();
        });
        tooltip.setScaleMult(next === 1 ? (_folderOpen ? .5 : 1) : Math.min(1.5, next));
    };
    // #endregion
    // 5. Interaction Logic
    dockMesh.isDockHovered = false;
    dockMesh.isFocused = false;
    dockMesh.forceExpanded = false;
    const targetCollapsedScale = s.collapsedWidthScale / s.widthScale;
    let _visualVisible = true;
    let _spotlightState = false;
    let _folderOpenState = false;
    dockMesh.scale.x = targetCollapsedScale;
    dockMesh.setHover = (h) => {
        const hovered = !!h;
        if (dockMesh.isDockHovered === hovered)
            return;
        dockMesh.isDockHovered = hovered;
    };
    dockMesh.setFocused = (f) => {
        const focused = !!f;
        if (dockMesh.isFocused === focused)
            return;
        dockMesh.isFocused = focused;
    };
    // Fresh icon meshes are the semantic hit authority; background and
    // hidden/spawning icons have no folder action.
    dockMesh.getSemanticIconTargets = () => {
        const progress = (dockMesh.scale.x - targetCollapsedScale) / (1 - targetCollapsedScale);
        return allIconData.filter(data => _visualVisible && data.mesh.visible &&
            (!data.isSideIcon || progress > data.spawnThreshold && data.mesh.material.uniforms.uOpacity.value > .10))
            .map(data => data.mesh);
    };
    dockMesh.showIconLabel = index => {
        const data = allIconData[index];
        switch (data?.isSideIcon && _visualVisible && _spotlightState) {
            case true:
                labelSelection = { index, expiresAt: performance.now() + 1800 };
                return true;
            default: return false;
        }
    };
    dockMesh.clearIconLabel = () => { labelSelection = null; };
    dockMesh.setSpotlightState = (isHovered) => {
        !isHovered && (labelSelection = null);
        const focused = !!isHovered;
        if (_spotlightState === focused && dockMesh.isFocused === focused)
            return;
        _spotlightState = focused;
        dockMesh.isFocused = focused;
    };
    dockMesh.setFolderOpenState = (isOpen) => {
        const open = !!isOpen;
        if (_folderOpenState === open && _folderOpen === open && dockMesh.forceExpanded === open)
            return;
        labelSelection = null;
        _folderOpenState = open;
        _folderOpen = open;
        dockMesh.forceExpanded = open;
    };
    dockMesh.resetInteraction = () => {
        dockMesh.isDockHovered = false;
        _hoveredIconIndex = -1;
        _hoveredIconId = null;
        // OPTIMIZATION: Fast loop
        for (let i = 0; i < allIconData.length; i++) {
            const d = allIconData[i];
            d.isHovered = false;
            d.hoverTimer = 0;
        }
    };
    dockMesh.setVisualVisible = (isVisible) => {
        const visible = !!isVisible;
        if (_visualVisible === visible && dockMesh.visible === visible && staticIconGroup.visible === visible)
            return;
        _visualVisible = visible;
        dockMesh.visible = visible;
        staticIconGroup.visible = visible;
        if (!visible) {
            labelSelection = null;
            // Hide only the visual layers. Do NOT clear spotlight/focus ownership here,
            // because CardRail may be intentionally hiding the dock for a frame while the
            // black-box fades in and the dock expands toward spotlight size.
            dockMesh.isDockHovered = false;
            _agentHoverIndex = -1;
            _hoveredIconIndex = -1;
            _hoveredIconId = null;
            tooltip.hide();
            try {
                tooltip.visible = false;
            }
            catch { }
            for (let i = 0; i < allIconData.length; i++) {
                const d = allIconData[i];
                if (d.isHovered)
                    d.isHovered = false;
                if (d.hoverTimer !== 0)
                    d.hoverTimer = 0;
            }
            try {
                if (_centerA11yOverlayMesh)
                    _centerA11yOverlayMesh.visible = false;
            }
            catch { }
        }
    };
    // OPTIMIZATION: Reusable array for raycasting interactions
    const _interactiveMeshes = [];
    const _shouldRaycastDockBody = () => {
        const mode = (s.dockBodyHitMode ?? "iconsOnlyWhenFocused");
        if (mode === "never")
            return false;
        if (mode === "always")
            return true;
        return !dockMesh.isFocused;
    };
    dockMesh.interact = (raycaster) => {
        // While agent is active, user pointer hover is ignored (agent drives hover via setAgentHoverIndex).
        if (window.__AUTO_AGENT_ACTIVE__)
            return;
        dockMesh._a11yLastCamera = raycaster.camera ?? null;
        dockMesh._a11yHoverStamp = performance.now();
        // Reset hover states efficiently
        for (let i = 0; i < allIconData.length; i++)
            allIconData[i].isHovered = false;
        _interactiveMeshes.length = 0;
        const allowDockBodyHits = _shouldRaycastDockBody();
        if (allowDockBodyHits)
            _interactiveMeshes.push(dockMesh);
        const isExpanded = dockMesh.scale.x > (targetCollapsedScale + 0.1);
        for (let i = 0; i < allIconData.length; i++) {
            if (!allIconData[i].isSideIcon || isExpanded) {
                _interactiveMeshes.push(allIconData[i].mesh);
            }
        }
        const intersects = raycaster.intersectObjects(_interactiveMeshes, false);
        let hoveredData = null;
        let dockBodyHit = false;
        if (intersects.length > 0) {
            // Select the first valid icon hit (skipping dock background). Side icons are circle hit-tested.
            for (let i = 0; i < intersects.length; i++) {
                const hit = intersects[i];
                if (!hit)
                    continue;
                if (hit.object === dockMesh) {
                    dockBodyHit = true;
                    continue;
                }
                const data = allIconData.find(d => d.mesh === hit.object);
                if (!data)
                    continue;
                // Circle hit-test for side icons (UV-space). Reject corner hits outside the circle.
                if (data.isSideIcon && hit.uv) {
                    const dx = hit.uv.x - 0.5;
                    const dy = hit.uv.y - 0.5;
                    if ((dx * dx + dy * dy) > 0.25)
                        continue; // radius 0.5 -> r^2 = 0.25
                }
                data.isHovered = true;
                hoveredData = data;
                break;
            }
            dockMesh.isDockHovered = !!hoveredData || (allowDockBodyHits && dockBodyHit);
        }
        else {
            dockMesh.isDockHovered = false;
        }
        _hoveredIconIndex = hoveredData ? allIconData.indexOf(hoveredData) : -1;
        _hoveredIconId = hoveredData ? String(hoveredData.id ?? '') : null;
        // Persist hovered icon for a11y dispatch (cleared on timeout in tick)
        dockMesh._a11yHoveredData = hoveredData;
        // --- Zenith SFX: play only on hover state changes (prevents spam) ---
        const prevDockHovered = dockMesh._prevDockHovered === true;
        const prevIconIndex = typeof dockMesh._prevIconIndex === "number" ? dockMesh._prevIconIndex : -1;
        const nowDockHovered = dockMesh.isDockHovered;
        const nowIconIndex = hoveredData ? allIconData.indexOf(hoveredData) : -1;
        if (nowDockHovered && !prevDockHovered) {
            JamOSSystemSounds.i.playDockElevate();
        }
        else if (!nowDockHovered && prevDockHovered) {
            JamOSSystemSounds.i.playDockPop();
        }
        if (nowIconIndex !== -1 && nowIconIndex !== prevIconIndex) {
            const pan = ((nowIconIndex / Math.max(1, allIconData.length - 1)) * 2 - 1) * 0.4;
            JamOSSystemSounds.i.playHover(pan);
        }
        dockMesh._prevDockHovered = nowDockHovered;
        dockMesh._prevIconIndex = nowIconIndex;
    };
    // OPTIMIZATION: Register self to global registry
    _DOCK_REGISTRY.add(dockMesh);
    // Cleanup method
    dockMesh.dispose = () => {
        // Unregister from global events
        _DOCK_REGISTRY.delete(dockMesh);
        if (staticIconGroup.parent) {
            staticIconGroup.parent.remove(staticIconGroup);
        }
        // OPTIMIZATION: Cleanup materials but keep geometry in cache
        dockMat.dispose();
        allIconData.forEach(d => {
            d.mesh.material.dispose();
        });
        try {
            if (_centerA11yOverlayMesh)
                _centerA11yOverlayMesh.material.dispose();
        }
        catch { }
        tooltip.dispose();
    };
    // 6. Animation Loop
    const _syncRenderBand = () => {
        const baseRO = (dockMesh.renderOrder ?? 0) | 0;
        if (baseRO === _lastRenderOrderBase)
            return;
        _lastRenderOrderBase = baseRO;
        // Dock background: always overlay (no depth), then icons (stencil), then tooltip.
        try {
            const dm = dockMesh.material;
            const apply = (m) => {
                if (!m)
                    return;
                if ("transparent" in m)
                    m.transparent = true;
                if ("depthWrite" in m)
                    m.depthWrite = false;
                if ("depthTest" in m)
                    m.depthTest = false;
            };
            if (Array.isArray(dm)) {
                for (const m of dm)
                    apply(m);
            }
            else
                apply(dm);
        }
        catch { }
        // Icons must render AFTER the dock so stencil is populated.
        for (let i = 0; i < allIconData.length; i++) {
            const m = allIconData[i]?.mesh;
            if (!m)
                continue;
            m.renderOrder = baseRO + 2;
            try {
                const mat = m.material;
                if (mat) {
                    mat.depthWrite = false;
                    mat.depthTest = false;
                }
            }
            catch { }
        }
        // Tooltip above icons.
        try {
            const tm = tooltip.getMesh?.();
            if (tm)
                tm.renderOrder = baseRO + 8;
        }
        catch { }
        // A11Y overlay above everything in the dock band.
        try {
            if (_centerA11yOverlayMesh)
                _centerA11yOverlayMesh.renderOrder = baseRO + 9;
        }
        catch { }
    };
    dockMesh.tick = (delta) => {
        const time = performance.now() / 1000;
        _syncRenderBand();
        const shouldExpand = !!(dockMesh.forceExpanded || dockMesh.isDockHovered || dockMesh.isFocused);
        const isVisuallyActive = !!(_visualVisible && dockMesh.visible);
        // Position Sync (Critical for visual stability)
        if (isVisuallyActive) {
            // Only update matrix when the dock is actually being drawn.
            staticIconGroup.position.copy(dockMesh.position);
            staticIconGroup.quaternion.copy(dockMesh.quaternion);
            staticIconGroup.updateMatrix();
        }
        let target = targetCollapsedScale;
        if (shouldExpand) {
            target = 1.0;
        }
        const speed = s.expandSpeed;
        const diff = target - dockMesh.scale.x;
        // OPTIMIZATION: Early exit for transform updates
        if (Math.abs(diff) > 0.0001)
            dockMesh.scale.x += diff * (speed * delta);
        else
            dockMesh.scale.x = target;
        // When fully hidden and settled closed, skip all per-icon shader/tooltip work.
        if (!isVisuallyActive && !shouldExpand && Math.abs(dockMesh.scale.x - targetCollapsedScale) <= 0.0001) {
            return;
        }
        const progress = (dockMesh.scale.x - targetCollapsedScale) / (1.0 - targetCollapsedScale);
        let tooltipTarget = null;
        labelSelection && time * 1000 >= labelSelection.expiresAt && (labelSelection = null);
        // OPTIMIZATION: Loop efficiency
        for (let i = 0; i < allIconData.length; i++) {
            const data = allIconData[i];
            const agentActive = !!window.__AUTO_AGENT_ACTIVE__;
            const selectedLabel = i === labelSelection?.index;
            const effectiveHovered = agentActive ? (i === _agentHoverIndex) : (labelSelection ? selectedLabel : data.isHovered || (i === _agentHoverIndex));
            const agentForcedHover = agentActive && (i === _agentHoverIndex);
            const isCenterIcon = (String(data.id ?? "").toLowerCase() === String(s.centerIcon ?? "").toLowerCase()) || /\bfolder\b/i.test(_cleanDockLabel(data.id));
            const mat = data.mesh.material;
            const uniforms = mat.uniforms;
            // Icons stay consistent size; only tooltip/labels scale when folder is open.
            let tOpacity = activeSkin.baseOpacity;
            let tBlur = activeSkin.baseBlur;
            let tSat = 0.0;
            if (!data.isSideIcon) {
                tOpacity = 0.8;
                tBlur = 0.05;
                tSat = 0.8;
                if (effectiveHovered) {
                    tOpacity = 1.0;
                    tBlur = 0.0;
                    tSat = 1.0;
                }
            }
            else {
                if (progress > data.spawnThreshold) {
                    const spawnLife = Math.min(1.0, (progress - data.spawnThreshold) * 3.0);
                    if (effectiveHovered) {
                        tOpacity = 1.0;
                        tBlur = 0.0;
                        tSat = 1.0;
                    }
                    else {
                        tOpacity = THREE.MathUtils.lerp(0.0, 0.8, spawnLife);
                        tBlur = THREE.MathUtils.lerp(1.0, activeSkin.baseBlur, spawnLife);
                        tSat = THREE.MathUtils.lerp(0.0, 0.7, spawnLife);
                    }
                }
                else {
                    tOpacity = 0.0;
                    tBlur = 1.0;
                    tSat = 0.0;
                }
            }
            // OPTIMIZATION: Only update uniforms if significant change
            // (Using a small epsilon of 0.001 to avoid GPU updates for invisible changes)
            if (Math.abs(uniforms.uOpacity.value - tOpacity) > 0.001)
                uniforms.uOpacity.value = THREE.MathUtils.damp(uniforms.uOpacity.value, tOpacity, 12, delta);
            if (Math.abs(uniforms.uBlur.value - tBlur) > 0.001)
                uniforms.uBlur.value = THREE.MathUtils.damp(uniforms.uBlur.value, tBlur, 10, delta);
            if (Math.abs(uniforms.uSaturation.value - tSat) > 0.001)
                uniforms.uSaturation.value = THREE.MathUtils.damp(uniforms.uSaturation.value, tSat, 10, delta);
            uniforms.uTime.value = time;
            const hoverTarget = (effectiveHovered && tOpacity > 0.5) ? 1.0 : 0.0;
            if (Math.abs(uniforms.uHoverIntensity.value - hoverTarget) > 0.001)
                uniforms.uHoverIntensity.value = THREE.MathUtils.damp(uniforms.uHoverIntensity.value, hoverTarget, 10, delta);
            if (effectiveHovered && tOpacity > 0.6) {
                // Agent fake-hover should show labels immediately (no 0.4s dwell),
                // while real mouse-hover keeps the cinematic delay.
                if (agentForcedHover)
                    data.hoverTimer = 999;
                else
                    data.hoverTimer += delta;
                const showDelay = agentForcedHover || selectedLabel ? 0.0 : 0.4;
                if (data.hoverTimer >= showDelay && !isCenterIcon) {
                    tooltipTarget = { text: _cleanDockLabel(data.id), pos: data.mesh.position, baseX: data.mesh.position.x };
                }
            }
            else {
                data.hoverTimer = 0;
            }
        }
        if (tooltipTarget) {
            if (!tooltip.visible || tooltip.position.x !== tooltipTarget.baseX) {
                tooltip.position.x = tooltipTarget.baseX;
                tooltip.setScaleMult(presentationDensity === 1 ? (_folderOpen ? 0.5 : 1.0) : Math.min(1.5, presentationDensity));
                tooltip.show(tooltipTarget.text, tooltipTarget.pos);
            }
        }
        else {
            tooltip.hide();
        }
        tooltip.setA11yHoverActive(!!tooltipTarget && !!window.__A11Y_ENABLED__ && !(window.__AUTO_AGENT_ACTIVE__));
        tooltip.update(delta);
        // -------------------------------------------------------------------------
        // A11Y folder overlay: ensure the orange outline renders above the folder icon
        // (only in Accessibility Mode; fades in on hover/open).
        // -------------------------------------------------------------------------
        try {
            if (_centerA11yOverlayMesh) {
                const a11yEnabledNow = !!window.__A11Y_ENABLED__;
                const agentActiveNow = !!window.__AUTO_AGENT_ACTIVE__;
                let centerHoveredNow = false;
                if (_centerIconData) {
                    // Agent hover uses index; user hover uses the isHovered flag set by raycast.
                    const centerIndex = allIconData.indexOf(_centerIconData);
                    centerHoveredNow = agentActiveNow ? (centerIndex === _agentHoverIndex) : !!_centerIconData.isHovered;
                }
                const lastStamp = Number(dockMesh._a11yHoverStamp ?? 0);
                const isFreshHover = (performance.now() - lastStamp) < 150;
                const want = a11yEnabledNow && !agentActiveNow && (_folderOpen || (centerHoveredNow && isFreshHover));
                const mat = _centerA11yOverlayMesh.material;
                const targetOpacity = want ? 1.0 : 0.0;
                mat.opacity = THREE.MathUtils.damp(mat.opacity, targetOpacity, 18, delta);
                const vis = mat.opacity > 0.01;
                if (_centerA11yOverlayMesh.visible !== vis)
                    _centerA11yOverlayMesh.visible = vis;
            }
        }
        catch { }
        // -------------------------------------------------------------------------
        // Accessibility: dispatch manual hover target for the hovered icon + tooltip pill
        // -------------------------------------------------------------------------
        try {
            const autoAgentActive = !!window.__AUTO_AGENT_ACTIVE__;
            const a11yEnabled = !!window.__A11Y_ENABLED__;
            const cam = dockMesh._a11yLastCamera
                ?? (window.__JAMOS_CAMERA__ ?? null);
            const lastStamp = Number(dockMesh._a11yHoverStamp ?? 0);
            const isFreshHover = autoAgentActive ? true : ((performance.now() - lastStamp) < 150);
            const prevIconId = dockMesh._a11yActiveIconId;
            const prevPillId = dockMesh._a11yActivePillId;
            const prevOpenId = dockMesh._a11yActiveOpenId;
            if (!a11yEnabled || !cam || !isFreshHover) {
                if (prevIconId)
                    _a11yDispatch("leave", { id: prevIconId, context: autoAgentActive ? "agent" : "dock", slot: "dockHover" });
                if (prevPillId)
                    _a11yDispatch("leave", { id: prevPillId, context: autoAgentActive ? "agent" : "dock", slot: "dockFolder" });
                if (prevOpenId)
                    _a11yDispatch("leave", { id: prevOpenId, context: autoAgentActive ? "agent" : "dock", slot: "dockOpen" });
                dockMesh._a11yActiveIconId = null;
                dockMesh._a11yActivePillId = null;
                dockMesh._a11yActiveOpenId = null;
            }
            else {
                const hovered = autoAgentActive
                    ? ((_agentHoverIndex >= 0 && _agentHoverIndex < allIconData.length) ? allIconData[_agentHoverIndex] : null)
                    : (dockMesh._a11yHoveredData ?? null);
                if (!hovered) {
                    if (prevIconId)
                        _a11yDispatch("leave", { id: prevIconId, context: autoAgentActive ? "agent" : "dock", slot: "dockHover" });
                    if (prevPillId)
                        _a11yDispatch("leave", { id: prevPillId, context: autoAgentActive ? "agent" : "dock", slot: "dockFolder" });
                    dockMesh._a11yActiveIconId = null;
                    dockMesh._a11yActivePillId = null;
                }
                else {
                    const canvasRect = _a11yGetCanvasRect();
                    // Icon circle/rect highlight (silent; label speech comes from the pill once visible)
                    const iconId = `dock:icon:${hovered.id}`;
                    const iconShape = hovered.isSideIcon ? "circle" : "rect";
                    const iconRect = _a11yProjectPlaneMeshToPageRect(hovered.mesh, cam, canvasRect, 4);
                    dockMesh._a11yActiveIconId = iconId;
                    _a11yDispatch(prevIconId === iconId ? "move" : "enter", {
                        id: iconId,
                        text: "",
                        rect: iconRect,
                        shape: iconShape,
                        context: autoAgentActive ? "agent" : "dock",
                        slot: "dockHover",
                        priority: 300,
                        renderMode: _dockHoverUsesCursorIndicator() ? "native-only" : "overlay"
                    });
                    // Tooltip pill highlight + speech (higher priority than the icon)
                    const pillVisible = !autoAgentActive && !!tooltipTarget && tooltip.isShown?.();
                    // Center icon normally has no visible tooltip; in A11Y mode we still want a spoken label.
                    const isCenter = !hovered.isSideIcon;
                    const wantsSyntheticPill = !autoAgentActive && isCenter && !pillVisible;
                    if (pillVisible) {
                        const pillId = `dock:pill:${hovered.id}`;
                        const pillMesh = tooltip.getMesh?.();
                        const pillRect = pillMesh ? _a11yProjectPlaneMeshToPageRect(pillMesh, cam, canvasRect, 4) : iconRect;
                        dockMesh._a11yActivePillId = pillId;
                        _a11yDispatch(prevPillId === pillId ? "move" : "enter", {
                            id: pillId,
                            text: (tooltipTarget.text || (hovered.isSideIcon ? _a11yCleanLabel(hovered.id) : "Folder")),
                            rect: pillRect,
                            shape: "pill",
                            context: autoAgentActive ? "agent" : "dock",
                            slot: "dockFolder",
                            priority: 320,
                            renderMode: "native-only"
                        });
                    }
                    else if (wantsSyntheticPill) {
                        // Synthetic pill: place a small pill just above the folder icon for cleaner A11Y hover feedback.
                        const pillId = `dock:pill:center:${hovered.id}`;
                        const h = Math.max(18, iconRect.h * 0.42);
                        const w = Math.max(56, iconRect.w * 1.10);
                        const x = iconRect.x + (iconRect.w - w) * 0.5;
                        const y = iconRect.y - h - Math.max(6, iconRect.h * 0.18);
                        const pillRect = { x, y, w, h };
                        dockMesh._a11yActivePillId = pillId;
                        _a11yDispatch(prevPillId === pillId ? "move" : "enter", {
                            id: pillId,
                            text: "Folder",
                            rect: pillRect,
                            shape: "pill",
                            context: autoAgentActive ? "agent" : "dock",
                            slot: "dockFolder",
                            priority: 320
                        });
                    }
                    else {
                        if (prevPillId)
                            _a11yDispatch("leave", { id: prevPillId, context: autoAgentActive ? "agent" : "dock", slot: "dockFolder" });
                        dockMesh._a11yActivePillId = null;
                    }
                }
            }
            // Persistent open highlight while a folder is open.
            // We draw a thin pill line RIGHT ABOVE the dock (hugging its top edge).
            // This visually communicates "folder is open" without fighting icon hover shapes.
            try {
                const openActiveId = dockMesh._a11yActiveOpenId;
                const a11yEnabled = !!window.__A11Y_ENABLED__ && !(window.__AUTO_AGENT_ACTIVE__);
                const cam = dockMesh._a11yLastCamera;
                if (!a11yEnabled || !cam) {
                    if (openActiveId) {
                        _a11yDispatch("leave", { slot: "dockOpen", context: (window.__AUTO_AGENT_ACTIVE__) ? "agent" : "dock", id: openActiveId, text: "" });
                    }
                    dockMesh._a11yActiveOpenId = null;
                }
                else if (_folderOpen) {
                    const openId = `dock:open`;
                    // Project the full dock mesh to screen space.
                    const canvasRect = _a11yGetCanvasRect();
                    const dockRect = _a11yProjectPlaneMeshToPageRect(dockMesh, cam, canvasRect, 0);
                    // Thin "line" pill that hugs the top edge of the dock.
                    const h = Math.max(6, Math.min(12, dockRect.h * 0.09));
                    const inset = Math.max(10, dockRect.w * 0.02);
                    const x = dockRect.x + inset;
                    const w = Math.max(24, dockRect.w - inset * 2);
                    // Place it just above the dock, with the pill's bottom edge touching the dock's top edge.
                    const y = dockRect.y - h + 1;
                    const r = { x, y, w, h };
                    _a11yDispatch(openActiveId ? "move" : "enter", {
                        slot: "dockOpen",
                        context: (window.__AUTO_AGENT_ACTIVE__) ? "agent" : "dock",
                        id: openId,
                        rect: r,
                        shape: "pill",
                        text: "",
                    });
                    dockMesh._a11yActiveOpenId = openId;
                }
                else {
                    if (openActiveId) {
                        _a11yDispatch("leave", { slot: "dockOpen", context: (window.__AUTO_AGENT_ACTIVE__) ? "agent" : "dock", id: openActiveId, text: "" });
                    }
                    dockMesh._a11yActiveOpenId = null;
                }
            }
            catch { }
        }
        catch { }
    };
    parentMesh.add(dockMesh);
    parentMesh.add(staticIconGroup);
    return dockMesh;
}
// #endregion
// #region --- 5. HELPERS (Standard) ---
class TooltipLabel extends THREE.Group {
    mesh;
    canvas;
    ctx;
    texture;
    targetOpacity = 0;
    currentText = "";
    skin;
    a11yHoverActive = false;
    constructor(skin) {
        super();
        this.skin = skin;
        this.canvas = document.createElement("canvas");
        this.canvas.width = 512;
        this.canvas.height = 128;
        this.ctx = this.canvas.getContext("2d");
        // OPTIMIZATION: Disable mipmaps for UI text (crisper, less memory)
        this.texture = new THREE.CanvasTexture(this.canvas);
        this.texture.minFilter = THREE.LinearFilter;
        this.texture.generateMipmaps = false;
        const mat = new THREE.MeshBasicMaterial({
            map: this.texture, transparent: true, opacity: 0,
            depthTest: false, depthWrite: false
        });
        // OPTIMIZATION: Reuse plane geometry from global cache? 
        // Usually tooltips vary in size, but here it's fixed 1.2x0.3
        this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), mat);
        this.mesh.renderOrder = 9990;
        mat.depthTest = false;
        mat.depthWrite = false;
        this.add(this.mesh);
        this.visible = false;
        this.matrixAutoUpdate = false; // OPTIMIZATION: Manual update
    }
    scaleMult = 1;
    setScaleMult(mult) {
        const m = Number.isFinite(mult) ? Math.max(0.1, mult) : 1;
        if (Math.abs(this.scaleMult - m) < 1e-4)
            return;
        this.scaleMult = m;
        this.scale.setScalar(this.scaleMult);
        this.updateMatrix();
    }
    show(text, pos) {
        if (this.currentText !== text) {
            this.draw(text);
            this.currentText = text;
        }
        this.position.copy(pos);
        this.position.y += 0.22;
        this.position.z += 0.1;
        this.targetOpacity = 1;
        this.visible = true;
        this.updateMatrix();
    }
    hide() { this.targetOpacity = 0; }
    setA11yHoverActive(active) {
        const next = !!active;
        if (this.a11yHoverActive === next)
            return;
        this.a11yHoverActive = next;
        if (this.currentText)
            this.draw(this.currentText);
    }
    dispose() {
        this.mesh.geometry.dispose();
        this.mesh.material.dispose();
        this.texture.dispose();
    }
    update(dt) {
        if (!this.visible && this.targetOpacity === 0)
            return;
        const mat = this.mesh.material;
        // OPTIMIZATION: Epsilon check
        if (Math.abs(mat.opacity - this.targetOpacity) > 0.001) {
            mat.opacity = THREE.MathUtils.damp(mat.opacity, this.targetOpacity, 12, dt);
        }
        if (mat.opacity < 0.01 && this.targetOpacity === 0)
            this.visible = false;
        if (this.visible) {
            this.mesh.position.y += Math.sin(performance.now() * 0.003) * 0.0002;
            this.mesh.updateMatrix(); // Manual matrix update
        }
    }
    draw(text) {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;
        ctx.clearRect(0, 0, w, h);
        if (this.a11yHoverActive) {
            ctx.fillStyle = "rgba(0, 0, 0, 0.96)";
            ctx.strokeStyle = "rgba(255, 138, 0, 0.98)";
            ctx.font = this.skin.includes("retro")
                ? "bold 40px 'Courier New', monospace"
                : "bold 42px 'Segoe UI', sans-serif";
            ctx.shadowColor = "rgba(255, 138, 0, 0.98)";
        }
        else if (this.skin.includes("cyber") || this.skin.includes("holo")) {
            ctx.fillStyle = "rgba(0, 20, 40, 0.9)";
            ctx.strokeStyle = "#00ffff";
            ctx.font = "bold 40px 'Courier New', monospace";
            ctx.shadowColor = "#00ffff";
        }
        else if (this.skin.includes("retro")) {
            ctx.fillStyle = "rgba(0, 20, 0, 0.9)";
            ctx.strokeStyle = "#00ff00";
            ctx.font = "bold 40px 'Courier New', monospace";
            ctx.shadowColor = "#00ff00";
        }
        else {
            ctx.fillStyle = "rgba(10, 20, 40, 0.95)";
            ctx.strokeStyle = "rgba(100, 200, 255, 0.9)";
            ctx.font = "bold 42px 'Segoe UI', sans-serif";
            ctx.shadowColor = "#00aaff";
        }
        ctx.lineWidth = 4;
        const r = 20;
        ctx.beginPath();
        ctx.roundRect(4, 4, w - 8, h - 8, r);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowBlur = 10;
        const clean = text.replace(/\.[^/.]+$/, "").replace(/_/g, " ").toUpperCase();
        ctx.fillText(clean, w / 2, h / 2);
        this.texture.needsUpdate = true;
    }
    getMesh() { return this.mesh; }
    isShown() {
        return this.visible && this.targetOpacity > 0.05;
    }
}
function resolveParentLocalDimensions(parentMesh, s) {
    if (typeof s.parentWidth === "number" && typeof s.parentHeight === "number") {
        return { width: s.parentWidth, height: s.parentHeight };
    }
    const geo = parentMesh.geometry;
    if (!geo)
        return { width: 1.0, height: 1.0 };
    const mode = s.parentDimensionMode ?? "preferParentGeometry";
    const fromParams = geo.parameters;
    if (mode === "preferParentGeometry" && fromParams?.width) {
        return { width: fromParams.width, height: fromParams.height };
    }
    if (!geo.boundingBox)
        geo.computeBoundingBox();
    const bb = geo.boundingBox;
    if (bb) {
        // OPTIMIZATION: Use scratch vector
        bb.getSize(_VEC3);
        return { width: _VEC3.x, height: _VEC3.y };
    }
    return { width: 1.0, height: 1.0 };
}
function attachInteropParameters(geo, params) {
    geo.parameters = { ...params };
    geo.userData = geo.userData ?? {};
    geo.userData.jamosDock = { ...params };
}
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
// #endregion
