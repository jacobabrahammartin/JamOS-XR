import { writeReadoutConnector } from "./web/system-overview/SystemOverviewConnectors.js?v=overview-12";
import { getDOMPresenterEventOwner, getDOMPresenterPauseResumeDetail, isOfficialDOMPresenterPauseResumeEvent, reportBlockedDOMPresenterPauseResumeEvent } from './DOMPresenterEventGuard.js';
/*──────────────────────────────────────────────────────────────────────────────
  MainCodeStorageDonut.ts
  JamOS • System Overview • Main Code Storage Donut

  GOALS
  - Match the mock’s *neon segmented donut* look + readable in-slice labels.
  - Always fit inside the System Overview center column (no bleed / no cropping).
  - Deterministic hover support for your Autonomous agent.

  NOTES
  - This is self-contained (its own WebGLRenderer + CSS2DRenderer) so it can live
    inside a DOM overlay cell.
  - Slice numbers in your mock are “copy” (TypeScript 70%, Three.js 38% of bundle)
    and do not need to match slice weights. Use `weight` to tune the visual size.
──────────────────────────────────────────────────────────────────────────────*/
import * as THREE from "three";
import { CSS2DRenderer, CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
const PASS66_MAIN_CODE_STORAGE_OWNER = 'dom-main-code-storage';
function pass66MainCodeStoragePaused() { try {
    return window.__jamosPass51?.isDOMPresenterPaused?.(PASS66_MAIN_CODE_STORAGE_OWNER) === true || window.__jamosBrowserAnimationGate?.isOwnerPaused?.(PASS66_MAIN_CODE_STORAGE_OWNER) === true || window.__jamosPass51?.isDOMPresenterPaused?.('dom-storage-visuals') === true;
}
catch { } return false; }
// #endregion
// #region Small utils
function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function degToRad(d) { return (d * Math.PI) / 180; }
function makePieWedgeSegmentGeometryXY(innerR, outerR, start, len, thickness) {
    // Wedge-style ring sector (stable for very small angles).
    const shape = new THREE.Shape();
    shape.absarc(0, 0, outerR, start, start + len, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, innerR, start + len, start, true);
    shape.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: true,
        bevelThickness: thickness * 0.18,
        bevelSize: Math.max(0.006, thickness * 0.08),
        bevelSegments: 2,
        curveSegments: 64,
    });
    geo.translate(0, 0, -thickness * 0.5);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    return geo;
}
function makePieWedgeSegmentGeometryXY_NoBevel(innerR, outerR, start, len, thickness) {
    // Micro-slices: bevels can produce degenerate caps at extreme angles.
    // Use a clean extrude with NO bevel so the slice stays fully solid and correctly colored.
    const shape = new THREE.Shape();
    shape.absarc(0, 0, outerR, start, start + len, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, innerR, start + len, start, true);
    shape.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: false,
        curveSegments: 96,
        steps: 1,
    });
    geo.translate(0, 0, -thickness * 0.5);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    return geo;
}
function makeBoxyTorusSegmentGeometryXY(innerR, outerR, start, len, thickness) {
    // Boxy torus *segment* with FLAT ends (radial cuts), not rounded end-caps.
    // This matches the mock better: segments look like beveled “blocks” with
    // clean, straight terminations and small gaps between them.
    //
    // The bevel is intentionally subtle so the ends remain visually flat.
    const a0 = start;
    const a1 = start + len;
    const x0o = Math.cos(a0) * outerR;
    const y0o = Math.sin(a0) * outerR;
    const x1i = Math.cos(a1) * innerR;
    const y1i = Math.sin(a1) * innerR;
    const shape = new THREE.Shape();
    shape.moveTo(x0o, y0o);
    // Outer arc (clockwise)
    shape.absarc(0, 0, outerR, a0, a1, false);
    // Flat end (radial)
    shape.lineTo(x1i, y1i);
    // Inner arc back (counter-clockwise)
    shape.absarc(0, 0, innerR, a1, a0, true);
    // Flat start (radial)
    shape.lineTo(x0o, y0o);
    const ringW = Math.max(0.0005, outerR - innerR);
    const bevelSize = Math.max(0.004, ringW * 0.025);
    const bevelTh = Math.max(0.006, thickness * 0.16);
    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: true,
        bevelThickness: bevelTh,
        bevelSize,
        bevelSegments: 2,
        curveSegments: 96,
        steps: 1,
    });
    geo.translate(0, 0, -thickness * 0.5);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    return geo;
}
function makeRippleMaterial() {
    // Floor-only ripple surface (always-on) that *physically displaces the mesh*
    // in the vertex shader (real wave motion), while the fragment shader draws
    // a faint “digital pool” grid + energy bands. This reads like a warping
    // invisible surface under the donut, not a black glass disc.
    //
    // IMPORTANT:
    // - Uses alpha blending + toneMapped=false so it never reads black.
    // - Requires a subdivided mesh (see buildFloor()).
    const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        uniforms: {
            uTime: { value: 0 },
            uTint: { value: new THREE.Color("#6bd7ff") },
            uIntensity: { value: 1.15 },
            // Wave controls
            uSpeed: { value: 1.20 },
            uFreqA: { value: 10.5 }, // radial wave frequency
            uFreqB: { value: 6.25 }, // secondary
            uAmp: { value: 0.10 }, // vertex displacement amplitude
            uSwirl: { value: 0.55 },
            // Disc controls
            uRadius: { value: 1.0 }, // set from buildFloor()
            uHole: { value: 0.30 }, // normalized inner clear radius (0..1)
            uSoft: { value: 0.60 }, // 0..1 softness (blur-ish)
            // Grid look
            uGrid: { value: 18.0 }, // rings density
            uSpokes: { value: 24.0 }, // radial lines
            uWarp: { value: 0.35 }, // how much the wave distorts the grid
            uBase: { value: 0.008 }, // subtle frosted fill
        },
        vertexShader: /* glsl */ `
      varying float vWave;
      varying vec3 vPos;

      uniform float uTime;
      uniform float uSpeed;
      uniform float uFreqA;
      uniform float uFreqB;
      uniform float uAmp;
      uniform float uSwirl;
      uniform float uRadius;

      float sat(float x){ return clamp(x, 0.0, 1.0); }

      // Moving ring mask centered at c with width w
      float ringMask(float d, float c, float w){
        float x = (d - c) / max(0.0001, w);
        return exp(-x*x);
      }

      void main(){
        vec3 p = position;

        // Plane is rotated to XZ in buildFloor()
        float d = length(p.xz);
        float dn = d / max(0.0001, uRadius);

        float t = uTime * uSpeed;

        // Swirl phase offset
        float ang = atan(p.z, p.x);
        float swirl = sin(ang * 2.0 + t * 0.7) * uSwirl;

        // 1) idle breathing
        float w = sin(d * uFreqB - t * 1.2 + swirl) * 0.18;

        // 2) continuous outward rings (3 concurrent)
        float c0 = fract(t * 0.16) * uRadius;
        float c1 = fract(t * 0.16 + 0.33) * uRadius;
        float c2 = fract(t * 0.16 + 0.66) * uRadius;

        float m0 = ringMask(d, c0, uRadius * 0.07);
        float m1 = ringMask(d, c1, uRadius * 0.06);
        float m2 = ringMask(d, c2, uRadius * 0.05);

        w += (m0 + m1 * 0.85 + m2 * 0.70) * sin(d * uFreqA - t * 4.8 - swirl) * 0.90;

        // 3) fine interference = “space warp”
        w += sin(d * (uFreqA * 1.55) - t * 4.0 + swirl) * 0.08;
        w += sin(d * (uFreqB * 2.20) - t * 2.8 - swirl) * 0.06;

        // Clean fade near edges
        float edge = sat(1.0 - pow(dn, 2.0));
        w *= edge;

        // REAL MESH DISPLACEMENT (wave)
        p.y += w * uAmp;

        vWave = w;
        vPos = p;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
        fragmentShader: /* glsl */ `
      varying float vWave;
      varying vec3 vPos;

      uniform vec3  uTint;
      uniform float uIntensity;
      uniform float uRadius;
      uniform float uHole;
      uniform float uSoft;

      uniform float uGrid;
      uniform float uSpokes;
      uniform float uWarp;
      uniform float uBase;

      float sat(float x){ return clamp(x, 0.0, 1.0); }

      // Soft line
      float line(float x, float w){
        return 1.0 - smoothstep(w, w + 0.0025, x);
      }

      void main(){
        float d  = length(vPos.xz);
        float dn = d / max(0.0001, uRadius);

        // Disc mask + inner hole
        float edge = 1.0 - smoothstep(0.985, 1.0, dn);
        float hole = smoothstep(uHole, uHole + 0.045, dn);
        float mask = edge * hole;

        // Warp the “grid coordinates” by the wave (feels like refraction)
        float warp = vWave * uWarp;
        float dnW  = dn + warp * 0.22;

        // Concentric grid rings
        float rings = abs(fract(dnW * uGrid) - 0.5) * 2.0;

        // Radial spokes
        float ang = atan(vPos.z, vPos.x);
        float a   = (ang + 3.14159265) / (6.2831853); // 0..1
        float spokes = abs(fract(a * uSpokes) - 0.5) * 2.0;

        // Softness controls line width (higher soft = wider / blurrier)
        float w = mix(0.010, 0.028, sat(uSoft));

        float ringLine  = line(rings, w);
        float spokeLine = line(spokes, w * 0.85);

        // Wave-driven highlight (crests bright, troughs faint)
        float crest = smoothstep(0.06, 0.18, vWave);
        float trough = smoothstep(0.10, -0.18, vWave);

        // Build alpha: faint frosted base + lines + crests
        float aOut = 0.0;

        // Subtle glass fill so the disc doesn't read as a black "hole".
        // Kept extremely low so it feels like blurred glass, not a plate.
        float base = uBase * mask;

        aOut += base;
        aOut += (ringLine * 0.50 + spokeLine * 0.26) * mask;
        aOut += crest * 0.34 * mask;
        aOut += trough * 0.10 * mask;
        aOut *= uIntensity;
        // Color: tint + brighter crests
        vec3 col = uTint;
        col += crest * vec3(0.18, 0.26, 0.32);
        col += ringLine * vec3(0.09, 0.12, 0.16);
        // Very faint frosted lift
        col += base * vec3(0.10, 0.14, 0.18);

        // If there's effectively no contribution, output fully transparent.
        if (aOut < 0.001) { gl_FragColor = vec4(0.0); return; }

        gl_FragColor = vec4(col, aOut);
      }
    `,
    });
    // Keep it bright under tone mapping and avoid “black glass” perception.
    mat.toneMapped = false;
    return mat;
}
// #endregion
export class MainCodeStorageDonut {
    // #region Fields
    cfg;
    scene = new THREE.Scene();
    camera;
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    labelRenderer = new CSS2DRenderer();
    // When true, this instance does NOT draw its own WebGL canvas; the controller composites it into a shared canvas.
    // CSS2D labels + tooltip logic still run.
    externalWebGL = false;
    clock = new THREE.Clock();
    raf = 0;
    pass66DomPresenterPaused = false;
    pass66DomPresenterPauseBound = (e) => { if (!isOfficialDOMPresenterPauseResumeEvent(e)) {
        reportBlockedDOMPresenterPauseResumeEvent('pause', e);
        return;
    } const d = getDOMPresenterPauseResumeDetail(e); const eventOwner = getDOMPresenterEventOwner(e); if (eventOwner === PASS66_MAIN_CODE_STORAGE_OWNER || eventOwner === 'dom-storage-visuals')
        this.setPass66DOMPresenterPaused(true, String(d.reason ?? 'pause-event')); };
    pass66DomPresenterResumeBound = (e) => { if (!isOfficialDOMPresenterPauseResumeEvent(e)) {
        reportBlockedDOMPresenterPauseResumeEvent('resume', e);
        return;
    } const d = getDOMPresenterPauseResumeDetail(e); const eventOwner = getDOMPresenterEventOwner(e); if (eventOwner === PASS66_MAIN_CODE_STORAGE_OWNER || eventOwner === 'dom-storage-visuals')
        this.setPass66DOMPresenterPaused(false, String(d.reason ?? 'resume-event')); };
    root = new THREE.Group();
    baseRootScale = 1.0;
    baseRootPos = new THREE.Vector3();
    floorGroup = new THREE.Group();
    chartGroup = new THREE.Group();
    sliceGroup = new THREE.Group();
    _fitBox = new THREE.Box3();
    _fitSphere = new THREE.Sphere();
    _fitTarget = new THREE.Vector3();
    _baseCamDir = new THREE.Vector3();
    viewW = 1;
    viewH = 1;
    raycaster = new THREE.Raycaster();
    ndc = new THREE.Vector2();
    slices = [];
    overviewConnectorSvg = null;
    overviewConnectors = [];
    connectorAnchorWorld = new THREE.Vector3();
    connectorLabelWorld = new THREE.Vector3();
    hovered = -1;
    forcedHover = -1;
    ro = null;
    _resizeRaf = null;
    tooltip;
    tooltipVisible = false;
    tooltipAlpha = 0;
    rippleMat = null;
    centerLabelObj = null;
    // #endregion
    // #region Ctor / Public API
    constructor(cfg) {
        const defaultSlices = cfg.slices ?? [
            { label: "TypeScript", value: 70, valueText: "70%", color: "#2f79ff", weight: 50 },
            { label: "Three.js", value: 38, valueText: "38%", subText: "(of bundle)", color: "#ffd22a", weight: 30 },
            { label: "Shaders", value: 10, valueText: "10%", color: "#ff8a2a", weight: 10 },
            { label: "HTML", value: 8, valueText: "8%", color: "#ff2a6a", weight: 8 },
            { label: "CSS", value: 6, valueText: "6%", color: "#2effd8", weight: 6 },
            { label: "JSON", value: 6, valueText: "6%", color: "#b82aff", weight: 6 },
        ];
        this.cfg = {
            container: cfg.container,
            slices: defaultSlices,
            innerRadius: cfg.innerRadius ?? 0.52,
            outerRadius: cfg.outerRadius ?? 1.02,
            thickness: cfg.thickness ?? 0.18,
            startAngleDeg: cfg.startAngleDeg ?? -70,
            sliceGapDeg: cfg.sliceGapDeg ?? 2.2,
            sliceRadialOffset: cfg.sliceRadialOffset ?? 0.045,
            useBoxyTorus: cfg.useBoxyTorus ?? true,
            torusLikeMinDeg: cfg.torusLikeMinDeg ?? 14,
            microSliceUnlitCore: cfg.microSliceUnlitCore ?? true,
            microSliceMaxDeg: cfg.microSliceMaxDeg ?? 22,
            microSliceExtraGlow: cfg.microSliceExtraGlow ?? true,
            microSliceExtraGlowOpacity: cfg.microSliceExtraGlowOpacity ?? 0.12,
            fitToView: cfg.fitToView ?? true,
            fitPadding: cfg.fitPadding ?? 1.14,
            cameraFov: cfg.cameraFov ?? 32,
            edgeHug: cfg.edgeHug ?? false,
            edgePadPx: cfg.edgePadPx ?? 18,
            edgeHugAxis: cfg.edgeHugAxis ?? "min",
            fitIncludeFloor: cfg.fitIncludeFloor ?? false,
            stackScale: cfg.stackScale ?? 1.0,
            stackOffsetX: cfg.stackOffsetX ?? 0.0,
            stackOffsetY: cfg.stackOffsetY ?? 0.0,
            fitBiasX: cfg.fitBiasX ?? 0.0,
            fitBiasY: cfg.fitBiasY ?? 0.0,
            cameraPos: cfg.cameraPos ?? new THREE.Vector3(0.0, 1.25, 3.05),
            target: cfg.target ?? new THREE.Vector3(0.0, 0.70, 0.0),
            donutYawDeg: cfg.donutYawDeg ?? -18,
            donutTiltDeg: cfg.donutTiltDeg ?? -8,
            donutLift: cfg.donutLift ?? 0.70,
            rippleEnabled: cfg.rippleEnabled ?? true,
            rippleColor: cfg.rippleColor ?? "#6bd7ff",
            rippleIntensity: cfg.rippleIntensity ?? 0.95,
            rippleSpeed: cfg.rippleSpeed ?? 1.20,
            rippleFreqA: cfg.rippleFreqA ?? 10.5,
            rippleFreqB: cfg.rippleFreqB ?? 6.25,
            rippleBlur: cfg.rippleBlur ?? 0.86,
            rippleHole: cfg.rippleHole ?? 0.30,
            rippleAmp: cfg.rippleAmp ?? 0.10,
            rippleBaseOpacity: cfg.rippleBaseOpacity ?? 0.012,
            rippleRadiusMul: cfg.rippleRadiusMul ?? 0.82,
            glassDiscMul: cfg.glassDiscMul ?? 1.05,
            labelsEnabled: cfg.labelsEnabled ?? true,
            centerLabel: cfg.centerLabel ?? "JAMOS",
            enableHover: cfg.enableHover ?? true,
        };
        this.camera = new THREE.PerspectiveCamera(this.cfg.cameraFov, 1, 0.01, 50);
        this.camera.position.copy(this.cfg.cameraPos);
        this._fitTarget.copy(this.cfg.target);
        this.camera.lookAt(this._fitTarget);
        this._baseCamDir.copy(this.camera.position).sub(this._fitTarget).normalize();
        this.scene.background = null;
        this.scene.add(this.root);
        this.root.add(this.floorGroup);
        this.root.add(this.chartGroup);
        this.chartGroup.add(this.sliceGroup);
        // Base transform (Option A vs B)
        this.applyBaseRootTransform();
        // Renderer
        this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.15;
        this.labelRenderer.domElement.style.position = "absolute";
        this.labelRenderer.domElement.style.top = "0";
        this.labelRenderer.domElement.style.left = "0";
        this.labelRenderer.domElement.style.pointerEvents = "none";
        this.labelRenderer.domElement.style.width = "100%";
        this.labelRenderer.domElement.style.height = "100%";
        this.cfg.container.style.position = "relative";
        this.cfg.container.appendChild(this.renderer.domElement);
        this.renderer.domElement.style.width = "100%";
        this.renderer.domElement.style.height = "100%";
        this.renderer.domElement.style.display = "block";
        this.cfg.container.appendChild(this.labelRenderer.domElement);
        // Lighting (cheap but punchy)
        const amb = new THREE.AmbientLight(0xffffff, 0.82);
        const key = new THREE.DirectionalLight(0xffffff, 1.35);
        key.position.set(2.2, 3.8, 2.8);
        const rim = new THREE.DirectionalLight(0x9fe9ff, 0.65);
        rim.position.set(-2.8, 1.2, -2.4);
        this.scene.add(amb, key, rim);
        // Floor (continuous "space-warp" ripple like your mock)
        // NOTE: This is a stylized refraction illusion (DOM behind the canvas cannot be truly refracted),
        // but the bright/dark bands + soft glass sheen read like warping liquid.
        if (this.cfg.rippleEnabled) {
            this.rippleMat = makeRippleMaterial();
            // apply tuning from config
            this.rippleMat.uniforms.uIntensity.value = this.cfg.rippleIntensity;
            this.rippleMat.uniforms.uTint.value = new THREE.Color(this.cfg.rippleColor);
            this.rippleMat.uniforms.uSpeed.value = this.cfg.rippleSpeed;
            this.rippleMat.uniforms.uFreqA.value = this.cfg.rippleFreqA;
            this.rippleMat.uniforms.uFreqB.value = this.cfg.rippleFreqB;
            this.rippleMat.uniforms.uSoft.value = this.cfg.rippleBlur;
            this.rippleMat.uniforms.uHole.value = this.cfg.rippleHole;
            this.rippleMat.uniforms.uAmp.value = this.cfg.rippleAmp;
            if (this.rippleMat.uniforms.uBase)
                this.rippleMat.uniforms.uBase.value = this.cfg.rippleBaseOpacity;
            // Grid + warp shaping (derived from existing knobs)
            if (this.rippleMat.uniforms.uGrid)
                this.rippleMat.uniforms.uGrid.value = 16 + this.cfg.rippleFreqA * 0.55;
            if (this.rippleMat.uniforms.uSpokes)
                this.rippleMat.uniforms.uSpokes.value = 24;
            if (this.rippleMat.uniforms.uWarp)
                this.rippleMat.uniforms.uWarp.value = 0.30 + this.cfg.rippleAmp * 0.55;
            // subtle glass disc base (very low opacity) to sell "clear liquid"
            if ((this.cfg.glassDiscMul ?? 0) > 0.0001) {
                const glassDisc = new THREE.Mesh(new THREE.CircleGeometry(this.cfg.outerRadius * this.cfg.glassDiscMul, 96), new THREE.MeshBasicMaterial({ color: 0x6bd7ff, transparent: true, opacity: 0.02, depthWrite: false, depthTest: false }));
                glassDisc.userData.fitAffecting = false;
                glassDisc.rotation.x = -Math.PI * 0.5;
                glassDisc.position.set(0, 0.018, 0);
                this.floorGroup.add(glassDisc);
            }
            const rippleRadius = this.cfg.outerRadius * this.cfg.rippleRadiusMul;
            this.rippleMat.uniforms.uRadius.value = rippleRadius;
            // Use a subdivided plane (like DigitalRippleScene) so vertex displacement reads as a smooth liquid warp.
            const rippleGeo = new THREE.PlaneGeometry(rippleRadius * 2.20, rippleRadius * 2.20, 220, 220);
            rippleGeo.rotateX(-Math.PI * 0.5);
            const ripple = new THREE.Mesh(rippleGeo, this.rippleMat);
            ripple.userData.fitAffecting = false;
            ripple.position.set(0, 0.02, 0);
            this.floorGroup.add(ripple);
        }
        else {
            this.rippleMat = null;
        }
        const baseRing = new THREE.Mesh(new THREE.RingGeometry(this.cfg.innerRadius * 0.90, this.cfg.outerRadius * 1.85, 96), new THREE.MeshBasicMaterial({ color: 0x6bd7ff, transparent: true, opacity: 0.06, depthWrite: false, depthTest: false }));
        baseRing.rotation.x = -Math.PI * 0.5;
        baseRing.position.y = 0.021;
        this.floorGroup.add(baseRing);
        // Donut rig orientation
        this.chartGroup.position.y = this.cfg.donutLift;
        this.chartGroup.rotation.y = degToRad(this.cfg.donutYawDeg);
        this.chartGroup.rotation.x = degToRad(this.cfg.donutTiltDeg);
        // Donut
        this.buildDonut();
        // CSS
        this.injectCSS();
        this.tooltip = this.makeTooltip();
        // Hover events
        if (this.cfg.enableHover) {
            window.addEventListener("pointermove", this.onPointerMove, { passive: true });
            window.addEventListener("pointerdown", this.onPointerMove, { passive: true });
        }
        this.resize();
        window.addEventListener("resize", this.resize);
        try {
            window.addEventListener('jamos:dom-presenter-pause', this.pass66DomPresenterPauseBound);
        }
        catch { }
        try {
            window.addEventListener('jamos:dom-presenter-resume', this.pass66DomPresenterResumeBound);
        }
        catch { }
        try {
            this.ro = new ResizeObserver(() => {
                if (this._resizeRaf !== null)
                    return;
                this._resizeRaf = requestAnimationFrame(() => {
                    this._resizeRaf = null;
                    if (this.pass66DomPresenterPaused || pass66MainCodeStoragePaused())
                        return;
                    this.resize();
                });
            });
            this.ro.observe(this.cfg.container);
        }
        catch { }
        this.tick();
    }
    // Deterministic hover (agent)
    setForcedHover(index) {
        const n = this.slices.length;
        const clamped = (index | 0);
        this.forcedHover = (clamped < 0) ? -1 : (clamped >= n ? n - 1 : clamped);
        this.setHovered(this.forcedHover);
        if (this.forcedHover >= 0) {
            try {
                const r = this.renderer.domElement.getBoundingClientRect();
                const cx = r.left + r.width * 0.5;
                const cy = r.top + r.height * 0.5;
                const off = 14;
                this.tooltip.style.transform = `translate3d(${cx + off}px, ${cy + off}px, 0) scale(1)`;
            }
            catch { }
        }
    }
    getSlices() {
        try {
            return this.slices.map((s) => s.spec);
        }
        catch {
            return [];
        }
    }
    setPass66DOMPresenterPaused(paused, reason = '') {
        if (this.pass66DomPresenterPaused === paused)
            return;
        this.pass66DomPresenterPaused = paused;
        if (paused) {
            try {
                if (this._resizeRaf !== null)
                    cancelAnimationFrame(this._resizeRaf);
            }
            catch { }
            this._resizeRaf = null;
            try {
                if (this.raf)
                    cancelAnimationFrame(this.raf);
            }
            catch { }
            this.raf = 0;
            try {
                this.renderer.domElement.dataset.jamosPass66Paused = 'true';
            }
            catch { }
            try {
                console.debug('[DOMPresenterPause] MainCodeStorageDonut canceled RAF', { reason });
            }
            catch { }
        }
        else if (!pass66MainCodeStoragePaused()) {
            try {
                this.renderer.domElement.dataset.jamosPass66Paused = 'false';
            }
            catch { }
            if (!this.raf)
                this.tick();
        }
    }
    releaseBrowserPresenterForImmersive(reason = 'immersive-entry') { this.setPass66DOMPresenterPaused(true, reason); }
    resumeBrowserPresenterAfterImmersive(reason = 'immersive-exit') { this.setPass66DOMPresenterPaused(false, reason); }
    destroy() {
        try {
            this.ro?.disconnect();
        }
        catch { }
        this.ro = null;
        try {
            if (this._resizeRaf !== null)
                cancelAnimationFrame(this._resizeRaf);
        }
        catch { }
        this._resizeRaf = null;
        window.removeEventListener("resize", this.resize);
        try {
            window.removeEventListener('jamos:dom-presenter-pause', this.pass66DomPresenterPauseBound);
        }
        catch { }
        try {
            window.removeEventListener('jamos:dom-presenter-resume', this.pass66DomPresenterResumeBound);
        }
        catch { }
        cancelAnimationFrame(this.raf);
        try {
            window.removeEventListener("pointermove", this.onPointerMove);
        }
        catch { }
        try {
            window.removeEventListener("pointerdown", this.onPointerMove);
        }
        catch { }
        try {
            this.cfg.container.removeChild(this.renderer.domElement);
        }
        catch { }
        try {
            this.cfg.container.removeChild(this.labelRenderer.domElement);
        }
        catch { }
        try {
            document.body.removeChild(this.tooltip);
        }
        catch { }
        this.overviewConnectorSvg?.remove();
        this.overviewConnectors.length=0;
        this.overviewConnectorSvg=null;
        this.renderer.dispose();
    }
    // Expose scene/camera for shared-canvas compositing (Option B).
    getScene() { return this.scene; }
    getCamera() { return this.camera; }
    // In shared-canvas mode, hide our internal WebGL canvas and skip WebGL renders inside tick().
    // CSS2D labels + tooltip logic remain active.
    setExternalWebGLRender(on) {
        this.externalWebGL = !!on;
        try {
            const canvas = this.renderer.domElement;
            canvas.style.display = on ? "none" : "block";
        }
        catch { }
    }
    enter() {
        // subtle intro pop (relative to base transform)
        this.root.scale.setScalar(this.baseRootScale * 0.96);
        this.root.position.set(this.baseRootPos.x, this.baseRootPos.y - 0.04, this.baseRootPos.z);
        this.tooltipAlpha = 0;
    }
    exit() {
        this.setHovered(-1);
    }
    // #endregion
    // #region Build
    buildDonut() {
        // Cleanup (safe rebuild)
        this.sliceGroup.clear();
        this.slices = [];
        // Center label
        this.centerLabelObj = null;
        // Normalize weights
        const totalW = this.cfg.slices.reduce((a, s) => a + Math.max(0, (s.weight ?? s.value)), 0.0001);
        const full = Math.PI * 2;
        const gapRad = Math.max(0, degToRad(this.cfg.sliceGapDeg));
        const startAngle = degToRad(this.cfg.startAngleDeg);
        // Neon-ish separators (white)
        const sepMat = new THREE.LineBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.62,
            blending: THREE.NormalBlending,
            depthWrite: false,
            depthTest: false,
        });
        // Small-slice label de-overlap staging.
        // The mock clusters the tiny labels near the bottom, but they must remain readable.
        // We do a simple deterministic stack: push tiny slice labels outward and vertically
        // stagger them in world space so they separate in screen space.
        const pendingSmallLabels = [];
        let a = startAngle;
        for (let i = 0; i < this.cfg.slices.length; i++) {
            const spec = this.cfg.slices[i];
            const w = Math.max(0, (spec.weight ?? spec.value));
            const rawLen = (w / totalW) * full;
            // Gap tuning:
            // Small slices were reading "see-through" because the gap ate too much of their angle.
            // For micro slices we effectively remove the gap; for small slices we scale it down.
            const rawLenDeg = (rawLen * 180) / Math.PI;
            const microMaxDeg = Math.max(0, this.cfg.microSliceMaxDeg);
            let effGap = 0;
            if (gapRad > 0) {
                if (rawLenDeg <= microMaxDeg) {
                    effGap = 0; // keep micro wedges fully solid
                }
                else if (rawLenDeg < 32) {
                    effGap = Math.min(gapRad, rawLen * 0.16);
                }
                else {
                    effGap = gapRad;
                }
                // Never let the gap exceed 45% of the raw slice.
                effGap = Math.min(effGap, rawLen * 0.45);
            }
            const len = Math.max(0.001, rawLen - effGap);
            const lenDeg = (len * 180) / Math.PI;
            // Geometry
            const torusMin = degToRad(this.cfg.torusLikeMinDeg ?? 18);
            const useTorus = !!this.cfg.useBoxyTorus && len >= torusMin;
            const isMicroPop = !!this.cfg.microSliceUnlitCore && (lenDeg <= microMaxDeg);
            const microBoost = isMicroPop
                ? THREE.MathUtils.clamp(1.18 + ((microMaxDeg - lenDeg) / Math.max(1e-3, microMaxDeg)) * 0.22, 1.18, 1.40)
                : 1.0;
            // Micro-slices (CSS/JSON): bevels can create degenerate caps at extreme angles.
            // Use a clean extrude with NO bevel so the slice stays fully solid.
            const useNoBevel = !useTorus && (lenDeg < 16 || isMicroPop);
            const geo = useTorus
                ? makeBoxyTorusSegmentGeometryXY(this.cfg.innerRadius, this.cfg.outerRadius, a, len, this.cfg.thickness)
                : (useNoBevel
                    ? makePieWedgeSegmentGeometryXY_NoBevel(this.cfg.innerRadius, this.cfg.outerRadius, a, len, this.cfg.thickness)
                    : makePieWedgeSegmentGeometryXY(this.cfg.innerRadius, this.cfg.outerRadius, a, len, this.cfg.thickness));
            // Materials (brighter than physical/transmission; closer to your mock)
            const baseEmissive = isMicroPop ? 0.0 : 0.68;
            const hoverEmissive = isMicroPop ? 0.0 : 0.92;
            const baseMat = isMicroPop
                ? new THREE.MeshBasicMaterial({
                    // Unlit “flat neon plastic” core fill (prevents micro-slice hollowness)
                    color: new THREE.Color(spec.color).multiplyScalar(microBoost),
                    transparent: false,
                    opacity: 1.0,
                    side: THREE.DoubleSide,
                    depthWrite: true,
                    polygonOffset: true,
                    polygonOffsetFactor: -1,
                    polygonOffsetUnits: -1,
                })
                : new THREE.MeshStandardMaterial({
                    color: new THREE.Color(spec.color).multiplyScalar(microBoost),
                    emissive: new THREE.Color(spec.color).multiplyScalar(microBoost),
                    emissiveIntensity: baseEmissive,
                    metalness: 0.05,
                    roughness: 0.22,
                    // IMPORTANT: the core slice must NEVER be see-through at any angle.
                    transparent: false,
                    opacity: 1.0,
                    side: THREE.DoubleSide,
                    depthWrite: true,
                    // Helps reduce shimmer where glow/edges sit near the surface.
                    polygonOffset: true,
                    polygonOffsetFactor: -1,
                    polygonOffsetUnits: -1,
                });
            // Keep neon punchy under toneMapping.
            baseMat.toneMapped = false;
            const mesh = new THREE.Mesh(geo, baseMat);
            mesh.renderOrder = 20;
            // Slice offset outward to show segmentation.
            const mid = a + len * 0.5;
            // Radial offset looks great on big segments, but on micro segments it can create
            // visible "windows" that read like the slice is transparent. Scale it down.
            const roBase = this.cfg.sliceRadialOffset;
            const ro = (lenDeg <= microMaxDeg) ? (roBase * 0.15) :
                (lenDeg < 26) ? (roBase * 0.45) :
                    (lenDeg < 34) ? (roBase * 0.70) :
                        roBase;
            mesh.position.x += Math.cos(mid) * ro;
            mesh.position.y += Math.sin(mid) * ro;
            // Glow shell (back-side)
            const baseOutlineOpacity = isMicroPop ? 0.42 :
                (lenDeg < 16 ? 0.26 : 0.34);
            const hoverOutlineOpacity = isMicroPop ? 0.64 :
                0.46;
            const baseOutlineScale = isMicroPop ? 1.06 :
                1.03;
            const hoverOutlineScale = isMicroPop ? 1.10 :
                1.06;
            const outlineMat = new THREE.MeshBasicMaterial({
                color: new THREE.Color(spec.color).multiplyScalar(microBoost),
                transparent: true,
                opacity: baseOutlineOpacity,
                blending: THREE.NormalBlending,
                side: THREE.BackSide,
                depthWrite: false,
            });
            outlineMat.toneMapped = false;
            const outline = new THREE.Mesh(geo.clone(), outlineMat);
            outline.renderOrder = 10;
            outline.position.copy(mesh.position);
            outline.scale.setScalar(baseOutlineScale);
            // Extra halo for micro slices only (adds that “pop” without overglowing big slices)
            let halo = null;
            let haloBaseOpacity = 0.0;
            let haloHoverOpacity = 0.0;
            let haloBaseScale = 1.0;
            let haloHoverScale = 1.0;
            if (isMicroPop && this.cfg.microSliceExtraGlow) {
                haloBaseOpacity = clamp01(this.cfg.microSliceExtraGlowOpacity);
                haloHoverOpacity = clamp01(haloBaseOpacity * 1.6);
                haloBaseScale = 1.10;
                haloHoverScale = 1.14;
                const haloMat = new THREE.MeshBasicMaterial({
                    color: new THREE.Color(spec.color).multiplyScalar(microBoost),
                    transparent: true,
                    opacity: haloBaseOpacity,
                    blending: THREE.NormalBlending,
                    side: THREE.BackSide,
                    depthWrite: false,
                });
                haloMat.toneMapped = false;
                halo = new THREE.Mesh(geo.clone(), haloMat);
                halo.renderOrder = 9;
                halo.position.copy(mesh.position);
                halo.scale.setScalar(haloBaseScale);
            }
            // Crisp white rim edges (helps match the mock separators)
            const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 18), new THREE.LineBasicMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: isMicroPop ? 0.40 : 0.26,
                blending: THREE.NormalBlending,
                depthWrite: false,
            }));
            edges.material.toneMapped = false;
            edges.position.copy(mesh.position);
            edges.material.depthTest = false;
            edges.renderOrder = 30;
            this.sliceGroup.add(edges);
            this.sliceGroup.add(mesh);
            this.sliceGroup.add(outline);
            if (halo)
                this.sliceGroup.add(halo);
            // Separator at slice start (except the first, and we add one final after loop)
            const addSep = (ang) => {
                const p0 = new THREE.Vector3(Math.cos(ang) * this.cfg.innerRadius, Math.sin(ang) * this.cfg.innerRadius, this.cfg.thickness * 0.62);
                const p1 = new THREE.Vector3(Math.cos(ang) * this.cfg.outerRadius, Math.sin(ang) * this.cfg.outerRadius, this.cfg.thickness * 0.62);
                const g = new THREE.BufferGeometry().setFromPoints([p0, p1]);
                const l = new THREE.Line(g, sepMat);
                l.renderOrder = 25;
                this.sliceGroup.add(l);
            };
            if (i === 0)
                addSep(a);
            addSep(a + len);
            // Slice label (CSS2D)
            let labelObj = null;
            if (this.cfg.labelsEnabled) {
                const el = document.createElement("div");
                el.className = "jamos-donut-slice-label";
                el.style.setProperty("--slice", spec.color);
                el.style.borderColor = `${spec.color}88`;
                el.style.boxShadow = `0 0 26px ${spec.color}55, 0 0 26px rgba(0,0,0,0.45)`;
                const label = String(spec.label ?? "");
                const vText = (spec.valueText ?? `${spec.value}%`).trim();
                const sub = String(spec.subText ?? "").trim();
                el.innerHTML = `
          <div class="k">${label}</div>
          <div class="v">${vText}</div>
          ${sub ? `<div class="s">${sub}</div>` : ""}
        `;
                labelObj = new CSS2DObject(el);
                const lenDeg = (len * 180) / Math.PI;
                const isTiny = lenDeg < 22;
                const isMicro = isMicroPop || lenDeg < 14;
                const isLarge = lenDeg >= 24;
                if (isLarge)
                    el.classList.add("is-large");
                if (isTiny)
                    el.classList.add("is-small");
                if (isMicro)
                    el.classList.add("is-micro");
                // Large slices: sit comfortably within the ring on a frosted plate.
                // Tiny slices: push outward and stage for collision-free stacking.
                const t = isMicro ? 0.98 : isTiny ? 0.92 : isLarge ? 0.76 : 0.84;
                const baseR = THREE.MathUtils.lerp(this.cfg.innerRadius, this.cfg.outerRadius, t);
                const r = isTiny ? (baseR + (this.cfg.outerRadius * 0.10)) : baseR;
                const zBump = isTiny ? 0.065 : 0.022;
                labelObj.position.set(Math.cos(mid) * r, Math.sin(mid) * r, this.cfg.thickness * 0.62 + zBump);
                this.sliceGroup.add(labelObj);
                if (isTiny) {
                    pendingSmallLabels.push({ obj: labelObj, mid, lenDeg });
                }
            }
            const baseMeshScale = 1.0;
            const hoverMeshScale = isMicroPop ? 1.03 : 1.02;
            this.slices.push({
                mesh,
                outline,
                halo,
                spec,
                labelObj,
                connectorAnchorLocal:new THREE.Vector3(Math.cos(mid)*(this.cfg.innerRadius+this.cfg.outerRadius)*.5,
                    Math.sin(mid)*(this.cfg.innerRadius+this.cfg.outerRadius)*.5,this.cfg.thickness*.5+.005),
                isUnlitCore: isMicroPop,
                baseMeshScale,
                hoverMeshScale,
                baseEmissive,
                hoverEmissive,
                baseOutlineOpacity,
                hoverOutlineOpacity,
                baseOutlineScale,
                hoverOutlineScale,
                haloBaseOpacity,
                haloHoverOpacity,
                haloBaseScale,
                haloHoverScale,
            });
            // advance by full raw slice (including the visual gap)
            a += rawLen;
        }
        // Resolve bottom-cluster label overlap (HTML/CSS/JSON) by deterministic stacking.
        if (pendingSmallLabels.length) {
            // Sort by angle so the stack is stable and predictable.
            pendingSmallLabels.sort((p, q) => p.mid - q.mid);
            const n = pendingSmallLabels.length;
            const step = this.cfg.outerRadius * 0.12;
            const baseLift = this.cfg.outerRadius * 0.05; // pull cluster slightly upward (toward center)
            for (let i = 0; i < n; i++) {
                const t = pendingSmallLabels[i];
                // Center the stack around 0 so it fans up/down evenly.
                const k = i - (n - 1) * 0.5;
                const yLift = baseLift + k * step;
                t.obj.position.y += yLift;
                // Slight tangential spread prevents identical mid-angles from sitting perfectly on top.
                const tx = -Math.sin(t.mid);
                const ty = Math.cos(t.mid);
                t.obj.position.x += tx * (this.cfg.outerRadius * 0.035) * k;
                t.obj.position.y += ty * (this.cfg.outerRadius * 0.020) * k;
            }
        }
        // Inner glow ring
        const innerGlow = new THREE.Mesh(new THREE.RingGeometry(this.cfg.innerRadius * 0.82, this.cfg.innerRadius * 0.98, 96), new THREE.MeshBasicMaterial({ color: 0x7fe9ff, transparent: true, opacity: 0.16, depthWrite: false }));
        innerGlow.position.set(0, 0, this.cfg.thickness * 0.58);
        innerGlow.renderOrder = 5;
        this.sliceGroup.add(innerGlow);
        // Center label
        if (this.cfg.labelsEnabled && this.cfg.centerLabel) {
            const el = document.createElement("div");
            el.className = "jamos-donut-center";
            el.textContent = this.cfg.centerLabel;
            this.centerLabelObj = new CSS2DObject(el);
            this.centerLabelObj.position.set(0, 0, this.cfg.thickness * 0.64);
            this.sliceGroup.add(this.centerLabelObj);
        }
    }
    // #endregion
    // #region Hover / Tooltip
    onPointerMove = (e) => {
        const rect = this.renderer.domElement.getBoundingClientRect();
        const inside = (e.clientX >= rect.left &&
            e.clientX <= rect.right &&
            e.clientY >= rect.top &&
            e.clientY <= rect.bottom);
        // When the agent forces hover, don’t override it.
        if (this.forcedHover >= 0) {
            if (inside && this.tooltipVisible) {
                const off = 14;
                this.tooltip.style.transform = `translate3d(${e.clientX + off}px, ${e.clientY + off}px, 0) scale(1)`;
            }
            return;
        }
        if (!inside) {
            this.setHovered(-1);
            return;
        }
        const x = (e.clientX - rect.left) / Math.max(1, rect.width);
        const y = (e.clientY - rect.top) / Math.max(1, rect.height);
        this.ndc.set(x * 2 - 1, -(y * 2 - 1));
        if (this.tooltipVisible) {
            const off = 14;
            this.tooltip.style.transform = `translate3d(${e.clientX + off}px, ${e.clientY + off}px, 0) scale(1)`;
        }
    };
    pickHover() {
        if (!this.cfg.enableHover)
            return;
        if (this.forcedHover >= 0)
            return;
        this.raycaster.setFromCamera(this.ndc, this.camera);
        const meshes = this.slices.map((s) => s.mesh);
        const hits = this.raycaster.intersectObjects(meshes, false);
        if (!hits.length) {
            this.setHovered(-1);
            return;
        }
        const hit = hits[0].object;
        const idx = meshes.indexOf(hit);
        this.setHovered(idx);
    }
    setMeshEmissiveIntensity(mesh, v) {
        const m = mesh.material;
        if (m && typeof m.emissiveIntensity === "number") {
            m.emissiveIntensity = v;
        }
    }
    applySliceHoverState(s, hovered) {
        const meshScale = hovered ? s.hoverMeshScale : s.baseMeshScale;
        s.mesh.scale.setScalar(meshScale);
        const outlineScale = hovered ? s.hoverOutlineScale : s.baseOutlineScale;
        s.outline.scale.setScalar(outlineScale);
        const outlineOpacity = hovered ? s.hoverOutlineOpacity : s.baseOutlineOpacity;
        s.outline.material.opacity = outlineOpacity;
        const emissive = hovered ? s.hoverEmissive : s.baseEmissive;
        this.setMeshEmissiveIntensity(s.mesh, emissive);
        if (s.halo) {
            const haloScale = hovered ? s.haloHoverScale : s.haloBaseScale;
            s.halo.scale.setScalar(haloScale);
            const haloOpacity = hovered ? s.haloHoverOpacity : s.haloBaseOpacity;
            s.halo.material.opacity = haloOpacity;
        }
    }
    setHovered(index) {
        if (this.hovered === index)
            return;
        // reset old
        if (this.hovered >= 0) {
            const prev = this.slices[this.hovered];
            this.applySliceHoverState(prev, false);
        }
        this.hovered = index;
        if (index < 0) {
            this.tooltipVisible = false;
            this.tooltip.style.opacity = "0";
            this.tooltip.style.transform = "translate3d(-9999px,-9999px,0) scale(0.98)";
            return;
        }
        const s = this.slices[index];
        this.applySliceHoverState(s, true);
        const vText = (s.spec.valueText ?? `${s.spec.value}%`).trim();
        const sub = s.spec.subText ? `${vText} ${s.spec.subText}` : vText;
        this.setTooltip(s.spec.label, sub, s.spec.color);
        this.tooltipVisible = true;
        this.tooltip.style.opacity = "1";
    }
    // #endregion
    // #region Layout / CSS
    /* #region Overview label placement — resize events only */
    applyOverviewLabelLayout(slots) {
        this.overviewLabelSlots = slots;
        this.root.updateMatrixWorld(true);
        this.camera.updateMatrixWorld(true);
        const depth = this.root.getWorldPosition(new THREE.Vector3()).project(this.camera).z;
        this.slices.forEach((slice, index) => {
            const slot = slots[index];
            switch (slot?.length) {
                case undefined: return;
            }
            const label = slice.labelObj;
            label?.element?.setAttribute("data-overview-slot",String(index));
            const world = new THREE.Vector3(slot[0] * 2 - 1, 1 - slot[1] * 2, depth).unproject(this.camera);
            label?.parent?.worldToLocal(world);
            label?.position.copy(world);
        });
        switch (slots.length) {
            case 0: return;
            default:
                this.overviewConnectorSvg ??= this.createOverviewConnectors();
                this.overviewConnectorSvg.setAttribute("viewBox", "0 0 "+this.viewW+" "+this.viewH);
                this.overviewConnectors.forEach(entry=>{
                    entry.halfWidth=entry.slice.labelObj.element.offsetWidth*.5;
                    entry.halfHeight=entry.slice.labelObj.element.offsetHeight*.5;
                });
        }
    }
    createOverviewConnectors() {
        const ns="http://www.w3.org/2000/svg";
        const svg=document.createElementNS(ns,"svg");
        svg.classList.add("so-donut-connectors");
        svg.setAttribute("aria-hidden","true");
        svg.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden;z-index:1";
        this.labelRenderer.domElement.style.zIndex="2";
        this.overviewConnectors=this.slices.filter(slice=>slice.labelObj).map(slice=>{
            const path=document.createElementNS(ns,"path"), dot=document.createElementNS(ns,"circle");
            path.setAttribute("data-slice",slice.spec.label);
            path.setAttribute("fill","none");
            path.setAttribute("stroke",slice.spec.color);
            path.setAttribute("stroke-width","1.2");
            path.setAttribute("stroke-opacity",".8");
            dot.setAttribute("r","2.3");
            dot.setAttribute("fill",slice.spec.color);
            svg.append(path,dot);
            return {slice,path,dot,points:new Float64Array(4),halfWidth:0,halfHeight:0,lastPath:""};
        });
        this.cfg.container.appendChild(svg);
        return svg;
    }
    updateOverviewConnectors() {
        // Reuse the existing animation tick; no additional scheduler or layout reads.
        switch (this.overviewConnectors.length) { case 0: return; }
        this.sliceGroup.updateWorldMatrix(true,true);
        this.camera.updateMatrixWorld(true);
        this.overviewConnectors.forEach(entry=>{
            const anchor=this.connectorAnchorWorld.copy(entry.slice.connectorAnchorLocal);
            entry.slice.mesh.localToWorld(anchor).project(this.camera);
            const label=entry.slice.labelObj.getWorldPosition(this.connectorLabelWorld).project(this.camera);
            const p=writeReadoutConnector(entry.points,
                (label.x*.5+.5)*this.viewW,(-label.y*.5+.5)*this.viewH,
                entry.halfWidth,entry.halfHeight,
                (anchor.x*.5+.5)*this.viewW,(-anchor.y*.5+.5)*this.viewH);
            const x0=Math.round(p[0]*2)/2, y0=Math.round(p[1]*2)/2;
            const x1=Math.round(p[2]*2)/2, y1=Math.round(p[3]*2)/2;
            const d="M "+x0+" "+y0+" L "+x1+" "+y1;
            switch (d) {
                case entry.lastPath: return;
                default:
                    entry.lastPath=d;
                    entry.path.setAttribute("d",d);
                    entry.dot.setAttribute("cx",String(x1));
                    entry.dot.setAttribute("cy",String(y1));
            }
        });
    }
    /* #endregion */
    resize = () => {
        const w = this.cfg.container.clientWidth;
        const h = this.cfg.container.clientHeight;
        this.viewW = w;
        this.viewH = h;
        this.camera.aspect = w / Math.max(1, h);
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h, false);
        this.labelRenderer.setSize(w, h);
        this.fitToViewIfNeeded();
        this.applyOverviewLabelLayout(this.overviewLabelSlots ?? []);
    };
    applyBaseRootTransform() {
        // Option A (fitToView): keep rig at origin and use fitBiasX/Y to nudge framing.
        if (this.cfg.fitToView) {
            this.baseRootScale = 1.0;
            this.baseRootPos.set(0, 0, 0);
            this.root.scale.setScalar(1.0);
            this.root.position.set(0, 0, 0);
            return;
        }
        // Option B (manual framing): apply world-space transform directly.
        const s = Math.max(0.001, Number(this.cfg.stackScale) || 1.0);
        const ox = Number(this.cfg.stackOffsetX) || 0.0;
        const oy = Number(this.cfg.stackOffsetY) || 0.0;
        this.baseRootScale = s;
        this.baseRootPos.set(ox, oy, 0);
        this.root.scale.setScalar(s);
        this.root.position.copy(this.baseRootPos);
    }
    fitToViewIfNeeded() {
        if (!this.cfg.fitToView)
            return;
        // Build bounds from renderable meshes only (exclude CSS2D labels).
        this._fitBox.makeEmpty();
        const expandMesh = (mesh) => {
            const g = mesh.geometry;
            if (!g.boundingBox)
                g.computeBoundingBox();
            if (!g.boundingBox)
                return;
            const bb = g.boundingBox.clone();
            bb.applyMatrix4(mesh.matrixWorld);
            this._fitBox.union(bb);
        };
        // Donut slices + outlines
        for (const s of this.slices) {
            expandMesh(s.mesh);
            expandMesh(s.outline);
        }
        // Floor meshes are intentionally excluded from fit bounds by default,
        // because they can be larger than the donut and would shrink the slice visuals.
        if (this.cfg.fitIncludeFloor) {
            for (const child of this.floorGroup.children) {
                const mesh = child;
                if (!mesh || !mesh.isMesh)
                    continue;
                if (mesh.userData && mesh.userData.fitAffecting === false)
                    continue;
                expandMesh(mesh);
            }
        }
        if (this._fitBox.isEmpty())
            return;
        this._fitBox.getBoundingSphere(this._fitSphere);
        const radius = Math.max(0.001, this._fitSphere.radius);
        const center = this._fitSphere.center.clone();
        const vFov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(this.camera.fov)*.5) * (this.cfg.overviewViewHeight ?? 1));
        const hFov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(this.camera.fov) * .5) * this.camera.aspect);
        const axis = this.cfg.edgeHugAxis;
        const usedFov = axis === "x" ? hFov :
            axis === "y" ? vFov :
                Math.min(vFov, hFov);
        // If edgeHug is enabled, convert edgePadPx -> effective fitPadding.
        let padFactor = this.cfg.fitPadding;
        if (this.cfg.edgeHug) {
            const padPx = Math.max(0, this.cfg.edgePadPx);
            const w = Math.max(1, this.viewW);
            const h = Math.max(1, this.viewH);
            const baseDimPx = axis === "x" ? w : axis === "y" ? h : Math.min(w, h);
            // screen fraction available for the donut radius
            const usable = Math.max(1, baseDimPx - padPx * 2);
            const s = usable / baseDimPx; // 0..1
            padFactor = 1.0 / Math.max(0.12, s); // clamp so it can't explode on tiny canvases
        }
        const scale = Math.max(0.001, Number(this.cfg.stackScale) || 1.0);
        const dist = (radius / Math.tan(usedFov * 0.5)) * (padFactor / scale);
        this._fitTarget.copy(center);
        this.camera.position.copy(center).add(this._baseCamDir.clone().multiplyScalar(dist));
        this.camera.lookAt(this._fitTarget);
        // Optional NDC bias for Option A (nudges framing without fighting the fit).
        const bx = Number(this.cfg.fitBiasX) || 0.0;
        const by = Number(this.cfg.fitBiasY) || 0.0;
        if (bx !== 0.0 || by !== 0.0) {
            const ndc = this._fitTarget.clone().project(this.camera);
            const z = ndc.z;
            ndc.x += bx;
            ndc.y += by;
            ndc.z = z;
            const biasedTarget = ndc.unproject(this.camera);
            const delta = biasedTarget.sub(this._fitTarget);
            this._fitTarget.add(delta);
            this.camera.position.add(delta);
            this.camera.lookAt(this._fitTarget);
        }
    }
    injectCSS() {
        const id = "jamos-donut-overlay-css";
        if (document.getElementById(id))
            return;
        const style = document.createElement("style");
        style.id = id;
        style.textContent = `
      .jamos-donut-tooltip{
        position: fixed;
        z-index: 10050;
        pointer-events:none;
        padding: 10px 12px;
        border-radius: 14px;
        border: 2px solid rgba(255,255,255,0.14);
        background: rgba(0,0,0,0.22);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: 0 0 28px rgba(0,0,0,0.55);
        color: rgba(255,255,255,0.95);
        font: 800 14px/1.05 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
        letter-spacing: 0.2px;
        opacity: 0;
        transform: translate3d(-9999px,-9999px,0) scale(0.98);
        will-change: transform, opacity;
        white-space: nowrap;
      }
      .jamos-donut-tooltip .sub{
        display:block;
        margin-top:4px;
        font-weight: 700;
        opacity: 0.85;
      }

      .jamos-donut-slice-label{
        position: relative;
        transform: translate(-50%, -50%);
        padding: 0;
        border: none;
        background: transparent;
        box-shadow: none;
        text-align: center;
        font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif;
        pointer-events: none;
        filter: drop-shadow(0 0 14px rgba(0,0,0,0.65));
      }

      /* Large slice labels use a frosted plate (matches the mock’s readout blocks). */
      .jamos-donut-slice-label.is-large{
        padding: 10px 14px;
        border-radius: 18px;
        border: 2px solid rgba(255,255,255,0.14);
        background: rgba(0,0,0,0.18);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: 0 0 26px rgba(0,0,0,0.45);
      }

      /* Small / micro slice labels also get a compact frosted plate.
         Without this, the CSS/JSON readouts look 'see-through' against the donut.
         Keep it smaller than the large plates so the bottom cluster stays clean. */
      .jamos-donut-slice-label.is-small,
      .jamos-donut-slice-label.is-micro{
        padding: 6px 10px;
        border-radius: 14px;
        border: 1.6px solid rgba(255,255,255,0.12);
        background: rgba(0,0,0,0.22);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        box-shadow: 0 0 22px rgba(0,0,0,0.40);
      }
      .jamos-donut-slice-label.is-micro{
        padding: 5px 9px;
        border-radius: 12px;
        background: rgba(0,0,0,0.24);
      }

      /* Small/tiny slice labels: reduce typography so HTML/CSS/JSON can coexist. */
      .jamos-donut-slice-label.is-small .k{ font-size: 18px; }
      .jamos-donut-slice-label.is-small .v{ font-size: 22px; }
      .jamos-donut-slice-label.is-small .s{ font-size: 13px; }

      .jamos-donut-slice-label.is-micro .k{ font-size: 16px; }
      .jamos-donut-slice-label.is-micro .v{ font-size: 20px; }
      .jamos-donut-slice-label.is-micro .s{ font-size: 12px; }
      .jamos-donut-slice-label .k{
        font-weight: 900;
        font-size: 24px;
        letter-spacing: 0.2px;
        color: rgba(255,255,255,0.95);
        text-shadow:
          0 0 16px rgba(0,0,0,0.55),
          0 0 18px var(--slice),
          0 0 32px var(--slice);
        margin-bottom: 2px;
      }
      .jamos-donut-slice-label .v{
        font-weight: 950;
        font-size: 30px;
        line-height: 1.05;
        color: rgba(255,255,255,0.95);
        text-shadow:
          0 0 16px rgba(0,0,0,0.55),
          0 0 22px var(--slice),
          0 0 40px var(--slice);
      }
      .jamos-donut-slice-label .s{
        margin-top: 2px;
        font-weight: 800;
        font-size: 15px;
        opacity: 0.95;
        color: rgba(255,255,255,0.90);
        text-shadow:
          0 0 12px rgba(0,0,0,0.55),
          0 0 16px var(--slice);
      }

      .jamos-donut-center{
        display:inline-flex;
        align-items:center;
        justify-content:center;
        padding: 8px 14px;
        border-radius: 999px;
        border: 2px solid rgba(120,220,255,0.22);
        background: rgba(0,0,0,0.14);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        box-shadow: 0 0 30px rgba(60,200,255,0.25);
        color: rgba(150,230,255,0.92);
        font: 900 clamp(16px, 1.6vw, 22px)/1 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;
        letter-spacing: 0.6px;
        text-shadow: 0 0 24px rgba(60,200,255,0.35);
        pointer-events:none;
        user-select:none;
        white-space: nowrap;
      }
    `;
        document.head.appendChild(style);
    }
    makeTooltip() {
        const el = document.createElement("div");
        el.className = "jamos-donut-tooltip";
        document.body.appendChild(el);
        return el;
    }
    setTooltip(text, sub, color) {
        this.tooltip.innerHTML = `${text}<span class="sub">${sub}</span>`;
        this.tooltip.style.borderColor = `${color}66`;
        this.tooltip.style.boxShadow = `0 0 24px ${color}55, 0 0 28px rgba(0,0,0,0.55)`;
    }
    // #endregion
    // #region Tick
    tick = () => {
        if (this.pass66DomPresenterPaused || pass66MainCodeStoragePaused()) {
            this.raf = 0;
            return;
        }
        this.raf = requestAnimationFrame(this.tick);
        const dt = Math.min(0.05, this.clock.getDelta());
        const t = this.clock.getElapsedTime();
        // floor ripple
        if (this.rippleMat)
            this.rippleMat.uniforms.uTime.value = t;
        // soft intro settle (toward base transform)
        if (this.root.scale.x < this.baseRootScale) {
            const a = 1 - Math.pow(0.08, dt);
            const s = THREE.MathUtils.lerp(this.root.scale.x, this.baseRootScale, a);
            this.root.scale.setScalar(s);
            this.root.position.x = THREE.MathUtils.lerp(this.root.position.x, this.baseRootPos.x, a);
            this.root.position.y = THREE.MathUtils.lerp(this.root.position.y, this.baseRootPos.y, a);
            this.root.position.z = THREE.MathUtils.lerp(this.root.position.z, this.baseRootPos.z, a);
        }
        // tiny float (donut only)
        this.chartGroup.position.y = this.cfg.donutLift + Math.sin(t * 0.6) * 0.01;
        // hover
        this.pickHover();
        // tooltip fade smoothing
        const targetA = this.tooltipVisible ? 1 : 0;
        this.tooltipAlpha = THREE.MathUtils.lerp(this.tooltipAlpha, targetA, 1 - Math.pow(0.02, dt));
        this.tooltip.style.opacity = `${this.tooltipAlpha}`;
        if (this.tooltipAlpha < 0.02 && !this.tooltipVisible) {
            this.tooltip.style.transform = "translate3d(-9999px,-9999px,0) scale(0.98)";
        }
        if (!this.externalWebGL)
            this.renderer.render(this.scene, this.camera);
        this.labelRenderer.render(this.scene, this.camera);
        this.updateOverviewConnectors();
    };
}
